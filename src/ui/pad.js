// 게임패드. 모든 화면이 이미 자판으로 돌아가므로, 단추를 자판 신호로 바꿔 넣고 화면의 자판 표시도 단추 이름으로 바꾼다.
import { $, $$, meta, audio, game, stage, setRumble } from '../core.js?v=r302';
import { door } from './boot.js?v=r302';

const KEY = { Enter: 'Enter', Escape: 'Escape', Space: ' ', Tab: 'Tab', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown' };
const at = (id) => !$('#' + id)?.hidden && !$('dialog[open]');
const SCROLL = /(auto|scroll)/;

/** 자판을 누른 것과 같은 신호를 보낸다. 아무도 받지 않으면 브라우저가 해 주던 일(단추 누르기, 창 닫기)을 대신한다 */
function press(code, repeat = false) {
  const to = document.activeElement || document.body, init = { code, key: KEY[code] || code.replace(/^Key|^Digit/, '').toLowerCase(), bubbles: true, cancelable: true, repeat };
  const free = to.dispatchEvent(new KeyboardEvent('keydown', init)); to.dispatchEvent(new KeyboardEvent('keyup', init)); if (!free) return;
  const d = $$('dialog[open]').pop();
  if (code === 'Escape' && d) { if (d.dispatchEvent(new Event('cancel', { cancelable: true }))) { audio.ui(); d.close(); } return; }
  const n = document.activeElement; if ((code === 'Enter' || code === 'Space') && n && n.matches('button:not(:disabled)')) { n.click(); return; }
  if (n && n.matches('input[type=range]') && (code === 'ArrowLeft' || code === 'ArrowRight')) { n.value = +n.value + (code === 'ArrowLeft' ? -5 : 5); n.dispatchEvent(new Event('input', { bubbles: true })); n.dispatchEvent(new Event('change', { bubbles: true })); }
}

/** 화면마다 다른 단추. 나머지(십자·왼쪽 막대·A·B·시작)는 어디서나 같다 */
function button(i) {
  if (i === 0) return press('Enter'); if (i === 1 || i === 9) return press('Escape');
  if (at('scr-battle') && game) { if (i === 2) press('Space'); else if (i === 3) press('Tab'); }
  else if (at('scr-shop')) { if (i === 2) press('KeyX'); else if (i === 3) press('KeyR'); else if (i === 4) press('KeyZ'); else if (i === 5) press('KeyC'); else if (i === 8) press('KeyN'); }
  else if (at('scr-result')) { if (i === 2) press('KeyR'); }
}

// ── 화면의 자판 표시를 패드 단추 이름으로 ──
const NAME = {
  'scr-battle': { 엔터: 'A', 스페이스: 'X', 탭: 'Y', ESC: 'B', G: '', S: '' },
  'scr-shop': { 방향키: '십자', 엔터: 'A', 1: '', 6: '', Z: 'LB', C: 'RB', X: 'X', R: 'Y', N: '보기', ESC: 'B' },
  'scr-result': { 엔터: 'A', R: 'X', ESC: 'B' }, all: { 엔터: 'A', 스페이스: 'A', ESC: 'B' },
};
function relabel(on) {
  for (const k of $$('kbd', stage)) {
    if (k.closest('.set-keys, .aims')) continue; // 자판 설명 자체인 곳은 그대로 둔다
    if (!on) { if (k.dataset.kb != null) { k.textContent = k.dataset.kb; k.hidden = false; delete k.dataset.kb; } continue; }
    if (k.dataset.kb != null) continue; const map = NAME[k.closest('.screen')?.id] || NAME.all, t = k.textContent.trim(), v = map[t] ?? map[t.toUpperCase()]; if (v == null) continue;
    k.dataset.kb = k.textContent; if (v) k.textContent = v; else k.hidden = true;
  }
}
let pad = false; const setPad = (on) => { if (pad === on) return; pad = on; stage.classList.toggle('pad', on); relabel(on); };
for (const t of ['keydown', 'pointerdown', 'pointermove']) window.addEventListener(t, (ev) => { if (ev.isTrusted && !(t === 'pointermove' && !ev.movementX && !ev.movementY)) setPad(false); }, true);

// ── 읽기: 패드가 꽂혀 있을 때만 돈다 ──
const DIRS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']; let was = [], held = null, next = 0, raf = 0, frame = 0;
const live = () => [...(navigator.getGamepads?.() || [])].filter((g) => g && g.connected);
function tick(now) {
  const gs = live(); if (!gs.length) { raf = 0; setPad(false); return; } raf = requestAnimationFrame(tick); if (document.hidden) return;
  const down = []; let dir = null, sy = 0;
  for (const g of gs) {
    g.buttons.forEach((b, i) => { if (b.pressed || b.value > 0.5) down[i] = true; });
    const [x = 0, y = 0, , ry = 0] = g.axes; if (Math.abs(ry) > 0.25) sy = ry;
    if (Math.max(Math.abs(x), Math.abs(y)) > 0.55) dir = Math.abs(x) > Math.abs(y) ? (x < 0 ? 'ArrowLeft' : 'ArrowRight') : (y < 0 ? 'ArrowUp' : 'ArrowDown');
  }
  for (let i = 0; i < 4; i++) if (down[12 + i]) dir = DIRS[i];
  const hit = down.flatMap((d, i) => (d && !was[i] && i < 12 ? [i] : [])); was = down;
  if (hit.length || dir) setPad(true);
  if (door.shut) { if (hit.length) door.knock(); held = dir; return; }
  for (const i of hit) button(i);
  if (dir !== held) { held = dir; next = now + 330; if (dir) press(dir); } else if (dir && now >= next) { next = now + 105; press(dir, true); }
  if (sy) { const box = $$('dialog[open]').pop(), n = box && [box, ...$$('*', box)].find((e) => e.scrollHeight > e.clientHeight + 4 && SCROLL.test(getComputedStyle(e).overflowY)); if (n) n.scrollTop += sy * 14; }
  if (pad && ++frame % 20 === 0) relabel(true);
}
const start = () => { if (!raf) raf = requestAnimationFrame(tick); };
window.addEventListener('gamepadconnected', start); if (live().length) start();

/** 강탈과 폭탄이 손에 전해지게 */
setRumble((hard) => { if (!pad || meta.settings.rumble === false) return; for (const g of live()) g.vibrationActuator?.playEffect?.('dual-rumble', { duration: hard ? 260 : 120, strongMagnitude: hard ? 0.9 : 0.35, weakMagnitude: hard ? 0.7 : 0.5 }).catch(() => {}); });
