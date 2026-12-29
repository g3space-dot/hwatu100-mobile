#!/usr/bin/env node
/**
 * 메인 스레드가 쓴 셈 시간(CPU). 벽시계가 아니라 스레드가 실제로 쓴 시간이라, 다른 프로그램이 바빠도 판끼리 견줄 수 있다.
 *
 *   node tools/cpu-tasks.mjs [--roots .,../p15] [--scenes settle9,normal,storm] [--n 3] [--port 4744]
 *     장면마다 폴더를 번갈아 n 번 잰다. 메인 스레드 CPU 합 · CPU 50ms 넘는 일의 수와 합 · 가장 긴 일 · 벽시계로 50ms 넘은 일(참고)
 *   --profile        50ms 넘는 일마다 무엇이 썼는지(스타일·배치·칠하기·그림 풀기·쓰레기 치우기·함수 이름) 적는다. 프로파일러가 시간을 더 쓰므로 이때의 합은 견주지 않는다
 *   --over 50        이만큼(CPU ms) 넘는 일만 적는다
 *   --query silent=1 소리를 만들되 내지는 않는다. mute=1 이면 소리를 만들지 않는다
 *   --json <파일>
 */
import fs from 'node:fs'; import path from 'node:path'; import { Worker } from 'node:worker_threads'; import { fileURLToPath } from 'node:url'; import { qaLock, ledger, freeGB } from './qa-lock.mjs';
const a = process.argv.slice(2), av = (k, d) => (a.includes('--' + k) ? a[a.indexOf('--' + k) + 1] : d), HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PROF = a.includes('--profile'), OVER = +av('over', 50), N = +av('n', PROF ? 1 : 3), PORT = +av('port', 4744), QUERY = av('query', 'silent=1'), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const roots = av('roots', HOME).split(',').map((r) => path.resolve(r)), scenes = av('scenes', 'settle9,normal,storm').split(',');
// 장면마다 하는 일과 재는 길이. qa-shot 의 화면 속도 묶음과 같다
const DO = { settle9: ["document.querySelector('#btn-stop').click();", 9000], normal: ['(async () => { for (let i = 0; i < 2; i++) { await W.botStep(); await new Promise((r) => setTimeout(r, 150)); } })();', 5000], storm: ['W.play(s.play.uid);', 5000], chain20: ['W.play(s.next.uid);', 9000], chain40: ['W.play(s.next.uid);', 12000], gostop: ["document.querySelector('#btn-stop').click();", 9000] };
const book = ledger('cpu-tasks'), free = await qaLock('cpu-tasks').catch((e) => { console.error(e.message); process.exit(e.code === 'LOWMEM' ? 4 : 1); }); setTimeout(() => { console.error('실패: 제한 시간 9분을 넘겨 멈춘다'); process.exit(2); }, 540000).unref();
const srv = roots.map((r, i) => { const w = new Worker(path.join(r, 'serve.mjs'), { argv: ['--port', String(PORT + i)], stdout: true, stderr: true }); w.on('error', () => {}); return w; }); const all = [];
async function take(i, scene) {
  const origin = `http://127.0.0.1:${PORT + i}`; for (let k = 0; k < 50; k++) { if (await fetch(origin).then((r) => r.ok, () => 0)) break; await sleep(100); }
  const ws = new WebSocket((await (await fetch('http://127.0.0.1:9222/json/version')).json()).webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('크롬에 닿지 않는다')); }); let id = 0, ended; const wait = new Map(), evs = [], errs = [];
  const raw = (method, params = {}, sessionId) => new Promise((r, no) => { const k = ++id, stop = setTimeout(() => { wait.delete(k); no(new Error('크롬이 40초 동안 답하지 않는다: ' + method)); }, 40000); wait.set(k, (m) => { clearTimeout(stop); m.error ? no(new Error(method + ': ' + m.error.message)) : r(m.result); }); ws.send(JSON.stringify({ id: k, method, params, sessionId })); });
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Tracing.dataCollected') { for (const x of m.params.value) evs.push(x); } else if (m.method === 'Tracing.tracingComplete') ended?.(); else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const ctx = (await raw('Target.createBrowserContext', { disposeOnDetach: true })).browserContextId; book.add(ctx);
  try {
    const t = (await raw('Target.createTarget', { url: 'about:blank', browserContextId: ctx, background: true })).targetId, s = (await raw('Target.attachToTarget', { targetId: t, flatten: true })).sessionId, send = (m, p) => raw(m, p, s);
    const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result?.value; };
    await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: 'let __s = 7; Math.random = () => { __s = (__s * 16807) % 2147483647; return (__s - 1) / 2147483646; };' }); await send('Page.navigate', { url: `${origin}/?${QUERY}` });
    for (let k = 0; k < 400; k++) { if (await ev('!!(window.__HWATU__&&window.__HWATU__.ready())').catch(() => 0)) break; await sleep(100); }
    await ev(`(async () => { const W = window.W = __HWATU__; window.s = await (await fetch('/tools/scenes/${scene}.json')).json(); W.meta.tutorialDone = true; W.audio.unlock(); /* 사람은 첫 손짓에서 소리가 이미 열려 있다 */ W.resume(s.save); await new Promise((r) => setTimeout(r, 1500)); for (let k = 0; k < 200 && W.busy; k++) await new Promise((r) => setTimeout(r, 50)); for (let k = 0; k < 100 && W.audio.ahead && !W.audio.airs?.sigh; k++) await new Promise((r) => setTimeout(r, 100)); /* 미리 만드는 소리가 끝난 뒤, 사람이 치는 때처럼 */ return 1; })()`); await sleep(500);
    await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { recordMode: 'recordAsMuchAsPossible', includedCategories: ['toplevel', 'devtools.timeline', 'disabled-by-default-devtools.timeline', 'blink.user_timing', 'v8', ...(PROF ? ['disabled-by-default-v8.cpu_profiler'] : [])], excludedCategories: ['*'] } });
    const [act, ms] = DO[scene]; await ev(`performance.mark('qa-go'); (() => { ${act} return 1; })()`); await sleep(ms); await ev(`performance.mark('qa-end'); 1`); const state = await ev('(() => { const g = W.game; return { busy: W.busy, phase: g?.pan?.phase, nyang: g?.nyang }; })()');
    await new Promise((r, no) => { ended = r; send('Tracing.end').catch(no); setTimeout(() => no(new Error('기록이 끝나지 않는다')), 60000).unref(); });
    return { evs, state, errs };
  } finally { await Promise.race([raw('Target.disposeBrowserContext', { browserContextId: ctx }).then(() => book.drop(ctx), () => {}), sleep(8000)]); ws.close(); }
}
/** 겹쳐 든 일에서 저만 쓴 CPU 를 센다 */
function selfOf(list) { const st = [], out = {}; for (const e of list) { while (st.length && st.at(-1).ts + st.at(-1).dur <= e.ts) st.pop(); const c = e.tdur || 0; if (st.length) st.at(-1).self -= c; const n = { ts: e.ts, dur: e.dur, self: c, name: e.name }; st.push(n); (out.l ||= []).push(n); } const by = {}; for (const n of out.l || []) by[n.name] = (by[n.name] || 0) + n.self / 1000; return by; }
function digest({ evs }) {
  const go = evs.find((e) => e.name === 'qa-go'), end = evs.find((e) => e.name === 'qa-end'); if (!go || !end) throw new Error('기록에 표시가 없다'); const mine = evs.filter((e) => e.pid === go.pid && e.tid === go.tid && e.ph === 'X' && e.ts + e.dur >= go.ts && e.ts <= end.ts).sort((x, y) => x.ts - y.ts || y.dur - x.dur);
  const tasks = mine.filter((e) => /RunTask$/.test(e.name)).filter((e, i, l) => !i || e.ts >= l[i - 1].ts + l[i - 1].dur || l[i - 1].dur < e.dur), cpu = tasks.reduce((n, e) => n + (e.tdur || 0), 0) / 1000, long = tasks.filter((e) => (e.tdur || 0) > OVER * 1000), by = selfOf(mine);
  const row = { cpu: Math.round(cpu), n: long.length, sum: Math.round(long.reduce((x, e) => x + e.tdur, 0) / 1000), max: Math.round(Math.max(0, ...tasks.map((e) => (e.tdur || 0) / 1000))), wall: tasks.filter((e) => e.dur > 50000).length, by: Object.fromEntries(Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => [k, Math.round(v)])) };
  if (PROF) { row.long = long.map((t) => { const inn = mine.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur), b = selfOf(inn); return { at: Math.round((t.ts - go.ts) / 1000), cpu: Math.round(t.tdur / 1000), wall: Math.round(t.dur / 1000), by: Object.entries(b).sort((x, y) => y[1] - x[1]).slice(0, 7).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' · '), js: stacks(evs, go, t.ts, t.ts + t.dur) }; }); row.all = stacks(evs, go, go.ts, end.ts, 40); }
  return row;
}
/** 표본에서 함수 이름. 저만 쓴 것(self)과, 게임 코드의 줄까지 거슬러 오른 것(own) */
let cache = null;
function samples(evs, go) { if (cache?.evs === evs) return cache.out; const nodes = new Map(), out = []; let t = 0, pid = null; const ids = new Set(evs.filter((e) => e.name === 'Profile' && e.pid === go.pid && e.tid === go.tid).map((e) => e.id)); for (const e of evs.filter((e) => (e.name === 'Profile' || e.name === 'ProfileChunk') && e.pid === go.pid && ids.has(e.id))) { if (e.name === 'Profile') { t = e.args.data.startTime; continue; } const d = e.args.data; for (const n of d.cpuProfile?.nodes || []) nodes.set(n.id, n); (d.cpuProfile?.samples || []).forEach((sid, i) => { t += d.timeDeltas[i]; out.push([t, sid, d.timeDeltas[i]]); }); } cache = { evs, out: { nodes, out } }; return cache.out; }
function stacks(evs, go, from, to, top = 9) {
  const { nodes, out } = samples(evs, go), self = new Map(), own = new Map(), add = (m, k, v) => m.set(k, (m.get(k) || 0) + v), nm = (c) => `${c.functionName || '(이름 없음)'}${c.url ? ' ' + c.url.split('/').slice(-1)[0].split('?')[0] + ':' + (c.lineNumber + 1) : ''}`;
  for (const [t, sid, dt] of out) { if (t < from || t > to) continue; let n = nodes.get(sid); if (!n) continue; const c = n.callFrame; if (/^\((idle|program)\)$/.test(c.functionName)) { add(self, c.functionName, dt); continue; } add(self, nm(c), dt); const seen = new Set(); for (let k = n; k; k = nodes.get(k.parent)) { const f = k.callFrame; if (!f.url) continue; const x = nm(f); if (!seen.has(x)) { seen.add(x); add(own, x, dt); } } }
  const l = (m) => [...m].sort((x, y) => y[1] - x[1]).filter((x) => x[1] > 1500).slice(0, top).map(([k, v]) => `${k} ${(v / 1000).toFixed(0)}`); return { self: l(self), own: l(own) };
}
try {
  for (const sc of scenes) for (let n = 0; n < N; n++) for (const [i, r] of roots.entries()) {
    if (freeGB() < 3) { console.log(`남은 메모리 ${freeGB()}GB. 여기서 멈춘다`); process.exitCode = 4; throw new Error('메모리 부족'); }
    const got = await take(i, sc), d = digest(got); if (got.errs.length) console.log('  오류', got.errs.slice(0, 3).join(' | ')); all.push({ root: path.basename(r), scene: sc, n, state: got.state, ...d }); console.log(`${sc.padEnd(8)} ${path.basename(r).padEnd(10)} CPU ${String(d.cpu).padStart(6)}ms · 50ms 넘는 일 ${d.n}번 ${d.sum}ms · 가장 긴 ${d.max}ms · (벽시계 ${d.wall}번) · ${JSON.stringify(got.state)}`);
    if (PROF) { console.log('  갈래', JSON.stringify(d.by)); for (const t of d.long) console.log(`  +${t.at}ms CPU ${t.cpu} 벽 ${t.wall} | ${t.by}\n      스스로 ${t.js.self.join(' | ')}\n      게임 ${t.js.own.join(' | ')}`); console.log('  전체 스스로\n    ' + d.all.self.join('\n    ') + '\n  전체 게임\n    ' + d.all.own.join('\n    ')); }
  }
  if (roots.length > 1 || N > 1) { console.log('\n가운데값'); const mid = (l) => l.sort((x, y) => x - y)[l.length >> 1]; for (const sc of scenes) for (const r of roots) { const l = all.filter((x) => x.scene === sc && x.root === path.basename(r)); console.log(`${sc.padEnd(8)} ${path.basename(r).padEnd(10)} CPU ${mid(l.map((x) => x.cpu))}ms · 50ms 넘는 일 ${mid(l.map((x) => x.n))}번 ${mid(l.map((x) => x.sum))}ms · 가장 긴 ${mid(l.map((x) => x.max))}ms`); } }
} catch (e) { console.error('실패', e.message); process.exitCode ||= 1; } finally { if (av('json')) fs.writeFileSync(av('json'), JSON.stringify(all, null, 1)); await Promise.all(srv.map((w) => w.terminate())); free(); }
