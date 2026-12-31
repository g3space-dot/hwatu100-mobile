// 보너스패 장부. 도전마다 아직 모으지 않은 패 최대 세 장 중 하나를 무료로 소장한다.
import * as D from '../data/bonus.js?v=r315';
import * as E from '../engine.js?v=r315';
import { linksWith } from './links.js?v=r315';
const { BONUS, BONUS_BY_ID } = D;

const stall = E.bonusStall || ((seed, have) => { const l = new E.Rng(`보너스진열/${seed}`).shuffle(BONUS.filter((b) => !have.includes(b.id))), k = l.findIndex((b) => b.rarity === 1); if (k > 0) l.unshift(...l.splice(k, 1)); return l.slice(0, 3).map((b) => b.id); });

/** 장부. 옛 저장이나 깨진 저장이면 빈 장부를 만들어 준다 */
export function book(meta) {
  const ok = (x) => x && typeof x === 'object' && !Array.isArray(x), b = ok(meta.bonus) ? meta.bonus : (meta.bonus = {});
  if (!ok(b.own)) b.own = {}; if (!Array.isArray(b.shelf)) b.shelf = []; return b;
}
/** 첫 런을 마쳤는가. 그 전에는 보너스패가 아예 보이지 않는다 */
export const bonusOpen = (meta) => (meta.stats?.runs | 0) > 0;
/** 모은 것의 아이디, 모은 차례대로. 지금은 없는 패는 건너뛴다(장부에는 남겨 둔다) */
export const owned = (meta) => { const { own } = book(meta); return Object.keys(own).filter((id) => BONUS_BY_ID[id]).sort((a, b) => own[a] - own[b]); };
export const hasBonus = (meta, id) => !!book(meta).own[id];
/** 새 진열이 들어왔는데 아직 보지 않았는가 */
export const freshShelf = (meta) => bonusOpen(meta) && owned(meta).length < BONUS.length && book(meta).at !== meta.stats.runs;
/** 선택한 패도 도전이 끝날 때까지 같은 자리에 남는다. */
export function shelf(meta) {
  const b = book(meta); if (!bonusOpen(meta)) return [];
  if (b.at !== meta.stats.runs || b.shelf.some((id) => !BONUS_BY_ID[id])) { b.at = meta.stats.runs; b.shelf = stall(meta.stats.runs, owned(meta)); }
  return b.shelf;
}
export function onSale(meta) {
  const ids = shelf(meta);
  // 예전에 한 장 이상 구입한 진열에서도 새로 받는 것을 막는다.
  if (book(meta).claimedRun === meta.stats?.runs || ids.some(id => hasBonus(meta, id))) return [];
  return ids;
}
/** 길잡이패인가: 런마다 모은 것 가운데 하나가 정해져 모든 판의 첫 손에 온다 */
export const isLead = (id) => !!BONUS_BY_ID[id]?.first;
export const priceOf = () => 0, priceNext = priceOf, priceFull = priceOf;
export function buyBonus(meta, id) {
  const b = book(meta); if (!BONUS_BY_ID[id] || !bonusOpen(meta) || !onSale(meta).includes(id)) return { ok: false };
  const first = !owned(meta).length;
  b.claimedRun = meta.stats.runs;
  b.own[id] = Math.max(0, ...Object.values(b.own).map(Number).filter(Number.isFinite)) + 1;
  return { ok: true, first, price: 0 };
}
/** 이어지는 패(links.js). 짝이 없는 패도 있다 */
export const matesOf = (id) => linksWith(id, BONUS.map((b) => b.id)).map((l) => l.id);
/** 그 가운데 내가 모은 것 */
export const myMates = (meta, id) => matesOf(id).filter((x) => hasBonus(meta, x));
/** 이번 런에 오는 것의 아이디. 길잡이패가 있으면 맨 앞이다. 엔진이 아직 모르면 빈 목록 */
export const mixed = (game) => [game?.lead, ...(Array.isArray(game?.bonusDeck) ? game.bonusDeck : [])].map((x) => (typeof x === 'string' ? x : x?.id)).filter((id) => BONUS_BY_ID[id]);
