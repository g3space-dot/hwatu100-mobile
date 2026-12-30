// 업적 48개. 화투 48장과 하나씩 짝이 맞는다. 이룰 때마다 뒤집혀 있던 패가 앞면이 된다 (순수 데이터)
// now(m, g, c) 는 지금까지 이룬 만큼을 숫자로 돌려준다. goal 에 닿으면 이룬 것이다.
//   m = meta(저장 기록), g = 지금 판(없으면 null), c = meta.deedStat(업적만 따로 세는 숫자. src/ui/deeds.js 가 채운다)

const best = (m, g, k) => Math.max(m.stats[k] || 0, (g && g.stats && g.stats[k]) || 0);
const sum = (m, g, k) => (m.stats[k] || 0) + (g && !g.over && g.stats ? g.stats[k] || 0 : 0);
const flag = (k) => (m, g, c) => c[k] || 0;
const held = (g, f) => (g && g.talismans ? f(g.talismans) : 0);
const round = (m, g) => Math.max(m.stats.bestRound || 0, m.stats.wins ? 6 : 0, g ? (g.loop ? 6 : g.round || 0) : 0);
const stake = (m) => (m.stats.bestStakeWin ?? -1);
const d = (id, card, name, desc, goal, now, gift) => ({ id, card, name, desc, goal, now, gift });

/** 부적 정보를 묻는 함수. 데이터 파일끼리 얽히지 않게 화면 쪽에서 넣어 준다: setTaliInfo((id) => ({ rarity, group })) */
let info = () => ({}); export const setTaliInfo = (f) => { info = f; };

export const DEEDS = [
  // 1월 송학
  d('win1', 'c01_1', '백귀야행 제패', '처음으로 백귀야행을 제패한다', 1, (m) => m.stats.wins || 0, 10000),
  d('go3', 'c01_2', '세 번 외친 입', '한 판에 3고를 외친다', 3, (m, g) => best(m, g, 'bestGo'), 4000),
  d('steal1', 'c01_3', '피 맛', '피 강탈을 처음 터뜨린다', 1, (m, g) => (best(m, g, 'maxSteal') > 0 ? 1 : 0), 1000),
  d('stop1', 'c01_4', '첫 수금', '스톱을 외쳐 백귀들의 돈을 걷는다', 1, flag('stops'), 1000),
  // 2월 매조
  d('godori', 'c02_1', '새 다섯 마리', '고도리를 맞춘 판에서 스톱한다', 1, flag('godori'), 3000),
  d('go5', 'c02_2', '간이 배 밖으로', '한 판에 5고를 외친다', 5, (m, g) => best(m, g, 'bestGo'), 10000),
  d('go1', 'c02_3', '첫 고', '고를 처음 외친다', 1, (m, g) => best(m, g, 'bestGo'), 1000),
  d('tali1', 'c02_4', '부적쟁이', '부적을 처음 붙인다', 1, flag('tali'), 1000),
  // 3월 벚꽃
  d('stake3', 'c03_1', '저승길 세 고개', '저승 3단계를 제패한다', 3, (m) => Math.max(0, stake(m)), 30000),
  d('go7', 'c03_2', '미친 입', '한 판에 7고를 외친다', 7, (m, g) => best(m, g, 'bestGo'), 25000),
  d('round3', 'c03_3', '밤이 깊다', '3라운드에 닿는다', 3, round, 2000),
  d('round6', 'c03_4', '염라 앞에 앉다', '결승에 닿는다', 6, round, 5000),
  // 4월 흑싸리
  d('steal100', 'c04_1', '두견새 울 때', '강탈 한 번에 피 100장을 뜯는다', 100, (m, g) => best(m, g, 'maxSteal'), 5000),
  d('bust10', 'c04_2', '첫 곡소리', '스톱 한 번에 10명을 파산시킨다', 10, flag('bust'), 3000),
  d('daily1', 'c04_3', '오늘도 왔느냐', '오늘의 도전을 끝까지 친다', 1, flag('daily'), 2000),
  d('runs20', 'c04_4', '스무 번째 밤', '판을 스무 번 끝낸다', 20, (m) => m.stats.runs || 0, 5000),
  // 5월 난초
  d('samdan', 'c05_1', '세 빛깔 띠', '한 판에 홍단·청단·초단을 모두 맞춘다', 1, flag('dan3'), 10000),
  d('bust30', 'c05_2', '줄초상', '스톱 한 번에 30명을 파산시킨다', 30, flag('bust'), 8000),
  d('yogoe4', 'c05_3', '요괴 주머니', '요괴패 넉 장을 한꺼번에 지닌다', 4, flag('yogoe'), 5000),
  d('seal2', 'c05_4', '덱을 깎는 손', '한 런에 두 달을 봉인한다', 2, flag('seal'), 5000),
  // 6월 모란
  d('kin5', 'c06_1', '한집안', '같은 갈래 부적만 다섯 장을 붙인다', 5, (m, g, c) => Math.max(c.kin || 0, held(g, (t) => { const n = {}; for (const x of t) { const k = info(x.id).group; n[k] = (n[k] || 0) + 1; } return Math.max(0, ...Object.values(n)); })), 8000),
  d('score10k', 'c06_2', '만 점짜리 밤', '한 판에 10,000점을 낸다', 10000, (m, g) => best(m, g, 'bestScore'), 5000),
  d('rich', 'c06_3', '만석꾼', '10만 냥을 손에 쥔다', 100000, flag('rich'), 8000),
  d('boss10', 'c06_4', '열 보스의 목', '보스 열 명을 모두 한 번씩 넘긴다', 10, (m, g, c) => ['eoduksini', 'dokkaebi', 'gumiho', 'reaper', 'yeomra', 'jangsan', 'taxman', 'mulgwi', 'dalgyal', 'dueoksini'].filter((id) => c.boss?.[id]).length, 20000),
  // 7월 홍싸리
  d('bomb3', 'c07_1', '멧돼지 돌진', '한 판에 폭탄 세 방을 터뜨린다', 3, flag('bombs'), 8000),
  d('bust60', 'c07_2', '떼초상', '스톱 한 번에 60명을 파산시킨다', 60, flag('bust'), 20000),
  d('bare', 'c07_3', '맨손', '부적 없이 3라운드를 넘긴다', 1, flag('bare'), 12000),
  d('nick', 'c07_4', '턱걸이', '자릿세를 내고 500냥도 남지 않는다', 1, flag('nick'), 5000),
  // 8월 공산
  d('sipgwang', 'c08_1', '달이 열 개', '한 판에 광 열 장을 모은다', 10, flag('gwang'), 15000),
  d('steal500', 'c08_2', '기러기 떼', '강탈 한 번에 피 500장을 뜯는다', 500, (m, g) => best(m, g, 'maxSteal'), 15000),
  d('baekpi', 'c08_3', '백피', '한 판에 피 100장을 모은다', 100, flag('pi'), 5000),
  d('pi500', 'c08_4', '핏빛 바다', '한 판에 피 500장을 모은다', 500, flag('pi'), 15000),
  // 9월 국화
  d('gods6', 'c09_1', '여섯 신을 모신 몸', '몸주신 여섯으로 한 번씩 제패한다', 6, (m) => Object.values(m.guardians || {}).filter((x) => x && x.wins > 0).length, 60000),
  d('score1m', 'c09_2', '백만 점짜리 밤', '한 판에 100만 점을 낸다', 1e6, (m, g) => best(m, g, 'bestScore'), 20000),
  d('beat', 'c09_3', '한 끗 차이', '백귀가 스톱까지 1점 남았을 때 먼저 스톱한다', 1, flag('beat'), 6000),
  d('dokbak', 'c09_4', '독박 쓰고도', '독박을 쓴 라운드를 살아서 넘긴다', 1, flag('dokbak'), 8000),
  // 10월 단풍
  d('legend3', 'c10_1', '전설 셋', '전설 부적 세 장을 한꺼번에 붙인다', 3, (m, g, c) => Math.max(c.legend || 0, held(g, (t) => t.filter((x) => info(x.id).rarity === 3).length)), 15000),
  d('score100m', 'c10_2', '1억 점짜리 밤', '한 판에 1억 점을 낸다', 1e8, (m, g) => best(m, g, 'bestScore'), 50000),
  d('taboo3', 'c10_3', '금기 셋', '금기 부적 세 장을 한꺼번에 붙인다', 3, (m, g, c) => Math.max(c.taboo || 0, held(g, (t) => t.filter((x) => info(x.id).rarity === 4).length)), 15000),
  d('revive', 'c10_4', '저승 문턱', '죽었다가 되살아나 그 라운드를 넘긴다', 1, flag('revive'), 8000),
  // 11월 오동
  d('stake5', 'c11_1', '저승의 주인', '저승 5단계를 제패한다', 5, (m) => Math.max(0, stake(m)), 100000),
  d('bank1000', 'c11_2', '천 명의 원한', '백귀를 모두 1,000명 파산시킨다', 1000, (m, g) => sum(m, g, 'bankrupt'), 12000),
  d('bank5000', 'c11_3', '오천 명의 원한', '백귀를 모두 5,000명 파산시킨다', 5000, (m, g) => sum(m, g, 'bankrupt'), 40000),
  d('lotto1', 'c11_4', '오늘의 행운', '오늘의 점괘에서 삼광을 모두 맞힌다', 1, flag('lotto1'), 15000),
  // 12월 비
  d('heir', 'c12_1', '할머니의 후계자', '나머지 업적 마흔일곱 장을 모두 뒤집는다', 47, (m) => Object.keys(m.deeds || {}).filter((k) => k !== 'heir').length, 200000),
  d('loop3', 'c12_2', '끝없는 밤', '무한 백귀야행 3회차에 닿는다', 3, (m, g) => Math.max(m.stats.bestLoop || 0, g && g.mode === 'endless' ? (g.loop || 0) + 1 : 0), 30000),
  d('unseal10', 'c12_3', '봉인을 깨는 손', '봉인된 부적 열 장을 푼다', 10, (m) => Object.keys(m.unlocked || {}).length, 8000),
  d('tali100', 'c12_4', '부적 백 장', '부적 100종을 모두 푼다', 100, flag('open'), 60000),
];
export const DEED_BY_ID = Object.fromEntries(DEEDS.map((x) => [x.id, x]));

/** 업적 화투판의 족보. 석 장을 모두 뒤집으면 덤을 준다 */
export const DEED_SETS = [
  { id: 'hong', name: '홍단', desc: '고를 외치는 업적 셋', need: ['go3', 'go5', 'go7'], gift: 10000 },
  { id: 'godori', name: '고도리', desc: '새를 부리는 업적 셋', need: ['godori', 'steal100', 'steal500'], gift: 10000 },
  { id: 'cho', name: '초단', desc: '파산시키는 업적 셋', need: ['bust10', 'bust30', 'bust60'], gift: 10000 },
  { id: 'cheong', name: '청단', desc: '점수를 내는 업적 셋', need: ['score10k', 'score1m', 'score100m'], gift: 15000 },
];
