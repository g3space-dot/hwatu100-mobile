// 부적 각인첩 (Balatro Gold Stickers) — 100부적 × 5도장 = 500칸 영구 마스터리 (순수 명예·시각 각인, 성능 인플레 0%)
import { TALISMANS, TALISMAN_BY_ID } from './data/relics.js?v=r351';
import { SINMUL_BY_ID } from './data/growth.js?v=r351';

export const SEAL_DEFS = [
  { id: 'clear',    name: '첫 굿',    short: '제패',    desc: '이 부적을 보유한 채 백귀야행 제패',          tier: 1 },
  { id: 'hell',     name: '저승행',   short: '저승3+',  desc: '저승 3단계 이상에서 보유한 채 제패',          tier: 2 },
  { id: 'flawless', name: '무패',     short: '무패',    desc: '백귀 스톱을 한 번도 허용하지 않고 제패',      tier: 3 },
  { id: 'overkill', name: '한계돌파', short: '400%+',   desc: '한계돌파 400% 이상 달성한 런에서 제패',       tier: 4 },
  { id: 'grand',    name: '무간',     short: '무간',    desc: '저승 5단계 또는 진(眞) 염라대왕 제패',        tier: 5 },
];

export const SEAL_BY_ID = Object.fromEntries(SEAL_DEFS.map((s) => [s.id, s]));
export const MAX_SEALS_TOTAL = TALISMANS.length * SEAL_DEFS.length; // 100 × 5 = 500

/** 특정 부적이 획득한 각인 키 배열 반환 */
export function sealsOf(meta, taliId) {
  const rec = meta?.talismanSeals?.[taliId];
  if (!rec || typeof rec !== 'object') return [];
  return SEAL_DEFS.map((s) => s.id).filter((k) => !!rec[k]);
}

/** 부적의 마스터리 등급 (0: 없음, 1: 1~2각인, 3: 3~4각인 황동테, 5: 5각인 완전 각인) */
export function masteryTier(meta, taliId) {
  const n = sealsOf(meta, taliId).length;
  return n >= 5 ? 5 : n >= 3 ? 3 : n >= 1 ? 1 : 0;
}

/** 전체 각인 수 집계 [획득 수, 500] 및 완전 각인 부적 수 */
export function sealSummary(meta) {
  let earned = 0, mastered = 0, touched = 0;
  for (const t of TALISMANS) {
    const n = sealsOf(meta, t.id).length;
    if (n > 0) touched++;
    if (n >= SEAL_DEFS.length) mastered++;
    earned += n;
  }
  return { earned, total: MAX_SEALS_TOTAL, mastered, touched };
}

/** 제패 런 정산 시 보유 부적(신물 재료 포함)에 새 각인을 판정·기록하고, 신규 획득 목록을 반환한다 */
export function awardRunSeals(meta, game, summary) {
  if (!meta || !game || !summary?.win) return [];
  const store = (meta.talismanSeals ||= {});
  const st = summary.stats || game.stats || {};
  const stake = game.stake | 0;
  // KEI M-2: 이승 고박 대납(charge) 및 12건 상한 누락 방지를 위해 전용 ghostStops 카운터 우선 판정
  const hadGhostStop = (st.ghostStops | 0) > 0
    || (Array.isArray(st.losses) && st.losses.some((l) => l && l.type === 'ghostStop' && (l.lost || 0) > 0));
  const ok400 = (st.bestOverkillPct | 0) >= 400 || (st.bestOverkillTier | 0) >= 3;
  const isGrand = stake >= 5 || game.trueYeomraP2?.stage === 'defeated';

  const earnedKeys = ['clear'];
  if (stake >= 3) earnedKeys.push('hell');
  if (!hadGhostStop) earnedKeys.push('flawless');
  if (ok400) earnedKeys.push('overkill');
  if (isGrand) earnedKeys.push('grand');

  // KEI M-4: 결승 직전 갈아끼우기 방지 — 총 3판 이상 치른 런에서는 3판 이상 함께 뛴 부적만 각인
  const totalPans = st.pans | 0;
  const ids = new Set();
  for (const t of (game.talismans || [])) {
    if (!t?.id) continue;
    if (totalPans >= 3 && t.boughtPan !== undefined && (totalPans - (t.boughtPan | 0)) < 3) continue;
    if (TALISMAN_BY_ID[t.id]) ids.add(t.id);
    const sm = SINMUL_BY_ID[t.id];
    if (sm?.from) for (const srcId of sm.from) if (TALISMAN_BY_ID[srcId]) ids.add(srcId);
  }

  const fresh = [];
  for (const id of ids) {
    const row = (store[id] ||= {});
    for (const k of earnedKeys) {
      if (!row[k]) {
        row[k] = 1;
        fresh.push({ taliId: id, taliName: TALISMAN_BY_ID[id]?.name || id, sealId: k, sealName: SEAL_BY_ID[k]?.name || k });
      }
    }
  }
  return fresh;
}
