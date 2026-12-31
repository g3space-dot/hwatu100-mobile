// 부적 뽑기 · 보너스패 뽑기 공용 60fps Canvas VFX (구린 CSS/PNG 회전 광선 전면 교체)
// - 회전 무속 부적 진법(이중 금빛 룬 링) + 볼류메트릭 가산 광선 + 수렴 입자 + 개봉 충격파 & 금빛 불티
import { vfx, meta, isMobile, isReducedMotion } from '../core.js?v=r338';

const THEMES = {
  1: { rgb: [120, 198, 255], core: '#e6f6ff', spark: ['#93c5fd', '#e0f2fe', '#fcd34d'] },
  2: { rgb: [255, 96, 62], core: '#ffe8d6', spark: ['#ff7849', '#fde047', '#ff3b30'] },
  3: { rgb: [255, 202, 74], core: '#fff9db', spark: ['#fde047', '#fbbf24', '#fffbeb', '#ff7b29'] },
};
const SPRITES = {};
function getGachaSprites(key, R, G, B) {
  if (SPRITES[key]) return SPRITES[key];
  const halo = document.createElement('canvas');
  halo.width = 256; halo.height = 256;
  const hx = halo.getContext('2d');
  const hg = hx.createRadialGradient(128, 128, 4, 128, 128, 128);
  hg.addColorStop(0, 'rgba(255,252,235,0.92)');
  hg.addColorStop(0.28, `rgba(${R},${G},${B},0.78)`);
  hg.addColorStop(0.68, `rgba(${R},${G},${B},0.28)`);
  hg.addColorStop(1, `rgba(${R},${G},${B},0)`);
  hx.fillStyle = hg;
  hx.fillRect(0, 0, 256, 256);

  const ray = document.createElement('canvas');
  ray.width = 256; ray.height = 64;
  const rx = ray.getContext('2d');
  const rg = rx.createLinearGradient(16, 32, 256, 32);
  rg.addColorStop(0, `rgba(${R},${G},${B},1)`);
  rg.addColorStop(0.55, `rgba(${R},${G},${B},0.35)`);
  rg.addColorStop(1, `rgba(${R},${G},${B},0)`);
  rx.fillStyle = rg;
  rx.beginPath();
  rx.moveTo(0, 32);
  rx.lineTo(256, 0);
  rx.lineTo(256, 64);
  rx.closePath();
  rx.fill();
  return (SPRITES[key] = { halo, ray });
}

export function attachGachaVfx(container, { rarity = 3, cx = 640, cy = 226 } = {}) {
  if (isReducedMotion()) return { pulse() {}, burst() {}, stop() {} };
  const rs = isMobile ? 0.7 : 1;
  const cv = document.createElement('canvas');
  cv.className = 'gacha-vfx-cv';
  cv.width = Math.round(1280 * rs);
  cv.height = Math.round(720 * rs);
  cv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;';
  const dark = container.querySelector(':scope > .gr-dark');
  if (dark) dark.after(cv); else container.prepend(cv);

  const ctx = cv.getContext('2d');
  const th = THEMES[rarity] || THEMES[3];
  const [R, G, B] = th.rgb;
  const calm = !!(vfx?.calm || vfx?.reduced);

  let raf = 0, alive = true, phase = 'charge'; // charge -> burst -> idle
  let charge = 0.25, burstT = 0, t = 0, last = performance.now();
  const particles = [];
  const rings = [];

  function spawnCharge(n = 3) {
    for (let i = 0; i < n && particles.length < 110; i++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 210 + Math.random() * 240;
      particles.push({
        mode: 'in',
        x: cx + Math.cos(ang) * dist,
        y: cy + Math.sin(ang) * dist,
        ang, dist,
        spd: 240 + Math.random() * 200,
        r: 1.6 + Math.random() * 2.6,
        col: th.spark[(Math.random() * th.spark.length) | 0],
        life: 0.75 + Math.random() * 0.45,
        age: 0,
      });
    }
  }

  function spawnBurst() {
    rings.push({ r: 18, maxR: 460, a: 0.95, lw: 10 });
    rings.push({ r: 10, maxR: 320, a: 0.78, lw: 4 });
    const count = calm ? 22 : 68;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 140 + Math.random() * 440;
      particles.push({
        mode: 'out',
        x: cx, y: cy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        r: 2.0 + Math.random() * 3.8,
        col: th.spark[(Math.random() * th.spark.length) | 0],
        life: 0.7 + Math.random() * 0.9,
        age: 0,
      });
    }
  }

  function drawSealRing(c, radius, rot, alpha, ticks) {
    c.save();
    c.translate(cx, cy);
    c.rotate(rot);
    c.strokeStyle = `rgba(${R},${G},${B},${alpha.toFixed(3)})`;
    c.lineWidth = 1.8;
    const rr = Math.max(12, radius);
    c.beginPath();
    c.arc(0, 0, rr, 0, Math.PI * 2);
    c.stroke();

    c.lineWidth = 1.2;
    c.beginPath();
    c.arc(0, 0, Math.max(1, rr - 10), 0, Math.PI * 2);
    c.stroke();

    // 무속 팔괘/부적 눈금
    for (let i = 0; i < ticks; i++) {
      const a = (i / ticks) * Math.PI * 2;
      const x1 = Math.cos(a) * (radius - 10), y1 = Math.sin(a) * (radius - 10);
      const x2 = Math.cos(a) * (radius + (i % 2 ? 4 : 11)), y2 = Math.sin(a) * (radius + (i % 2 ? 4 : 11));
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
    }
    c.restore();
  }

  function frame(now) {
    if (!alive || !cv.isConnected) { alive = false; cv.width = 0; cv.height = 0; return; }
    raf = requestAnimationFrame(frame);
    if (document.hidden) { last = now; return; }
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;

    if (phase === 'charge') {
      charge = Math.min(1, charge + dt * 0.65);
      if (!calm && Math.random() < 0.7) spawnCharge(2);
    } else if (phase === 'burst') {
      burstT += dt;
      if (burstT > 0.65) phase = 'idle';
    } else if (!calm && Math.random() < 0.35) {
      // 개봉 후 잔잔히 피어오르는 금빛 불티
      particles.push({
        mode: 'float',
        x: cx + (Math.random() - 0.5) * 340,
        y: cy + 120 + Math.random() * 80,
        vx: (Math.random() - 0.5) * 24,
        vy: -(38 + Math.random() * 64),
        r: 1.5 + Math.random() * 2.4,
        col: th.spark[(Math.random() * th.spark.length) | 0],
        life: 1.1 + Math.random() * 0.8,
        age: 0,
      });
    }

    ctx.setTransform(rs, 0, 0, rs, 0, 0);
    ctx.clearRect(0, 0, 1280, 720);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // 1) 중심 신광(Soft Volumetric Halo — 사전 베이크 스프라이트, 프레임당 createRadialGradient 0건)
    const sprites = getGachaSprites(rarity, R, G, B);
    const power = phase === 'charge' ? (0.35 + charge * 0.55) : phase === 'burst' ? (1.25 - burstT * 0.45) : (0.82 + 0.08 * Math.sin(t * 2.6));
    const haloR = (210 + power * 170) * (calm ? 0.75 : 1);
    ctx.globalAlpha = Math.min(1, 0.52 * power);
    ctx.drawImage(sprites.halo, cx - haloR, cy - haloR, haloR * 2, haloR * 2);

    // 2) 유기적 볼류메트릭 광선 (사전 베이크 웨지 스프라이트 — 14광선 0-할당)
    if (phase !== 'charge' || charge > 0.45) {
      const rayVis = phase === 'charge' ? (charge - 0.45) * 0.7 : Math.min(1, 0.85);
      const rayCount = 14;
      for (let i = 0; i < rayCount; i++) {
        const baseA = (i / rayCount) * Math.PI * 2 + t * (i % 2 ? 0.22 : -0.15);
        const shimmer = 0.55 + 0.45 * Math.sin(t * 3.1 + i * 1.9);
        const spread = (0.045 + (i % 3) * 0.018) * (calm ? 0.65 : 1);
        const len = (280 + (i % 4) * 75) * (0.85 + power * 0.28);
        const a0 = 0.20 * rayVis * shimmer * (calm ? 0.55 : 1);
        const hW = Math.max(8, len * Math.tan(spread) * 2);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(baseA);
        ctx.globalAlpha = a0;
        ctx.drawImage(sprites.ray, 0, -hW / 2, len, hW);
        ctx.restore();
      }
    }
    ctx.globalAlpha = 1;

    // 3) 회전 무속 진법 링 (이중 역회전)
    const ringAlpha = phase === 'charge' ? (0.18 + charge * 0.32) : 0.36;
    drawSealRing(ctx, 168 + (phase === 'burst' ? (1 - burstT / 0.65) * 32 : 0), t * 0.32, ringAlpha, 16);
    drawSealRing(ctx, 224 + (phase === 'burst' ? (1 - burstT / 0.65) * 44 : 0), -t * 0.22, ringAlpha * 0.68, 24);

    // 4) 개봉 충격파 링
    for (let i = rings.length - 1; i >= 0; i--) {
      const rg = rings[i];
      rg.r += (rg.maxR - rg.r) * Math.min(1, dt * 8.5);
      rg.a -= dt * 1.55;
      if (rg.a <= 0.01) { rings.splice(i, 1); continue; }
      ctx.strokeStyle = `rgba(255,245,210,${rg.a.toFixed(3)})`;
      ctx.lineWidth = rg.lw * rg.a;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(0.5, rg.r), 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5) 개봉 섬광 플래시
    if (phase === 'burst' && burstT < 0.28 && !calm) {
      const fa = (1 - burstT / 0.28) * 0.55;
      ctx.fillStyle = `rgba(255,250,230,${fa.toFixed(3)})`;
      ctx.fillRect(0, 0, 1280, 720);
    }

    // 6) 입자 업데이트
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) { particles.splice(i, 1); continue; }
      const u = p.age / p.life;
      if (p.mode === 'in') {
        p.dist = Math.max(8, p.dist - p.spd * dt);
        p.ang += dt * 1.6;
        p.x = cx + Math.cos(p.ang) * p.dist;
        p.y = cy + Math.sin(p.ang) * p.dist;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.mode === 'out') { p.vx *= 0.94; p.vy = p.vy * 0.94 + 140 * dt; }
      }
      const al = p.mode === 'in' ? Math.sin(u * Math.PI) : (1 - u);
      ctx.globalAlpha = Math.max(0, al);
      ctx.fillStyle = p.col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.r * (0.45 + 0.55 * (1 - u))), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  raf = requestAnimationFrame(frame);

  return {
    pulse(level = 0.5) {
      charge = Math.min(1, Math.max(charge, 0.35 + level * 0.65));
      rings.push({ r: 22, maxR: 180 + level * 120, a: 0.55, lw: 3 });
      if (!calm) spawnCharge(6);
    },
    burst() {
      phase = 'burst';
      burstT = 0;
      spawnBurst();
    },
    stop() {
      alive = false;
      if (raf) cancelAnimationFrame(raf);
      cv.width = 0;
      cv.height = 0;
      cv.remove();
    },
  };
}
