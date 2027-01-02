// 한계돌파 의식(Overkill), 연승 무속 칭호, 빌드 족자 기록·별명·도전장 순수 로직 (점수·경제·AI 로직 무변경)
import { CFG } from './engine.js?v=r351';
import { TALISMAN_BY_ID, groupTitle } from './data/relics.js?v=r351';
import { SINMUL_BY_ID } from './data/growth.js?v=r351';
import { GUARDIANS } from './data/guardians.js?v=r351';
import { tabooMasteryTitle } from './data/taboo.js?v=r351';

const ALL_TALI = { ...SINMUL_BY_ID, ...TALISMAN_BY_ID };

/** Duet W4 L-1 / KEI W6 L-5: 규칙·밸런스 판본 상수 — 공정 도전장 판본 일치 판정에 단일 진실원천으로 사용 */
export const RULE_VER = 'r351-w6';

/** KEI M-1: 32비트 비트연산(| 0) 오버플로(21.4억 초과 절단) 방지용 안전한 양의 정수 변환 */
export function safePosInt(n) {
  const x = Math.round(Number(n));
  return Number.isSafeInteger(x) && x > 0 ? x : 0;
}

/** Duet W5 M-1: 비-ASCII(한글 등) 시드를 UTF-8 base64url로 압축(한글 24자+전체조건 202B → V10 QR 수납, 11자 → V8 4px 셀) */
export function encodeSeedB64Url(str) {
  const bytes = new TextEncoder().encode(String(str ?? ''));
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decodeSeedB64Url(b64) {
  try {
    const clean = String(b64 ?? '').trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!clean || /[^A-Za-z0-9+/=]/.test(clean)) return '';
    const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
    const bin = atob(clean + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch { return ''; }
}

// 360런(1,400+ 스톱) 실측 캘리브레이션:
// Tier 1(150%+): ~12% · Tier 2(250%+): ~6% · Tier 3(400%+): ~3.5~4.5% · Tier 4(750%+): <1% (런당 ~0.2~0.3회)
export const OVERKILL_TIERS = [
  { tier: 0, pct: 0,   label: '',                  short: '',          silenceMs: 0,   impactFreezeMs: 0,   grannyLine: '' },
  { tier: 1, pct: 150, label: '굿판이 달아오른다', short: '달아오름',  silenceMs: 0,   impactFreezeMs: 0,   grannyLine: '슬슬 손이 풀리는구나!' },
  { tier: 2, pct: 250, label: '백귀가 술렁인다',   short: '백귀 술렁', silenceMs: 0,   impactFreezeMs: 0,   grannyLine: '저것들 얼굴 새파래진 것 좀 보거라!' },
  { tier: 3, pct: 400, label: '한계돌파!!',         short: '한계돌파!', silenceMs: 740, impactFreezeMs: 0,   grannyLine: '오늘 굿판, 제대로 터졌구나!!' },
  { tier: 4, pct: 750, label: '염라가 고개를 든다!!', short: '염라 강림!', silenceMs: 880, impactFreezeMs: 180, grannyLine: '오늘 굿판, 제대로 놀았네!' },
];

// Muse L-2: 한계돌파 3~4단계 비중복 할머니 대사 풀 (6종 × 2단계)
export const OVERKILL_GRANNY_LINES = {
  3: [
    '오늘 굿판, 제대로 터졌구나!!',
    '허허, 저 백귀들 혼이 쏙 빠졌네!',
    '이 손끝 좀 보거라! 패가 불을 뿜는다!',
    '장부 종이가 모자라겠다, 어서 긁어모아라!',
    '할미 생전 이런 판은 손에 꼽는구나!',
    '방울 소리가 저승 문턱까지 울리겠다!!',
  ],
  4: [
    '오늘 굿판, 제대로 놀았네!',
    '염라가 저승 장부를 덮고 고개를 드는구나!!',
    '백 년 묵은 도깨비도 네 앞에선 꼬리 내리겠다!',
    '이건 굿이 아니다, 천지를 뒤집는 대제사구나!!',
    '저승길 등불이 죄다 네 편으로 기울었다!',
    '내 후계자답다! 이 밤의 주인은 너로구나!!',
  ],
};

let _lastGrannyLine = '';
export function pickOverkillGrannyLine(tier, prev = _lastGrannyLine) {
  const pool = OVERKILL_GRANNY_LINES[tier >= 4 ? 4 : 3] || OVERKILL_GRANNY_LINES[3];
  const cand = pool.filter((l) => l !== prev);
  const chosen = cand[Math.floor(Math.random() * cand.length)] || pool[0];
  _lastGrannyLine = chosen;
  return chosen;
}

// 라운드별(1~6라운드 명시적 1-기반 맵 · Muse W4 L-2) 실전 점수 백분위 기반 지수 캘리브레이션
// Duet W4 M-5 + Muse W4 H-2: 6라운드 결승(귀기 5단)에서도 강빌드 일격이 10~20% 피날레 폭발하도록 6R 기준 12,000으로 균형 조정
// 목표 빈도: 숙련 Tier 3 ≈ 3~5% (0.25~0.35/런), Tier 4 ≈ 1.5~2.2% (0.12~0.16/런)
const ROUND_REF_BY_ROUND = { 1: 520, 2: 1400, 3: 2600, 4: 3800, 5: 8500, 6: 6500 };

export const STREAK_TITLES = [
  { tier: 6, min: 10, title: '무간 대무당' },
  { tier: 5, min: 7,  title: '삼도천 파계승' },
  { tier: 4, min: 5,  title: '황동 백귀왕' },
  { tier: 3, min: 3,  title: '옻칠 도깨비' },
  { tier: 2, min: 2,  title: '붉은 부적사' },
  { tier: 1, min: 1,  title: '초심 무당' },
];

/** 연승 수에 따른 무속 칭호 (현재 연승 우선, 끊겨도 최고 도달 칭호 영구 유지) */
export function shamanTitle(winStreak = 0, bestWinStreak = 0) {
  const cur = Math.max(0, winStreak | 0);
  const best = Math.max(cur, bestWinStreak | 0);
  const hit = STREAK_TITLES.find((t) => cur >= t.min);
  if (hit) return { ...hit, active: true, streak: cur, best };
  const peak = STREAK_TITLES.find((t) => best >= t.min);
  if (peak) return { ...peak, active: false, streak: cur, best };
  return { tier: 0, min: 0, title: '', active: false, streak: 0, best: 0 };
}

/** 라운드·단계별 한계돌파 기준 점수(refScore) 계산 (KEI M-6: auraMul 제거 · Duet M-5/Muse H-2: 결승 피날레 기준선 균형) */
export function overkillRefScore(game) {
  if (!game) return 580;
  const r = Math.max(1, Math.min(CFG.finalRound, game.round | 0 || 1));
  const stakeMul = 1 + 0.06 * Math.max(0, game.stake | 0);
  let ref = Math.round((ROUND_REF_BY_ROUND[r] || 6500) * stakeMul);
  if (game.isFinal && !game.finalGoal) {
    try {
      const alive = game.alive || [];
      const rate = Math.max(1, Number(game.rate) || 1);
      const killRef = (game.killScore && game.pan && game.pan.phase !== 'ended' ? game.killScore() : 0)
        || Math.ceil(Math.max(0, ...alive.map((g) => g.nyang || 0)) / rate);
      if (killRef > 0) ref = Math.max(ref, Math.min(11000, Math.round(killRef * 0.11)));
    } catch {}
  }
  return Math.max(360, ref);
}

/** 판 기준치 대비 초과 달성률(pct)과 한계돌파 의식 단계(0~4), 2단 근접 구간(85~92% 근접 / 93~99% 임박!), 1200%+ 오버플로를 계산한다. */
export function overkillInfo(game, scoreTotal = 0, _sumNyang = 0) {
  const sc = Math.max(0, Number(scoreTotal) || 0);
  if (!game || sc <= 0) {
    return { ...OVERKILL_TIERS[0], pct: 0, refScore: 580, nearNext: false, nearStage: 0, nextPct: 150, nextLabel: '달아오름', overflow: false };
  }

  const refScore = overkillRefScore(game);
  const pct = Math.min(99999, Math.round((sc / refScore) * 100));

  let chosen = OVERKILL_TIERS[0];
  for (const t of OVERKILL_TIERS) {
    if (pct >= t.pct) chosen = t;
  }
  const nextTier = OVERKILL_TIERS[chosen.tier + 1] || null;
  const nearStage = nextTier && pct < nextTier.pct
    ? (pct >= Math.round(nextTier.pct * 0.93) ? 2 : pct >= Math.round(nextTier.pct * 0.85) ? 1 : 0)
    : 0;
  const nearNext = nearStage > 0;
  const overflow = pct >= 1200;

  return {
    ...chosen,
    label: overflow ? '염라가 일어선다!!' : chosen.label,
    short: overflow ? '천지개벽!!' : chosen.short,
    pct,
    refScore,
    nearNext,
    nearStage,
    nextPct: nextTier ? nextTier.pct : 1200,
    nextLabel: nextTier ? nextTier.short : '천지개벽',
    overflow,
  };
}

/** 족자 공유용 화제성 빌드 별명 자동 생성 (순수 한국어) */
export function buildNickname(rec) {
  if (!rec) return '백귀야행 도전자';
  if ((rec.bestOverkillPct | 0) >= 1200) return '천지를 뒤집은 무간 초신성';
  if (rec.bestOverkillTier >= 4) return '염라를 놀라게 한 초신성';
  if (rec.avenged) return '피의 설욕을 이룬 복수귀';
  if (rec.win && (rec.winStreak | 0) >= 5) return `${rec.winStreak}연승 무패 대무당`;
  if ((rec.altarUsed | 0) >= 2) return '재에서 피어난 제단 파계승';
  if ((rec.ghostAura | 0) >= 4) return '귀기 만개 · 백귀 지배자';
  if (rec.bestOverkillTier >= 3) return '굿판을 찢은 한계돌파 덱';
  if ((rec.bestGo | 0) >= 4) return `${rec.bestGo}고 광기의 승부사`;
  if ((rec.sets || []).length >= 2) return `${rec.sets[0]}·${rec.sets[1]} 쌍합 빌드`;
  if ((rec.sets || []).length === 1) return `${rec.sets[0]} 극대화 편성`;
  if (rec.pactName && rec.pact && rec.pact !== 'none') return `${rec.pactName.replace(/\s*의\s*대?서약$/, '')} 서약사`;
  if ((rec.bankrupt | 0) >= 80) return '백귀 싹쓸이 저승사자';
  return rec.win ? '새벽을 뚫은 백귀 제패자' : '한 끗 차이의 밤 도전자';
}

/** Muse L-1: 빌드 별명 신선도 유지 — 후보 별명 순환 목록 (교체/숨김용) */
export function nicknameChoices(rec) {
  const base = buildNickname(rec);
  const extras = [];
  if (rec?.guardianName) extras.push(`${rec.guardianName}의 밤길 동반자`);
  if (rec?.pactName && rec.pact && rec.pact !== 'none') extras.push(`${rec.pactName.replace(/\s*의\s*대?서약$/, '')} 서약사`);
  if ((rec?.bestGo | 0) >= 2) extras.push(`${rec.bestGo}고 불나방 승부사`);
  if ((rec?.bankrupt | 0) >= 50) extras.push(`백귀 ${rec.bankrupt}명 파산장부`);
  extras.push(rec?.win ? '옻칠 화투방의 야행 지배자' : '내일 다시 뜰 새벽 화투꾼');
  extras.push('황동 방울 울린 굿판 전설');
  return [...new Set([base, ...extras])].slice(0, 5);
}

/** 족자 기본 한 줄 서사 (플레이어가 직접 편집 가능) */
export function defaultScrollEpitaph(rec) {
  if (!rec) return '';
  if (rec.avenged) return `「${rec.avenged}」에게 설욕하고 굿판을 지배했다!`;
  if (rec.win && rec.bestOverkillTier >= 4) return `한계돌파 ${rec.bestOverkillPct}% — 염라마저 고개를 들었다!`;
  if (rec.win && rec.bestOverkillTier >= 3) return `한계돌파 ${rec.bestOverkillPct}% — 이 빌드 앞에 백귀 99명이 무릎 꿇었다.`;
  if (rec.win && (rec.altarUsed | 0) > 0) return `부적 ${rec.altarUsed}장을 제단에 바치고 새벽을 뚫었다.`;
  if (rec.win) return '백귀 99명을 꺾고 새벽까지 버텨 냈다.';
  if (rec.nemesis) return `「${rec.nemesis}」 앞에서 쓰러졌다 — 이 시드, 너도 깨 보거라.`;
  return '아쉬운 한 끗 — 같은 시드로 다시 맞서 보거라.';
}

/** 정산 시 경량 빌드 족자 레코드 생성 (~420 bytes, localStorage 안전) */
export function buildScrollRecord(game, summary, meta, settled = {}) {
  const st = summary?.stats || game?.stats || {};
  const wonScore = st.tookScore != null ? st.tookScore : (st.bestScore || 0);
  const bestGo = st.tookScore != null ? (st.tookGo | 0) : (st.bestGo | 0);
  const gid = typeof game?.guardian === 'object' ? game.guardian?.id : (game?.guardian || 'halmi');
  const gInfo = GUARDIANS.find((x) => x.id === gid) || GUARDIANS[0];
  const rawTalis = (game?.talismans?.length ? game.talismans : summary?.talismans || [])
    .filter((t) => t && ALL_TALI[t.id]);
  const mvpId = settled?.mvp?.id || null;
  const sortedIds = [...rawTalis]
    .sort((a, b) => (b.id === mvpId ? 1 : 0) - (a.id === mvpId ? 1 : 0) || (b.gain || 0) - (a.gain || 0))
    .map((t) => t.id)
    .slice(0, 6);
  const sets = (game?.setInfo?.() || []).filter((x) => x.on).map((x) => groupTitle(x.group)).slice(0, 3);
  const streak = meta?.stats?.winStreak | 0;
  const bestStreak = meta?.stats?.bestWinStreak | 0;
  const titleObj = shamanTitle(streak, bestStreak);
  const c = summary?.cause || {};
  const panRes = game?.pan?.result || {};
  const nemesisName = !summary?.win
    ? (c.name || (panRes.type === 'ghostStop' ? panRes.name : '') || (c.type === 'dawn' ? '첫닭의 새벽' : c.type === 'rent' ? '자릿세 미납' : ''))
    : '';
  const roundLabel = game?.round >= CFG.finalRound ? '결승' : game?.hunt ? `${Math.max(1, game.handNo || 1)}번째 판` : `${Math.max(1, game?.round || 1)}라운드`;
  const reason = summary?.win
    ? (game?.trueYeomraP2?.stage === 'defeated' ? '진(眞) 염라대왕 격파' : game?.yeomraP2?.stage === 'shatter' ? '염라대왕 1차 격파' : '백귀야행 완전 제패')
    : `${roundLabel} · ${nemesisName || (summary?.reason || '패배')}`;

  const safeWon = safePosInt(wonScore);
  const safeGoal = safePosInt(game?._challengeGoal);
  const rec = {
    v: 3,
    ver: RULE_VER,
    fair: !!game?._fairChallenge,
    ts: Date.now(),
    seed: String(game?.seed || ''),
    mode: game?.mode || 'normal',
    stake: game?.stake | 0,
    win: !!summary?.win,
    rank: summary?.rank | 0,
    loop: summary?.loop | 0,
    guardian: gInfo.id,
    guardianName: gInfo.name,
    pact: game?.pact?.id || null,
    pactName: game?.pact?.name || '',
    taboo: game?.taboo?.id || null,
    tabooName: game?.taboo?.name || '',
    tabooTitle: tabooMasteryTitle(meta).title,
    ghostAura: game?.ghostAura | 0,
    altarUsed: game?.altarUsed | 0,
    bestScore: safeWon,
    bestGo,
    bankrupt: st.bankrupt | 0,
    bestOverkillPct: st.bestOverkillPct | 0,
    bestOverkillTier: st.bestOverkillTier | 0,
    winStreak: streak,
    title: titleObj.title,
    mvpId,
    talismans: sortedIds,
    sets,
    nemesis: nemesisName,
    avenged: st.nemesisAvenged || '',
    reason,
    memo: '',
    challengeGoal: safeGoal,
    counterWin: safeGoal > 0 && safeWon > safeGoal,
    sealCount: meta?.talismanSeals ? Object.values(meta.talismanSeals).reduce((a, x) => a + Object.keys(x || {}).length, 0) : 0,
  };
  rec.nickname = buildNickname(rec);
  return rec;
}

/** 역대 최고 빌드 족자 최대 12장 보관 (승리·저승 단계·최고 점수·최신순) */
export function insertScrollAlbum(album, rec, max = 12) {
  if (!rec || !rec.seed) return Array.isArray(album) ? album.slice(0, max) : [];
  const list = Array.isArray(album) ? album.filter((x) => x && !(x.seed === rec.seed && x.ts === rec.ts)) : [];
  list.unshift(rec);
  list.sort((a, b) =>
    (b.win ? 1 : 0) - (a.win ? 1 : 0)
    || (b.stake | 0) - (a.stake | 0)
    || (b.bestScore || 0) - (a.bestScore || 0)
    || (b.ts || 0) - (a.ts || 0)
  );
  return list.slice(0, max);
}

/** 도전장 딥링크 URL 생성 (KEI H-1: 목표 점수는 공정 조건 런에만 부착, 일반 런은 공정 시드 대결 초대) */
export function scrollChallengeUrl(rec, baseHref = null) {
  if (!rec?.seed) return '';
  try {
    const raw = baseHref || (typeof location !== 'undefined' ? location.href : '');
    if (!raw || !/^https?:/.test(raw)) return '';
    const u = new URL(raw);
    u.search = '';
    u.hash = '';
    const seedStr = String(rec.seed);
    if (/[^\x20-\x7e]/.test(seedStr)) u.searchParams.set('cb', encodeSeedB64Url(seedStr));
    else u.searchParams.set('challenge', seedStr);
    const goalScore = safePosInt(rec.bestScore);
    if (rec.fair && goalScore > 0) u.searchParams.set('goal', String(goalScore));
    if (rec.guardian) u.searchParams.set('g', String(rec.guardian));
    if (rec.stake) u.searchParams.set('st', String(rec.stake | 0));
    if (rec.pact && rec.pact !== 'none') u.searchParams.set('p', String(rec.pact));
    if (rec.taboo) u.searchParams.set('tb', String(rec.taboo));
    if (rec.ver) u.searchParams.set('v', String(rec.ver));
    return u.toString();
  } catch { return ''; }
}

/** 공유용 한 줄 도전장 / 응전장(Muse H-1 양방향 루프 · KEI H-1 공정 조건 구분) 텍스트 생성 */
export function scrollShareText(rec, fmtFn = (n) => Math.round(n).toLocaleString('ko-KR'), baseHref = null) {
  if (!rec) return '';
  const nick = rec.hideNick ? '' : (rec.nickname || buildNickname(rec));
  const head = nick ? `할머니의 비밀 화투방 · 「${nick}」` : '할머니의 비밀 화투방 · 빌드 족자';
  const chGoal = safePosInt(rec.challengeGoal);
  const bestSc = safePosInt(rec.bestScore);
  const challengeLine = chGoal > 0
    ? (rec.counterWin
        ? `응전장: 목표 ${fmtFn(chGoal)}점 격파! ${fmtFn(bestSc)}점(+${fmtFn(bestSc - chGoal)}점)으로 역전했다!`
        : `응전 기록: 목표 ${fmtFn(chGoal)}점 중 ${fmtFn(bestSc)}점 달성 (${fmtFn(Math.max(0, chGoal - bestSc))}점 차 · 재도전!)`)
    : (rec.fair && bestSc > 0
        ? `공정 도전장: 이 시드(${rec.seed})에서 ${fmtFn(bestSc)}점 넘겨봐!`
        : `시드 도전: ${rec.seed} (공정 무강화 조건으로 같은 패 대결!)`);
  const modeLine = [
    rec.tabooName ? `금기의 밤 · ${rec.tabooName}` : rec.mode === 'daily' ? '오늘의 도전' : rec.mode === 'endless' ? `무한 ${rec.loop || 0}회차` : (rec.stake ? `저승 ${rec.stake}단계` : '이승 기본'),
    rec.guardianName,
    rec.title ? `[${rec.title}${rec.winStreak >= 2 ? ` ${rec.winStreak}연승` : ''}]` : '',
    rec.tabooTitle ? `「${rec.tabooTitle}」` : '',
  ].filter(Boolean).join(' · ');
  const statLine = [
    rec.win ? '제패' : `${rec.rank || 100}위`,
    `최고 ${fmtFn(rec.bestScore)}점${rec.bestGo ? `(${rec.bestGo}고)` : ''}`,
    rec.bestOverkillPct >= 150 ? `한계돌파 ${rec.bestOverkillPct}%` : '',
    `파산 ${rec.bankrupt}명`,
  ].filter(Boolean).join(' · ');
  const buildNames = (rec.talismans || []).map((id) => ALL_TALI[id]?.name).filter(Boolean).slice(0, 6);
  const link = scrollChallengeUrl(rec, baseHref);
  const lines = [
    head,
    challengeLine,
    modeLine,
    statLine,
    rec.pactName && rec.pact !== 'none' ? `서약: ${rec.pactName}` : '',
    rec.altarUsed ? `소지의 제단 ${rec.altarUsed}회 소지${rec.ghostAura ? ` · 귀기 ${rec.ghostAura}` : ''}` : (rec.ghostAura ? `귀기 ${rec.ghostAura}` : ''),
    buildNames.length ? `핵심 부적: ${buildNames.join(', ')}` : '',
    rec.memo ? `한마디: “${rec.memo}”` : '',
    rec.avenged ? `원한 설욕: ${rec.avenged} 격파!` : (!rec.win && rec.nemesis ? `패배 원인: ${rec.nemesis}` : ''),
    link ? `바로 도전: ${link}` : `도전 시드: ${rec.seed}`,
  ].filter(Boolean);
  return lines.join('\n');
}
