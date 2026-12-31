// 1차 염라대왕 2페이즈 · 보스전 삼신할매 가호 초상 + 폭죽 0% 주술 소용돌이/업화 SFX + 3고 오토 부들부들 폭주 전조 + 정품 픽셀 오색 불꽃 승화 (r213)
import { $, $$, art, mount, meta, audio, vfx, game, spd, setSpeedBoost, applySettings, sleep, lrect, shake, haptic, isMobile, isReducedMotion, onLowSpecChanged } from '../core.js?v=r350';
import { syncYeomraEnemyTray } from './yeomraCards.js?v=r350';
import { gEls, renderBattle, syncHand, syncFloor, renderHud, renderScore, resetFloor, cardImg } from './view.js?v=r350';
import { hideOverlays } from './overlays.js?v=r350';
import { hushGranny } from '../granny.js?v=r350';
import { ease, unit, seed, rays, glow, gaze, textShade } from '../rites.js?v=r350';

const OLD_BG_IMG = 'assets/bg/battle.jpg';
const DUEL_BG_IMG = 'assets/bg/yeomra_buckshot_25d.jpg';
const CAVERN_BG_IMG = 'assets/bg/yeomra_cavern_only.jpg';
const TABLE_DROP_IMG = 'assets/bg/yeomra_table_only.png';
const BOSS_IMG = 'assets/boss/yeomra_canon_buckshot.png';
const SAL_CUTIN_IMG = 'assets/boss/yeomra_canon_sal.png';
const CRACK_BOSS_IMG = 'assets/boss/yeomra_canon_obangfire.png';
const HAND_IMG = 'assets/boss/yeomra_hand_palm.png';
const TABLE_CRACK_IMG = 'assets/boss/table_crack.png';
const HALMAE_IMG = 'assets/boss/halmae_block.png';
const SAJA_LEFT_IMG = 'assets/boss/saja_left.png';
const SAJA_RIGHT_IMG = 'assets/boss/saja_right.png';
const FLAME_SPRITE = 'assets/fx/flame.png';
const EXPLOSION_SPRITE = 'assets/fx/glyph.png';
const RING_SPRITE = 'assets/fx/ring.png';
const SOUL_SPRITE = 'assets/fx/soul.png';
const COMET_RED = 'assets/fx/comet_red.png';
const COMET_GOLD = 'assets/fx/comet_gold.png';

mount('#scr-battle', `
<canvas id="yeomra-amb" width="${isMobile ? 640 : 1280}" height="${isMobile ? 360 : 720}" aria-hidden="true"></canvas>
<div id="yeomra-arena" aria-hidden="true">
  <img id="ym-saja-left" class="ym-saja left" src="${SAJA_LEFT_IMG}" alt="">
  <img id="ym-saja-right" class="ym-saja right" src="${SAJA_RIGHT_IMG}" alt="">
  <div id="yeomra-boss">
    <img id="yeomra-boss-base" src="${BOSS_IMG}" alt="염라대왕">
    <img id="yeomra-boss-crack" src="${CRACK_BOSS_IMG}" alt="">
  </div>
</div>
<div id="yeomra-rule-badge" class="frame" aria-hidden="true">
  <strong id="yrb-title">염라의 심판 · 5고 필수</strong>
  <span id="yrb-desc">매 턴 살(煞)이 손패 1장을 불태운다</span>
</div>
<div id="halmae-ward-arc" aria-hidden="true"></div>
<div id="yeomra-cine" aria-hidden="true">
  <canvas id="yc-canvas" width="1280" height="720"></canvas>
  <div id="yc-bar-top"></div>
  <div id="yc-bar-bot"></div>
  <div id="yc-confirm" hidden>
    <div class="ycc-panel">
      <div class="ycc-line">
        <span id="ycc-text">잡것들은 치웠다. 이제 둘이서 끝장을 보지.</span>
        <i class="ycc-stamp" id="ycc-stamp">閻</i>
      </div>
      <p class="ycc-sub" id="ycc-sub">염라대왕 일대일 · 5고 필수 · 매 턴 살(煞)이 손패 1장을 불태운다</p>
      <button type="button" class="btn btn-red" id="yc-confirm-btn">확인 <kbd>엔터</kbd></button>
    </div>
  </div>
</div>
`);

const { sin, cos, PI, min, max, hypot, floor, atan2 } = Math;
const TAU = PI * 2;
const nap = (ms) => sleep(max(16, ms / max(0.5, spd())));
const waitFrame = () => new Promise((r) => {
  let done = false;
  const fin = () => { if (!done) { done = true; r(); } };
  requestAnimationFrame(fin);
  setTimeout(fin, 34);
});

// ── 이미지 선로딩 캐시 ──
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

// ── 화염 스프라이트 하단 알파 페이드 베이크 (불꽃 밑면 직사각 잘림·화면 깨짐 0%!) ──
let softFlameSheet = null;
function getSoftFlameSheet(raw) {
  if (softFlameSheet) return softFlameSheet;
  if (!raw || !raw.naturalWidth) return null;
  const cv = document.createElement('canvas');
  cv.width = raw.naturalWidth;
  cv.height = raw.naturalHeight;
  const x = cv.getContext('2d');
  x.drawImage(raw, 0, 0);
  x.globalCompositeOperation = 'destination-in';
  const g = x.createLinearGradient(0, 0, 0, cv.height);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.76, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, cv.width, cv.height);
  softFlameSheet = cv;
  return cv;
}

// ── 2.5D 1인칭 마우스 시선 패럴랙스 ──
let ptrTargetX = 0, ptrTargetY = 0;
let ptrCurX = 0, ptrCurY = 0;
let ptrBound = false;

function ensureParallaxInput() {
  if (ptrBound) return;
  ptrBound = true;
  const scr = $('#scr-battle');
  if (!scr) return;
  scr.addEventListener('pointermove', (ev) => {
    if (!scr.classList.contains('yeomra-p2')) return;
    const rect = scr.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    ptrTargetX = max(-1, min(1, ((ev.clientX - rect.left) / rect.width - 0.5) * 2));
    ptrTargetY = max(-1, min(1, ((ev.clientY - rect.top) / rect.height - 0.5) * 2));
  }, { passive: true });
  scr.addEventListener('pointerleave', () => {
    ptrTargetX = 0;
    ptrTargetY = 0;
  }, { passive: true });
}

let closeYeomraConfirm = null;
export function cancelYeomraConfirm() {
  if (closeYeomraConfirm) closeYeomraConfirm({ silent: true });
}

/** 등장 대사 출력 후 플레이어가 [확인] 클릭 또는 엔터/스페이스로 다음 단계를 시작하게 대기 */
function waitYeomraConfirm({ text, sub = '', stamp = '閻', btnLabel = '확인', theme = 'red' } = {}) {
  if (closeYeomraConfirm) closeYeomraConfirm({ silent: true });
  const box = $('#yc-confirm');
  const btn = $('#yc-confirm-btn');
  if (!box || !btn) return Promise.resolve();
  box.classList.toggle('gold', theme === 'gold');
  btn.className = theme === 'gold' ? 'btn btn-gold' : 'btn btn-red';
  $('#ycc-text').textContent = text || '';
  $('#ycc-stamp').textContent = stamp || '閻';
  const subEl = $('#ycc-sub');
  if (subEl) { subEl.textContent = sub; subEl.hidden = !sub; }
  btn.innerHTML = isMobile ? btnLabel : `${btnLabel} <kbd>엔터</kbd>`;
  const handEl = $('#hand');
  const prevInert = !!handEl?.inert;
  if (handEl) handEl.inert = true;
  $('#yeomra-cine')?.setAttribute('aria-hidden', 'false');
  box.hidden = false;
  btn.focus({ preventScroll: true });

  return new Promise((resolve) => {
    const born = performance.now();
    let done = false;
    const finish = ({ silent = false } = {}) => {
      if (done) return;
      done = true;
      if (closeYeomraConfirm === finish) closeYeomraConfirm = null;
      btn.blur?.();
      box.hidden = true;
      box.dataset.closedAt = String(performance.now());
      if (handEl) handEl.inert = prevInert;
      $('#yeomra-cine')?.setAttribute('aria-hidden', 'true');
      btn.removeEventListener('click', onClick);
      window.removeEventListener('keydown', onKey, true);
      if (!silent) {
        audio.ui?.();
        audio.slap?.(0.75);
      }
      resolve();
    };
    closeYeomraConfirm = finish;
    const onClick = (ev) => {
      if (ev.isTrusted && performance.now() - born < 280) return;
      ev.stopPropagation();
      finish();
    };
    const onKey = (ev) => {
      if (/^(Digit|Numpad)\d$/.test(ev.code) || ev.code === 'ArrowLeft' || ev.code === 'ArrowRight' || ev.code === 'KeyK') {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        return;
      }
      if (ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space') {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        if (ev.repeat || performance.now() - born < 320) return;
        finish();
      }
    };
    if (window.__REPLAYING__) setTimeout(finish, 260);
    btn.addEventListener('click', onClick);
    window.addEventListener('keydown', onKey, true);
  });
}

// ── 극장 레터박스 & 캔버스 도우미 ──
function setLetterbox(on) { $('#yeomra-cine')?.classList.toggle('letterbox', !!on); }
function cineCtx() { return $('#yc-canvas')?.getContext('2d'); }
function clearCine() { const c = cineCtx(); if (c) c.clearRect(0, 0, 1280, 720); }

function pulseHurtScreen(intensity = 1) {
  if (isReducedMotion() || !meta.settings?.flash) return;
  const h = $('#hurt');
  if (!h) return;
  h.animate([
    { opacity: min(0.95, 0.88 * intensity) },
    { opacity: min(0.6, 0.5 * intensity), offset: 0.35 },
    { opacity: 0 },
  ], { duration: 540, easing: 'ease-out', fill: 'forwards' });
}

/** 수묵 붓글씨 극장 자막 + 낙관 도장 */
function drawInkCaption(c, text, { y = 592, size = 44, color = '#f6e7c8', glowHue = '#b82a1a', stamp = '', alpha = 1, scale = 1, sub = '' } = {}) {
  if (alpha <= 0.01) return;
  c.save();
  c.globalAlpha = unit(alpha);
  const band = c.createLinearGradient(0, y - size * 1.15, 0, y + size * 1.15);
  band.addColorStop(0, 'rgba(6, 2, 4, 0)');
  band.addColorStop(0.26, 'rgba(6, 2, 4, .82)');
  band.addColorStop(0.74, 'rgba(6, 2, 4, .82)');
  band.addColorStop(1, 'rgba(6, 2, 4, 0)');
  c.fillStyle = band;
  c.fillRect(0, y - size * 1.15, 1280, size * 2.3);

  c.translate(640, y);
  c.scale(scale, scale);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `900 ${size}px HwatuBrush, serif`;

  c.shadowColor = glowHue;
  c.shadowBlur = 24;
  c.fillStyle = 'rgba(0, 0, 0, .95)';
  c.fillText(text, 0, 4);
  c.fillStyle = color;
  c.fillText(text, 0, 0);
  c.shadowBlur = 0;

  if (stamp) {
    const w = c.measureText(text).width;
    const sx = w / 2 + 24;
    c.save();
    c.translate(sx, -2);
    c.rotate(-0.06);
    c.fillStyle = 'rgba(154, 24, 20, .94)';
    c.fillRect(-16, -16, 32, 32);
    c.strokeStyle = '#f2c89b';
    c.lineWidth = 1.6;
    c.strokeRect(-14, -14, 28, 28);
    c.fillStyle = '#f8e6c8';
    c.font = '900 18px HwatuBrush, serif';
    c.fillText(stamp, 0, 1);
    c.restore();
  }

  if (sub) {
    c.font = '800 19px NotoSansKR, sans-serif';
    c.fillStyle = '#ffd59c';
    c.fillText(sub, 0, size * 0.78);
  }
  c.restore();
}

/** 보스 전면 타이틀 카드 */
function drawBossTitleCard(c, title, subtitle, tNorm) {
  const aIn = unit(tNorm / 0.22), aOut = unit((1 - tNorm) / 0.24);
  const a = min(aIn, aOut);
  if (a <= 0.01) return;
  const spread = ease(unit(tNorm / 0.35));
  c.save();
  c.globalAlpha = a;
  textShade(c, 376, a * 0.92);

  const lineW = 460 * spread;
  const g = c.createLinearGradient(640 - lineW, 408, 640 + lineW, 408);
  g.addColorStop(0, 'rgba(220, 148, 56, 0)');
  g.addColorStop(0.2, 'rgba(220, 148, 56, .88)');
  g.addColorStop(0.5, 'rgba(255, 232, 178, 1)');
  g.addColorStop(0.8, 'rgba(220, 148, 56, .88)');
  g.addColorStop(1, 'rgba(220, 148, 56, 0)');
  c.strokeStyle = g;
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(640 - lineW, 408);
  c.lineTo(640 + lineW, 408);
  c.stroke();

  c.fillStyle = '#f2c97a';
  c.save();
  c.translate(640, 408);
  c.rotate(PI / 4);
  c.fillRect(-5 * spread, -5 * spread, 10 * spread, 10 * spread);
  c.restore();

  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 76px HwatuBrush, serif';
  c.shadowColor = 'rgba(185, 34, 18, .92)';
  c.shadowBlur = 32;
  c.fillStyle = '#080204';
  c.fillText(title, 640, 364);
  c.fillStyle = '#f8e6c2';
  c.fillText(title, 640, 358);
  c.shadowBlur = 0;

  c.font = '800 20px NotoSansKR, sans-serif';
  c.fillStyle = '#e8c488';
  c.fillText(subtitle, 640, 442);
  c.restore();
}

/** 구로사와 극고대비 임팩트 플래시 (원형 도형 0%) */
function drawImpactFrame(c, cx, cy, style = 'crimson') {
  c.save();
  c.fillStyle = style === 'gold' ? '#140c04' : '#080204';
  c.fillRect(0, 0, 1280, 720);
  const hi = style === 'gold' ? '#fff4cf' : '#f8e4c8';
  const mid = style === 'gold' ? '#e6a838' : '#c02618';
  c.globalCompositeOperation = 'lighter';
  glow(c, cx, cy, 460, mid, 0.92);
  glow(c, cx, cy, 180, hi, 0.95);
  c.strokeStyle = hi;
  c.lineWidth = 8;
  c.beginPath();
  c.moveTo(0, cy + 44);
  c.lineTo(1280, cy - 44);
  c.stroke();
  c.restore();
}

/** 주술 화염 소용돌이 + 충격파 고리(assets/fx/glyph.png 4프레임 + ring.png — 폭죽/불꽃놀이 스프라이트 0%!) */
let ambRingImg = null;
let ambGlyphImg = null;
function drawExplosionSprite(c, glyphImg, x, y, size, progress, alpha = 1) {
  if (progress < 0 || progress >= 1) return;
  const fade = sin(min(1, progress * 1.15) * PI) * (1 - progress * 0.25);
  c.save();
  c.globalCompositeOperation = 'lighter';
  // 1) 중심 열기 플래시
  glow(c, x, y, size * (0.28 + ease(progress) * 0.34), '#ffaa44', alpha * fade * 0.52);
  // 2) 회전하며 퍼지는 한국식 주술 화염 소용돌이(glyph.png 4×1)
  if (glyphImg && glyphImg.naturalWidth) {
    const frame = min(3, floor(progress * 4));
    const fw = glyphImg.naturalWidth / 4;
    const fh = glyphImg.naturalHeight;
    const drawS = size * (0.48 + ease(progress) * 0.62);
    c.save();
    c.globalAlpha = unit(alpha * fade * 0.92);
    c.translate(x, y);
    c.rotate(progress * 1.45);
    c.imageSmoothingEnabled = true;
    c.drawImage(glyphImg, frame * fw, 0, fw, fh, -drawS / 2, -drawS / 2, drawS, drawS);
    c.restore();
  }
  // 3) 황금 번개 충격파 고리(ring.png)
  if (ambRingImg && ambRingImg.naturalWidth && progress < 0.85) {
    const ru = progress / 0.85;
    const rs = size * (0.25 + ease(ru) * 0.85);
    c.save();
    c.globalAlpha = unit(alpha * (1 - ru) * 0.72);
    c.imageSmoothingEnabled = true;
    c.drawImage(ambRingImg, x - rs / 2, y - rs / 2, rs, rs);
    c.restore();
  }
  c.restore();
}

/** 영혼/주술 불꽃 스프라이트(assets/fx/soul.png 4프레임) */
function drawSoulSprite(c, soulImg, x, y, size, tSec, ph = 0, alpha = 1) {
  if (!soulImg || !soulImg.naturalWidth) return;
  const fw = soulImg.naturalWidth / 4;
  const fh = soulImg.naturalHeight;
  const frame = floor((tSec * 10 + ph) % 4);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = unit(alpha);
  c.imageSmoothingEnabled = true;
  c.drawImage(soulImg, frame * fw, 0, fw, fh, x - size / 2, y - size / 2, size, size);
  c.restore();
}

/** 혜성/주술탄(assets/fx/comet_red.png / comet_gold.png) */
function drawCometSprite(c, cometImg, x, y, angle, len, thick, alpha = 1) {
  if (!cometImg || !cometImg.naturalWidth) return;
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = unit(alpha);
  c.translate(x, y);
  c.rotate(angle);
  c.drawImage(cometImg, -len * 0.84, -thick / 2, len, thick);
  c.restore();
}

/** 하단 알파 페이드가 베이크된 화염 1개 (직사각 잘림·화면 깨짐 0%!) */
function drawFlameUnit(c, flameImg, x, y, w, h, tSec, ph = 0, alpha = 0.9) {
  const sheet = getSoftFlameSheet(flameImg);
  if (!sheet) return;
  const fw = sheet.width / 6;
  const fh = sheet.height;
  const frame = floor((tSec * 9.5 + ph) % 6);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = unit(alpha);
  c.imageSmoothingEnabled = true;
  c.drawImage(sheet, frame * fw, 0, fw, fh, x - w / 2, y - h, w, h);
  c.restore();
}

/** 양옆 협곡 화염 + 불티 (풀스크린 소프트 글로우 + 하단 페이드 스프라이트 → 화면 잘림·깨짐 0%!) */
const CHASM_FLAMES = [
  { x: 56,  y: 660, w: 92,  h: 152, spd: 8.8, ph: 0.0, a: 0.66 },
  { x: 118, y: 580, w: 82,  h: 136, spd: 8.1, ph: 1.7, a: 0.58 },
  { x: 168, y: 510, w: 68,  h: 114, spd: 9.6, ph: 3.1, a: 0.46 },
  { x: 24,  y: 540, w: 78,  h: 130, spd: 7.4, ph: 4.5, a: 0.56 },
  { x: 1224, y: 660, w: 92,  h: 152, spd: 9.1, ph: 2.2, a: 0.66 },
  { x: 1162, y: 580, w: 82,  h: 136, spd: 7.9, ph: 0.9, a: 0.58 },
  { x: 1112, y: 510, w: 68,  h: 114, spd: 9.9, ph: 5.1, a: 0.46 },
  { x: 1256, y: 540, w: 78,  h: 130, spd: 7.2, ph: 3.7, a: 0.56 },
];

function drawPixelChasmFire(c, flameImg, tSec, intensity = 1, { halmae = false, erupt = 0 } = {}) {
  c.save();
  // 1) 캐시 스프라이트 방사형 열기광 (프레임당 1280×720 createRadialGradient 2회 → 0회 · 모바일 GPU 과그리기 절감)
  const flicker = 0.9 + 0.1 * sin(tSec * 7.1) * cos(tSec * 3.9);
  for (const side of [-1, 1]) {
    const cx = side < 0 ? 74 : 1206;
    const rad = (260 + erupt * 170) * intensity;
    const a0 = (halmae ? 0.22 : 0.30 + erupt * 0.24) * intensity * flicker;
    glow(c, cx, 530 - erupt * 52, rad, halmae ? '#e8a848' : '#e44e18', a0);
  }

  // 2) 하단 페이드 베이크된 화염 스프라이트 (크기 제한 + 스무딩 → 깨진 계단현상·밑면 직선 잘림 0%!)
  const sheet = getSoftFlameSheet(flameImg);
  if (sheet) {
    const fw = sheet.width / 6;
    const fh = sheet.height;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.imageSmoothingEnabled = true;
    for (let i = 0; i < CHASM_FLAMES.length; i++) {
      const f = CHASM_FLAMES[i];
      const frame = floor((tSec * f.spd + f.ph) % 6);
      const scaleW = (1 + erupt * 0.45) * (0.95 + 0.06 * sin(tSec * 5.0 + i));
      const scaleH = (1 + erupt * 0.85) * (0.93 + 0.08 * sin(tSec * 6.2 + i * 1.7));
      const w = f.w * scaleW * intensity;
      const h = f.h * scaleH * intensity;
      const dx = f.x + sin(tSec * 3.1 + f.ph) * 3;
      const dy = min(728, f.y + erupt * 18);
      c.globalAlpha = unit(f.a * (halmae ? 0.52 : 0.76 + erupt * 0.22) * intensity);
      c.drawImage(sheet, frame * fw, 0, fw, fh, dx - w / 2, dy - h, w, h);
    }
    c.restore();
  }

  // 3) 상승 불티
  c.save();
  c.globalCompositeOperation = 'lighter';
  const emberCount = erupt > 0.1 ? 48 : 24;
  for (let i = 0; i < emberCount; i++) {
    const r = seed(i * 11.7);
    const life = (tSec * (0.24 + r * 0.22 + erupt * 0.32) + seed(i * 5.3)) % 1;
    const leftSide = i % 2 === 0;
    const span = erupt > 0.1 ? 260 : 195;
    const x = (leftSide ? 14 + seed(i * 2.7) * span : 1266 - seed(i * 2.7) * span) + sin(life * 7.5 + i) * 18;
    const y = 690 - life * (500 + erupt * 140);
    const a = sin(life * PI) * (0.72 + erupt * 0.24) * intensity;
    const sz = i % 4 === 0 ? 3 : 2;
    c.fillStyle = halmae
      ? `rgba(255, 226, 138, ${a})`
      : (i % 3 ? `rgba(255, 168, 66, ${a})` : `rgba(255, 96, 38, ${a})`);
    c.fillRect(Math.round(x), Math.round(y), sz, sz);
  }
  c.restore();
  c.restore();
}

// ── 상시 60fps 2페이즈 배경 루프 ──
let ambRaf = 0;
let ambActive = false;
let ambFlameImg = null;
let overdriveLevel = 0;

function stopAmbientLoop() {
  ambActive = false;
  overdriveLevel = 0;
  if (ambRaf) { cancelAnimationFrame(ambRaf); ambRaf = 0; }
  const cv = $('#yeomra-amb');
  if (cv) { const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); }
  const scr = $('#scr-battle');
  if (scr) {
    scr.classList.remove('yeomra-overdrive');
    scr.style.setProperty('--yp-x', '0');
    scr.style.setProperty('--yp-y', '0');
    scr.style.setProperty('--y-tremble', '4px');
  }
}

onLowSpecChanged((low) => {
  if (!low && $('#scr-battle')?.classList.contains('yeomra-p2') && !$('#scr-battle').hidden) startAmbientLoop();
});

function startAmbientLoop() {
  ensureParallaxInput();
  if (!ambFlameImg) loadImg(FLAME_SPRITE).then((im) => { ambFlameImg = im; });
  if (!ambRingImg) loadImg(RING_SPRITE).then((im) => { ambRingImg = im; });
  if (!ambGlyphImg) loadImg(EXPLOSION_SPRITE).then((im) => { ambGlyphImg = im; });
  if (ambActive) return;
  ambActive = true;
  let wasQuiet = false, lastAmbDraw = 0;
  const tick = (now) => {
    if (!ambActive) return;
    const scr = $('#scr-battle');
    const cv = $('#yeomra-amb');
    if (!scr || scr.hidden || !scr.classList.contains('yeomra-p2') || !cv) {
      stopAmbientLoop();
      return;
    }
    const quietFx = !!(vfx.calm || vfx.reduced || vfx.lowSpec);
    if (quietFx) {
      if (!wasQuiet) {
        wasQuiet = true;
        const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height);
        scr.style.setProperty('--yp-x', '0');
        scr.style.setProperty('--yp-y', '0');
      }
      ambActive = false;
      ambRaf = 0;
      return;
    }
    wasQuiet = false;
    if (isMobile && now - lastAmbDraw < 32) {
      ambRaf = requestAnimationFrame(tick);
      return;
    }
    lastAmbDraw = now;
    if (!document.hidden) {
      const t = now / 1000;
      if (!isMobile) {
        const breathX = sin(t * 0.55) * 0.08;
        const breathY = cos(t * 0.72) * 0.06;
        ptrCurX += ((ptrTargetX + breathX) - ptrCurX) * 0.08;
        ptrCurY += ((ptrTargetY + breathY) - ptrCurY) * 0.08;
        scr.style.setProperty('--yp-x', ptrCurX.toFixed(4));
        scr.style.setProperty('--yp-y', ptrCurY.toFixed(4));
      }

      const c = cv.getContext('2d');
      const isHalmae = scr.classList.contains('yeomra-halmae');
      const isOverdrive = scr.classList.contains('yeomra-overdrive');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, cv.width, cv.height);
      const ambSc = cv.width / 1280;
      c.setTransform(ambSc, 0, 0, ambSc, 0, 0);

      drawPixelChasmFire(c, ambFlameImg, t, isOverdrive ? 1.02 : (isHalmae ? 0.65 : 0.88), { halmae: isHalmae && !isOverdrive, erupt: isOverdrive ? min(0.6, 0.18 + overdriveLevel * 0.12) : 0 });

      // 3고 이후 오토 폭주 전조: 염라 주위에 오방 주술 소용돌이·충격파·업화가 휘몰아치며 금방이라도 터질 듯한 긴장감!
      if (isOverdrive) {
        const lv = max(1, overdriveLevel);
        const bx = 640 - ptrCurX * 7;
        const by = 188 - ptrCurY * 4;
        const pulse = (t * (1.25 + lv * 0.35)) % 1;
        c.save();
        c.globalCompositeOperation = 'lighter';
        // 등 뒤 오방 주술 에너지 팽창광
        glow(c, bx, by, 180 + lv * 55 + sin(t * 14) * 22, '#ffaa38', 0.24 + lv * 0.08);
        glow(c, bx - 90, by + 20, 120 + lv * 30, '#38a6ff', 0.14 + lv * 0.05);
        glow(c, bx + 90, by + 20, 120 + lv * 30, '#9b51ff', 0.14 + lv * 0.05);
        // 주기적으로 염라 몸에서 튕겨 나오는 충격파 고리(ring.png)
        if (ambRingImg && ambRingImg.naturalWidth) {
          const rs = 150 + ease(pulse) * (240 + lv * 55);
          c.globalAlpha = (1 - pulse) * min(0.75, 0.32 + lv * 0.14);
          c.drawImage(ambRingImg, bx - rs / 2, by - rs / 2, rs, rs);
        }
        // 회전하는 주술 화염 소용돌이(glyph.png)
        if (ambGlyphImg && ambGlyphImg.naturalWidth) {
          const frame = floor((t * (8 + lv * 3)) % 4);
          const fw = ambGlyphImg.naturalWidth / 4;
          const fh = ambGlyphImg.naturalHeight;
          const gs = 290 + lv * 48 + sin(t * 11) * 18;
          c.save();
          c.globalAlpha = min(0.72, 0.26 + lv * 0.14);
          c.translate(bx, by + 16);
          c.rotate(t * (1.8 + lv * 0.65));
          c.drawImage(ambGlyphImg, frame * fw, 0, fw, fh, -gs / 2, -gs / 2, gs, gs);
          c.restore();
        }
        c.restore();
        // 어깨 양옆에서 치솟는 전조 오색 화염
        drawTintedFlame(c, ambFlameImg, bx - 155, 344, 92 + lv * 18, 150 + lv * 28, t, 0.5, min(0.8, 0.32 + lv * 0.15), 195, 1.3);
        drawTintedFlame(c, ambFlameImg, bx + 155, 344, 92 + lv * 18, 150 + lv * 28, t, 2.3, min(0.8, 0.32 + lv * 0.15), 255, 1.25);
      }

      const flick = 0.14 + 0.05 * sin(t * 6.3) + 0.03 * cos(t * 11.1);
      const lx = 640 - ptrCurX * 14;
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, lx, 292, 290, isHalmae ? '#f5c660' : '#e8561a', flick * (isHalmae ? 1.15 : 1));
      c.restore();

      if (!isHalmae && !scr.classList.contains('yeomra-entering')) {
        const bx = -ptrCurX * 7;
        const by = -ptrCurY * 4 + sin(t * 1.75) * 1.4;
        c.save();
        c.globalCompositeOperation = 'lighter';
        for (const ex of [619, 661]) {
          glow(c, ex + bx, 131 + by, 17 + 3 * sin(t * 4.8), '#ff9a2e', 0.34, 0.72);
        }
        c.restore();
      }
    }
    ambRaf = requestAnimationFrame(tick);
  };
  ambRaf = requestAnimationFrame(tick);
}

/** 현재 게임 상태에 맞춰 1차 염라 2페이즈 UI/배경/불길 동기화 */
export function syncYeomraP2() {
  const scr = $('#scr-battle');
  if (!scr) return;
  const p2 = game?.yeomraP2;
  const active = !!(p2 && !game.over && p2.stage !== 'shatter');
  const isOverdrive = !!(active && p2.stage === 'halmae' && p2.auto);
  scr.classList.toggle('yeomra-p2', active);
  scr.classList.toggle('yeomra-halmae', !!(active && p2.stage === 'halmae'));
  scr.classList.toggle('yeomra-overdrive', isOverdrive);
  $('#yeomra-rule-badge')?.setAttribute('aria-hidden', String(!active));
  const creep = active && p2.stage === 'sal' ? min(1, (p2.burned || 0) / 4) : 0;
  scr.style.setProperty('--saja-creep', creep.toFixed(3));
  syncYeomraEnemyTray();
  if (isOverdrive) {
    overdriveLevel = max(1, overdriveLevel);
    scr.style.setProperty('--y-tremble', `${(3.8 + overdriveLevel * 1.9).toFixed(1)}px`);
  } else {
    overdriveLevel = 0;
    scr.style.setProperty('--y-tremble', '4px');
  }
  const boss = $('#yeomra-boss');
  const baseImgEl = $('#yeomra-boss-base');
  const crack = $('#yeomra-boss-crack');
  if (boss) {
    boss.classList.remove('casting', 'recoil', 'hitting');
    boss.classList.toggle('shattered', !!(p2 && p2.stage === 'shatter'));
    boss.style.transform = '';
  }
  if (crack && (!p2 || p2.stage !== 'shatter')) {
    if (!p2?.auto) {
      crack.style.opacity = '0';
      if (baseImgEl) { baseImgEl.style.opacity = '1'; baseImgEl.style.filter = ''; }
    }
  }
  if (active) {
    const t = $('#toast'); if (t) t.hidden = true;
    const title = $('#yrb-title');
    const desc = $('#yrb-desc');
    if (p2.stage === 'halmae') {
      title.textContent = p2.auto ? '신내림 폭주 · 자동 역살' : '삼신할매의 가호 · 강제 연쇄';
      desc.textContent = p2.auto ? '3고~5고 자동 연쇄로 염라를 격파한다!' : '3고를 외치면 고속 오토 역살로 염라를 격파한다!';
    } else {
      title.textContent = '염라의 심판 · 5고 필수';
      desc.textContent = '매 턴 살(煞)이 손패 1장을 불태운다';
    }
    startAmbientLoop();
  } else {
    scr.classList.remove('halmae-pending', 'halmae-empty-hold');
    stopAmbientLoop();
    setLetterbox(false);
    const box = $('#yc-confirm'); if (box) box.hidden = true;
    clearCine();
    for (const c of gEls) {
      if (!c) continue;
      c.classList.remove('yeomra-blown');
      c.style.transform = '';
      c.style.opacity = '';
    }
  }
}

// ── 구 테이블 5조각 불규칙 붕괴 파편 ──
function buildTableCollapseChunks() {
  const cx = 640, cy = 380;
  const raw = [
    [[0, 0], [560, 0], [cx, cy], [0, 350]],
    [[560, 0], [1280, 0], [1280, 390], [cx, cy]],
    [[0, 350], [cx, cy], [390, 720], [0, 720]],
    [[cx, cy], [1280, 390], [1280, 720], [890, 720]],
    [[cx, cy], [890, 720], [390, 720]],
  ];
  return raw.map((poly, i) => {
    const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
    const my = poly.reduce((s, p) => s + p[1], 0) / poly.length;
    const dx = mx - cx, dy = my - cy;
    const len = hypot(dx, dy) || 1;
    return {
      poly,
      vx: (dx / len) * (240 + seed(i * 7.1) * 210),
      vy: (dy / len) * 140 + 260 + seed(i * 3.7) * 180,
      rot: (dx < 0 ? -1 : 1) * (0.22 + seed(i * 11.3) * 0.28),
      delay: i * 0.035,
    };
  });
}

/** 1막 블록버스터 6비트 전환 (손바닥 정면 내려찍기 · 목재 파쇄음 · 화면깨짐 0%) */
export async function playYeomraP2Enter() {
  hideOverlays();
  hushGranny();
  $('#toast').hidden = true;
  $('#banner').hidden = true;
  vfx.clear();

  const [oldBg, cavernBg, tableDropImg, duelBg, handImg, crackImg, bossImg, cardBack, flameImg, expImg] = await Promise.all([
    loadImg(OLD_BG_IMG), loadImg(CAVERN_BG_IMG), loadImg(TABLE_DROP_IMG), loadImg(DUEL_BG_IMG),
    loadImg(HAND_IMG), loadImg(TABLE_CRACK_IMG), loadImg(BOSS_IMG), loadImg(art('assets/cards/back.png')),
    loadImg(FLAME_SPRITE), loadImg(EXPLOSION_SPRITE),
  ]);
  ambFlameImg = flameImg;

  const c = cineCtx();
  const K = max(0.75, min(1.25, spd()));
  const scr = $('#scr-battle');
  const setQuake = (x, y, rot = 0, sc = 1) => {
    if (!scr) return;
    scr.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
  };

  // ── Beat 1 (0.00 ~ 1.35s): 정적 · 레터박스 · 지진 전조 · "장난은 여기까지다." ──
  try {
  setLetterbox(true);
  audio.holdDuck(0.04, 0.2, true);
  haptic([30, 24, 50], 3);
  audio.yeomraRumble?.();
  audio.gong(3);

  const dur1 = 1350 / K;
  const t1 = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t1) / dur1);
    c.clearRect(0, 0, 1280, 720);

    const dim = c.createRadialGradient(640, 340, 80, 640, 360, 820);
    dim.addColorStop(0, `rgba(18, 3, 5, ${0.32 + u * 0.42})`);
    dim.addColorStop(1, `rgba(4, 1, 3, ${0.76 + u * 0.2})`);
    c.fillStyle = dim;
    c.fillRect(0, 0, 1280, 720);

    if (u > 0.14 && u < 0.78) {
      const gu = sin(unit((u - 0.14) / 0.64) * PI);
      c.save();
      c.translate(640, 148);
      gaze(c, 'mustGo', 220, 220, gu * 0.92);
      c.restore();
    }

    const trem = u * u * 9.0;
    setQuake((seed(now * 0.11) - 0.5) * trem, (seed(now * 0.17 + 5) - 0.5) * trem, 0, 1 + u * 0.018);
    for (let i = 0; i < 28; i++) {
      const dy = (now * 0.42 + i * 43) % 720;
      const dx = seed(i * 13.7) * 1280;
      c.fillStyle = `rgba(218, 190, 156, ${0.26 * u})`;
      c.fillRect(dx, dy, 2, 6 + (i % 3) * 5);
    }

    drawInkCaption(c, '장난은 여기까지다.', {
      y: 586, size: 48, stamp: '閻',
      alpha: unit(u / 0.18) * unit((1 - u) / 0.16),
      scale: 1.09 - ease(unit(u / 0.24)) * 0.09,
    });

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Beat 2 (1.35 ~ 2.00s): 거대 손바닥 정면 강타!! (yeomra_hand_palm.png) ──
  audio.yeomraSkyFall?.();
  const slamDur = 360 / K;
  const tSlam = performance.now();
  while (true) {
    const u = min(1, (performance.now() - tSlam) / slamDur);
    const p = u * u * u;
    c.clearRect(0, 0, 1280, 720);
    c.fillStyle = `rgba(6, 2, 4, ${0.52 + p * 0.28})`;
    c.fillRect(0, 0, 1280, 720);
    if (handImg) {
      const sc = 2.15 - p * 1.08;
      const hw = 640 * sc, hh = 640 * sc;
      c.drawImage(handImg, 640 - hw / 2, -440 + p * 465, hw, hh);
    }
    if (u >= 1) break;
    await waitFrame();
  }

  audio.yeomraSlam?.();
  audio.tableCrack?.();
  drawImpactFrame(c, 640, 388, 'crimson');
  setQuake(18, -14, -1.4, 1.045);
  await sleep(70);
  drawImpactFrame(c, 640, 388, 'gold');
  setQuake(-16, 14, 1.2, 1.04);
  await sleep(55);

  for (const cell of gEls) {
    if (!cell) continue;
    const r = lrect(cell);
    const dx = r.cx - 640, dy = r.cy - 380, len = hypot(dx, dy) || 1;
    const dist = 820 + (cell.dataset.i % 5) * 110;
    const rot = (cell.dataset.i % 2 ? 1 : -1) * (300 + (cell.dataset.i % 7) * 65);
    cell.classList.add('yeomra-blown');
    cell.style.transform = `translate(${Math.round(dx / len * dist)}px, ${Math.round(dy / len * dist)}px) rotate(${rot}deg) scale(.28)`;
    cell.style.opacity = '0';
  }

  const debris = Array.from({ length: 48 }, (_, i) => {
    const ang = seed(i * 4.1) * TAU;
    const spdV = 6 + seed(i * 8.3) * 17;
    return {
      isCard: i < 16,
      x: 640 + (seed(i * 2.9) - 0.5) * 240,
      y: 385 + (seed(i * 6.7) - 0.5) * 150,
      vx: cos(ang) * spdV,
      vy: sin(ang) * spdV - 9.2,
      rot: seed(i) * TAU,
      vrot: (seed(i * 9.1) - 0.5) * 0.4,
      w: i < 16 ? 54 : 16 + seed(i * 3.7) * 26,
      h: i < 16 ? 80 : 5 + seed(i * 5.1) * 9,
      col: i % 3 === 0 ? '#3e2116' : i % 3 === 1 ? '#22110d' : '#572d1c',
    };
  });

  // ── Beat 3 (2.00 ~ 4.15s): 손바닥 갈라짐 여운(0.6초) → 대지진 · 구 테이블 5조각 붕괴 추락 ──
  audio.yeomraQuake?.(3.2);
  const chunks = buildTableCollapseChunks();
  const dur3 = 2150 / K;
  const t3 = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t3) / dur3);
    const collapseU = ease(unit((u - 0.28) / 0.72));
    const handLift = ease(unit((u - 0.22) / 0.34));

    const qAmp = (1 - u * 0.25) * (u < 0.24 ? 28 : 18);
    setQuake(
      (sin(now * 0.095) * 0.65 + (seed(now * 0.21) - 0.5)) * qAmp,
      (cos(now * 0.105) * 0.65 + (seed(now * 0.17 + 3) - 0.5)) * qAmp,
      sin(now * 0.05) * 1.35 * (1 - u * 0.35),
      1.04 - u * 0.02,
    );

    c.clearRect(0, 0, 1280, 720);
    if (cavernBg) {
      c.save();
      c.filter = `brightness(${(0.32 + collapseU * 0.42).toFixed(2)})`;
      c.drawImage(cavernBg, 0, 0, 1280, 720);
      c.restore();
    } else {
      c.fillStyle = '#080305';
      c.fillRect(0, 0, 1280, 720);
    }

    if (oldBg && collapseU < 0.99) {
      for (const ch of chunks) {
        const cu = ease(unit((collapseU - ch.delay) / max(0.2, 1 - ch.delay)));
        if (cu >= 1) continue;
        c.save();
        c.globalAlpha = 1 - cu * cu * 0.85;
        const tx = ch.vx * cu;
        const ty = ch.vy * cu * cu;
        c.translate(640 + tx, 360 + ty);
        c.rotate(ch.rot * cu);
        c.scale(1 - cu * 0.18, 1 - cu * 0.18);
        c.translate(-640, -360);

        c.beginPath();
        ch.poly.forEach(([px, py], idx) => (idx ? c.lineTo(px, py) : c.moveTo(px, py)));
        c.closePath();
        c.save();
        c.clip();
        c.drawImage(oldBg, 0, 0, 1280, 720);
        if (crackImg) {
          c.globalCompositeOperation = 'screen';
          c.globalAlpha = 0.9;
          c.drawImage(crackImg, 0, 0, 1280, 720);
        }
        c.restore();
        c.strokeStyle = '#ff9836';
        c.lineWidth = 4;
        c.stroke();
        c.restore();
      }
    }

    if (u < 0.42) drawExplosionSprite(c, expImg, 640, 388, 560, u / 0.42, 0.95);

    if (handImg && handLift < 1) {
      c.save();
      c.globalAlpha = 1 - handLift;
      c.drawImage(handImg, 320, 25 - handLift * 760, 640, 640);
      c.restore();
    }

    for (const d of debris) {
      d.x += d.vx; d.y += d.vy; d.vy += 0.48; d.rot += d.vrot;
      c.save();
      c.translate(d.x, d.y);
      c.rotate(d.rot);
      if (d.isCard && cardBack) c.drawImage(cardBack, -d.w / 2, -d.h / 2, d.w, d.h);
      else { c.fillStyle = d.col; c.fillRect(-d.w / 2, -d.h / 2, d.w, d.h); }
      c.restore();
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Beat 4 (4.15 ~ 5.60s): 양옆 협곡 지옥불 점화 (여유 템포 · 화면 깨짐 0%!) ──
  audio.yeomraFireErupt?.();
  const dur4 = 1450 / K;
  const t4 = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t4) / dur4);
    const erupt = ease(unit(u / 0.34)) * (1 - unit((u - 0.6) / 0.4) * 0.4);

    const qAmp = 14 * (1 - u * 0.45) + (u < 0.2 ? 10 : 0);
    setQuake(
      (sin(now * 0.09) + (seed(now * 0.19) - 0.5)) * qAmp * 0.65,
      (cos(now * 0.11) + (seed(now * 0.23) - 0.5)) * qAmp * 0.65,
      sin(now * 0.04) * 0.45,
      1.02 - u * 0.015,
    );

    c.clearRect(0, 0, 1280, 720);
    if (cavernBg) c.drawImage(cavernBg, 0, 0, 1280, 720);
    else { c.fillStyle = '#080305'; c.fillRect(0, 0, 1280, 720); }

    drawPixelChasmFire(c, flameImg, now / 1000, 0.5 + erupt * 0.72, { erupt: erupt * 0.85 });
    if (u < 0.52) {
      const eu = u / 0.52;
      drawExplosionSprite(c, expImg, 120, 560, 320, eu, 0.85);
      drawExplosionSprite(c, expImg, 1160, 560, 320, eu, 0.85);
    }
    if (u < 0.28) {
      c.fillStyle = `rgba(255, 132, 42, ${sin((u / 0.28) * PI) * 0.28})`;
      c.fillRect(0, 0, 1280, 720);
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Beat 5 (5.60 ~ 7.28s): 새 2.5D 철갑 테이블 하늘 수직 강하 & 안착 여운!! ──
  const dropImpactAt = 0.34;
  const dur5 = 1680 / K;
  audio.yeomraTableDrop?.((dur5 * dropImpactAt) / 1000);
  const t5 = performance.now();
  let tableHitDone = false;

  while (true) {
    const now = performance.now();
    const u = min(1, (now - t5) / dur5);
    c.clearRect(0, 0, 1280, 720);

    if (u < dropImpactAt) {
      if (cavernBg) c.drawImage(cavernBg, 0, 0, 1280, 720);
    } else {
      if (duelBg) c.drawImage(duelBg, 0, 0, 1280, 720);
    }
    drawPixelChasmFire(c, flameImg, now / 1000, 0.92, { erupt: u < dropImpactAt ? 0.35 : max(0, 0.45 - (u - dropImpactAt) * 0.7) });

    if (u < dropImpactAt) {
      const fu = u / dropImpactAt;
      const fall = fu * fu * fu;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let s = 0; s < 14; s++) {
        const sx = 200 + seed(s * 9.3) * 880;
        const sy = ((now * 2.4 + s * 91) % 720) - 180;
        c.strokeStyle = `rgba(255, 198, 124, ${0.14 + fall * 0.24})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx, sy + 130 + fall * 110);
        c.stroke();
      }
      c.restore();

      if (tableDropImg) {
        const dropY = -720 * (1 - fall);
        const dropSc = 0.88 + fall * 0.12;
        c.save();
        c.translate(640, 360 + dropY);
        c.scale(dropSc, dropSc);
        c.drawImage(tableDropImg, -640, -360, 1280, 720);
        c.restore();
      }
      setQuake((seed(now * 0.13) - 0.5) * 6, (seed(now * 0.19) - 0.5) * 6, 0, 1);
    } else {
      if (!tableHitDone) {
        tableHitDone = true;
        drawImpactFrame(c, 640, 520, 'crimson');
        setQuake(0, 26, 0, 1.045);
        await sleep(75);
      }

      const lu = (u - dropImpactAt) / (1 - dropImpactAt);
      const bounceY = lu < 0.26 ? sin((lu / 0.26) * PI) * -14 : 0;
      const jolt = max(0, 1 - lu * 1.45) * 24;
      setQuake(
        (seed(now * 0.23) - 0.5) * jolt,
        bounceY + (seed(now * 0.29 + 7) - 0.5) * jolt,
        sin(now * 0.08) * (jolt * 0.045),
        1 + max(0, 1 - lu * 2.2) * 0.03,
      );

      if (lu < 0.68) {
        const ru = lu / 0.68;
        drawExplosionSprite(c, expImg, 210, 560, 340, ru, 0.85);
        drawExplosionSprite(c, expImg, 640, 620, 400, ru, 0.72);
        drawExplosionSprite(c, expImg, 1070, 560, 340, ru, 0.85);
      }
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Beat 6 (7.28 ~ 10.08s): 어둠 속 황금 눈빛 → 테이블 나무 턱 뒤에서 자연 상승 → 두 주먹 쿵! → 타이틀 + 등장 대사 → 0.0px 무이음 전환 ──
  ptrTargetX = 0; ptrTargetY = 0; ptrCurX = 0; ptrCurY = 0;
  scr?.classList.add('yeomra-entering');
  syncYeomraP2();
  resetFloor();
  renderBattle();
  audio.holdDuck(1, 0.35);
  audio.heat?.(0);
  audio.heartbeat?.(0);
  audio.bgm('boss_yeomra');
  audio.yeomraBossReveal?.();

  const dur6 = 2050 / K;
  const t6 = performance.now();
  let fistSlamDone = false;
  let domShown = false;
  const BW = 576, BH = 324, BX = (1280 - BW) / 2, BY_FINAL = 26, RAIL_CLIP_Y = 350;

  while (true) {
    const now = performance.now();
    const u = min(1, (now - t6) / dur6);

    c.clearRect(0, 0, 1280, 720);

    // 0.00 ~ 0.56: 어둠(황금 눈빛) → 테이블 뒤에서 솟아오름 → 0.56에 두 주먹 나무 턱 쿵!
    if (u < 0.56) {
      const darkA = u < 0.22 ? 0.72 : 0.72 * (1 - ease(unit((u - 0.22) / 0.34)));
      if (darkA > 0.01) {
        const veil = c.createLinearGradient(0, 0, 0, 380);
        veil.addColorStop(0, `rgba(4, 1, 3, ${darkA})`);
        veil.addColorStop(0.75, `rgba(8, 2, 4, ${darkA * 0.8})`);
        veil.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = veil;
        c.fillRect(0, 0, 1280, 380);
      }

      if (bossImg && u >= 0.20) {
        const riseU = ease(unit((u - 0.20) / 0.36));
        const by = BY_FINAL + (1 - riseU) * 116;
        c.save();
        c.beginPath();
        c.rect(0, 0, 1280, RAIL_CLIP_Y);
        c.clip();
        c.globalAlpha = unit((u - 0.20) / 0.14);
        c.filter = `brightness(${(0.22 + riseU * 0.78).toFixed(2)}) contrast(1.06)`;
        c.drawImage(bossImg, BX, by, BW, BH);
        c.restore();
      }

      const riseU = u >= 0.20 ? ease(unit((u - 0.20) / 0.36)) : 0;
      const eyeY = 131 + (1 - riseU) * 116;
      const eyeA = u < 0.20 ? unit(u / 0.14) * 0.88 : (1 - riseU * 0.35) * 0.85;
      c.save();
      c.globalCompositeOperation = 'lighter';
      glow(c, 619, eyeY, 34, '#ffaa36', eyeA, 0.72);
      glow(c, 661, eyeY, 34, '#ffaa36', eyeA, 0.72);
      c.restore();
    } else {
      // 0.56 정각: 두 주먹 나무 턱에 쿵! + 즉시 DOM #yeomra-boss 표출 (0.0px 무이음 핸드오프!)
      if (!fistSlamDone) {
        fistSlamDone = true;
        audio.slap?.(1);
        audio.yeomraSlam?.();
      }
      if (!domShown) {
        domShown = true;
        scr?.classList.remove('yeomra-entering');
      }

      const slamU = unit((u - 0.56) / 0.18);
      const fistJolt = slamU < 1 ? (1 - slamU) * 12 : 0;
      setQuake(0, fistJolt ? (seed(now * 0.2) - 0.5) * fistJolt : 0, 0, 1);

      if (slamU < 1) {
        drawExplosionSprite(c, expImg, 516, 342, 160, slamU, 0.65);
        drawExplosionSprite(c, expImg, 764, 342, 160, slamU, 0.65);
      }

      // 0.57 ~ 1.00: 보스 전면 타이틀 '염 라 대 왕'
      drawBossTitleCard(c, '염 라 대 왕', '지옥의 일대일  ·  오 고 필 수', unit((u - 0.57) / 0.43));
    }

    if (u >= 1) break;
    await waitFrame();
  }

  scr?.classList.remove('yeomra-entering');
  if (scr) scr.style.transform = '';
  clearCine();

  // ── Beat 6D: 염라대왕 정식 등장 대사 + [확인] 클릭/엔터 후 2페이즈 시작! ──
  await waitYeomraConfirm({
    text: '잡것들은 치웠다. 이제 둘이서 끝장을 보지.',
    sub: '염라대왕 일대일 · 5고 필수 · 매 턴 살(煞)이 손패 1장을 불태운다',
    stamp: '閻',
    btnLabel: '확인',
  });
  } finally {
    scr?.classList.remove('yeomra-entering');
    if (scr) scr.style.transform = '';
    clearCine();
    setLetterbox(false);
    audio.holdDuck(1, 0.35);
    audio.heartbeat?.(0);
  }
}

/**
 * 2막: 염라의 살(煞) — 중앙 콤팩트 슬래시 컷신(적당한 크기) + 1인칭 정면 피격 연출(내가 맞는 느낌) + 손패 1장 제자리 소각!
 * (마지막 0장 살일 때는 멘트 0%로 비워 1.5초 멍때림으로 자연스럽게 이어간다!)
 */
const SAL_TAUNTS = [
  '네 패 한 장을 불태워주마… 살(煞)!',
  '버틸 수 있겠느냐. 살(煞)!',
  '점점 손이 비어가는구나…',
];

export async function playYeomraSal(e) {
  const boss = $('#yeomra-boss');
  const scr = $('#scr-battle');
  const cards = e.cards || [];
  if (!cards.length) return;
  const toastEl = $('#toast');
  if (toastEl) toastEl.hidden = true;

  const [salCutIn, flameImg, expImg, cometRed, soulImg] = await Promise.all([
    loadImg(SAL_CUTIN_IMG), loadImg(FLAME_SPRITE), loadImg(EXPLOSION_SPRITE),
    loadImg(COMET_RED), loadImg(SOUL_SPRITE),
  ]);

  const card = cards[0];
  let node = $(`#hand .card[data-uid="${card.uid}"]`);
  if (!node) {
    const allHand = $$('#hand .card');
    node = allHand.length ? allHand[allHand.length - 1] : null;
  }
  const extraNodes = cards.slice(1).map((x) => $(`#hand .card[data-uid="${x.uid}"]`)).filter(Boolean);
  const rect = node ? lrect(node) : { cx: 820, cy: 632, w: 82, h: 123 };
  const im = await loadImg(cardImg(card));

  const c = cineCtx();
  const K = max(0.7, min(1.3, spd()));
  const isFinalEmpty = e.left === 0;
  const taunt = isFinalEmpty ? '' : SAL_TAUNTS[(max(1, e.turn || 1) - 1) % SAL_TAUNTS.length];

  boss?.classList.add('casting');
  audio.salCutIn?.();

  // ── 1) 0.00 ~ 0.92s: 중앙 콤팩트 가로 슬래시 컷신 (멘트가 충분히 읽히도록 여유 유지!) ──
  const cutDur = 920 / K;
  const tCut = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - tCut) / cutDur);
    const openU = ease(unit(u / 0.16));
    const closeU = u > 0.86 ? 1 - ease((u - 0.86) / 0.14) : 1;
    const bandH = 184 * openU * closeU;
    const bandCY = 306;

    c.clearRect(0, 0, 1280, 720);

    // 얕은 배경 집중 음영 (화면 전체를 가리지 않음)
    c.fillStyle = `rgba(6, 1, 3, ${(0.34 * openU * closeU).toFixed(3)})`;
    c.fillRect(0, 0, 1280, 720);

    if (bandH > 4) {
      c.save();
      c.translate(640, bandCY);
      c.rotate(-0.025);
      c.beginPath();
      c.rect(-680, -bandH / 2, 1360, bandH);
      c.clip();

      // 컷신 띠 내부 짙은 지옥 붉은 배경 + 속도선
      const bgG = c.createLinearGradient(-500, 0, 500, 0);
      bgG.addColorStop(0, 'rgba(14, 3, 5, .92)');
      bgG.addColorStop(0.32, 'rgba(58, 10, 12, .96)');
      bgG.addColorStop(0.5, 'rgba(92, 18, 14, .98)');
      bgG.addColorStop(0.68, 'rgba(58, 10, 12, .96)');
      bgG.addColorStop(1, 'rgba(14, 3, 5, .92)');
      c.fillStyle = bgG;
      c.fillRect(-680, -bandH / 2, 1360, bandH);

      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const ly = (seed(i * 11.3) - 0.5) * 168;
        const lx = (((now * 1.9 + i * 190) % 1500) - 750);
        c.fillStyle = `rgba(255, 138, 62, ${(0.22 * closeU).toFixed(3)})`;
        c.fillRect(lx, ly, 160 + (i % 3) * 90, 2);
      }
      c.restore();

      // 정품 염라 살 컷신 중앙 적정 크기(폭 390px) 배치
      if (salCutIn) {
        const sc = 0.94 + u * 0.08;
        const iw = 390 * sc, ih = 220 * sc;
        c.drawImage(salCutIn, -iw / 2 + (1 - openU) * 40, -ih / 2 + 6, iw, ih);
      }
      drawSoulSprite(c, soulImg, -195, -18, 72, now / 1000, 0.3, 0.78 * closeU);
      drawSoulSprite(c, soulImg, 195, 16, 72, now / 1000, 2.1, 0.78 * closeU);
      c.restore();

      // 컷신 상·하단 붉은 금박 경계선
      c.save();
      c.translate(640, bandCY);
      c.rotate(-0.025);
      c.fillStyle = `rgba(242, 178, 76, ${(0.92 * closeU).toFixed(3)})`;
      c.fillRect(-680, -bandH / 2 - 2, 1360, 3);
      c.fillRect(-680, bandH / 2 - 1, 1360, 3);
      c.restore();
    }

    if (taunt) {
      drawInkCaption(c, taunt, {
        y: 446, size: 34, color: '#ffddb8', glowHue: '#c82014', stamp: '煞',
        alpha: unit(u / 0.14),
      });
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── 2) 0.92 ~ 1.18s: 염라 손끝에서 카메라 정면(나)과 손패로 쇄도하는 1인칭 살(煞) 창! (대사 잔상 유지) ──
  const sx = 640, sy = 250;
  const tx = rect.cx, ty = rect.cy;
  const ang = atan2(ty - sy, tx - sx);

  const flyDur = 260 / K;
  const tFly = performance.now();
  while (true) {
    const u = min(1, (performance.now() - tFly) / flyDur);
    const p = u * u;
    c.clearRect(0, 0, 1280, 720);

    // 1인칭으로 다가오며 커지는 주술 화염창
    const x = sx + (tx - sx) * p;
    const y = sy + (ty - sy) * p;
    const scaleBoost = 0.75 + p * 1.35;
    drawCometSprite(c, cometRed, x, y, ang, 310 * scaleBoost, 104 * scaleBoost, 0.98);
    // 카메라 정면으로도 번지는 위협 화광 (캐시 스프라이트 glow() — 풀스크린 fillRect 제거)
    glow(c, x, y, 220 * scaleBoost, '#cd2010', 0.34 * p);
    glow(c, x, y, 95 * scaleBoost, '#ffc678', 0.32 * p);
    if (taunt) {
      drawInkCaption(c, taunt, {
        y: 446, size: 34, color: '#ffddb8', glowHue: '#c82014', stamp: '煞',
        alpha: max(0, 1 - u * 1.15),
      });
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── 3) 0.68 ~ 1.28s: 1인칭 직격 피격("내가 맞았다!") + 붉은 외곽 고통 비네트 + 손패 제자리 소각! ──
  if (node) node.style.visibility = 'hidden';
  for (const en of extraNodes) en.style.visibility = 'hidden';
  if (isFinalEmpty) {
    for (const rem of $$('#hand .card')) rem.style.visibility = 'hidden';
  }
  audio.salBurn?.();
  audio.hurt?.();
  pulseHurtScreen(1.32);
  shake(true);

  // 짧은 1인칭 피격 충격 프레임(붉은 사선 일섬 + 강한 화면 반동)
  if (scr) scr.style.transform = 'translate(-14px, 12px) rotate(-1.6deg) scale(1.045)';
  c.clearRect(0, 0, 1280, 720);
  c.save();
  c.fillStyle = 'rgba(180, 18, 14, .34)';
  c.fillRect(0, 0, 1280, 720);
  c.strokeStyle = 'rgba(255, 226, 178, .88)';
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(tx - 240, ty - 190);
  c.lineTo(tx + 240, ty + 190);
  c.stroke();
  c.restore();
  await sleep(55);

  const ashes = Array.from({ length: 24 }, (_, k) => ({
    x: tx + (seed(k * 7 + tx) - 0.5) * 68,
    y: ty + (seed(k * 13 + tx) - 0.5) * 90,
    vx: (seed(k * 3.1) - 0.5) * 5.8,
    vy: -2.8 - seed(k * 9.7) * 5.4,
    sz: 3 + (k % 3) * 2,
    hot: k % 2 === 0,
  }));

  const burnDur = 580 / K;
  const tBurn = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - tBurn) / burnDur);
    c.clearRect(0, 0, 1280, 720);

    // 1인칭 강한 피격 카메라 반동 + 기울어짐 복원
    if (u < 0.52 && scr) {
      const k = 1 - u / 0.52;
      const amp = k * k * 22;
      const tilt = sin(u * PI * 3.5) * k * 1.4;
      const sc = 1 + k * k * 0.036;
      scr.style.transform = `translate(${((seed(now * 0.21) - 0.5) * amp).toFixed(1)}px, ${((seed(now * 0.27) - 0.5) * amp).toFixed(1)}px) rotate(${tilt.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
    } else if (scr) {
      scr.style.transform = '';
    }

    // 1인칭 피격 외곽 붉은 고통 비네트 (화면 사방 가장자리로 피격감 전달)
    const hurtA = max(0, (1 - u * 1.15) * 0.68);
    if (hurtA > 0.01) {
      const vg = c.createRadialGradient(640, 360, 260, 640, 360, 760);
      vg.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vg.addColorStop(0.62, `rgba(145, 14, 12, ${(hurtA * 0.42).toFixed(3)})`);
      vg.addColorStop(1, `rgba(185, 16, 12, ${hurtA.toFixed(3)})`);
      c.fillStyle = vg;
      c.fillRect(0, 0, 1280, 720);
    }

    // 손패 원래 위치(tx, ty)에서 그대로 두 동강 찢어져 불타 날아감!
    const rip = ease(u);
    const cw = rect.w || 82, ch = rect.h || 123;
    if (im && rip < 0.96) {
      for (const side of [-1, 1]) {
        c.save();
        c.globalAlpha = 1 - rip * rip;
        c.translate(tx + side * rip * 58, ty - rip * 46 + rip * rip * 72);
        c.rotate(side * rip * 0.58);
        c.beginPath();
        if (side < 0) c.rect(-cw / 2 - 2, -ch / 2 - 2, cw / 2 + 2, ch + 4);
        else c.rect(0, -ch / 2 - 2, cw / 2 + 2, ch + 4);
        c.clip();
        c.filter = `brightness(${(1.2 - rip * 0.75).toFixed(2)}) sepia(.8) saturate(3.2) hue-rotate(-22deg)`;
        c.drawImage(im, -cw / 2, -ch / 2, cw, ch);
        c.restore();
      }
    }

    if (u < 0.8) drawFlameUnit(c, flameImg, tx, ty + ch * 0.4, cw * 1.5, ch * 1.6, now / 1000, 0.8, (1 - u) * 0.94);
    if (u < 0.62) drawExplosionSprite(c, expImg, tx, ty, 220, u / 0.62, 0.95);

    for (const a of ashes) {
      a.x += a.vx; a.y += a.vy;
      c.save();
      c.globalAlpha = (1 - u) * 0.92;
      c.fillStyle = a.hot ? '#ff7c2e' : '#1b1114';
      c.fillRect(Math.round(a.x), Math.round(a.y), a.sz, a.sz);
      c.restore();
    }

    if (u >= 1) break;
    await waitFrame();
  }

  if (scr) scr.style.transform = '';
  clearCine();
  boss?.classList.remove('casting');
  if (isFinalEmpty) {
    scr?.classList.add('halmae-empty-hold');
    $('#hand').innerHTML = '';
  } else {
    if (node) node.remove();
    for (const en of extraNodes) en.remove();
    syncHand();
  }
  renderHud();
}

/** 4막: 삼신할매 구원 이후 염라의 살(煞)을 황금 실타래 결계로 튕겨 막음 */
export async function playYeomraSalBlocked() {
  const boss = $('#yeomra-boss');
  const ward = $('#halmae-ward-arc');
  const [expImg, soulImg] = await Promise.all([loadImg(EXPLOSION_SPRITE), loadImg(SOUL_SPRITE)]);
  const c = cineCtx();
  const K = max(0.5, spd());

  boss?.classList.add('casting');
  ward?.classList.add('flash');
  if (ward && !meta.settings.lowSpec && !isReducedMotion()) {
    ward.classList.remove('ward-pulse');
    void ward.offsetWidth;
    ward.classList.add('ward-pulse');
    setTimeout(() => ward.classList.remove('ward-pulse'), 240);
  }
  audio.halmaeBarrier?.();

  const dur = 420 / K;
  const t0 = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t0) / dur);
    c.clearRect(0, 0, 1280, 720);
    const fade = sin(u * PI);
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = `rgba(255, 224, 132, ${fade * 0.92})`;
    c.lineWidth = 3 + fade * 3;
    c.beginPath();
    c.moveTo(240, 588);
    c.quadraticCurveTo(640, 506 - u * 14, 1040, 588);
    c.stroke();
    glow(c, 640, 540, 170 * ease(u), '#ffcf68', fade * 0.78, 0.45);
    c.restore();
    drawExplosionSprite(c, expImg, 640, 536, 200, u, 0.7);
    drawSoulSprite(c, soulImg, 640, 536, 110, now / 1000, 0.5, fade * 0.72);
    if (u >= 1) break;
    await waitFrame();
  }
  clearCine();
  boss?.classList.remove('casting');
  ward?.classList.remove('flash');
}

/**
 * 3막:
 * ① 완전 빈 손패 상태로 1.5초간 텍스트·레터박스 없이 고요히 멍때리게 둠 →
 * ② 염라 클로즈업 돌진 "이젠 네 차례다." + 흑홍 화염창 직격 →
 * ③ 양옆에서 황금 실타래 참격 X자 절단! 염라 넉백 →
 * ④ 삼신할매 정식 강림 연출(신성한 여명빛·휘날리는 황금 실타래·카메라 줌인·"어림없다"·"내 패를 쓰거라") →
 * ⑤ 황금 실타래를 타고 보너스패 8장이 손패로 강림!
 */
export async function playHalmaeRescue() {
  hideOverlays();
  hushGranny();
  const toastEl = $('#toast');
  if (toastEl) toastEl.hidden = true;

  const [halmaeImg, salImg, cometRed, cometGold, expImg, flameImg, soulImg] = await Promise.all([
    loadImg(HALMAE_IMG), loadImg(SAL_CUTIN_IMG), loadImg(COMET_RED),
    loadImg(COMET_GOLD), loadImg(EXPLOSION_SPRITE), loadImg(FLAME_SPRITE), loadImg(SOUL_SPRITE),
  ]);
  const boss = $('#yeomra-boss');
  const scr = $('#scr-battle');
  const c = cineCtx();
  const K = max(0.5, spd());

  // ── ① 1.5초 완전 무텍스트·무레터박스 빈 손패 멍때림! (유저가 진짜 어떡하지? 하고 빈 손을 보게 둠) ──
  $('#hand').innerHTML = '';
  try {
  clearCine();
  setLetterbox(false);
  audio.holdDuck(0.06, 0.25, true);
  haptic([24, 24, 42], 2);
  audio.heartbeat?.(64);
  await sleep(1500 / max(0.8, min(1.5, K)));
  audio.heartbeat?.(0);

  // ── ② 염라 최후 일격 컷신 ("이젠 네 차례다.") — 흑홍 화염창이 정면 돌진! (+0.5초 긴장 여운 후 삼신할매 난입!) ──
  setLetterbox(true);
  boss?.classList.add('casting');
  audio.salCutIn?.();
  audio.gong(2);

  const strikeDur = 1750 / max(0.8, min(1.25, K));
  const tS = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - tS) / strikeDur);
    const fly = ease(unit((u - 0.56) / 0.44));
    c.clearRect(0, 0, 1280, 720);
    c.fillStyle = `rgba(10, 2, 4, ${0.64 + fly * 0.28})`;
    c.fillRect(0, 0, 1280, 720);

    if (salImg) {
      const sc = 0.90 + u * 0.22;
      const sw = 1040 * sc, sh = 585 * sc;
      c.save();
      c.globalAlpha = 1 - fly * 0.34;
      c.drawImage(salImg, 640 - sw / 2, 360 - sh / 2 + 12, sw, sh);
      c.restore();
    }

    if (fly > 0) {
      const y = 170 + fly * 380;
      drawCometSprite(c, cometRed, 640, y, PI / 2, 440 + fly * 300, 150 + fly * 140, 0.98);
      drawFlameUnit(c, flameImg, 640, y + 90, 200 + fly * 190, 240 + fly * 210, now / 1000, 1.2, 0.88);
    }

    drawInkCaption(c, '이젠 네 차례다.', { y: 586, size: 48, stamp: '閻', alpha: unit(u / 0.14) * (1 - unit((u - 0.84) / 0.16)) });
    if (u >= 1) break;
    await waitFrame();
  }

  // ── ③ 양옆 황금 실타래 X자 참격 절단!! 염라 넉백 + 2프레임 황금 일섬! (폭죽/잭팟음 없음!) ──
  audio.threadSlice?.();
  audio.gong(2);
  drawImpactFrame(c, 640, 420, 'gold');
  if (scr) scr.style.transform = 'translate(0px, -12px) scale(1.03)';
  await sleep(70);
  drawImpactFrame(c, 640, 420, 'crimson');
  if (scr) scr.style.transform = 'translate(0px, 8px) scale(1.015)';
  await sleep(45);
  if (scr) scr.style.transform = '';

  boss?.classList.remove('casting');
  boss?.classList.add('recoil');
  shake(true);

  // ── ④ 삼신할매 정식 강림 연출 (신성한 황금 여명 + 다중 황금 실타래 결계 + 카메라 줌인!) ──
  const halmaeDur = 3200 / K;
  const tH = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - tH) / halmaeDur);
    c.clearRect(0, 0, 1280, 720);

    const fadeEnd = unit((1 - u) / 0.15);
    const bg = c.createRadialGradient(640, 380, 50, 640, 380, 780);
    bg.addColorStop(0, `rgba(92, 64, 24, ${0.86 * fadeEnd})`);
    bg.addColorStop(0.55, `rgba(28, 18, 8, ${0.90 * fadeEnd})`);
    bg.addColorStop(1, `rgba(8, 5, 4, ${0.94 * fadeEnd})`);
    c.fillStyle = bg;
    c.fillRect(0, 0, 1280, 720);

    // 등 뒤 신성한 여명 빛줄기 + 영혼 불꽃
    c.save();
    c.globalCompositeOperation = 'lighter';
    rays(c, 640, 380, 640, '#ffe08a', now / 1200, 0.52 * fadeEnd, 40);
    glow(c, 640, 390, 340, '#ffcf64', 0.42 * fadeEnd, 0.72);
    c.restore();

    // 초반 0.30: 양옆에서 X자로 교차한 황금 실타래 참격이 염라의 불길을 폭발 소멸!
    if (u < 0.32) {
      const su = u / 0.32;
      drawExplosionSprite(c, expImg, 640, 420, 480, su, 0.96);
      drawCometSprite(c, cometGold, 160 + su * 1000, 460 - su * 120, -0.12, 740, 130, 1 - su);
      drawCometSprite(c, cometGold, 1120 - su * 1000, 460 - su * 120, PI + 0.12, 740, 130, 1 - su);
    }

    // 떠다니는 황금 신령 불씨(soul)
    for (let s = 0; s < 6; s++) {
      const ang = now / 900 + (s / 6) * TAU;
      const sx = 640 + cos(ang) * (280 + sin(now / 500 + s) * 40);
      const sy = 360 + sin(ang) * 140;
      drawSoulSprite(c, soulImg, sx, sy, 88, now / 1000, s, 0.58 * fadeEnd);
    }

    // 삼신할매 정식 강림 (위엄 있는 카메라 줌인 + 하단 여명 림라이트)
    const enterU = ease(unit(u / 0.22));
    if (halmaeImg) {
      c.save();
      c.globalAlpha = min(enterU, fadeEnd);
      const sc = 0.90 + enterU * 0.08 + u * 0.05;
      const hw = 720 * sc, hh = 540 * sc;
      c.shadowColor = 'rgba(255, 212, 110, .65)';
      c.shadowBlur = 28;
      c.drawImage(halmaeImg, 640 - hw / 2 - 14, 672 - hh + (1 - enterU) * 58, hw, hh);
      c.restore();
    }

    // 삼신할매 손끝에서 화면 전체로 휘날리는 살아있는 황금 명주실
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = fadeEnd * 0.78;
    for (let s = 0; s < 7; s++) {
      c.strokeStyle = s % 2 ? '#fff2c4' : '#f2be52';
      c.lineWidth = 1.6 + (s % 3) * 0.7;
      c.beginPath();
      for (let x = 0; x <= 1280; x += 32) {
        const y = 430 + sin(x * 0.007 + now / 280 + s * 0.95) * (28 + s * 7) + (s - 3) * 18;
        if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
    c.restore();

    // 2단계 위엄 대사
    if (u < 0.54) {
      drawInkCaption(c, '어림없다. 내 손주 앞을 가로막지 마라.', {
        y: 590, size: 42, color: '#fff2cc', glowHue: '#d49a2a', stamp: '産',
        alpha: unit(u / 0.12) * unit((0.54 - u) / 0.12),
      });
    } else {
      drawInkCaption(c, '내 패를 쓰거라.', {
        y: 590, size: 54, color: '#fff6d8', glowHue: '#e2a630', stamp: '産',
        alpha: unit((u - 0.54) / 0.12) * fadeEnd,
        sub: '삼신할매의 분열 보너스패 8장이 손에 깃든다',
      });
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── ⑤ 황금 실타래를 타고 보너스패 8장 강림! ──
  clearCine();
  setLetterbox(false);
  boss?.classList.remove('recoil');
  scr?.classList.remove('halmae-pending', 'halmae-empty-hold');
  syncYeomraP2();
  syncFloor();
  syncHand();
  renderHud();
  renderScore();
  audio.holdDuck(1, 0.35);

  const handCards = $$('#hand .card');
  handCards.forEach((n, i) => {
    n.animate([
      { transform: 'translateY(-130px) scale(1.24)', opacity: 0, filter: 'brightness(2) drop-shadow(0 0 18px #ffd872)' },
      { transform: 'translateY(0) scale(1)', opacity: 1, filter: 'none' },
    ], { duration: max(150, 320 / K), delay: Math.round((i * 55) / K), fill: 'both', easing: 'cubic-bezier(.2, 1.3, .4, 1)' });
    setTimeout(() => audio.tack?.(4 + i), Math.round((i * 55) / K));
  });
  await nap(720);

  // ── ⑥ 삼신할매 패 개방 안내 + [확인] 클릭/엔터 후 반격 시작! ──
  await waitYeomraConfirm({
    text: '이제 삼신할매의 패를 쓸 수 있다!',
    sub: '분열 보너스패 강제 연쇄 개방 · 3고를 외치면 고속 오토 역살로 염라를 격파한다',
    stamp: '産',
    btnLabel: '확인',
    theme: 'gold',
  });
  } finally {
    boss?.classList.remove('casting', 'recoil');
    scr?.classList.remove('halmae-pending', 'halmae-empty-hold');
    if (scr) scr.style.transform = '';
    clearCine();
    setLetterbox(false);
    audio.holdDuck(1, 0.35);
    audio.heartbeat?.(0);
  }
}

/**
 * 3고 이후 고속 오토플레이 중, 실제 패 연쇄가 터질 때마다 반대로 염라에게 꽂는 주술·흑마술·업화 역살(逆煞) 1타!
 * (화투패 던지기 0% · 라이브 보드 위에서 0.52초 만에 화끈하게 타격하고 바로 다음 오토 패로 연결!)
 */
export async function playCounterSalStrike({ power = 1, crack = 0.35, say = '' } = {}) {
  const boss = $('#yeomra-boss');
  const crackImgEl = $('#yeomra-boss-crack');
  const scr = $('#scr-battle');
  const [flameImg, expImg, soulImg, cometRed, cometGold] = await Promise.all([
    loadImg(FLAME_SPRITE), loadImg(EXPLOSION_SPRITE), loadImg(SOUL_SPRITE),
    loadImg(COMET_RED), loadImg(COMET_GOLD),
  ]);
  const c = cineCtx();
  const K = max(0.7, spd());

  audio.counterSal?.(power + 1);
  const bolts = Array.from({ length: 2 + power }, (_, k) => {
    const side = k - (1 + power) / 2;
    return {
      sx: 640 + side * 165, sy: 620,
      cx: 640 + side * 240, cy: 380,
      tx: 640 + (seed(power * 31 + k * 13) - 0.5) * 210,
      ty: 192 + (seed(power * 17 + k * 7) - 0.5) * 90,
      gold: k % 2 === 0,
    };
  });

  const dur = 680 / max(1, K * 0.68);
  const t0 = performance.now();
  let hitDone = false;

  while (true) {
    const now = performance.now();
    const u = min(1, (now - t0) / dur);
    c.clearRect(0, 0, 1280, 720);

    // 0 ~ 0.36: 테이블에서 주술 화염탄이 염라를 향해 쇄도!
    if (u < 0.42) {
      const bu = ease(min(1, u / 0.36));
      const inv = 1 - bu;
      for (const b of bolts) {
        const x = inv * inv * b.sx + 2 * inv * bu * b.cx + bu * bu * b.tx;
        const y = inv * inv * b.sy + 2 * inv * bu * b.cy + bu * bu * b.ty;
        const dx = 2 * inv * (b.cx - b.sx) + 2 * bu * (b.tx - b.cx);
        const dy = 2 * inv * (b.cy - b.sy) + 2 * bu * (b.ty - b.cy);
        drawCometSprite(c, b.gold ? cometGold : cometRed, x, y, atan2(dy, dx), 350, 104, 0.95);
        drawSoulSprite(c, soulImg, x, y, 88, now / 1000, b.sx, 0.82);
      }
    }

    if (u >= 0.32 && !hitDone) {
      hitDone = true;
      const quiet = !!(meta.settings.lowSpec || isReducedMotion());
      if (quiet) haptic(14, 1);
      else haptic(power >= 2 ? [24, 18, 40] : [14, 16], power >= 2 ? 2 : 1);
      if (!quiet) {
        for (const sj of $$('.ym-saja')) {
          sj.classList.remove('saja-recoil');
          void sj.offsetWidth;
          sj.classList.add('saja-recoil');
          setTimeout(() => sj.classList.remove('saja-recoil'), 200);
        }
        const ward = $('#halmae-ward-arc');
        if (ward) {
          ward.classList.remove('ward-pulse');
          void ward.offsetWidth;
          ward.classList.add('ward-pulse');
          setTimeout(() => ward.classList.remove('ward-pulse'), 240);
        }
      }
      shake(power >= 2);
      // 3고 오토 폭주 전조 단계 상승: 부들부들 떨림 폭 확대 + 저음 지진 웅웅거림!
      overdriveLevel = min(3.4, max(1.2, overdriveLevel + 0.72));
      if (scr) {
        scr.classList.add('yeomra-overdrive');
        scr.style.setProperty('--y-tremble', `${(3.8 + overdriveLevel * 1.9).toFixed(1)}px`);
      }
      if (power >= 2) audio.yeomraRumble?.();
      if (boss) {
        boss.classList.add('hitting');
        boss.style.transform = `translateX(calc(-50% + ${(power % 2 ? 14 : -14)}px)) translateY(-10px) scale(1.04)`;
      }
      const baseImgEl = $('#yeomra-boss-base');
      if (crack >= 0.45 && crackImgEl) {
        if (baseImgEl) baseImgEl.style.opacity = '0';
        crackImgEl.style.opacity = '1';
        crackImgEl.style.filter = `brightness(${(1.12 + power * 0.08).toFixed(2)}) drop-shadow(0 0 ${14 + power * 6}px rgba(255, 196, 82, .92))`;
      } else if (baseImgEl) {
        baseImgEl.style.opacity = '1';
        if (crackImgEl) crackImgEl.style.opacity = '0';
        baseImgEl.style.filter = `brightness(1.22) saturate(1.18) drop-shadow(0 0 18px rgba(255, 168, 56, .88))`;
      }
    }

    if (u >= 0.32) {
      const hu = (u - 0.32) / 0.68;
      if (scr) {
        const amp = max(0, 1 - hu * 1.9) * (10 + power * 4);
        scr.style.transform = amp > 0.4
          ? `translate(${((seed(now * 0.21) - 0.5) * amp).toFixed(1)}px, ${((seed(now * 0.29) - 0.5) * amp).toFixed(1)}px)`
          : '';
      }
      drawFlameUnit(c, flameImg, 640, 395, 260 + power * 45, 340 + power * 45, now / 1000, 0.5, (1 - hu * 0.6) * 0.9);
      if (hu < 0.7) {
        drawExplosionSprite(c, expImg, 640, 196, 360 + power * 55, hu / 0.7, 0.94);
        if (power >= 2) {
          drawExplosionSprite(c, expImg, 500, 220, 260, hu / 0.7, 0.82);
          drawExplosionSprite(c, expImg, 780, 220, 260, hu / 0.7, 0.82);
        }
      }
      if (say) {
        drawInkCaption(c, say, { y: 404, size: 34, stamp: '閻', alpha: sin(hu * PI) * 0.95 });
      }
    }

    if (u >= 1) break;
    await waitFrame();
  }

  if (scr) scr.style.transform = '';
  if (boss) { boss.classList.remove('hitting'); boss.style.transform = ''; }
  clearCine();
}

/** 24개 불규칙 다각형(보로노이식 방사형 파편) 생성 */
function buildIrregularShards(bx, by, bw, bh, cx, cy) {
  const shards = [];
  const sectors = 12;
  const angles = [];
  for (let i = 0; i < sectors; i++) {
    angles.push((i / sectors) * TAU + (seed(i * 17.3) - 0.5) * 0.22);
  }
  const radii = (ang, ring) => {
    const jitter = 0.82 + seed(ang * 31 + ring * 7) * 0.34;
    return ring === 0 ? 0 : ring === 1 ? 76 * jitter : 195 * jitter;
  };
  for (let i = 0; i < sectors; i++) {
    const a1 = angles[i];
    const a2 = i + 1 < sectors ? angles[i + 1] : angles[0] + TAU;
    const midA = (a1 + a2) / 2;
    const r1a = radii(a1, 1), r1b = radii(a2, 1);
    const r2a = radii(a1, 2), r2b = radii(a2, 2);

    const innerPoly = [
      [cx, cy],
      [cx + cos(a1) * r1a, cy + sin(a1) * r1a],
      [cx + cos(midA) * ((r1a + r1b) * 0.52), cy + sin(midA) * ((r1a + r1b) * 0.52)],
      [cx + cos(a2) * r1b, cy + sin(a2) * r1b],
    ];
    const outerPoly = [
      [cx + cos(a1) * r1a, cy + sin(a1) * r1a],
      [cx + cos(a1) * r2a, cy + sin(a1) * r2a],
      [cx + cos(midA) * ((r2a + r2b) * 0.56), cy + sin(midA) * ((r2a + r2b) * 0.56)],
      [cx + cos(a2) * r2b, cy + sin(a2) * r2b],
      [cx + cos(a2) * r1b, cy + sin(a2) * r1b],
      [cx + cos(midA) * ((r1a + r1b) * 0.52), cy + sin(midA) * ((r1a + r1b) * 0.52)],
    ];

    for (const [ringIdx, poly] of [[0, innerPoly], [1, outerPoly]]) {
      const mx = poly.reduce((s, p) => s + p[0], 0) / poly.length;
      const my = poly.reduce((s, p) => s + p[1], 0) / poly.length;
      const dx = mx - cx, dy = my - cy, len = hypot(dx, dy) || 1;
      const speed = (ringIdx === 0 ? 4.8 : 9.0) + seed(i * 11 + ringIdx * 23) * 7.5;
      shards.push({
        poly: poly.map(([px, py]) => [px - mx, py - my]),
        ox: mx, oy: my,
        x: mx, y: my,
        vx: (dx / len) * speed,
        vy: (dy / len) * speed - 2.6,
        rot: 0,
        vrot: (seed(i * 19 + ringIdx * 31) - 0.5) * 0.19,
        bx, by, bw, bh,
      });
    }
  }
  return shards;
}

/** 5막: 1차 엔딩 — 오고(5고) 오색 신화(五方神火) 업화 점화·승화 애니메이션 5단 클라이맥스 (폭죽·색종이 0% · 정품 픽셀아트 화염 + 스튜디오 SFX!) */
const OBANG_COLORS = ['#38a6ff', '#ef3b2d', '#ffd24c', '#fff6e5', '#9b51ff'];

/** 오방색으로 색조 변조한 실제 픽셀아트 화염 스프라이트(flame.png) 렌더 — 폭죽 사각형 0%! */
function drawTintedFlame(c, flameImg, x, y, w, h, tSec, ph, alpha, hueDeg = 0, sat = 1.15) {
  const sheet = getSoftFlameSheet(flameImg);
  if (!sheet) return;
  const fw = sheet.width / 6;
  const fh = sheet.height;
  const frame = floor((tSec * 10.2 + ph) % 6);
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha = unit(alpha);
  c.imageSmoothingEnabled = true;
  if (hueDeg !== 0 || sat !== 1) c.filter = `hue-rotate(${hueDeg}deg) saturate(${sat})`;
  c.drawImage(sheet, frame * fw, 0, fw, fh, x - w / 2, y - h, w, h);
  c.restore();
}

export async function playYeomraShatter(e) {
  // 고속 오토플레이 배속을 즉시 1.0x 정속으로 복원하여 1차 엔딩 연출을 천천히 음미하게 함!
  setSpeedBoost(1);
  applySettings();
  hideOverlays();
  hushGranny();
  $('#toast').hidden = true;
  $('#banner').hidden = true;

  const waitReal = (ms) => new Promise((r) => setTimeout(r, ms));
  const boss = $('#yeomra-boss');
  const baseImgEl = $('#yeomra-boss-base');
  const crackImgEl = $('#yeomra-boss-crack');
  const scr = $('#scr-battle');
  const c = cineCtx();

  const [obangSprite, flameImg, expImg, soulImg, cometGold, cometRed] = await Promise.all([
    loadImg(CRACK_BOSS_IMG), loadImg(FLAME_SPRITE), loadImg(EXPLOSION_SPRITE),
    loadImg(SOUL_SPRITE), loadImg(COMET_GOLD), loadImg(COMET_RED),
  ]);

  if (e.score) renderScore(e.score);
  if (baseImgEl) baseImgEl.style.opacity = '0';
  if (crackImgEl) {
    crackImgEl.style.opacity = '1';
    crackImgEl.style.filter = 'brightness(1.14) drop-shadow(0 0 22px rgba(235, 168, 72, .85))';
  }

  try {
  setLetterbox(true);
  audio.holdDuck(0.02, 0.15, true);
  haptic([40, 28, 65], 3);
  audio.gong(5);
  audio.yeomraFireErupt?.();

  const BX = 352, BY = 26, BW = 576, BH = 324;
  const BCX = 640, BCY = 188;

  // ── Act 5A (0.00 ~ 1.75s): 정적의 '오 — 고' 선언 & 오방 오색 신화(청·적·황·백·자) 집중! ──
  const dur5A = 1750;
  const t5A = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t5A) / dur5A);
    c.clearRect(0, 0, 1280, 720);

    c.fillStyle = `rgba(8, 2, 4, ${(0.46 + u * 0.28).toFixed(3)})`;
    c.fillRect(0, 0, 1280, 720);

    c.save();
    c.globalCompositeOperation = 'lighter';
    rays(c, BCX, BCY, 640, '#ffd468', now / 1200, 0.36 + u * 0.32, 36);
    for (let i = 0; i < 5; i++) {
      const a0 = (i / 5) * TAU + u * 4.5;
      const dist = (1 - ease(u)) * 350 + 36;
      const sx = BCX + cos(a0) * dist;
      const sy = BCY + sin(a0) * dist * 0.65;
      glow(c, sx, sy, 68, OBANG_COLORS[i], 0.72 * (0.45 + u * 0.55));
      drawCometSprite(c, i % 2 === 0 ? cometGold : cometRed, sx, sy, atan2(BCY - sy, BCX - sx), 210, 58, 0.78 * (0.4 + u * 0.6));
    }
    c.restore();

    drawFlameUnit(c, flameImg, BCX, 416, 300 + u * 180, 390 + u * 180, now / 1000, 0.7, 0.82);
    drawBossTitleCard(c, '오 — 고', '삼신 오방신화(五方神火) · 역살 극의', u);
    if (u >= 1) break;
    await waitFrame();
  }

  // ── Act 5B (1.75 ~ 3.55s): 온몸 오색 불꽃 점화 & 염라대왕 최후의 경악 (실제 화염 스프라이트 · 폭죽 0%!) ──
  audio.yeomraFireErupt?.();
  audio.yeomraRumble?.();
  const dur5B = 1800;
  const t5B = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - t5B) / dur5B);
    c.clearRect(0, 0, 1280, 720);

    const pushSc = 1 + ease(u) * 0.055;
    const jolt = (0.25 + u * 0.8) * 7.5;
    if (scr) {
      scr.style.transform = `translate(${((seed(now * 0.23) - 0.5) * jolt).toFixed(1)}px, ${((seed(now * 0.31) - 0.5) * jolt).toFixed(1)}px) scale(${pushSc.toFixed(3)})`;
    }

    c.fillStyle = `rgba(6, 2, 4, ${(0.54 + u * 0.22).toFixed(3)})`;
    c.fillRect(0, 0, 1280, 720);

    // 등 뒤 묵직한 오방 화염 열기광
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const ang = -PI * 0.85 + (i / 4) * PI * 0.7 + sin(now * 0.004 + i) * 0.08;
      const gx = BCX + cos(ang) * (120 + u * 48);
      const gy = BCY + sin(ang) * (70 + u * 26) + 28;
      glow(c, gx, gy, 145 + u * 80, OBANG_COLORS[i], 0.28 + u * 0.22);
    }
    c.restore();

    // 정품 16비트 픽셀아트 오색 불꽃 염라 스프라이트 (AI 슬롭 0%!)
    if (obangSprite) {
      c.save();
      c.translate(BCX + (seed(now * 0.37) - 0.5) * (3 + u * 6), BCY + (seed(now * 0.41) - 0.5) * (3 + u * 6));
      c.scale(1 + u * 0.065, 1 + u * 0.065);
      c.filter = `brightness(${(1.04 + u * 0.28).toFixed(2)}) drop-shadow(0 0 ${16 + u * 18}px rgba(242, 184, 88, .85))`;
      c.drawImage(obangSprite, -BW / 2, -BH / 2, BW, BH);
      c.restore();
    }

    // 실제 화염 스프라이트(flame.png)가 오방색조로 어깨·몸통 위로 타오름 (색종이 사각형 0%!)
    const tSec = now / 1000;
    const fA = 0.36 + u * 0.48;
    drawTintedFlame(c, flameImg, BCX - 185, 360, 120 + u * 35, 195 + u * 55, tSec, 0.4, fA * 0.78, 195, 1.3); // 청화
    drawTintedFlame(c, flameImg, BCX + 185, 360, 120 + u * 35, 195 + u * 55, tSec, 2.2, fA * 0.78, 255, 1.25); // 자화
    drawTintedFlame(c, flameImg, BCX - 95, 368, 130 + u * 45, 210 + u * 65, tSec, 1.1, fA * 0.84, 0, 1.15); // 적화
    drawTintedFlame(c, flameImg, BCX + 95, 368, 130 + u * 45, 210 + u * 65, tSec, 3.6, fA * 0.84, 24, 1.2); // 황화

    drawInkCaption(c, '이, 이럴 리가…! 온몸에 오색 불이…!!', {
      y: 590, size: 42, color: '#fff0d2', glowHue: '#d83814', stamp: '閻',
      alpha: min(unit(u / 0.16), unit((1 - u) / 0.14)),
    });

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Act 5C (3.55 ~ 3.90s): 애니메이션 3연속 구로사와 임팩트 프레임 + 묵직한 업화 폭발 SFX! ──
  audio.yeomraShatter?.();
  shake(true);
  drawImpactFrame(c, BCX, BCY, 'gold');
  await waitReal(115);
  drawImpactFrame(c, BCX, BCY, 'crimson');
  await waitReal(115);
  c.fillStyle = '#fff9eb';
  c.fillRect(0, 0, 1280, 720);
  await waitReal(110);

  // ── Act 5D (3.90 ~ 7.30s): 오색 신화(五方神火) 업화 기둥 승화 소멸 (폭죽 0% · 순수 화염/영혼 스프라이트!) ──
  if (scr) scr.style.transform = '';
  boss?.classList.add('shattered');
  stopAmbientLoop();

  const shDur = 3400;
  const tSh = performance.now();

  while (true) {
    const now = performance.now();
    const u = min(1, (now - tSh) / shDur);
    const tSec = now / 1000;
    c.clearRect(0, 0, 1280, 720);

    c.fillStyle = `rgba(10, 4, 7, ${(0.72 * (1 - u * 0.25)).toFixed(3)})`;
    c.fillRect(0, 0, 1280, 720);

    // 오방 신화 깊은 방사광
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * TAU + now / 1900;
      glow(c, BCX + cos(ang) * (55 + u * 110), BCY + sin(ang) * (32 + u * 55), 250 + u * 160, OBANG_COLORS[i], (1 - u * 0.65) * 0.34);
    }
    rays(c, BCX, BCY, 660, '#ffeaad', now / 1500, (1 - u * 0.68) * 0.72, 40);
    c.restore();

    // 아래에서 위로 오색 업화 기둥에 삼켜지며 천천히 타올라 승화하는 염라
    if (obangSprite && u < 0.80) {
      const burnProgress = ease(unit(u / 0.80));
      const clipTop = BY + BH * (1 - burnProgress);
      const bodyAlpha = 1 - Math.pow(burnProgress, 1.45);
      c.save();
      c.globalAlpha = bodyAlpha;
      c.beginPath();
      c.rect(BX - 20, BY - 20, BW + 40, max(0, clipTop - BY + 20));
      c.clip();
      c.filter = `brightness(${(1.14 + burnProgress * 0.9).toFixed(2)}) saturate(${(1.18 + burnProgress * 0.4).toFixed(2)})`;
      c.drawImage(obangSprite, BX, BY - burnProgress * 24, BW, BH);
      c.restore();

      // 연소 경계선(clipTop)을 따라 실제 오방 화염 스프라이트 5기둥이 맹렬히 타오름
      const fireA = min(1, bodyAlpha * 1.15);
      drawTintedFlame(c, flameImg, BCX - 190, clipTop + 50, 165, 250, tSec, 0.2, fireA * 0.82, 195, 1.3); // 청
      drawTintedFlame(c, flameImg, BCX - 95, clipTop + 56, 190, 290, tSec, 1.6, fireA * 0.90, 0, 1.15);   // 적
      drawTintedFlame(c, flameImg, BCX, clipTop + 62, 230, 340, tSec, 2.9, fireA * 0.95, 24, 1.2);        // 황
      drawTintedFlame(c, flameImg, BCX + 95, clipTop + 56, 190, 290, tSec, 4.1, fireA * 0.88, 0, 0.25);   // 백
      drawTintedFlame(c, flameImg, BCX + 190, clipTop + 50, 165, 250, tSec, 5.2, fireA * 0.82, 255, 1.3); // 자
    }

    // 초반 묵직한 업화 폭발 스프라이트(explosion.png)
    if (u < 0.46) {
      const eu = u / 0.46;
      drawExplosionSprite(c, expImg, BCX, BCY + 12, 580, eu, 0.92);
      drawExplosionSprite(c, expImg, BCX - 150, BCY + 34, 340, eu, 0.74);
      drawExplosionSprite(c, expImg, BCX + 150, BCY + 34, 340, eu, 0.74);
    }

    // 승화하며 하늘로 천천히 흩어지는 5방 신령 불꽃(soul.png)
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * TAU + u * 1.1;
      const r = 95 + u * 290;
      drawSoulSprite(c, soulImg, BCX + cos(ang) * r, BCY - u * 90 + sin(ang) * r * 0.48, 72, tSec, i * 1.1, (1 - u) * 0.78);
    }

    if (u < 0.42) {
      drawInkCaption(c, '크아아아아악—!!', {
        y: 590, size: 50, color: '#fff0d2', glowHue: '#c82414', stamp: '閻',
        alpha: min(unit(u / 0.08), unit((0.42 - u) / 0.12)),
      });
    } else if (u < 0.86) {
      const lu = unit((u - 0.42) / 0.44);
      drawInkCaption(c, '…저승의 끝에서, 진짜 나를 보게 될 것이다…', {
        y: 590, size: 36, color: '#f2d4a8', glowHue: '#9a1c14', stamp: '閻',
        alpha: min(unit(lu / 0.18), unit((1 - lu) / 0.22)),
      });
    }

    if (u > 0.84) {
      const wu = ease(unit((u - 0.84) / 0.16));
      c.fillStyle = `rgba(255, 246, 224, ${(wu * 0.92).toFixed(3)})`;
      c.fillRect(0, 0, 1280, 720);
    }

    if (u >= 1) break;
    await waitFrame();
  }

  // ── Act 5E (6.95 ~ 9.55s): 1차 엔딩 에필로그 · 황금 정화 & '염라 제패' 엔딩 타이틀 카드! ──
  const epDur = 2600;
  const tEp = performance.now();
  while (true) {
    const now = performance.now();
    const u = min(1, (now - tEp) / epDur);
    c.clearRect(0, 0, 1280, 720);

    // 짙은 신성한 밤하늘로 차분히 가라앉는 에필로그 배경
    c.fillStyle = '#090407';
    c.fillRect(0, 0, 1280, 720);

    const glowA = sin(min(1, u * 1.15) * PI) * 0.55 + 0.18;
    c.save();
    c.globalCompositeOperation = 'lighter';
    glow(c, 640, 340, 480, '#f2c268', glowA * 0.45);
    rays(c, 640, 340, 640, '#ffe8b0', now / 2600, glowA * 0.32, 32);
    // 천천히 피어오르는 황금 불티
    for (let i = 0; i < 36; i++) {
      const life = ((now / 3600) * (0.45 + seed(i * 7.1) * 0.5) + seed(i * 3.7)) % 1;
      const ex = 120 + seed(i * 11.3) * 1040 + sin(life * 5 + i) * 24;
      const ey = 660 - life * 580;
      const ea = sin(life * PI) * 0.65 * (1 - max(0, (u - 0.8) / 0.2));
      c.fillStyle = `rgba(255, 224, 146, ${ea.toFixed(3)})`;
      c.fillRect(Math.round(ex), Math.round(ey), i % 3 === 0 ? 3 : 2, i % 3 === 0 ? 3 : 2);
    }
    c.restore();

    // 초반 황금빛 플래시 잔광 서서히 걷힘
    if (u < 0.22) {
      c.fillStyle = `rgba(255, 246, 224, ${(0.92 * (1 - u / 0.22)).toFixed(3)})`;
      c.fillRect(0, 0, 1280, 720);
    }

    // 1차 엔딩 메인 타이틀 카드
    const cardA = min(unit((u - 0.12) / 0.22), unit((1 - u) / 0.20));
    if (cardA > 0.01) {
      drawBossTitleCard(c, '염 라 제 패', '제 1 막  ·  할머니의 비밀 화투방 클리어', unit((u - 0.10) / 0.85));
      c.save();
      c.globalAlpha = cardA * 0.86;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '700 18px NotoSansKR, sans-serif';
      c.fillStyle = '#d8b484';
      c.fillText('…그러나 진짜 저승길은 이제 시작이다.', 640, 506);
      c.restore();
    }

    // 마지막 부드러운 암전으로 결과 화면 진입
    if (u > 0.84) {
      const fOut = ease(unit((u - 0.84) / 0.16));
      c.fillStyle = `rgba(6, 2, 4, ${fOut.toFixed(3)})`;
      c.fillRect(0, 0, 1280, 720);
    }

    if (u >= 1) break;
    await waitFrame();
  }

  } finally {
    if (scr) scr.style.transform = '';
    clearCine();
    setLetterbox(false);
    audio.holdDuck(1, 0.35);
  }
  await waitReal(220);
}
