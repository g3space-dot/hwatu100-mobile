// 밤이 깊어지는 판 — 여섯 라운드가 저녁에서 새벽 직전으로 간다. 겉모습뿐이고 판을 기다리게 하지 않는다.
// 스스로 game.round 를 보고 바뀌므로 부르는 곳이 없다. app.js 가 싣기만 하면 된다.
// 라운드 그림(assets/night/r1~6.jpg, veil1~6.png)은 assets/fx/manifest.json 의 night 에 있는 것만 쓴다. 없으면 battle.jpg 위에 빛과 색만으로 돈다.
import { $, $$, el, meta, game, vfx, spd, isMobile, isIOS, onLowSpecChanged } from '../core.js?v=r340';

const CX = 45, CY = 22, KX = 1190 / 1920, KY = 713 / 1080; // 배경 그림의 점 → 무대 좌표
const GRADE = 'brightness(1.22) contrast(1.04)'; // battle.css 가 배경에 거는 것과 같은 밝기
/** 라운드별 밤. amb 방의 어둠, beam 창으로 든 빛(가운데 x·y, 기울기, 색), rim 하늘빛(왼쪽 -1, 오른쪽 1), warm 촛불의 세기, fog 안개, cold 빈자리, melt 녹은 만큼 */
const NIGHT = [null,
  { amb: [60, 20, 0, 0.08], beam: [452, 372, -0.62, [255, 150, 62], 0.42], rim: [-1, [255, 112, 40], 0.34], warm: 0.28, fog: 0, cold: 0, melt: 0 },
  { amb: [6, 8, 46, 0.36], beam: [866, 300, 0.7, [206, 214, 255], 0.2], rim: [1, [62, 82, 180], 0.26], warm: 0.36, fog: 0.2, cold: 0, melt: 0.2 },
  { amb: [2, 10, 48, 0.44], beam: [770, 316, 0.46, [176, 210, 255], 0.34], rim: [0, [54, 110, 200], 0.26], warm: 0.42, fog: 0.3, cold: 1, melt: 0.42 },
  { amb: [22, 0, 46, 0.56], beam: [642, 330, 0.06, [206, 150, 255], 0.27], rim: [0, [110, 40, 170], 0.3], warm: 0.42, fog: 0.4, cold: 1, melt: 0.62 },
  { amb: [0, 28, 24, 0.6], beam: [500, 350, -0.42, [140, 236, 206], 0.25], rim: [-1, [24, 128, 108], 0.3], warm: 0.38, fog: 0.54, cold: 2, melt: 0.82 },
  { amb: [12, 12, 40, 0.5], beam: [392, 330, -0.8, [214, 196, 226], 0.22], rim: [0, [196, 120, 150], 0.34], warm: 0.3, fog: 0.62, cold: 2, melt: 1 },
];
/** 배경에 붙은 부적 종이. 배경 그림의 점으로 적은 테두리와, 못 박힌 자리 */
const PAPERS = [
  { p: [[1254, 137], [1335, 138], [1345, 178], [1364, 230], [1296, 241], [1281, 182]], at: [1296, 139] },
  { p: [[1604, 661], [1692, 638], [1717, 712], [1632, 728]], at: [1650, 648] },
  { p: [[526, 882], [598, 895], [574, 1034], [496, 1019]], at: [562, 888] },
  { p: [[1369, 890], [1440, 879], [1476, 960], [1470, 1026], [1398, 1031]], at: [1404, 884] },
];
/** 배경 왼쪽 아래의 큰 초: 불꽃과 몸통의 테두리, 녹아 내려가 잠기는 줄 */
const WAX = { flame: [[256, 690], [262, 706], [272, 730], [273, 752], [266, 764], [250, 764], [243, 750], [247, 728], [255, 708]], body: [[218, 768], [228, 760], [250, 759], [276, 762], [293, 767], [300, 778], [303, 822], [297, 834], [298, 862], [226, 862], [226, 840], [217, 838]], floor: 862, drop: 74 };
const SMALL = 19; // 작은 초 네 자루가 다 녹았을 때 내려앉는 높이

const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
const css = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const path = (x, pts, ox = 0, oy = 0) => { x.beginPath(); pts.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a - ox, b - oy)); x.closePath(); };
let busyLoad = false, box = null, faces = [], melted = 0, cur = 0, face = 0, of = null, bg = null, pics = {}, mist = {}, making = null;

/** 라운드 번호 → 밤 1~6. 무한 회차의 7라운드부터는 2~6 을 되풀이한다 (보스와 같은 차례) */
export const nightOf = (round) => (round <= 6 ? Math.max(1, round | 0) : 2 + ((round - 2) % 5));

// ── 빛 한 장 ── 라운드마다 한 번만 굽는다. 화면에는 다 구운 한 장이 짙기만 바뀐다
function bake(cv, n) {
  const N = NIGHT[n], x = cv.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, 640, 360); x.scale(0.5, 0.5);
  const own = !!pics[n], q = own ? 0.62 : 1; x.fillStyle = css(N.amb, N.amb[3] * q); x.fillRect(0, 0, 1280, 720); // 그림에 이미 빛이 있으면 옅게
  const pool = (px, py, r, c, a, op = 'source-over') => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, css(c, a)); g.addColorStop(0.45, css(c, a * 0.42)); g.addColorStop(1, css(c, 0)); x.globalCompositeOperation = op; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); };
  // 하늘빛: 판의 한쪽 가장자리로 스민다
  { const [side, c, a0] = N.rim, a = a0 * (own ? 0.3 : 1), rx = 640 + side * 560; const g = x.createRadialGradient(rx, side ? 150 : 40, 40, rx, side ? 150 : 40, side ? 760 : 640); g.addColorStop(0, css(c, a)); g.addColorStop(0.5, css(c, a * 0.34)); g.addColorStop(1, css(c, 0)); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
    // 창으로 든 빛: 저사양은 CPU blur(3px) 생략하고 부드러운 원형 빛으로 대체
    const [bx, by, k, bc, ba] = N.beam;
    if (!meta.settings.lowSpec) {
      const [t, y] = mk(640, 360); y.scale(0.5, 0.5); y.filter = 'blur(3px)'; y.setTransform(0.5, 0, k * 0.5, 0.5, bx * 0.5, by * 0.5); y.fillStyle = css(bc, 1);
      for (let i = -2; i < 2; i++) for (let j = -2; j < 2; j++) y.fillRect(i * 108 + 11, j * 92 + 10, 86, 72);
      y.setTransform(0.5, 0, 0, 0.5, 0, 0); y.filter = 'none'; y.globalCompositeOperation = 'destination-in'; const f = y.createRadialGradient(bx, by, 30, bx, by, 270); f.addColorStop(0, '#000'); f.addColorStop(0.55, 'rgba(0,0,0,.72)'); f.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = f; y.fillRect(0, 0, 1280, 720);
      x.globalAlpha = ba * (own ? 0.8 : 1); x.drawImage(t, 0, 0, 1280, 720); t.width = t.height = 0;
    }
    pool(bx, by, 330, bc, meta.settings.lowSpec ? 0.28 : 0.22); x.globalAlpha = 1; }
  // 촛불 둘레는 어둠이 걷히고 따뜻하다
  for (const [px, py, r] of lamps()) { pool(px, py, r, [0, 0, 0], 0.62, 'destination-out'); pool(px, py, r * 0.95, [255, 150, 52], N.warm * (own ? 0.7 : 1)); }
}
/** 켜진 자리와 상관없이 초가 선 곳. 작은 초는 gut.js 가 놓은 자리를 읽는다 */
function lamps() { const l = $$('#gut u:not(.wick)').map((u) => [parseFloat(u.style.left), parseFloat(u.style.top) - 14, 120]); l.push([CX + 258 * KX, CY + 740 * KY, 210]); return l; }

// ── 배경에서 오린 것 ──
/** over 가 있으면 그 자리의 안개와 빛을 오린 조각에도 똑같이 입힌다 */
const shade = (x, over, x0, y0, w, h) => { if (!over) return; const sx = over.width / 1280, sy = over.height / 720; x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; x.drawImage(over, (CX + x0 * KX) * sx, (CY + y0 * KY) * sy, w * KX * sx, h * KY * sy, 0, 0, w, h); };
/** 배경 그림에서 테두리 안쪽만 떼어 낸다. 배경과 똑같이 밝혀 둔다 */
function cut(img, polys, pad = 3, over = null) {
  const xs = polys.flat().map((p) => p[0]), ys = polys.flat().map((p) => p[1]), x0 = Math.min(...xs) - pad, y0 = Math.min(...ys) - pad, w = Math.max(...xs) + pad - x0, h = Math.max(...ys) + pad - y0, [c, x] = mk(w, h);
  x.filter = GRADE; x.drawImage(img, x0, y0, w, h, 0, 0, w, h); shade(x, over, x0, y0, w, h); x.globalCompositeOperation = 'destination-in'; x.filter = 'blur(.7px)'; const [m, y] = mk(w, h); for (const p of polys) { path(y, p, x0, y0); y.fill(); } x.drawImage(m, 0, 0); m.width = m.height = 0;
  return { c, x0, y0, w, h };
}
const place = (n, x0, y0, w, h) => { n.style.cssText += `left:${(CX + x0 * KX).toFixed(2)}px;top:${(CY + y0 * KY).toFixed(2)}px;width:${(w * KX).toFixed(2)}px;height:${(h * KY).toFixed(2)}px;`; return n; };
function papers(img, to, over) {
  PAPERS.forEach((P, i) => { const s = cut(img, [P.p], 3, over); s.c.className = 'n-paper'; place(s.c, s.x0, s.y0, s.w, s.h); s.c.style.transformOrigin = `${(P.at[0] - s.x0) * KX}px ${(P.at[1] - s.y0) * KY}px`; s.c.style.setProperty('--k', i); to.appendChild(s.c); });
}
/** 큰 초: 원래 자리를 바로 위의 나무틀로 메우고, 몸통과 불꽃을 떼어 아래로 내린다. 흔들리는 불꽃은 가리는 틀(n-wax) 밖에 둔다 */
function wax(img, to, over) {
  const all = [WAX.flame, WAX.body], x0 = 200, y0 = 684, W = 122, H = WAX.floor - y0, w = place(el('div', 'n-wax'), x0, y0, W, H), up = place(el('div', 'n-up n-low'), x0, y0, W, H);
  const [p, x] = mk(W, H); x.filter = GRADE + ' brightness(1.75) sepia(.35)'; x.drawImage(img, x0 + 26, y0 - 150, W, H, 0, 0, W, H); shade(x, over, x0, y0, W, H); x.filter = 'none'; x.globalCompositeOperation = 'destination-in'; const [m, y] = mk(W, H); y.filter = 'blur(2.5px)'; y.lineWidth = 9; y.lineJoin = 'round'; for (const q of all) { path(y, q, x0, y0); y.fill(); y.stroke(); } x.drawImage(m, 0, 0); m.width = m.height = 0; p.className = 'n-patch';
  const low = el('div', 'n-low'), put = (s, cls, n) => { s.c.className = cls; s.c.style.cssText = `left:${(s.x0 - x0) * KX}px;top:${(s.y0 - y0) * KY}px;width:${s.w * KX}px;height:${s.h * KY}px;`; n.appendChild(s.c); };
  put(cut(img, [WAX.body], 2, over), 'n-body', low); put(cut(img, [WAX.flame], 2), 'n-flame', up); w.append(p, low); to.append(w, up);
}
/** 안개: 불꽃 그림을 크게 번지게 해 잿빛으로 물들인 띠 둘 */
function fog() {
  const f = vfx.img.flame, fw = f.naturalWidth / 6; let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const cls of ['lo', 'hi']) { const [c, x] = mk(800, 150); x.filter = 'blur(9px)'; for (let i = 0; i < 34; i++) { x.save(); x.globalAlpha = 0.34; x.translate(50 + R() * 700, 48 + R() * 58); x.rotate(Math.PI / 2 + (R() - 0.5) * 0.7); x.drawImage(f, fw * (i % 6), 0, fw, f.naturalHeight, -20 - R() * 14, -80, 40 + R() * 26, 150); x.restore(); }
    x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgb(98,112,150)'; x.fillRect(0, 0, 800, 150); x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, 800, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.16, '#000'); g.addColorStop(0.84, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 800, 150); c.className = 'n-fog ' + cls; box.appendChild(c); }
}
/** 작은 초 네 자루를 받침 · 몸통 · 불꽃으로 나눈다. 꺼지고 켜지는 것은 그대로 gut.js 가 한다 */
function split() { for (const u of $$('#gut u:not(.wick)').filter((x) => !x.querySelector('i'))) u.innerHTML = '<i class="n-base"></i><i class="n-top"><i class="n-in"><i class="n-stem"></i><i class="n-fire"></i></i></i>'; $('#gut')?.classList.add('n-split'); }

/** 이번과 다음 라운드의 보스 그림을 미리 싣는다 */
function warm() { if (warm.at === game.round) return; warm.at = game.round; for (const r of [game.round, game.nextRound]) { const b = game.bossAt?.(r); if (b) vfx.warmBoss?.(b.id); } }

/** 그 밤의 그림을 싣는다. 목록(assets/fx/manifest.json 의 night)에 없으면 빛과 색만으로 간다 */
async function fetchNight(n) { if (!n || n > 6 || pics[n] !== undefined) return; pics[n] = 'loading'; const L = vfx.list?.night || [], g = (f) => (L.includes(f) ? vfx._get('assets/night/' + f) : null); try { const [a, v] = await Promise.all([g(`r${n}.jpg`), n > 1 ? g(`veil${n}.png`) : null]); pics[n] = a || null; if (v) mist[n] = v; } catch { pics[n] = null; } }
/** 배경 · 안개 · 빛을 한 장으로 굽는다. 화면을 다 덮는 층이 여럿이면 느린 화면 카드가 장마다 모두 섞어야 한다 */
function* plate(F, n) {
  const ow = meta.settings.lowSpec ? 640 : (isIOS || isMobile) ? 960 : 1280, oh = Math.round(ow * 9 / 16);
  const im = (pics[n] && pics[n] !== 'loading' ? pics[n] : null) || bg, [over, o] = mk(ow, oh), v = mist[n];
  try {
    o.setTransform(ow / 1280, 0, 0, oh / 720, 0, 0);
    if (v) { o.globalAlpha = 0.68; o.drawImage(v, 0, 0, 1280, 720); o.globalAlpha = 1; if (n === 6) { o.globalCompositeOperation = 'destination-in'; const g = o.createLinearGradient(0, 170, 0, 250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); o.fillStyle = g; o.fillRect(0, 0, 1280, 720); o.globalCompositeOperation = 'source-over'; } }
    yield; const [l] = mk(640, 360); bake(l, n); o.drawImage(l, 0, 0, 1280, 720); l.width = l.height = 0;
    yield; const x = F.cv.getContext('2d'), sx = F.cv.width / 1280, sy = F.cv.height / 720; x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, F.cv.width, F.cv.height); x.setTransform(sx, 0, 0, sy, 0, 0);
    if (im) { x.filter = GRADE; x.drawImage(im, CX, CY, 1190, 713); x.filter = 'none'; x.globalCompositeOperation = 'destination-in'; x.save(); x.translate(CX + 595, CY + 356.5); x.scale(595, 363.6); const g = x.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, '#000'); g.addColorStop(0.8, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(-3, -3, 6, 6); x.restore(); x.globalCompositeOperation = 'source-over'; }
    x.drawImage(over, 0, 0, 1280, 720); yield;
    for (const old of $$('canvas', F.things)) old.width = old.height = 0;
    F.things.textContent = ''; if (!im || meta.settings.lowSpec) return; papers(im, F.things, over); yield; wax(im, F.things, over);
  } finally { over.width = over.height = 0; }
}
/** 다음 밤을 숨은 면에 미리 굽는다. 한 번에 한 걸음씩이라 치는 손이 멈칫하지 않고, 라운드가 바뀌면 바꿔 끼우기만 한다 */
let prep = null, shownAt = 0;
function ahead(n) {
  if (n === cur || performance.now() - shownAt < 4000) return; if (pics[n] === undefined) { if (!busyLoad) { busyLoad = true; fetchNight(n).finally(() => { busyLoad = false; }); } return; } if (busyLoad || pics[n] === 'loading') return;
  if (!prep || prep.n !== n) prep = { n, F: faces[face ^ 1], g: null, done: false }; if (prep.done) return; prep.g ||= plate(prep.F, n); prep.done = prep.g.next().done;
}

async function make() {
  const cw = meta.settings.lowSpec ? 640 : (isIOS || isMobile) ? 960 : 1920, ch = Math.round(cw * 9 / 16);
  box = el('div', '', `<div class="n-face"><canvas width="${cw}" height="${ch}"></canvas><div class="n-things"></div></div>`.repeat(2)); box.id = 'night'; box.setAttribute('aria-hidden', 'true');
  faces = $$('.n-face', box).map((n) => ({ n, cv: $('canvas', n), things: $('.n-things', n) })); bg = await load('assets/bg/battle.jpg'); await vfx.loaded;
  if (vfx.img.flame && !meta.settings.lowSpec) fog(); $('#scr-battle').prepend(box);
}

// ── 바꾸기 ──
let paintTok = 0;
function paint(n, live) {
  const tok = ++paintTok;
  const N = NIGHT[n], scr = $('#scr-battle'), was = melted; cur = n; melted = N.melt; box.classList.toggle('live', live); $('#gut')?.classList.toggle('n-live', live); scr.style.setProperty('--melt', N.melt); scr.dataset.cold = N.cold; box.style.setProperty('--fog', N.fog); box.dataset.r = n; box.classList.toggle('misty', !!mist[n]);
  face ^= 1; const F = faces[face], other = faces[face ^ 1];
  const g = prep && prep.n === n && prep.F === F ? prep : { g: null, done: false };
  prep = null; shownAt = performance.now();
  const finish = () => {
    if (tok !== paintTok || !box?.isConnected) return;
    F.n.classList.add('on'); other.n.classList.remove('on'); scr.classList.add('n-own');
    if (live) for (const l of $$('.n-low', F.n)) l.animate([{ transform: `translateY(${was * WAX.drop * KY}px)` }, { transform: `translateY(${N.melt * WAX.drop * KY}px)` }], { duration: 2600 / spd(), easing: 'cubic-bezier(.4,0,.5,1)' });
  };
  if (g.done) { finish(); return; }
  // 1프레임당 1단계씩 분할 굽기: 1라운드 배패 직후 230ms+ 메인 스레드 블로킹 방지
  g.g ||= plate(F, n);
  const step = () => {
    if (tok !== paintTok || !box?.isConnected) { try { g.g.return?.(); } catch {} return; }
    if (g.g.next().done) { finish(); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
const still = () => !game.pan || $('#scr-battle').classList.contains('modal') || $('#stage').classList.contains('deciding') || !!$('dialog[open]');
let lookT = 0, lastSpd = 0;
/** 0.3초마다 살핀다: 라운드가 바뀌었으면 밤을 옮기고, 촛불의 자리와 켜짐을 이펙트에 알린다 */
function look() {
  lookT = 0; if (document.hidden) { vfx.ambient?.(null); return; }
  lookT = setTimeout(look, meta.settings.lowSpec ? 700 : 300); const scr = $('#scr-battle'); if (!game || scr.hidden) { vfx.ambient?.(null); return; }
  if (!box) { making ||= make().catch((e) => console.error('밤 배경을 만들지 못했다', e)); return; } if (!box.isConnected || !$('#gut')) return;
  split(); warm(); const n = nightOf(game.round || 1), live = of === game && cur > 0; const sp = spd(); if (sp !== lastSpd) { lastSpd = sp; box.style.setProperty('--spd', sp); } if (n !== cur) { if (pics[n] === undefined) { if (!busyLoad) { busyLoad = true; fetchNight(n).finally(() => { busyLoad = false; }); } return; } if (busyLoad || pics[n] === 'loading') return; paint(n, live); fetchNight(n + 1); } of = game; ahead(nightOf((game.round || 1) + 1));
  const quiet = vfx.calm || !!meta.settings.lowSpec, stir = meta.settings.shake !== false && !meta.settings.lowSpec; scr.classList.toggle('n-calm', quiet); scr.classList.toggle('n-still', !stir);
  if (still() || meta.settings.lowSpec) { vfx.ambient?.(null); return; }
  const N = NIGHT[n], l = $$('#gut u').filter((u) => !u.classList.contains('off')).map((u) => (u.classList.contains('wick') ? { x: CX + 257 * KX, y: CY + 742 * KY + N.melt * WAX.drop * KY, s: 190 } : { x: parseFloat(u.style.left), y: parseFloat(u.style.top) - 21 + N.melt * SMALL, s: 104 }));
  const chill = N.cold ? $$('.gcell.out-pasan').filter((c) => !c.classList.contains('just')) : []; vfx.ambient?.({ lamps: l, ash: 5 + n * 1.5, warm: 1 - (n - 1) * 0.1, chill: chill.length ? seat(chill[(Math.random() * chill.length) | 0], N.cold) : null });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !lookT) lookT = setTimeout(look, 120); else if (document.hidden && lookT) { clearTimeout(lookT); lookT = 0; vfx.ambient?.(null); } });
onLowSpecChanged((low) => {
  if (!box) return;
  const cw = low ? 640 : (isIOS || isMobile) ? 960 : 1920, ch = Math.round(cw * 9 / 16);
  for (const F of faces) { if (F.cv.width !== cw || F.cv.height !== ch) { F.cv.width = cw; F.cv.height = ch; } }
  if (!low && !$('.n-fog', box) && vfx.img.flame) fog();
  prep = null;
  if (box.isConnected && cur > 0) paint(cur, false);
});
/** 파산한 칸의 가운데 (무대 좌표). 칸은 움직이지 않으니 한 번만 잰다 */
function seat(c, cold) { if (!c._n) { const g = c.parentElement; c._n = [g.offsetLeft + c.offsetLeft + 22, g.offsetTop + c.offsetTop + 24]; } return { x: c._n[0], y: c._n[1], k: cold }; }
lookT = setTimeout(look, 0);
