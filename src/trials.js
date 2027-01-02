// 저승길 10판 누적 수금 목표 (CloverPit식 기한제). 주머니·공덕·시주함과 따로 저장한다.
export const MAX_PANS = 10;
export const maxPansOf = (g) => g?.taboo?.fx?.maxPans || MAX_PANS;
export const GOALS = [0, 500_000_000, 3_500_000_000, 50_000_000_000, 220_000_000_000, 380_000_000_000];
export function trialNumber(value) {
  return value && value % 10000 === 0 ? choiceMoney(value) : value.toLocaleString('ko-KR');
}
// 고와 스톱을 고를 때에는 1냥 단위까지 같은 방식으로 나눠 표시한다.
export function choiceMoney(value) {
  if (!Number.isSafeInteger(value) || value < 10000) return value.toLocaleString('ko-KR');
  const parts = [];
  for (const [unit, label] of [[1e12, '조'], [1e8, '억'], [1e4, '만'], [1, '']]) {
    const count = Math.floor(value / unit);
    if (count) parts.push(count.toLocaleString('ko-KR') + label);
    value %= unit;
  }
  return parts.join(' ');
}
// 진행 표시만 두 자리에서 버린다. 목표와 세부 정산에는 정확한 금액을 쓴다.
export function trialPair(x) {
  const unit = x.target >= 1e12 ? 1e12 : x.target >= 100000000 ? 100000000 : 10000;
  const name = unit === 1e12 ? '조' : unit === 100000000 ? '억' : '만';
  const cents = Math.floor(x.cash / (unit / 100));
  const compact = cents ? (cents / 100).toLocaleString('ko-KR') + name : x.cash.toLocaleString('ko-KR');
  const mark = cents && x.cash % (unit / 100) ? '약 ' : '';
  return mark + compact + ' / ' + (x.target / unit).toLocaleString('ko-KR') + name + '냥';
}
export function newTrial() { return { cash: 0, heat: 0, clock: 0 }; }
export function progress(g, add = 0) {
  if (!g.trial || !g.stake) return null;
  const base = GOALS[g.stake], target = base + heatStep(g) * g.trial.heat;
  const cash = g.trial.cash + add, left = Math.max(0, target - cash);
  const gates = g.stake === 5 ? Math.min(left ? 2 : 3, Math.floor(cash / (base / 3))) : 0;
  const maxP = maxPansOf(g);
  const pan = Math.min(maxP, Math.max((g.stats?.pans || 0) - (g.trial.pan0 || 0), g.round ? g.round + (g.overtime || 0) : 0));
  const pansLeft = Math.max(0, maxP - pan);
  return { target, cash, left, gates, clock: g.trial.clock, won: left === 0, pan, maxPans: maxP, pansLeft };
}
export const sealing = g => !!g.trial && g.isFinal && !g.isTrueYeomra && (g.stake === 3 || (g.stake === 5 && g.overtime >= 1));
export const burning = g => !!g.trial && g.isFinal && !g.isTrueYeomra && (g.stake === 4 || (g.stake === 5 && g.overtime >= 2));
export const heatStep = g => GOALS[g.stake] / 10;
// 차례 시작 시 봉인한다. 고·스톱 창에서 turn은 방금 마친 차례 수다.
export const sealIndex = (g, turn) => sealing(g) && g.talismans.length ? turn % g.talismans.length : -1;
export function sealSlot(g, turn) {
  const i = sealIndex(g, turn);
  if (i < 0) return;
  for (const [j, t] of g.talismans.entries()) {
    if (i === j) t.asleep = true;
    else delete t.asleep;
  }
  g.pan.sealTurn = turn;
  g.pan.sealedSlot = i;
  g._sync();
}
// 보너스 연계는 한 차례로 센다. 위협은 고·스톱 창을 열기 전에 확정한다.
export function countHeat(g) {
  if (!burning(g)) return;
  const p = g.pan, x = g.trial;
  if (p.heatTurn === p.turn) return;
  p.heatTurn = p.turn;
  if (p.steals > (p.heatSteals || 0)) x.clock = 0;
  else if (++x.clock === 3) { x.clock = 0; x.heat++; }
  p.heatSteals = p.steals;
}
// 두 무리가 차례마다 교대한다. 이전에 예고한 패부터 묶고 새로 가능한 폭탄은 제외한다.
function bombReady(g,c) {
  if (c.bomb) return true;
  if (!c.month || c.wild || c.curse) return false;
  // 바닥 두 장의 비교가 다시 손패 묶임 판정을 부르므로 여기서는 폭탄 조건만 본다.
  const h = g.pan.hand.filter(x=>x.month===c.month).length;
  return h >= 2 && g._bombable(h, g.pan.floor.some(x=>x.month===c.month) ? 1 : 0);
}
function options(g) {
  return g.pan.hand.filter(c => !c.bonus && !c.blank && !c.wild && !bombReady(g,c));
}
export function tieHand(g) {
  if (!g.trial || !g.isFinal || g.isTrueYeomra || g.stake !== 2) return;
  const p = g.pan, prev = p.ferry || [], next = p.ferryNext || [];
  const pool = options(g).map(c => c.uid);
  const count = Math.min(Math.floor(p.hand.length / 2), pool.length, Math.max(0, p.hand.filter(c => !c.bonus).length - 1));
  const order = uid => next.includes(uid) ? 0 : prev.includes(uid) ? 2 : 1;
  pool.sort((a,b) => order(a) - order(b));
  p.ferry = pool.slice(0, count);
  p.ferryNext = pool.slice(count, count * 2);
}
// 뒤집을 패와 상대의 다음 수는 보지 않는다. 화면에 공개된 패를 낸 직후의 후보만 구한다.
export function ferryCandidates(g, projected) {
  if (!g.trial || !g.isFinal || g.isTrueYeomra || g.stake !== 2 || !g.pan) return [];
  if (!projected) return g.pan.ferryNext || [];
  const trial=Object.create(g);
  trial.pan={...projected};
  tieHand(trial);
  return trial.pan.ferry.filter(uid=>isTied(trial,uid));
}
export function isTied(g, uid) {
  const p = g.pan;
  if (!p?.ferry?.includes(uid) || !g.trial || g.isTrueYeomra || g.stake !== 2 || !g.isFinal) return false;
  // 연계로 손패가 사라지거나 폭탄이 생긴 경우 즉시 풀어 준다.
  const c = p.hand.find(x => x.uid === uid);
  if (!c || c.bonus || bombReady(g,c)) return false;
  return p.hand.some(x => !x.bonus && !p.ferry.includes(x.uid));
}

