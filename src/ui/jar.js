import { groupTitle } from '../data/relics.js?v=r351';
// 굿당의 큰 장면 둘 — 신줏단지(셋 중 하나 뽑기)와 합굿(부적 둘 → 신물). 규칙은 엔진(growth.js)이 정하고 여기서는 보여 주기만 한다.
import { $, $$, el, fmt, mount, saveRun, vfx, audio, game, spd, lrect, shake, flash, floatNum, missing, art, meta, isMobile, isReducedMotion, haptic } from '../core.js?v=r351';
import { CFG } from '../engine.js?v=r351';
import { termify, termList, termsDone, trimTerms } from './terms.js?v=r351';
import { talismanCard, hideTalismanTip } from './talisman.js?v=r351';
import { attachGachaVfx } from './gachaFx.js?v=r351';
import { BOOKS, BOOK_BY_ID, JARS, SINMUL, SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { josa } from '../granny.js?v=r351';
import { TALISMAN_BY_ID as TB, TV } from '../data/relics.js?v=r351';

// 전설 보상 세 장은 같은 순서로 비교한다. 자세한 효과와 연계 설명은 원문을 유지한다.
function legendSummary(c) {
  if (offer?.id !== 'jar_yeomra' || c.kind !== 'talisman' || TB[c.id]?.rarity !== 3) return '';
  const v = TV[c.id], row = (when, effect, use='계속 사용') =>
    '<div class="jc-compare"><span><i>조건</i><b>'+when+'</b></span><span><i>효과</i><b>'+effect+'</b></span><span><i>소모</i><b>'+use+'</b></span></div>';
  switch(c.id) {
    case 'bell7': return row('강탈 '+v.need+'회 전엔 스톱 불가',v.every+'장마다 강탈 · 달성 시 ×'+v.win);
    case 'abacus': return row('한 번이라도 고','이번 판 배수 ×'+v.x);
    case 'jakdu': return row(v.min+'고부터 고를 부를 때마다','매번 배수 ×'+v.x);
    case 'fan': return row('매 판 시작','손패 +'+v.n+'장');
    case 'thread': return row('상시 · 파산 시 부활','배수 +'+v.plus+' · 부활 시 '+fmt(v.ny)+'냥','부활 1회 후 사라짐');
    case 'kingseal': return row('이 칸까지 계산한 배수','배수 ×'+v.x);
    case 'goldsamjae': return row('먹은 광 한 장마다','배수 ×'+v.x);
    case 'magnetgw': return row('차례 끝에 바닥에 광','덱에서 짝을 찾아 먹음');
    case 'hongchain': return row('띠를 먹을 때','덱 '+v.n+'장 더 뒤집기');
    case 'crane': return row('모은 열끗 '+v.max+'장 이하','배수 ×'+v.x);
    case 'bloodwind': return row('피박 상대 · 따닥은 1피','피를 쓸고 '+v.per+'피당 배수 +'+v.plus);
    case 'doubleskin': return row('홑피 획득 · 피 강탈','한 장을 '+v.x+'장으로 계산');
    case 'bat': return row('빼앗은 피 '+v.per+'장마다','이 도전 동안 배수 +'+v.plus);
    case 'gorush': return row('고를 부를 때마다','고 배수가 매번 ×'+v.x);
    case 'powder': return row('매 판 시작','폭탄패 +'+v.n+'장 · 손패 −'+v.hand+'장');
    case 'hellabacus': return row('족보 3점 이상','탈락 1명당 최종 +'+v.pts+'점');
    case 'axeman': return row('고 선언 · 열끗 획득','고 '+v.n+'명 · 열끗 '+v.yeol+'명 탈락');
    case 'bloodbook': return row('부적 획득 뒤 굿당 구매','곱하는 수가 '+v.x+'씩 증가');
    case 'compound': return row('보유금 '+fmt(v.per)+'냥마다','배수 +'+v.plus+' · 최대 +'+v.max);
    case 'twelvegates': return row('한 판에 '+v.min+'가지 달 수집','배수 ×'+v.x);
    case 'shiftfox': return row('짝이 없는 화투를 낼 때',v.n+'장 더 뒤집기');
    case 'gambler': return row('광팔이 · 직접 칠 때','광값 ×'+v.fee+' · 직접 치면 배수 +'+v.plus);
    case 'echo': return row('복제할 부적이 오른쪽','효과 복제 · 배수 ×'+v.x);
    case 'emptyaltar': return row('빈 부적 칸 하나마다','배수 ×'+v.x);
    default: return '';
  }
}
function jarDetails() {
  if (state!=='pick' || sellFor>=0 || !jar.classList.contains('has-summary')) return;
  const detailed=jar.classList.toggle('details');
  const b=$('#jar-compare');
  if (b) { b.innerHTML=detailed?'부적 비교<span class="kb-only">  D</span>':'전체 효과와 연계<span class="kb-only">  D</span>'; b.setAttribute('aria-pressed',String(detailed)); }
  audio.ui(); haptic(8);
}
mount('#scr-shop', `
<div id="jar" class="grow" hidden><div class="gr-dark"></div><i class="gr-rays"></i><i class="gr-glow"></i><h2 id="jar-title"></h2><p id="jar-lead"></p>
  <div id="jar-pot"></div><div id="jar-cards"></div><div id="jar-sell"></div><div id="jar-foot"></div></div>
<div id="fuse" class="grow" hidden><div class="gr-dark"></div><i class="gr-rays"></i><i class="gr-glow"></i><h2>합굿</h2><div id="fuse-stage"></div><div id="fuse-text"></div><div id="fuse-foot"></div></div>
`);

// 아직 그려지지 않은 그림은 손에 있는 그림으로 대신한다
const STAND = { jar: () => TB.sealjar.img, book: () => TB.ledger.img };
for (const x of [...BOOKS, ...Object.values(JARS)]) { const im = new Image(); im.onerror = () => missing.add(x.img); im.src = x.img; }
export const growArt = (d) => art(d.img, d.kind === 'jar' ? STAND.jar() : BOOK_BY_ID[d.id] ? STAND.book() : undefined);

/** shop.js 가 채워 주는 것들: 물건 정보, 고른 뒤 할 일 */
let hook = {}; export const setGrow = (h) => { hook = h; };
/** 이 부적의 합굿 짝. 짝을 이미 가졌으면 무엇이 되는지까지, 아니면 이름만. 짝이 아직 잠겨 안 나오면 빈 글 */
export function mateLine(id) {
  const S = SINMUL.find((x) => x.from.includes(id)); if (!S || !game.fuseHint) return ''; const pal = S.from[1 - S.from.indexOf(id)], name = TB[pal].name;
  return game.fuseHint(id) ? `<b>${josa(name, '과')} 합굿:</b> ${S.name}, ${S.short}` : game.locked?.includes(pal) ? '' : `합굿 짝: ${name}`;
}
const jar = $('#jar'), fus = $('#fuse');
/** 두 장면 가운데 하나라도 떠 있는가 (떠 있으면 굿당의 자판은 쉰다) */
export const growUp = () => !jar.hidden || !fus.hidden;
const HUE = ['', 'white', 'red', 'gold', 'purple', 'gold'], GLOW = ['', '#e9dcc0', '#ff5a3c', '#ffc23a', '#b05cff', '#ffe28a'];
/** 얼마나 귀한가 1~5. 변형이 붙으면 전설만큼 반긴다 */
const worth = (c) => (c.kind === 'talisman' ? Math.max(TB[c.id]?.rarity || SINMUL_BY_ID[c.id]?.rarity || 1, c.ed ? 3 : 0) : 2);

// ── 흐름: 누르면 재촉한다. 장면이 닫히면 남은 연출은 모두 그만둔다 ──
let run = 0, fast = false, wake = [], growFx = null; const live = (my) => my === run && growUp();
const nap = (ms) => (fast ? Promise.resolve() : new Promise((r) => { const f = () => { clearTimeout(t); r(); }; const t = setTimeout(f, ms / spd()); wake.push(f); }));
const hurry = () => { fast = true; for (const f of wake.splice(0)) f(); };
const play = (n, frames, ms, o = {}) => n.animate(frames, { duration: fast ? 1 : ms / spd(), fill: 'forwards', ...o });
export function closeGrow() { run++; fast = false; wake.splice(0).forEach((f) => f()); if (growFx) { growFx.stop(); growFx = null; } jar.hidden = fus.hidden = true; $('#scr-shop').classList.remove('hush'); for (const id of ['#jar-pot', '#jar-cards', '#jar-sell', '#jar-foot', '#fuse-stage', '#fuse-text', '#fuse-foot']) $(id).innerHTML = ''; audio.holdDuck?.(1); }
const btn = (label, cls, on) => { const b = el('button', 'btn ' + cls, label); b.type = 'button'; b.addEventListener('click', (ev) => { ev.stopPropagation(); on(b); }); return b; };
/** 60fps Canvas 신광·팔괘 룬 진법으로 구 PNG 회전 광선(.gr-rays) 전면 교체 */
function open(box, glow, rarity = 3) {
  $('#scr-shop').classList.add('hush');
  const oldRays = $('.gr-rays', box); if (oldRays) { oldRays.style.backgroundImage = 'none'; oldRays.style.display = 'none'; }
  if (growFx) { growFx.stop(); growFx = null; }
  hideTalismanTip(); $('#shop-tip')?.remove(); run++; fast = false; wake = [];
  box.className = 'grow' + (vfx.calm ? ' calm' : ''); box.style.setProperty('--gl', glow); box.hidden = false;
  growFx = attachGachaVfx(box, { rarity: Math.max(1, Math.min(3, rarity)), cx: 640, cy: 310 });
  document.activeElement?.blur?.(); return run;
}

// ───────────────────────── 신줏단지 ─────────────────────────
const X = [330, 640, 950], CY = 248; let sel = -1, ready = 0, state = '', offer = null, skipSure = false, sellFor = -1, sellUid = null;
const CRACKS = ['M96 34 L104 62 L88 84 L101 108', 'M101 108 L126 124 L120 150 M88 84 L58 92 L44 120', 'M101 108 L84 138 L96 172 M126 124 L154 116 M44 120 L52 152 M104 62 L138 58'];
/** 단지 그림을 여섯 조각으로 나눈 모양 (깨질 때 흩어진다) */
const SHARDS = [['0 0,52% 0,48% 45%,0 38%', -260, -210], ['52% 0,100% 0,100% 34%,48% 45%', 270, -230], ['0 38%,48% 45%,30% 74%,0 66%', -340, 20], ['100% 34%,100% 70%,68% 72%,48% 45%', 350, 40], ['0 66%,30% 74%,46% 100%,0 100%', -230, 230], ['30% 74%,48% 45%,68% 72%,100% 70%,100% 100%,46% 100%', 220, 250]].map(([p, x, y]) => [`polygon(${p})`, x, y]);

function face(c, k) {
  const inf = hook.info(c), w = worth(c), n = el('button', `jc w${w} jk-${c.kind}`); n.type = 'button'; n.dataset.j = k; n.style.left = X[k] + 'px'; n.style.setProperty('--gl', GLOW[w]);
  const card = el('div', 'jc-card'), front = el('div', 'jc-front'), back = el('div', 'jc-back');
  if (c.kind === 'talisman') front.appendChild(talismanCard({ id: c.id, ed: c.ed }, { size: 'l', name: false })); else front.appendChild(el('div', 'jc-' + c.kind, `<i style="background-image:url('${c.kind === 'book' ? growArt(BOOK_BY_ID[c.id]) : art(inf.img, 'assets/cards/back.png')}')"></i>`));
  card.append(back, front); const mate = c.kind === 'talisman' && game.fuseHint?.(c.id);
  n.append(el('i', 'jc-halo'), card, el('div', 'jc-plate tex', `<b class="jc-n">${k + 1}</b><h3>${inf.name}</h3><em class="q${c.kind === 'talisman' ? inf.rarity : 2}">${inf.rarityName}${inf.ed ? ` · ${inf.edName}` : ''}${c.kind === 'talisman' ? ` · ${groupTitle(inf.group)}` : ''}</em>${legendSummary(c)}<p>${termify(inf.desc)}</p>${termList(inf.desc + (mate ? ' 합굿.' : ''), 5)}${inf.ed ? `<p class="ed">${inf.edDesc}</p>` : ''}${mate ? `<p class="mate">${mateLine(c.id)}</p>` : ''}`));
  n.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch' && state === 'pick' && sel !== k) { audio.hover(); mark(k); } });
  n.addEventListener('click', (ev) => {
    if (state !== 'pick') return;
    ev.stopPropagation();
    if (isMobile && sel !== k) { mark(k); audio.hover(); haptic(8); return; }
    take(k);
  });
  return n;
}
const mark = (k) => {
  sel = k;
  $$('.jc', jar).forEach((n) => {
    const on = +n.dataset.j === k;
    n.classList.toggle('sel', on);
    n.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (on && isMobile) n.setAttribute('aria-description', '한 번 더 누르면 선택');
    else n.removeAttribute('aria-description');
  });
};
function foot() {
  const f = $('#jar-foot'); f.innerHTML = ''; skipSure = false;
  f.append(el('span', '', '하나만 가질 수 있다. 나머지는 재가 된다.'), btn('안 고르고 덮는다', 'btn-iron', skip));
  if (jar.classList.contains('has-summary')) {
    const b=el('button','btn btn-iron',jar.classList.contains('details')?'부적 비교<span class="kb-only">  D</span>':'전체 효과와 연계<span class="kb-only">  D</span>');
    b.id='jar-compare'; b.type='button'; b.setAttribute('aria-pressed',String(jar.classList.contains('details')));
    b.addEventListener('click',jarDetails); f.appendChild(b);
  }
}
/** 고르지 않고 덮기. 되돌릴 수 없으니 한 번 되묻는다 */
function skip(b = $('#jar-foot .btn')) {
  if (state !== 'pick') return; if (!skipSure) { skipSure = true; audio.deny(); if (b) { b.textContent = '정말 덮는다'; b.classList.replace('btn-iron', 'btn-red'); } $('#jar-foot span').textContent = `덮으면 셋 다 사라진다. ${offer?.free ? '다시 주지 않는다.' : game.usesBok({kind:'jar',id:offer?.id}) ? '복전은 돌아오지 않는다.' : '냥은 돌아오지 않는다.'}`; return; }
  const r = game.skipJar(); if (!r.ok) { audio.deny(); return; } state = 'end'; termsDone('jar'); audio.whoosh(); haptic(8); saveRun(); closeGrow(); hook.done?.(null);
}
/** 앞면이 보이는 채로 세운다 (이어하기로 다시 열 때, 재촉했을 때) — Grok R26 TOP 1: 220ms 오탭 가드 + 황동 스냅-락 */
function settle() {
  const quiet = !!(meta.settings.lowSpec || isReducedMotion());
  $('#jar-pot').innerHTML = ''; jar.classList.add('open', 'shown', 'jar-arming');
  for (const n of $$('.jc', jar)) {
    n.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    n.classList.add('up', 'done', quiet ? 'brass-pulse' : 'snap-lock');
    setTimeout(() => n.classList.remove('snap-lock', 'brass-pulse'), 180);
  }
  state = 'pick'; ready = performance.now() + 260; setTimeout(() => jar.classList.remove('jar-arming'), 220);
  foot(); jar.classList.add('pick'); if (!isMobile && sel < 0 && !fast) mark(Math.min(1,offer.choices.length - 1));
}
/** 단지를 연다. from: 진열대에서 단지가 있던 자리. 없으면 이미 깨진 채로 보인다 */
export async function openJar(from = null) {
  offer = game.shop?.jar; if (!offer) return; const J = JARS[offer.id] || { name: '신줏단지', img: '' }, best = Math.max(...offer.choices.map(worth)), my = open(jar, GLOW[Math.min(best, 2)]); sel = -1; sellFor = -1; state = 'show'; jar.classList.toggle('first', !meta.termsSeen?.jar);
  $('#jar-title').textContent = game.trialBoss && offer.id === 'jar_yeomra' ? '백귀 전멸 보상' : J.name; $('#jar-lead').textContent = { jar_tali: '부적 석 장이 튀어나왔다. 한 장을 골라라.', jar_book: '비법 세 권이 나왔다. 한 권을 배워라.', jar_yogoe: '요괴패 ' + offer.choices.length + '장 중 1장을 골라 주머니에 넣어라.', jar_yeomra: `${game.round < (CFG.sweepSkip || 0) ? '백귀를 다 쓸어버린 상이다.' : game.trialBoss ? game.trialBoss.name + '의 선물이다.' : '염라가 선물을 내밀었다.'} 전설 부적 한 장을 골라라.`, jar_lotto: '지난 판에 받은 선물이다. 전설 부적 한 장을 골라라.' }[offer.id] || '하나를 골라라.';
  const row = $('#jar-cards'); row.innerHTML = ''; $('#jar-sell').innerHTML = ''; $('#jar-foot').innerHTML = ''; offer.choices.forEach((c, k) => row.appendChild(face(c, k))); const cards = $$('.jc', row);
  jar.classList.add('gauge'); for (const p of $$('.jc-plate', row)) trimTerms(p, () => p.offsetHeight > 262); jar.classList.remove('gauge');
  jar.classList.toggle('has-summary', cards.length > 0 && cards.every(n=>!!$('.jc-compare',n)));
  if (!from) { fast = true; settle(); fast = false; if (!isMobile) mark(Math.min(1,offer.choices.length - 1)); return; }
  // 1. 단지가 굿상 한가운데로 날아와 내려앉는다
  const src = growArt(J), pot = $('#jar-pot'); pot.innerHTML = `<div class="pot"><i class="pic" style="background-image:url('${src}')"></i><svg viewBox="0 0 200 200">${CRACKS.map((d) => `<path d="${d}"/>`).join('')}</svg></div>`; const P = $('.pot', pot), lines = $$('path', pot);
  audio.holdDuck?.(0.3); audio.whoosh(); play(P, [{ transform: `translate(${from.cx - 640}px, ${from.cy - 330}px) scale(.5)` }, { transform: 'translate(0, -120px) scale(1.12) rotate(-6deg)', offset: 0.62 }, { transform: 'translate(0, 0) scale(1.06, .9)', offset: 0.9 }, { transform: 'none' }], 520, { easing: 'cubic-bezier(.4,0,.7,1)' });
  await nap(490); if (!live(my)) return; if (!fast) { (audio.seal || audio.stamp).call(audio); shake(); vfx.ring?.(640, 420, 240, 'white'); } await nap(330);
  // 2. 세 번 떤다. 떨 때마다 금이 늘고, 새는 빛이 안에 든 것의 색으로 바뀐다
  for (let k = 0; k < 3; k++) {
    if (!live(my)) return; const a = 5 + k * 6; jar.style.setProperty('--gl', GLOW[k === 0 ? 1 : Math.min(best, k === 1 ? 2 : 5)]); jar.style.setProperty('--gk', String([0.35, 0.7, 1.15][k] * (k === 2 && best >= 3 ? 1.35 : 1))); lines[k].classList.add('on');
    if (!fast) { audio.tack?.(k * 5); audio.talisman?.(k * 4 + (k === 2 ? best : 0)); shake(k === 2 && best >= 3); vfx.burst(640 + (k - 1) * 30, 330, 5 + k * 4, 'soul', 12 + k * 3); if (k === 2 && best >= 3) (best === 4 ? audio.curse : audio.gong)?.call(audio, 1); }
    play(P, [0, -a, a, -a * 0.8, a * 0.7, -a * 0.4, 0].map((r, i) => ({ transform: `translate(${r * 0.7}px, ${i % 2 ? -k * 3 : 0}px) rotate(${r}deg) scale(${1 + (i ? 0.03 * (k + 1) : 0)})` })), 300 + k * 60); await nap([430, 420, 400][k]);
  }
  // 3. 숨을 한 번 참는다
  if (!live(my)) return; play(P, [{ transform: 'none' }, { transform: 'scale(.86, .8)' }], 260); await nap(best >= 3 ? 420 : 260); if (!live(my)) return;
  // 4. 터진다
  growFx?.burst(); jar.classList.add('open'); pot.innerHTML = '';
  if (!fast) {
    for (const [clip, dx, dy] of SHARDS) { const s = el('i', 'shard'); s.style.backgroundImage = `url('${src}')`; s.style.clipPath = clip; pot.appendChild(s); play(s, [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) rotate(${dx}deg) scale(.8)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx * 1.3}px, ${dy + 330}px) rotate(${dx * 2}deg) scale(.6)`, opacity: 0 }], 760, { easing: 'cubic-bezier(.1,.7,.5,1)' }); }
    audio.boom?.(); flash(best === 4); shake(true); vfx.explosion(640, 330, 300 + best * 40); vfx.ring?.(640, 330, 420, HUE[best]); vfx.burst(640, 330, 16 + best * 8, 'coin', 20); vfx.burst(640, 330, 14, 'soul', 24);
  }
  // 5. 석 장이 뒷면으로 튀어 올라 제자리에 떨어진다
  cards.forEach((n, k) => { n.classList.add('up'); play(n, [{ transform: `translate(${640 - X[k]}px, 130px) scale(.2) rotate(${(k - 1) * 40}deg)` }, { transform: `translate(${(640 - X[k]) * 0.3}px, -92px) scale(1.12) rotate(${(k - 1) * 16}deg)`, offset: 0.55 }, { transform: 'translate(0, 8px) scale(1.02)', offset: 0.88 }, { transform: 'none' }], 560 + k * 70, { easing: 'cubic-bezier(.2,.7,.5,1)' }); });
  await nap(690); if (!live(my)) return; if (!fast) audio.stamp(); await nap(200);
  // 6. 흔한 것부터 뒤집고, 가장 귀한 것은 마지막에 뜸을 들인다
  const order = offer.choices.map((c, k) => k).sort((a, b) => worth(offer.choices[a]) - worth(offer.choices[b]) || a - b);
  for (const [i, k] of order.entries()) {
    if (!live(my)) return; const w = worth(offer.choices[k]), n = cards[k], c = $('.jc-card', n);
    if (w >= 3 && !fast) { n.classList.add('tease', 'brass-pulse'); audio.tack?.(12); haptic(6, 0); play(c, [0, -3, 3, -4, 4, -3, 3, 0].map((r) => ({ transform: `rotate(${r}deg) scale(1.06)` })), 520); await nap(540); if (!live(my)) return; n.classList.remove('tease', 'brass-pulse'); }
    const quietFlip = !!(meta.settings.lowSpec || isReducedMotion());
    n.classList.add('done', quietFlip ? 'brass-pulse' : 'snap-lock'); setTimeout(() => n.classList.remove('snap-lock', 'brass-pulse'), 180); if (fast) continue; play(c, [{ transform: 'rotateY(180deg) scale(1.06)' }, { transform: 'rotateY(-14deg) scale(1.16)', offset: 0.7 }, { transform: 'none' }], 300, { fill: 'none' }); audio.flip(w >= 3); if (w >= 3) { audio.tack?.(6); haptic(12, 1); } await nap(150); if (!live(my)) return;
    vfx.ring?.(X[k], CY, 150 + w * 50, HUE[w]); if (w >= 3) { audio.jackpot(); flash(w === 4); shake(true); vfx.burst(X[k], CY, 24, 'coin', 22); vfx.talismanFire?.(X[k], CY, { rarity: Math.min(w, 4), big: true, h: 210 }); } else audio.pang?.(0.5, i * 3);
    await nap(w >= 3 ? 520 : 210);
  }
  if (!live(my)) return; const quick = fast; settle(); fast = false; if (quick) mark(-1); audio.holdDuck?.(1);
}
/** k번째를 가진다. 칸이 꽉 찼으면 그 자리에서 팔 것을 고르게 한다 */
async function take(k) {
  if (state !== 'pick' || performance.now() < ready || !offer?.choices[k]) return; mark(k); const c = offer.choices[k], at = lrect($('.jc-card', $(`[data-j="${k}"]`, jar))), level = c.kind === 'book' ? 1 + (game.books?.[c.id] || 0) : 0; const r = game.pickJar(k);
  if (!r.ok) { audio.deny(); if (r.needSlot) askSell(k); else { const s = $('#jar-foot span'); if (s) { s.textContent = r.reason; s.className = 'bad'; } } return; }
  state = 'end'; termsDone('jar'); const my = run; $('#jar-sell').innerHTML = ''; $('#jar-foot').innerHTML = ''; jar.classList.remove('pick'); saveRun(); hook.took?.(c); audio.buy(); haptic([18, 40, 22], 1);
  $$('.jc', jar).forEach((n, i) => { if (i === k) { n.classList.add('mine', 'jar-seal'); return; } n.classList.remove('sel'); vfx.talismanFire?.(X[i], CY + 30, { rarity: 1, h: 190 }); play(n, [{ filter: 'none', opacity: 1 }, { filter: 'brightness(2.4) sepia(1)', opacity: 0.9, offset: 0.3 }, { filter: 'brightness(0)', opacity: 0, transform: 'translateY(40px) scale(.9)' }], 460); });
  if (c.kind === 'book') { audio.rankUp?.(); const s = el('div', 'jc-lv', `<b>${level}단</b><i>▶</i><strong>${level + 1}단</strong>`); $(`[data-j="${k}"]`, jar).appendChild(s); vfx.ring?.(X[k], CY, 260, 'gold'); await nap(900); } else await nap(480);
  if (!live(my)) return; closeGrow(); hook.done?.(c, at, r.samhap || null);
}
function askSell(k) {
  sellFor = k; sellUid = null; const box = $('#jar-sell'); box.innerHTML = ''; jar.classList.add('selling'); box.appendChild(el('p', '', `부적 칸이 꽉 찼다. <b>${hook.info(offer.choices[k]).name}</b> 자리를 내려면 하나를 팔아라.`)); const row = el('div', 'js-row'); box.appendChild(row);
  for (const t of game.talismans) { const p = game.sellPrice(t.uid), b = el('button', 'js'); b.type = 'button'; b.dataset.uid = t.uid; b.setAttribute('aria-pressed', 'false'); b.append(talismanCard(t, { size: 'm' }), el('span', 'sell-tag' + (p < 0 ? ' bad' : ''), `${p < 0 ? '' : '+'}${fmt(p)}${game.bok!=null && p>=0?'복전':'냥'}`)); b.addEventListener('click', (ev) => { ev.stopPropagation(); sellOne(t, b); }); b.addEventListener('focus', () => aim(b)); b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') { audio.hover(); aim(b); } }); row.appendChild(b); }
  $('#jar-foot').innerHTML = ''; $('#jar-foot').append(el('span', 'js-name'), btn('다른 것 고르기', 'btn-iron', unsell)); aim($('.js', row));
}
const aim = (b) => { if (!b) return; $$('.js', jar).forEach((n) => { const on = n === b; n.classList.toggle('sel', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); }); const t = game.talismans.find((x) => String(x.uid) === b.dataset.uid); if (sellUid !== b.dataset.uid) sellUid = null; const s = $('.js-name', jar); if (t && s && !sellUid) s.innerHTML = `<b>${hook.info({ kind: 'talisman', id: t.id, ed: t.ed }).name}</b> — ${hook.info({ kind: 'talisman', id: t.id, ed: t.ed }).short}`; };
function unsell() { sellFor = -1; jar.classList.remove('selling'); $('#jar-sell').innerHTML = ''; audio.ui(); haptic(8); foot(); }
function sellOne(t, b) {
  aim(b); if (sellUid !== b.dataset.uid) { sellUid = b.dataset.uid; audio.deny(); $('.js-name', jar).innerHTML = `<b>${hook.info({ kind: 'talisman', id: t.id }).name}</b> — 판 부적은 돌아오지 않는다. 한 번 더 누르면 판다.`; return; }
  const p = lrect(b), r = game.sellTalisman(t.uid); if (!r.ok) { audio.deny(); $('.js-name', jar).textContent = r.reason || '지금은 팔 수 없다'; return; }
  audio.sell?.(); haptic(12, 1); vfx.burst(p.cx, p.cy, 12, 'coin', 12); if (r.gain) floatNum(`${r.gain > 0 ? '+' : ''}${fmt(r.gain)}${game.bok!=null && r.gain>=0?'복전':'냥'}`, p.x, p.y - 20, r.gain > 0 ? 'nyup' : 'nydown'); const k = sellFor; sellFor = -1; jar.classList.remove('selling'); ready = 0; take(k);
}

// ───────────────────────── 합굿 ─────────────────────────
let pair = null, spot = 0; const byUid = (u) => game.talismans.find((t) => t.uid === u);
const pic3 = (t, cls, x) => { const n = el('div', 'fu ' + cls); n.style.left = x + 'px'; n.appendChild(talismanCard(t, { size: 'l' })); return n; };
/** 무엇과 무엇을 합치면 무엇이 되는지 보여 주고 묻는다 */
export function askFuse(f) {
  const A = byUid(f.a), B = byUid(f.b), S = SINMUL_BY_ID[f.id]; if (!A || !B || !S) return; pair = { f, A, B, S }; open(fus, GLOW[5]); state = 'fask'; audio.ui();
  const st = $('#fuse-stage'); st.innerHTML = ''; st.append(pic3(A, 'a', 330), el('b', 'fu-op', '+'), pic3(B, 'b', 560), el('b', 'fu-op eq', '▶'), pic3({ id: S.id, ed: null }, 's shade', 890));
  const left = game.nyang - f.price, a = hook.after(f.price), poor = left < 0;
  $('#fuse-text').innerHTML = `<h3>${S.name}</h3><p>${S.desc}</p><p class="gain">두 부적이 한 칸에 들어가 <b>부적 칸이 하나 빈다.</b></p><p class="cost${poor || a.left < 0 ? ' bad' : ''}">합굿 값 <b>${fmt(f.price)}냥</b> · ${poor ? `<b>${fmt(-left)}냥이 모자라다</b>` : game.isFinal ? `남는 냥 <b>${fmt(left)}냥</b>` : a.left < 0 ? `치르면 자릿세가 <b>${fmt(-a.left)}냥</b> 모자란다` : `자릿세까지 내면 <b>${fmt(a.left)}냥</b>`}</p>`;
  const ft = $('#fuse-foot'); ft.innerHTML = ''; const go = btn('합굿을 벌인다', 'btn-gold', doFuse); go.disabled = poor; ft.append(go, btn('그만두기', 'btn-iron', () => { audio.ui(); haptic(8); closeGrow(); })); spot = 1; lit(); // 앞에서 누르던 엔터로 냥을 쓰지 않게 '그만두기'에 선다
}
const lit = () => $$('#fuse-foot .btn').forEach((b, i) => b.classList.toggle('sel', i === spot));
async function doFuse() {
  if (state !== 'fask') return; const { f, S } = pair, before = game.nyang, r = game.fuse(f.id); if (!r.ok) { audio.deny(); $('#fuse-text .cost').textContent = r.reason; return; }
  state = 'fshow'; const my = run; saveRun(); hook.fused?.(r, before); $('#fuse-foot').innerHTML = ''; $('#fuse-text').innerHTML = ''; $$('.fu-op, .fu.s', fus).forEach((n) => n.remove()); const [a, b] = $$('.fu', fus); audio.holdDuck?.(0.25); audio.curse?.();
  // 두 장이 떠올라 서로를 돌다가 점점 빨라져 부딪친다
  const orbit = (n, x0, s) => { const fr = [{ transform: 'none', easing: 'ease-in-out' }, { transform: `translate(${640 + s * 210 - x0}px, 0) rotate(${s * 6}deg)`, offset: 0.2 }]; for (let k = 1; k <= 16; k++) { const q = k / 16, an = q * q * Math.PI * 5, R = 210 * (1 - q * q * 0.92); fr.push({ transform: `translate(${640 + s * Math.cos(an) * R - x0}px, ${s * Math.sin(an) * R * 0.42}px) scale(${1 + s * Math.sin(an) * 0.16}) rotate(${s * q * 24}deg)`, filter: `brightness(${1 + q * 1.8}) drop-shadow(0 0 ${8 + q * 22}px #ffd268)`, offset: 0.2 + q * 0.8 }); } return play(n, fr, 1500); };
  orbit(a, 330, -1); orbit(b, 560, 1); fus.classList.add('spin'); for (let k = 0; k < 6; k++) { await nap(k < 3 ? 300 : 190); if (!live(my)) return; if (!fast) { audio.talisman?.(k * 2 + 2); vfx.stream('soul', { x: k % 2 ? 200 : 1080, y: 560 - k * 40 }, { x: 640, y: 300 }, { dur: 420, tint: 'gold' }); } }
  await nap(40); if (!live(my)) return; a.remove(); b.remove(); fus.classList.add('born'); growFx?.burst();
  audio.boom?.(); audio.gong?.(3); audio.jackpot(); haptic([24, 24, 48], 2); flash(); shake(true); vfx.explosion(640, 280, 420); vfx.ring?.(640, 280, 520, 'gold'); vfx.burst(640, 280, 46, 'coin', 26); vfx.burst(640, 280, 20, 'soul', 26);
  const n = pic3(r.talisman, 's new', 640); $('#fuse-stage').appendChild(n); play(n, [{ transform: 'scale(2.3) rotate(-10deg)', filter: 'brightness(4)' }, { transform: 'scale(.94) rotate(2deg)', filter: 'brightness(1.6)', offset: 0.6 }, { transform: 'none', filter: 'none' }], 460, { fill: 'none' });
  await nap(560); if (!live(my)) return; $('#fuse-text').innerHTML = `<em>신물이 태어났다</em><h3>${S.name}</h3><p>${S.desc}</p>`; state = 'fend'; ready = performance.now() + 350; fast = false; spot = 0; $('#fuse-foot').append(btn('줄에 붙인다', 'btn-gold', () => endFuse(r))); lit(); audio.holdDuck?.(1);
}
function endFuse(r) { if (state !== 'fend' || performance.now() < ready) return; const at = lrect($('.fu.new', fus)); state = 'end'; closeGrow(); hook.fuseDone?.(r.talisman, at); }

// ───────────────────────── 자판과 누르기 ─────────────────────────
for (const box of [jar, fus]) box.addEventListener('click', () => { if (state === 'show' || state === 'fshow') hurry(); });
window.addEventListener('keydown', (ev) => {
  if (!growUp() || $('dialog[open]') || ev.ctrlKey || ev.altKey || ev.metaKey) return; const c = ev.code, enter = c === 'Enter' || c === 'NumpadEnter' || c === 'Space', dx = c === 'ArrowLeft' ? -1 : c === 'ArrowRight' ? 1 : 0;
  if (c==='KeyD' && state==='pick' && jar.classList.contains('has-summary')) {
    ev.preventDefault(); ev.stopImmediatePropagation(); if(!ev.repeat)jarDetails(); return;
  }
  if (enter && ev.target?.id==='jar-compare') {
    ev.preventDefault(); ev.stopImmediatePropagation(); if(!ev.repeat)jarDetails(); return;
  }
  if (!enter && !dx && c !== 'Escape' && !/^Digit[1-3]$/.test(c) && !/^Arrow/.test(c) && c !== 'Tab') return; ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat && !dx) return;
  if (state === 'show' || state === 'fshow') { if (enter || c === 'Escape') hurry(); return; }
  if (state === 'fask' || state === 'fend') { const bs = $$('#fuse-foot .btn'); if (dx) { const at = (spot + dx + bs.length) % bs.length; if (!bs[at].disabled) spot = at; lit(); audio.hover(); } else if (enter) bs[spot]?.click(); else if (c === 'Escape') bs[bs.length - 1]?.click(); return; }
  if (state !== 'pick') return; const down = $('#jar-foot .btn');
  if (sellFor >= 0) { const bs = $$('.js', jar), at = bs.findIndex((b) => b.classList.contains('sel')); if (dx) { aim(bs[(at + dx + bs.length) % bs.length]); audio.hover(); } else if (enter) (down.classList.contains('sel') ? down : bs[at])?.click(); else if (c === 'ArrowDown' || c === 'ArrowUp') down.classList.toggle('sel', c === 'ArrowDown'); else if (c === 'Escape') unsell(); return; }
  if (c === 'Escape') { skip(); return; } const n = offer.choices.length;
  if (dx) { down.classList.remove('sel'); mark(sel < 0 ? (dx < 0 ? 0 : n - 1) : (sel + dx + n) % n); audio.hover(); } else if (c === 'ArrowDown') { down.classList.add('sel'); audio.hover(); } else if (c === 'ArrowUp') down.classList.remove('sel');
  else if (/^Digit/.test(c)) { if (+c.slice(5) <= n) take(+c.slice(5) - 1); } else if (enter) { if (down.classList.contains('sel')) skip(); else if (sel < 0) { mark(Math.min(1, n - 1)); audio.hover(); } else take(sel); }
});
