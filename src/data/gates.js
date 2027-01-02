// 귀문 삼갈래 (판 사이 위험·보상 관문) + 소지의 제단 (Inscryption 부적 희생 잔향)
// r261 백귀 AI · 자릿세 rateAt*1000 · warnGo=2 절대 불변.

export const GATES = [
  {
    id: 'calm',
    name: '잔잔한 문',
    kind: 'safe',
    risk: '위험 없음',
    reward: '평소 규칙 그대로 입장',
    auraDelta: 0,
    fx: {},
  },
  {
    id: 'greed',
    name: '탐욕의 문',
    kind: 'risk',
    risk: '이번 판 첫 손패 -2장',
    reward: '승리 시 복전 +1 · 귀기 +1',
    auraDelta: 1,
    fx: { handDelta: -2, winBokBonus: 1 },
  },
  {
    id: 'blaze',
    name: '화염의 문',
    kind: 'risk',
    risk: '이번 판 족보 -4점 · 최종 배수 ×0.76',
    reward: '고마다 배수 +0.8 · 강탈 피 +1장 · 귀기 +1',
    auraDelta: 1,
    fx: { scorePenalty: 4, multX: 0.76, perGoPlus: 0.8, stealExtra: 1 },
  },
  {
    id: 'horde',
    name: '백귀의 문',
    kind: 'risk',
    risk: '이번 판 최종 배수 ×0.68',
    reward: '파산당 공덕 +2 · 다음 굿당 무료 리롤 +1 · 귀기 +1',
    auraDelta: 1,
    fx: { multX: 0.68, bustMerit: 2, nextFreeReroll: 1 },
  },
  {
    id: 'bazaar',
    name: '장터의 문',
    kind: 'prep',
    risk: '귀기 유지 (위험 없음)',
    reward: '다음 굿당 무료 리롤 +2 · 복전 +3',
    auraDelta: 0,
    fx: { immediateBok: 3, nextFreeReroll: 2 },
  },
  {
    id: 'altar',
    name: '소지의 제단',
    kind: 'altar',
    risk: '부적 1장 소멸(영구 잔향) 또는 금간·피칠 저주 각인 (런당 최대 2회)',
    reward: '잔향(+0.5~+2.2배)·복전 또는 금간 ×2.2(3판) · 피칠 ×1.8(복전 2, 부족하면 냥 최대 5%)',
    auraDelta: 0,
    fx: { altar: true },
  },
];

export const GATE_BY_ID = Object.fromEntries(GATES.map((g) => [g.id, g]));

/** 귀기(0~5) 누적 지속 효과 — 고점 천장·희귀도 보상 중심, 과도한 공짜 복전 스노우볼 차단 (n=600 쌍대 95% CI ±8%p 균형) */
export const GHOST_AURA_TIERS = [
  { level: 0, label: '평온',     desc: '귀기 없음',                           winBokBonus: 0, plusMult: 0,   rareBoost: false, freeReroll: 0, forceRare: false },
  { level: 1, label: '귀기 1단', desc: '귀기 축적 중 (3단부터 배수 공명)',    winBokBonus: 0, plusMult: 0,   rareBoost: false, freeReroll: 0, forceRare: false },
  { level: 2, label: '귀기 2단', desc: '굿당 희귀 부적 등장률 상승',          winBokBonus: 0, plusMult: 0,   rareBoost: true,  freeReroll: 0, forceRare: false },
  { level: 3, label: '귀기 3단', desc: '영구 배수 +0.4 공명 · 희귀도 상승',   winBokBonus: 0, plusMult: 0.4, rareBoost: true,  freeReroll: 0, forceRare: false },
  { level: 4, label: '귀기 4단', desc: '영구 배수 +0.8 공명 · 희귀도 상승',   winBokBonus: 0, plusMult: 0.8, rareBoost: true,  freeReroll: 0, forceRare: false },
  { level: 5, label: '귀기 만개', desc: '영구 배수 +1.4 공명 · 굿당 희귀 확정', winBokBonus: 0, plusMult: 1.4, rareBoost: true,  freeReroll: 0, forceRare: true },
];

export function auraEffects(aura = 0) {
  const lv = Math.max(0, Math.min(5, aura | 0));
  return GHOST_AURA_TIERS[lv];
}

/** Muse H-2: 소지의 제단 희생 가치 비례 보상 (귀한 부적·변형을 바칠수록 영구 잔향과 복전이 커진다) */
export function altarRewardFor(talisman, def) {
  const rar = Math.max(1, Math.min(5, (def?.rarity | 0) || 1));
  const table = [
    null,
    { echo: 0.5, bok: 4 },   // 1 일반
    { echo: 0.8, bok: 6 },   // 2 고급
    { echo: 1.3, bok: 9 },   // 3 희귀/전설
    { echo: 1.8, bok: 12 },  // 4 금기
    { echo: 1.8, bok: 12 },  // 5 신물
  ];
  const base = table[rar] || table[2];
  const edBonus = talisman?.ed ? 0.4 : 0;
  return {
    echo: Math.round((base.echo + edBonus) * 10) / 10,
    bok: base.bok,
    rarity: rar,
    hasEd: !!talisman?.ed,
  };
}

/** 다음 판 귀문 3개 추첨: 안전 문(잔잔한 문) 1개 항상 보장 + 서로 다른 위험/제단/장터 문 2개 (초반 1~2런은 소지 제단 보류 · Grok W3 H-2) */
export function rollGates(game, opts = {}) {
  const seed = String(game?.seed || '0');
  const panNo = (game?.stats?.pans | 0) + 1;
  const round = game?.nextRound || ((game?.round || 1) + 1);
  let h = 2166136261 >>> 0;
  const key = `${seed}|gate|${round}|${panNo}`;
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

  const out = [GATE_BY_ID.calm]; // 안전 문 1개 항상 보장
  const banGates = new Set(game?.taboo?.fx?.banGates || []);
  const riskPool = [GATE_BY_ID.greed, GATE_BY_ID.blaze, GATE_BY_ID.horde].filter((x) => !banGates.has(x.id));
  const lastId = game?.lastGateId || '';
  const availRisk = riskPool.filter((x) => x.id !== lastId);
  const firstRisk = availRisk[Math.floor(rnd() * availRisk.length)] || riskPool[0] || GATE_BY_ID.horde;
  out.push(firstRisk);

  const runs = opts?.runs ?? 99;
  const canAltar = runs >= 2 && (game?.talismans?.length || 0) >= 2 && (game?.altarUsed | 0) < 2;
  const preBoss = !!(game?.bossAt && game.bossAt(round)) || panNo === 4 || panNo === 9;

  if (canAltar && (panNo === 3 || panNo === 5 || panNo === 7 || rnd() < 0.42)) {
    out.push(GATE_BY_ID.altar);
  } else if (preBoss) {
    out.push(GATE_BY_ID.bazaar);
  } else {
    const secondPool = [...riskPool.filter((x) => x.id !== firstRisk.id), GATE_BY_ID.bazaar];
    out.push(secondPool[Math.floor(rnd() * secondPool.length)]);
  }
  return out;
}
