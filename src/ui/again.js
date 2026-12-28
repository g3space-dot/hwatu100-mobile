// 되묻는 단추. 앞 화면에서 연타하던 엔터가 확인까지 넘어가지 않게, 되물은 뒤 손을 한 번 쉬었다 누른 것만 받는다
const at = new WeakMap(), REST = 600;
/** 방금 되물었다 */
export const asked = (b) => { at.set(b, performance.now()); };
/** 이 누름을 확인으로 받아도 되는가. 쉬지 않고 이어 누른 자판과 패드는 받지 않고, 쉬는 시간을 처음부터 다시 잰다. 마우스는 자리를 보고 누른 것이라 바로 받는다 */
export function rested(b, ev = window.event) {
  if (ev && ev.type === 'click' && ev.detail > 0) return true; const now = performance.now(), ok = !(ev && ev.repeat) && now - (at.get(b) ?? -1e9) >= REST; if (!ok) at.set(b, now); return ok;
}
