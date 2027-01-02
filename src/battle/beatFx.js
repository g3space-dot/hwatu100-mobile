// 실시간 음악 비트 연동 테두리 불길 연출 (WebAudio AnalyserNode + 실제 6프레임 픽셀아트 화염 스프라이트 assets/fx/flame.png)
// - 일반 보스(V15 곡성 드럼): 주홍·황금 무당 불길
// - 진 염라대왕(V11): 지옥 심홍·업화 (초반 미궁 정적엔 잔불 → 드롭 폭발 시 전면 점화)
// - 히든 보스(V8 메탈): 번개 보라·크림슨 록 플레임

import { $, audio, game, vfx, meta, isMobile, isReducedMotion, onLowSpecChanged, onGameChanged } from '../core.js?v=r351';

const W = 1280, H = 720;
const FLAME_SRC = 'assets/fx/flame.png';
const PALETTES = {
  boss: {
    glow: 'rgba(185, 42, 10, ',
    hue: 0,
    sat: 1.15,
    ember: ['#ff9c38', '#ffd875', '#ff4d1a'],
    rim: 'rgba(255, 138, 42, ',
    scale: 1.0,
  },
  boss_yeomra: {
    glow: 'rgba(170, 14, 10, ',
    hue: -10,
    sat: 1.28,
    ember: ['#ff5a1f', '#ffd166', '#ff2a14'],
    rim: 'rgba(255, 92, 32, ',
    scale: 1.22,
  },
  boss_hidden: {
    glow: 'rgba(130, 22, 175, ',
    hue: 255,
    sat: 1.35,
    ember: ['#c084fc', '#f43f5e', '#fde047'],
    rim: 'rgba(192, 132, 252, ',
    scale: 1.24,
  },
};

const BOSS_KEYS = new Set(['boss', 'boss_yeomra', 'boss_hidden']);

// 4면 모서리 & 측면 화염 배치 (중앙 카드·HUD 시야를 가리지 않는 테두리 외곽 전용)
const CORNER_FLAMES = [
  // 좌하단 코너 (큰 불길 2 + 보조 1)
  { x: 26, y: H + 12, w: 120, h: 168, ph: 0.2, ang: 0.16, big: 1.0 },
  { x: 88, y: H + 16, w: 94, h: 122, ph: 2.1, ang: 0.08, big: 0.85 },
  { x: 14, y: H - 92, w: 82, h: 120, ph: 4.3, ang: 0.38, big: 0.8 },
  // 우하단 코너
  { x: W - 26, y: H + 12, w: 120, h: 168, ph: 1.4, ang: -0.16, big: 1.0 },
  { x: W - 88, y: H + 16, w: 94, h: 122, ph: 3.7, ang: -0.08, big: 0.85 },
  { x: W - 14, y: H - 92, w: 82, h: 120, ph: 5.2, ang: -0.38, big: 0.8 },
  // 좌측 중단 가장자리
  { x: 6, y: H * 0.58, w: 72, h: 108, ph: 2.9, ang: 0.52, big: 0.72 },
  { x: 4, y: H * 0.34, w: 66, h: 96, ph: 0.8, ang: 0.62, big: 0.65 },
  // 우측 중단 가장자리
  { x: W - 6, y: H * 0.58, w: 72, h: 108, ph: 4.1, ang: -0.52, big: 0.72 },
  { x: W - 4, y: H * 0.34, w: 66, h: 96, ph: 1.9, ang: -0.62, big: 0.65 },
  // 하단 가장자리 은은한 불꽃 (손패 아래 테두리에 낮게 깔림)
  { x: 210, y: H + 26, w: 86, h: 82, ph: 3.2, ang: 0.03, big: 0.62 },
  { x: W - 210, y: H + 26, w: 86, h: 82, ph: 0.9, ang: -0.03, big: 0.62 },
];

let cv = null, ctx = null, raf = 0, running = false, lastDraw = 0;
let smoothBass = 0, smoothKick = 0, activeAlpha = 0, t = 0, prevBeat = -1;
let flameSheet = null;
const flameSheets = {};
const edgeStrips = {};
const embers = [];

function getEdgeStrips(palKey, pal) {
  if (edgeStrips[palKey]) return edgeStrips[palKey];
  const make = (w, h, x0, y0, x1, y1) => {
    const off = document.createElement('canvas');
    off.width = w; off.height = h;
    const x = off.getContext('2d');
    const g = x.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, pal.glow + '1)');
    g.addColorStop(1, pal.glow + '0)');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    return off;
  };
  return (edgeStrips[palKey] = {
    L: make(64, 1, 0, 0, 64, 0),
    R: make(64, 1, 64, 0, 0, 0),
    B: make(1, 64, 0, 64, 0, 0),
  });
}

function bakePaletteSheet(base, pal) {
  const off = document.createElement('canvas');
  off.width = base.width;
  off.height = base.height;
  const x = off.getContext('2d');
  if (pal.hue !== 0 || pal.sat !== 1) x.filter = `hue-rotate(${pal.hue}deg) saturate(${pal.sat})`;
  x.drawImage(base, 0, 0);
  x.filter = 'none';
  return off;
}

function loadFlameSheet() {
  const im = new Image();
  im.onload = () => {
    const off = document.createElement('canvas');
    off.width = im.naturalWidth;
    off.height = im.naturalHeight;
    const x = off.getContext('2d');
    x.drawImage(im, 0, 0);
    // 하단 경계를 부드럽게 페더링하여 바닥 끊김 제거
    x.globalCompositeOperation = 'destination-in';
    const g = x.createLinearGradient(0, 0, 0, off.height);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.76, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, off.width, off.height);
    flameSheet = off;
    for (const [k, pal] of Object.entries(PALETTES)) flameSheets[k] = bakePaletteSheet(off, pal);
  };
  im.src = FLAME_SRC;
}

function spawnEmbers(count, pal, power) {
  for (let i = 0; i < count && embers.length < 76; i++) {
    const edge = Math.random();
    let x, y, vx, vy;
    if (edge < 0.38) {
      x = Math.random() < 0.5 ? (Math.random() * 260) : (W - Math.random() * 260);
      y = H - 2 - Math.random() * 14;
      vx = (Math.random() - 0.5) * 44;
      vy = -(75 + Math.random() * 145 * (0.6 + power));
    } else if (edge < 0.69) {
      x = 2 + Math.random() * 16;
      y = 110 + Math.random() * (H - 130);
      vx = 40 + Math.random() * 96 * (0.6 + power);
      vy = -(45 + Math.random() * 95);
    } else {
      x = W - 2 - Math.random() * 16;
      y = 110 + Math.random() * (H - 130);
      vx = -(40 + Math.random() * 96 * (0.6 + power));
      vy = -(45 + Math.random() * 95);
    }
    embers.push({
      x, y, vx, vy,
      r: 1.6 + Math.random() * 2.5,
      life: 0.48 + Math.random() * 0.72,
      age: 0,
      col: pal.ember[(Math.random() * pal.ember.length) | 0],
      curl: (Math.random() - 0.5) * 5.2,
    });
  }
}

function drawEdgeFlames(c, pal, palKey, intensity, kick, calm) {
  const sc = (calm ? 0.58 : 1.0) * pal.scale;

  // 1) 부드러운 외곽 대기 열기 비네팅 (사전 베이크 스트립 — 프레임당 createLinearGradient 0건)
  const aGlow = Math.min(0.46, (0.08 + intensity * 0.22 + kick * 0.18) * (calm ? 0.5 : 1));
  const edgeD = 76 + intensity * 48 + kick * 36;
  const strips = getEdgeStrips(palKey, pal);
  c.save();
  c.globalAlpha = aGlow;
  c.drawImage(strips.L, 0, 0, edgeD, H);
  c.drawImage(strips.R, W - edgeD, 0, edgeD, H);
  c.globalAlpha = aGlow * 0.95;
  c.drawImage(strips.B, 0, H - edgeD * 0.95, W, edgeD * 0.95);
  c.restore();

  // 2) 실제 6프레임 픽셀아트 화염 스프라이트(flame.png) — 사전 베이킹(ctx.filter 0%, 저사양 모바일 60FPS)
  const sheet = flameSheets[palKey] || flameSheet;
  if (sheet) {
    const fw = sheet.width / 6;
    const fh = sheet.height;
    const fps = 9.5 + intensity * 5.5 + kick * 4.0;
    const growth = (0.58 + intensity * 0.42 + kick * 0.46) * sc;
    const baseAlpha = Math.min(0.92, (0.28 + intensity * 0.44 + kick * 0.34) * (calm ? 0.5 : 1));

    c.save();
    c.globalCompositeOperation = 'lighter';
    c.imageSmoothingEnabled = true;
    for (const f of CORNER_FLAMES) {
      const frame = Math.floor((t * fps + f.ph * 1.7) % 6);
      const pulse = 1 + 0.08 * Math.sin(t * 7.5 + f.ph);
      const dw = f.w * (0.85 + growth * 0.28) * pulse;
      const dh = f.h * growth * pulse;
      c.save();
      c.globalAlpha = Math.min(0.95, baseAlpha * f.big);
      c.translate(f.x, f.y);
      c.rotate(f.ang);
      c.drawImage(sheet, frame * fw, 0, fw, fh, -dw / 2, -dh, dw, dh);
      c.restore();
    }
    c.restore();
  }

  // 3) 강한 킥 비트 시 은은한 외곽 림 펄스
  if (kick > 0.25 && !calm) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    const rimA = Math.min(0.55, (kick - 0.25) * 0.72);
    c.strokeStyle = pal.rim + rimA.toFixed(3) + ')';
    c.lineWidth = 2 + kick * 3.5;
    c.strokeRect(1, 1, W - 2, H - 2);
    c.restore();
  }
}

function scheduleTick() {
  if (raf || !running || isReducedMotion()) return;
  const battle = $('#scr-battle');
  if (document.hidden || !battle || battle.hidden) return;
  raf = requestAnimationFrame(tick);
}

function tick(now) {
  raf = 0;
  if (!cv || !ctx) return;
  const battle = $('#scr-battle');
  if (isReducedMotion()) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);
    cv.dataset.on = '0';
    battle?.style.setProperty('--boss-beat', '0');
    return;
  }
  const visible = battle && !battle.hidden && !document.hidden;
  if (isMobile && visible && now - lastDraw < 32) {
    raf = requestAnimationFrame(tick);
    return;
  }
  lastDraw = now;
  const e = audio.beatEnergy ? audio.beatEnergy() : { bass: 0, mid: 0, high: 0, kick: 0, key: null };
  const isBossTrack = BOSS_KEYS.has(e.key);
  const isBossBattle = visible && (isBossTrack || !!(game && (game.isFinal || game.yeomraP2 || game.trueYeomraP2)));

  const targetA = isBossBattle ? 1 : 0;
  activeAlpha += (targetA - activeAlpha) * (targetA ? 0.14 : 0.16);

  if (activeAlpha < 0.01) {
    if (cv.dataset.on === '1') {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      cv.dataset.on = '0';
      battle?.style.setProperty('--boss-beat', '0');
    }
    // 일반 라운드(1~5R)에서는 매 프레임 rAF/FFT 폴링 중단 (보스 진입·배틀 전환 시에만 재개)
    if (visible && isBossBattle) raf = requestAnimationFrame(tick);
    return;
  }
  raf = requestAnimationFrame(tick);
  cv.dataset.on = '1';

  const dt = Math.min(0.05, (now - (tick._prev || now)) / 1000 || 0.016);
  tick._prev = now;
  t += dt;

  const rawIntensity = Math.min(1, e.bass * 1.15 + e.mid * 0.45);
  const idleGlow = isBossTrack ? 0.12 + 0.04 * Math.sin(t * 2.4) : 0.16 + 0.06 * Math.sin(t * 2.8);
  const targetBass = rawIntensity > 0.03 ? Math.max(idleGlow, rawIntensity) : idleGlow;
  smoothBass += (targetBass - smoothBass) * 0.22;
  smoothKick = Math.max(e.kick, smoothKick * 0.85);

  const palKey = PALETTES[e.key]
    ? e.key
    : (game?.isHiddenBoss ? 'boss_hidden' : (game?.yeomraP2 || game?.trueYeomraP2 ? 'boss_yeomra' : 'boss'));
  const pal = PALETTES[palKey] || PALETTES.boss;
  const calm = !!(vfx?.calm || vfx?.reduced);

  if (!calm && smoothKick > 0.24) {
    spawnEmbers(Math.round(3 + smoothKick * 5), pal, smoothKick);
  } else if (!calm && Math.random() < (0.16 + smoothBass * 0.38)) {
    spawnEmbers(1, pal, smoothBass * 0.5);
  }

  const beatVal = smoothKick * 0.7 + smoothBass * 0.3;
  if ((!isMobile || game?.yeomraP2) && Math.abs(beatVal - prevBeat) >= 0.03) {
    prevBeat = beatVal;
    battle?.style.setProperty('--boss-beat', beatVal.toFixed(3));
  }

  const sc = cv.width / W;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.save();
  ctx.setTransform(sc, 0, 0, sc, 0, 0);
  ctx.globalAlpha = activeAlpha;
  drawEdgeFlames(ctx, pal, palKey, smoothBass, smoothKick, calm);

  if (embers.length) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = embers.length - 1; i >= 0; i--) {
      const m = embers[i];
      m.age += dt;
      if (m.age >= m.life) { embers.splice(i, 1); continue; }
      m.vx += Math.sin(t * 6 + m.curl) * 28 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const a = Math.sin((1 - m.age / m.life) * Math.PI * 0.5) * activeAlpha;
      ctx.globalAlpha = a;
      ctx.fillStyle = m.col;
      ctx.beginPath();
      ctx.arc(m.x, m.y, Math.max(0.5, m.r * (0.4 + 0.6 * (1 - m.age / m.life))), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function initBossBeatFx() {
  if (running) return;
  const battle = $('#scr-battle');
  if (!battle) return;
  loadFlameSheet();
  cv = document.createElement('canvas');
  cv.id = 'boss-beat-fx';
  cv.width = isMobile ? W / 2 : W;
  cv.height = isMobile ? H / 2 : H;
  cv.style.cssText = 'width:100%;height:100%;';
  cv.setAttribute('aria-hidden', 'true');
  battle.appendChild(cv);
  ctx = cv.getContext('2d');
  running = true;
  onLowSpecChanged((low) => {
    if (low) {
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      cv.dataset.on = '0';
      battle.style.setProperty('--boss-beat', '0');
    } else {
      scheduleTick();
    }
  });
  onGameChanged(() => scheduleTick());
  new MutationObserver(() => {
    if (!battle.hidden) scheduleTick();
  }).observe(battle, { attributes: true, attributeFilter: ['hidden', 'class'] });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleTick(); });
  scheduleTick();
}
