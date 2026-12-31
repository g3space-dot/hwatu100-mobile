// 보너스패 한 장 — 가게, 도감, 전투가 함께 쓰는 부품.
// 그림(assets/bonus/*.png)이 있으면 저절로 그것을 쓰고, 없으면 있는 부적 그림을 빌려 화투 뒷면 위에 얹는다.
import { el, missing } from '../core.js?v=r343';
import { BONUS, BONUS_BY_ID } from '../data/bonus.js?v=r343';
import { BLANK } from '../data/stories.js?v=r343';

/** 빌려 쓰는 그림. 여기 없는 패는 남은 부적 그림을 차례로 받는다 */
const LEND = { mungori: 82, sotbul: 56, bangul: 1, saesori: 44, cheongsil: 41, daenggi: 28, noru: 45, janbul: 68, bukso: 60, sulzan: 48, deungbul: 37, doraebi: 66, ssanggeoul: 87, gutpan: 27, hongsil: 39, bulssi: 65, dokkaebibul: 10, chosil: 88, jeolgu: 94, pibottari: 58, talchum: 25, jingsori: 6, haebit: 12, yeopjeon: 9, gonggi: 30, binsang: 98, galkwi: 54, gotgam: 62, saekki: 26, geumgwan: 'assets/icons/i04.png' };
const spare = (() => { const used = new Set(Object.values(LEND)); return Array.from({ length: 101 }, (x, i) => i + 1).filter((n) => !used.has(n)); })();
const lent = {}; { let k = 0; for (const b of BONUS) { const v = LEND[b.id.replace(/^b_/, '')] ?? spare[k++ % spare.length]; lent[b.id] = typeof v === 'number' ? `assets/relics/r${String(v).padStart(2, '0')}.png` : v; } }

const seen = new Map();
/** 진짜 그림이 있는지 처음 그릴 때 한 번만 알아본다. 있으면 가로세로 비, 없으면 0 */
function real(b) {
  if (missing.has(b.img)) return Promise.resolve(0);
  if (!seen.has(b.img)) seen.set(b.img, new Promise((ok) => { const im = new Image(); im.onload = () => ok(im.naturalWidth / im.naturalHeight || 1); im.onerror = () => { missing.add(b.img); ok(0); }; im.src = b.img; }));
  return seen.get(b.img);
}
/** 화투처럼 세로로 긴 그림이면 패 전체를, 아니면 가운데 그림만 바꾼다 */
function paint(e, b) {
  const pic = e.querySelector('.bc-pic'); pic.style.backgroundImage = `url('${lent[b.id] || b.img}')`;
  real(b).then((r) => { if (!r) return; if (r < 0.8) { e.classList.add('full'); e.style.backgroundImage = `url('${b.img}')`; pic.style.backgroundImage = 'none'; } else pic.style.backgroundImage = `url('${b.img}')`; });
}
/** size 는 폭(픽셀). name: 이름을 패 아래쪽에 적는다. locked: 아직 못 모은 패 */
export function bonusCard(id, { size = 140, name = false, locked = false } = {}) {
  const b = BONUS_BY_ID[id], e = el('div', `bcard r${b.rarity}${b.first ? ' lead' : ''}${locked ? ' locked' : ''}${size < 64 ? ' mini' : ''}`, '<i class="bc-tint"></i><i class="bc-pic"></i>'); e.dataset.id = id; e.style.setProperty('--bw', size + 'px'); paint(e, b);
  if (size >= 64) e.appendChild(el('b', 'bc-pi', `피 ${b.pi}`)); if (name) e.appendChild(el('span', 'bc-name', b.name)); return e;
}
/** 주인 없는 빈 패. 그림(BLANK.img)이 없으면 빈 테두리로 선다 */
export function blankCard({ size = 140 } = {}) {
  const e = el('div', 'bcard blank'); e.dataset.id = BLANK.id; e.style.setProperty('--bw', size + 'px'); real(BLANK).then((r) => { if (r) { e.classList.add('full'); e.style.backgroundImage = `url('${BLANK.img}')`; } }); return e;
}
/** 엎어 놓은 패. 뒤집을 때 쓴다 */
export const bonusBack = () => el('i', 'bc-back');
