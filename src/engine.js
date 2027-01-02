import { soul, openTown, sitDown, closeHand, witnessRobbery, settlePot } from './people.js?v=r351';
import { recordStop } from './stopReview.js?v=r351';
import { snapshotGo } from './goReview.js?v=r351';
// 할머니의 비밀 화투방: 100인 백귀야행 고스톱 — 순수 게임 엔진 (DOM 없음 · 브라우저/Node 공용 · 시드 결정론)
import { GV, BOOK_BY_ID, JARS, partsOf } from './data/growth.js?v=r351';
import { newBooks, bookBonus, bookLevel, bookItem, openBooks, learnBook, jarItem, openJar, pickJar, skipJar, skullX, skullCount, skullInfo, fusions, fuseHint, fuse } from './growth.js?v=r351';
import { GD, GD_R97, LEGACY_GD, GUARDIANS, GUARDIAN_BY_ID } from './data/guardians.js?v=r351';
import { shopWeight } from './shrine.js?v=r351';
import { CARDS, CARD_BY_ID, PUBLIC_BONUS, BLANK_CARD, SPECIAL_CARDS, SPECIAL_BY_ID, cardDef } from './data/cards.js?v=r351';
import { installBonus, bonusStall as stall } from './bonus.js?v=r351';
import { BONUS, BONUS_BY_ID, isSplitBonus, SETS as BONUS_SETS, bonusPrice } from './data/bonus.js?v=r351';
import { BOSSES, FINALISTS, BOSS_BY_ID, FINAL_BOSS, DEFAULT_BOSS_PLAN, GHOSTS, BOSS_TWIN, facesFromKinds, PORTRAIT_COUNT } from './data/ghosts.js?v=r351';
import { GOALS, MAX_PANS, trialNumber, newTrial, progress, sealing, sealSlot, countHeat, tieHand, isTied } from './trials.js?v=r351';
import { TALISMANS, TALISMAN_BY_ID, TV, RARITY, EDITIONS, DECK_OPS, PERMA_MAX, SV, SETS } from './data/relics.js?v=r351';
import { countOf, groupCount, setsOf, providers, runScoreTalismans, growthLabel, orderWeight, isOf, millFood, SCORE, NO_MILL } from './talismans.js?v=r351';
import { PACT_BY_ID, NO_PACT } from './data/pacts.js?v=r351';
import { GATE_BY_ID, auraEffects, altarRewardFor } from './data/gates.js?v=r351';
import { TABOO_BY_ID } from './data/taboo.js?v=r351';

// ───────────────────────── 설정 (밸런스 테이블) ─────────────────────────
export const CFG = {
  ghosts: 99,
  sets: 32, // 48장 × 32벌 = 1536장. 산 백귀가 모두 한 장씩 뒤집으므로 한 바퀴에 백 장쯤 준다: 열세 바퀴를 돌아도 마르지 않는다
  handSize: 10, gwang0: 0.35, pi0: [2, 7], // 판이 열릴 때 광을 한 장 쥔 백귀의 몫과 쥔 피(뭉치). 그 뒤로는 바닥에서 먹은 만큼 는다
  floorSize: 8, floorMin: 9, floorMax: 11, // 한 바퀴가 끝난 바닥은 floorMin~floorMax 장.
  bonusPub: 2.5, bonusOwn: 1, /* 보너스 피 가운데 날 자격에 드는 몫 */ bonusRun: [8, 3], 
  // 할머니의 도움: 첫 세 라운드의 첫 손에 할머니 전용 보너스를 한 장씩 빌려준다. helpMode 는 누구를 돕는가: wins 제패를 helpWins 번 할 때까지의 모든 런 · all 모든 런 · first3 첫 세 런 · off
  help: ['h_bojagi', 'h_buchae', 'h_binyeo'], helpMode: 'wins', helpWins: 3, helpLater: ['h_bojagi2', 'h_bojagi3'], helpLate: 3, /* 첫 런의 맨 첫 판에서는 이 차례가 시작될 때 건넨다: 짝 맞추기를 먼저 배우고 첫 연쇄를 터뜨린다 */ helpBy: [3, 3, 3], /* 대표 확정: 세 번 제패할 때까지 모든 런에서 세 라운드. 제패를 0번·1번·2번 한 사람의 런에서 빌려주는 라운드 수. 한 번 제패한 사람은 판마다 helpLater 의 첫째, 두 번 제패한 사람은 둘째를 빌린다 */ rentHelpWins: 1, /* 제패를 이만큼 할 때까지는 2라운드 자릿세도 한 번 대 준다 */
  bonusP: [0.08, 0.0005, 0.5], bonusHandMax: 14, bonusChainMax: 40, // 공용 보너스는 48장 한 벌에 몇 장 · 한 런에 섞이는 내 보너스: 여덟 장에, 모은 석 장마다 한 장 더 · 내 보너스가 나올 확률: [바탕, 이번 런에 섞인 장수의 제곱마다 더, 천장]. 첫 손의 자리마다 한 번, 내 차례에 덱을 뒤집을 때 한 번 굴린다(한 장도 안 나올 수 있다) · 이보다 손이 많으면 더 받지 않는다 · 한 차례의 연쇄 천장
  slots: 5, slotsMax: 9, pouch: 4,
  win: 7, // 나는 점수. 나와 모든 백귀가 언제나 이 점수에 난다
  get stopScore() { return this.win; }, // 내가 고/스톱을 외칠 수 있는 최소 '내 족보' 점수. 빼앗은 피는 세지 않는다
  firstPpukPts: 3,
  instantPts: 7, // 총통(첫 손에 같은 달 넷)과 한 판에 뻑 세 번이 주는 점수. 곧바로 날 수 있다
  nagariMax: 8, // 나가리가 이어질 때 다음 판이 불어나는 천장. 한 번에 두 배씩
  stolenOwn: 1, // 빼앗은 피 가운데 내 족보로 쳐 주는 몫
  get ghostStopScore() { return this.win; },
  pibakPi: 7,
  // 판돈은 한 사람의 1점 값이다. 저승 2~5단계는 저승 1단계의 판돈과 백귀 밑천을 함께 키운다.
  rate: 1, rateByRound: [0, 1, 2, 3, 4, 5, 10],
  underworldRate: [0, 5, 8, 10, 20, 30, 100],
  stakeScale: [1, 2, 3, 10, 30, 100],
  rentPoints: 1000,
  overtimeRate: 2, // 결승 연장이 한 차 늘 때마다 점당 냥이 커지는 배율 (10판 누적제: 1× → 2× → 4× → 8× → 16×)
  finalRound: 6,
  quota: [99, 77, 54, 34, 18, 8, 0], // 라운드 종료 후 남는 백귀 수 상한
  tableBase: [0, 0, 2500, 4000, 8000, 32000, 128000], // 빚쟁이 밑천과 족보 깨기 상금의 기존 기준
  stakesUp: [1, 1, 5, 4.2, 6, 4.5, 1], // 라운드가 열릴 때 산 백귀의 판돈이 뛰는 배율 (밤이 깊어 갈수록 판이 커진다)
  revFloor: [0, 0, 46, 34, 24, 14, 14], // 원귀의 귀환: 라운드가 열릴 때 산 백귀가 이보다 적으면 파산했던 백귀가 그 수만큼 돌아온다 (뒤로 갈수록 정원에 가깝게)
  sweepSkip: 4, // 이 라운드부터는 다 쓸면 염라가 곧바로 내려온다
  revNyang: [0, 0, 12000, 52000, 190000, 580000, 1200000], revSpread: 0.25, // 돌아온 백귀가 들고 오는 밑천과 그 들쭉날쭉
  debtors: [0, 0, 0.15, 0.25, 0.5, 0.75, 0], debtPurse: [0.015, 0.3], // 노름빚: 라운드가 열릴 때 산 백귀 가운데 가장 가난한 이 몫이 빚쟁이가 된다 · 그 지갑은 자릿세의 몇 배인가(가난한 놈부터 부자까지 같은 비율로 벌어진다)
  potShare: 0.5, // 컷오프로 밀려난 백귀의 판돈 가운데 산 백귀가 나눠 갖는 몫
  // 판돈 계급: [마릿수, 최소, 최대, 속도계급] — 약한 순서. 라운드가 지날수록 두둑한 놈만 남는다.
  cohorts: [[35, 600, 1200, 0], [26, 1200, 2250, 0], [18, 2250, 3750, 1], [10, 3750, 6750, 2], [3, 9000, 13500, 2], [2, 15000, 24000, 3]],
  bossWallet: {2: 9500, 3: 18000, 4: 36000, 5: 70000, 6: 170000},
  gaepyeong: 0, // 개평은 없다. 나가리면 다음 판이 두 배다
  priceBase: 0.9, priceGrow: 1.7, // 굿당 값의 배율 · 다시 뽑는 값이 라운드마다 비싸지는 폭
  moneyGrow: 1.45, // 광값·이자처럼 '라운드마다 4할씩' 오르는 돈
  botSide: 1, // 봇: 부적이 아닌 물건은 남는 냥의 이 몫 안에서만 산다
  priceRound: [1, 1, 1.7, 3.2, 16, 50, 80], // 라운드별 굿당 값의 배수. 냥이 불어나는 만큼 후반에 가파르다
  buyUp: [1, 2, 2, 2, 2, 2, 2], // 복전 지갑이 도입되기 전 냥 전용 저장본의 가격 배수
  rerollGrow: 2, rerollKeep: 0, // 한 굿당에서 다시 뽑을 때마다 그 값이 뛰는 배수 · 다시 뽑아도 남는, 올라 있던 값의 몫
  rerollBase: 1000, // 굿당을 다시 뽑는 값: 한 굿당에서 거듭할수록, 라운드가 지날수록 비싸진다
  startNyang: 6000,
  sellRate: 0.5,
  lottoStake: 50,
  lottoBaseP: 0.3, lottoMaxP: 1,
  seats: 4, // 판마다 앉는 자리. 맨 끝자리에서 손에 광이 있을 때만 광을 팔 수 있다
  lottoFee: [0, 40000, 85000, 100000, 130000, 480000, 0], // 라운드별 광값: 광을 팔면 백귀들이 물어 주는 냥. 장수와 상관없다.
  lottoPayout: { 1: 60, 2: 240, 3: 1250 }, // 매일 한 번 긁는 시주함 로또의 배당 (판돈 lottoStake)
  goKeep: 0, breakPrize: 0, // 재 보려고만 둔 스위치(기본 끔): 고 뒤에 스톱하면 고마다 런 내내 +배 · 앞선 놈의 족보를 깨면 다음 자릿세의 이만큼을 상으로
  bonusMeet: 8, // 보너스패를 이만큼 섞었으면 보너스를 듣는 부적 여섯도 한 갈래로 끌리고, 둘째 굿당까지 하나는 꼭 놓인다
  setPull: 4, setCap: 4, setLead: 2, setShare: 0.5, // 부적의 묶음: 이번 런의 보너스와 붙인 부적을 함께 세어, 한 장마다 이만큼 더 잘 진열된다(setCap 장까지). 가장 많은 묶음이 setLead 장 이상이면 앞 석 장에 한 장은 꼭 보인다
  kinPull: 4, kinCap: 3, // 이미 붙인 부적과 같은 갈래가 한 장마다 이만큼 더 잘 진열된다 (세 장까지)
  // 백귀의 솜씨: r261 순정 고정 (대표님 확정: 백귀 솜씨·자릿세·굿당 물가는 건드리지 않고 오직 클리어 조건인 결승 목표 수금으로만 발라트로식 난이도 조정)
  skill: [0.06, 0.25, 0.6, 0.95], skillFace: 0.05, skillFinal: 1.6, skillOvertime: 1.5, skillNight: [1, 0.7, 0.8, 1.6, 8, 14, 32], loopSkill: 0.17, loopCurve: 1.8, lapLook: [0, 3, 3, 4, 16, 32, 48], loopLook: 4, yeomEye: 4, yeomAlone: 1, yeomPlays: 3, // 염라의 눈: 진짜로 오르는 1점을 이만큼 더 친다. 0이면 여느 고수와 같다 · 계급별 솜씨 · 얼굴마다의 들쭉날쭉 · 염라 판과 연장과 무한 모드에서 실수가 줄어드는 몫 · 밤이 깊을수록(라운드마다) 실수가 줄어드는 몫 · 라운드마다 제대로 칠 때 견주는 손패 수
  stakeSpeedAt: [0, 0.1, 0.2, 0.3, 0.7, 1.3], stakeBoss: 1.6, stakeSlots: [0, 0, 0, 0, 0, 1],
  overtimeMax: 4, // 10판 누적 기한제: 1~5R(5판) + 결승 5판(본판+연장 4차 = 총 10판)
  finalPay: [0.1, 0.45, 1.2], // 결승과 연장 1·2차에서 백귀가 나면 적어도 이만큼은 문다 (가진 냥의 몫. 1을 넘으면 끝장이다)
  rivals: 3, rivalSwap: 2, // 화면이 따라가는 앞선 셋(족보를 노리는 놈들). 바깥의 놈이 이만큼 앞지르면 자리를 바꾼다
  crowdP: 0.7, crowdMax: 3, // 난장판: 차례마다 무리에서 누가 외칠 확률 · 한 판에 많아야
  rivalStun: 2, // 족보가 깨진 백귀는 스톱 예고가 풀리고 이만큼의 차례를 쉰다
  stopForced: 0.65, // 연장에서 염라가 시킨 고를 채우는 동안의 스톱 확률
  riskN: 160, riskWatch: 80, riskSure: 0.03, riskRare: 0.004, /* 표본에 안 나온 놈이 깜짝 날 몫(모두 합쳐). 고 뒤 2,438자리에서 여덟 번 났다 */  riskDeep: 60, riskEnd: 0.05, /* 이어 돌린 판에서 남은 가망이 이 밑이면 그만 돌린다 */ // 고 미리보기: 베낀 판을 두 차례까지 · 끝까지 돌리는 횟수
  stopP: 0.65, // 스톱 점수에 닿아 예고한 놈이 차례마다 정말 스톱을 외칠 확률. 고를 노리며 망설인다
  stopGo: 0.25, // 2고부터 고 한 번마다 그 확률에 더한다
  goX: [1, 2, 4, 8], // 고의 배수: 첫 고 · 두 번째 · 세 번째. 그 뒤로는 고마다 두 배
  aweStep: 10, aweMax: 3, aweFrom: 30, aweX: [1, 0.75, 0.6, 0.5], // 기세: 결승에서 내 점수가 제패에 드는 점수의 aweFrom 배를 넘으면 첫 단, 그 뒤 aweStep 배마다 한 단 · 많아야 aweMax 단 · 단마다 백귀가 먼저 날 확률에 곱하는 몫
  shed: 2, // 저격하던 강탈에 맞은 백귀가 버리는 패의 수
  fitRounds: 3, // 첫 굿당과 승리한 초반 굿당은 자릿세를 남기고 살 수 있는 부적을 우선 진열한다
  dokbakShare: 0.25, // 독박: 벌금과 가진 냥의 이 몫 가운데 큰 쪽
  goStep: 1, // 고를 외친 뒤 내 족보가 이만큼만 더 오르면 다시 묻는다
  // 백귀의 고: 예고한 백귀는 차례마다 스톱과 고 가운데 하나를 고른다. 스톱할 확률 = stopP(와 stopGo) + 성격 + 제가 부른 고마다 ghostGoUp + 내 손패가 ghostLateHand 장 이하면 ghostLate
  warnGo: 2, // 고를 부른 뒤에도 예고 없이 같은 턴 즉사 고박을 막기 위해 1턴 예고를 유지한다(이미 예고한 백귀는 바로 스톱 가능)
  ghostTemper: [0.15, 0, -0.12], ghostGoUp: 0.15, ghostLate: 0.15, ghostLateHand: 2, ghostGoX: [1, 1.5, 2, 3, 4], goBakX: 2, // 성격 셋(겁쟁이 · 보통 · 욕심쟁이) · 고를 부르고 난 백귀에게 내가 더 내는 배수 · 고를 부른 백귀를 두고 내가 먼저 나면 그 백귀가 더 내는 배수(고박)
  gobakP: [1, 0.25, 0.11, 0.05, 0.03, 0.01, 0.01, 0], // 고를 외칠 때 남은 손패 수마다 고박으로 끝난 비율 (봇이 친 판에서 잰 어림값)
  goEnrage: [0.15, 0.15, 0.15, 0.15, 0.15], // 스스로 고를 외칠 때마다 [첫 고, 두 번째, 세 번째부터]: 백귀들이 독이 올라 그만큼 실수가 준다
  aimNear: 12, aimDeep: 6, aimRandom: [3, 1], aimPoor: 10, aimTop: 6, aimLeak: 0.5, // 조준이 차례마다 하는 일: 피박 기준에서 몇 장 위까지 떨굴지 · 기준보다 몇 장 아래로 떨굴지 · 무작위로 뜯을 명[내 피가 aimPoor 장 미만, 이상] · 저격은 몇 명에 하나꼴로 누를지(적어도 3명) · 눌러도 점수가 새어 나갈 확률 · 역습으로 한 장씩 되뜯을 도둑 수
  heirloomRate: 0.5, // 다음 도전 첫 굿당에 맡긴 한 장. 복전으로 환산한 정가를 기준으로 내림한다.
  overMerit: 3, overDigits: 5, overMax: 30, // 넘친 점수의 상: 자리마다 공덕 · 한 번에 쳐 주는 자리 · 한 런에 받는 몫
  spillMax: 9, spillEd: 0.5, // 백귀들이 내야 할 돈이 지갑에서 나온 돈의 2배, 4배, 8배…가 될 때마다 한 단: 다음 굿당의 공짜 다시 뽑기 하나와 변형 기운 하나가 번갈아 붙는다 · 많아야 몇 단 · 변형 기운 하나마다 진열 부적의 변형 확률이 늘어나는 몫
  halfDead: 0.5, // 반죽음: 스톱 한 번에 지갑의 이 몫을 잃고도 살아남은 백귀
  vaultFloor: [0, 0, 0.05, 0.15, 0.4, 0.6, 0.8], // 진 런도 멀리 갈수록 남긴다: 닿은 라운드마다 다음 일반 보너스패 한 장 값의 이만큼은 시주함에 남는다. 4라운드에서 진 런 세 번이면 한 장이다
  vaultRate: 0.025, // 수금한 냥 가운데 시주함에 남는 몫
};
export const SAFE = Math.floor(Number.MAX_SAFE_INTEGER / 4); // 무한 모드에서도 셈이 어긋나지 않는 돈과 점수의 천장

/** 판 시작 「삼신 점괘 3패」 테이블 (한국 무속 판타지 신탁 — 카지노 슬롯 외형/용어 미사용) */
export const ORACLE_POOL = [
  { id: 'gold',   w: 22, tier: '대길',   name: '황금 광패',   desc: '이번 판 수금 ×2배',             payX: 2, cards: ['c01_1', 'c03_1', 'c12_1'] },
  { id: 'bomb',   w: 18, tier: '길',     name: '화약 폭탄패', desc: '저승 폭탄 1장 무료 투하',        bomb: 1, cards: ['c03_1', 'c03_1', 'c11_1'] },
  { id: 'piggy',  w: 18, tier: '길',     name: '복돼지 풍년', desc: '백귀 지갑 ×2배 · 복전 +2',      walletX: 2, bok: 2, cards: ['c08_1', 'c08_1', 'c01_1'] },
  { id: 'fever',  w: 12, tier: '대길',   name: '도깨비 광기', desc: '1고 이상 스톱 시 수금 ×3배',    goPayX: 3, cards: ['c11_1', 'c11_1', 'c12_1'] },
  { id: 'shield', w: 12, tier: '길',     name: '삼신 호신패', desc: '이번 판 백귀 스톱 1회 방어',    shield: 1, cards: ['c01_1', 'c11_1', 'c01_1'] },
  { id: 'divine', w: 8,  tier: '초대길', name: '삼광 신내림', desc: '수금 ×3배 · 보너스패 1장',      payX: 3, bonus: 1, cards: ['c01_1', 'c03_1', 'c08_1'] },
  { id: 'calm',   w: 10, tier: '평길',   name: '고요한 밤',   desc: '평온한 화투판',                 calm: true, cards: ['c12_1', 'c03_1', 'c11_1'] },
];
const ORACLE_TOTAL_W = ORACLE_POOL.reduce((a, x) => a + x.w, 0);
export function rollOracle(seedKey) {
  let n = hashSeed(seedKey) % ORACLE_TOTAL_W;
  for (const o of ORACLE_POOL) { if (n < o.w) return { ...o }; n -= o.w; }
  return { ...ORACLE_POOL[0] };
}

/** 저승 k단계에서 어려워지는 것. rent·speed 는 할증의 몫(0.2 = 20%), slots 줄어드는 부적 칸, text 화면에 쓸 한 줄 */
export function roundPrice(round, stake = 0) {
  const r = Math.min(CFG.finalRound, Math.max(1, round | 0));
  return stake > 0 ? CFG.underworldRate[r] * CFG.stakeScale[stake] : CFG.rateByRound[r];
}
export function initialNyang(stake, guardian, perma = {}, bonus = 0) {
  const base = CFG.startNyang * roundPrice(1, stake);
  return (base + (perma.p_purse || 0) * 2500 + (bonus || 0)) * (GD[guardian]?.nyang || 1);
}
export function stakeInfo(k = 0) {
  k = Math.max(0, Math.min(5, k | 0));
  const speed = CFG.stakeSpeedAt[k], slots = CFG.stakeSlots[k];
  const rates = Array.from({length:CFG.finalRound}, (_,i) => roundPrice(i+1,k));
  const range = rates[0].toLocaleString('ko-KR') + '→' + rates.at(-1).toLocaleString('ko-KR') + '냥';
  const goal = k ? trialNumber(GOALS[k]) + '냥' : '800만 냥';
  return { k, rates, range, speed, slots, goal: GOALS[k] || 0, bossRule: k > 2,
    text: k ? '새벽까지 ' + MAX_PANS + '판 누적 ' + goal + ' · 점당 ' + range + ' · 대여패 없음' +
      (k > 2 ? ' · 보스 룰 하나 더' : '') + (slots ? ' · 부적 칸 하나 적다' : '') : '입문 밤 · 염라 소환 800만 냥' };
}

/** 엔진이 차례마다 저절로 고르는 세 가지 일. 사람이 고르지 않는다 */
export const TARGET_MODES = [
  { id: 'pibak', name: '피박 노리기', desc: '피가 모자란 백귀는 피박이라 냥을 2배로 낸다. 차례마다 그 언저리에 있는 백귀의 피를 떨어뜨려 피박으로 만든다. 강탈이 터지면 남은 피까지 빼앗는다. 피로 점수가 났을 때(10장부터) 좋다.' },
  { id: 'top', name: '1위 저격', desc: '점수 1위부터 여섯에 하나꼴(적어도 3명)로 눌러, 고수도 절반은 아무 패나 치게 만든다. 강탈이 터지면 상위 10명이 아끼는 패를 2장씩 버린다. 백귀가 먼저 날 것 같을 때 좋다. 급소: 스톱을 예고했을 때 막 바꾸면 예고가 풀린다.' },
  { id: 'random', name: '무작위', desc: '내 피가 10장이 안 되면 차례마다 아무 백귀 3명에게서 피를 한 장씩 뜯는다. 강탈이 터지면 6명에게서 3장씩 더 뜯는다. (백귀가 24명 아래면 넷 중 하나꼴) 피가 모자랄 때 좋다. 피가 10장을 넘으면 앞선 백귀 하나가 모으던 패를 떨군다.' },
];

/** 앞선 세 명이 노리는 족보. of 장을 모으면 pts 점 */
export const PLANS = {
  godori: { name: '고도리', pts: 5, of: 3, ids: ['c02_1', 'c04_1', 'c08_2'] },
  hong: { name: '홍단', pts: 3, of: 3, ids: ['c01_2', 'c02_2', 'c03_2'] }, cheong: { name: '청단', pts: 3, of: 3, ids: ['c06_2', 'c09_2', 'c10_2'] }, cho: { name: '초단', pts: 3, of: 3, ids: ['c04_2', 'c05_2', 'c07_2'] },
  gwang: { name: '삼광', pts: 3, of: 3, ids: ['c01_1', 'c03_1', 'c08_1'] },
  pi: { name: '피', pts: 1, of: 10, ids: [] },
};
const SLOT = {}; ['hong', 'cheong', 'cho', 'godori'].forEach((k, j) => PLANS[k].ids.forEach((id, i) => { SLOT[id] = j * 3 + i; })); // 단과 고도리의 자리 열둘. 백귀마다 자리의 장수를 두 비트씩 적는다

const RISK = new WeakMap(); let RISK_LAST = null; // 마지막으로 센 위험. RISK_LAST 는 같은 판을 새로 불러와 다시 물을 때 쓴다(일꾼은 물음마다 판을 불러온다)

// ───────────────────────── 시드 난수 ─────────────────────────
export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str);
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// 고 직전 큰 숫자와 같은 반올림. 내 고박을 덜 겪게 하기 위한 백귀 뒷패 가중치다.
// 2026-12-28 대표 확정: 33% 이하 경계 상향 + 기존 완화치 대비 50% 추가 완화(33% 미만 고박 웬만하면 방지)
export function backMatchCut(risk) {
  if (!(risk > 0) || !Number.isFinite(risk)) return 0;
  const shown = Math.max(1, Math.round(risk * 100));
  if (shown > 33) return 0;
  const target = shown < 5 ? 0.05 + (shown - 1) * (1.0 - 0.05) / 4 : shown * 0.2;
  return 1 - target / shown;
}
export class Rng {
  constructor(seed) { this.s = (typeof seed === 'number' ? seed : hashSeed(seed)) >>> 0; }
  next() {
    this.s = (this.s + 0x6D2B79F5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n) { return Math.floor(this.next() * n); }
  range(a, b) { return a + Math.floor(this.next() * (b - a + 1)); }
  pick(arr) { return arr[this.int(arr.length)]; }
  shuffle(arr) { for (let i = arr.length - 1; i > 0; i--) { const j = this.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; }
}

/** 이 사람의 런을 할머니가 돕는가. wins 지금까지의 제패 수 · runs 지금까지 끝낸 런 수. 모르면(넘기지 않으면) 돕지 않는다 */
/** 할머니가 몇 라운드까지 빌려주는가: 제패할수록 준다 */
export function helpRounds(wins) { const l = CFG.helpBy; return CFG.helpMode === 'wins' && Number.isFinite(wins) ? l[Math.min(Math.max(0, wins), l.length - 1)] : CFG.help.length; }
export function helps(wins, runs) { const m = CFG.helpMode; return m === 'all' ? true : m === 'first3' ? Number.isFinite(runs) && runs < 3 : m === 'wins' ? Number.isFinite(wins) && wins < CFG.helpWins : false; }
export function dailySeed(date = new Date()) {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `일일-${y}${m}${d}`;
}

// ───────────────────────── 족보 점수 계산 ─────────────────────────
const VALUE_ORDER = { gwang: 4, yeol: 3, tti: 2, pi: 1 };
/** 손패의 장수. 폭탄 뒤의 헛패는 세지 않는다 */
const handN = (l) => { let n = l.length; for (let k = 0; k < l.length; k++) if (l[k] && l[k].blank) n--; return n; };
function cardValue(c) { return c.curse ? 0 : VALUE_ORDER[c.type] * 10 + (c.piValue || 0); }
const byMonth = (a, b) => (a.month || 99) - (b.month || 99) || cardValue(b) - cardValue(a);
const r2 = (x) => Math.round(x * 100) / 100;
/** 기본값을 부적 값으로 바꾸되, 메아리로 겹치면 같은 비율로 한 번 더 */
const up = (base, v, n) => (n > 0 ? base * Math.pow(v / base, n) : base);

export function gwangPoints(g, rain) {
  if (g < 3) return 0;
  if (g === 3) return rain > 0 ? 2 : 3;
  if (g === 4) return 4;
  if (g < 10) return 15 + (g - 5) * 7;
  if (g < 20) return 50 + (g - 10) * 20;
  return 250 + (g - 20) * 30;
}
export function gwangLabel(g, rain) {
  if (g === 3) return rain > 0 ? '비삼광' : '삼광';
  if (g === 4) return '사광';
  if (g === 5) return '오광';
  if (g >= 20) return g === 20 ? '이십광' : `이십광 +${g - 20}`;
  if (g >= 10) return g === 10 ? '십광' : `십광 +${g - 10}`;
  return `${g}광`;
}

/** 고 배수: CFG.goX 의 1고 ×2 · 2고 ×4 · 3고 ×8. 그 뒤로도 고마다 ×2 */
export function goMult(go) { const a = CFG.goX, n = a.length - 1; return go <= 0 ? 1 : go <= n ? a[go] : a[n] * Math.pow(2, go - n); }
/** 피 점수: 열 장에 1점, 그 뒤로 한 장에 1점씩 끝까지 */
export function piPoints(pi) { return pi < 10 ? 0 : pi - 9; }
/** 국진(9월 열끗): 열끗과 쌍피 가운데 점수가 높은 쪽으로 저절로 센다. 열끗 y장(그 가운데 국진 n9장)과 피 pi장에서 쌍피로 돌릴 국진의 수. 같으면 열끗으로 둔다. y5 열끗이 점수가 되기 시작하는 장수 · noYeol 열끗이 아무 점수도 못 되는가 · x7 열끗 일곱 장(멍따)의 배수. 백귀에게는 멍따가 없어 1이다 */
export function gukjin(y, n9, pi, y5 = 5, noYeol = false, x7 = 2) {
  let best = 0, top = -1; for (let k = 0; k <= n9; k++) { const e = y - k, v = ((noYeol || e < y5 ? 0 : e - y5 + 1) + piPoints(pi + 2 * k)) * (e >= 7 && !noYeol ? x7 : 1); if (v > top) { top = v; best = k; } } return best;
}
/** 내 피 장수. pan.piX(쌍피부)·pan.wine(국화주) 는 엔진이 부적에 맞춰 적어 둔다. */
export function cardPiValue(c, x = 1) {
  const v = c.piValue ?? 1;
  return v === 1 && !c.wild ? x : !c.wild ? Math.max(v, x) : v;
}
export function piCount(p) {
  const x = p.piX || 1; let n = 0;
  for (const c of p.cap.pi) n += cardPiValue(c, x);
  n += (p.stolenPi || 0) * x;
  let n9 = 0; for (const c of p.cap.yeol) if (c.month === 9) n9++;
  return n9 ? (p.wine ? n + n9 * p.wine : n + 2 * gukjin(p.cap.yeol.length, n9, n, p.y5 || 5, !!p.noYeol)) : n; // 국화주가 있으면 열끗이면서 쌍피다
}
/** 도깨비 쌍피부·국화주 부적이 피 세는 법을 바꾼다 */
function piFlags(list) {
  const d = countOf(list, 'doubleskin'), w = countOf(list, 'chrysanwine');
  return { piX: d ? Math.pow(TV.doubleskin.x, d) : 1, wine: w * TV.chrysanwine.pi, y5: setsOf(list).열끗 ? SV.열끗.min : 5, noYeol: countOf(list, 'shears') > 0 };
}

const SET_KEYS = Object.keys(BONUS_SETS);
const NOENV = { books: null, nyang: 0, slots: CFG.slots, out: 0, alive: CFG.ghosts, banished: 0, half: false, boss: false, keep: 0, pact: null, pactId: '', pactName: '', pactGrand: false, gate: null, gateName: '', altarEcho: 0, ghostAura: 0 };

/**
 * 점수 = 족보 +점 → 족보 ×배 → 부적을 왼쪽부터 하나씩(+점·+배·×배, 변형은 바로 뒤) → 최종 더하기.
 * @param p { cap:{gwang:[],yeol:[],tti:[],pi:[]}, stolenPi, go, shakes, bombs, ... } — game.pan 또는 그 복사본
 * @param relics game.relics (게임과 이어진 배열) 또는 부적 아이디 배열/집합, 또는 부적 객체 배열
 * @param env 부적이 보는 바깥 사정(냥·칸·백귀 수). game.relics 를 넘기면 저절로 채워진다.
 */
/** 점수 셈에 넣을 수 있는 판의 사본. 손패·바닥·덱은 뺀다 */
const panCopy = (p) => { const { hand, floor, deck, result, trace, ...rest } = p; rest.handCount=handN(hand||[]); rest.deckCount=deck?.length??960; return JSON.parse(JSON.stringify(rest)); };

export function calcScore(p, relics = [], env = null) {
  const game = relics._g || null;
  const list = game ? game.talismans : [...relics].map((x) => (typeof x === 'string' ? { id: x, uid: 0, ed: null, n: 0 } : x));
  const E = env ? { ...NOENV, ...env } : game ? game._env() : NOENV;
  const N = {}; for (const t of list) { N[t.id] = 1; for (const k of partsOf(t.id)) N[k] = 1; } // 신물은 품은 부적 둘도 가진 것으로 친다. 있는 것만 센다 (자주 불리는 함수라 헛걸음을 줄인다)
  const cnt = (id) => (N[id] ? countOf(list, id) : 0), set = setsOf(list);
  const own = (id) => { const t = providers(list, id)[0]; return t ? { relic: id, tuid: t.uid } : { relic: null }; };
  const lines = [], mults = [], steps = [];

  // ── 먹은 패 세기 ──
  const m = new Array(13).fill(0); let kinds = 0, maxM = 0;
  for (const k of ['gwang', 'yeol', 'tti', 'pi']) for (const c of p.cap[k]) if (c.month) { if (m[c.month]++ === 0) kinds++; if (m[c.month] > maxM) maxM = m[c.month]; }
  const g0 = p.cap.gwang.length, g = g0 === TV.lonelylight.need && cnt('lonelylight') ? 5 : g0; // 외광 부적: 넉 장이면 오광
  let rain = 0; for (const c of p.cap.gwang) if (c.rain) rain++;
  if (rain && cnt('raincoat')) rain = 0;
  const noGwang = cnt('darkmoon') > 0, noYeol = cnt('shears') > 0;
  const y = p.cap.yeol.length, tt = p.cap.tti.length;
  const b = { 2: 0, 4: 0, 8: 0 }; let y9 = 0;
  for (const c of p.cap.yeol) { if (c.bird) b[c.month]++; if (c.month === 9) y9++; }
  const rb = {}; let cheongN = 0;
  for (const c of p.cap.tti) if (c.ribbon) { rb[c.ribbon + c.month] = (rb[c.ribbon + c.month] || 0) + 1; if (c.ribbon === 'cheong') cheongN++; }
  let ssang = 0; for (const c of p.cap.pi) if (c.piValue >= 2 && !c.bonus) ssang++;
  const setOf = (k, ms, two) => { const l = ms.map((x) => rb[k + x] || 0).sort((x, z) => z - x); return l[cnt(two) ? TV[two].need - 1 : 2]; }; // 매듭·쪽빛 천·상복: 두 가지면 그 단으로 친다
  // 향로가 있으면 새 두 가지만 모여도 고도리로 친다
  const godori = noYeol ? 0 : cnt('incense') ? [b[2], b[4], b[8]].sort((x, z) => z - x)[1] : Math.min(b[2], b[4], b[8]);
  const dan = { hong: setOf('hong', [1, 2, 3], 'knot'), cheong: setOf('cheong', [6, 9, 10], 'indigo'), cho: setOf('cho', [4, 5, 7], 'mourning') };
  if (rb.bi12 && cnt('threads')) { // 청실홍실: 비띠가 가장 적게 모자란 단부터 채운다
    const need = (k, ms) => ms.filter((x) => (rb[k + x] || 0) <= dan[k]).length; let w = rb.bi12;
    for (;;) { const [k, n] = [['hong', need('hong', [1, 2, 3])], ['cheong', need('cheong', [6, 9, 10])], ['cho', need('cho', [4, 5, 7])]].sort((x, z) => x[1] - z[1])[0]; if (n > w || n === 3) break; w -= n; dan[k]++; }
  }
  const { hong, cheong, cho } = dan;
  const flags = game ? p : { ...p, ...piFlags(list) }, pi = piCount(flags), y5 = set.열끗 ? SV.열끗.min : 5;
  const guk = y9 && !flags.wine ? gukjin(y, y9, piCount({ ...flags, cap: { ...p.cap, yeol: [] } }), y5, noYeol) : 0, yl = y - guk; // guk 쌍피로 센 국진
  const go = p.go || 0, shakes = p.shakes || 0, bombs = p.bombs || 0;

  // ── 족보 +점 ──
  const gp = noGwang ? 0 : gwangPoints(g, rain), t5 = set.띠 ? SV.띠.min : 5;
  if (gp > 0) lines.push({ key: 'gwang', zone: 'gwang', label: gwangLabel(g, rain), pts: gp });
  const cut = (v) => (E.half ? Math.ceil(v / 2) : v); // 두억시니의 짓누르기
  if (yl >= y5 && !noYeol) lines.push({ key: 'yeol', zone: 'yeol', label: `열끗 ${yl}장`, ...(guk ? { note: `국진 ${guk}장은 쌍피로` } : {}), pts: yl - y5 + 1 });
  if (godori > 0) lines.push({ key: 'godori', zone: 'yeol', label: godori > 1 ? `고도리 ${godori}벌` : '고도리', pts: cut(godori * 5) });
  if (tt >= t5) lines.push({ key: 'tti', zone: 'tti', label: `띠 ${tt}장`, pts: tt - t5 + 1 });
  for (const [k, n, nm] of [['hong', hong, '홍단'], ['cheong', cheong, '청단'], ['cho', cho, '초단']]) if (n > 0) lines.push({ key: k, zone: 'tti', label: n > 1 ? `${nm} ${n}벌` : nm, pts: cut(n * 3) });
  if (pi >= 10) lines.push({ key: 'pi', zone: 'pi', label: `피 ${pi}장`, pts: piPoints(pi) });
  if (p.tong) lines.push({ key: 'tong', zone: null, label: '총통', pts: CFG.instantPts });
  if ((p.ppuks || 0) >= 3) lines.push({ key: 'sampuk', zone: null, label: '뻑 세 번', pts: CFG.instantPts });
  let base = 0, mult = 1;
  for (const l of lines) { base += l.pts; steps.push({ kind: 'pts', src: 'jokbo', key: l.key, zone: l.zone, label: l.note ? `${l.label} (${l.note})` : l.label, v: l.pts, base, mult }); } // note 는 셈판에만 붙는 까닭
  const bk = bookBonus(E.books, lines.map((l) => l.key)); // 할머니 비법
  for (const x of bk) { base += x.pts; lines.push({ key: `bk_${x.id}`, zone: x.zone, label: x.label, pts: x.pts }); steps.push({ kind: 'pts', src: 'jokbo', key: `bk_${x.id}`, zone: x.zone, label: x.label, v: x.pts, base, mult }); }
  const jokbo = base;
  // 내 점수: 부적의 +점을 뺀 족보 점수. 먹은 피·빼앗은 피·보너스 피를 똑같이 센다. 고/스톱을 외칠 자격은 이것으로만 따진다
  const ownPi = pi - Math.ceil((p.stolenPi || 0) * (game ? p.piX || 1 : piFlags(list).piX) * (1 - CFG.stolenOwn)) - Math.floor(p.cap.pi.reduce((a, c) => a + (c.bonus ? c.piValue : 0), 0) * (1 - CFG.bonusOwn)); let ownPts = 0; const ownKeys = [];
  for (const l of lines) if (l.key !== 'pi' && !l.key.startsWith('bk_')) { ownPts += l.pts; ownKeys.push(l.key); }
  if (ownPi >= 10) { ownPts += piPoints(ownPi); ownKeys.push('pi'); }
  for (const x of bookBonus(E.books, ownKeys)) ownPts += x.pts;
  for (const x of bk) { const old = mult; mult = r2(mult + x.plus); mults.push({ key: `bk_${x.id}`, zone: x.zone, relic: null, label: x.label, plus: x.plus, x: r2(mult / old) }); steps.push({ kind: 'plus', src: 'jokbo', key: `bk_${x.id}`, zone: x.zone, label: x.label, v: x.plus, base, mult }); }
  if (E.keep) { const old = mult; mult = r2(mult + E.keep); mults.push({ key: 'gokeep', zone: null, relic: null, label: '고의 기운', plus: E.keep, x: r2(mult / old) }); steps.push({ kind: 'plus', src: 'jokbo', key: 'gokeep', zone: null, label: '고의 기운', v: E.keep, base, mult }); }
  const nBook = mults.length;

  // ── 판의 ×배 — 족보에는 배수가 없다. 흔들기·폭탄·멍따·지난 판 나가리만 곱한다 ──
  const mx = (key, zone, label, x, o = null) => { x = r2(x); if (x === 1) return; mults.push({ key, zone, relic: o ? o.relic : null, tuid: o ? o.tuid : undefined, label, x }); };
  if (shakes > 0) mx('shake', null, shakes > 1 ? `흔들기 ${shakes}번` : '흔들기', Math.pow(up(2, TV.bangmangi.x, cnt('bangmangi')), shakes), own('bangmangi'));
  if (bombs > 0) mx('bomb', null, bombs > 1 ? `폭탄 ${bombs}방` : '폭탄', Math.pow(2, Math.min(bombs, 3)));
  { const n = Math.min(3, bombs, Math.max(0, (p.shook || 0) - shakes)); if (n > 0 && cnt('bangmangi')) mx('shakebomb', null, '흔든 폭탄', Math.pow(up(2, TV.bangmangi.x, cnt('bangmangi')) / 2, n), own('bangmangi')); } // 흔든 달을 폭탄으로 내면 폭탄 2배를 방망이가 마저 끌어올린다
  if (yl >= 7 && !noYeol) mx('meong', 'yeol', '멍따', 2);
  if (p.dbl > 1) mx('nagari', null, '지난 판 나가리', p.dbl);
  for (const x of mults.slice(nBook)) { mult = r2(mult * x.x); steps.push({ kind: 'x', src: 'jokbo', key: x.key, zone: x.zone, tuid: x.tuid, label: x.label, v: x.x, base, mult }); }

  // ── 부적: 왼쪽 → 오른쪽 ──
  let final = 0; const tail = []; // 최종 더하기는 모든 배수 뒤로 미룬다
  if (list.length) {
    const c = { g, y, tt, pi, ssang, birds: b[2] + b[4] + b[8], cheong: cheongN, m, y9, kinds, maxM, noGwang, go, shakes, shook: Math.max(shakes, p.shook || 0), ownPi: pi - (p.stolenPi || 0) * (flags.piX || 1) - p.cap.pi.reduce((a, x) => a + (x.bonus ? x.piValue : 0), 0), tricks: p.tricks || 0, boss: E.boss, jokbo, hand: p.hand ? handN(p.hand) : p.handCount??99, deck: p.deck ? p.deck.length : p.deckCount??960,
      robbed: p.robbed || 0, fallen: p.fallen || 0, out: E.out, alive: E.alive, nyang: E.nyang, slots: E.slots, n: list.length, banished: E.banished, lucky: p.luckyMonth || 0, luck: p.luck || 0, lean: p.lean || 0, broke: p.broke || 0, steals: p.steals || 0, turn: p.turn || 0, bombs, godori, dan, yut: p.yut || 0 };
    runScoreTalismans(list, c, (t, id, [kind, v, zone], ed) => {
      const name = ed ? EDITIONS[id].name : TALISMAN_BY_ID[id].name;
      const label = !ed && t.id === 'echo' && id !== 'echo' ? `메아리: ${name}` : name; const key = `t_${id}`;
      v = r2(v);
      if (kind === 'pts') { v = Math.round(v); base += v; lines.push({ key, zone, relic: id, tuid: t.uid, label, pts: v }); }
      else if (kind === 'plus') { const old = mult; mult = r2(mult + v); mults.push({ key, zone, relic: id, tuid: t.uid, label, plus: v, x: r2(mult / old) }); }
      else if (kind === 'x') { mult = r2(mult * v); mults.push({ key, zone, relic: id, tuid: t.uid, label, x: v }); }
      else { final += Math.round(v); }
      if (kind !== 'final') steps.push({ kind, src: ed ? 'edition' : 'talisman', key, zone, tuid: t.uid, label, v, base, mult });
      else tail.push({ kind, src: 'talisman', key, zone, tuid: t.uid, label, v: Math.round(v) });
    });
  }
  // 보너스패가 쌓은 배수: +배 먼저, ×배 나중
  if (p.bPlus > 0) { const old = mult; mult = r2(mult + p.bPlus); mults.push({ key: 'bonus_plus', zone: null, relic: null, label: '보너스패', plus: p.bPlus, x: r2(mult / old) }); steps.push({ kind: 'plus', src: 'jokbo', key: 'bonus_plus', zone: null, label: '보너스패', v: p.bPlus, base, mult }); }
  if (p.bX > 1) { mult = r2(mult * p.bX); mults.push({ key: 'bonus_x', zone: null, relic: null, label: '보너스패', x: p.bX }); steps.push({ kind: 'x', src: 'jokbo', key: 'bonus_x', zone: null, label: '보너스패', v: p.bX, base, mult }); }
  // Wave 3: 첫 굿판 서약 · 귀문 삼갈래 · 소지 제단 잔향 · 귀기 공명 (미적용 시 0줄 실행 · replaySteps 100% 일치 보장)
  if (E.pact || E.gate || (E.altarEcho > 0) || (E.ghostAura >= 3)) {
    const pushPts = (key, label, dv) => {
      dv = Math.round(dv);
      if (!dv) return;
      if (base + dv < 1) dv = 1 - base;
      if (!dv) return;
      base += dv;
      lines.push({ key, zone: null, label, pts: dv });
      steps.push({ kind: 'pts', src: 'jokbo', key, zone: null, label, v: dv, base, mult });
    };
    const pushPlus = (key, label, dv) => {
      dv = r2(dv);
      if (!(dv > 0)) return;
      const old = mult;
      mult = r2(mult + dv);
      mults.push({ key, zone: null, relic: null, label, plus: dv, x: r2(mult / old) });
      steps.push({ kind: 'plus', src: 'jokbo', key, zone: null, label, v: dv, base, mult });
    };
    const pushX = (key, label, xv) => {
      xv = r2(xv);
      if (!(xv > 0) || xv === 1) return;
      mult = r2(mult * xv);
      mults.push({ key, zone: null, relic: null, label, x: xv });
      steps.push({ kind: 'x', src: 'jokbo', key, zone: null, label, v: xv, base, mult });
    };
    const pf = E.pact, pn = E.pactName || '서약';
    if (pf) {
      if (pf.piScoreX && pi >= 10) pushPts('pact_pi_cut', pn, -Math.round(piPoints(pi) * (1 - pf.piScoreX)));
      if (pf.gwangScoreX && gp > 0) pushPts('pact_gw_cut', pn, -Math.round(gp * (1 - pf.gwangScoreX)));
      if (pf.yeolPenalty && yl >= y5 && !noYeol) pushPts('pact_yeol_cut', pn, -Math.min(yl - y5 + 1, pf.yeolPenalty));
      if (pf.yeolX) {
        const yPts = (yl >= y5 && !noYeol ? yl - y5 + 1 : 0) + (godori > 0 ? cut(godori * 5) : 0);
        if (yPts > 0) pushPts('pact_yeol_up', pn, Math.round(yPts * (pf.yeolX - 1)));
      }
      if (pf.gwangPlus && g > 0) pushPlus('pact_gw_plus', pn, g * pf.gwangPlus);
      if (pf.piFloodAt && pi >= pf.piFloodAt && pf.piFloodPlus) pushPlus('pact_piflood', pn, pf.piFloodPlus);
      if (pf.perGoPlus && go > 0) pushPlus('pact_go_plus', pn, go * pf.perGoPlus);
      if (pf.taliCountAt && list.length >= pf.taliCountAt && pf.taliCountPlus) pushPlus('pact_tali_plus', pn, pf.taliCountPlus);
      if (pf.danX && (hong + cheong + cho) > 0) pushX('pact_dan_x', pn, pf.danX);
      if (pf.bigJokboAt && jokbo >= pf.bigJokboAt && pf.bigJokboX) pushX('pact_big_x', pn, pf.bigJokboX);
      if (pf.smallJokboX && jokbo <= 9) pushX('pact_small_x', pn, pf.smallJokboX);
      if (pf.fourMonthX && (maxM >= 4 || p.tong)) pushX('pact_four_x', pn, pf.fourMonthX);
      if (pf.zeroGoX && go === 0) pushX('pact_0go_x', pn, pf.zeroGoX);
      if (pf.lowGoX && go <= 1) pushX('pact_lowgo_x', pn, pf.lowGoX);
      if (pf.highGoAt && go >= pf.highGoAt && pf.highGoX) pushX('pact_highgo_x', pn, pf.highGoX);
      const handLeft = p.hand ? handN(p.hand) : (p.handCount ?? 0);
      if (pf.fastHandAt && handLeft >= pf.fastHandAt && pf.fastHandX) pushX('pact_fast_x', pn, pf.fastHandX);
      if (pf.lateHandX && handLeft <= 1) pushX('pact_late_x', pn, pf.lateHandX);
      const setN = Object.keys(set).length;
      if (E.pactId && E.pactId !== 'none' && setN > 0) {
        const tier = Math.min(3, setN);
        const baseRes = E.pactGrand ? 1.0 : 0.7;
        pushPlus('pact_resonance', tier >= 2 ? `서약 대각성 (${tier}세트)` : '서약 각성', r2(baseRes * tier));
      }
    }
    const gf = E.gate, gn = E.gateName || '귀문';
    if (gf) {
      if (gf.scorePenalty && base > 1) pushPts('gate_pen', gn, -Math.min(base - 1, gf.scorePenalty));
      if (gf.zeroGoPenalty && go === 0 && base > 1) pushPts('gate_0go_pen', gn, -gf.zeroGoPenalty);
      if (gf.perGoPlus && go > 0) pushPlus('gate_go_plus', gn, go * gf.perGoPlus);
      if (gf.multX) pushX('gate_mult_x', gn, gf.multX);
      if (gf.zeroGoX && go === 0) pushX('gate_0go_x', gn, gf.zeroGoX);
      if (gf.smallStopX && jokbo <= 8) pushX('gate_small_x', gn, gf.smallStopX);
    }
    if (E.altarEcho > 0) pushPlus('altar_echo', '소지의 제단 잔향', E.altarEcho);
    if (E.ghostAura >= 3) {
      const ae = auraEffects(E.ghostAura);
      if (ae.plusMult > 0) pushPlus('ghost_aura', `${ae.label} 공명`, ae.plusMult);
    }
  }
  if (go >= 1) { // 고 배수는 부적까지 다 셈한 뒤 맨 끝에 곱한다: 고를 외치면 +배 부적의 몫도 함께 불어난다
    const x = r2(up(goMult(go), Math.pow(TV.gorush.x, go), cnt('gorush'))), o = own('gorush'), label = `${go}고`; mult = r2(mult * x);
    mults.push({ key: 'gox', zone: null, relic: o ? o.relic : null, tuid: o ? o.tuid : undefined, label, x }); steps.push({ kind: 'x', src: 'jokbo', key: 'gox', zone: null, tuid: o ? o.tuid : undefined, label, v: x, base, mult });
  }
  const total = Math.min(SAFE, Math.floor(r2(base * mult)) + final);
  for (const s of tail) steps.push({ ...s, base, mult });
  { let add = 0, over = false; for (const s of steps) { if (s.kind === 'final') add += s.v; const raw = Math.floor(r2(s.base * s.mult)) + add; s.total = Math.min(SAFE, raw); if (raw > SAFE) over = s.capped = true; } if (over) steps.capped = true; } // 단계마다 화면이 보일 점수. 마지막 점수와 같은 천장에서 멈춘다
  return { capped: Math.floor(r2(base * mult)) + final > SAFE, lines, base, jokbo, own: ownPts, ownPi, ownKeys, mults, mult, final, total, pi, hasPiPts: pi >= 10, hasGwangPts: gp > 0, steps };
}
/** steps 를 처음부터 재생한 결과. 언제나 score().total 과 같다. */
export function replaySteps(steps) {
  let base = 0, mult = 1, add = 0;
  for (const s of steps) { if (s.kind === 'pts') base += s.v; else if (s.kind === 'plus') mult = r2(mult + s.v); else if (s.kind === 'x') mult = r2(mult * s.v); else add += s.v; }
  return Math.min(SAFE, Math.floor(r2(base * mult)) + add);
}

// ───────────────────────── 게임 본체 ─────────────────────────
const int = (v) => (Number.isFinite(+v) ? Math.trunc(+v) : 0); // `| 0` 은 21억을 넘으면 뒤집힌다
const num = (n) => Math.round(n).toLocaleString('ko-KR');
const YUT = ['', '도', '개', '걸', '윷', '모'];

export class Game {
  constructor(opts = {}) {
    this.mode = opts.mode || 'normal'; // normal | daily | endless
    this.seed = String(opts.seed ?? Math.floor(Math.random() * 1e9));
    const ck = Game.checkSeed(this.seed, this.mode); this.rejected = ck.ok ? null : { seed: this.seed, reason: ck.reason }; if (!ck.ok) this.seed = `되돌림-${hashSeed(this.seed)}`; // 받지 않는 시드는 다른 판으로 돌린다
    this.stake = Math.max(0, Math.min(5, opts.stake | 0)); // 저승 단계: 이길 때마다 한 단계씩 열리는 고난도
    if (opts.trueYeomra) this.trueYeomraMode = true;
    if (opts.hidden) { this.trueYeomraMode = true; this._hiddenBossFlag = true; }
    if (this.stake) this.trial = newTrial();
    this.rng = new Rng(this.seed);
    this.guardian = this.mode === 'daily' ? GUARDIANS[hashSeed('몸주신' + this.seed) % GUARDIANS.length].id : GUARDIAN_BY_ID[opts.guardian] ? opts.guardian : 'halmi'; // 몸주신. 오늘의 도전은 모두가 같은 분을 모신다
    this.guardianVersion = 3;
    this.heirloom = this.mode !== 'daily' && TALISMANS.some((t) => t.id === opts.heirloom) ? opts.heirloom : null; // 할머니가 맡아 둔 부적
    this.novice = this.mode !== 'daily' && !!opts.novice; this.easyJar = this.novice; // 런을 한 번도 끝내지 않은 사람: 첫 굿당과 첫 단지에 쉬운 부적만 놓는다
    if (this.novice) this.practice = true; // 첫 런의 맨 첫 판은 연습판이다. 지면 한 번만 처음으로 되돌린다. 판이 돌면 { back 되돌릴 저장본 }, 끝나면 지운다
    this.help = this.stake === 0 && this.mode !== 'daily' && helps(opts.wins, opts.runs) ? helpRounds(opts.wins) : 0; if (this.help && opts.wins >= 1) this.helpSoft = Math.min(opts.wins, CFG.helpLater.length); // 한 번 제패한 뒤로는 세 판 모두 작은 보자기, 두 번 뒤로는 손수건을 빌려준다
    // 빌려주는 라운드 수. 0 이면 돕지 않는다. 할머니가 첫 세 판을 돕는 런인가. 정해진 뒤로는 바뀌지 않는다
    if ((opts.rookie || (Number.isFinite(opts.wins) && opts.wins < CFG.rentHelpWins)) && this.mode !== 'daily') this.rookie = true; // 첫 런과 첫 제패 전까지의 런에 있는 자릿세 지원이 아직 남았다. 쓰거나 2라운드에 들면 지운다. 없으면 저장에도 아무 자국이 없다
    if (this.stake === 0 && this.mode !== 'daily' && Number.isFinite(opts.wins) && opts.wins === 0) this.rookieAid = true; // 1차 제패 전 초보 적응형 할머니 지원(보자기·자릿세)
    this.uidN = 1;
    this.perma = this.mode === 'daily' ? {} : { ...(opts.perma || {}) }; // 오늘의 도전은 모두가 같은 조건에서 친다
    this.round = 0;
    if (this.mode === 'normal' && !this.stake && opts.hunt !== false) this.hunt = { cash: 0, mid: 350000, last: 8000000 };
    this.loop = 0; // 무한 백귀야행 회차
    this.overtime = 0;
    const pactId = opts.pact && typeof opts.pact === 'object' ? opts.pact.id : opts.pact;
    this.pact = pactId === 'none' ? NO_PACT : (PACT_BY_ID[pactId] || null);
    const tabooId = opts.taboo && typeof opts.taboo === 'object' ? opts.taboo.id : opts.taboo;
    this.taboo = tabooId ? (TABOO_BY_ID[tabooId] || null) : null;
    this.ghostAura = 0;
    this.activeGate = null;
    this.lastGateId = '';
    this.altarUsed = 0;
    this.altarEcho = 0;
    this.altarBurned = [];
    this._nextGateReroll = 0;
    this._nextGateRare = false;
    this.nyang = initialNyang(this.stake, this.guardian, this.perma, this.mode === 'daily' ? 0 : opts.bonusNyang);
    if (this.pact?.fx?.startNyangX) this.nyang = Math.max(100, Math.round((this.nyang * this.pact.fx.startNyangX) / 10) * 10);
    this.talismans = []; // [{ uid, id, ed, paid, n, asleep? }] 왼쪽 → 오른쪽
    const progress=Array.isArray(opts.victoryPool);
    this.locked = this.mode==='daily' && !progress ? [] : [...(opts.locked||[])];
    if (this.taboo?.ban) {
      for (const x of TALISMANS) if (this.taboo.ban(x) && !this.locked.includes(x.id)) this.locked.push(x.id);
    }
    if(progress){
      this.victoryPool=TALISMANS.filter(t=>!t.unlock && opts.victoryPool.includes(t.id) && this.locked.includes(t.id)).map(t=>t.id);
      this.winsFromPlay=[];
      if(this.locked.includes(this.heirloom))this.heirloom=null;
    }
    if (this.mode !== 'daily') {
      const rest = TALISMANS.filter(t => t.unlock && opts.shopRest?.includes(t.id)).map(t => t.id);
      if (rest.length) this.shopRest = rest;
      if (opts.frequencies && Object.keys(opts.frequencies).length) this.frequencies = { ...opts.frequencies };
    }
    this.specials = [];
    this.ownedN = new Set((opts.bonus || []).filter((id) => BONUS_BY_ID[id])).size; // 런을 연 때까지 모은 보너스패의 수(시주함의 바닥값을 정한다)
    this.lead = this._pickLead(opts.bonus); // 이번 런의 길잡이패(모든 판의 첫 손에 온다). 없으면 null
    this.bonusDeck = this._pickBonus(opts.bonus); // 이번 런에 섞인 내 보너스패
    this.locked.push(...TALISMANS.filter(t=>this._bonusLocked(t)&&!this.locked.includes(t.id)).map(t=>t.id));
    this.books = newBooks(); // 할머니 비법: 족보마다 배운 횟수
    this.feats = {}; // 부적 uid → { id, ed, fires, gain } 활약 셈
    this.banished = [];
    this.blessedMonths = [];
    this.ssangMonths = [];
    this.target = 'top'; // 처음에는 누구나 가장 위험한 백귀부터 누른다
    this.rerolls = 0;
    this.shopPity = 0;
    this.halfGoalDone = false;
    this.nearGoalDone = false;

    this.bought = 0; // 이번 굿당에서 산 횟수 (복돼지)
    this.bok = Math.max(0, 0 + (this.pact?.fx?.startBokDelta || 0)); // 한 게임 동안 굿당 진열 상품 전체에 쓰는 복전
    this.paidN = 0; // 이번 굿당의 유료 구매 횟수. 복전 상품 가격에는 영향을 주지 않는다.
    this.shop = null;
    this.pan = null;
    this.over = null; // { win:boolean, reason }
    this.stats = { maxSteal: 0, bestScore: 0, bestScoreGo: 0, tookScore: 0, tookGo: 0, bestGo: 0, bankrupt: 0, bestBust: 0, earned: 0, pans: 0, steals: 0, lottoWon: 0, vault: 0, jokbo: {}, kinds: {}, faces: {}, losses: [], spent: 0, early: 0, sweeps: 0, bestOverkillPct: 0, bestOverkillTier: 0 };
    this.nemesisBossId = (opts.nemesisBossId && BOSS_BY_ID[opts.nemesisBossId] && opts.nemesisBossId !== FINAL_BOSS) ? opts.nemesisBossId : null;
    this.ghosts = this._makeGhosts();
    if (this.hunt && opts.town !== false) this.town = openTown(opts.town);
    this.tutorial = !!opts.tutorial;
    const gd = this._gd;
    if (gd.banish) this.banished = this.rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]).slice(0, gd.banish).sort((a, b) => a - b);
    if (gd.talisman) this.addTalisman(gd.talisman);
    for (let k = 0; k < (gd.bombs || 0); k++) this.specials.push('sp_bomb');
    for (let k = 0; k < (this.taboo?.fx?.startCurses || 0) && this.specials.length < CFG.pouch; k++) this.specials.push('sp_curse');
  }
  /** 이 시드로 판을 열 수 있는가. 오늘의 도전 시드를 보통 판에서 미리 연습할 수 없게 한다 */
  static checkSeed(seed, mode = 'normal') { return mode !== 'daily' && String(seed).trim().startsWith('일일-') ? { ok: false, reason: '오늘의 도전 시드는 보통 판에서 쓸 수 없다' } : { ok: true, reason: '' }; }
  /** 모신 몸주신의 수치 */
  get _gd() {
    const rules = this.guardianVersion >= 3 ? GD : this.guardianVersion === 2 ? GD_R97 : LEGACY_GD;
    return rules[this.guardian] || {};
  }

  // ── 부적 칸 ──
  /** 옛 코드 호환: 아이디 배열. calcScore 에 그대로 넘기면 이 게임의 부적·칸·냥까지 함께 본다. (읽기 전용) */
  get relics() { const a = this.talismans.map((t) => t.id); Object.defineProperty(a, '_g', { value: this }); return a; }
  /** 지금 효과를 내고 있는가 (잠든 부적은 아니다) */
  has(id) { return this.talismans.some((t) => !t.asleep && isOf(t, id)); }
  /** 메아리까지 셈한 장수 */
  cnt(id) { return countOf(this.talismans, id); }
  /** 잠들었어도 들고 있는가 (신물이 품은 부적도 가진 것으로 본다) */
  owns(id) { return this.talismans.some((t) => isOf(t, id)); }
  _slotsWith(soul) {
    if (this.taboo?.fx?.slotsSet) return this.taboo.fx.slotsSet;
    return Math.min(CFG.slotsMax, CFG.slots + Math.min(PERMA_MAX.p_slot, this.perma.p_slot || 0) + (soul ? TV.soulbond.n : 0) + (this._gd.slots || 0) + (this.pact?.fx?.extraSlots || 0) - CFG.stakeSlots[this.stake || 0]);
  }
  get overtimeMax() { return this.taboo?.fx?.overtimeMax ?? CFG.overtimeMax; }
  get slots() {
    return Math.max(this._slotsWith(this.owns('soulbond')), this.talismans.length); // 옛 저장본이 더 많이 들고 있으면 그만큼은 봐준다
  }
  addTalisman(id, ed = null, paid = null) {
    const d = TALISMAN_BY_ID[id]; if (!d) return null;
    const t = { uid: this.uidN++, id, ed: EDITIONS[ed] ? ed : null, paid: paid ?? this.charmPrice(d.price), n: 0, boughtPan: this.stats?.pans | 0 };
    this.talismans.push(t);
    if (id === 'iou') { t.debt = TV.iou.ny * this.scale; this.nyang += t.debt; }
    this._sync();
    return t;
  }
  sellPrice(uid) {
    const t = this.talismans.find((x) => x.uid === uid); if (!t) return 0;
    if (t.gift !== undefined) return t.gift; // 굴러든 부적은 정가의 4분의 1
    if (t.debt) return -t.debt; // 차용증은 되팔 때 빚을 갚는다
    // 결제액이 없는 옛 부적은 처음 받을 때와 같은 단위를 쓴다. 무료 지급액 0은 보존한다.
    const paid = Number.isFinite(t.paid) ? t.paid : this.charmPrice(TALISMAN_BY_ID[t.id].price);
    const raw = Math.floor(paid * CFG.sellRate);
    return this.pact?.fx?.sellX && raw > 0 ? Math.max(1, Math.floor(raw * this.pact.fx.sellX)) : raw;
  }

  sellTalisman(uid) {
    const k = this.talismans.findIndex((x) => x.uid === uid);
    if (k < 0) return { ok: false, gain: 0, reason: '그런 부적은 없다' };
    if (this.over || (this.pan && this.pan.phase !== 'ended')) return { ok: false, gain: 0, reason: '판이 끝난 뒤에만 팔 수 있다' };
    const gain = this.sellPrice(uid);
    if (gain < 0 && this.nyang + gain < 0) return { ok: false, gain: 0, reason: `빌린 ${num(-gain)}냥을 갚아야 뗄 수 있다` };
    if (this.talismans[k].id === 'soulbond' && this.talismans.length - 1 > this._slotsWith(this.talismans.some((t, j) => j !== k && isOf(t, 'soulbond')))) return { ok: false, gain: 0, reason: '칸이 줄어든다 — 다른 부적을 먼저 팔아라' };
    this.talismans.splice(k, 1);
    if (this.bok!=null && gain>=0) this.bok=Math.min(SAFE,this.bok+gain);
    else this.nyang += gain; // 차용증을 떼어낼 때의 원금은 기존대로 냥
    this._sync();
    return { ok: true, gain };
  }
  moveTalisman(uid, to) {
    const k = this.talismans.findIndex((x) => x.uid === uid); if (k < 0) return { ok: false };
    const [t] = this.talismans.splice(k, 1);
    this.talismans.splice(Math.max(0, Math.min(this.talismans.length, to | 0)), 0, t); this._sync();
    if (this.pan?.phase !== 'ended' && this.pan?.sealTurn != null) sealSlot(this, this.pan.sealTurn);
    return { ok: true };
  }
  /** 장착한 부적 하나의 표시 정보 (이름·설명·누적·되파는 값) */
  talismanInfo(uid) {
    const t = this.talismans.find((x) => x.uid === uid); if (!t) return null;
    const base = this.itemInfo({ kind: 'talisman', id: t.id, ed: t.ed });
    const fragileLeft = this.taboo?.fx?.fragilePans > 0 ? Math.max(1, this.taboo.fx.fragilePans - (t.age || 0)) : 0;
    const geumLeft = t.ed === 'geum' ? Math.max(1, Number.isInteger(t.left) ? t.left : 3) : 0;
    let desc = base.desc;
    if (geumLeft) desc = `${desc} [금간 각인 · 남은 ${geumLeft}판]`;
    if (fragileLeft) desc = `${desc} [깨지는 부적 · 남은 ${fragileLeft}판]`;
    return { ...base, desc, uid, n: t.n, fragileLeft, geumLeft, growth: growthLabel(t, this.talismans), asleep: !!t.asleep, sell: this.sellPrice(uid) };
  }
  /** 부적이 바뀌면 판에 적어 둔 표시(피 세는 법)를 맞춘다 */
  _sync() { if (this.pan && this.pan.cap) Object.assign(this.pan, piFlags(this.talismans)); }
  /** 그 갈래의 세트가 켜졌는가 */
  hasSet(g) { return !!setsOf(this.talismans)[g]; }
  /** 화면이 말할 세트: 가진 갈래마다 { group, have, n, on, left, short, desc }. all 이면 열둘 모두. 진열된 부적을 사면 어떻게 되는지는 add 에 그 아이디를 넣어 묻는다 */
  setInfo({ all = false, add = null } = {}) {
    const list = add ? [...this.talismans, { id: add }] : this.talismans;
    const c = groupCount(list);
    // setsOf()와 동일 기준 유지 (현재 모든 SV[g].n === 3이라 신물 1장 단독으로도 on=false지만, 2장 미만 가드를 명시적으로 동기화)
    const canOn = list.length >= 2;
    return Object.keys(SETS).filter((g) => all || c[g]).map((g) => ({ group: g, have: c[g] || 0, n: SV[g].n, on: canOn && (c[g] || 0) >= SV[g].n, left: Math.max(0, SV[g].n - (c[g] || 0)), ...SETS[g] })).sort((a, b) => b.on - a.on || a.left - b.left);
  }
  /** 점수 밖에서 부적이 발동했다고 알린다 (메아리도 함께) */
  _fire(ev, id, fx, label = TALISMAN_BY_ID[id].name) {
    for (const t of providers(this.talismans, id)) {
      this._feat(t).fires++;
      ev.push({ t: 'talisman', uid: t.uid, id, label: t.id !== 'echo' ? label : `메아리: ${label}`, fx });
      // 점수 단계나 성장 알림은 발동 횟수가 아니다. 첫 판의 실제 효과만 종류별로 한 번 남긴다.
      const first=this.pan?.firstCharm;
      if(!this._imagined&&!this._quick&&first?.uid===t.uid&&this.pan.phase!=='ended'){
        if(Array.isArray(first.effects)&&!first.effects.includes(fx))this.pan.firstCharm={...first,effects:[...first.effects,fx]};
      }
    }
  }
  _feat(t) { return (this.feats[t.uid] ||= { id: t.id, ed: t.ed, fires: 0, gain: 0 }); }
  /** 자라는 부적을 키운다. 자란 것은 한 차례에 부적마다 한 번만 알린다 */
  _grow(ev, id, n = 1) {
    if (n > 0) for (const t of this.talismans) if (!t.asleep && isOf(t, id)) {
      const was = growthLabel(t); t.n = Math.min(SAFE, (t.n || 0) + n); const seen = (this._grown ||= new Set());
      if (ev && growthLabel(t) !== was && !seen.has(t.uid)) { seen.add(t.uid); this._feat(t).fires++; ev.push({ t: 'talisman', uid: t.uid, id, label: TALISMAN_BY_ID[id].name, fx: 'grow' }); }
    }
  }
  /** 부적이 사라진다: 'eaten' 맷돌 · 'used' 쓰고 탐 · 'spoiled' 곶감을 다 먹음 */
  _gone(ev, t, why, by) {
    const k = this.talismans.indexOf(t); if (k < 0) return;
    this.talismans.splice(k, 1); this._sync();
    if (!this._imagined && !this._quick && this.pan) {
      if (this.pan.firstCharm?.uid === t.uid) this.pan.firstCharm = { ...this.pan.firstCharm, gone: why };
      const cr = this.pan.result?.credits?.find((x) => x.uid === t.uid);
      if (cr) cr.gone = why;
    }
    const e = { t: 'talismanGone', uid: t.uid, id: t.id, why }; if (by !== undefined) e.by = by; ev.push(e);
  }

  // ── 판세 ──
  get alive() { return this.ghosts.filter((g) => g.state === 'alive'); }
  get aliveCount() { let n = 0; for (const g of this.ghosts) if (g.state === 'alive') n++; return n; }
  /** 시험판의 누적 수금은 스톱으로 들어온 냥만 센다. 상점과 자릿세는 보유금에서만 빠진다. */
  get gate() {
    if (!this.hunt || this.isFinal) return null;
    const mid = this.round < 4, target = mid ? this.hunt.mid : this.hunt.last;
    return { mid, title: mid ? '중간 보스' : '염라', target, total: this.hunt.cash, left: Math.max(0, target - this.hunt.cash) };
  }
  roundAfter(extra = 0) {
    const gate = this.gate;
    if (!gate) return this.round + 1;
    if (gate.left <= extra) return gate.mid ? 4 : CFG.finalRound;
    return gate.mid ? Math.min(this.round + 1, 3) : 5;
  }
  get nextRound() { return this.roundAfter(); }
  get handNo() { return this.hunt ? this.stats.pans : this.round; }
  /** 백인전 시범판. 이미 앉아 있는 백귀의 판돈은 유지한다. 기존 백귀의 자리만 복구한다. */
  get fullSeats() { return !!this.hunt || this.stake > 0; }
  _fillSeats(ev) {
    const r = Math.min(this.round, CFG.finalRound), ids = [];
    let nyang = 0;
    for (const g of this.ghosts) {
      if (g.state === 'alive') continue;
      // 결승 입장 때 쓰러져 있던 염라는 아래의 전용 복귀 절차와 현판을 사용한다.
      if (this.stake && this.isFinal && !this.overtime && g.bossRound===CFG.finalRound) continue;
      const base = g.bossId ? this._bossWallet(g.bossRound)
        : CFG.revNyang[r] * this.walletScale * (1 + CFG.revSpread * (this.rng.next() * 2 - 1));
      Object.assign(g, { state: 'alive', back: true, nyang: Math.max(10, Math.min(SAFE, Math.round(base * this.scale / 10) * 10)), pi: 0, gwang: 0, score: 0, warn: 0, go: 0, goAt: 0, stun: 0, debtor: false, fell: 0, fellRound: 0, fellNyang: 0 });
      ids.push(g.i); nyang += g.nyang;
    }
    if (this.stake && !this.isFinal) {
      const boss=this.bossGhost;
      if (boss && ids.includes(boss.i)) ev.push({t:'bossBack',id:boss.i,bossId:boss.bossId,round:r,nyang:boss.nyang,alone:ids.length===1});
    }
    if (ids.length) ev.push({ t: 'revenant', ids, round: r, nyang });
  }
  get finalGoal() { return progress(this); }
  get ironLeft() { return this.trial && this.isFinal && this.stake === 1 ? Math.max(0, 2 - (this.trial.blocks || 0)) : 0; }
  get trialBoss() { return this.trial && this.stake ? FINALISTS[this.stake] : null; }
  tied(uid) { return isTied(this,uid); }
  bossAt(round) {
    if (this.trueYeomraMode && round >= CFG.finalRound) return BOSS_BY_ID.yeomra || null;
    if (this.hunt && round !== 4 && round !== CFG.finalRound) return null;
    return BOSS_BY_ID[this.bossPlan[round <= CFG.finalRound ? round : 2 + ((round - 2) % 5)]] || null;
  }
  get boss() { return this.bossAt(this.round); }
  get bossGhost() { const b = this.boss; return b ? this.ghosts.find((g) => g.bossId === b.id && g.state === 'alive') : null; }
  get bossActive() { return !!this.bossGhost; }
  get isHiddenBoss() { return !!this._hiddenBossFlag || !!this.trueYeomraP2?.hidden; }
  /** 그 라운드 보스가 쓰는 룰. 저승 3단계부터 2~5라운드 보스가, 5단계부터는 염라까지 다른 보스의 룰을 하나 더 쓴다 */
  bossRulesAt(round) {
    const b = this.bossAt(round); if (!b) return []; const out = [{ rule: b.rule, ruleName: b.ruleName, ruleDesc: b.ruleDesc, extra: false }];
    if (!(this.trial && round >= CFG.finalRound) && this.stake >= (round >= CFG.finalRound ? 5 : 3)) { const l = BOSSES.filter((x) => x && x.id !== FINAL_BOSS && x.rule !== b.rule), x = l[hashSeed(`덤${this.seed}/${round}`) % l.length]; out.push({ rule: x.rule, ruleName: x.ruleName, ruleDesc: x.ruleDesc, extra: true }); }
    if (this.taboo?.fx?.extraSleepBoss && round >= 2 && round < CFG.finalRound && !out.some((x) => x.rule === 'sleepTalisman')) {
      out.push({ rule: 'sleepTalisman', ruleName: '흉내 울음', ruleDesc: '3차례마다 부적 1장을 잠재운다', extra: true });
    }
    return out;
  }
  get bossRules() { return this.bossRulesAt(this.round); }
  _rule(r) { const b = this.boss; return !!b && (b.rule === r || (this.stake >= 3 && this.bossRules.some((x) => x.rule === r))) && this.bossActive; }
  /** 이벤트에 적을 보스: 이름은 지금 보스, 룰의 이름과 설명은 그 룰의 것 */
  _bossBy(rule) { const x = this.bossRules.find((q) => q.rule === rule); return x && x.extra ? { ...this.boss, rule: x.rule, ruleName: x.ruleName, ruleDesc: x.ruleDesc } : this.boss; }
  get isFinal() { return this.round >= CFG.finalRound; }
  /** 1차 염라대왕(일반판 결승) 여부 — 저승길·무한 2회차 이상 제외 */
  get isYeomra1() { return this.isFinal && !this.stake && !this.trialBoss && !this.loop && !this.trueYeomraMode && this.boss?.id === 'yeomra'; }
  get isTrueYeomra() { return !!this.trueYeomraMode && this.isFinal; }
  /** 보유 냥. 언제나 정수이고 안전한 범위를 넘지 않는다 */
  get nyang() { return this._nyang; }
  set nyang(v) { this._nyang = Math.min(SAFE, Math.round(v)); }
  get scale() { return Math.pow(4, Math.min(this.loop, 14)); }
  /** 화면에 적을 점당 냥. 1보다 작으면 100점 값으로 말한다 */
  get rateText() { return '1점에 ' + this.rate.toLocaleString('ko-KR') + '냥'; }
  rateAt(round) { return roundPrice(round, this.stake) * this.scale; }
  get rate() { return this.rateAt(this.round) * Math.pow(CFG.overtimeRate, Math.min(this.overtime, 20)); }
  get walletScale() { return CFG.stakeScale[this.stake || 0]; }
  _bossWallet(r) { return CFG.bossWallet[r] * (this.stake ? 1 + CFG.stakeBoss : 1) * this.walletScale; }
  /** 라운드마다 4할씩 오르는 돈 */
  _money(n) { return Math.round(n * Math.pow(CFG.moneyGrow, Math.min(Math.max(this.round, 1), CFG.finalRound) - 1) * this.scale / 10) * 10; }
  _gain(ev, n, label, src) {
    n = Math.floor(n);
    if (n <= 0) return;
    const walletBefore = this.nyang;
    this.nyang = Math.min(SAFE, this.nyang + n);
    this.stats.earned = Math.min(SAFE, this.stats.earned + n);
    // 같은 연쇄에 지급이 여럿이면 최종 지갑만으로는 각 시점의 보유금을 알 수 없다.
    ev.push({ t: 'interest', amount: n, label, src, walletBefore, walletAfter: this.nyang });
  }
  _env() { return { books: this.books, nyang: this.nyang, slots: this.slots, out: CFG.ghosts - this.aliveCount, alive: this.aliveCount, banished: new Set([...(this.banished || []), ...(this.blessedMonths || []), ...(this.ssangMonths || [])]).size, boss: this.bossActive, half: this._rule('halfMult') && !this.cnt('strawdoll'), keep: this.stats.goKeep || 0, pact: this.pact?.fx || null, pactId: this.pact?.id || '', pactName: this.pact?.name || '', pactGrand: !!this.pact?.grand, gate: this.activeGate?.fx || null, gateName: this.activeGate?.name || '', altarEcho: this.altarEcho || 0, ghostAura: this.ghostAura || 0 }; }

  _makeGhosts() {
    const rng = this.rng;
    // 라운드 2~5 보스는 아홉 중 넷이 시드에 따라, 결승은 염라대왕 (Muse H-5: 직전 런 원한 보스가 있으면 2라운드에 반드시 강제 조우!)
    const pool = rng.shuffle(BOSSES.filter((b) => b && b.id !== FINAL_BOSS).map((b) => b.id));
    if (this.nemesisBossId && !pool.slice(0, 4).includes(this.nemesisBossId)) {
      const idx = pool.indexOf(this.nemesisBossId);
      if (idx >= 4) [pool[0], pool[idx]] = [pool[idx], pool[0]];
    }
    this.bossPlan = [null, null, ...pool.slice(0, 4), this.trialBoss?.id || FINAL_BOSS];
    const list = [];
    const bossSlots = { 13: 2, 40: 3, 58: 4, 76: 5, 4: 6 }; // 그리드 위치 → 보스 라운드
    const wallets = [];
    for (const [n, lo, hi, tier] of CFG.cohorts) for (let k = 0; k < n; k++) wallets.push({ nyang: Math.round(rng.range(lo, hi) / 10) * 10, tier });
    rng.shuffle(wallets);
    for (let i = 0; i < CFG.ghosts; i++) {
      const bossRound = bossSlots[i];
      if (bossRound) {
        const b = BOSS_BY_ID[this.bossPlan[bossRound]];
        list.push({ i, name: b.name, bossId: b.id, bossRound, portrait: b.portrait, kind: b.name, tier: 3,
          nyang: Math.round(this._bossWallet(bossRound)), state: 'alive', pi: 0, gwang: 0, score: 0, warn: 0 });
        continue;
      }
      const w = wallets.pop();
      rng.int(PORTRAIT_COUNT); rng.int(24); // 옛 얼굴과 이름을 뽑던 자리. 빼면 같은 시드의 판이 달라진다
      list.push({ i, tier: w.tier,
        nyang: w.nyang * this.walletScale, state: 'alive', pi: 0, gwang: 0, score: 0, warn: 0 });
    }
    return this._seatFaces(list);
  }
  /** 보스가 아닌 자리에 99명을 한 명씩 앉힌다. 겹치지 않고, 이번 런의 보스와 같은 귀신은 빠진다. 힘과 냥은 자리의 것이고 얼굴은 따로 떼어 낸 난수로 섞으므로 판에는 영향이 없다 */
  _seatFaces(list) {
    const out = new Set(list.filter((g) => g.bossId).map((g) => BOSS_TWIN[g.bossId])), l = new Rng(hashSeed(`얼굴/${this.seed}/${this.loop || 0}`)).shuffle(GHOSTS.filter((x) => !out.has(x.n)));
    for (const g of list) if (!g.bossId) { const x = l.pop(); g.face = x.n; g.name = x.name; g.kind = (x.n - 1) % 16; g.portraitIdx = (x.n - 1) % PORTRAIT_COUNT; } // 뒤의 둘은 옛 그림과 옛 도감이 읽는다
    return list;
  }

  // ── 라운드/판 시작 ──
  /** 예고한 백귀가 차례마다 스톱을 외칠 확률. 내가 고를 거듭할수록 덜 망설이고, 결승 연장에서는 망설이지 않는다. 다만 염라가 시킨 고를 채우는 동안에는 숨 돌릴 틈을 준다 */
  stopChance(go = this.pan.go) { return this.overtime ? (this.needGo() > 0 && go <= this.needGo() ? CFG.stopForced : 1) : Math.min(1, r2(CFG.stopP + CFG.stopGo * Math.max(0, go - 1))); }
  /** 백귀의 성격. 얼굴마다 정해져 있다: 0 겁쟁이(얼른 멈춘다) · 1 보통 · 2 욕심쟁이(고를 좋아한다). 보스는 보통이다 */
  ghostTemper(g) { const id = this.town && soul(g) ? (soul(g)*7+1)%3 : g.bossId || !g.face ? 1 : (g.face * 7 + 1) % 3; return { id, name: ['겁쟁이', '보통', '욕심쟁이'][id] }; }
  /** 날 점수에 닿아 예고까지 한 백귀가 이번 차례에 스톱할 확률. 스톱하지 않으면 고를 외친다 */
  // 고의 순서는 차례가 같아도 한 명씩 기록한다. 미리보기에서 내가 고를 더 부르면 기존 고박은 풀린다.
  _lastGo(call=this.pan?.lastCall) {
    if (!this.town || !call || call.seat<0 || this.pan.go!==call.playerGo) return null;
    const g=this.ghosts[call.seat];
    return g?.state==='alive' && g.go ? g : null;
  }
  _callGo(g=null) {
    if (this.town) this.pan.lastCall={seat:g?g.i:-1,playerGo:this.pan.go};
  }
  inclination(g) {
    if (!this.town) return 0;
    const rival=this._lastGo();
    return (g.resolve || 0)+(rival && rival.i!==g.i && g.foes?.includes(soul(rival)) ? 0.14 : 0);
  }
  stopOdds(g) { const p = this.stopChance(); return p >= 1 ? 1 : Math.max(0.05, Math.min(0.95, r2(p + CFG.ghostTemper[this.ghostTemper(g).id] + this.inclination(g) + CFG.ghostGoUp * (g.go || 0) + (this.pan.hand.length <= CFG.ghostLateHand ? CFG.ghostLate : 0)))); }
  _warnNeed() { return this.pan.go > 0 ? CFG.warnGo : 2; }
  /** 이번 차례에 그 백귀가 스톱을 외칠 확률: 날 점수에 닿아 예고까지 했을 때만 */
  _stopP(g) { if (this.yeomraP2 || this.trueYeomraP2) return 0; return (g.score >= this.ghostNeed(g) && g.warn >= this._warnNeed() ? this.stopOdds(g) : 0) * this._aweX(); }
  /** 백귀가 부른 고의 수만큼 내가 더 내는 배수 */
  ghostGoX(g) { const a = CFG.ghostGoX; return a[Math.min(g.go || 0, a.length - 1)]; }
  /** 기세에 눌린 백귀가 날 확률에 곱해지는 몫 */
  _aweX() { return CFG.aweX[Math.min((this.pan && this.pan.awe) || 0, CFG.aweX.length - 1)]; }
  /** 묶음을 셀 때 드는 것의 아이디: 길잡이패 · 섞인 보너스 · 붙인 부적. setCount 와 같은 셈이다 */
  get setCards() { return [...(this.lead ? [this.lead] : []), ...(this.bonusDeck || []), ...this.talismans.map((t) => t.id)]; }
  // 입장료는 이 판 1,000점 값. 보유금이나 앞 판의 고·박은 관여하지 않는다.
  rentFor(round) { return this.rentBase(round); }
  rentBase(round) {
    if (round <= 1 || round > CFG.finalRound || this.cnt('taxfree') || (round === CFG.finalRound && this.overtime > 0)) return 0;
    return Math.min(SAFE, Math.round(this.rateAt(round) * CFG.rentPoints * this.rentRate() / 10) * 10);
  }
  rentRate() { return Math.pow(TV.nojat.x, this.cnt('nojat')) * (this._gd.rent || 1) * (1 - 0.05 * (this.perma.p_rent || 0)); }
  _tableBase(round) { return (CFG.tableBase[Math.min(round, CFG.finalRound)] || 0) * this.scale; }

  _stringIncome() {
    return Math.floor(Math.min(this._money(TV.coinstring.max), this.nyang * TV.coinstring.r) * this.cnt('coinstring'));
  }
  _bondCost() { return Math.floor(this.nyang * TV.soulbond.r); }

  /** 지금 스톱하고 굿당을 바로 떠날 때. 복권은 당첨금을 미리 보지 않고 0냥 기준으로 표시한다. */
  stopBudget(pv = this.stopPreview()) {
    return this._entryBudget(pv, 0);
  }

  /** 고 뒤 백귀가 먼저 나서 pay만큼 청구한 예시. 복권·추가 구매·이후 수에 따른 변동은 가정하지 않는다. */
  ghostBudget(pay) {
    if (this.practice?.back && !this.practice.lost) return {state:'practice', after:null};
    return this._entryBudget(null, pay);
  }

  _entryBudget(pv, pay) {
    if (this.isFinal) return {state:'final', after:null, rent:0, left:0, piggy:0, short:false};
    if (pv?.finalGoal?.won) return {state:'clear', after:null, rent:0, left:0, piggy:0, short:false};
    const g=Object.create(this), collect=pv?.sum ?? 0;
    g.nyang=Math.min(SAFE,this.nyang+collect-pay);
    if(this.hunt)g.hunt={...this.hunt,cash:Math.min(SAFE,this.hunt.cash+collect)};
    // 백귀에게 지불하는 즉시 파산했다면 잠든 부적은 아직 효과가 없다.
    g.talismans=this.talismans.map(t=>({...t}));
    let revived=null;
    const revive=at=>{
      const i=g.talismans.findIndex(t=>t.id==='thread'&&!t.asleep);
      if(i<0)return false;
      g.talismans.splice(i,1);
      revived=at;
      g.nyang=TV.thread.ny*g.scale;
      return true;
    };
    if (g.nyang < 0 && !revive('pay')) return {state:'broke',after:null,revived,short:false};
    // 판을 끝낸 뒤 이자·혼 계약서·맷돌·복돼지 순서는 실제 정산과 같다.
    for (const t of g.talismans) t.asleep=false;
    const interest=g._stringIncome(), lottery=!!g.cnt('ghostlotto');
    g.nyang=Math.min(SAFE,g.nyang+interest);
    const cost=g.owns('soulbond')?g._bondCost():0;
    g.nyang-=cost;
    for(const t of g.talismans.filter(t=>t.id==='millstone')){
      const k=g.talismans.indexOf(t);
      if(k>=0&&millFood(g.talismans,k))g.talismans.splice(k+1,1);
    }
    g.talismans=g.talismans.filter(t=>t.id!=='persimmon'||TV.persimmon.plus-TV.persimmon.step*((t.n||0)+1)>0);
    if(pv&&!g.hunt&&g.round>=CFG.sweepSkip&&g.round<CFG.finalRound-1&&pv.bankrupt>=g.aliveCount-1) {
      const out=new Set(this._settle(this.score()).bankrupt);
      if(g.alive.every(foe=>foe.bossRound===CFG.finalRound||out.has(foe.i)))g.round=CFG.finalRound-1;
    }
    g.shop={};g.bought=0;
    const due=g.leavePreview(), wallet=g.nyang;
    // 자릿세가 부족해 실타래가 발동하면 부활금에 자릿세를 또 매기지 않는다.
    const after=due.short ? (revive('rent') ? g.nyang : null) : due.left;
    return {...due,wallet,interest,cost,lottery,round:g.nextRound,after,revived,state:after==null?'short':'enter'};
  }

  /** 지금 굿당을 나서면 복돼지가 줄 냥 */
  _piggy() { return this.shop && this.pan && this.bought === 0 && this.cnt('piggy') && this.nyang > 0 ? Math.floor(Math.min(this.nyang * TV.piggy.r, this._money(TV.piggy.max)) * this.cnt('piggy')) : 0; }
  /** 초보 실력 기반 적응형 할머니 지원: 1차 제패 전 이승 일반판에서 아직 익숙해지지 않은 초보인지 판정 */
  isStrugglingNovice() {
    if (!this.rookieAid || this.stake > 0 || this.mode === 'daily' || this.loop || this.overtime || this.over) return false;
    const mastered = (this.stats.wonPans || 0) >= 2 && (this.stats.bestScore || 0) >= 15 && this.nyang >= this.rentBase(Math.min(CFG.finalRound, (this.round || 1) + 1)) * 2;
    return !mastered;
  }
  /** 첫 런·적응형 초보 자릿세 지원: 자릿세가 모자라면 할머니가 모자란 몫을 대 준다 */
  rentHelp(have = this.nyang + this._piggy()) {
    if (this.over || this.nextRound < 2 || this.stake > 0) return null;
    const classic = !!(this.rookie && this.round === 1 && this.nextRound === 2);
    const adaptive = !classic && this.isStrugglingNovice() && this.round >= 1;
    if (!classic && !adaptive) return null;
    have = Math.max(0, have);
    const rent = this.rentFor(this.nextRound, have);
    return have < rent ? { short: rent - have, rent, have, ...(adaptive ? { adaptive: true } : {}) } : null;
  }
  /** 지금 굿당을 나서면: 복돼지가 주는 냥 · 낼 자릿세 · 남는 냥. startRound 와 같은 셈이다 */
  leavePreview() { const piggy = this._piggy(), have = this.nyang + piggy, rent = this.isFinal && this.overtime > 0 ? 0 : this.rentFor(this.nextRound, have); const help = this.rentHelp(have); return help ? { piggy, rent, left: 0, short: false, help: help.short } : { piggy, rent, left: have - rent, short: have < rent }; }

  /** 다음 라운드 진입. 자릿세를 내고 패를 돌린다. */
  startRound(opts = {}) {
    const ev = [];
    if (this.over) return ev;
    if (this.pan && this.pan.phase !== 'ended') return ev;
    if (this.practice && this.practice.lost) practiceBack(this);
    else if (this.practice) { if (this.practice === true && this.round === 0 && !this.pan) { delete this.practice; this.practice = { back: this.serialize() }; } else delete this.practice; }
    this._grown = null;
    if (this.shop && this.shop.jar) this.shop.jar = null; // 고르지 않고 나서면 덮는다
    this.perk = null;
    if (!opts?.trueYeomraDirect) { const pig = this._piggy(); if (pig > 0) { this._fire(ev, 'piggy', 'nyang'); this._gain(ev, pig, '복돼지 부적', 'piggy'); } } // 복돼지: 빈손으로 굿당을 나섰다
    if (!opts?.trueYeomraDirect && !(this.isFinal && this.pan && this.pan.result && this.overtime > 0)) {
      const prior = this.round, help = this.nextRound >= 2 ? this.rentHelp(this.nyang) : null; this.round = this.nextRound; if (this.rookie && this.round > 1) delete this.rookie;
      if (help) { this.nyang += help.short; ev.push({ t: 'rookieRent', short: help.short, rent: help.rent, have: help.have }); } // 바로 뒤의 rent 가 자릿세를 온전히 걷는다
      const rent = help ? help.rent : this.rentFor(this.round);
      if (rent > 0) {
        if (this.nyang < rent) {
          if (!this._revive(ev)) { this._gameOver(false, `자릿세 ${rent.toLocaleString('ko-KR')}냥을 내지 못했다`, ev, { type: 'rent', need: rent, had: this.nyang }); return ev; }
        } else { this.nyang -= rent; ev.push({ t: 'rent', amount: rent }); }
      } else if (this.round > 1 && this.cnt('taxfree')) this._fire(ev, 'taxfree', 'nyang');
      if (this.town) for (const g of this.alive) if (g.stakeLimit) g.nyang=g.stakeLimit;
      if (!this.hunt || prior !== this.round) this._stakesUp(ev);
      if (this.fullSeats) this._fillSeats(ev); else this._revenants(ev);
      this._debtors(ev);
      if (this.isFinal && !this.ghosts.some((g) => g.bossRound === CFG.finalRound && g.state === 'alive')) { this._yeomra(); ev.push({ t: 'yeomra', early: false, round: this.round }); } // 앞서 털렸어도 결승에는 반드시 돌아온다
    }
    if (this.fullSeats && (opts?.trueYeomraDirect || (this.isFinal && this.overtime > 0))) this._fillSeats(ev);
    // 저승길 결승: 백귀 99명이 결승 목표 수금(GOALS)을 넉넉히 감당하도록 최소 지갑을 보장해 목표 미달 공짜 전원파산을 방지한다
    if (this.trial && this.isFinal && GOALS[this.stake] > 0) {
      const floorNyang = Math.min(SAFE, Math.round(GOALS[this.stake] / 35 / 10) * 10);
      for (const g of this.alive) if (g.nyang < floorNyang) g.nyang = floorNyang;
    }
    for (const g of this.ghosts) if (g.hurt) g.hurt = 0;
    this._deal(ev);
    return ev;
  }

  /** 밤이 깊어 판돈이 뛴다. 아직 차례가 오지 않은 보스와 이번 라운드의 보스는 처음부터 제 몫을 들고 있으므로 그대로다 */
  _stakesUp(ev) {
    const r = Math.min(this.round, CFG.finalRound), x = CFG.stakesUp[r]; if (!(x > 1)) return;
    for (const g of this.alive) if (!(g.bossId && g.bossRound >= this.round)) g.nyang = Math.min(SAFE, Math.round(g.nyang * x / 10) * 10);
    ev.push({ t: 'stakes', x });
  }

  /** 원귀의 귀환: 너무 많이 쓸어버렸으면 파산했던 백귀가 새 밑천을 들고 제자리로 돌아온다. 이번 라운드의 보스는 앞서 파산했어도 언제나 제 판돈을 새로 들고 돌아온다 (결승의 염라는 _yeomra) */
  _revenants(ev) {
    if (this.isFinal && !this.alive.some((g) => g.bossRound !== CFG.finalRound)) return; // 결승 전에 다 쓸어버린 상: 염라와 단둘이 겨룬다
    const r = this.round, need = (CFG.revFloor[r] || 0) - this.aliveCount, boss = this.isFinal ? null : this.ghosts.find((g) => g.bossRound === r && g.state !== 'alive') || null; if (need <= 0 && !boss) return;
    const rest = need > 0 ? this.rng.shuffle(this.ghosts.filter((g) => !g.bossId && g.state !== 'alive')).sort((a, b) => b.tier - a.tier) : []; // 솜씨 좋은 놈부터 돌아온다
    const back = [...(boss ? [boss] : []), ...rest.filter((g) => g.state === 'pasan'), ...rest.filter((g) => g.state !== 'pasan')].slice(0, Math.max(need, boss ? 1 : 0)); if (!back.length) return; // 파산한 놈이 모자라면 쫓겨난 놈도 온다
    const big = this.loop ? this.scale * (1 + this.loop) : 1; let nyang = 0;
    for (const g of back) {
      const base = g === boss ? this._bossWallet(r) : CFG.revNyang[r] * this.walletScale * (1 + CFG.revSpread * (this.rng.next() * 2 - 1));
      Object.assign(g, { state: 'alive', back: true, nyang: Math.min(SAFE, Math.round(base * big / 10) * 10), pi: 0, gwang: 0, score: 0, warn: 0, fell: 0, fellRound: 0, fellNyang: 0 }); nyang += g.nyang;
    }
    if (boss) ev.push({ t: 'bossBack', id: boss.i, bossId: boss.bossId, round: r, nyang: boss.nyang, alone: need <= 0 });
    if (need > 0) ev.push({ t: 'revenant', ids: back.map((g) => g.i), round: r, nyang });
  }

  /** 노름빚: 밤이 깊으면 가장 가난한 놈들이 빚쟁이가 된다. 지갑이 얇아 내 스톱 한 번에 우르르 넘어간다. 보스는 빚을 지지 않는다 */
  _debtors(ev) {
    for (const g of this.ghosts) if (g.debtor) g.debtor = false; const r = this.round, share = CFG.debtors[r] || 0; if (!share) return;
    const pool = this.alive.filter((g) => !g.bossId).sort((a, b) => a.nyang - b.nyang || a.i - b.i), n = Math.round(pool.length * share), [lo, hi] = CFG.debtPurse, base = this._tableBase(r) * this.walletScale, ids = [];
    for (let k = 0; k < n; k++) { const g = pool[k], purse = Math.max(10, Math.round(base * lo * Math.pow(hi / lo, (k + this.rng.next()) / n) / 10) * 10); g.nyang = Math.min(g.nyang, purse); g.debtor = true; ids.push(g.i); }
    if (ids.length) ev.push({ t: 'debtors', ids, round: r, nyang: ids.reduce((a, i) => a + this.ghosts[i].nyang, 0) });
  }

  _buildDeck() {
    const deck = [];
    for (let s = 0; s < CFG.sets; s++) for (const c of CARDS) if (!this.banished.includes(c.month)) deck.push(c.id);
    const brush = TV.redbrush.n * this.cnt('redbrush');
    if (brush) { // 8월을 봉인했으면 붓은 남은 월의 광을 그린다 — 봉인한 월은 어떤 경우에도 덱에 없다
      const gw = this.banished.includes(8) ? CARDS.filter((c) => c.type === 'gwang' && !this.banished.includes(c.month)).map((c) => c.id) : ['c08_1'];
      for (let k = 0; k < brush; k++) deck.push(gw[k % gw.length]);
    }
    if (!this.novice) for (let k = Math.round(CFG.sets * CFG.bonusPub); k > 0; k--) deck.push(PUBLIC_BONUS.id); // 첫 런에는 보너스가 없다
    if (this.taboo?.fx?.noGwang) {
      for (let i = 0; i < deck.length; i++) {
        const c = cardDef(deck[i]);
        if (c?.type === 'gwang') {
          const pi = CARDS.find((x) => x.month === c.month && x.type === 'pi');
          if (pi) deck[i] = pi.id;
        }
      }
    }
    this.rng.shuffle(deck);
    return deck;
  }

  _inst(id) {
    const d = cardDef(id);
    const c = { uid: this.uidN++, id: d.id, month: d.month, type: d.type, name: d.name, piValue: d.piValue || 0, img: d.img };
    if (d.gather) c.gather = true; if (d.rain) c.rain = true; if (d.bird) c.bird = true; if (d.ribbon) c.ribbon = d.ribbon; if (d.wild) c.wild = true; if (d.bomb) c.bomb = true;
    if (d.bonus) { c.bonus = c.wild = true; if (!d.pub) c.own = true; if (d.lent) c.lent = true; if (d.first) c.first = true; } if (d.curse) c.curse = true; if (d.blank) c.blank = true; if (d.wildGwang) c.wildGwang = true;
    if (d.type === 'pi' && !d.wild && !d.bonus && d.piValue === 1 && this.ssangMonths.includes(d.month)) { c.piValue = 2; c.inscribed = true; }
    return c;
  }

  /** 첫 런에서 1라운드에 한 명도 못 쓰러뜨렸으면 2라운드 첫 손에 폭탄감을 한 번 쥐여 준다: 바닥에 한 장 깔린 달의 석 장. 덱과 맞바꾸므로 패의 수는 그대로다. 쥐여 준 달을 돌려준다(없으면 0) */
  _firstBomb(hand, floor, deck) {
    if (!this.novice || this.loop || this.round !== 2 || this.stats.bankrupt > 0) return 0; const n = (l, m) => l.filter((c) => c.month === m && !c.wild && !c.curse).length, at = (m) => deck.findLastIndex((id) => cardDef(id).month === m), inDeck = (m) => deck.filter((id) => cardDef(id).month === m).length;
    const l = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => n(floor, m) === 1 && n(hand, m) <= 3 && inDeck(m) >= 3 - n(hand, m)); if (!l.length) return 0; const m = l.sort((a, b) => n(hand, b) - n(hand, a) || a - b)[0];
    while (n(hand, m) < 3) { const k = hand.findIndex((c) => c.month && c.month !== m && !c.wild && !c.curse); if (k < 0) return 0; const [id] = deck.splice(at(m), 1); deck.unshift(hand[k].id); hand[k] = this._inst(id); }
    return m;
  }
  /** 첫 손에 같은 달이 넷 이상인 달. 없으면 0 */
  _tongOf(hand) { const n = {}; for (const c of hand) if (c.month && !c.wild && !c.curse) n[c.month] = (n[c.month] || 0) + 1; return Number(Object.keys(n).find((m) => n[m] >= 4) || 0); }
  _deal(ev) {
    sitDown(this);
    if (this.town) for (const e of ev) if (e.t==='revenant' || e.t==='debtors') e.nyang=e.ids.reduce((sum,i)=>sum+this.ghosts[i].nyang,0);
    for (const t of this.talismans) delete t.asleep;
    const deck = this._buildDeck();
    const total = deck.length;
    const rawHandN = CFG.handSize + TV.fan.n * this.cnt('fan') + Math.min(PERMA_MAX.p_hand, this.perma.p_hand || 0) + (this._gd.hand || 0) + (this.activeGate?.fx?.handDelta || 0) + (this.taboo?.fx?.handDelta || 0);
    // Muse W4 M-2 / W5 L-5 / Duet W5d L-3: 하한(6장)에 걸려 손패 대가가 무효화될 경우 복전 -1(복전 0이면 보유 냥 10%) 대체 대가 적용 + 1줄 이벤트 알림
    if (rawHandN < 6 && (this.activeGate?.fx?.handDelta || 0) < 0) {
      if (this.bok > 0) {
        this.bok = Math.max(0, this.bok - 1);
        ev.push({ t: 'gateFloorCost', gate: this.activeGate.id, kind: 'bok', amount: 1 });
      } else if (this.nyang > 0) {
        const loss = Math.max(1, Math.round(this.nyang * 0.10));
        this.nyang = Math.max(0, this.nyang - loss);
        ev.push({ t: 'gateFloorCost', gate: this.activeGate.id, kind: 'nyang', amount: loss });
      }
    }
    const handN = Math.max(6, rawHandN);
    const hand = [];
    for (const sid of this.specials.slice(0, CFG.pouch)) hand.push(this._inst(sid));
    const powder = this.cnt('powder') * TV.powder.n;
    for (let k = 0; k < powder; k++) { const c = this._inst('sp_bomb'); c.temp = true; hand.push(c); }
    const locks = this.owns('curselock') ? TV.curselock.n : 0;
    for (let k = 0; k < locks; k++) hand.push(this._inst('sp_curse'));
    const opening = {}, pile = this._bonusPile(), open0 = this._bonusOpenN(pile.length, handN - hand.length, opening);
    const mine = pile.splice(pile.length - open0, open0).map(id => this._inst(id));
    // 더미 끝이 맨 위다. 같은 추첨에서 요령으로 더 받은 패는 잘라낸 배열의 앞쪽에 있다.
    opening.cards = mine.map(({id,uid},i)=>({id,uid,source:i<opening.bell?'bell':'draw'}));
    hand.push(...mine);
    const first = this.lead ? this._inst(this.lead) : null; if (first) hand.push(first);
    const curses = hand.filter((c) => c.curse).length + mine.length + (first ? 1 : 0); // 저주패와 화약고의 폭탄패, 내 보너스는 손패 자리를 차지한다
    for (let k = 0; k < Math.max(3, handN - curses - this.cnt('powder') * TV.powder.hand); k++) hand.push(this._inst(deck.pop()));
    const floor = [], open = []; // open 처음 바닥에 깔린 공용 보너스
    // 몸주신의 폭탄패는 보너스패나 기본 손패, 구매한 요괴패 자리를 차지하지 않는다.
    for (let k = 0; k < (this._gd.roundBombs || 0); k++) hand.push({ ...this._inst('sp_bomb'), temp: true, guardianGift: true });
    if (this.pact?.fx?.evenRoundBomb && (this.stats.pans + 1) % 2 === 0) {
      for (let k = 0; k < this.pact.fx.evenRoundBomb; k++) hand.push({ ...this._inst('sp_bomb'), temp: true, pactGift: true });
    }
    { const cnt = {}; let guard = 0; while (floor.length < CFG.floorSize && deck.length && guard++ < 200) { const id = deck.pop(); const m = cardDef(id).month; if (!m) { open.push(this._inst(id)); continue; } if ((cnt[m] || 0) >= 2) { deck.unshift(id); continue; } cnt[m] = (cnt[m] || 0) + 1; floor.push(this._inst(id)); } }
    const bombMonth = this._firstBomb(hand, floor, deck), help = this._helpCard(), late = !!help && this._helpLate(), lent = late ? null : help; if (lent) hand.push(this._inst(lent)); // 빌린 패는 손패 자리를 줄이지 않는다
    if (late) for (let guard = 0; guard < 20; guard++) { // 같은 판의 첫 손에는 같은 달이 두 장까지만 온다: 석 장이면 첫 차례에 폭탄이 터진다
      const n = (m) => hand.filter((c) => c.month === m).length, k = hand.findLastIndex((c) => c.month && n(c.month) > 2); if (k < 0) break; const at = deck.findLastIndex((id) => { const x = cardDef(id).month; return x && n(x) < 2; }); if (at < 0) break; const [id] = deck.splice(at, 1); deck.unshift(hand[k].id); hand[k] = this._inst(id); }
    if (this.novice && !this.loop && this.round <= 2) for (let m, guard = 0; (m = this._tongOf(hand)) && guard < 20; guard++) { const at = deck.findLastIndex((id) => { const x = cardDef(id).month; return x && x !== m && hand.filter((c) => c.month === x).length < 2; }); if (at < 0) break; const [id] = deck.splice(at, 1), k = hand.findLastIndex((c) => c.month === m && !c.wild); deck.unshift(hand[k].id); hand[k] = this._inst(id); } // 첫 런의 두 판은 배우는 판이다: 총통이 나올 손이면 한 장을 덱과 바꾼다
    hand.sort(byMonth);
    const months = []; for (let m = 1; m <= 12; m++) if (!this.banished.includes(m)) months.push(m);
    const purchased=this.pan?.purchasedWin;
    const held=purchased&&this.talismans.find(t=>t.uid===purchased.uid&&t.id===purchased.id);
    const pan = this.pan = {
      ...(held?{firstCharm:{uid:held.uid,id:held.id,ed:held.ed,
        ...(purchased.fusedFrom?{fusedFrom:purchased.fusedFrom}:{}),
        effects:[...new Set(ev.filter(x=>x.t==='talisman'&&x.uid===held.uid&&x.fx!=='grow').map(x=>x.fx))]}}:{}),
      deck, total, hand, floor, cap: { gwang: [], yeol: [], tti: [], pi: [] }, stolenPi: 0,
      go: 0, shakes: 0, shook: 0, bombs: 0, tricks: 0, jjok: 0, owed: false, turn: 0, lastGoScore: 0, steals: 0, maxSteal: 0,
      phase: 'play', result: null, enrage: 1, shakeMonths: [], dbl: this.dbl || 1, tong: this._tongOf(hand), ppuks: 0, lend: late ? help : null, // dbl 지난 판이 나가리면 두 배 · tong 총통의 달 · ppuks 이 판에 내가 싼 뻑
      // 피 뭉치: 백귀가 줄어들수록 한 명이 쥔 피가 두꺼워진다 (강탈 1회 ≈ 항상 99장 규모)
      per: Math.max(1, Math.round(CFG.ghosts / Math.max(1, this.aliveCount))),
      robbed: 0, fallen: 0, rivals: [], aimMode: null, luckyMonth: this.cnt('season') ? this.rng.pick([...new Set(hand.filter((c) => c.month).map((c) => c.month))].concat(hand.some((c) => c.month) ? [] : months)) : 0, luck: 0, lean: 0, broke: 0, hush: false, quake: 0, bribed: 0, doll: 0, reborn: 0, foxNext: false, fuses: [], piX: 1, wine: 0, yut: 0,
      firstBonus: { ...opening, fixed: first ? 1 : 0, lent: lent ? 1 : 0, public: hand.filter(c => c.id === PUBLIC_BONUS.id).length },
      bonus: pile, bonusUsed: [], chain: 0, chainTop: 0, nextPi: 1, bPlus: 0, bX: 1, laid: [], drawnT: 0, steal0: 0, wake: [], bOnce: {}, lastBonus: null, bonusT: 0, // 내 보너스 더미(맨 뒤가 맨 위) · 쓴 것 · 이번 차례의 연쇄 · 가장 긴 연쇄 · 다음 보너스의 피 배수 · 판의 +배와 ×배
    };
    this._sync();
    this.stats.pans++;
    for (const g of this.ghosts) {
      if (g.state !== 'alive') continue;
      g.plan = null; g.sets = []; g.stun = 0; g.took = []; g.c9 = g.cg = g.cr = g.cy = g.ct = g.cs = g.cp = 0;
      g.pi = this.rng.range(...CFG.pi0) * pan.per; g.gwang = this.rng.next() < CFG.gwang0 ? 1 : 0; g.score = 0; g.warn = 0; g.go = 0; g.goAt = 0;
    }
    ev.push({ t: 'deal', round: this.round, boss: this.bossActive ? this.boss : null, overtime: this.overtime, dbl: pan.dbl });
    // 판 시작 「삼신 점괘 3패」 (초보 첫 판·염라 2페이즈 제외, 시드 결정론)
    if (!this.tutorial && !this.yeomraP2 && !this.trueYeomraP2 && (this.stake > 0 || this.stats.pans >= 2)) {
      const oc = rollOracle(`점괘/${this.seed}/${this.loop}/${this.round}/${this.overtime}/${this.stats.pans}`);
      pan.oracle = oc;
      if (oc.bomb) { hand.push({ ...this._inst('sp_bomb'), temp: true, oracleGift: true }); hand.sort(byMonth); }
      if (oc.bonus) { hand.push(this._inst(PUBLIC_BONUS.id)); hand.sort(byMonth); }
      if (oc.walletX > 1) { for (const g of this.alive) { g.nyang = Math.min(SAFE, Math.round(g.nyang * oc.walletX / 10) * 10); if (g.inHandCash != null) g.inHandCash = g.nyang; } }
      if (oc.shield) pan.oracleShield = true;
      ev.push({ t: 'oracle', oracle: oc });
    }
    if (this.pact?.fx?.firstGoShield) pan.pactShield = true;
    if (first) ev.push({ t: 'lead', id: first.id, uid: first.uid, card: first });
    if (!late) this._helpTell(ev, lent, hand);
    if (bombMonth) ev.push({ t: 'firstBomb', month: bombMonth, say: '같은 달 석 장이다. 바닥에 한 장 더 있으니 한꺼번에 내리쳐라!' });
    for (let k = this.cnt('foundling') * TV.foundling.n; k > 0 && this.talismans.length < this.slots; k--) { // 업둥이
      const pool = TALISMANS.filter((x) => x.rarity === 1 && !this.owns(x.id) && !this.locked.includes(x.id)); if (!pool.length) break;
      const x = this.rng.pick(pool), t = this.addTalisman(x.id, null, 0); t.gift = this.bok!=null ? Math.round(this.charmPrice(x.price)/4) : Math.round(this.priceOf(x.price) / 40) * 10;
      this._checkSamhap(t);
      this._fire(ev, 'foundling', 'card'); ev.push({ t: 'talismanGain', talisman: { uid: t.uid, id: t.id, ed: t.ed }, by: 'foundling' });
    }
    if (this.cnt('yut')) { const q = this.rng.int(16), k = q < 4 ? 1 : q < 10 ? 2 : q < 14 ? 3 : q === 14 ? 4 : 5; pan.yut = k; this._fire(ev, 'yut', 'deal', `${YUT[k]} ${['', `+${TV.yut.pts}점`, `×${TV.yut.gae}`, `×${TV.yut.geol}`, `×${TV.yut.x4}`, `×${TV.yut.x5}`][k]}`); }
    if (pan.luckyMonth) this._fire(ev, 'season', 'deal', `운수 월은 ${pan.luckyMonth}월`);
    if (powder) this._fire(ev, 'powder', 'deal');
    if (locks) this._fire(ev, 'curselock', 'curse');
    if (this.cnt('ledger') && !this.isFinal) {
      const victims = this._poorest(TV.ledger.n * this.cnt('ledger'));
      let loot = this._loot(victims);
      loot *= TV.ledger.r; if (victims.length) { this._fire(ev, 'ledger', 'ghost'); this._gain(ev, loot, '저승 명부', 'ledger'); this._fall(ev, victims, 'dead', '저승 명부'); }
    }
    const gifts = [...Array(TV.obanggi.n * this.cnt('obanggi')).fill('오방기'), ...Array(this._gd.gwang || 0).fill('산신령')];
    for (const from of gifts) {
      const gw = this._inst(this.rng.pick(CARDS.filter((c) => c.type === 'gwang' && !c.rain && !this.banished.includes(c.month)).map((c) => c.id)));
      this._keep(ev, [gw]); if (from === '오방기') this._fire(ev, 'obanggi', 'card'); ev.push({ t: 'gift', card: gw, label: from });
    }
    pan.gwangAte = pan.gwangGot = false; // 받은 광은 먹은 광이 아니다
    // 흔들기: 같은 월 3장 이상이면 자동 선언 (바닥에 같은 월이 있으면 폭탄 대기)
    const byM = {};
    for (const c of hand) if (c.month) (byM[c.month] ||= []).push(c);
    for (const m of Object.keys(byM)) {
      if (byM[m].length >= 3 && !floor.some((f) => f.month === +m)) { pan.shakes++; pan.shook++; pan.shakeMonths.push(+m); }
    }
    if (pan.shakes) { if (this.cnt('bangmangi')) this._fire(ev, 'bangmangi', 'deal'); ev.push({ t: 'shake', months: pan.shakeMonths.slice() }); }
    if (this._rule('hideFloor') && !this._doll(ev, 'hideFloor')) {
      for (const f of this.rng.shuffle(floor.slice()).slice(0, 2)) f.hidden = true;
      ev.push({ t: 'boss', rule: 'hideFloor', boss: this._bossBy('hideFloor') });
    }
    if (this._rule('faceless') && !this._doll(ev, 'faceless')) {
      const picks = this.rng.shuffle(hand.filter((c) => !c.wild && !c.curse)).slice(0, 3); for (const c of picks) c.faceless = true;
      ev.push({ t: 'boss', rule: 'faceless', boss: this._bossBy('faceless'), uids: picks.map((c) => c.uid) });
    }
    if (this._rule('sleepTalisman')) this._lull(ev);
    this._fillRivals(ev);
    // 자리: 지난 판에 내가 났으면 선(1번), 아니면 끝자리. 첫 판은 선이다. 광은 지난 판을 졌을 때만 판다(나가리와 광을 판 뒤는 진 것이 아니다). 황금 두꺼비·도박부·로또 세트는 첫 판만 아니면 판다. 결승에서는 못 판다
    const gw = !this.isFinal && hand.some((c) => c.type === 'gwang'), why = this.last || 'first'; pan.seat = why === 'first' || why === 'won' ? 1 : CFG.seats;
    // 튜토리얼·할머니 대여패 첫 등장 구간에서는 광팔이 선택창을 띄우지 않는다
    const tutNoLotto = !!(this.novice && (lent || late || this.round <= 3));
    const canLotto = !tutNoLotto && gw && (why === 'lost' || (why !== 'first' && this.sellSeat() === 1)); if (canLotto && this.round >= 2) this.stats.sold = (this.stats.sold || 0) + 1; ev.push({ t: 'seat', seat: pan.seat, sell: canLotto, why });
    pan.phase = canLotto ? 'choice' : 'play';
    pan.canLotto = canLotto; if (open.length) this._bonusOpen(ev, open);
    if (!canLotto) this._begin(ev);
    return ev;
  }
  /** 첫 차례를 연다. 총통이면 곧바로 고/스톱을 묻는다 */
  _begin(ev) {
    if (this.trial && this.isFinal) {
      this.trial.clock = 0;
      this.pan.trialExtra = this.overtime;
      sealSlot(this, 0);
    }
    const pan = this.pan; if (pan.tong) { ev.push({ t: 'chongtong', month: pan.tong, uids: pan.hand.filter((c) => c.month === pan.tong && !c.wild).map((c) => c.uid), pts: CFG.instantPts }); if (this.canAsk()) return void this._ask(ev, false); }
    this._turnStart(ev);
  }

  chooseFight() { const ev = []; if (this.pan && this.pan.phase === 'choice') { this.pan.phase = 'play'; this._begin(ev); } return ev; }

  /** 첫 런의 맨 첫 판, 할머니가 건네기 전의 차례: 덱의 맨 위에 손에 없는 달을 둔다. 쪽·따닥이 나면 백 명의 피를 한꺼번에 뜯어, 짝 맞추기를 배우기도 전에 고를 묻게 된다 */
  _calmTop() { const { deck, hand } = this.pan, ms = new Set(hand.map((c) => c.month)), at = deck.findLastIndex((id) => { const m = cardDef(id).month; return m && !ms.has(m); }); if (at >= 0 && at < deck.length - 1) [deck[at], deck[deck.length - 1]] = [deck[deck.length - 1], deck[at]]; }
  /** 내 차례가 시작될 때: 손이 꼬였으면 환생 부적이 손패를 갈아 준다 */
  _turnStart(ev) {
    sealSlot(this, this.pan.turn);
    this._refreshHand(ev);
    tieHand(this);
  }
  _refreshHand(ev) {
    if (this.yeomraP2 || this.trueYeomraP2) return;
    const pan = this.pan; if (pan.lend && pan.phase === 'play') { if (pan.turn >= CFG.helpLate - 1) this._helpGive(ev); else this._calmTop(); }
    if (pan.reborn >= TV.rebirth.n * this.cnt('rebirth') || !pan.hand.length || pan.deck.length < pan.hand.length + TV.rebirth.more + 2) return;
    if (pan.hand.length < 3 || pan.hand.filter((c) => c.wild || this._preview(c).kind !== 'none').length > TV.rebirth.max) return;
    pan.reborn++;
    // 주머니와 부적에서 받은 고정패도 그대로 쥔다. 기존 저장의 패에도 같은 기준을 쓴다.
    const keep = pan.hand.filter(c => c.bonus || c.blank || SPECIAL_BY_ID[c.id]);
    const count = pan.hand.length - keep.length + TV.rebirth.more;
    const drawn = Array.from({length:count}, () => this._inst(pan.deck.pop()));
    pan.hand = [...keep, ...drawn].sort(byMonth);
    this._fire(ev, 'rebirth', 'card');
    ev.push({ t: 'handSwap', cards: pan.hand.slice(), kept: keep.map(c=>c.uid), drawn: drawn.map(c=>c.uid) });
  }

  // ── 보스 룰 도우미 ──
  /** 제웅 부적이 보스 룰을 대신 맞는다 */
  _doll(ev, rule) {
    if (this.pan.doll >= TV.strawdoll.n * this.cnt('strawdoll')) return false;
    this.pan.doll++; this._fire(ev, 'strawdoll', 'guard', `제웅 부적이 ${this._bossBy(rule).ruleName}을(를) 대신 맞았다`); return true;
  }
  /** 장산범: 깨어 있는 부적 하나를 재우고 앞서 재운 것은 깨운다 */
  _lull(ev) {
    const awake = this.talismans.filter((t) => !t.asleep); if (!awake.length || this._doll(ev, 'sleepTalisman')) return;
    const t = this.rng.pick(awake);
    for (const x of this.talismans) delete x.asleep;
    t.asleep = true; this._sync();
    ev.push({ t: 'boss', rule: 'sleepTalisman', boss: this._bossBy('sleepTalisman'), uid: t.uid, id: t.id, name: TALISMAN_BY_ID[t.id].name });
  }

  // ── 백귀가 쓰러질 때 ──
  _poorest(n) { return this.alive.filter((g) => !g.bossId).sort((a, b) => a.nyang - b.nyang).slice(0, Math.max(0, Math.min(n, this.aliveCount - 1))); }
  /** 쓰러진 차례를 남긴다(정산의 생존 순위): fell 1부터 커지고 함께 쓰러지면 같은 번호 · fellRound 그 라운드 · fellNyang 쓰러지기 바로 전의 냥. 되살아나면 0 */
  _fell(list) { const n = Math.max(0, ...this.ghosts.map((x) => x.fell || 0)) + 1; for (const g of list) { g.fell = n; g.fellRound = this.round; if (g.nyang > 0 || !g.fellNyang) g.fellNyang = g.nyang; } }
  /** 판돈을 통째로 빼앗는다 */
  _loot(list) { let sum = 0; for (const g of list) { g.fellNyang = g.nyang; sum += g.nyang; g.nyang = 0; } return sum; }
  _fall(ev, list, kind, label) {
    if (!list.length) return;
    this._fell(list); for (const g of list) g.state = kind;
    const e = { t: 'ghostOut', kind, ids: list.map((g) => g.i) }; if (label) e.label = label; ev.push(e);
    this._mourn(ev, list);
  }
  /** 쓰러진 백귀에게서 부적이 챙기는 것: 묘지기(영원히 자란다) · 넝마주이(피) */
  _mourn(ev, list) {
    const pan = this.pan; this._grow(ev, 'gravekeeper', list.length);
    if (pan && pan.phase !== 'ended') {
      pan.fallen += list.length;
      const rag = this.cnt('ragpicker');
      if (rag) {
        const pool = list.reduce((a, g) => a + g.pi, 0), n = Math.floor(pool * TV.ragpicker.r * rag);
        const gained = n * pan.piX;
        // 마지막 한 건과 판 합계만 남긴다. 미리 보기 사본이 원판 기록을 바꾸지 않게 새 값으로 교체한다.
        if (list.length) pan.ragReceipt = {
          count: list.length, pool, copies: rag, picked: n, piX: pan.piX, gained,
          total: (pan.ragReceipt?.total || 0) + gained,
          uids: providers(this.talismans,'ragpicker').map(t => t.uid)
        };
        for (const g of list) g.pi = 0;
        if (n > 0) {
          pan.stolenPi += n; this._fire(ev, 'ragpicker', 'steal');
          ev.push({ t: 'piGain', src: 'ragpicker', n: gained, ids: list.map(g => g.i), pi: piCount(pan) });
        }
      }
    }
  }

  // 광팔이. 예전 저장과 모의 진행의 호환을 위해 결과의 type은 유지한다.
  /** 이 자리부터 광을 팔 수 있다. 본디 맨 끝자리뿐이고, 금두꺼비·도박부·로또 세트가 있으면 이긴 판 뒤의 선 자리에서도 판다 */
  sellSeat() { return this.hasSet('로또') || this.cnt('goldtoad') || this.cnt('gambler') ? 1 : CFG.seats; }
  saleInfo() {
    const cards = this.pan?.hand.filter(c => c.type === 'gwang') || [];
    const own = cards.length;
    const fee = own ? CFG.lottoFee[Math.min(Math.max(this.round, 1), CFG.finalRound - 1)] * this.scale * Math.pow(TV.gambler.fee, this.cnt('gambler')) * Math.pow(TV.goldtoad.fee, this.cnt('goldtoad')) : 0;
    return { cards, own, fee: Math.floor(fee) };
  }
  lottoInfo() { return this.saleInfo(); }
  chooseLottery() { return this.sellGwang(); }
  sellGwang() {
    const pan = this.pan, ev = [];
    if (this.over || !pan || pan.phase !== 'choice' || !pan.canLotto || this.isFinal || this.round < 2) return ev;
    const { cards, own, fee } = this.saleInfo();
    if (!own || !fee) return ev;
    pan.phase = 'ended';
    pan.canLotto = false;
    pan.result = { type: 'lotto', soldCards: cards.map(c => c.id), fee };
    if (this.cnt('gambler')) this._fire(ev, 'gambler', 'deal');
    if (this.cnt('goldtoad')) this._fire(ev, 'goldtoad', 'nyang');
    this._gain(ev, fee, '광값', 'gwangsale');
    this._brawl(ev);
    this._afterPan(ev);
    return ev;
  }


  /** 정원 밖으로 밀려날 백귀: 가난한 순서. 아직 차례가 오지 않은 보스만 면제된다 (난투와 컷오프가 같은 기준을 쓴다). */
  _overQuota() {
    const cut = Math.max(0, this.aliveCount - CFG.quota[Math.min(this.round, CFG.finalRound)]);
    return this.alive.filter((g) => !(g.bossId && g.bossRound > this.round)).sort((a, b) => a.nyang - b.nyang).slice(0, cut);
  }
  _brawl(ev) {
    const out = this._overQuota(); if (!out.length) return;
    this._fall(ev, out, 'ko', '백귀 난투');
  }

  // ── 조준 ──
  /** 조준은 화투를 낼 때마다 엔진이 저절로 고른다(botAim). 이 함수는 시험과 도구가 하나로 묶어 둘 때만 쓴다. null 이면 다시 저절로 */
  setTarget(id) { if (id === null) delete this.aimPin; else if (TARGET_MODES.some((m) => m.id === id)) this.target = this.aimPin = id; }

  // ── 패 내기 ──
  /** 손패가 지금 바닥에서 무엇을 먹을 수 있는지 (UI 힌트/봇 공용). 얼굴 없는 패는 알려 주지 않는다. */
  preview(uid, { take, odds = true } = {}) {
    const pan = this.pan; if (!pan) return null;
    const c = pan.hand.find((x) => x.uid === uid); if (!c) return null;
    if (this.tied(uid)) return { kind: 'none', targets: [], tied: true };
    return c.faceless ? { kind: 'unknown', targets: [], faceless: true } : ((pv) => (odds ? { ...pv, odds: this._odds(c, pv) } : pv))(this._preview(c, take));
  }
  /** 그 패를 낸 뒤 덱을 뒤집어 쪽·뻑·따닥이 날 확률(0~1). 부적이 하는 일까지 셈한다. by 는 확률을 바꾼 부적의 id(주술 세트는 '주술 세트'). 덱의 순서는 엿보지 않는다: 거울이 있으면 맨 위 한 장만 안다 */
  _odds(c, pv) {
    const pick=c.wildGwang?floorOf(this.pan,pv.targets[0]):null;
    const out = { jjok: 0, ppuk: 0, ttadak: 0, by: [] }, pan = this.pan, m = pick&&!pick.hidden?pick.month:c.month; if (!m || (c.wild&&!c.wildGwang) || c.curse || !pan.deck.length || pv.fox || (pv.kind !== 'none' && pv.kind !== 'match')) return out;
    const key = pv.kind === 'none' ? 'jjok' : pv.ttadakChance ? 'ttadak' : 'ppuk', mon = pan.deck.map((id) => cardDef(id).month).filter(Boolean), /* 공용 보너스가 뒤집히면 한 장을 더 뒤집으므로 화투만 센다 */ share = (f) => { const l = mon.filter(f); return l.length ? l.filter((x) => x === m).length / l.length : null; }, top = this.has('mirror') ? mon[mon.length - 1] : null; let p;
    if (key === 'ttadak' && (pan.hand.length <= 1 || mon.length <= 1)) { out.last = true; return out; }
    if (key === 'jjok' && this._calls() && mon.includes(m)) { p = 1; out.by.push('주술 세트'); }
    else if (pan.foxNext) { // 고를 외칠 때 바닥과 짝이 맞는 패를 이미 맨 위로 올려 두었다. 뻑이 날 짝이면 낼 때 다른 짝으로 바꾼다
      out.by.push('foxtail'); const fl = new Set(pan.floor.map((f) => f.month)), has = share((x) => fl.has(x)) !== null, other = mon.some((x) => fl.has(x) && x !== m);
      if (key === 'ppuk') p = other ? 0 : top != null ? +(top === m) : has ? 1 : share(() => true);
      else if (top != null) { p = +(top === m); out.by.push('mirror'); }
      else p = has ? share((x) => fl.has(x)) : key === 'jjok' && mon.includes(m) ? 1 : share(() => true);
    } else if (top != null) { p = +(top === m); out.by.push('mirror'); } else p = share(() => true);
    if (key === 'ppuk' && this.cnt('gourd')) { p = 0; out.by = ['gourd']; }
    out[key] = p; return out;
  }
  /** 낸 패가 먹을 바닥패를 고를 수 있을 때 그 거리를 모두 준다: 같은 달이 둘일 때다.
   *  [{ uid, card, best, total 먹은 뒤의 총점, mult 먹은 뒤의 배수, breaks:[족보가 깨지는 백귀] }, …]. best 는 낸 뒤의 점수가 가장 높은 것이고 고르지 않으면 그것을 먹는다. 무엇을 먹어도 똑같거나 고를 것이 없으면 null. 가려진 패는 거리에 넣지 않는다 */
  choices(uid) {
    const pan = this.pan; if (!pan || pan.phase !== 'play' || this.over) return null;
    const c = pan.hand.find((x) => x.uid === uid); if (!c || c.faceless || c.curse || c.bonus) return null;
    if(c.wildGwang){
      if(pan.floor.length<2||this.tied(uid))return null;
      const best=this._wildMatch().targets[0];
      return pan.floor.map(f=>({uid:f.uid,card:f.hidden?{uid:f.uid,hidden:true}:f,best:f.uid===best,
        wildGwang:true,breaks:[]}));
    }
    const l = this._takes(c); if (l.length < 2 || l.some((f) => f.hidden)) return null;
    const v = this._takeScores(c, l), top = this._topTake(v), out = v.map((x) => ({ uid: x.f.uid, card: x.f, best: x === top, total: x.total, mult: x.mult, breaks: this.rivals().filter((g) => g.plan && (this._wants(g.plan, x.f) || this._wants(g.plan, c))).map((g) => g.i) }));
    return v.every((x) => x.f.month === v[0].f.month && x.val === v[0].val && x.total === v[0].total && x.mult === v[0].mult) && out.every((x) => x.breaks.join() === out[0].breaks.join()) ? null : out;
  }
  /** 그 패가 먹을 수 있어 하나를 골라야 하는 바닥패들 */
  /** 피·광·월 세트: 이번 차례에 먹은 것 때문에 터지는 강탈 */
  _setSteals(ev, dry = false) {
    const pan = this.pan, on = setsOf(this.talismans), go = (g, k) => { ev.push({ t: 'set', group: g }); for (let i = 0; i < k; i++) { const at = ev.length; this._steal(ev, 'set', i > 0); this._linkSteal(ev, at, dry); } };
    if (pan.ssangAte) { pan.ssangAte = false; if (on.피 && (pan.raidPi || 0) < SV.피.max) { pan.raidPi = (pan.raidPi || 0) + 1; go('피', SV.피.k); } } if (pan.gwangGot) { pan.gwangGot = false; if (on.광 && (pan.raidGw || 0) < SV.광.max) { pan.raidGw = (pan.raidGw || 0) + 1; go('광', 1); } }
    if (on.월) { const m = this._fours(), k = m - (pan.fours || 0); if (k > 0) { pan.fours = m; go('월', SV.월.k * k); } }
  }
  _fours(cap = this.pan.cap) { const m = {}; for (const k in cap) for (const c of cap[k]) if (c.month) m[c.month] = (m[c.month] || 0) + 1; return Object.values(m).reduce((a, n) => a + Math.floor(n / SV.월.cards), 0); }
  /** 파산 세트: 새 족보를 이룰 때마다 가장 가난한 백귀를 턴다 */
  _setKills(ev) {
    if (!this.hasSet('파산')) return; const pan = this.pan, was = pan.madeKeys || [], now = this.score().ownKeys.filter((k) => !was.includes(k)); if (!now.length) return; pan.madeKeys = [...was, ...now];
    const l = this._poorest(SV.파산.k * now.length); if (!l.length) return; ev.push({ t: 'set', group: '파산', ids: l.map((g) => g.i) }); const loot = this._loot(l); for (const g of l) this._bankrupt(g); this._fall(ev, l, 'pasan', '족보에 털렸다'); this._gain(ev, loot, '파산 세트', 'set');
  }

  /** 주술 세트: 짝 없이 낸 패의 짝을 덱이 내줄 수 있는가 */
  _calls() { return (this.pan.called || 0) < SV.주술.call && this.hasSet('주술'); }
  _bombable(h, f) { return (h >= 3 && f >= 1) || (h >= SV.폭탄.hand && f >= 1 && this.hasSet('폭탄')); }
  // 만능 광은 공개된 짝을 먼저 추천하고, 가려진 패도 직접 지정할 수 있다.
  // 미리보기에는 가린 패의 월이나 그 패로 완성되는 묶음을 내보내지 않는다.
  _wildMatch(take) {
    const {floor}=this.pan;
    if(!floor.length)return {kind:'none',targets:[],self:true,wildGwang:true};
    let pick=floorOf(this.pan,take);
    if(!pick){
      const weight=f=>f.hidden ? -1 :
        (floor.filter(x=>!x.hidden&&x.month===f.month).length>=3?1000:0)+cardValue(f);
      pick=floor.reduce((a,b)=>weight(b)>weight(a)?b:a);
    }
    const mates=pick.hidden?[]:floor.filter(x=>!x.hidden&&x.month===pick.month&&x!==pick);
    const sweep=mates.length>=2;
    return {kind:sweep?'sweep':'match',targets:[pick.uid,...(sweep?mates.map(x=>x.uid):[])],
      wildGwang:true,ttadakChance:mates.length===1};
  }
  _takes(c) {
    if (c.bonus || c.wild) return []; const fl = this.pan.floor;
    const same = fl.filter((f) => f.month === c.month); if (this._bombable(this.pan.hand.filter((h) => h.month === c.month).length, same.length)) return []; /* 폭탄은 다 먹는다 */ return same.length === 2 ? same : [];
  }
  /** 하나씩 먹어 본 점수. playPreview 와 같은 그림자에서 playCard 를 돌린다 */
  _takeScores(c, l) { return l.map((f) => { const s = this._shadow(); s._quick = true; s.playCard(c.uid, { take: f.uid, dry: true }); const sc = s.score(); return { f, total: sc.total, mult: sc.mult, val: f.hidden ? 0 : cardValue(f) }; }); }
  _topTake(v) { return v.reduce((a, b) => ((b.total - a.total || b.mult - a.mult || b.val - a.val) > 0 ? b : a)); }
  _take(c, l, take) { return l.find((f) => f.uid === take) || (l.length < 2 ? l[0] : this._quick ? l.slice().sort((a, b) => cardValue(b) - cardValue(a))[0] : this._topTake(this._takeScores(c, l)).f); }
  bojagiTargets() {
    const floor = this.pan.floor;
    const singles = floor.filter(c => c.month && !c.hidden && floor.every(x => x === c || x.month !== c.month));
    // 초보가 아무 약한 홑피나 실수로 고르지 않도록, 광·열끗·띠·쌍피가 있으면 가치 있는 패를 우선 대상으로 제한
    const rich = singles.filter(c => c.type !== 'pi' || c.piValue >= 2);
    return rich.length ? rich : singles;
  }
  // 선택창에서는 새 패의 일련번호도 실제 판에 쓰지 않는다.
  splitTrio(target,preview=false) {
    const source=preview?Object.create(this):this;
    return CARDS.filter(d=>d.month===target.month&&d.id!==target.id).slice(0,3).map(d=>source._inst(d.id));
  }
  _noPlayableCard() {
    const hand = this.pan.hand;
    return !hand.length || (hand.every(c => isSplitBonus(c.id)) && !this.bojagiTargets().length);
  }
  // 자동 연계와 기본 추천은 뒤집을 패를 보지 않고 공개 패로 완성되는 점수만 비교한다.
  _bombMate(trio,pair) {
    const p=this.pan,visible=pair.filter(f=>!f.hidden);
    if(visible.length<2||trio.some(c=>c.faceless||c.hidden))return visible[0]||pair[0];
    const shakes=Math.max(0,(p.shakes||0)-Number(p.shakeMonths?.includes(trio[0].month)??false));
    const evaluate=f=>{
      const cap=Object.fromEntries(Object.entries(p.cap).map(([k,l])=>[k,l.slice()]));
      for(const c of [...trio,f])cap[c.type].push(c);
      const sc=calcScore({...p,cap,shakes,bombs:(p.bombs||0)+1},this.relics);
      return {f,total:sc.total,own:sc.own,mult:sc.mult,val:cardValue(f)};
    };
    const [a,b]=visible.map(evaluate);
    return (b.total-a.total||b.own-a.own||b.mult-a.mult||b.val-a.val)>0?b.f:a.f;
  }
  _preview(c, take, bomb = true) {
    const pan = this.pan;
    if (c.curse) return { kind: 'none', targets: [], curse: true, ...(c.blank ? { blank: true } : {}) };
    if (c.bonus) return { kind: 'bonus', targets: [], ...this.bonusInfo(c.uid) };
    if (c.wildGwang) return this._wildMatch(take);
    if (c.wild) return { kind: c.bomb ? 'bomb' : 'none', targets: [], self: true, bomb: !!c.bomb }; // 달이 없는 요괴 패: 짝을 먹지 않고 저 혼자 내 것이 된다
    const same = pan.floor.filter((f) => f.month === c.month);
    const inHand = pan.hand.filter((h) => h.month === c.month);
    if (bomb && this._bombable(inHand.length, same.length)) {
      const two=same.length===2;
      const trio=[c,...inHand.filter(h=>h!==c)].slice(0,3);
      const picked=two && (same.find(f=>f.uid===take)||this._bombMate(trio,same));
      return { kind:'bomb',targets:two?[picked.uid]:same.map(f=>f.uid),bomb:true,handUids:trio.map(h=>h.uid) };
    }
    if (same.length === 0) return { kind: 'none', targets: [], ...(this._calls() ? { call: true } : {}) };
    if (same.length >= 3) return { kind: 'sweep', targets: same.map((f) => f.uid) };
    if (same.length === 2) { const best = this._take(c, same, take); return { kind: 'match', targets: [best.uid], ttadakChance: true }; }
    return { kind: 'match', targets: [same[0].uid] };
  }

  /** 부적이 덱에서 n장을 더 뒤집는다(연쇄의 줄에 세운다). 뒤집힌 패는 같은 달만 먹고, 없으면 바닥에 깔린다 */
  _flipMore(ev, id, n) { if (n > 0 && this.chainAdd(ev, id, { act: 'flip', n })) this._fire(ev, id, 'card'); }
  /** 먹은 패를 갈래마다 쌓는다. 처음 먹은 석 장에는 겹눈이 표시하고, 열끗은 장구를 키운다 */
  _keep(ev, cards) {
    const pan = this.pan; let ss = 0; { const tied = cards.filter((c) => c.tied); if (tied.length) { const l = tied.flatMap((c) => c.tied); for (const c of tied) delete c.tied; for (const c of l) if (c.own) (pan.wake ||= []).push({ card: c, from: 'tied' }); cards = [...cards, ...l]; ev.push({ t: 'bonusTake', who: 'me', uids: l.map((c) => c.uid), cards: l, bound: true }); } } // 묶인 보너스가 딸려 온다
    if (this._veil) cards = cards.filter((c) => !this._veil.has(c.uid)); // 미리보기는 가려진 패의 정체를 흘리지 않는다
    for (const c of cards) { delete c.hidden; delete c.ppuk; if(c.wildGwang)c.month=0; if (c.type === 'pi' && c.piValue >= 2 && !c.bonus) ss++; pan.cap[c.type].push(c); }
    if (ss) pan.ssangAte = true;
    this._grow(ev, 'janggu', cards.filter((c) => c.type === 'yeol').length);
    if (!pan.hush && cards.some((c) => c.type === 'tti') && (pan.looms || 0) < TV.loom.rest * this.cnt('loom')) { pan.hush = true; pan.looms = (pan.looms || 0) + 1; }
    if (cards.some((c) => c.type === 'gwang')) pan.gwangAte = pan.gwangGot = true;
    if (cards.some((c) => c.type === 'pi')) pan.ownAte = pan.turn;
    if (this.blessedMonths?.length) {
      const hitM = [...new Set(cards.filter((c) => c.month && !c.wild && this.blessedMonths.includes(c.month)).map((c) => c.month))];
      if (hitM.length) {
        const gain = hitM.length * 2;
        pan.stolenPi += gain;
        if (!this._quick && !this._imagined) ev.push({ t: 'blessPi', months: hitM, pi: gain });
      }
    }
    if (pan.luckyMonth && this.cnt('season')) for (let k = 0; k < 12 && cards.some((c) => c.month === pan.luckyMonth); k++) { // 운수가 다음 달로 넘어간다. 그 달도 함께 먹었으면 또 넘어간다
      const from = pan.luckyMonth; pan.luck++; do pan.luckyMonth = pan.luckyMonth % 12 + 1; while (this.banished.includes(pan.luckyMonth)); this._fire(ev, 'season', 'deal', `${from}월 운수!`); ev.push({ t: 'lucky', from, to: pan.luckyMonth, n: pan.luck });
    }
    this._breakPlans(ev, cards);
  }

  /** take: 고를 수 있을 때 먹을 바닥패의 uid. 없거나 맞지 않으면 choices 의 best 를 먹는다 */
  play(uid, opts) { return this.playCard(uid, opts); }
  /** 그 패를 내면 점수가 어떻게 되는가. 판을 얕게 베낀 그림자에서 playCard 를 그대로 돌리므로 부적이 하는 일까지 실제와 같다. 다른 것은 셋뿐이다:
   *  덱에서 뒤집을 패, 뒤이은 백귀 차례, 가려진 바닥패의 정체(셈에서 뺀다). 판·난수·부적·기록은 하나도 바뀌지 않는다. 낼 수 없거나 얼굴 없는 패면 null */
  playPreview(uid, { take } = {}) {
    const pan = this.pan; if (!pan || pan.phase !== 'play' || this.over) return null;
    const c = pan.hand.find((x) => x.uid === uid); if (!c || c.faceless || this.tied(uid)) return null;
    const pv = this._preview(c, take), sh = this._shadow(), ev = sh.playCard(uid, { take: pv.targets[0], dry: true }), was = this.score(), sc = sh.score(), st = ev.filter((e) => e.t === 'steal');
    return { kind: pv.kind, targets: pv.targets, handUids: pv.handUids || [uid], sc, was: was.total, gain: sc.total - was.total, steal: st.length > 0, steals: st.length, stolen: st.reduce((a, e) => a + e.total, 0), out: this.aliveCount - sh.aliveCount, asks: pv.kind !== 'bonus' && sh.aliveCount > 0 && sh.canAsk(sc), pan: sh.pan };
  }
  /** 미리보기가 마음껏 어지럽혀도 되는 그림자. 바뀔 수 있는 것만 베낀다 */
  _shadow(deep = false) {
    const s = Object.create(Object.getPrototypeOf(this)), p = this.pan, cp = (a) => a.map((x) => ({ ...x }));
    for (const k of Object.keys(this)) s[k] = this[k];
    s._imagined = true;
    if (this.trial) s.trial = { ...this.trial };
    if (this.hunt) s.hunt = { ...this.hunt }; delete s.practice; s.rng = new Rng(0); s.rng.s = this.rng.s; s.talismans = cp(this.talismans); s.ghosts = cp(this.ghosts); s.specials = this.specials.slice(); s._grown = null;
    s.stats = { ...this.stats, kinds: { ...this.stats.kinds }, faces: { ...this.stats.faces } }; s.feats = Object.fromEntries(Object.entries(this.feats).map(([k, v]) => [k, { ...v }]));
    s.pan = { ...p, hand: cp(p.hand), floor: cp(p.floor), deck: p.deck.slice(), cap: { gwang: p.cap.gwang.slice(), yeol: p.cap.yeol.slice(), tti: p.cap.tti.slice(), pi: p.cap.pi.slice() }, shakeMonths: p.shakeMonths.slice(), fuses: p.fuses.slice(), rivals: p.rivals.slice(), bonus: p.bonus.slice(), bonusUsed: p.bonusUsed.slice(), wake: (p.wake || []).slice(), laid: p.laid.slice(), bOnce: { ...p.bOnce } }; if (p.aimSum) s.pan.aimSum = { ...p.aimSum };
    if (deep) for (const g of s.ghosts) { if (g.state !== 'alive') continue; if (g.plan) g.plan = { ...g.plan, want: g.plan.want.slice(), need: g.plan.need.slice(), got: g.plan.got.slice() }; if (g.sets) g.sets = g.sets.slice(); } // 백귀 차례까지 돌릴 때 (탈락·파산 백귀 복사 생략)
    s._veil = new Set(p.floor.filter((f) => f.hidden).map((f) => f.uid));
    return s;
  }
  playCard(uid, { take: want, dry = false, bomb = true, splitTarget } = {}) {
    const pan = this.pan; const ev = []; this._grown = null;
    if (!pan || pan.phase !== 'play' || this.over || this.tied(uid)) return ev;
    const hi = pan.hand.findIndex((x) => x.uid === uid);
    if (hi < 0) return ev;
    if(pan.hand[hi].wildGwang && want!=null && !floorOf(pan,want))return ev;
    if(want!=null&&bomb&&pan.hand[hi].month){
      const m=pan.hand[hi].month,pair=pan.floor.filter(f=>f.month===m);
      if(pair.length===2&&this._bombable(pan.hand.filter(c=>c.month===m).length,2)&&!pair.some(c=>c.uid===want))return ev;
    }
    const wrap = isSplitBonus(pan.hand[hi].id);
    const choices = wrap ? this.bojagiTargets() : [];
    const target = splitTarget == null ? choices[0] : choices.find(c => c.uid === +splitTarget);
    if (wrap && !target) return ev;
    if (pan.hand[hi].bonus && !wrap) { this._playBonus(ev, pan.hand[hi], { dry }); this._bonusWake(ev, dry); if (dry || this.over || pan.phase !== 'play') return ev; if (this.aliveCount === 0) this._stop(ev, true); else if (this._noPlayableCard()) { this._bonusClose(ev); if (this.yeomraP2?.stage === 'sal') { this._triggerHalmaeRescue(ev); return ev; } if (this.yeomraP2?.stage === 'halmae') { this._ensureHalmaePlayable(ev); this._turnStart(ev); return ev; } if (this.trueYeomraP2?.stage === 'fall') { this._ensureTrueFallPlayable(ev); this._turnStart(ev); return ev; } if (this.canAsk()) return this._ask(ev, true); this._nagari(ev, pan.go > 0 ? 'gobak' : ''); } return ev; } // 보너스는 차례를 쓰지 않는다
    if (!dry && !this.aimPin) this.target = botAim(this); // 이번 백귀 차례에 무엇을 막고 늦출지
    const card = pan.hand[hi], pv = wrap ? { kind:'bomb', targets:[target.uid] } : this._preview(card, want, bomb), pick = floorOf(pan, pv.targets[0]); // 무엇을 먹을지는 판이 움직이기 전에 정한다: 미리보기와 같은 답이 나온다
    const _preScoreTotal = this.trueYeomraP2?.stage === 'fall' ? this.score().total : 0;
    pan.turn++; this._chainOpen(); // 연쇄는 내 차례가 끝날 때(_bonusClose)까지 이어진다
    const captured = [];
    const events = []; // 강탈을 일으키는 사건
    const floor = pan.floor;
    const take = (c) => { const k = floor.indexOf(c); if (k >= 0) floor.splice(k, 1); delete c.hidden; delete c.ppuk; captured.push(c); };
    const sameOf = (m) => floor.filter((f) => f.month === m);
    const bestOf = (arr) => arr.slice().sort((a, b) => cardValue(b) - cardValue(a))[0];
    const months = []; // 이번 차례에 짝을 맞춘 월 (멧돼지)
    const yeol0 = pan.cap.yeol.length; let alone = false; // 낸 패에 짝이 없었는가 (둔갑 여우)

    if (pan.quake > 0) { pan.quake--; this._fire(ev, 'aftershock', 'steal'); events.push({ kind: 'aftershock', label: '여진!' }); }

    if (pan.turn % TV.bell7.every === 0) for (let k = this.cnt('bell7'); k > 0; k--) { this._fire(ev, 'bell7', 'steal'); events.push({ kind: 'bell', label: '방울이 운다!' }); }

    let pending = null; // { card, floorCard|null, n } — 뒤집기 전 임시 상태
    delete card.faceless;
    pan.hand.splice(hi, 1);
    let bombed = 0, blanks = 0; // 폭탄으로 더 나간 장수. 그만큼 헛패를 받는다

    if (wrap) {
      const trio = this.splitTrio(target);
      take(target); captured.push(...trio); bombed++; months.push(target.month);
      events.push({ kind:'bomb', label: '할머니의 분열 폭탄!' });
      ev.push({ t:'play', kind:'bomb', cards:trio, targets:[target.uid], split:card });
    } else if (card.curse) {
      ev.push({ t: 'play', cards: [card], targets: [], kind: 'none', curse: true, ...(card.blank ? { blank: true } : {}) });
    } else if (card.wild && !(card.wildGwang && pick)) {
      captured.push(card);
      if (card.bomb) { bombed++; events.push({ kind: 'bomb', label: '저승 폭탄!' }); if (!card.temp) { const k = this.specials.indexOf(card.id); if (k >= 0) this.specials.splice(k, 1); } }
      ev.push({ t: 'play', cards: [card], targets: [], kind: card.bomb ? 'bomb' : 'none', self: true });
    } else if (pv.kind === 'bomb') {
      // 바닥 짝이 둘이면 고른 한 장만 가져온다. 셋 이상 묶음은 그대로 가져온다.
      const trio = [card, ...pan.hand.filter((h) => h.month === card.month).slice(0, 2)];
      for (const c of trio) { const k = pan.hand.indexOf(c); if (k >= 0) pan.hand.splice(k, 1); delete c.faceless; }
      const tg = sameOf(card.month).filter(f=>pv.targets.includes(f.uid));
      const tgUids = tg.map((f) => f.uid);
      for (const f of tg) take(f);
      for (const c of trio) captured.push(c);
      bombed++; blanks = trio.length - 1; months.push(card.month);
      { const k = pan.shakeMonths.indexOf(card.month); if (k >= 0) { pan.shakeMonths.splice(k, 1); pan.shakes = Math.max(0, pan.shakes - 1); } } // 흔든 배수는 폭탄 배수가 대신한다. 흔들었다는 것(shook)은 남는다
      events.push({ kind: 'bomb', label: `${card.month}월 폭탄!` });
      ev.push({ t: 'play', cards: trio, targets: tgUids, kind: 'bomb' });
    } else {
      // 선택한 달로 일반 짝·따닥·뻑을 판정한다. 뻑이면 그 달로 바닥에 남는다.
      if(card.wildGwang)card.month=dry&&pick.hidden?0:pick.month;
      const same = card.wildGwang&&dry
        ? pick.hidden?[pick]:sameOf(card.month).filter(f=>!f.hidden)
        : sameOf(card.month);
      if (same.length === 0) { alone = true; floor.push(card); pending = { card, n: 0 }; ev.push({ t: 'play', cards: [card], targets: [], kind: 'none' }); }
      else if (same.length >= 3) {
        const ppuk = same.some((f) => f.ppuk);
        const uids = card.wildGwang ? [pick.uid,...same.filter(f=>f!==pick).map(f=>f.uid)] : same.map((f) => f.uid);
        for (const f of same) take(f); captured.push(card); months.push(card.month);
        events.push({ kind: ppuk ? 'ppukEat' : 'ttadak', label: ppuk ? '뻑 먹기!' : '따닥!' });
        ev.push({ t: 'play', cards: [card], targets: uids, kind: 'sweep' });
      } else {
        const tgt = pick;
        pending = { card, floorCard: tgt, n: same.length };
        ev.push({ t: 'play', cards: [card], targets: [tgt.uid], kind: 'match' });
      }
    }
    pan.bombs += bombed;

    // 덱 뒤집기
    if (!dry && this._hwatuLeft()) {
      if (pan.foxNext) { pan.foxNext = false; this._foxPull(ev, pending); }
      if (pending && pending.n === 0 && this._calls()) { // 주술 세트: 덱이 그 달의 패를 맨 위로 올린다
        const at = pan.deck.findLastIndex((id) => cardDef(id).month === pending.card.month); if (at >= 0) { pan.deck.push(...pan.deck.splice(at, 1)); pan.called = (pan.called || 0) + 1; ev.push({ t: 'set', group: '주술', left: SV.주술.call - pan.called }); }
      }
      const free = [], own = this._bonusRoll(pan.turn) && this._inst(pan.bonus.pop()), flip = this._popFlip(free), at = ev.length;
      const fm = flip.month;
      let flipTargets = [], flipKind = 'none';
      if (pending && fm === pending.card.month) {
        if (pending.n === 0) { // 쪽
          take(pending.card); captured.push(flip); pan.jjok++; months.push(fm);
          events.push({ kind: 'jjok', label: '쪽!' }); flipTargets = [pending.card.uid]; flipKind = 'jjok';
        } else if (pending.n === 1) { // 뻑
          if (this.cnt('gourd')) {
            this._fire(ev, 'gourd', 'guard');
            take(pending.floorCard); captured.push(pending.card, flip); months.push(fm);
            events.push({ kind: 'gourd', label: '호리병이 뻑을 삼켰다!' }); flipTargets = [pending.floorCard.uid]; flipKind = 'match';
          } else {
            pending.floorCard.ppuk = true; pending.card.ppuk = true; flip.ppuk = true;
            floor.push(pending.card, flip); flipKind = 'ppuk'; pan.ppuks++;
            ev.push({ t: 'flip', card: flip, targets: [pending.floorCard.uid], kind: 'ppuk' });
            ev.push({ t: 'event', kind: 'ppuk', label: '뻑...!', n: pan.ppuks }); if (!dry) this._firstPpuk(ev); if (pan.ppuks === 3) ev.push({ t: 'sampuk', n: 3, pts: CFG.instantPts });
          }
        } else { // 따닥
          const rest = sameOf(fm);
          flipTargets = rest.map((f) => f.uid);
          for (const f of rest) take(f); captured.push(pending.card, flip); months.push(fm);
          if (this._lastTtadak()) flipKind = 'match';
          else { events.push({ kind: 'ttadak', label: '따닥!' }); flipKind = 'ttadak'; }
        }
        pending = null;
      } else {
        if (pending && pending.floorCard) { take(pending.floorCard); captured.push(pending.card); months.push(pending.card.month); }
        pending = null;
        const same = sameOf(fm);
        if (same.length === 0) { floor.push(flip); flipKind = 'none'; }
        else if (same.length >= 3) {
          const ppuk = same.some((f) => f.ppuk);
          flipTargets = same.map((f) => f.uid);
          for (const f of same) take(f); captured.push(flip); months.push(fm);
          events.push({ kind: ppuk ? 'ppukEat' : 'ttadak', label: ppuk ? '뻑 먹기!' : '따닥!' }); flipKind = 'sweep';
        } else { const tgt = bestOf(same); flipTargets = [tgt.uid]; take(tgt); captured.push(flip); months.push(fm); flipKind = 'match'; }
      }
      if (flipKind !== 'ppuk') ev.push({ t: 'flip', card: flip, targets: flipTargets, kind: flipKind });
      this._bonusFlip(ev, at, free, flipKind !== 'ppuk' && captured.length > 0, flip, own);
    } else if (pending && pending.floorCard) { take(pending.floorCard); captured.push(pending.card); months.push(pending.card.month); }

    // 먹은 패 정리
    if (captured.length) {
      const grew = []; this._keep(grew, captured); ev.push({ t: 'capture', cards: captured.slice() }, ...grew);
    }
    this._linkTook(ev, captured, ev.findLast((x) => x.t === 'flip')?.kind, dry); // 먹지 못했어도 덱을 뒤집은 것은 듣는다
    // 부적이 덱에서 더 뒤집는다: 멧돼지(7월) · 둔갑 여우(짝 없이 낸 차례). 나머지 연쇄 부적은 relics.js 의 KIN 을 _ring 이 부른다

    if (months.includes(7)) this._flipMore(ev, 'boar', TV.boar.n * this.cnt('boar'));

    if (alone) this._flipMore(ev, 'shiftfox', TV.shiftfox.n * this.cnt('shiftfox'));
    // 백귀가 치거나 연쇄가 더 이어지기 전, 실제 판정 시점의 장수만 복기에 남긴다.
    if (!dry && !this._quick && !this._imagined) {
      const play=ev.find(e=>e.t==='play');
      if (play) play.table=[floor.length,pan.hand.length];
    }
    if (floor.length === 0 && pan.hand.length > 0) events.push({ kind: 'sseul', label: '판쓸!' });
    if (this.cnt('axeman') && pan.cap.yeol.length > yeol0) this._behead(ev, (pan.cap.yeol.length - yeol0) * TV.axeman.yeol * this.cnt('axeman'));

    if (pan.ownAte !== pan.turn) pan.lean++; // 피를 한 장도 먹지 않은 차례 (빈손)
    // 강탈
    for (const e of events) {
      if (e.kind === 'ttadak' && this._lastTtadak()) continue;
      ev.push({ t: 'event', kind: e.kind, label: e.label }); if (!wrap || e.kind !== 'bomb') this._linkPlay(ev, e.kind, card, dry);
      let times = 1;
      const more = (id) => { const n = this.cnt(id) * TV[id].n; if (n) { this._fire(ev, id, 'steal'); times += n; } };
      if (e.kind === 'bomb') more('bloodtalisman');
      if (e.kind === 'jjok' || e.kind === 'ttadak' || e.kind === 'ppukEat' || e.kind === 'sseul') { pan.tricks++; if (e.kind !== 'ttadak') more('feather'); }
      for (let k = 0; k < times; k++) { const at = ev.length; this._steal(ev, e.kind, k > 0); this._linkSteal(ev, at, dry); }
    }
    this._magnet(ev, dry); // 자석이 끌어온 광도 이번 차례에 먹은 것이다
    this._setSteals(ev, dry);
    this._setKills(ev);
    if (bombed && this.cnt('aftershock')) pan.quake = Math.max(pan.quake, TV.aftershock.n * this.cnt('aftershock'));
    this._bonusWake(ev, dry); // 뒤집어 나온 내 보너스와 묶였다가 풀린 내 보너스의 능력

    if (dry) return ev;
    this._bonusClose(ev);
    countHeat(this);
    if (blanks) { const got = Array.from({ length: blanks }, () => this._inst(BLANK_CARD.id)); pan.hand = [...pan.hand, ...got]; ev.push({ t: 'draw', id: 'blank', blank: true, uids: got.map((c) => c.uid), cards: got, hand: pan.hand.slice() }); } // 한국 룰: 폭탄 뒤에는 나간 만큼 손패 없이 뒤집기만 한다
    if (bombed && this.cnt('aftershock')) this._draw(ev, 'aftershock', TV.aftershock.hand * this.cnt('aftershock'));
    if (pan.gwangAte) { pan.gwangAte = false; if (this.cnt('fullmoon')) this._draw(ev, 'fullmoon', TV.fullmoon.n * this.cnt('fullmoon')); }
    // 내 족보가 올라 날 자격이 되었으면 백귀가 움직이기 전에 먼저 묻는다. 백귀 차례와 보스 룰은 미뤄 두었다가 고를 외치면 그때 돈다
    if (this.trueYeomraP2?.stage === 'fall' && !this._quick && !this._imagined) {
      const capUids = ev.filter((e) => e.t === 'capture' || e.t === 'autoTake').flatMap((e) => (e.cards || []).map((c) => c.uid));
      this._resolveTruePlayerImpact(ev, uid, capUids, _preScoreTotal);
      if (this.trueYeomraP2.stage === 'defeated') return ev;
    }
    if (!this._quick) this._awe(ev);
    if (this.aliveCount > 0 && this.canAsk()) return this._ask(ev, true);
    if (!this._ghostTurn(ev)) return ev;

    // 문턱은 족보 점수로 따진다. 강탈과 보너스 피도 포함하고 부적 가산점과 배수는 뺀다.
    if (this.yeomraP2?.stage === 'sal' && pan.hand.length === 0) { this._triggerHalmaeRescue(ev); return ev; }
    if (this.yeomraP2?.stage === 'halmae') this._ensureHalmaePlayable(ev);
    if (this.trueYeomraP2?.stage === 'fall') this._ensureTrueFallPlayable(ev);
    if (this.aliveCount === 0) { this._stop(ev, true); return ev; }
    if (this.canAsk()) return this._ask(ev, false);
    this._best();
    if (this._noPlayableCard() || pan.deck.length === 0) {
      if (this.yeomraP2?.stage === 'sal') { this._triggerHalmaeRescue(ev); return ev; }
      if (this.yeomraP2?.stage === 'halmae') { this._ensureHalmaePlayable(ev); this._turnStart(ev); return ev; }
      if (this.trueYeomraP2?.stage === 'fall') { this._ensureTrueFallPlayable(ev); this._turnStart(ev); return ev; }
      this._nagari(ev, pan.go > 0 ? 'gobak' : ''); // 고를 외치고 점수를 더 못 올렸으면 고박 — 수금 없이 판이 깨진다
    } else this._turnStart(ev);
    return ev;
  }
  /** 이번 런의 최고 점수와 그때의 고 횟수. 못 거둔 점수도 센다. 거둔 것만은 tookScore·tookGo */
  _best(sc = this.score()) { if (sc.total > this.stats.bestScore) { this.stats.bestScore = sc.total; this.stats.bestScoreGo = this.pan.go; } }
  /** 고/스톱을 묻는다. owed = 백귀 차례를 아직 치르지 않았는가 (판에 적어 두어 저장해도 남는다) */
  _ask(ev, owed) {
    const pan = this.pan, sc = this.score(); this._best(sc);
    if (this.yeomraP2?.stage === 'sal' && pan.hand.length === 0) { this._triggerHalmaeRescue(ev); return ev; }
    if (this.yeomraP2?.stage === 'halmae') this._ensureHalmaePlayable(ev);
    if (this._noPlayableCard() || pan.deck.length === 0) { if (this.canStop()) this._stop(ev, true); else this._nagari(ev, 'mustGo'); return ev; }
    pan.phase = 'gostop'; pan.owed = owed;
    ev.push({ t: 'gostop', score: sc, canStop: this.canStop(), preview: this.stopPreview() });
    return ev;
  }
  /** 백귀 차례 → 차례 끝 부적 → 보스 룰. 판이 이어지면 true */
  _ghostTurn(ev) {
    const calm = this._hushBy(); this.pan.hush = false;
    if (calm) { this._fire(ev, calm, 'guard'); ev.push({ t: 'tick', deck: this.pan.deck.length, alive: this.aliveCount, threat: this.threat(), calm }); } // 백귀들이 이번 차례를 쉰다
    else this._ghostTick(ev);
    if (this.over || this.pan.phase === 'ended') return false;
    this._turnEnd(ev); this._bossRule(ev); this.pan.steal0 = this.pan.steals;
    return true;
  }

  /** 다음에 뒤집힐 화투(거울이 보여 줄 패). bonus 는 그 위에 얹혀 함께 나올 공용 보너스의 수, own 은 함께 나올 내 보너스의 아이디(없으면 null). 화투가 없으면 null */
  deckTop() { const d = this.pan.deck, p = this.pan; for (let k = d.length - 1; k >= 0; k--) if (d[k] !== PUBLIC_BONUS.id) return { id: d[k], bonus: d.length - 1 - k, own: this._bonusRoll(p.turn + 1) ? p.bonus[p.bonus.length - 1] : null }; return null; }
  /** 덱에 화투가 남았는가 */
  _hwatuLeft() { return !!this.deckTop(); }
  /** 덱에서 손패를 더 받는다 */
  _draw(ev, id, n) {
    const pan = this.pan, got = []; while (got.length < n && pan.deck.length > 1) got.push(this._inst(pan.deck.pop())); if (!got.length) return;
    pan.hand.push(...got); pan.hand.sort(byMonth); this._fire(ev, id, 'card'); ev.push({ t: 'draw', id, uids: got.map((c) => c.uid), cards: got, hand: pan.hand.slice() });
  }
  /** 이번 백귀 차례를 건너뛰게 하는 부적: 띠를 먹은 차례의 베틀 · 판 첫머리의 곶감. 없으면 null */
  _hushBy(turn = this.pan.turn, hush = this.pan.hush) { return hush && this.cnt('loom') ? 'loom' : turn <= TV.persimmon.calm && this.cnt('persimmon') ? 'persimmon' : null; }
  /** 부적 때문에 아직 날 수 없는가: { id, left 더 터져야 하는 강탈 } 또는 null */
  askBlock() { const left = this.pan && this.cnt('bell7') ? TV.bell7.need - this.pan.steals : 0; return left > 0 ? { id: 'bell7', left } : null; }

  /** 부적이 바닥패를 쓸어 온다 */
  _autoTake(ev, id, cards) {
    const pan = this.pan;
    for (const c of cards) {
      const k = pan.floor.indexOf(c); if (k >= 0) pan.floor.splice(k, 1);
      if (c.ppuk) for (const f of pan.floor) if (f.month === c.month) delete f.ppuk; // 묶인 뻑이 풀린다
    }
    this._fire(ev, id, 'card'); const grew = []; this._keep(grew, cards);
    ev.push({ t: 'autoTake', cards: cards.slice(), uid: providers(this.talismans, id)[0].uid, id }, ...grew);
    return cards;
  }
  /** 망나니 칼: 고를 외칠 때와 열끗을 먹을 때, 가장 가난한 백귀의 목을 치고 판돈을 챙긴다 */
  _behead(ev, n) { const l = this._poorest(n); if (!l.length) return; const loot = this._loot(l); this._fire(ev, 'axeman', 'ghost'); this._gain(ev, loot, '망나니 칼', 'axeman'); this._fall(ev, l, 'dead', '망나니 칼'); }
  /** 여우 꼬리: 엿본 패가 짝이 맞으면 그대로 두고, 아니면 뒤집힐 패를 바닥과 짝이 맞는 패로 바꿔 올린다 (뻑이 나는 짝은 피한다) */
  _foxPull(ev, pending) {
    const pan = this.pan;
    const ok = new Set(pan.floor.map((f) => f.month)); if (pending && pending.n === 1) ok.delete(pending.card.month);
    if (!ok.size) return;
    for (let k = pan.deck.length - 1; k >= 0; k--) if (ok.has(cardDef(pan.deck[k]).month)) {
      const [id] = pan.deck.splice(k, 1); pan.deck.push(id); if (ev) this._fire(ev, 'foxtail', 'card'); return;
    }
  }

  score() { return calcScore(this.pan, this.relics); }
  /** 백귀의 피박 기준 (피 뭉치 배율 반영) */
  pibakThr() { const n = this.cnt('skullbeads'); return Math.round(CFG.pibakPi * Math.pow(TV.skullbeads.thr / CFG.pibakPi, n)) * (this.pan ? this.pan.per : 1); }
  /** 화면이 부르는 피박 기준. 백귀는 피가 이보다 적으면 피박(라운드와 산 백귀 수에 따라 오른다), 나는 언제나 7장 */
  piBakLine(me = false) { return me ? (this.cnt('samjae') ? 0 : CFG.pibakPi) : this.pibakThr(); }
  /** 염라의 심판: 1차 2페이즈 5고 필수, 진(眞) 염라 3연전(1/2차전 3고 · 3차전 4고 필수) */
  needGo() {
    if (this.taboo?.fx?.noGo) return 0;
    if (this.yeomraP2) return 5;
    if (this.trueYeomraP2) return 0;
    return this._rule('mustGo') ? Math.max(0, 2 - TV.strawdoll.n * this.cnt('strawdoll')) : 0;
  }
  canGo() { return !(this.taboo?.fx?.noGo) && !!this.pan && this.pan.phase === 'gostop'; }
  /** 고/스톱 문턱. 진 염라 1페이즈는 30점, 2페이즈 추락전은 팝업 정지 없이 족보 도달 시 자동 일격! */
  askNeed() {
    const p = this.pan;
    let base = CFG.stopScore;
    if (this.isTrueYeomra && !this.trueYeomraP2) base = 30;
    return p && p.go > 0 ? Math.max(base, p.lastGoScore + CFG.goStep) : base;
  }
  canAsk(sc = this.score()) {
    if (this.trueYeomraP2?.stage === 'fall') return false;
    return !this.askBlock() && sc.own >= this.askNeed();
  }
  canStop() { return this.pan.go >= this.needGo(); }

  // 첫 차례에 한 번만 지급한다. 판 점수와 스톱 수금은 별개다.
  _firstPpuk(ev) {
    const p = this.pan;
    if (p.turn > 1 || p.ppuks !== 1 || p.firstPpuk) return;
    const alive = this.alive, count = alive.length;
    if (!count) return;
    const each = Math.max(1, Math.round(CFG.firstPpukPts * this.rate));
    const amount = Math.min(SAFE - this.nyang, each * count);
    const broke = [], before = skullCount(this.stats.bankrupt);
    let paid = 0;
    const receipt=ev.at(-1);
    receipt.walletBefore=this.nyang;receipt.payers=[];
    for (const g of alive) {
      const share = Math.min(each, g.nyang, amount - paid);
      if(share>0)receipt.payers.push([g.i,share]);
      paid += share;
      if (g.nyang <= share) { broke.push(g); this._bankrupt(g); }
      g.nyang -= share;
    }
    p.firstPpuk = ev.at(-1).first = { count, each, amount, cover: amount-paid };
    this._gain(ev, amount, '첫뻑', 'firstPpuk');
    if (broke.length) { this._fall(ev, broke, 'pasan', '첫뻑'); this._skull(ev, before); }
  }
  // 미리보기와 같은 기준. 공용 보너스만 남으면 다음에 뒤집을 일반 화투가 없다.
  _lastTtadak() { return !this.pan.hand.length || !this.pan.deck.some(id=>CARD_BY_ID[id]?.month); }
  _steal(ev, kind, chained = false) {
    if (this.ironLeft) {
      this.trial.blocks = (this.trial.blocks || 0) + 1;
      ev.push({ t: 'boss', rule: 'iron', blockedKind: kind, boss: this.boss, left: this.ironLeft });
      return;
    }
    const fixed = kind === 'ttadak';
    const pan = this.pan;
    const alive = this.alive;
    const power = Math.pow(TV.sinkal.x, this.cnt('sinkal'));
    let per = pan.per * skullX(this) * Math.pow(TV.bloodpact.x, this.cnt('bloodpact'));
    const bombCut = kind === 'bomb';
    const thr = this.pibakThr();
    const hits = new Map(); // 뜯긴 백귀 → 장수
    let total = 0;
    const takeFrom = (g, n) => { const k = Math.min(g.pi, n); if (k > 0) { g.pi -= k; total += k; hits.set(g.i, (hits.get(g.i) || 0) + k); } return k; };
    // 기본 강탈의 대상과 성공을 기록한다. 피가 없는 상대도 기존 순서대로 난수를 소비한다.
    const share = fixed ? 1 : r2(per * (bombCut ? 0.6 : 1)), whole = Math.floor(share);
    let eligible = 0;
    for (const g of alive) {
      if (g.pi > 0) eligible++;
      takeFrom(g, whole + (share > whole && this.rng.next() < share - whole ? 1 : 0));
    }
    const baseTaken = total;
    let extra = null;
    const mods = [];

      if (!fixed) {
      if (this.target === 'pibak') {
        let n = 0;
        for (const g of alive) if (g.pi >= thr && g.pi < thr + 3 * power * pan.per) { n += takeFrom(g, g.pi - (thr - 1)); }
        extra = { mode: 'pibak', n };
      } else if (this.target === 'top') {
        const tops = this._byThreat(alive).slice(0, 10 * power);
        for (const g of tops) { this._shed(g, CFG.shed); g.warn = 0; }
        extra = { mode: 'top', ids: tops.map((g) => g.i) };
      } else {
        const picks = this.rng.shuffle(alive.slice()).slice(0, Math.min(6 * power, Math.max(1, Math.floor(alive.length / 4)))); let n = 0;
        for (const g of picks) n += takeFrom(g, 3 * pan.per);
        extra = { mode: 'random', n };
      }

      for (const id of ['bloodpact', 'sinkal']) if (this.cnt(id)) mods.push(id);
      const wind = this.cnt('bloodwind');
      if (wind) { let n = 0; for (const g of alive) if (g.pi < thr) n += takeFrom(g, TV.bloodwind.n * pan.per * wind); if (n) mods.push('bloodwind'); }
      total += 3 * (this.perma.p_steal || 0) + (this._gd.steal || 0);
    }
    const extraSteal = (this.pact?.fx?.stealExtra || 0) + (this.activeGate?.fx?.stealExtra || 0);
    if (extraSteal > 0) total += extraSteal;
    let seized = 0;
    if (total > 0 && this._rule('taxSteal') && !this._doll(ev, 'taxSteal')) { seized = Math.floor(total * 0.4); total -= seized; }
    pan.stolenPi += total; pan.robbed += total * pan.piX; pan.steals++; this.stats.steals++;
    const shown = total * pan.piX;
    if (shown > pan.maxSteal) pan.maxSteal = shown;
    if (shown > this.stats.maxSteal) this.stats.maxSteal = shown;
    for (const id of mods) this._fire(ev, id, 'steal');
    if (!fixed && this.cnt('bloodpact')) { this._fire(ev, 'bloodpact', 'curse', '혈서의 값: 백귀들이 독이 올랐다'); pan.enrage += TV.bloodpact.rage * this.cnt('bloodpact'); }
    this._rescore(alive);
    ev.push({ t: 'steal', kind, chained, total: shown, hits: [...hits].map(([i, n]) => ({ i, n })), extra, pi: piCount(pan), seized, score: null }); const said = ev[ev.length - 1];
    if (bombCut && share > 0 && share < 1) {
      said.bombDraw = { eligible, pct: Math.round(share * 100), baseTaken };
    }
    this._grow(ev, 'foxbead'); this._grow(ev, 'bat', total * pan.piX); said.score = this.score(); // 자란 것까지 셈한 점수
    if (seized) ev.push({ t: 'boss', rule: 'taxSteal', boss: this._bossBy('taxSteal'), seized: seized * pan.piX, pi: piCount(pan) });
  }

  /** 겨누고 있는 동안 차례마다 저절로 듣는 조준 효과. 눌러 둔 1위와 떨군 패를 돌려준다. */
  _aimTick(ev) {
    const pan = this.pan, crit = this._aimCrit(this.target), a = this._aimWork(this.target), out = { pinned: null, leak: a.leak };
    pan.aimMode = this.target; const sum = (pan.aimSum ||= { held: 0, stolen: 0, pibak: 0 }); // 이 판에서 조준이 해 준 일 (정산의 한 줄)
    let n = 0, ids = [];
    const grab = (g, k) => { const x = Math.min(g.pi, k); if (x > 0) { g.pi -= x; n += x; ids.push(g.i); } };
    if (this.target === 'pibak') { // 피를 떨궈 피박으로 만든다 (떨군 피는 아무도 못 갖는다)
      for (const i of a.ids) this.ghosts[i].pi = Math.max(0, this.pibakThr() - 1 - CFG.aimDeep * pan.per); ids = a.ids; out.dropped = new Set(ids); sum.pibak += ids.length;
    } else if (this.target === 'top') { out.pinned = new Set(a.ids); ids = a.ids; }
    else if (a.drop) out.drop = this._aimDrop(this.ghosts[this.rng.pick(a.ids)]);
    else for (const g of this.rng.shuffle(this.alive).slice(0, a.n)) grab(g, 1);
    if (this.target !== 'top') this._rescore();
    if (n) { pan.stolenPi += n; sum.stolen += n * pan.piX; if (!this._quick) this._best(); }
    if (crit) this._aimHit(ev, crit);
    if (n || (this.target === 'pibak' && ids.length)) ev.push({ t: 'aim', mode: this.target, n: n * pan.piX, ids, pi: piCount(pan) });
    return out;
  }
  /** 급소: 조준을 막 바꾼 차례가 맞는 때면 한 번 크게 듣는다. 조준마다 판에 한 번. 저격 — 스톱을 예고한 놈의 예고가 풀린다. 미리보기와 실제가 이 함수 하나를 같이 쓴다 */
  _aimCrit(mode) {
    const pan = this.pan; if (pan.aimMode === mode || (pan.aimCrit || []).includes(mode)) return null;
    if (mode === 'top') { const g = this._byThreat(this.alive.filter((x) => x.warn > 0 && !(x.stun > 0)))[0]; return g ? { mode, kind: 'calm', ids: [g.i], text: '스톱 예고를 푼다' } : null; }
    return null;
  }
  _aimHit(ev, c) {
    const pan = this.pan; pan.aimCrit = [...(pan.aimCrit || []), c.mode]; ev.push({ t: 'aimCrit', mode: c.mode, kind: c.kind, ids: c.ids, text: '급소! 스톱 예고를 풀었다' });
    const g = this.ghosts[c.ids[0]]; g.warn = 0; g.stun = 1; // 그 차례는 쉬고, 처음부터 다시 예고해야 한다. 먹은 패는 그대로다
  }
  /** 모으던 패 한 장을 떨군다. 이번 바퀴에는 그 놈이 같은 패를 다시 모으지 못하고, 떨군 패는 모두가 친 뒤 바닥에 놓여 내 차례까지 남는다 */
  _aimDrop(g) { const p = g.plan, c = p.got.at(-1); this._own(g, c.id, -1); this._planSync(g); this._rescore([g]); return { i: g.i, c, e: { t: 'aimDrop', i: g.i, name: g.name, kind: p.kind, plan: p.name, n: p.got.length, of: p.of } }; }
  _aimLand(ev, d) { const card = this._inst(d.c.id); this.pan.floor.push(card); ev.push({ ...d.e, card, floor: true }); }
  /** 조준 하나가 다음 백귀 차례에 할 일. 미리보기와 실제가 이 함수 하나를 같이 쓴다 */
  _aimWork(mode) {
    const pan = this.pan, k = Math.pow(TV.sinkal.x, this.cnt('sinkal')), alive = this.alive, all = (a) => a.map((g) => g.i);
    if (mode === 'pibak') { const thr = this.pibakThr(), a = alive.filter((g) => g.pi >= thr && g.pi < thr + CFG.aimNear * k * pan.per).sort((x, y) => x.pi - y.pi || x.i - y.i); return { ids: all(a), n: 0, leak: 1 }; }
    if (mode === 'top') return { ids: this._byThreat(alive, Math.max(3, Math.ceil(alive.length / CFG.aimTop)) * k).map((g) => g.i), n: 0, leak: CFG.aimLeak };
    const drop = piCount(pan) >= CFG.aimPoor ? this.rivals().filter((g) => g.plan && g.plan.got.length).map((g) => g.i) : []; // 피가 넉넉하면 뜯는 대신, 앞선 셋 가운데 패를 모으던 아무나 하나가 한 장을 떨군다. 떨굴 패가 없으면 피를 뜯는다
    return { ids: drop, drop: drop.length ? 1 : 0, n: drop.length ? 0 : Math.min(alive.length, Math.ceil(CFG.aimRandom[piCount(pan) < CFG.aimPoor ? 0 : 1] * k)), leak: 1 };
  }
  /** 세 조준이 다음 백귀 차례에 할 일을 단추에 적을 수 있게 돌려준다. 판을 건드리지 않는다 */
  aimPreview(forPolicy = false) {
    const pan = this.pan; if (!pan || pan.phase === 'ended') return null; const out = {};
    for (const { id } of TARGET_MODES) {
      const a = this._aimWork(id), o = out[id] = { ids: a.ids, drops: 0, slows: 0, steals: 0, cards: 0, crit: this._aimCrit(id) };
      if (id === 'pibak') o.drops = a.ids.length; else if (id === 'random') { // 무작위는 피가 없는 상대를 뽑을 수도 있다. 실제로 가능한 범위를 알려준다.
        const alive = this.alive, have = alive.reduce((n,g)=>n+Number(g.pi>0),0);
        // 기존 자동 조준은 선호도를 매길 때 시도 횟수를 쓴다. UI의 상한을 그 자리에 쓰지 않는다.
        o.steals = (forPolicy ? a.n : Math.min(a.n,have)) * pan.piX;
        o.stealsMin = Math.max(0,a.n-(alive.length-have)) * pan.piX;
        o.cards = a.drop; }
      else o.slows = a.ids.length; // 손이 꼬일 백귀의 수
    }
    return out;
  }

  /** 내 피에서 날 피 n장을 덜어 낸다 (빼앗은 피부터). 실제로 줄어든 장수를 돌려준다. */
  _dropPi(n) {
    const pan = this.pan; const before = piCount(pan), n0 = n; // n 은 홑장, 돌려주는 값은 점수로 세는 장수(쌍피부면 두 배)
    const a = Math.min(pan.stolenPi, n); pan.stolenPi -= a; n -= a;
    while (n > 0) { const k = pan.cap.pi.findIndex((c) => !c.wild); if (k < 0) break; n -= pan.cap.pi[k].piValue || 1; pan.cap.pi.splice(k, 1); }
    this._dropN = n0 - Math.max(0, n); // 홑장으로 센 몫
    return before - piCount(pan);
  }

  /** 백귀의 솜씨 0~1: 차례마다 이 확률로 제대로 친다. 내가 고를 부르거나(enrage) 저승 단계·무한 모드·염라 판·연장이면 실수가 준다 */
  skillOf(g, sharp = this._sharp()) { return Math.max(0, 1 - (1 - Math.pow(Math.max(0.02, Math.min(0.98, CFG.skill[g.tier] + CFG.skillFace * ((g.face || 3) % 5 - 2))), 1 / Math.min(1, this._night()))) / sharp); }
  /** 밤이 깊을수록 오르는 솜씨. 1보다 작은 초저녁은 솜씨 자체를 낮추고, 1보다 크면 실수가 그만큼 준다 */
  _night() { return CFG.skillNight[Math.min(this.round, CFG.finalRound)]; }
  _sharp() {
    return this.pan.enrage * Math.max(1, this._night()) * (1 + CFG.stakeSpeedAt[this.stake || 0]) * (1 + CFG.loopSkill * Math.pow(this.loop, CFG.loopCurve)) * (this._rule('mustGo') ? CFG.skillFinal : 1) * (this.overtime ? CFG.skillOvertime * this.overtime : 1) / Math.pow(TV.taxfree.x, this.cnt('taxfree'));
  }
  /** 화면이 보여 줄 솜씨의 이름: 0 서툰 놈 · 1 제법 치는 놈 · 2 고수 */
  ghostRank(g) { const s = this.skillOf(g, Math.max(1, this._night())), k = s >= 0.92 ? 2 : s >= 0.1 ? 1 : 0; /* 이 라운드의 진짜 솜씨 */ return { id: k, name: ['서툰 놈', '제법 치는 놈', '고수'][k] }; }
  /** 백귀가 진짜로 먹은 패의 점수. 내 족보와 같은 셈이다. 판을 열 때 쥔 피는 세지 않고, 피를 뜯기면 그만큼 준다 */
  ghostLines(g) {
    const out = [], n = (k) => (g.cs >> (2 * k)) & 3, set = (at, kind) => { const k = Math.min(n(at), n(at + 1), n(at + 2)); if (k > 0) out.push({ kind, name: k > 1 ? `${PLANS[kind].name} ${k}벌` : PLANS[kind].name, pts: PLANS[kind].pts * k }); }, guk = this._gukOf(g), cy = g.cy - guk, pi = this.ghostPi(g) + 2 * guk, gw = gwangPoints(g.cg || 0, g.cr || 0);
    if (gw) out.push({ kind: 'gwang', name: gwangLabel(g.cg, g.cr), pts: gw }); set(9, 'godori'); if (cy >= 5) out.push({ kind: 'yeol', name: `열끗 ${cy}장`, pts: cy - 4 }); set(0, 'hong'); set(3, 'cheong'); set(6, 'cho'); if (g.ct >= 5) out.push({ kind: 'tti', name: `띠 ${g.ct}장`, pts: g.ct - 4 }); if (pi >= 10) out.push({ kind: 'pi', name: `피 ${pi}장`, pts: piPoints(pi) }); return out;
  }
  ghostPi(g) { return Math.min(g.cp || 0, Math.floor(g.pi / this.pan.per)); }
  /** 백귀의 국진 포함 실제 판정 족보 피 (ghostHasPi 단일 원천) */
  ghostScoringPi(g) { return this.ghostPi(g) + 2 * this._gukOf(g); }
  /** 백귀의 국진 가운데 쌍피로 세는 장수. 나와 같은 셈이다 */
  _gukOf(g) { return g.c9 > 0 ? gukjin(g.cy, g.c9, this.ghostPi(g), 5, false, 1) : 0; }
  _ghostScore(g) { const c = g.cs || 0, guk = this._gukOf(g), cy = g.cy - guk, k = (a) => Math.min((c >> a) & 3, (c >> (a + 2)) & 3, (c >> (a + 4)) & 3); return (g.cg > 2 ? gwangPoints(g.cg, g.cr) : 0) + 3 * (k(0) + k(6) + k(12)) + 5 * k(18) + (cy > 4 ? cy - 4 : 0) + (g.ct > 4 ? g.ct - 4 : 0) + piPoints(this.ghostPi(g) + 2 * guk); }
  /** 피를 뜯기거나 패를 잃은 백귀의 점수를 다시 센다. 날 점수에서 떨어지면 예고도 풀린다 */
  _rescore(list = this.alive) { for (const g of list) { g.score = this._ghostScore(g); if (g.warn > 0 && g.score < this.ghostNeed(g) && !(g.go > 0)) g.warn = 0; } }
  /** 먹은 패 한 장(피가 아닌 것)을 백귀의 더미에 넣거나(+1) 뺀다(-1) */
  _own(g, id, by = 1) {
    const d = CARD_BY_ID[id], at = SLOT[id]; if (d.type === 'gwang') { g.cg += by; if (d.rain) g.cr += by; } else if (d.type === 'yeol') { g.cy += by; if (d.month === 9) g.c9 = (g.c9 || 0) + by; } else g.ct += by;
    if (by > 0) g.took = g.took.concat(id); else { const k = g.took.lastIndexOf(id); g.took = g.took.filter((_, j) => j !== k); }
    if (at !== undefined) { const old = (g.cs >> (2 * at)) & 3, n = by > 0 ? Math.min(3, old + 1) : Math.min(3, g.took.filter((x) => x === id).length); g.cs = (g.cs & ~(3 << (2 * at))) | (n << (2 * at)); }
  }
  /** 백귀가 제일 아끼는 패 n장을 버린다: 버렸을 때 점수가 가장 많이 주는 것부터. 버린 패의 아이디를 돌려준다 */
  _shed(g, n = 1) { const out = []; for (; n > 0 && g.took.length; n--) { let best = null, low = Infinity; for (const id of new Set(g.took)) { this._own(g, id, -1); const v = this._ghostScore(g) - cardValue(CARD_BY_ID[id]) / 100; this._own(g, id); if (v < low) { low = v; best = id; } } this._own(g, best, -1); out.push(best); } if (out.length) { if (g.plan) this._planSync(g); this._rescore([g]); } return out; }
  /** 먹은 패를 모두 잃는다 */
  _strip(g) { g.took = []; g.c9 = g.cg = g.cr = g.cy = g.ct = g.cs = g.cp = 0; g.warn = 0; g.sets = []; if (g.plan) this._planSync(g); g.score = 0; }
  /** 먼저 날 만한 차례: 스톱을 예고한 놈 → 앞선 세 명 → 나머지 */
  /** by 의 차례로 앞의 n개. 다 줄 세우지 않는다 */
  _firstOf(list, by, n = 1) { if (list.length <= n) return list.slice().sort(by); const out = []; for (const g of list) { if (out.length === n && by(g, out[n - 1]) >= 0) continue; let k = out.length < n ? out.length : n - 1; while (k > 0 && by(g, out[k - 1]) < 0) { out[k] = out[k - 1]; k--; } out[k] = g; } return out; }
  _byThreat(list, n = Infinity) { const r = this.pan.rivals, by = (a, b) => (b.warn > 0) - (a.warn > 0) || b.score - a.score || b.tier - a.tier || a.i - b.i, front = [], rest = []; for (const g of list) (g.warn > 0 || r.includes(g.i) ? front : rest).push(g); if (n === Infinity) return front.sort(by).concat(rest.sort(by)); const a = this._firstOf(front, by, n); return a.length < n ? a.concat(this._firstOf(rest, by, n - a.length)) : a; }

  // ── 앞선 세 명: 진짜 패를 친다 ──
  /** 스톱을 외칠 수 있는 세 명 */
  rivals() { return this.pan && this.pan.rivals ? this.pan.rivals.map((i) => this.ghosts[i]).filter((g) => g && g.state === 'alive') : []; }
  /** 바닥패마다 그것을 노리는 백귀: { 패 uid: [백귀 번호…] } */
  rivalWants() { const out = {}; for (const g of this.rivals()) if (g.plan) for (const f of this.pan.floor) if (!f.ppuk && !f.hidden && this._wants(g.plan, f)) (out[f.uid] ||= []).push(g.i); return out; }
  _wants(plan, c) { return this._wantAt(plan, c) >= 0; }
  /** 그 패가 채우는 자리 */
  _wantAt(plan, c) { return plan.want.indexOf(c.id); }
  /** 따라가는 셋: 이번 라운드의 보스 → 점수가 높은 놈 → 고수. 바깥의 놈이 rivalSwap 점 넘게 앞지르거나 먼저 예고하면 가장 처진 놈과 바꾼다 */
  _fillRivals(ev) {
    const pan = this.pan, was = pan.rivals.length, boss = this.bossActive ? this.bossGhost : null, come = [], by = (a, b) => (b === boss) - (a === boss) || (b.warn > 0) - (a.warn > 0) || b.score - a.score || b.tier - a.tier || b.nyang - a.nyang || a.i - b.i; pan.rivals = pan.rivals.filter((i) => this.ghosts[i].state === 'alive');
    const out = this._firstOf(this.alive.filter((x) => !pan.rivals.includes(x.i)), by, CFG.rivals); if (pan.rivals.length >= CFG.rivals && out.length) { const low = this.rivals().filter((g) => g !== boss && !(g.warn > 0)).sort(by).at(-1); if (low && (out[0].warn > 0 || out[0].score > low.score + CFG.rivalSwap)) { pan.rivals = pan.rivals.filter((i) => i !== low.i); low.plan = null; } }
    while (pan.rivals.length < CFG.rivals) { const g = out.shift(); if (!g) break; pan.rivals.push(g.i); g.plan = this._newPlan(g); come.push(g.i); }
    if (come.length && ev) ev.push({ t: 'rivals', ids: pan.rivals.slice(), come, first: !was });
  }
  /** 노릴 족보를 고른다. 이미 가장 많이 모은 것부터, 다른 놈이 노리는 것과 다 이룬 것은 피한다. 남은 것이 없으면 피를 모은다 */
  _newPlan(g, not = null) {
    const have = (k) => new Set((g.took || []).filter((id) => PLANS[k].ids.includes(id))).size, busy = this.rivals().filter((x) => x !== g && x.plan).map((x) => x.plan.kind), ok = (k) => k !== 'pi' && k !== not && have(k) < 3 && !PLANS[k].ids.some((id) => this.banished.includes(cardDef(id).month));
    let pool = Object.keys(PLANS).filter((k) => ok(k) && !busy.includes(k)); if (!pool.length) pool = Object.keys(PLANS).filter(ok); const top = Math.max(0, ...pool.map(have)); pool = pool.filter((k) => have(k) === top);
    const kind = pool.length ? this.rng.pick(pool) : 'pi', p = PLANS[kind]; g.plan = { kind, name: p.name, pts: p.pts, of: p.of, want: [], need: [], got: [], left: p.of }; return this._planSync(g);
  }
  /** 노리는 족보에서 모은 패와 빠진 패를 진짜 먹은 패에서 다시 읽는다 */
  _planSync(g) { const p = g.plan = { ...g.plan }, /* 얕게 베낀 판과 나눠 쓰므로 새로 만든다 */ own = new Set(g.took || []); if (p.kind === 'pi') { p.left = Math.max(0, p.of - (g.cp || 0)); return p; } p.got = PLANS[p.kind].ids.filter((id) => own.has(id)).map((id) => { const c = CARD_BY_ID[id]; return { uid: 0, id, month: c.month, type: c.type, name: c.name, img: c.img }; }); p.want = PLANS[p.kind].ids.filter((id) => !own.has(id)); p.need = p.want.map((id) => cardDef(id).month); p.left = p.want.length; return p; }
  /** 백귀가 손에 쥐는 패의 갈래: 덱과 같은 48장. 봉인한 달은 없다. 손패는 덱 밖에서 들고 있어 덱의 수에 들지 않는다 */
  _lapPool() { const k = this.banished.join(); if (this._poolKey !== k) { this._poolKey = k; this._pool = CARDS.filter((c) => !this.banished.includes(c.month)).map((c) => c.id); } return this._pool; }
  /** 한 바퀴를 연다. 가려진 패는 백귀도 못 보므로 건드리지 않는다 */
  _lapOpen(ban = null, pinned = null) { const by = Array.from({ length: 13 }, () => []); let k = 0; for (const c of this.pan.floor) if (!c.hidden && c.month) { by[c.month].push(c); k++; } return { by, n: k, ban, pinned, per: this.pan.per, plays: [], ev: [], held: [], made: [] }; }
  /** 그 패가 이 백귀에게 얼마나 아까운가. 고수만 견준다: 광·열끗·띠·쌍피의 값에, 모으던 족보를 이어 주는 몫과 노리는 족보의 몫을 더한다 */
  _worth(g, c) {
    if (c.type === 'pi') return (c.inscribed ? 1 : c.piValue) * ((g.cp || 0) >= 6 ? 1.6 : 1); let v = c.type === 'gwang' ? 3 + [0, 1.5, 5, 3, 9][Math.min(4, g.cg)] - (c.rain ? 1 : 0) : c.type === 'yeol' ? 1.6 + (g.cy >= 3 ? 1.2 : 0) : 1.6 + (g.ct >= 3 ? 1.2 : 0);
    const at = SLOT[c.id]; if (at !== undefined) { const b = at - at % 3, n = (k) => (g.cs >> (2 * k)) & 3; if (!n(at)) { let have = 0; for (let k = b; k < b + 3; k++) if (n(k)) have++; v += [0.6, 2.2, 7][have] * (b === 9 ? 1.6 : 1); } } if (g.plan && this._wants(g.plan, c)) v += 1; return v;
  }
  /** 염라의 눈: 결승의 염라대왕은 몇 장을 견주지 않고 쥘 수 있는 패를 다 견주며, 날 점수에 얼마나 다가가는지로 고른다. 덱은 보지 않는다 */
  _eyeOf(g) { return CFG.yeomEye > 0 && this.isFinal && g.bossRound === CFG.finalRound; }
  /** 염라와 거의 단둘이면 염라가 빈자리의 몫까지 친다: 백귀가 yeomAlone 명 이하로 남으면 한 차례에 yeomPlays 번 */
  _yeomPlays(g) { return this.isFinal && g.bossRound === CFG.finalRound && this.aliveCount <= CFG.yeomAlone ? CFG.yeomPlays : 1; }
  /** 그 패들을 먹었을 때의 값: 아까운 정도에, 진짜로 오르는 점수의 몫을 더한다 */
  _eyeWorth(g, cards) { let v = 0, pi = 0; const own = []; for (const c of cards) { v += this._worth(g, c); if (c.type === 'pi') pi += c.inscribed ? 1 : c.piValue; else if (c.id in CARD_BY_ID) { this._own(g, c.id); own.push(c.id); } } const took = g.cp, bag = g.pi; g.cp += pi; g.pi += pi * this.pan.per; const s = this._ghostScore(g); g.cp = took; g.pi = bag; for (const id of own) this._own(g, id, -1); return v + CFG.yeomEye * Math.max(0, s - g.score); }
  _eyePick(g, by, pool) {
    let top = -Infinity, pick = null; for (const id of pool) { const d = CARD_BY_ID[id], a = by[d.month]; let v; if (!a.length) v = -this._worth(g, d); else if (a.length > 2) v = this._eyeWorth(g, [d, ...a]); else { v = -Infinity; for (const c of a) v = Math.max(v, this._eyeWorth(g, [d, c])); } if (v > top) { top = v; pick = d; } }
    return pick;
  }
  // 내가 마지막으로 고를 부른 동안만 백귀의 뒷패를 조절한다. 손패와 배당, 이미 낸 패, 뻑은 그대로다.
  _weightBack(L,g,m,n) {
    const p=this.pan, deck=p.deck, cut=p.backCut;
    if (!cut || this._quick || this._imagined || p.go<=this.needGo() || this._lastGo() || deck.length<3) return;
    // 거울이나 여우 꼬리로 정해진 다음 한 장과 공용 보너스는 건드리지 않는다.
    if (L.firstBack && (this.has('mirror') || p.foxNext)) return;
    const k=deck.length-1, next=CARD_BY_ID[deck[k]];
    if (!next) return;
    const matches=next.month===m ? n===0 || n===2 : L.by[next.month]?.length>0;
    if (!matches) return;
    // 다른 행동의 난수나 저장 후 이어하기에 영향을 주지 않도록 뒷패만의 난수 한 벌을 쓴다.
    const draw=new Rng(hashSeed([this.seed,this.loop,this.round,this.overtime,p.turn,p.go,g.i,k,this.rng.s].join('/')));
    if (draw.next()>=cut) return;
    const deep=Math.floor(deck.length/2);
    for (let j=0;j<10;j++) {
      const i=draw.int(deep), alt=CARD_BY_ID[deck[i]];
      if (!alt || alt.month===m || L.by[alt.month].length) continue;
      [deck[i],deck[k]]=[deck[k],deck[i]];
      return;
    }
  }
  /** 백귀 하나가 친다: 손에서 한 장을 내고 덱을 한 장 뒤집는다. 먹고 까는 룰은 내 차례와 같다(쪽·뻑·따닥도 난다). 먹은 패는 그대로 그 백귀의 것이 되고 점수는 그것으로만 센다.
   *  질 확률을 세는 베낀 판(_quick)도 이 함수를 그대로 쓴다: 보여 줄 것(uid·기록)만 만들지 않고 룰과 난수의 차례는 같다 */
  _lapPlay(L, g) {
    const pan = this.pan, rng = this.rng, by = L.by, pool = this._lapPool(), quick = this._quick, rival = pan.rivals.includes(g.i), ban = L.ban && L.ban.i === g.i ? L.ban.c.id : null; let sharp = rng.next() < this.skillOf(g, L.sharp ??= this._sharp());
    if (L.pinned && L.pinned.has(g.i) && rng.next() >= L.leak) { if (sharp) L.held.push({ i: g.i, n: 1 }); sharp = false; } // 저격당한 놈은 고수라도 손이 꼬인다
    const eye = sharp && this._eyeOf(g); let d = eye ? this._eyePick(g, by, pool) : CARD_BY_ID[pool[rng.int(pool.length)]]; if (sharp && !eye) { let top = -Infinity, pick = d; for (let k = 0, look = Math.min(48, CFG.lapLook[Math.min(6, this.round)] + CFG.loopLook * this.loop); k < look; k++) { if (k) d = CARD_BY_ID[pool[rng.int(pool.length)]]; const a = by[d.month]; let v = -this._worth(g, d); if (a.length) { let m = 0; for (const c of a) { const w = this._worth(g, c); m = a.length > 2 ? m + w : Math.max(m, w); } v = m - v; } if (v > top) { top = v; pick = d; } } d = pick; }
    const ssang = this.ssangMonths, make = (x) => { if (!quick) return this._inst(x.id); const two = ssang.length > 0 && x.type === 'pi' && x.piValue === 1 && ssang.includes(x.month); return { id: x.id, month: x.month, type: x.type, rain: x.rain, piValue: two ? 2 : x.piValue, inscribed: two, ppuk: false }; }; // 빠른 꼴에서 바닥에 끝까지 남은 것은 _lapClose 가 진짜 패로 만든다
    const free = [], tied = [], got = [], lay = (c) => { by[c.month].push(c); L.n++; }, eat = (c) => { const a = by[c.month]; a.splice(a.indexOf(c), 1); L.n--; if (c.ppuk) { if (quick) c.ppuk = false; else delete c.ppuk; } if (c.tied) { tied.push(...c.tied); delete c.tied; } got.push(c); return c.uid; };
    const worth = (c) => (eye ? this._eyeWorth(g, [c]) : this._worth(g, c)), best = (a) => { if (a.length < 2) return a[0]; if (!sharp) return a[rng.int(a.length)]; let t = a[0], v = worth(t); for (let k = 1; k < a.length; k++) { const w = worth(a[k]); if (w > v) { v = w; t = a[k]; } } return t; };
    const card = make(d), m = card.month, same = by[m], n = same.length, first = n === 1 || n === 2 ? best(same) : null; let takes = [], flip = null, flipTakes = [];
    if (n >= 3) { takes = same.slice().map(eat); got.push(card); }
    if (pan.deck.length) {
      if (pan.backCut && !quick && !this._imagined) {
        this._weightBack(L,g,m,n);
        L.firstBack=false;
      }
      if (quick) { while (pan.deck.length && !flip) { const id = pan.deck.pop(), x = CARD_BY_ID[id]; if (x) flip = make(x); else free.push(PUBLIC_BONUS); } } else flip = this._popFlip(free);
      if (pan.lend && n === 1) for (let k = 0; k < 9 && flip && flip.month === m && pan.deck.length; k++) { pan.deck.unshift(flip.id); const x = cardDef(pan.deck.pop()); flip = x.month ? make(x) : null; } // 첫 런의 맨 첫 판, 할머니가 건네기 전: 백귀가 싸지 않는다. 쌓인 석 장을 먹으면 백 명의 피를 한꺼번에 뜯는다
      if (flip && flip.month === m && n < 3) {
        if (n === 0) { got.push(card, flip); flipTakes = [card.uid]; } // 쪽
        else if (n === 1) { first.ppuk = card.ppuk = flip.ppuk = true; lay(card); lay(flip); } // 뻑
        else { takes = [eat(first)]; flipTakes = same.slice().map(eat); got.push(card, flip); } // 따닥
      } else {
        if (first) { takes = [eat(first)]; got.push(card); } else if (n === 0) lay(card);
        const s2 = flip ? by[flip.month] : []; if (!flip) { /* 덱에 화투가 없다 */ } else if (s2.length >= 3) flipTakes = s2.slice().map(eat); else if (s2.length) flipTakes = [eat(best(s2))]; if (flip) { if (flipTakes.length) got.push(flip); else lay(flip); }
      }
    } else if (first) { takes = [eat(first)]; got.push(card); } else if (n === 0) lay(card);
    if (free.length && !got.length && flip) flip.tied = free; else tied.push(...free); // 뻑이거나 빈손이면 묶인다
    let pi = 0, bon = 0; for (const c of got) if (c.type === 'pi') pi += c.inscribed ? 1 : c.piValue; else { if (c.type === 'gwang') g.gwang++; if (c.id !== ban && c.id in CARD_BY_ID) this._own(g, c.id); } for (const c of tied) bon += c.piValue;
    const was = g.score; g.pi += (pi + bon) * L.per; g.cp += pi + Math.floor(bon * CFG.bonusOwn); g.score = this._ghostScore(g); // 보너스 피도 나처럼 날 점수에 든다
    if (quick) { if (rival && g.plan && got.length) { this._planSync(g); if (!g.plan.left) this._newPlan(g); } return; }
    { const { tied: _, ...f } = flip || {}; L.plays.push({ i: g.i, card: { ...card }, from: 'hand', takes, flip: flip && f, flipTakes, ...(free.length ? { bonus: free.map((c) => ({ ...c })), bound: !got.length } : {}), ...(tied.length ? { ties: tied.map((c) => c.uid) } : {}) }); } // 그 순간의 모습을 적는다: 뒤에 누가 뻑을 먹어도 표시가 남는다
    if (g.score > was) L.made.push(g.i);
    if (!rival || !g.plan) return; const had = g.plan.got.length, want = g.plan.want.slice(), p = this._planSync(g); if (p.kind !== 'pi') { let k = had; for (const c of got) { const at = want.indexOf(c.id); if (at < 0 || c.id === ban) continue; want.splice(at, 1); k++; const x = p.got.find((y) => y.id === c.id); if (x) x.uid = c.uid; L.ev.push({ t: 'rivalTake', i: g.i, card: c, from: c === card ? 'hand' : c === flip ? 'flip' : 'floor', kind: p.kind, name: p.name, n: k, of: p.of }); } }
    if (!p.left) { g.sets = this.ghostLines(g); this._newPlan(g); L.ev.push({ t: 'rivalDone', i: g.i, kind: p.kind, name: p.name, pts: p.pts, score: g.score, next: { kind: g.plan.kind, name: g.plan.name } }); }
  }
  /** 바퀴를 닫는다: 남은 패가 바닥이다. 떨군 패가 놓이고, 모자라면 덱에서 더 깔린다 */
  _lapClose(ev, L) { const pan = this.pan; const left = new Set(L.by.flat().map((c) => (c.uid === undefined ? Object.assign(this._inst(c.id), c.ppuk ? { ppuk: true } : null, c.tied ? { tied: c.tied.map((x) => this._inst(x.id)) } : null) : c))), old = pan.floor.filter((c) => left.has(c) || c.hidden || !c.month); for (const c of old) left.delete(c); pan.floor.length = 0; pan.floor.push(...old, ...[...left].sort((a, b) => a.uid - b.uid)); if (L.plays.length) ev.push({ t: 'lap', plays: L.plays }); ev.push(...L.ev); if (L.ban) this._aimLand(ev, L.ban); this._floorFill(ev); }
  /** 내가 먹은 패가 그 족보에 꼭 드는 패면 족보가 깨진다. 모은 패를 버리고 다른 족보로 갈아탄다 */
  _breakPlans(ev, cards) {
    if (!this.pan.rivals || !cards.length) return; const broke = [];
    for (const g of this.rivals()) { const p = g.plan, c = p && cards.find((x) => this._wants(p, x)); if (!c) continue; const lost = p.got.map((x) => x.id); for (const id of lost) while (g.took.includes(id)) this._own(g, id, -1); this._newPlan(g, p.kind); this.pan.broke++; if (CFG.breakPrize) this._gain(ev, CFG.breakPrize * this._tableBase(Math.min(this.round + 1, CFG.finalRound)), '족보를 깬 상', 'break'); if (this.cnt('sinkal')) this._fire(ev, 'sinkal', 'guard'); const warned = g.warn > 0; g.warn = 0; g.score = this._ghostScore(g); g.stun = CFG.rivalStun; ev.push({ t: 'rivalBroken', i: g.i, stun: g.stun, warned, kind: p.kind, name: p.name, card: c, lost: lost.length, score: g.score, next: { kind: g.plan.kind, name: g.plan.name } }); if (!g.bossId && this.hasSet('수비')) broke.push(g); }
    if (broke.length) { ev.push({ t: 'set', group: '수비', ids: broke.map((g) => g.i) }); for (const g of broke) this._bankrupt(g); this._fall(ev, broke, 'pasan', '족보가 깨졌다'); }
  }
  _ghostTick(ev) {
    const pan = this.pan; const rng = this.rng;
    const alive = this.alive;
    const r = Math.min(this.round, CFG.finalRound);
    this._fillRivals(ev);
    const aim = this._aimTick(ev);
    const lap = this._lapOpen(aim.drop || null, aim.pinned); lap.leak = aim.leak; lap.firstBack=true;
    let stopper = null;
    const goers = [], rising = [], front = [], low = Math.max(3, this.ghostNeed()); // 날 점수에 못 미친 놈은 백귀마다 따로 묻지 않는다
    for (const g of alive) {
      if (g.stun > 0) { g.stun--; continue; } // 족보가 깨졌거나 급소를 맞은 놈은 쉰다
      const pi0 = g.pi; for (let k = this._yeomPlays(g); k > 0; k--) this._lapPlay(lap, g); if (aim.dropped && aim.dropped.has(g.i)) { g.pi = Math.min(g.pi, pi0); g.score = this._ghostScore(g); } // 피박으로 떨어진 놈은 그 차례에 먹은 피를 흘린다
      if (g.score >= 3) front.push(g);
    }
    const hits = lap.held, saved = []; pan.aimSum.held += hits.length;
    for (const g of front) { // 차례가 먼저인 백귀부터 고른다
      const can = g.score >= low && g.score >= this.ghostNeed(g); if (!can) { if (!(g.go > 0)) g.warn = 0; continue; }
      g.warn++; if (g.warn === 1) rising.push(g.i);
      const p = this._stopP(g); if (p > 0 && rng.next() < p) { stopper = g; break; } if (g.warn >= this._warnNeed()) { g.go = (g.go || 0) + 1; g.goAt = g.score; this._callGo(g); goers.push(g); } // 멈추지 않으면 고다. 1점이 더 올라야 다시 고른다
    }
    this._lapClose(ev, lap);
    // 백귀끼리 KO (살아 있는 판 연출 + 자연 감소)
    const koN = this.aliveCount > CFG.quota[r] + 6 ? (rng.next() < 0.75 ? rng.range(1, 2) : 0) : 0;
    const ko = koN > 0 ? rng.shuffle(alive.filter((g) => !g.bossId && !g.warn && !pan.rivals.includes(g.i)).sort((a, b) => (a.debtor ? 1 : 0) - (b.debtor ? 1 : 0) || a.nyang - b.nyang).slice(0, 12)).slice(0, koN) : [];
    this._crowd(ev, ko, lap.made); if (ko.length) this._fall(ev, ko, 'ko');
    if (hits.length) ev.push({ t: 'held', mode: this.target, hits, saved });
    if (rising.length) ev.push({ t: 'ghostWarn', ids: rising });
    for (const g of goers) if (g.state === 'alive') ev.push({ t: 'ghostGo', i: g.i, name: g.name, go: g.go, score: g.score, need: this.ghostNeed(g), x: this.ghostGoX(g), temper: this.ghostTemper(g).name });
    ev.push({ t: 'tick', deck: pan.deck.length, alive: this.aliveCount, threat: this.threat() });
    if (stopper && stopper.state === 'alive' && !this._parry(ev, stopper)) this._ghostStop(ev, stopper);
  }

  /** 난장판: 뒤따르는 무리에서도 판마다 두세 번 누가 방금 점수를 낸 족보를 외치거나, 옆 백귀를 털어 쓰러뜨린다. 난수를 따로 굴려 판은 그대로고, 털린 지갑만 바뀐다. 외치는 점수는 진짜 먹은 패의 것이다. 털리는 놈은 이번 차례에 어차피 쓰러질 놈이다 */
  _crowd(ev, ko, made = []) {
    const pan = this.pan; if (this._quick || (pan.crowd || 0) >= CFG.crowdMax) return; const r = new Rng(hashSeed(`난장/${this.seed}/${this.loop}/${this.round}/${this.overtime}/${pan.turn}/${pan.go}`)); if (r.next() >= CFG.crowdP) return;
    const l = this.alive.filter((g) => !g.bossId && !pan.rivals.includes(g.i) && !ko.includes(g)); if (!l.length) return; const g = r.pick(l), roll = r.next(), e = { t: 'crowd', id: g.i, name: g.name }; pan.crowd = (pan.crowd || 0) + 1;
    if (ko.length && roll < 0.5) { const v = ko[0], took = v.nyang; g.nyang = Math.min(SAFE, g.nyang + took); v.nyang = 0; witnessRobbery(this,g,v,took); Object.assign(e, { kind: 'rob', say: r.pick(['내놔!', '다 털었다!', '파산이다!']), victim: v.i, victimName: v.name, nyang: took }); }
    else { const a = l.filter((x) => made.includes(x.i) && this.ghostLines(x).length); /* 피박에 떨어져 방금 이룬 것을 잃은 놈은 외칠 것이 없다 */ if (!a.length) return void pan.crowd--; const x = r.pick(a), q = this.ghostLines(x).sort((y, z) => z.pts - y.pts)[0]; Object.assign(e, { id: x.i, name: x.name, kind: 'set', say: `${q.name}!`, up: 0 }); }
    ev.push(e);
  }
  /** 한 바퀴 뒤 바닥이 성기면 덱에서 더 깐다. 같은 월끼리 붙여 깔아 두 장 가운데 고르는 맛과 따닥의 자리를 남긴다 */
  _floorFill(ev) {
    const pan = this.pan, rng = this.rng, floor = pan.floor; const alive = this.alive; if (!alive.length) return;
    const want = Math.min(4, rng.range(CFG.floorMin, CFG.floorMax) - floor.length, pan.deck.length - 1);
    if (want <= 0) return;
    const cards = [], by = [];
    for (let k = 0; k < want; k++) {
      const cnt = {}; for (const f of floor) cnt[f.month] = (cnt[f.month] || 0) + 1;
      const pair = rng.next() < 0.75; let at = -1;
      const L = pan.deck.length, from = rng.int ? rng.int(L) : Math.floor(rng.next() * L); // 덱 아무 자리에서나 훑는다: 맨 위부터 훑으면 다음에 뒤집힐 패가 치우쳐 손패 쪽지의 확률이 어긋난다
      for (let q = 0; q < L; q++) { const j = (from + q) % L, m = cardDef(pan.deck[j]).month, n = cnt[m] || 0; if (!m) continue; if (n >= 2) continue; if (at < 0) at = j; if ((n === 1) === pair) { at = j; break; } }
      if (at < 0) break;
      const [id] = pan.deck.splice(at, 1); const c = this._inst(id); floor.push(c); cards.push(c); by.push(rng.pick(alive).i);
    }
    if (cards.length) ev.push({ t: 'floorDrop', cards, by });
  }

  /** 자석 광패부: 바닥의 광마다 덱에서 같은 달의 패를 끌어와 짝으로 먹는다. 덱에 그 달이 없으면 그대로 둔다. 미리보기(dry)는 덱을 엿보지 않고 바닥의 광만 센다 */
  _magnet(ev, dry = false) {
    if (!this.cnt('magnetgw')) return; const pan = this.pan, got = [];
    for (const c of pan.floor.filter((x) => x.type === 'gwang')) { if (dry) { got.push(c); continue; } const at = pan.deck.findLastIndex((id) => cardDef(id).month === c.month); if (at >= 0) got.push(c, this._inst(pan.deck.splice(at, 1)[0])); }
    if (got.length) { this._autoTake(ev, 'magnetgw', got); if (!dry) this._took(ev, got); }
  }
  /** 차례 끝의 자석 광패부와 세트 효과 */
  _turnEnd(ev) {
    this._magnet(ev); if (this.pan.gwangGot) this._setSteals(ev);
  }

  /** 백귀가 스톱하려는 순간 부적이 막는다: 뇌물 → 귀문 반전. 막았으면 true. */
  _parry(ev, g) {
    const pan = this.pan;
    const by = this.guardBy(); if (!by) return false;
    if (by === 'oracle') {
      pan.oracleShield = false;
      this._strip(g);
      g.warn = 0; g.stun = 2;
      ev.push({ t: 'oracleShield', i: g.i, name: g.name });
      return true;
    }
    if (by === 'pact') {
      pan.pactShield = false;
      this._strip(g);
      g.warn = 0; g.stun = 2;
      ev.push({ t: 'oracleShield', i: g.i, name: g.name, pact: true });
      return true;
    }
    if (by === 'pangwan') {
      // 첫 스톱에서 발동하고 그 판 내내 지속한다. 부적·냥·백귀는 소모하지 않는다.
      pan.judgeBlocks = (pan.judgeBlocks || 0) + 1;
      ev.push({ t: 'judgment', i: g.i, name: g.name, count: pan.judgeBlocks });
      return true;
    }
    if (by === 'bribe') {
      pan.bribed++; const cost = Math.floor(this.nyang * TV.bribe.r); this.nyang -= cost; this._strip(g); const got = Math.min(g.pi, TV.bribe.pi); g.pi -= got; pan.stolenPi += got;
      this._fire(ev, 'bribe', 'guard'); ev.push({ t: 'pay', amount: cost, label: '뇌물 봉투', src: 'bribe', ghost: g.i }); if (got) ev.push({ t: 'piGain', src: 'bribe', n: got * pan.piX, ids: [g.i], pi: piCount(pan) }); return true;
    }
    this._fire(ev, 'ghostgate', 'guard');
    this._gone(ev, this.talismans.find((t) => t.id === 'ghostgate' && !t.asleep), 'used');
    const loot = this._loot([g]), sk = skullCount(this.stats.bankrupt); this._bankrupt(g); this._gain(ev, loot, '귀문 반전부', 'ghostgate'); this._fall(ev, [g], 'pasan', '귀문 반전부'); this._skull(ev, sk); return true;
  }
  /** 고 전에는 삼신 호신패·뇌물, 고 뒤에는 매판 최판관 방어를 삼신 호신패·귀문 반전부보다 먼저 적용한다. */
  guardBy(go = this.pan.go) {
    if (go > 0 && this._gd.guardGo) return 'pangwan';
    if (this.pan.oracleShield) return 'oracle';
    if (go === 1 && this.pan.pactShield) return 'pact';
    if (!(go > 0)) return this.pan.bribed < TV.bribe.n * this.cnt('bribe') ? 'bribe' : null;
    return this.cnt('ghostgate') ? 'ghostgate' : null;
  }
  /** 스스로 파산시킨 백귀가 8·24·48명이 되면 해골이 눈을 뜬다 */
  _skull(ev, before) { const n = skullCount(this.stats.bankrupt); if (n > before) ev.push({ t: 'skull', n, pct: skullInfo(this).pct }); }
  _bankrupt(g) { if (g.bust) return; g.bust = true; this.stats.bankrupt++; this.stats.kinds[g.kind] = (this.stats.kinds[g.kind] || 0) + 1; if (g.face) this.stats.faces[g.face] = (this.stats.faces[g.face] || 0) + 1; }

  /** 백귀가 스톱을 외치는 점수 */
  ghostNeed(g = null) { const base = Math.max(3, CFG.ghostStopScore + (this._gd.need || 0)) + TV.moonjar.n * this.cnt('moonjar'); return g && g.go > 0 ? Math.max(base, g.goAt + 1) : base; } // 고를 부른 백귀는 1점이 더 올라야 다시 난다
  /** 기세: 결승에서 내 점수가 제패에 드는 점수의 30배, 300배, 3000배를 넘을 때마다 기가 눌린 백귀가 먼저 날 확률이 줄어든다. 한번 오른 기세는 그 판 동안 내려가지 않는다 */
  aweInfo(total = this.score().total) { if (!this.isFinal || !this.pan || !this.aliveCount) return { n: 0, max: CFG.aweMax, need: 0, next: 0, x: 1, text: '' }; const need = Math.max(1, this.killScore()); let n = 0; while (n < CFG.aweMax && total >= need * CFG.aweFrom * Math.pow(CFG.aweStep, n)) n++; n = Math.max(n, this.pan.awe || 0); return { n, max: CFG.aweMax, need, next: n < CFG.aweMax ? Math.min(SAFE, need * CFG.aweFrom * Math.pow(CFG.aweStep, n)) : 0, x: CFG.aweX[Math.min(n, CFG.aweX.length - 1)], text: n ? `기세 ${n}단 · 백귀 한 명의 스톱 확률이 평소의 ${Math.round(CFG.aweX[n] * 100)}%로 줄었다` : `점수가 제패 점수의 ${CFG.aweFrom}배를 넘으면 백귀가 기세에 눌린다` }; }
  _awe(ev) { if (!this.isFinal || !(CFG.aweMax > 0) || (this.pan.awe || 0) >= CFG.aweMax) return; const was = this.pan.awe || 0, a = this.aweInfo(); if (a.n <= was) return; this.pan.awe = a.n; ev.push({ t: 'awe', n: a.n, up: a.n - was, max: a.max, x: a.x, next: a.next, text: a.text }); }
  /** 가장 위험한 백귀와 스톱까지 남은 점수 */
  threat(awake = false) { // awake: 고를 외치면 쉬던 놈도 깨어난다. 그때의 순위로 본다
    let top = null; const list = this.alive, left = (g) => this.ghostNeed(g) - g.score;
    const rest = (g) => (!awake && g.stun > 0 ? 1 : 0); // 쉬는 놈은 두 차례 안에 스톱할 수 없다. 깨어 있는 놈부터 본다
    for (const g of list) if (!top || rest(g) < rest(top) || (rest(g) === rest(top) && left(g) < left(top)) || (rest(g) === rest(top) && left(g) === left(top) && (g.warn > top.warn || (g.warn === top.warn && g.score > top.score)))) top = g;
    return top ? { i: top.i, name: top.name, score: top.score, need: this.ghostNeed(top), warn: top.warn, plan: top.plan || null, rest: list.length && !awake ? top.stun || 0 : 0 } : null;
  }

  /** 그 백귀가 피로 점수를 내는가. 남이 났을 때 내 피박은 이때만 매긴다(내가 났을 때의 hasPiPts 와 같은 룰 · ghostScoringPi 단일 원천) */
  ghostHasPi(g) { return this.ghostScoringPi(g) >= 10; }
  /** 그 백귀가 나면 내가 무는 벌금. fore 는 아직 나지 않은 백귀의 어림: 피를 노리고 있으면 피로 나는 것으로 본다 */
  _ghostBase(g) { return g.score * this.rate; }
  _ghostTable(g, charge) {
    const unit = this._ghostBase(g) * (this.pan.dbl || 1) * this.ghostGoX(g);
    const pays = [], broke = [], pi = this.ghostHasPi(g);
    let total = 0;
    for (const payer of this.alive) {
      if (payer.i === g.i) continue;
      const pibak = pi && payer.pi < this.pibakThr(), gwangbak = g.cg >= 3 && payer.gwang === 0;
      const liable = charge?.i === payer.i;
      const due = liable ? charge.due : Math.min(SAFE, Math.round(unit * (pibak ? 2 : 1) * (gwangbak ? 2 : 1)));
      const paid = Math.min(due, payer.nyang, SAFE - g.nyang - total);
      const busted = paid === payer.nyang;
      if (busted) broke.push(payer);
      const p = {i:payer.i, due, paid, pibak, gwangbak, goBak:liable, busted};
      if (liable) Object.assign(charge, p);
      pays.push(p); total += paid;
    }
    if (broke.length) this._fell(broke);
    for (const p of pays) {
      const payer = this.ghosts[p.i];
      payer.nyang -= p.paid;
      if (p.busted) payer.state = 'pasan';
    }
    g.nyang += total;
    return { n:pays.length, paid:total, busted:broke.length, pays };
  }
  ghostPay(g, fore = false, call=this.pan.lastCall) {
    const pan = this.pan;
    let pay = this._ghostBase(g);
    const caller=this._lastGo(call);
    if (caller && caller.i!==g.i) {
      // 고박은 마지막 고 당사자의 두 몫이다. 플레이어 부적과 지갑을 백귀끼리의 돈 계산에 쓰지 않는다.
      const pi=this.ghostHasPi(g) && caller.pi<this.pibakThr();
      const due=Math.min(SAFE,Math.round(pay*(pi?2:1)*(g.cg>=3 && caller.gwang===0?2:1)*(pan.dbl||1)*this.ghostGoX(g)*CFG.goBakX));
      const paid=Math.min(due,caller.nyang,SAFE-g.nyang);
      return {pay:0,pibak:false,dokbak:false,charge:{i:caller.i,name:caller.name,go:caller.go,due,paid,pibak:pi}};
    }
    const pibak = (this.ghostHasPi(g) || (fore && g.plan?.kind === 'pi')) && piCount(pan) < this.piBakLine(true);
    const dokbak = !caller && pan.go > this.needGo(); // 염라가 억지로 외치게 한 고는 독박으로 치지 않는다
    if (pibak) pay *= 2;
    pay *= pan.dbl || 1; // 지난 판이 나가리면 이 판은 두 배
    let dokbakFloor = false, finalFloor = false;
    if (dokbak) {
      const dMin = this.nyang * CFG.dokbakShare;
      if (pay * 2 < dMin) dokbakFloor = true;
      pay = Math.max(pay * 2, dMin);
    }
    if (this.isFinal) {
      const fMin = this.nyang * CFG.finalPay[Math.min(this.overtime, CFG.finalPay.length - 1)];
      if (pay < fMin) finalFloor = true;
      pay = Math.max(pay, fMin); // 결승은 판돈이 다르다
    }
    pay *= Math.pow(TV.bugeo.x, this.cnt('bugeo')) * this.ghostGoX(g);
    return { pay: Math.min(SAFE, Math.round(pay)), pibak, dokbak, dokbakFloor, finalFloor };
  }

  _ghostStop(ev, g) {
    const pan = this.pan;
    this.stats.ghostStops = (this.stats.ghostStops | 0) + 1;
    const { pay, pibak, dokbak, charge, dokbakFloor, finalFloor } = this.ghostPay(g);
    const had = this.nyang; const paid = Math.min(this.nyang, pay), my = this.score(); this._best(my); // 백귀가 먼저 나도 그때의 내 점수는 기록에 남는다
    this.nyang -= pay;
    g.nyang = Math.min(SAFE, g.nyang + paid);
    // 고박 당사자는 한 번만 낸다. 승자에게 실제로 넘어간 냥을 장부에 남긴다.
    const pool = this._ghostTable(g, charge);
    pan.phase = 'ended';
    pan.result = { type: 'ghostStop', ghost: g.i, name: g.name, score: g.score, pay, pibak, dokbak, dokbakFloor: Boolean(dokbakFloor), finalFloor: Boolean(finalFloor), ...(charge?{charge}:{}), pool, had, ghostGo: g.go || 0, goX: this.ghostGoX(g), lines: this.ghostLines(g), cards: g.took.slice(), cardPi: this.ghostPi(g), scoringPi: this.ghostScoringPi(g), go: pan.go, myScore: my.total };
    if (!charge) this._lost({ type: 'ghostStop', lost: paid, pibak, dokbak, name: g.name, score: g.score, stopSum: pan.stopSum ?? null });
    if (!charge && this.cnt('bugeo')) this._fire(ev, 'bugeo', 'guard');
    ev.push({ t: 'ghostStop', ghost: g.i, name: g.name, score: g.score, pay, pibak, dokbak, ...(charge?{charge}:{}), pool, had, ghostGo: g.go || 0, goX: this.ghostGoX(g), lines: this.ghostLines(g), cards: g.took.slice(), cardPi: this.ghostPi(g) }); g.sets = this.ghostLines(g);
    const dawn = this.isFinal && this.overtime >= this.overtimeMax; // 마지막 연장에서 지면 냥이 남아도 날이 샌다. 실타래는 그때도 듣는다
    if (this.nyang < 0 || (dawn && this.has('thread'))) {
      if (this._revive(ev, true)) pan.revived = true; else { this.nyang = 0; this._gameOver(false, dokbak ? `${g.name}에게 독박을 썼다` : `${g.name}의 스톱에 털렸다`, ev, { ...pan.result, type: 'ghostStop' }); return; }
    }
    if (dokbak && this.specials.length < CFG.pouch) { this.specials.push('sp_curse'); ev.push({ t: 'curse', id: 'sp_curse', label: '부정을 탔다' }); }
    this._afterPan(ev);
  }

  _revive(ev, keep = false) {
    const k = this.talismans.findIndex((t) => t.id === 'thread' && !t.asleep);
    if (k < 0) return false;
    this._fire(ev, 'thread', 'guard'); this._gone(ev, this.talismans[k], 'used');
    this.nyang = Math.max(keep ? this.nyang : 0, TV.thread.ny * this.scale);
    ev.push({ t: 'revive' });
    return true;
  }

  _bossRule(ev) {
    if (this.trueYeomraP2 && this.pan.phase !== 'ended') {
      if (this.trueYeomraP2.stage === 'fall') this._trueYeomraCounter(ev);
      return;
    }
    if (this.yeomraP2 && this.pan.phase !== 'ended') {
      const pan = this.pan;
      this._yeomraPlayTurn(ev, this.yeomraP2);
      if (this.yeomraP2.stage === 'sal') {
        this.yeomraP2.turns = (this.yeomraP2.turns || 0) + 1;
        if (pan.hand.length > 0) {
          // 매 턴 살(煞)이 손패에서 확실히 보이는 패를 소각 (보너스 연쇄로 패가 불어나도 남은 턴에 맞춰 정리, 4턴째 0장 보장)
          const leftBudget = Math.max(0, 8 - this.yeomraP2.turns * 2);
          const burnCount = Math.max(1, pan.hand.length - leftBudget);
          const burned = [];
          for (let b = 0; b < burnCount && pan.hand.length > 0; b++) {
            let idx = pan.hand.findLastIndex((c) => !c.bonus && !c.wild);
            if (idx < 0) idx = pan.hand.length - 1;
            burned.push(pan.hand.splice(idx, 1)[0]);
          }
          this.yeomraP2.burned = (this.yeomraP2.burned || 0) + burned.length;
          ev.push({ t: 'yeomraSal', boss: this.boss, cards: burned, left: pan.hand.length, turn: this.yeomraP2.turns });
        }
      } else if (this.yeomraP2.stage === 'halmae') {
        ev.push({ t: 'yeomraSalBlocked', boss: this.boss });
        this._ensureSplitTargets();
      }
      return;
    }
    if (this.bossActive && this.pan.phase !== 'ended') for (const x of this.bossRules) this._oneRule(ev, x.rule);
  }
  _oneRule(ev, rule) {
    const pan = this.pan, boss = this._bossBy(rule);
    if (rule === 'drown') {
      const cands = pan.floor.filter((f) => !f.ppuk); if (!cands.length || this._doll(ev, rule)) return;
      const f = this.rng.pick(cands); pan.floor.splice(pan.floor.indexOf(f), 1); ev.push({ t: 'boss', rule, boss, uid: f.uid, card: f }); return;
    }
    if (pan.turn % 3 !== 0) return;
    if (rule === 'sleepTalisman') this._lull(ev);
    else if (rule === 'swapHand' && pan.hand.length > 0 && pan.deck.length > 0) {
      const cands = pan.hand.filter((c) => !c.wild && !c.curse); if (!cands.length || this._doll(ev, rule)) return;
      const old = this.rng.pick(cands), nu = this._inst(pan.deck.pop());
      pan.hand[pan.hand.indexOf(old)] = nu;
      pan.hand.sort(byMonth);
      ev.push({ t: 'boss', rule, boss, from: old, to: nu });
    } else if (rule === 'flipFloor' && pan.floor.length > 0 && pan.deck.length > 1) {
      const picks = this.rng.shuffle(pan.floor.filter((f) => !f.ppuk)).slice(0, 2); const changes = [];
      if (!picks.length || this._doll(ev, rule)) return;
      for (const f of picks) { let id = this._popId(); if (!id) break; for (let t = 0; t < 8 && pan.deck.length > 1 && pan.floor.filter((x) => x !== f && x.month === cardDef(id).month).length >= 2; t++) { pan.deck.unshift(id); id = this._popId(); } const nu = this._inst(id); if (f.tied) nu.tied = f.tied; const k = pan.floor.indexOf(f); pan.floor[k] = nu; changes.push({ from: f.uid, to: nu }); }
      ev.push({ t: 'boss', rule, boss, changes });
    } else if (rule === 'burnPi') {
      if (piCount(pan) <= 0 || this._doll(ev, rule)) return;
      const burned = this._dropPi(Math.max(2, Math.round(piCount(pan) / pan.piX * 0.12)));
      if (burned) ev.push({ t: 'boss', rule, boss, burned, pi: piCount(pan) });
    } else if (rule === 'hideFloor') {
      const cands = pan.floor.filter((f) => !f.hidden); if (!cands.length || this._doll(ev, rule)) return;
      const f = this.rng.pick(cands); f.hidden = true; ev.push({ t: 'boss', rule, boss, uid: f.uid });
    }
  }

  // ── 고 / 스톱 ──
  go() {
    const pan = this.pan; const ev = [];
    if (!pan || pan.phase !== 'gostop' || this.taboo?.fx?.noGo) return ev;
    // 삼신할매 구원 이후 5고 도달 시 최종 염라 격파!
    if (this.yeomraP2?.stage === 'halmae' && pan.go + 1 >= 5) {
      if (this._quick || this._imagined) { pan.go = 5; pan.phase = 'ended'; return ev; }
      this._yeomraFinale(ev);
      return ev;
    }
    // 3고부터는 실제 패 내기·강제 연쇄·4고·5고까지 고속 오토플레이 + 역살 주술 공격!
    if (this.yeomraP2?.stage === 'halmae' && pan.go + 1 >= 3 && !this._quick && !this._imagined) {
      this.yeomraP2.auto = true;
    }
    // 예고를 계산하는 가상 판은 기존 분포를 그대로 사용한다. 새로 고를 부르면 다시 판단한다.
    const cut = !this._quick && !this._imagined && this.canStop() ? backMatchCut(this._riskNow().ask) : 0;
    // 성장 연출용 목록도 저장된 판의 일부다. 이미 보여 준 확률을 읽은 뒤에 비운다.
    this._grown = null;
    if (cut) pan.backCut=cut; else delete pan.backCut;
    const offer = this.canStop() ? this.stopPreview(!this._quick && !this._imagined) : null;
    recordStop(this, offer);
    pan.lastGoScore = this.score().own;
    pan.go++; this._callGo();
    if (pan.go > this.stats.bestGo) this.stats.bestGo = pan.go;
    const { free, enrage, anger } = this._goCost(pan.go);
    pan.enrage += enrage;
    for (const g of this.alive) g.stun = 0; // 쉬던 놈도 벌떡 일어난다
    if (this.cnt('foxtail')) { pan.foxNext = true; }
    pan.phase = 'play'; const sc = this.score(); this._best(sc);
    ev.push({ t: 'go', go: pan.go, free, score: sc, threat: this.threat(),
      ...(offer?.estimate ? {estimate:{...offer.estimate,go:pan.go,stop:offer.sum}} : {}) });
    // 3고 · 5고 「신내림 피버 타임」: 고를 밀어붙일 때 자동 축복 1종 발동 (튜토리얼·염라 1:1 제외 · 예고 시뮬레이션에서도 동일 반영)
    if (!this.tutorial && !this.isYeomra1 && !this.isTrueYeomra && !this.yeomraP2 && !this.trueYeomraP2 && (pan.go === 3 || pan.go === 5)) {
      const rolled = this._feverRoll(pan.go) || { kind: 'mult2', fromShield: false };
      let granted = rolled.kind;
      const quiet = !!(this._quick || this._imagined);
      if (rolled.kind === 'mult2') {
        pan.feverPayX = (pan.feverPayX || 1) * 2;
        if (!quiet) ev.push({ t: 'fever', go: pan.go, kind: 'mult2', label: '신내림 폭주!', desc: rolled.fromShield ? '호신 중복 → 이번 판 수금 ×2배 추가!' : '이번 판 수금 ×2배 추가!' });
      } else if (rolled.kind === 'steal') {
        const piBefore = pan.stolenPi || 0;
        this._steal(ev, 'fever');
        if ((pan.stolenPi || 0) > piBefore) {
          if (!quiet) ev.push({ t: 'fever', go: pan.go, kind: 'steal', label: '신내림 강탈!', desc: '살아 있는 백귀 전원의 피 강탈!' });
        } else {
          granted = 'mult2';
          pan.feverPayX = (pan.feverPayX || 1) * 2;
          if (!quiet) ev.push({ t: 'fever', go: pan.go, kind: 'mult2', label: '신내림 폭주!', desc: '이번 판 수금 ×2배 추가!' });
        }
      } else {
        pan.oracleShield = true;
        if (!quiet) ev.push({ t: 'fever', go: pan.go, kind: 'shield', label: '신내림 호신!', desc: '이번 판 백귀 스톱 1회 방어!' });
      }
      if (pan.go === 3) pan.fever3Kind = granted;
    }
    if (this.cnt('foxtail')) this._draw(ev, 'foxtail', TV.foxtail.n * this.cnt('foxtail'));
    if (this.cnt('axeman')) this._behead(ev, TV.axeman.n * this.cnt('axeman'));
    if (pan.owed) { // 미뤄 둔 백귀 차례
      pan.owed = false;
      if (!this._ghostTurn(ev)) return ev;
      if (this.yeomraP2?.stage === 'sal' && pan.hand.length === 0) { this._triggerHalmaeRescue(ev); return ev; }
      if (this.yeomraP2?.stage === 'halmae') this._ensureHalmaePlayable(ev);
      if (this.aliveCount === 0) { this._stop(ev, true); return ev; }
      if (this._noPlayableCard() || pan.deck.length === 0) { this._nagari(ev, 'gobak'); return ev; }
    }
    if (pan.foxNext) this._foxPull(null, null);
    this._turnStart(ev);
    return ev;
  }
  /** 3고 · 5고 신내림 피버 결정론 추첨 (KEI H1/H2: 균등 33% Rng + 5고는 3고와 다른 축복 + 호신 중복 시 ×2배 전환) */
  _feverRoll(goN = (this.pan?.go || 0) + 1) {
    const pan = this.pan;
    if (!pan || this.tutorial || this.isYeomra1 || this.isTrueYeomra || this.yeomraP2 || this.trueYeomraP2) return null;
    if (goN !== 3 && goN !== 5) return null;
    const KINDS = ['mult2', 'steal', 'shield'];
    const pool = KINDS.filter((k) => !(goN === 5 && pan.fever3Kind === k) && !(goN === 5 && pan.fever3Kind === 'mult2' && pan.oracleShield && k === 'shield'));
    const r = new Rng(hashSeed(`피버/${this.seed}/${this.round}/${this.stats.pans}/${goN}`));
    const raw = pool[r.int(pool.length)];
    const fromShield = raw === 'shield' && !!pan.oracleShield;
    return { kind: fromShield ? 'mult2' : raw, fromShield };
  }
  feverPick(goN = (this.pan?.go || 0) + 1) {
    return this._feverRoll(goN)?.kind ?? null;
  }
  /** 고를 외치고 다시 멈추지 않으면 앞선 백귀가 먼저 날 확률. 베낀 판에서 go()·playCard()·백귀 차례를 그대로 돌린다(따로 만든 어림식이 없다). 다른 것은 둘뿐이다:
   *  덱과 난수를 새로 섞고(앞일을 엿보지 않는다), 내 패는 봇이 고른다. 막을 부적이 있으면 실제 판처럼 첫 스톱에서 멈춘다. 그 밖에는 외칠 확률을 곱해 간다. 앞의 두 차례는 riskN 번, 그 뒤는 riskDeep 번 돌린다.
   *  ask 다시 고/스톱을 묻기 전에 그 판을 잃을 확률: 백귀가 먼저 나거나, 다시 못 묻고 손패가 끝난다(고박)
   *  가려진 바닥패와 얼굴을 잃은 손패는 덱에 섞어 돌려 볼 때마다 새로 뽑는다: 내가 모르는 패의 정체가 확률로 새지 않는다.
   *  pin { uid, take } 내가 낼 첫 패를 못 박는다(dangersIf). 패를 낼 차례를 셀 때는 백귀 차례의 운을 몇 번째 차례인가로만 정해, 무엇을 내든 같은 운으로 견준다. rows 는 돌려 본 판마다의 each
   *  now 다음 백귀 차례 · next 그다음까지 · all 손패를 다 칠 때까지 · each 백귀마다의 now·next. 0은 정말로 날 수 없을 때뿐이다 */
  _riskRun(calling = true, pin = null) {
    if (this.yeomraP2 || this.trueYeomraP2) {
      if (!calling) return { each: {}, rows: [], rare: [] };
      return { now: 0, next: 0, all: 0, askFloor: 0, ask: 0, turns: this.pan.hand.length, each: {}, payMid: 0, paySample: null, rare: [] };
    }
    // 공개된 손·바닥으로 실제 추천을 한 번 정한다. 기본값과 특정 패 비교는 첫 수부터 같은 경로로 돈다.
    // 가린 패가 있으면 그 정체를 모르는 상태에서 섞은 표본 안에서만 추천을 구한다.
    if(!calling && !pin && this.pan.phase==='play' && this.pan.hand.length && !this._unknown(this).length){
      const chosen=botPickCard(this);
      if(chosen)pin={uid:chosen.uid};
    }
    const rows = [], rare = [], pile = [...this.pan.deck, ...this._unknown(this).map((c) => c.id)].sort(), /* 진짜 차례를 지운다 */ pan = this.pan, rng = new Rng(hashSeed(`${this.seed}/${this.round}/${pan.turn}/${pan.go}`)), drain = this.aliveCount + 4, each = {}, sc0 = this.score(); const dues = [], memo = {}; let again = 0, later = 0, wait = 0, waitDeep = 0, now = 0, next = 0, more = 0, live = 0, turns = Math.min(pan.hand.length + (pan.owed ? 1 : 0), Math.max(1, Math.ceil(pan.deck.length / drain)));
    const N = calling ? CFG.riskN : CFG.riskWatch; for (let n = 0; n < N; n++) {
      const s = this._shadow(true); let k = 0, w = 1, asked = false, cut = -1; const luck = s.rng.s = (rng.next() * 4294967296) >>> 0, row = {}; rows.push(row); s.pan.deck = rng.shuffle(pile.slice()); this._reveil(s, this._unknown(s)); if (s.pan.bonus.length) rng.shuffle(s.pan.bonus.sort());
      s._quick = true; s.score = () => sc0; s._best = () => {}; s.threat = () => null; let hot = []; s._stopP = (g) => { const p = this._stopP.call(s, g); // 막을 수 있는 차례만 실제 판처럼 굴린다. 막힌 스톱 뒤의 백귀는 고·스톱을 고르지 않는다.
        if (s.guardBy()) return p;
        if (p > 0) hot.push([g, p, g.go || 0, g.goAt || 0, s.pan.lastCall || null]);
        return 0;
      };
      s.canAsk = () => { if (!asked && this.canAsk.call(s, this.score.call(s)) && !((!s.pan.hand.length || !s.pan.deck.length) && s.pan.go < this.needGo())) /* 염라가 시킨 고를 못 채운 채 마지막 패로 올리면 다시 묻지 않고 진다 */ { asked = true; if (cut < 0) again += w; else later += w; } return false; }; s.canStop = () => false; s._bankrupt = () => {}; s._gameOver = s._nagari = () => { s.pan.phase = 'ended'; }; s._stop = () => { if (!asked) { asked = true; if (cut < 0) again += w; else later += w; } s.pan.phase = 'ended'; }; /* 백귀가 하나도 남지 않으면 이긴 것이다 */
      s._take = (c, l, t) => (l.length < 2 || l.some((f) => f.uid === t) ? l.find((f) => f.uid === t) || l[0] : this._take.call(handN(s.pan.hand) <= 3 ? s._clear() : s, c, l, t)); // 짝이 둘이면 진짜 판처럼 점수를 견줘 고른다. 점수를 고정한 채 고르면 마지막 장에서 예고가 크게 빗나간다(헛패 제외)
      s._ghostTurn = (ev) => { k++; if (!calling) s.rng.s = hashSeed(`${luck}/${k}`); if (s.isFinal && s.pan.turn > pan.turn && (s.pan.awe || 0) < CFG.aweMax) s.pan.awe = this.aweInfo.call(s, this.score.call(s).total).n; /* 패를 내 점수가 오르면 기세도 진짜 판처럼 오른다 */ return this._ghostTurn.call(s, ev); };
      s._ghostTick = (ev) => { // 스톱은 차례 끝의 일(부적·보스 룰)보다 먼저다
        hot = []; this._ghostTick.call(s, ev); hot = hot.filter(([g]) => g.state === 'alive');
        for (const [g, p, go, goAt, call] of hot) { const x = w * p; w -= x; if (!asked && x > 0) dues.push([this.ghostPay.call(s, { ...g, go, goAt, score: Math.max(g.score, s.ghostNeed({ ...g, go, goAt })) }, false, call).pay, x]); if (k <= 2) { for (const e of [each[g.i] ||= [0, 0], row[g.i] ||= [0, 0]]) { if (k === 1) e[0] += x; e[1] += x; } } }
      };
      const at = [0, 0]; if (calling) s.go(); if (k >= 1) at[0] = 1 - w; delete s.aimPin; let guard = 0, first = true; const turn0 = s.pan.turn;
      const deep = calling && n < CFG.riskDeep; while (s.pan.phase === 'play' && s.pan.hand.length && guard++ < 90 && (deep || k < 2) && (k < 2 || w > CFG.riskEnd)) { if (pin && guard === 1) s.playCard(pin.uid, { take: pin.take }); else s.playCard(s._riskPick(first ? memo : null)); if (s.pan.turn !== turn0) first = false; if (k === 1) at[0] = 1 - w; if (k <= 2) at[1] = 1 - w; if (k >= 2 && cut < 0) { cut = asked ? 0 : w; wait += cut; if (deep) waitDeep += cut; } }
      at[1] = Math.max(at[0], at[1]); now += at[0]; next += at[1]; if (deep) { more += 1 - w - at[1]; live += 1 - at[1]; turns = Math.max(turns, k); }
    }
    const ask = Math.max(0.5 / N, 1 - (again + (waitDeep > 0 ? wait * later / waitDeep : 0)) / N); now /= N; next /= N; let all = next + (live > 0 ? (1 - next) * more / live : 0); for (const e of Object.values(each)) { e[0] /= N; e[1] /= N; }
    const feverShield = calling && !pan.oracleShield && this.feverPick(pan.go + 1) === 'shield' ? 1 : 0;
    { const keep = [pan.go, pan.enrage, pan.lastGoScore], c = calling ? this._goCost(pan.go + 1) : { enrage: 0, anger: 0 }, ward = this.guardBy(calling ? pan.go + 1 : pan.go), held = ward === 'pangwan' ? Infinity : (pan.oracleShield ? 1 : 0) + feverShield + (calling ? this.cnt('ghostgate') : (ward && ward !== 'oracle' ? 1 : 0)); if (calling) { pan.go++; pan.enrage += c.enrage; } // 돌려 본 가운데 한 번도 안 났어도 날 길이 있으면 위험 목록에서 빼지 않는다
      const quiet = [1, 2].map((n) => { let t = n; for (let k = 0; k < n; k++) if (this._hushBy(pan.turn + (pan.owed ? 0 : 1) + k, !k && pan.owed && pan.hush)) t--; return t; });
      const near = this.alive.filter((g) => pan.rivals.includes(g.i) || each[g.i] || g.warn > 0 || g.score >= this.ghostNeed(g) - 2), least = 0.5 / N / Math.max(1, near.length); // 바닥값은 앞선 셋과 가까이 온 놈에게만, 다 합쳐도 한 번 몫을 넘지 않게 나눈다. 아흔 놈에게 하나씩 붙이면 합이 40%까지 부푼다
      for (const g of near) for (const k of [0, 1]) { const t = quiet[k] - held - (calling ? 0 : g.stun || 0); if (t > 0 && (k ? g.warn > 0 || g.score >= this.ghostNeed(g) - 1 : true) && this._reach(g, t)) { const e = each[g.i] ||= [0, 0]; e[k] = Math.max(e[k], least); e[1] = Math.max(e[0], e[1]); } }
      // 표본에는 한 번도 안 났지만 드러난 것(점수·먹은 패·고)만으로 보아 다음 차례에 깜짝 날 수 있는 놈들. 0점이던 놈이 한 차례에 15점이 되기도 한다. 하나하나는 셀 수 없이 드물어 한 몫(CFG.riskRare)을 똑같이 나눈다. 합친 확률(now·next·ask)에는 더하지 않는다
      for (const g of this.alive) if (!(each[g.i]?.[0] > 0) && quiet[0] - held - (calling ? 0 : g.stun || 0) > 0 && this._reach(g, 1, true)) rare.push(g.i); const lone = rare.filter((i) => !(each[i]?.[1] >= 1 / N)); for (const i of lone) { const p = CFG.riskRare / lone.length; each[i] = [p, Math.max(p, each[i]?.[1] || 0)]; } /* 돌려 본 판에서 두 차례 안에 난 놈은 값과 단계를 그대로 두고 표시만 단다 */
      [pan.go, pan.enrage, pan.lastGoScore] = keep; }
    if (!calling) return { each, rows, rare };
    // 돌려 본 가운데 한 번도 안 졌어도 질 길이 남아 있으면 0이라 하지 않는다
    const tiny = 0.5 / N, held = this._gd.guardGo ? Infinity : (pan.oracleShield ? 1 : 0) + feverShield + this.cnt('ghostgate'); if (!now && held < 1 && this._mayLose(1)) now = tiny; if (!next && held < 2 && this._mayLose(2)) next = tiny; next = Math.max(now, next); if (!all && turns > held && this._mayLose(turns)) all = tiny; all = Math.min(1, Math.max(next, all));
    dues.sort((a, b) => a[0] - b[0]); let half = dues.reduce((a, x) => a + x[1], 0) / 2, payMid = 0; for (const [v, x] of dues) { payMid = v; if ((half -= x) <= 0) break; }
    // 아흔아홉이 다시 모인 결승의 강제 고는 다음 물음까지의 실전 분기를 따로 센다.
    const forced = this.hunt && this.isFinal && pan.go<this.needGo() && pan.phase==='gostop';
    const askN = forced ? Math.max(1, Math.min(CFG.riskN, CFG.riskDeep)) : N;
    const deepN = Math.max(1, Math.min(N, CFG.riskDeep));
    const askFloor = .5 / askN;
    return { now, next, all, askFloor, ask: forced ? this._forcedAskRisk(pile) : ask, sampleN: N, askN, deepN, forced, turns, each, payMid, paySample: dues.length ? payMid : null, rare };
  }
  /** 예고 전용. 중간에 고를 외친 백귀, 강제 고와 마지막 패를 그대로 두고 판을 돌린다.
   * 실제 덱 순서·난수와 독립된 표본이다. 선택을 다시 물었거나 자동 스톱했으면 성공이다.
   * 최초 종료 직전에 멈춰 정산·상점·장부를 건드리지 않는다. */
  _forcedAskRisk(pile) {
    const p=this.pan, rng=new Rng(hashSeed(`강제고/${this.seed}/${this.round}/${p.turn}/${p.go}/${this.overtime}`));
    const n=Math.max(1,Math.min(CFG.riskN,CFG.riskDeep));let lost=0;
    for(let i=0;i<n;i++){
      const s=this._shadow(true), q=s.pan;
      s.rng.s=(rng.next()*4294967296)>>>0;
      q.deck=rng.shuffle(pile.slice());this._reveil(s,this._unknown(s));
      if(q.bonus.length)rng.shuffle(q.bonus.sort());
      const fail=()=>{lost++;q.phase='ended';}, pass=()=>{q.phase='ended';};
      s._ghostStop=fail;s._nagari=fail;s._stop=pass;
      s._ask=ev=>{if((s._noPlayableCard()||!q.deck.length)&&!s.canStop())fail();else pass();return ev;};
      s.go();delete s.aimPin;
      for(let k=0;q.phase==='play'&&k<90;k++){
        const card=botPickCard(s);
        if(!card){fail();break;}
        s.playCard(card.uid);
      }
    }
    return Math.max(.5/n,Math.min(1,lost/n));
  }
  /** 내가 정체를 모르는 패: 가려진 바닥패(뻑으로 묶인 것은 달을 안다)와 얼굴을 잃은 손패 */
  _unknown(s) { return [...s.pan.floor.filter((c) => c.hidden && !c.ppuk && c.month), ...s.pan.hand.filter((c) => c.faceless && c.month)]; }
  /** 베낀 판의 모르는 패를 섞은 덱에서 다시 뽑아 채운다. 자리(uid)와 묶인 보너스는 그대로다 */
  _reveil(s, l) { for (const c of l) { const at = s.pan.deck.findLastIndex((id) => cardDef(id).month), [id] = s.pan.deck.splice(at, 1), x = s._inst(id), n = { ...x, uid: c.uid, ...(c.hidden ? { hidden: true } : {}), ...(c.faceless ? { faceless: true } : {}), ...(c.tied ? { tied: c.tied } : {}) }; for (const k of ['floor', 'hand']) { const i = s.pan[k].indexOf(c); if (i >= 0) s.pan[k][i] = n; } } }
  /** 그 백귀가 백귀 차례 t번 안에 날 수 있기는 한가. 가장 운이 나쁜 길(가장 크게 오르고 한 번에 스톱)을 넉넉히 잡는다. */
  _reach(g, t, wild = false) {
    let k = g.warn > 0 || this._warnNeed() < 2 ? t : t - 1; if (t < 1 || k < 0 || (t === 1 && k < 1)) return false; if (this._eyeOf(g)) k *= CFG.yeomPlays; /* 그 사이에 혼자 남을 수도 있다 */ const need = this.ghostNeed(g); if (g.score >= need) return true; // 한 차례에 많아야: 두 달을 먹고, 쌓인 더미면 한 달에서 같은 갈래가 두 장씩, 피는 여덟 장
    const two = 2 * k, four = 4 * k, c = g.cs || 0, miss = (b) => { let m = 0; for (let j = b; j < b + 3; j++) if (!((c >> (2 * j)) & 3)) m++; return m; }; /* 덱이 서른두 벌이라 한 달의 광이 여럿 쌓이기도 한다: 빈손이던 놈이 한 차례에 다섯 장을 먹고 난 판이 500런에 다섯 번 있었다. 이런 깜짝 일(wild)은 백귀마다의 목록에는 적지 않고 합친 확률이 0이 되지 않게만 한다 */ let v = gwangPoints((g.cg || 0) + (wild ? 5 : 2) * k, 0) + Math.max(0, (g.cy || 0) + four - 4) + Math.max(0, (g.ct || 0) + four - 4) + piPoints((g.cp || 0) + 8 * k + 2 * ((g.c9 || 0) + k)); /* 9월 열끗은 쌍피로 옮겨 칠 수 있다: 한 차례에 한 달 몫 */ for (let j = 0; j < 4; j++) { const m = miss(3 * j); if (m <= two) v += (j === 3 ? 5 : 3) * (m ? 2 : 1 + Math.ceil(two / 3)); } return v >= need;
  }
  /** 고를 외친 뒤 백귀 차례 n번 안에 누가 날 수 있기는 한가. 가장 운이 나쁜 길을 넉넉히 잡는다 */
  _mayLose(n) {
    const pan = this.pan, keep = [pan.go, pan.enrage, pan.lastGoScore], { enrage, anger } = this._goCost(pan.go + 1); pan.lastGoScore = this.score().own; pan.go++; pan.enrage += enrage; let t = n; for (let k = 0; k < n; k++) if (this._hushBy(pan.turn + (pan.owed ? 0 : 1) + k, !k && pan.owed && pan.hush)) t--;
    const can = (g) => this._reach(g, t, true);
    const out = (t >= 2 && this.cnt('axeman') > 0) || (t > 0 && this.alive.some(can)); // 앞선 놈이 떨어지면 누가 올라올지 모른다
    [pan.go, pan.enrage, pan.lastGoScore] = keep; return out;
  }
  /** 베낀 판에서 낼 패. 제대로 치는 봇이 고른다. 첫 패는 어느 판에서나 같은 자리이니 한 번만 깊이 묻고(memo), 그 뒤는 냈을 때의 점수를 묻지 않는 빠른 꼴로 고른다. 고를 외치자마자 덱이 뒤집혀 자리가 판마다 다를 때는 두 자리까지만 깊이 묻는다 */
  /** 베낀 판에서 바꿔 끼운 셈(고정한 점수 따위)을 걷어 내고 같은 판을 진짜 룰로 보는 눈 */
  _clear() { const s = Object.create(Object.getPrototypeOf(this)); for (const k of Object.keys(this)) if (typeof this[k] !== 'function') s[k] = this[k]; s._quick = false; return s; }
  _riskPick(memo = null) {
    if (!memo) return handN(this.pan.hand) === 2 ? botPickCard(this._clear()).uid : botPickCard(this, { quick: true }).uid;
    const pan = this.pan, key = [...pan.hand, 0, ...pan.floor].map((c) => (c ? `${c.uid}:${c.id}` : '0')).join();
    if (!(key in memo)) { if (Object.keys(memo).length >= 2) return botPickCard(this, { quick: true }).uid; memo[key] = botPickCard(this._clear()).uid; }
    return memo[key];
  }
  /** 지면 런이 끝나는가. dawn 마지막 연장 · broke 물 냥이 모자람 · rent 물고 나면 다음 자릿세를 못 냄. 막아 줄 부적이 있으면 거짓. gobakFatal 은 고박만 나도 자릿세를 못 내는가 */
  _fatal(pay) {
    if (this.practice) return { fatal: false, fatalWhy: null, gobakFatal: null, practice: true }; // 연습판은 져도 되돌아온다
    if (this.isTrueYeomra && !this.trueYeomraP2) {
      const guard = !!this.guardBy(this.pan.go);
      return { fatal: !guard, fatalWhy: guard ? null : 'trueP1', gobakFatal: 'trueP1' };
    }
    const need = this.isFinal || (this.rookie && this.round === 1) ? 0 : this.rentBase(this.nextRound), save = !!this.guardBy(this.pan.go) || this.has('thread'), dawn = this.isFinal && this.overtime >= CFG.overtimeMax;
    const why = dawn ? 'dawn' : this.nyang < pay ? 'broke' : this.nyang - pay < need ? 'rent' : null, bad = dawn ? 'dawn' : this.nyang < need && !this.has('thread') ? 'rent' : null;
    return { fatal: !!why && !save, fatalWhy: save ? null : why, gobakFatal: bad };
  }
  /** n번째 고를 외칠 때 치르는 값. 빨라지는 것은 스스로 외친 고만 센다. 앞선 셋이 그 자리에서 오르는 점수는 고마다 같다 */
  _goCost(n) { const free = n - (this._rule('mustGo') ? 2 : 0), k = Math.min(free, CFG.goEnrage.length) - 1; const calm = this.hasSet('고'); return { free, enrage: free > 0 ? CFG.goEnrage[k] * (calm ? SV.고.calm : 1) : 0, anger: 0 }; }

  /** 지금 판의 위험. 같은 판을 다시 물으면 다시 돌리지 않는다(물음 창과 백귀 칸의 테두리가 같은 값을 본다) */
  _riskNow() {
    const key = this.serialize() + JSON.stringify([CFG, TV, SV]), was = [RISK.get(this), RISK_LAST].find((x) => x && x.key === key); if (was) { RISK.set(this, was); return was.run; }
    const run = this._riskRun(this.pan.phase === 'gostop'); RISK.set(this, RISK_LAST = { key, run }); return run;
  }
  /** 나보다 먼저 날 수 있는 앞선 백귀. 위험한 차례대로. 고/스톱을 묻는 중이면 '고를 외쳤을 때'이고 goPreview().rivals 와 같은 값이다. 패를 낼 차례면 스톱하지 않고 이대로 칠 때다.
   *  rare 돌려 본 판에서는 한 번도 안 났지만 다음 차례에 깜짝 날 수 있는 놈. p1 은 그런 놈 모두의 몫을 똑같이 나눈 작은 값이라 숫자로 보이지 말고 "드물게" 로 적는다(숫자로 보이려면 rare 의 p1 을 모두 더한다). rare 인데 p1 이 0 이면 두 차례 안(p2)에 이미 든 놈이고, 다음 차례는 0%가 아니라 드물게다 · level 2 다음 차례에 날 수 있다 · 1 두 차례 안 · p1 다음 차례 · p2 그것까지 넣어 두 차례 안 · left 스톱까지 남은 점수(지금)
   *  needs 노리는 족보에서 아직 못 모은 패와 그것이 있는 곳: floor 바닥(먹힐 수 있다) · hand 내 손 · mine 내가 먹었다 · out 안 나왔다. 덱에 같은 패가 여러 벌이라 내가 쥐었어도 또 나올 수 있다 */
  dangers() { const pan = this.pan; return !pan || this.over || this.guardBy() === 'pangwan' || (pan.phase !== 'play' && pan.phase !== 'gostop') ? [] : this._dangerList(this._riskNow().each, this._riskNow().rare); }
  /** 손의 그 패(짝은 take)를 내면 위험이 어떻게 되는가. dangers() 와 같은 줄에 추천 패(봇이 고른 패)를 냈을 때와 견준 값이 붙는다. 판도 난수도 건드리지 않는다. 낼 수 없는 자리면 빈 줄.
   *  was1·was2 추천 패일 때의 p1·p2(dangers() 의 값) · sure1·sure2 그 차이를 믿을 만하면 true. 같은 섞기 riskWatch 번을 짝지어 견준 차이가 흔들림의 세 배를 넘고 riskSure 보다 클 때만이다. false 면 우연일 수 있으니 차이를 보이지 않는다.
   *  추천 패로는 위험한데 이 패로는 위험이 사라진 백귀도 level 0 으로 남긴다 */
  dangersIf(uid, take) {
    const pan = this.pan; if (!pan || this.over || this.guardBy() === 'pangwan' || pan.phase !== 'play' || !pan.hand.some((c) => c.uid === uid)) return []; const was = this._riskNow(), run = this._riskRun(false, { uid, take }), N = run.rows.length;
    const sure = (i, k) => { const d = run.rows.map((r, n) => (r[i]?.[k] || 0) - (was.rows[n][i]?.[k] || 0)), m = d.reduce((a, x) => a + x, 0) / N, v = d.reduce((a, x) => a + (x - m) ** 2, 0) / (N - 1); return Math.abs(m) >= CFG.riskSure && d.filter((x) => Math.abs(x) > 1e-9).length >= 5 && Math.abs(m) > 3 * Math.sqrt(v / N); };
    const each = { ...run.each }; for (const i in was.each) each[i] ||= [0, 0];
    return this._dangerList(each, run.rare, true).filter((d) => d.level || (was.each[d.i]?.[1] || 0) > 0).map((d) => { const [a, b] = was.each[d.i] || [0, 0]; return { ...d, was1: a, was2: b, sure1: sure(d.i, 0), sure2: sure(d.i, 1) }; });
  }
  _dangerList(each, rare, all = false) {
    const pan = this.pan;
    const where = (p, id) => { const m = cardDef(id).month, is = (c) => (p.kind === 'pi' ? c.type === 'pi' && c.month === m : c.id === id); return pan.floor.some((c) => !c.hidden && is(c)) ? 'floor' : pan.hand.some((c) => !c.faceless && is(c)) ? 'hand' : Object.values(pan.cap).some((l) => l.some(is)) ? 'mine' : 'out'; };
    return this.alive.filter((g) => each[g.i]).map((g) => { const [p1, p2] = each[g.i], front = pan.rivals.includes(g.i), p = front ? g.plan : null;  return { i: g.i, front, level: p1 > 0 ? 2 : p2 > 0 ? 1 : 0, p1, p2, ...(rare.includes(g.i) ? { rare: true } : {}), left: Math.max(0, this.ghostNeed(g) - g.score), plan: p ? { kind: p.kind, name: p.name, pts: p.pts, of: p.of, left: p.left } : null, needs: p ? p.want.map((id) => ({ id, month: cardDef(id).month, where: where(p, id) })) : [], warn: g.warn, skill: this.ghostRank(g).name, go: g.go || 0, goX: this.ghostGoX(g) }; })
      .filter((d) => all || d.level).sort((a, b) => b.level - a.level || b.p1 - a.p1 || b.p2 - a.p2 || a.i - b.i);
  }
  /** 고를 외치면 벌어질 일. 물음 창이 누르기 전에 그대로 보여 준다. 확률은 _riskRun 이 실제 go()·playCard() 를 베낀 판에서 돌려 얻는다. 확률은 반올림하지 않은 값이다: 보여 줄 때 끊되 0보다 크면 0%라 적지 않는다 */
  goPreview() {
    const pan = this.pan; if (!pan || pan.phase !== 'gostop') return null; const run = this._riskNow(), xNow = (this.score().mults.find((m) => m.key === 'gox') || { x: 1 }).x;
    const sp = this.stopPreview(), own = this.score().own, th = this.threat(true), lose = this.canStop() ? sp.sum : 0, { enrage, anger } = this._goCost(pan.go + 1), keep = [pan.go, pan.enrage, pan.lastGoScore];
    const left = th ? Math.max(0, th.need - th.score) : 0;
    const sealedForecast = sealing(this) ? this.goScore() : null;
    const before = new Map(this.alive.map((g) => [g.i, Math.max(0, this.ghostNeed(g) - g.score)]));
    pan.go++; pan.enrage += enrage; pan.lastGoScore = own; const rv = this.rivals();
    const all = [...rv, ...this.alive.filter((g) => run.each[g.i] && !rv.includes(g))].map((g) => { const e = run.each[g.i] || [0, 0]; return { i: g.i, name: g.name, go: g.go || 0, goX: this.ghostGoX(g), stun: 0, wakes: g.stun > 0, left: before.get(g.i), after: Math.max(0, this.ghostNeed(g) - g.score - (rv.includes(g) ? anger : 0)), now: e[0], next: e[1], ...(run.rare.includes(g.i) ? { rare: true } : {}) }; }), each = all.slice(0, rv.length), others = all.slice(rv.length).sort((a, b) => b.now - a.now || b.next - a.next || a.i - b.i);
    const thr = th ? this.ghostNeed(this.ghosts[th.i]) : 0;
    const pay = th && !this._gd.guardGo ? this.ghostPay({ ...this.ghosts[th.i], score: Math.max(thr, th.score + anger) }, true) : { pay: 0, pibak: false, dokbak: false };
    const askMore = this.askNeed() - own, turns = pan.hand.length;
    const out = { go: pan.go, ghost: th ? { i: th.i, name: th.name, rest: th.rest } : null, rest: th ? th.rest : 0, left, leftAfter: th ? Math.max(0, thr - th.score - anger) : 0, anger, wake: all.filter((m) => m.wakes).length, next: { n: all.filter((m) => m.now > 0).length, p: run.now }, soon: { n: all.filter((m) => m.next > 0).length, p: run.next },
      // pay는 지금 앞선 백귀의 가정치다. 표본 중앙값은 다른 백귀의 고박으로 0도 가능하다.
      lose, pay: pay.pay, paySample: run.paySample, payMid: Math.max(pay.pay, run.payMid) /* 예전 도구 호환. 화면은 paySample만 쓴다 */, dokbak: pay.dokbak, pibak: pay.pibak, askMore, turns, gobakP: CFG.gobakP[Math.min(turns, CFG.gobakP.length - 1)], goSum: sp.goSum, goBankrupt: sp.goBankrupt };
    { const x = (s) => (s.mults.find((m) => m.key === 'gox') || { x: 1 }).x; out.reward = { xNow, x: x(sealedForecast || this.score()), sum: sp.goSum, bankrupt: sp.goBankrupt, spill: sp.goSpill, sumNow: sp.sum, bankruptNow: sp.bankrupt, spillNow: sp.spill }; } // 고를 부르면 받는 것: 그 고의 배수로 지금 패 그대로 났을 때. Now 는 지금 멈출 때다
    out.spill = { now: this.canStop() ? sp.spill : null, go: sp.goSpill }; // 넘친 점수의 쓸모: 지금 멈추면 · 고를 하나 더 부른 배수로 멈추면
    out.atAskFloor=run.ask<=run.askFloor;out.rivals = each; out.others = others; out.risk = { now: run.now, next: run.next, all: run.all, ask: run.ask, turns: run.turns, sampleN: run.sampleN ?? CFG.riskN, askN: run.askN ?? CFG.riskN, deepN: run.deepN ?? CFG.riskDeep, forced: !!run.forced }; Object.assign(out, this._fatal(pay.pay)); out.guard = this.guardBy(pan.go); // 백귀마다의 확률과 셋을 합친 확률 · 지더라도 막아 줄 부적
    if (!pan.owed) { out.soon = out.next; } // 백귀 차례를 이미 치렀으면 다음 차례는 내가 한 장 낸 뒤다
    [pan.go, pan.enrage, pan.lastGoScore] = keep;
    return out;
  }

  /** 지금 스톱하면 벌어질 일. 미리보기와 실제 정산이 이 함수 하나를 같이 쓴다. */
  /** 이번 판 삼신 점괘 + 신내림 피버 수금 배율 */
  _oraclePayMult() {
    const p = this.pan; if (!p) return 1;
    const oc = p.oracle;
    const ox = oc ? (oc.payX || 1) * (oc.goPayX && p.go >= 1 ? oc.goPayX : 1) : 1;
    const curseRate = this.taboo?.fx?.cursePayBonus || 0;
    const curseX = curseRate > 0 ? 1 + curseRate * (this.specials?.filter((id) => id === 'sp_curse').length || 0) : 1;
    return ox * (p.feverPayX || 1) * (this.taboo?.fx?.payX || 1) * curseX;
  }
  /** 그 점수로 스톱하면 그 백귀가 낼 판돈. 정산과 목표 점수가 같은 셈을 쓴다 */
  _due(sc, g) {
    const pibak = sc.hasPiPts && g.pi < this.pibakThr(), gwangbak = sc.hasGwangPts && g.gwang === 0, goBak = this.town ? g.i!=null && this._lastGo()?.i===g.i : (g.go || 0)>0; // 마지막 고만 부담한다
    const per = this.rate * (pibak ? 2 : 1) * (gwangbak ? up(2, TV.mask.x, this.cnt('mask')) : 1) * (goBak ? CFG.goBakX : 1) * this._gong() * this._oraclePayMult(); return { pibak, gwangbak, goBak, per, pay: sc.total > 0 ? Math.max(1, Math.round(sc.total * per)) : 0 }; // 점당 냥이 1보다 작아도 나면 한 냥은 낸다
  }
  /** 놋쇠 징: 고 없이 멈추면 손에 남은 패마다 수금이 는다 */
  _gong() { return (this.pan.go ? 1 : Math.pow(1 + TV.gong.r * handN(this.pan.hand), this.cnt('gong'))) * (handN(this.pan.hand) >= SV.냥.hand && this.hasSet('냥') ? SV.냥.x : 1); }
  _axe() { return this.cnt('axeman') ? Math.pow(TV.axeman.r, this.cnt('axeman')) : 0; }
  _killed(sc, g) { const { pay } = this._due(sc, g), axe = this._axe(); return pay >= g.nyang || (axe > 0 && pay >= g.nyang * axe); }
  _flags(total) { const sc = this.pan ? this.score() : {}; return { total, hasPiPts: !!sc.hasPiPts, hasGwangPts: !!sc.hasGwangPts }; }
  /** 그 점수로 지금 스톱하면 파산할 백귀 수. 지금 점수를 넣으면 stopPreview().bankrupt 와 같다 */
  killAt(total) { const sc = this._flags(total); return this.alive.filter((g) => this._killed(sc, g)).length; }
  /** 지금 살아 있는 백귀를 모두 파산시키는 가장 낮은 점수. 판이 시작할 때부터 답한다 */
  killScore() {
    const sc = this._flags(1), axe = this._axe() || 1; let need = 0;
    for (const g of this.alive) {
      const { per } = this._due(sc, g);
      let s = Math.max(0, Math.ceil(g.nyang * axe / per)); while (s > 0 && this._killed({ ...sc, total: s - 1 }, g)) s--; while (!this._killed({ ...sc, total: s }, g)) s++;
      need = Math.max(need, s);
    }
    return need;
  }
  _settle(sc) {
    const iou = this.owns('iou') ? TV.iou.r : 0; // 차용증: 백귀는 낼 돈을 다 내고, 내가 받을 합에서 빚쟁이가 떼어 간다
    const axe = this._axe();
    const pays = []; let pibakN = 0, gwangbakN = 0, goBakN = 0, axeN = 0, due = 0, supplement = 0;
    for (const g of this.ghosts) {
      if (g.state !== 'alive') continue;
      const { pay, pibak, gwangbak, goBak } = this._due(sc, g); if (pibak) pibakN++; if (gwangbak) gwangbakN++; if (goBak) goBakN++;
      let paid = Math.min(pay, g.nyang); due += pay;
      const p = { i: g.i, paid, pibak, gwangbak, goBak };
      if (axe && paid < g.nyang && paid >= g.nyang * axe) { p.paid = paid = g.nyang; p.axe = true; axeN++; }
      if (this.town) { p.cover = Math.max(0, Math.min(SAFE,pay)-paid); supplement=Math.min(SAFE, supplement+p.cover); }
      pays.push(p);
    }
    let sum = 0; const bankrupt = []; for (const p of pays) { sum += p.paid; if (p.paid >= this.ghosts[p.i].nyang) bankrupt.push(p.i); }
    const took = sum; supplement=Math.min(supplement,Math.max(0,SAFE-took)); sum = Math.min(SAFE, sum + supplement); const debt = Math.round(sum * iou);
    let finalSum = sum - debt;
    if (this.pact?.fx?.firstPanCashX && this.stats.pans === 1 && finalSum > 0) finalSum = Math.min(SAFE, Math.round(finalSum * this.pact.fx.firstPanCashX));
    return { pays, bankrupt, sum: finalSum, bonus: 0, pibakN, gwangbakN, goBakN, axeN, censusN: 0, dokbakN: 0, debt, due, took, supplement }; // 독박은 백귀가 났을 때만 있다
  }

  /** 고를 외치고 다시 물을 때의 판으로 셈한다: 고가 하나 늘고, 다시 멈추려면 패를 한 장 더 내야 하니 차례도 하나 늘고 손패도 한 장 준다 (멧돼지 · 마지막 촛불 · 냥 세트) */
  _afterGo(f) {
    const p=this.pan,h=p.hand;
    const fMult = (!this._quick && !this._imagined && this.feverPick?.(p.go + 1) === 'mult2') ? 2 : 1;
    if (sealing(this) && this.talismans.length) {
      // 이번 고의 강제 여부, 실제 봉인, 피 계산용 표식은 원래 판에 그대로 둔다.
      const next=Object.assign(Object.create(Object.getPrototypeOf(this)),this);
      next.pan={...p,go:p.go+1,turn:p.turn+1,hand:h.slice(1),feverPayX:(p.feverPayX||1)*fMult};
      next.talismans=this.talismans.map(t=>({...t}));
      sealSlot(next,p.turn);
      return f(next);
    }
    const oldFx = p.feverPayX;
    p.go++; p.turn++; p.hand=h.slice(1); if (fMult > 1) p.feverPayX = (oldFx || 1) * fMult;
    try { return f(this); } finally { p.go--; p.turn--; p.hand=h; p.feverPayX = oldFx; }
  }
  /** 고를 외친 뒤 다시 물을 때의 점수(그 한 장으로 새로 얻을 패는 세지 않는다). score() 와 같은 모양. 화면은 고 뒤의 점수·배수를 이것으로만 읽는다 */
  goScore() { return this.pan ? this._afterGo(g => g.score()) : null; }
  /** 고 하나를 더 성공한 뒤 지금 패 그대로 스톱하면 벌어질 일 */
  _goSettle(remember=false) {
    const { sc, s, spill } = this._afterGo(g => {
      const sc = g.score(), s = g._settle(sc);
      return { sc, s, spill: g._spill(sc, s) };
    });
    const result={ goBankrupt:s.bankrupt.length, goSum:s.sum, goSpill:spill };
    if(remember===true)result.estimate=snapshotGo(sc,s,this.rate);
    return result;
  }

  stopPreview(remember=false) {
    const sc = this.score(); const s = this._settle(sc);
    return { ...(this.trial ? { finalGoal: progress(this,s.sum) } : {}), sum: s.sum, ...(this.town?{supplement:s.supplement}:{}), bankrupt: s.bankrupt.length, pibakN: s.pibakN, gwangbakN: s.gwangbakN, goBakN: s.goBakN, total: sc.total, bonus: s.bonus, axeN: s.axeN, censusN: s.censusN, dokbakN: s.dokbakN, debt: s.debt, ...this._goSettle(remember),
      over: this._over(sc, s.bankrupt.length), spill: this._spill(sc, s), lifeline: 0 };
  }

  stop() {
    const ev = [];
    this._grown = null;
    if (!this.pan || this.pan.phase !== 'gostop' || !this.canStop()) return ev;
    if (this.trueYeomraP2?.stage === 'fall') {
      this._trueYeomraFinale(ev);
      return ev;
    }
    this._stop(ev, false);
    return ev;
  }

  _stop(ev, auto) {
    const pan = this.pan;
    const sc = this.score(), st = this._settle(sc);
    // 길잡이의 첫 수금 안내에만 남긴다. 판이 끝나면서 부적 구성이 바뀔 수 있다.
    const piLine=this.novice && !this.loop && this.round===1 ? this.piBakLine() : null;
    const { pays, bankrupt, sum, bonus, pibakN, gwangbakN, goBakN, axeN, censusN, dokbakN, debt } = st; const gobak = false;
    const over = this._over(sc, bankrupt.length), spill = this._spill(sc, st); if (over) this.stats.over = (this.stats.over || 0) + over.merit;
    const credits = this._credit(sc); if (CFG.goKeep && pan.go) this.stats.goKeep = r2((this.stats.goKeep || 0) + CFG.goKeep * pan.go);
    if (this.cnt('gong') && handN(this.pan.hand) && !this.pan.go) this._fire(ev, 'gong', 'nyang');
    if (gwangbakN && this.cnt('mask')) this._fire(ev, 'mask', 'nyang');
    if (axeN) this._fire(ev, 'axeman', 'ghost');
    if (bankrupt.length) this._fell(bankrupt.map((i) => this.ghosts[i])); for (const p of pays) { const g = this.ghosts[p.i]; p.hurt = g.nyang > 0 && p.paid < g.nyang ? p.paid / g.nyang : 0; g.hurt = p.hurt; p.half = p.hurt >= CFG.halfDead; g.nyang -= p.paid; }
    const sk = skullCount(this.stats.bankrupt); this.stats.bestBust = Math.max(this.stats.bestBust || 0, bankrupt.length);
    const dead = bankrupt.map((i) => this.ghosts[i]); for (const g of dead) { g.state = 'pasan'; this._bankrupt(g); }
    this.nyang = Math.min(SAFE, this.nyang + sum); this.stats.earned = Math.min(SAFE, this.stats.earned + sum);
    this.stats.wonPans = (this.stats.wonPans || 0) + 1;
    if (this.hunt) this.hunt.cash = Math.min(SAFE, this.hunt.cash + sum);
    if (this.trial) this.trial.cash = Math.min(SAFE, this.trial.cash + sum);
    this.stats.vault = (this.stats.vault || 0) + sum / this.scale / Math.pow(1 + this.loop, 2); // 무한 모드에서는 회차가 오를수록 몫이 준다
    for (const l of sc.lines) if (!l.relic) this.stats.jokbo[l.key] = (this.stats.jokbo[l.key] || 0) + 1;
    this._best(sc); if (sc.total > this.stats.tookScore) { this.stats.tookScore = sc.total; this.stats.tookGo = pan.go; } // 옛 저장에는 tookScore 가 없다(undefined): 앞서 거둔 것을 모르니 없는 채로 둔다
    pan.phase = 'ended';
    pan.result = { type: 'stop', auto, gobak, score: sc, ...(credits.length?{credits}:{}), sum, bonus, ...(this.town?{supplement:st.supplement,collected:st.took,debt}:{}), bankrupt: bankrupt.length, pibakN, gwangbakN, goBakN, axeN, censusN, over, spill, half: pays.filter((p) => p.half).length };
    if (this.trial) pan.result.finalGoal = this.finalGoal;
    ev.push({ t: 'stop', boss: this.boss?.id, rate: this.rate, ...(piLine?{piLine}:{}), auto, gobak, score: sc, sum, bonus, ...(this.town?{supplement:st.supplement,collected:st.took}:{}), pays, bankrupt, pibakN, gwangbakN, goBakN, axeN, censusN, dokbakN, debt, over, spill });
    this._skull(ev, sk);
    this._mourn(ev, dead);
    this._afterPan(ev);
    if (!this.over && !this.isTrueYeomra && !this.yeomraP2 && !this.trueYeomraP2 && !this.practice && !this._imagined && !this._quick) {
      let cash = 0, target = 0;
      if (this.trial && this.stake) {
        const fg = progress(this);
        if (fg && !fg.won && fg.target > 0) { cash = fg.cash; target = fg.target; }
      } else if (this.hunt && !this.stake && !this.loop && this.hunt.last > 0) {
        cash = this.hunt.cash; target = this.hunt.last;
      }
      if (target > 0 && cash < target) {
        const endIdx = ev.findIndex((x) => x.t === 'panEnd');
        if (!this.nearGoalDone && cash >= target * 0.85) {
          this.nearGoalDone = true;
          this.halfGoalDone = true;
          const nearEv = { t: 'nearGoal', cash, target, left: Math.max(0, target - cash), pct: Math.min(99, Math.floor((cash / target) * 100)) };
          if (endIdx >= 0) ev.splice(endIdx, 0, nearEv); else ev.push(nearEv);
        } else if (!this.halfGoalDone && cash >= target * 0.5) {
          this.halfGoalDone = true;
          const halfEv = { t: 'halfGoal', cash, target, left: Math.max(0, target - cash), pct: Math.min(99, Math.floor((cash / target) * 100)) };
          if (endIdx >= 0) ev.splice(endIdx, 0, halfEv); else ev.push(halfEv);
        }
      }
    }
  }

  /** 넘친 점수의 상: 모두 파산시키고도 남은 점수가 필요한 점수의 몇 자리 위인가. 자리마다 공덕이 조금. 한 런에 받는 몫은 정해져 있다 */
  _over(sc, bankrupt) {
    if (bankrupt < this.aliveCount || !bankrupt) return null; const need = Math.max(1, this.killScore()), digits = Math.min(CFG.overDigits, Math.floor(Math.log10(sc.total / need) + 1e-9)); if (digits < 1) return null;
    const left = Math.max(0, CFG.overMax - (this.stats.over || 0)), merit = Math.min(left, digits * CFG.overMerit); return { digits, merit, need, full: merit >= left };
  }

  /** 넘친 점수가 바뀌는 쓸모. 백귀들이 내야 할 돈의 합이 지갑에서 정말 나온 돈의 2배, 4배, 8배…면 한 단씩: 홀수 단은 다음 굿당의 공짜 다시 뽑기, 짝수 단은 변형 기운. 공덕은 _over 의 몫이다(모두 파산시켰을 때만). 결승은 다음 굿당이 없으니 공덕만. 넘친 것이 없으면 null
   *  { steps, max, x 낼 돈이 나온 돈의 몇 배인가, merit 공덕, reroll 공짜 다시 뽑기, edition 변형 기운, editionP 진열 부적 하나가 변형을 달 확률 } */
  _spill(sc, st) {
    const x = st.took > 0 ? st.due / st.took : 1, steps = this.isFinal ? 0 : Math.max(0, Math.min(CFG.spillMax, Math.floor(Math.log2(x) + 1e-9))), over = this._over(sc, st.bankrupt.length), merit = over ? over.merit : 0; if (!steps && !merit) return null;
    const edition = Math.floor(steps / 2); return { steps, max: CFG.spillMax, x: r2(x), merit, reroll: Math.ceil(steps / 2), edition, editionP: Math.min(1, Object.values(EDITIONS).reduce((a, e) => a + e.p, 0) * (1 + CFG.spillEd * edition)) };
  }
  /** 활약 셈: 그 부적이 없었다면 줄었을 점수를 스톱할 때마다 더한다 */
  _credit(sc) {
    const env = this._env(); for (const s of sc.steps) if (s.tuid) { const t = this.talismans.find((x) => x.uid === s.tuid); if (t) this._feat(t).fires++; }
    // 점수와 부적 순서는 부적 소멸·파산 성장·판매 전의 값으로 남긴다. 누적은 기존의 양수 차이만 더한다.
    return this.talismans.map(t=>{
      const excluded=calcScore(this.pan,this.talismans.filter(x=>x!==t),env);
      const without=excluded.total;
      const feat=this._feat(t);
      feat.gain=Math.min(SAFE,feat.gain+Math.max(0,sc.total-without));
      // 같은 스톱이라도 한 장을 뺄 때 바뀌는 항이 서로 다르다. 승부첩은 이후의 부적 상태를 참조하지 않는다.
      return {uid:t.uid,id:t.id,ed:t.ed||null,without,gain:feat.gain,
        withoutBase:excluded.base,withoutMult:excluded.mult,withoutFinal:excluded.final,
        ...(excluded.capped?{withoutCapped:true}:{}),...(t.asleep?{asleep:true}:{})};
    });
  }

  /** 뜯기거나 놓친 일을 남긴다. 큰 것부터 열둘만 */
  _lost({ type, lost, ...o }) {
    this.stats.losses.push({ type, round: this.round, loop: this.loop, lost, go: this.pan.go, ...o });
    if (this.stats.losses.length > 12) this.stats.losses = this.stats.losses.sort((a, b) => b.lost - a.lost).slice(0, 12);
  }

  _nagari(ev, why = '') {
    this.pan.phase = 'ended'; const sc=this.score(); this._best(sc);
    if (why === 'gobak' && this.pan.stopSum > 0) this._lost({ type: 'gobak', lost: this.pan.stopSum, pibak: false, dokbak: false, name: '고박', score: 0, stopSum: 0 }); // 멈췄으면 받았을 냥을 놓쳤다
    const next = Math.min(CFG.nagariMax, 2 * (this.pan.dbl || 1)); // 아무도 못 난 판 다음은 두 배다
    this.pan.result = { type: 'nagari', why, gaepyeong: 0, next, myScore:sc.total };
    ev.push({ t: 'nagari', why, gaepyeong: 0, next });
    this._afterPan(ev);
  }

  _bonusLocked(t) { return !!t.bonus && (this.novice || (t.bonus==='pile' && !this.bonusDeck.length)); }
  // 승리 판정 한 번에 한 종류. 다음 판의 화투 난수와 분리하며 미리보기에서는 지급하지 않는다.
  _winTalisman() {
    const result=this.pan?.result;
    if(this._quick||this._imagined||result?.type!=='stop'||result.gobak||result.winTalisman||!this.victoryPool?.length)return;
    const usable=this.victoryPool.filter(id=>!this._bonusLocked(TALISMAN_BY_ID[id]));
    const pick=new Rng(hashSeed([this.seed,this.stats.pans,this.loop,this.round,this.overtime,'승리 부적'].join('/')));
    const id=pick.pick(usable.length?usable:this.victoryPool);
    this.victoryPool=this.victoryPool.filter(k=>k!==id);
    this.winsFromPlay=[...this.winsFromPlay,id];
    result.winTalisman=id;
    if(!this._bonusLocked(TALISMAN_BY_ID[id]))this.locked=this.locked.filter(k=>k!==id);
  }
  _afterPan(ev) {
    closeHand(this, ev.find(e => e.t === 'stop'));
    this._grantBok();
    for (const t of this.talismans) {
      if (t.ed !== 'pichil') continue;
      if (this.bok != null) {
        const paidBok = Math.min(this.bok, 2);
        if (paidBok > 0) this.bok -= paidBok;
        const short = 2 - paidBok;
        if (short > 0 && this.nyang > 0) {
          const nyCost = Math.max(1, Math.floor(this.nyang * 0.025 * short));
          this.nyang -= nyCost;
          ev.push({ t: 'altarCost', uid: t.uid, id: t.id, ed: 'pichil', kind: paidBok > 0 ? 'mixed' : 'nyang', amount: paidBok > 0 ? paidBok : nyCost, nyangAmount: nyCost });
        } else if (paidBok > 0) {
          ev.push({ t: 'altarCost', uid: t.uid, id: t.id, ed: 'pichil', kind: 'bok', amount: paidBok });
        }
      } else if (this.nyang > 0) {
        const cost = Math.max(1, Math.floor(this.nyang * 0.05));
        this.nyang -= cost;
        ev.push({ t: 'altarCost', uid: t.uid, id: t.id, ed: 'pichil', kind: 'nyang', amount: cost });
      }
    }
    { const r = this.pan.result || {}; this.last = { stop: 'won', nagari: 'draw', lotto: 'sold', ghostStop: 'lost' }[r.type] || 'lost'; this.dbl = r.type === 'nagari' ? r.next : 1; } // 다음 판의 자리와 두 배
    this._winTalisman();
    if (this.pan.result && this.pan.result.type !== 'lotto') this.lastPan = panCopy(this.pan);
    for (const t of this.talismans) delete t.asleep; // 판이 끝나면 홀린 부적도 깬다
    this._sync();
    if (this.cnt('coinstring') && this.nyang > 0) { // 이자
      this._fire(ev, 'coinstring', 'nyang'); this._gain(ev, this._stringIncome(), undefined, 'coinstring');
    }
    for (let k = 0; k < this.cnt('ghostlotto'); k++) { // 귀신 복권
      const x = this.rng.next(), p = TV.ghostlotto.p; const rank = x < p[0] ? 1 : x < p[0] + p[1] ? 2 : x < p[0] + p[1] + p[2] ? 3 : 0;
      this._fire(ev, 'ghostlotto', 'nyang', rank ? `귀신 복권 ${rank}등` : '귀신 복권 꽝'); if (rank) this._gain(ev, this._money(TV.ghostlotto.ny[rank - 1]), '귀신 복권', 'ghostlotto');
    }
    if (this.owns('soulbond') && this.nyang > 0) { const n = this._bondCost(); this.nyang -= n; this._fire(ev, 'soulbond', 'curse'); ev.push({ t: 'pay', amount: n, label: '혼 계약서', src: 'soulbond' }); }
    for (const t of this.talismans.filter((x) => x.id === 'millstone')) { // 삼도천 맷돌: 바로 오른쪽 부적을 갈아 먹는다
      const k = this.talismans.indexOf(t), f = k < 0 ? null : millFood(this.talismans, k); if (!f) continue;
      this._gone(ev, f, 'eaten', t.uid); t.n = (t.n || 0) + Math.floor(TALISMAN_BY_ID[f.id].price / TV.millstone.per); this._feat(t).fires++; ev.push({ t: 'talisman', uid: t.uid, id: 'millstone', label: TALISMAN_BY_ID.millstone.name, fx: 'grow' });
    }
    for (const t of this.talismans.filter((x) => x.id === 'persimmon')) { t.n = (t.n || 0) + 1; if (TV.persimmon.plus - TV.persimmon.step * t.n <= 0) this._gone(ev, t, 'spoiled'); }
    for (const t of this.talismans.slice()) {
      if (t.ed !== 'geum') continue;
      t.left = (Number.isInteger(t.left) ? t.left : 3) - 1;
      if (t.left <= 0) this._gone(ev, t, 'broken', 'geum');
    }
    if (this.taboo?.fx?.fragilePans > 0) {
      const maxAge = this.taboo.fx.fragilePans;
      for (const t of this.talismans.slice()) {
        if (!this.talismans.includes(t)) continue;
        t.age = (t.age || 0) + 1;
        if (t.age >= maxAge) this._gone(ev, t, 'broken');
      }
    }
    let gift = null; // 결승 전에 다 쓸어버린 상: 전설 부적 셋 가운데 하나
    // B안 승인: 저승길 5단계(무간왕) 격파(또는 10판 누적 목표 조기 달성) 직후 최종 진 결승(진 염라대왕)으로 자동 연결!
    if (this.stake === 5 && this.mode === 'normal' && !this.trueYeomraMode && ((this.isFinal && this.aliveCount === 0) || (this.trial && this.finalGoal?.won))) {
      if (this.trial && this.finalGoal?.pansLeft > 0) this.stats.earlyClear = this.finalGoal.pansLeft;
      this._enterTrueYeomraPhase1(ev);
      return;
    }
    if (this.isTrueYeomra && !this.trueYeomraP2) {
      if (this.pan.result?.type === 'stop') { this._enterTrueYeomraP2(ev); return; }
      this._gameOver(false, '진(眞) 염라대왕에게 꺾였다', ev, { type: 'yeomra' });
      return;
    }
    if (this.trueYeomraP2?.stage === 'fall' && this.pan.result?.type === 'stop') { this._trueYeomraFinale(ev); return; }
    if (this.isYeomra1 && !this.yeomraP2 && this.pan.result?.type === 'stop') { this._enterYeomraP2(ev); return; }
    if (!(this.trueYeomraMode && !this.trueYeomraP2) && ((this.isFinal && this.aliveCount === 0) || (this.trial && this.finalGoal?.won))) {
      if (this.trial && this.finalGoal?.pansLeft > 0) this.stats.earlyClear = this.finalGoal.pansLeft;
      this._victory(ev); return;
    }
    if (!this.isFinal && !this.alive.some((g) => g.bossRound !== CFG.finalRound)) { // 결승 전에 다 쓸어버렸다: 염라가 곧바로 내려온다. 굿당을 거쳐 다음 판이 결승이다
      const round = this.round; gift = this._yeomraGift();
      if (!gift.length && this.taboo?.fx?.fallbackGiftBok && this.bok != null) this.bok = Math.min(SAFE, this.bok + this.taboo.fx.fallbackGiftBok);
      if (this.hunt || round < CFG.sweepSkip) { this.stats.sweeps++; ev.push({ t: 'sweep', round, gift }); } // 아직 초저녁이다: 상만 받고, 다음 라운드에 원귀가 돌아온다
      else { this._yeomra(); this.stats.early = round; this.round = CFG.finalRound - 1; ev.push({ t: 'yeomra', early: true, round, gift }); }
    } else if (this.isFinal) {
      // 결승: 남은 백귀를 전부 파산시킬 때까지 연장전. 마지막 연장까지 못 끝내면 날이 샌다
      const otMax = this.overtimeMax;
      if (this.overtime >= otMax && !this.pan.revived) { this._gameOver(false, '첫닭이 울 때까지 결판을 내지 못했다', ev, { type: 'dawn' }); return; }
      if (this.overtime < otMax) this.overtime++; // 마지막 연장에서 되살아났으면 그 연장을 다시 친다
      ev.push({ t: 'overtime', n: this.overtime, alive: this.aliveCount, left: otMax - this.overtime });
    } else {
      // 컷오프: 정원 초과분은 가장 가난한 순서대로 탈락
      const out = this._overQuota();
      let pot = 0; for (const g of out) pot += Math.floor(g.nyang * CFG.potShare);
      this._fall(ev, out, 'talrak', '정원 밖');
      const rest = this.alive; if (pot > 0 && rest.length) { const share = Math.floor(pot / rest.length / 10) * 10; for (const g of rest) g.nyang += share; settlePot(this,out,rest,share,CFG.potShare); }
    }

    const auraFx = auraEffects(this.ghostAura);
    if (this.activeGate?.fx?.bustMerit && this.pan?.result?.type === 'stop' && (this.pan.result.bankrupt || 0) > 0) {
      this.stats.over = (this.stats.over || 0) + Math.min(40, this.pan.result.bankrupt * this.activeGate.fx.bustMerit);
    }
    const basePerk = this.pan.result && this.pan.result.spill && !this.isFinal ? { reroll: this.pan.result.spill.reroll, edition: this.pan.result.spill.edition } : null; // 넘친 점수의 상은 이번 굿당에서만
    const extraReroll = (this.pact?.fx?.freeRerollPerShop || 0) + (this._nextGateReroll || 0) + (auraFx.freeReroll || 0);
    this.perk = (basePerk || extraReroll > 0) ? { reroll: (basePerk?.reroll || 0) + extraReroll, edition: basePerk?.edition || 0 } : null;
    const gateForceRare = !!(this._nextGateRare || auraFx.forceRare);
    this._nextGateReroll = 0;
    this._nextGateRare = false;
    this.activeGate = null;
    this.rerolls = 0;
    this.shopPity = 0;
    this.bought = 0; this.paidN = 0; this._makeShop(undefined, gateForceRare); if (!(gift && gift.length) && this.pan.result && this.pan.result.gift) this.shop.jar = { id: 'jar_lotto', free: true, paid: 0, choices: this.pan.result.gift };
    if (gift && gift.length) this.shop.jar = { id: 'jar_yeomra', free: true, paid: 0, choices: gift };
    ev.push({ t: 'panEnd', result: this.pan.result, alive: this.aliveCount, nyang: this.nyang });
  }
  _yeomraGift() {
    const pool = TALISMANS.filter((x) => x.rarity === 3 && !this.owns(x.id) && !this.locked.includes(x.id))
      .map((x) => ({ x, k: -Math.log(1 - this.rng.next() * 0.999999) / (x.soloChain ? 0.15 : 1) }))
      .sort((a, b) => a.k - b.k).map((o) => o.x);
    return pool.slice(0, 3).map((x) => ({ kind: 'talisman', id: x.id, ed: null, price: 0, sold: false }));
  }

  /** 염라를 제 판돈 그대로 판에 앉힌다 */
  _yeomra() {
    const g = this.ghosts.find((x) => x.bossRound === CFG.finalRound); if (!g) return;
    g.state = 'alive'; g.nyang = Math.min(SAFE, Math.round(this._bossWallet(CFG.finalRound) * (this.loop ? this.scale * (1 + this.loop) : 1)));
    g.pi = 0; g.gwang = 0; g.score = 0; g.warn = 0; g.go = 0; g.goAt = 0; g.stun = 0; g.plan = null; g.sets = []; g.took = []; g.cg = g.cr = g.cy = g.ct = g.cs = g.cp = 0; g.fell = g.fellRound = g.fellNyang = 0;
  }

  /** 1차 염라대왕 2페이즈 진입: 백귀 전원 퇴장 → 1대1 불타는 화투판 새로 세팅 → 5고 필수 + 매 턴 살(손패 절반 소각) */
  _enterYeomraP2(ev) {
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound) || this.ghosts[4];
    const blownIds = [];
    for (const g of this.ghosts) {
      if (g === yeomra) continue;
      blownIds.push(g.i);
      if (g.state === 'alive') { g.state = 'ko'; g.nyang = 0; g.warn = 0; g.plan = null; }
    }
    Object.assign(yeomra, {
      state: 'alive',
      nyang: Math.min(SAFE, Math.max(yeomra.nyang || 0, Math.round(this._bossWallet(CFG.finalRound) * 12))),
      pi: 180, gwang: 0, score: 0, warn: 0, go: 0, goAt: 0, stun: 0,
      plan: null, sets: [], took: [], cg: 0, cr: 0, cy: 0, ct: 0, cs: 0, cp: 0, fell: 0, fellRound: 0, fellNyang: 0,
    });
    const deck = this._buildDeck();
    const total = deck.length;
    const months = this.rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !this.banished.includes(m)));
    const pullMonth = (m) => {
      const at = deck.findLastIndex((id) => cardDef(id).month === m);
      return at >= 0 ? this._inst(deck.splice(at, 1)[0]) : null;
    };
    const floor = [];
    for (const m of months.slice(0, 8)) { const c = pullMonth(m); if (c) floor.push(c); }
    const hand = [];
    while (hand.length < 8 && deck.length > 18) {
      const id = deck.pop();
      if (cardDef(id).month) hand.push(this._inst(id));
    }
    hand.sort(byMonth);
    const yeomraHand = [];
    while (yeomraHand.length < 8 && deck.length > 10) {
      const id = deck.pop();
      if (cardDef(id).month) yeomraHand.push(this._inst(id));
    }
    this.yeomraP2 = {
      stage: 'sal', turns: 0, burned: 0,
      yeomraHand,
      yeomraCap: { gwang: [], yeol: [], tti: [], pi: [] },
      yeomraScore: 0,
    };
    if (this.pan?.trace) this._closedPan = this.pan;
    const pan = this.pan = {
      deck, total, hand, floor, cap: { gwang: [], yeol: [], tti: [], pi: [] }, stolenPi: 0,
      go: 0, shakes: 0, shook: 0, bombs: 0, tricks: 0, jjok: 0, owed: false, turn: 0, lastGoScore: 0, steals: 0, maxSteal: 0,
      phase: 'play', result: null, enrage: 1, shakeMonths: [], dbl: 1, tong: 0, ppuks: 0, lend: null,
      per: 1, robbed: 0, fallen: 0, rivals: [yeomra.i], aimMode: null, luckyMonth: 0, luck: 0, lean: 0, broke: 0,
      hush: false, quake: 0, bribed: 0, doll: 0, reborn: 0, foxNext: false, fuses: [], piX: 1, wine: 0, yut: 0,
      firstBonus: { fixed: 0, lent: 0, public: 0 }, bonus: [], bonusUsed: [], chain: 0, chainTop: 0, nextPi: 1,
      bPlus: 0, bX: 1, laid: [], drawnT: 0, steal0: 0, wake: [], bOnce: {}, lastBonus: null, bonusT: 0,
      seat: 1, canLotto: false,
    };
    this._sync();
    this._fillRivals(ev);
    ev.push({ t: 'yeomraP2Enter', boss: this.boss, yeomraIdx: yeomra.i, blownIds, hand: pan.hand.slice(), floor: pan.floor.slice(), deck: pan.deck.length, yeomraHandCount: yeomraHand.length, yeomraCap: this.yeomraP2.yeomraCap, yeomraScore: 0 });
  }

  /** 바닥에 분열 폭탄 대상(1장짜리 달)을 최소 4종 유지한다 */
  _ensureSplitTargets() {
    const pan = this.pan; if (!pan) return;
    if (this.bojagiTargets().length >= 4) return;
    const cnt = {};
    for (const f of pan.floor) if (f.month) cnt[f.month] = (cnt[f.month] || 0) + 1;
    const avail = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !cnt[m] && !this.banished.includes(m));
    for (const m of avail) {
      if (this.bojagiTargets().length >= 5) break;
      const at = pan.deck.findLastIndex((id) => cardDef(id).month === m);
      if (at >= 0) pan.floor.push(this._inst(pan.deck.splice(at, 1)[0]));
    }
  }

  /** 삼신할매 구원 이후 강제 연쇄·강제 보너스 덱 세팅: 매 수 폭발적 보너스 연쇄를 보장한다 */
  _rigHalmaeChain() {
    const pan = this.pan; if (!pan || this.yeomraP2?.stage !== 'halmae') return;
    if (!Array.isArray(pan.bonus)) pan.bonus = [];
    while (pan.bonus.length < 6) {
      pan.bonus.push(['h_bojagi', 'h_buchae', 'h_binyeo'][pan.bonus.length % 3]);
    }
    // 덱 맨 위에 바닥과 짝이 맞는 패 + 공용 보너스 2장을 올려 강제 연쇄 & 강제 보너스 수급 발동!
    const floorMonths = new Set(pan.floor.map((f) => f.month).filter(Boolean));
    const matchIdx = pan.deck.findLastIndex((id) => floorMonths.has(cardDef(id).month));
    if (matchIdx >= 0) pan.deck.push(pan.deck.splice(matchIdx, 1)[0]);
    if (pan.deck[pan.deck.length - 1] !== PUBLIC_BONUS.id) {
      pan.deck.push(PUBLIC_BONUS.id, PUBLIC_BONUS.id);
    }
  }

  /** 삼신할매 구원 이후 손패/바닥 보정: 절대 막히지 않고 강제 연쇄로 2고까지 시원하게 치고 올라간다 */
  _ensureHalmaePlayable(ev) {
    const pan = this.pan; if (!pan || this.yeomraP2?.stage !== 'halmae') return;
    this._ensureSplitTargets();
    this._rigHalmaeChain();
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    if (yeomra && yeomra.pi < 60) yeomra.pi = 120;
    if (!pan.hand.length && pan.go < 5) {
      const ids = ['h_bojagi', 'h_buchae', 'h_binyeo'];
      const got = ids.map((id) => this._inst(id));
      pan.hand.push(...got);
      ev.push({ t: 'draw', id: 'halmae', uids: got.map((c) => c.uid), cards: got, hand: pan.hand.slice() });
    }
  }

  /** 2페이즈 전반 0장 도달 → 삼신할매 난입 구원 & 튜토리얼 분열 보너스패 8장 + 강제 연쇄/보너스 덱 세팅 */
  _triggerHalmaeRescue(ev) {
    const pan = this.pan;
    this.yeomraP2.stage = 'halmae';
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    if (yeomra && yeomra.pi < 120) yeomra.pi = 180;
    this._ensureSplitTargets();
    const ids = ['h_bojagi', 'h_buchae', 'h_binyeo', 'h_bojagi', 'h_buchae', 'h_binyeo', 'h_bojagi', 'h_buchae'];
    pan.hand = ids.map((id) => this._inst(id));
    this._rigHalmaeChain();
    pan.phase = 'play';
    pan.owed = false;
    ev.push({ t: 'halmaeRescue', boss: this.boss, hand: pan.hand.slice(), floor: pan.floor.slice() });
  }

  /** 2페이즈 5고 도달 순간: 최종 주술 업화 격파 → 1차 엔딩 */
  _yeomraFinale(ev) {
    const pan = this.pan;
    pan.lastGoScore = this.score().own;
    pan.go = 5;
    if (pan.go > this.stats.bestGo) this.stats.bestGo = pan.go;
    this.yeomraP2.stage = 'shatter';
    this.yeomraP2.auto = false;
    const sc = this.score();
    this._best(sc);
    if (sc.total > this.stats.tookScore) { this.stats.tookScore = sc.total; this.stats.tookGo = pan.go; }
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    const sum = yeomra ? Math.max(yeomra.nyang || 0, Math.round(sc.total * this.rate)) : Math.round(sc.total * this.rate);
    if (yeomra && yeomra.state === 'alive') {
      yeomra.nyang = 0; yeomra.state = 'pasan'; this._bankrupt(yeomra);
      this._fell([yeomra]);
    }
    this.nyang = Math.min(SAFE, this.nyang + sum);
    this.stats.earned = Math.min(SAFE, this.stats.earned + sum);
    this.stats.vault = (this.stats.vault || 0) + sum / this.scale / Math.pow(1 + this.loop, 2);
    const credits = this._credit(sc);
    pan.phase = 'ended';
    pan.result = { type: 'stop', auto: true, gobak: false, score: sc, ...(credits.length ? { credits } : {}), sum, bonus: 0, bankrupt: 1, pibakN: 0, gwangbakN: 0, goBakN: 0, axeN: 0, censusN: 0, over: null, spill: null, half: 0, yeomraFinale: true };
    this._winTalisman();
    ev.push({ t: 'go', go: 5, free: 3, score: sc, threat: null, yeomraFinale: true });
    ev.push({ t: 'yeomraShatter', boss: this.boss, score: sc, sum });
    this._victory(ev);
  }

  /** B안: 저승길 5단계 무간왕 제패 직후 최종 진 결승(진 염라대왕 1페이즈) 진입 */
  _enterTrueYeomraPhase1(ev) {
    this.trueYeomraMode = true;
    this.trueYeomraFromStake5 = true;
    this.round = CFG.finalRound;
    this.overtime = 0;
    this.shop = null;
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound) || this.ghosts[4];
    if (yeomra) {
      const yBoss = BOSS_BY_ID.yeomra;
      yeomra.bossId = 'yeomra';
      yeomra.name = '진(眞) 염라대왕';
      if (yBoss?.portrait) yeomra.portrait = yBoss.portrait;
      if (yBoss?.name) yeomra.kind = yBoss.name;
      yeomra.state = 'alive';
      yeomra.fell = yeomra.fellRound = yeomra.fellNyang = 0;
      yeomra.nyang = Math.min(SAFE, Math.max(yeomra.nyang || 0, Math.round(this._bossWallet(CFG.finalRound) * 50)));
    }
    if (this.pan?.trace) this._closedPan = this.pan;
    const dealEv = this.startRound({ trueYeomraDirect: true });
    ev.push({ t: 'trueYeomraIntro', boss: BOSS_BY_ID.yeomra || this.boss, fromStake5: true });
    ev.push(...dealEv);
  }

  /** 진 염라 3연전(1·2·3차전) 공통 새 화투판 세팅: 매 단계마다 새 덱·손패 10장·바닥 8장 + 단계 고유 기믹 초기 배치 */
  _dealTrueRealmPan(yeomra, realm = 1) {
    const deck = this._buildDeck();
    const total = deck.length;
    const months = this.rng.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((m) => !this.banished.includes(m)));
    const pullMonth = (m) => {
      const at = deck.findLastIndex((id) => cardDef(id).month === m);
      return at >= 0 ? this._inst(deck.splice(at, 1)[0]) : null;
    };
    const floor = [];
    for (const m of months.slice(0, 8)) { const c = pullMonth(m); if (c) floor.push(c); }
    const hand = [];
    for (const m of months.slice(0, 6)) { const c = pullMonth(m); if (c) hand.push(c); }
    while (hand.length < 10 && deck.length > 10) {
      const id = deck.pop();
      if (cardDef(id).month) hand.push(this._inst(id));
    }
    hand.sort(byMonth);
    for (let k = 0; k < 6; k++) deck.splice(Math.max(0, deck.length - 1 - k * 2), 0, PUBLIC_BONUS.id);
    const initChains = floor.slice(0, 2).map((c) => c.uid);
    this.trueYeomraP2.chainedFloor = initChains;
    this.trueYeomraP2.hellfireHand = (realm >= 3 && hand.length > 2) ? { uid: hand[Math.floor(hand.length / 2)].uid, fuse: 2 } : null;
    if (this.pan?.trace) this._closedPan = this.pan;
    this.pan = {
      deck, total, hand, floor, cap: { gwang: [], yeol: [], tti: [], pi: [] }, stolenPi: 0,
      go: 0, shakes: 0, shook: 0, bombs: 0, tricks: 0, jjok: 0, owed: false, turn: 0, lastGoScore: 0, steals: 0, maxSteal: 0,
      phase: 'play', result: null, enrage: 1.5, shakeMonths: [], dbl: 1, tong: 0, ppuks: 0, lend: null,
      per: 2, robbed: 0, fallen: 0, rivals: [yeomra.i], aimMode: null, luckyMonth: 0, luck: 0, lean: 0, broke: 0,
      hush: false, quake: 0, bribed: 0, doll: 0, reborn: 0, foxNext: false, fuses: [], piX: 1, wine: 0, yut: 0,
      firstBonus: { fixed: 0, lent: 0, public: 0 }, bonus: ['h_bojagi', 'h_buchae', 'h_binyeo'], bonusUsed: [], chain: 0, chainTop: 0, nextPi: 1,
      bPlus: 0, bX: 1, laid: [], drawnT: 0, steal0: 0, wake: [], bOnce: {}, lastBonus: null, bonusT: 0,
      seat: 1, canLotto: false,
    };
    this._sync();
    return initChains;
  }

  /** 2차 진(眞) 염라대왕 2페이즈 진입 (히든보스도 동일 무대 + 메탈 BGM만 분기 · 총 전투 1분~1분 30초 초밀도 단일 HP 100 결전!) */
  _enterTrueYeomraP2(ev, { hidden = false } = {}) {
    const isHidden = !!(hidden || this._hiddenBossFlag);
    if (isHidden) this._hiddenBossFlag = true;
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound) || this.ghosts[4];
    const blownIds = [];
    for (const g of this.ghosts) {
      if (g === yeomra) continue;
      blownIds.push(g.i);
      if (g.state === 'alive') { g.state = 'ko'; g.nyang = 0; g.warn = 0; g.plan = null; }
    }
    Object.assign(yeomra, {
      state: 'alive',
      nyang: Math.min(SAFE, Math.max(yeomra.nyang || 0, Math.round(this._bossWallet(CFG.finalRound) * 40))),
      pi: 240, gwang: 0, score: 0, warn: 0, go: 0, goAt: 0, stun: 0,
      plan: null, sets: [], took: [], cg: 0, cr: 0, cy: 0, ct: 0, cs: 0, cp: 0, fell: 0, fellRound: 0, fellNyang: 0,
    });
    const maxHp = this._trueBossMaxHp();
    this.trueYeomraP2 = {
      stage: 'fall',
      hidden: isHidden,
      turns: 0, clashes: 0, stolenByBoss: 0,
      speed: 1.0, limitSec: 3.0,
      bossHp: maxHp, bossMaxHp: maxHp,
      intense: false,
      chainedFloor: [], nextMilestone: 7, parried: 0,
      yeomraHand: [],
      yeomraCap: { gwang: [], yeol: [], tti: [], pi: [] },
      yeomraScore: 0,
    };
    const initChains = this._dealTrueRealmPan(yeomra, 1);
    while (this.trueYeomraP2.yeomraHand.length < 8 && this.pan.deck.length > 10) {
      const id = this.pan.deck.pop();
      if (cardDef(id).month) this.trueYeomraP2.yeomraHand.push(this._inst(id));
    }
    this._fillRivals(ev);
    ev.push({
      t: 'trueYeomraEnter',
      boss: this.boss,
      hidden: isHidden,
      yeomraIdx: yeomra.i,
      blownIds,
      hand: this.pan.hand.slice(),
      floor: this.pan.floor.slice(),
      deck: this.pan.deck.length,
      limitSec: 3.0,
      chainedFloor: initChains,
      bossHp: maxHp,
      bossMaxHp: maxHp,
      yeomraHandCount: this.trueYeomraP2.yeomraHand.length,
      yeomraCap: this.trueYeomraP2.yeomraCap,
      yeomraScore: 0,
    });
  }

  /** 진 염라대왕 별도 체력 책정 (덱 부적·배수 스케일에 맞춰 8~14턴 1분~1분 30초 호흡) */
  _trueBossMaxHp() {
    const tCount = (this.talismans || []).length;
    const est = 1 + tCount * 0.7 + (this.stake || 0) * 0.35;
    return Math.min(50000, Math.max(300, Math.round((est * 180) / 50) * 50));
  }

  /** 1:1 염라대왕 획득패 분류 및 점수 계산 */
  _yeomraCapCard(cap, c) {
    if (!c) return;
    const t = c.type || c.kind || cardDef(c.id)?.type;
    if (t === 'gwang') cap.gwang.push(c);
    else if (t === 'yeol') cap.yeol.push(c);
    else if (t === 'tti') cap.tti.push(c);
    else cap.pi.push(c);
  }
  _yeomraScoreOf(cap) {
    if (!cap) return 0;
    let sc = 0;
    const g = cap.gwang.length, hasBi = cap.gwang.some((c) => c.month === 12);
    if (g >= 5) sc += 15; else if (g === 4) sc += 4; else if (g === 3) sc += hasBi ? 2 : 3;
    if (cap.yeol.length >= 5) sc += cap.yeol.length - 4;
    const birds = cap.yeol.filter((c) => c.bird || cardDef(c.id)?.bird).length;
    if (birds >= 3) sc += 5 * Math.floor(birds / 3);
    if (cap.tti.length >= 5) sc += cap.tti.length - 4;
    const rib = (c) => c.ribbon || c.sub || cardDef(c.id)?.ribbon;
    const tSet = (sub) => cap.tti.filter((c) => rib(c) === sub).length >= 3 ? 3 : 0;
    sc += tSet('hong') + tSet('cheong') + tSet('cho');
    const piN = cap.pi.reduce((a, c) => a + (c.piValue ?? c.piVal ?? cardDef(c.id)?.piValue ?? 1), 0);
    if (piN >= 10) sc += piN - 9;
    return sc;
  }

  /** 1:1 염라대왕 실제 자기 차례: 염라 손패 1장 바닥 투하 → 매칭 획득 → 덱 1장 뒤집기 → 염라 획득패 적재 */
  _yeomraPlayTurn(ev, st) {
    const pan = this.pan;
    if (!pan || !st) return;
    if (!Array.isArray(st.yeomraHand)) st.yeomraHand = [];
    if (!st.yeomraCap) st.yeomraCap = { gwang: [], yeol: [], tti: [], pi: [] };
    if (st.yeomraHand.length === 0 && pan.deck.length > 6) {
      while (st.yeomraHand.length < 6 && pan.deck.length > 6) {
        const id = pan.deck.pop();
        if (cardDef(id).month) st.yeomraHand.push(this._inst(id));
      }
    }
    if (!st.yeomraHand.length) return;
    const protectedUids = new Set(this.trueYeomraP2?.chainedFloor || []);
    const floorSafe = pan.floor.filter((f) => f.month && !protectedUids.has(f.uid));
    const safeMonths = new Set(floorSafe.map((f) => f.month));
    let pickIdx = st.yeomraHand.findIndex((c) => c.month && safeMonths.has(c.month));
    if (pickIdx < 0) pickIdx = 0;
    const card = st.yeomraHand.splice(pickIdx, 1)[0];
    const captured = [];
    let matched = null;
    const fi = pan.floor.findIndex((f) => f.month === card.month && !protectedUids.has(f.uid));
    if (fi >= 0) {
      matched = pan.floor.splice(fi, 1)[0];
      this._yeomraCapCard(st.yeomraCap, card);
      this._yeomraCapCard(st.yeomraCap, matched);
      captured.push(card, matched);
    } else {
      pan.floor.push(card);
    }
    // 덱에서 1장 뒤집기 (진짜 1:1 고스톱 차례)
    let flip = null, flipMatched = null;
    if (pan.deck.length > 6) {
      const fIdx = pan.deck.findLastIndex((id) => cardDef(id).month);
      if (fIdx >= 0) {
        flip = this._inst(pan.deck.splice(fIdx, 1)[0]);
        const ffi = pan.floor.findIndex((f) => f.month === flip.month && !protectedUids.has(f.uid));
        if (ffi >= 0) {
          flipMatched = pan.floor.splice(ffi, 1)[0];
          this._yeomraCapCard(st.yeomraCap, flip);
          this._yeomraCapCard(st.yeomraCap, flipMatched);
          captured.push(flip, flipMatched);
        } else {
          pan.floor.push(flip);
        }
      }
    }
    // 바닥이 너무 비지 않게 최소 5장 보충
    while (pan.floor.length < 5 && pan.deck.length > 6) {
      const idx = pan.deck.findLastIndex((id) => cardDef(id).month);
      if (idx < 0) break;
      pan.floor.push(this._inst(pan.deck.splice(idx, 1)[0]));
    }
    st.yeomraScore = this._yeomraScoreOf(st.yeomraCap);
    ev.push({
      t: 'yeomraPlay',
      card,
      matched,
      flip,
      flipMatched,
      captured,
      handCount: st.yeomraHand.length,
      cap: {
        gwang: st.yeomraCap.gwang.slice(),
        yeol: st.yeomraCap.yeol.slice(),
        tti: st.yeomraCap.tti.slice(),
        pi: st.yeomraCap.pi.slice(),
      },
      score: st.yeomraScore,
      mode: this.trueYeomraP2 ? 'true' : 'p1',
    });
  }

  /** 진 염라 별도 체력 타격 (45% 심연 가속(2.5초+화투판 균열) · 0 격파) */
  _damageTrueBoss(ev, dmg) {
    const ty = this.trueYeomraP2;
    if (!ty || ty.stage !== 'fall') return;
    const maxHp = ty.bossMaxHp || 300;
    const prevHp = ty.bossHp ?? maxHp;
    const thresh = Math.round(maxHp * 0.45);
    const raw = prevHp - dmg;
    const hitIntense = !ty.intense && prevHp > thresh && raw <= thresh;
    ty.bossHp = hitIntense ? thresh : Math.max(0, raw);
    const hpRatio = ty.bossHp / maxHp;
    ty.speed = +(1.0 + (1 - hpRatio) * 1.15).toFixed(2);

    if (!this._quick && !this._imagined) {
      if (hitIntense) {
        ty.intense = true;
        ty.limitSec = 2.5;
        ty.speed = Math.max(ty.speed, 1.75);
        ev.push({
          t: 'trueYeomraRealm',
          intense: true,
          name: '심연 가속',
          sub: '한 수 2.5초 · 화투판이 갈라진다',
          bossHp: ty.bossHp,
          bossMaxHp: maxHp,
          hpPct: Math.round(hpRatio * 100),
        });
      } else if (ty.bossHp <= 0) {
        this._trueYeomraFinale(ev);
      }
    }
  }

  /** 진 염라 추락전: 그 턴에 나온 실제 연쇄 점수로 진 염라 체력에 직접 데미지 (+ 약점 바닥패 ×1.5 치명타) */
  _resolveTruePlayerImpact(ev, playedUid, capturedUids, preScoreTotal = 0) {
    const ty = this.trueYeomraP2, pan = this.pan;
    if (!ty || ty.stage !== 'fall' || !pan) return;
    const capSet = new Set(capturedUids || []);
    const brokenFloor = (ty.chainedFloor || []).filter((u) => capSet.has(u));
    if (brokenFloor.length) {
      ty.chainedFloor = ty.chainedFloor.filter((u) => !capSet.has(u));
    }
    const liveFloor = new Set(pan.floor.map((c) => c.uid));
    ty.chainedFloor = (ty.chainedFloor || []).filter((u) => liveFloor.has(u));

    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    const maxHp = ty.bossMaxHp || 300;
    const scNow = this.score();
    const scoreDelta = Math.max(0, Math.round((scNow.total || 0) - (preScoreTotal || 0)));
    const chainHits = ev.filter((x) => x.t === 'talisman' || x.t === 'bonus' || x.t === 'event').length;
    const capCount = (capturedUids || []).length;
    const mult = Math.max(1, scNow.mult || 1);

    // 그 턴의 연쇄 점수 = 이번 턴 판 점수 증가분 + 족보 완성 전 패 먹기·부적 연쇄 기본 타격
    let baseDmg = scoreDelta > 0
      ? scoreDelta + Math.round(chainHits * Math.max(4, mult * 2))
      : Math.max(8, Math.round(capCount * Math.max(5, Math.min(24, mult * 4)) + chainHits * 8));

    let bonusPi = 0;
    const crit = brokenFloor.length > 0;
    if (crit) {
      ty.parried = (ty.parried || 0) + brokenFloor.length;
      baseDmg = Math.round(baseDmg * 1.5) + 18 * brokenFloor.length;
      bonusPi = 4 * brokenFloor.length;
      pan.stolenPi += bonusPi;
      if (yeomra) yeomra.pi = Math.max(0, yeomra.pi - bonusPi);
    }

    const jokboBlast = scoreDelta >= 20 || (scNow.own >= (ty.nextMilestone || 7));
    if (scNow.own >= (ty.nextMilestone || 7)) {
      ty.nextMilestone = Math.max((ty.nextMilestone || 7) + 9, scNow.own + 7);
      baseDmg += Math.max(25, Math.round(scNow.own * Math.min(4, mult)));
    }

    const dmg = Math.max(6, Math.round(baseDmg));
    const prevHp = ty.bossHp ?? maxHp;
    const thresh = Math.round(maxHp * 0.45);
    const hitIntense = !ty.intense && prevHp > thresh && (prevHp - dmg) <= thresh;
    const nextHp = hitIntense ? thresh : Math.max(0, prevHp - dmg);
    const actualDmg = Math.max(1, prevHp - nextHp);
    const hpPct = Math.round((nextHp / maxHp) * 100);
    ev.push({
      t: 'trueYeomraHit',
      dmg: actualDmg,
      rawDmg: dmg,
      abyssGuard: hitIntense,
      scoreDelta,
      chainHits,
      crit,
      jokboBlast,
      stolenPi: bonusPi,
      bossHp: nextHp,
      bossMaxHp: maxHp,
      hpPct,
    });
    this._damageTrueBoss(ev, dmg);
  }

  /** 진 염라 추락전: 패가 마르지 않게 초고속 보충 유지 */
  _ensureTrueFallPlayable(ev) {
    const pan = this.pan; if (!pan || this.trueYeomraP2?.stage !== 'fall') return;
    if (pan.deck.length < 18) {
      const fresh = this._buildDeck();
      pan.deck.unshift(...fresh.slice(0, 48));
    }
    if (pan.floor.length < 6 && pan.deck.length > 4) {
      const idx = pan.deck.findLastIndex((id) => cardDef(id).month);
      if (idx >= 0) pan.floor.push(this._inst(pan.deck.splice(idx, 1)[0]));
    }
    if (pan.hand.length <= 3) {
      const got = [];
      const floorMonths = new Set(pan.floor.map((f) => f.month).filter(Boolean));
      for (let k = 0; k < 4 && pan.deck.length > 4; k++) {
        let idx = pan.deck.findLastIndex((id) => floorMonths.has(cardDef(id).month));
        if (idx < 0) idx = pan.deck.findLastIndex((id) => cardDef(id).month);
        if (idx < 0) break;
        got.push(this._inst(pan.deck.splice(idx, 1)[0]));
      }
      if (got.length) {
        pan.hand.push(...got);
        pan.hand.sort(byMonth);
        ev.push({ t: 'draw', id: 'true_fall', uids: got.map((c) => c.uid), cards: got, hand: pan.hand.slice() });
      }
    }
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    if (yeomra && yeomra.pi < 80) yeomra.pi = 160;
  }

  /** 진 염라 추락전: 매 턴 간결한 고속 반격 + 바닥 약점 패 2장 조용히 유지 (중간 컷신·구린 대사 0%!) */
  _trueYeomraCounter(ev) {
    const pan = this.pan, ty = this.trueYeomraP2;
    if (!pan || !ty || ty.stage !== 'fall') return;
    ty.turns = (ty.turns || 0) + 1;
    ty.clashes = (ty.clashes || 0) + 1;
    this._yeomraPlayTurn(ev, ty);

    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    const curPi = piCount(pan);
    const want = ty.intense ? 2 : 1;
    const maxSteal = Math.max(0, Math.min(want, Math.floor(curPi * 0.25)));
    let stolen = 0;
    if (maxSteal > 0) {
      stolen = this._dropPi(maxSteal);
      if (yeomra) yeomra.pi += stolen;
      ty.stolenByBoss = (ty.stolenByBoss || 0) + stolen;
    }
    const hits = ty.intense ? 3 : 2;
    this._ensureTrueFallPlayable(ev);
    this._refreshTrueTargets();
    ev.push({
      t: 'trueYeomraCombo',
      boss: this.boss,
      hits,
      stolenPi: stolen,
      pi: piCount(pan),
      yeomraPi: yeomra ? yeomra.pi : 0,
      turn: ty.turns,
      intense: !!ty.intense,
    });
  }

  /** 바닥 약점 표식 패 2장을 컷신 방해 없이 조용히 유지 */
  _refreshTrueTargets() {
    const pan = this.pan, ty = this.trueYeomraP2;
    if (!pan || !ty) return;
    const liveFloor = new Set(pan.floor.map((c) => c.uid));
    ty.chainedFloor = (ty.chainedFloor || []).filter((u) => liveFloor.has(u));
    if (ty.chainedFloor.length < 2) {
      const free = pan.floor.filter((c) => c.month && !ty.chainedFloor.includes(c.uid));
      for (const c of free.slice(0, 2 - ty.chainedFloor.length)) ty.chainedFloor.push(c.uid);
    }
  }

  /** 2차 진(眞) 염라대왕 심연 격파 피날레 */
  _trueYeomraFinale(ev) {
    const pan = this.pan, ty = this.trueYeomraP2;
    if (!ty || ty.stage === 'defeated') return;
    ty.stage = 'defeated';
    ty.bossHp = 0;
    const sc = this.score();
    this._best(sc);
    if (sc.total > this.stats.tookScore) { this.stats.tookScore = sc.total; this.stats.tookGo = pan.go; }
    const yeomra = this.ghosts.find((x) => x.bossRound === CFG.finalRound);
    const sum = yeomra ? Math.max(yeomra.nyang || 0, Math.round(sc.total * this.rate * 2)) : Math.round(sc.total * this.rate * 2);
    if (yeomra && yeomra.state === 'alive') {
      yeomra.nyang = 0; yeomra.state = 'pasan'; this._bankrupt(yeomra);
      this._fell([yeomra]);
    }
    this.nyang = Math.min(SAFE, this.nyang + sum);
    this.stats.earned = Math.min(SAFE, this.stats.earned + sum);
    this.stats.vault = (this.stats.vault || 0) + sum / this.scale / Math.pow(1 + this.loop, 2);
    const credits = this._credit(sc);
    pan.phase = 'ended';
    pan.result = { type: 'stop', auto: true, gobak: false, score: sc, ...(credits.length ? { credits } : {}), sum, bonus: 0, bankrupt: 1, pibakN: 0, gwangbakN: 0, goBakN: 0, axeN: 0, censusN: 0, over: null, spill: null, half: 0, trueYeomraFinale: true, hiddenBoss: !!ty.hidden };
    this._winTalisman();
    ev.push({ t: 'trueYeomraFinale', boss: this.boss, hidden: !!ty.hidden, score: sc, sum, clashes: ty.clashes || 0 });
    this._victory(ev);
  }

  _victory(ev) {
    if (this.mode === 'endless') {
      // 무한 백귀야행: 새 백귀 99명이 더 큰 판돈을 들고 몰려온다 (직전 회차 염라 2페이즈 잔존 상태 완전 초기화)
      this.loop++; this.round = 0; this.overtime = 0; this.last = null; this.dbl = 1;
      this.yeomraP2 = null; this.trueYeomraP2 = null; this.trueYeomraMode = false; this.trueYeomraFromStake5 = false;
      if (this.trial) { this.trial = newTrial(); this.trial.pan0 = this.stats.pans; }
      this.ghosts = this._makeGhosts();
      for (const g of this.ghosts) g.nyang = Math.min(SAFE, Math.round(g.nyang * this.scale * (1 + this.loop)));
      ev.push({ t: 'loop', loop: this.loop });
      this.rerolls = 0;
    this.shopPity = 0;
    this.halfGoalDone = false;
    this.nearGoalDone = false; this.bought = 0; this.paidN = 0; this._makeShop();
      ev.push({ t: 'panEnd', result: this.pan.result, alive: this.aliveCount, nyang: this.nyang });
      return;
    }
    this._gameOver(true, '백귀야행 제패', ev);
  }

  _gameOver(win, reason, ev, cause = null) {
    if (cause?.type === 'ghostStop') { closeHand(this); this._grantBok(); }
    this.over = { win, reason, round: this.round, loop: this.loop, cause };
    if (this.pan) this.pan.phase = 'ended';
    ev.push({ t: 'gameOver', win, reason });
  }

  /** 진 런이 적어도 남기는 냥. 이긴 런과 무한 모드, 아직 끝나지 않은 런에는 없다 */
  _vaultFloor() { const o = this.over; if (!o || o.win || this.loop) return 0; const id = BONUS.find((b) => b.rarity === 1).id; return Math.floor(bonusPrice(id, Math.min(this.ownedN || 0, BONUS.length - 1)) * (CFG.vaultFloor[Math.min(this.round, CFG.finalRound)] || 0) / 10) * 10; }
  /** 정산용 요약. vault = 이번 런이 시주함에 남긴 냥 (부적 해금 재화) */
  summary() {
    const out = this.ghosts.filter((g) => g.state !== 'alive').length;
    const quit = this.round <= 1 && !this.loop && !(this.over && this.over.win); // 첫 라운드를 넘기지 못했거나 엎고 나가면 공덕이 없다
    const earlyMult = 1 + 0.25 * (this.stats.earlyClear || 0);
    const merit = quit ? 0 : Math.round((this.round * 8 + this.loop * 80 + this.stats.bankrupt * 0.5 + (this.over && this.over.win ? 100 : 0)) * (1 + 0.4 * (this.stake || 0)) * earlyMult) + (this.stats.over || 0);
    const rank = this.over && this.over.win ? 1 : this.aliveCount + 1;
    const feat = (t) => { const x = this.feats[t.uid]; return { gain: x ? x.gain : 0, fires: x ? x.fires : 0 }; };
    const top = Object.values(this.feats).filter((x) => x && typeof x === 'object' && Number.isFinite(x.gain)).sort((a, b) => b.gain - a.gain)[0];
    return { win: !!(this.over && this.over.win), rank, out, merit, over: quit ? 0 : this.stats.over || 0, vault: Math.max(Math.floor((this.stats.vault || 0) * CFG.vaultRate / 10) * 10, this._vaultFloor()), nyang: this.nyang, round: this.round, loop: this.loop, stats: this.stats,
      talismans: this.talismans.map((t) => ({ id: t.id, ed: t.ed, n: t.n, ...feat(t) })), mvp: top && top.gain > 0 ? { ...top } : null, cause: (this.over && this.over.cause) || null, guardian: this.guardian, reason: this.over ? this.over.reason : '' };
  }

  // ── 굿당 상점 ──
  usesBok(it) { return this.bok != null && ['talisman','relic','jar','book'].includes(it?.kind); }
  balanceFor(it) { return this.usesBok(it) ? this.bok : this.nyang; }
  unitFor(it) { return this.usesBok(it) ? '복전' : '냥'; }
  static bokPrice(base,perma={}) {
    return Math.max(1,Math.round(base*CFG.priceBase*1.15*(1-0.05*(perma.p_shop||0))/1000));
  }
  static keptPrice(full) { return Math.max(1, Math.floor(full * CFG.heirloomRate)); }
  charmPrice(base) {
    const raw = this.bok==null ? this.priceOf(base) : Game.bokPrice(base,this.perma);
    const sx = this.pact?.fx?.shopPriceX;
    if (!sx || sx === 1) return raw;
    return this.bok == null ? Math.round((raw * sx) / 100) * 100 : Math.max(1, Math.round(raw * sx));
  }
  _grantBok() {
    const r=this.pan?.result;
    if (this.bok==null || this._quick || this._imagined || !r || r.bokAward || (this.practice && (r.type==='ghostStop'||r.type==='nagari'))) return;
    const x=this._gd.bokX || 1, lateHunt = !!(this.hunt && (this.handNo || 0) > 8), ocBok = this.pan?.oracle?.bok || 0;
    const extraWinBok = r.type === 'stop' ? ((this.pact?.fx?.winBokBonus || 0) + (this.activeGate?.fx?.winBokBonus || 0) + (auraEffects(this.ghostAura).winBokBonus || 0) + (this.taboo?.fx?.winBokBonus || 0)) : 0;
    const base=(lateHunt ? 2 : 3)*x, goBonus=(r.type==='stop' && (this.pan?.go || 0) >= 2) ? 1*x : 0, bonus=(r.type==='stop' ? ((lateHunt ? 1 : 2)*x + goBonus) : 0) + ocBok + extraWinBok;
    r.bokAward={base,bonus,total:base+bonus};
    this.bok=Math.min(SAFE,this.bok+r.bokAward.total);
  }
  priceOf(base) {
    const r = Math.min(Math.max(this.round, 1), CFG.finalRound);
    let p = base * CFG.priceBase * CFG.priceRound[r] * this.scale;
    p *= 1 - 0.05 * (this.perma.p_shop || 0);
    if (this.pact?.fx?.shopPriceX) p *= this.pact.fx.shopPriceX;
    return Math.round(p / 100) * 100;
  }
  rerollCost() {
    if (this.perk && this.perk.reroll > 0) return 0; // 넘친 점수로 얻은 공짜 다시 뽑기
    let c = CFG.rerollBase * Math.pow(CFG.rerollGrow, this.rerolls) * Math.pow(CFG.priceGrow, Math.min(Math.max(this.round, 1), CFG.finalRound) - 1) * this.scale;
    if (this.pact?.fx?.rerollCostX) c *= this.pact.fx.rerollCostX;
    return Math.round(c / 100) * 100;
  }
  nextRerollCost() {
    let c = CFG.rerollBase * Math.pow(CFG.rerollGrow, this.rerolls + 1) * Math.pow(CFG.priceGrow, Math.min(Math.max(this.round, 1), CFG.finalRound) - 1) * this.scale;
    if (this.pact?.fx?.rerollCostX) c *= this.pact.fx.rerollCostX;
    return Math.round(c / 100) * 100;
  }
  /** KEI §2-2: 아직 보유·잠금·고정되지 않은 희귀+(3등급 이상) 부적이 남아 있는가 */
  hasAvailableRare(excludeIds = null) {
    const ex = excludeIds ?? (this.shop?.items || []).filter((it) => it && it.pinned && !it.sold && (it.kind === 'talisman' || it.kind === 'relic')).map((it) => it.id);
    return TALISMANS.some((x) => x.rarity >= 3 && !this.owns(x.id) && !this.locked.includes(x.id) && !this.shopRest?.includes(x.id) && !ex.includes(x.id));
  }
  /** 진열할 부적을 뽑는다: 초반엔 일반 부적 위주, 단독 연쇄 부적(soloChain)은 극저확률로 등장하며 이미 붙인 부적과 같은 갈래·묶음은 인연이 끌린다 */
  _drawTalismans(n, forceRare = false, excludeIds = null) {
    const rng = this.rng; const r = Math.min(Math.max(this.round, 1), CFG.finalRound);
    const rareUp = !!(this.pact?.fx?.rareBoost || this._nextGateRare || auraEffects(this.ghostAura).rareBoost);
    const rw = [0, 8, 3.2, (0.55 + 0.35 * r) * (rareUp ? 1.85 : 1), (0.6 + 0.25 * r) * (rareUp ? 2.15 : 1)]; const own = {};
    const soloW = (x) => (x.soloChain ? (r <= 2 ? 0.06 : 0.14) : 1);
    for (const t of this.talismans) { const gr = TALISMAN_BY_ID[t.id].group; own[gr] = (own[gr] || 0) + 1; }
    const mix = (this.bonusDeck || []).length >= CFG.bonusMeet ? 1 : 0, heard = this.talismans.filter((t) => TALISMAN_BY_ID[t.id].bonus).length, kin = (x) => Math.max(own[x.group] || 0, x.bonus && mix ? heard + mix : 0); // 보너스를 듣는 부적 여섯도 한 갈래로 친다
    const setN = {}; for (const k of SET_KEYS) setN[k] = this._setAim(k) ? this.setCount(k) : 0; const setKin = (x) => (x.link?.set && setN[x.link.set] >= CFG.setLead ? Math.min(CFG.setCap, setN[x.link.set]) * CFG.setPull : 0);
    const jar = n === 3; let list = TALISMANS.filter((x) => !this.owns(x.id) && !this.locked.includes(x.id) && (jar || (!this.shopRest?.includes(x.id) && !(excludeIds && excludeIds.includes(x.id)))))
      .map((x) => ({ x, k: -Math.log(1 - rng.next() * 0.999999) / (rw[x.rarity] * soloW(x) * (jar ? 1 : shopWeight(this.frequencies?.[x.id])) * (1 + Math.min(CFG.kinCap, kin(x)) * CFG.kinPull + setKin(x))) })).sort((a, b) => a.k - b.k).map((o) => o.x);
    if (this.novice && !this.loop && (r === 1 || (jar && this.easyJar))) list = [...list.filter((x) => x.easy), ...list.filter((x) => !x.easy)]; // 난수는 그대로 쓰고 순서만 바꾼다
    if (jar) this.easyJar = false;
    if (r === 1 && !this.loop && n >= 3) { // 첫 굿당: 앞 석 장 가운데 두 장은 같은 갈래다. 어느 길로 갈지 바로 보인다
      const top = list.slice(0, 3), g = top.map((x) => x.group), i = g.findIndex((q) => own[q]), lead = i >= 0 ? g[i] : g[0];
      if (new Set(g).size === 3) { const k = list.findIndex((x, j) => j >= 3 && x.group === lead && !x.soloChain && (!this.novice || x.easy)), at = lead === g[2] ? 1 : 2; if (k >= 0) [list[at], list[k]] = [list[k], list[at]]; }
    }
    const lead = Object.keys(own).sort((a, b) => own[b] - own[a])[0]; // 가장 많이 모은 갈래는 앞 석 장에 반드시 한 장 보인다
    if (lead && n >= 3 && !list.slice(0, 3).some((x) => x.group === lead)) {
      let k = list.findIndex((x, j) => j >= 3 && x.group === lead && (r > 2 || !x.soloChain) && (!list[1].easy || !this.novice || x.easy));
      if (k < 0) k = list.findIndex((x, j) => j >= 3 && x.group === lead && (!list[1].easy || !this.novice || x.easy));
      if (k >= 0) [list[1], list[k]] = [list[k], list[1]];
    }
    if (mix && !heard && !jar && r === 2 && !this.loop && !this.rerolls && !forceRare && !list.slice(0, 3).some((x) => x.bonus)) { const k = list.findIndex((x) => x.bonus && x.rarity < 3 && !x.soloChain); if (k >= 3) [list[2], list[k]] = [list[k], list[2]]; }
    if (!jar) this._setLead(list, n, setN, lead);
    // Fresh QA #8 C1: 희귀+(rarity>=3) 보장은 모든 R1/lead/bonus/setLead 스왑 뒤에 배치해 덮어쓰기 원천 차단
    const rareCap = forceRare ? Math.min(3, n) : n;
    if ((r >= 4 || forceRare) && !list.slice(0, rareCap).some((x) => x.rarity >= 3)) {
      let k = list.findIndex((x) => x.rarity >= 3 && !x.soloChain);
      if (k < 0) k = list.findIndex((x) => x.rarity >= 3);
      if (k >= rareCap) {
        const [x] = list.splice(k, 1);
        const putAt = [rareCap - 1, 0, 1].find((j) => j >= 0 && j < rareCap && (!lead || list[j]?.group !== lead)) ?? (rareCap - 1);
        list.splice(putAt, 0, x);
      }
    }
    return list.slice(0, n);
  }
  /** 그 묶음을 노리고 있는가: 붙인 부적 가운데 그 묶음의 몫이 setShare 이상(아직 하나도 없으면 참). 아무거나 붙이면 끌림이 끊긴다 */
  _setAim(set) { const l = this.talismans, n = l.filter((t) => TALISMAN_BY_ID[t.id]?.link?.set === set).length; return n >= l.length * CFG.setShare; }
  /** 이번 런에서 가장 많이 모인 묶음의 부적 한 장을 앞 석 장에 놓는다. 앞서 꼭 놓기로 한 것(많이 모은 갈래 · 하나뿐인 전설)은 밀어내지 않는다 */
  _setLead(list, n, setN, lead) {
    const set = SET_KEYS.slice().sort((a, b) => setN[b] - setN[a])[0]; if (setN[set] < CFG.setLead || n < 3 || list.slice(0, 3).some((x) => x.link?.set === set)) return;
    let k = list.findIndex((x, j) => j >= 3 && x.link?.set === set && (this.round > 2 || !x.soloChain) && (!this.novice || x.easy));
    if (k < 0) k = list.findIndex((x, j) => j >= 3 && x.link?.set === set && (!this.novice || x.easy));
    if (k < 0) return;
    const only = (at, f) => f(list[at]) && list.slice(0, 3).filter(f).length === 1, at = [0, 2, 1].find((j) => !only(j, (x) => x.group === lead) && !only(j, (x) => x.rarity >= 3)); if (at >= 0) [list[at], list[k]] = [list[k], list[at]];
  }
  availableTalismans() { return TALISMANS.filter(t=>!this.locked.includes(t.id)&&!this.owns(t.id)).length; }
  get pouchMax() { return CFG.pouch; }
  shopSpecials() { return SPECIAL_CARDS.filter((s) => !s.noShop && !(s.bonus && this.novice) /* 첫 런에는 보너스가 없다 */ && this.specials.filter((id) => id === s.id).length < (s.bomb || s.type === 'gwang' ? 1 : 2)); }
  pickJar(k) { return pickJar(this, k); }
  skipJar() { return skipJar(this); }
  fusions() { return fusions(this); }
  fuseHint(id) { return fuseHint(this, id); }
  fuse(id) {
    if (this.over || (this.pan && this.pan.phase !== 'ended')) return { ok: false, reason: '굿당에서만 할 수 있다' };
    const had = this.nyang, r = fuse(this, id);
    if (r.ok) {
      if (this.pan?.purchasedWin && r.used?.includes(this.pan.purchasedWin.uid) && r.talisman) {
        this.pan.purchasedWin = { uid: r.talisman.uid, id: r.talisman.id, fusedFrom: this.pan.purchasedWin.id };
      }
      this._spend(had - this.nyang); this._bought(); this._sync();
    }
    return r;
  }
  /** 굿당에서 값을 치렀다: 복돼지는 잠잠해지고, 피 묻은 족보는 자란다 */
  /** 굿당에서 쓴 냥을 적는다. 냥은 부르는 쪽에서 뺀다 */
  _spend(n) { this.stats.spent = Math.min(SAFE, this.stats.spent + n); }
  _bought() { this.bought++; this._grow(null, 'bloodbook'); }
  get skull() { return skullInfo(this); }
  _talismanItem(x, edX = 1) {
    if (this.perk && this.perk.edition) edX *= 1 + CFG.spillEd * this.perk.edition;
    const q = this.rng.next(); let ed = null, acc = 0;
    for (const e of Object.values(EDITIONS)) { acc += e.p * edX; if (q < acc) { ed = e.id; break; } }
    return { kind: 'talisman', id: x.id, ed, price: this.charmPrice(x.price + (ed ? EDITIONS[ed].price : 0)), sold: false };
  }
  _makeShop(entry = undefined, forceRare = false, excludeIds = null) {
    const rng = this.rng;
    const draw = this._drawTalismans(5, forceRare, excludeIds);
    const items = draw.slice(0, 3).map((x) => this._talismanItem(x));
    if (this.heirloom && !this.shopRest?.includes(this.heirloom) && !(excludeIds && excludeIds.includes(this.heirloom)) && this.round === 1 && !this.loop && !this.owns(this.heirloom)) { // 맡아 둔 부적: 첫 굿당에 꼭 내놓는다
      const exact = draw.slice(0, 3).findIndex((x) => x.id === this.heirloom);
      const nonRare = forceRare ? items.findIndex((it) => (TALISMAN_BY_ID[it.id]?.rarity || 0) < 3) : 0;
      const k = exact >= 0 ? exact : (nonRare >= 0 ? nonRare : 0);
      const dup = draw.findIndex((x, i) => i >= 3 && x.id === this.heirloom); if (dup >= 0) draw.splice(dup, 1);
      const full = this.charmPrice(TALISMAN_BY_ID[this.heirloom].price);
      items[k] = { kind: 'talisman', id: this.heirloom, ed: null, price: this.bok == null ? full : Game.keptPrice(full), sold: false, heirloom: true };
    }
    const sp = this.specials.length >= CFG.pouch ? [] : this.shopSpecials();
    rng.shuffle(sp);
    const books = openBooks(this), book = books.length && rng.next() < GV.bookP ? bookItem(this, rng.pick(books)) : null;
    if (book) items.push(book);
    for (const s of sp.slice(0, book ? 0 : 1)) items.push({ kind: 'special', id: s.id, ed: null, price: this.priceOf(s.price), sold: false });
    const op = (id) => items.push({ kind: id, id, ed: null, price: this.priceOf(DECK_OPS[id].price), sold: false });
    if (this.specials.includes('sp_curse')) op('burn');
    else if (rng.next() < 0.42 && (this.blessedMonths?.length || 0) < 3) op('bless');
    else if (this.ssangMonths.length < 8) op('inscribe');
    for (const x of draw.slice(3)) if (items.length < 5) items.push(this._talismanItem(x)); // 요괴패 주머니가 차면 부적으로 채운다
    if (this._firstGift(items, forceRare)) { /* 첫 런의 덤이 이미 놓였다 */ } else if (this.novice && this.round === 1 && !this.loop) this._firstEasy(items, forceRare);
    if (!this.loop && (this.round === 1 || (this.round <= CFG.fitRounds && this.last === 'won'))) this._firstFit(items, forceRare);
    const jar=jarItem(this);
    const shopCap = this.taboo?.fx?.shopSet || (this._gd.shop || 6);
    this.shop = { fixedBok: this.bok!=null, deckNyang: this.bok!=null, items: [...items.slice(0, Math.max(1, shopCap - (jar ? 1 : 0))), ...(jar?[jar]:[])] };
    // 이 굿당을 처음 열었을 때 바로 출발했다면 낼 금액과 남을 냥을 복기에 남긴다.
    // 진열을 다시 뽑아도 첫 계산은 보존한다. 옛 저장에 없던 입장 기록은 만들지 않는다.
    if(entry !== null){
      const before = entry || { round:this.nextRound, wallet:this.nyang, spent:this.stats.spent || 0, ...this.leavePreview() };
      this.shop.entry = before;
    }
    this._reprice(); return this.shop;
  }
  /** 하나 살 때마다 남은 물건의 값에 곱해지는 배수 */
  get buyStep() { return this.bok!=null ? 1 : CFG.buyUp[Math.min(Math.max(this.round, 1), CFG.finalRound)]; }
  /** 지금 진열된 물건의 값이 제값의 몇 배인가 */
  shopUp(n = this.paidN) { return Math.pow(this.buyStep, n); }
  _reprice() { for (const it of this.shop.items) if (!it.sold && !it.free) { it.base ??= it.price; it.price = this.usesBok(it) ? it.base : Math.min(SAFE, Math.round(it.base * this.shopUp() / 100) * 100); } }
  /** 첫 런에서 1라운드에 한 명도 못 쓰러뜨렸으면 첫 굿당의 쉬운 부적 한 장이 거저다. 다시 뽑아도 받기 전까지는 놓여 있다 */
  _firstGift(items, protectRare = false) {
    if (!this.novice || this.round !== 1 || this.loop || this.talismans.length || this.stats.bankrupt > 0) return false;
    const can = (id) => TALISMAN_BY_ID[id].easy, k = items.findIndex((it) => it.kind === 'talisman' && can(it.id) && !it.heirloom && !(protectRare && (TALISMAN_BY_ID[it.id]?.rarity || 0) >= 3)), pool = TALISMANS.filter((x) => x.easy && !this.locked.includes(x.id) && !this.shopRest?.includes(x.id) && !items.some((it) => it.id === x.id)).sort((a, b) => a.price - b.price || a.n - b.n); if (k < 0 && !pool.length) return false;
    const pickSlot = () => [2, 1, 0].find((j) => items[j]?.kind === 'talisman' && !items[j].heirloom && !(protectRare && (TALISMAN_BY_ID[items[j].id]?.rarity || 0) >= 3)) ?? Math.max(0, items.map((it) => it.kind).lastIndexOf('talisman', 2));
    const at = k >= 0 ? k : pickSlot(), id = k >= 0 ? items[k].id : pool[pool.length - 1].id; items[at] = { kind: 'talisman', id, ed: null, price: 0, sold: false, free: true, say: '네 손으로 쓰러뜨린 놈은 없구나. 이건 그냥 가져가거라.' }; return true;
  }
  /** 처음 하는 사람에게는 보유 복전으로 살 수 있는 쉬운 부적을 먼저 보여 준다. */
  _firstEasy(items, protectRare = false) {
    const room = this.bok ?? (this.nyang - this.rentBase(this.nextRound)), ok = (it) => it.kind === 'talisman' && TALISMAN_BY_ID[it.id].easy && it.price <= room; if (this.talismans.length || items.some(ok)) return;
    const pool = TALISMANS.filter((x) => x.easy && !this.owns(x.id) && !this.locked.includes(x.id) && !this.shopRest?.includes(x.id) && !items.some((it) => it.id === x.id)).sort((a, b) => a.price - b.price || a.n - b.n);
    const at = [2, 1, 0].find((j) => items[j]?.kind === 'talisman' && !items[j].heirloom && !items[j].free && !(protectRare && (TALISMAN_BY_ID[items[j].id]?.rarity || 0) >= 3)) ?? -1;
    const x = pool.filter((t) => this.charmPrice(t.price) <= room).at(-1);
    if (x && at >= 0) items[at] = { kind: 'talisman', id: x.id, ed: null, price: this.charmPrice(x.price), sold: false };
  }
  /** 보유 복전으로 살 수 있는 후보가 없으면 원래 진열과 가격을 유지한다. */
  _firstFit(items, protectRare = false) {
    const room = this.bok ?? (this.nyang - this.rentBase(this.nextRound)); if (items.some((it) => it.kind === 'talisman' && it.id !== 'iou' && it.price <= room)) return;
    const pool = TALISMANS.filter((x) => x.rarity < 4 && !this.owns(x.id) && !this.locked.includes(x.id) && !this.shopRest?.includes(x.id) && !items.some((it) => it.id === x.id)).sort((a, b) => b.price - a.price || a.n - b.n), fit = pool.filter((x) => this.charmPrice(x.price) <= room);
    if (!fit.length) return;
    const x = fit[hashSeed(`첫굿당/${this.seed}/${this.rerolls}`) % Math.min(8, fit.length)];
    const replaceable=[2,1,0].filter(k=>items[k]?.kind==='talisman'&&!items[k].heirloom&&!items[k].free&&!(protectRare && (TALISMAN_BY_ID[items[k].id]?.rarity || 0) >= 3));
    // 첫 진열의 같은 갈래 한 쌍은 남기고, 복전으로 살 수 없는 나머지 자리를 바꾼다.
    const keepPair=k=>{const a=items.slice(0,3).map((it,i)=>i===k?x.group:TALISMAN_BY_ID[it.id]?.group).filter(Boolean);return new Set(a).size<a.length;};
    const at = (this.round===1?replaceable.find(keepPair):null)??replaceable[0];
    if (at != null) items[at] = { kind: 'talisman', id: x.id, ed: null, price: this.charmPrice(x.price), sold: false };

  }
  /** 화면이 쓰는 표시 정보. 진열품이든 { kind, id, ed } 든 받는다. */
  itemInfo(item) {
    const kind = item.kind === 'relic' ? 'talisman' : item.kind; const e = EDITIONS[item.ed] || null;
    const d = kind === 'talisman' ? TALISMAN_BY_ID[item.id] : kind === 'special' ? SPECIAL_BY_ID[item.id] : kind === 'book' ? BOOK_BY_ID[item.id] : kind === 'jar' ? JARS[item.id] : DECK_OPS[kind];
    if (!d) return null;
    const rarity = kind === 'talisman' ? d.rarity : 0;
    const burnOne = kind === 'burn' && !!this.taboo?.fx?.burnOneCurse;
    return { kind, id: item.id, name: d.name, short: burnOne ? '저주패 1장 소각' : d.short, desc: burnOne ? '주머니에 든 저주패 1장을 불태워 없앤다. (저주의 밤 규칙)' : kind === 'special' && !d.curse ? `${d.desc} 판마다 손패에 들어온다.` : d.desc, img: d.img, rarity,
      rarityName: rarity ? RARITY[rarity].name : kind === 'special' ? '요괴패' : kind === 'book' ? `${bookLevel(this, item.id)}단 → ${bookLevel(this, item.id) + 1}단` : kind === 'jar' ? '신줏단지' : '덱 손질', ed: e ? e.id : null, edName: e ? e.name : '', edDesc: e ? e.desc : '', group: d.group || ({ special: '요괴패', book: '비법', jar: '단지' }[kind] || '덱') };
  }
  /** @returns {ok, reason} — compress/inscribe는 arg로 월(1~12)을 받는다 */
  buy(idx, arg) {
    if (this.over || (this.pan && this.pan.phase !== 'ended')) return { ok: false, reason: '판이 끝난 뒤에만 살 수 있다' };
    const it = this.shop && this.shop.items[idx];
    if (this.shop && this.shop.jar) return { ok: false, reason: '열어 둔 단지부터 골라라' };
    if (!it || it.sold) return { ok: false, reason: '이미 팔렸다' };
    if(it.id==='jar_tali'&&this.availableTalismans()<3)return {ok:false,reason:'고를 수 있는 부적이 세 종류보다 적다'};
    if (it.kind === 'jar' && it.id === 'jar_yogoe' && this.specials.length >= this.pouchMax) return { ok: false, reason: '요괴패 주머니가 가득 찼다' };
    if (!it.free && this.balanceFor(it) < it.price) return { ok: false, reason: this.unitFor(it)+'이 모자라다' };
    const talisman = it.kind === 'talisman' || it.kind === 'relic';
    if (it.kind === 'compress') {
      const m = +arg; if (!(m >= 1 && m <= 12) || this.banished.includes(m)) return { ok: false, reason: '봉인할 월을 골라라', needMonth: true };
      this.banished.push(m);
    } else if (it.kind === 'bless') {
      const m = +arg; if (!(m >= 1 && m <= 12) || (this.blessedMonths || []).includes(m) || this.banished.includes(m)) return { ok: false, reason: '축복할 월을 골라라', needMonth: true };
      (this.blessedMonths ||= []).push(m);
    } else if (it.kind === 'inscribe') {
      const m = +arg; if (!(m >= 1 && m <= 12) || this.ssangMonths.includes(m) || this.banished.includes(m) || !CARDS.some((c) => c.month === m && c.type === 'pi' && c.piValue === 1)) return { ok: false, reason: '그 월에는 각인할 홑피가 없다', needMonth: true };
      this.ssangMonths.push(m);
    } else if (it.kind === 'burn') {
      if (!this.specials.includes('sp_curse')) return { ok: false, reason: '태울 저주패가 없다' };
      if (this.taboo?.fx?.burnOneCurse) {
        const ci = this.specials.indexOf('sp_curse');
        if (ci >= 0) this.specials.splice(ci, 1);
      } else {
        this.specials = this.specials.filter((id) => id !== 'sp_curse');
      }
    } else if (talisman) {
      if(this.victoryPool&&this.locked.includes(it.id)&&!it.heirloom)return {ok:false,reason:'아직 열지 못한 부적이다'};
      if (this.owns(it.id)) return { ok: false, reason: '이미 붙인 부적이다' };
      if (this.talismans.length >= this.slots && it.id !== 'soulbond') return { ok: false, needSlot: true, reason: '부적 칸이 꽉 찼다 — 하나를 팔아라' };
    } else if (it.kind === 'special') { if (this.specials.length >= CFG.pouch) return { ok: false, reason: '요괴패는 넉 장까지만 품을 수 있다' }; this.specials.push(it.id); }
    if (it.kind === 'book' && !learnBook(this, it.id)) return { ok: false, reason: '더 배울 것이 없는 비법이다' };
    if (!it.free) {
      if(this.usesBok(it)) { this.bok-=it.price; this.stats.bokSpent=(this.stats.bokSpent||0)+it.price; }
      else { this.nyang-=it.price; this._spend(it.price); }
      this.paidN++;
    } it.sold = true; delete it.pinned; delete it.pityHit; this._bought(); this._reprice();
    let samhap = null;
    if (talisman) {
      const added=this.addTalisman(it.id,it.ed||null,it.price);
      // 진열만 보았거나 같은 이름의 다른 부적을 보유한 경우와 구분한다.
      if(added&&this.pan?.result?.winTalisman===it.id)this.pan.purchasedWin={uid:added.uid,id:added.id};
      samhap = this._checkSamhap(added);
    }
    if (it.heirloom && this.usesBok(it)) this.heirloom = null; // 되팔고 다시 뽑아도 할인은 그 한 장으로 끝난다.
    if (it.kind === 'jar') return { ok: true, jar: openJar(this, it.id, it.price) };
    return { ok: true, ...(samhap ? { samhap } : {}) };
  }
  /** 삼합 주사 각성: 같은 갈래 부적 3장을 모으면 무료 주사(×1.5배) 변형 1회 승급 (갈래당 1회 · 상점 구매 및 신줏단지 공용) */
  _checkSamhap(added) {
    const grp = added ? TALISMAN_BY_ID[added.id]?.group : null;
    this.samhapDone = this.samhapDone || {};
    if (!grp || this.samhapDone[grp]) return null;
    const kinList = this.talismans.filter((x) => TALISMAN_BY_ID[x.id]?.group === grp);
    if (kinList.length < 3) return null;
    const target = kinList.filter((x) => !x.ed).sort((a, b) => (TALISMAN_BY_ID[b.id]?.price || 0) - (TALISMAN_BY_ID[a.id]?.price || 0))[0];
    if (!target) return null;
    target.ed = 'jusa';
    this.samhapDone[grp] = true;
    this._sync();
    return { group: grp, uid: target.uid, id: target.id, ed: 'jusa', name: TALISMAN_BY_ID[target.id]?.name || target.id };
  }
  /** KEI §2-2: 굿당 진열품 1장 붙들기 (리롤 시 해당 슬롯 유지 · 최대 1장 · 구매/퇴장 시 해제) */
  togglePin(idx) {
    if (this.over || !this.shop || !this.pan || this.pan.phase !== 'ended') return { ok: false, reason: '판이 끝난 뒤에만 고정할 수 있다' };
    if (this.shop.jar) return { ok: false, reason: '열어 둔 단지부터 골라라' };
    const it = this.shop.items?.[idx];
    if (!it || it.sold) return { ok: false, reason: '팔린 상품은 고정할 수 없다' };
    if (it.pinned) {
      delete it.pinned;
      return { ok: true, pinned: false, idx };
    }
    for (const x of this.shop.items) if (x) delete x.pinned;
    it.pinned = true;
    return { ok: true, pinned: true, idx };
  }
  _pinStillValid(it) {
    if (!it || it.sold) return false;
    if ((it.kind === 'talisman' || it.kind === 'relic') && this.owns(it.id)) return false;
    if (it.kind === 'book' && (this.books?.[it.id] || 0) >= GV.bookMax) return false;
    if (it.id === 'jar_yogoe' && this.specials.length >= this.pouchMax) return false;
    if (it.id === 'jar_tali' && this.availableTalismans() < 3) return false;
    if (it.kind === 'special' && !this.shopSpecials().some((s) => s.id === it.id)) return false;
    if (it.kind === 'burn' && !this.specials.includes('sp_curse')) return false;
    return true;
  }
  reroll() {
    if (this.over || !this.shop || !this.pan || this.pan.phase !== 'ended') return { ok: false, reason: '판이 끝난 뒤에만 바꿀 수 있다' };
    if (this.shop.jar) return { ok: false, reason: '열어 둔 단지부터 골라라' };
    const c = this.rerollCost();
    if (this.nyang < c) return { ok: false, reason: '냥이 모자라다' };
    const pinIdx = this.shop.items.findIndex((it) => it && it.pinned && !it.sold);
    const pinned = pinIdx >= 0 && this._pinStillValid(this.shop.items[pinIdx])
      ? { ...this.shop.items[pinIdx], pinned: true }
      : null;
    if (pinned) delete pinned.pityHit;
    const excludeIds = pinned && (pinned.kind === 'talisman' || pinned.kind === 'relic') ? [pinned.id] : [];
    const pityNow = (this.shopPity || 0) >= 3 && this.hasAvailableRare(excludeIds);
    if (this.perk && this.perk.reroll > 0) this.perk.reroll--; else { this.nyang -= c; this._spend(c); this.rerolls++; } this.paidN = Math.floor(this.paidN * CFG.rerollKeep); // 새로 뽑으면 값이 가라앉는다
    this._makeShop(this.shop.entry ?? null, pityNow, excludeIds);
    const pinnedSlot = pinned && this.shop.items.length ? Math.min(pinIdx, this.shop.items.length - 1) : -1;
    if (pinned && pinnedSlot >= 0) {
      const slot = pinnedSlot;
      const dup = this.shop.items.findIndex((x, k) => k !== slot && x && x.kind === pinned.kind && x.id === pinned.id);
      if (dup >= 0) {
        // 같은 품목이 다른 칸에 중복 등장하면 고정 칸의 새 후보와 맞바꿔 중복 0건 유지
        this.shop.items[dup] = this.shop.items[slot];
      } else {
        // Fresh QA #7 H3 + #8 C2: dup >= 0으로 이미 피신하지 않은 경우에만 displaced를 1회 피신(중복 희귀 복사 차단)
        const displaced = this.shop.items[slot];
        const keepDisplaced = displaced && (displaced.heirloom || displaced.free || (pityNow && displaced.kind === 'talisman' && (TALISMAN_BY_ID[displaced.id]?.rarity || 0) >= 3));
        if (keepDisplaced && !(displaced.kind === pinned.kind && displaced.id === pinned.id)) {
          const alt = this.shop.items.findIndex((x, k) => k !== slot && x?.kind === 'talisman' && !x.heirloom && !x.free && (!pityNow || (TALISMAN_BY_ID[x.id]?.rarity || 0) < 3))
            ?? -1;
          const fallbackAlt = alt >= 0 ? alt : this.shop.items.findIndex((x, k) => k !== slot && x && !x.heirloom && !x.free && x.kind !== 'jar');
          if (fallbackAlt >= 0) this.shop.items[fallbackAlt] = displaced;
        }
      }
      if (pinned.free) {
        for (let k = 0; k < this.shop.items.length; k++) {
          const x = this.shop.items[k];
          if (k !== slot && x?.free) {
            delete x.free; delete x.say;
            if (x.kind === 'talisman' && TALISMAN_BY_ID[x.id]) x.price = x.base = this.charmPrice(TALISMAN_BY_ID[x.id].price);
          }
        }
      }
      this.shop.items[slot] = pinned;
      this._reprice();
    }
    // Fresh QA #8 C1+C2 + KEI H1 최종 불변 가드: 천장 발동(pityNow)인데도 비고정·비맡김 희귀+ 부적이 없으면 즉시 1장 보장 (중복 0건)
    if (pityNow && !this.shop.items.some((x, idx) => idx !== pinnedSlot && x && !x.sold && !x.heirloom && x.kind === 'talisman' && (TALISMAN_BY_ID[x.id]?.rarity || 0) >= 3)) {
      const shownIds = new Set(this.shop.items.filter((x) => x && (x.kind === 'talisman' || x.kind === 'relic')).map((x) => x.id));
      const pool = TALISMANS.filter((x) => x.rarity >= 3 && !this.owns(x.id) && !this.locked.includes(x.id) && !this.shopRest?.includes(x.id) && !shownIds.has(x.id));
      const pickRare = pool.filter((x) => !x.soloChain);
      const chosen = (pickRare.length ? pickRare : pool)[0];
      if (chosen) {
        let put = this.shop.items.findIndex((x, idx) => idx !== pinnedSlot && x?.kind === 'talisman' && !x.heirloom && !x.free);
        if (put < 0) put = this.shop.items.findIndex((x, idx) => idx !== pinnedSlot && x && !x.heirloom && !x.free && x.kind !== 'jar');
        if (put < 0) put = this.shop.items.findIndex((x, idx) => idx !== pinnedSlot && x);
        if (put >= 0) {
          this.shop.items[put] = this._talismanItem(chosen);
          this._reprice();
        }
      }
    }
    const rareIdxs = [];
    for (let idx = 0; idx < this.shop.items.length; idx++) {
      const x = this.shop.items[idx];
      if (idx !== pinnedSlot && x && !x.sold && !x.heirloom && x.kind === 'talisman' && (TALISMAN_BY_ID[x.id]?.rarity || 0) >= 3) rareIdxs.push(idx);
    }
    const rolledRare = rareIdxs.length > 0;
    let pityIdx = -1;
    if (pityNow && rolledRare) {
      pityIdx = rareIdxs.sort((a, b) => (TALISMAN_BY_ID[this.shop.items[b].id]?.rarity || 0) - (TALISMAN_BY_ID[this.shop.items[a].id]?.rarity || 0) || a - b)[0];
      this.shop.items[pityIdx].pityHit = true;
    }
    if (rolledRare) this.shopPity = 0;
    else if (this.hasAvailableRare(excludeIds)) this.shopPity = Math.min(3, (this.shopPity || 0) + 1);
    return { ok: true, ...(pinned ? { pinnedIdx: pinnedSlot } : {}), ...(pityNow && rolledRare ? { pityHit: true, pityIdx } : {}) };
  }

  /** Wave 3: 귀문 삼갈래 선택 적용 (판 사이 위험·보상 관문 + 귀기 누적) */
  applyGate(gateId) {
    if (this.over) return { ok: false, reason: '이미 끝난 도전이다' };
    const gate = GATE_BY_ID[gateId];
    if (!gate) return { ok: false, reason: '알 수 없는 귀문이다' };
    if (gate.fx?.altar) return { ok: false, reason: '제단은 희생 절차로 진입한다' };
    this.activeGate = gate;
    this.lastGateId = gate.id;
    if (gate.auraDelta) this.ghostAura = Math.min(5, (this.ghostAura | 0) + gate.auraDelta);
    if (gate.fx?.immediateBok && !gate.fx.altar && this.bok != null) {
      this.bok = Math.min(SAFE, this.bok + gate.fx.immediateBok);
    }
    if (gate.fx?.nextFreeReroll) this._nextGateReroll = (this._nextGateReroll | 0) + gate.fx.nextFreeReroll;
    if (gate.fx?.nextRare) this._nextGateRare = true;
    return { ok: true, gate, ghostAura: this.ghostAura };
  }

  /** Wave 3: 소지의 제단 — 보유 부적 1장을 영구 소멸하고 영구 잔향(+0.8 배수) + 복전 +8 획득 (런당 최대 2회) */
  sacrificeTalisman(uid) {
    if (this.over || (this.pan && this.pan.phase !== 'ended')) return { ok: false, reason: '판이 끝난 뒤에만 바칠 수 있다' };
    if ((this.altarUsed | 0) >= 2) return { ok: false, reason: '소지의 제단은 런당 2회까지만 쓸 수 있다' };
    if (this.talismans.length < 2) return { ok: false, reason: '최소 부적 2장 이상 있어야 1장을 바칠 수 있다' };
    const k = this.talismans.findIndex((x) => x.uid === uid);
    if (k < 0) return { ok: false, reason: '그런 부적은 없다' };
    const t = this.talismans[k];
    if (t.debt && this.nyang < t.debt) return { ok: false, reason: `빌린 ${num(t.debt)}냥을 갚아야 차용증을 태울 수 있다` };
    if (t.id === 'soulbond' && this.talismans.length - 1 > this._slotsWith(this.talismans.some((x, j) => j !== k && isOf(x, 'soulbond')))) {
      return { ok: false, reason: '칸이 줄어든다 — 다른 부적부터 바쳐라' };
    }
    this.talismans.splice(k, 1);
    if (t.debt) this.nyang -= t.debt;
    const def = TALISMAN_BY_ID[t.id];
    const rw = altarRewardFor(t, def);
    this.altarUsed = (this.altarUsed | 0) + 1;
    this.altarEcho = r2((this.altarEcho || 0) + rw.echo);
    this.altarBurned = [...(this.altarBurned || []), { id: t.id, name: def?.name || t.id, echo: rw.echo, bok: rw.bok }];
    if (this.bok != null) this.bok = Math.min(SAFE, this.bok + rw.bok);
    this.lastGateId = 'altar';
    this.activeGate = null;
    this._sync();
    return { ok: true, burned: { uid: t.uid, id: t.id, name: def?.name || t.id }, echoGain: rw.echo, bokGain: rw.bok, altarEcho: this.altarEcho, altarUsed: this.altarUsed, bok: this.bok };
  }

  /** Wave 6b (Balatro Spectral / KEI TOP 3): 소지의 제단 저주 각인 — 금간(×2.2 · 3판) / 피칠(×1.8 · 판마다 복전 -2) (런당 제단 2회 공유) */
  altarImbue(uid, kind) {
    if (this.over || (this.pan && this.pan.phase !== 'ended')) return { ok: false, reason: '판이 끝난 뒤에만 각인할 수 있다' };
    if ((this.altarUsed | 0) >= 2) return { ok: false, reason: '소지의 제단은 런당 2회까지만 쓸 수 있다' };
    const ed = EDITIONS[kind];
    if (!ed || !ed.altar) return { ok: false, reason: '알 수 없는 제단 각인이다' };
    const t = this.talismans.find((x) => x.uid === uid);
    if (!t) return { ok: false, reason: '그런 부적은 없다' };
    if (t.ed) return { ok: false, reason: '이미 변형이 붙은 부적에는 각인할 수 없다' };
    if (t.debt || NO_MILL.has(t.id)) return { ok: false, reason: '소모성·차용증 부적에는 제단 각인을 새길 수 없다' };
    if (kind === 'geum' && t.id === 'soulbond') return { ok: false, reason: '혼 계약서에는 금간 각인을 새길 수 없다' };
    t.ed = kind;
    if (kind === 'geum') t.left = 3;
    else delete t.left;
    const def = TALISMAN_BY_ID[t.id];
    this.altarUsed = (this.altarUsed | 0) + 1;
    this.altarBurned = [...(this.altarBurned || []), { id: t.id, name: def?.name || t.id, imbue: kind }];
    this.lastGateId = 'altar';
    this.activeGate = null;
    this._sync();
    return { ok: true, imbued: { uid: t.uid, id: t.id, name: def?.name || t.id, ed: kind, left: t.left || 0 }, ed, altarUsed: this.altarUsed };
  }

  // ── 저장 / 불러오기 ──
  serialize() {
    return JSON.stringify({ v: 3, recentHands:this.recentHands, hunt: this.hunt, town: this.town, bok:this.bok, grown: this._grown && this._grown.size ? [...this._grown] : undefined, seed: this.seed, mode: this.mode, stake: this.stake, rng: this.rng.s, perma: this.perma, round: this.round, loop: this.loop, overtime: this.overtime,
      ...(this.pact ? { pact: this.pact.id } : {}),
      ...(this.taboo ? { taboo: this.taboo.id } : {}),
      ...(this.ghostAura ? { ghostAura: this.ghostAura } : {}),
      ...(this.activeGate ? { activeGate: this.activeGate.id } : {}),
      ...(this.lastGateId ? { lastGateId: this.lastGateId } : {}),
      ...(this.altarUsed ? { altarUsed: this.altarUsed, altarEcho: this.altarEcho, altarBurned: this.altarBurned } : {}),
      ...(this._nextGateReroll ? { _nextGateReroll: this._nextGateReroll } : {}),
      ...(this._nextGateRare ? { _nextGateRare: true } : {}),
      ...(this._fairChallenge ? { _fairChallenge: true } : {}),
      ...(this._fixedTabooSeed ? { _fixedTabooSeed: true } : {}),
      ...(this._challengeGoal ? { _challengeGoal: this._challengeGoal } : {}),
      ...(this._nemesisTarget?.name ? { _nemesisTarget: this._nemesisTarget } : {}),
      ...(this.victoryPool ? {victoryPool:this.victoryPool,winsFromPlay:this.winsFromPlay} : {}),
      ...(this.shopRest ? { shopRest: this.shopRest } : {}), ...(this.frequencies ? { frequencies: this.frequencies } : {}),
      ...(this.trial ? { trial: this.trial } : {}),
      ...(this.yeomraP2 ? { yeomraP2: this.yeomraP2 } : {}),
      ...(this.trueYeomraMode ? { trueYeomraMode: true } : {}),
      ...(this.trueYeomraFromStake5 ? { trueYeomraFromStake5: true } : {}),
      ...(this.trueYeomraP2 ? { trueYeomraP2: this.trueYeomraP2 } : {}),
      ...(this._hiddenBossFlag ? { _hiddenBossFlag: true } : {}),
      nyang: this.nyang, talismans: this.talismans, slots: this.slots, relics: this.talismans.map((t) => t.id), locked: this.locked, bossPlan: this.bossPlan, specials: this.specials, bonusDeck: this.bonusDeck, lead: this.lead || undefined, ownedN: this.ownedN, banished: this.banished, blessedMonths: this.blessedMonths?.length ? this.blessedMonths : undefined, ssangMonths: this.ssangMonths, target: this.target, aimPin: this.aimPin,
      guardian: this.guardian, guardianVersion: this.guardianVersion, heirloom: this.heirloom, novice: this.novice, help: this.help || undefined, helpSoft: this.helpSoft || undefined, rookie: this.rookie, rookieAid: this.rookieAid || undefined, practice: this.practice, perk: this.perk || undefined, easyJar: this.easyJar, books: this.books, feats: this.feats, ...(this.samhapDone && Object.keys(this.samhapDone).length ? { samhapDone: this.samhapDone } : {}), ...(this.shopPity ? { shopPity: this.shopPity } : {}), ...(this.halfGoalDone ? { halfGoalDone: true } : {}), ...(this.nearGoalDone ? { nearGoalDone: true } : {}), rerolls: this.rerolls, bought: this.bought, paidN: this.paidN, last: this.last, dbl: this.dbl, rejected: this.rejected, shop: this.shop, pan: this.pan, lastPan: this.lastPan, over: this.over, stats: this.stats, ghosts: this.ghosts, tutorial: this.tutorial, uid: this.uidN });
  }
  /** v3 저장본과 옛 v2 저장본(relics 배열만 있는 것)을 모두 읽는다. */
  static load(json) {
    let d; try { d = typeof json === 'string' ? JSON.parse(json) : json; } catch { return null; }
    if (!d || (d.v !== 2 && d.v !== 3) || !Array.isArray(d.ghosts) || d.ghosts.length < CFG.ghosts) return null;
    if (d.pan && (!Array.isArray(d.pan.hand) || !Array.isArray(d.pan.floor) || !d.pan.cap || !Array.isArray(d.pan.cap.pi))) return null;
    d = JSON.parse(JSON.stringify(d)); for (const g of d.ghosts) if (g) g.nyang = int(g.nyang); // 옛 저장의 소수도 끊는다
    const g = Object.create(Game.prototype);
    const old = d.v === 2; const { v, grown, uid, slots, relics, rng, talismans, ...rest } = d; // 칸 수와 아이디 배열은 부적에서 다시 계산한다
    Object.assign(g, rest);
    // 출시판(비 dev)에서는 예전 저장본의 미출시 히든 보스 플래그를 일반 진 염라로 정화
    if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('dev') !== '1') {
      delete g._hiddenBossFlag;
      if (g.trueYeomraP2?.hidden) delete g.trueYeomraP2.hidden;
    }
    // 옛 주머니·진열·저장판은 같은 ID를 유지한다. 이미 얻은 광을 다시 지급하지 않는다.
    if(g.pan){
      g.pan.fuses=[];
      for(const c of [...(g.pan.hand||[]),...(g.pan.floor||[]),...(g.pan.cap?.gwang||[])]){
        if(c.id!=='sp_timebomb')continue;
        c.name=cardDef(c.id).name;c.wildGwang=c.wild=true;delete c.timebomb;
      }
    }
    g.rng = new Rng(0); g.rng.s = rng >>> 0;
    g.stake = Math.max(0, Math.min(5, int(g.stake)));
    g.pact = d.pact === 'none' ? NO_PACT : (PACT_BY_ID[d.pact] || null);
    g.taboo = TABOO_BY_ID[d.taboo] || null;
    g.ghostAura = Math.max(0, Math.min(5, int(d.ghostAura)));
    g.activeGate = GATE_BY_ID[d.activeGate] || null;
    g.lastGateId = typeof d.lastGateId === 'string' ? d.lastGateId : '';
    g.altarUsed = Math.max(0, Math.min(2, int(d.altarUsed)));
    g.altarEcho = Number.isFinite(+d.altarEcho) ? r2(Math.max(0, +d.altarEcho)) : 0;
    g.altarBurned = Array.isArray(d.altarBurned) ? d.altarBurned : [];
    g._nextGateReroll = Math.max(0, int(d._nextGateReroll));
    g._nextGateRare = !!d._nextGateRare;
    if (d._fairChallenge) g._fairChallenge = true;
    if (d._fixedTabooSeed) g._fixedTabooSeed = true;
    if (Number.isSafeInteger(d._challengeGoal) && d._challengeGoal > 0) g._challengeGoal = d._challengeGoal;
    if (d._nemesisTarget && typeof d._nemesisTarget === 'object' && d._nemesisTarget.name) g._nemesisTarget = { ...d._nemesisTarget };
    // 저승에서는 새로 빌리지 않는다. 예전 저장에서 이미 손에 든 패는 그 판까지 유지한다.
    if (g.stake > 0) { g.help=0; delete g.helpSoft; delete g.rookieAid; if (g.pan) g.pan.lend=null; }
    g.blessedMonths = Array.isArray(g.blessedMonths) ? g.blessedMonths : [];
    g.perma = g.perma || {}; for (const k of Object.keys(g.perma)) g.perma[k] = Math.max(0, Math.min(PERMA_MAX[k] ?? 5, int(g.perma[k])));
    // 옛 저장의 굿당 외상은 더 걷지 않는다. 보유 냥과 부적, 백귀의 미룬 차례(pan.owed)는 그대로 둔다.
    delete g.credit;
    if (g.hunt && g.mode === 'normal' && !g.stake) { g.hunt = { cash: Math.min(SAFE, int(g.hunt.cash)), mid: int(g.hunt.mid) || 350000, last: int(g.hunt.last) || 8000000 }; } else delete g.hunt;
    g.uidN = Math.max(1, int(uid)); g.rejected = g.rejected || null; g.shopPity = Math.max(0, Math.min(3, int(g.shopPity))); g.halfGoalDone = !!g.halfGoalDone; g.nearGoalDone = !!g.nearGoalDone;
    if (!TARGET_MODES.some((m) => m.id === g.target)) g.target = 'top'; if (!TARGET_MODES.some((m) => m.id === g.aimPin)) delete g.aimPin; if (g.pan) delete g.pan.intents; // 없어진 도둑질과 역습
    g.bonusDeck = g.bonusDeck || []; g.lead = BONUS_BY_ID[g.lead]?.first ? g.lead : null; g.ownedN = Number.isInteger(g.ownedN) ? Math.max(0, Math.min(BONUS.length, g.ownedN)) : g.bonusDeck.length; g.locked = g.locked || []; g.bossPlan = g.bossPlan || DEFAULT_BOSS_PLAN.slice(); g.bought = int(g.bought); g.paidN = int(g.paidN);
    if (!GUARDIAN_BY_ID[g.guardian]) g.guardian = 'halmi'; g.heirloom = g.heirloom || null; g.books = { ...newBooks(), ...(g.books || {}) }; g.feats = g.feats || {}; g.samhapDone = g.samhapDone && typeof g.samhapDone === 'object' ? g.samhapDone : {};
    for (const fk of Object.keys(g.feats)) { if (fk.startsWith('samhap_') && typeof g.feats[fk] === 'boolean') { g.samhapDone[fk.slice(7)] = true; delete g.feats[fk]; } }
    g.stats = g.stats || {}; if (!g.stats.kinds) g.stats.kinds = {}; if (!g.stats.faces) g.stats.faces = facesFromKinds(g.stats.kinds); if (g.ghosts.some((x) => !x.bossId && !GHOSTS[x.face - 1])) g._seatFaces(g.ghosts); /* 옛 저장: 얼굴만 새로 앉힌다 */ if (g.stats.vault === undefined) g.stats.vault = 0; if (g.stats.bestBust === undefined) g.stats.bestBust = 0; if (!Array.isArray(g.stats.losses)) g.stats.losses = []; if (!Number.isFinite(g.stats.spent)) g.stats.spent = 0; g.stats.sweeps = int(g.stats.sweeps); g.stats.early = int(g.stats.early); g.stats.ghostStops = int(g.stats.ghostStops); g.stats.bestOverkillPct = int(g.stats.bestOverkillPct); g.stats.bestOverkillTier = int(g.stats.bestOverkillTier);
    g.talismans = []; g._grown = Array.isArray(grown) && grown.length ? new Set(grown) : null;
    const list = old ? (relics || []).map((id) => ({ id })) : talismans || [];
    for (const t of list) if (TALISMAN_BY_ID[t.id]) { const x = { uid: t.uid ?? g.uidN++, id: t.id, ed: EDITIONS[t.ed] ? t.ed : null, paid: Number.isFinite(t.paid) ? t.paid : g.bok == null ? TALISMAN_BY_ID[t.id].price : g.charmPrice(TALISMAN_BY_ID[t.id].price), n: int(t.n) }; if (t.boughtPan !== undefined) x.boughtPan = int(t.boughtPan); if (Number.isInteger(t.age) && t.age > 0) x.age = t.age; if (Number.isInteger(t.left) && t.left > 0) x.left = t.left; else if (x.ed === 'geum') x.left = 3; if (t.debt) x.debt = t.debt; if (t.gift !== undefined) x.gift = t.gift; if (t.asleep) x.asleep = true; g.talismans.push(x); }
    if (g.shop && g.shop.items) for (const it of g.shop.items) {
      if (it.kind === 'relic') it.kind = 'talisman';
      if (it.ed === undefined) it.ed = null;
      if (it.sold) { delete it.pinned; delete it.pityHit; }
      delete it.credit; delete it.owed;
    }
    if (g.pan) for (const x of g.ghosts) if (x && !Array.isArray(x.took)) { x.took = []; x.cg = x.cr = x.cy = x.ct = x.cs = x.cp = 0; x.score = 0; x.warn = 0; x.go = 0; x.goAt = 0; x.plan = null; } /* 옛 저장: 백귀가 먹은 패를 적어 두지 않았다. 빈손에서 다시 먹는다 */
    // 옛 결제 방식의 미판매 가격만 복원한다. 재추첨, 판매 내역 변경, 소급 차감은 없다.
    if (g.bok != null && g.shop?.items && !g.shop.deckNyang) {
      for (const item of g.shop.items) {
        if (item.sold || item.free) continue;
        const {kind,id}=item;
        const base=kind==='book' ? GV.bookPrice : kind==='special' ? SPECIAL_BY_ID[id]?.price
          : kind==='jar' && id!=='jar_tali' ? GV.jar[id] : DECK_OPS[kind]?.price;
        if (base!=null) item.base=g.usesBok(item) ? g.charmPrice(base) : g.priceOf(base);
        item.price=item.base ?? item.price;
      }
      g.shop.fixedBok=true; g.shop.deckNyang=true;
    }
    // 이미 지불한 값은 보존한다. 첫 진열의 미구매분은 최초 정가로 다시 계산해 이중 할인을 막는다.
    if (g.bok != null && g.round === 1 && !g.loop && g.heirloom) {
      const kept = g.shop?.items?.find(it => it.heirloom && it.id === g.heirloom && it.kind === 'talisman');
      if (kept?.sold) g.heirloom = null;
      else if (kept && !kept.free && TALISMAN_BY_ID[kept.id]) kept.price = kept.base = Game.keptPrice(g.charmPrice(TALISMAN_BY_ID[kept.id].price));
    }
    if (g.pan?.hand) for (const c of g.pan.hand) if (isSplitBonus(c.id)) c.piValue = 0;
    // 무한 모드 2회차 이상에서 잔존한 shatter 염라 2페이즈 상태 정리 + 기존 염라 획득패(cap) type 기준 재분류
    if (g.loop > 0 && g.yeomraP2?.stage === 'shatter') g.yeomraP2 = null;
    for (const st of [g.yeomraP2, g.trueYeomraP2]) {
      if (!st?.yeomraCap) continue;
      const all = [...(st.yeomraCap.gwang || []), ...(st.yeomraCap.yeol || []), ...(st.yeomraCap.tti || []), ...(st.yeomraCap.pi || [])];
      const fresh = { gwang: [], yeol: [], tti: [], pi: [] };
      for (const c of all) g._yeomraCapCard(fresh, c);
      st.yeomraCap = fresh;
      st.yeomraScore = g._yeomraScoreOf(fresh);
    }
    if (g.pan && g.pan.cap) { for (const [k, x] of Object.entries({ luck: 0, lean: 0, broke: 0, hush: false, robbed: int(g.pan.stolenPi), shook: int(g.pan.shakes), tricks: 0, ppuks: 0, tong: 0, dbl: 1, lend: null, owed: false, fallen: 0, rivals: [], aimMode: null, luckyMonth: 0, quake: 0, bribed: 0, doll: 0, reborn: 0, foxNext: false, fuses: [], piX: 1, wine: 0, yut: 0, seat: CFG.seats, bonus: [], bonusUsed: [], chain: 0, chainTop: 0, nextPi: 1, bPlus: 0, bX: 1, laid: [], drawnT: 0, steal0: int(g.pan.steals), wake: [], bOnce: {}, lastBonus: null, bonusT: 0 })) if (g.pan[k] === undefined) g.pan[k] = x; g._sync(); }
    return g;
  }
}

/** 첫 런의 연습판: 패를 내거나 고를 외치다 지면 이유를 가리지 않고 없던 일로 한다. 딱 한 번이다.
 *  이벤트는 진 까닭(ghostStop · nagari)까지만 남기고 practiceLost 로 끝낸다. 냥·기록·가진 것은 바로 되돌리고, 진 판(pan)과 백귀는 화면이 그릴 수 있게 두었다가 startRound 가 진짜 1라운드를 새로 돌릴 때 되돌린다. 이기거나 광을 팔면 연습도 끝난다 */
function practiceOver(g, ev) {
  if (!g.practice || g.practice.lost || !g.pan || g.pan.phase !== 'ended') return ev; const k = ev.findIndex((e) => e.t === 'ghostStop' || e.t === 'nagari');
  if (k < 0 || !g.practice.back) { delete g.practice; return ev; }
  const by = ev[k].t === 'ghostStop' ? ev[k].ghost : null, why = by === null ? (ev[k].why === 'gobak' ? 'gobak' : 'nagari') : ev[k].dokbak ? 'dokbak' : 'ghostStop', go = g.pan.go, { pan, ghosts, uidN } = g, practice = { back: g.practice.back, lost: true };
  practiceBack(g); Object.assign(g, { pan, ghosts, uidN, practice, round: 1 }); pan.result = { type: 'practice', why, by, go };
  ev.length = k + 1; ev.push({ t: 'practiceLost', by, why, go, back: { nyang: g.nyang } }); return ev;
}
/** 첫 판을 돌리기 바로 앞으로 되돌린다. 패는 처음과 다르게 섞이고, 화면이 헷갈리지 않게 패의 번호는 이어 간다 */
function practiceBack(g) {
  const uid = g.uidN, was = Game.load(g.practice.back); for (const x of Object.keys(g)) if (typeof g[x] !== 'function') delete g[x];
  Object.assign(g, was); g.uidN = uid; g.rng = new Rng(hashSeed(`연습 뒤/${g.seed}`));
}
for (const k of ['playCard', 'go', 'stop', 'sellGwang']) { const f = Game.prototype[k]; Object.defineProperty(Game.prototype, k, { value: function (...a) { return practiceOver(this, f.apply(this, a)); }, writable: true, configurable: true }); }

installBonus(Game, { CFG, Rng, hashSeed, piCount, cardValue, byMonth, calcScore });

/** 런 사이에 내놓는 보너스패 세 장의 아이디. seed 가 같으면 같은 진열이다 */
export const bonusStall = (seed, owned) => stall(Rng, hashSeed, seed, owned);

// ───────────────────────── 자동 플레이 봇 (시뮬레이션·테스트·튜토리얼 힌트) ─────────────────────────
/** set: 갈래 세트가 켜졌을 때 봇이 더 쳐 주는 값 (주술의 쪽 · 수비가 깨는 족보 · 파산의 새 족보 · 냥의 빠른 족보 · 광 · 쌍피 · 같은 달) */
export const BOT = { set: { call: 120, guard: 60, broke: 45, nyang: 1, gwang: 0.7, ssang: 0.5, month: 2 }, own: 45, block: 6, aim: [1.2, 5, 0.5, 0.12], aimCrit: 6, aimCard: 0.25, gong: 1.6, out: 6, dull: 5, lottoRent: 1 };
/** 내 족보가 얼마나 여물었는가: 단·고도리·광은 모일수록 값이 커지고, 피·띠·열끗은 문턱까지의 몫 */
function ownProgress(cap, on = {}) {
  const n = (a, f) => new Set(a.filter(f).map((c) => c.month)).size, set = (k, pts) => pts * [0, 0.12, 0.45, 1][k]; const rib = (k) => n(cap.tti, (c) => c.ribbon === k && (k !== 'cho' || c.month !== 12));
  const over = (k, need) => (k < need ? Math.pow(k / need, 1.5) : 1 + (k - need)); let pi = 0; for (const c of cap.pi) pi += c.piValue ?? 1;
  const dal = () => { const m = {}; for (const k in cap) for (const c of cap[k]) if (c.month) m[c.month] = (m[c.month] || 0) + 1; let v = 0; for (const k in m) v += Math.floor(m[k] / SV.월.cards) * BOT.set.month + [0, 0.1, 0.5, 1.4][m[k] % SV.월.cards]; return v; };
  return set(rib('hong'), 3) + set(rib('cheong'), 3) + set(rib('cho'), 3) + set(n(cap.yeol, (c) => c.bird), 5) + set(Math.min(3, cap.gwang.length), 3) + (on.광 ? cap.gwang.length * BOT.set.gwang : 0) + Math.max(0, cap.gwang.length - 3) * 2 + over(cap.tti.length, on.띠 ? SV.띠.min : 5) + over(cap.yeol.length, on.열끗 ? SV.열끗.min : 5) + over(pi, 10) + (on.월 ? dal() : 0) + (on.피 ? cap.pi.filter((c) => c.piValue >= 2).length * BOT.set.ssang : 0);
}

/** 지금 낼 패를 고른다. 부적이 있으면 "이 패를 먹었을 때 점수가 몇 배가 되는가"까지 본다. */
export function botPickCard(game, { quick = false } = {}) {
  const pan = game.pan, set = setsOf(game.talismans); { const b = game.botBonus(); if (b) return b; } let best = null, bestV = -1e9; const prog = ownProgress(pan.cap, set), foes = game.rivals().filter((g) => g.plan);
  const smart = !quick && game.talismans.length > 0; const worth = (sc) => Math.max(sc.total, CFG.stopScore * sc.mult) + BOT.dull, now = smart ? worth(game.score()) : 0; /* 아직 족보가 없어도 불어난 배수는 값이 있다 */ const gong = game.has('gong') && !pan.go;
  const loom = game.has('loom'), moon = game.has('fullmoon'); const top = game.has('mirror') ? cardDef(game.deckTop()?.id)?.month || 0 : 0;
  for (const c of pan.hand) {
    if (c.bonus || game.tied(c.uid)) continue; // 쥐고 기다리는 보너스
    const pv = game.preview(c.uid, { odds: false }); let v = 0;
    if (pv.kind === 'unknown') v = 6;
    else if (pv.kind === 'bomb') v = 100;
    else if (pv.kind === 'sweep') v = 80;
    else if (pv.kind === 'match') { const t = pan.floor.find((f) => f.uid === pv.targets[0]); v = 10 + cardValue(c) + (t && !t.hidden ? cardValue(t) : 12); }
    else if (pv.curse) v = pv.blank ? 0 : -14; // 헛패는 버릴 피와 값이 같다: 짝 없는 패를 버리느니 이것을 낸다
    else if (pv.self) v = 10 + cardValue(c);
    else v = -cardValue(c) + (pan.hand.filter((h) => h.month === c.month).length >= 2 ? 6 : 0);
    if (top && top === c.month && pv.kind !== 'bomb' && pv.kind !== 'sweep') v += pv.kind === 'none' || pv.ttadakChance ? 60 : game.has('gourd') ? 40 : -40;
    if (pv.call) v = BOT.set.call - cardValue(c) / 2; if (set.수비 && pv.kind !== 'unknown') { const got = [c, ...pan.floor.filter((f) => pv.targets.includes(f.uid) && !f.hidden)]; if (pv.targets.length && foes.some((g) => !g.bossId && got.some((x) => game._wants(g.plan, x)))) v += BOT.set.guard; }
    if ((pv.kind !== 'none' && pv.kind !== 'unknown')) {
      const got = pv.handUids ? pan.hand.filter((h) => pv.handUids.includes(h.uid)) : [c]; for (const f of pan.floor) if (pv.targets.includes(f.uid) && !f.hidden) got.push(f);
      const cap = { gwang: pan.cap.gwang.slice(), yeol: pan.cap.yeol.slice(), tti: pan.cap.tti.slice(), pi: pan.cap.pi.slice() }; for (const x of got) cap[x.type].push(x);
      v += BOT.own * (gong ? BOT.gong : 1) * (set.냥 && pan.hand.length > SV.냥.hand ? BOT.set.nyang : 1) * (ownProgress(cap, set) - prog);
      for (const g of foes) if (got.some((x) => game._wants(g.plan, x))) v += BOT.block * (g.warn ? 4 : game.ghostNeed(g) - g.score <= g.plan.pts ? 1 + g.plan.got.length : 0.2) * (pan.go ? 2 : 1); // 앞선 놈의 족보를 깬다. 예고한 놈이 먼저다
    }
    if (quick && loom && pv.kind !== 'none' && pv.kind !== 'unknown' && [c, ...pan.floor.filter((f) => pv.targets.includes(f.uid))].some((x) => x.type === 'tti')) v += 12 + (foes.some((g) => g.warn) ? 40 : 0);
    if (smart && pv.kind !== 'unknown') { // 부적이 있으면 냈을 때의 점수를 엔진에 묻는다: 강탈·운수 월·버린 패의 배수까지 들어 있다
      const q = game.playPreview(c.uid, { take: pv.targets[0] }); if (q) { v += 30 * Math.log2(worth(q.sc) / now); const got = q.pan.cap, more = (k) => got[k].length - pan.cap[k].length;
        v += BOT.out * Math.min(5, q.out); if (loom && more('tti') > 0) v += 12 + (foes.some((g) => g.warn) ? 40 : 0); if (moon && more('gwang') > 0) v += 14; if (set.파산) v += BOT.set.broke * q.sc.ownKeys.filter((k) => !(pan.madeKeys || []).includes(k)).length; }
    }
    if (v > bestV) { bestV = v; best = c; }
  }
  return best;
}

/** 판세를 보고 조준을 고른다: 붉은 예고가 떴는데 지킬 피가 있거나 위급하면 역습, 백귀가 2점 안에 나면 1위 저격, 피가 모자라면 무작위, 아니면 피박 노리기 */
const floorOf = (pan, uid) => pan.floor.find((f) => f.uid === uid) || null;
export function botAim(game) {
  const pan = game.pan, th = game.threat(), pi = piCount(pan), left = th ? th.need - th.score : 9, a = game.aimPreview(true); if (!a) return 'top';
  const w = BOT.aim, sl = left <= 2 ? w[1] : left <= 4 ? w[1] / 2 : w[1] / 5, v = { top: a.top.slows * sl, random: pi < CFG.aimPoor ? a.random.steals * w[2] : a.random.cards * sl * BOT.aimCard + 0.01 * a.random.steals, pibak: Math.min(1.4, a.pibak.drops * w[3] * (pi >= 8 ? 1 : 0.4)) };
  for (const k in v) if (a[k].crit) v[k] += BOT.aimCrit;
  return Object.keys(v).sort((x, y) => v[y] - v[x])[0];
}

/** 이번에는 광을 파는 편이 나은가: 다음 자릿세가 모자라는데 광값이면 낼 수 있을 때. 폭탄이나 흔들기가 든 손이면 직접 친다 */
export function botLotto(game) {
  const info = game.lottoInfo(), pan = game.pan, rent = game.rentBase(game.nextRound); if (!info.own || game.nyang >= rent * BOT.lottoRent || game.nyang + info.fee < rent) return false;
  return !pan.shakes && !pan.hand.some((c) => game.preview(c.uid, { odds: false })?.kind === 'bomb');
}

/** 부적을 이득이 되는 순서로 늘어놓는다: +점·+배 왼쪽, ×배 오른쪽, 메아리는 가장 센 ×배 바로 왼쪽 */
export function botArrange(game) {
  const list = game.talismans.slice().sort((a, b) => orderWeight(a) - orderWeight(b) || TALISMAN_BY_ID[a.id].price - TALISMAN_BY_ID[b.id].price);
  const echo = list.filter((t) => t.id === 'echo'); const rest = list.filter((t) => t.id !== 'echo');
  if (echo.length && rest.length) { let k = rest.length - 1; while (k > 0 && !(SCORE[rest[k].id] && TALISMAN_BY_ID[rest[k].id].rarity < 4)) k--; rest.splice(k, 0, ...echo); }
  const want = rest.length ? rest : list;
  const at = (id, k) => { const i = want.findIndex((t) => t.id === id); if (i >= 0) { const [t] = want.splice(i, 1); want.splice(Math.min(want.length, k), 0, t); } };
  if (want.some((t) => t.id === 'sotdae') && want.length >= 3) { // 솟대: 같은 갈래 둘을 양옆에 세운다
    const by = {}; for (const t of want) if (t.id !== 'sotdae' && t.id !== 'echo') (by[TALISMAN_BY_ID[t.id].group] ||= []).push(t); const p = Object.values(by).find((l) => l.length >= 2);
    if (p) { const s = want.find((t) => t.id === 'sotdae'); for (const t of [s, p[0], p[1]]) want.splice(want.indexOf(t), 1); want.push(p[0], s, p[1]); }
  }
  at('totem', want.some((t) => t.id === 'sotdae') ? 0 : 99);
  const mill = want.find((t) => t.id === 'millstone'); // 맷돌: 줄이 차면 가장 헐한 부적을 먹이로 붙이고, 아니면 맨 끝에서 쉰다
  if (mill) { at('millstone', 99); const food = want.filter((t) => t !== mill && !t.debt && millFood([mill, t], 0)).sort((a, b) => TALISMAN_BY_ID[a.id].price - TALISMAN_BY_ID[b.id].price)[0]; if (food && want.length >= game.slots && !game.isFinal && TALISMAN_BY_ID[food.id].price <= 9000) { want.splice(want.indexOf(food), 1); want.push(food); } }
  want.forEach((t, i) => game.moveTalisman(t.uid, i));
}

/** 굿당 봇. rate(id) = 그 부적을 얼마나 탐내는가. 칸이 차면 가장 덜 탐나는 것을 팔고 바꾼다. */
export function botShop(game, { rate = (id) => TALISMAN_BY_ID[id].price, rerolls = 0, reserve = 1.3, order = null, specials = true, ops = true, books = true, jars = true, arrange = true } = {}) {
  const room = (w, price) => { // 칸이 차 있으면 가장 덜 탐나는 부적을 판다
    if (game.talismans.length < game.slots) return true; const worst = game.talismans.filter((t) => !t.debt).sort((a, b) => rate(a.id) - rate(b.id))[0];
    return !!worst && rate(worst.id) * 1.25 < w && (game.bok ?? (game.nyang-keep())) + game.sellPrice(worst.uid) >= price && game.sellTalisman(worst.uid).ok;
  };
  const open = () => { // 연 단지에서 하나를 고른다
    const jar = game.shop.jar; if (!jar) return; const best = jar.choices.map((c, k) => ({ c, k, w: c.kind === 'talisman' ? rate(c.id) : c.kind === 'book' ? game.stats.jokbo[c.id] || 0 : 1 })).sort((a, b) => b.w - a.w);
    for (const { c, k, w } of best) if ((c.kind !== 'talisman' || c.id === 'soulbond' || (w > 0 && room(w, 0))) && game.pickJar(k).ok) return; game.skipJar();
  };
  const keep = () => (game.isFinal ? 0 : game.rentBase(game.nextRound) * reserve);
  for (let spin = 0; ; spin++) {
    const list = game.shop.items.map((it, i) => ({ it, i, w: it.kind === 'talisman' ? rate(it.id) : (it.base ?? it.price) / 2 }));
    for (const f of game.fusions()) if (game.nyang - f.price >= keep()) game.fuse(f.id);
    list.sort(order || ((a, b) => b.w - a.w));
    for (const { it, i } of list) {
      if (it.sold || (it.kind === 'special' && !specials) || ((it.kind === 'compress' || it.kind === 'inscribe') && !ops) || (it.kind === 'book' && !books) || (it.kind === 'jar' && (!jars || (it.id === 'jar_yogoe' && game.specials.length >= game.pouchMax)))) continue;
      if (it.kind === 'talisman') {
        if (rate(it.id) <= 0) continue;
        if (it.id !== 'soulbond' && !room(rate(it.id), it.price)) continue;
        if ((game.bok ?? (game.nyang-keep())) >= it.price) game.buy(i);
      } else if (game.usesBok(it) ? game.bok < it.price : game.nyang - it.price < keep() || it.price > (game.nyang - keep()) * CFG.botSide) continue;
      else if (it.kind === 'compress' || it.kind === 'inscribe') { for (let m = 12; m >= 1; m--) if (game.buy(i, m).ok) break; } else { game.buy(i); open(); }
    }
    if (spin >= rerolls || game.nyang - game.rerollCost() < keep() * 1.3 || !game.reroll().ok) break;
  }
  if (arrange) botArrange(game);
}

/**
 * 한 런을 끝까지 자동으로 돌린다.
 * policy: { goLimit, gap, minHand, buy(false면 안 삼), shop(botShop 옵션), lotto(광을 팔 확률), lottoMin, aim(고정 조준이나 고르는 함수, 없으면 판세를 본다), mode, maxLoop(무한 모의전 제패 횟수 상한), stake, perma, locked, setup(game), preShop(game), onShop(game) }
 */
export function simulateRun(seed, policy = {}) {
  const game = new Game({ seed, mode: policy.mode || 'normal', perma: policy.perma, stake: policy.stake, locked: policy.locked, guardian: policy.guardian, heirloom: policy.heirloom, novice: policy.novice, rookie: policy.rookie, bonus: policy.bonus, wins: policy.wins, runs: policy.runs });
  if (policy.setup) policy.setup(game);
  const goLimitOf = typeof policy.goLimit === 'function' ? policy.goLimit : () => policy.goLimit ?? 2;
  let guard = 0;
  // 테스트가 명시한 무한 모드 반복 횟수만 제한한다. 실제 플레이에는 적용하지 않는다.
  const maxLoop = game.mode === 'endless' && Number.isInteger(policy.maxLoop) && policy.maxLoop > 0 ? policy.maxLoop : Infinity;
  const log = { rounds: [] };
  while (!game.over && game.loop < maxLoop && guard++ < (policy.maxPans || 400)) {
    const before = game.nyang;
    game.startRound();
    if (game.over) break;
    if (game.pan.phase === 'choice') { if (typeof policy.lotto === 'function') { if (policy.lotto(game)) game.chooseLottery(policy.lottoBet); } else if (policy.lotto && game.lottoInfo().own >= (policy.lottoMin || 1) && (policy.lotto >= 1 || game.rng.next() < policy.lotto)) game.chooseLottery(typeof policy.lottoBet === 'function' ? policy.lottoBet(game) : policy.lottoBet); if (game.pan.phase === 'choice') game.chooseFight(); }
    let t = 0, short = 0, gsN = 0;
    while (game.pan.phase !== 'ended' && !game.over && t++ < 300) {
      if (game.pan.phase === 'play') { if (policy.aim) game.setTarget(typeof policy.aim === 'function' ? policy.aim(game) : policy.aim); const c = botPickCard(game); if (!c) break; game.playCard(c.uid); }
      else if (game.pan.phase === 'gostop') {
        const th = game.threat(); const pv = game.stopPreview();
        const danger = th && (th.need - th.score <= (policy.gap ?? 1) || (policy.gap !== -99 && game.alive.some((g) => g.warn > 0))); // 예고한 놈이 보이면 고를 삼간다
        const allDead = pv.bankrupt >= game.aliveCount; if (game.canStop() && !game.isFinal) { gsN++; if (game.nyang + pv.sum < game.rentBase(game.roundAfter(pv.sum))) short++; } // 스톱하면 다음 자릿세가 모자라는가
        const poor = !game.isFinal && goLimitOf(game) > 0 && game.nyang + pv.sum < game.rentBase(game.roundAfter(pv.sum)) && game.pan.hand.length >= 1 && th.score < th.need; // 이대로 스톱하면 자릿세를 못 낸다. 한 번 더 외쳐 본다
        if (!game.canStop() || poor || (!allDead && game.pan.go < goLimitOf(game) && !danger && game.pan.hand.length >= (policy.minHand ?? 4))) game.go(); else game.stop();
      }
    }
    const r = game.pan.result || {};
    const row = { round: game.round, result: r.type, why: r.why, alive: game.aliveCount, nyang: game.nyang, net: game.nyang - before, score: r.type === 'stop' ? r.score.total : 0, bankrupt: r.bankrupt || 0, steals: game.pan.steals, turns: game.pan.turn, go: game.pan.go, broke: game.pan.broke, lean: game.pan.lean, ot: game.overtime, short, gsN };
    log.rounds.push(row);
    if (game.over) break;
    if (policy.preShop && game.shop) policy.preShop(game);
    if (policy.buy !== false && game.shop) botShop(game, policy.shop);
    row.tal = game.talismans.length; row.left = game.nyang; row.nextRent = game.isFinal ? 0 : game.rentFor(game.nextRound); // 굿당을 나설 때의 여유금
    if (policy.onShop) policy.onShop(game);
  }
  return { game, log, summary: game.summary() };
}
