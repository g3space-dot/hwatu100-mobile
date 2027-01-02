// 첫 굿판 서약 (Slay the Spire Neow's Blessing) — 18종 기본 서약 + 6종 대서약(저승 1단계+) = 24종
// 모든 서약은 반드시 "축복 1줄 + 대가 1줄" 쌍으로 존재한다. r261 AI / 자릿세 rateAt*1000 / warnGo=2 불변.

const p = (id, name, family, bless, cost, fx, tags = [], grand = false) => ({
  id, name, family, bless, cost, fx, tags, grand,
});

export const PACT_FAMILIES = {
  score: '점수',
  chain: '연쇄·강탈',
  shop: '수집·굿당',
  risk: '생존·승부',
};

export const PACTS = [
  // ── 1. 점수형 (5종) ──
  p('pact_gwang', '햇살의 서약', 'score',
    '먹은 광 1장당 배수 +0.6 추가',
    '피 족보 점수 25% 감소',
    { gwangPlus: 0.6, piScoreX: 0.75 }, ['sansin', 'halmi']),
  p('pact_ribbon', '오색 띠의 서약', 'score',
    '홍단·청단·초단 완성 시 배수 ×1.35',
    '열끗 족보 점수 2점 감소',
    { danX: 1.35, yeolPenalty: 2 }, ['halmi', 'bari']),
  p('pact_bird', '삼조(三鳥)의 서약', 'score',
    '열끗·고도리 점수 ×1.45',
    '시작 소지금 15% 감소',
    { yeolX: 1.45, startNyangX: 0.85 }, ['halmi', 'sansin']),
  p('pact_pi_flood', '홍수 피의 서약', 'score',
    '피 18장 이상일 때 배수 +3.5',
    '광 족보 점수 25% 감소',
    { piFloodAt: 18, piFloodPlus: 3.5, gwangScoreX: 0.75 }, ['yongwang', 'dokkaebi']),
  p('pact_big_jokbo', '큰판의 서약', 'score',
    '기본 족보 12점 이상이면 최종 배수 ×1.35',
    '족보 9점 이하 스톱 시 배수 ×0.85',
    { bigJokboAt: 12, bigJokboX: 1.35, smallJokboX: 0.85 }, ['pangwan', 'sansin']),

  // ── 2. 연쇄·강탈형 (4종) ──
  p('pact_steal', '갈퀴의 서약', 'chain',
    '쪽·따닥·폭탄·판쓸 강탈마다 피 +2장 추가',
    '시작 복전 2 감소',
    { stealExtra: 2, startBokDelta: -2 }, ['yongwang', 'dokkaebi']),
  p('pact_bomb', '화약의 서약', 'chain',
    '짝수 판마다 폭탄패 1장 지급',
    '굿당 리롤 비용 +25%',
    { evenRoundBomb: 1, rerollCostX: 1.25 }, ['dokkaebi', 'yongwang']),
  p('pact_four_month', '사계절의 서약', 'chain',
    '같은 달 4장(총통/싹쓸) 보유 시 배수 ×1.55',
    '0고 스톱 시 배수 ×0.88',
    { fourMonthX: 1.55, zeroGoX: 0.88 }, ['halmi', 'dokkaebi']),
  p('pact_go_tempo', '질주의 서약', 'chain',
    '고를 부를 때마다 배수 +1.2 추가',
    '0고 스톱 시 배수 ×0.85',
    { perGoPlus: 1.2, zeroGoX: 0.85 }, ['pangwan', 'yongwang']),

  // ── 3. 수집·굿당형 (5종) ──
  p('pact_slot', '넓은 신당의 서약', 'shop',
    '부적 장착 칸 +1 (시작부터 개방)',
    '시작 소지금 25% 감소',
    { extraSlots: 1, startNyangX: 0.75 }, ['bari', 'halmi']),
  p('pact_bok', '복전의 서약', 'shop',
    '매 판 승리 시 복전 +4 추가',
    '굿당 물건 가격 +15%',
    { winBokBonus: 4, shopPriceX: 1.15 }, ['bari', 'sansin']),
  p('pact_reroll', '점괘 쇄신의 서약', 'shop',
    '매 굿당 첫 리롤 무료',
    '부적 판매 환급가 25% 감소',
    { freeRerollPerShop: 1, sellX: 0.75 }, ['bari', 'dokkaebi']),
  p('pact_rare', '진귀함의 서약', 'shop',
    '굿당 희귀·전설 부적 등장 확률 대폭 상승',
    '굿당 물건 가격 +12%',
    { rareBoost: true, shopPriceX: 1.12 }, ['sansin', 'bari']),
  p('pact_sinmul', '삼합의 서약', 'shop',
    '보유 부적 4장 이상이면 배수 +2.2',
    '시작 소지금 18% 감소',
    { taliCountAt: 4, taliCountPlus: 2.2, startNyangX: 0.82 }, ['bari', 'halmi']),

  // ── 4. 생존·승부형 (4종) ──
  p('pact_shield', '수호등의 서약', 'risk',
    '매 판 첫 1고에서 백귀 스톱 1회 호신',
    '1고 이하 스톱 시 배수 ×0.9',
    { firstGoShield: true, lowGoX: 0.9 }, ['halmi', 'pangwan']),
  p('pact_clutch', '벼랑 끝의 서약', 'risk',
    '2고 이상 스톱 시 최종 배수 ×1.4',
    '0고 스톱 시 배수 ×0.82',
    { highGoAt: 2, highGoX: 1.4, zeroGoX: 0.82 }, ['pangwan', 'yongwang']),
  p('pact_rich', '첫 굿판 판돈의 서약', 'risk',
    '시작 소지금 +35% 증액',
    '굿당 물건 가격 +15%',
    { startNyangX: 1.35, shopPriceX: 1.15 }, ['halmi', 'bari']),
  p('pact_fast', '속전속결의 서약', 'risk',
    '남은 손패 4장 이상에서 스톱 시 배수 ×1.35',
    '손패 1장 이하 스톱 시 배수 ×0.85',
    { fastHandAt: 4, fastHandX: 1.35, lateHandX: 0.85 }, ['sansin', 'dokkaebi']),

  // ── 5. 대서약 6종 (저승 1단계 이상 해금 — 축복·대가 모두 2배급) ──
  p('pact_grand_flame', '불꽃의 대서약', 'risk',
    '고 호출마다 배수 +2.5 추가',
    '0고 스톱 시 배수 ×0.70',
    { perGoPlus: 2.5, zeroGoX: 0.70 }, ['pangwan', 'dokkaebi'], true),
  p('pact_grand_sun', '태양광의 대서약', 'score',
    '먹은 광 1장당 배수 +1.2 추가',
    '피 족보 점수 40% 감소',
    { gwangPlus: 1.2, piScoreX: 0.60 }, ['sansin', 'halmi'], true),
  p('pact_grand_shrine', '만신전의 대서약', 'shop',
    '부적 장착 칸 +2 (압도적 시너지)',
    '시작 소지금 45% 감소 · 굿당 물건 가격 +30%',
    { extraSlots: 2, startNyangX: 0.55, shopPriceX: 1.30 }, ['bari', 'sansin'], true),
  p('pact_grand_storm', '폭풍 강탈의 대서약', 'chain',
    '모든 강탈마다 피 +5장 추가',
    '굿당 물건 가격 +25%',
    { stealExtra: 5, shopPriceX: 1.25 }, ['yongwang', 'dokkaebi'], true),
  p('pact_grand_gamble', '삼고 필승의 대서약', 'risk',
    '3고 이상 스톱 시 최종 배수 ×1.85',
    '1고 이하 스톱 시 배수 ×0.78',
    { highGoAt: 3, highGoX: 1.85, lowGoX: 0.78 }, ['pangwan', 'yongwang'], true),
  p('pact_grand_hell', '황천 복전의 대서약', 'shop',
    '매 판 승리 시 복전 +5 추가',
    '굿당 물건 가격 +40% · 부적 판매 환급가 50% 감소',
    { winBokBonus: 5, shopPriceX: 1.40, sellX: 0.50 }, ['bari', 'halmi'], true),
];

export const PACT_BY_ID = Object.fromEntries(PACTS.map((x) => [x.id, x]));

export const NO_PACT = {
  id: 'none',
  name: '무서약 (순정 굿판)',
  family: 'none',
  bless: '첫 판 수금 +20% (대가 없음)',
  cost: '없음',
  fx: { firstPanCashX: 1.2 },
  tags: [],
  grand: false,
};

/** 시드·몸주신·저승 단계·연승 메타 기반 결정론적 서약 3장 추첨 (계열 비중복 + 몸주신 궁합 ≥1장 + 최근 이력 제외 · Muse M-6: 저승 1+ 또는 저승 1+ 2연승) */
export function rollPacts(seed, guardianId = 'halmi', stake = 0, recentIds = [], opts = {}) {
  const allowGrand = stake >= 1 || ((opts?.winStreak | 0) >= 2 && (opts?.winStreakMinStake | 0) >= 1);
  // 간단한 결정론적 PRNG (mulberry32)
  let h = 2166136261 >>> 0;
  const key = `${seed}|${guardianId}|${stake}|${allowGrand ? 1 : 0}|pact`;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const rnd = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pickOne = (arr) => arr[Math.floor(rnd() * arr.length)];

  const recent = new Set(Array.isArray(recentIds) ? recentIds.slice(0, 6) : []);
  let pool = PACTS.filter((x) => (!x.grand || allowGrand) && !recent.has(x.id));
  if (pool.length < 6) pool = PACTS.filter((x) => !x.grand || allowGrand);

  const chosen = [];
  const usedFam = new Set();

  // 1장째: 현재 몸주신과 궁합 맞는 서약 보장 (저승 1+ 또는 2연승+ 이면 대서약 우선 기회)
  const synPool = pool.filter((x) => x.tags.includes(guardianId));
  const synGrand = allowGrand ? synPool.filter((x) => x.grand) : [];
  const first = (synGrand.length && rnd() < 0.42)
    ? pickOne(synGrand)
    : (synPool.length ? pickOne(synPool) : pickOne(pool));
  chosen.push({ ...first, synergy: first.tags.includes(guardianId) });
  usedFam.add(first.family);

  // 2~3장째: 계열이 겹치지 않게 선별
  for (let slot = 1; slot < 3; slot++) {
    let cand = pool.filter((x) => !usedFam.has(x.family) && !chosen.some((c) => c.id === x.id));
    if (!cand.length) cand = pool.filter((x) => !chosen.some((c) => c.id === x.id));
    if (!cand.length) break;
    const grandCand = allowGrand && !chosen.some((c) => c.grand) ? cand.filter((x) => x.grand) : [];
    const next = (grandCand.length && rnd() < 0.48) ? pickOne(grandCand) : pickOne(cand);
    chosen.push({ ...next, synergy: next.tags.includes(guardianId) });
    usedFam.add(next.family);
  }
  return chosen;
}
