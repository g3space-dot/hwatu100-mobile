#!/usr/bin/env node
/**
 * 룰 검사: 브라우저 없이 엔진으로 많은 판을 돌려, 바뀐 룰이 지켜지는지 본다. 크롬 줄을 서지 않는다.
 *
 *   node tools/rule-check.mjs                 160런. 스레드 넷
 *   옵션  --runs 400   --jobs 6   --seed 가    더 많이 · 더 나란히 · 다른 시드로
 *         --root <폴더>   그 폴더의 src 를 본다   --json <파일>   숫자를 파일로도 남긴다
 *
 *   1 백귀 점수 = 먹은 패 (tools/rules.mjs 가 따로 센 값. 바퀴 기록으로 먹은 패까지 따로 적는다)
 *   2 나는 점수는 나도 백귀도 7점 · 고 뒤에는 1점만 올라도 다시 묻는다
 *   3 위험 표시 없이 진 판 0
 *   4 보여 준 질 확률과 실제로 진 비율. 확률을 구간으로 나눠 견준다
 *   5 할머니의 도움은 첫 세 판에만, 세 번 제패한 뒤와 오늘의 도전에는 없다. 화면이 제패 수를 엔진에 넘기는가
 *   6 옛 룰의 글이 소스에 남지 않았다
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { WIN, HELP_PANS, HELP_WINS, Ledger, wrongGhosts, countPoints, oldSays, markLevel } from './rules.mjs';
import { readMarkRule } from './read-mark-rule.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : args[i + 1]; };
const MARKS = () => readMarkRule(ROOT);
const ROOT = isMainThread ? path.resolve(opt('root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))) : workerData.root;
const EDGES = [0, 0.02, 0.05, 0.1, 0.2, 0.35, 0.5, 0.7, 0.9, 1.0001], binOf = (p) => EDGES.findIndex((e, k) => p >= e && p < EDGES[k + 1]);
/** 확률마다의 이름. 앞의 것이 고스톱 창에 크게 적히는 수다 */
const SHOWN = { ask: '다시 물을 때까지 질 확률(큰 수)', now: '다음 차례에 백귀가 먼저 날 확률', next: '그다음 차례까지', all: '끝까지 못 멈추고 칠 때', red: '패를 낼 차례의 붉은 테두리(다음 차례)' };

async function work({ from, to, seed }) {
  const E = await import(pathToFileURL(path.join(ROOT, 'src/engine.js'))), { Game, CFG, botPickCard, botAim, botShop } = E, { BONUS } = await import(pathToFileURL(path.join(ROOT, 'src/data/bonus.js')));
  const MARK = MARKS(), LEADS = BONUS.filter((b) => b.first).map((b) => b.id), PLAIN = BONUS.filter((b) => !b.first).map((b) => b.id); /* 길잡이패: 섞이지 않고 모든 판의 첫 손에 온다. 세 런에 하나는 한 장을 가진다 */
  const out = { pans: 0, laps: 0, ghosts: 0, scored: 0, wrong: [], ledger: [], blind: 0, low: [], reask: 0, missed: [], early: [], loss: 0, faint: 0, seenRed: {}, unmarked: [], dark: [], outside: 0, bins: {}, errors: [], end: {}, lead: [], leads: 0 };
  const put = (k, p, hit) => { const b = ((out.bins[k] ||= EDGES.slice(1).map(() => [0, 0, 0, 0]))[binOf(p)]); b[0]++; b[1] += p; b[2] += hit ? 1 : 0; b[3] += p * (1 - p); };
  const keep = (l, x) => { if (l.length < 40) l.push(x); else l.more = (l.more || 0) + 1; };
  /** 지금 고를 외치고 다시 멈추지 않을 때의 진짜 앞날. 예측은 앞일을 엿보지 않으므로 견줄 수 있다 */
  const future = (g) => {
    const k = Game.load(g.serialize()), real = k.canAsk; let turns = 0, asked = false; const r = { now: false, next: false, ask: false, all: false };
    k.canAsk = function (sc) { if (this !== k) return real.call(this, sc); if (real.call(this, sc)) asked = true; return false; };
    const turn = k._ghostTurn; k._ghostTurn = function (ev) { if (this === k) turns++; return turn.call(this, ev); };
    const see = (ev) => { const s = ev.some((e) => e.t === 'ghostStop'); if (s) { r.all = true; if (turns <= 1) r.now = true; if (turns <= 2) r.next = true; if (!asked) r.ask = true; } };
    see(k.go()); let q = 0; while (!k.over && k.pan.phase === 'play' && q++ < 90) { k.setTarget(botAim(k)); see(k.playCard(botPickCard(k).uid)); }
    if (!asked && !r.all && !(k.aliveCount === 0) && k.pan.result && k.pan.result.type !== 'stop') r.ask = true; // 다시 못 묻고 손패가 끝났다: 고박
    return r;
  };
  for (let s = from; s < to; s++) {
    const opts = { seed: `${seed}룰-${s}`, wins: s % 5, runs: 3 + s, stake: s % 4 === 3 ? 1 + (s >> 2) % 5 : 0, bonus: [...PLAIN.slice(0, [0, 5, 15, 30][(s >> 1) % 4]), ...(LEADS.length && s % 3 === 1 ? [LEADS[Math.floor(s / 3) % LEADS.length]] : [])] }, limit = [0, 1, 2, 4][s % 4]; let g;
    try {
      g = new Game(opts); let pans = 0;
      while (!g.over && pans++ < 9) {
        const at = (x = '') => `시드 ${opts.seed} · ${g.round}라운드 ${g.pan ? g.pan.turn : 0}턴${x}`;
        const open = g.startRound(); if (g.over) break;
        { const own = opts.bonus.filter((id) => LEADS.includes(id)), l = open.filter((e) => e.t === 'lead'), h = g.pan.hand.filter((c) => c.first); if ((g.lead || '') !== own.join() || l.length !== own.length || h.length !== own.length || (own.length && (l[0].id !== own[0] || h[0].uid !== l[0].uid)) || (g.bonusDeck || []).some((id) => LEADS.includes(id))) keep(out.lead, `${at()}: 모은 길잡이패 ${own.join() || '없음'}, 정해진 것 ${g.lead || '없음'}, 알림 ${l.length}번, 첫 손에 ${h.length}장`); if (own.length) out.leads++; }
        if (g.pan.phase === 'choice') g.chooseFight(); out.pans++; let book = new Ledger(g), q = 0, asks = 0;
        while (!g.over && g.pan.phase !== 'ended' && q++ < 90) {
          const calling = g.pan.phase === 'gostop', danger = g.dangers(), own0 = g.score().own, need0 = calling ? 0 : g.askNeed(); let goes = false; { const k = calling ? '고 물음 창' : g.pan.go ? '고 뒤 내 차례' : '고 앞 내 차례', t = (out.seenRed[k] ||= [0, 0, 0, 0, 0]), red = danger.filter((d) => markLevel(d, MARK) === 2); t[0]++; t[1] += g.aliveCount; t[2] += red.length; t[3] += red.filter((d) => d.p1 < 0.01).length; if (red.length > g.aliveCount / 2) t[4]++; }
          if (calling) {
            if (own0 < WIN) keep(out.low, `${at()}: 내 족보 ${own0}점에 물었다`);
            goes = g.pan.go < limit || !g.canStop(); const pv = g.goPreview();
            if (pv && !asks++) { const f = future(g); put('now', pv.risk.now, f.now); put('next', pv.risk.next, f.next); put('all', pv.risk.all, f.all); put('ask', pv.risk.ask, f.ask); } // 한 판의 물음은 서로 닮았으니 첫 물음만 센다
          }
          const before = g.pan.turn, go0 = g.pan.go, last0 = g.pan.lastGoScore; let ev;
          if (!calling) { g.setTarget(botAim(g)); ev = g.playCard(botPickCard(g).uid); } else ev = goes ? g.go() : g.stop();
          const stop = ev.find((e) => e.t === 'ghostStop'), lapped = ev.some((e) => e.t === 'lap' || e.t === 'tick');
          if (!calling && lapped && danger.length) put('red', Math.min(1, danger.reduce((a, d) => a + d.p1, 0)), !!stop);
          if (stop) {
            out.loss++; const d = danger.find((x) => x.i === stop.ghost); if (d && !d.front) out.outside++; if (d && d.p1 < 0.01) out.faint++; if (!markLevel(d, MARK)) keep(out.dark, `${at()}: ${stop.name} ${stop.score}점, 엔진이 말한 확률은 다음 차례 ${d ? `${(100 * d.p1).toFixed(2)}% · 두 차례 안 ${(100 * (d.p2 || 0)).toFixed(2)}%` : '없음'}${calling ? ' (고를 부른 순간)' : ''}`); if (!d || !(d.p1 > 0) || d.level !== 2) keep(out.unmarked, `${at()}: ${stop.name} ${stop.score}점, 표시 ${d ? `단계 ${d.level} ${d.p1}` : '없음'}`);
            const pts = countPoints(stop.cards || [], stop.cardPi || 0); if (pts !== stop.score) keep(out.wrong, `${at()}: 난 백귀 ${stop.name} ${stop.score}점, 먹은 패로는 ${pts}점`); if (stop.score < WIN) keep(out.low, `${at()}: ${stop.name}이 ${stop.score}점에 났다`);
          }
          // 고 뒤 1점: 물을 수 있는 점수인데 묻지 않고 지나간 차례를 찾는다
          if (!calling && go0 > 0 && !g.over && g.pan.phase === 'play' && g.pan.go === go0 && g.pan.turn > before) { const own = g.score().own; if (own >= last0 + 1 && own >= WIN && !g.askBlock()) keep(out.missed, `${at()}: ${go0}고 뒤 ${last0}점 → ${own}점인데 묻지 않았다`); }
          if (!calling && go0 > 0 && g.pan.phase === 'gostop' && g.score().own - last0 === 1) out.reask++;
          if (!calling && g.pan.phase === 'gostop' && g.score().own < need0) keep(out.early, `${at()}: ${need0}점이 있어야 하는데 ${g.score().own}점에 물었다`);
          if (g.pan.phase !== 'ended' && !g.over) {
            const b = book.step(g, ev); out.laps += b.laps; out.blind = Math.max(out.blind, book.lost || 0); for (const x of b.bad) keep(out.ledger, `${at()}: ${x}`); const w = wrongGhosts(g); for (const x of w) keep(out.wrong, `${at()}: ${x}`); for (const x of g.alive) { out.ghosts++; if (x.score >= 3) out.scored++; }
          }
        }
        const r = g.pan.result; if (r) out.end[r.type] = (out.end[r.type] || 0) + 1; if (!g.over && g.shop) botShop(g);
      }
    } catch (e) { keep(out.errors, `시드 ${opts.seed}: ${(e.stack || e.message).split('\n').slice(0, 2).join(' ')}`); }
  }
  for (const k of Object.keys(out)) if (Array.isArray(out[k]) && out[k].more) out[k].push(`… 그 밖에 ${out[k].more}건`);
  return out;
}

/** 할머니의 도움: 제패 0~4번, 런마다 판을 끝까지 */
async function help() {
  const { Game, botPickCard, botShop } = await import(pathToFileURL(path.join(ROOT, 'src/engine.js'))), bad = [], seen = { on: 0, off: 0, late: 0 };
  const run = (o, want) => { try { run1(o, want); } catch (e) { bad.push(`시드 ${o.seed}: 엔진 오류 ${e.message}`); } };
  const run1 = (o, want) => { const g = new Game(o); let pans = 0; while (!g.over && pans++ < 8) { const ev = g.startRound(); if (g.over) break; const l = ev.filter((e) => e.t === 'helpLend'), held = g.pan.hand.filter((c) => c.lent).length, yes = want && g.round <= HELP_PANS && !g.loop, where = `제패 ${o.wins ?? '모름'}번${o.mode === 'daily' ? ' 오늘의 도전' : ''} · ${g.round}라운드 (시드 ${o.seed})`;
    const late = yes && !!o.novice && g.round === 1; if (late) { if (l.length || held) bad.push(`${where}: 첫 손님의 첫 판인데 셋째 차례보다 먼저 건넸다`); } else if (yes && (l.length !== 1 || held !== 1)) bad.push(`${where}: 도움이 없다`); if (!yes && (l.length || held)) bad.push(`${where}: 도움이 나왔다`); seen[yes ? 'on' : 'off']++; if (want && g.round > HELP_PANS) seen.late++; if (g.pan.phase === 'choice') g.chooseFight(); let q = 0; const gave = []; while (!g.over && g.pan.phase !== 'ended' && q++ < 90) gave.push(...((g.pan.phase === 'play' ? g.playCard(botPickCard(g).uid) : late && g.pan.lend ? g.go() : g.canStop() ? g.stop() : g.go()) || []).filter((e) => e.t === 'helpLend')); if (late ? gave.length !== 1 || !gave[0].late || gave[0].turn !== 3 : gave.length) bad.push(`${where}: 판 도중의 건넴이 ${gave.length}번 (${gave.map((e) => e.turn + '차례').join()})`); if (!g.over && g.shop) botShop(g); } };
  for (let i = 0; i < 12; i++) { for (let w = 0; w <= 4; w++) run({ seed: `도움${i}`, wins: w, runs: 5 + w }, w < HELP_WINS); run({ seed: `도움${i}`, wins: 0, runs: 0, novice: true, rookie: true }, true); run({ seed: `도움${i}`, wins: 0, runs: 0, mode: 'daily' }, false); }
  return { bad, seen };
}
/** 새 런을 여는 화면 코드가 제패 수를 엔진에 넘기는가 */
function passesWins() { const l = []; for (const f of srcFiles()) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/new Game\(\{[\s\S]*?\}\)/g)) { if (/meta\./.test(m[0]) && !/\bwins\b/.test(m[0])) l.push(`${rel(f)}:${s.slice(0, m.index).split('\n').length} 새 런에 wins 를 넘기지 않는다. 엔진은 모르면 돕지 않으므로 할머니의 도움이 아예 안 나온다`); } } return l; }
const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
function srcFiles() { const out = [], walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.js$/.test(e.name) && !/qa-hooks/.test(e.name)) out.push(f); } }; walk(path.join(ROOT, 'src')); return [...out, path.join(ROOT, 'index.html')]; }
/** 소스에서 옛 룰의 글을 찾는다. 주석은 뺀다. 꼬리표(<b>)는 걷고 본다 */
function oldText() {
  const l = []; for (const f of srcFiles()) fs.readFileSync(f, 'utf8').split('\n').forEach((line, k) => {
    if (/^\s*(\/\/|\/?\*)/.test(line)) return; const t = line.replace(/\/\*.*?\*\//g, '').replace(/(^|[;{},\s])\/\/ .*$/, '$1').replace(/\$\{CFG\.rivals\}/g, '3').replace(/<[^>]+>/g, ''); for (const x of oldSays(t)) l.push(`${rel(f)}:${k + 1} “${x.hit}” — ${x.why}`); }); return [...new Set(l)];
}

if (!isMainThread) parentPort.postMessage(await work(workerData));
else {
  const RUNS = +opt('runs', 160), JOBS = Math.min(+opt('jobs', 4), RUNS), seed = opt('seed', ''), t0 = Date.now(), one = Math.ceil(RUNS / JOBS);
  const parts = await Promise.all(Array.from({ length: JOBS }, (_, j) => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { root: ROOT, seed, from: j * one, to: Math.min(RUNS, (j + 1) * one) } }); w.on('message', ok); w.on('error', no); })));
  const sum = (k) => parts.reduce((a, p) => a + p[k], 0), all = (k) => parts.flatMap((p) => p[k]), rows = []; let bad = 0;
  const say = (name, l, note = '') => { rows.push({ name, ok: !l.length, detail: l, note }); if (l.length) bad++; console.log(`${l.length ? '✕' : '○'} ${name}${note ? ` · ${note}` : ''}`); for (const x of l.slice(0, 8)) console.log(`      ${x}`); if (l.length > 8) console.log(`      … 나머지 ${l.length - 8}건`); };
  const bins = {}; for (const p of parts) for (const [k, b] of Object.entries(p.bins)) { bins[k] ||= b.map(() => [0, 0, 0, 0]); b.forEach((x, i) => x.forEach((v, j) => { bins[k][i][j] += v; })); }
  const end = {}; for (const p of parts) for (const [k, v] of Object.entries(p.end)) end[k] = (end[k] || 0) + v;
  console.log(`${rel(ROOT) || '.'} ${ROOT}\n${RUNS}런 ${sum('pans')}판 · ${Object.entries(end).map(([k, v]) => `${{ stop: '내가 남', ghostStop: '백귀가 먼저', nagari: '나가리' }[k] || k} ${v}`).join(' · ')}\n`);
  say('엔진 오류 0', all('errors'));
  say('길잡이패는 모은 것 하나가 모든 판의 첫 손에 온다', all('lead'), sum('leads') ? `길잡이패를 가진 판 ${sum('leads')}` : '이 엔진에는 길잡이패가 없다');
  say('백귀 점수 = 먹은 패로 따로 센 점수', all('wrong'), `백귀 ${sum('ghosts').toLocaleString()}번 셈, 그 가운데 3점 이상 ${sum('scored').toLocaleString()}번`);
  say('먹은 패 = 바퀴에서 가져간 패', all('ledger'), `${sum('laps').toLocaleString()}바퀴${parts.some((p) => p.blind) ? ' · 정체를 모르는 패가 있었다' : ''}`);
  say(`나는 점수는 모두 ${WIN}점`, all('low')); say('고 뒤 1점만 올라도 다시 묻는다', all('missed'), `꼭 1점 올라 물은 것 ${sum('reask')}번`); say('모자란 점수에는 묻지 않는다', all('early'));
  // 총괄이 정한 문턱(12월 24일): 다음 차례 0.5% 이하이고 두 차례 안 5% 미만이면 표시가 없어도 된다. 화면이 이보다 더 감추면 실패다
  const MARK = MARKS(), OKD = { faint: 0.005, soon: 0.05 }, dark = all('dark'); say('정한 문턱(다음 차례 0.5% · 두 차례 안 5%)보다 더 감추지 않는다', !MARK ? ['백귀 경고 문턱을 읽지 못했다'] : MARK.faint > OKD.faint || MARK.soon > OKD.soon ? [`화면의 문턱이 ${MARK.faint * 100}% · ${MARK.soon * 100}% 다`, ...dark] : [], `문턱 아래라 표시 없이 진 판 ${dark.length} / ${sum('pans')}`);
  say('엔진의 위험 목록에 없던 백귀에게 진 판 0', all('unmarked'), `백귀에게 진 ${sum('loss')}판, 그 가운데 앞선 셋 밖 ${sum('outside')}판, 1%도 안 된다던 백귀에게 ${sum('faint')}판`);
  // 모두가 붉으면 표시가 없는 것과 같다. 산 백귀의 절반 넘게 붉은 때가 열 번에 한 번을 넘으면 실패로 친다
  const reds = {}; for (const p of parts) for (const [k, t] of Object.entries(p.seenRed)) { reds[k] ||= [0, 0, 0, 0, 0]; t.forEach((v, i) => { reds[k][i] += v; }); }
  say('붉은 테두리가 골라서 켜진다 (절반 넘게 붉은 때 10% 이하)', Object.entries(reds).filter(([, t]) => t[4] / t[0] > 0.1).map(([k, t]) => `${k}: 산 백귀 평균 ${(t[1] / t[0]).toFixed(0)}명에 붉은 것 ${(t[2] / t[0]).toFixed(0)}명, 그 가운데 날 확률 1% 미만이 ${(t[3] / t[0]).toFixed(0)}명. 절반 넘게 붉은 때 ${(100 * t[4] / t[0]).toFixed(0)}% (${t[0]}번)`));
  // 구간마다 어긋남이 3.5시그마와 5%p 를 함께 넘으면 실패. 전체 평균은 3%p
  const off = [], table = {}; for (const [k, b] of Object.entries(bins)) {
    table[k] = b.map(([n, p, hit, v], i) => ({ from: EDGES[i], n, said: n ? p / n : 0, was: n ? hit / n : 0, z: v > 0 ? (hit - p) / Math.sqrt(v) : 0 })); const n = b.reduce((a, x) => a + x[0], 0), p = b.reduce((a, x) => a + x[1], 0), h = b.reduce((a, x) => a + x[2], 0), v = b.reduce((a, x) => a + x[3], 0), pc = (x) => `${(x * 100).toFixed(1)}%`;
    if (n && Math.abs(h - p) / n > 0.03 && Math.abs(h - p) / Math.sqrt(v) > 3.5) off.push(`${SHOWN[k]}: 보여 준 평균 ${pc(p / n)}, 실제 ${pc(h / n)} (${n}번, ${((h - p) / Math.sqrt(v)).toFixed(1)}시그마)`);
    for (const r of table[k]) if (r.n >= 20 && Math.abs(r.was - r.said) > 0.05 && Math.abs(r.z) > 3.5) off.push(`${SHOWN[k]}: ${pc(r.said)}라 한 ${r.n}번에 실제 ${pc(r.was)} (${r.z.toFixed(1)}시그마)`);
  }
  say('보여 준 질 확률 = 실제로 진 비율', off); for (const [k, t] of Object.entries(table)) { console.log(`      ${SHOWN[k]}`); console.log(`        ${t.filter((r) => r.n).map((r) => `${(r.said * 100).toFixed(1)}→${(r.was * 100).toFixed(1)}% (${r.n})`).join(' · ')}`); }
  const h = await help(); say('할머니의 도움은 첫 세 판에만, 세 번 제패한 뒤에는 없다', h.bad, `도와야 할 판 ${h.seen.on} · 돕지 않을 판 ${h.seen.off}(그 가운데 넷째 판부터 ${h.seen.late})`);
  say('화면이 제패 수를 엔진에 넘긴다', passesWins()); say('옛 룰의 글이 소스에 없다', oldText());
  console.log(`\n${bad ? `실패 ${bad}가지` : '전부 통과'} · ${((Date.now() - t0) / 1000).toFixed(0)}초`);
  if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify({ at: new Date().toISOString(), root: ROOT, runs: RUNS, ok: !bad, rows, calibration: table }, null, 1)); process.exitCode = bad ? 1 : 0;
}
