// 업적 — 저장할 때마다 판을 훑어 이룬 것을 적고(meta.deeds), 화투 한 장을 뒤집어 알린다. 도감의 업적 칸도 여기서 그린다.
// 무엇을 이뤘는지는 되도록 "지금 상태"로 가린다. 그래야 연출 도중에 새로고침해도 놓치거나 두 번 세지 않는다.
import { $, $$, el, fmt, mount, whenReady, onSaved, meta, saveMeta, audio, haptic, game, busy, art } from '../core.js?v=r332';
import { H } from '../battle/events.js?v=r332';
import { piCount } from '../engine.js?v=r332';
import { DEEDS, DEED_BY_ID, DEED_SETS, setTaliInfo } from '../data/deeds.js?v=r332';
import { collected } from '../shrine.js?v=r332';
import { TALISMANS, TALISMAN_BY_ID } from '../data/relics.js?v=r332';
import { cardDef, MONTH_NAMES } from '../data/cards.js?v=r332';
import { door } from './boot.js?v=r332';
import { isFixed } from './fixed.js?v=r332';

setTaliInfo((id) => TALISMAN_BY_ID[id] || {});
const stat = () => (meta.deedStat ||= {});
/** 업적을 셀 판. 정한 판은 없는 것으로 친다 */
const live = () => (game && !isFixed(game) ? game : null);
const today = () => { const d = new Date(), p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const top = (k, v) => { const c = stat(); if (v > (c[k] || 0)) c[k] = v; };

// ───────────────────────── 이번 런 ─────────────────────────
let last = null; // 마지막으로 본 판 객체. 바뀌면 새 런이거나 이어하기다
/** 이번 런의 표시. 이어하기면 저장된 것을 잇고, 새로 시작한 판이면 새로 만든다 */
function runOf(g) {
  const c = stat(); if (last === g && c.run) return c.run; last = g;
  const start = !g.loop && g.round <= 1 && !(g.pan && (g.pan.turn > 0 || g.pan.phase === 'ended'));
  if (start || !c.run || c.run.over || c.run.seed !== g.seed || c.run.mode !== g.mode) c.run = { seed: g.seed, mode: g.mode, round: g.round, loop: g.loop || 0, handNo: g.handNo || 0, overtime: g.overtime || 0, bare: start, got: [] };
  return c.run;
}
/** 한 라운드를 살아서 넘겼다 */
function passed(g, r) {
  const b = g.bossAt && r.round > 0 ? g.bossAt(r.round) : null; if (b && !b.finalist) (stat().boss ||= {})[b.id] = 1;
  if (r.dokbak) top('dokbak', 1); if (r.revive) top('revive', 1); delete r.dokbak; delete r.revive;
}
/** 판의 지금 모습을 훑어 숫자를 남긴다 */
function observe(g) {
  const r = runOf(g), pan = g.pan, ts = g.talismans || [], count = (f) => ts.filter((t) => f(TALISMAN_BY_ID[t.id] || {})).length;
  if (r.over) return;
  if (ts.length) r.bare = false;
  top('tali', ts.length); top('yogoe', (g.specials || []).length); top('seal', (g.banished || []).length); top('rich', Math.floor(g.nyang || 0));
  top('legend', count((d) => d.rarity === 3)); top('taboo', count((d) => d.rarity === 4)); const by = {}; for (const t of ts) { const k = TALISMAN_BY_ID[t.id]?.group; by[k] = (by[k] || 0) + 1; } top('kin', Math.max(0, ...Object.values(by)));
  // 라운드가 넘어갔는가. 앞 라운드의 표시를 먼저 갚고 새 판을 본다
  const won = !!(g.over && g.over.win), loop = g.loop || 0, paid = !g.over || won || g.round === r.round; // 자릿세를 못 낸 라운드는 닿은 것으로 치지 않는다
  if (won || loop > r.loop || (!g.over && g.round > r.round)) passed(g, r);
  else if (!g.over && r.handNo != null && ((g.handNo || 0) > r.handNo || (g.overtime || 0) > (r.overtime || 0))) {
    // 같은 라운드 내 10판 누적(hunt) 또는 연장전으로 생존 진출 시에도 독박/부활 생존 업적 반영
    if (r.dokbak) { top('dokbak', 1); delete r.dokbak; }
    if (r.revive) { top('revive', 1); delete r.revive; }
  }
  r.round = g.round; r.loop = loop; r.handNo = g.handNo || 0; r.overtime = g.overtime || 0;
  if (r.bare && paid && (g.round >= 4 || loop > 0)) top('bare', 1);
  if (pan) {
    top('gwang', pan.cap.gwang.length); top('pi', piCount(pan)); top('bombs', pan.bombs || 0);
    // 스톱을 기다리는 동안 백귀가 한 끗 앞에 와 있었는가. 그대로 스톱하면 '한 끗 차이'
    const th = pan.phase === 'gostop' && g.threat ? g.threat() : null; if (th) r.near = th.need - th.score <= 1; else if (pan.phase !== 'ended') delete r.near;
    const res = pan.phase === 'ended' && pan.result, at = `${loop}/${g.round}/${g.overtime || 0}/${g.handNo || 0}/${pan.turn || 0}`;
    if (res && res.type === 'stop' && r.stopAt !== at) {
      r.stopAt = at; const c = stat(), keys = new Set((res.score?.lines || []).filter((l) => !l.relic).map((l) => l.key));
      if (!res.auto) { c.stops = (c.stops || 0) + 1; if (r.near) top('beat', 1); } delete r.near;
      top('bust', res.bankrupt | 0); if (keys.has('godori')) top('godori', 1); if (['hong', 'cheong', 'cho'].every((k) => keys.has(k))) top('dan3', 1);
    }
    if (res && res.type === 'ghostStop' && res.dokbak && !g.over) r.dokbak = 1;
  }
  if (g.over) { r.over = 1; if (g.mode === 'daily' && !/엎고/.test(g.over.reason || '')) stat().daily = (stat().daily || 0) + 1; }
}

// ───────────────────────── 판정 ─────────────────────────
let due = false, judging = false;
onSaved(() => { if (due || judging) return; due = true; setTimeout(judge, 0); });
/** 이룬 것을 적고, 적은 다음에 냥을 더한다. 이미 적힌 것은 건너뛰므로 몇 번을 불러도 한 번만 준다 */
function judge() {
  due = false; if (window.__HOLD__) return;
  const before = JSON.stringify(stat()), won = [], game = live(); if (game) observe(game);
  top('open', TALISMANS.filter((t) => collected(meta,t)).length);
  const c = stat(), run = game && c.run && last === game ? c.run : null; meta.deeds ||= {}; meta.deedSets ||= {};
  for (let more = true; more;) {
    more = false;
    for (const d of DEEDS) {
      if (meta.deeds[d.id]) continue;
      let val = 0; try { val = d.now(meta, game, c) || 0; } catch { continue; }
      if (val >= d.goal) { meta.deeds[d.id] = today(); meta.vault = (meta.vault || 0) + d.gift; run?.got.push(d.id); won.push({ card: d.card, name: d.name, gift: d.gift }); more = true; }
    }
  }
  for (const s of DEED_SETS) if (!meta.deedSets[s.id] && s.need.every((id) => meta.deeds[id])) { meta.deedSets[s.id] = today(); meta.vault += s.gift; won.push({ card: DEED_BY_ID[s.need[0]].card, name: `${s.name} 완성`, gift: s.gift, set: true }); }
  if (won.length || JSON.stringify(c) !== before) { judging = true; try { saveMeta(); } finally { judging = false; } }
  if (won.length) {
    // 뽑기 직후에도 부적 창에 보이는 잔액과 구매 가능 여부를 최신으로 맞춘다.
    document.dispatchEvent(new CustomEvent('hwatu-deed-award', {detail:{amount:won.reduce((sum,d)=>sum+d.gift,0)}}));
    queue.push(...won); if (!timer) timer = setInterval(tick, 140);
  }
}
/** 판 밖에서 센 것 (타이틀의 하루 로또) */
export function deedCount(k, n = 1) { const c = stat(); c[k] = (c[k] || 0) + n; saveMeta(); }
/** 이번 런에 이룬 업적 아이디. 정산 화면이 "이번 밤에 뒤집은 패"로 쓴다 */
export function newDeeds() { if (isFixed(game)) return []; if (game && !window.__HOLD__) judge(); const r = stat().run; return r && (!game || r.seed === game.seed) ? [...r.got] : []; }

// 상태만 봐서는 모르는 것 셋만 연출에서 엿듣는다
function listen(k, f) { const o = H[k]; if (typeof o !== 'function') { console.warn('업적: 이벤트 처리기가 없다', k); return; } H[k] = function (e) { try { if (live() && !window.__HOLD__) { runOf(game); f(e); saveMeta(); } } catch (err) { console.error('업적', k, err); } return o.call(this, e); }; }
whenReady(() => { // 모듈이 서로를 부르므로 다 실린 뒤에 감싼다
  listen('rent', () => { if (game.round >= 2 && !game.over && game.nyang < 500 * (game.scale || 1)) top('nick', 1); });
  listen('revive', () => { stat().run.revive = 1; });

});

// ───────────────────────── 알림 ─────────────────────────
mount('#stage', '<div id="deed-pop" hidden aria-live="polite"><div class="dp-card"><i class="dp-back"></i><i class="dp-face"></i></div><div class="dp-text"><em></em><b></b><span></span></div></div>');
const queue = []; let timer = 0, calm = 0, shown = 0, cur = null;
/** 신내림과 보너스 연쇄, 백 개의 눈, 보스 강림 컷신, 할머니가 패를 빌려주는 장면, 산 물건이 날아가는 동안: 끝날 때까지 미루고, 떠 있던 알림도 비켜 준다 */
const grand = () => !!$('#scr-battle:is(.gut-on, .gut-hundred, .ty-entering, .ty-letterbox), #ov-yeomra.on, #ty-confirm:not([hidden]), #yc-confirm:not([hidden]), #chain-num, #lend, .buyfly');
const HOLD_MS = 2600, up = (id) => { const n = $('#' + id); return !!n && !n.hidden; };
/** 큰 연출이나 고르는 창이 떠 있으면 기다린다 */
const blocked = () => busy || grand() || up('toast') || !!$('#boss-intro, #bonus-mix, #lowspec-bar') || (up('scr-shop') && !!$('#shop-tip, #tali-tip:not([hidden])')) /* 읽고 있는 물건 설명을 덮지 않는다 */ || door.shut || window.__HOLD__ || document.hidden || !!$('dialog[open], #hint-tip:is(.asking,.brief,.hand-detail):not([hidden])') || ['ov-gostop', 'ov-choice', 'ov-panend', 'ov-count', 'banner', 'tut', 'guardian', 'jar', 'fuse', 'oracle-pop'].some(up);
const NUM = ['', '하나를', '둘을', '셋을', '넷을', '다섯을', '여섯을', '일곱을', '여덟을', '아홉을', '열을'];
function tick() {
  const box = $('#deed-pop');
  if (up('scr-result')) { queue.length = 0; cur = null; calm = 0; box.hidden = true; clearInterval(timer); timer = 0; return; } // 정산은 "이번 밤에 뒤집은 패" 현판이 대신 보여 준다
  const at = ($$('.screen').find((s) => !s.hidden)?.id || '').replace('scr-', ''), no = blocked();
  if (cur) {
    const t = performance.now() - shown; // 창이 덮치면 비켜 준다. 채 읽기도 전이면 나중에 다시 보인다
    if (t > HOLD_MS || up('toast') || grand() || at !== box.dataset.at || (no && !busy)) { if (t < 1100 || up('toast') && t < 1750) queue.unshift(...cur); cur = null; calm = 0; box.classList.add('out'); setTimeout(() => { if (!cur) box.hidden = true; }, 220); }
    return;
  }
  if (!queue.length) { clearInterval(timer); timer = 0; return; }
  calm = no ? 0 : calm + 1; if (calm < 3) return;
  cur = queue.length > 3 ? queue.splice(0) : queue.splice(0, 1); shown = performance.now(); const a = cur[0], n = cur.filter((x) => !x.set).length, many = cur.length > 1, sum = cur.reduce((s, x) => s + x.gift, 0);
  $('.dp-face', box).style.backgroundImage = `url('${art(cardDef(a.card).img)}')`; $('em', box).textContent = many ? '뒤집힌 화투판' : a.set ? '화투판 족보' : '업적'; $('b', box).textContent = many ? `업적 ${NUM[n] || n + '개를'} 이뤘다` : a.name; $('span', box).innerHTML = `시주함 <strong>+${fmt(sum)}냥</strong>`;
  box.className = [a.set || many ? 'big' : '', 'at-' + at].join(' '); box.dataset.at = at; box.hidden = false; void box.offsetWidth; box.classList.add('go'); audio.flip?.(); haptic([12, 18, 16], 1); const group=cur; setTimeout(() => { if (cur===group && !blocked()) audio.seal?.(); }, 330);
}
whenReady(() => { due = true; setTimeout(judge, 0); }); // 이미 이뤄 놓은 기록도 켜자마자 챙겨 준다

// ───────────────────────── 도감의 업적 칸 ─────────────────────────
const X0 = 12, STEP = 64, CW = 54, CH = 81, Y0 = 31, ROW = 88; let sel = null;
const place = (d) => { const [, m, k] = d.card.match(/c(\d+)_(\d)/); return [+m - 1, +k - 1]; };
export const deedCount48 = () => [DEEDS.filter((d) => meta.deeds?.[d.id]).length, DEEDS.length];
const progress = (d) => { let v = 0; try { v = d.now(meta, live() && !game.over ? game : null, stat()) || 0; } catch { /* 옛 기록 */ } return Math.min(d.goal, v); };
/** isNew(id): 아직 보지 않은 새것인가 */
export function drawDeeds(body, isNew = () => false) {
  const board = el('div', 'db'), sets = el('div', 'dset'), left = el('div', 'dleft'), side = el('div', 'tx-side tex dside'); left.append(board, sets); body.append(left, side);
  for (let m = 1; m <= 12; m++) { const h = el('span', 'dm', `${m}월`); h.style.left = X0 + (m - 1) * STEP + 'px'; board.appendChild(h); }
  const full = DEED_SETS.filter((s) => s.need.every((id) => meta.deeds?.[id])), lit = new Set(full.flatMap((s) => s.need));
  const mid = (id) => { const [c, r] = place(DEED_BY_ID[id]); return [X0 + c * STEP + CW / 2, Y0 + r * ROW + CH / 2]; };
  board.insertAdjacentHTML('beforeend', `<svg class="dthread" viewBox="0 0 788 392">${full.map((s) => { const p = s.need.map((id) => mid(id).join()).join(' '); return `<polyline class="t1" points="${p}"/><polyline class="t2" points="${p}"/>`; }).join('')}</svg>`);
  const choose = (d) => { sel = d.id; for (const n of $$('.dc', board)) { const on = n.dataset.id === d.id; n.classList.toggle('on', on); n.setAttribute('aria-pressed', String(on)); } const s = DEED_SETS.find((x) => x.need.includes(d.id)); for (const n of $$('.dc', board)) n.classList.toggle('kin', !!s && s.need.includes(n.dataset.id)); for (const n of $$('.ds', sets)) n.classList.toggle('on', !!s && n.dataset.id === s.id); drawSide(side, d); };
  for (const d of DEEDS) {
    const [c, r] = place(d), done = !!meta.deeds?.[d.id], p = progress(d) / d.goal, near = !done && p >= 0.8, b = el('button', `dc${done ? ' done' : near ? ' near' : ''}${lit.has(d.id) ? ' lit' : ''}`); b.type = 'button'; b.dataset.id = d.id; b.dataset.f = 'd' + d.id; b.setAttribute('aria-label', `${d.name}, ${done ? '이뤘다' : '아직'}`);
    b.style.left = X0 + c * STEP + 'px'; b.style.top = Y0 + r * ROW + 'px'; b.innerHTML = (done || near ? `<i class="face" style="background-image:url('${art(cardDef(d.card).img)}')"></i>` : '') + (done ? '' : '<i class="back"></i>') + (lit.has(d.id) ? '<i class="ic ic-knot"></i>' : '') + (isNew(d.id) ? '<b class="newmark">새</b>' : '');
    b.addEventListener('click', () => { audio.ui(); haptic(6); choose(d); }); b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') audio.hover(); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) choose(d); }); board.appendChild(b);
  }
  for (const s of DEED_SETS) {
    const n = s.need.filter((id) => meta.deeds?.[id]).length, all = n === s.need.length, b = el('button', 'ds tex' + (all ? ' full' : ''), `<div class="dsc">${s.need.map((id) => `<i style="background-image:url('${art(meta.deeds?.[id] ? cardDef(DEED_BY_ID[id].card).img : 'assets/cards/back.png')}')"></i>`).join('')}</div><div class="dst"><b>${s.name}<em>${n} / ${s.need.length}</em></b><p>${s.desc}</p><span>${all ? '받은 덤' : '덤'} <strong>${fmt(s.gift)}냥</strong></span></div>`);
    b.type = 'button'; b.dataset.id = s.id; b.dataset.f = 's' + s.id; b.addEventListener('click', () => { audio.ui(); haptic(6); choose(DEED_BY_ID[s.need.find((id) => !meta.deeds?.[id]) || s.need[0]]); }); sets.appendChild(b);
  }
  // 처음에는 다음 목표를 보여 준다: 거의 다 온 것, 없으면 가장 쉬운(덤이 적은) 것
  const p = (d) => { const v = progress(d) / d.goal; return v >= 0.8 ? v : 0; }, open = DEEDS.filter((d) => !meta.deeds?.[d.id]).sort((a, b) => p(b) - p(a) || a.gift - b.gift); choose(DEED_BY_ID[sel] || DEEDS.find((d) => isNew(d.id)) || open[0] || DEED_BY_ID.heir);
}
function drawSide(side, d) {
  const when = meta.deeds?.[d.id], v = progress(d), [c] = place(d), s = DEED_SETS.find((x) => x.need.includes(d.id));
  side.innerHTML = `<div class="dv${when ? ' done' : ''}"><i style="background-image:url('${art(when ? cardDef(d.card).img : 'assets/cards/back.png')}')"></i></div>
    <div class="ts-text"><h3>${d.name}</h3><div class="ts-tag"><b>${c + 1}월 ${MONTH_NAMES[c + 1]}</b>${s ? `<b class="q3">${s.name} 패</b>` : ''}</div><p>${d.desc}</p></div>
    <div class="ts-foot">${when ? `<span><i class="ic ic-seal"></i>${String(when).replace(/-/g, '.')}에 뒤집었다</span>` : `<span>${d.goal > 1 ? `<b>${fmt(v)}</b> / ${fmt(d.goal)}` : '아직 이루지 못했다'}</span><div class="ts-bar"><i style="width:${(v / d.goal) * 100}%"></i></div>`}<span class="dgift">${when ? '받은 냥' : '받을 냥'} <b>${fmt(d.gift)}냥</b></span></div>`;
}
