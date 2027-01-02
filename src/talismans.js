// 부적 효과 — 점수에 끼어드는 부적은 여기(SCORE)에, 룰을 바꾸는 부적은 engine.js 가 countOf()/game.cnt() 로 읽는다.
// 수치는 전부 data/relics.js 의 TV 에 있다. (DOM 없음 · 브라우저/Node 공용)
import { TALISMAN_BY_ID, TV as V, EDITIONS, SV } from './data/relics.js?v=r351';
import { partsOf } from './data/growth.js?v=r351';
import { SINMUL_SCORE } from './growth.js?v=r351';

/** 메아리 부적이 베끼지 못하는 부적: 금기 부적, 쓰면 사라지는 부적, 메아리 자신 */
export const NO_ECHO = new Set(['echo', 'thread', 'ghostgate', 'persimmon', ...Object.values(TALISMAN_BY_ID).filter((x) => x.rarity === 4).map((x) => x.id)]);

/** i번째 메아리가 지금 베끼고 있는 부적의 자리 (없으면 -1). 메아리가 이어 붙으면 그 오른쪽까지 넘겨 본다. */
export function echoTarget(list, i) {
  let j = i + 1;
  while (j < list.length && list[j].id === 'echo' && !list[j].asleep) j++;
  const t = list[j];
  return t && !t.asleep && !NO_ECHO.has(t.id) ? j : -1;
}

/** 그 부적이거나, 그 부적을 품은 신물인가 */
export const isOf = (t, id) => t.id === id || partsOf(t.id).includes(id);
/** 맷돌이 못 먹는 부적: 쓰면 사라지는 부적, 차용증 */
export const NO_MILL = new Set(['thread', 'ghostgate', 'persimmon', 'iou']);
/** i번째 맷돌이 다음에 갈아 먹을 부적 (없으면 null) */
export const millFood = (list, i) => { const t = list[i + 1]; return t && !NO_MILL.has(t.id) ? t : null; };

/** 갈래마다 깨어 있는 부적 수. 신물은 품은 두 부적의 갈래로 친다 */
export function groupCount(list) {
  const n = {}; for (const t of list) if (!t.asleep) { const p = partsOf(t.id); for (const id of p.length ? p : [t.id]) { const g = TALISMAN_BY_ID[id].group; n[g] = (n[g] || 0) + 1; } } return n;
}
/** 지금 켜진 갈래 세트 { 갈래: true } */
export function setsOf(list) { const o = {}; if (list.length < 2) return o; const n = groupCount(list); for (const g in n) if (SV[g] && n[g] >= SV[g].n) o[g] = true; return o; }

/** 부적 id 가 지금 몇 장분 깨어 있는가 (메아리 복제 포함, 잠든 부적 제외) */
export function countOf(list, id) {
  let n = 0;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.asleep) continue;
    if (isOf(t, id)) n++;
    else if (t.id === 'echo') { const j = echoTarget(list, i); if (j >= 0 && isOf(list[j], id)) n++; }
  }
  return n;
}

/** id 의 효과를 지금 내고 있는 부적들 (진짜 + 그것을 베낀 메아리). 이벤트에 적을 주인공이다. */
export function providers(list, id) {
  return list.filter((t, i) => { if (t.asleep) return false; if (isOf(t, id)) return true; if (t.id !== 'echo') return false; const j = echoTarget(list, i); return j >= 0 && isOf(list[j], id); });
}

const pow = (x, n) => Math.pow(x, n);

/**
 * 점수 단계에서 발동하는 부적. (c, t, i, list) → null | [종류, 값, 흔들릴 칸] | 그 배열. i = 효과를 내는 자리(메아리면 메아리의 자리)
 * 종류: 'pts' +점 · 'plus' +배 · 'x' ×배 · 'final' 최종 점수에 더하기
 * c: { shook 흔든 횟수(폭탄으로 내도 남는다), ownPi 내 손으로 먹은 피, tricks 쪽·따닥·뻑 먹기·판쓸 횟수, boss 보스가 살아 있는가, g 광, y 열끗, tt 띠, pi 피, birds 새, cheong 청단띠, m[월별 장수], y9 9월 열끗, noGwang, go, shakes, jokbo 족보점, hand 남은 손패, deck 남은 덱,
 *      robbed 이번 판 강탈한 피, fallen 이번 판 쓰러진 백귀, out 지금까지 쓰러진 백귀, alive, nyang, slots, n 부적 수, banished 봉인 수, lucky 운수 월 }
 */
const rob = (id) => (c) => { const k = Math.floor(c.robbed / V[id].per); return k > 0 ? ['plus', V[id].plus * k, 'pi'] : null; }; // 이번 판에 강탈한 피가 배수가 된다
export const SCORE = {
  ...SINMUL_SCORE,
  // 광
  goldsamjae: (c) => (c.g > 0 && !c.noGwang ? ['x', pow(V.goldsamjae.x, c.g), 'gwang'] : null),
  fullmoon: (c) => (c.m[8] ? ['pts', V.fullmoon.pts * c.m[8], null] : null),
  raincoat: (c) => (c.m[12] ? ['plus', V.raincoat.plus * c.m[12], null] : null),
  darkmoon: () => ['x', V.darkmoon.x, 'gwang'],
  // 띠
  loom: (c) => (c.tt ? ['pts', V.loom.pts * c.tt, 'tti'] : null),
  shears: (c) => (c.tt >= V.shears.min ? ['x', V.shears.x, 'tti'] : null),
  knot: (c) => (c.dan.hong > 0 ? ['x', V.knot.x, 'tti'] : null), indigo: (c) => (c.dan.cheong > 0 ? ['x', V.indigo.x, 'tti'] : null), mourning: (c) => (c.dan.cho > 0 ? ['x', V.mourning.x, 'tti'] : null),
  threads: (c) => (c.dan.hong + c.dan.cheong + c.dan.cho > 0 ? ['x', V.threads.x, 'tti'] : null),
  // 열끗
  incense: (c) => (c.godori > 0 ? ['x', V.incense.x, 'yeol'] : null),
  janggu: (c, t) => (t.n > 0 ? ['plus', V.janggu.plus * t.n, 'yeol'] : null),
  birdcage: (c) => (c.birds ? ['plus', V.birdcage.plus * c.birds, 'yeol'] : null),
  boar: (c) => (c.turn > 0 && c.turn <= V.boar.fast ? ['x', V.boar.x, 'yeol'] : null),
  antler: (c) => (c.y ? ['pts', V.antler.pts * c.y, 'yeol'] : null),
  crane: (c) => (c.y <= V.crane.max ? ['x', V.crane.x, 'yeol'] : null),
  chrysanwine: (c) => (c.y9 ? ['plus', V.chrysanwine.plus * c.y9, 'yeol'] : null),
  // 피
  bell7: (c) => (c.steals >= V.bell7.need ? ['x', V.bell7.win, 'pi'] : null), bloodwind: rob('bloodwind'),
  karmamirror: (c) => (c.ssang <= V.karmamirror.max ? ['x', V.karmamirror.x, 'pi'] : null),
  bat: (c, t) => { const k = Math.floor((t.n || 0) / V.bat.per); return k > 0 ? ['plus', V.bat.plus * k, 'pi'] : null; },
  bloodpact: (c) => (c.robbed > 0 ? ['x', V.bloodpact.xm, 'pi'] : null),
  emptyhand: (c) => (c.ownPi < V.emptyhand.max ? [['pts', V.emptyhand.pts, 'pi'], ...(c.lean > 0 ? [['x', pow(V.emptyhand.x, c.lean), null]] : [])] : null),
  overflow: (c) => { const n = Math.min(c.pi, V.overflow.max) - V.overflow.from; return n > 0 ? ['pts', n, 'pi'] : null; },
  whiteskin: (c) => (c.pi >= V.whiteskin.min ? ['x', V.whiteskin.x, 'pi'] : null),
  feather: (c) => (c.tricks > 0 ? ['plus', V.feather.plus * c.tricks, null] : null),
  // 고
  abacus: (c) => (c.go >= 1 ? ['x', V.abacus.x, null] : null),
  jakdu: (c) => (c.go >= V.jakdu.min ? ['x', pow(V.jakdu.x, c.go - V.jakdu.min + 1), null] : null),
  heartdrum: (c) => (c.go >= 1 ? ['plus', V.heartdrum.plus * c.go, null] : null),
  backwater: (c) => (c.go === 0 ? ['x', V.backwater.lo, null] : c.go >= V.backwater.min ? ['x', V.backwater.x, null] : null),
  lastcandle: (c) => (c.hand <= V.lastcandle.max ? ['x', V.lastcandle.x, null] : null),
  // 폭탄
  // 파산
  hellabacus: (c) => (c.out > 0 && c.jokbo >= 3 ? ['final', V.hellabacus.pts * c.out, null] : null),
  gravekeeper: (c, t) => (t.n > 0 ? ['plus', V.gravekeeper.plus * t.n, null] : null),
  // 냥
  compound: (c) => { const k = Math.min(V.compound.max, V.compound.plus * Math.floor(c.nyang / V.compound.per)); return k > 0 ? ['plus', k, null] : null; },
  bloodbook: (c, t) => (t.n > 0 ? ['x', 1 + V.bloodbook.x * t.n, null] : null),
  // 로또
  goldtoad: (c, t) => (t.n > 0 ? ['plus', V.goldtoad.plus * t.n, null] : null),
  yut: (c) => [null, ['pts', V.yut.pts, null], ['x', V.yut.gae, null], ['x', V.yut.geol, null], ['x', V.yut.x4, null], ['x', V.yut.x5, null]][c.yut] || null,
  // 월
  season: (c) => (c.luck > 0 ? ['x', pow(V.season.x, c.luck), null] : null),
  twelvegates: (c) => (c.kinds >= V.twelvegates.min ? ['x', V.twelvegates.x, null] : null),
  monomania: (c) => (c.maxM >= V.monomania.b ? ['x', V.monomania.xb, null] : c.maxM >= V.monomania.a ? ['x', V.monomania.xa, null] : null),
  sealjar: (c) => (c.banished > 0 ? ['x', pow(V.sealjar.x, c.banished), null] : null),
  candle: (c) => (c.m[12] ? null : ['x', V.candle.x, null]),
  yeomdice: (c) => { let k = 0; for (let i = 1; i <= 6; i++) if (c.m[i]) k++; return k ? ['plus', V.yeomdice.plus * k, null] : null; },
  census: (c) => { let k = 0; for (let i = 1; i <= 12; i++) k += Math.floor(c.m[i] / V.census.n); return k ? ['plus', V.census.plus * k, null] : null; },
  // 수비
  sinkal: (c) => (c.broke > 0 ? ['x', pow(V.sinkal.cut, c.broke), null] : null),
  bugeo: () => ['plus', V.bugeo.plus, null],
  samjae: () => ['plus', V.samjae.plus, null], gourd: () => ['plus', V.gourd.plus, null], thread: () => ['plus', V.thread.plus, null], gambler: () => ['plus', V.gambler.plus, null],
  bloodtalisman: (c) => (c.bombs > 0 ? ['x', V.bloodtalisman.x, null] : null),
  strawdoll: (c) => (c.boss ? ['x', V.strawdoll.x, null] : null),
  fireback: (c, t) => (t.n > 0 ? ['plus', V.fireback.plus * t.n, null] : null),
  thorn: (c, t) => (t.n > 0 ? ['plus', V.thorn.plus * t.n, null] : null),
  // 주술
  foxbead: (c, t) => (t.n > 0 ? ['pts', V.foxbead.pts * t.n, null] : null),
  kingseal: () => ['x', V.kingseal.x, null],
  persimmon: (c, t) => { const v = V.persimmon.plus - V.persimmon.step * (t.n || 0); return v > 0 ? ['plus', v, null] : null; },
  totem: (c, t, i, list) => { const a = []; if (i === 0) a.push(['pts', V.totem.pts, null]); if (i === list.length - 1) a.push(['x', V.totem.x, null]); return a.length ? a : null; },
  sotdae: (c, t, i, list) => { const a = list[i - 1], b = list[i + 1], ga = a && TALISMAN_BY_ID[a.id]?.group, gb = b && TALISMAN_BY_ID[b.id]?.group; return ga && ga === gb ? ['x', V.sotdae.x, null] : null; },
  millstone: (c, t) => (t.n > 0 ? ['plus', V.millstone.plus * t.n, null] : null),
  emptyaltar: (c) => { const k = c.slots - c.n; return k > 0 ? ['x', pow(V.emptyaltar.x, k), null] : null; },
  taxfree: () => ['x', V.taxfree.m, null],
  curselock: () => ['x', V.curselock.x, null],
};

/** 점수 단계가 없고 룰만 바꾸는 부적 (목록이 빠짐없는지 테스트가 확인한다) */
export const RULE_ONLY = [
  'redbrush', 'gong', 'skullbeads', 'nojat', 'bangmangi', 'mirror', 'obanggi', 'coinstring', 'fan', 'moonjar', 'ledger',
  'mask', 'magnetgw', 'lonelylight', 'leech', 'handbell', 'pawn', 'doubleeye', 'hongchain', 'doubleskin', 'ragpicker',
  'gorush', 'foxtail', 'fuse', 'powder', 'aftershock', 'axeman', 'piggy', 'iou', 'ghostgate', 'bribe',
  'ghostlotto', 'echo', 'soulbond', 'rebirth', 'foundling', 'shiftfox',
];

/** 부적 줄을 왼쪽부터 돌며 [부적, 효과 아이디, 발동 결과] 를 넘겨준다. 변형은 그 부적 바로 뒤. */
export function runScoreTalismans(list, c, emit) {
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.asleep) continue;
    let id = t.id, src = t;
    if (id === 'echo') { const j = echoTarget(list, i); if (j >= 0) { id = list[j].id; src = list[j]; emit(t, 'echo', ['x', V.echo.x, null]); } }
    for (const k of [...partsOf(id), id]) { const op = SCORE[k] ? SCORE[k](c, src, i, list) : null; if (op) for (const o of Array.isArray(op[0]) ? op : [op]) emit(t, k, o); }
    if (t.ed) { const e = EDITIONS[t.ed]; if (e) emit(t, t.ed, e.pts ? ['pts', e.pts, null] : e.plus ? ['plus', e.plus, null] : ['x', e.x, null], true); }
  }
}

/** 화면용 누적 표시: 자라는 부적이 지금까지 쌓은 양. list 를 주면 맷돌의 다음 먹이까지 적는다 */
const d2 = (x) => Math.round(x * 100) / 100;
const GROW = {
  foxbead: (n) => `지금 +${V.foxbead.pts * n}점`, goldtoad: (n) => `지금 +${V.goldtoad.plus * n}배`, thorn: (n) => `지금 +${d2(V.thorn.plus * n)}배`, fireback: (n) => `지금 +${d2(V.fireback.plus * n)}배`, janggu: (n) => `지금 +${d2(V.janggu.plus * n)}배`,
  bat: (n) => `지금 +${V.bat.plus * Math.floor(n / V.bat.per)}배`, gravekeeper: (n) => `지금 +${d2(V.gravekeeper.plus * n)}배`,
  persimmon: (n) => `지금 +${Math.max(0, V.persimmon.plus - V.persimmon.step * n)}배`, bloodbook: (n) => `지금 ×${d2(1 + V.bloodbook.x * n)}`,
};
export const GROWERS = [...Object.keys(GROW), 'millstone'];
export function growthLabel(t, list = null) {
  if (t.id === 'millstone') {
    const food = list && millFood(list,list.indexOf(t)), now = d2(V.millstone.plus * (t.n || 0));
    const price = food ? (TALISMAN_BY_ID[food.id]?.price || 0) : 0, next = food ? now + V.millstone.plus * Math.floor(price / V.millstone.per) : now;
    return '배수 +' + now + (!list ? '' : food ? ' · 다음 먹이: ' + TALISMAN_BY_ID[food.id].name + ' 소멸 (정가 ' + price.toLocaleString('ko-KR') + '냥) → 배수 +' + next : ' · 먹이 없음');
  }
  const k = [t.id, ...partsOf(t.id)].find((id) => GROW[id]); return k ? GROW[k](t.n || 0).replace(/지금 \+([\d.]+)배/, '배수 +$1').replace('지금 ×','배수 x') : '';
}

/** 점수판에서 왼쪽에 두면 좋은 부적(+점·+배)과 오른쪽에 두면 좋은 부적(×배) — 봇과 자동 정렬용 */
const PLUS = new Set(['goldtoad', 'feather', 'bugeo', 'samjae', 'gourd', 'thread', 'gambler', 'bloodwind', 'yeomdice', 'census', 'raincoat', 'birdcage', 'chrysanwine', 'bat', 'heartdrum', 'gravekeeper', 'compound', 'thorn', 'janggu', 'fireback', 'persimmon', 'millstone', 'yut', 's_ilwol', 's_samjok', 's_chiu', 's_hwasu', 's_saengsa']);
export function orderWeight(t) {
  if (t.ed === 'jusa' || t.ed === 'geum' || t.ed === 'pichil') return 3;
  if (PLUS.has(t.id) || t.ed === 'holo') return 0;
  if (SCORE[t.id] && !['fullmoon', 'loom', 'antler', 'foxbead', 'overflow', 'hellabacus'].includes(t.id)) return 2;
  return 1;
}
