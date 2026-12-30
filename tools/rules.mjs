/**
 * 룰을 도구 쪽에서 따로 적은 것. 엔진의 점수 함수를 부르지 않는다. 엔진이 틀리면 여기와 어긋나야 하기 때문이다.
 * Node 와 브라우저가 함께 쓴다(import 없음). 부르는 곳: rule-check.mjs · make-scenes.mjs · qa-shot.mjs
 */

/** 나와 모든 백귀가 나는 점수 */
export const WIN = 7;
/** 할머니가 돕는 판의 수 · 돕기를 그치는 제패 수 */
export const HELP_PANS = 3, HELP_WINS = 3;

const RED = ['c01_2', 'c02_2', 'c03_2'], BLUE = ['c06_2', 'c09_2', 'c10_2'], GRASS = ['c04_2', 'c05_2', 'c07_2'], BIRDS = ['c02_1', 'c04_1', 'c08_2'];
const GWANG = ['c01_1', 'c03_1', 'c08_1', 'c11_1', 'c12_1'], YEOL = ['c02_1', 'c04_1', 'c05_1', 'c06_1', 'c07_1', 'c08_2', 'c09_1', 'c10_1', 'c12_2'], TTI = [...RED, ...BLUE, ...GRASS, 'c12_3'];
/** 화투 한 장의 갈래. 피면 'pi' */
export const kindOf = (id) => (GWANG.includes(id) ? 'gwang' : YEOL.includes(id) ? 'yeol' : TTI.includes(id) ? 'tti' : 'pi');

/** 광 점수. 덱이 여러 벌이라 다섯 장을 넘길 수 있다 */
function gwang(n, rain) { return n < 3 ? 0 : n === 3 ? (rain ? 2 : 3) : n === 4 ? 4 : n < 10 ? 15 + (n - 5) * 7 : n < 20 ? 50 + (n - 10) * 20 : 250 + (n - 20) * 30; }
/** 피 점수. 열 장이 1점, 그 뒤로 한 장에 1점씩 끝까지 */
function pi(n) { return n < 10 ? 0 : n - 9; }

/** 먹은 패로 센 점수. ids 광·열끗·띠(피가 섞여 있어도 건너뛴다), piN 먹은 피의 장수 */
export function countPoints(ids, piN = 0) {
  const n = (id) => ids.filter((x) => x === id).length, sets = (l) => Math.min(...l.map(n)), of = (k) => ids.filter((x) => kindOf(x) === k).length, g = of('gwang'), y = of('yeol'), t = of('tti');
  let best = 0; for (let k = 0; k <= n('c09_1'); k++) best = Math.max(best, Math.max(0, y - k - 4) + pi(piN + 2 * k)); // 국진은 열끗과 쌍피 가운데 나은 쪽으로, 여러 장이면 장마다 고른다
  return gwang(g, n('c12_1') > 0) + 5 * sets(BIRDS) + 3 * (sets(RED) + sets(BLUE) + sets(GRASS)) + Math.max(0, t - 4) + best;
}
/** 백귀 하나가 먹은 패로 센 점수. 피는 먹은 것(cp)만 세고, 뜯겨서 지금 쥔 것보다 많을 수는 없다 */
export const ghostPoints = (g, per = 1) => countPoints(g.took || [], Math.min(g.cp || 0, Math.floor(g.pi / per)));
/** 점수가 먹은 패와 다른 산 백귀들 */
/** 화면이 백귀를 붉게·주황으로 켜는 문턱을 게임 소스(view.js)에서 읽는다. 없으면 null: 엔진의 단계를 그대로 켠다 */
export function markRule(src) { const v = (k) => { const m = new RegExp(k + ' = ([\\d.]+)').exec(src); return m ? +m[1] : null; }, r = { now: v('DG_NOW'), faint: v('DG_FAINT'), soon: v('DG_SOON'), few: v('DG_FEW') }; return r.now == null || r.faint == null || r.soon == null ? null : r; }
/** 화면에 켜지는 단계: 2 붉은 테두리 · 1 주황 테두리(급한 few 명까지, 나머지는 옅은 선) · 0 표시 없음 */
export const markLevel = (d, r) => (!d ? 0 : !r || d.p1 == null ? d.level : d.p1 >= r.now ? 2 : d.p1 > r.faint || d.p2 >= r.soon ? 1 : 0);
export const wrongGhosts = (game) => game.ghosts.filter((g) => g.state === 'alive' && g.score !== ghostPoints(g, game.pan.per)).map((g) => `${g.name}: 적힌 ${g.score}점, 먹은 패로는 ${ghostPoints(g, game.pan.per)}점`);

/**
 * 바퀴 기록(lap)만 보고 백귀마다 먹은 패를 따로 적는 장부.
 * 엔진이 적은 took·cp 를 믿지 않고, 무엇을 내고 뒤집어 무엇을 가져갔는지로 센다.
 */
export class Ledger {
  constructor(game) { this.start(game); }
  start(game) { this.own = new Map(game.ghosts.map((g) => [g.i, { ids: (g.took || []).slice(), pi: g.cp || 0 }])); this.seen = new Map(); this.look(game); }
  look(game) { for (const c of game.pan.floor) { this.seen.set(c.uid, c); for (const x of c.tied || []) this.seen.set(x.uid, x); } }
  /** 한 동작이 끝난 뒤 견준다. 잃은 까닭이 있는 동작이면 줄어든 것은 엔진을 따라가고, 까닭 없이 늘거나 준 것은 돌려준다 */
  step(game, evs) {
    const bad = []; let laps = 0;
    for (const e of evs) {
      for (const c of [e.card, e.flip, ...(e.cards || [])]) if (c && c.uid !== undefined) this.seen.set(c.uid, c);
      if (e.t !== 'lap') continue; laps++;
      for (const p of e.plays) {
        this.seen.set(p.card.uid, p.card); if (p.flip) this.seen.set(p.flip.uid, p.flip); const o = this.own.get(p.i), got = new Set([...p.takes, ...p.flipTakes]); if (!o) continue;
        for (const c of p.bonus || []) this.seen.set(c.uid, c); for (const uid of p.ties || []) got.add(uid); /* 뒤집다 나온 보너스와 바닥 패에 묶여 있던 보너스도 그 백귀의 피다 */ if (p.takes.length) got.add(p.card.uid); if (p.flipTakes.length) got.add(p.flip.uid);
        for (const uid of got) { const c = this.seen.get(uid); if (!c) { this.lost = (this.lost || 0) + 1; o.blind = true; continue; } if (c.type === 'pi') o.pi += c.inscribed ? 1 : c.piValue ?? 1; else o.ids.push(c.id); }
      }
    }
    const why = evs.some((e) => ['aimDrop', 'steal', 'rivalBroken', 'aimCrit', 'talisman', 'boom', 'bomb', 'timebomb', 'boss', 'bribe', 'bonus', 'held', 'set'].includes(e.t));
    for (const g of game.ghosts) {
      const o = this.own.get(g.i); if (!o || g.state !== 'alive') continue; const count = (l) => l.reduce((m, id) => ((m[id] = (m[id] || 0) + 1), m), {}), a = count(o.ids), b = count(g.took || []);
      const more = Object.keys(b).filter((id) => b[id] > (a[id] || 0)), less = Object.keys(a).filter((id) => a[id] > (b[id] || 0));
      if (!o.blind && (more.length || (g.cp || 0) > o.pi)) bad.push(`${g.name}: 가져간 적 없는 패를 가졌다 (${more.join() || `피 ${g.cp}장, 가져간 것은 ${o.pi}장`})`);
      else if (!o.blind && !why && (less.length || (g.cp || 0) < o.pi)) bad.push(`${g.name}: 까닭 없이 패가 줄었다 (${less.join() || `피 ${o.pi}→${g.cp}`})`);
      this.own.set(g.i, { ids: (g.took || []).slice(), pi: g.cp || 0 });
    }
    this.look(game); return { bad, laps };
  }
}

/**
 * 옛 룰의 글. [정규식, 왜 틀렸나]. 화면에 보이는 글과 소스의 글에 함께 쓴다.
 * 족보의 값(홍단 3점, 오광 15점)은 그대로이므로 건드리지 않는다. 룰을 말하는 꼴만 잡는다.
 */
export const OLD_SAYS = [
  [/(먼저 날|날|스톱할|스톱을 외칠) (놈|백귀|수 있는 (놈|백귀))[은는이가]? (앞선 )?(셋|세 ?명|세 ?놈|세 ?마리)(뿐|만)/, '백귀 99명 누구나 난다'],
  [/(앞선|앞의) ?(셋|3명|세 ?명|세 ?놈|세 ?마리)(만|뿐)/, '백귀 99명 누구나 난다'],
  [/(앞선|앞의) (셋|3명|세 ?명|세 ?놈|세 ?마리)[은는이가]? ?(만 )?(진짜로|정말로) 패를 친/, '99명이 모두 진짜로 패를 친다'],
  [/배짱을 부|배짱으로 채|배짱!|배짱이다|점수가 모자라도 먼저 날/, '배짱은 없어졌다. 점수가 차야 난다'],
  [/점수(가)? ?(오르는 )?빠르기|점수(가|를) (더 )?빨리 (오르|모으)/, '백귀의 점수는 먹은 패로만 오른다'],
  [/(고를 외치면|고를 부르면|고마다)[^.。]{0,14}(백귀|앞선)[^.。]{0,14}점수가 [^.。]{0,6}(오른|뛴|는다)/, '고를 불러도 백귀의 점수는 오르지 않는다'],
  [/(족보|점수)[가이를]? ?(<b>)?3점(<\/b>)?[이을]? ?(되면|넘기면|부터|이면|을 넘으면|이상)|3점(부터|이면|이 되면) (스톱|고|난|멈)/, '나는 점수는 7점이다'],
  [/(?<![\d.])[34589]점(부터| ?이상| ?이면| ?이 되면)[^.。]{0,8}(난다|날 수|스톱|멈출|고·스톱|고를)/, '나는 점수는 7점이다'],
  [/(?<!\d)[2-9]점(은|을|이)? (더 )?(올려야|올라야|더 내야|더 올려야)[^.。]{0,8}(다시|또)/, '고 뒤에는 1점만 올라도 다시 묻는다'],
  [/그 달을 내가 쥐고 있으면 더 늦게/, '백귀는 저마다 손패가 있어, 내가 쥐어도 늦어지지 않는다'],
  [/보너스(패)?[^.。]{0,12}(첫 손|첫 손패|손)에 (늘|언제나|반드시|꼭)|보너스(패)?[^.。]{0,10}(늘|언제나|반드시|꼭) (첫 )?손/, '내 보너스패는 무작위로 나온다'],
];
/** 글 하나에서 옛 룰을 찾는다 */
export const oldSays = (text) => OLD_SAYS.filter(([re]) => re.test(text)).map(([re, why]) => ({ hit: text.match(re)[0], why }));
