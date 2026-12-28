// 오늘의 광팔이 로또의 셈. 화면을 모르는 순수한 규칙이라 시험이 바로 부른다.
/** 파는 광 석 장. 맞은 자리에는 반드시 제 광이 선다 */
export const DAILY = ['c01_1', 'c03_1', 'c08_1'];
/** 빗나간 자리에 서는, 팔지 않은 광 */
export const MISSED = ['c11_1', 'c12_1'];
/** 진척도별 매일 복권 당첨금 배수 표 (1차 염라 제패 및 저승길 1~5단계 해금 연동) */
export const DAILY_TIERS = [
  { mult: 1, label: '첫 도전 기본' },
  { mult: 2, label: '1차 제패 · 저승 1단계' },
  { mult: 4, label: '저승 2단계 해금' },
  { mult: 8, label: '저승 3단계 해금' },
  { mult: 15, label: '저승 4단계 해금' },
  { mult: 30, label: '저승 5단계(무간) 해금' },
];
/** 메타 진척도(stakeMax, stats.wins)에 따른 매일 복권 보상 등급 */
export function dailyTier(meta) {
  const sm = Math.max(0, Math.min(5, (meta?.stakeMax | 0) || 0));
  const wins = (meta?.stats?.wins | 0) || 0;
  const idx = sm > 0 ? sm : (wins > 0 ? 1 : 0);
  const t = DAILY_TIERS[idx] || DAILY_TIERS[0];
  return { idx, mult: t.mult, label: t.label, next: DAILY_TIERS[idx + 1] || null };
}
/** 모바일 7일 연속 출석 보상 테이블 (진척도 배수 mult와 곱해져 시주함·공덕으로 즉시 지급) */
export const ATTEND_DAYS = [
  { day: 1, nyang: 3000, merit: 2, label: '3천냥' },
  { day: 2, nyang: 5000, merit: 3, label: '5천냥' },
  { day: 3, nyang: 8000, merit: 6, label: '8천냥+공덕' },
  { day: 4, nyang: 10000, merit: 4, label: '1만냥' },
  { day: 5, nyang: 15000, merit: 8, label: '1.5만+공덕' },
  { day: 6, nyang: 20000, merit: 6, label: '2만냥' },
  { day: 7, nyang: 40000, merit: 20, mult: 2, label: '대박 ×2!' },
];
/** 현재 7일 출석 진행도(0~6). 오늘 이미 수령했으면 done=true */
export function attendanceState(meta, today) {
  const done = meta?.dailyLotto === today;
  const raw = Math.max(0, (meta?.attendStreak | 0) || 0);
  const idx = done ? Math.max(0, (raw - 1) % 7) : (raw % 7);
  return { idx, done, day: idx + 1, reward: ATTEND_DAYS[idx] };
}
/** 석 장을 돌린다. 맞음은 자리마다 따로 확률 p 로 먼저 정하고, 그림은 그 결과를 따라간다. [{ id 서는 그림, hit }] */
export function dailyReels(p, rnd = Math.random) {
  const hits = DAILY.map(() => rnd() < p), a = rnd() < 0.5 ? 0 : 1, odd = Math.min(2, Math.floor(rnd() * 3)); let k = 0;
  // 셋 다 빗나가면 한 장은 다른 광이라 석 장이 같아 보이지 않는다. 둘이 빗나가면 서로 다르다
  const lost = hits.some(Boolean) ? () => MISSED[(a + k++) % 2] : () => MISSED[k++ === odd ? 1 - a : a];
  return hits.map((hit, i) => ({ id: hit ? DAILY[i] : lost(), hit }));
}
