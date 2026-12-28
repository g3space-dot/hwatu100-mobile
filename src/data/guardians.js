// 시작한 도전의 비용과 손패를 유지한다. 이전 저장은 guardianVersion 필드가 없다.
export const LEGACY_GD = {
  sansin: { gwang: 1, nyang: 0.5, rent: 1.8 }, yongwang: { steal: 60, rent: 1.2 }, dokkaebi: { talisman: 'bangmangi', bombs: 1, hand: -1, rent: 2 }, bari: { slots: 1, shop: 4 }, pangwan: { banish: 2, need: -2 },
};
export const GD_R97 = {
  sansin: { gwang: 1 }, yongwang: { steal: 60 },
  dokkaebi: { talisman: 'bangmangi', roundBombs: 1 },
  bari: LEGACY_GD.bari, pangwan: LEGACY_GD.pangwan,
};
export const GD = { ...GD_R97, bari: { bokX: 2 }, pangwan: { guardGo: true } };
const g = (id, name, perk, cost, unlockText, open, detail = '') => ({ id, name, perk, cost, unlockText, img: `assets/guardians/g_${id}.png`, open, detail });
export const GUARDIANS = [
  g('halmi', '삼신할미', '기본 화투로 시작한다', '없음', '처음부터 함께한다', () => true, '추가 효과 없이 기본 규칙으로 친다'),
  g('sansin', '산신령', `매판 광 ${GD.sansin.gwang}장을 먹고 시작한다`, '없음', '기본 난이도 제패', s => (s.bestStakeWin ?? -1) >= 0, '비광을 뺀 광 중 무작위 한 장'),
  g('yongwang', '용왕', `강탈할 때마다 피 ${GD.yongwang.steal}장 추가`, '없음', '저승길 1 제패', s => (s.bestStakeWin ?? -1) >= 1, '따닥은 그대로 상대마다 피 1장씩'),
  g('dokkaebi', '도깨비 대왕', `도깨비 방망이로 시작하고 매판 폭탄패 ${GD.dokkaebi.roundBombs}장 추가`, '없음', '저승길 2 제패', s => (s.bestStakeWin ?? -1) >= 2, '받은 폭탄패는 그 판에만 쓴다'),
  g('bari', '바리공주', `매판 수집하는 복전 ×${GD.bari.bokX}`, '없음', '저승길 3 제패', s => (s.bestStakeWin ?? -1) >= 3, '기본 10복전 · 이기면 총 16복전'),
  g('pangwan', '최판관', '고 뒤 백귀의 스톱을 전부 막는다', '없음', '저승길 4 제패', s => (s.bestStakeWin ?? -1) >= 4, '매판 끝까지 보호 · 점수 미달 제외'),
];
export const GUARDIAN_BY_ID = Object.fromEntries(GUARDIANS.map((x) => [x.id, x]));
// 구판의 달성 조건은 저장을 처음 옮길 때만 판정한다. 이후의 파산 수나 승패로 다시 열리지 않는다.
export function previousGuardians(m) {
  const s = m.stats || {};
  return { sansin: s.runs > 0, yongwang: s.bestRound >= 4, dokkaebi: s.bestBust >= 30,
    bari: s.wins > 0, pangwan: s.bestStakeWin >= 1 };
}
export function guardianOpen(x, m) {
  const d = GUARDIAN_BY_ID[typeof x === 'string' ? x : x?.id];
  if (!d) return false;
  const bestStakeWin = m?.stakeMax == null ? m?.stats?.bestStakeWin ?? -1 : m.stakeMax - 1;
  return d.open({ bestStakeWin }) || m?.guardianLegacy?.[d.id] === true;
}
