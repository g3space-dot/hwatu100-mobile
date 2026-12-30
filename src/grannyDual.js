// 할머니 이중 코딩 한마디 + 결정론적 1줄 복기 생성기 (Muse r293 확정 8쌍 · 확률 추정치 0%)
// 표면은 할머니의 생활어, 이면은 실제 엔진 변수 바인딩. 장문(1280) / 667 단문 이원화.
import { PLANS, CFG } from './engine.js';

export const GRANNY_DUAL_PAIRS = {
  gwang: {
    id: 'gwang',
    long: '광이 {gwang}장 모였구나. 빛이 모이면 그림자도 짙어지는 법이다.',
    short: '광 {gwang}장, 그림자도 짙다.',
    recap: '광 {gwang}장으로 {score}점, 고 {go}회에서 {result}.',
    face: 'calm',
  },
  dan: {
    id: 'dan',
    long: '{dan} 띠가 두 장… 마지막 한 장이 어디 숨었는지 보자꾸나.',
    short: '{dan} 두 장, 한 장 남았다.',
    recap: '{dan} 완성 여부({dan_done})가 {score}점을 갈랐다.',
    face: 'calm',
  },
  pibak: {
    id: 'pibak',
    long: '피를 그렇게 흘리고도 앉아 있느냐. 껍데기 값은 비싸단다.',
    short: '피박이면 두 배다.',
    recap: '피 {pi_mine}:{pi_opp}, 피박 {pibak}로 배수 ×{mult}.',
    face: 'laugh',
  },
  shake_or_bomb: {
    id: 'shake_or_bomb',
    long: '같은 달이 세 장… 흔들면 판이 울리고, 울리면 값이 오른다.',
    short: '흔들면 ×2, 폭탄이면 ×2.',
    recap: '{shake_or_bomb} 선언으로 배수 ×{mult} 확정.',
    face: 'laugh',
  },
  go3: {
    id: 'go3',
    long: '세 번을 불렀구나. 이제 물러설 문은 내가 닫았다.',
    short: '쓰리고, 물러설 문은 없다.',
    recap: '고 {go}회 누적, 지면 {stake}냥 무효였다.',
    face: 'shock',
  },
  nagari: {
    id: 'nagari',
    long: '패가 마르고 있다. 마른 우물에서는 아무도 못 마신다.',
    short: '덱 {deck}장, 나가리가 가깝다.',
    recap: '덱 소진으로 나가리, 판돈 {stake}냥 이월.',
    face: 'calm',
  },
  boss_turn: {
    id: 'boss_turn',
    long: '어머, 바람이 바뀌었네. 치마폭 조심하렴, 얘야.',
    short: '바람이 바뀌었다.',
    recap: '역전 지점 {turn}수째, 이후 {swing}점 이동.',
    face: 'shock',
  },
  yeol: {
    id: 'yeol',
    long: '새들이 모이면 노래가 되고, 노래가 되면 값이 된다.',
    short: '열끗 {yeol}장, 새가 모였다.',
    recap: '열끗 {yeol}장({godori})으로 {score}점 중 {yeol_score}점.',
    face: 'smile',
  },
};

const DAN_PLANS = [
  { key: 'hong', name: '홍단', ids: PLANS?.hong?.ids || ['c01_2', 'c02_2', 'c03_2'] },
  { key: 'cheong', name: '청단', ids: PLANS?.cheong?.ids || ['c06_2', 'c09_2', 'c10_2'] },
  { key: 'cho', name: '초단', ids: PLANS?.cho?.ids || ['c04_2', 'c05_2', 'c07_2'] },
];
const GODORI_IDS = PLANS?.godori?.ids || ['c02_1', 'c04_1', 'c08_2'];

/** Muse r295 TOP 3: 같은 이중 코딩 ID 연속 등장 90초 쿨다운 */
export const DUAL_COOLDOWN_MS = 90000;
const _dualLastAt = new Map();
export function shouldShowGrannyDual(id, now = Date.now()) {
  if (!id) return false;
  const prev = _dualLastAt.get(id);
  if (prev != null && now - prev < DUAL_COOLDOWN_MS) return false;
  _dualLastAt.set(id, now);
  return true;
}
export function resetGrannyDualCooldown() {
  _dualLastAt.clear();
}

/** 큰 냥 수치를 667폭에서 넘치지 않게 축약한다 (예: 984,376 -> 98만, 128,000,000 -> 1.2억 · 10만 미만은 정확 표기) */
export function compactNyang(n, narrow = false) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  if (!narrow || v < 100000) return v.toLocaleString('ko-KR');
  if (v >= 1e8) {
    const eok = Math.floor(v / 1e7) / 10;
    return (Number.isInteger(eok) ? eok.toFixed(0) : eok.toFixed(1)) + '억';
  }
  return Math.floor(v / 10000).toLocaleString('ko-KR') + '만';
}

function fmtMult(x) {
  const v = Math.max(1, Number(x) || 1);
  return Number.isInteger(v) ? v.toLocaleString('ko-KR') : String(+v.toFixed(2));
}

function fillTemplate(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : '0'));
}

function cardIdsOf(list) {
  return new Set((list || []).map((c) => (typeof c === 'string' ? c : c?.id)).filter(Boolean));
}

function piCountOf(cap) {
  return (cap?.pi || []).reduce((sum, c) => sum + (Number(c?.piValue) || 1), 0);
}

function hasThreeSameMonth(hand) {
  const counts = new Map();
  for (const c of hand || []) {
    if (!c || !c.month) continue;
    counts.set(c.month, (counts.get(c.month) || 0) + 1);
    if (counts.get(c.month) >= 3) return true;
  }
  return false;
}

function findDanState(cap) {
  const ttiIds = cardIdsOf(cap?.tti);
  let near = null;
  let done = null;
  for (const d of DAN_PLANS) {
    const hit = d.ids.filter((id) => ttiIds.has(id)).length;
    if (hit >= 3 && !done) done = { ...d, hit };
    else if (hit === 2 && !near) near = { ...d, hit };
  }
  return { near, done };
}

function oppMinPi(g) {
  const alive = (g?.ghosts || []).filter((x) => x && x.state === 'alive');
  if (!alive.length) return 10;
  let minPi = Infinity;
  for (const x of alive) {
    const p = Number(x.pi ?? x.cap?.pi?.length ?? 10);
    if (p < minPi) minPi = p;
  }
  return Number.isFinite(minPi) ? minPi : 10;
}

/** 8쌍 중 지정 ID의 장문/667단문을 포맷한다 */
export function formatDualLine(id, vars = {}, narrow = false) {
  const spec = GRANNY_DUAL_PAIRS[id];
  if (!spec) return '';
  return fillTemplate(narrow ? spec.short : spec.long, vars);
}

/** 현재 판/상황에서 가장 선명한 할머니 이중 코딩 한마디를 고른다 (실규칙 수치 바인딩 · 확률 0%) */
export function pickGrannyDual(pan, g, opts = {}) {
  if (!pan) return null;
  const narrow = !!opts.narrow;
  const cap = pan.cap || { gwang: [], yeol: [], tti: [], pi: [] };
  const gwang = (cap.gwang || []).length;
  const yeol = (cap.yeol || []).length;
  const piMine = piCountOf(cap);
  const piOpp = opts.piOpp != null ? opts.piOpp : oppMinPi(g);
  const deck = Array.isArray(pan.deck) ? pan.deck.length : Number(pan.deckLeft ?? opts.deck ?? 999);
  const go = Number(pan.go || 0);
  const { near: danNear } = findDanState(cap);

  let picked = null;
  if (opts.bossTurningPoint) {
    picked = { id: 'boss_turn', vars: {} };
  } else if (go >= 3) {
    picked = { id: 'go3', vars: { go } };
  } else if (deck <= 120 || (Array.isArray(pan.hand) && pan.hand.length <= 1 && deck <= 220)) {
    picked = { id: 'nagari', vars: { deck } };
  } else if (hasThreeSameMonth(pan.hand) || pan.shook || pan.bombs) {
    picked = { id: 'shake_or_bomb', vars: {} };
  } else if (piMine >= 10 && piOpp < 10) {
    picked = { id: 'pibak', vars: { pi_mine: piMine, pi_opp: piOpp } };
  } else if (gwang >= 3) {
    picked = { id: 'gwang', vars: { gwang } };
  } else if (danNear) {
    picked = { id: 'dan', vars: { dan: danNear.name } };
  } else if (yeol >= 5) {
    picked = { id: 'yeol', vars: { yeol } };
  }
  if (!picked) return null;
  const spec = GRANNY_DUAL_PAIRS[picked.id];
  return {
    id: picked.id,
    long: fillTemplate(spec.long, picked.vars),
    short: fillTemplate(spec.short, picked.vars),
    text: fillTemplate(narrow ? spec.short : spec.long, picked.vars),
    face: spec.face,
    vars: picked.vars,
  };
}

/** 판 로그의 결정론적 사실만으로 1줄 복기를 생성한다 (결과 유형 우선 · 배수 소수 보존 · 확률 0%) */
export function buildPanRecap(pan, result, g, narrow = false) {
  if (!pan || !result) return '';
  const cap = pan.cap || { gwang: [], yeol: [], tti: [], pi: [] };
  const sc = (result.score && typeof result.score === 'object')
    ? result.score
    : (typeof g?.score === 'function' ? g.score() : null) || { total: 0, mult: 1, lines: [] };
  const totalScore = Math.max(0, Math.round(Number(sc.total || 0)));
  const multRaw = Math.max(1, Number(sc.mult || 1));
  const multS = fmtMult(multRaw);
  const go = Number(pan.go || 0);
  const stakeRaw = Number(result.sum || result.pay || g?.nyang || 0);
  const stake = compactNyang(stakeRaw, narrow);
  const gwang = (cap.gwang || []).length;
  const yeol = (cap.yeol || []).length;
  const piMine = piCountOf(cap);
  const piOpp = oppMinPi(g);
  const { near: danNear, done: danDone } = findDanState(cap);
  const yeolIds = cardIdsOf(cap.yeol);
  const hasGodori = GODORI_IDS.every((id) => yeolIds.has(id));
  const yeolLine = (sc.lines || []).filter((l) => l.key === 'yeol' || l.key === 'godori').reduce((a, l) => a + (l.pts || 0), 0);

  const bombN = Array.isArray(pan.bombs) ? pan.bombs.length : Number(pan.bombs || 0);
  const shookN = Array.isArray(pan.shook) ? pan.shook.length : Number(pan.shook || 0);
  const won = result.type === 'stop';

  // 1) 결과 유형 우선: 순수 나가리는 흔들기/폭탄/고와 겹쳐도 이월 배수를 누락하지 않는다 (Dots r295 P1)
  if (result.type === 'nagari' && result.why !== 'gobak' && result.why !== 'mustGo') {
    const cause = Array.isArray(pan.deck) && pan.deck.length === 0 ? '덱 소진' : '손패 소진';
    const nextS = fmtMult(result.next || (pan.dbl ? pan.dbl * 2 : 2));
    const extra = bombN > 0 ? '(폭탄 포함)' : shookN > 0 ? '(흔들기 포함)' : '';
    return `${cause}으로 나가리${extra}, 다음 판 ×${nextS}배 이월.`;
  }

  // 2) 배수 변동 (폭탄/흔들기 · 쓰리고 · 보스 역전) — 소수 배수 보존 · 개별×전체·승패 분리
  if ((bombN > 0 || shookN > 0) && multRaw >= 2) {
    const label = bombN > 0 ? '폭탄' : '흔들기';
    const key = bombN > 0 ? 'bomb' : 'shake';
    const ownEntry = (sc.mults || []).find((m) => m && m.key === key);
    const ownS = fmtMult(ownEntry?.x ?? (2 ** Math.min(3, bombN || shookN)));
    if (won) {
      return ownS === multS
        ? `${label} 선언으로 배수 ×${multS} 확정.`
        : `${label} ×${ownS} 포함 전체 ×${multS} 확정.`;
    }
    return ownS === multS
      ? `${label} ×${ownS}, 패배로 수금 없음.`
      : `${label} ×${ownS}(전체 ×${multS}), 패배로 수금 없음.`;
  }
  if (go >= 3) {
    if (won && Number(result.sum) > 0) {
      return `고 ${go}회 누적, 스톱 ${compactNyang(result.sum, narrow)}냥 확정.`;
    }
    if (Number(result.pay) > 0) {
      return `고 ${go}회 뒤 패배, 청구 ${compactNyang(result.pay, narrow)}냥.`;
    }
    return `고 ${go}회 누적, 패배로 수금 없음.`;
  }
  if (pan._bossTurnAt && Number.isFinite(pan._bossTurnAt.turn)) {
    const swing = Math.abs(totalScore - Number(pan._bossTurnAt.score || 0));
    return fillTemplate(GRANNY_DUAL_PAIRS.boss_turn.recap, {
      turn: Math.max(1, Math.round(pan._bossTurnAt.turn)),
      swing: swing.toLocaleString('ko-KR'),
    });
  }

  // 3) 박 (피박) — ghostStop 시 실제 승리 백귀의 족보 피(ghostPi/cardPi) vs 더미 피(g.pi) 구분 + 패배 시 내 배수(×1) 충돌 제거(KEI L-8)
  if (result.pibakN > 0 || result.pibak) {
    if (result.type === 'ghostStop') {
      const winG = result.ghost != null ? g?.ghosts?.[result.ghost] : null;
      const scorePi = Number.isFinite(result.cardPi)
        ? Number(result.cardPi)
        : (winG && typeof g?.ghostPi === 'function' ? Number(g.ghostPi(winG)) : null);
      if (scorePi != null) {
        return `내 피 ${piMine}장(상대 족보 피 ${scorePi}장), 피박으로 두 배를 물었다.`;
      }
      const rawPi = winG?.pi != null ? Number(winG.pi) : piOpp;
      return `내 피 ${piMine}장(상대 더미 피 ${rawPi}장), 피박으로 두 배를 물었다.`;
    }
    const pibakTxt = `${result.pibakN}명으`;
    return fillTemplate(GRANNY_DUAL_PAIRS.pibak.recap, { pi_mine: piMine, pi_opp: piOpp, pibak: pibakTxt, mult: multS });
  }

  // 4) 족보 완성 (광 3+ · 홍/청/초단 · 열끗 5+ / 고도리)
  if (gwang >= 3) {
    const resTxt = result.type === 'stop' ? '스톱 확정' : result.why === 'gobak' ? '고박' : '패배';
    return fillTemplate(GRANNY_DUAL_PAIRS.gwang.recap, { gwang, score: totalScore.toLocaleString('ko-KR'), go, result: resTxt });
  }
  if (danDone || danNear) {
    const d = danDone || danNear;
    return fillTemplate(GRANNY_DUAL_PAIRS.dan.recap, {
      dan: d.name,
      dan_done: danDone ? '완성' : '미완성',
      score: totalScore.toLocaleString('ko-KR'),
    });
  }
  if (yeol >= 5 || hasGodori) {
    return fillTemplate(GRANNY_DUAL_PAIRS.yeol.recap, {
      yeol,
      godori: hasGodori ? '고도리 포함' : '일반',
      score: totalScore.toLocaleString('ko-KR'),
      yeol_score: (yeolLine || Math.max(1, yeol - 4)).toLocaleString('ko-KR'),
    });
  }

  // 5) 결정론적 기본 복기 (8쌍 트리거 외 일반 판 · 패배 시 빈 줄 0% 보장)
  if (result.type === 'stop') {
    return `${totalScore.toLocaleString('ko-KR')}점 · 배수 ×${multS}로 ${stake}냥 정산.`;
  }
  if (result.type === 'ghostStop') {
    const oppS = Math.round(Number(result.score || 0));
    return narrow
      ? `${result.name || '백귀'} ${oppS}점 선스톱(나 ${totalScore}점).`
      : `${result.name || '백귀'} ${oppS}점 선스톱 · 내 ${totalScore.toLocaleString('ko-KR')}점으로 패배.`;
  }
  if (result.why === 'gobak') {
    return `고 ${go}회 뒤 추가 족보 미달로 고박.`;
  }
  if (result.why === 'mustGo') {
    return `심판 고 조건 미달 · 내 ${totalScore.toLocaleString('ko-KR')}점으로 판 종료.`;
  }
  return `내 ${totalScore.toLocaleString('ko-KR')}점 · 고 ${go}회로 판 종료.`;
}

/** Muse r295 TOP 1 + Dots r295 엔진 규칙 정합: 패배 직후 결정론적 다음 행동 1줄 (확률 0% · 미확인 금액 단정 금지 · 실엔진 기준점 바인딩) */
export function buildNextAction(pan, result, g, narrow = false) {
  if (!pan || !result || result.type === 'stop') return '';
  const cap = pan.cap || { gwang: [], yeol: [], tti: [], pi: [] };
  const go = Number(pan.go || 0);
  const piMine = piCountOf(cap);
  const pay = Math.max(0, Number(result.pay || 0));
  const hadRaw = Number.isFinite(result.had) ? result.had : g?.over?.cause?.had;
  const had = Number.isFinite(hadRaw) ? Math.max(0, Number(hadRaw)) : null;
  const paid = had != null ? Math.min(had, pay) : pay;
  const prevStopSum = Number.isFinite(pan.stopSum) && Number(pan.stopSum) > 0 ? Number(pan.stopSum) : null;
  const liveNeed = typeof g?.askNeed === 'function' && go === 0 ? g.askNeed() : null;
  const winPts = Number((g?.trueYeomraP1 || (g?.isTrueYeomra && !g?.trueYeomraP2)) ? 30 : (liveNeed ?? g?.stopScore ?? CFG?.stopScore ?? CFG?.win ?? 7));
  const needGo = typeof g?.needGo === 'function' ? Number(g.needGo() || 0) : 0;
  const piLine = typeof g?.piBakLine === 'function' ? Number(g.piBakLine(true)) : Number(CFG?.pibakPi ?? 7);

  // 1) 강제 고 구간에서는 '고 전 스톱'이 규칙상 불가능하므로 별도 안내
  if (go >= 1 && needGo > 0 && go <= needGo) {
    return narrow
      ? `강제 ${needGo}고 구간 · 피박 방어 우선.`
      : `강제 고(${needGo}고) 구간이었다 · 고박·피박 방어가 핵심이다.`;
  }
  // 2) 선택적 고 뒤 청구/파산: 실제 스톱 기록(stopSum) 유무와 보유(had) vs 청구(pay)를 엄격 분리
  if (go >= 1 && pay > 0) {
    const payS = compactNyang(pay, narrow);
    if (prevStopSum != null) {
      const stopS = compactNyang(prevStopSum, narrow);
      return narrow
        ? `${go}고 전 스톱 시 +${stopS}냥·청구 회피.`
        : `${go}고 전 스톱했다면 +${stopS}냥 수금과 ${payS}냥 청구를 피했다.`;
    }
    if (had != null && had < pay) {
      const hadS = compactNyang(had, narrow);
      return narrow
        ? `스톱 가능 시 ${payS}냥 청구·파산 회피 여지.`
        : `${go}고 전 스톱 가능했다면 청구 ${payS}냥(보유 ${hadS}냥 파산)을 피할 여지가 있었다.`;
    }
    const paidS = compactNyang(paid, narrow);
    return narrow
      ? `${go}고 전 스톱 가능 시 ${paidS}냥 회피 여지.`
      : `${go}고 전 스톱 가능했다면 청구 ${payS}냥 지출을 피할 여지가 있었다.`;
  }
  if (result.why === 'gobak') {
    return narrow
      ? '다음엔 손패 2장 이하 고 자제.'
      : '다음 판엔 손패가 적을 때 고를 아끼면 고박을 피한다.';
  }
  if (result.pibak && piLine > 0 && piMine < piLine) {
    const needPi = Math.max(1, piLine - piMine);
    return narrow
      ? `다음엔 피 ${needPi}장 더(${piLine}장) 챙겨 피박 차단.`
      : `다음 판엔 피 ${needPi}장만 더 채워 ${piLine}장 이상 만들면 피박(×2)을 막는다.`;
  }
  if (result.gwangbak) {
    return narrow
      ? '다음엔 광 1장 확보로 광박 차단.'
      : '다음 판엔 광 1장만 확보하면 광박(×2)을 막는다.';
  }
  if (result.type === 'nagari') {
    return narrow
      ? '다음엔 짝 맞는 패 우선 출패.'
      : '다음 판엔 바닥 짝이 맞는 패를 먼저 내면 나가리를 줄인다.';
  }
  if (result.type === 'ghostStop') {
    if (needGo > 0) {
      return narrow
        ? `다음엔 ${winPts}점·${needGo}고 조건 확보 우선.`
        : `다음 판엔 ${winPts}점·${needGo}고 조건까지 피박을 막으며 버텨라.`;
    }
    const oppS = Math.max(winPts, Math.round(Number(result.score || winPts)));
    return narrow
      ? `다음엔 선스톱 전 ${winPts}점 확보 우선.`
      : `다음 판엔 백귀(${oppS}점)보다 먼저 ${winPts}점을 채워 스톱하라.`;
  }
  if (needGo > 0) {
    return narrow
      ? `다음엔 ${winPts}점·${needGo}고 조건 목표.`
      : `다음 판엔 ${winPts}점·${needGo}고 조건을 목표로 패를 모아라.`;
  }
  return narrow
    ? `다음엔 ${winPts}점 확보 뒤 안전 스톱.`
    : `다음 판엔 ${winPts}점을 먼저 채워 안전하게 스톱하라.`;
}
