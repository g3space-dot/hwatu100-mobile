// 정한 판 — 패를 미리 알고 치는 판. 외운 판을 되풀이해 다 여는 일이 없도록 공덕·시주함·업적·저승 단계·몸주신을 열어 주지 않는다.
// 시드를 넣은 판, 같은 시드로 다시 치는 판, 오늘의 도전의 두 번째 판부터가 여기에 든다.
// 표시는 meta.fixed 에 "방식/시드"로 남아 저장본과 함께 이어진다. 저장 칸이 하나뿐이라 하나면 된다.
import { meta, game } from '../core.js?v=r339';
import { dailySeed } from '../engine.js?v=r339';

const keyOf = (mode, seed) => `${mode}/${seed}`;
/** 오늘의 도전을 오늘 이미 시작했는가. 끝까지 쳤는지는 묻지 않는다. 버리고 다시 치는 것도 두 번째다 */
export const dailyUsed = () => { const d = dailySeed(); return meta.dailyDone === d || meta.stats.dailyBest?.date === d; };
/** 판을 시작할 때 한 번 부른다. given: 사람이 시드를 정했는가. 정한 판이면 true */
export function markRun(mode, seed, given) {
  const fixed = mode === 'daily' ? seed !== dailySeed() || dailyUsed() : !!given;
  if (mode === 'daily' && !fixed) meta.dailyDone = seed;
  meta.fixed = fixed ? keyOf(mode, seed) : null; return fixed;
}
export const isFixed = (g = game) => !!g && !!meta.fixed && meta.fixed === keyOf(g.mode, g.seed);
export const fixedWhy = (mode) => (mode === 'daily' ? '오늘 다시 친 판이라' : '정한 판이라');
export const fixedText = (mode) => `${fixedWhy(mode)} 공덕이 쌓이지 않는다`;
