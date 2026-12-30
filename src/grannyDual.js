// 할머니 이중 코딩 한마디 + 결정론적 1줄 복기 생성기 (Muse r293 확정 8쌍 · 확률 추정치 0%)
// 표면은 할머니의 생활어, 이면은 실제 엔진 변수 바인딩. 장문(1280) / 667 단문 이원화.
import { PLANS } from './engine.js';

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

/** 큰 냥 수치를 667폭에서 넘치지 않게 축약한다 (예: 984,376 -> 98만, 128,000,000 -> 1.2억) */
export function compactNyang(n, narrow = false) {
  const v = Math.max(0, Math.round(Number(n) || 0));
  if (!narrow || v < 10000) return v.toLocaleString('ko-KR');
  if (v >= 1e8) {
    const eok = Math.floor(v / 1e7) / 10;
    return (Number.isInteger(eok) ? eok.toFixed(0) : eok.toFixed(1)) + '억';
  }
  return Math.floor(v / 10000).toLocaleString('ko-KR') + '만';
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

/** 판 로그의 결정론적 사실만으로 1줄 복기를 생성한다 (우선순위: 배수 변동 > 박 > 족보 완성 · 확률 0%) */
export function buildPanRecap(pan, result, g, narrow = false) {
  if (!pan || !result) return '';
  const cap = pan.cap || { gwang: [], yeol: [], tti: [], pi: [] };
  const sc = (result.score && typeof result.score === 'object')
    ? result.score
    : (typeof g?.score === 'function' ? g.score() : null) || { total: 0, mult: 1, lines: [] };
  const totalScore = Math.max(0, Math.round(Number(sc.total || 0)));
  const mult = Math.max(1, Math.round(Number(sc.mult || 1)));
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

  // 1) 배수 변동 (폭탄/흔들기 · 쓰리고 · 나가리 이월 · 보스 역전)
  if ((bombN > 0 || shookN > 0) && mult >= 2) {
    const label = bombN > 0 ? '폭탄' : '흔들기';
    return fillTemplate(GRANNY_DUAL_PAIRS.shake_or_bomb.recap, { shake_or_bomb: label, mult });
  }
  if (go >= 3) {
    return fillTemplate(GRANNY_DUAL_PAIRS.go3.recap, { go, stake });
  }
  if (result.type === 'nagari' && result.why !== 'gobak' && result.why !== 'mustGo') {
    return fillTemplate(GRANNY_DUAL_PAIRS.nagari.recap, { stake });
  }
  if (pan._bossTurnAt && Number.isFinite(pan._bossTurnAt.turn)) {
    const swing = Math.abs(totalScore - Number(pan._bossTurnAt.score || 0));
    return fillTemplate(GRANNY_DUAL_PAIRS.boss_turn.recap, {
      turn: Math.max(1, Math.round(pan._bossTurnAt.turn)),
      swing: swing.toLocaleString('ko-KR'),
    });
  }

  // 2) 박 (피박)
  if (result.pibakN > 0 || result.pibak) {
    const pibakTxt = result.pibak ? '두 배' : `${result.pibakN}명으`;
    return fillTemplate(GRANNY_DUAL_PAIRS.pibak.recap, { pi_mine: piMine, pi_opp: piOpp, pibak: pibakTxt, mult });
  }

  // 3) 족보 완성 (광 3+ · 홍/청/초단 · 열끗 5+ / 고도리)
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

  // 4) 결정론적 기본 복기 (8쌍 트리거 외 일반 판)
  if (result.type === 'stop') {
    return `${totalScore.toLocaleString('ko-KR')}점 · 배수 ×${mult}로 ${stake}냥 정산.`;
  }
  if (result.type === 'ghostStop') {
    return `${result.name || '백귀'} ${Math.round(result.score || 0)}점 선스톱으로 판 종료.`;
  }
  if (result.why === 'gobak') {
    return `고 ${go}회 뒤 추가 족보 미달로 고박.`;
  }
  return '';
}
