import { HOW, linkWords } from '../link-words.js?v=r349';
// 긴 연쇄 — 주인공은 카드다. 부른 패가 번쩍이고, 불린 패가 손이나 더미에서 저절로 튀어나가 같은 그림에 철썩 붙고, 더미에서 새 패가 날아와 손에 꽂히고, 그 패가 또 나간다.
// 이벤트 하나(link)가 고리 하나다. 불과 피는 그 뒤를 받친다. 움직임은 옮기기·키우기·투명도만 쓴다.
// { t:'link', n, kind:'draw'|'flip'|'steal'|'charm', by:{ uid, id, src:'bonus'|'card'|'talisman' }, card, from:'hand'|'deck'|'pile', takes:[uid], how, draws:[{ card, from }], pi, score, steal:{ hits:[{ i, n }], total }, out:[i], nyang, peak:'글' }
// { t:'linkEnd', n, pi, nyang, out, steal }
import { $, $$, el, fmt, stage, art, vfx, audio, game, onGameChanged, meta, saveMeta, spd, lrect, shake, flash, isReducedMotion, haptic } from '../core.js?v=r349';
import * as V from './view.js?v=r349';
import { roll, kick, still, fitText, pyre } from './overlays.js?v=r349';
import { gutLink, gutEnd, impact, spread, drain } from './gut.js?v=r349';
import { bonusCard } from '../ui/bonuscard.js?v=r349';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r349';
import { FACE } from '../granny.js?v=r349';
import { BONUS_BY_ID, SETS } from '../data/bonus.js?v=r349';

/** 고비: 5 · 10 · 20 · 30 … 한 번 숨을 멈췄다가 더 크게 */
export const isPeak = (n) => n === 5 || (n >= 10 && n % 10 === 0);
/** 고리 하나의 길이(ms). 다섯까지는 하나씩 또렷이, 그 뒤로 점점 빨라진다: 5고리 3초 · 10고리 6초 · 20고리 10초 · 40고리 15초 */
const GAP = (n) => (n <= 5 ? 520 : n <= 10 ? 490 : n <= 20 ? 310 : n <= 40 ? 160 : 135);
/** 네 고리의 빛: 뽑기 금빛 · 뒤집기 붉은빛 · 강탈 핏빛 보라 · 부적 푸른빛 */
const HUE = { draw: 'gold', flip: 'red', steal: 'purple', charm: '#5fd8ff' };

/** K: events.js 가 빌려주는 도구 { S, H, piPt, ghostPt, cellFlash, claimSlot, floorCard, overlapPos, putCard, centerOf, capView } */
export function chainFx(K) {
  const { S, H, piPt, ghostPt, cellFlash, claimSlot, floorCard, overlapPos, putCard, centerOf, capView } = K;
  let L = null, legs = null; // 지금 도는 연쇄. null 이면 없다. legs 는 보너스를 내고 쉬는 동안 이어 두는 셈
  const raw = (ms) => new Promise((r) => setTimeout(r, ms)), rate = () => spd() * (L?.fast ? 5 : 1), glow = () => meta.settings.flash, jolt = () => meta.settings.shake;
  /** 도중에 눌러도 그 자리에서 빨라지는 기다림 */
  async function rest(ms) { let left = ms, t = performance.now(); while (left > 0.5 && L && !L.skip) { await raw(Math.min(left / rate(), 40)); const n = performance.now(); left -= (n - t) * rate(); t = n; } }
  const run = (node, frames, ms, o = {}) => node.animate(frames, { duration: Math.max(1, ms / rate()), easing: 'ease-out', ...o });

  // ── 누르기 ── 누르고 있으면 빨리 감고, 짧게 한 번 누르면 다음 고비로 건너뛴다
  const mine = (ev) => !ev.target.closest?.('dialog, #hud button, .dlg') && !$('dialog[open]');
  function listen() {
    let down = 0; const stop = (ev) => { ev.preventDefault?.(); ev.stopImmediatePropagation(); }, isKey = (ev) => /^(Space|Enter|NumpadEnter|Arrow\w+|Digit\d|Minus|Equal|BracketLeft|BracketRight|Backslash)$/.test(ev.code) && !ev.ctrlKey && !ev.altKey && !ev.metaKey;
    const on = (ev) => { if (!L || !mine(ev) || (ev.type === 'keydown' && !isKey(ev))) return; stop(ev); if (ev.repeat || down) return; down = performance.now(); L.fast = true; vfx.chainRate = 5; stage.classList.add('linkfast'); };
    const off = (ev) => { if (!down) return; if (ev.type === 'keyup' && !isKey(ev)) return; const tap = ev.type !== 'blur' && ev.type !== 'pointercancel' && performance.now() - down < 220; down = 0; vfx.chainRate = 1; if (!L) return; L.fast = false; stage.classList.remove('linkfast'); if (tap && performance.now() - L.t0 > 350) L.skip = true; }, eat = (ev) => { if (L && mine(ev)) stop(ev); };
    const onVis = () => { if (document.hidden) off({ type: 'blur' }); };
    const l = [['pointerdown', on], ['keydown', on], ['pointerup', off], ['pointercancel', off], ['keyup', off], ['blur', off], ['click', eat]]; for (const [t, f] of l) window.addEventListener(t, f, true); document.addEventListener('visibilitychange', onVis); return () => { for (const [t, f] of l) window.removeEventListener(t, f, true); document.removeEventListener('visibilitychange', onVis); stage.classList.remove('linkfast'); vfx.chainRate = 1; };
  }
  function abort() {
    if (L?.unlisten) { try { L.unlisten(); } catch {} }
    L = legs = null; vfx.chainRate = 1;
    stage.classList.remove('linking', 'linkfast');
    $('#link-num')?.remove(); $('#link-origin')?.remove(); $('#link-hush')?.remove(); $('#link-end')?.remove();
    for (const x of $$('.linkcard, .link-word')) x.remove();
    $('#fx')?.style.removeProperty('--link-at');
  }
  onGameChanged(abort);

  // ── 손 ── 연쇄가 도는 동안의 손은 화면이 직접 든다. 엔진의 손은 이미 끝 상태다
  const inHand = (u) => $(`#hand .card[data-uid="${u}"]`);
  const fan = () => V.layoutHand(true); // 부채는 전투 화면의 것을 그대로 쓴다: 연쇄 앞뒤로 자리가 튀지 않는다
  function flier(c, r, face = null) { const f = el('div', 'flycard linkcard'); f.style.cssText = `left:${r.cx - 41}px;top:${r.cy - 61.5}px;width:82px;height:123px`; f.style.backgroundImage = (face || V.makeCard(c)).style.backgroundImage; if (c.bonus) f.appendChild(bonusCard(c.id, { size: 82 })); stage.appendChild(f); return f; }
  // 더미의 중심은 연쇄 중에도 고정이다. 숨긴 보너스 더미만 화투 더미에서 출발한다.
  const deckAt=from=>{
    const pile=from==='pile'&&$('#bonus-pile');
    if(pile&&!pile.hidden)return still('#bonus-pile');
    return still(from==='cap'?'#cap-pi':'#deck');
  };
  // 폭탄을 채울 때 손을 한 번만 펼친다. 세 장 모두 마지막에 보일 자리를 향해 난다.
  function prepareDraws(draws, a) {
    const hand = $('#hand');
    const slots = draws.map(({card}) => {
      if (inHand(card.uid)) return null;
      const n = V.makeCard(card);
      n.classList.remove('back');
      n.dataset.link = 1;
      n.style.transition = 'none';
      n.style.visibility = 'hidden';
      hand.appendChild(n);
      return n;
    });
    if (slots.some(Boolean)) fan();
    return slots.map(n => n && { n, a, b: V.handLanding(n) });
  }
  /** 더미에서 새 패가 날아와 손에 꽂힌다. 돌면서 앞면이 드러난다 */
  async function deal(d, ms, path) {
    if (d.call) return summon(d);
    if (path === undefined) path = prepareDraws([d], deckAt(d.from))[0];
    if (!path) return;
    const c = d.card, { a, b, n } = path, f = flier(c, a, n), dx = b.cx - a.cx, dy = b.cy - a.cy, face = f.style.backgroundImage, kid = f.firstChild;
    f.style.backgroundImage = `url('${art('assets/cards/back.png')}')`; if (kid) kid.style.visibility = 'hidden'; setTimeout(() => { f.style.backgroundImage = face; if (kid) kid.style.visibility = ''; }, (ms * 0.42) / rate()); audio.flip(!!c.bonus);
    run(f, [{ transform: 'scale(.72) rotate(-10deg)' }, { transform: `translate(${dx * 0.4}px, ${dy * 0.4 - 40}px) scale(.08, 1.1)`, offset: 0.42 }, { transform: `translate(${dx * 0.82}px, ${dy * 0.82 - 34}px) scale(1.12)`, offset: 0.76 }, { transform: `translate(${dx}px, ${dy}px) scale(.9)` }], ms, { fill: 'forwards', easing: 'linear' });
    await rest(ms); f.remove(); n.style.visibility = ''; n.style.transition = ''; run(n, [{ scale: 1.16 }, { scale: 0.97, offset: 0.6 }, { scale: 1 }], 130); audio.tack(Math.min(14, L?.n || 0));
  }

  /** 길잡이패가 부른 한 장: 더미가 부채처럼 갈라지고, 불린 패가 솟아 얼굴과 묶음을 보인 다음 손으로 들어간다. 묶음을 못 찾았으면(any) 갈라지지 않고 맨 위 한 장이 올라온다 */
  async function summon(d) {
    const c = d.card; if (inHand(c.uid)) return; const a = deckAt('pile'), group = d.call === 'group', set = SETS[BONUS_BY_ID[c.id]?.set], n = V.makeCard(c), top = { x: Math.max(470, a.cx + 40), y: a.cy - 172 }, ms = group ? 760 : 600; n.classList.remove('back'); n.dataset.link = 1; n.style.transition = 'none'; n.style.visibility = 'hidden'; $('#hand').appendChild(n); fan();
    if (group && jolt()) for (let k = 0; k < 4; k++) { const v = el('div', 'flycard linkcard'), s = (k - 1.5) * 26; v.style.cssText = `left:${a.cx - 31}px;top:${a.cy - 46}px;width:62px;height:93px;background-image:url('assets/bonus/back.png')`; stage.appendChild(v); run(v, [{ transform: 'none' }, { transform: `translate(${s}px, -34px) rotate(${s * 0.6}deg)`, offset: 0.45 }, { transform: 'none' }], 300); setTimeout(() => v.remove(), 300 / rate()); }
    audio.flip(true); vfx.ring?.(a.cx, a.cy, group ? 170 : 110, 'gold'); await rest(group ? 150 : 40); const b = V.handLanding(n), f = flier(c, a, n), at = (x, y) => `translate(${x - a.cx}px, ${y - a.cy}px)`; f.style.zIndex = 62;
    run(f, jolt() ? [{ transform: 'scale(.76)' }, { transform: `${at(top.x, top.y)} scale(1.6)`, offset: 0.26 }, { transform: `${at(top.x, top.y)} scale(1.5)`, offset: 0.7, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: `${at(b.cx, b.cy)} scale(.9)` }] : [{ transform: at(top.x, top.y), opacity: 0 }, { transform: at(top.x, top.y), opacity: 1, offset: 0.2 }, { transform: at(top.x, top.y), opacity: 1, offset: 0.8 }, { transform: at(top.x, top.y), opacity: 0 }], ms, { fill: 'forwards' });
    word(group && set ? `${set} 묶음 한 장!` : '아무 보너스 한 장', { x: top.x + 60, y: top.y - 48 }, group ? 6 : 0, ms * 0.85); if (group) { vfx.burst(top.x, top.y, 8, 'soul', 14); vfx.ring?.(top.x, top.y, 210, 'gold'); } await rest(ms); f.remove(); n.style.visibility = ''; n.style.transition = ''; run(n, [{ scale: 1.16 }, { scale: 0.97, offset: 0.6 }, { scale: 1 }], 130); audio.tack(3);
  }

  const favors = {
    h_bojagi: '바닥패와 같은 달 석 장으로 갈라져 터진다',
    h_bojagi2: '두 번 맞을 때까지 뒤집는다',
    h_bojagi3: '한 번 맞을 때까지 뒤집는다',
    h_buchae: '바닥패와 같은 달 석 장으로 갈라져 터진다',
    h_binyeo: '바닥패와 같은 달 석 장으로 갈라져 터진다'
  };
  const elevatedHint = (why) => why?.startsWith('할머니의 ') && why.endsWith('보너스패 획득') ? '할머니의 손길' : (why?.split('\n')[1]?.replace('→ ', '') || '할머니의 손길');
  function explain(e) {
    const b = e.by, own = BONUS_BY_ID[e.card?.id];
    if (own?.lent) L.favor = own.name;
    else if (e.action === 'bonus' && e.from === 'hand' && !b) L.favor = null;
    if (e.bare) return;
    const {source,action} = linkWords(e);
    if(!L.firstName) L.firstName=own?.name || (b?.src==='bonus' && BONUS_BY_ID[b.id]?.name) ||
      (b?.src==='talisman' && TALISMAN_BY_ID[b.id]?.name) || (e.card?.month ? e.card.month+'월 패' : source);
    // 화면 중앙에 패가 쌓여도 불러낸 패는 별도로 보인다. 비공개 패는 쓰지 않는다.
    L.caller=b?.src==='bonus'?BONUS_BY_ID[b.id]:!b&&e.action==='bonus'?own:null;
    L.why = source + (action ? '\n→ ' + action : '');
  }
  async function grace(e) {
    const id = e.card.id;
    const bossHalmae = !!(game?.yeomraP2?.stage === 'halmae' || game?.bossActive || game?.isYeomra1);
    const portrait = bossHalmae ? 'assets/boss/halmae_block.png' : FACE.laugh;
    const subLead = bossHalmae ? '삼신할매의 가호' : '이 판은 내가 돕겠다';
    const panel = el('div', 'grace-call' + (bossHalmae ? ' halmae-grace' : ''), `<img src="${portrait}" alt=""><div><small>${subLead}</small><strong>${L.favor}</strong><span>${favors[id] || '할머니가 손을 보탠다'}</span></div>`);
    panel.appendChild(bonusCard(id, { size: 128 })); stage.appendChild(panel);
    try {
      audio.gong(1);
      if (glow()) vfx.ring?.(640, 350, 430, 'gold');
      run(panel, jolt() ? [{ opacity: 0, scale: 1.36 }, { opacity: 1, scale: .97, offset: .72 }, { opacity: 1, scale: 1 }] : [{ opacity: 0 }, { opacity: 1 }], 220);
      // 첫 호출은 설명을 읽을 시간을 주고, 긴 연쇄 중간에는 패가 이어지는 박자를 살린다.
      await rest(e.n > 10 ? 560 : e.n > 1 ? 900 : 1380);
      run(panel, [{ opacity: 1 }, { opacity: 0 }], 150, { fill: 'forwards' });
      await rest(150);
    } finally { panel.remove(); }
  }

  // ── 고리 수 ── 언제나 한자리. 이어질수록 자란다
  function tally(n, big = false) {
    let b = $('#link-num'); if (!b) { b = el('div', '', '<b></b><i></i><u></u>'); b.id = 'link-num'; stage.appendChild(b); } const k = Math.min(1, n / 40); b.style.setProperty('--k', k.toFixed(3)); b.dataset.heat = n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0; b.classList.toggle('one', n < 2 && !L.why); b.classList.toggle('blessing', !!L.favor); b.classList.toggle('can-speed', n >= 3); $('b', b).textContent = L.favor ? L.favor.replace('할머니의 ', '') : n === 1 ? '시작' : `${n}연쇄`; $('i', b).textContent = L.pi ? `+${fmt(L.pi)}피` : '';
    const current=$('i',b);
    if(n>=3&&L.pi&&L.linkMult>1&&!L.favor){
      const mult=el('span','link-mult','×'+fmt(L.linkMult));
      mult.setAttribute('aria-label','현재 배수 '+fmt(L.linkMult)+'배');
      current.appendChild(mult);
      current.dataset.long=String(current.textContent.length>11);
    }
    $('u', b).textContent = L.favor ? (elevatedHint(L.why)) : L.why || '';
    const live=$('#jr-cause');
    live.textContent=(L.favor ? '할머니의 도움　' : '연계　')+$('u',b).textContent.replace('\n',' ');
    live.dataset.heat=b.dataset.heat;
    let origin=$('#link-origin');
    if(!origin){
      origin=el('div');origin.id='link-origin';stage.appendChild(origin);
    }
    const caller=L.caller;
    origin.hidden=!caller;
    if(caller&&origin.dataset.id!==caller.id){
      const label=el('div'), name=el('b');
      name.textContent=caller.name;
      label.append(el('small','','연계를 부른 패'),name);
      origin.replaceChildren(bonusCard(caller.id,{size:49}),label);
      origin.dataset.id=caller.id;
    }
    // 연계판 폭은 244~246px이다. 248px 안에서 움직이도록 잡고 이전 박동만 취소한다.
    b._linkPulse?.cancel();
    b._linkPulse = run(b, jolt()
      ? [{ scale: 1.008 }, { scale: big ? .91 : .95, offset: .6 }, { scale: 1 }]
      : [{ opacity: .6 }, { opacity: 1 }], big ? 420 : 170);
  }
  // 긴 고비 문구가 나올 때마다 무대 전체의 레이아웃을 다시 계산하지 않고 글자 폭만 잰다.
  let meter;
  function wordSize(text,size){
    if(text.length<=8)return size;
    meter??=document.createElement('canvas').getContext('2d');
    if(!meter)return Math.min(size,Math.floor(620/text.length));
    meter.font='900 '+size+'px HwatuHead, Hwatu, sans-serif';
    const width=meter.measureText(text).width;
    return width>615?Math.floor(size*615/width):size;
  }
  function word(t, at, n, len = 0, big = false) { if (!big && $('.link-word.big')) return; if (big) for (const x of $$('.link-word')) x.remove(); const w = el('b', 'link-word' + (big ? ' big' : ''), t); /* 고비의 글이 서 있는 동안은 그것 하나뿐이다 */ w.style.cssText = `left:${Math.max(400, Math.min(880, at.x))}px;top:${at.y ? Math.max(250, at.y - 92) : 268}px;font-size:${wordSize(w.textContent,34 + Math.min(24,n))}px`; stage.appendChild(w); const ms = len || Math.max(260, GAP(n) * 1.1); run(w, jolt() ? [{ scale: 1.9, opacity: 0 }, { scale: 1, opacity: 1, offset: 0.25 }, { scale: 1.05, opacity: 1, offset: 0.75 }, { scale: 1.1, opacity: 0 }] : [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], ms, { fill: 'both' }); setTimeout(() => w.remove(), ms / rate() + 30); }

  // ── 먹은 짝 ── 다음 고리를 부를 때까지 겹친 채 남아 있다가, 불러 놓고 칸으로 날아간다
  function bank(p) {
    if (!p || p.done) return; p.done = true; const cv = capView(); for (const c of p.cards) { if (!cv[c.type].includes(c)) cv[c.type].push(c); const k = V.floorSlots.indexOf(c.uid); if (k >= 0) V.floorSlots[k] = null; meta.seen.cards[c.id] = 1; } V.view.pi += p.pi; K.trackTo(p.score); V.renderCaps();
  }
  // 필요한 슬롯은 먼저 비운다. 이전 패를 옮기는 DOM 변경은 다음 패의 비행 좌표를 모두 읽은 뒤 한다.
  function planRelease(p, ms) {
    if (!p || p.gone) return () => Promise.resolve();
    p.gone = true;
    if (!p.cards.length) return () => { bank(p); return Promise.resolve(); };
    for (const c of p.cards) { const k = V.floorSlots.indexOf(c.uid); if (k >= 0) V.floorSlots[k] = null; }
    const paths = p.cards.map(c => {
      const n = floorCard(c.uid), id = '#cap-' + c.type;
      return n && { n, a: lrect(n), box: $(id), b: still(id) };
    });
    return () => Promise.all(p.cards.map(async (c, j) => { if (!paths[j]) return; const { n, a, box, b } = paths[j], f = flier(c, a, n), dx = b.cx - a.cx, dy = b.cy - a.cy; n.remove(); run(f, [{ transform: 'scale(1)' }, { transform: `translate(${dx * 0.12}px, ${dy * 0.12 - 22}px) scale(1.06)`, offset: 0.25 }, { transform: `translate(${dx}px, ${dy}px) scale(.34)` }], ms, { delay: (j * 24) / rate(), fill: 'both', easing: 'cubic-bezier(.5,0,.8,.6)' }); await rest(ms + j * 24); f.remove(); kick(box, 'bump'); })).then(() => bank(p));
  }
  function release(p,ms){ return planRelease(p,ms)(); }
  /** 연쇄가 끊기거나 건너뛸 때: 남은 짝을 바로 칸에 넣는다 */
  function drop(p) { if (!p) return; if (!p.gone) { p.gone = true; for (const c of p.cards) floorCard(c.uid)?.remove(); } bank(p); }

  // ── 강탈과 파산 ──
  function rob(e, ms) {
    const h = e.steal?.hits || []; if (!h.length || !L) return; const t = piPt(), n = e.steal.total ?? h.reduce((a, x) => a + x.n, 0), box = $('#cap-pi'); L.got += n; S.stolen += n / (game?.pan?.piX || 1);
    // 좌표를 먼저 읽는다. 연쇄 중에는 매번 모든 초상의 변형을 겹치지 않고 강조할 자리만 순환한다.
    const sources=h.map(x=>({...ghostPt(x.i),n:x.n}));
    const each=Math.max(1,Math.ceil(h.length / 26));
    for(let k=(e.n||0)%each;k<h.length;k+=each){
      if(glow())cellFlash(h[k].i);
      if(jolt())drain(h[k].i,0,Math.min(400,ms)/rate());
    }
    kick(box,'bump');
    const landMs=vfx.chainRob(sources,t,{n:e.n,ms});
    audio.steal(Math.min(100,n), landMs || ms/rate());
  }
  function fell(e) { if (!e.out?.length || !L) return; const l = e.out, pan = L.pan, gap = Math.min(24, 200 / l.length); for (const i of l) { V.pendingOut.add(i); L.out.add(i); } if (l.length >= 40 && !L.skip) { L.wipe = vfx.chainWipe(l.map((i) => ghostPt(i)), { ms: 1500, at: L.at, onOut: (k) => { if (game?.pan !== pan) return; V.stampGhost(l[k], 'pasan'); if (k % 4 === 0) audio.stamp(); } }); return; } l.forEach((i, k) => setTimeout(() => { if (game?.pan !== pan) return; V.stampGhost(i, 'pasan'); const p = ghostPt(i); if (k % 2 === 0) vfx.ring?.(p.x, p.y, 84, 'red'); if (k % 3 === 0) audio.stamp(); }, (k * gap) / rate())); }

  // ── 고비 ──
  async function peak(e, at) {
    const l = L; if (!l) return;
    const n = e.n, k = rate(), lead = !l.favor && audio.chainHush?.(n, l.fast);
    const ms = lead > 0 && !l.fast ? lead * spd() : 320;
    const dark = el('div'); dark.id = 'link-hush'; stage.appendChild(dark); run(dark, [{ opacity: 0 }, { opacity: 1 }], 90, { fill: 'forwards' });
    for (const u of [e.card?.uid, ...(e.takes || [])]) { const c = u != null && floorCard(u); if (c) run(c, jolt() ? [{ scale: 1 }, { scale: 1.16 }] : [{}, {}], ms, { easing: 'ease-in' }); } await rest(ms); dark.remove(); if (L !== l) return;
    if (!l.favor) audio.chainPeak?.(n, true);
    vfx.rite('peak',at,{n}); vfx.chainPeak(n, at); shake(true); if (glow()) flash(n >= 10); if (!audio.chainPeak || l.favor) { audio.gong(2); audio.boom(); } tally(n, true); spread(Math.max(8, n), at); const prize = () => { if (L === l && e.peak) word(e.peak, { x: 640, y: 0 }, 30 + n * 0.3, 700, true); }; if (n < 20) prize(); await gutLink(n, true, e.peak ? (n >= 20 ? 860 : 0) : 0); if (L !== l) return; if (n >= 20) { if ($('#gut-come')) setTimeout(prize, 170 / spd()); else prize(); } /* 신내린 얼굴이 물러난 뒤에 상을 말한다 */ await rest(90);
  }

  // ── 고리 하나 ──
  function begin() {
    const keepLegs = legs;
    if (L) abort();
    legs = keepLegs;
    const p = game.pan, k = (meta.seen.linkTip = meta.seen.linkTip || 0); L = { t0: performance.now(), n: 0, pi: 0, got: 0, nyang: 0, out: new Set(), at: S.at || { x: 640, y: 380 }, pair: null, jobs: [], said: new Set(), hand: new Map(), fast: false, skip: false, late: 0, tip: k < 3, pan: p, from: S.track?.from }; if (k < 3) { meta.seen.linkTip = k + 1; saveMeta(); }
    if (legs && legs.pan === p && legs.turn === p.turn) for (const q of ['out', 'got', 'pi', 'nyang', 'from', 'favor', 'why', 'firstName', 'bigTake','brights']) L[q] = legs[q]; legs = null; L.unlisten = listen(); H._unchain?.(1); $('#jr-cause').textContent='';$('#link-origin')?.remove(); $('#fx').style.removeProperty('--link-at'); stage.classList.add('linking'); fan(); return L;
  }
  const note = (e) => {
    if(e.pi>0 && (!L.bigTake || e.pi>L.bigTake.pi))L.bigTake={pi:e.pi,n:e.n,how:HOW[e.how]||''};
    L.n = S.chain = e.n; L.linkMult=e.score?.mult; S.rush = Math.max(0.25, GAP(e.n) / 520); L.pi = e.sum ? e.sum.pi : L.pi + (e.pi || 0); L.nyang = e.sum ? e.sum.nyang : L.nyang + (e.nyang || 0); }, capOf = (e) => e.cap ?? (e.card?.bonus ? 0 : e.pi || 0);
  /** 고리에 딸린 일(배수, 다음 피, 냥, 잠재우기 …)은 카드의 흐름을 붙들지 않고 곁에서 뜬다 */
  function aside(e) { L.score = e.score || L.score; if (e.pi < 0 && capView().yeol.concat(e.cards || [], (e.takes || []).map((u) => V.cardFace(u))).some((c) => c?.month === 9 && c.type === 'yeol')) K.pop('국진을 열끗으로 센다', 640, 578, 'jokbo hold'); /* 바닥패와 손패 사이의 빈 띠. 왼쪽에는 고리 수와 보너스 더미가 있다 */ /* 피보다 열끗이 이로워지면 쌍피 몫이 빠진다 */ for (const x of e.sides || []) { if (x.t === 'bonusShuffle') { const p = deckAt('pile'); word('다시 섞는다', { x: p.cx, y: p.cy }, 0, 600); kick($('#bonus-pile'), 'bump'); audio.whoosh(); continue; } const key = x.t === 'talisman' ? `${x.id}${(x.label || '').replace(/[\d.,]+/g, '')}` : x.t === 'rivalBroken' ? `깨짐${x.name}` : x.t === 'lucky' ? x.t : '', y = L.n >= 10 && key ? { ...x, calm: true, mute: L.said.has(key) } : x; if (key) L.said.add(key); /* 열 고리부터 같은 글은 한 번만. 나머지는 부적의 번쩍임으로 말한다 */ if (H[x.t]) L.jobs.push(Promise.resolve().then(() => H[x.t](y)).catch((err) => console.error('연출 오류', x.t, err))); } }
  /** 건너뛰는 고리: 패만 제자리에 놓고 지나간다. 셈은 빠짐없이 한다 */
  async function dash(e) {
    drop(L.pair); note(e); for (const x of e.cards || [e.card]) inHand(x?.uid)?.remove(); const eat = (e.takes || []).map((u) => V.cardFace(u)).filter(Boolean); if (e.card && !e.card.bonus) { V.unhold(e.card.uid); if (eat.length) { for (const c of eat) floorCard(c.uid)?.remove(); drop({ cards: [...eat, ...(e.cards || [e.card])], pi: capOf(e), score: e.score }); } else { putDown(e.card); bank({ cards: [], pi: capOf(e), score: e.score }); } }
    else { if (e.card) await V.layBonus(e.card, null, { ms: 1, own: true }); if (e.card) V.laid.set(+e.card.uid, { c: e.card, on: true }); bank({ cards: [], pi: capOf(e), score: e.score }); } L.pair = null; aside(e); if (e.steal) { L.got += e.steal.total || 0; S.stolen += (e.steal.total || 0) / (game?.pan?.piX || 1); for (const h of e.steal.hits.slice(0, 8)) cellFlash(h.i, glow() ? undefined : 'none'); } fell(e);
    for (const d of e.draws || []) { const n = V.makeCard(d.card); n.classList.remove('back'); n.dataset.link = 1; $('#hand').appendChild(n); } fan(); tally(e.n); audio.tick?.(e.n % 12); await raw(16);
  }
  function putDown(c) { const n = V.makeCard(c), p = V.slotPos(claimSlot(c.uid)); n.classList.remove('back'); putCard(n, p); $('#floor').appendChild(n); return n; }

  async function link(e) {
    if (!L || L.pan !== game.pan) begin();
    const l = L; if (!l) return;
    explain(e);
    if(e.lit) {
      const url=BONUS_BY_ID[e.card?.id]?.img;
      if(url){const cards=l.brights||=[]; if(!cards.includes(url)&&cards.length<6)cards.push(url);}
    }
    if (e.action === 'bonus' && BONUS_BY_ID[e.card?.id]?.lent && !l.skip) { await grace(e); if (L !== l) return; }
    const top = isPeak(e.n) && e.last !== true && !e.bare; if (l.skip && !top && !e.last) return dash(e); const hop = l.skip; l.skip = false; if (hop) { drop(l.pair); l.pair = null; }
    const t0 = performance.now(), G = GAP(e.n) * (e.bare ? (l.bare ? 0.3 : 0.55) : 1), hue = HUE[e.kind] || 'gold', heat = Math.min(1, e.n / 30), c = e.card, back = l.pair; note(e); l.bare = !!e.bare; /* 짝 없이 깔리는 뒤집기가 이어지면 후루룩 넘어간다 */
    // 1. 부른 패가 번쩍이고 불씨 한 줄기가 불린 패로 건너간다
    if (c && !c.bonus && e.from === 'hand' && e.by?.src === 'bonus' && game.lead && e.by.id === game.lead && !l.dry) { l.dry = true; word('더미가 비어 화투가 나간다', l.at, 0, 620); } /* 길잡이패가 부를 보너스가 하나도 없었다 */ const call = Math.min(130, G * 0.24), wait = c && l.hand.get(c.uid); if (wait) { await wait; if (L !== l) return; } const node = c && !['deck', 'pile', 'cap'].includes(e.from) ? inHand(c.uid) : null, src = node ? V.handLanding(node) : c ? deckAt(e.from) : null, by = e.by;
    const from = by?.src === 'talisman' ? V.fireTalisman(by.uid) : by?.src === 'mark' && $('#link-num') ? { x: 116, y: 560 } : by?.uid != null && floorCard(by.uid) ? (({ cx: x, cy: y }) => ({ x, y }))(V.floorLanding(floorCard(by.uid))) : l.at; if (by && src) { for (let k = 0; k < 3; k++) vfx.stream('soul', from, { x: src.cx, y: src.cy }, { delay: k * 14, dur: call, size: 22, tint: hue === 'gold' || hue === 'red' ? hue : 'gold', clear: false }); vfx.ring?.(from.x, from.y, 120 + heat * 60, hue); }
    if (by && by.src !== 'talisman' && by.src !== 'mark') for (const u of new Set([by.uid, ...((back?.cards || []).some((x) => x.uid === by.uid) ? back.cards.map((x) => x.uid) : [])])) { const n = floorCard(u); if (n) run(n, glow() ? [{ filter: 'brightness(1)', scale: 1 }, { filter: 'brightness(1.55)', scale: 1.18, offset: 0.4 }, { filter: 'brightness(1)', scale: 1 }] : [{ scale: 1 }, { scale: 1.16, offset: 0.4 }, { scale: 1 }], call * 1.3); }
    if (node) run(node, [{ translate: '0 0', scale: 1 }, { translate: '0 -44px', scale: 1.2 }], call, { fill: 'forwards', easing: 'cubic-bezier(.2,.8,.3,1)' }); if (node) node.style.zIndex = 60; if (by || node) { await rest(call); if (L !== l) return; }
    const send=planRelease(back, Math.max(150, Math.min(260, G * 0.7))); l.pair=null;
    if (!c) { // 패가 움직이지 않는 고리
      l.jobs.push(send());
      audio.chainLink?.(e.n, e.kind); const again = e.again && [...V.laid.values()].reverse().find((x) => x.c.id === e.again), n = again && floorCard(again.c.uid); if (n) { const r = lrect(n); l.at = { x: r.cx, y: r.cy }; n.style.zIndex = 14; run(n, [{ scale: 1, translate: '0 0' }, { scale: 1.5, translate: '0 -26px', offset: 0.45 }, { scale: 0.95, translate: '0 0', offset: 0.85 }, { scale: 1 }], Math.min(320, G * 0.8)); vfx.ring?.(r.cx, r.cy, 210, 'gold'); word('한 번 더!', l.at, e.n); audio.slap(0.7); } else if (e.tali != null) { const p = V.fireTalisman(e.tali); l.at = { x: p.x, y: p.y + 60 }; vfx.ring?.(p.x, p.y, 130, hue); } else if (HOW[e.how]) word(HOW[e.how], l.at, e.n);
      rob(e, G * 0.7); fell(e); tally(e.n); aside(e); l.pair = { cards: [], pi: capOf(e), score: e.score }; await tail(e, t0, e.tick ? Math.min(G, 160) : G, l.at, top); return;
    }
    // 2. 손이나 더미에서 저절로 튀어나가 같은 그림에 붙는다
    const fly = Math.min(e.kind === 'flip' ? 230 : 180, G * (e.kind === 'flip' ? 0.42 : 0.33)); let at, card;
    if (c.bonus) {
      const r = node ? lrect(node) : src; l.jobs.push(send()); node?.remove(); fan(); audio.whoosh(); V.laid.set(+c.uid, { c, on: true }); at = await V.layBonus(c, { x: r.cx, y: r.cy }, { ms: fly / (rate() / spd()), own: true, scale: 1.1 }); if (L !== l) return; card = floorCard(c.uid); S.src.set(c.id, { uid: +c.uid, name: c.name }); l.pair = { cards: [], pi: capOf(e), score: e.score }; /* 보너스가 그 자리에서 뜯은 피도 함께 센다 */ /* 보너스 고리의 점수도 다음 고리를 부를 때 오른다 */
    } else {
      const eat = (e.takes || []).map((u) => V.cardFace(u)).filter(Boolean), tgt = eat.length ? floorCard(eat[0].uid) : null, p = tgt ? overlapPos(tgt, 0) : V.slotPos(claimSlot(c.uid)); at = centerOf(p); const r = node ? lrect(node) : src;
      // 어떤 패도 손에서 빼기 전에 함께 나가는 패의 시작점과 착지점을 전부 잡는다.
      const stack = !tgt ? [] : eat.slice(1).map((o,j) => [floorCard(o.uid), overlapPos(tgt, j + 1)]);
      const paths = (e.cards || []).slice(1).map((x, j) => {
        const q = tgt ? overlapPos(tgt, j + 1) : V.slotPos(claimSlot(x.uid)), h = inHand(x.uid);
        return { x, q, h, a: h ? lrect(h) : r, z: centerOf(q) };
      });
      l.jobs.push(send());
      const f = flier(c, r, node), dx = at.x - r.cx, dy = at.y - r.cy, s = p.s || 1;
      if (node) { node.classList.add('linkgo'); node.remove(); } audio.whoosh(); if (tgt) tgt.classList.add('linkaim');
      if (node) run(f, [{ transform: 'scale(1.08)' }, { transform: `translate(${dx * 0.55}px, ${dy * 0.55}px) scale(${1.26 + heat * 0.2}) rotate(${dx > 0 ? 7 : -7}deg)`, offset: 0.6 }, { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(3deg)` }], fly, { fill: 'forwards', easing: 'cubic-bezier(.45,0,.9,.55)' });
      else { const face = f.style.backgroundImage; f.style.backgroundImage = `url('${art('assets/cards/back.png')}')`; setTimeout(() => (f.style.backgroundImage = face), (fly * 0.45) / rate()); run(f, [{ transform: 'scale(.75) rotate(-6deg)' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 - 56}px) scale(.07, 1.35)`, offset: 0.45 }, { transform: `translate(${dx * 0.9}px, ${dy * 0.9 - 42}px) scale(${1.38 + heat * 0.2})`, offset: 0.75 }, { transform: `translate(${dx}px, ${dy}px) scale(${s}) rotate(3deg)` }], fly, { fill: 'forwards', easing: 'linear' }); }
      stack.forEach(([n, q], j) => { if (n) putCard(n, q, 5 + j); }); // 따닥: 나머지도 한데 모인다
      const more = paths.map(({x, q, h, a, z}, j) => { const g = flier(x, a, h); h?.remove(); run(g, [{ transform: 'scale(1.08)' }, { transform: `translate(${z.x - a.cx}px, ${z.y - a.cy}px) scale(${s}) rotate(${6 + j * 5}deg)` }], fly * (1 + 0.16 * (j + 1)), { fill: 'forwards', easing: 'cubic-bezier(.45,0,.9,.55)' }); return [x, q, g]; }); if (node || more.length) fan(); /* 폭탄은 석 장이 함께 나간다 */
      await rest(fly * (1 + 0.16 * more.length)); f.remove(); for (const [,, g] of more) g.remove(); if (L !== l) return; for (const [x, q] of more) { V.unhold(x.uid); const n = V.makeCard(x); n.classList.remove('back'); putCard(n, { ...q, rot: 8 }, 10); $('#floor').appendChild(n); audio.slap(0.6); } tgt?.classList.remove('linkaim'); V.unhold(c.uid); card = V.makeCard(c); card.classList.remove('back'); putCard(card, p, tgt ? 9 : 0); $('#floor').appendChild(card); l.pair = { cards: eat.length ? [...eat, c, ...more.map((x) => x[0])] : [], pi: capOf(e), score: e.score };
      // 붙는 순간: 두 그림이 함께 눌렸다 튄다
      if (jolt()) for (const n of [card, tgt]) if (n) run(n, [{ scale: 1.24 }, { scale: 0.92, offset: 0.45 }, { scale: 1.05, offset: 0.75 }, { scale: 1 }], Math.min(190, G * 0.4));
    }
    S.at = l.at = at; const hit = c.bonus || (e.takes || []).length > 0; audio.slap(hit ? Math.min(1, 0.6 + heat * 0.4) : 0.35); if (!e.bare) { audio.chainLink?.(e.n, e.kind); if (!audio.chainLink) audio.tack(Math.min(18, e.n)); }
    if (hit) {
      // 불꽃이 닿는 패의 중심만 비운다. 바깥 불길과 고리는 유지한다.
      $('#fx').style.setProperty('--link-at',Math.round(at.x)+'px '+Math.round(at.y)+'px');
      if(!l.skip){
        if(e.how==='bomb') vfx.rite('bomb',at,{n:e.cards?.length||3});
        else if(e.lit) vfx.rite('bonus',at,{n:e.n,card:c.id,bonus:BONUS_BY_ID[c.id],from});
        else if(e.n>1&&by)vfx.rite('link',at,{n:e.n,from});
      }
      vfx.chainLink(e.n, at, { kind: e.kind }); impact(Math.min(8, 1 + Math.ceil(e.n / 4)), c.uid, at); if (e.n >= 6) shake(e.n >= 20 && e.n % 4 === 0);
      // Grok R9 TOP 2 + Grok R22 TOP 1/3: 10 / 20 / 30고리 임계점 심장 공명 + 80ms 서브베이스 + 점수 클라이맥스 팝(1회 유한 · lowSpec/reduced 안전)
      if ((e.n === 10 || e.n === 20 || e.n === 30) && !l.milestones?.has(e.n)) {
        (l.milestones ||= new Set()).add(e.n);
        audio._beat?.(0.85);
        audio.chainSubHit?.();
        haptic(isReducedMotion() ? 12 : (e.n >= 30 ? [50, 30, 80, 50, 100] : e.n >= 20 ? [40, 40, 60, 40] : [30, 50, 30]), 2);
        const hBox = $('#hand'), sn = $('#score-num'), ln = $('#link-num');
        if (!meta.settings.lowSpec && !isReducedMotion()) {
          if (hBox) { hBox.classList.remove('chain-pulse'); void hBox.offsetWidth; hBox.classList.add('chain-pulse'); setTimeout(() => hBox.classList.remove('chain-pulse'), 240); }
          for (const elN of [sn, ln]) {
            if (!elN) continue;
            elN.classList.remove('climax-pop'); void elN.offsetWidth; elN.classList.add('climax-pop');
            setTimeout(() => elN.classList.remove('climax-pop'), 220);
          }
        }
      }
    }
    if (HOW[e.how] && !top) word(HOW[e.how], at, e.n); if (!e.bare) tally(e.n); aside(e); rob(e, Math.max(200, G * 0.7)); fell(e); await tail(e, t0, G, at, top);
  }
  /** 3. 붙은 패가 더미를 불러 새 패가 손에 꽂힌다. 고리의 남은 시간만큼 겹친 두 그림을 보여 준다 */
  async function tail(e, t0, G, at, top) {
    const l0 = L; if (!l0) return;
    if (top) { await peak(e, at); if (L !== l0) return; }
    else {
      // 마지막 고비는 최종 정산과 겹치지 않게 패가 닿을 때 외침과 첫 북만 먼저 터뜨린다.
      // 이어지는 현판은 chainEnd가 남은 연타를 걷고 점수가 멎는 순간 한 번만 친다.
      // 빈 뒤집기(chainFlip)는 직전 연쇄 번호를 그대로 쓴다. 실제 고리에서만 친다.
      if (!e.bare && e.last === true && isPeak(e.n) && e.n >= 20) {
        audio.chainPeak?.(e.n, true);
        vfx.rite('peak', at, {n:e.n});
        tally(e.n, true);
      }
      gutLink(e.n, false);
    }
    const l = e.draws || [], fly = Math.max(75, Math.min(230, G * 0.38)), step = Math.min(70, (G * 0.3) / Math.max(1, l.length)), t1 = performance.now();
    if (l.length) { const d = deckAt(l[0].from); vfx.stream('soul', at, { x: d.cx, y: d.cy }, { dur: Math.min(110, G * 0.25), size: 18, tint: 'gold', clear: false }); run($(l[0].from === 'pile' ? '#bonus-pile' : '#deck') || $('#deck'), jolt() ? [{ scale: 1 }, { scale: 1.12, offset: 0.4 }, { scale: 1 }] : [{}, {}], 160); 
      const bundle = e.how === 'bomb' && l.length > 1 && l.every(x => !x.call && x.from === 'deck');
      let slots;
      l.forEach((x, j) => { const j0 = (async () => {
        await rest(j * step + Math.min(60, G * 0.06));
        if (L !== l0) return;
        if (bundle) slots ??= prepareDraws(l, d);
        await deal(x, fly, slots?.[j]);
      })(); l0.hand.set(x.card.uid, j0); l0.jobs.push(j0); }); const dk = $('#hud-deck'), m = l.filter((x) => x.from !== 'pile').length; if (dk && m) dk.textContent = Math.max(0, +dk.textContent - m); }
    if (l0.wipe) { const w = l0.wipe; l0.wipe = null; await w; if (L !== l0) return; shake(true); }
    if (top) {
      // 고비의 외침과 타격은 끝났다. 뒷패가 손에 닿을 여유만 남기고 다음 고리로 잇는다.
      const landing = l.length ? Math.min(60, G * .06) + (l.length - 1) * step + fly + 16 : 0;
      const hold = Math.min(G, Math.max(80, Math.min(180, G * .5), landing));
      await rest(Math.max(16, hold - (performance.now() - t1) * rate()));
      if (L !== l0) return;
      l0.late = 0;
      return;
    }
    const left = G - (performance.now() - t0) * rate() - l0.late;
    await rest(Math.max(16, left));
    if (L !== l0) return;
    l0.late = Math.min(G * .6, Math.max(0, (performance.now() - t0) * rate() - (G - l0.late)));
  }

  /** 마지막 한 장: 합친 피, 뜯은 냥, 쓰러진 백귀 */
  async function linkEnd(e) {
    const l = L || { n: e.n, pi: 0, got: 0, nyang: 0, out: new Set(), pair: null, jobs: [], unlisten() {}, ...(legs && legs.pan === game.pan ? legs : {}) }, n = e.n || l.n; legs = null; L = l; l.skip = false; const left = [...V.laid.keys()].filter((u) => floorCard(u)); l.jobs.push(release(l.pair, 220)); if (left.length && e.take !== false) l.jobs.push(H.bonusTake({ who: 'me', uids: left, quiet: true })); await Promise.all(l.jobs); await raw(left.length ? 90 / spd() : 0); if (L !== l) return; l.fast = false; l.unlisten(); S.leave = null;
    for (const x of $$('#hand .card[data-link]')) x.remove(); L = null; stage.classList.remove('linking'); const b = $('#link-num');
    if (b) { b.id = ''; b.className = 'link-off' + (n < 2 ? ' one' : ''); b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 / spd(), fill: 'forwards' }); setTimeout(() => b.remove(), 180 / spd()); } V.syncHand(); for (const u of S.soon || []) { const x = inHand(u); if (x) x.style.visibility = 'hidden'; } V.syncFloor(); V.renderCaps(); gutEnd(true); vfx.chainEnd(); const h = { t: S.sc.total, m: S.sc.mult, b: S.sc.base }, fin = S.track?.list.at(-1); S.track = null; S.chain = 0; S.rush = 1; if (game?.pan?.phase && game.pan.phase !== 'ended' && e.live !== false) S.sc = game.score(); else if (fin) S.sc = { ...S.sc, ...fin }; const done = () => { if (game?.pan?.phase && game.pan.phase !== 'ended' && e.live !== false) V.renderScore(S.sc); else V.setLiveScore(S.sc.base, S.sc.mult, { hot: true, total: S.sc.total }); K.whyMult(S.sc); }; if (n >= 3) await sheet(n, e.pi ?? l.pi, e.nyang ?? l.nyang, e.out?.length ?? l.out.size, e.steal ?? l.got, { a: l.from, b: S.sc, h, done, favor: l.favor, why: l.why, brights:l.brights, firstName:l.firstName, bigTake:l.bigTake }); else done();
  }
  async function sheet(n, pi, nyang, out, got, e = {}) {
    $('#toast').hidden = true; // 앞서 뜬 알림이 현판의 수를 덮지 않는다
    const k = spd(), s = Math.min(1, n / 40), h = e.h, climb = !!(h && e.b && e.b.total > h.t), T = n < 5 ? 320 : 460 + s * 440, hold = (climb ? T + 200 : 140) + (n < 5 ? 480 : 850 + s * 800), rows = [['모은 피', pi, '피', got ? `백귀에게서 ${fmt(got)}` : ''], ['뜯은 냥', nyang, '냥', ''], ['탈락', out, '명', '']].filter((r) => r[1] > 0), A = e.a, B = e.b, odds = A && B && B.mult > A.m ? `×${fmt(A.m)} → <i>×${fmt(B.mult)}</i>` : '', grew = !!(A && B && B.total > A.t), b = el('div', '', `<h2>${e.favor || `<b>${n}</b>연쇄`}</h2>${B ? `<div class="le-sum"><span><small>판 점수 ${grew ? `${fmt(A.t)} →` : ''}</small> <strong>${fmt(B.total)}점</strong></span></div>` : ''}<p>${odds ? `<span><small>배수</small> <b>${odds}</b></span>` : ''}${rows.map(([t, v, u, x]) => `<span><small>${t}</small> <b>${fmt(v)}${u}</b>${x ? ` <small>(${x})</small>` : ''}</span>`).join('')}</p>`); b.id = 'link-end';
    if(n>=5 && (e.firstName || e.bigTake)){
      const peak=e.bigTake, line=el('div','le-story');
      line.textContent=[e.firstName ? '시작 · '+e.firstName : '',
        peak ? '최다 획득　'+peak.n+'번째 '+peak.how+' +'+fmt(peak.pi)+'피' : ''].filter(Boolean).join('　｜　');
      b.appendChild(line);
    }
    b.dataset.heat = n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : 1; b.style.scale = Math.min(1.4, 0.88 + n * 0.0125).toFixed(3); /* 고리가 길수록 큰 현판 */ stage.appendChild(b); { const p = $('p', b), m = $('.le-sum span', b); for (let z = 28; p.scrollWidth > p.clientWidth && z > 17; z--) p.style.setProperty('--z', z - 1 + 'px'); if (m) fitText(m, 630, 82); }
    b.animate(jolt() ? [{ transform: `scale(${1.5 + s * 0.5})`, opacity: 0 }, { transform: 'scale(.96)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 200 / k, easing: 'ease-in' });
    // 점수판과 현판은 같은 값에서 함께 오르고, 멎는 순간에 한 번 터진다. 어느 고비보다 크다
    const big = $('strong', b), plate = [['#score-num', h?.t, B?.total], ['#score-base', h?.b, B?.base], ['#score-mult', h?.m, B?.mult]]; let hit = false;
    const land = () => { if (hit) return; hit = true; for (const [q] of plate) { const n1 = $(q); n1._roll = (n1._roll || 0) + 1; } if (big) { big._roll = (big._roll || 0) + 1; big.textContent = fmt(B.total) + '점'; if (jolt()) big.animate([{ scale: 1.32 }, { scale: 0.96, offset: 0.55 }, { scale: 1 }], { duration: 260 / k, easing: 'ease-out' }); } e.done?.(); if (climb) kick($('#score-plate'), 'bump');
      vfx.rite('finish',{x:640,y:380},{n,cards:e.brights});
      if (audio.chainEnd) audio.chainEnd(n); else { audio.gong(3); audio.boom(); } if (n >= 10) vfx.chainPeak(n, { x: 640, y: 380 }); vfx.explosion(640, 380, 300 + s * 420); vfx.ring?.(640, 380, 420 + s * 620, 'gold'); vfx.burst(640, 360, 16 + Math.round(s * 34), 'coin', 20 + s * 8); if (n >= 20) for (const [x, j] of [[250, 0], [1030, 1]]) setTimeout(() => { vfx.explosion(x, 400, 200 + s * 220); vfx.burst(x, 380, 10 + Math.round(s * 12), 'coin', 20); }, (70 + j * 70) / k); if (n >= 30) pyre(120, 1040, 88 + s * 40); shake(n >= 10); if (n >= 10 && glow()) flash(n >= 20); };
    if (climb) { if (big) big.textContent = fmt(h.t) + '점'; audio.boom?.(0.25); setTimeout(() => { if (hit) return; if (big) roll(big, h.t, B.total, T, '점'); for (const [q, x, y] of plate) if (x !== y) roll($(q), x, y, T); }, 200 / k); setTimeout(land, (200 + T) / k); } else setTimeout(land, 140 / k);
    await K.hold(hold + rows.length * 90, 260); land(); /* 눌러서 넘겨도 값과 소리는 빠지지 않는다 */ if (n >= 10) vfx.chainEnd(); b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150 / k, fill: 'forwards' }); setTimeout(() => b.remove(), 160 / k);
  }
  /** 보너스를 내면 차례는 그대로다: 고리 수만 남기고 손을 돌려준다. 다음에 낸 패가 이어서 센다 */
  async function linkPause() {
    if (!L) return; const l = L, t0 = S.track?.from.t ?? 0; l.skip = false; l.jobs.push(release(l.pair, 220)); await Promise.all(l.jobs); await raw(0); if (L !== l) return; l.unlisten(); S.leave = null; for (const x of $$('#hand .card[data-link]')) x.remove(); legs = { pan: l.pan, turn: l.pan.turn, n: l.n, pi: l.pi, got: l.got, nyang: l.nyang, out: l.out, from: l.from, brights:l.brights, firstName:l.firstName, bigTake:l.bigTake }; L = null; stage.classList.remove('linking'); S.rush = 1; vfx.chainEnd();
    const u = $('#link-num u'), b = $('#link-num'); if (u) u.textContent = l.favor ? '할머니가 도와주셨다' : l.why || ''; V.syncHand(); V.syncFloor(); V.renderCaps(); S.track = null; S.sc = game.score(); V.renderScore(S.sc);
    if (b && l.n >= 2) { audio.boom(0.3); if (jolt()) b.animate([{ scale: 1.3 }, { scale: 0.96, offset: 0.55 }, { scale: 1 }], { duration: 260 / spd(), easing: 'ease-out' }); if (l.n >= 5 && S.sc.total > t0) word(`판 점수 ${fmt(t0)} → ${fmt(S.sc.total)}점`, { x: 640, y: 0 }, 10, 900); } /* 쉬는 자리에서도 여기까지의 값을 짧게 말한다. 큰 현판은 화투를 낸 뒤에 온다 */
  }
  /** 깔아 둔 보너스를 거두기 앞: 남은 짝부터 들인다 */
  async function linkRest() { if (!L) return; const p = L.pair; L.pair = null; await Promise.all([...L.jobs, release(p, 220)]); }
  /** 짝 없이 깔린 패에 보너스가 묶인다. 연쇄는 끊기지 않는다 */
  async function linkBound(e) { const was = S.chain; S.chain = 0; const p = H.bonusBound({ ...e, own: e.card?.own }); S.chain = was; await p; }
  /** 배수의 불꽃이 점수판에 닿는 순간: 지금 고리의 점수를 올린다 */
  const _land = () => { if (L?.score) K.trackTo(L.score); };
  return { _land, link, linkEnd, linkPause, linkRest, linkBound };
}
/** 마지막 고리를 적어 두고, 고·스톱 창과 백귀의 차례는 언제나 연쇄가 다 끝난 뒤에 온다 */
export function markLinks(evs) {
  const last = evs.findLastIndex((e) => e.t === 'link'); if (last < 0) return evs; const out = evs.slice(), wait = out.findIndex((e) => e.t === 'linkPause'); if (wait >= 0) { out[last] = { ...out[last], last: 'pause' }; return out; } out[last] = { ...out[last], last: true }; let end = out.findIndex((e) => e.t === 'linkEnd'); const fin = end >= 0 ? out.splice(end, 1)[0] : { t: 'linkEnd', n: out[last].n }; out.splice(last + 1, 0, fin); return out;
}
/** 연쇄 도중에 바닥에 더 필요한 자리 수: 짝 없이 깔리는 패와 보너스 더미 하나 */
export function linkSeats(evs) { let d = 0, m = 0, out = 0, heap = false; for (const e of evs) { if (e.t !== 'link' || !e.card) continue; d -= out; out = 0; if (e.card.bonus) { if (!heap) { heap = true; d++; } } else if (e.takes?.length) out = 1; else d++; m = Math.max(m, d); } return m; }
/** 바닥이 미리 알아야 할 것(view.js holdFloor 의 말로): 깔릴 패는 숨기고 먹힐 패는 남긴다 */
export const linkFloor = (e) => (e.t === 'linkBound' ? [{ ...e, t: 'bonusBound' }] : e.t !== 'link' || !e.card ? [e] : e.card.bonus ? [{ t: 'bonus', who: 'me', card: e.card, from: 'hand' }] : [{ t: 'toss', card: e.card, takes: e.takes || [] }]);

const PEAK = { draw: '보너스 한 장 더!', steal: '모두에게서 강탈!', x: '이번 판 두 배!' }, SIDE = new Set(['rivalBroken', 'bonusMult', 'bonusNext', 'bonusBack', 'bonusCalm', 'bonusShuffle', 'interest', 'talisman', 'lucky']);
/** 먹은 패 한 장의 피. 엔진의 piCount 와 같은 셈이다(도깨비 쌍피부는 한 장짜리 피만 두 배로 센다) */
export const piOf = (c) => { const v = (c.bonus ? c.piValue || 1 : c.piValue) ?? 1; return v === 1 && !c.wild ? game?.pan?.piX || 1 : v; };
/** 엔진의 고리(link)를 화면의 고리로 다듬는다. 고리가 이미 말해 주는 이벤트(bonus · bonusDraw · steal …)는 빼고, 뽑힌 보너스는 앞 고리의 뽑기로 붙인다 */
export function foldLinks(evs) {
  // 엔진이 남긴 실제 발동 기록만 사용한다. 길잡이로 불린 패와 헛발은 고리만 잇는다.
  const lit=new Set(evs.filter(e=>(e.t==='bonus'||e.t==='bonusWake')&&e.hit&&!e.called&&e.did?.some(d=>d.n)).map(e=>e.chain));
  const ln = evs.filter((e) => e.t === 'link' && e.sum), end = evs.find((e) => e.t === 'linkEnd' && e.links), shut = (e) => ({ t: 'linkEnd', n: e.n, pi: e.pi, nyang: e.nyang, steal: e.stolen, plus: e.plus, x: e.x, best: e.best }); if (!ln.length && !end) return evs;
  if (ln.length < 3 && ln.every((e) => e.kind === 'play')) return evs.filter((e) => e.t !== 'link' && (e !== end || end.links.some((x) => x.kind !== 'play'))).map((e) => (e === end ? shut(e) : e)); // 내가 낸 패의 쪽이나 폭탄 하나는 제 연출이 따로 있다
  const out = [], mine = new Set(ln.map((e) => e.n)), own = new Set(ln.filter((e) => e.kind === 'play').map((e) => e.n)), tali = (id) => (game.talismans || []).find((x) => x.id === id)?.uid; let cur = null, open = false, carry = null, n = 0, call = null, lk = null, gave = 0; /* 고리의 pi 는 앞 고리 뒤로 는 피 전부다. 제 연출이 따로 더하는 몫(gave)은 고리에서 뺀다 */
  const put = (v, flipOf) => { if (carry && carry.n !== flipOf) { (cur ||= v).draws.push(...carry.l); carry = null; } if (v.from === 'pile' && cur && open) { cur.draws.push({ card: v.card, from: 'pile', call }); call = null; v.from = 'hand'; } out.push((cur = v)); open = true; }, base = (e) => ({ t: 'link', n: e.n, takes: [], draws: [], sides: [], ...e });
  const caller = (b) => (!b || b.src === 'play' ? null : b.src === 'talisman' ? { src: 'talisman', id: b.id, uid: tali(b.id) } : b);
  for (const e of evs) {
    if (e.t === 'link') {
      n = e.n; const c = e.card, wake = e.kind === 'bonus' && e.from === 'floor', cap = e.pi - gave - (c?.bonus && !wake ? piOf(c) : 0) /* 국진이 열끗으로 돌아 피가 줄기도 한다. 0 으로 깎지 않는다 */, v = base({ ...e, draws: [], sides: [], cap, by: caller(e.by), action: e.kind, lit:e.kind==='bonus'&&lit.has(e.n), kind: e.by?.src === 'talisman' ? 'charm' : e.steal?.total ? 'steal' : e.kind === 'flip' ? 'flip' : 'draw', peak: e.mark ? e.mark.map((m) => (m === 'steal' && e.steal && !e.steal.total ? '더 뺏을 피가 없다!' : PEAK[m])).filter(Boolean).join(' ') : '' });
      if (e.kind === 'play') { Object.assign(v, { card: null, cards: null, steal: null, cap: 0, score: null, tick: true, how: '' }); } else { if (e.steal && !e.steal.total) v.steal = null; if (wake) v.from = 'cap'; } gave = 0; lk = e.kind === 'play' ? null : v; put(v, e.kind === 'flip' ? e.by?.n : null); if (e.draws?.length) carry = { n: e.n, l: e.draws.slice() }; continue;
    }
    if (e.t === 'bonusBound' && open) { out.push({ ...e, t: 'linkBound' }); continue; }
    if (e.t === 'chainFlip') { put(base({ n, kind: 'flip', card: e.card, from: 'deck', how: e.how, bare: true, cap: 0, by: caller(typeof e.by === 'object' ? e.by : e.src) }), typeof e.by === 'number' ? e.by : null); continue; }
    if (e.t === 'bonusDraw' && e.call) call = e.call; // 길잡이패가 불렀다: 뒤따르는 고리의 패가 더미에서 불려 나온다
    if ((e.t === 'bonus' && e.who === 'me' && mine.has(e.chain)) || e.t === 'bonusWake' || (e.t === 'bonusDraw' && e.burst) || e.t === 'chainMiss') continue;
    if (e.t === 'event' && e.kind === 'ppuk' && e.first) { out.push(e); continue; }
    if ((e.t === 'steal' || e.t === 'event') && mine.has(e.chain) && !own.has(e.chain)) continue;
    if (e.t === 'linkEnd') { if (carry && cur) cur.draws.push(...carry.l); carry = null; open = false; out.push(shut(e)); continue; }
    { const own = e.t === 'bonusTake' && e.who === 'me' && e.bound ? e.cards.reduce((a, c) => a + piOf(c), 0) : 0; if (!n) gave += e.t === 'capture' ? e.cards.reduce((a, c) => a + (c.type === 'pi' && !c.bonus ? piOf(c) : 0), 0) : e.t === 'steal' ? e.total || 0 : own; else if (lk && open) lk.cap -= own; } // 첫 고리보다 먼저 먹은 것 · 고리 도중에 거둔 묶인 보너스
    if (open && cur && e.t === 'boss') { out.push({ ...e, linked: true }); continue; } // 고리의 피에 이미 든 값이다. 세무귀가 떼어 간 뒤의 피를 여기서 또 맞추면 두 번 센다
    if (open && cur) { if (e.t === 'bonusCard') { cur.draws.push(...e.cards.map((card) => ({ card, from: 'deck' }))); continue; } if (SIDE.has(e.t)) { cur.sides.push(e); continue; } if (e.t === 'ghostOut' && e.kind === 'pasan' && !own.has(n)) continue; if (e.t === 'bonusTake' && e.who === 'me') { if (carry) { cur.draws.push(...carry.l); carry = null; } out.push({ t: 'linkRest' }, e); continue; } }
    out.push(e);
  }
  if (!end) { if (carry && cur) cur.draws.push(...carry.l); const at = out.findLastIndex((e) => e.t === 'link'); out.splice(at + 1, 0, { t: 'linkPause' }); }
  return out;
}
