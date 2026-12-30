// 긴 연쇄의 이펙트 — 피의 줄기 · 불의 사슬 · 고비의 폭발 · 싹쓸이. vfx.js 가 들고 부른다.
// 새 그림은 없다. 시작할 때 아틀라스에 두 조각(사슬 고리, 핏줄기)을 있는 그림에서 늘이고 물들여 구워 두고 잘라 찍는다.
// 살아 있는 것의 수에 천장이 있어 15초를 이어도 한 장에 찍는 수가 늘지 않는다.
const TAU = Math.PI * 2, rnd = Math.random, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const LINK = [896, 640, 64, 44], EDGE = [960, 640, 64, 16], BLOOD = [680, 764, 336, 40];
/** 단: 5 · 10 · 20 · 30 · 40 고리에서 하나씩 오른다 */
export const chainTier = (n) => (n >= 40 ? 5 : n >= 30 ? 4 : n >= 20 ? 3 : n >= 10 ? 2 : n >= 5 ? 1 : 0);
/** 단마다: 핏줄기 수의 천장, 줄기 굵기, 남아 있는 사슬 마디, 사슬 굵기, 불빛 */
const STRANDS = [10, 14, 20, 26, 32, 36], THICK = [24, 28, 32, 36, 40, 44], KEEP = [3, 4, 5, 6, 7, 8], GAUGE = [17, 20, 23, 26, 29, 32], FLAME = ['red', 'red', 'gold', 'gold', 'purple', 'gold'];
const SEG = 13, MAX_LINKS = 110, CONTACT = 0.42;

/** 아틀라스에 두 조각을 굽는다 (vfx.js 의 _bake 가 부른다) */
export function bakeChain(a, atlas, CELL, mk, tint) {
  { const [l, x] = mk(128, 88); x.drawImage(atlas, ...CELL.ring.gold, 0, 0, 128, 88); x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.8; x.drawImage(atlas, ...CELL.ring.gold, 6, 5, 116, 78); a.drawImage(tint(l, [255, 214, 140]), ...LINK); }
  { const [l, x] = mk(128, 32); x.globalCompositeOperation = 'lighter'; x.drawImage(atlas, ...CELL.glow.gold, 0, 0, 128, 32); x.drawImage(atlas, ...CELL.glow.white, 14, 8, 100, 16); a.drawImage(l, ...EDGE); }
  { // 핏줄기: 혜성 꼬리의 불결을 거울처럼 이어 붙이고, 굵었다 가늘어지는 덩이와 가는 빛 한 올을 얹은 뒤 위아래를 부드럽게 지운다
    const W = BLOOD[2], H = BLOOD[3], [l, x] = mk(W, H), r = CELL.comet.red, g = CELL.glow.red; x.globalCompositeOperation = 'lighter'; x.globalAlpha = 0.7;
    for (let i = 0; i < 4; i++) { x.save(); if (i & 1) { x.translate((i + 1) * 84, 0); x.scale(-1, 1); } else x.translate(i * 84, 0); x.drawImage(atlas, 170, r[1] + 26, 170, 76, 0, 4, 84.5, H - 8); x.restore(); }
    const [b, y] = mk(W, H); y.drawImage(tint(l, [214, 26, 26]), 0, 0); y.globalCompositeOperation = 'lighter';
    for (const [px, w, h, o] of [[20, 90, 34, 0], [74, 60, 24, 3], [128, 110, 38, -2], [196, 70, 26, 2], [252, 96, 36, -1], [316, 70, 26, 1]]) { y.globalAlpha = 0.6; y.drawImage(atlas, ...g, px - w / 2, H / 2 - h / 2 + o, w, h); y.globalAlpha = 0.4; y.drawImage(atlas, ...CELL.glow.white, px - w / 2.6, H / 2 - 4 + o, w / 1.3, 6); }
    y.globalAlpha = 1; y.globalCompositeOperation = 'destination-in'; const q = y.createLinearGradient(0, 0, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.32, 'rgba(0,0,0,.85)'); q.addColorStop(0.5, 'rgba(0,0,0,1)'); q.addColorStop(0.68, 'rgba(0,0,0,.85)'); q.addColorStop(1, 'rgba(0,0,0,0)'); y.fillStyle = q; y.fillRect(0, 0, W, H); a.drawImage(b, BLOOD[0], BLOOD[1]);
  }
}

export class ChainFx {
  constructor(v, CELL) { this.v = v; this.C = CELL; this.strands = []; this.nodes = []; this.wipes = []; this.rate = 1; this.t = 0; }
  drop() { this.strands.length = 0; this.nodes.length = 0; for (const w of this.wipes.splice(0)) this._finish(w); }
  count() { return this.strands.length + this.nodes.length + this.wipes.length; }

  // ───────────── 부르는 것 ─────────────
  /** 피의 줄기: 초상마다 한 줄기가 뜯겨 나와 to 로 흘러든다. 천장을 넘으면 많이 뜯기는 쪽부터 고른다 */
  rob(hits, to, { n = 1, ms = 420, once = false } = {}) {
    const v = this.v; if (document.hidden || !hits.length) return; ms = Math.max(1, ms); const T = chainTier(n), cap = Math.round(STRANDS[T] * clamp(v.quality, 0.6, 1)), room = Math.max(4, cap - this.strands.length);
    let l = hits; if (l.length > room) { const step = l.length / room, by = [...l].sort((a, b) => (b.n || 0) - (a.n || 0)).slice(0, room >> 1), set = new Set(by); for (let k = 0; set.size < room && k < l.length; k += step) set.add(l[k | 0]); l = [...set]; }
    while (this.strands.length + l.length > cap && this.strands.length) this._free(this.strands.shift()); // 오래된 줄기는 이미 다 빨려 들었다
    const z = v._zone(to); z.rx = Math.max(z.rx, 60 + T * 7); z.ry = Math.max(z.ry, 40 + T * 5);
    const arrivals=[];
    l.forEach((h, k) => {
      const dx = to.x - h.x, dy = to.y - h.y, mx = h.x + dx * 0.5, my = h.y + dy * 0.5, side = -dy * (640 - mx) + dx * (330 - my) >= 0 ? 1 : -1, b = (0.12 + rnd() * 0.2) * side, cx = mx - dy * b, cy = my + dx * b;
      const len = (Math.hypot(dx, dy) + Math.hypot(cx - h.x, cy - h.y) + Math.hypot(to.x - cx, to.y - cy)) / 2 || 1; z.fly++;
      this.strands.push({ x0: h.x, y0: h.y, cx, cy, x1: to.x, y1: to.y, len, z, age: once ? -rnd() * 40 : -((k / l.length) * ms * 0.45 + rnd() * 30), dur: ms * (1.25 + rnd() * 0.3), w: THICK[T] * (0.75 + Math.min(0.6, (h.n || 1) * 0.06) + rnd() * 0.2), ph: rnd() * TAU, T, torn: false, hit: false });
      const s=this.strands.at(-1);
      arrivals.push(s.dur*CONTACT-s.age);
    });
    // 이번에 보이는 줄기 절반이 닿는 시점을 북 예약에 공유한다.
    arrivals.sort((x,y)=>x-y);
    return arrivals[arrivals.length>>1]/((v.speed||1)*this.rate);
  }
  /** 불의 사슬: 앞 고리에서 이 고리까지 한 마디가 뻗는다 */
  link(n, at, { kind } = {}) {
    if (document.hidden) return; const T = chainTier(n), v = this.v, p = this.nodes[this.nodes.length - 1]; if (n <= 1) this.nodes.length = 0;
    const from = n > 1 && p ? { x: p.x, y: p.y } : null, d = from ? Math.hypot(at.x - from.x, at.y - from.y) : 0;
    this.nodes.push({ x: at.x, y: at.y, fx: from && d > 30 ? from.x : null, fy: from ? from.y : 0, d, T, age: 0, off: 0, sag: (rnd() - 0.5) * 0.3 }); const keep = KEEP[T]; this.nodes.forEach((q, i) => { if (i < this.nodes.length - keep && !q.off) q.off = 1; });
    const calm = v.reduced, hue = kind === 'steal' ? 'purple' : T > 1 ? 'gold' : 'red', s = 118 + T * 26;
    v.ring(at.x, at.y, s * 1.25, hue); if (!calm) v._puff(this.C.glow[T > 1 ? 'gold' : 'red'], at.x, at.y, s * 0.5, s * 1.2, 190, 0.6);
    const f = Math.min(6, 2 + T); for (let i = 0; i < f; i++) { const a = -Math.PI / 2 + (i - (f - 1) / 2) * 0.5; v._puff([0, this.C.flame[FLAME[T]], 112, 120], at.x + Math.cos(a) * (64 + T * 4), at.y + 14 + Math.sin(a) * (76 + T * 4), 33 + T * 5, 52 + T * 9, 300 + T * 30, calm ? 0.36 : 0.77, { frames: 6, vy: -0.05, rot: (a + Math.PI / 2) * 0.6, delay: i * 9 }); }
    v._sparks(at.x, at.y, Math.round((6 + T * 3) * (calm ? 0.5 : 1)), T > 1 ? 'gold' : 'red', 4 + T * 0.6, 6 + T);
  }
  /** 고비의 폭발. 단이 오를수록 고리가 겹치고, 불기둥이 늘고, 사슬이 사방으로 터져 나간다 */
  peak(n, at) {
    if (document.hidden) return; const v = this.v, C = this.C, T = Math.max(1, chainTier(n)), calm = v.reduced, S = 210 + T * 62, x = at.x, y = at.y; for (const q of this.nodes) q.age = Math.min(q.age, 60); // 사슬이 한꺼번에 다시 달아오른다
    v.items.push({ t: 'sheet', x, y, size: S * 1.25, age: 0, dur: 520 + T * 40, alpha: calm ? 0.4 : 1 });
    if (!calm) { v._puff(C.glow.white, x, y, S * 0.5, S * 1.1, 150, 0.7); v._puff(C.ball.gold, x, y, S * 0.3, S * 1.15, 260, 1, { rot: rnd() * TAU, vr: 0.0014 }); }
    v._puff(C.ball.red, x, y, S * 0.4, S * 1.35, 420 + T * 30, calm ? 0.3 : 0.75, { rot: rnd() * TAU, vr: -0.001, delay: calm ? 0 : 60 });
    for (let i = 0; i <= T; i++) v._puff(C.ring[T > 3 && i & 1 ? 'purple' : i & 1 ? 'red' : 'gold'], x, y, S * 0.2, S * (1.2 + i * 0.24), 420 + i * 50, calm ? 0.28 : 0.85 - i * 0.07, { rot: rnd() * TAU, delay: i * 75 });
    const f = 8 + T * 3; for (let i = 0; i < f; i++) { const a = (i / f) * TAU + rnd() * 0.2, sp = 0.24 + T * 0.035; v._puff([0, C.flame[i % 3 ? FLAME[T] : 'red'], 112, 120], x + Math.cos(a) * 40, y + Math.sin(a) * 40, 50 + T * 6, 88 + T * 14, 420 + T * 40 + rnd() * 90, calm ? 0.24 : 0.95, { frames: 6, rot: a + Math.PI / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp }); }
    if (T > 1) for (let i = 0, m = 4 + T * 2; i < m; i++) { const a = ((i + 0.5) / m) * TAU, sp = 0.5 + rnd() * 0.24; for (let j = 0; j < 3; j++) v._puff(j & 1 ? EDGE : LINK, x + Math.cos(a) * j * 30, y + Math.sin(a) * j * 30, GAUGE[T] * 1.9, GAUGE[T] * 1.5, 460 + T * 30, calm ? 0.4 : 0.95, { rot: a, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, delay: 40 }); }
    v._sparks(x, y, (18 + T * 8) * (calm ? 0.5 : 1), 'gold', 6 + T, 9 + T); for (let i = 0, m = 6 + T * 4; i < m; i++) { const a = rnd() * TAU, s = 4 + rnd() * (6 + T); v._part(x, y, Math.cos(a) * s, Math.sin(a) * s - 4, 700 + rnd() * 500, 15 + T * 2, 'coin', 0.24); }
  }
  /** 싹쓸이: 불머리가 초상을 시계 방향으로 훑고, 지나간 자리는 확 타올랐다가 푸른 김을 남기고 꺼진다. 다 끄면 남은 피가 한꺼번에 at 으로 몰려 터진다 */
  wipe(pts, { ms = 1500, at = { x: 640, y: 360 }, onOut } = {}) {
    return new Promise((done) => { const turn = (p) => (Math.atan2(p.y - 360, p.x - 640) + TAU * 1.25) % TAU, ord = pts.map((_, i) => i).sort((a, b) => turn(pts[a]) - turn(pts[b])), w = { pts, ord, ms: Math.max(1, ms), at, onOut, done, age: 0, k: 0, end: 0 }; if (document.hidden || !pts.length || !this.v.tex) return this._finish(w); this.wipes.push(w); });
  }
  end() { for (const q of this.nodes) if (!q.off) q.off = 1; }

  // ───────────── 그리기 ─────────────
  _free(s) { if (s.z && !s.gone) { s.gone = true; s.z.fly--; } }
  _finish(w) { while (w.k < w.pts.length) this._out(w, w.k++, true); w.done(); }
  _out(w, k, mute) { if (!mute) { const v = this.v, C = this.C, p = w.pts[w.ord[k]], calm = v.reduced; if (!calm) v._puff(C.glow.gold, p.x, p.y, 46, 96, 200, 0.85); v._puff([0, C.flame.gold, 112, 120], p.x, p.y - 8, 44, 66, 340, calm ? 0.5 : 1, { frames: 6, vy: -0.05 }); v._puff(C.chill, p.x, p.y, 30, 62, 760, 0.42, { vy: -0.03, rot: rnd() * TAU, delay: 170 }); if (k % 3 === 0) { v.ring(p.x, p.y, 92, 'red'); v._sparks(p.x, p.y, 4, 'gold', 4, 6); } }
    try { w.onOut?.(w.ord[k]); } catch (e) { console.error('싹쓸이 연출 오류', e); } }

  draw(c, T, dt0) {
    const dt = dt0 * this.rate; this.t += dt; if (this.nodes.length) this._links(c, T, dt); if (this.strands.length) this._blood(c, T, dt); if (this.wipes.length) this._wipe(c, T, dt);
  }
  _links(c, T, dt) {
    let left = MAX_LINKS; const calm = this.v.reduced ? 0.55 : 1, C = this.C, l = this.nodes;
    for (let i = l.length - 1; i >= 0; i--) {
      const q = l[i]; q.age += dt; if (q.off) { q.off += dt; if (q.off > 320) { l.splice(i, 1); continue; } } if (q.fx == null) continue;
      const g = GAUGE[q.T], out = q.off ? 1 - q.off / 320 : 1, hot = Math.exp(-Math.max(0, q.age - 90) / 260), a = (0.4 + 0.6 * hot) * out * calm, grow = Math.min(1, q.age / 110), pitch = Math.max(g * 1.02, q.d / 14), m = Math.min(left, Math.floor((q.d * grow) / pitch)); left -= m;
      const ux = (q.x - q.fx) / q.d, uy = (q.y - q.fy) / q.d, sag = q.sag * q.d * 0.5 * (1 + 0.12 * Math.sin(this.t / 170 + i)), row = C.flame[FLAME[q.T]];
      for (let j = 0; j < m; j++) { const u = ((j + 0.5) * pitch) / q.d, o = 4 * u * (1 - u) * sag, s = 4 * (1 - 2 * u) * (sag / q.d), n = Math.hypot(1, s), dx = (ux - uy * s) / n, dy = (uy + ux * s) / n, x = q.fx + (q.x - q.fx) * u - uy * o, y = q.fy + (q.y - q.fy) * u + ux * o, k = j & 1 ? EDGE : LINK, w = g * 1.75, h = j & 1 ? g * 0.42 : g * 1.12;
        c.setTransform(dx, dy, -dy, dx, x, y); c.globalAlpha = a; c.drawImage(T, k[0], k[1], k[2], k[3], -w / 2, -h / 2, w, h);
        if (hot > 0.12 ? j % 2 === 0 : j % 4 === 0) { const fh = g * (1.1 + 1.5 * hot) * (0.85 + 0.15 * Math.sin(this.t / 90 + j * 2)); c.setTransform(1, 0, 0, 1, x, y); c.globalAlpha = a * 0.75; c.drawImage(T, (((this.t / 70 + j * 1.7) | 0) % 6) * 112, row, 112, 120, -fh * 0.45, -fh * 0.92, fh * 0.9, fh); } }
    }
  }
  _blood(c, T, dt) {
    const l = this.strands, C = this.C, calm = this.v.reduced ? 0.6 : 1, v = this.v;
    for (let i = l.length - 1; i >= 0; i--) {
      const s = l[i]; s.age += dt; if (s.age < 0) continue; const k = s.age / s.dur; if (k >= 1) { this._free(s); l[i] = l[l.length - 1]; l.pop(); continue; }
      if (!s.torn) { s.torn = true; if (calm === 1) v._puff(C.glow.red, s.x0, s.y0, 30, 84, 220, 0.9); v._sparks(s.x0, s.y0, 3, 'red', 3.2, 6); }
      const hk = Math.min(1, k / CONTACT), h = hk * hk * (3 - 2 * hk), tk = clamp((k - 0.5) / 0.5, 0, 1), t = tk * tk; if (h >= 1 && !s.hit) { s.hit = true; s.z.pow = Math.min(1, s.z.pow + 0.3); }
      const wd = s.w * 0.3; const al = calm * Math.min(1, k * 14) * (k > 0.9 ? (1 - k) / 0.1 : 1), span = h - t, wob = wd * 1.1; let px = 0, py = 0, on = false;
      const P = (u) => { const q = 1 - u, bx = q * q * s.x0 + 2 * q * u * s.cx + u * u * s.x1, by = q * q * s.y0 + 2 * q * u * s.cy + u * u * s.y1, w = Math.sin(u * 8.5 - s.age / 80 + s.ph) * wob * Math.sin(Math.PI * u); X = bx - ((s.y1 - s.y0) / s.len) * w; Y = by + ((s.x1 - s.x0) / s.len) * w; };
      for (let j = 0; j <= SEG; j++) { P(t + (span * j) / SEG); if (on) { const dx = X - px, dy = Y - py, d = Math.hypot(dx, dy); if (d > 0.6) { const u = (j - 0.5) / SEG, w = s.w * (0.3 + 0.85 * Math.sin(Math.PI * (0.06 + u * 0.8))) * (1 + 0.3 * Math.sin(u * 17 - s.age / 45 + s.ph)), sx = (((j * 24 + s.ph * 50 - s.age * 0.3) % 312) + 312) % 312; c.setTransform(dx / d, dy / d, -dy / d, dx / d, px, py); c.globalAlpha = al; c.drawImage(T, BLOOD[0] + sx, BLOOD[1], 24, BLOOD[3], 0, -w / 2, d + 0.35, w); } } px = X; py = Y; on = true; }
      if (h < 1) { const r = s.w * 0.62; c.setTransform(1, 0, 0, 1, X, Y); c.globalAlpha = al; c.drawImage(T, ...C.glow.red, -r, -r, r * 2, r * 2); } // 줄기의 머리
      if ((s.drip = (s.drip || 0) + dt * v.quality) > 85 && span > 0.15) { s.drip = 0; P(t + span * rnd()); v._part(X, Y, (rnd() - 0.5) * 1.6, rnd() * 1.2, 420 + rnd() * 260, 6 + s.T, 'red', 0.2); } // 방울이 떨어진다
    }
    // 핏줄기에 실려 가는 피 패 (빛 위에 또렷하게)
    c.globalCompositeOperation = 'source-over';
    for (const s of l) { if (s.age < 0) continue; for (let b = 0; b < (s.T > 1 ? 2 : 1); b++) { const u0 = (s.age / s.dur - 0.06 - b * 0.2) / 0.62; if (u0 <= 0 || u0 >= 0.94) continue; const u = u0 * u0 * (3 - 2 * u0), q = 1 - u, x = q * q * s.x0 + 2 * q * u * s.cx + u * u * s.x1, y = q * q * s.y0 + 2 * q * u * s.cy + u * u * s.y1, r = Math.sin(s.age / 90 + s.ph + b * 2) * 0.9, h = 21 + s.T * 2.4, co = Math.cos(r), si = Math.sin(r); c.globalAlpha = Math.min(1, u0 * 8, (0.94 - u0) * 9); c.setTransform(co, si, -si, co, x, y); c.drawImage(T, ...C.pi, -h * 0.33, -h * 0.5, h * 0.66, h); } }
    c.globalCompositeOperation = 'lighter';
  }
  _wipe(c, T, dt) {
    for (const w of [...this.wipes]) {
      w.age += dt; const N = w.pts.length, e = Math.min(1, w.age / w.ms), pos = e * (0.6 + 0.4 * e) * N; while (w.k < N && w.k < pos) this._out(w, w.k++);
      if (e < 1) { let x = 0, y = 0; for (let j = 0; j < 4; j++) { const p = w.pts[w.ord[Math.min(N - 1, (pos | 0) + j)]]; x += p.x / 4; y += p.y / 4; } const f = 1 - Math.exp(-dt / 40), C = this.C; w.x = x = (w.x ?? x) + (x - (w.x ?? x)) * f; w.y = y = (w.y ?? y) + (y - (w.y ?? y)) * f; c.setTransform(1, 0, 0, 1, x, y); c.globalAlpha = this.v.reduced ? 0.4 : 0.95; c.drawImage(T, ...C.ball.gold, -58, -58, 116, 116); c.drawImage(T, ...C.glow.white, -36, -36, 72, 72); }
      else if (!w.end) { w.end = 1; const m = Math.min(36, N); this.rob(Array.from({ length: m }, (_, j) => ({ ...w.pts[((j * N) / m) | 0], n: 4 })), w.at, { n: 40, ms: 460, once: true }); }
      else if ((w.end += dt) > 420) { const idx = this.wipes.indexOf(w); if (idx >= 0) this.wipes.splice(idx, 1); this.peak(40, w.at); w.done(); }
    }
  }
}
let X = 0, Y = 0;
