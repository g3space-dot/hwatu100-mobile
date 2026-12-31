// 2차 진(眞) 염라대왕 & 히든보스 공통 무간 추락 최종전 (r223 · 3단 변신 완전 철거 · 단일 정본 흑암 민속 지옥 추락 결전)
// 구린 반복 대사 0% · 유치한 3단 변신 0% · 100% 단일 체력바 · 45% 심연 가속(2.5초+화투판 균열) · 히든은 메탈 BGM만 분기!
import { $, $$, mount, meta, audio, vfx, game, busy, spd, sleep, shake, hitstop, haptic, isMobile, isReducedMotion } from '../core.js?v=r340';
import { syncYeomraEnemyTray } from './yeomraCards.js?v=r340';
import { gEls, renderBattle, syncHand, syncFloor, renderHud, renderScore, resetFloor, bestPick } from './view.js?v=r340';
import { hideOverlays, pop } from './overlays.js?v=r340';
import { hushGranny } from '../granny.js?v=r340';
import { ease, unit, glow, textShade } from '../rites.js?v=r340';

const OLD_BG_IMG = 'assets/bg/battle.jpg';
const TRUE_TABLE_IMG = 'assets/bg/yeomra_true_table.png';
const TRUE_BOSS_IMG = 'assets/boss/yeomra_true_fall.png';
const TABLE_CRACK_IMG = 'assets/boss/table_crack.png';
const FLAME_SPRITE = 'assets/fx/flame.png';
const GLYPH_SPRITE = 'assets/fx/glyph.png';
const RING_SPRITE = 'assets/fx/ring.png';
const COMET_RED = 'assets/fx/comet_red.png';
const COMET_GOLD = 'assets/fx/comet_gold.png';

mount('#scr-battle', `
<div id="ty-tunnel-3d" aria-hidden="true">
  <div class="ty-t3d-stage">
    <div class="ty-wall ty-w-left"></div>
    <div class="ty-wall ty-w-right"></div>
    <div class="ty-wall ty-w-top"></div>
    <div class="ty-wall ty-w-bot"></div>
  </div>
  <div id="ty-tunnel-fog"></div>
</div>
<div id="ty-boss-wrap" aria-hidden="true">
  <div id="ty-boss">
    <img id="ty-boss-base" src="${TRUE_BOSS_IMG}" alt="진 염라대왕">
  </div>
</div>
<div id="ty-table-layer" aria-hidden="true"></div>
<div id="ty-table-crack" aria-hidden="true"></div>
<canvas id="ty-fg-canvas" width="${isMobile ? 640 : 1280}" height="${isMobile ? 360 : 720}" aria-hidden="true"></canvas>

<div id="ty-boss-hp" aria-hidden="true">
  <div class="tyhp-head">
    <span class="tyhp-name"><span id="tyhp-title">진(眞) 염라대왕</span> · <span id="tyhp-pct">100%</span></span>
    <span class="tyhp-meta">
      <span id="tyhp-state" hidden>심연 가속 · 2.5초</span>
      <span id="tyb-depth">-1,200m</span>
    </span>
  </div>
  <div class="tyhp-track">
    <div id="tyhp-trail"></div>
    <div id="tyhp-fill"></div>
  </div>
  <div id="tyhp-goal">빛나는 바닥패 약점 ×1.5 · 그 턴 연쇄 점수로 진 염라 체력 직접 타격</div>
</div>

<div id="ty-realm-flash" aria-hidden="true">
  <strong id="tyrf-title"></strong>
  <span id="tyrf-sub"></span>
</div>

<div id="ty-timer" aria-hidden="true">
  <div class="tyt-track"><div id="ty-timer-bar"></div></div>
  <span id="ty-timer-num">3.0초</span>
</div>

<div id="ty-gust-flash" aria-hidden="true">시간 초과! 패가 강제 투하됐다!</div>

<div id="ty-cine" aria-hidden="true">
  <canvas id="ty-cine-canvas" width="1280" height="720"></canvas>
  <div id="ty-bar-top"></div>
  <div id="ty-bar-bot"></div>
  <div id="ty-confirm" hidden>
    <div class="tyc-panel">
      <div class="tyc-line">
        <span id="tyc-text">산 채로 무간지옥 끝까지 데려가 주마.</span>
        <i class="tyc-stamp" id="tyc-stamp">閻</i>
      </div>
      <p class="tyc-sub" id="tyc-sub">한 수에 3초 · 빛나는 바닥패 치명타와 고스톱 족보로 염라 체력을 0%로 만들어라</p>
      <button type="button" class="btn btn-red" id="ty-confirm-btn">지옥으로 돌입 <kbd>엔터</kbd></button>
    </div>
  </div>
</div>
`);

const { sin, cos, PI, min, max, floor } = Math;
const VP_X = 640, VP_Y = 302;

function makeRng(s) {
  let k = s >>> 0;
  return () => { k = (k + 0x6D2B79F5) >>> 0; let t = Math.imul(k ^ (k >>> 15), 1 | k); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const nap = (ms) => sleep(max(16, ms / max(0.5, spd())));
const waitFrame = () => new Promise((r) => {
  let done = false;
  const fin = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(fin);
  setTimeout(fin, 34);
});

const imgCache = new Map();
function loadImg(src) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((resolve) => {
    const im = new Image();
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = src;
  });
  imgCache.set(src, p);
  return p;
}

let softFlame = null;
function getSoftFlame(raw) {
  if (softFlame) return softFlame;
  if (!raw || !raw.naturalWidth) return null;
  const cv = document.createElement('canvas');
  cv.width = raw.naturalWidth; cv.height = raw.naturalHeight;
  const x = cv.getContext('2d');
  x.drawImage(raw, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.75, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, cv.width, cv.height);
  softFlame = cv;
  return cv;
}

let ptrTX = 0, ptrTY = 0, ptrX = 0, ptrY = 0, ptrInit = false;
let autoPlayCallback = null;

export function registerTrueCallbacks({ onPlay } = {}) {
  if (onPlay) autoPlayCallback = onPlay;
}

function bindInputs() {
  if (ptrInit) return;
  ptrInit = true;
  const scr = $('#scr-battle');
  if (scr) {
    scr.addEventListener('pointermove', (ev) => {
      if (!scr.classList.contains('true-yeomra-fall')) return;
      const r = scr.getBoundingClientRect();
      if (!r.width || !r.height) return;
      ptrTX = max(-1, min(1, ((ev.clientX - r.left) / r.width - 0.5) * 2));
      ptrTY = max(-1, min(1, ((ev.clientY - r.top) / r.height - 0.5) * 2));
    }, { passive: true });
    scr.addEventListener('pointerleave', () => { ptrTX = 0; ptrTY = 0; }, { passive: true });
  }
}

function setLetterbox(on) {
  const flag = !!on;
  $('#ty-cine')?.classList.toggle('letterbox', flag);
  $('#scr-battle')?.classList.toggle('ty-letterbox', flag);
}
function cineCtx() { return $('#ty-cine-canvas')?.getContext('2d'); }
function clearCine() { const c = cineCtx(); if (c) c.clearRect(0, 0, 1280, 720); }

let closeTrueConfirm = null;
/** Duet r295 M7: 판 포기·런 전환 시 열린 진 염라 확인/재개 창과 #hand.inert를 즉시 조용히 해제 */
export function cancelTrueConfirm() { closeTrueConfirm?.(true); }

function waitTrueConfirm({ text, sub = '', stamp = '閻', btnLabel = '확인' } = {}) {
  cancelTrueConfirm();
  const box = $('#ty-confirm'), btn = $('#ty-confirm-btn');
  if (!box || !btn) return Promise.resolve();
  $('#tyc-text').textContent = text || '';
  $('#tyc-stamp').textContent = stamp || '閻';
  const subEl = $('#tyc-sub');
  if (subEl) { subEl.textContent = sub; subEl.hidden = !sub; }
  btn.innerHTML = isMobile ? btnLabel : `${btnLabel} <kbd>엔터</kbd>`;
  $('#ty-cine')?.setAttribute('aria-hidden', 'false');
  box.hidden = false;
  // Duet r293/r295 M6: 확인·결전 재개 창이 떠 있는 동안 뒤쪽 손패 클릭·터치(2탭 포함)·숫자키 완전 차단
  const hand = $('#hand');
  const prevInert = !!hand?.inert;
  if (hand) hand.inert = true;
  btn.focus({ preventScroll: true });

  return new Promise((resolve) => {
    const born = performance.now();
    let done = false;
    const finish = (quiet = false) => {
      if (done) return;
      done = true;
      closeTrueConfirm = null;
      btn.blur?.();
      if (hand) hand.inert = prevInert;
      box.dataset.closedAt = quiet === true ? '0' : String(performance.now());
      box.hidden = true;
      $('#ty-cine')?.setAttribute('aria-hidden', 'true');
      btn.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey, true);
      if (quiet !== true) {
        audio.ui?.();
        audio.slap?.(0.8);
      }
      resolve();
    };
    closeTrueConfirm = finish;
    const onClick = (ev) => { if (ev.isTrusted && performance.now() - born < 220) return; ev.stopPropagation(); finish(); };
    const onKey = (ev) => {
      if (/^(Digit|Numpad)\d$/.test(ev.code) || ev.code === 'ArrowLeft' || ev.code === 'ArrowRight' || ev.code === 'KeyK') {
        ev.preventDefault(); ev.stopImmediatePropagation();
        return;
      }
      if (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') {
        ev.preventDefault(); ev.stopImmediatePropagation();
        if (ev.repeat || performance.now() - born < 240) return;
        finish();
      }
    };
    btn.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey, true);
    if (window.__REPLAYING__) setTimeout(finish, 260);
  });
}

function drawCaption(c, text, { y = 592, size = 44, color = '#f8e6c8', glowHue = '#d02818', stamp = '閻', alpha = 1 } = {}) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = unit(alpha);
  const band = c.createLinearGradient(0, y - size * 1.15, 0, y + size * 1.15);
  band.addColorStop(0, 'rgba(6, 2, 4, 0)');
  band.addColorStop(0.24, 'rgba(6, 2, 4, .88)');
  band.addColorStop(0.76, 'rgba(6, 2, 4, .88)');
  band.addColorStop(1, 'rgba(6, 2, 4, 0)');
  c.fillStyle = band;
  c.fillRect(0, y - size * 1.15, 1280, size * 2.3);

  c.translate(640, y);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${size}px HwatuBrush, serif`;
  c.shadowColor = glowHue;
  c.shadowBlur = 26;
  c.fillStyle = 'rgba(0,0,0,.96)';
  c.fillText(text, 0, 4);
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.shadowBlur = 0;

  if (stamp) {
    const w = c.measureText(text).width;
    c.save();
    c.translate(w / 2 + 26, -2);
    c.rotate(-0.07);
    c.fillStyle = 'rgba(162, 22, 18, .96)';
    c.fillRect(-17, -17, 34, 34);
    c.strokeStyle = '#f4cc92';
    c.lineWidth = 1.8;
    c.strokeRect(-15, -15, 30, 30);
    c.fillStyle = '#f8e6c8';
    c.font = '900 19px HwatuBrush, serif';
    c.fillText(stamp, 0, 1);
    c.restore();
  }
  c.restore();
}

function drawTitleCard(c, title, subtitle, tNorm, accent = '#eb5c1c') {
  const a = min(unit(tNorm / 0.2), unit((1 - tNorm) / 0.24));
  if (a <= 0.01) return;
  const spread = ease(unit(tNorm / 0.34));
  c.save();
  c.globalAlpha = a;
  textShade(c, 374, a * 0.94);

  const lineW = 490 * spread;
  const g = c.createLinearGradient(640 - lineW, 408, 640 + lineW, 408);
  g.addColorStop(0, 'rgba(235, 92, 28, 0)');
  g.addColorStop(0.22, accent);
  g.addColorStop(0.5, 'rgba(255, 244, 200, 1)');
  g.addColorStop(0.78, accent);
  g.addColorStop(1, 'rgba(235, 92, 28, 0)');
  c.strokeStyle = g;
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(640 - lineW, 408);
  c.lineTo(640 + lineW, 408);
  c.stroke();

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 76px HwatuBrush, serif';
  c.shadowColor = accent;
  c.shadowBlur = 34;
  c.fillStyle = '#080204';
  c.fillText(title, 640, 364);
  c.fillStyle = '#fff2d0';
  c.fillText(title, 640, 358);
  c.shadowBlur = 0;

  c.font = '800 20px NotoSansKR, sans-serif';
  c.fillStyle = '#ffd699';
  c.fillText(subtitle, 640, 444);
  c.restore();
}

function drawGlyphBurst(c, glyphImg, ringImg, x, y, size, p, alpha = 1) {
  if (p < 0 || p >= 1) return;
  const fade = sin(min(1, p * 1.15) * PI) * (1 - p * 0.22);
  c.save();
  c.globalCompositeOperation = 'lighter';
  glow(c, x, y, size * (0.28 + ease(p) * 0.36), '#ff9c38', alpha * fade * 0.56);
  if (glyphImg && glyphImg.naturalWidth) {
    const frame = min(3, floor(p * 4));
    const fw = glyphImg.naturalWidth / 4, fh = glyphImg.naturalHeight;
    const s = size * (0.58 + ease(p) * 0.52);
    c.save(); c.translate(x, y); c.rotate(p * 1.65); c.globalAlpha = alpha * fade * 0.94;
    c.drawImage(glyphImg, frame * fw, 0, fw, fh, -s / 2, -s / 2, s, s); c.restore();
  }
  if (ringImg && ringImg.naturalWidth) {
    const rs = size * (0.48 + ease(p) * 0.96);
    c.save(); c.translate(x, y); c.rotate(-p * 0.95); c.globalAlpha = alpha * fade * 0.68;
    c.drawImage(ringImg, -rs / 2, -rs / 2, rs, rs); c.restore();
  }
  c.restore();
}

// ═══════════════════════════════════════════════════════════════
//  60FPS GPU 3D 무간 터널 스크롤 + 좌우 가장자리 스프라이트 기류
// ═══════════════════════════════════════════════════════════════
let fallRaf = 0, fallLastTs = 0, fallElapsed = 0, fallDepthM = 1200;
let tunnelScrollPx = 0, fallSpeedCur = 1.0, fallSpeedBoost = 0;
let fxAssets = null;
const EDGE_COMETS = [], EDGE_FLAMES = [], HIT_BURSTS = [];

function initSpritePools() {
  if (EDGE_COMETS.length) return;
  const r = makeRng(21707);
  for (let i = 0; i < 14; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ang = side < 0 ? PI + (r() - 0.5) * 1.05 : (r() - 0.5) * 1.05;
    EDGE_COMETS.push({ ang, z: 0.6 + r() * 4.8, vz: 2.2 + r() * 2.0, spread: 340 + r() * 140, gold: r() < 0.35 });
  }
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const ang = side < 0 ? PI + (r() - 0.5) * 0.72 : (r() - 0.5) * 0.72;
    EDGE_FLAMES.push({ ang, z: 0.9 + r() * 3.8, vz: 1.55 + r() * 1.1, spread: 360 + r() * 90, ph: r() * 6 });
  }
}

function ensureFxAssets() {
  if (fxAssets) return;
  fxAssets = {};
  Promise.all([
    loadImg(FLAME_SPRITE), loadImg(GLYPH_SPRITE), loadImg(RING_SPRITE),
    loadImg(COMET_RED), loadImg(COMET_GOLD),
  ]).then(([flame, glyph, ring, cRed, cGold]) => {
    fxAssets = { flame: getSoftFlame(flame), glyph, ring, cRed, cGold };
  });
}

function isIntense() { return !!(game?.trueYeomraP2?.intense || (game?.trueYeomraP2?.bossHp ?? 100) <= 45); }

function renderSpriteFg(c, dt, speed, t) {
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, c.canvas.width, c.canvas.height);
  if (!fxAssets) return;
  const sc = c.canvas.width / 1280;
  c.setTransform(sc, 0, 0, sc, 0, 0);
  const intense = isIntense();

  c.save();
  c.globalCompositeOperation = 'lighter';

  if (fxAssets.flame) {
    const fl = fxAssets.flame, fw = fl.width / 6, fh = fl.height;
    for (const f of EDGE_FLAMES) {
      f.z -= dt * f.vz * speed;
      if (f.z < 0.42) f.z = 4.6;
      const inv = 1 / f.z;
      const x = VP_X + cos(f.ang) * f.spread * inv;
      const y = VP_Y + sin(f.ang) * f.spread * 0.65 * inv;
      if (x > 260 && x < 1020) continue;
      const sc = min(1.8, 0.75 * inv);
      const a = min(0.76, (4.6 - f.z) / 2.2) * (intense ? 0.9 : 0.72);
      const fr = floor(t * 14 + f.ph) % 6;
      c.save();
      c.translate(x, y); c.rotate(f.ang + PI / 2); c.scale(sc, sc); c.globalAlpha = a;
      c.drawImage(fl, fr * fw, 0, fw, fh, -46, -86, 92, 172);
      c.restore();
    }
  }

  for (const m of EDGE_COMETS) {
    m.z -= dt * m.vz * speed;
    if (m.z < 0.38) m.z = 5.0;
    const inv = 1 / m.z;
    const x = VP_X + cos(m.ang) * m.spread * inv;
    const y = VP_Y + sin(m.ang) * m.spread * 0.68 * inv;
    if (x > 250 && x < 1030) continue;
    const img = m.gold ? fxAssets.cGold : fxAssets.cRed;
    if (!img || !img.naturalWidth) continue;
    const sc = min(1.45, 0.55 * inv);
    const a = min(0.78, (5.0 - m.z) / 2.4);
    c.save();
    c.translate(x, y); c.rotate(m.ang); c.scale(sc * 1.4, sc * 0.55); c.globalAlpha = a;
    c.drawImage(img, -48, -24, 96, 48);
    c.restore();
  }

  for (let i = HIT_BURSTS.length - 1; i >= 0; i--) {
    const b = HIT_BURSTS[i];
    b.age += dt;
    const p = b.age / b.dur;
    if (p >= 1) { HIT_BURSTS.splice(i, 1); continue; }
    drawGlyphBurst(c, fxAssets.glyph, fxAssets.ring, b.x, b.y, b.size, p, 0.94);
  }
  c.restore();
}

export function spawnClashSlash(x = 640, y = 240, gold = false) {
  HIT_BURSTS.push({ x, y, size: gold ? 290 : 210, age: 0, dur: 0.34 });
}

// ═══════════════════════════════════════════════════════════════
//  3초(심핵 2.5초) 초고속 턴 타이머
// ═══════════════════════════════════════════════════════════════
let timerLeft = 3.0, timerActive = false, timerKey = '', timerLastWhole = 3, timerPaused = false;
export function pauseTrueTimer(on) {
  timerPaused = !!on;
  if (timerPaused) $('#ty-timer')?.classList.remove('active', 'urgent');
}
function resetTrueTimer(sec = 3.0) { timerLeft = sec; timerLastWhole = Math.ceil(sec); }

function updateTurnTimer(dt) {
  const el = $('#ty-timer'), bar = $('#ty-timer-bar'), num = $('#ty-timer-num');
  if (!el || !bar || !num) return;
  if (window.__REPLAYING__) { el.classList.remove('active', 'urgent'); timerActive = false; return; }
  const g = game;
  const confirmOpen = !$('#ty-confirm')?.hidden;
  const dialogOpen = !!$('dialog[open]');
  const ovOpen = !$('#ov-gostop')?.hidden || !$('#ov-choice')?.hidden || !$('#ov-panend')?.hidden;
  const rotBlocked = document.documentElement.classList.contains('portrait-warn') && !document.documentElement.classList.contains('portrait-bypass');
  const canTick = !!(
    g && g.trueYeomraP2?.stage === 'fall' && g.pan && g.pan.phase === 'play' &&
    !g.over && !busy && !timerPaused && !confirmOpen && !dialogOpen && !ovOpen && !rotBlocked &&
    !document.hidden && !$('#scr-battle')?.hidden &&
    !$('#scr-battle')?.classList.contains('choosing-pair') &&
    !$('#stage')?.classList.contains('inspect-board') &&
    $('#tut')?.hidden !== false
  );
  if (!canTick) { el.classList.remove('active', 'urgent'); return; }

  const limit = g.trueYeomraP2.limitSec || 3.0;
  const key = `${g.pan.turn}:${g.pan.hand.length}:${g.trueYeomraP2.intense ? 1 : 0}`;
  if (key !== timerKey) { timerKey = key; timerActive = true; resetTrueTimer(limit); }
  else timerActive = true;

  timerLeft = max(0, timerLeft - dt);
  const ratio = unit(timerLeft / limit);
  el.classList.add('active');
  el.classList.toggle('urgent', timerLeft <= 1.0);
  bar.style.transform = `scaleX(${ratio.toFixed(4)})`;
  num.textContent = `${timerLeft.toFixed(1)}초`;

  const whole = Math.ceil(timerLeft);
  if (whole < timerLastWhole && whole > 0) {
    timerLastWhole = whole;
    audio.trueTimerTick?.(whole <= 1);
    if (whole <= 1) haptic(16, 1);
  }
  if (timerLeft <= 0) {
    timerActive = false;
    el.classList.remove('active', 'urgent');
    const gust = $('#ty-gust-flash');
    if (gust) {
      gust.animate([
        { opacity: 0, transform: 'translateX(-50%) translateY(8px)' },
        { opacity: 1, transform: 'translateX(-50%) translateY(0)', offset: 0.16 },
        { opacity: 1, transform: 'translateX(-50%) translateY(-2px)', offset: 0.8 },
        { opacity: 0, transform: 'translateX(-50%) translateY(-10px)' },
      ], { duration: 760, easing: 'ease-out', fill: 'forwards' });
    }
    audio.trueChainSnap?.();
    haptic([24, 20, 32], 2);
    shake?.();
    if (autoPlayCallback && g.pan?.hand?.length) {
      const pick = bestPick?.() || g.pan.hand.find((c) => !g.tied?.(c.uid)) || g.pan.hand[0];
      if (pick) autoPlayCallback(pick.uid);
    }
  }
}

function syncTrueCardMarks() {
  const ty = game?.trueYeomraP2;
  if (!ty || ty.stage !== 'fall') return;
  const chainSet = new Set(ty.chainedFloor || []);
  for (const n of $$('#floor .card')) {
    const want = chainSet.has(+n.dataset.uid);
    if (n.classList.contains('ty-chained') !== want) n.classList.toggle('ty-chained', want);
  }
}

function clearFallFx(scr) {
  const fgCtx = $('#ty-fg-canvas')?.getContext('2d');
  if (fgCtx) { fgCtx.setTransform(1, 0, 0, 1, 0, 0); fgCtx.clearRect(0, 0, fgCtx.canvas.width, fgCtx.canvas.height); }
  HIT_BURSTS.length = 0;
  const tun = $('#ty-tunnel-3d');
  if (tun) {
    tun.style.setProperty('--ty-roll', '0deg');
  }
  for (const el of [scr, $('#ty-table-layer'), $('#ty-table-crack'), $('#table'), $('#hand')]) {
    if (!el) continue;
    el.style.setProperty('--ty-px', '0');
    el.style.setProperty('--ty-py', '0');
    el.style.setProperty('--ty-bx', '0px');
    el.style.setProperty('--ty-by', '0px');
    el.style.setProperty('--ty-rot', '0deg');
  }
  if (scr) scr.style.setProperty('--ty-roll', '0deg');
}

function startFallLoop() {
  if (fallRaf) return;
  initSpritePools();
  ensureFxAssets();
  bindInputs();
  fallLastTs = performance.now();
  let lastWindAt = 0, lastWindSpd = -1, lastDepthAt = 0, lastFxDraw = 0, lastChainSig = '', wasQuiet = false;
  const tunEl = $('#ty-tunnel-3d');
  const bobEls = [$('#ty-table-layer'), $('#ty-table-crack'), $('#table'), $('#hand')].filter(Boolean);
  const fgCtx = $('#ty-fg-canvas')?.getContext('2d');

  const tick = (now) => {
    const scr = $('#scr-battle');
    if (!scr || !scr.classList.contains('true-yeomra-fall') || scr.hidden) {
      fallRaf = 0;
      audio.trueWindLoop?.(false);
      return;
    }
    // Fresh QA #9 C2/C4: 백그라운드 탭에서는 추락·타이머·바람 루프를 즉시 정지
    if (document.hidden) {
      audio.trueWindLoop?.(false);
      lastWindSpd = -1;
      fallLastTs = now;
      fallRaf = requestAnimationFrame(tick);
      return;
    }
    const dt = min(0.05, max(0.004, (now - fallLastTs) / 1000));
    fallLastTs = now;
    fallElapsed += dt;

    const targetSpd = (game?.trueYeomraP2?.speed || 1.0) + fallSpeedBoost;
    fallSpeedCur += (targetSpd - fallSpeedCur) * min(1, dt * 4.5);
    fallSpeedBoost = max(0, fallSpeedBoost - dt * 1.4);
    // 바람 루프 갱신 4Hz / 속도 변화 > 0.05 쓰로틀 (60Hz WebAudio 램프 폭주 차단)
    if (now - lastWindAt >= 250 || Math.abs(fallSpeedCur - lastWindSpd) > 0.05) {
      lastWindAt = now; lastWindSpd = fallSpeedCur;
      audio.trueWindLoop?.(true, fallSpeedCur);
    }

    // Dots r292 LOW: 설정 등 모달 일시정지 중에는 추락 심도(fallDepthM)도 함께 정지해 정산 메트릭 오염 차단
    const dlgPaused = !!document.querySelector('dialog[open]');
    if (!dlgPaused && !timerPaused) {
      fallDepthM += dt * 195 * fallSpeedCur;
      if (now - lastDepthAt >= 160) {
        lastDepthAt = now;
        const dEl = $('#tyb-depth');
        if (dEl) dEl.textContent = `-${Math.floor(fallDepthM).toLocaleString()}m`;
      }
    }

    const quietFx = !!(vfx.calm || vfx.reduced || vfx.lowSpec);
    if (quietFx && !wasQuiet) clearFallFx(scr);
    wasQuiet = quietFx;
    if (!quietFx && (!isMobile || now - lastFxDraw >= 32)) {
      const fxDt = lastFxDraw ? min(0.06, max(0.008, (now - lastFxDraw) / 1000)) : dt;
      lastFxDraw = now;
      tunnelScrollPx = (tunnelScrollPx + fxDt * 920 * fallSpeedCur) % 1024;
      if (tunEl) tunEl.style.setProperty('--ty-scroll', `${tunnelScrollPx.toFixed(1)}px`);

      ptrX += (ptrTX - ptrX) * 0.1;
      ptrY += (ptrTY - ptrY) * 0.1;
      const t = fallElapsed, intense = isIntense();
      const amp = min(1.55, 0.68 + fallSpeedCur * 0.32);
      const bx = (sin(t * 4.7) * 2.0 + sin(t * 11.3) * 0.9) * amp * (intense ? 1.32 : 1);
      const by = (cos(t * 3.9) * 3.0 + sin(t * 8.6) * 1.1) * amp * (intense ? 1.32 : 1);
      const rot = (sin(t * 3.1) * (intense ? 0.72 : 0.34)) * amp;
      const roll = intense ? sin(t * 1.65) * 2.6 : 0;
      if (tunEl) tunEl.style.setProperty('--ty-roll', `${roll.toFixed(2)}deg`);
      const sPx = ptrX.toFixed(4), sPy = ptrY.toFixed(4), sBx = `${bx.toFixed(2)}px`, sBy = `${by.toFixed(2)}px`, sRot = `${rot.toFixed(3)}deg`;
      for (const el of bobEls) {
        el.style.setProperty('--ty-px', sPx);
        el.style.setProperty('--ty-py', sPy);
        el.style.setProperty('--ty-bx', sBx);
        el.style.setProperty('--ty-by', sBy);
        el.style.setProperty('--ty-rot', sRot);
      }

      if (fgCtx) renderSpriteFg(fgCtx, fxDt, fallSpeedCur, t);
    }

    updateTurnTimer(dt);
    const ty = game?.trueYeomraP2;
    const sig = ty ? `${game?.pan?.turn}:${(ty.chainedFloor || []).join(',')}:${$('#floor')?.childElementCount || 0}` : '';
    if (sig !== lastChainSig) { lastChainSig = sig; syncTrueCardMarks(); }
    fallRaf = requestAnimationFrame(tick);
  };
  fallRaf = requestAnimationFrame(tick);
}

function stopFallLoop() {
  if (fallRaf) { cancelAnimationFrame(fallRaf); fallRaf = 0; }
  audio.trueWindLoop?.(false);
  timerActive = false;
  timerKey = '';
  timerPaused = false;
  clearFallFx($('#scr-battle'));
  $('#ty-timer')?.classList.remove('active', 'urgent');
}

let _wasIntense = false;
export function syncTrueYeomra() {
  const scr = $('#scr-battle');
  if (!scr) return;
  const ty = game?.trueYeomraP2;
  const active = !!(game && ty && !game.over && ty.stage !== 'defeated');
  const intense = active && !!(ty.intense || (ty.bossHp ?? 100) <= Math.ceil((ty.bossMaxHp || 100) * 0.45));
  const enteredIntense = active && intense && !_wasIntense;
  _wasIntense = active && intense;
  scr.classList.toggle('true-yeomra-fall', active);
  $('#ty-boss-hp')?.setAttribute('aria-hidden', String(!active));
  $('#ty-timer')?.setAttribute('aria-hidden', String(!active));
  scr.classList.toggle('ty-intense', intense);
  if (enteredIntense) {
    audio.gong?.(1);
    audio._sample?.('trueThunder', { g: 0.72 });
    if (!isReducedMotion()) {
      haptic([40, 30, 80], 2);
      fallSpeedBoost = max(fallSpeedBoost, 0.95);
    }
    const cr = $('#ty-table-crack');
    if (cr && !isReducedMotion()) {
      cr.classList.remove('crack-shock');
      void cr.offsetWidth;
      cr.classList.add('crack-shock');
      setTimeout(() => cr.classList.remove('crack-shock'), 360);
    }
  }

  if (active) {
    const toastEl = $('#toast'); if (toastEl) toastEl.hidden = true;
    const boss = $('#ty-boss');
    if (boss) boss.classList.remove('defeated');

    const maxHp = ty.bossMaxHp || 300;
    const curHp = max(0, Math.round(ty.bossHp ?? maxHp));
    const hpPct = max(0, min(100, Math.round((curHp / maxHp) * 100)));
    const fill = $('#tyhp-fill'), trail = $('#tyhp-trail'), pctEl = $('#tyhp-pct');
    const titleEl = $('#tyhp-title'), stateEl = $('#tyhp-state'), goalEl = $('#tyhp-goal');
    if (fill) fill.style.transform = `scaleX(${(hpPct / 100).toFixed(4)})`;
    if (trail) trail.style.transform = `scaleX(${(hpPct / 100).toFixed(4)})`;
    if (titleEl) titleEl.textContent = (ty.hidden || game?.isHiddenBoss) ? '히든 · 진(眞) 염라대왕' : '진(眞) 염라대왕';
    if (pctEl) pctEl.textContent = `체력 ${curHp.toLocaleString('ko-KR')} / ${maxHp.toLocaleString('ko-KR')} (${hpPct}%)`;
    if (stateEl) stateEl.hidden = !intense;
    if (goalEl) {
      goalEl.textContent = intense
        ? '한 수 2.5초 · 이번 턴 연쇄 점수로 체력 0까지 몰아쳐라!'
        : '그 턴 연쇄 점수가 곧 염라 체력 데미지 · 빛나는 바닥패 ×1.5 치명타';
    }

    syncTrueCardMarks();
    syncYeomraEnemyTray();
    startFallLoop();
  } else {
    syncYeomraEnemyTray();
    stopFallLoop();
  }
}

// ═══════════════════════════════════════════════════════════════
//  ACT 0: 재회 인트로 (짧고 군더더기 없이!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraIntro(e = {}) {
  pauseTrueTimer(true);
  hideOverlays();
  hushGranny();
  try {
    const c = cineCtx();
    if (!isReducedMotion()) haptic([40, 30, 80, 40, 100], 2);
    const [bossImg] = await Promise.all([loadImg(TRUE_BOSS_IMG)]);
    setLetterbox(true);
    audio.yeomraBossReveal?.();
    if (c) {
      const t0 = performance.now(), dur = 850;
      while (true) {
        const u = unit((performance.now() - t0) / dur);
        c.clearRect(0, 0, 1280, 720);
        c.fillStyle = `rgba(6, 1, 3, ${(0.76 * ease(u)).toFixed(3)})`;
        c.fillRect(0, 0, 1280, 720);
        if (bossImg) {
          c.save(); c.globalAlpha = ease(u);
          c.drawImage(bossImg, 640 - 280, 122 + (1 - ease(u)) * 34, 560, 315); c.restore();
        }
        if (u >= 1) break;
        await waitFrame();
      }
    }
    await waitTrueConfirm({
      text: e?.fromStake5
        ? '무간왕까지 꺾었느냐… 이제 내가 직접 저승 밑바닥으로 데려가 주마.'
        : '또 만났구나… 이번엔 빠져나갈 곳 없다.',
      sub: '진(眞) 염라대왕 · 1페이즈 (30점 이상 · 2고 뒤 스톱 시 무간 지옥 돌입)',
      stamp: '閻',
      btnLabel: '최종전 시작',
    });
  } finally {
    setLetterbox(false);
    clearCine();
    pauseTrueTimer(false);
  }
}

// ═══════════════════════════════════════════════════════════════
//  ACT 1: 무간 지옥 돌입 컷신 (간결·묵직·대표님 확정 대사!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraEnter(e = {}) {
  pauseTrueTimer(true);
  hideOverlays();
  hushGranny();
  ensureFxAssets();
  initSpritePools();

  const scr = $('#scr-battle');
  try {
    const c = cineCtx();
    if (!isReducedMotion()) haptic([40, 30, 80, 40, 100], 2);
    const [oldBg, tableImg, bossImg, crackImg, glyphImg, ringImg] = await Promise.all([
      loadImg(OLD_BG_IMG), loadImg(TRUE_TABLE_IMG), loadImg(TRUE_BOSS_IMG),
      loadImg(TABLE_CRACK_IMG), loadImg(GLYPH_SPRITE), loadImg(RING_SPRITE),
    ]);

    if (scr) scr.classList.add('true-yeomra-fall', 'ty-entering');
    for (const i of e.blownIds || []) { if (gEls[i]) gEls[i].style.opacity = '0'; }
    resetFloor(); syncFloor(); syncHand(); renderHud(); renderScore();
    startFallLoop();
    fallSpeedBoost = 1.4;
    setLetterbox(true);

    // BEAT 1: 화투방 바닥이 좌우로 쪼개지며 GPU 3D 지옥 터널이 바로 드러남!
    audio.trueAbyssPlunge?.();
    shake?.(true);
    if (c) {
      const dur = 1450, t0 = performance.now();
      while (true) {
        const u = unit((performance.now() - t0) / dur);
        const sx = (Math.random() - 0.5) * 22 * (1 - u * 0.25), sy = (Math.random() - 0.5) * 18 * (1 - u * 0.25);
        c.clearRect(0, 0, 1280, 720);
        c.save();
        c.translate(sx, sy);
        if (oldBg && u < 0.88) {
          const split = ease(u) * 680;
          c.globalAlpha = unit(1 - u * 1.12);
          c.save(); c.translate(-split, split * 0.16); c.rotate(-u * 0.18); c.drawImage(oldBg, 0, 0, 640, 720, 0, 0, 640, 720); c.restore();
          c.save(); c.translate(split, split * 0.18); c.rotate(u * 0.18); c.drawImage(oldBg, 640, 0, 640, 720, 640, 0, 640, 720); c.restore();
        }
        if (crackImg && u < 0.7) {
          c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = (1 - u / 0.7) * 0.95;
          const cs = 0.85 + u * 0.55; c.translate(640, 360); c.scale(cs, cs); c.drawImage(crackImg, -640, -360, 1280, 720); c.restore();
        }
        c.restore();
        if (u < 0.5) drawGlyphBurst(c, glyphImg, ringImg, 640, 340, 560, u / 0.5, 0.95);
        if (u >= 1) break;
        await waitFrame();
      }
    }

    // BEAT 2: 진 염라대왕 안착 + 타이틀
    audio.yeomraSlam?.();
    shake?.(true);
    if (c) {
      const dur = 1550, t0 = performance.now();
      const isHidden = !!(e.hidden || game?.isHiddenBoss);
      while (true) {
        const u = unit((performance.now() - t0) / dur);
        c.clearRect(0, 0, 1280, 720);
        if (bossImg && u > 0.06) {
          const bu = ease(unit((u - 0.06) / 0.4)), bw = 526, bh = 296;
          c.save(); c.globalAlpha = min(1, bu * 1.35);
          c.drawImage(bossImg, 640 - bw / 2, 54 + (1 - bu) * 210, bw, bh); c.restore();
        }
        if (tableImg) c.drawImage(tableImg, 0, (1 - ease(unit(u / 0.3))) * -120, 1280, 720);
        if (u > 0.24) {
          drawTitleCard(
            c,
            isHidden ? '히든 · 진(眞) 염라대왕' : '진(眞) 염라대왕',
            '한 수 3초 · 빛나는 바닥패 치명타와 족보로 체력을 0%로 깎아라',
            unit((u - 0.24) / 0.76)
          );
        }
        if (u >= 1) break;
        await waitFrame();
      }
    }

    clearCine();
    if (scr) scr.classList.remove('ty-entering');
    fallDepthM = 1200; fallSpeedBoost = 0.85;
    syncTrueYeomra(); renderBattle();
    audio.bgm?.((e.hidden || game?.isHiddenBoss) ? 'boss_hidden' : 'boss_yeomra');

    await waitTrueConfirm({
      text: '산 채로 무간지옥 끝까지 데려가 주마.',
      sub: '빛나는 바닥패 약점 ×1.5 · 그 턴 연쇄 점수로 진 염라 체력을 0까지 깎아라!',
      stamp: '閻',
      btnLabel: '지옥으로 돌입',
    });
  } finally {
    if (scr) scr.classList.remove('ty-entering');
    clearCine();
    setLetterbox(false);
    pauseTrueTimer(false);
    resetTrueTimer(3.0);
  }
}

// ═══════════════════════════════════════════════════════════════
//  즉각 타격 피드백 (구린 대사 0% · 숫자 + 충격파만 선명하게!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraHit(e) {
  const boss = $('#ty-boss');
  const hpBar = $('#ty-boss-hp');
  const big = !!(e.crit || e.jokboBlast);
  if (boss) boss.classList.add('hit');
  const quiet = !!(meta.settings.lowSpec || isReducedMotion());
  if (hpBar && !quiet) {
    hpBar.classList.remove('hp-hit');
    void hpBar.offsetWidth;
    hpBar.classList.add('hp-hit');
    setTimeout(() => hpBar.classList.remove('hp-hit'), 300);
  }
  if (e.crit && !quiet) {
    for (const ch of $$('#floor .card.ty-chained')) {
      ch.classList.remove('chain-hit');
      void ch.offsetWidth;
      ch.classList.add('chain-hit');
      setTimeout(() => ch.classList.remove('chain-hit'), 150);
    }
  }
  spawnClashSlash(640, 235, big);
  fallSpeedBoost = min(1.4, fallSpeedBoost + (big ? 0.65 : 0.25));
  if (quiet) haptic(10, 1);
  else haptic(big ? [26, 20, 42] : [14, 16], big ? 2 : 1);
  if (!meta.settings.lowSpec) vfx.ring?.(640, 235, big ? 340 : 210, 'gold');
  if (big) {
    audio.trueParryBreak?.(!!e.jokboBlast);
    shake?.(true);
  } else {
    audio.trueComboClash?.(1);
    shake?.();
  }
  if (!meta.settings.lowSpec) await hitstop((big ? 75 : 48) / spd());

  const dmgTxt = Math.round(e.dmg || 0).toLocaleString('ko-KR');
  const label = e.jokboBlast && e.crit
    ? `연쇄 치명타!! -${dmgTxt} 타격`
    : e.jokboBlast
      ? `연쇄 일격!! -${dmgTxt} 타격`
      : e.crit
        ? `약점 치명타! -${dmgTxt} 타격`
        : `연쇄 -${dmgTxt}`;
  pop(label, 640, 276, big ? 'jokbo big' : 'jokbo');
  syncTrueYeomra();
  renderBattle();
  await nap(big ? 160 : 95);
  if (boss) boss.classList.remove('hit');
}

// ═══════════════════════════════════════════════════════════════
//  후반 심연 가속 (45% 이하 — 변신 없이 화투판 균열 + 2.5초 가속만 묵직하게!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraRealm(e) {
  pauseTrueTimer(true);
  try {
    audio.yeomraSlam?.();
    shake?.(true);
    syncTrueYeomra();
    fallSpeedBoost = 1.6;
    spawnClashSlash(640, 250, true);

    const box = $('#ty-realm-flash'), ttl = $('#tyrf-title'), sub = $('#tyrf-sub');
    if (box && ttl && sub) {
      ttl.textContent = e.name || '심연 가속';
      sub.textContent = e.sub || '한 수 2.5초 · 화투판이 갈라진다';
      box.className = 'intense';
      box.animate([
        { opacity: 0, transform: 'translate(-50%, -50%) scale(.88)' },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1.03)', offset: 0.16 },
        { opacity: 1, transform: 'translate(-50%, -50%) scale(1)', offset: 0.78 },
        { opacity: 0, transform: 'translate(-50%, -56%) scale(.96)' },
      ], { duration: 1050, easing: 'ease-out', fill: 'forwards' });
    }
    await nap(560);
    renderBattle();
    syncTrueYeomra();
  } finally {
    pauseTrueTimer(false);
    resetTrueTimer(game?.trueYeomraP2?.limitSec || 2.5);
  }
}

// ═══════════════════════════════════════════════════════════════
//  초고속 반격 (구린 대사 0% · 짧은 120ms 타격만!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraCombo(e) {
  const boss = $('#ty-boss');
  const hits = e.hits || 2;
  fallSpeedBoost = min(1.2, fallSpeedBoost + 0.35);

  if (boss) boss.classList.add('lunge');
  audio.trueComboClash?.(hits);
  spawnClashSlash(640, 310, false);
  shake?.();
  await nap(140);
  if (boss) boss.classList.remove('lunge');

  if (e.stolenPi > 0) {
    pop(`염라 반격 · 피 -${e.stolenPi}`, 640, 316, 'bad');
    const h = $('#hurt');
    if (h) h.animate([{ opacity: 0.55 }, { opacity: 0 }], { duration: 280, easing: 'ease-out', fill: 'forwards' });
  }
  syncTrueYeomra();
  renderBattle();
  await nap(90);
}

export function pulseTrueBossHit(power = 1) {
  const boss = $('#ty-boss');
  if (!boss || !game?.trueYeomraP2) return;
  boss.classList.add('hit');
  spawnClashSlash(580 + Math.random() * 120, 220 + Math.random() * 80, true);
  fallSpeedBoost = min(1.35, fallSpeedBoost + 0.3 * power);
  setTimeout(() => boss.classList.remove('hit'), 180);
}

// ═══════════════════════════════════════════════════════════════
//  진(眞) 염라대왕 심연 격파 피날레 (~4.5초 · 정본 염라대왕 그대로 심연 소멸!)
// ═══════════════════════════════════════════════════════════════
export async function playTrueYeomraFinale(e = {}) {
  pauseTrueTimer(true);
  hideOverlays();
  hushGranny();

  try {
    const c = cineCtx();
    const [bossImg, tableImg, glyphImg, ringImg] = await Promise.all([
      loadImg(TRUE_BOSS_IMG), loadImg(TRUE_TABLE_IMG),
      loadImg(GLYPH_SPRITE), loadImg(RING_SPRITE),
    ]);
    const bossEl = $('#ty-boss');
    if (bossEl) bossEl.classList.add('defeated');

    setLetterbox(true);
    fallSpeedBoost = 2.0;
    audio.trueAbyssPlunge?.();
    audio.yeomraShatter?.();
    shake?.(true);

    // ACT 1 (2.5초): 무간 심연 속으로 붕괴·추락 소멸 (정본 염라 그대로!)
    if (c) {
      const dur = 2500, t0 = performance.now();
      while (true) {
        const u = unit((performance.now() - t0) / dur);
        c.clearRect(0, 0, 1280, 720);
        if (u < 0.1) { c.fillStyle = '#fff3cf'; c.fillRect(0, 0, 1280, 720); }
        const pu = ease(unit((u - 0.12) / 0.88));
        const sc = max(0.04, 1 - pu * 0.94);
        const jx = (Math.random() - 0.5) * 16 * (1 - pu), jy = (Math.random() - 0.5) * 14 * (1 - pu);
        if (bossImg) {
          c.save();
          c.translate(640 + jx, 210 + pu * 85 + jy);
          c.rotate(pu * 0.42);
          c.globalAlpha = 1 - pu * 0.88;
          c.drawImage(bossImg, (-526 * sc) / 2, (-296 * sc) / 2, 526 * sc, 296 * sc);
          c.restore();
        }
        if (tableImg && u < 0.55) {
          c.save(); c.globalAlpha = 1 - u / 0.55; c.drawImage(tableImg, 0, 0, 1280, 720); c.restore();
        }
        for (const [bx, by, st] of [[640, 220, 0.08], [520, 250, 0.28], [760, 250, 0.44], [640, 260, 0.62]]) {
          if (u > st && u < st + 0.34) drawGlyphBurst(c, glyphImg, ringImg, bx, by, 540, (u - st) / 0.34, 0.96);
        }
        if (u >= 1) break;
        await waitFrame();
      }
    }

    stopFallLoop();

    // ACT 2 (2.0초): 여명 귀환 & 제패 타이틀 카드
    audio.bgm?.('victory');
    if (c) {
      const dur = 2000, t0 = performance.now();
      const isHidden = !!(e.hidden || game?.isHiddenBoss);
      while (true) {
        const u = unit((performance.now() - t0) / dur);
        c.clearRect(0, 0, 1280, 720);
        const dawn = c.createLinearGradient(0, 0, 0, 720);
        dawn.addColorStop(0, '#140c18'); dawn.addColorStop(0.55, '#3b1c24'); dawn.addColorStop(1, '#c46a34');
        c.fillStyle = dawn; c.fillRect(0, 0, 1280, 720);
        drawTitleCard(
          c,
          isHidden ? '히든 · 진(眞) 염라대왕 제패' : '진(眞) 염라대왕 제패',
          `무간 지옥 돌파 · 최종 심도 -${Math.floor(fallDepthM).toLocaleString()}m`,
          u,
          '#ffba42'
        );
        if (u >= 1) break;
        await waitFrame();
      }
    }
  } finally {
    stopFallLoop();
    setLetterbox(false);
    clearCine();
    syncTrueYeomra();
  }
}

// KEI L-5 (r287 L-C): 진 염라 2페이즈 이어하기 시 즉시 3초 카운트다운 대신 1탭 준비 확인 후 재개
export async function promptTrueYeomraResume() {
  if (!game?.trueYeomraP2 || game.over) return;
  pauseTrueTimer(true);
  try {
    const sec = (game.trueYeomraP2.limitSec || 3.0).toFixed(1).replace(/\.0$/, '');
    await waitTrueConfirm({
      text: '무간 추락전 재개',
      sub: `한 수 ${sec}초 · 준비가 되면 눌러 결전을 이어가라.`,
      stamp: '閻',
      btnLabel: '결전 재개',
    });
  } finally {
    pauseTrueTimer(false);
    resetTrueTimer(game?.trueYeomraP2?.limitSec || 3.0);
  }
}
