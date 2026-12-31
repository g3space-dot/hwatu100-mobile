// VFX — 스프라이트 기반 캔버스 연출 (혜성 광선 · 엽전 수금 · 폭발 · 부적 점화 · 점수판 화염 · 불티)
// 바탕 그림은 전부 나노바나나 스프라이트(assets/fx/*.png)다. 시작할 때 한 번만 늘이고 번지게 하고
// 색을 바꿔 한 장(아틀라스)에 구워 두고, 매 화면에서는 그 한 장에서 잘라 찍기만 한다.
// 부르는 때와 인자는 _work/r4/reports/vfx.md 의 표를 본다. 여기 있는 것은 전부 장식이라 게임 진행을 기다리게 하지 않는다.

import { ChainFx, bakeChain } from './vfx-chain.js?v=r335';

const SRC = {
  explosion: 'assets/fx/explosion.png', flame: 'assets/fx/flame.png', soul: 'assets/fx/soul.png',
  coin: 'assets/icons/i01.png', pi: 'assets/cards/back.png', charm: 'assets/relics/r03.png',
};
// 있으면 쓰는 그림. 없는 파일을 부르면 콘솔에 404 가 남으므로 목록(manifest.json)에 있는 것만 부른다
const OPTIONAL = { cometRed: 'comet_red.png', cometGold: 'comet_gold.png', ring: 'ring.png', glyph: 'glyph.png' };
const MANIFEST = 'assets/fx/manifest.json';

const AW = 1024, AH = 1184;
const CELL = {
  comet: { red: [0, 0, 512, 128], gold: [0, 128, 512, 128] },
  glow: { red: [0, 256, 128, 128], gold: [128, 256, 128, 128], white: [256, 256, 128, 128], purple: [384, 256, 128, 128] },
  mask: [512, 256, 128, 128],
  ring: { red: [0, 384, 256, 256], gold: [256, 384, 256, 256], purple: [512, 384, 256, 256] },
  ball: { red: [768, 0, 256, 256], gold: [768, 256, 256, 256] },
  halo: [768, 640, 128, 112], chill: [560, 640, 112, 112],
  smoke: [[768, 512, 128, 128], [896, 512, 128, 128]],
  pi: [0, 640, 48, 72], coin: [64, 640, 72, 72], star: [144, 640, 96, 96],
  glyph: [[256, 640, 72, 72], [328, 640, 72, 72], [400, 640, 72, 72], [472, 640, 72, 72]],
  flame: { red: 760, gold: 890, purple: 1020 }, // 줄의 y. 한 칸 112×120, 6칸
};
const RGB = { red: [255, 40, 28], gold: [255, 168, 44], white: [255, 226, 210], purple: [168, 60, 255] };
const HEAD_U = 448, HEAD_CUT = 320; // 혜성 그림에서 머리 중심과 머리/꼬리를 가르는 자리
const TAIL_N = 5;
const MAX_PARTS = 520, MAX_ITEMS = 700, MAX_EMBERS = 90;
const TAU = Math.PI * 2, rnd = Math.random;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hueOf = (c) => {
  if (!c) return 'red'; if (RGB[c]) return c === 'white' ? 'gold' : c;
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c); if (!m) return 'red';
  const [r, g, b] = m.slice(1).map((h) => parseInt(h, 16)); return b > g && b > r * 0.6 ? 'purple' : g > r * 0.45 ? 'gold' : 'red';
};

import { enqueue, drawRites, arrival, invade, gaze, textShade } from './rites.js?v=r335';
export class Vfx {
  rites = [];
  castFace = new Map();
  rite(kind, at, opts={}) { enqueue(this,kind,at,opts); }
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this._rs = 1; this.lowSpec = false; this._mobile = false; this._dirty = true;
    this._rafFrames = 0; this._lowSec = 0; this._lowNotified = false; this._drawAcc = 0;
    this.onLowFps = null;
    const rawSetTransform = this.ctx.setTransform.bind(this.ctx);
    this._rawSetTransform = rawSetTransform;
    this.ctx.setTransform = (a, b, c, d, e, f) => {
      const s = this._rs;
      if (a === undefined) return rawSetTransform(s, 0, 0, s, 0, 0);
      if (typeof a === 'object' && a) {
        return rawSetTransform(a.a * s, a.b * s, a.c * s, a.d * s, a.e * s, a.f * s);
      }
      return rawSetTransform(a * s, b * s, c * s, d * s, e * s, f * s);
    };
    this.items = []; this.parts = []; this.embers = []; this.flames = []; this.zones = new Map(); this.shields = new Map(); this._boss = null; this.chain = new ChainFx(this, CELL);
    this.list = {}; this._amb = null; this._ambOn = 0; this._ash = []; this._chillT = 0; this.loaded = null;
    this.fps = 60; this.minFps = 60; this.speed = 1; this.emberRate = 0; this.quality = 1;
    this._frames = 0; this._last = performance.now(); this._fpsT = this._last; this._avg = 16.7;
    this._heat = 0; this._heatTo = 0; this._fire = 0; this._fireTo = 0; this._clock = 0; this.anchor = { x: 1016, y: 640, w: 244, h: 72 };
    this.reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.img = {}; this.tex = null; this.heatTex = null; this._piSrc = SRC.pi;
    this._load();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._drop(); this._last = this._fpsT = performance.now(); this._frames = 0; this._rafFrames = 0; this._lowSec = 0; });
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  // ───────────── 그림 준비 ─────────────
  _load() {
    const get = (key, src) => new Promise((res) => { const im = new Image(); im.onload = () => { if (key === 'pi' && this._piSrc !== src) return res(false); this.img[key] = im; res(true); }; im.onerror = () => res(false); im.src = src; });
    const base = Promise.all(Object.entries(SRC).map(([k, s]) => get(k, k === 'pi' ? this._piSrc : s)));
    const extra = fetch(MANIFEST).then((r) => (r.ok ? r.json() : null)).then((m) => {
      this.list = m || {}; const have = new Set((m && m.files) || []); return Promise.all(Object.entries(OPTIONAL).filter(([, f]) => have.has(f)).map(([k, f]) => get(k, 'assets/fx/' + f)));
    }).catch(() => []);
    // r304: 선택 이펙트(manifest.json)가 1.5초 안에 오면 아틀라스를 1회만 베이크(부팅 중복 베이크·롱태스크 제거)
    const earlyBake = Promise.all([base, Promise.race([extra, new Promise((r) => setTimeout(() => r('timeout'), 1500))])]).then(([, ex]) => {
      this._bake();
      return ex === 'timeout';
    });
    this.loaded = Promise.all([earlyBake, extra]).then(([timedOut, got]) => {
      if (timedOut && got && got.some(Boolean)) this._bake();
    });
  }

  /** 기존 그림을 늘이고 번지게 하고 색을 바꿔 한 장에 모은다 (시작할 때 한두 번만 돈다) */
  _bake() {
    const { explosion, flame, soul, coin, pi, charm } = this.img;
    if (!flame || !soul || !explosion) return;
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const [atlas, a] = mk(AW, AH);
    const fw = flame.naturalWidth / 6, fh = flame.naturalHeight, ew = explosion.naturalWidth / 4, eh = explosion.naturalHeight / 2;
    const css = (c, al = 1) => `rgba(${c[0]},${c[1]},${c[2]},${al})`;
    const put = (cell, cv) => a.drawImage(cv, 0, 0, cv.width, cv.height, ...cell);
    /** 그림의 밝기는 두고 색만 바꾼다 */
    const tint = (cv, c, op = 'multiply', al = 1) => {
      const [t, x] = mk(cv.width, cv.height); x.drawImage(cv, 0, 0); x.globalCompositeOperation = op; x.globalAlpha = al; x.fillStyle = css(c); x.fillRect(0, 0, t.width, t.height);
      x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(cv, 0, 0); return t;
    };
    const radial = (x, cx, cy, r, stops) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); for (const [p, s] of stops) g.addColorStop(p, s); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); };

    // 빛 번짐 점
    for (const k of ['red', 'gold', 'white', 'purple']) {
      const [g, x] = mk(128, 128); const c = RGB[k];
      radial(x, 64, 64, 64, [[0, css([255, 244, 226], 1)], [0.1, css(c.map((v) => Math.min(255, v + 90)), 0.95)], [0.26, css(c, 0.55)], [0.55, css(c, 0.16)], [1, css(c, 0)]]); put(CELL.glow[k], g);
    }
    { const [g, x] = mk(128, 128); radial(x, 64, 64, 64, [[0, 'rgba(0,0,0,1)'], [0.62, 'rgba(0,0,0,1)'], [0.8, 'rgba(0,0,0,.6)'], [1, 'rgba(0,0,0,0)']]); put(CELL.mask, g); }

    { const [g, x] = mk(128, 128); radial(x, 64, 64, 64, [[0, 'rgba(255,40,20,0)'], [0.6, 'rgba(255,40,20,0)'], [0.74, 'rgba(255,50,30,.34)'], [0.82, 'rgba(255,96,64,.85)'], [0.88, 'rgba(255,50,30,.42)'], [1, 'rgba(255,30,20,0)']]); put(CELL.halo, g); }

    // 혜성: 불꽃을 눕혀 길게 늘인 꼬리 + 밝은 심 + 영혼 구슬 머리
    const comet = (gold) => {
      const [t, x] = mk(512, 128); x.globalCompositeOperation = 'lighter';
      const lay = (idx, wide, len, al, blur) => { x.save(); x.filter = blur ? `blur(${blur}px)` : 'none'; x.globalAlpha = al; x.translate(HEAD_U + 22, 64); x.rotate(-Math.PI / 2); x.drawImage(flame, fw * idx, fh * 0.04, fw, fh * 0.96, -wide / 2, -len, wide, len); x.restore(); };
      lay(0, 104, 440, 0.55, 9); lay(3, 74, 460, 0.7, 3); lay(5, 46, 400, 0.6, 1);
      let body = gold ? tint(tint(t, [255, 150, 40], 'color', 0.6), [255, 176, 84]) : tint(tint(t, [225, 40, 40], 'color', 0.92), [255, 96, 88]);
      const [b, y] = mk(512, 128); y.drawImage(body, 0, 0); y.globalCompositeOperation = 'destination-in';
      const fade = y.createLinearGradient(0, 0, 512, 0); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(0.35, 'rgba(0,0,0,.28)'); fade.addColorStop(0.72, 'rgba(0,0,0,.85)'); fade.addColorStop(1, 'rgba(0,0,0,1)'); y.fillStyle = fade; y.fillRect(0, 0, 512, 128);
      y.globalCompositeOperation = 'lighter';
      const glow = CELL.glow[gold ? 'gold' : 'red'];
      y.globalAlpha = 0.75; y.drawImage(atlas, ...glow, 100, 50, 420, 28); // 안쪽 심
      y.globalAlpha = 0.85; y.drawImage(atlas, ...CELL.glow.white, 330, 55, 180, 18);
      y.globalAlpha = 1; y.drawImage(atlas, ...glow, HEAD_U - 64, 0, 128, 128); // 머리 빛
      const sw = soul.naturalWidth / 4; const orb = mk(64, 64); orb[1].drawImage(soul, sw + sw * 0.2, soul.naturalHeight * 0.05, sw * 0.39, soul.naturalHeight * 0.88, 0, 0, 64, 64);
      y.globalAlpha = 0.95; y.drawImage(gold ? tint(orb[0], [255, 190, 60], 'color') : orb[0], HEAD_U - 34, 30, 68, 68);
      y.drawImage(atlas, ...CELL.glow.white, HEAD_U - 30, 24, 80, 80);
      return gold ? tint(b, [255, 206, 128]) : b;
    };
    for (const [k, o] of [['red', 'cometRed'], ['gold', 'cometGold']]) { if (this.img[o]) a.drawImage(this.img[o], ...CELL.comet[k]); else put(CELL.comet[k], comet(k === 'gold')); }

    // 충격 고리: 받은 그림이 있으면 색만 바꾸고, 없으면 폭죽 고리를 번지게 쓴다
    for (const k of ['red', 'gold', 'purple']) {
      const [r, x] = mk(256, 256);
      if (this.img.ring) x.drawImage(this.img.ring, 0, 0, 256, 256);
      else { x.globalCompositeOperation = 'lighter'; x.filter = 'blur(5px)'; x.drawImage(explosion, 0, eh, ew, eh, 4, 4, 248, 248); x.filter = 'none'; x.globalAlpha = 0.8; x.drawImage(explosion, 0, eh, ew, eh, 4, 4, 248, 248); x.globalAlpha = 1; radial(x, 128, 128, 124, [[0, 'rgba(255,255,255,0)'], [0.68, 'rgba(255,255,255,0)'], [0.8, 'rgba(255,235,220,.75)'], [0.88, 'rgba(255,255,255,.22)'], [1, 'rgba(255,255,255,0)']]); }
      put(CELL.ring[k], tint(tint(r, RGB[k], 'color'), RGB[k].map((v) => Math.min(255, v + 70))));
    }
    // 불덩이: 불꽃 여섯 장을 둥글게 둘러 세운 것
    { const [r, x] = mk(256, 256); x.globalCompositeOperation = 'lighter'; x.translate(128, 128);
      for (let i = 0; i < 11; i++) { x.save(); x.rotate((i / 11) * TAU); x.globalAlpha = 0.6; const L = 104 + (i % 3) * 10; x.drawImage(flame, fw * (i % 6), 0, fw, fh, -34, -L - 8, 68, L); x.restore(); }
      x.globalAlpha = 1; x.drawImage(atlas, ...CELL.glow.gold, -84, -84, 168, 168); put(CELL.ball.gold, r); put(CELL.ball.red, tint(tint(r, [230, 40, 30], 'color', 0.75), [255, 130, 110])); }
    // 보랏빛 연기: 불꽃을 크게 번지게 한 뒤 어둡게 물들인다
    CELL.smoke.forEach((cell, i) => { const [r, x] = mk(128, 128); x.filter = 'blur(9px)'; for (let j = 0; j < 4; j++) { x.save(); x.translate(64, 64); x.rotate(i + j * 1.7); x.globalAlpha = 0.6; x.drawImage(flame, fw * ((j + i * 2) % 6), 0, fw, fh, -30, -46, 60, 66); x.restore(); } put(cell, tint(tint(r, [110, 40, 170], 'color'), [150, 90, 200])); if (!i) put(CELL.chill, tint(tint(r, [90, 170, 210], 'color'), [170, 220, 240])); });
    // 불꽃 세 빛깔
    for (const [k, c, al, m] of [['red', [235, 30, 30], 0.85, [255, 120, 110]], ['gold', [255, 190, 60], 0.35, [255, 236, 190]], ['purple', [150, 40, 255], 1, [220, 170, 255]]]) { const [r, x] = mk(672, 120); x.imageSmoothingQuality = 'high'; for (let i = 0; i < 6; i++) x.drawImage(flame, fw * i, 0, fw, fh, i * 112 + 2, 2, 108, 116); a.drawImage(tint(tint(r, c, 'color', al), m), 0, CELL.flame[k]); }
    a.imageSmoothingQuality = 'high'; bakeChain(a, atlas, CELL, mk, tint);
    if (pi) a.drawImage(pi, ...CELL.pi); if (coin) { const n = coin.naturalWidth / 96; a.drawImage(coin, 8 * n, 17 * n, 75 * n, 75 * n, ...CELL.coin); a.save(); a.globalCompositeOperation = 'lighter'; a.globalAlpha = 0.35; a.drawImage(coin, 8 * n, 17 * n, 75 * n, 75 * n, ...CELL.coin); a.restore(); }
    a.drawImage(explosion, ew * 0.38, eh * 0.4, ew * 0.24, ew * 0.24, ...CELL.star);
    CELL.glyph.forEach((cell, i) => { const g = this.img.glyph; if (g) a.drawImage(g, (g.naturalWidth / 4) * i, 0, g.naturalWidth / 4, g.naturalHeight, ...cell); else if (charm) a.drawImage(charm, ...cell); });

    // 화면 가장자리 열기
    { const [h, x] = mk(320, 180); const g = x.createRadialGradient(160, 84, 70, 160, 90, 200); g.addColorStop(0, 'rgba(255,40,10,0)'); g.addColorStop(0.45, 'rgba(255,40,10,.05)'); g.addColorStop(0.8, 'rgba(255,60,14,.42)'); g.addColorStop(1, 'rgba(255,110,30,.8)'); x.fillStyle = g; x.fillRect(0, 0, 320, 180); this.heatTex = h; }
    clearTimeout(this._piBmpT);
    const prev = this.tex;
    this._atlasCv = atlas;
    this.tex = atlas;
    if (prev && prev !== atlas) prev.close?.();
    const gen = (this._texGen = (this._texGen || 0) + 1);
    if (window.createImageBitmap) createImageBitmap(atlas).then((b) => { if (this._texGen === gen && this.tex === atlas) this.tex = b; else b.close?.(); }).catch(() => {});
  }
  /** r304: 스킨 전환 시 1024×1184 전체 재베이크 대신 뒷면 셀(48×72)만 증분 패치 (모바일 롱태스크 0ms) */
  _patchPiBack() {
    const pi = this.img.pi;
    if (!pi) return;
    if (!this._atlasCv) { if (this.img.flame && this.img.soul && this.img.explosion) this._bake(); return; }
    const atlas = this._atlasCv, a = atlas.getContext('2d');
    a.clearRect(...CELL.pi);
    a.drawImage(pi, ...CELL.pi);
    const prev = this.tex;
    this.tex = atlas;
    if (prev && prev !== atlas) prev.close?.();
    const gen = (this._texGen = (this._texGen || 0) + 1);
    clearTimeout(this._piBmpT);
    if (window.createImageBitmap) {
      this._piBmpT = setTimeout(() => {
        if (this._texGen !== gen || this.tex !== atlas) return;
        createImageBitmap(atlas).then((b) => { if (this._texGen === gen && this.tex === atlas) this.tex = b; else b.close?.(); }).catch(() => {});
      }, 1200);
    }
  }

  // ───────────── 바깥에서 부르는 것 ─────────────
  setResScale(s) {
    const ns = clamp(+s || 1, 0.45, 1);
    const w = Math.round(1280 * ns), h = Math.round(720 * ns);
    if (Math.abs(ns - this._rs) < 0.005 && this.cv.width === w && this.cv.height === h) return;
    this._rs = ns;
    this.cv.width = w;
    this.cv.height = h;
  }
  setLowSpec(low, mobile = false, ios = false) {
    this.lowSpec = !!low;
    this._mobile = !!mobile;
    this._ios = !!ios;
    this.setResScale(this.lowSpec ? 0.55 : this._ios ? 0.65 : this._mobile ? 0.75 : 1);
    this.quality = this.lowSpec ? 0.35 : this._ios ? 0.55 : this._mobile ? 0.65 : 1;
    this._lowSec = 0;
    if (this.lowSpec) { this.embers.length = 0; this._ash.length = 0; }
  }
  clear() { this._boss?.('clear'); this.shields.clear(); this._drop(); this._heat = this._heatTo = this._fire = this._fireTo = 0; this._rawSetTransform(1, 0, 0, 1, 0, 0); this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); this.ctx.setTransform(1, 0, 0, 1, 0, 0); }
  _drop() { this.rites.length=0; this.items.length = 0; this.parts.length = 0; this.flames.length = 0; this.embers.length = 0; this._ash.length = 0; this.chain.drop(); this.zones.clear(); }
  /** 지금 살아 있는 물체 수 (검사용) */
  count() { return this.rites.length + this.items.length + this.parts.length + this.flames.length + this.embers.length + this.chain.count(); }
  /** 섬광·흔들림 줄이기. 설정의 '화면 흔들림'을 끄면 true 로 부른다 */
  setReduced(on) { this.reduced = !!on; }
  get calm() { return this.reduced; }
  set calm(on) { this.reduced = !!on; }
  setPiBack(src) {
    if (!src || src === this._piSrc) return;
    this._piSrc = src;
    const im = new Image();
    im.onload = () => {
      if (this._piSrc !== src) return;
      this.img.pi = im;
      this._patchPiBack();
    };
    im.src = src;
  }
  setEmbers(rate) { this.emberRate = rate; }

  /** 곡선으로 빨려 드는 혜성. kind: 'pi' | 'coin' | 'soul', from·to: {x,y}
   *  opts: delay, dur, size, bend, onDone, tint('red'|'gold'), clear(false 또는 {rx,ry,dy}: 도착점에서 비워 둘 타원) */
  stream(kind, from, to, opts = {}) {
    if (document.hidden || this.items.length >= Math.max(140, Math.round(MAX_ITEMS * this.quality))) return;
    const dx = to.x - from.x, dy = to.y - from.y;
    // 휘는 쪽은 화면 가운데로 부푸는 쪽: 사방에서 소용돌이처럼 모여든다
    const b = (opts.bend ?? 0.2) * (0.6 + rnd() * 0.8), mx = from.x + dx * 0.5, my = from.y + dy * 0.5;
    const side = (-dy) * (640 - mx) + dx * (330 - my) >= 0 ? 1 : -1; const s = rnd() < 0.12 ? -side : side;
    // 강탈은 실제 백귀 자리에서 출발해 피 칸에 도착한다. 가까운 자리도 먼저 판 안쪽으로 패를 내민다.
    const lane = (opts.surge || 4) - 4;
    const cx = opts.surge ? (from.x < 210 ? 582 + 54*lane : from.x > 1070 ? 985 + 41*lane : 253 + from.x*.65 + 48*lane) : mx - dy * b * s;
    const cy = opts.surge ? (from.y < 146 ? 155 + lane*41 : 89 + from.y*.37 + lane*55) : my + dx * b * s;
    const len = (Math.hypot(dx, dy) + Math.hypot(cx - from.x, cy - from.y) + Math.hypot(to.x - cx, to.y - cy)) / 2 || 1;
    const coin = kind === 'coin';
    const z = opts.clear === false ? null : this._zone(to, opts.clear); if (z) z.fly++;
    this.items.push({ t: 'stream', kind, surge: opts.surge || 0, x0: from.x, y0: from.y, cx, cy, x1: to.x, y1: to.y, len, z, age: -(opts.delay || 0), dur: (opts.dur || 620) * (opts.onBeat ? 0.98 + rnd() * 0.04 : 0.85 + rnd() * 0.3), size: opts.size || 26, hue: opts.tint ? hueOf(opts.tint) : coin && rnd() < 0.22 ? 'gold' : 'red', mate: kind === 'pi' && rnd() < 0.3, onDone: opts.onDone, spin: rnd() * 6, spk: 0, hit: false, dx: 0, dy: 0, x: from.x, y: from.y });
  }
  beam(from, to, opts = {}) { this.stream(opts.kind || 'soul', from, to, opts); }

  // ── 긴 연쇄 (src/vfx-chain.js) ── n 은 고리 수. 5·10·20·30·40 에서 한 단씩 커진다
  /** 고리마다: 앞 고리 자리에서 at 까지 불의 사슬 한 마디. opts.kind 'draw'|'flip'|'steal'|'charm' */
  chainLink(n, at, opts) { this.chain.link(n, at, opts); }
  /** 피의 줄기: hits [{x,y,n 뜯긴 장수}] 에서 to 로. opts: n 고리 수, ms */
  chainRob(hits, to, opts) { return this.chain.rob(hits, to, opts); }
  /** 고비의 폭발 */
  chainPeak(n, at) { this.chain.peak(n, at); }
  /** 싹쓸이: pts 를 차례로 끈다. opts: ms, at(마지막에 모여 터지는 자리), onOut(k). 끝나면 풀린다 */
  chainWipe(pts, opts) { return this.chain.wipe(pts, opts); }
  /** 연쇄가 끝났다: 사슬이 0.3초에 꺼진다 */
  chainEnd() { this.chain.end(); }
  /** 빨리 감기: speed 위에 한 번 더 곱한다 */
  get chainRate() { return this.chain.rate; }
  set chainRate(k) { this.chain.rate = k > 0 ? k : 1; }

  /** 도착점: 네 줄기 이상이 한곳에 몰리면 그 둘레를 비우고 고리로 바꾼다 */
  _zone(to, o) {
    const key = Math.round(to.x) + ',' + Math.round(to.y); let z = this.zones.get(key);
    if (!z) { z = { x: to.x, y: to.y + (o?.dy ?? -6), rx: o?.rx ?? 86, ry: o?.ry ?? 52, fly: 0, on: 0, pow: 0 };
      // 점수판처럼 넓은 곳은 받아 둔 자리에 맞춘다
      const A = this.anchor; if (!o && A && to.x > A.x && to.x < A.x + A.w && Math.abs(to.y - A.y) < 120) { z.rx = A.w * 0.5; z.ry = 44; z.y = to.y + 16; }
      this.zones.set(key, z); }
    return z;
  }

  explosion(x, y, size = 220) {
    if (document.hidden) return; const calm = this.reduced;
    this.items.push({ t: 'sheet', x, y, size, age: 0, dur: 520, alpha: calm ? 0.4 : 1 });
    if (!calm) { // 밝은 순간은 0.2초 안에 끝난다. 번쩍임 줄이기에서는 아예 빼고 붉은 불덩이만 옅게 남긴다
      this._puff(CELL.glow.gold, x, y, size * 0.7, size * 1.5, 170, 0.8);
      this._puff(CELL.ball.gold, x, y, size * 0.35, size * 0.95, 190, 1, { rot: rnd() * TAU, vr: 0.0012 });
    }
    this._puff(CELL.ball.red, x, y, size * 0.5, size * (calm ? 0.7 : 1.05), 330, calm ? 0.3 : 0.7, { rot: rnd() * TAU, delay: calm ? 0 : 70 });
    this.ring(x, y, size * 1.35, 'red'); this._sparks(x, y, calm ? 12 : 22, 'gold', 5, 9);
  }
  burst(x, y, n = 14, kind = 'soul', size = 18) {
    if (document.hidden) return; const coin = kind === 'coin';
    const count = Math.max(4, Math.round(n * this.quality));
    if (!this.reduced) this._puff(CELL.glow[coin ? 'gold' : 'red'], x, y, size * 2, size * (coin ? 6 : 5), 180, 0.7);
    for (let i = 0; i < count; i++) { const a = rnd() * TAU, v = 2 + rnd() * 6; this._part(x, y, Math.cos(a) * v, Math.sin(a) * v - 2, 420 + rnd() * 380, coin ? size * (0.6 + rnd() * 0.8) : size * (0.35 + rnd() * 0.5), coin ? 'coin' : 'red', 0.22); }
    if (coin) this._sparks(x, y, Math.min(14, count), 'gold', 4, 6);
  }
  /** 사각 영역 윗변을 따라 타오르는 불꽃 줄 (배너/로또/고 연출) */
  flameLine(x, y, w, n = 9, size = 70, dur = 1600, slope = 0) {
    if (document.hidden) return; n = Math.min(n, 120 - this.flames.length);
    for (let i = 0; i < n; i++) this.flames.push({ x: x + (w * (i + 0.5)) / n + (rnd() - 0.5) * 10, y: y + slope * w * ((i + 0.5) / n - 0.5) + (rnd() - 0.5) * 8, size: size * (0.75 + rnd() * 0.5), age: -rnd() * 200, dur, ph: rnd() * 6 });
  }
  /** 퍼지는 충격 고리. color: 'red' | 'gold' | 'purple' | '#rrggbb' */
  ring(x, y, size = 160, color = 'red') { if (!document.hidden) this._puff(CELL.ring[hueOf(color)], x, y, size * 0.25, size, 380, this.reduced ? 0.3 : 0.85, { rot: rnd() * TAU }); }

  /** 부적 발동. x·y 는 부적 칸 가운데, h 는 칸 높이(전투 화면 75). 불은 칸 아래에서 피어 칸을 감싸고 옆 칸·위 초상화로 번지지 않는다.
   *  rarity 1 일반(작은 불꽃) 2 희귀(붉은 불) 3 전설(금빛 폭발) 4 금기(보랏빛 연기). big 은 1.25배 */
  talismanFire(x, y, { rarity = 1, big = false, h = 75 } = {}) {
    if (document.hidden) return; const m = (h / 75) * (big ? 1.25 : 1), calm = this.reduced, q = calm ? 0.5 : 1, foot = y + h * 0.46;
    const light = (hue, s0, s1, al) => { if (!calm) this._puff(CELL.glow[hue], x, y, s0 * m, s1 * m, 180, al); };
    // 불꽃은 밑동을 칸 아랫변에 맞춘다
    const fl = (hue, dx, w, dur, delay = 0) => this._puff([0, CELL.flame[hue], 112, 120], x + dx * m, foot - w * m * 0.5, w * m * 0.8, w * m, dur, calm ? 0.7 : 1, { frames: 6, vy: -0.012, delay });
    const glyphs = (n, hue) => { for (let i = 0; i < n; i++) { const dx = (i - (n - 1) / 2) * 17 * m + (rnd() - 0.5) * 5, o = { vy: -0.045, delay: 60 + i * 45 }; this._puff(CELL.glow[hue], x + dx, y - 4, 30 * m, 24 * m, 600, calm ? 0.2 : 0.5, o); this._puff(CELL.glyph[(rnd() * 4) | 0], x + dx, y - 4, 16 * m, 24 * m, 620, 1, { ...o, rot: (rnd() - 0.5) * 0.5, add: false }); } };
    if (rarity <= 1) { fl('gold', 0, 42, 380); light('gold', 30, 66, 0.55); this._sparks(x, y, 4 * q, 'gold', 2, 4.5); glyphs(1, 'gold'); }
    else if (rarity === 2) { light('red', 40, 110, 0.8); this.ring(x, y, 92 * m, 'red'); if (!calm) this._puff(CELL.ball.red, x, y, 30 * m, 84 * m, 280, 0.8, { rot: rnd() * TAU }); fl('red', -13, 48, 440, 30); fl('red', 13, 48, 440, 70); fl('red', 0, 64, 480); this._sparks(x, y, 9 * q, 'red', 3, 5.5); glyphs(2, 'red'); }
    else if (rarity === 3) { light('gold', 80, 175, 0.85); if (!calm) this._puff(CELL.ball.gold, x, y, 40 * m, 116 * m, 300, 0.9, { rot: rnd() * TAU }); this.items.push({ t: 'sheet', x, y, size: 150 * m, age: 0, dur: 540, alpha: calm ? 0.4 : 1 }); this.ring(x, y, 138 * m, 'gold'); this.ring(x, y, 92 * m, 'gold'); fl('gold', -15, 56, 520, 60); fl('gold', 15, 56, 520, 90); fl('gold', 0, 78, 560, 30); this._sparks(x, y, 16 * q, 'gold', 4.5, 7); for (let i = 0; i < 5 * q; i++) this._part(x, y, (rnd() - 0.5) * 6, -2 - rnd() * 3.5, 650, 14 * m, 'coin', 0.26); glyphs(3, 'gold'); }
    else { light('purple', 60, 140, 0.85); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; this._puff(CELL.smoke[i & 1], x + Math.cos(a) * 9 * m, y + 6 + Math.sin(a) * 12 * m, 30 * m, (62 + rnd() * 22) * m, 740 + rnd() * 220, 0.72, { vx: Math.cos(a) * 0.022, vy: -0.022 + Math.sin(a) * 0.012, rot: rnd() * TAU, vr: (rnd() - 0.5) * 0.0014, add: false }); } this.ring(x, y, 112 * m, 'purple'); fl('purple', -13, 52, 600, 60); fl('purple', 13, 52, 600, 110); fl('purple', 0, 74, 660); this._sparks(x, y, 9 * q, 'purple', 3, 6); glyphs(2, 'purple'); }
  }

  /** 점수판 윗변 자리 (무대 좌표). h 는 불꽃이 오를 수 있는 가장 높은 높이(기본 72). scoreFire 가 여기서 타오른다 */
  setScoreAnchor(r) { if (r) this.anchor = { x: r.x, y: r.y, w: r.w, h: r.h || 72 }; }
  /** 점수판 화염 0(끔)~6. 서서히 커지고 서서히 꺼진다 */
  scoreFire(level = 0) { this._fireTo = clamp(+level || 0, 0, 6); }
  /** 고 단계별 화면 가장자리 열기 0~3 */
  heat(level = 0) { this._heatTo = clamp(+level || 0, 0, 3); }

  /** 가만히 있는 판의 숨: { lamps: [{x,y,s}] 켜진 촛불, ash 떠도는 재의 수, warm 재의 온기 0~1, chill: {x,y,k} 찬 김이 오를 파산한 칸 }. null 이면 서서히 걷힌다 (src/battle/night.js 가 부른다) */
  ambient(a) { if (a) this._amb = a; this._ambTo = a ? 1 : 0; }

  /** 이 네모 안에는 이펙트를 그리지 않는다(글자 가리지 않기). key 로 여러 개, rect 를 null 로 주면 거둔다. {x,y,w,h, keep: 남길 밝기 0~1} */
  keepOut(key, rect) { if (rect) this.shields.set(key, rect); else this.shields.delete(key); }

  _get(src) { const m = (this._keep ||= new Map()); if (!m.has(src)) m.set(src, new Promise((r) => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; })); return m.get(src); }
  /** 곧 나올 보스의 상반신 그림을 미리 싣는다. 등장하는 순간에 기다리지 않게 */
  warmBoss(id) { const f = id + '.png'; if (this.list?.boss?.includes(f)) this._get('assets/boss/' + f); }

  /** 보스 등장 한 장면. 끝나거나 넘기면 풀린다: 'done' | 'skip' | 'clear'
   *  opts: line(룰 한 줄), ms(기본 1400), speed, still(멈춘 그림), on(k)('stand'|'hit'|'name'|'rule' 순간 — 소리용), freeze(그 시각에 세워 둔다 — 캡처용) */
  bossIntro(boss, opts = {}) { this._boss?.('skip'); if (document.hidden || !this.tex) return Promise.resolve('done'); return playBoss(this, boss, opts); }

  // ───────────── 입자 ─────────────
  _puff(cell, x, y, s0, s1, dur, alpha, o) { if (this.items.length < Math.max(140, Math.round(MAX_ITEMS * this.quality))) this.items.push({ t: 'puff', cell, x, y, s0, s1, dur, alpha, age: -(o?.delay || 0), vx: o?.vx || 0, vy: o?.vy || 0, rot: o?.rot || 0, vr: o?.vr || 0, add: o?.add !== false, frames: o?.frames || 1, ph: (rnd() * 6) | 0 }); }
  _part(x, y, vx, vy, dur, size, hue, g) { if (this.parts.length < MAX_PARTS * this.quality) this.parts.push({ x, y, vx, vy, age: 0, dur, size, hue, g, spin: rnd() * 6 }); }
  _sparks(x, y, n, hue, v, size) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, s = v * (0.4 + rnd()); this._part(x, y, Math.cos(a) * s, Math.sin(a) * s - 1, 300 + rnd() * 380, size * (0.6 + rnd() * 0.7), hue, 0.14); } }

  // ───────────── 그리기 ─────────────
  _loop(now) {
    requestAnimationFrame(this._loop);
    const gap = now - this._last; this._last = now; this._frames++; this._rafFrames++;
    if (now - this._fpsT >= 1000) {
      if (now - this._fpsT < 1500) {
        this.fps = Math.round((this._rafFrames * 1000) / (now - this._fpsT));
        if (this.fps < this.minFps) this.minFps = this.fps;
        if (!document.hidden && !this.lowSpec && !this._lowNotified && !window.__HOLD__ && !this._boss && this.fps > 0 && this.fps < 36) {
          this._lowSec++;
          if (this._lowSec >= 3) {
            const shown = this.onLowFps?.(this.fps);
            if (shown !== false) this._lowNotified = true;
            this._lowSec = 0;
          }
        } else {
          this._lowSec = 0;
        }
      }
      this._frames = 0; this._rafFrames = 0; this._fpsT = now;
    }
    // 느린 컴퓨터에서는 불티부터 줄인다
    const maxQ = this.lowSpec ? 0.4 : this._ios ? 0.58 : this._mobile ? 0.72 : 1;
    if (gap < 200) { this._avg += (gap - this._avg) * 0.04; this.quality = clamp(this.quality + (this._avg > 21 ? -0.01 : 0.004), 0.35, maxQ); }
    const active = !!(this.items.length || this.parts.length || this.flames.length || this.rites.length || this.zones.size || this.chain.count() || this._fire > 0.03 || this._fireTo > 0.03 || this._heat > 0.02 || this._heatTo > 0.02);
    const ambActive = !this.lowSpec && !this.reduced && !!(this._amb && (this._ambOn > 0.02 || this._ambTo > 0 || this._ash.length));
    const embersActive = !this.lowSpec && !this.reduced && !!(this.emberRate > 0 || this.embers.length);
    const anyDraw = active || ambActive || embersActive || this.shields.size > 0;
    if (!anyDraw && !this._dirty) return;
    const minInterval = this.lowSpec ? (active ? 32 : 80) : this._mobile ? (active ? 0 : 42) : 0;
    this._drawAcc += clamp(gap, 0, 120);
    if (minInterval > 0 && this._drawAcc < minInterval) return;
    const stepDt = clamp(this._drawAcc, 0, 120);
    this._drawAcc = 0;
    this._draw(stepDt, anyDraw); // 초당 8장까지는 제 시각에 닿는다. 그보다 길게 멎었던 뒤에는 건너뛰지 않고 이어 간다
  }

  _draw(dtRaw, anyDraw = true) {
    const c = this.ctx, dt = dtRaw * this.speed, T = this.tex; this._clock += dtRaw;
    this._rawSetTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, this.cv.width, this.cv.height);
    this._dirty = anyDraw;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (!T || !anyDraw) return;
    c.globalCompositeOperation = 'lighter'; c.imageSmoothingEnabled = true;
    if (!this.lowSpec && !this.reduced) this._drawAmbient(c, T, dtRaw);
    this._drawHeat(c, dtRaw);
    if (!this.lowSpec && !this.reduced) this._drawEmbers(c, T, dtRaw);
    this._drawFire(c, T, dtRaw); this._drawFlames(c, dt);
    this._drawStreams(c, T, dt); this.chain.draw(c, T, dt); this._drawPuffs(c, T, dt); this._drawParts(c, T, dt); drawRites(this,c,dt); this._drawZones(c, T, dt); this._drawShields(c);
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }

  /** 촛불의 번짐, 떠도는 재, 파산한 자리의 찬 김. 큰 연출이 도는 동안에는 재와 김을 쉬어 자리를 비켜 준다 */
  _drawAmbient(c, T, dt) {
    const A = this._amb, still = this.reduced; this._ambOn += ((this._ambTo || 0) - this._ambOn) * (1 - Math.exp(-dt / 220)); const on = this._ambOn;
    if (!A || on < 0.02) { if (on < 0.02 && !this._ambTo) { this._ash.length = 0; this._amb = null; } return; }
    const g = CELL.glow.gold, w = CELL.glow.white, t = this._clock / 1000, crowded = this.items.length > 24;
    A.lamps.forEach((l, i) => { const f = still ? 0.9 : 0.86 + 0.08 * Math.sin(t * 5.3 + i * 2.1) + 0.06 * Math.sin(t * 11.7 + i * 4.3), s = l.s * (0.94 + 0.08 * f); c.globalAlpha = 0.34 * f * on; c.drawImage(T, g[0], g[1], 128, 128, l.x - s / 2, l.y - s / 2, s, s);
      if (!still && !crowded && rnd() < 0.004 * (dt / 16.7) * this.quality) this._part(l.x + (rnd() - 0.5) * 6, l.y - 6, (rnd() - 0.5) * 0.5, -0.7 - rnd() * 0.6, 1300, 5, 'gold', -0.004); });
    const ash = this._ash, f = dt / 16.7; if (!still && !crowded && ash.length < A.ash * this.quality && rnd() < 0.05 * f) ash.push({ x: 200 + rnd() * 880, y: 96 + rnd() * 380, vx: (rnd() - 0.5) * 0.24, vy: 0.08 + rnd() * 0.2, age: 0, dur: 6000 + rnd() * 5000, s: 3 + rnd() * 3.4, ph: rnd() * 6, hot: rnd() < 0.3 });
    for (let i = ash.length - 1; i >= 0; i--) { const e = ash[i]; e.age += dt; const k = e.age / e.dur; if (k >= 1) { ash[i] = ash[ash.length - 1]; ash.pop(); continue; }
      e.x += (e.vx + Math.sin(e.age / 900 + e.ph) * 0.22) * f; e.y += (e.hot ? -e.vy * 1.4 : e.vy) * f; const u = e.hot ? g : w, tw = Math.abs(Math.cos(e.age / 700 + e.ph)), a = Math.min(1, k * 5, (1 - k) * 4); c.globalAlpha = (e.hot ? 0.75 * A.warm : 0.42) * a * on; c.drawImage(T, u[0], u[1], 128, 128, e.x - e.s, e.y - e.s * (0.35 + 0.65 * tw), e.s * 2, e.s * 2 * (0.35 + 0.65 * tw)); }
    if (A.chill && !still && !crowded && (this._chillT -= dt) <= 0) { this._chillT = 1500 / A.chill.k; for (let i = 0; i < 3; i++) this._puff(CELL.chill, A.chill.x + (rnd() - 0.5) * 16, A.chill.y + 6, 14, 40 + rnd() * 14, 1900 + rnd() * 700, 0.2, { vx: (rnd() - 0.5) * 0.006, vy: -0.009 - rnd() * 0.005, rot: rnd() * TAU, delay: i * 260 }); }
  }

  _drawHeat(c, dt) {
    this._heat += (this._heatTo - this._heat) * (1 - Math.exp(-dt / 350)); if (this._heat < 0.02) return;
    const pulse = this.reduced ? 0.6 : 0.86 + 0.14 * Math.sin(this._clock / (420 - this._heat * 70));
    c.globalAlpha = clamp(this._heat * 0.2 * pulse, 0, 0.62); c.drawImage(this.heatTex, 0, 0, 1280, 720);
  }

  _drawEmbers(c, T, dt) {
    const f = dt / 16.7, rate = (this.emberRate + this._heat * 0.1) * f;
    if (rate > 0 && this.embers.length < MAX_EMBERS * this.quality && rnd() < rate) this.embers.push({ x: rnd() * 1280, y: 730, vy: -(0.5 + rnd() * 1.2) * (1 + this._heat * 0.35), vx: (rnd() - 0.5) * 0.5, age: 0, dur: 5000 + rnd() * 4000, size: 7 + rnd() * 10, ph: rnd() * 6, hue: rnd() < 0.35 ? 'gold' : 'red' });
    for (let i = this.embers.length - 1; i >= 0; i--) {
      const e = this.embers[i]; e.age += dt; e.x += (e.vx + Math.sin(e.age / 600 + e.ph) * 0.3) * f; e.y += e.vy * f;
      const k = e.age / e.dur; if (k >= 1 || e.y < -20) { this.embers[i] = this.embers[this.embers.length - 1]; this.embers.pop(); continue; }
      const g = CELL.glow[e.hue], s = e.size * (0.8 + 0.25 * Math.sin(e.age / 90 + e.ph)); c.globalAlpha = 0.85 * (1 - k); c.drawImage(T, g[0], g[1], 128, 128, e.x - s / 2, e.y - s, s, s * 2);
    }
  }

  /** 점수판 화염: 단계가 오를수록 높고 촘촘하고 희게 탄다 */
  _drawFire(c, T, dt) {
    this._fire += (this._fireTo - this._fire) * (1 - Math.exp(-dt / 260)); const L = this._fire, A = this.anchor; if (L < 0.03 || !A) return;
    const h = (A.h / 1.25) * (0.3 + 0.7 * (L / 6)), n = Math.round(6 + L * 2.2), t = this._clock, g = CELL.glow[L > 3 ? 'gold' : 'red'];
    c.globalAlpha = clamp(0.1 + L * 0.07, 0, 0.5); c.drawImage(T, g[0], g[1], 128, 128, A.x - A.w * 0.12, A.y - h * 1.15, A.w * 1.24, h * 2);
    for (let pass = 0; pass < (L > 2.5 ? 2 : 1); pass++) for (let i = 0; i < n; i++) {
      const u = (i + 0.5 + pass * 0.5) / n; if (u > 1) continue; const edge = 0.62 + 0.38 * Math.sin(u * Math.PI);
      const w = (0.72 + 0.28 * Math.sin(t / 130 + i * 2.1 + pass)) * edge * (pass ? 0.72 : 1) * clamp(L, 0.25, 1);
      const fh = h * w * 1.25, fw = Math.max(26, (A.w / n) * 2.1) * (0.8 + 0.2 * w), row = CELL.flame[pass || L > 4.6 ? 'gold' : 'red'];
      c.globalAlpha = pass ? 0.55 : 0.8; c.drawImage(T, (((t / 75 + i * 1.7 + pass * 3) | 0) % 6) * 112, row, 112, 120, A.x + u * A.w - fw / 2, A.y + 8 - fh, fw, fh);
    }
    if (L > 1 && rnd() < L * 0.05 * (dt / 16.7)) this._part(A.x + rnd() * A.w, A.y - h * 0.5, (rnd() - 0.5) * 1.2, -1.6 - rnd() * 2, 700, 6 + rnd() * 5, L > 3 ? 'gold' : 'red', -0.02);
  }

  _drawFlames(c, dt) {
    if (!this.flames.length) return; const im = this.img.flame, fw = im.naturalWidth / 6, fh = im.naturalHeight; c.imageSmoothingEnabled = false;
    for (let i = this.flames.length - 1; i >= 0; i--) {
      const f = this.flames[i]; f.age += dt; if (f.age < 0) continue;
      const k = f.age / f.dur; if (k >= 1) { this.flames.splice(i, 1); continue; }
      const h = f.size * (fh / fw); c.globalAlpha = k < 0.12 ? k / 0.12 : k > 0.75 ? (1 - k) / 0.25 : 1;
      c.drawImage(im, (Math.floor(f.age / 80 + f.ph) % 6) * fw, 0, fw, fh, f.x - f.size / 2, f.y - f.size * 0.4 - h / 2, f.size, h);
    }
    c.imageSmoothingEnabled = true;
  }

  _drawStreams(c, T, dt) {
    const items = this.items; let any = false, crowd = 0; for (const it of items) if (it.t === 'stream' && it.age >= 0) crowd++;
    const dense = clamp(1.12 - crowd / 260, 0.72, 1); // 몰릴수록 한 줄기는 조금 옅게: 흰 덩어리로 뭉치지 않게
    for (let i = 0; i < items.length; i++) {
      const it = items[i]; if (it.t !== 'stream') continue; it.age += dt; if (it.age < 0) continue; any = true;
      const k = Math.min(1, it.age / it.dur); it.k = k;
      // 백귀에게서 뜯겨 나올 때는 버티다가, 갈수록 빨려 든다
      const e = it.surge ? k*(.29 + .71*k) : .2*k + .8*k*k*Math.sqrt(k), v = (it.surge ? .29+1.42*k : .2+2*k*Math.sqrt(k))*it.len/it.dur; it.e = e;
      const W = it.size * (it.surge ? 1.68 : it.kind==='coin'&&crowd>20 ? 1.95:2.7), sc = W / 128, headBack = (HEAD_U - HEAD_CUT) * sc, gone = Math.max(0, e * it.len - headBack), tail = Math.min(gone, Math.max(v * 210, gone * 0.78, 40), 620);

      streamPoint(it,e); const hx = PX, hy = PY; it.x = hx; it.y = hy;
      let near = 1; if (it.z) { const q = Math.hypot((hx - it.z.x) / it.z.rx, (hy - it.z.y) / it.z.ry); near = it.z.on > 0.05 ? clamp((q - 0.75) / 0.5, 0, 1) : 1; if (q < 1.08 && !it.hit) this._impact(it, hx, hy); }
      it.near = near; const cell = CELL.comet[it.hue], al = dense * (it.kind==='coin'&&crowd>20 ? .61:1) * Math.min(1, k * 7) * (k > 0.93 ? (1 - k) / 0.07 : 1);
      // 머리
      streamPoint(it,Math.max(0,e-headBack/it.len)); let ax = PX, ay = PY, dx = hx - ax, dy = hy - ay, d = Math.hypot(dx, dy);
      if (d > 2) {
        const hl = d + (512 - HEAD_U) * sc; dx /= d; dy /= d; it.dx = dx; it.dy = dy; c.globalAlpha = al * (0.15 + 0.85 * near); c.setTransform(dx, dy, -dy, dx, ax, ay); c.drawImage(T, HEAD_CUT, cell[1], 512 - HEAD_CUT, 128, 0, -W / 2, hl, W);
        // 꼬리: 곡선을 따라 다섯 토막으로 휘어 붙인다
        c.globalAlpha = al; let s = e - headBack / it.len; const ds = tail / TAIL_N / it.len, du = HEAD_CUT / TAIL_N;
        for (let j = TAIL_N - 1; j >= 0 && s > 0; j--) { const s2 = Math.max(0, s - ds); streamPoint(it,s2); const tx = ax - PX, ty = ay - PY, l = Math.hypot(tx, ty); if (l > 0.8) { c.setTransform(tx / l, ty / l, -ty / l, tx / l, PX, PY); const w = W * TAPER[j]; c.drawImage(T, j * du, cell[1], du, 128, 0, -w / 2, l + 0.5, w); } ax = PX; ay = PY; s = s2; }
      }
      // 뜯겨 나오는 자리의 불꽃
      const glowTime = it.surge ? .72 : .34;
      if (k < glowTime) { const q = (1 - k / glowTime) * (this.reduced ? 0.5 : 1), r = it.size * (0.8 + (it.surge ? 1.38 : 1.1) * q), g = CELL.glow.red, st = CELL.star; c.setTransform(1, 0, 0, 1, it.x0, it.y0); c.globalAlpha = (it.surge ? .91 : .7) * q; c.drawImage(T, g[0], g[1], 128, 128, -r, -r, r * 2, r * 2); c.drawImage(T, st[0], st[1], st[2], st[3], -r * 0.8, -r * 0.8, r * 1.6, r * 1.6); }
      // 흩날리는 불티
      it.spk += dt * this.quality; if (it.spk > 46 && near > 0.5 && k > 0.12) { it.spk = 0; this._part(hx, hy, dx * v * 5 + (rnd() - 0.5) * 2.4, dy * v * 5 + (rnd() - 0.5) * 2.4, 260 + rnd() * 320, 4 + rnd() * 6, it.hue === 'gold' || rnd() < 0.25 ? 'gold' : 'red', 0.06); }
    }
    if (!any) return;
    // 실려 오는 패와 엽전 (빛 위에 또렷하게)
    c.globalCompositeOperation = 'source-over';
    for (const it of items) {
      if (it.t !== 'stream' || it.age < 0 || it.near < 0.05) continue; const a = it.near * Math.min(1, it.k * 9);
      if (it.kind === 'pi') { const s = it.size * (it.surge ? 1.37 : 1.05), r = Math.sin(it.age / 120 + it.spin) * 0.7, co=Math.cos(r), si=Math.sin(r); c.globalAlpha = a; c.setTransform(co,si,-si,co, it.x - it.dx * it.size * 0.95, it.y - it.dy * it.size * 0.95); c.drawImage(T, CELL.pi[0], CELL.pi[1], 48, 72, -s * 0.33, -s * 0.5, s * 0.66, s); }
      if (it.kind === 'coin' || it.mate) {
        const s = it.kind === 'coin' ? it.size : it.size * 0.85, back = it.kind === 'coin' ? (it.size * 0.7) / it.len : 0.1, q = Math.max(0, it.e - back), u = 1 - q, w = s * (0.25 + 0.75 * Math.abs(Math.cos(it.age / 80 + it.spin)));
        const x = u * u * it.x0 + 2 * u * q * it.cx + q * q * it.x1, y = u * u * it.y0 + 2 * u * q * it.cy + q * q * it.y1 + (it.mate ? 9 : 0);
        c.globalAlpha = a; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(T, CELL.coin[0], CELL.coin[1], 72, 72, x - w / 2, y - s / 2, w, s);
      }
    }
    c.globalCompositeOperation = 'lighter';
    for (let i = items.length - 1; i >= 0; i--) { const it = items[i]; if (it.t !== 'stream' || it.age < 0 || it.k < 1) continue; items[i] = items[items.length - 1]; items.pop(); if (it.z) it.z.fly--; if (it.onDone) { try { it.onDone(); } catch (err) { console.error('도착 연출 오류', err); } } }
  }

  /** 줄기가 도착 고리에 닿는 순간: 불똥은 바깥으로 튀고 고리가 한 번 밝아진다 */
  _impact(it, x, y) {
    it.hit = true; const z = it.z; z.pow = Math.min(1, z.pow + 0.22); if (z.on < 0.05) return;
    this._puff(CELL.glow[it.hue], x, y, it.size * 1.6, it.size * (this.reduced ? 2.2 : 3.4), 170, this.reduced ? 0.25 : 0.75);
    const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy) || 1; for (let i = 0; i < 2; i++) this._part(x, y, (dx / d) * (1.5 + rnd() * 4) + (rnd() - 0.5) * 3, (dy / d) * (1.5 + rnd() * 4) - 1 + (rnd() - 0.5) * 3, 320 + rnd() * 320, 6 + rnd() * 6, rnd() < 0.4 ? 'gold' : 'red', 0.16);
  }

  _drawPuffs(c, T, dt) {
    const items = this.items; let add = true; const im = this.img.explosion, ew = im.naturalWidth / 4, eh = im.naturalHeight / 2;
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i]; if (it.t === 'stream') continue; it.age += dt; if (it.age < 0) continue; const k = it.age / it.dur;
      if (k >= 1) { items[i] = items[items.length - 1]; items.pop(); continue; }
      if (it.t === 'sheet') { // 밝은 앞 네 장은 0.18초 안에 지나간다
        const f = it.age < 180 ? Math.floor(it.age / 45) : 4 + Math.min(3, Math.floor(((it.age - 180) / (it.dur - 180)) * 4)); if (!add) { c.globalCompositeOperation = 'lighter'; add = true; }
        c.imageSmoothingEnabled = false; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = it.alpha ?? 1; const h = it.size * (eh / ew); c.drawImage(im, (f % 4) * ew, (f >> 2) * eh, ew, eh, it.x - it.size / 2, it.y - h / 2, it.size, h); c.imageSmoothingEnabled = true; continue;
      }
      if (it.add !== add) { add = it.add; c.globalCompositeOperation = add ? 'lighter' : 'source-over'; }
      it.x += it.vx * dt; it.y += it.vy * dt; const o = 1 - (1 - k) * (1 - k) * (1 - k), s = it.s0 + (it.s1 - it.s0) * o, r = it.rot + it.vr * it.age, cell = it.cell, h = s * (cell[3] / cell[2]);
      c.globalAlpha = it.alpha * (k < 0.08 ? k / 0.08 : 1) * (it.add && it.frames === 1 ? (1 - k) * (1 - k * 0.3) : 1 - k * k); const co = Math.cos(r), si = Math.sin(r); c.setTransform(co, si, -si, co, it.x, it.y);
      c.drawImage(T, cell[0] + (it.frames > 1 ? ((((it.age / 65) | 0) + it.ph) % it.frames) * cell[2] : 0), cell[1], cell[2], cell[3], -s / 2, -h / 2, s, h);
    }
    if (!add) c.globalCompositeOperation = 'lighter';
  }

  _drawParts(c, T, dt) {
    const ps = this.parts, q = dt / 16.7, drag = Math.pow(0.965, q); let coins = false;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i]; p.age += dt; const k = p.age / p.dur; if (k >= 1 || p.y > 760) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
      p.x += p.vx * q; p.y += p.vy * q; p.vy += p.g * q; p.vx *= drag; if (p.g > 0) p.vy *= drag; if (p.hue === 'coin') { coins = true; continue; }
      const v = Math.hypot(p.vx, p.vy) || 0.01, g = CELL.glow[p.hue], s = p.size * (1 - k * 0.5), l = s * (1 + Math.min(3.2, v * 0.55)); c.globalAlpha = 1 - k * k; c.setTransform(p.vx / v, p.vy / v, -p.vy / v, p.vx / v, p.x, p.y); c.drawImage(T, g[0], g[1], 128, 128, -l / 2, -s / 2, l, s);
    }
    if (!coins) return; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over';
    for (const p of ps) { if (p.hue !== 'coin') continue; const k = p.age / p.dur, w = p.size * (0.2 + 0.8 * Math.abs(Math.cos(p.age / 70 + p.spin))); c.globalAlpha = 1 - k * k; c.drawImage(T, CELL.coin[0], CELL.coin[1], 72, 72, p.x - w / 2, p.y - p.size / 2, w, p.size); }
    c.globalCompositeOperation = 'lighter';
  }

  /** 피할 자리: 가장자리 20픽셀은 부드럽게 옅어진다 */
  _drawShields(c) {
    if (!this.shields.size) return; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'destination-out'; const f = 20;
    for (const s of this.shields.values()) for (let i = 0; i < 5; i++) { const p = f * (1 - i / 4); c.globalAlpha = (1 - (s.keep || 0)) * (i === 4 ? 1 : 0.34); c.fillRect(s.x - p, s.y - p, s.w + p * 2, s.h + p * 2); }
  }

  /** 도착점 비우기: 둘레 빛을 지워 밑의 숫자가 늘 읽히게 하고, 그 테두리만 고리로 달군다 */
  _drawZones(c, T, dt) {
    if (!this.zones.size) return; c.setTransform(1, 0, 0, 1, 0, 0);
    for (const [key, z] of this.zones) {
      const want = z.fly >= 4 || (z.on > 0.3 && z.fly > 0) ? 1 : 0; z.on += (want - z.on) * (1 - Math.exp(-dt / (want ? 60 : 160))); z.pow *= Math.exp(-dt / 240);
      if (z.fly <= 0 && z.on < 0.02) { this.zones.delete(key); continue; } if (z.on < 0.02) continue;
      const m = CELL.mask, r = CELL.halo, R = 1.2 + z.pow * 0.12; c.globalCompositeOperation = 'destination-out'; c.globalAlpha = 0.93 * z.on; c.drawImage(T, m[0], m[1], 128, 128, z.x - z.rx * 1.15, z.y - z.ry * 1.15, z.rx * 2.3, z.ry * 2.3);
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = z.on * (0.42 + 0.58 * z.pow) * (this.reduced ? 0.5 : 1); c.drawImage(T, r[0], r[1], r[2], r[3], z.x - z.rx * R * 1.22, z.y - z.ry * R * 1.22, z.rx * R * 2.44, z.ry * R * 2.44);
    }
  }
}
let PX = 0, PY = 0;
function streamPoint(it,t) {
  const u = 1-t, a=u*u, b=2*u*t, d=t*t;
  PX=a*it.x0+b*it.cx+d*it.x1;
  PY=a*it.y0+b*it.cy+d*it.y1;
}
const TAPER = [0.5, 0.64, 0.78, 0.9, 1];

// ───────────────────────── 보스 등장 ─────────────────────────
// 캔버스 한 장과 글자 두 줄을 잠깐 얹었다가 통째로 걷는다. 그림은 시각 t 만으로 정해져, 어느 순간이든 멈춰 볼 수 있다.
const PS = 320; // 초상 가운데와 크기(160 그림의 정확히 두 배)
const hash = (n) => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const ease = (k) => 1 - Math.pow(1 - clamp(k, 0, 1), 3), ramp = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
/** 보스마다 빛깔: c 기운 색, bg 초상 뒤 붉은 바탕을 바꿀 색(없으면 그대로) */
const AURA = {
  eoduksini: { c: [150, 70, 235], bg: [70, 34, 120] }, dokkaebi: { c: [255, 150, 40] }, gumiho: { c: [84, 190, 255] },
  reaper: { c: [70, 150, 255], bg: [30, 74, 150] }, yeomra: { c: [255, 60, 30] }, jangsan: { c: [236, 226, 206], bg: [92, 84, 78] },
  taxman: { c: [255, 196, 70] }, mulgwi: { c: [60, 214, 190], bg: [16, 96, 100] }, dalgyal: { c: [240, 240, 250], bg: [120, 116, 130] }, dueoksini: { c: [214, 120, 84] },
  ironkeeper: { c:[238,176,86], cue:'강탈을 두 번 시도해 빗장을 깨세요' },
  ferryman: { c:[68,221,204], cue:'‘묶임’은 지금 못 내고, ‘후보’는 다음에 묶일 수 있어요' },
  bladesmith: { c:[145,187,255], cue:'봉인될 칸을 피해 부적 순서를 바꾸세요' },
  flamekeeper: { c:[255,94,43], cue:'세 차례가 지나기 전에 강탈로 불을 끄세요' },
  abyssking: { c:[191,116,255], cue:'한 번에 여러 문을 넘을 수 있습니다' },
};
const TIME = { dark: 230, stand: 110, hit: 370, name: 400, rule: 520, end: 1330 };
/** 보스마다 들어오는 몸짓. p 들어오는 만큼 0~1, h 선 뒤로 흐른 시간. 되돌리는 값: x·y 옮김, r 기울기, s·sx·sy 크기, a 짙기, twin 갈라진 환영의 벌어짐. 발밑을 축으로 움직인다 */
const MOVE = {
  eoduksini: (p, h) => ({ s: 0.5 + 0.5 * ease(p) + 0.1 * ramp(h, 0, 1100), a: p }), // 어둠 속에서 떠올라, 쳐다볼수록 커진다
  dokkaebi: (p, h, j) => ({ y: -760 * (1 - p * p) - 46 * Math.abs(Math.sin(h / 95)) * j * (h > 0 ? 1 : 0), x: Math.sin(h / 12) * 9 * j, sy: 1 - 0.13 * j * Math.cos(h / 48) }), // 위에서 뛰어내려 쿵쿵 뛴다
  gumiho: (p, h) => ({ a: p, twin: 190 * (1 - ease((p * 260 + Math.max(0, h)) / 520)), r: 0.045 * Math.sin(h / 230), y: 14 * (1 - ease(p)) }), // 셋으로 갈라진 모습이 하나로 겹친다
  reaper: (p, h) => ({ s: 0.36 + 0.64 * ease(p), a: ramp(p, 0, 0.5), y: -60 * (1 - ease(p)) - 7 * Math.sin(h / 260) }), // 먼 곳에서 소리 없이 미끄러져 온다
  yeomra: (p, h, j) => ({ s: 2.1 - 1.1 * p * p, a: ramp(p, 0, 0.6), y: Math.sin(h / 14) * 7 * j }), // 하늘을 덮고 내려앉는다
  jangsan: (p, h) => ({ x: 960 * (1 - ease(p)), s: 1.5 - 0.5 * ease(p), r: 0.34 * (1 - ease(p)), a: ramp(p, 0, 0.25) }), // 오른쪽에서 네 발로 덮친다
  taxman: (p, h) => ({ x: -620 * (1 - p), y: -26 * Math.abs(Math.sin(p * Math.PI * 2)), r: 0.12 * Math.sin(p * Math.PI * 4) * (1 - p) }), // 돈 자루를 진 걸음으로 뒤뚱뒤뚱 들어온다
  mulgwi: (p, h) => ({ y: 430 * (1 - ease((p * 260 + Math.max(0, h)) / 430)), a: 1, r: 0.03 * Math.sin(h / 300) }), // 물 밑에서 솟는다
  dalgyal: (p) => ({ x: -640 * (1 - ease(p)), roll: -TAU * (1 - ease(p)) }), // 알처럼 굴러와 선다
  dueoksini: (p, h, j) => ({ y: -700 * (1 - p * p * p), sy: 1 - 0.3 * j, sx: 1 + 0.17 * j, s: 1 + 0.02 * ease(h / 700) }), // 떨어져 짓눌렀다가 더 크게 일어선다
  ironkeeper: (p,h,j) => ({y: -390 * (1-p*p) - 8*j*Math.abs(Math.sin(h/32)), a: ramp(p,0,.45)}),
  ferryman: (p,h) => ({x:-360*(1-ease(p)), y:24*(1-p)+6*Math.sin(h/250), r:.035*Math.sin(h/270), a:p}),
  bladesmith: (p,h,j) => ({y:-245*(1-p*p*p), x:Math.sin(h/15)*j*5, r:-.13*(1-p), a:p}),
  flamekeeper: (p,h) => ({y:183*(1-ease(p))-7*Math.sin(h/210), s:.72+.28*ease(p), a:p}),
  abyssking: (p,h) => ({s:.63+.37*ease(p)+.04*ramp(h,0,1400), y:-28*(1-p), a:p}),
};

async function playBoss(V, boss, o) {
  const id = AURA[boss.id] ? boss.id : 'yeomra', A = AURA[id], rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`, still = o.still ?? (V.reduced || V.calm), sp = o.speed || V.speed || 1, total = o.ms || TIME.end;
  const load = (src) => V._get(src);
  const box = document.createElement('div'); box.id = 'boss-intro'; box.style.cssText = 'position:absolute;inset:0;z-index:72;overflow:hidden;cursor:pointer;'; box.dataset.boss=id;
  const cv = document.createElement('canvas'); const rs = V._rs || 1; cv.width = Math.round(1280 * rs); cv.height = Math.round(720 * rs); cv.style.cssText = 'position:absolute;inset:0;width:1280px;height:720px;'; box.appendChild(cv); const c = cv.getContext('2d');
  const rawSetT = c.setTransform.bind(c);
  if (rs !== 1) c.setTransform = (a, b, d, e, f, g) => typeof a === 'number' ? rawSetT(a * rs, b * rs, d * rs, e * rs, f * rs, g * rs) : rawSetT(a);
  const big = !!V.cv.closest('.big-text');
  const text = (css) => { const n = document.createElement('div'); n.style.cssText = `position:absolute;left:592px;white-space:nowrap;word-break:keep-all;${css}`; box.appendChild(n); return n; };
  const name = text(`top:232px;font:900 92px/1.1 var(--head);letter-spacing:-.03em;color:#fff2d8;text-shadow:0 5px 0 #14060a,0 0 5px #000,0 0 26px ${rgb(A.c, 0.9)};`);
  const chars = [...boss.name].map((ch) => { const s = document.createElement('span'); s.textContent = ch === ' ' ? '\u00a0' : ch; s.style.cssText = `display:inline-block;${ch === ' ' ? 'width:.24em;' : ''}`; name.appendChild(s); return s; });
  const rule = text(`top:352px;max-width:640px;font-weight:900;font-size:${big ? 32 : 27}px;line-height:1.35;color:#f4e6c8;text-shadow:0 2px 0 #000,0 0 7px #000,0 0 14px #000;`);
  if (boss.ruleName) { const b = document.createElement('b'); b.textContent = boss.ruleName; b.style.cssText = 'display:block;color:#ffd25a;font-size:.86em;letter-spacing:.02em;'; rule.appendChild(b); }
  const line = document.createElement('span'); line.textContent = o.line || boss.ruleDesc || ''; line.style.display = 'inline-block'; rule.appendChild(line);
  let header, cue;
  if (A.cue) {
    header=text('top:173px;font-size:24px;letter-spacing:.05em;font-weight:900;color:#fff2ce;text-shadow:0 2px 6px #000;');
    header.textContent=o.goal || '저승길 결승';
    cue=text('top:523px;max-width:624px;white-space:normal;line-height:1.32;font-size:'+(big?28:24)+'px;font-weight:900;color:#fff5df;text-shadow:0 2px 5px #000;padding-left:16px;border-left:4px solid '+rgb(A.c)+';');
    cue.textContent=A.cue;
  }

  let over, why = 'done', raf = 0, S = null; const timers = [], ended = new Promise((r) => { over = r; });
  const fin = (w) => { if (!over) return; why = w; const f = over; over = null; f(); };
  const press = (ev) => { if (ev.type === 'keydown' && (ev.altKey || ev.ctrlKey || ev.metaKey || /^F\d/.test(ev.key))) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) fin('skip'); };
  // 이 창을 닫은 누르기가 밑의 단추까지 이어지지 않게 뒤따르는 click 도 여기서 받는다
  const eat = (ev) => { ev.preventDefault(); ev.stopImmediatePropagation(); };
  window.addEventListener('pointerdown', press, true); window.addEventListener('keydown', press, true);
  V._boss = fin;
  const later = (ms, f) => timers.push(setTimeout(() => { if (over) f(); }, ms / sp));
  try {
    const own = `${boss.id}.png`, [face, paper, body] = await Promise.race([Promise.all([load(boss.portrait || `assets/ghosts/boss_${boss.id}.png`), id === 'reaper' ? load('assets/talismans/paper_1.png') : null, V.list?.boss?.includes(own) ? load('assets/boss/' + own) : null]), ended.then(() => [])]);
    if (!over) return why;
    (V.cv.parentNode || document.body).appendChild(box);
    // 넘치면 글자를 줄인다. 두 줄까지는 받아 준다
    const fit = (n, w, h, min) => { let s = parseFloat(getComputedStyle(n).fontSize); while (s > min && (n.scrollWidth > w || n.offsetHeight > h)) n.style.fontSize = (s -= 1) + 'px'; };
    fit(name, 640, 200, 48); if (line.offsetWidth > 640) rule.style.whiteSpace = 'normal'; fit(rule, 640, big ? 136 : 116, 20);
    if (A.cue) { fit(header,640,44,18); fit(cue,640,84,20); }

    S = bossSheets(V, A.c, face, A.bg); if (body) S.body = soften(body);
    const pic=S.body || S.face;
    if(pic) V.castFace.set(id,pic);
    const landing=!still && o.seat && pic ? 560 : 0;
    const nameW=name.offsetWidth; const frame = (t) => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, 1280, 720); drawBoss(c, id, S, V, t, { A, paper, ruleId:boss.rule, still, nameW, total }); };
    const words = (t) => {
      const step = Math.min(45, 180 / chars.length); chars.forEach((s, i) => { const k = ramp(t, TIME.name + i * step, TIME.name + i * step + 130); s.style.opacity = k > 0 ? 1 : 0; s.style.transform = k < 1 ? `scale(${2.3 - 1.3 * ease(k)}) rotate(${(1 - k) * (i % 2 ? 9 : -9)}deg)` : 'none'; });
      const k = ease(ramp(t, TIME.rule, TIME.rule + 150)); rule.style.opacity = k; rule.style.transform = k < 1 ? `translateX(${Math.round((1 - k) * 40)}px)` : 'none';
      if (A.cue) { header.style.opacity=ramp(t,200,400); cue.style.opacity=ramp(t,615,800); }
    };
    if (o.freeze != null || still) { const t = o.freeze ?? 1250; frame(t); words(t); if (o.freeze != null) await ended; else { for (const k of ['hit', 'rule']) later(k === 'hit' ? 60 : 200, () => o.on?.(k)); later(total - 200, () => fin('done')); await ended; } }
    else {
      for (const k of ['stand', 'hit', 'name', 'rule']) later(landing+TIME[k], () => o.on?.(k)); later(landing+total, () => fin('done')); // 화면이 가려져 그리기가 멎어도 이 시계로 끝난다
      if(landing) { o.on?.('rush'); later(landing*.9,()=>o.on?.('land')); }
      const t0 = performance.now(), tick = now => {
        if(!over) return;
        const t = Math.max(0,(now-t0)*sp)-landing;
        if(t<0) {
          c.setTransform(1,0,0,1,0,0); c.clearRect(0,0,1280,720);
          invade(c,pic,boss.rule,o.seat,1+t/landing,false); words(0);
        } else {
          frame(t); words(t); box.style.opacity=1-ramp(t,total-130,total-10);
        }
        raf = requestAnimationFrame(tick);
      };
      tick(t0); await ended;
    }
  } finally {
    over = null; cancelAnimationFrame(raf); timers.forEach(clearTimeout); window.removeEventListener('pointerdown', press, true); window.removeEventListener('keydown', press, true);
    if (why === 'skip') { window.addEventListener('click', eat, true); setTimeout(() => window.removeEventListener('click', eat, true), 250); }
    if (S) { for (const k of ['flame', 'ring', 'glyph', 'brush', 'glow', 'dark', 'smoke', 'ink', 'dust']) if (S[k] instanceof HTMLCanvasElement) S[k].width = S[k].height = 0; if (S.face instanceof HTMLCanvasElement && V.castFace.get(id) !== S.face) S.face.width = S.face.height = 0; if (Array.isArray(S.eyes)) for (const o of S.eyes) if (o instanceof HTMLCanvasElement) o.width = o.height = 0; }
    box.remove(); cv.width = cv.height = 0; if (V._boss === fin) V._boss = null;
  }
  return why;
}

/** 상반신 그림은 양옆과 아래가 칼로 자른 듯 끝난다. 그 끝만 살짝 풀어 어둠에 묻는다. 그림마다 한 번 */
const softened = new WeakMap();
function soften(im) {
  if (softened.has(im)) return softened.get(im); const w = im.naturalWidth, h = im.naturalHeight, sw = 80, sh = 90, s = document.createElement('canvas'); s.width = sw; s.height = sh; const y = s.getContext('2d', { willReadFrequently: true }); y.drawImage(im, 0, 0, sw, sh); const d = y.getImageData(0, 0, sw, sh).data; let l = sw, r = 0, b = 0;
  for (let j = 0; j < sh; j++) for (let i = 0; i < sw; i++) if (d[(j * sw + i) * 4 + 3] > 90) { l = Math.min(l, i); r = Math.max(r, i + 1); b = Math.max(b, j + 1); }
  const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = w; c.height = h; x.drawImage(im, 0, 0); x.globalCompositeOperation = 'destination-in'; const L = (l * w) / sw, Q = (r * w) / sw, B = (b * h) / sh;
  for (const [x0, y0, x1, y1] of [[L, 0, L + 34, 0], [Q, 0, Q - 34, 0], [0, B, 0, B - 56]]) { const g = x.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }
  softened.set(im, c); return c;
}

/** 이번 보스 빛깔로 물들인 그림들 */
function bossSheets(V, col, face, bg) {
  const mk = (w, h) => { const n = document.createElement('canvas'); n.width = w; n.height = h; return [n, n.getContext('2d')]; }, light = Math.min(...col) > 180;
  const dye = (im, w, h, sx = 0, sy = 0, sw = im.naturalWidth || im.width, sh = im.naturalHeight || im.height, c = col) => {
    const [n, x] = mk(w, h); x.drawImage(im, sx, sy, sw, sh, 0, 0, w, h); const [m] = mk(w, h); m.getContext('2d').drawImage(n, 0, 0);
    x.globalCompositeOperation = 'color'; x.fillStyle = `rgb(${c})`; x.fillRect(0, 0, w, h); if (light) { x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.6; x.drawImage(n, 0, 0); x.globalAlpha = 1; }
    x.globalCompositeOperation = 'destination-in'; x.drawImage(m, 0, 0); return n;
  };
  const S = { flame: dye(V.img.flame, 672, 120), ring: dye(V.img.ring || V.img.explosion, 256, 256, 0, 0, V.img.ring ? undefined : 256, V.img.ring ? undefined : 288), glyph: V.img.glyph ? dye(V.img.glyph, 512, 128) : null, coin: V.img.coin };
  { const x = S.flame.getContext('2d'), g = x.createLinearGradient(0, 88, 0, 120); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = g; x.fillRect(0, 0, 672, 120); }
  { const [n, x] = mk(512, 128), k = CELL.comet.red; x.drawImage(V.tex, ...k, 0, 0, 512, 128); x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.12, '#000'); g.addColorStop(0.62, '#000'); g.addColorStop(0.84, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 512, 128); S.brush = dye(n, 512, 128); }
  const blob = (c, a = 1) => { const [n, x] = mk(128, 128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(0.4, `rgba(${c},${a * 0.55})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return n; };
  S.glow = blob(col); S.dark = blob([3, 1, 6]);
  // 연기: 불꽃을 번지게 해 결을 남긴 덩어리
  const puff = (c, op) => { const [n, x] = mk(128, 128), f = V.img.flame, fw = f.naturalWidth / 6; x.filter = 'blur(7px)'; for (let j = 0; j < 5; j++) { x.save(); x.translate(64, 64); x.rotate(j * 1.26); x.globalAlpha = 0.7; x.drawImage(f, fw * (j % 6), 0, fw, f.naturalHeight, -20, -36, 40, 44); x.restore(); } x.filter = 'none'; x.globalCompositeOperation = 'source-atop'; x.globalAlpha = op; x.fillStyle = `rgb(${c})`; x.fillRect(0, 0, 128, 128); return n; };
  S.smoke = puff(col, 0.86); S.ink = puff([5, 2, 9], 0.97); S.dust = puff([104, 84, 74], 0.94);
  // 초상: 금테를 지우고, 뒤의 붉은 바탕만 보스 빛깔로 바꾼다
  if (face) { const [n, x] = mk(160, 160); x.drawImage(face, 0, 0, 160, 160);
    if (bg) { const d = x.getImageData(0, 0, 160, 160), p = d.data; for (let i = 0; i < p.length; i += 4) { const r = p[i], g = p[i + 1], b = p[i + 2]; if (r > g * 1.7 + 6 && r > b * 1.35 + 4 && r < 178 && g < 70) { const v = r / 150; p[i] = bg[0] * v; p[i + 1] = bg[1] * v; p[i + 2] = bg[2] * v; } } x.putImageData(d, 0, 0); }
    const [e, y] = mk(160, 160); y.drawImage(n, 0, 0); S.eyes = [[80, 45], [65, 68], [95, 68], [97, 105], [63, 120]].map(([ex, ey]) => { const [o, z] = mk(20, 14); z.drawImage(n, 10 - ex, 7 - ey); const d = z.getImageData(0, 0, 20, 14), p = d.data; for (let i = 0; i < 280; i++) p[i * 4 + 3] *= clamp((1 - Math.hypot((i % 20 - 9.5) / 9, (Math.floor(i / 20) - 6.5) / 6.4)) * 2.6, 0, 1); z.putImageData(d, 0, 0); return o; }); // 어둑시니의 눈
    const m = x.getImageData(0, 0, 160, 160), q = m.data; for (let y0 = 0, i = 3; y0 < 160; y0++) for (let x0 = 0; x0 < 160; x0++, i += 4) q[i] *= clamp((Math.min(x0, y0, 159 - x0, 159 - y0) - 11) / 4, 0, 1) * clamp((74 - Math.hypot(x0 - 79.5, y0 - 79.5)) / 14, 0, 1);
    x.putImageData(m, 0, 0); S.face = n; }
  return S;
}

function drawBoss(c, id, S, V, t, { A, paper, nameW, total, ruleId, still }) {
  const own = !!S.body, PX0 = own ? 318 : 376, PY0 = own ? 372 : 330, WY = own ? 676 : 458; // 상반신 그림이면 더 크고 왼쪽에 선다
  const put = (im, x, y, w, h = w, a = 1, r = 0) => { if (a <= 0.004 || !im) return; c.globalAlpha = Math.min(1, a); const co = Math.cos(r), si = Math.sin(r); c.setTransform(co, si, -si, co, x, y); c.drawImage(im, -w / 2, -h / 2, w, h); };
  const cell = (im, n, i, x, y, w, h, a = 1, r = 0) => { if (a <= 0.004 || !im) return; const cw = im.width / n; c.globalAlpha = Math.min(1, a); const co = Math.cos(r), si = Math.sin(r); c.setTransform(co, si, -si, co, x, y); c.drawImage(im, cw * (((i % n) + n) % n), 0, cw, im.height, -w / 2, -h / 2, w, h); };
  const fire = (i, x, foot, w, a) => cell(S.flame, 6, Math.floor(t / 80) + i, x, foot - w * 0.54, w, w * 1.07, a);
  const add = () => { c.globalCompositeOperation = 'lighter'; }, over = () => { c.globalCompositeOperation = 'source-over'; };
  const h = t - TIME.hit, hit = h >= 0, breath = 1 + 0.03 * Math.sin(t / 130);
  // 뒤를 어둡게: 등불이 두 번 깜빡이다 꺼진다
  const d = t < 60 ? (t / 60) * 0.5 : t < 95 ? 0.32 : 0.6 + 0.3 * ramp(t, 95, TIME.dark); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = d; c.fillStyle = '#050206'; c.fillRect(0, 0, 1280, 720);
  // 초상 뒤의 기운
  add(); const up = ease(ramp(t, TIME.stand, TIME.hit + 120)); put(S.glow, PX0, 420, 1500, 1100, 0.3 * up); put(S.glow, PX0, PY0, 620 * up * breath, 560 * up * breath, 0.42 * up);
  if (id === 'gumiho') for (let i = 0; i < 9; i++) { const k = ease(ramp(h, -60 + i * 38, 170 + i * 38)), a = -Math.PI * (0.02 + (i / 8) * 0.96), R = 172 * k, x = PX0 + Math.cos(a) * R, y = PY0 + 26 + Math.sin(a) * R + Math.sin(t / 170 + i) * 5, w = 74 * k; put(S.glow, x, y, w * 2.3, w * 2.3, 0.5 * k); fire(i, x, y + w * 0.5, w, k); }
  if (id === 'reaper' || id === 'yeomra') for (let i = 0; i < 9; i++) { const k = ease(ramp(h, -120 + i * 22, 160 + i * 22)), x = PX0 - 160 + i * 40; fire(i * 2, x, PY0 + 166, (92 + 34 * hash(i + 3)) * k * (id === 'yeomra' ? 1.15 : 1), 0.52 * k); }
  if (id === 'dueoksini' || id === 'dokkaebi') { const k = ease(h / 260); if (hit) put(S.ring, PX0, PY0 + 20, 620 * k, 620 * k, 0.9 * (1 - ramp(h, 120, 420))); }
  if (id === 'dokkaebi') { if (hit) for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.2, k = ease(h / 240), R = (118 + 60 * hash(i)) * k; cell(S.flame, 6, i + Math.floor(t / 80), PX0 + Math.cos(a) * R, PY0 + Math.sin(a) * R, 62, 130 * (0.6 + 0.4 * k), 0.85 * (1 - 0.45 * ramp(h, 200, 700)), a + Math.PI / 2); } }
  if (id === 'jangsan') for (let i = 0; i < 5; i++) { const k = ((h / 620 + i / 5) % 1 + 1) % 1; if (h > i * 60) put(S.ring, PX0, PY0 + 26, 150 + 620 * k, (150 + 620 * k) * 0.72, 0.75 * (1 - k) * (1 - k) + 0.08 * (1 - k)); }
  if (id === 'dalgyal') { put(S.glow, PX0, PY0 - 14, 360 * up, 420 * up, 0.35 * up); }
  if (id === 'eoduksini') { over(); for (let i = 0; i < 16; i++) { const a = hash(i) * TAU, k = ease(ramp(h, -140 + i * 16, 420 + i * 16)), R = (80 + 190 * hash(i + 20)) * k; put(S.smoke, PX0 + Math.cos(a) * R * 1.2, PY0 + Math.sin(a) * R * 0.86, 130 + 150 * k * hash(i + 40), undefined, 0.5 * k, a + t / 1900); put(S.ink, PX0 + Math.cos(a) * R, PY0 + Math.sin(a) * R * 0.8, 120 + 150 * k * hash(i + 41), undefined, 0.9 * k, a - t / 1700); } }
  // 결승마다 규칙을 예고하는 등장 연출. 기존 빛결과 불꽃만 다시 그린다.
  if (id === 'ironkeeper') {
    for (const side of [-1,1]) {
      const k = ease(ramp(h,side*40-75,side*40+150));
      const x = PX0 + side*(172+250*(1-k));
      put(S.brush,x,PY0,590,114,k,side*Math.PI/2);
      put(S.glow,x,PY0,72,460,.6*k);
    }
  } else if (id === 'ferryman') {
    for (let i=0;i<5;i++) {
      const k = Math.max(0,h+115-i*155)/1150;
      if (k>0 && k<1) put(S.ring,PX0-100*(1-k),PY0+108+25*k,710*k,178*k,.85*(1-k));
    }
    for(const side of [-1,1]) put(S.brush,PX0+side*34*Math.sin(h/280),PY0+126+side*19,540,85,.82*up,side*.065);
  } else if (id === 'bladesmith') {
    for(let i=0;i<3;i++) {
      const k=ease(ramp(h,90*i-95,90*i+70));
      put(S.brush,PX0+20-76*i,PY0+22,580*k,68,k*.92,2.05);
    }
    if (hit && h<510) for(let i=0;i<10;i++) {
      const u=h/510, vel=145+95*hash(i);
      put(S.glow,PX0+Math.cos(i*2.4)*vel*u,PY0+93-vel*1.75*u+238*u*u,21,63,1-u,i*2.4);
    }
  } else if (id === 'flamekeeper') {
    for(let i=0;i<9;i++) {
      const k=ease(ramp(h,-220+i*37,75+i*37));
      fire(i,PX0+(i-4)*44,PY0+168,(115+80*(Math.cos(i*1.53)+1))*k,k*.82);
    }
  } else if (id === 'abyssking') {
    for(let i=0;i<3;i++) {
      const k=ease(ramp(h,i*124-120,i*124+176));
      const w=(360+i*115)*k;
      put(S.ring,PX0,PY0,w,w,k*(.95-.15*i),(i%2?-1:1)*t/1350);
    }
  }

  arrival(c,ruleId,PX0,PY0,t,still);
  // 초상: 상반신 그림이 있으면 화면 아랫변에 붙여 크게, 없으면 얼굴 그림을 세운다
  over(); const pic = S.body || S.face, pin = ramp(t, TIME.stand, TIME.hit);
  if (pic && pin > 0) {
    const j = hit && h < 260 ? 1 - h / 260 : 0, m = MOVE[id](pin, h, j), bust = pic === S.body, iw = pic.naturalWidth || pic.width, ih = pic.naturalHeight || pic.height, H = bust ? 640 : PS, W = (H * iw) / ih, foot = bust ? 726 : PY0 + PS / 2, s = (m.s || 1) * (1 + (hit ? 0.008 * Math.sin(h / 210) : 0)), w = W * s * (m.sx || 1), hh = H * s * (m.sy || 1);
    c.imageSmoothingEnabled = bust; const cry = id === 'jangsan' && hit ? 9 * Math.exp(-h / 240) : 0, sink = id === 'mulgwi';
    const body = (dx, a) => { const r = m.r || 0, co = Math.cos(r), si = Math.sin(r); c.globalAlpha = clamp(a, 0, 1); c.setTransform(co, si, -si, co, PX0 + (m.x || 0) + dx, foot + (m.y || 0));
      if (m.roll && !bust) { c.translate(0, -hh / 2); c.rotate(m.roll); c.drawImage(pic, -w / 2, -hh / 2, w, hh); return; }
      if (cry <= 0.6 && !sink) {
        c.drawImage(pic, -w / 2, -hh, w, hh);
        if(!bust&&hit)gaze(c,ruleId,w,hh,still?.54:.58+.38*Math.cos(h/165),-hh/2);
        return;
      }
      const n = 90, sh = ih / n, dh = hh / n; for (let q = 0; q < n; q++) { const v = q / n, off = cry > 0.6 ? Math.sin(v * 23 - h / 26) * cry : v > 0.6 ? Math.sin(v * 48 + t / 90) * ((v - 0.6) / 0.4) * 9 : 0; c.drawImage(pic, 0, q * sh, iw, sh, -w / 2 + off, -hh + q * dh, w, dh + 0.6); } };
    const a = m.a ?? 1; if (m.twin > 2) { body(-m.twin, a * 0.4); body(m.twin, a * 0.4); } body(0, a);
  }
  c.imageSmoothingEnabled = true;

  // 초상 앞의 기운
  if (id === 'eoduksini' && S.eyes && !own) { over(); c.imageSmoothingEnabled = false; const E = [[-196, -108], [-118, -176], [24, -196], [146, -166], [-212, 18], [-176, 128], [-64, 188], [78, 186], [168, 172]]; E.forEach(([ex, ey], i) => { const k = ease(ramp(h, 60 + i * 45, 190 + i * 45)), blink = Math.sin(t / 210 + i * 2.4) > -0.93 ? 1 : 0.15, z = i % 3 ? 2 : 3; if (k > 0) put(S.eyes[i % 5], PX0 + ex, PY0 + ey, 20 * z, 14 * z * k * blink, k); }); c.imageSmoothingEnabled = true; }
  if (id === 'reaper') { over(); for (let i = 0; i < 13; i++) { const s = 0.75 + 0.5 * hash(i + 5), k = (t - 300 - i * 24) / 1000; if (k < 0) continue; const side = i % 2 ? 1 : -1, x = PX0 + side * (110 + (side > 0 ? 62 : 120) * hash(i)) + Math.sin(k * 4 + i) * 16, y = -60 + (360 + 150 * hash(i + 9)) * ease(k * 1.15) + k * 70 + 90 * hash(i + 30), fl = Math.cos(k * 5 + i * 1.7), w = 46 * s * (0.35 + 0.65 * Math.abs(fl)); put(paper, x, y, w, 70 * s, 0.95, Math.sin(k * 3 + i) * 0.5); if (i % 3 === 0) { add(); fire(i, x, y + 34 * s, 40 * s, 0.9); over(); } } }
  if (id === 'dalgyal') { // 붓으로 문질러 지우듯 흰 획이 얼굴을 훑고, 얼굴만 하얗게 남는다
    over(); if (!own) for (let i = 0; i < 6; i++) { const k = ease(ramp(h, i * 55, 190 + i * 55)), o = 1 - ramp(h, 330 + i * 60, 780 + i * 60); if (k > 0) { c.globalAlpha = 0.85 * o; c.setTransform(i % 2 ? -1 : 1, -0.05, 0.05, 1, PX0, PY0 - 96 + i * 38); c.drawImage(S.brush, 512 * (1 - k), 0, 512 * k, 128, -200, -34, 470 * k, 68); } }
    add(); put(S.glow, own ? 312 : PX0 + 2, own ? 236 : PY0 - 22, 150, 190, 0.5 * ramp(h, 200, 600) * breath); over(); for (let i = 0; i < 9; i++) { const k = ramp(h, i * 40, 700 + i * 40); if (k > 0) put(S.smoke, PX0 + (hash(i) - 0.5) * 320 + k * 24, PY0 + 130 + (hash(i + 8) - 0.5) * 70, 150 + 60 * hash(i + 3), 84, 0.5 * ease(k * 3), hash(i) * 0.6); }
  }
  if (id === 'mulgwi') { add(); for (let i = 0; i < 5; i++) { const k = ((h / 900 + i / 5) % 1 + 1) % 1; if (h > -120 + i * 60) put(S.ring, PX0, WY, 120 + 460 * k, (120 + 460 * k) * 0.2, 0.95 * (1 - k)); } for (let i = 0; i < 10; i++) { const k = ramp(h, -60, 420); if (h > -60 && k < 1) { const vx = (hash(i) - 0.5) * 380, vy = 210 + 190 * hash(i + 4); put(S.glow, PX0 + vx * k, WY - vy * k + 330 * k * k, 26, 34, 1 - k); } } over(); for (let i = 0; i < 8; i++) put(S.smoke, PX0 - 190 + i * 54 + Math.sin(t / 260 + i) * 9, WY + 24, 150, 62, 0.5 * up); }
  if (id === 'taxman') { over(); if (V.img.coin) { const n = V.img.coin.naturalWidth / 96; for (let i = 0; i < 26; i++) { const k = (((t - 420 - i * 34) / 620) % 1 + 1) % 1; if (t < 420 + i * 34) continue; const q = k * k, a = hash(i) * TAU, R = 330 * (1 - q), x = PX0 - 62 + Math.cos(a) * R * 1.05, y = PY0 + 62 + Math.sin(a) * R * 0.8, s = 30 * (1 - 0.4 * q), w = s * (0.25 + 0.75 * Math.abs(Math.cos(t / 90 + i))); if ((x > 570 && y > 215 && y < 480) || (Math.abs(x - PX0 - 14) < 66 && y > PY0 - 130 && y < PY0 + 50)) continue; c.globalAlpha = Math.min(1, k * 6) * (1 - ramp(k, 0.86, 1)); c.setTransform(1, 0, 0, 1, x, y); c.drawImage(V.img.coin, 8 * n, 17 * n, 75 * n, 75 * n, -w / 2, -s / 2, w, s); } } add(); put(S.glow, PX0 - 62, PY0 + 62, 130 * breath, 130 * breath, 0.6 * ramp(h, 0, 200)); }
  if (id === 'dueoksini') { over(); if (hit) for (let i = 0; i < 12; i++) { const side = i % 2 ? 1 : -1, k = ease(h / (420 + 30 * i)); put(S.dust, PX0 + side * (50 + 140 * hash(i) * k), PY0 + 152 - 26 * hash(i + 6) * k, 90 + 90 * k, 54 + 50 * k, 0.6 * (1 - 0.5 * ramp(h, 300, 1000)), side * k * 0.6); } // 위아래에서 어둠이 짓누른다
    const k = ease(ramp(h, -200, 60)); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; for (const [y0, y1, a, b] of [[0, (own ? 84 : 150) * k, 1, 0], [720, 720 - (own ? 90 : 170) * k, 1, 0]]) { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.7, 'rgba(0,0,0,.95)'); g.addColorStop(1, `rgba(0,0,0,${b})`); c.fillStyle = g; c.fillRect(0, Math.min(y0, y1), 1280, Math.abs(y1 - y0)); } }

  textShade(c,554,ramp(t,255,458));
  // 이름 밑을 긋는 붓 자국
  const k = ease(ramp(t, TIME.name - 60, TIME.name + 330)); if (k > 0) { add(); const L = (nameW + 90) / 0.8; c.globalAlpha = 0.8; c.setTransform(1, -0.02, 0.02, 1, 560, 318); c.drawImage(S.brush, 0, 0, 512, 128, 0, -44, L * k, 88); }
  if (id === 'dokkaebi' && hit) { add(); const q = h / 190; if (q < 1 && !V.reduced) put(S.glow, PX0, PY0, 300 + 420 * q, undefined, 0.9 * (1 - q)); }
}
