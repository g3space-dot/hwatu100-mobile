/** 백귀 한 명의 스톱 확률. 화면마다 같은 반올림과 "드물게" 기준을 쓴다.
 * rare는 표본에서 잡지 못했어도 가능성이 남아 있는 백귀다. 전체 패배 확률과 구분한다. */
export const DG_FAINT = 0.005;
/** 2026-12-28 대표 확정: 33% 초과 구간은 체감 경고를 위해 실제보다 높게 표기 (33%초과→35%+, 60%→80%, 최대 99%·100% 초과 금지) */
export function displayRiskP(p) {
  if (!(p > 0) || !Number.isFinite(p)) return 0;
  if (p <= 0.33) return p;
  if (p >= 0.995) return 0.99;
  const boost = 0.02 + 0.18 * Math.min(1, (p - 0.33) / 0.27);
  return Math.min(0.99, p + boost);
}
export const pctTxt = (p) => { const d = displayRiskP(p); return d <= 0 ? '0%' : d >= 0.995 ? '100%' : `${Math.max(1, Math.round(d * 100))}%`; };
export const oddsTxt = (p, rare) => ((rare && p < 0.01) || (p > 0 && p < DG_FAINT) ? '드물게' : pctTxt(p));

/** 고를 부르면 먼저 날 몫. 두 확률이 반올림 뒤 같으면 한 번만 적는다. */
export function rivalOdds({ now = 0, next = 0, rare = false, stun = 0 }) {
  if (stun > 0) return '쉰다';
  if (!(now > 0 || next > 0 || rare)) return '';
  const a = oddsTxt(now, rare), b = oddsTxt(Math.max(now, next), rare);
  return a === b ? a : a + ' → ' + b;
}
