// Wave 6 / 6d: 「금기의 밤 10종 (Taboo Night Challenges)」 (Balatro 챌린지 모드 · KEI TOP 5 명세)
// 공정 고정 조건: 삼신할미 고정 · 저승 3단계 고정 · 공덕 영구 강화/명부/서약/맡긴 부적 제외 · r261 백귀 AI / rateAt*1000 자릿세 / warnGo=2 절대 불변

const t = (id, order, name, stars, needWins, rule, bonus, banNote, tip, fx, ban = null) => ({
  id, order, name, stars, needWins, rule, bonus, banNote, tip, fx, ban,
});

export const TABOO_STAKE = 3;

export const TABOOS = [
  t('t09_mimic', 1, '장산범의 밤', 3, 0,
    '2~5라운드 모든 우두머리가 [흉내 울음(부적 잠재우기)]을 함께 쓴다.',
    '없음',
    '없음',
    '제웅 부적으로 보스 저주를 막거나, 부적 칸을 채워 잠김 확률을 분산시켜라.',
    { extraSleepBoss: true }),

  t('t04_nogwang', 2, '암흑의 밤', 3, 0,
    '덱의 모든 광이 같은 달 피로 바뀐다. (수금 ×0.58)',
    '없음',
    '광 계열 부적 전부 금지',
    '피·띠·열끗 3세트와 비법 성장을 묶고 고 배수로 ×0.58 감쇄를 돌파하라.',
    { noGwang: true, payX: 0.58 },
    (x) => x.group === '광'),

  t('t08_fragile', 3, '깨지는 부적의 밤', 3, 0,
    '장착한 모든 부적이 4판을 치면 금이 가 부서진다.',
    '매 판 승리 시 복전 +2 추가',
    '없음',
    '만료 직전 부적은 되팔거나 제단에서 영구 잔향으로 갈아 태워 이득으로 바꿔라.',
    { fragilePans: 4, winBokBonus: 2 }),

  t('t05_smallhand', 4, '좁은 손의 밤', 3, 0,
    '매 판 첫 손패가 3장 적게 들어온다 (기본 7장).',
    '없음',
    '탐욕의 문 제외',
    '손패 보충 부적(부채·여진·여우꼬리)이나 4장 이하 배수(마지막 초)를 노려라.',
    { handDelta: -3, banGates: ['greed'] }),

  t('t06_bare', 5, '빈 굿당의 밤', 3, 0,
    '굿당 진열이 3칸으로 줄어든다.',
    '매 판 승리 시 복전 +2 추가',
    '없음',
    '남는 복전으로 신줏단지·리롤과 핀 고정을 활용해 갈래 세트 3장을 압축하라.',
    { shopSet: 3, winBokBonus: 2 }),

  t('t07_curse', 6, '저주의 밤', 4, 2,
    '저주패 4장 시작 · 부정풀이 1장씩 소각 (기본 수금 ×0.78)',
    '품은 저주패 1장당 수금 +8% (4장 유지 시 ×1.03 회복)',
    '없음',
    '모두 태우면 ×0.78로 깎인다 — 1~2장만 태워 손패를 트고 남은 저주로 화력을 지켜라.',
    { startCurses: 4, burnOneCurse: true, payX: 0.78, cursePayBonus: 0.08 }),

  t('t02_twoslot', 7, '외줄 부적의 밤', 4, 2,
    '부적 장착 칸이 2칸으로 고정된다.',
    '모든 수금 ×1.60',
    '혼 계약서 금지',
    '2칸에 곱연산 핵심 부적과 합굿 신물·제단 각인을 집중시켜 고점을 뚫어라.',
    { slotsSet: 2, payX: 1.60 },
    (x) => x.id === 'soulbond'),

  t('t10_eight', 8, '여덟 판의 새벽', 4, 4,
    '결승 연장이 2차까지만 허용된다 (총 8판 기한).',
    '없음',
    '없음',
    '초반 3판에 갈래 3세트(삼합 주사 ×1.5)를 세우고 4~7판에 2~3고로 조기 격파하라.',
    { overtimeMax: 2, maxPans: 8 }),

  t('t01_nogo', 9, '무고(無고)의 밤', 5, 4,
    '고를 부를 수 없다 — 오직 0고 스톱만으로 승부한다.',
    '무고 수금 ×1.45 보정 · 2고 필수 규칙 무효',
    '화염의 문 제외',
    '놋쇠 징·냥 세트(남은 손패)와 곱연산 부적·제단 각인으로 단판 화력을 끌어올려라.',
    { noGo: true, payX: 1.45, banGates: ['blaze'] }),

  t('t03_common', 10, '평민 부적의 밤', 5, 6,
    '일반(1등급) 부적만 등장한다 (희귀·전설·금기·합굿 금지).',
    '전설·희귀 보상 단지 대신 복전 +6 지급',
    '2등급 이상 부적·합굿 전부 금지',
    '비법 단수·덱 손질(달 축복/쌍피)과 제단 잔향·저주 각인으로 1등급 한계를 넘어라.',
    { commonOnly: true, fallbackGiftBok: 6 },
    (x) => (x.rarity | 0) >= 2),
];

export const TABOO_BY_ID = Object.fromEntries(TABOOS.map((x) => [x.id, x]));

export const TABOO_MASTER_TITLES = [
  { tier: 3, min: 10, title: '십대금기 대무당' },
  { tier: 2, min: 6,  title: '금기 파쇄자' },
  { tier: 1, min: 3,  title: '금기 탐구자' },
];

/** 제패한 금기의 밤 종류 수에 따른 영구 금기 마스터 칭호 */
export function tabooMasteryTitle(meta) {
  const n = tabooClearedCount(meta);
  const hit = TABOO_MASTER_TITLES.find((x) => n >= x.min);
  return hit ? { ...hit, count: n } : { tier: 0, min: 0, title: '', count: n };
}

/** 메타 기준 금기의 밤 진입 해금 여부 (1회 이상 제패 또는 저승 1단계 해금) */
export function tabooModeUnlocked(meta, forceAll = false) {
  if (forceAll) return true;
  return ((meta?.stats?.wins | 0) >= 1) || ((meta?.stakeMax | 0) >= 1);
}

/** 제패한 금기 종류 수 */
export function tabooClearedCount(meta) {
  const tw = meta?.tabooWins;
  if (!tw || typeof tw !== 'object') return 0;
  return TABOOS.filter((x) => (tw[x.id]?.wins | 0) > 0).length;
}

/** 개별 금기 해금 여부 */
export function isTabooOpen(taboo, meta, forceAll = false) {
  if (!taboo) return false;
  if (forceAll) return true;
  if (!tabooModeUnlocked(meta, false)) return false;
  return tabooClearedCount(meta) >= (taboo.needWins | 0);
}
