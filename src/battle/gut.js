// 굿판 연출 — 신내림 연쇄, 고의 촛불과 그림자, 백 개의 눈. 판을 붙드는 것은 백 개의 눈(결승 첫 판에 한 번)뿐이다
import { $, $$, el, fmt, stage, art, meta, game, onGameChanged, busy, audio, vfx, spd, lrect, shake, flash, toast, isMobile } from '../core.js?v=r347';
import { floorLanding, gEls, ghostAt, ghostImg, cardImg } from './view.js?v=r347';
import { dokWhy } from './overlays.js?v=r347';
import { FACE } from '../granny.js?v=r347';
import { cardDef } from '../data/cards.js?v=r347';
import { bonusCard } from '../ui/bonuscard.js?v=r347';

// ── 그림 ── 아직 없는 그림은 있는 것으로 대신한다. 한 번만 찾아보고, 온 것만 have 에 담긴다
const DIR = 'assets/gut/', have = new Map(), EYES = ['eyes01', 'eyes02', 'eyes03', 'eyes04', 'eyes05', 'eyes06', 'eyes07', 'eyes08', 'eyes_yeomra']; let looked = false, eyesLooked = false;
function look() { if (looked) return; looked = true; for (const n of ['granny_possessed', 'shadow', 'back1', 'back2', 'back3', 'back4']) { const im = new Image(); im.onload = () => { have.set(n, im); if (n === 'shadow') shadeOn(); }; im.src = `${DIR}${n}.png`; } }
function lookEyes() { if (eyesLooked) return; eyesLooked = true; for (const n of EYES) { const im = new Image(); im.onload = () => have.set(n, im); im.src = `${DIR}${n}.png`; } }

function shadeOn() { for (const i of $$('#gut-shade i')) i.classList.add('on'); $('#gut-shade')?.classList.add('on'); }

// ── 바탕 ── 바닥패와 초상보다 아래에 깔려 패와 숫자는 어두워지지 않는다
/** 판 둘레의 촛불 넷. 다섯째는 배경 그림에 그려진 왼쪽 아래 촛불이다 */
const CANDLES = [[1050, 268], [226, 304], [1074, 432], [208, 424]], ALL = CANDLES.length + 1;
/** 그림자들의 눈. 3고부터 앞사람이, 5고에는 뒷사람까지 눈을 뜬다 (왼쪽·오른쪽 그림 안의 자리, 뜨는 고) */
const EYED = [[[139, 288, 3], [14, 297, 5], [54, 318, 4]], [[143, 335, 3], [248, 330, 4], [302, 306, 5]]], peer = ([x, y, n]) => `<s style="left:${x}px;top:${y}px;--n:${n}"></s>`;
let box = null, cur = 0, chain = 0, calls = 0, callT = 0;
function floor() {
  if (box) return box; look(); box = el('div', '', `<div id="gut-shade"><b></b><i>${EYED[0].map(peer).join('')}</i><i class="r">${EYED[1].map(peer).join('')}</i></div>${CANDLES.map(([x, y]) => `<u style="left:${x}px;top:${y}px"></u>`).join('')}<u class="wick"></u><div id="gut-beat"></div><div id="gut-tense"></div>`); box.id = 'gut'; box.setAttribute('aria-hidden', 'true');
  $('#scr-battle').prepend(box); if (have.has('shadow')) shadeOn(); return box;
}
look(); // 이어하기로 곧장 결승에 들어와도 뒷모습이 준비되어 있게 미리 싣는다
/** 번쩍임과 흔들림 설정을 그대로 따른다 */
function manners() { const b = floor(); b.classList.toggle('calm', !meta.settings.flash); b.classList.toggle('still', !meta.settings.shake); b.style.setProperty('--spd', spd()); return b; }

// ── 고: 촛불과 그림자 ──
function setGo(n, live) {
  const b = manners(), was = cur; if (n === was) return; cur = n; b.classList.toggle('live', live); b.style.setProperty('--go', Math.min(n, ALL));
  $$('u', b).forEach((u, k) => { const off = k < n; if (live && off && k >= was && !u.classList.contains('wick')) { const [x, y] = CANDLES[k]; vfx.burst(x, y - 12, 3, 'soul', 5); } u.classList.toggle('off', off); u.style.transitionDelay = !off && live ? `${(k * 90) / spd()}ms` : ''; });
}
/** n고를 불렀다: 촛불 하나가 꺼지고 그림자가 한 걸음 다가온다 */
export function goShadow(n) { setGo(n, true); audio.goShadow?.(n); }
/** 스톱했거나 판이 끝났다: 그림자가 물러나고 촛불이 차례로 살아난다 */
export function goRelease() { if (!cur) return; setGo(0, true); audio.goRelease?.(); }
/** 이어하기처럼 소리 없이 판에 맞춘다. 재생하는 동안에는 엔진이 화면보다 앞서 있으므로 먼저 물러나지 않는다 */
export function syncGo() { const p = game && game.pan, n = p && p.phase !== 'ended' ? p.go : 0; if (busy && n < cur) return; setGo(n, false); }

// ── 누르면 넘어가는 장면 ──
/** ms 뒤나 누를 때 끝난다. 앞 차례에 누르던 손이 새어 들어 장면을 지우지 않게 처음 guard 동안의 누름은 버린다 */
export function hold(ms, guard = 0) {
  const t0 = performance.now(), k = spd();
  return new Promise((done) => {
    const eat = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); }, press = (ev) => { if (ev.type === 'keydown' && (ev.altKey || ev.ctrlKey || ev.metaKey || /^F\d/.test(ev.key))) return; eat(ev); if (!ev.repeat && performance.now() - t0 >= guard / k) end(true); };
    const t = setTimeout(() => end(false), ms / k); function end(pressed) { clearTimeout(t); window.removeEventListener('pointerdown', press, true); window.removeEventListener('keydown', press, true); setTimeout(() => window.removeEventListener('click', eat, true), 260); done(pressed); }
    window.addEventListener('pointerdown', press, true); window.addEventListener('keydown', press, true); window.addEventListener('click', eat, true);
  });
}
/** 장면의 겉: 설정(번쩍임·흔들림·속도)을 함께 입힌다 */
function scene(id, html) { $('#' + id)?.remove(); const n = el('div', '', html); n.id = id; n.classList.toggle('calm', !meta.settings.flash); n.classList.toggle('still', !meta.settings.shake); n.style.setProperty('--spd', spd()); stage.appendChild(n); return n; }
function leave(n, ms = 200) { n.classList.add('gw-off'); setTimeout(() => n.remove(), ms / spd()); }
const face = (i) => `<div class="gw-face"><img src="${ghostImg(game.ghosts[i])}" alt=""><b>${game.ghosts[i].name}</b></div>`, seal = (t) => `<div class="gw-seal"><b>${t}</b></div>`;
/** 그 백귀의 칸에서 제자리로 날아 나온다 */
function stepOut(node, i, delay = 0) { const p = ghostAt(i), r = lrect(node), k = spd(); node.animate(meta.settings.shake ? [{ transform: `translate(${p.x - r.cx}px, ${p.y - r.cy}px) scale(.2)`, opacity: 0.4 }, { transform: 'translate(0, -12px) scale(1.08)', opacity: 1, offset: 0.7 }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 300 / k, delay: delay / k, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'backwards' }); }

// ── 백귀의 고 ── 치는 손을 붙들지 않는다. 0.6초 안에 스스로 사라진다
/** 한 바퀴에 여럿이 부르면 한 덩어리로 묶는다 */
export function foldGo(evs) { const l = evs.filter((e) => e.t === 'ghostGo'); if (!l.length) return evs; let done = false; return evs.flatMap((e) => (e.t !== 'ghostGo' ? [e] : done ? [] : ((done = true), [{ t: 'ghostGo', list: l }]))); }
export function ghostGo(list) {
  const b = manners(), k = spd(), top = Math.max(...list.map((e) => e.go || 1)); audio.ghostGo?.(top);
  $('#gut-tense', b).animate([{ opacity: 0 }, { opacity: Math.min(1, 0.7 + list.length * 0.1), offset: 0.25 }, { opacity: 0 }], { duration: 900 / k, easing: 'ease-out' });
  const inYeomraDuel = !!(game?.yeomraP2 || game?.trueYeomraP2);
  list.slice(0, 8).forEach((e, j) => setTimeout(() => {
    const c = gEls[e.i], p = inYeomraDuel ? { x: 640, y: 190 } : ghostAt(e.i);
    if ((!c && !inYeomraDuel) || $('#scr-battle').hidden) return;
    const t = el('b', 'gut-go' + (e.go > 1 ? ' more' : '') + (list.length > 3 ? ' lot' : ''), e.go > 1 ? `${e.go}고!` : '고!');
    t.style.cssText = `left:${Math.max(76, Math.min(1204, p.x))}px;top:${Math.min(660, Math.max(74, p.y) + (inYeomraDuel ? 42 : 50))}px;--spd:${k}`;
    stage.appendChild(t); setTimeout(() => t.remove(), 900 / k);
    vfx.ring?.(p.x, p.y, 120 + Math.min(4, e.go) * 14, 'red'); vfx.burst(p.x, p.y, 5, 'soul', 11);
    if (inYeomraDuel) {
      const tray = $('#ym-enemy-tray');
      if (tray) { tray.classList.add('acting'); setTimeout(() => tray.classList.remove('acting'), 680 / k); }
    } else if (meta.settings.shake && c) {
      c.style.zIndex = 63; c.animate([{ scale: 1 }, { scale: 2, offset: 0.2 }, { scale: 1.8, offset: 0.7 }, { scale: 1 }], { duration: 800 / k, easing: 'ease-out' }).finished.then(() => (c.style.zIndex = ''), () => (c.style.zIndex = ''));
    }
  }, (j * Math.min(45, 160 / list.length)) / k));
  if (list.length > 1) { const t = el('b', 'gut-go many', `백귀 ${list.length}명이 고!`); t.style.cssText = `left:640px;top:214px;--spd:${k}`; stage.appendChild(t); setTimeout(() => t.remove(), 900 / k); }
}

// ── 백귀가 났다 ── 그 백귀가 앞으로 나와 먹은 패를 족보마다 펼친다
const OF = { hong: (d) => d.ribbon === 'hong', cheong: (d) => d.ribbon === 'cheong', cho: (d) => d.ribbon === 'cho', godori: (d) => d.bird, gwang: (d) => d.type === 'gwang', yeol: (d) => d.type === 'yeol', tti: (d) => d.type === 'tti' };
const cardsOf = (kind, cards) => (OF[kind] ? cards.map((c) => cardDef(c.id || c)).filter((d) => d && OF[kind](d)).sort((a, b) => a.month - b.month) : []);
/** 왜 졌나: 내가 모자랐던 점수, 고를 부른 값, 두 배가 된 까닭 */
function whyLost(e) {
  if (e.charge) return [`마지막 고를 부른 <em>${e.charge.name}</em>의 고박`,`${e.charge.name} → ${e.name} · ${fmt(e.charge.paid)}냥`];
  const go = game.pan.go || 0, sc = game.score(), own = sc.own ?? sc.jokbo ?? 0, need = game.askNeed ? game.askNeed() : 0, left = need - own;
  return [go > 0 ? `내가 <em>${go}고</em>를 부른 사이 먼저 났다` : left > 0 ? `내 점수는 ${fmt(own)}점, 나려면 <em>${fmt(left)}점</em>이 모자랐다` : `내 점수도 ${fmt(own)}점, <em>한발 늦었다</em>`, [e.dokbak ? dokWhy(e) : '', e.pibak && !(e.dokbak && dokWhy(e) !== '독박 두 배') ? '피박 두 배' : '', e.goX > 1 ? `백귀 ${e.ghostGo}고 ×${e.goX}` : ''].filter(Boolean).join(' · ')];
}
/** paid: 냥이 빠져나가는 연출. 넘겨도 한 번은 꼭 부른다 */
export async function ghostWin(e, paid, ms = 2500) {
  const k = spd(), lines = (e.lines || []).slice(0, 7), H = Math.min(92, Math.floor(296 / Math.max(1, lines.length))), step = Math.min(240, 840 / Math.max(1, lines.length)), at = 380 + step * lines.length, [why, more] = whyLost(e), lost = game.pan.stopSum;
  const rows = lines.map((l) => { const cs = cardsOf(l.kind, e.cards || []).slice(0, 10), w = Math.round((H - 8) * 0.667), gap = cs.length > 1 ? Math.min(3, (330 - w * cs.length) / (cs.length - 1)) : 0; return `<li style="height:${H}px"><span>${l.name}</span><p>${cs.length ? cs.map((d) => `<i style="width:${w}px;height:${H - 8}px;margin-right:${gap}px;background-image:url('${cardImg(d)}')"></i>`).join('') : `<i class="book" style="width:${H - 8}px;height:${H - 8}px"></i>`}</p><b>+${fmt(l.pts)}</b></li>`; }).join('');
  const n = scene('gut-win', `<div class="gw-veil"></div>${face(e.ghost)}<div class="gw-sheet frame"><h3>${fmt(e.score)}점으로 먼저 났다!</h3><ul>${rows}</ul><div class="gw-end"><p>${why}</p>${more ? `<p class="gw-more">${more}</p>` : ''}<strong>${e.charge ? "내 지출 0냥" : `-${fmt(e.pay)}냥`}</strong>${lost > 0 ? `<small>멈췄다면 +${fmt(lost)}냥</small>` : ''}</div></div>${e.charge ? seal('고박') : e.dokbak ? seal('독박') : ''}`);
  audio.ghostWin?.(); stepOut($('.gw-face', n), e.ghost); const T = [], cue = (t, f) => T.push(setTimeout(f, t / k)), jolt = meta.settings.shake;
  $('.gw-sheet', n).animate(jolt ? [{ transform: 'translateX(-60px) scaleX(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 200 / k, delay: 180 / k, easing: 'ease-out', fill: 'backwards' });
  $$('li', n).forEach((li, j) => {
    const t = 380 + j * step, cs = $$('i', li); li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90 / k, delay: t / k, fill: 'backwards' }); cs.forEach((c, m) => c.animate(jolt ? [{ transform: 'translateY(-26px) scaleX(.05)', opacity: 0 }, { transform: 'translateY(-6px) scale(1.18)', opacity: 1, offset: 0.6 }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 170 / k, delay: (t + 30 + m * Math.min(34, (step * 0.7) / cs.length)) / k, easing: 'ease-out', fill: 'backwards' }));
    $('b', li).animate(jolt ? [{ scale: 2, opacity: 0 }, { scale: 1, opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 140 / k, delay: (t + step * 0.6) / k, easing: 'ease-in', fill: 'backwards' }); cue(t + 40, () => audio.slap(0.4 + j * 0.08)); cue(t + step * 0.6 + 100, () => audio.tack(j * 2));
  });
  $('.gw-end', n).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 / k, delay: at / k, fill: 'backwards' }); $('strong', n).animate(jolt ? [{ scale: 1.9 }, { scale: 0.94, offset: 0.7 }, { scale: 1 }] : [{}, {}], { duration: 240 / k, delay: at / k, easing: 'ease-in', fill: 'backwards' }); let done = false; const pay = () => { if (!done) { done = true; paid(); } }; cue(at + 60, pay);
  const s = $('.gw-seal', n); if (s) { const t = at + 280; press(s, t); cue(t + 130, () => { audio.stamp(); audio.boom(); shake(true); const r = lrect(s); vfx.ring?.(r.cx, r.cy, 260, 'red'); }); }
  await hold(ms, 450); T.forEach(clearTimeout); pay(); leave(n);
}
/** 도장: 위에서 내리찍는다 */
function press(s, delay = 0) { const k = spd(); s.animate(meta.settings.shake ? [{ scale: 2.6, opacity: 0 }, { scale: 0.92, opacity: 1, offset: 0.75 }, { scale: 1, opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 190 / k, delay: delay / k, easing: 'ease-in', fill: 'backwards' }); }

// ── 고박: 고를 부른 백귀를 두고 내가 먼저 났다 ──
const baks = (e) => (e.pays || []).filter((p) => p.goBak).sort((a, b) => b.paid - a.paid);
/** 정산에 앞서 잡힌 놈들이 끌려 나와 도장을 맞는다 */
export async function bakSlam(e) {
  const l = baks(e); if (!l.length) return; const k = spd(), show = l.slice(0, 3), T = [], n = scene('gut-bak', `<div class="gw-veil"></div><h3>고를 부르고 못 났다!</h3><div class="gb-row">${show.map((p) => `<div class="gb-one">${face(p.i)}${seal('고박')}</div>`).join('')}</div>${l.length > 3 ? `<h4>그 밖에 ${l.length - 3}명도 고박</h4>` : ''}`);
  audio.gong(1); $$('.gb-one', n).forEach((o, j) => { stepOut($('.gw-face', o), show[j].i, j * 70); const t = 400 + j * 170, s = $('.gw-seal', o); press(s, t); T.push(setTimeout(() => { audio.stamp(); audio.slap(1); shake(j === show.length - 1); const r = lrect(s); vfx.ring?.(r.cx, r.cy, 300, 'gold'); vfx.burst(r.cx, r.cy, 14, 'coin', 20); if (j === show.length - 1) flash(true); }, (t + 140) / k)); });
  await hold(840 + show.length * 170, 200); T.forEach(clearTimeout); leave(n, 160);
}
/** 거두는 순간: 고박 맞은 놈에게서는 굵은 엽전 줄기가 쏟아진다. 거두기는 정산 판이 걷힐 때 시작한다 */
export function bakLoot(e) {
  const l = baks(e), board = $('#count-board'); if (!l.length || !board) return () => {}; let tag = null, off = false;
  const go = () => {
    if (off) return; off = true; ob.disconnect(); const k = spd(), r = lrect($('#hud-nyang')), to = { x: r.cx, y: r.cy }, sum = l.reduce((a, p) => a + p.paid, 0), many = Math.max(5, Math.min(22, Math.round(60 / l.length)));
    for (const [j, p] of l.slice(0, 12).entries()) { const q = ghostAt(p.i); vfx.explosion(q.x, q.y, 130); for (let m = 0; m < many; m++) vfx.stream('coin', { x: q.x + (Math.random() - 0.5) * 22, y: q.y + (Math.random() - 0.5) * 22 }, to, { delay: j * 60 + m * 26, dur: 520, size: 27, tint: 'gold', bend: 0.12, clear: { rx: 72, ry: 24, dy: 0 } }); gEls[p.i]?.animate([{ scale: 1 }, { scale: meta.settings.shake ? 1.5 : 1, offset: 0.3 }, { scale: 1 }], { duration: 620 / k }); }
    tag = el('b', '', `고박 ${l.length}명은 두 배! +${fmt(sum)}냥`); tag.id = 'gut-loot'; tag.classList.toggle('still', !meta.settings.shake); tag.style.setProperty('--spd', k); stage.appendChild(tag);
  }, ob = new MutationObserver(() => { if (board.classList.contains('off')) go(); }); ob.observe(board, { attributes: true, attributeFilter: ['class'] });
  return () => { off = true; ob.disconnect(); tag?.remove(); };
}

// ── 보너스의 무게 ──
/** 연쇄의 단. 이어진 수가 눈에 띄게 달라지는 자리다: 2 · 3 · 5 · 8 */
export const tierOf = (n) => (n >= 8 ? 4 : n >= 5 ? 3 : n >= 3 ? 2 : n >= 2 ? 1 : 0);
/** 패가 꽂힌다: 깊은 연쇄일수록 높은 데서 떨어지고 둘레의 바닥패가 밀려났다 돌아온다 */
export function impact(n, uid, at) {
  const t = tierOf(n), k = spd(); if (!t || !meta.settings.shake || meta.settings.lowSpec) return; const me = $(`#floor .card[data-uid="${uid}"]`), D = 260 / k;
  me?.animate([{ translate: `0 ${-10 - t * 9}px` }, { translate: '0 5px', offset: 0.35 }, { translate: '0 0' }], { duration: D, easing: 'ease-in' }); if (t < 2) return;
  const others = $$('#floor .card').filter((c) => c !== me).map((c) => { const r = floorLanding(c), dx = r.cx - at.x, dy = r.cy - at.y; return { c, dx, dy, d: Math.hypot(dx, dy) || 1 }; });
  const list = isMobile ? others.sort((a, b) => a.d - b.d).slice(0, 4) : others;
  for (const { c, dx, dy, d } of list) { const f = Math.max(0.4, 1 - d / (260 + t * 90)) * [0, 0, 14, 22, 34][t]; /* 먼 패도 들썩인다 */ if (f >= 1) c.animate([{ translate: '0 0' }, { translate: `${(dx / d) * f}px ${(dy / d) * f}px`, offset: 0.25 }, { translate: '0 0' }], { duration: D + t * 40 / k, easing: 'ease-out' }); }
}
/** 깊은 연쇄는 판을 건너 번진다: 5부터 백귀 초상이 꽂힌 자리에서 먼 쪽으로 물결치고, 8부터 판 전체가 한 번 튄다. 3부터의 바닥패는 impact 가 민다 */
export function spread(n, at) {
  const t = tierOf(n), k = spd(), jolt = meta.settings.shake; if (t < 3 || meta.settings.lowSpec) return;
  const stride = isMobile ? 3 : 1;
  for (let i = 0; i < gEls.length; i += stride) { const c = gEls[i]; if (!c || c.classList.contains('out')) continue; const p = ghostAt(i), d = Math.hypot(p.x - at.x, p.y - at.y) * (t > 3 ? 0.16 : 0.24) / k, up = 1.16 + Math.min(n, 14) * 0.012;
    if (jolt) c.animate([{ scale: 1 }, { scale: up, offset: 0.3 }, { scale: 1 }], { duration: 230 / k, delay: d, easing: 'ease-out' }); if (!isMobile && meta.settings.flash && i % (t > 3 ? 2 : 3) === 0) $('img', c)?.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 260 / k, delay: d }); }
  if (t > 3 && jolt) $('#scr-battle').animate([{ scale: 1 }, { scale: 1.02, offset: 0.35 }, { scale: 1 }], { duration: 170 / k, easing: 'ease-out' });
}
/** 피를 털린 백귀는 잠깐 쪼그라든다 */
export function drain(i, delay=0, duration=400/spd()) { const n = gEls[i] && $('img', gEls[i]); if (n && meta.settings.shake && !meta.settings.lowSpec) n.animate([{ '--dw': 1, '--dh': 1 }, { '--dw': 0.7, '--dh': 0.82, offset: 0.3 }, { '--dw': 0.78, '--dh': 0.88, offset: 0.65 }, { '--dw': 1, '--dh': 1 }] /* scale 을 바로 움직이면 아흔아홉 칸이 저마다 그래픽 층과 filter 판을 만들어 화면이 멎는다 */, { delay, duration, easing: 'ease-out' }); }
/** 고를 거듭할수록 길어지는 숨: 촛불이 꺼지고 어두워진 뒤에야 징이 운다 */
export async function goBeat(n) {
  const k = spd(), ms = Math.min(340, 110 + n * 50); $('#gut-tense', manners()).animate([{ opacity: 0 }, { opacity: Math.min(1, 0.4 + n * 0.14), offset: 0.5 }, { opacity: 0 }], { duration: (ms + 420) / k, easing: 'ease-out' }); await new Promise((r) => setTimeout(r, ms / k));
}
/** 현판이 클수록 더 높은 데서 찍힌다. 머무는 동안만 커져 있다 */
export function swell(size, ms) { const k = spd(), b = $('#banner'); b.animate(meta.settings.shake ? [{ scale: size * 1.45 }, { scale: size * 0.96, offset: Math.min(0.3, 150 / ms) }, { scale: size, offset: Math.min(0.4, 220 / ms) }, { scale: size }] : [{ scale: size }, { scale: size }], { duration: (ms + 220) / k }); }
/** 더미를 뒤집었는데 내 보너스다: 판이 숨을 죽이고, 패가 떠올라 돌아누운 채 한 박자 멈칫한다. 끝난 자리를 돌려주면 거기서 내리꽂힌다 */
export async function bonusBeat(c, from, q = 1) {
  const k = spd() / q, jolt = meta.settings.shake, b = manners(), to = { x: 640, y: 356 }, f = el('div', 'flycard gut-turn'), hush = el('div'); hush.id = 'gut-hush'; hush.style.setProperty('--spd', k); stage.append(hush, f); f.style.cssText = `left:${to.x - 41}px;top:${to.y - 61}px;width:82px;height:123px;background-image:url('${art('assets/cards/back.png')}')`; audio.whoosh();
  const wait = (ms) => new Promise((r) => setTimeout(r, ms / k)), dx = from.x - to.x, dy = from.y - to.y; f.animate(jolt ? [{ transform: `translate(${dx}px, ${dy}px) scale(.76)` }, { transform: 'scale(1.6)' }] : [{ opacity: 0, transform: 'scale(1.6)' }, { opacity: 1, transform: 'scale(1.6)' }], { duration: 170 / k, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }); await wait(170); audio.bonusTurn?.(); /* 패가 가운데 닿는 소리로 시작해, 앞면이 드러날 때 징이 운다 */
  await wait(190); f.animate([{ transform: 'scale(1.6)' }, { transform: 'scale(.06, 1.7)' }], { duration: 70 / k, easing: 'ease-in', fill: 'forwards' }); await wait(70); f.style.backgroundImage = 'none'; f.appendChild(bonusCard(c.id, { size: 82 })); f.animate([{ transform: 'scale(.06, 1.7)' }, { transform: 'scale(1.85)' }], { duration: 90 / k, easing: 'ease-out', fill: 'forwards' }); audio.flip(true); vfx.ring?.(to.x, to.y, 260, 'gold'); await wait(150);
  f.remove(); hush.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 / k, fill: 'forwards' }); setTimeout(() => hush.remove(), 180 / k); return to;
}

// ── 신내림 연쇄 ── 1·2연쇄는 소리만, 3·4연쇄는 가장자리가 북소리처럼 뛴다. 신은 5연쇄부터 내린다 (보너스 열 장이면 한 런에 한 번 남짓)
const DESCEND = 5, CALLS = [[5, '신이 오셨다!'], [8, '더 쳐라, 더!'], [11, '백귀야, 들어라!']];
let came = null;
export function gutChain(n, alone = false) { // alone: 뒤집혀 나온 보너스. 그 장면은 저 혼자 선다
  if (n < chain) calls = 0; chain = n; const b = manners(); b.dataset.gut = n >= DESCEND ? 3 : n >= 4 ? 2 : n >= 3 ? 1 : 0; b.style.setProperty('--beat', `${Math.max(0.42, 1.15 - n * 0.11)}s`);
  const say = CALLS.filter(([k]) => n >= k).length; if (say > calls) { const first = !$('#gut-granny') && came !== game.pan; came = game.pan; calls = say; /* 크게 내리는 것은 한 판에 한 번 */ if (first) audio.gutDescend?.(); else audio.gutLayer?.(n); if (!alone) surge(n); return possess(CALLS[say - 1][1], first); } audio.gutLayer?.(n); return alone ? undefined : surge(n);
}
/** 긴 연쇄(chain.js): 열 고리부터 고비마다 얼굴이 뚫고 나오고, 스무 고리에 신이 내린다 */
export function gutLink(n, peak, wait = 0) { // wait: 고비의 상을 먼저 말하는 동안 외침이 기다린다. 큰 글은 한 번에 하나
  if (n < chain) calls = 0; chain = n; const b = manners(); b.dataset.gut = n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0; b.style.setProperty('--beat', `${Math.max(0.42, 1.15 - n * 0.03)}s`); if (!peak) return undefined;
  if (n < 20) return n < 10 ? undefined : surge(8); const first = !$('#gut-granny') && came !== game.pan; came = game.pan; if (!first) surge(Math.min(12, 6 + n / 10)); return possess(CALLS[Math.min(2, Math.floor(n / 10) - 2)][1], first, wait);
}
/** 신이 내린 뒤의 연쇄: 그 얼굴이 매번 더 크게 판 가운데를 뚫고 나온다. 화면은 덮지 않는다 */
async function surge(n) {
  if (n <= DESCEND) return; const k = spd(), d = Math.min(n - DESCEND, 7), s = 1.04 + d * 0.09, jolt = meta.settings.shake, i = el('i', 'gut-surge'), top = meta.settings.flash ? 0.96 : 0.6; i.style.backgroundImage = `url('${have.has('granny_possessed') ? DIR + 'granny_possessed.png' : FACE.shock}')`; stage.appendChild(i);
  const T = 420 + d * 30; i.animate(jolt ? [{ transform: `scale(${s * 0.62})`, opacity: 0 }, { transform: `scale(${s * 1.08})`, opacity: top, offset: 0.22 }, { transform: `scale(${s})`, opacity: top, offset: 0.62 }, { transform: `scale(${s * 1.22})`, opacity: 0 }] : [{ transform: `scale(${s})`, opacity: 0 }, { transform: `scale(${s})`, opacity: top, offset: 0.22 }, { transform: `scale(${s})`, opacity: top, offset: 0.62 }, { transform: `scale(${s})`, opacity: 0 }], { duration: T / k, easing: 'ease-out', fill: 'both' }); setTimeout(() => i.remove(), T / k + 20);
  vfx.ring?.(640, 318, 330 + d * 46, d > 3 ? 'gold' : 'red'); vfx.burst(640, 318, 8 + d * 4, 'soul', 15 + d * 2); await new Promise((r) => setTimeout(r, (d % 2 ? 90 : 210) / k)); // 한 장 걸러 한 번씩 숨을 붙든다
}
/** 할머니에게 신이 내린다. 처음에는 판 가운데에 크게 나타났다가 말풍선 자리로 물러나 앉고, 연쇄와 함께 걷힌다. 붙드는 것은 한 판에 한 번 0.9초뿐이다 */
async function possess(text, first, wait = 0) {
  let g = $('#gut-granny'); if (!g) { g = el('div', '', '<i></i><b></b>'); g.id = 'gut-granny'; const own = have.has('granny_possessed'); g.classList.toggle('gut-sub', !own); $('i', g).style.backgroundImage = `url('${own ? DIR + 'granny_possessed.png' : FACE.shock}')`; $('#scr-battle').appendChild(g); }
  g.classList.toggle('still', !meta.settings.shake); g.classList.toggle('calm', !meta.settings.flash); g.style.setProperty('--spd', spd()); $('#scr-battle').classList.add('gut-on');
  if (first) await descend(g, text); else if (meta.settings.shake) g.animate([{ transform: 'none' }, { transform: 'scale(1.7)', offset: 0.25 }, { transform: 'scale(1.55)', offset: 0.65 }, { transform: 'none' }], { duration: 620 / spd(), easing: 'ease-out' }); if (!g.isConnected || g.id !== 'gut-granny') return;
  const b = $('b', g); clearTimeout(callT); b.classList.remove('on'); callT = setTimeout(() => { b.textContent = text; b.classList.add('on'); callT = setTimeout(() => b.classList.remove('on'), 1700 / spd()); }, ((first ? 200 : 0) + wait) / spd());
}
async function descend(g, text) {
  const note = $('#toast'), was = note.hidden ? '' : note.textContent, k = spd(), jolt = meta.settings.shake, n = scene('gut-come', '<div class="gc-veil"></div><i></i><h2></h2>'), i = $('i', n), h = $('h2', n); n.classList.toggle('gut-sub', g.classList.contains('gut-sub')); i.style.backgroundImage = $('i', g).style.backgroundImage; h.textContent = text; g.style.visibility = 'hidden';
  i.animate(jolt ? [{ transform: 'translateY(30px) scale(.72)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'none' }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 170 / k, easing: 'ease-out' }); h.animate(jolt ? [{ scale: 2.2, opacity: 0 }, { scale: 1, opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { duration: 150 / k, delay: 150 / k, easing: 'ease-in', fill: 'backwards' }); shake(false);
  await new Promise((r) => setTimeout(r, 900 / k)); /* 소리가 뚝 끊긴 0.3초(audio.gutDescend) 동안 얼굴만 남는다 */
  if (!g.isConnected || $('#scr-battle')?.hidden) { n.remove(); return; }
  const r = lrect($('i', g)), f = lrect(i); // 이제 자리로 물러난다. 다음 패는 기다리지 않는다
  { const say = note.hidden ? was : note.textContent; if (say) toast(say, 1500); } /* 얼굴에 가려졌던 알림을 처음부터 다시 보여 준다 */
  n.classList.add('go'); i.animate(jolt ? [{ transform: 'none' }, { transform: `translate(${r.cx - f.cx}px, ${r.cy - f.cy}px) scale(${118 / 400})` }] : [{ opacity: 1 }, { opacity: 0 }], { duration: 200 / k, easing: 'cubic-bezier(.5,0,.4,1)', fill: 'forwards' }); setTimeout(() => { n.remove(); g.style.visibility = ''; }, 200 / k);
}
/** 연쇄가 끝났다. 석 장부터는 징 한 번으로 닫는다 */
export function gutEnd(quiet = false) {
  if (!chain) return; const n = chain; chain = calls = 0; clearTimeout(callT); if (box) box.dataset.gut = 0; $('#scr-battle').classList.remove('gut-on');
  const g = $('#gut-granny'); if (g) { g.id = ''; g.className += ' gut-off'; setTimeout(() => g.remove(), 420 / spd()); } if (n >= 3 && !quiet) audio.gutEnd?.();
}
onGameChanged(() => {
  cur = chain = calls = 0; came = null; clearTimeout(callT);
  if (box) { box.dataset.gut = 0; box.style.setProperty('--go', 0); for (const u of $$('u.off', box)) u.classList.remove('off'); }
  $('#scr-battle')?.classList.remove('gut-on', 'gut-hundred');
  for (const q of ['#gut-come', '#gut-win', '#gut-bak', '#gut-granny', '#gut-loot', '#gut-eyes', '#gut-dark', '#gut-hush', '.gut-go', '.gut-surge']) {
    for (const elNode of $$(q)) elNode.remove();
  }
});

// ── 백 개의 눈 ──
const seen = new WeakSet();
/** 어둠 속에 뜨는 눈들(assets/gut/eyes01~08). 가장자리에서 가운데로 갈수록 늦게 뜬다. 마지막에 염라의 눈이 그 사이에서 열린다 */
function gaze() {
  const n = el('div'), rnd = (a) => { const v = Math.sin(a * 127.1) * 43758.5453; return v - Math.floor(v); }; n.id = 'gut-eyes'; n.classList.toggle('still', !meta.settings.shake); n.style.setProperty('--spd', spd()); let h = '';
  for (let r = 0, j = 0; r < 8; r++) for (let c = 0; c < 7; c++, j++) {
    const x = 256 + (c + (r % 2) * 0.5) * 118 + (rnd(j + 1) - 0.5) * 44, y = 130 + r * 66 + (rnd(j + 50) - 0.5) * 46, d = Math.hypot((x - 640) / 440, (y - 352) / 250); if (x > 1040 || (Math.abs(x - 640) < 300 && Math.abs(y - 356) < 125)) continue;
    const w = Math.round(66 + rnd(j + 99) ** 2 * 118); h += `<i style="left:${Math.round(x - w / 2)}px;top:${Math.round(y - w * 0.22)}px;width:${w}px;height:${Math.round(w * 0.4375)}px;background-image:url('${DIR}eyes0${((j * 5 + r) % 8) + 1}.png');--at:${Math.round(Math.max(0, 1.15 - d) * 300 + rnd(j + 7) * 60)}ms"></i>`;
  }
  n.innerHTML = h + '<b></b>'; return n;
}
/** 판을 여는 첫머리. 앞 판의 촛불과 연쇄를 치우고, 결승 첫 판이면 백귀가 한꺼번에 돌아본다 */
export async function gutDeal(e) {
  gutEnd(true); manners(); setGo(0, false); const g = game;
  if (!g.isFinal || e.overtime > 0 || g.overtime > 0 || g.loop > 0 || seen.has(g) || document.hidden) return; lookEyes(); seen.add(g); await hundredEyes();
}
async function hundredEyes() {
  const cells = gEls.filter((c) => !c.classList.contains('out')), scr = $('#scr-battle'), k = spd(), shy = !meta.settings.shake || !!meta.settings.lowSpec, glow = meta.settings.flash && !meta.settings.lowSpec && !isMobile; if (!cells.length) return;
  const dark = el('div'); dark.id = 'gut-dark'; dark.style.setProperty('--spd', k); $('#grid-top').before(dark); scr.classList.add('gut-hundred');
  const backs = cells.map((c, i) => { const own = $('img', c), n = `back${((i * 7 + (i >> 2)) % 4) + 1}`, im = el('img', have.has(n) ? 'gut-back' : 'gut-back gut-sub'); im.alt = ''; im.src = have.has(n) ? `${DIR}${n}.png` : own.src; c.appendChild(im); return im; });
  const eyes = gaze(); dark.after(eyes); // 그림을 미리 풀어 둔다
  const ended = hold(1750); audio.hundredTurn?.();
  const turn = setTimeout(() => {
    dark.classList.add('gaze'); eyes.classList.add('on');
    cells.forEach((c, i) => {
      const own = $('img', c), b = backs[i]; if (shy) { b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260 / k, fill: 'forwards' }); return; }
      const half = 120 / k; b.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: half, easing: 'ease-in', fill: 'forwards' });
      own.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: half, delay: half, easing: 'ease-out', fill: 'backwards' });
    });
    if (glow) for (const c of cells) $('img', c).animate([{ filter: 'brightness(1.35) contrast(1.1)' }, { filter: 'brightness(1.2) contrast(1.1)', offset: 0.8 }, {}], { duration: 1300 / k });
  }, 460 / k);
  await ended; clearTimeout(turn);
  eyes.classList.add('gone'); setTimeout(() => eyes.remove(), 200 / k); for (const b of backs) b.remove(); scr.classList.remove('gut-hundred'); dark.classList.add('gone'); setTimeout(() => dark.remove(), 260 / k);
}
