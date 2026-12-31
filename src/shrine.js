// 시주함에서 영구 소장한 부적과 다음 도전의 굿당 진열 설정.
import { TALISMANS } from './data/relics.js?v=r305';

export const DRAW_COST = 10_000_000;
export const LABELS = ['잘 안 나옴', '조금 덜 나옴', '보통', '조금 더 나옴', '자주 나옴'];
const total = [0, 5_000_000, 20_000_000];
export const shopWeight = level => [0.5, 0.75, 1, 1.5, 2][2 + (level | 0)] ?? 1;
// 구버전은 기본 73종을 이미 소장했다. 새 계정은 빈 승리 목록을 명시한다.
export const legacyWins = () => Object.fromEntries(TALISMANS.filter(t=>!t.unlock).map(t=>[t.id,true]));
export const collected = (m,t) => !!t && (t.unlock ? !!m.unlocked?.[t.id] : m.wonTalismans==null || !!m.wonTalismans[t.id]);
export const unopened = m => TALISMANS.filter(t=>t.unlock && !collected(m,t)); // 뽑기 전용
export const winPool = m => TALISMANS.filter(t=>!t.unlock && !collected(m,t)).map(t=>t.id);
export const collectionCount = m => TALISMANS.filter(t=>collected(m,t)).length;
// 승리 보상을 저장판과 같은 쓰기에서 영구 소장한다. 같은 판을 다시 읽어도 중복되지 않는다.
export function keepWins(m,g){
  if(!g?.winsFromPlay?.length || !m.wonTalismans || g._imagined || g._quick) return;
  for(const id of g.winsFromPlay){
    const t=TALISMANS.find(t=>t.id===id);
    if(t&&!t.unlock)m.wonTalismans[id]=true;
  }
}
export function drawPlan(m, n) {
  const count = n === 1 || n === 10 ? Math.min(n, unopened(m).length) : 0;
  const cost = count * DRAW_COST;
  return { count, cost, ok: count > 0 && Number.isSafeInteger(m.vault) && m.vault >= cost };
}
export function drawTalismans(m, n, random = Math.random) {
  const plan = drawPlan(m, n);
  if (!plan.ok) return null;
  const pool = unopened(m), ids = [];
  for (let i = 0; i < plan.count; ++i) {
    const weights = pool.map((t) => (t.soloChain ? 0.15 : 1));
    const sum = weights.reduce((a, b) => a + b, 0);
    let pick = random() * sum, at = pool.length - 1;
    for (let j = 0; j < pool.length; j++) { pick -= weights[j]; if (pick <= 0) { at = j; break; } }
    ids.push(pool.splice(at, 1)[0].id);
  }
  m.unlocked ??= {};
  for (const id of ids) m.unlocked[id] = true;
  m.vault -= plan.cost;
  m.lastDraw = ids;
  return ids;
}
export function preference(m, t) {
  const p = m.talismanPrefs?.[t.id];
  const rank = collected(m, t) && [1, 2].includes(p?.rank) ? p.rank : 0;
  const level = Number.isInteger(p?.level) && Math.abs(p.level) <= rank ? p.level : 0;
  return { rank, level, stored: !!(t.unlock && collected(m, t) && p?.stored === true) };
}
export function tuneCost(m, t, level) {
  if (!collected(m, t) || !Number.isInteger(level) || Math.abs(level) > 2) return Infinity;
  return Math.max(0, total[Math.abs(level)] - total[preference(m, t).rank]);
}
export function setPreference(m, id, change) {
  const t = TALISMANS.find(x => x.id === id);
  if (!collected(m, t)) return false;
  const prev = preference(m, t), { stored = prev.stored, level = prev.level } = change;
  const cost = tuneCost(m, t, level);
  if (typeof stored !== 'boolean' || (stored && !t.unlock) || !Number.isSafeInteger(cost) ||
      (cost && (!Number.isSafeInteger(m.vault) || m.vault < cost))) return false;
  if (cost) m.vault -= cost;
  m.talismanPrefs ??= {};
  m.talismanPrefs[id] = { stored, level, rank: Math.max(prev.rank, Math.abs(level)) };
  return true;
}
// 새 판을 시작할 때만 복사. 오늘의 도전과 진행 중인 판에는 적용하지 않는다.
export function shopSettings(m) {
  const shopRest = [], frequencies = {};
  for (const t of TALISMANS) {
    const p = preference(m, t);
    if (p.stored) shopRest.push(t.id);
    else if (p.level) frequencies[t.id] = p.level;
  }
  return { shopRest, frequencies };
}
