// 잠긴 그림. 매끈하게 흐리는 대신 그림을 아주 작게 줄였다가 도트 그대로 키운다: 누구인지는 모르고 덩치만 보인다
import { el } from '../core.js?v=r315';

/** src 그림을 w×h 칸의 굵은 도트로 그린 캔버스. round 면 둘레를 계단진 동그라미로 도려낸다. 그림이 없으면 alt 로 한 번 더 */
export function veil(src, w = 16, h = w, { round = false, alt = '', cls = '' } = {}) {
  const c = el('canvas', `veil ${cls}`.trim()), im = new Image(); c.width = w; c.height = h; c.setAttribute('aria-hidden', 'true');
  im.onerror = () => { im.onerror = null; if (alt) im.src = alt; };
  im.onload = () => {
    const g = c.getContext('2d'), k = Math.max(w / im.width, h / im.height), iw = im.width * k, ih = im.height * k; g.clearRect(0, 0, w, h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(im, (w - iw) / 2, (h - ih) * 0.2, iw, ih); if (!round) return;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot((x + 0.5) / w - 0.5, (y + 0.5) / h - 0.48) * 2; if (d > 0.98 || (d > 0.84 && (x + y) % 2)) g.clearRect(x, y, 1, 1); } // 가장자리는 한 칸 걸러 비운다
  };
  im.src = src; return c;
}
