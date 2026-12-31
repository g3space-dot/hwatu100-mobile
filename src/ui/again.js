// 되묻는 단추. 앞 화면에서 연타하던 엔터나 모바일 실수 더블탭이 확인까지 넘어가지 않게, 되물은 뒤 손을 한 번 쉬었다 누른 것만 받는다
import { isMobile } from '../core.js?v=r349';
const at = new WeakMap(), REST = 600, TOUCH_REST = 420;
/** 방금 되물었다 */
export const asked = (b) => { at.set(b, performance.now()); };
/** 이 누름을 확인으로 받아도 되는가. 데스크톱 단일 마우스 클릭은 바로 받되, 모바일 터치·더블클릭(detail>=2)·키보드는 최소 대기 시간을 적용한다 */
export function rested(b, ev = window.event) {
  const now = performance.now();
  if (ev && ev.type === 'click' && ev.detail === 1 && !isMobile) return true;
  const need = (ev && ev.type === 'click' && ev.detail > 0) ? TOUCH_REST : REST;
  const ok = !(ev && ev.repeat) && now - (at.get(b) ?? -1e9) >= need;
  if (!ok) at.set(b, now);
  return ok;
}
