#!/usr/bin/env node
/**
 * 01-B 실기 캡처·검증 도구 (R-049: 공용 크롬 :9222 격리 컨텍스트 · 히든 · 음소거 · 자기 탭만 정리)
 *
 *   node tools/qa-shot.mjs all    --port 4740 --tag r7     전부. 묶음을 차례로 돌린다
 *   node tools/qa-shot.mjs scenes --port 4725 --tag view   장면 캡처만. 쉼표로 여럿: text,save
 *
 *   묶음  scenes 장면 · play 완주 · audio 소리 · text 글자 · save 저장 · keys 키보드 · sizes 창 크기 · soak 오래 돌리기 · frames 화면 속도
 *   --only storm,shop   장면 묶음에서 고른 장면만
 *   --final             최종 판정. 아직 없는 그림과 낡은 장면도 실패로 친다
 *   --root <폴더>        다른 폴더에 떠 둔 사본을 검사한다. 결과 그림은 여전히 여기 qa/ 에
 *   readouts            백귀 확률과 연쇄 추천이 엔진과 맞는지 저장 장면으로 확인한다
 *   journey             저장이 빈 브라우저에서 첫 문 → 빌린 패 → 첫 보너스패 → 졸업까지 진짜 마우스로 눌러 간다
 *   rules               새 룰이 화면에 맞게 나오는가. 엔진만 보는 것은 tools/rule-check.mjs
 *   --patience 5        화면 속도(frames)를 재려고 조용해지기를 기다리는 분. 끝내 붐비면 재지 않고 "미룸" 으로 적는다(종료 코드 3)
 *   --profile           완주가 어디서 시간을 쓰는지 보고서 data.top 에 적는다
 *   grid                단추를 칸으로 나눠 진짜 마우스로 눌러 본다 (tools/click-grid.mjs)
 *   --json              표 대신 JSON 을 찍는다
 *   --tabs 4            한 번에 여는 탭 수를 정한다. 적지 않으면 묶음은 하나씩 돌고, 한 묶음 안의 서로 기대지 않는 조각은 남은 메모리에 맞춰 함께 돈다(8GB 넘게 남으면 셋, 아니면 하나)
 *   여러 세션이 함께 부르면 하나만 돌고 나머지는 차례를 기다린다. 남은 메모리가 3GB 아래면 시작하지 않고, 끝내 모자라면 종료 코드 4 (tools/qa-lock.mjs)
 *   결과  qa/<tag>_*.png · qa/<tag>_report.json · 하나라도 실패하면 종료 코드 1
 *
 * 묶음마다 하는 일과 판정 기준은 _work/r4/reports/qatool.md
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { Worker } from 'node:worker_threads';
import { fileURLToPath, pathToFileURL } from 'node:url'; import { spawnSync } from 'node:child_process';
import { qaLock, qaAlone, cpuLoad, freeGB, memGate, ledger } from './qa-lock.mjs';
import { readMarkRule } from './read-mark-rule.mjs';
import { grid, line as gridLine, SHOP_CASES, openShopCase } from './click-grid.mjs';

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const QA = path.join(HOME, 'qa'); fs.mkdirSync(QA, { recursive: true });
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const ROOT = opt('root', null) ? path.resolve(String(opt('root'))) : HOME; // 검사할 게임 폴더. 다른 세션이 고치는 중이면 사본을 떠서 준다
const mode = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const tag = opt('tag', 'r'), PORT = +opt('port', 4712), FINAL = !!opt('final', false), ONLY = opt('only', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let T0 = Date.now(); const sec = (t = T0) => (Date.now() - t) / 1000;

// ───────────────────────── 아직 없는 그림 (계약서 §3 목록) ─────────────────────────
const LATER = /\/assets\/(relics\/r(3[3-9]|[4-9]\d|10[01])\.png|talismans\/(paper_[1-4]|slot|ed_(foil|holo|jusa))\.png|ghosts\/boss_(jangsan|taxman|mulgwi|dalgyal|dueoksini)\.png|cards\/sp_(curse|timebomb)\.png|ui\/(banner_gold|ribbon_win)\.png|fx\/(comet_red|comet_gold|ring|glyph)\.png)$/;
/** 뒤에 나온 설계 문서(DESIGN*.md)가 적어 둔 그림도 같은 대접을 한다. <아이디> 는 아무 이름이나 */
const PLANNED = (() => { const out = []; const dir = path.join(HOME, '_work/r4'); try { for (const f of fs.readdirSync(dir)) if (/^DESIGN.*\.md$/.test(f)) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/[\w/]*[\w<>{},가-힣]+\.(?:png|jpg)/g)) out.push(new RegExp((m[0].startsWith('assets/') ? '/' : '/assets/\\w+/') + m[0].replace(/<[^>]+>/g, '@@').replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{([^}]+)\}/g, (_, l) => `(${l.split(',').join('|')})`).replace(/@@/g, '\\w+') + '$')); } catch { /* 문서가 없으면 계약서 목록만 쓴다 */ } return out; })();
/** 문서에는 있으나 폴더에 아직 없는 그림. 폴더에 있는데 안 뜨는 것은 봐주지 않는다 */
const onDisk = (u) => { const m = /\/(assets\/[^?#]+)/.exec(u); return !!m && fs.existsSync(path.join(ROOT, decodeURIComponent(m[1]))); };
const isLater = (u) => (LATER.test(u) || PLANNED.some((r) => r.test(u))) && !onDisk(u);
const missingArt = new Set(), strayArt = new Map();

// ───────────────────────── 서버: 스레드로 띄운다. 이 프로세스가 어떻게 죽든 함께 꺼진다 ─────────────────────────
// 스레드 하나가 포트 여럿을 듣는다. 파일은 처음 읽은 것을 기억해 모든 묶음에 똑같이 준다. NAS 를 탭마다 다시 읽지 않고,
// 도는 동안 다른 세션이 파일을 바꿔도 이번 검사는 같은 판을 끝까지 본다. 게임의 진짜 서버 serve.mjs 는 완주 묶음에서 따로 확인한다
const SERVER = `
const { parentPort, workerData: ROOT } = require('node:worker_threads'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', mjs: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', woff2: 'font/woff2', ttf: 'font/ttf' };
const kept = new Map(); const read = (f) => { if (!kept.has(f)) kept.set(f, (async () => { for (let i = 0; i < 4; i++) { try { return await fs.promises.readFile(f); } catch (e) { if (e.code === 'ENOENT' || e.code === 'EISDIR') return null; await new Promise((r) => setTimeout(r, 120)); } } return null; })()); return kept.get(f); };
// 코드는 시작할 때 한꺼번에 읽어 둔다. 도는 도중에 처음 여는 파일이 남이 고치는 중인 판과 섞이지 않는다
read(path.join(ROOT, 'index.html')); try { for (const e of fs.readdirSync(path.join(ROOT, 'src'), { recursive: true })) if (/\\.(js|css|json)$/.test(e)) read(path.join(ROOT, 'src', e)); } catch {}
const on = async (req, res) => { try {
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.resolve(ROOT, u === '/' ? 'index.html' : u.replace(/^\\/+/, '')); const d = f.startsWith(ROOT) ? await read(f) : null; if (!d) { res.writeHead(404); res.end(); return; }
  const h = { 'Content-Type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' }; const m = /^bytes=(\\d*)-(\\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) { const s = m[1] ? +m[1] : Math.max(0, d.length - +m[2]), e = m[1] && m[2] ? Math.min(+m[2], d.length - 1) : d.length - 1; if (s > e) { res.writeHead(416); res.end(); return; } res.writeHead(206, { ...h, 'Content-Range': 'bytes ' + s + '-' + e + '/' + d.length, 'Content-Length': e - s + 1 }); res.end(d.subarray(s, e + 1)); return; }
  res.writeHead(200, { ...h, 'Content-Length': d.length }); res.end(d); } catch (e) { try { res.writeHead(500); res.end(); } catch {} } };
let miss = 0; setInterval(() => { if (++miss > 10) process.kill(process.pid, 'SIGKILL'); }, 30000).unref();
parentPort.on('message', (port) => { if (port === 'beat') { miss = 0; return; } const s = http.createServer(on); s.once('error', (e) => parentPort.postMessage({ port, code: e.code || 'ERR' })); s.listen(port, '127.0.0.1', () => parentPort.postMessage({ port: s.address().port, asked: port })); });
`;
let server = null; const asks = new Map(), taken = new Set();
function listen(port) {
  if (!server) { server = new Worker(SERVER, { eval: true, workerData: ROOT }); setInterval(() => server.postMessage('beat'), 10000).unref(); server.on('message', (m) => { const k = m.asked ?? m.port, f = asks.get(k); asks.delete(k); if (f) f(m); }); server.on('error', (e) => { for (const f of asks.values()) f({ code: e.message }); asks.clear(); }); }
  return new Promise((res) => { asks.set(port, res); server.postMessage(port); });
}
/** 이 묶음이 쓸 포트. 정한 포트를 누가 쓰고 있으면 비키지 않고 알린다. 나머지는 4740~4749 에서 빈 것, 다 찼으면 아무 빈 포트 */
async function serve(port) { taken.add(port); const r = await listen(port); if (r.code) throw new Error(`포트 ${port} 를 쓸 수 없다 (${r.code}). 다른 --port 를 준다`); return port; }
let queue = Promise.resolve(); const serveAny = () => (queue = queue.then(async () => { for (let p = 4740; p <= 4749; p++) { if (taken.has(p)) continue; taken.add(p); const r = await listen(p); if (!r.code) return p; } const r = await listen(0); if (r.code) throw new Error('빈 포트가 없다'); return r.port; }));
/** 게임의 진짜 서버가 뜨고, 첫 화면과 노래(이어 듣기 요청)를 제대로 주는가 */
async function realServer() {
  const port = await new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const { port: p } = s.address(); s.close(() => res(p)); }); });
  const w = new Worker(path.join(ROOT, 'serve.mjs'), { argv: ['--port', String(port)], stdout: true, stderr: true }); let dead = ''; w.on('error', (e) => { dead = e.message; });
  try { for (let i = 0; i < 60 && !dead; i++) { const r = await fetch(`http://127.0.0.1:${port}/`).catch(() => null); if (r && r.ok) { const f = await fetch(`http://127.0.0.1:${port}/index.html`, { headers: { Range: 'bytes=10-19' } }); return f.status === 206 && (await f.arrayBuffer()).byteLength === 10 ? '' : `나눠 받기 응답이 ${f.status}`; } await sleep(50); } return dead || '3초 안에 뜨지 않는다'; } finally { await w.terminate(); }
}

// ───────────────────────── 페이지 ─────────────────────────
const pages = new Set(), book = ledger(`qa-shot ${mode} --tag ${tag}`); // book: 죽었을 때 다음 차례가 닫을 수 있게 연 탭을 적어 두는 장부
/** 한꺼번에 여는 탭은 아홉까지. 공용 크롬을 다른 세션도 쓴다. 오래 걸리는 묶음이 먼저 자리를 잡는다 */
const seats = { free: 9, line: [] }; // --tabs 1 이면 한 번에 하나만 연다(메모리가 적을 때). 아래에서 정한다
const sit = (rank) => (seats.free > 0 ? (seats.free--, Promise.resolve()) : new Promise((r) => { seats.line.push({ r, rank }); seats.line.sort((a, b) => a.rank - b.rank); }));
const leave = () => { const n = seats.line.shift(); if (n) n.r(); else seats.free++; };
/** 다른 세션도 같은 크롬에서 돌린다. 모두 합쳐 열다섯 개가 넘으면 자리가 날 때까지 조금 기다린다 (길어도 12초) */
async function roomy() { for (let i = 0; i < 24; i++) { const l = await fetch('http://127.0.0.1:9222/json/list').then((r) => r.json()).catch(() => []); if (l.filter((x) => x.type === 'page').length < 15) return; await sleep(400 + Math.random() * 200); } }
async function openPage(ctx, { query = 'qa=1&mute=1', w = 1280, h = 720, rand = 1, fast = 1, store = null, wait = true, lite = true, art = true } = {}) {
  if (ctx.over) throw new Error('끝난 묶음은 탭을 더 열지 않는다');
  const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP :9222 연결 실패')); });
  let id = 0; const waiting = new Map(); const reqs = new Map();
  const err = (s) => { if (!/Target closed|Execution context was destroyed/.test(s)) ctx.errors.push(s); };
  const bad = (url, why) => { const u = url.split('?')[0]; if (isLater(u)) missingArt.add(u.split('/assets/')[1]); else if (/^http 404/.test(why)) { const k = u.replace(/^http:\/\/[^/]+\//, ''); (strayArt.get(k) || strayArt.set(k, new Set()).get(k)).add(ctx.ko); } else err(`${why}: ${url.replace(/^http:\/\/[^/]+/, '')}`); };
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id) { const p = waiting.get(m.id); waiting.delete(m.id); if (p) (m.error ? p.rej(new Error(m.error.message)) : p.res(m.result)); return; }
    if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; err('예외: ' + (d.exception?.description || d.text).split('\n').slice(0, 3).join(' ')); }
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') err('콘솔: ' + m.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
    else if (m.method === 'Network.requestWillBeSent') reqs.set(m.params.requestId, m.params.request.url);
    else if (m.method === 'Network.loadingFailed' && !m.params.canceled && !page.leaving && m.params.blockedReason !== 'inspector') err(`네트워크 ${m.params.errorText}: ${(reqs.get(m.params.requestId) || '').replace(/^http:\/\/[^/]+/, '')}`);
    else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) bad(m.params.response.url, 'http ' + m.params.response.status);
  };
  const raw = (method, params = {}, sessionId) => new Promise((res, rej) => { if (ws.readyState !== 1) return rej(new Error('크롬 연결이 끊겼다')); waiting.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  const { browserContextId } = await raw('Target.createBrowserContext', { disposeOnDetach: true }); book.add(browserContextId);
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank', browserContextId, background: true });
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => raw(m, p, sessionId); const url = `http://127.0.0.1:${ctx.port}/?${query}`;
  const page = {
    send, ctx, leaving: false,
    /** 이 탭이 쓰는 메모리(MB). 묶음마다 가장 컸던 값을 보고서에 적는다 */
    async weigh() { const m = await Promise.race([send('Runtime.getHeapUsage').catch(() => null), sleep(1500)]); if (m && ctx.mem) ctx.mem.tabMB = Math.max(ctx.mem.tabMB, Math.round((m.usedSize + (m.embedderHeapUsedSize || 0) + (m.backingStorageSize || 0)) / 1048576)); },
    /** 긴 묶음의 중간 정리: 쓰레기를 치우고 콘솔이 쥔 것을 놓는다. 누수를 재는 soak 에서는 부르지 않는다 */
    async tidy() { await page.weigh(); await send('Runtime.discardConsoleEntries').catch(() => {}); await send('HeapProfiler.collectGarbage').catch(() => {}); },
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n').slice(0, 2).join(' ')); return r.result.value; },
    /** 함수를 페이지 안에서 부른다 */
    call(fn, ...a) { return page.eval(`(${fn})(${a.map((x) => JSON.stringify(x)).join(',')})`); },
    async until(expr, ms = 8000, step = 40) { ms *= slow; const t = Date.now(); for (;;) { if (await page.eval(`!!(${expr})`).catch(() => false)) return true; if (Date.now() - t > ms) return false; await sleep(step); } },
    async shot(name) { const big = page.w > 1400 ? { clip: { x: 0, y: 0, width: page.w, height: page.h, scale: 0.5 } } : {}; const { data } = await send('Page.captureScreenshot', { format: 'png', ...big }); const f = `${tag}_${name}.png`; fs.writeFileSync(path.join(QA, f), Buffer.from(data, 'base64')); ctx.shots.push(f); return f; },
    async resize(w2, h2) { page.w = w2; page.h = h2; await send('Emulation.setDeviceMetricsOverride', { width: w2, height: h2, deviceScaleFactor: 1, mobile: false }); },
    async key(code, key = code, text = null, vk = 0) { const p = { code, key, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }; await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...p }); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
    async reload() { page.leaving = true; await send('Page.navigate', { url: 'about:blank' }); page.leaving = false; await page.go(); },
    async go() { await send('Page.navigate', { url }); const t0 = Date.now(); let n = -1, at = t0; const got = () => page.eval('performance.getEntriesByType("resource").length').catch(() => n);
      while (!(await page.until('window.__HWATU__ && window.__HWATU__.ready()', 1500))) { const k = await got(); if (k !== n) { n = k; at = Date.now(); } if (Date.now() - at > 20000 * slow || Date.now() - t0 > 120000) throw new Error(`게임이 뜨지 않는다: ${Math.round((Date.now() - t0) / 1000)}초 · 받은 파일 ${n}개에서 멈춤 · ${await page.eval('window.__HWATU__ ? "코드는 돌았고 그림을 기다리는 중" : "코드가 돌지 않았다(" + document.readyState + ")"').catch((e) => e.message)}`); } },
    async close() { if (!pages.delete(page)) return; page.leaving = true; await page.weigh(); await Promise.race([raw('Target.disposeBrowserContext', { browserContextId }).then(() => book.drop(browserContextId), () => {}), sleep(8000)]); ws.close(); }, // 못 닫았으면 장부에 남아 다음 차례가 닫는다
  };
  pages.add(page);
  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable', { maxTotalBufferSize: 1, maxResourceBufferSize: 1 }), send('Emulation.setFocusEmulationEnabled', { enabled: true }), page.resize(w, h)]);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `${RULES}(${pageLib})(${JSON.stringify({ rand, fast, store, lite })})` });
  if (!art) await send('Network.setBlockedURLs', { urls: ['*.png', '*.jpg', '*.webp'] }); // 그림을 보지 않는 묶음은 읽지 않는다
  if (wait) await page.go();
  return page;
}
const withPage = async (ctx, o, fn) => { await sit(ctx.rank); await roomy(); const t0 = performance.now(); try { const p = await openPage(ctx, o); try { return await fn(p); } finally { await p.close(); if (opt('times', false)) console.log(`      ${sec().toFixed(1)}초 ${ctx.name} 탭 ${(performance.now() - t0) / 1000 | 0}초`); } } finally { leave(); } };

// ───────────────────────── 페이지 안에서 도는 도구 (window.__Q) ─────────────────────────
const MARK = readMarkRule(ROOT);
/** 도구 쪽 룰(tools/rules.mjs)을 페이지에도 넣는다. 검사할 폴더에 그 파일이 없어도 된다 */
const RULES = `window.__R = (() => { ${fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'rules.mjs'), 'utf8').replace(/^export /gm, '')}\nreturn { WIN, ghostPoints, wrongGhosts, oldSays, markLevel, mark: ${JSON.stringify(MARK)} }; })();\n`;
function pageLib({ rand, fast, store, lite }) {
  if (location.protocol === 'about:') return;
  const Q = window.__Q = {}; const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  // 같은 시드로 늘 같은 판이 나오게
  { let s = rand >>> 0; Math.random = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // 규칙만 보는 묶음은 화면 그리기를 기다리지 않는다. 공용 크롬이 붐벼 초당 몇 장밖에 못 그려도 같은 차례로 끝까지 간다
  if (fast > 1) { const st = window.setTimeout.bind(window), wait = (ms) => new Promise((r) => st(r, ms)); let rid = 0; const live = new Map(); window.requestAnimationFrame = (f) => { const id = ++rid; live.set(id, st(() => { live.delete(id); f(performance.now()); }, 12)); return id; }; window.cancelAnimationFrame = (id) => { clearTimeout(live.get(id)); live.delete(id); };
    const an0 = Element.prototype.animate; Element.prototype.animate = function (k, o) { const a = an0.call(this, k, o), t = a.effect.getComputedTiming(); if (t.endTime !== Infinity) wait(t.endTime / (a.playbackRate || 1)).then(() => { if (a.playState === 'running') try { a.finish(); } catch { /* 이미 치웠다 */ } }); return a; }; }
  if (fast > 1) { const st = window.setTimeout; window.setTimeout = (f, ms, ...a) => st(f, (ms || 0) / fast, ...a); const an = Element.prototype.animate; Element.prototype.animate = function (k, o) { const p = typeof o === 'number' ? { duration: o } : { ...o }; p.duration = (+p.duration || 0) / fast; if (p.delay) p.delay /= fast; return an.call(this, k, p); }; }
  if (store && !localStorage.getItem('__qa_seeded')) { localStorage.setItem('__qa_seeded', '1'); for (const [k, v] of Object.entries(store)) localStorage.setItem(k, v); }
  // 이 PC 의 진짜 마우스가 도구 창 자리에 놓여 있으면 그 밑의 쪽지가 떴다 안 떴다 한다. 진짜 마우스의 움직임만 막는다
  for (const k of ['move', 'over', 'enter', 'out', 'leave']) for (const t of ['pointer', 'mouse']) window.addEventListener(t + k, (e) => { if (e.isTrusted && !(Q.hand && Math.abs(e.clientX - Q.hand[0]) < 2 && Math.abs(e.clientY - Q.hand[1]) < 2)) e.stopImmediatePropagation(); }, true); // Q.hand: 격자 묶음이 지금 마우스를 둔 자리
  Q.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Q.shown = (q) => { const e = typeof q === 'string' ? $(q) : q; return !!e && !e.hidden && !!e.getClientRects().length; };
  Q.until = async (fn, ms = 8000) => { const t = performance.now(); while (!fn()) { if (performance.now() - t > ms) return false; await Promise.race([new Promise((r) => requestAnimationFrame(r)), Q.wait(40)]); /* 크롬이 굶어 그리기가 멈추면 떴다 닫힌 창을 놓친다 */ } return true; };

  // ── 가벼운 화면 ── 화면 속도를 재지 않는 묶음은 흐림·그림자·입자 그림과 끝없이 도는 장식만 끈다(섞기 방식은 둔다. 끄면 얹은 막이 그림을 덮는다). 배치·글자·규칙·연출 시간은 그대로다
  const ls = document.createElement('style'); ls.textContent = '*,*::before,*::after{filter:none!important;backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important}#fx{display:none!important}';
  const endless = (a) => a.effect && a.effect.getComputedTiming().endTime === Infinity; let light = false;
  Q.lite = (on) => { light = on; if (on) (document.head || document.documentElement).appendChild(ls); else ls.remove(); for (const a of document.getAnimations()) if (endless(a)) on ? a.pause() : a.play(); };
  { const C = CanvasRenderingContext2D.prototype, d = C.drawImage; C.drawImage = function (...a) { if (light && this.canvas.id === 'fx') return; return d.apply(this, a); }; } // 숨긴 입자 그림판에는 그리지 않는다. 입자의 셈과 수명은 그대로다
  if (lite) { document.addEventListener('DOMContentLoaded', () => Q.lite(true)); setInterval(() => { if (light) for (const a of document.getAnimations()) if (a.playState === 'running' && endless(a)) a.pause(); }, 400); }
  /** 등장 연출을 끝까지 밀어 자리를 잡게 한다 */
  /** 보이는 그림이 다 올 때까지 기다린다. 끝내 안 오면 깨진 그림으로 잡힌다 */
  Q.pics = async (ms = 60000) => { let left = Infinity, at = performance.now(); return Q.until(() => { const n = [...document.images].filter((i) => !i.complete && i.getAttribute('src') && Q.shown(i)).length; if (n < left) { left = n; at = performance.now(); } return !n || performance.now() - at > 15000; }, ms); };
  Q.settle = async () => { await Q.pics(); for (let i = 0; i < 3; i++) { const l = document.getAnimations().filter((a) => a.playState === 'running' && !endless(a)); if (!l.length) break; for (const a of l) try { a.finish(); } catch { /* 끝낼 수 없는 것은 둔다 */ } await new Promise((r) => setTimeout(r, 25)); } };

  // ── 화면 속도 ── 화면마다 걸린 시간과, 그때 이 페이지의 코드가 50ms 넘게 붙들고 있었는지를 함께 적는다
  const long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) long.push([e.startTime, e.startTime + e.duration]); }).observe({ entryTypes: ['longtask'] }); } catch { /* 없으면 구분하지 않는다 */ }
  let rec = null;
  Q.frStart = () => { const r = rec = { d: [], at: [] }; let last = 0; const step = (t) => { if (rec !== r) return; if (last) { r.d.push(t - last); r.at.push(t); } last = t; requestAnimationFrame(step); }; requestAnimationFrame(step); };
  Q.frStop = async () => {
    const r = rec; rec = null; await Q.wait(60); if (!r) return null; if (!r.d.length) return { frames: 0, sec: 0, avg: 0, low1: 0, min: 0, stalls: 0, stallMs: 0, mine: 0, worstMs: 0 }; // 재는 동안 한 장도 못 그렸다
     const n = r.d.length, sum = r.d.reduce((a, b) => a + b, 0), s = r.d.slice().sort((a, b) => b - a); const k = Math.max(1, Math.round(n / 100));
    const st = r.d.map((d, i) => [d, r.at[i]]).filter(([d]) => d > 50); const mine = st.filter(([d, t]) => long.some(([a, b]) => b > t - d - 4 && a < t));
    return { frames: n, sec: +(sum / 1000).toFixed(1), avg: +(1000 * n / sum).toFixed(1), low1: +(1000 * k / s.slice(0, k).reduce((a, b) => a + b, 0)).toFixed(1), min: +(1000 / s[0]).toFixed(1), stalls: st.length, stallMs: Math.round(st.reduce((a, [d]) => a + d, 0)), mine: mine.length, worstMs: Math.round(s[0]) };
  };

  // ── 글자 검사 ──
  const css = document.createElement('style'); css.textContent = '.qa-hit, .qa-hit * { pointer-events: auto !important; } .qa-mark { position: fixed; z-index: 99999; outline: 2px solid #0ff; background: rgba(0,255,255,.18); pointer-events: none; }';
  const SKIP = '#fx,#flash,#hurt,#wipe,.candle-heat';
  const nameOf = (e) => { const out = []; for (let x = e; x && x.id !== 'stage' && out.length < 4; x = x.parentElement) { const c = typeof x.className === 'string' ? x.className.trim().split(/\s+/).filter((k) => k && !/^(on|hot|fire|bump|can|dim|out|go\d|r\d)$/.test(k))[0] : ''; out.unshift(x.id ? '#' + x.id : x.tagName.toLowerCase() + (c ? '.' + c : '')); if (x.id) break; } return out.join(' '); };
  const alpha = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return 0; const p = m[1].split(/[ ,/]+/); return p.length > 3 ? parseFloat(p[3]) : 1; };
  // 그림의 비치는 곳은 글자를 가리지 않는다. 그 자리의 불투명도를 그림에서 읽는다
  const ART = new Map(); const artOf = (src) => { if (!ART.has(src)) { const o = { d: null }; ART.set(src, o); const im = new Image(); o.p = new Promise((res) => { im.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 64); o.d = x.getImageData(0, 0, 64, 64).data; } catch { /* 못 읽으면 불투명으로 본다 */ } res(); }; im.onerror = res; }); im.src = src; } return ART.get(src); };
  const srcOf = (e) => (e.tagName === 'IMG' ? e.currentSrc || e.src : (/url\("?([^")]+)"?\)/.exec(getComputedStyle(e).backgroundImage) || [])[1]);
  const clearAt = (e, x, y) => { const c = getComputedStyle(e); if (alpha(c.backgroundColor) > 0.5 || (e.tagName !== 'IMG' && c.borderImageSource !== 'none')) return false; const s = srcOf(e); if (!s) return false; const o = artOf(s); if (!o.d) return false; const r = e.getBoundingClientRect(); let fx = (x - r.left) / r.width, fy = (y - r.top) / r.height;
    // 기울어진 그림: 가운데는 그대로이니 거기서부터 거꾸로 돌려 제자리를 찾는다
    let m = new DOMMatrix(); for (let a = e; a && a.nodeType === 1; a = a.parentElement) { const t = getComputedStyle(a).transform; if (t !== 'none') { const d = new DOMMatrix(t); d.e = d.f = 0; m = d.multiply(m); } } if (Math.abs(m.b) + Math.abs(m.c) > 0.001 && e.offsetWidth) { const q = m.inverse().transformPoint({ x: x - r.left - r.width / 2, y: y - r.top - r.height / 2 }); fx = q.x / e.offsetWidth + 0.5; fy = q.y / e.offsetHeight + 0.5; if (fx < 0 || fy < 0 || fx > 1 || fy > 1) return true; }
    const px = Math.min(63, Math.max(0, Math.floor(fx * 64))), py = Math.min(63, Math.max(0, Math.floor(fy * 64))); return o.d[(py * 64 + px) * 4 + 3] < 128; };
  /** 덮은 것이 따로 띄운 판(오버레이·대화 상자·잠깐 떴다 사라지는 알림)이면 뒤 화면을 가리는 것이 제 일이다 */
  const veil = (e, p) => { const v = e.closest('.overlay, dialog, #deed-pop, #toast'); return (!!v && !v.contains(p)) || (!!e.closest('#banner') && !!p.closest('#floor')); }; // 연출 현판이 바닥패를 잠깐 덮는 것은 의도한 것이다(이 한 쌍만)
  Q.keyOf = (x) => `${x.k}|${x.el}|${x.k === '작은 글자' ? '' : x.t.replace(/[\d,.]+/g, '#')}`;
  /** 스쳐 가는 판을 페이지 안에서 처음부터 끝까지 지켜본다. 0.3초 넘게 내리 보인 것만 문제로 친다. 크롬이 붐벼도 순간을 놓치지 않는다 */
  Q.watch = async (sel, ms = 9000) => { if (!(await Q.until(() => Q.shown(sel), 20000))) throw new Error(sel + ' 이(가) 뜨지 않았다'); const t0 = performance.now(), run = new Map(), out = new Map(); let n = 0;
    while (Q.shown(sel) && performance.now() - t0 < ms) { const r = await Q.audit(), now = performance.now(), keys = new Set(); n++; for (const x of r) { const k = Q.keyOf(x); keys.add(k); if (!run.has(k)) run.set(k, now); if (now - run.get(k) >= 300) out.set(k, x); } for (const k of run.keys()) if (!keys.has(k)) run.delete(k); await Q.wait(60); } return { n, r: [...out.values()] }; };
  /** 셈이 깨져 나온 글(NaN, undefined, null, Infinity, [object ...])이 보이는 글·이름표·입력 칸에 있는가. 굴러 나간 자리도 본다 */
  const BROKEN = /NaN|undefined|null|Infinity|∞|\[object/, SHOWN = { visibilityProperty: true }, SAYS = ['aria-label', 'title', 'placeholder', 'alt'];
  const brokenAt = (e, t) => ({ k: '깨진 값', el: nameOf(e), t: t.replace(/\s+/g, ' ').trim().slice(0, 80), d: t.match(BROKEN)[0] });
  Q.broken = (top) => { const out = [], w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const p = n.parentElement; if (BROKEN.test(n.data) && p && !p.closest('script,style') && p.checkVisibility(SHOWN)) out.push(brokenAt(p, n.data.length > 80 ? n.data.slice(Math.max(0, n.data.search(BROKEN) - 30)) : (p.childElementCount ? n.data : p.textContent))); }
    for (const e of [top, ...top.querySelectorAll('[aria-label],[title],[placeholder],[alt],input')]) for (const v of [...SAYS.map((a) => e.getAttribute(a)), e.matches('input') ? e.value : '']) if (v && BROKEN.test(v) && e.checkVisibility(SHOWN)) out.push(brokenAt(e, v)); return out; };
  // 스쳐 가는 현판과 말풍선까지: 깨진 글이 써지면 붙들어 두었다가, 한 번이라도 보이면 콘솔 오류로 남긴다. 어느 묶음에서든 실패가 된다
  { const sus = new Set(), told = new Set(); const look = () => { for (const n of sus) { const p = n.nodeType === 3 ? n.parentElement : n; if (!n.isConnected || !BROKEN.test(n.nodeType === 3 ? n.data : SAYS.map((a) => n.getAttribute(a)).join(' '))) { sus.delete(n); continue; } if (!p || p.closest('script,style') || !p.checkVisibility(SHOWN)) continue; sus.delete(n); const x = brokenAt(p, n.nodeType === 3 ? n.data : SAYS.map((a) => n.getAttribute(a) || '').join(' ')), key = x.el + x.t; if (!told.has(key)) { told.add(key); const g = window.__HWATU__?.game, r = g?.pan?.result, sc = r?.score; console.error('깨진 값이 보였다: ' + x.el + ' "' + x.t + '"' + (g ? ` (시드 ${g.seed} · ${g.round}라운드${r ? ` · ${r.type} 점 ${sc?.base} 배 ${sc?.mult} 끝 ${sc?.final} 합 ${sc?.total ?? sc}` : ''})` : '')); } } };
    const add = (n) => { if (n.nodeType === 3) { if (BROKEN.test(n.data)) sus.add(n); return; } if (n.nodeType !== 1) return; if (BROKEN.test(n.textContent)) { const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let t; while ((t = w.nextNode())) if (BROKEN.test(t.data)) sus.add(t); } for (const e of [n, ...n.querySelectorAll('[aria-label],[title]')]) if (SAYS.some((a) => BROKEN.test(e.getAttribute(a) || ''))) sus.add(e); };
    new MutationObserver((l) => { for (const m of l) { if (m.type === 'childList') m.addedNodes.forEach(add); else if (m.type === 'attributes') { if (BROKEN.test(m.target.getAttribute(m.attributeName) || '')) sus.add(m.target); } else add(m.target); } if (sus.size) look(); }).observe(document, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: SAYS }); setInterval(() => { if (sus.size) look(); }, 100); }
  /** 고른 것을 하나씩 눌러 보고 그때마다 root 를 살핀다. 누르면 다시 그려지는 것도 있어 매번 새로 찾는다 */
  Q.tour = async (sel, root, { max = 400, from = 0 } = {}) => { const got = []; let n = 0; for (let i = from; i < Math.min(max, $$(sel).length); i++) { const b = $$(sel)[i]; if (b.disabled) continue; b.click(); await Q.settle(); got.push(...await Q.audit({ root })); n++; } return { n, r: got }; };
  /** 지금 화면에서 손을 올리면 뜨는 쪽지를 모두 띄워 본다. 같은 글은 한 번만 살핀다 */
  Q.tips = async (top = '#stage', also = '') => { const seen = new Set(), got = []; let n = 0; const pt = (e, t, bubbles) => { const r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent(t, { bubbles, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 })); };
    const host = $('dialog[open]') || $(top), up = () => $$('[id$="-tip"]' + (also ? ',' + also : '')).filter((e) => Q.shown(e) && e.textContent.trim());
    const l = [...host.querySelectorAll('button,[id],[data-k],[data-i],[data-uid],[data-term],.tali,.gcell,.rv,.cap')].filter((e) => !e.matches('#hand .card,.screen,.overlay,[id$="-tip"]') && !e.closest('[id$="-tip"]') && Q.shown(e));
    for (const e of l) { if (!e.isConnected) continue; pt(e, 'pointerover', true); pt(e, 'pointerenter', false); await Q.wait(0); for (const t of up()) { const key = t.id + t.textContent; if (seen.has(key)) continue; seen.add(key); await Q.settle(); if (!Q.shown(t)) continue; got.push(...await Q.audit({ root: '#' + t.id })); n++; } if (e.isConnected) { pt(e, 'pointerleave', false); pt(e, 'pointerout', true); } }
    return { n, r: got }; };
  Q.audit = async (o = {}) => { const r = Q.audit1(o); if ([...ART.values()].every((a) => a.d || a.done)) return r; await Promise.all([...ART.values()].map((a) => a.p.then(() => { a.done = 1; }))); return Q.audit1(o); };
  Q.audit1 = ({ root = '#stage', attrs = true, geo = false } = {}) => {
    if (!css.isConnected) document.head.appendChild(css);
    document.documentElement.classList.add('qa-hit');
    const out = [], rects = []; const stage = $('#stage'), S = stage.getBoundingClientRect(), k = S.width / 1280, top = $(root); if (!top) { document.documentElement.classList.remove('qa-hit'); return [{ k: '열지 못함', el: root, t: '' }]; }
    out.push(...Q.broken(top)); for (const line of new Set(top.innerText.split(/\n+/).map((x) => x.replace(/\s+/g, ' ').trim()))) for (const x of window.__R.oldSays(line)) out.push({ k: '옛 룰의 글', el: root, t: x.hit, d: x.why });
    const moving = new Set(document.getAnimations().filter((a) => a.playState === 'running' && !endless(a) && a.effect.target).map((a) => a.effect.target)); const inMove = (e) => { for (; e && e !== stage; e = e.parentElement) if (moving.has(e)) return true; return false; };
    const CS = new Map(); const cs = (e) => { let c = CS.get(e); if (!c) CS.set(e, c = getComputedStyle(e)); return c; };
    const SC = new Map(); const scaleOf = (e) => { if (!e || e === stage || e === document.body) return 1; if (SC.has(e)) return SC.get(e); const t = cs(e).transform; let s = 1; if (t && t !== 'none') { const m = new DOMMatrixReadOnly(t); s = Math.hypot(m.c, m.d); } const z = parseFloat(cs(e).scale) || 1; s *= z * (e.matches('dialog:modal') ? 1 / k : scaleOf(e.parentElement)); SC.set(e, s); return s; };
    const OP = new Map(); const opac = (e) => { if (!e || e === document.body) return 1; if (OP.has(e)) return OP.get(e); const fade = e.getAnimations().some((a) => a.transitionProperty === 'opacity' && a.playState !== 'finished' && +(a.effect.getKeyframes().at(-1) || {}).opacity < 0.2); /* 사라지는 중인 것은 없는 것으로 친다 */ const o = fade ? 0 : parseFloat(cs(e).opacity) * opac(e.parentElement); OP.set(e, o); return o; };
    const solid = (e) => { const c = cs(e); return e.tagName === 'IMG' || c.backgroundImage.includes('url(') || c.borderImageSource !== 'none' || alpha(c.backgroundColor) > 0.5; };
    const boxed = (e) => { const c = cs(e); return solid(e) || (parseFloat(c.borderTopWidth) > 0 && c.borderTopStyle !== 'none' && alpha(c.borderTopColor) > 0.3); };
    const add = (kind, e, t, d, r) => { out.push({ k: kind, el: nameOf(e), t: t.replace(/\s+/g, ' ').slice(0, 60), d }); if (r) rects.push(r); };
    const texts = []; const w = document.createTreeWalker(top, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const t = n.textContent.trim(), p = n.parentElement; if (!t || !p || p.closest('script,style,option,[aria-hidden="true"]')) continue; // 장식이라고 밝힌 글자는 읽을 글자가 아니다
      if (!p.checkVisibility || !p.checkVisibility({ visibilityProperty: true }) || opac(p) < 0.2) continue;
      const g = document.createRange(); g.selectNodeContents(n); const fs = parseFloat(cs(p).fontSize), px = fs * scaleOf(p) * k;
      const rs = [...g.getClientRects()].filter((r) => r.width > 1).map((r) => ({ l: r.left, r: r.right, t: (r.top + r.bottom) / 2 - px * 0.44, b: (r.top + r.bottom) / 2 + px * 0.44 })); if (!rs.length) continue;
      const u = { l: Math.min(...rs.map((r) => r.l)), r: Math.max(...rs.map((r) => r.r)), t: Math.min(...rs.map((r) => r.t)), b: Math.max(...rs.map((r) => r.b)) };
      // 조상 가운데 잘라 내는 상자
      let gone = false; const modal = p.closest('dialog:modal');
      for (let a = p; a && a !== stage && a !== document.body; a = a.parentElement) {
        const c = cs(a); if (c.overflowX === 'visible' && c.overflowY === 'visible') { if (a === modal) break; continue; } const b = a.getBoundingClientRect();
        const scY = /auto|scroll/.test(c.overflowY), scX = /auto|scroll/.test(c.overflowX);
        if (u.b < b.top + 2 || u.t > b.bottom - 2 || u.r < b.left + 2 || u.l > b.right - 2) { gone = true; if (!scY && !scX) add('잘린 글자', p, t, `${nameOf(a)} 밖으로 완전히 나갔다`, u); break; }
        const cut = []; if (!scX) { if (u.r - b.right > 2) cut.push(`오른쪽 ${Math.round((u.r - b.right) / k)}px`); if (b.left - u.l > 2) cut.push(`왼쪽 ${Math.round((b.left - u.l) / k)}px`); } if (!scY) { if (u.b - b.bottom > 2) cut.push(`아래 ${Math.round((u.b - b.bottom) / k)}px`); if (b.top - u.t > 2) cut.push(`위 ${Math.round((b.top - u.t) / k)}px`); }
        if (cut.length) { add('잘린 글자', p, t, `${nameOf(a)} 에 ${cut.join(', ')} 잘림`, u); break; }
        if (a === p && c.textOverflow === 'ellipsis' && a.scrollWidth > a.clientWidth + 1) { add('잘린 글자', p, t, '말줄임표로 줄었다', u); break; }
        if (a === modal) break;
      }
      if (gone) continue;
      const box = modal ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : S;
      { const o = []; if (u.l < box.left - 1.5) o.push('왼쪽'); if (u.r > box.right + 1.5) o.push('오른쪽'); if (u.t < box.top - 1.5) o.push('위'); if (u.b > box.bottom + 1.5) o.push('아래'); if (o.length) add('무대 밖 글자', p, t, o.join('·'), u); }
      if (px / k < 11.95 && !inMove(p)) add('작은 글자', p, t, `${(px / k).toFixed(1)}px`, u);
      if (!p.closest('kbd') && /[A-Za-z]{2,}/.test(t)) add('영문', p, t, t.match(/[A-Za-z]{2,}/g).join(' '), u);
      // 글자가 얹힌 상자 밖으로 넘쳤는가. 일부러 띄운 딱지(position absolute)는 뺀다
      for (let a = p; a && a !== stage && a !== top.parentElement; a = a.parentElement) {
        if (boxed(a)) { const b = a.getBoundingClientRect(); if (b.width > 1100 * k) break; const c = cs(a), bl = parseFloat(c.borderLeftWidth) * k * 0.6, bt = parseFloat(c.borderTopWidth) * k * 0.6; const o = []; if (u.l < b.left + bl - 2) o.push(`왼쪽 ${Math.round((b.left + bl - u.l) / k)}px`); if (u.r > b.right - bl + 2) o.push(`오른쪽 ${Math.round((u.r - b.right + bl) / k)}px`); if (u.t < b.top + bt - 2) o.push(`위 ${Math.round((b.top + bt - u.t) / k)}px`); if (u.b > b.bottom - bt + 2) o.push(`아래 ${Math.round((u.b - b.bottom + bt) / k)}px`); if (o.length) add('상자 넘침', p, t, `${nameOf(a)} ${o.join(', ')}`, u); break; }
        if (/absolute|fixed/.test(cs(a).position)) break;
      }
      if (geo) continue; // 자리만 본다. 가림과 겹침은 창 크기와 상관이 없어 글자 묶음에서 한 번만 본다
      // 무엇에 가렸는가
      let seen = 0, hid = 0, by = null;
      for (const r of rs.slice(0, 3)) for (const f of [0.08, 0.5, 0.92]) {
        const x = r.l + (r.r - r.l) * f, y = (r.t + r.b) / 2; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue; const st = document.elementsFromPoint(x, y).filter((e) => !e.matches(SKIP)); const i = st.findIndex((e) => e === p || p.contains(e)); if (i < 0) { hid++; continue; }
        const c = st.slice(0, i).find((e) => !e.contains(p) && !p.contains(e) && opac(e) > 0.5 && solid(e) && !veil(e, p) && !clearAt(e, x, y)); if (c) { hid++; by = c; } else seen++;
      }
      if (seen && hid && by && !(by.closest('#hint-tip') && p.closest('#floor'))) add('일부 가린 글자', p, t, `${nameOf(by)} 이(가) 가림`, u); // 손패 쪽지는 올려 둔 동안만 뜨고 옮기면 사라진다. 바닥패를 잠깐 덮는 것만 봐준다
      if (seen && !hid) texts.push({ p, t, rs, u });
    }
    // 글자끼리 겹침
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j]; if (a.u.r <= b.u.l || b.u.r <= a.u.l || a.u.b <= b.u.t || b.u.b <= a.u.t || a.p === b.p || a.p.contains(b.p) || b.p.contains(a.p) || (a.p.parentElement === b.p.parentElement && a.t.length === 1 && b.t.length === 1) || (a.p.closest('.overlay, dialog') !== b.p.closest('.overlay, dialog')) || (inMove(a.p) && a.p.matches('.float-num')) || (inMove(b.p) && b.p.matches('.float-num'))) continue; // 한 글자씩 휘어 놓은 제목의 옆 글자끼리는 뺀다
      for (const r of a.rs) { const q = b.rs.find((s) => Math.min(r.r, s.r) - Math.max(r.l, s.l) > 4 * k && Math.min(r.b, s.b) - Math.max(r.t, s.t) > 4 * k); if (q) { add('겹친 글자', a.p, a.t, `${nameOf(b.p)} "${b.t.slice(0, 24)}" 와`, a.u); break; } }
    }
    for (const e of $$('button, dialog[open], [id$="tip"], .panel, .frame', top)) { if (!Q.shown(e) || opac(e) < 0.2) continue; const r = e.getBoundingClientRect(), m = e.closest('dialog:modal'), b = m ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : S; let s = false; for (let a = e.parentElement; a && a !== stage; a = a.parentElement) if (/auto|scroll|hidden/.test(cs(a).overflowY)) s = true; if (s) continue; if (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2) add('무대 밖 요소', e, e.textContent.trim(), `${Math.round(r.left)},${Math.round(r.top)} ~ ${Math.round(r.right)},${Math.round(r.bottom)}`, { l: r.left, r: r.right, t: r.top, b: r.bottom }); }
    for (const im of $$('img', top)) if (!im.naturalWidth && im.getAttribute('src') && (im.complete || Q.shown(im))) out.push({ k: '깨진 그림', el: nameOf(im), t: im.src.replace(/^http:\/\/[^/]+/, ''), d: '' });
    if (attrs) for (const e of $$('[title],[placeholder],[aria-label],img[alt]', top)) for (const a of ['title', 'placeholder', 'aria-label', 'alt']) { const v = e.getAttribute(a); if (v && /[A-Za-z]{2,}/.test(v)) add('영문', e, v, a); }
    document.documentElement.classList.remove('qa-hit'); Q.rects = rects; return out;
  };
  Q.mark = () => { const host = $('dialog[open]') || document.body; for (const r of (Q.rects || []).slice(0, 60)) { const m = document.createElement('div'); m.className = 'qa-mark'; const h = host === document.body ? { left: 0, top: 0 } : null; m.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.r - r.l}px;height:${r.b - r.t}px`; if (h) document.body.appendChild(m); else { m.style.position = 'fixed'; document.body.appendChild(m); } } };
  Q.unmark = () => { for (const m of $$('.qa-mark')) m.remove(); };

  Q.dlgClosed = 0; document.addEventListener('close', () => { Q.dlgClosed++; }, true);
  /** 지금 울리는 배경음 재생기 */
  Q.bgm = () => { const c = window.__HWATU__.audio.cur; return c && (c.el || (c.decks && c.decks[c.act || 0].el)); };

  /** 봇의 판단. 화면으로 둘 때도, 미리 굴려 볼 때도 같은 것을 쓴다 */
  Q.want = (g, i, it) => { const keep = g.isFinal ? 0 : g.rentFor(g.round + 1) * 1.5; return !!it && !it.sold && !/compress|inscribe|burn/.test(it.kind) && (g.usesBok(it)?g.bok>=it.price:g.nyang - it.price >= keep) && !(it.kind === 'talisman' && g.talismans.length >= g.slots); };
  /** 연 단지에서 가질 수 있는 첫 번째. 모두 안 되면 -1 (덮는다) */
  Q.jarK = async (g) => { const { Game } = await import('/src/engine.js'); for (let k = 0; k < g.shop.jar.choices.length; k++) if (Game.load(g.serialize()).pickJar(k).ok) return k; return -1; };
  /** 화면에서 단지를 끝까지 연다: 재촉하고, 고르고(또는 두 번 눌러 덮고), 닫힐 때까지 */
  Q.openJar = async () => {
    const g = window.__HWATU__.game, J = $('#jar'); if (!g.shop || !g.shop.jar || !J) return; if (!(await Q.until(() => Q.shown(J), 3000))) throw new Error('단지를 샀는데 여는 창이 뜨지 않는다'); const k = await Q.jarK(g), n = g.shop.jar.choices.length; let last = 0;
    const ok = await Q.until(() => { if (!g.shop.jar) return true; if (performance.now() - last < 120) return false; last = performance.now(); if (!J.classList.contains('pick')) J.click(); else { const cards = $$('.jc', J); if (cards.length !== n) return false; (k >= 0 ? cards[k] : $('#jar-foot .btn')).click(); } return false; }, 9000);
    if (!ok) throw new Error('단지에서 고를 수 없다'); if (!(await Q.until(() => !Q.shown(J), 5000))) throw new Error('고른 뒤에도 단지 창이 닫히지 않는다');
  };
  /** 자릿세가 모자랄 때 되묻는 창이 떠 있으면 그래도 들어간다 */
  Q.leaveBroke = () => { const d = $('#dlg-broke[open]'), b = d && [...d.querySelectorAll('button')].find((x) => /그래도 들어간다/.test(x.textContent)); if (b) b.click(); return !!b; };
  Q.goOn = (g, go) => { const th = g.threat(), danger = th && th.need - th.score <= 1; return !g.canStop() || (g.pan.go < go && !danger && g.pan.hand.length > 1); };
  /** 여러 시드를 엔진으로만 끝까지 굴려 보고, 굿당을 여러 번 거쳐 lo~hi 걸음 안에 끝나는 시드를 고른다 */
  Q.plan = async (name, { go = 2, lo = 30, hi = 75, tries = 60, buy = true } = {}) => {
    const W = window.__HWATU__, { Game, botPickCard } = await import('/src/engine.js'); let best = null; const t0 = performance.now();
    for (let k = 0; k < tries && performance.now() - t0 < 4000; k++) {
      const seed = `${name}${k}`; W.start(seed); const g = Game.load(W.game.serialize()); let n = 0, shops = 0;
      while (!g.over && n < 400) { n++; const p = g.pan; if (p.phase === 'choice') g.chooseFight(); else if (p.phase === 'gostop') Q.goOn(g, go) ? g.go() : g.stop(); else if (p.phase === 'play') { const c = botPickCard(g); if (!c) break; g.playCard(c.uid); } else { shops++; for (let i = 0; buy && i < g.shop.items.length; i++) if (Q.want(g, i, g.shop.items[i])) { g.buy(i); if (g.shop.jar) { const k = await Q.jarK(g); k >= 0 ? g.pickJar(k) : g.skipJar(); } } g.startRound(); } }
      const score = (n >= lo && n <= hi ? 100 : 0) + (g.over && g.over.win ? 30 : 0) + Math.min(5, shops) * 5 - Math.abs(n - 50) / 10; if (!best || score > best.score) best = { seed, n, shops, win: !!(g.over && g.over.win), score }; if (best.score >= 145) break;
    }
    return best;
  };

  // ── 봇 ── 한 걸음 나아가고 { screen, phase } 를 돌려준다. go: 몇 고까지 부를지
  Q.step = async ({ go = 2, buy = true } = {}) => {
    const W = window.__HWATU__, mixed = $('#bonus-mix'); if (mixed) { mixed.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await Q.until(() => !$('#bonus-mix'), 3000); if ($('#bonus-mix')) return { ...W.state(), stuck: true }; } /* 섞인 패 화면은 눌러야 닫힌다 */ const idle = await Q.until(() => { const g = W.game, b = $('#practice-back .btn.on'); if (b) b.click(); /* 첫 런의 첫 판을 지면 연습이라며 물러 주는 창 */ return !W.busy || Q.shown('#scr-result'); }, 15000); const s = W.state(); if (!idle) return { ...s, stuck: true };
    for (const d of $$('dialog[open]')) d.close();
    if (s.screen === 'scr-shop') {
      const g = W.game; await Q.openJar();
      if (buy) { const items = $$('#shop-grid .item'); for (let i = 0; i < items.length; i++) { if (!Q.want(g, i, g.shop.items[i])) continue; $$('#shop-grid .item')[i]?.click(); await Q.wait(20); await Q.openJar(); for (const d of $$('dialog[open]')) d.close(); } }
      const r = g.round; $('#btn-shop-next').click(); await Q.wait(30); if (!W.busy && g.round === r && Q.shown('#scr-shop') && !Q.leaveBroke()) { $('#btn-shop-next').click(); await Q.wait(30); Q.leaveBroke(); } return s;
    }
    if (s.screen !== 'scr-battle') return s;
    if (Q.shown('#btn-panend-ok')) $('#btn-panend-ok').click();
    else if (s.phase === 'choice') $('#btn-fight').click();
    else if (s.phase === 'gostop') { await Q.until(() => Q.shown('#btn-go'), 3000); $(Q.goOn(W.game, go) ? '#btn-go' : '#btn-stop').click(); }
    else if (s.phase === 'play') await W.botStep();
    await Q.wait(10); return s;
  };
  /** 세 자리마다 바르게 찍은 쉼표만 뗀다. 자리가 틀린 쉼표는 그대로 두어 걸리게 한다 */
  Q.plain = (t) => (/^\d{1,3}(,\d{3})+$/.test(t || '') ? t.replace(/,/g, '') : t);
  /** 화면 숫자와 엔진 숫자를 견준다. 다른 것만 돌려준다 */
  Q.numbers = async (ms = 4000) => { const t = performance.now(); let r; while ((r = await Q.numbers1()).length && performance.now() - t < ms) await Q.wait(120); return r; }; // 굴러가는 숫자가 멎을 때까지 기다린다
  Q.numbers1 = async () => {
    const W = window.__HWATU__, g = W.game, { fmt, walletText } = await import('/src/core.js'), { choiceMoney } = await import('/src/trials.js'), { piCount } = await import('/src/engine.js'); const bad = [], T = (q) => ($(q) ? $(q).textContent.replace(/\s+/g, ' ').trim() : null);
    const eq = (what, q, want) => { const got = T(q); if (got == null) bad.push(`${what}: 자리 ${q} 가 없다`); else if (got !== String(want)) bad.push(`${what}: 화면 "${got}" · 엔진 "${want}"`); }; const has = (what, q, want) => { const got = T(q); if (got == null) bad.push(`${what}: 자리 ${q} 가 없다`); else if (!got.includes(String(want))) bad.push(`${what}: 화면 "${got.slice(0, 60)}" 에 엔진 값 "${want}" 이 없다`); }; const cnt = (what, got, want) => { if (got !== want) bad.push(`${what}: 화면 ${got} · 엔진 ${want}`); };
    if (Q.shown('#ov-choice')) {
      const sale = g.saleInfo();
      has('광값', '#sell-sub', '+' + fmt(sale.fee) + '냥');
      cnt('내 손의 광', document.querySelectorAll('#choice-cards i').length, sale.own);
      if (!sale.own || document.querySelector('#bet-row, #choice-odds, #ov-lotto')) bad.push('광 판매 창에 불필요한 선택이 남아 있다');
    } else if (Q.shown('#ov-panend') && g.pan.result?.soldCards) {
      has('광값 수령', '#ov-panend', fmt(g.pan.result.fee));
    } else if (Q.shown('#scr-battle')) {
      const p = g.pan, sc = g.score(); eq('생존', '#hud-alive', g.aliveCount + 1); eq('보유 냥', '#hud-nyang', walletText(g.nyang)); eq('남은 덱', '#hud-deck', p.deck.length); has('점수판', '#score-plate', fmt(sc.total));
      for (const [k, n] of [['gwang', p.cap.gwang.length], ['yeol', p.cap.yeol.length], ['tti', p.cap.tti.length], ['pi', piCount(p) - (p.laid || []).reduce((n, u) => n + (p.cap.pi.find((c) => c.uid === u)?.piValue || 0), 0) * (p.piX || 1)]]) { const v = (T(`#cap-${k} .cap-head`) || '').match(/[\d,]+/); cnt({ gwang: '광', yeol: '열', tti: '띠', pi: '피' }[k] + ' 칸', v ? Q.plain(v[0]) : null, String(n)); }
      { const ok = new Set([...p.floor.flatMap((c) => [c.uid, ...(c.tied || []).map((x) => x.uid)]), ...(p.laid || [])].map(String)), dup = new Set(), odd = $$('#floor .card').filter((n) => { const u = n.dataset.uid, o = !ok.has(u) || dup.has(u); dup.add(u); return o; }); const say = odd.map((n) => (n.dataset.uid || '번호 없음') + ' ' + n.innerText.replace(/\s+/g, ' ').trim() + ' [' + n.className + ']').join(' · '); cnt('바닥패' + (say ? ' (엔진에 없는 패: ' + say + ')' : ''), $$('#floor .card').length, p.floor.length + p.floor.reduce((n, c) => n + (c.tied || []).length, 0) + (p.laid || []).length); } cnt('손패', $$('#hand .card').length, p.hand.length); cnt('탈락 도장', $$('.ghost-grid .gcell.out').length, g.ghosts.filter((x) => x.state !== 'alive').length); cnt('부적', $$('#talisman-bar .tali:not(.empty)').length, (g.talismans || g.relics).length);
      if (Q.shown('#ov-gostop')) {
        const pv=g.stopPreview(), canStop=g.canStop(), heading=T('#gostop-title')||'';
        // 스톱은 현재 판, 고는 그 패로 한 번 더 불렀을 때의 예상이다.
        if (canStop) {
          const exact='+'+pv.sum.toLocaleString('ko-KR')+'냥', units='+'+choiceMoney(pv.sum)+'냥';
          const money=T('#stop-sub .gs-sum b');
          if(money!==exact&&money!==units)bad.push('스톱 수금액: 화면 '+money+' · 엔진 '+exact);
          if(!$('#ov-gostop').classList.contains('first-choice')){
            const stats=(sel,mult,n,go)=>{
              const node=sel+' .gs-stats';
              eq(go?'고 뒤 배수':'스톱 배수',node+' b','x'+fmt(mult));
              has(go?'고 뒤 파산':'스톱 파산',node,(go?'예상 ':'')+'파산 '+fmt(n)+'명');
            };
            stats('#stop-sub',sc.mult,pv.bankrupt,false);
            stats('#go-sub',g.goScore().mult,pv.goBankrupt,true);
          }
          if(g.isFinal){
            cnt('결승 전원 파산',heading.includes('전원 파산'),pv.bankrupt>=g.aliveCount);
          }else if(!heading.includes('고, 스톱?')){
            if(pv.bankrupt<=4&&pv.sum>0)has('현판의 받을 냥','#gostop-title','스톱 시 +'+choiceMoney(pv.sum)+'냥');
            else if(pv.bankrupt)cnt('동시 파산',/([\d,]+)명(?: 동시)? 파산/.exec(heading)?.[1],fmt(pv.bankrupt));
          }
        }else{
          has('스톱 잠김','#stop-sub','잠김');
          has('현재와 고 뒤 배수','#go-sub','x'+fmt(sc.mult)+' → x'+fmt(g.goScore().mult));
        }
        has('남은 손패', '#ov-gostop', g.canStop() && !document.querySelector('#gostop-risk.danger') ? `${p.hand.length}장` : ''); 
      }
    } else if (Q.shown('#scr-shop')) { has('보유 냥', '#shop-bar', fmt(g.nyang)); has('리롤 값', '#shop-bar', g.perk?.reroll > 0 ? `공짜 ${g.perk.reroll}번` : fmt(g.rerollCost())); g.shop.items.forEach((it, i) => { const e = $$('#shop-grid .item')[i], inf = g.itemInfo ? g.itemInfo(it) : null; if (!e) bad.push(`물건 ${i + 1}번이 없다`); else { if (!it.free && !e.textContent.includes(fmt(it.price)+g.unitFor(it))) bad.push(`물건 ${i + 1}번 값이 다르다`); if (inf && !e.textContent.includes(inf.name)) bad.push(`물건 ${i + 1}번 이름 "${inf.name}" 이 없다`); } }); if (!g.isFinal) has('다음 자릿세', '#shop-next-info', `${fmt(g.leavePreview ? g.leavePreview().rent : g.rentFor(g.round + 1))}냥`); }
    else if (Q.shown('#scr-result')) { const s = g.summary(); has('순위', '#scr-result', `${s.rank}위`); has('최고 점수', '#result-stats', fmt(s.stats.bestScore)); { const t = s.stats, n = t.tookScore == null ? t.bestGo : t.tookScore > 0 ? t.tookGo : t.bestScoreGo; if (n > 0) has('고', '#result-stats', `${n}고`); } /* 적힌 점수를 낸 판의 고. 런에서 가장 많이 부른 고(bestGo)와 다를 수 있다 */; has('최대 강탈', '#result-stats', fmt(s.stats.maxSteal)); has('파산', '#result-stats', `${s.stats.bankrupt}명`); has('상금', '#result-stats', fmt(s.stats.earned)); }
    return bad;
  };
}

// ───────────────────────── 묶음 ─────────────────────────
const SHOTS = { title: '01_title', storm: '02_storm', lotto: '03_lotto', gostop: '04_gostop', shop: '05_shop', victory: '06_victory', defeat: '07_defeat', normal: '11_normal', settle9: '12_settle9', yeomra: '13_yeomra', lottobust: '14_lottobust', rival: '15_rival', rivalbreak: '16_rivalbreak', ghostgo: '17_ghostgo', reask: '18_reask', outsider: '19_outsider', lend: '20_lend', chain20: '21_chain20', chain40: '22_chain40', lead: '23_lead' };
const META = 'hwatu100_meta_v1';
const fpsText = (f) => (f ? `평균 ${f.avg} · 느린 1% ${f.low1} · 최저 ${f.min} · 멈춤 ${f.stalls}번 ${f.stallMs}ms (게임 코드 탓 ${f.mine}번)` : '재지 못함');
/** 저장해 둔 메타 (튜토리얼 끝냄 · 속도 1) */
const metaWith = (o = {}) => ({ [META]: JSON.stringify({ tutorialDone: true, ...o }) });
const sceneSave = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'scenes', `${name}.json`), 'utf8'));
/** 여러 일을 n 개씩 나란히 */
const lanes = async (list, n, fn) => { const q = list.slice(); await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()); })); };

const GROUPS = {
  readouts: {
    ko: '백귀 확률과 추천', limit: 100,
    async run(ctx) {
      const { readouts } = await import('./qa-readouts.mjs');
      await readouts(ctx, { withPage, metaWith, sceneSave });
    },
  },
  // 장면: 진짜 속도로 불러와 찍고, 화면 숫자를 엔진과 견준다
  scenes: {
    ko: '장면', limit: 110, /* 긴 연쇄 둘을 끝까지 본다 */
    async run(ctx) {
      const { checkScene, SCENES, inEngine } = await import('./make-scenes.mjs'); const only = ONLY && ONLY !== true ? ONLY.split(',') : null;
      const asked = Object.keys(SHOTS).filter((n) => !only || only.includes(n)), names = asked.filter((n) => !SCENES[n] || inEngine(n)); if (names.length < asked.length) ctx.note('엔진에 아직 없어 건너뛴 장면', asked.filter((n) => !names.includes(n)).map((n) => SCENES[n].title).join(', ')); const stale = [], wrong = [];
      for (const n of names) if (SCENES[n]) { const r = checkScene(n); if (r.stale) stale.push(n); if (!r.ok) wrong.push(`${n}: ${r.miss.join(', ')}`); }
      ctx.check('장면이 지금 엔진에서도 조건대로다', !wrong.length && !(FINAL && stale.length), wrong.length ? [...wrong, 'node tools/make-scenes.mjs 로 다시 만든다'] : stale.length ? `엔진 파일이 바뀐 뒤 다시 만들지 않은 장면(조건은 여전히 맞는다): ${stale.join(', ')}` : '');
      const nums = [], broken = new Set(); const order = [...names].sort((a, b) => (b === 'lotto') - (a === 'lotto') || (b === 'settle9') - (a === 'settle9'));
      await lanes(order, 4, async (n) => {
        try {
          await withPage(ctx, { query: 'mute=1', store: metaWith(), lite: !['storm', 'settle9'].includes(n) }, async (p) => {
            await p.eval('document.fonts.ready.then(() => 1)'); const run = p.eval(`window.__S = window.__HWATU__.scene(${JSON.stringify(n)})`);
            if ((await Promise.race([run.then(() => 1), sleep(20000 * slow)])) !== 1) throw new Error('장면이 20초 안에 서지 않는다'); await p.eval('__Q.lite(false); 1');
            if (n === 'settle9') { // 부적이 차례로 발동하는 세 순간과, 다 센 뒤 한 장
              await p.until('__Q.shown("#ov-count")'); for (let i = 1; i <= 3; i++) { await sleep(i === 1 ? 350 : 420); await p.shot(`${SHOTS[n]}_${i}`); } await p.until('!__Q.shown("#ov-count")', 12000); await sleep(1500); await p.shot(`${SHOTS[n]}_4`); } else { if (!['storm', 'lotto', 'lottobust', 'yeomra', 'rivalbreak'].includes(n)) await sleep(n === 'title' ? 500 : 900); await p.shot(SHOTS[n]); }
            if (!['title', 'storm', 'settle9', 'yeomra', 'rivalbreak'].includes(n)) nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${n} · ${x}`));
            for (const u of await p.eval('__Q.pics().then(() => [...document.images].filter((i) => !i.naturalWidth && i.getAttribute("src") && (i.complete || __Q.shown(i))).map((i) => i.src))')) if (!isLater(u.split('?')[0])) broken.add(u.replace(/^http:\/\/[^/]+/, ''));
            if (n === 'rival') { const m = await p.eval('(() => { const g = __HWATU__.game, w = Object.keys(g.rivalWants()).sort().join(), s = [...document.querySelectorAll("#floor .card.wanted")].map((e) => e.dataset.uid).sort().join(), k = document.querySelectorAll("#threat .rv").length; return (w === s ? "" : `노리는 바닥패: 화면 ${s || "없음"} · 엔진 ${w}`) + (k === g.rivals().length ? "" : ` 앞선 백귀: 화면 ${k} · 엔진 ${g.rivals().length}`); })()'); if (m) nums.push('rival · ' + m); }
            if (n === 'rivalbreak') { // 끊은 한 수를 엔진으로 두고 이어받은 판: 깨진 놈이 쉬는 모습
              await p.eval('(async () => { const s = await (await fetch("/tools/scenes/rivalbreak.json")).json(), { Game } = await import("/src/engine.js"), g = Game.load(s.save); g.playCard(s.play.uid); await __HWATU__.scene("title"); __HWATU__.resume(g.serialize()); return 1; })()'); if (!(await p.until('__Q.shown("#scr-battle") && !__HWATU__.busy', 8000))) throw new Error('끊은 뒤의 판이 서지 않는다'); await sleep(900); await p.shot(SHOTS[n] + '_2'); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${n} 뒤 · ${x}`)); nums.push(...(await p.eval(`(() => { const g = __HWATU__.game, l = g.ghosts.filter((x) => x.state === 'alive' && x.stun > 0), out = []; if (!l.length) out.push('쉬는 백귀가 없는 판이다'); for (const x of l) { const c = document.querySelectorAll('.ghost-grid .gcell')[x.i], t = c.querySelector('.g-go'); if (!c.classList.contains('nap') || !t || t.innerText.trim() !== '쉰다' || !__Q.shown(t)) out.push(x.name + ': 초상에 쉰다 딱지가 없다'); } if (l.length && ![...document.querySelectorAll('#threat .rv.off')].some((e) => l.some((x) => x.i === +e.dataset.i))) out.push('쉬는 백귀가 오른쪽 아래 칸에 보이지 않는다'); return out; })()`)).map((x) => `rivalbreak 뒤 · ${x}`)); }
            if (n === 'lead') { // 길잡이패를 내면 같은 묶음의 보너스를 불러온다. 차례는 넘어가지 않고, 둘 다 피 칸에 남는다
              const s = sceneSave(n), u = s.next.uid, see = (q) => p.eval(`(() => { const g = __HWATU__.game, n = document.querySelector('#hand .card[data-uid="${u}"]'); return { on: !!n && __Q.shown(n) && getComputedStyle(n).visibility === 'visible', held: g.pan.hand.some((c) => c.uid === ${u}), turn: g.pan.turn, phase: g.pan.phase, pi: g.pan.cap.pi.filter((c) => c.bonus).map((c) => c.name) }; })()`), a = await see();
              await p.eval(`window.__HWATU__.play(${u}); 1`); await sleep(900); await p.shot(SHOTS[n] + '_2'); const end = await p.until('!__HWATU__.busy', 20000); await sleep(500); await p.shot(SHOTS[n] + '_3'); const b = await see(), bad = [];
              if (!a.on) bad.push('손에 든 길잡이패가 보이지 않는다'); if (!end) bad.push('연출이 20초 안에 끝나지 않는다'); if (b.on || b.held) bad.push('낸 길잡이패가 손에 남았다'); if (b.phase !== 'play' || b.turn !== a.turn) bad.push(`차례가 넘어갔다 (${a.turn} → ${b.turn} ${b.phase})`); for (const x of [s.want.name, s.want.called]) if (!b.pi.includes(x)) bad.push(`${x} 가 피 칸에 없다`);
              ctx.check('장면 lead: 길잡이패가 같은 묶음을 불러온다', !bad.length, bad.length ? bad : `${s.want.name} → ${s.want.called}`); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${n} 뒤 · ${x}`)); }
            else if (SCENES[n] && SCENES[n].hold) { // 정해진 패를 눌러 연쇄를 끝까지 본다: 고리 수가 장면에 적힌 것과 같고, 고·스톱까지 간다
              const s = sceneSave(n), t1 = Date.now(); await p.eval(`window.__HWATU__.play(${s.next.uid}); 1`); await sleep(4000); await p.shot(SHOTS[n] + '_2'); const end = await p.until('__Q.shown("#ov-gostop") && !__HWATU__.busy', 90000), top = await p.eval('__HWATU__.game.pan.chainTop'); await sleep(700); await p.shot(SHOTS[n] + '_3');
              ctx.check(`장면 ${n}: 정해진 패 한 장에 ${s.want.links}고리`, end && top === s.want.links, `${top}고리 · ${Math.round((Date.now() - t1) / 1000)}초 · ${end ? '고·스톱까지' : '90초 안에 고·스톱이 뜨지 않는다'}`); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${n} 뒤 · ${x}`)); }
            if (n === 'gostop') { await p.eval('document.querySelector("#btn-stop").click(); 1'); if (await p.until('document.querySelector("#ov-count").hidden', 9000)) { await sleep(420); await p.shot('04_gostop_collect'); } }
          });
        } catch (e) { ctx.check(`장면 ${n}`, false, e.message); }
      });
      ctx.check('화면 숫자 = 엔진 숫자', !nums.length, nums); ctx.check('깨진 그림 0', !broken.size, [...broken]);
    },
  },

  // 완주: 봇이 화면을 눌러 한 런을 끝까지 간다
  play: {
    ko: '완주', limit: 170,
    async run(ctx) {
      await withPage(ctx, { fast: 6 }, async (p) => {
        await p.send('Performance.enable'); const task = async () => (await p.send('Performance.getMetrics')).metrics.find((x) => x.name === 'TaskDuration').value, work0 = await task(); if (opt('profile', false)) { await p.send('Profiler.enable'); await p.send('Profiler.setSamplingInterval', { interval: 500 }); await p.send('Profiler.start'); }
        const plan = await p.eval('__Q.plan("qa-play-")'); await p.eval(`window.__HWATU__.start(${JSON.stringify(plan.seed)}); 1`); let steps = 0, st = {}, nP = 0, nums = []; const seen = new Set(), t = Date.now(); const once = async (k, f, ms) => { if (seen.has(k)) return; seen.add(k); await p.eval('__Q.lite(false); 1'); await sleep(ms); await p.shot(f); await p.eval('__Q.lite(true); 1'); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${k} · ${x}`)); };
        while (Date.now() - t < 155000 * slow && steps < 900) {
          st = await p.eval('window.__HWATU__.state()'); if (st.screen === 'scr-result') break;
          if (!st.busy) { if (st.screen === 'scr-shop') await once('굿당', '10_real_shop', 300); else if (st.phase === 'gostop') await once('고스톱', '09_real_gostop', 350); else if (st.phase === 'play') { nP++; if (nP === 4) await once('판1', '08_real_play1', 400); if (nP === 9) await once('판2', '08_real_play2', 400); } }
          const s0 = Date.now(); st = await p.eval('__Q.step({ go: 2 })'); (ctx.data.steps ||= []).push([st.round, st.phase || st.screen, Date.now() - s0]); steps++; if (steps % 100 === 0) await p.tidy(); if (st.stuck) break; if (st.screen === 'scr-result') break;
        }
        await p.until('__Q.shown("#scr-result")', 6000); st = await p.eval('window.__HWATU__.state()'); await p.eval('__Q.lite(false); 1'); await sleep(500); await p.shot('07_play_result');
        if (opt('profile', false)) { const { profile: P } = await p.send('Profiler.stop'), by = new Map(P.nodes.map((n) => [n.id, n])), own = new Map(); P.samples.forEach((id, i) => own.set(id, (own.get(id) || 0) + (P.timeDeltas[i] || 0))); const top = new Map(); for (const [id, us] of own) { const c = by.get(id).callFrame, k = `${c.functionName || '(이름 없음)'} ${c.url.split('/').slice(3).join('/')}:${c.lineNumber + 1}:${c.columnNumber + 1}`; top.set(k, (top.get(k) || 0) + us / 1e6); } ctx.data.top = [...top].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([k, v]) => `${v.toFixed(2)}초 ${k}`); ctx.data.metrics = (await p.send('Performance.getMetrics')).metrics.filter((x) => /Duration|Count/.test(x.name)).map((x) => `${x.name} ${x.value}`); }
        ctx.data.workSec = +(await task() - work0).toFixed(1); ctx.check('정산까지 완주', st.screen === 'scr-result', `시드 ${plan.seed} · ${steps}걸음(미리 굴린 값 ${plan.n}) · ${Math.round(sec(t))}초 · ${st.round}라운드 · ${st.over ? st.over.reason : `멈춘 곳 ${st.screen}/${st.phase}${st.busy ? ' (연출 중)' : ''}`}`);
        if (st.screen === 'scr-result') nums.push(...(await p.eval('__Q.numbers()')).map((x) => `정산 · ${x}`));
        if(st.screen==='scr-result'){
          await p.until('__Q.shown("#scr-result.done #btn-jr-end")',6500);
          const journal=await p.eval(`(() => {const g=__HWATU__.game, rows=g.recentHands||[], saved=JSON.parse(localStorage.getItem("hwatu100_meta_v1")||"{}").lastNight||[],btn=document.querySelector('#btn-jr-end');
            const visible=__Q.shown('#scr-result.done #btn-jr-end');
            if(visible)btn.click();
            return {seen:visible,played:g.stats.pans,rows:rows.length,stored:saved.length,
              same:JSON.stringify(saved)===JSON.stringify(rows),links:document.querySelectorAll('#dlg-journal[open] [data-hand]').length};})()`);
          ctx.check('실제 정산에서 승부첩을 열고 기록과 저장 대조',journal.seen && journal.rows>0 && journal.rows===journal.links && journal.same,JSON.stringify(journal));
          await sleep(210);await p.shot('07_play_history');await p.eval('document.querySelector("#dlg-journal[open] .x")?.click();1');
        }
        ctx.check('완주 중 화면 숫자 = 엔진 숫자', !nums.length, nums); const bad = await realServer(); ctx.check('게임 서버 serve.mjs 가 뜨고 제대로 준다', !bad, bad);
        
      });
    },
  },

  // 소리: 경로는 전부 돌리고 마지막 출력만 0
  audio: {
    ko: '소리', limit: 45,
    async run(ctx) {
      await withPage(ctx, { query: 'qa=1&silent=1', fast: 3 }, async (p) => {
        // 붐비면 소리 장치가 늦게 켜진다. 켜질 때까지 기다린 뒤에 판을 둔다. 끝내 안 켜지면 아래 검사에서 실패한다
        await p.eval('window.__HWATU__.audio.unlock(); 1'); await p.until('window.__HWATU__.audio.ctx?.state === "running"', 8000); await p.eval('window.__HWATU__.start("qa-audio"); 1'); for (let i = 0; i < 14 && (i < 5 || (await p.eval('window.__HWATU__.audio.played')) <= 10); i++) await p.eval('__Q.step({ go: 9 })');
        const read = () => p.eval(`(() => { const a = window.__HWATU__.audio, e = __Q.bgm(); return { ctx: a.ctx && a.ctx.state, played: a.played, bgmKey: a.curKey, playing: !!(e && !e.paused && e.currentTime > 0), dur: e ? e.duration : 0, samples: Object.keys(a.buf || {}) }; })()`);
        await p.until('__Q.bgm() && __Q.bgm().currentTime > 0', 5000); const a = await read();
        ctx.check('소리 장치가 켜져 있다', a.ctx === 'running', a.ctx); ctx.check('효과음 10번 넘게', a.played > 10, `${a.played}번`); ctx.check('배경음 재생 중 (30초 넘는 곡)', a.playing && a.dur > 30, `${a.bgmKey} · ${Math.round(a.dur)}초`); ctx.check('국악 타악 견본 4종 이상', a.samples.length >= 4, a.samples.join(', '));
      });
    },
  },

  // 글자: 화면·대화 상자·쪽지를 전부 열어 본다
  text: {
    ko: '글자', limit: 180, /* 다 열어 보는 데 평소 125초가 걸린다 */
    async run(ctx) {
      const found = new Map(), failed = [], opened = {}; let looks = 0; sweep('text');
      const look = async (p, where, { root, shot = true, wait = 0 } = {}) => {
        if (wait) await sleep(wait); await p.eval('__Q.settle()'); const r = await p.eval(`__Q.audit(${JSON.stringify(root ? { root } : {})})`); looks++; const fresh = note(r, where);
        if (fresh && shot) { await p.eval('__Q.mark(); 1'); await p.shot(`text_${where.replace(/[^\w가-힣]+/g, '_')}`); await p.eval('__Q.unmark(); 1'); }
      };
      const watch = async (p, where) => { const w = await p.eval('__Q.watch("#ov-count")'); looks += w.n; note(w.r, where); return w.n; }; const watchTill = async (p, where, open) => { let n = 0; for (let i = 0; i < 4 && n < 5; i++) { if (i) ctx.note('붐벼서 다시 돌려 본 정산', where); await open(); n += await watch(p, where); } if (n < 5) throw new Error(`정산 카운팅을 네 번 돌려 ${n}번밖에 못 봤다`); };
      const keyOf = (x) => `${x.k}|${x.el}|${x.k === '작은 글자' ? '' : x.t.replace(/[\d,.]+/g, '#')}`;
      const note = (r, where) => { let fresh = 0;
        for (const x of r) { if (x.k === '깨진 그림' && isLater(x.t)) continue; const key = keyOf(x); const f = found.get(key); if (f) { f.where.add(where); f.n++; } else { found.set(key, { ...x, n: 1, where: new Set([where]) }); fresh++; } } return fresh;
      };
      // 크롬이 기다리던 약속을 치워 버리는 일이 드물게 있다. 그 오류일 때만 같은 화면을 한 번 더 열고, 또 나면 실패다
      const tryDo = async (where, fn, again) => { try { await fn(); } catch (e) { if (!again && /Promise was collected/.test(e.message)) { ctx.note('크롬 오류로 다시 연 화면', where); return tryDo(where, fn, true); } failed.push(`${where}: ${e.message}`); } };
      /** 페이지 안에서 도는 순회(__Q.tour, __Q.tips)의 결과를 받는다. min 보다 적게 봤으면 못 연 것이다 */
      const tour = async (p, where, expr, min = 1) => { const w = await p.eval(expr); looks += w.n; opened[where] = (opened[where] || 0) + w.n; const fresh = note(w.r, where); if (fresh) { await p.eval('__Q.mark(); 1'); await p.shot(`text_${where.replace(/[^\w가-힣]+/g, '_')}`); await p.eval('__Q.unmark(); 1'); } if (w.n < min) throw new Error(`${min}번은 열려야 하는데 ${w.n}번 열렸다`); return w.n; };
      const mods = `const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]; const W = window.__HWATU__; const [core, view, ov, ev, shop, meta, title, tut, tal, eng, rel, gho, res] = await Promise.all(['core.js', 'battle/view.js', 'battle/overlays.js', 'battle/events.js', 'ui/shop.js', 'ui/meta.js', 'ui/title.js', 'ui/tutorial.js', 'ui/talisman.js', 'engine.js', 'data/relics.js', 'data/ghosts.js', 'ui/result.js'].map((m) => import('/src/' + m)));`;
      const js = (p, body) => p.eval(`(async () => { ${mods} ${body} })()`);
      const longName = `(() => { return gho.GHOSTS.reduce((b, x) => (x.name.length > b.length ? x.name : b), ''); })()`;
      const clear = (p) => js(p, `for (const d of $$('dialog[open]')) d.close(); $('#tut').hidden = true; $('#banner').hidden = true; tal.hideTalismanTip(); $('#shop-tip')?.remove(); $('#toast').hidden = true; if ($('#ghost-tip')) $('#ghost-tip').hidden = true; return 1;`);
      const bigMeta = metaWith({ merit: 9999999, vault: 987654321, stakeMax: 5, stake: 5, stats: { runs: 999, wins: 999, bestScore: 2e15, maxSteal: 99999, bestGo: 25, bankrupt: 99999, bestLoop: 14, dailyBest: null } });
      const withDoor = async (fn) => { const d = await openPage(ctx, { query: 'qa=1&mute=1&door=1', wait: false }); try { await d.send('Page.navigate', { url: `http://127.0.0.1:${ctx.port}/?qa=1&mute=1&door=1` }); if (!(await d.until('window.__HWATU__', 9000))) throw new Error('뜨지 않는다'); if (await d.eval('!!document.querySelector("#door")')) await fn(d); } finally { await d.close(); } };
      const A = () => withPage(ctx, { store: bigMeta }, async (p) => { // 타이틀과 대화 상자
        await tryDo('첫 문', () => withDoor(async (d) => { await d.until('document.querySelector("#door.wait")', 9000); await look(d, '첫 문', { root: '#door', wait: 300 }); }));
        await look(p, '타이틀', { wait: 300 }); await js(p, `W.meta.save = '{}'; title.openTitle(); return 1;`); await look(p, '타이틀 이어하기', { wait: 100 });
        for (const [n, open] of [['시드', `$('#btn-seed').click()`], ['오늘의 로또', `meta.openDailyLotto()`], ['영구 강화', `meta.openPerma()`], ['설정', `meta.openSettings()`], ['기록 지우기', `meta.openSettings(); $('#btn-reset').click()`]]) await tryDo(n, async () => { await js(p, `${open}; return 1;`); await look(p, n, { wait: 80 }); await scrollAll(p, n); await clear(p); });
        await tryDo('타이틀 쪽지', () => tour(p, '타이틀 쪽지', "__Q.tips('#scr-title', '#title-hint')", 8));
        await tryDo('저승 단계', async () => { for (let i = 0; i < 6; i++) { await js(p, `$('#btn-stake').click(); return 1;`); await look(p, '저승 단계'); if (process.env.HINT) await p.shot('hint' + i); } });
        // 놀이법: 쪽마다, 그 쪽의 갈래마다, 밑줄 친 말마다
        await tryDo('놀이법', async () => { const n = await js(p, `meta.openHelp(0); return $$('#help-nav button').length;`); if (n < 5) throw new Error(`쪽이 ${n}개뿐이다`); for (let i = 0; i < n; i++) { const name = '놀이법 ' + (await js(p, `$$('#help-nav button')[${i}].click(); return $('#help-body h3')?.textContent || $$('#help-nav button')[${i}].textContent;`)); await look(p, name, { wait: 60 }); await scrollAll(p, name); opened['놀이법 쪽'] = (opened['놀이법 쪽'] || 0) + 1;
          const k = await p.eval('document.querySelectorAll("#help-body .wt button").length'); for (let j = 0; j < k; j++) { await js(p, `$$('#help-body .wt button')[${j}].click(); return 1;`); await look(p, name + ' 갈래'); await scrollAll(p, name + ' 갈래'); opened['말 풀이 갈래'] = (opened['말 풀이 갈래'] || 0) + 1; } if (await p.eval('document.querySelectorAll("#help-body .term").length')) await tour(p, '놀이법 말 쪽지', "__Q.tips('#dlg-help')"); } await clear(p); });
        await tryDo('말 풀이 전부', async () => { const r = await js(p, `const { TERMS, noted } = await import('/src/ui/terms.js'); const l = Object.keys(TERMS), bad = l.filter((k) => /NaN|undefined|null|Infinity|\\[object/.test(TERMS[k].text) || !TERMS[k].text); return { n: l.length, bad: bad.map((k) => k + ': ' + TERMS[k].text) };`); opened['말 풀이'] = r.n; if (r.bad.length) throw new Error('깨진 풀이 ' + r.bad.join(' / ')); });
        await tryDo('영구 강화 단계', async () => { for (let k = 0; k < 6; k++) { await js(p, `const { PERMA } = rel; for (const q of PERMA) W.meta.perma[q.id] = Math.min(q.max, ${k}); W.meta.merit = ${k % 2 ? 0 : 9999999}; meta.openPerma(); return 1;`); await look(p, '영구 강화 단계'); } await clear(p); await js(p, `W.meta.perma = {}; W.meta.merit = 9999999; return 1;`); });
        for (const seen of [0, 1]) { if (seen) await js(p, `W.meta.deeds = Object.fromEntries((await import('/src/data/deeds.js')).DEEDS.map((d) => [d.id, '2026-12-23'])); for (const k of ['cards', 'relics', 'jokbo', 'kinds', 'faces', 'bosses', 'specials']) W.meta.seen[k] = new Proxy({}, { get: () => 9999, has: () => true }); W.meta.unlocked = new Proxy({}, { get: () => 1 }); return 1;`); const tabs = await js(p, `meta.openCodex(); return $$('#codex-tabs button').map((b) => b.textContent);`); for (let i = 0; i < tabs.length; i++) await tryDo('도감 ' + tabs[i], async () => { await js(p, `$$('#codex-tabs button')[${i}].click(); return 1;`); const n = `도감 ${tabs[i]}${seen ? '' : ' (못 본 것)'}`; await look(p, n, { wait: 60 }); await scrollAll(p, n);
            const all = await js(p, "return { talis: $$('.tx-grid .tc').length, cards: $$('#codex-body .cc').length, deeds: $$('#codex-body .dc').length };"), st = seen ? '' : ' (못 본 것)'; if (/^부적/.test(tabs[i]) && !all.talis) throw new Error('부적이 한 장도 안 보인다');
            if (all.talis && /^보너스패/.test(tabs[i])) { await tour(p, '도감 보너스패 자세히' + st, "__Q.tour('.tx-grid .tc', '.tx-side')", await js(p, "return (await import('/src/data/bonus.js')).BONUS.length;")); await tour(p, '도감 보너스패 거르개' + st, "__Q.tour('.tx-filter button', '#dlg-codex', { max: 60 })"); } else if (all.talis) { await tour(p, '도감 부적 자세히' + st, "__Q.tour('.tx-grid .tc', '.tx-side')", await js(p, 'return rel.TALISMANS.length;')); await tour(p, '도감 부적 거르개', "__Q.tour('.tx-filter button', '#dlg-codex', { max: 60 })"); await js(p, "for (const q of ['r', 'g']) $$('.tx-filter button').find((b) => /^전부/.test(b.textContent) && b.dataset.f[0] === q).click(); $('.tx-lock.on')?.click(); return 1;"); }
            if (all.cards) await tour(p, '도감 화투 자세히' + st, "__Q.tour('#codex-body .cc', '#codex-body')", 48); if (all.deeds) { await tour(p, '업적 자세히' + st, "__Q.tour('#codex-body .dc', '#codex-body .dside')", await js(p, "return (await import('/src/data/deeds.js')).DEEDS.length;")); await tour(p, '업적 족보' + st, "__Q.tour('#codex-body .ds', '#codex-body')"); } });
          if (!seen) await tryDo('봉인 풀기', async () => { await js(p, "for (const d of $$('dialog[open]')) d.close(); meta.openCodex(); for (const q of ['r', 'g']) $$('.tx-filter button').find((b) => /^전부/.test(b.textContent) && b.dataset.f[0] === q).click(); $('.tx-grid .tc.shut.can').click(); $$('.tx-side .btn').find((b) => /봉인을 푼다/.test(b.textContent)).click(); return 1;"); if (!(await p.until('document.querySelector("#unbox .ub-text")', 9000))) throw new Error('봉인이 풀리지 않는다'); await look(p, '봉인 풀기', { wait: 600, root: '#unbox' }); await js(p, "$('#unbox').click(); return 1;"); await sleep(100); });
          await clear(p); }
        await js(p, `W.meta.settings.bigText = true; core.applySettings(); title.openTitle(); return 1;`); await look(p, '타이틀 (글자 크게)', { wait: 100 }); await tryDo('설정 (글자 크게)', async () => { await js(p, `meta.openSettings(); return 1;`); await look(p, '설정 (글자 크게)', { wait: 60 }); await clear(p); });
      });
      const scrollAll = async (p, where) => { for (let i = 1; i < 14; i++) { const more = await p.eval(`(() => { const d = document.querySelector('dialog[open]'); if (!d) return false; const s = [d, ...d.querySelectorAll('*')].find((e) => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (!s || s.scrollTop + s.clientHeight >= s.scrollHeight - 2) return false; s.scrollTop += s.clientHeight * 0.9; return true; })()`); if (!more) break; await look(p, where); } };
      const stressSave = `(s) => { const nm = ${longName}; s.nyang = 2.2e15; s.loop = 14; s.stake = 5; s.mode = 'endless'; for (const g of s.ghosts) { if (!g.bossId) g.name = nm; g.nyang = 1.9e15; g.pi = 9999; g.score = 99; } if (s.pan) { s.pan.stolenPi = 99999; s.pan.go = 12; s.pan.per = 99; } Object.assign(s.stats, { bestScore: 2.1e15, bestGo: 25, maxSteal: 99999, bankrupt: 99999, earned: 2.2e15 }); return s; }`;
      const B = () => withPage(ctx, { store: metaWith() }, async (p) => { // 전투
        const scene = async (n) => { await p.eval(`window.__S = window.__HWATU__.scene(${JSON.stringify(n)})`); }; const stress = (n) => js(p, `const s = await (await fetch('/tools/scenes/${n}.json')).json(); W.resume((${stressSave})(s.save)); return 1;`);
        await scene('normal'); await look(p, '전투 평소', { wait: 500 });
        await tryDo('손패 쪽지', async () => { const n = await p.eval('document.querySelectorAll("#hand .card").length'); for (let i = 0; i < n; i++) { await p.eval(`document.querySelectorAll('#hand .card')[${i}].dispatchEvent(new PointerEvent('pointerenter')); 1`); await look(p, '손패 쪽지', { shot: i < 2 }); } await p.eval(`document.querySelectorAll('#hand .card')[0].dispatchEvent(new PointerEvent('pointerleave')); 1`); });
        await tryDo('백귀 쪽지', async () => { for (const i of [0, 4, 13, 26, 27, 40, 62, 63, 98]) { await js(p, `view.showGhostTip(${i}); return 1;`); await look(p, '백귀 쪽지', { root: '#ghost-tip', shot: i === 0 }); } await js(p, `$('#ghost-tip').hidden = true; return 1;`); });
        await tryDo('패 읽기', async () => { await js(p, `view.toggleRead?.(true); return 1;`); await look(p, '패 읽기 펼침', { wait: 250 }); await js(p, `view.toggleRead?.(false); return 1;`); });
        await tryDo('전투 쪽지', () => tour(p, '전투 쪽지', "__Q.tips('#scr-battle')", 12)); await clear(p); await tryDo('판에서 연 설정', async () => { await js(p, `meta.openSettings(); return 1;`); await look(p, '판에서 연 설정', { wait: 60 }); await clear(p); });
        await tryDo('경쟁 백귀', async () => { await scene('rival'); await look(p, '경쟁 백귀', { wait: 400 }); await tour(p, '경쟁 백귀 쪽지', "__Q.tips('#scr-battle')"); await clear(p); await scene('normal'); });
        await scene('gostop'); await look(p, '고스톱', { wait: 500 }); await tryDo('고스톱 쪽지', () => tour(p, '고스톱 쪽지', "__Q.tips('#scr-battle')")); await clear(p); await tryDo('고스톱 자세한 셈', async () => { await js(p, `ov.toggleRisk?.(); return 1;`); await look(p, '고스톱 자세한 셈', { wait: 200 }); }); await scene('storm'); await look(p, '강탈 폭풍');
        await tryDo('전투 큰 수', async () => { await p.eval('window.__HWATU__.scene("title")'); await stress('normal'); await look(p, '전투 큰 수', { wait: 300 }); await js(p, `for (const i of [0, 26, 63]) view.showGhostTip(i); return 1;`); await look(p, '백귀 쪽지 큰 수', { root: '#ghost-tip' }); });
        await tryDo('고스톱 큰 수', async () => { await p.eval('window.__HWATU__.scene("title")'); await stress('gostop'); await look(p, '고스톱 큰 수', { wait: 300 }); });
        await tryDo('보스 라운드', async () => { for (const b of ['dueoksini', 'taxman']) { await p.eval('window.__HWATU__.scene("title")'); await js(p, `const s = (await (await fetch('/tools/scenes/normal.json')).json()).save; const b = gho.BOSSES.find((x) => x && x.id === '${b}'); s.stake = 5; s.bossPlan[s.round] = b.id; const g = s.ghosts.find((x) => x.state === 'alive'); Object.assign(g, { bossId: b.id, bossRound: s.round, name: b.name, portrait: b.portrait }); W.resume(s); return 1;`); await look(p, `보스 ${b}`, { wait: 200 }); } });
        await js(p, `W.meta.settings.bigText = true; core.applySettings(); return 1;`); for (const n of ['normal', 'gostop']) { await clear(p); await scene(n); await look(p, `${n === 'normal' ? '전투' : '고스톱'} (글자 크게)`, { wait: 400 }); }
      });
      const E = () => withPage(ctx, { store: metaWith() }, async (p) => { // 전투 위에 뜨는 쪽지와 현판
        await p.eval('window.__HWATU__.scene("normal")');
        await tryDo('부적 쪽지 100종', async () => { // 설명이 긴 것까지 전부. 첫 칸과 끝 칸 옆에 번갈아 띄운다
          const n = await js(p, `return rel.TALISMANS.length;`); for (let i = 0; i < n; i += 1) { await js(p, `const c = $$('#talisman-bar .tali'); const t = { uid: 1, id: rel.TALISMANS[${i}].id, ed: ['foil', 'holo', 'jusa'][${i} % 3], n: 99999, asleep: ${i} % 4 === 0 }; tal.showTalismanTip(c[${i} % 2 ? 0 : c.length - 1], t, { sell: 1.2e12, actions: ${i} % 5 === 0 ? [{ label: '팔기', on() {} }, { label: '왼쪽으로', on() {} }, { label: '오른쪽으로', on() {} }] : [] }); return 1;`); await look(p, '부적 쪽지', { root: '#tali-tip', shot: i % 10 === 0 }); } await clear(p); });
        await tryDo('길잡이', async () => { for (const k of await js(p, `return Object.keys(tut.TUT);`)) { await js(p, `W.meta.tutSeen = {}; tut.tutQ.length = 0; tut.tutQ.push(${JSON.stringify(k)}); tut.nextTut(); return 1;`); await look(p, `길잡이 ${k}`, { root: '#tut', wait: 30 }); } await clear(p); await js(p, `W.meta.tutorialDone = true; return 1;`); });
        await tryDo('현판', async () => { await js(p, `window.__HOLD_BANNER__ = true; return 1;`); for (const [n, body] of [['보스 등장', `const b = gho.BOSSES.filter(Boolean).sort((a, c) => (c.ruleName + c.ruleDesc).length - (a.ruleName + a.ruleDesc).length)[0]; ov.banner(b.name + ' 등장!', b.ruleName + ' — ' + b.ruleDesc, { ms: 10 })`], ['백귀 스톱', `ov.banner(${longName} + '의 스톱!', '99점 · 피박 2배 · 독박 2배 — ' + core.fmt(2.1e15) + '냥을 뜯겼다', { ms: 10 })`], ['강탈', `ov.banner('전원 피 강탈!! +' + core.fmt(99999) + '피 쇄도!!', '12월 폭탄! · 피 점수 +' + core.fmt(99999) + '점 폭주!', { ms: 10 })`], ['파산', `ov.banner('피박 99명 동시 파산!', '스톱 수금 +' + core.fmt(2.1e15) + '냥', { ms: 10, cls: 'scroll' })`]]) { await js(p, `${body}; return 1;`); await look(p, `현판 ${n}`, { root: '#banner', wait: 350 }); } await js(p, `window.__HOLD_BANNER__ = false; $('#banner').hidden = true; return 1;`); });
        await tryDo('판 끝', async () => { for (const [n, r] of [['털림', `{ type: 'ghostStop', name: ${longName}, score: 99, pay: 2.1e15, pibak: true, dokbak: true }`], ['수금', `{ type: 'stop', bankrupt: 99, score: { total: 2.1e15 }, sum: 2.1e15, pibakN: 99, gwangbakN: 99 }`], ['고박', `{ type: 'nagari', why: 'gobak' }`], ['나가리', `{ type: 'nagari', why: '', gaepyeong: 999999 }`], ['로또', `{ type: 'lotto', rank: 1, win: 2.1e15 }`]]) { await js(p, `ov.hideOverlays(); ov.openPanEnd({ t: 'panEnd', result: ${r}, alive: 50, nyang: 1 }); return 1;`); await look(p, `판 끝 ${n}`, { wait: 120 }); } await js(p, `ov.hideOverlays(); return 1;`); });
      });
      const C = () => withPage(ctx, { store: metaWith() }, async (p) => { // 굿당과 정산
        const scene = async (n) => { await p.eval(`window.__S = window.__HWATU__.scene(${JSON.stringify(n)})`); };
        await scene('shop'); await look(p, '굿당', { wait: 300 });
        const tips = async (where, shot) => { const n = await p.eval('document.querySelectorAll("#shop-grid .item").length'); for (let i = 0; i < n; i++) { await p.eval(`(() => { const b = document.querySelectorAll('#shop-grid .item')[${i}]; b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); b.dispatchEvent(new PointerEvent('pointerenter')); })()`); await look(p, where, { shot: shot && i % 3 === 0 }); await p.eval(`(() => { const b = document.querySelectorAll('#shop-grid .item')[${i}]; b.dispatchEvent(new PointerEvent('pointerout', { bubbles: true })); b.dispatchEvent(new PointerEvent('pointerleave')); })()`); } };
        await tryDo('굿당 쪽지', () => tips('굿당 쪽지', true));
        await tryDo('굿당 다른 쪽지', () => tour(p, '굿당 다른 쪽지', "__Q.tips('#scr-shop')", 6));
        await tryDo('굿당 주머니', async () => { await js(p, `const g = W.game, gd = await import('/src/data/growth.js'), cd = await import('/src/data/cards.js'); for (const b of gd.BOOKS) (g.books ||= {})[b.id] = 3; g.specials = cd.SPECIAL_CARDS.slice(0, 4).map((c) => c.id); shop.renderShop(); return 1;`); await look(p, '굿당 주머니', { wait: 100 }); await tour(p, '굿당 주머니 쪽지', "__Q.tips('#scr-shop')", 6); });
        await tryDo('굿당 부적 창', async () => { const n = await p.eval('document.querySelectorAll("#shop-mine .tali[data-k]").length'); for (let i = 0; i < n; i++) { await js(p, `$$('#shop-mine .tali[data-k]')[${i}].click(); return 1;`); await look(p, '굿당 부적 창', { wait: 60, shot: i === 0 }); await js(p, `tal.hideTalismanTip(); document.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); return 1;`); await clear(p); } await scene('shop'); });
        await tryDo('부정풀이', async () => { await js(p, `const g = W.game; g.nyang = 9e9; g.bok=100; g.specials = ['sp_curse', 'sp_curse']; g.shop.items[0] = { kind: 'burn', id: 'burn', ed: null, price: 100, sold: false }; shop.renderShop(); shop.buyItem(0); return 1;`); if (!(await p.until('document.querySelector("#dlg-burn[open]")', 2500))) throw new Error('부정풀이 창이 뜨지 않는다'); await look(p, '부정풀이', { wait: 100 }); await clear(p); });
        await tryDo('사면 모자람', async () => { await scene('shop'); await js(p, `const g = W.game; g.talismans.length = 0; const rent = g.rentBase(g.nextRound), i = g.shop.items.findIndex((x) => x.kind === 'compress' && !x.sold); if(i<0||!rent) throw Error('자릿세 경고용 월 봉인 누락'); g.addTalisman('piggy'); g.bought=0; g.nyang = rent-1; g.bok=100; shop.renderShop(); shop.buyItem(i); return 1;`); if (!(await p.until('document.querySelector("#dlg-short[open]")', 2500))) throw new Error('되묻는 창이 뜨지 않는다'); await look(p, '사면 모자람', { wait: 100 }); await clear(p); await scene('shop'); });
        await tryDo('굿당 모든 물건', async () => { const n = await js(p, `W.__all = [...rel.TALISMANS.map((t, i) => ({ kind: 'talisman', id: t.id, ed: [null, 'foil', 'holo', 'jusa'][i % 4], price: 1.23e12, sold: false })), ...(await import('/src/data/cards.js')).SPECIAL_CARDS.map((c) => ({ kind: 'special', id: c.id, ed: null, price: 88888800, sold: false })), ...['compress', 'inscribe', 'burn'].map((id) => ({ kind: id, id, ed: null, price: 999900, sold: false })), ...(await import('/src/data/growth.js')).BOOKS.map((b) => ({ kind: 'book', id: b.id, ed: null, price: 8.8e12, sold: false })), ...Object.keys((await import('/src/data/growth.js')).JARS).map((id) => ({ kind: 'jar', id, ed: null, price: 8.8e12, sold: false }))]; return Math.ceil(W.__all.length / 6);`); for (let i = 0; i < n; i++) { await js(p, `W.game.nyang = ${i % 2 ? 2.2e15 : 100}; W.game.shop.items = W.__all.slice(${i * 6}, ${i * 6 + 6}); shop.renderShop(); return 1;`); await look(p, '굿당 모든 물건', { shot: i % 6 === 0 }); if (i % 3 === 0) await tips('굿당 쪽지', false); } });
        await tryDo('파산 창', async () => { for (const [ko, js1] of [['복전만 있음','g.nyang=rent-1;g.bok=100;'],['하나만 팔면', 'g.nyang = rent - 100;'], ['여럿 팔면', 'g.nyang = Math.max(0, rent - g.talismans.reduce((a, t) => a + Math.max(0, g.sellPrice(t.uid)), 0));'], ['다 팔아도', 'g.nyang = 0; g.talismans.length = 1;'], ['팔 것 없음', 'g.nyang = 0; g.talismans.length = 0;']]) { await scene('shop'); await js(p, `const g = W.game, rent = g.rentBase(g.nextRound); g.talismans = g.talismans.filter((t) => !['piggy', 'thread'].includes(t.id)); if(${JSON.stringify(ko)}!=='복전만 있음'){delete g.bok; for(const t of g.talismans){delete t.gift; t.paid=Math.floor(rent/(Math.max(1,g.talismans.length)*0.65));}} ${js1} shop.renderShop(); $('#btn-shop-next').click(); return 1;`); if (!(await p.until('document.querySelector("#dlg-broke[open]")', 1500))) throw new Error(ko + ': 창이 뜨지 않는다'); await look(p, '파산 창 ' + ko, { wait: 150 }); await clear(p); } await scene('shop'); });
        await tryDo('월 고르기', async () => { await js(p, `shop.pickMonth('귀신 덱 압축 — 봉인할 월', '고른 월의 패 80장이 덱에서 사라진다. 남은 월끼리 더 자주 짝이 맞는다. (2·4·8월을 봉인하면 고도리를 못 만든다)', [1]); return 1;`); await look(p, '월 고르기', { wait: 100 }); await clear(p); });
        await tryDo('굿당 칸 꽉 참', async () => { await scene('shop'); await js(p, `const g = W.game; for (const t of rel.TALISMANS.filter((x) => !g.owns(x.id) && !g.shop.items.some((i) => i.id === x.id)).slice(20, 60)) if (g.talismans.length < g.slots) g.addTalisman(t.id); shop.renderShop(); const i = g.shop.items.findIndex((x) => x.kind === 'talisman'); $$('#shop-grid .item')[i].click(); return 1;`); await look(p, '굿당 칸 꽉 참', { wait: 300 }); await clear(p); });
        for (const n of ['victory', 'defeat']) { await scene(n); await look(p, n === 'victory' ? '승리' : '패배', { wait: 700 }); await tryDo('결과 쪽지', async () => { await js(p, `res.skipResult(); return 1;`); await look(p, n === 'victory' ? '승리' : '패배', { wait: 500 }); await tour(p, '결과 쪽지 ' + (n === 'victory' ? '승리' : '패배'), "__Q.tips('#scr-result')"); if (!/NaN|undefined|null|Infinity|\[object/.test(await js(p, `return String(res.resultText());`))) return; throw new Error('복사하는 결과 글에 깨진 값이 있다'); }); }
        await tryDo('정산 큰 수', async () => { for (const n of ['victory', 'defeat']) { await js(p, `const s = await (await fetch('/tools/scenes/${n}.json')).json(); const v = (${stressSave})(s.save); if (v.over && !v.over.win) v.over.reason = ${longName} + '에게 독박을 썼다'; W.resume(v); return 1;`); await look(p, `정산 큰 수 ${n}`, { wait: 700 }); } });
        await js(p, `W.meta.settings.bigText = true; core.applySettings(); return 1;`); for (const [n, k] of [['shop', '굿당'], ['victory', '승리']]) { await scene(n); await look(p, `${k} (글자 크게)`, { wait: 500 }); }
      });
      const F = () => withPage(ctx, { store: metaWith({ stats: { runs: 9, wins: 3 }, maxStake: 5, stake: 5 }) }, async (p) => { // 단지 · 합굿 · 몸주신
        const J = "const jr = await import('/src/ui/jar.js'), gr = await import('/src/growth.js'), gd = await import('/src/data/growth.js'), g = W.game;"; await p.eval('window.__S = window.__HWATU__.scene("shop")');
        for (const id of ['jar_tali', 'jar_book', 'jar_yogoe']) await tryDo('단지 ' + id, async () => { await js(p, `${J} jr.closeGrow(); g.specials = []; g.shop.jar = null; gr.openJar(g, '${id}'); jr.openJar(); return 1;`); if (!(await p.until('__Q.shown("#jar.pick")', 4000))) throw new Error('고르는 창이 뜨지 않는다'); await look(p, '단지 ' + { jar_tali: '부적', jar_book: '비법', jar_yogoe: '요괴패' }[id], { wait: 200 }); });
        await tryDo('단지 부적 전부', async () => { const n = await js(p, 'return Math.ceil(rel.TALISMANS.length / 3);'); for (let i = 0; i < n; i++) { await js(p, `${J} jr.closeGrow(); g.shop.jar = { id: 'jar_tali', choices: rel.TALISMANS.slice(${i * 3}, ${i * 3 + 3}).map((t, k) => ({ kind: 'talisman', id: t.id, ed: ['foil', 'holo', 'jusa'][k], price: 0, sold: false })) }; jr.openJar(); return 1;`); await look(p, '단지 부적 전부', { shot: i % 6 === 0 }); } });
        await tryDo('단지 자리 팔기', async () => { await js(p, `${J} jr.closeGrow(); for (const t of rel.TALISMANS) if (g.talismans.length < g.slots && !g.owns(t.id)) g.addTalisman(t.id); gr.openJar(g, 'jar_tali'); jr.openJar(); return 1;`); await sleep(400); await js(p, "$$('#jar .jc')[0].click(); return 1;"); await look(p, '단지 자리 팔기', { wait: 200 }); });
        await tryDo('합굿', async () => { const n = await js(p, `${J} return gd.SINMUL.length;`); for (let i = 0; i < n; i++) { const ok = await js(p, `${J} jr.closeGrow(); g.shop.jar = null; g.talismans.length = 0; g.nyang = 9.9e15; const x = gd.SINMUL[${i}]; for (const id of x.from) g.addTalisman(id); const f = g.fusions().find((q) => q.id === x.id); if (!f) return 0; shop.renderShop(); jr.askFuse(f); return 1;`); if (!ok) throw new Error(`${i + 1}번째 신물의 짝을 붙여도 합굿이 나오지 않는다`); await look(p, '합굿 묻기', { shot: i % 3 === 0 }); }
          await js(p, "$('#fuse-foot .btn').click(); return 1;"); for (let i = 0; i < 40 && !(await p.eval('/태어났다/.test(document.querySelector("#fuse-text").textContent)')); i++) { await sleep(150); await js(p, "$('#fuse').click(); return 1;"); } if (!(await p.eval('/태어났다/.test(document.querySelector("#fuse-text").textContent)'))) throw new Error('합굿을 벌여도 끝나지 않는다'); await look(p, '합굿 태어남', { wait: 300 }); await js(p, `${J} jr.closeGrow(); shop.renderShop(); return 1;`); await look(p, '굿당 신물'); });
        await tryDo('몸주신', async () => { await p.eval('window.__HWATU__.scene("title")'); const n = await js(p, "const u = await import('/src/ui/guardian.js'); u.pickGuardian(); return $$('#gd-cards .gd-card').length;"); if (!n) throw new Error('몸주신이 하나도 없다'); for (let i = 0; i < n; i++) { await look(p, '몸주신', { wait: 60, shot: i % 2 === 0 }); await js(p, "window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowRight', key: 'ArrowRight' })); return 1;"); } });
      });
      const D = () => withPage(ctx, { store: metaWith() }, async (p) => { // 출전 고르기 · 로또 · 정산 카운팅
        await tryDo('출전 고르기', async () => { await js(p, `const s = await (await fetch('/tools/scenes/lotto.json')).json(); W.resume(s.save); return 1;`); await look(p, '출전 고르기', { wait: 300 }); const n = await p.eval('document.querySelectorAll("#bet-row .bet").length'); for (let i = 0; i < n; i++) { await js(p, `$$('#bet-row .bet')[${i}].dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); return 1;`); await look(p, '로또 걸기'); } });
        await p.eval('window.__HWATU__.scene("lottobust")'); await look(p, '광 판매 정산', { wait: 200 });
        await tryDo('정산 카운팅', () => watchTill(p, '정산 카운팅', () => p.eval('window.__HWATU__.scene("settle9").then(() => 1)')));
        await tryDo('정산 큰 수', () => watchTill(p, '정산 카운팅 큰 수', async () => { await p.eval('window.__HWATU__.scene("title")'); await js(p, `const s = await (await fetch('/tools/scenes/settle9.json')).json(); W.resume((${stressSave})(s.save)); if (!(await __Q.until(() => __Q.shown('#btn-stop') && !W.busy, 60000))) throw new Error('고스톱 창이 뜨지 않는다'); $('#btn-stop').click(); return 1;`); }));
      });
      await Promise.all([['타이틀·대화 상자', A], ['전투', B], ['쪽지·현판', E], ['굿당·정산', C], ['로또·카운팅', D], ['단지·합굿·몸주신', F]].map(([n, f]) => f().catch((e) => failed.push(`${n}: ${e.message}`))));
      ctx.check(`모든 화면을 열어 봤다 (${looks}번)`, !failed.length, failed); ctx.note('하나씩 열어 본 것', Object.entries(opened).map(([k, n]) => `${k} ${n}`).join(' · ')); ctx.data.opened = opened;
      for (const kind of ['깨진 값', '옛 룰의 글', '상자 넘침', '잘린 글자', '무대 밖 글자', '무대 밖 요소', '겹친 글자', '일부 가린 글자', '작은 글자', '영문', '깨진 그림', '열지 못함']) { const l = [...found.values()].filter((x) => x.k === kind); if (l.length || kind !== '열지 못함') ctx.check(kind, !l.length, l.map((x) => `[${[...x.where].slice(0, 3).join(' / ')}${x.where.size > 3 ? ` 외 ${x.where.size - 3}` : ''}] ${x.el} "${x.t}" ${x.d}`)); }
    },
  },

  // 저장: 판 도중 새로고침해도 그대로인가, 연출 도중 새로고침으로 결과를 무를 수 있는가
  save: {
    ko: '저장', limit: 60,
    async run(ctx) {
      const DIFF = `(a, b) => { const out = []; const go = (x, y, p) => { if (out.length > 5) return; if (typeof x !== typeof y || x === null || y === null || typeof x !== 'object') { if (x !== y) out.push(p + ': ' + JSON.stringify(x) + ' → ' + JSON.stringify(y)); return; } for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) go(x[k], y[k], p ? p + '.' + k : k); }; go(JSON.parse(a), JSON.parse(b), ''); return out; }`;
      const OPEN = { normal: ['판 (패 고르는 중)', '__Q.shown("#scr-battle") && __HWATU__.game.pan.phase === "play"'], gostop: ['고·스톱', '__Q.shown("#ov-gostop")'], lotto: ['출전 고르기', '__Q.shown("#ov-choice")'], shop: ['굿당', '__Q.shown("#scr-shop")'] };
      const cont = async (p) => { if (!(await p.eval('__Q.shown("#btn-continue")'))) return false; await p.eval('document.querySelector("#btn-continue").click(); 1'); return true; };
      const start = (n) => ({ query: 'mute=1', art: false, store: metaWith({ save: JSON.stringify(sceneSave(n).save) }) });
      const jobs = [];
      for (const [n, [ko, open]] of Object.entries(OPEN)) jobs.push(() => withPage(ctx, start(n), async (p) => {
        await cont(p); if (!(await p.until(open))) return ctx.check(`이어하기: ${ko}`, false, '화면이 열리지 않는다'); await p.until('!__HWATU__.busy'); const a = await p.eval('__HWATU__.game.serialize()');
        await p.reload(); if (!(await cont(p))) return ctx.check(`이어하기: ${ko}`, false, '새로고침 뒤 이어하기 단추가 없다'); const ok = await p.until(open); await p.until('!__HWATU__.busy'); const b = await p.eval('__HWATU__.game.serialize()');
        const d = await p.eval(`(${DIFF})(${JSON.stringify(a)}, ${JSON.stringify(b)})`); ctx.check(`이어하기: ${ko}`, ok && !d.length, ok ? d : '같은 화면으로 돌아오지 않는다');
      }));
      // 사용자의 저장과 분리. 냥으로 거래했던 구버전과 복전 버전의 구매·새로고침을 각각 검증한다.
      for(const modern of [false,true]) jobs.push(async () => {
        const old = structuredClone(sceneSave('shop').save), currency=modern?'복전':'냥';
        old.talismans=old.talismans.slice(0,2); // 구매 버튼을 눌렀을 때 교체 절차를 열지 않도록
        if(!modern)delete old.bok;
        const k = old.shop.items.findIndex((x) => x.kind === 'talisman' && x.id!=='iou' && !x.sold && !x.free && x.price > 0 && x.price < (modern?old.bok:old.nyang));
        if (k < 0 || !old.talismans.length) return ctx.check('옛 굿당 저장 표본', false, '판매 중인 부적과 보유 부적이 필요하다');
        const item = old.shop.items[k];
        if(modern)old.bok=item.price+2;
        if(!modern){item.price=item.base=500;old.nyang=Math.max(old.nyang,1000000);}
        old.credit = 3700;
        old.talismans[0].owed = true;
        item.credit = item.owed = true;
        await withPage(ctx, { query: 'mute=1', store: metaWith({ save: JSON.stringify(old) }) }, async (p) => {
          const enter = async () => (await cont(p)) && p.until('__Q.shown("#scr-shop") && !__HWATU__.busy');
          if (!(await enter())) return ctx.check('옛 굿당 이어하기', false, '굿당이 열리지 않는다');
          const read = () => p.call(() => {
            const g = __HWATU__.game;
            return { money: g.nyang, bok:g.bok, ids: g.talismans.map((x) => x.id), paid: g.paidN,
              dirty: 'credit' in g || [...g.shop.items, ...g.talismans].some((x) => 'credit' in x || 'owed' in x),
              label: document.querySelector('#scr-shop').innerText.includes('외상') };
          });
          const before = await read(), ids = old.talismans.map((x) => x.id);
          const clean = (s, owned, money, paid) => !s.dirty && !s.label && s.money === money && s.paid === paid && JSON.stringify(s.ids) === JSON.stringify(owned);
          ctx.check(currency+' 저장 복구 후 보유액과 부적 보존', before.bok===old.bok && clean(before, ids, old.nyang, old.paidN), JSON.stringify(before));
          await p.call((i) => { document.querySelectorAll('#shop-grid .item')[i].click(); return 1; }, k);
          if (!(await p.until(`__HWATU__.game.shop.items[${k}].sold`, 4500))) return ctx.check(currency+' 진열품 구매', false, '구매되지 않았다');
          const after = await read(), expected = modern?old.nyang:old.nyang-item.price, tail=modern?old.bok-item.price:undefined;
          ids.push(item.id);
          ctx.check(currency+' 진열품은 표시 가격 한 번만 결제', after.bok===tail&&clean(after, ids, expected, old.paidN + 1), JSON.stringify(after));
          await p.reload();
          if (!(await enter())) return ctx.check(currency+' 구매 뒤 이어하기', false, '새로고침 후 굿당이 열리지 않는다');
          const reload = await read();
          ctx.check(currency+' 새로고침 뒤 중복 차감 없음', reload.bok===tail&&clean(reload, ids, expected, old.paidN + 1), JSON.stringify(reload));
        });
      });
      // 연출 도중: act 를 누르고 바로 새로고침. 엔진이 이미 낸 결과가 저장돼 있어야 한다
      const mid = (n, ko, ready, act, delay = 120) => jobs.push(() => withPage(ctx, start(n), async (p) => {
        await cont(p); await p.until(ready); await p.until('!__HWATU__.busy'); await sleep(150); const before = await p.eval('__HWATU__.game.serialize()'); await p.eval(`(async () => { ${act} })(); 1`); await sleep(delay);
        const during = await p.eval('({ busy: __HWATU__.busy, over: !!__HWATU__.game.over, s: __HWATU__.game.serialize(), merit: __HWATU__.meta.merit })'); await p.reload();
        const after = await p.eval(`(() => { const m = JSON.parse(localStorage.getItem('${META}') || '{}'); return { save: m.save || null, merit: m.merit || 0, runs: (m.stats || {}).runs || 0 }; })()`);
        if (during.over) { ctx.check(`연출 도중 새로고침: ${ko} — 죽음을 무를 수 없다`, !after.save, after.save ? '죽기 전으로 이어진다' : ''); ctx.check(`연출 도중 새로고침: ${ko} — 끝난 런의 공덕과 기록이 남는다`, after.runs > 0, '끝난 런이 정산되지 않고 사라진다(공덕·기록·시주함 0)'); return; }
        if (!after.save) return ctx.check(`연출 도중 새로고침: ${ko}`, false, '저장본이 사라졌다'); const d = await p.eval(`(${DIFF})(${JSON.stringify(during.s)}, ${JSON.stringify(after.save)})`); const undone = !(await p.eval(`(${DIFF})(${JSON.stringify(before)}, ${JSON.stringify(after.save)})`)).length;
        await cont(p); const live = await p.until('!__HWATU__.busy && (__Q.shown("#scr-battle") || __Q.shown("#scr-shop"))'); ctx.check(`연출 도중 새로고침: ${ko}`, !undone && !d.length && live, undone ? '누르기 전으로 되돌아간다(결과를 무를 수 있다)' : d.length ? d : live ? (during.busy ? '' : '연출이 이미 끝난 뒤였다') : '이어하기가 멈췄다');
      }));
      mid('storm', '패를 낸 직후', '__Q.shown("#scr-battle")', `__HWATU__.play(${sceneSave('storm').play.uid})`); mid('gostop', '고를 외친 직후', '__Q.shown("#ov-gostop")', `document.querySelector('#btn-go').click()`); mid('gostop', '스톱 정산 중', '__Q.shown("#ov-gostop")', `document.querySelector('#btn-stop').click()`, 900); mid('lotto', '로또가 도는 중', '__Q.shown("#ov-choice")', `document.querySelector('#btn-sell').click()`, 700);
      mid('shop', '굿당에서 산 직후', '__Q.shown("#scr-shop")', `const g = __HWATU__.game, l = g.shop.items, i = l.indexOf(l.filter((x) => x.kind === 'special').sort((a, b) => a.price - b.price)[0]); document.querySelectorAll('#shop-grid .item')[i].click(); if(!l[i].sold)throw Error('요괴패 구매 실패')`, 400); mid('shop', '다음 판에 들어간 직후', '__Q.shown("#scr-shop")', `document.querySelector('#btn-shop-next').click()`, 250); if (fs.existsSync(path.join(ROOT, 'tools/scenes/death.json'))) mid('death', '독박으로 죽는 순간', '__Q.shown("#scr-battle")', `__HWATU__.play(${sceneSave('death').play.uid})`);
      mid('lotto', '출전을 고른 직후', '__Q.shown("#ov-choice")', `document.querySelector('#btn-fight').click()`, 200);
      await lanes(jobs, 4, (f) => f().catch((e) => ctx.check('저장 왕복', false, e.message)));
    },
  },

  // 키보드: 마우스 없이 타이틀에서 정산까지, 그리고 다시 타이틀로
  keys: {
    ko: '키보드', limit: 150,
    async run(ctx) {
      /** 파산 창에서 방향키(안 되면 탭)로 들어가는 단추까지 가서 엔터. 이름은 "그래도 들어간다" 이거나, 길이 아주 없으면 "여기서 접는다" 다 */
      const leave = async (p, hit) => { for (let k = 0; k < 24; k++) { if (await p.eval('!!document.activeElement?.matches("#dlg-broke .dlg-row .btn-red")')) { await hit('Enter'); return p.until('!document.querySelector("#dlg-broke[open]")', 1500); } await hit(k < 12 ? ['Down', 'Right'][k % 2] : 'Tab'); await sleep(30); } return false; };
      /** 자릿세가 모자라면 되묻고, 넉넉하면 바로 들어가는가. 자릿세와 결말은 엔진 값과 견준다 */
      const broke = () => withPage(ctx, { query: 'mute=1', fast: 3, store: metaWith() }, async (p) => {
        const hit = (k) => p.key(...{ N: ['KeyN', 'n', 'n', 78], Esc: ['Escape', 'Escape', null, 27], Enter: ['Enter', 'Enter', '\r', 13], Tab: ['Tab', 'Tab', null, 9], Down: ['ArrowDown', 'ArrowDown', null, 40], Right: ['ArrowRight', 'ArrowRight', null, 39] }[k]); const bad = []; const OPEN = 'document.querySelector("#dlg-broke[open]")';
        /** 굿당 장면에서 가진 냥을 정해진 자릿세(rentBase) + d 로 맞춘다. rentFor 는 가진 냥을 따라가므로 쓰지 않는다. 셈을 바꾸는 복돼지와 삼신 실타래는 뗀다 */
        const at = async (d) => { await p.eval('window.__S = window.__HWATU__.scene("shop")'); await p.until('__Q.shown("#scr-shop") && !__HWATU__.busy', 6000); await sleep(900); /* 굿당은 열리고 0.8초 동안 자판을 일부러 듣지 않는다(shop.js openedAt) */ return p.eval(`(async () => { const g = __HWATU__.game; g.talismans = g.talismans.filter((t) => !['piggy', 'thread'].includes(t.id)); g.nyang = g.rentBase(g.nextRound) + (${d}); (await import('/src/ui/shop.js')).renderShop(); return g.handNo; })()`); };
        for (const [ko, d] of [['1냥 모자랄 때', -1], ['한 푼도 없을 때', '-g.rentBase(g.nextRound)']]) { await at(d); await hit('N'); if (!(await p.until(OPEN, 1500))) { bad.push(`${ko} N 을 눌러도 파산 창이 뜨지 않는다`); continue; }
          const r = await p.eval('__HWATU__.game.round'); await hit('Esc'); if (!(await p.until('!' + OPEN, 1500))) bad.push(`${ko} 파산 창이 ESC 로 닫히지 않는다`); await sleep(120); if (!(await p.eval(`__Q.shown("#scr-shop") && __HWATU__.game.round === ${r} && !__HWATU__.game.over`))) bad.push(`${ko} ESC 로 닫았는데 굿당에 남지 않는다`); }
        await hit('N'); if (!(await p.until(OPEN, 1500))) bad.push('닫은 뒤 다시 N 을 누르면 파산 창이 뜨지 않는다'); else if (!(await leave(p, hit))) bad.push('키보드로 "그래도 들어간다"를 고를 수 없다'); else if (!(await p.until('__HWATU__.game.over && !__HWATU__.game.over.win && __Q.shown("#scr-result")', 9000))) bad.push('그래도 들어갔는데 파산 정산이 나오지 않는다');
        { await at(0); await p.eval('(async () => { const g = __HWATU__.game; g.nyang = 0; g.talismans.length = 0; for (const x of g.shop.items) x.sold = true; g.shop.jar = null; (await import("/src/ui/shop.js")).renderShop(); })()'); await hit('N'); if (!(await p.until(OPEN, 1500))) bad.push('길이 아주 없을 때 N 을 눌러도 파산 창이 뜨지 않는다'); else { const say = await p.eval('[...document.querySelectorAll("#dlg-broke .dlg-row .btn")].map((b) => b.textContent).join(" / ")'); if (!(await leave(p, hit))) bad.push(`길이 아주 없을 때 키보드로 나갈 수 없다 (단추: ${say})`); else if (!(await p.until('__HWATU__.game.over && !__HWATU__.game.over.win && __Q.shown("#scr-result")', 9000))) bad.push(`길이 아주 없을 때 "${say}" 를 골라도 파산 정산이 나오지 않는다`); ctx.note('막다른 파산 창의 단추', say); } }
        for (const [ko, d] of [['자릿세와 꼭 같을 때', 0], ['넉넉할 때', 50000]]) { const r = await at(d); await hit('N'); if (!(await p.until(`${OPEN} || __HWATU__.game.handNo > ${r}`, 3000))) bad.push(`${ko} N 을 눌러도 들어가지 않는다`); else if (await p.eval('!!' + OPEN)) bad.push(`${ko}도 파산 창이 뜬다`); }
        ctx.check('파산 창: 모자라면 뜨고 넉넉하면 안 뜬다', !bad.length, bad);
      });
      const side = broke().catch((e) => ctx.check('파산 창: 모자라면 뜨고 넉넉하면 안 뜬다', false, e.message));
      await withPage(ctx, { query: 'mute=1', fast: 3, store: { [META]: JSON.stringify({ settings: { speed: 5 } }) } }, async (p) => {
        const K = { Enter: ['Enter', 'Enter', '\r', 13], Space: ['Space', ' ', ' ', 32], Tab: ['Tab', 'Tab', null, 9], Esc: ['Escape', 'Escape', null, 27], Down: ['ArrowDown', 'ArrowDown', null, 40], Up: ['ArrowUp', 'ArrowUp', null, 38], Right: ['ArrowRight', 'ArrowRight', null, 39], Left: ['ArrowLeft', 'ArrowLeft', null, 37], N: ['KeyN', 'n', 'n', 78], G: ['KeyG', 'g', 'g', 71], S: ['KeyS', 's', 's', 83], One: ['Digit1', '1', '1', 49], Q: ['KeyQ', 'q', 'q', 81], E: ['KeyE', 'e', 'e', 69] }; const used = {}; const hit = (k) => { used[k] = (used[k] || 0) + 1; return p.key(...K[k]); };
        const at = () => p.eval('(() => { const e = document.activeElement; return e ? "#" + e.id + "." + e.className : ""; })()'); const problems = [];
        /** 탭을 눌러 그 단추까지 간다 */
        const reach = async (sel, max = 90) => { for (let i = 0; i < max; i++) { if (await p.eval(`(() => { const e = document.activeElement; return !!e && e.matches(${JSON.stringify(sel)}); })()`)) return i; await hit('Tab'); } problems.push(`탭으로 ${sel} 에 닿지 못한다 (지금 ${await at()})`); return -1; };
        /** 고른 단추의 모습을, 다음 단추로 옮긴 뒤의 모습과 견준다 */
        const look = () => p.eval(`(async () => { __Q.lite(false); await __Q.wait(300); const e = window.__ring; const r = ['', '::before', '::after'].map((q) => { const c = getComputedStyle(e, q || null); return [c.outlineStyle, c.outlineWidth, c.boxShadow, c.filter, c.transform, c.backgroundImage, c.borderColor, c.content].join('|'); }).join('/'); __Q.lite(true); return r; })()`);
        const ring = async (what, next) => { await p.eval('window.__ring = document.activeElement; 1'); const on = await look(); await hit(next); for (const k of ['Right', 'Left']) if (await p.eval('document.activeElement === window.__ring')) await hit(k); const off = await look(); if (on === off) problems.push(`${what}: 지금 어디를 고르고 있는지 표시가 없다`); };
        if ((await reach('#btn-start')) >= 0) { await ring('타이틀에서 탭으로 옮길 때', 'Tab'); await hit('Down'); await ring('타이틀에서 방향키로 옮길 때', 'Down'); // 단추가 뽑을 시드를 적당한 길이로 끝나는 것으로 맞춰 둔다. 누르는 것은 키보드다
          const plan = await p.eval('(async () => { const r = await __Q.plan("7", { go: 0, lo: 25, hi: 45, buy: false }); localStorage.clear(); return r; })()'); await p.reload(); await reach('#btn-start'); await p.eval(`(() => { const r = Math.random, W = __HWATU__, g = W.game; Math.random = () => (W.game !== g ? (Math.random = r)() : ${plan.seed} / 1e9 + 1e-12); })()`); await hit('Enter'); } let last = '', lastT = Date.now(), end = null, shops = 0, plays = 0, bought = 0, backs = 0, inShop = 0; const t = Date.now();
        while (Date.now() - t < 125000 * slow) {
          const s = await p.eval(`(() => { const W = __HWATU__, S = __Q.shown, g = W.game; return { ...W.state(), handNo:g?.handNo, bomb:S("#dlg-bomb[open]"), hand: g && g.pan ? g.pan.hand.length : 0, go: g && g.pan ? g.pan.go : 0, can: g && g.pan ? g.canStop() : 0, tut: S('#tut'), dlg: !!document.querySelector('dialog[open]'), ch: S('#ov-choice'), gs: S('#ov-gostop'), cnt: S('#ov-count'), lot: S('#btn-lotto-ok'), pe: S('#btn-panend-ok'), jar: S('#jar'), gd: S('#guardian'), prac: S('#practice-back .btn.on'), broke: !!document.querySelector('#dlg-broke[open]'), lk: document.querySelector('#link-num b')?.textContent || '' }; })()`); const key = JSON.stringify([s.lk /* 긴 연쇄는 고리 수가 늘면 나아가는 것이다 */, s.screen, s.phase, s.round, s.hand, s.go, s.tut, s.dlg, s.pe, s.cnt, s.gs, s.nyang, s.jar, s.gd]); if (key !== last) { last = key; lastT = Date.now(); } else if (Date.now() - lastT > 7000 * slow) { await p.shot('keys_stuck'); problems.push(`여기서 키보드로 더 나아가지 못한다: ${s.screen}/${s.phase}${s.busy ? ' (연출 중)' : ''}${s.lk ? ` ${s.lk}에서` : ''}${s.tut ? ' 길잡이' : ''}${s.dlg ? ' 대화 상자' : ''}${s.jar ? ' 단지' : ''}${s.gd ? ' 몸주신' : ''}`); break; }
          if (s.screen === 'scr-result') { end = s; break; }
          if(s.bomb){await sleep(380);await hit('Enter');await sleep(180);continue;}
          if (s.tut || s.gd || s.jar) { await hit('Enter'); await sleep(60); continue; } // 단지: 재촉 → 고르기, 꽉 찼으면 팔고 받기까지 엔터로 된다
          if (s.screen === 'scr-shop' && inShop !== s.handNo) { inShop = s.handNo; await sleep(900); continue; } // 굿당은 열리고 0.8초 동안 자판을 듣지 않는다
          if (s.screen === 'scr-shop') { if (s.broke) { if (!(await leave(p, hit))) { await p.shot('keys_broke'); problems.push('파산 창에서 키보드로 "그래도 들어간다"를 고를 수 없다'); break; } await sleep(150); continue; } if (s.busy) { await sleep(40); continue; } if (s.dlg) { await hit('Esc'); await sleep(60); continue; } if (!shops++ || !bought) { // 방향키로 살 수 있는 물건까지 가서 엔터
              const sold = () => p.eval('__HWATU__.game.shop.items.filter((x) => x.sold).length'); const i = await p.eval('(() => { const g = __HWATU__.game; return g.shop.items.findIndex((x, i) => __Q.want(g, i, x)); })()');
              if (i >= 0) { const n = await sold(); let on = false; for (let k = 0; k < 14 && !on; k++) { on = await p.eval(`document.querySelectorAll('#shop-grid .item')[${i}].classList.contains('sel') || document.querySelectorAll('#shop-grid .item')[${i}].contains(document.activeElement)`); if (!on) await hit(await p.eval(`(() => { const a = document.querySelector('#scr-shop .sel'), b = document.querySelectorAll('#shop-grid .item')[${i}]; if (!a) return 'Right'; const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(), dx = q.x + q.width / 2 - r.x - r.width / 2, dy = q.y + q.height / 2 - r.y - r.height / 2; return Math.abs(dy) > q.height / 2 ? (dy > 0 ? 'Down' : 'Up') : dx > 0 ? 'Right' : 'Left'; })()`)); await sleep(30); } if (!on) problems.push('굿당에서 방향키로 물건에 닿지 못한다'); else { await hit('Enter'); await sleep(250); if ((await sold()) > n) bought++; else problems.push('굿당에서 엔터로 물건을 살 수 없다'); } } }
            await hit('N'); await sleep(150); continue; }
          if (s.prac) { backs++; await hit('Enter'); if (!(await p.until('!document.querySelector("#practice-back")', 3000))) { problems.push('연습판을 물러 주는 창이 엔터로 닫히지 않는다'); break; } continue; } // 첫 판을 지면 한 번 뜬다
          if (s.ch) await hit('Enter'); else if (s.lot || s.pe) await hit('Enter'); else if (s.cnt) { await hit('Space'); await sleep(120); }
          else if (s.gs && !s.busy) await hit(s.can ? 'S' : 'G');
          else if (s.phase === 'play' && !s.busy) { plays++; if (plays === 2) { const closed = await p.eval('__Q.dlgClosed'); let up = false; for (let k = 0; k < 3 && !up; k++) { await p.until('!__HWATU__.busy', 4000); await hit('Esc'); up = await p.until('document.querySelector("dialog[open]")', 700); } /* 연출 중의 ESC 는 원래 듣지 않는다 */ if (!up) problems.push((await p.eval('__Q.dlgClosed')) > closed ? '판에서 ESC 를 누르면 설정이 열리자마자 닫힌다(같은 키가 창까지 닫는다)' : '판에서 ESC 로 설정이 열리지 않는다'); else { await hit('Esc'); if (!(await p.until('!document.querySelector("dialog[open]")', 1200))) { problems.push('설정이 ESC 로 닫히지 않는다'); await p.eval('for (const d of document.querySelectorAll("dialog[open]")) d.close(); 1'); } } } await hit(plays % 3 === 1 ? 'One' : 'Space'); }
          await sleep(35);
        }
        ctx.check('키보드만으로 타이틀 → 정산', !!end, end ? `${end.round}라운드 · 패 ${plays}번 · 굿당 ${shops}번 · 산 것 ${bought}개${backs ? ' · 첫 판을 져서 물렀다' : ''}` : problems.at(-1) || `시간 초과. 막히지는 않았다: ${inShop + 1}라운드쯤 · 패 ${plays}번 · 굿당 ${shops}번${backs ? ' · 첫 판을 져서 물렀다' : ''}`); if (end) ctx.note('여정', `${end.round}라운드 · 패 ${plays}번 · 굿당 ${shops}번 · 산 것 ${bought}개${backs ? ' · 첫 판을 져서 물렀다' : ''} · ${Math.round(sec(t))}초`); if (end) { const home = () => p.eval('__Q.shown("#scr-title")'); await hit('Enter'); for (let i = 0; i < 6 && !(await home()); i++) { await sleep(700); if ((await reach('#btn-to-title')) < 0) break; await hit('Enter'); await sleep(200); } if (!(await home())) { problems.push(`정산에서 엔터로 타이틀에 돌아가지 못한다 (고른 단추 ${await at()})`); await p.shot('keys_stuck'); } } ctx.check('키보드 불편', !problems.length, [...new Set(problems)]); ctx.note('누른 키', Object.entries(used).map(([k, n]) => `${k} ${n}`).join(' · '));
      });
      await side;
    },
  },

  // 누르기 격자: 단추를 칸으로 나눠 진짜 마우스 입력으로 누른다. 죽은 자리, 겹치거나 빠진 올림 소리, 손만 올려도 다시 그려지는 단추를 찾는다 (tools/click-grid.mjs)
  grid: {
    ko: '누르기', limit: 80,
    async run(ctx) {
      const bad = {}; let cells = 0, btns = 0; const t = Date.now();
      await withPage(ctx, { store: metaWith({ stakeMax: 5, stats: { runs: 9, wins: 3 }, vault: 5000 }), lite: false }, async (p) => {
        const io = { ev: (x) => p.eval(x), sleep, mouse: async (type, x, y, b = 'none') => { if (type === 'mouseMoved') await p.eval(`__Q.hand = [${x}, ${y}]; 1`); await p.send('Input.dispatchMouseEvent', { type, x, y, button: b, buttons: type === 'mousePressed' ? 1 : 0, clickCount: b === 'left' ? 1 : 0 }); } };
        const one = async (where, sel, cols, rows, nth = 0) => { const r = await grid(io, sel, { nth, cols, rows, settle: 35 }); cells += r.n; btns++; const add = (k, v) => (bad[k] ||= []).push(`[${where}] ${sel}${nth ? `[${nth}]` : ''} ${v}`); if (r.missing) add('누를 단추가 있다', '단추가 없다'); else if (r.covered > r.n) { const by = await p.eval(`(() => { const n = document.querySelectorAll(${JSON.stringify(sel)})[${nth}], r = n?.getBoundingClientRect(), l = new Set(); if (r) for (const x of [.15, .5, .85]) for (const y of [.25, .75]) { const t = document.elementFromPoint(r.x + r.width * x, r.y + r.height * y); if (t && !n.contains(t)) l.add((t.closest('[id]')?.id || '') + '.' + (t.className?.baseVal ?? t.className)); } return [...l].join(', ') || '지금은 비켜났다'; })()`); add('누를 단추가 있다', `${cols * rows}칸 가운데 ${r.covered}칸을 다른 것이 덮었다 (#${by})`); await p.shot('grid_' + where.replace(/[^\w가-힣]+/g, '_') + nth); } const n = `${r.n}칸 가운데`; if (r.dead.length) add('죽은 자리 없음', `${n} ${r.dead.length}칸 (가로,세로 ${r.dead.slice(0, 8).join(' ')})`); if (r.loud.length) add('올림 소리 한 번', `${n} ${r.loud.length}칸에서 겹침`); if (r.quiet.length) add('올림 소리 한 번', `${n} ${r.quiet.length}칸에서 없음`); if (r.redraw.length) add('손만 올려서는 다시 그리지 않는다', `${n} ${r.redraw.length}칸`); };
        /** 지금 보이는 단추를 모두 누른다. big 은 촘촘히 */
        const all = async (where, sel, big = '') => { const l = await p.eval(`[...document.querySelectorAll(${JSON.stringify(sel)})].map((e, i) => [i, __Q.shown(e) && !e.disabled, ${big ? `e.matches(${JSON.stringify(big)})` : 'false'}]).filter((x) => x[1])`); if (!l.length) (bad['누를 단추가 있다'] ||= []).push(`[${where}] ${sel} 가 하나도 안 보인다`); for (const [i, , b] of l) await one(where, sel, b ? 7 : 3, b ? 3 : 2, i); };
        const open = async (where, expr, until, ms = 15000) => { await p.eval('window.__HWATU__.scene("title")'); /* 앞 장면의 창이 남지 않게 타이틀을 거친다 */ await p.eval(`(async () => { ${expr} })()`); if (!(await p.until(until, ms))) { (bad['누를 단추가 있다'] ||= []).push(`[${where}] 화면이 뜨지 않는다`); return false; } await sleep(500); return true; };
        if (await open('타이틀', '__HWATU__.scene("title")', '__Q.shown("#btn-start")')) await all('타이틀', '#title-dock .btn', '#btn-start');
        if (await open('고·스톱', '__HWATU__.scene("gostop")', '__Q.shown("#btn-stop") && !__HWATU__.busy')) await all('고·스톱', '#btn-go, #btn-stop', '#btn-go, #btn-stop');
        if (await open('광팔이', `const s = await (await fetch('/tools/scenes/lotto.json')).json(); __HWATU__.resume(s.save)`, '__Q.shown("#ov-choice") && !__HWATU__.busy')) await all('광팔이', '#ov-choice .btn', '#btn-fight');
        if (await open('판 끝', '__HWATU__.scene("settle9")', '__Q.shown("#btn-panend-ok")', 40000)) await all('판 끝', '#btn-panend-ok', '#btn-panend-ok');
        for (const [n, ko] of [['victory', '승리'], ['defeat', '패배']]) if (await open(ko, `__HWATU__.scene('${n}'); await __Q.wait(300); (await import('/src/ui/result.js')).skipResult()`, '__Q.shown("#btn-again")')) { await sleep(700); await all(ko, '#scr-result .btn', '#btn-again'); }
        for (const [k, c] of SHOP_CASES.entries()) { await p.eval(openShopCase(c)); await one('굿당 ' + c.name, '#btn-shop-next', k ? 5 : 7, 3); if (k) continue; await one('굿당', '#shop-next-info', 4, 2); await one('굿당', '#btn-reroll', 4, 2); for (let i = 0; i < 6; i++) await one('굿당 물건', '#shop-grid .item', 2, 4, i); }
      });
      for (const k of ['누를 단추가 있다', '죽은 자리 없음', '올림 소리 한 번', '손만 올려서는 다시 그리지 않는다']) ctx.check(k, !bad[k], bad[k] || ''); ctx.note('누른 것', `단추 ${btns}개 · ${cells}칸 · ${Math.round(sec(t))}초`);
    },
  },

  // 새 룰: 백귀마다 적힌 점수, 위험 표시, 질 확률, 할머니의 도움이 화면에 맞게 나오는가. 판은 엔진으로 미리 찾아 이어하기로 연다
  rules: {
    ko: '새 룰', limit: 100,
    async run(ctx) {
      const { Game, botPickCard, botShop } = await import(pathToFileURL(path.join(ROOT, 'src/engine.js'))), scores = [], marks = [], odds = [], helps = [], late = []; let cells = 0, asks = 0, weak = 0;
      // 백귀가 먼저 나기 바로 앞의 판들. 봇이 두던 그대로라 이 화면에서 한 수 두면 진다
      const last = [], lim = Date.now() + 40000; for (let s = 0; last.length < 6 && Date.now() < lim; s++) { const g = new Game({ seed: `표시-${s}` }); let pans = 0; while (!g.over && pans++ < 4 && last.length < 6) { g.startRound(); if (g.over) break; if (g.pan.phase === 'choice') g.chooseFight(); let q = 0; while (!g.over && g.pan.phase !== 'ended' && q++ < 80) { const was = g.serialize(), calling = g.pan.phase === 'gostop', ev = calling ? (g.pan.go < 3 || !g.canStop() ? g.go() : g.stop()) : g.playCard(botPickCard(g).uid), e = ev.find((x) => x.t === 'ghostStop'); if (e && last.filter((x) => x.calling === calling).length < 3) last.push({ save: was, i: e.ghost, name: e.name, calling, how: `표시-${s} ${g.round}라운드` }); } if (!g.over && g.shop) botShop(g); } await sleep(0); }
      const resume = async (p, save) => { await p.eval('__HWATU__.scene("title")'); await p.call((s) => { const W = window.__HWATU__; W.meta.tutorialDone = true; window.__HOLD__ = true; W.resume(s); return 1; }, save); if (!(await p.until('__Q.shown("#scr-battle") && !__HWATU__.busy', 15000))) throw new Error('판이 서지 않는다'); await p.eval('window.__HOLD__ = false; 1'); };
      /** 산 백귀마다 쪽지를 띄워 적힌 점수를 읽고, 먹은 패로 센 점수와 견준다 */
      const readScores = () => p0.call(async (win) => {
        const { showGhostTip } = await import('/src/battle/view.js'), g = window.__HWATU__.game, bad = []; let n = 0; for (const x of g.ghosts) { if (x.state !== 'alive') continue; showGhostTip(x.i); const t = document.querySelector('#ghost-tip').innerText.replace(/\s+/g, ' '), pts = window.__R.ghostPoints(x, g.pan.per), need = g.ghostNeed(x); n++;
          const m = /점수 ?(\d+) ?\/ ?스톱 ?(\d+)점/.exec(t) || /(\d+) ?\/ ?(\d+)점/.exec(t), l = /(\d+)점 ?남음/.exec(t); if (m ? +m[1] !== pts || +m[2] !== need : l ? +l[1] !== need - pts : /다 참/.test(t) ? pts < need : !/쉰다/.test(t)) bad.push(`${x.name}: 쪽지 “${(m || l || [t.slice(0, 40)])[0]}” · 먹은 패로는 ${pts}/${need}점`); if (need < win) bad.push(`${x.name}: ${need}점에 난다`); }
        for (const e of document.querySelectorAll('#threat .rv')) { const x = g.ghosts[+e.dataset.i], l = /(\d+)점\s*남음/.exec(e.innerText), pts = window.__R.ghostPoints(x, g.pan.per); if (l && +l[1] !== g.ghostNeed(x) - pts) bad.push(`${x.name}: 앞선 셋 칸 “${l[0]}” · 먹은 패로는 ${pts}점`); }
        document.querySelector('#ghost-tip').hidden = true; return { n, bad }; }, 7);
      /** 산 백귀 모두의 표시를 엔진의 확률과 맞대 본다. 붉은 d2 = 문턱 위 전부 · 주황 d1 = 단계 1 가운데 급한 순으로 DG_FEW 명까지 · 옅은 선 dw = 단계 1 의 나머지 · 그 아래는 표시 없음 */
      const readMarks = () => p0.call(async () => {
        const g = window.__HWATU__.game, R = window.__R, cells = [...document.querySelectorAll('.ghost-grid .gcell')], L = new Map(g.dangers().map((d) => [d.i, d])), lv = (i) => R.markLevel(L.get(i), R.mark), alive = g.ghosts.filter((x) => x.state === 'alive').map((x) => x.i), KO = { d2: '붉음', d1: '주황', dw: '옅은 선' };
        const has = (i) => ['d2', 'd1', 'dw'].filter((k) => cells[i].classList.contains(k)), one = alive.filter((i) => lv(i) === 1), few = R.mark && R.mark.few != null ? R.mark.few : Infinity, over = (x, y) => (L.get(x).p1 || 0) - (L.get(y).p1 || 0) || (L.get(x).p2 || 0) - (L.get(y).p2 || 0), pc = (i) => `${((L.get(i)?.p1 || 0) * 100).toFixed(1)}%·${((L.get(i)?.p2 || 0) * 100).toFixed(1)}%`;
        const diff = () => { const bad = [], say = (i, w) => bad.push(`${g.ghosts[i].name}(${pc(i)}): 화면 ${has(i).map((k) => KO[k]).join('+') || '표시 없음'} · ${w}이어야 한다`);
          for (const i of alive) { const k = has(i), n = lv(i); if (n === 2 ? k.join() !== 'd2' : n === 1 ? k.length !== 1 || k[0] === 'd2' : k.length) say(i, n === 2 ? '붉음' : n === 1 ? '주황이나 옅은 선 하나' : '표시 없음'); }
          const on = one.filter((i) => has(i).includes('d1')), off = one.filter((i) => !on.includes(i)); if (on.length !== Math.min(few, one.length)) bad.push(`주황 ${on.length}명 · 단계 1이 ${one.length}명이면 ${Math.min(few, one.length)}명이어야 한다`);
          for (const y of off) { const x = on.find((i) => over(i, y) < 0); if (x != null) { bad.push(`옅은 선 ${g.ghosts[y].name}(${pc(y)})이 주황 ${g.ghosts[x].name}(${pc(x)})보다 급하다`); break; } } return bad; };
        const t = performance.now(); await window.__Q.until(() => !diff().length, 6000); const ms = Math.round(performance.now() - t); await window.__Q.wait(350); const bad = diff();
        // 이름표만 붙고 눈에 안 보이면 표시가 아니다: 옅은 선의 테두리 색은 표시 없는 산 칸의 어느 색과도 달라야 한다
        const col = (i) => getComputedStyle(cells[i]).borderTopColor, plain = new Set(alive.filter((i) => !has(i).length).map(col)), dw = alive.filter((i) => has(i).includes('dw')), same = dw.filter((i) => plain.has(col(i))); if (same.length) bad.push(`옅은 선이 표시 없는 칸과 같은 색이다: ${same.map((i) => g.ghosts[i].name).slice(0, 4).join('·')}`);
        return { bad, ids: alive.filter((i) => has(i).length), n: [2, 1].map((k) => alive.filter((i) => lv(i) === k).length), dw: dw.length, ms }; });
      let p0; await withPage(ctx, { query: 'mute=1', store: metaWith({ stats: { runs: 9, wins: 3 }, seen: { danger: 1, debtor: 1 } }) }, async (p) => {
        p0 = p; for (const n of ['normal', 'rival', 'gostop', 'ghostgo', 'reask', 'outsider']) { let s; try { s = sceneSave(n); } catch { continue; } await resume(p, JSON.stringify(s.save)); await sleep(300); const r = await readScores(); cells += r.n; scores.push(...r.bad.map((x) => `${n} · ${x}`)); const m = await readMarks(); late.push(m.ms); weak += m.dw; marks.push(...m.bad.slice(0, 4).map((x) => `${n} · ${x}`)); }
        for (const x of last) {
          await resume(p, x.save); if (x.calling && !(await p.until('__Q.shown("#ov-gostop")', 12000))) { marks.push(`${x.how}: 고·스톱 창이 뜨지 않는다`); continue; } const m = await readMarks(); late.push(m.ms);
          if (!m.ids.includes(x.i)) { marks.push(`${x.how}: 다음 차례에 날 ${x.name}에게 아무 표시가 없다`); await p.shot(`rules_mark${marks.length}`); } weak += m.dw; marks.push(...m.bad.slice(0, 4).map((y) => `${x.how}: ${y}`));
          if (x.calling) { asks++; const o = await p.eval(`(() => { const r = __HWATU__.game.goPreview().risk, t = document.querySelector('#gostop-risk .first').innerText.replace(/\\s+/g, ' '), m = /질 확률 ?(\\d+)%/.exec(t); return { t, said: m ? +m[1] : null, ask: r.ask * 100 }; })()`); if (o.said == null || Math.abs(o.said - Math.max(1, Math.min(99, o.ask))) > 0.51) odds.push(`${x.how}: 화면 “${o.t}” · 엔진 ${o.ask.toFixed(1)}%`); }
        }
      });
      // 할머니의 도움: 제패 수만 다른 저장으로 새 런을 연다
      for (const [wins, want] of [[0, true], [2, true], [3, false], [7, false]]) await withPage(ctx, { store: metaWith({ stats: { runs: 9, wins } }), fast: 6 }, async (p) => {
        await p.eval('__HWATU__.start(); 1'); const ok = await p.until('__HWATU__.game && __HWATU__.game.pan && __Q.shown("#scr-battle") && (__HWATU__.game.pan.phase === "choice" || !__HWATU__.busy)', 20000); await p.eval('__Q.shown("#btn-fight") && document.querySelector("#btn-fight").click(); 1'); await p.until('!__HWATU__.busy', 15000); await sleep(400);
        const r = await p.eval('({ help: !!__HWATU__.game.help, lent: __HWATU__.game.pan.hand.filter((c) => c.lent).length, badge: __Q.shown("#lend-badge") })'); if (!ok) helps.push(`제패 ${wins}번: 판이 서지 않는다`); else if (r.help !== want || (r.lent > 0) !== want) helps.push(`제패 ${wins}번: 할머니의 패가 ${r.lent ? '나왔다' : '안 나왔다'} (${want ? '나와야' : '안 나와야'} 한다)`); else if (r.badge !== want) helps.push(`제패 ${wins}번: 할머니 도움 표시가 ${r.badge ? '떠 있다' : '없다'}`);
      });
      // 첫 손님이 둘째 차례에 나서 고를 부르면, 건네는 장면은 고의 연출 끝에 온다
      { let save = null; for (let i = 0; i < 1500 && !save; i++) { const g = new Game({ seed: `늦은${i}`, wins: 0, runs: 0, novice: true, rookie: true, guardian: 'halmi' }); g.startRound(); if (g.pan.phase === 'choice') g.chooseFight(); let q = 0; while (!g.over && g.pan.lend && g.pan.phase === 'play' && q++ < 9) g.playCard(botPickCard(g).uid); if (g.pan.phase === 'gostop' && g.pan.lend && Game.load(g.serialize()).go().some((e) => e.t === 'helpLend' && e.late)) save = g.serialize(); }
        if (!save) helps.push('고를 부른 뒤에 패를 건네는 판을 찾지 못했다'); else await withPage(ctx, { query: 'mute=1', store: metaWith({ stats: { runs: 0, wins: 0 } }) }, async (p) => {
          await p.eval('__HWATU__.scene("title")'); await p.call((x) => { window.__HOLD__ = false; __HWATU__.resume(x); return 1; }, save); if (!(await p.until('__Q.shown("#ov-gostop") && !__HWATU__.busy', 15000))) { helps.push('고 뒤 건넴: 고·스톱 창이 뜨지 않는다'); return; } await sleep(900); await p.shot('rules_go1'); await p.eval('document.querySelector("#btn-go").click(); 1');
          if (!(await p.until('document.querySelector("#lend .ld-card.on")', 15000))) helps.push('고를 부른 뒤 할머니가 패를 건네는 장면이 없다'); else { await sleep(500); const over = await p.eval('["#ov-gostop", "#ov-count"].filter((q) => __Q.shown(q))'); if (over.length) helps.push(`건네는 장면이 ${over.join()} 창과 겹친다`); await p.shot('rules_go2'); }
          if (!(await p.until('!__HWATU__.busy && !document.querySelector("#lend")', 15000))) helps.push('고 뒤 건넴: 연출이 끝나지 않는다'); await sleep(500); await p.shot('rules_go3');
          const r = await p.eval('(() => { const g = __HWATU__.game, l = g.pan.hand.filter((c) => c.lent), n = l[0] && document.querySelector(`#hand .card[data-uid="${l[0].uid}"]`); return { n: l.length, go: g.pan.go, phase: g.pan.phase, turn: g.pan.turn, vis: !!n && getComputedStyle(n).visibility === "visible" && __Q.shown(n), badge: __Q.shown("#lend-badge") }; })()'); if (r.n !== 1 || r.go !== 1 || r.phase !== 'play' || r.turn !== 2 || !r.vis || !r.badge) helps.push(`고 뒤 건넴이 어긋났다: ${JSON.stringify(r)}`); helps.push(...(await p.eval('__Q.numbers()')).map((x) => `고 뒤 건넴 · ${x}`)); }); }
      // 넷째 판: 돕던 런에서도 표시가 남아 있으면 안 된다
      { let save = null; for (let s = 0; s < 60 && !save; s++) { const g = new Game({ seed: `넷째-${s}`, wins: 0, runs: 1 }); while (!g.over && g.round < 4) { g.startRound(); if (g.over) break; if (g.pan.phase === 'choice') g.chooseFight(); if (g.round === 4) { save = g.serialize(); break; } let q = 0; while (!g.over && g.pan.phase !== 'ended' && q++ < 80) g.pan.phase === 'play' ? g.playCard(botPickCard(g).uid) : g.canStop() ? g.stop() : g.go(); if (!g.over && g.shop) botShop(g); } }
        if (!save) helps.push('넷째 판까지 가는 런을 찾지 못했다'); else await withPage(ctx, { store: metaWith({ stats: { runs: 1, wins: 0 } }), fast: 6 }, async (p) => { await resume(p, save); await sleep(400); if (await p.eval('__Q.shown("#lend-badge") || __HWATU__.game.pan.hand.some((c) => c.lent)')) helps.push('넷째 판에도 할머니의 도움이 남아 있다'); }); }
      ctx.check('적힌 백귀 점수 = 먹은 패로 센 점수', cells > 0 && !scores.length, cells ? scores : '볼 장면이 없다'); ctx.check('백귀에게 진 판마다 그 백귀에게 표시가 먼저 있었고, 붉음·주황·옅은 선이 모두 엔진의 확률과 맞다', last.length >= 4 && !marks.length && !(MARK && MARK.few != null && !weak), [...(last.length < 4 ? [`진 판을 ${last.length}개밖에 찾지 못했다`] : []), ...(MARK && MARK.few != null && !weak ? ['옅은 선이 켜진 판을 한 번도 보지 못했다'] : []), ...marks]); ctx.check('고·스톱 창의 질 확률 = 엔진의 값', asks > 0 && !odds.length, asks ? odds : '물음 창을 본 적이 없다'); ctx.check('할머니의 도움은 첫 세 판에만, 세 번 제패하기 전에만', !helps.length, helps);
      ctx.note('본 것', `백귀 ${cells}명의 쪽지 · 지기 바로 앞의 판 ${last.length}개 · 본 옅은 선 ${weak}개 · 표시가 다 맞기까지 가장 길게 ${late.length ? Math.max(...late) : '-'}ms`);
    },
  },

  // 산 사람의 여정: 저장이 빈 브라우저에서 첫 문을 두드리고, 할머니의 도움을 받고, 첫 보너스패를 사서 쓰고, 세 번 제패해 졸업하기까지.
  // 누르는 것은 모두 진짜 마우스 입력이다. 멀리 가는 곳은 엔진으로 미리 친 저장을 이어하기로 연다
  journey: {
    ko: '산 사람의 여정', limit: 150,
    async run(ctx) {
      const url = (f) => pathToFileURL(path.join(ROOT, f)), { Game, botPickCard, botShop } = await import(url('src/engine.js')), { HELP, BONUS } = await import(url('src/data/bonus.js')), LENT = HELP.map((x) => x.id);
      const dust = new Set(), bad = {}, fail = (k, v) => { (bad[k] ||= []).push(v); }, need = (k, ok, v) => { if (!ok) fail(k, typeof v === 'function' ? v() : v); return !!ok; };
      const K = { first: '첫 문에서 첫 판까지', lend: '할머니가 1·2·3판에 빌려주고 4판에 떠난다', keep: '새로고침해도 이어진다', leak: '빌린 패가 모은 수·도감·가게에 섞이지 않는다', bonus: '첫 보너스패를 사서 둘째 런에서 쓴다', grad: '세 번 제패하면 졸업 장면이 한 번만 나온다', solo: '졸업한 뒤에는 도움이 없다', clean: '판을 엎고 새 런을 열면 지난 판의 보너스패가 남지 않는다' };
      // ── 저장 만들기
      const drive = function* (seed, o, goMax) { const g = new Game({ seed, ...o }); while (!g.over) { g.startRound(); if (g.over) break; if (g.pan.phase === 'choice') g.chooseFight(); let q = 0, was = null; while (!g.over && g.pan.phase !== 'ended' && q++ < 90) { was = g.serialize(); if (g.pan.phase === 'play') g.playCard(botPickCard(g).uid); else !g.canStop() || (g.stopPreview().bankrupt < g.aliveCount && g.pan.go < goMax && g.pan.hand.length > 1) ? g.go() : g.stop(); } yield { g, was }; if (g.over) return; if (!g.shop) continue; botShop(g); } };
      /** 화면의 손(onward)과 똑같이 쳐서 정말 지는 저장인가 */
      const lost = (save) => { const g = Game.load(save); let q = 0; while (!g.over && g.pan.phase !== 'ended' && q++ < 60) { if (g.pan.phase === 'play') g.playCard(botPickCard(g).uid); else g.canStop() ? g.stop() : g.go(); } return !!g.over && !g.over.win; };
      const NEW = { wins: 0, runs: 0, novice: true, rookie: true, guardian: 'halmi' }, shops = {}; let loss = null, win = null; const secs = (n) => { const t = Date.now() + n * 1000; return () => Date.now() < t; }, OWN = BONUS.slice(0, 10).map((x) => x.id); /* 두 번 제패한 사람은 보너스패를 모아 두었다. 한 장도 없이는 거의 이기지 못한다 */ const inTime = secs(15), winTime = secs(35);
      for (let s = 0; s < 200 && inTime() && !(shops[3] && loss); s++) { const l = {}; for (const { g, was } of drive(`여정${s}`, NEW, 2)) { if (g.over) { if (!g.over.win && was && !loss && lost(was)) loss = was; } else if (g.shop) { const o = Game.load(g.serialize()); botShop(o); if (g.handNo < 4 && o.nyang >= o.rentFor(o.nextRound, o.nyang)) l[g.handNo] = o.serialize(); if (g.handNo >= 3 && loss) break; } } if (l[1] && l[2] && l[3] && !shops[3]) Object.assign(shops, l); await sleep(0); }
      for (let s = 0; s < 400 && winTime() && !win; s++) { for (const { g, was } of drive(`졸업${s}`, { wins: 2, runs: 9, guardian: 'halmi', bonus: OWN }, 1)) if (g.over && g.over.win) win = was; await sleep(0); }
      if (!shops[3] || !loss || !win) throw new Error(`여정에 쓸 판을 찾지 못했다 (굿당 ${Object.keys(shops).length} · 진 판 ${!!loss} · 이긴 판 ${!!win})`);
      // ── 손
      const hand = (p) => {
        const at = async (x, y) => { await p.eval(`__Q.hand = [${x}, ${y}]; 1`); const send = (type, b) => p.send('Input.dispatchMouseEvent', { type, x, y, button: b ? 'left' : 'none', buttons: type === 'mousePressed' ? 1 : 0, clickCount: b ? 1 : 0 }); await send('mouseMoved'); await sleep(40); await send('mousePressed', 1); await sleep(25); await send('mouseReleased', 1); };
        /** 그 요소가 정말로 맨 위에 있는 점을 찾아 누른다. 다른 것이 덮고 있으면 비킬 때까지 기다리고, 끝내 못 누르면 무엇이 덮었는지 말한다 */
        const tap = async (sel, ms = 8000) => { const t = Date.now(); let r, was = null; for (;;) { r = await p.call((s) => { const n = [...document.querySelectorAll(s)].find((e) => __Q.shown(e) && !e.disabled); if (!n) return { why: '보이지 않는다' }; const b = n.getBoundingClientRect(); let by = ''; for (const fy of [0.5, 0.75, 0.25, 0.92, 0.08]) for (const fx of [0.5, 0.25, 0.75, 0.1, 0.9]) { const x = Math.round(b.x + b.width * fx), y = Math.round(b.y + b.height * fy), e = document.elementFromPoint(x, y); if (e && (e === n || n.contains(e))) return { x, y, at: Math.round(b.x) + ',' + Math.round(b.y) }; if (e) by ||= `#${e.closest('[id]')?.id} .${e.className?.baseVal ?? e.className}`; } return { why: `${by || '화면 밖'} 이 덮고 있다` }; }, sel); if (r.x != null && r.at === was) break; /* 창이 열리며 움직이는 동안 누르면 누른 자리와 뗀 자리가 갈린다. 멈춘 것만 누른다 */ was = r.at; if (r.x != null && Date.now() - t < 1500) { await sleep(50); continue; } if (r.x != null) break; if (Date.now() - t > ms * slow) throw new Error(`${sel} 을 누를 수 없다: ${r.why}`); await sleep(60); } await at(r.x, r.y); };
        const card = async (uid) => { await tap(`#hand .card[data-uid="${uid}"]`); await sleep(120); if (await p.eval('__Q.shown("#floor .card.pair") && !__HWATU__.busy')) { await sleep(350); if (await p.eval(`__HWATU__.game.pan.hand.some((c) => c.uid === ${uid}) && __Q.shown("#floor .card.pair")`)) await tap('#floor .card.pair'); } };
        const idle = async (ms = 30000) => { if (!(await p.until('__HWATU__.game && !__HWATU__.busy && !document.querySelector("#lend")', ms))) throw new Error('연출이 끝나지 않는다'); };
        /** 끝 화면이나 굿당까지 보이는 단추를 눌러 간다 */
        const onward = async (to, ms = 45000) => { const t = Date.now(); for (;;) { const s = await p.eval(`(() => { const W = __HWATU__, S = __Q.shown; if (${to}) return 'done'; for (const q of ['#practice-back .btn', '#btn-lotto-ok', '#btn-panend-ok']) if (S(q)) return q; if (W.busy || !W.game?.pan) return ''; const k = W.game.pan.phase; return k === 'choice' && S('#btn-fight') ? '#btn-fight' : k === 'gostop' && S('#btn-stop') ? (W.game.canStop() ? '#btn-stop' : '#btn-go') : k === 'play' ? 'play' : ''; })()`); if (s === 'done') return; if (Date.now() - t > ms * slow) throw new Error(`여기서 더 나아가지 못한다: ${to}`); if (s === 'play') { await card(await p.eval('import("/src/engine.js").then((m) => m.botPickCard(__HWATU__.game).uid)')); await sleep(200); } else if (s) await tap(s).catch(() => {}); await sleep(80); } };
        return { at, tap, card, idle, onward };
      };
      /** 할머니의 장면이 뜰 때마다 적어 둔다. 새로고침하면 다시 건다 */
      const spy = (p) => p.eval(`(() => { if (window.__J) return 1; window.__J = []; window.__On = 0; window.__T = []; for (const k of ['pointerdown', 'pointerup', 'click']) window.addEventListener(k, (e) => { const n = e.target; const b = n.closest && n.closest('.btn'); __T.push(k + ' ' + Math.round(performance.now()) + 'ms ' + (n.id ? '#' + n.id : n.className || n.tagName) + (b ? ' (단추 ' + b.id + ')' : '')); __T.splice(0, __T.length - 6); }, true); new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.id === 'lend') { let told = false; new MutationObserver(() => { if (!told && (n.querySelector('.ld-card.on') || n.classList.contains('second'))) { told = true; __On++; } }).observe(n, { subtree: true, attributes: true, attributeFilter: ['class'] }); __J.push((n.classList.contains('ld-leave') ? '떠남 ' : '빌려줌 ') + n.innerText.replace(/\\s+/g, ' ').slice(0, 60)); } }).observe(document.querySelector('#stage'), { childList: true }); return 1; })()`);
      const look = (p) => p.call((ids) => { const g = __HWATU__.game, h = g?.pan?.hand || []; return { round: g?.handNo, phase: g?.pan?.phase, turn: g?.pan?.turn, nyang: g?.nyang, hand: h.map((c) => c.uid), floor: (g?.pan?.floor || []).map((c) => c.uid), lent: h.filter((c) => c.lent).map((c) => c.id), own: h.filter((c) => c.own && !c.lent).map((c) => c.id), drawn: ids.filter((id) => document.querySelector(`#hand .card[data-uid="${h.find((c) => c.id === id)?.uid}"]`)), badge: __Q.shown('#lend-badge') ? document.querySelector('#lend-badge').innerText.replace(/\s+/g, ' ') : '', deck: g?.bonusDeck || [], help: !!g?.help, J: (window.__J || []).slice() }; }, LENT);
      const leak = async (p, where) => { const l = await p.call((ids) => { const { save, ...m } = JSON.parse(localStorage.getItem('hwatu100_meta_v1') || '{}'), dust = ids.filter((id) => m.seen?.cards?.[id]); if (m.seen) m.seen = { ...m.seen, cards: 0 }; const t = JSON.stringify(m); return { dust, ids: ids.filter((id) => t.includes(`"${id}"`)), used: ids.filter((id) => (__HWATU__.game?.pan?.bonusUsed || []).concat(__HWATU__.game?.bonusDeck || []).includes(id)) }; }, LENT); for (const id of l.dust) dust.add(id); /* 먹어 본 화투를 적는 seen.cards 는 도감이 진짜 화투만 골라 세므로 남아도 숫자가 바뀌지 않는다 */ need(K.leak, !l.ids.length, `${where}: 기록에 ${l.ids.join('·')} 이 남았다`); need(K.leak, !l.used.length, `${where}: 내 더미에 ${l.used.join('·')} 이 들어갔다`); };
      /** 새로고침하고 이어하기를 눌러, 두고 온 판과 같은지 본다 */
      const again = async (p, h, where, knock) => { const a = await look(p); await p.reload(); await spy(p); if (knock) { await p.until('document.querySelector("#door.wait")'); await h.tap('#door'); await p.until('!document.querySelector("#door")'); } if (!need(K.keep, await p.until('__Q.shown("#btn-continue")'), `${where}: 이어하기 단추가 없다`)) return; await h.tap('#btn-continue'); await h.idle(); await sleep(250); const b = await look(p); for (const k of ['round', 'phase', 'turn', 'nyang', 'hand', 'floor', 'lent', 'badge']) need(K.keep, JSON.stringify(a[k]) === JSON.stringify(b[k]), () => `${where}: ${k} 이 달라졌다 (${JSON.stringify(a[k])} → ${JSON.stringify(b[k])})`); need(K.keep, !b.J.length, () => `${where}: 이어하자 할머니의 장면이 또 나왔다 (${b.J[0]})`); };
      /** 멀리 건너뛴다: 저장만 바꿔 놓고, 손님이 하듯 새로고침한 뒤 이어하기를 누른다 */
      const jump = async (p, h, save) => { await p.call((s) => { __HWATU__.meta.save = s; const k = 'hwatu100_meta_v1', m = JSON.parse(localStorage.getItem(k)); m.save = s; localStorage.setItem(k, JSON.stringify(m)); return 1; }, save); await p.reload(); await spy(p); await h.tap('#btn-continue'); };
      /** 조각 하나가 막혀도 나머지는 돈다 */
      const part = async (k, o, fn) => { const t = Date.now(); await withPage(ctx, { fast: 5, ...o }, async (p) => { const h = hand(p); try { await spy(p); await fn(p, h); } catch (e) { const st = await p.eval(`(() => { const g = __HWATU__.game, S = __Q.shown, m = document.elementFromPoint(640, 360); return '화면 ' + ([...document.querySelectorAll('.screen, [id^="scr-"]')].filter((n) => S(n)).map((n) => '#' + n.id).join(' ') || '없음') + ' · 뜬 창 ' + (['#guardian', '#bonus-mix', '#lend', '.rs-open', '#bonus-shop', 'dialog[open]', '#ov-gostop', '#ov-count'].filter((q) => S(q)).join(' ') || '없음') + ' · 가운데 ' + (m ? (m.closest('[id]')?.id || '') + '.' + (m.className?.baseVal ?? m.className) : '없음') + ' · ' + (g?.pan ? g.round + '라운드 ' + g.pan.turn + '턴 ' + g.pan.phase + (g.over ? ' 끝남' : '') + ' 빌린 패 ' + g.pan.hand.filter((c) => c.lent).length : '판 없음') + ' · 연출 ' + (__HWATU__.busy ? '도는 중' : '멈춤') + ' · 건넨 장면 ' + (window.__On || 0) + '/' + (window.__J || []).length + ' · 마지막 누름 ' + ((window.__T || []).slice(-3).join(' → ') || '없음'); })()`).catch((x) => '상태를 읽지 못했다: ' + x.message); fail(k, e.message + ' [' + st + ']'); await p.shot(`journey_막힘_${Object.values(K).indexOf(k)}`).catch(() => {}); } }); ctx.data[k] = +sec(t).toFixed(1); };
      /** 새 런에 섞인 패를 보여 주는 화면. 저절로 닫히지 않으니 손님처럼 한 번 누른다. 모은 패가 없는 런에는 뜨지 않는다 */
      const mix = async (p, h, shot) => {
        if (!(await p.until('document.querySelector("#bonus-mix, #lend") || (__HWATU__.game?.pan && !__HWATU__.game.over && __Q.shown("#scr-battle") && !__Q.shown("#guardian"))', 25000))) throw new Error('몸주신을 고른 뒤 새 런이 시작되지 않는다');
        const has = await p.eval('!!document.querySelector("#bonus-mix")'), own = await p.eval('(__HWATU__.game?.bonusDeck || []).length + (__HWATU__.game?.lead ? 1 : 0)'); need(K.bonus, has === own > 0, `섞인 패 ${own}장인 런에 섞인 패 화면이 ${has ? '떴다' : '없다'}`); if (!has) return;
        if (shot) { await sleep(500); await p.shot(shot); await sleep(2500); need(K.bonus, await p.eval('!!document.querySelector("#bonus-mix") && !__HWATU__.game.pan'), '섞인 패 화면이 누르지 않았는데 닫혔다'); }
        await h.tap('#bonus-mix'); if (!(await p.until('!document.querySelector("#bonus-mix")', 3000))) throw new Error('섞인 패 화면을 눌러도 닫히지 않는다');
      };
      /* 두고 온 판이 있으면 첫 누름은 되묻기만 한다. 다섯 배 빠른 탭에서는 되묻기가 0.8초 만에 풀려, 붐비면 두 번째 누름이 늦는다. 되묻기가 새로 떴을 때만 다시 누른다 */
      const enter = async (p, h, shot) => { await p.eval('(() => { if (window.__Arm != null) return 1; window.__Arm = 0; const b = document.querySelector("#btn-start"); let was = b.classList.contains("armed"); new MutationObserver(() => { const on = b.classList.contains("armed"); if (on && !was) __Arm++; was = on; }).observe(b, { attributes: true, attributeFilter: ["class"] }); return 1; })()'); for (let i = 0; i < 5; i++) { const n = await p.eval('window.__Arm'); await h.tap('#btn-start'); await sleep(150); if ((await p.eval('window.__Arm')) === n) break; } if (await p.eval('__HWATU__.meta.stats.runs > 0')) { await p.until('__Q.shown("#gd-go")'); await sleep(200); await h.tap('#gd-go'); await mix(p, h, shot); } };

      const jobs = []; // 조각마다 제 브라우저 컨텍스트를 쓰므로 --tabs 3 이면 함께 돈다
      // ① 첫 손님: 문 → 타이틀 → 길잡이 → 첫 빌려준 패 → 첫 판의 끝
      jobs.push(() => part(K.first, { query: 'mute=1&door=1' }, async (p, h) => {
        need(K.first, await p.eval('!localStorage.getItem("hwatu100_meta_v1") || !JSON.parse(localStorage.getItem("hwatu100_meta_v1")).stats.runs'), '저장이 비어 있지 않다');
        if (!(await p.until('document.querySelector("#door.wait")'))) throw new Error('첫 문이 열릴 채비를 하지 않는다'); await p.shot('journey_01_door'); await h.tap('#door'); if (!(await p.until('!document.querySelector("#door") && __Q.shown("#scr-title")'))) throw new Error('문을 두드려도 타이틀이 나오지 않는다'); await sleep(700); await p.shot('journey_02_title');
        need(K.first, await p.eval('!__Q.shown("#btn-bonus") && !__Q.shown("#btn-continue")'), '첫 손님에게 보너스패 가게나 이어하기가 보인다'); await h.tap('#btn-start');
        await p.until('__HWATU__.game?.pan?.phase === "play"', 15000); await h.idle(); let a = await look(p);
        need(K.lend, !a.lent.length && !a.J.length, '첫 판을 시작하자마자 할머니가 패를 건넸다. 셋째 차례여야 한다'); need(K.first, !a.deck.length && !a.own.length, `첫 런에 내 보너스패가 있다 (${a.deck.concat(a.own).join('·')})`);
        const seen = []; let used = false, kept = false, early = false, given = 0, n = 0; const t = Date.now();
        /** 셋째 차례가 열릴 때 건네는 장면을 지켜본다 */
        const gift = async () => { if (!(await p.eval('(window.__J || []).length > 0'))) return false; given = Date.now(); if (await p.eval('!!document.querySelector("#lend .ld-card.on")')) await p.shot('journey_03_lend1'); await h.idle(); await sleep(250); const g = await look(p); need(K.lend, g.turn === 2, `첫 판의 빌린 패가 ${g.turn + 1}번째 차례에 왔다 (셋째여야 한다)`); need(K.lend, g.lent.join() === LENT[0] && g.drawn.length === 1, `1판의 빌린 패가 ${g.lent.join('·') || '없다'} · 그려진 것 ${g.drawn.length}장`); need(K.lend, !!g.badge, '1판에 할머니 도움 표시가 없다'); need(K.lend, g.J.length === 1, `1판에 할머니의 장면이 ${g.J.length}번 나왔다`); await p.shot('journey_03_held'); given = Date.now(); /* 가르침을 기다리는 시간은 여기서부터 잰다 */ return true; };
        while (Date.now() - t < 60000 * slow) { if (!given && (await gift())) continue; const s = await p.eval(`(() => { const W = __HWATU__, S = __Q.shown; if (S('#scr-shop') || S('#scr-result')) return { end: 1 }; if (S('#tut')) { const o = document.querySelector('.tut-hole'), r = o?.getBoundingClientRect(); return { tut: document.querySelector('#tut-text').innerText, ok: S('#btn-tut-ok'), x: r && Math.round(r.x + r.width / 2), y: r && Math.round(r.y + r.height * .7) }; } if(S('#dlg-bomb[open]')) return {pick:S('#dlg-bomb .bm-pick')?'.bm-pick':S('#dlg-bomb [data-pick="bomb"]')?'[data-pick="bomb"]':'.bm-foot [data-no]'}; return { waitWrap:W.game?.pan?.hand.some(c=>['h_bojagi','h_buchae','h_binyeo'].includes(c.id)) && !W.game.bojagiTargets().length, busy: W.busy, phase: W.game?.pan?.phase, lent: W.game?.pan?.hand.find((c) => c.lent)?.uid }; })()`);
          if (s.end) break;
          if(s.pick){await sleep(350);if(s.pick==='.bm-pick')await p.shot('journey_04_bomb');await h.tap('#dlg-bomb '+s.pick);await sleep(240);continue;}
          if (!s.tut && !s.busy && s.phase === 'play' && !early && !given && n === 1) { early = true; await again(p, h, '건네기 전', true); continue; }
          if (!s.tut && !s.waitWrap && !kept && given && s.lent != null && !s.busy && Date.now() - given > 5000) { kept = true; await p.shot('journey_04_before'); await again(p, h, '첫 판 도중', true); await p.shot('journey_04_after'); await leak(p, '첫 판 도중'); continue; } /* 가르침이 안 떠도 쥔 채 새로고침은 본다 */
          if (s.tut) { /* 빌린 패를 아직 쥔 채, 길잡이가 그 패를 비추는 동안 새로고침한다 */ if (!kept && /빌려준 (?:패|보자기)/.test(s.tut) && !(await p.eval('__HWATU__.busy'))) { kept = true; seen.push(s.tut); await sleep(300); await p.shot('journey_04_before'); await again(p, h, '첫 판 도중', true); await p.shot('journey_04_after'); await leak(p, '첫 판 도중'); continue; } if (!seen.includes(s.tut)) { seen.push(s.tut); if (seen.length <= 3) await p.shot(`journey_04_tut${seen.length}`); } if (s.ok) await h.tap('#btn-tut-ok').catch(() => {}); else { if (/빌려준 (?:패|보자기)/.test(s.tut)) used = true; await h.at(s.x, s.y); } await sleep(160); continue; }
          if (!s.busy && !s.waitWrap && s.phase === 'play' && given && !kept && s.lent != null) { await sleep(100); continue; }
          if (!s.busy && s.phase === 'play') { /* 첫 패를 내기 전에는 첫 가르침이 뜰 때까지 기다린다. 도구가 더 빨리 내면 말풍선이 뜨자마자 닫힌다 */ if (!n && !seen.length && (await p.until('__Q.shown("#tut")', 3000))) continue; const u = kept && !s.waitWrap && s.lent != null ? s.lent : await p.eval('import("/src/engine.js").then((m) => { const g = __HWATU__.game, c = m.botPickCard(g); return (c.lent ? g.pan.hand.find((x) => !x.bonus) || c : c).uid; })'); if (u === s.lent) used = true; await h.card(u).catch(() => {}); n++; await sleep(150); continue; }
          for (const q of ['#practice-back .btn.on', '#btn-lotto-ok', '#btn-panend-ok', '#btn-fight', ...(kept && used ? [] : ['#btn-go']) /* 빌린 패를 쓰기도 전에 나는 판이 열에 하나 있다. 그때는 고를 부르고 더 친다 */, '#btn-stop:not(.off)', '#btn-go']) if (await p.eval(`__Q.shown(${JSON.stringify(q)}) && !document.querySelector(${JSON.stringify(q)}).disabled`)) { await h.tap(q, 1500).catch(() => {}); break; } await sleep(120); }
        const e = await p.eval('({ shop: __Q.shown("#scr-shop"), res: __Q.shown("#scr-result") })'); need(K.first, e.shop || e.res, '첫 판을 끝까지 치지 못했다'); need(K.first, seen.some((x) => /같은 달/.test(x)), '길잡이의 첫 가르침(같은 달끼리 짝)이 나오지 않았다'); need(K.lend, !!given, '첫 판에 할머니가 패를 건네는 장면이 없다'); need(K.first, seen.some((x) => /빌려준 (?:패|보자기)/.test(x)), '길잡이가 빌려준 패 쓰는 법을 가르치지 않았다'); need(K.keep, kept, '첫 판 도중에 새로고침할 틈이 없었다'); need(K.lend, used, '첫 판에서 빌린 패를 써 보지 못했다'); await sleep(500); await p.shot('journey_05_end1'); await leak(p, '첫 판이 끝난 뒤'); ctx.note('길잡이가 한 말', seen.length + '마디');
      }));

      // ② 2·3·4판: 굿당에서 다음 판으로 넘어가며 빌리고, 넷째 판에 할머니가 떠난다 → ③ 첫 런의 끝 → 가게 → 둘째 런
      jobs.push(() => part(K.lend, { query: 'mute=1', store: metaWith({ stats: { runs: 0, wins: 0 }, save: shops[1] }) }, async (p, h) => {
        let laidSave = null; for (const r of [2, 3, 4]) {
          if (r > 2) await jump(p, h, shops[r - 1]); else await h.tap('#btn-continue'); if (!(await p.until('__Q.shown("#scr-shop")'))) throw new Error(`${r - 1}판 뒤의 굿당이 열리지 않는다`); await sleep(300); await h.tap('#btn-shop-next');
          await sleep(150); await p.eval('__Q.leaveBroke()'); const ok = await p.until('window.__On > 0', 25000); /* 짧은 장면은 1초도 안 되어 느린 PC에서는 밖에서 보면 놓친다 */ if (need(K.lend, ok, `${r}판에 할머니가 ${r < 4 ? '패를 건네는' : '떠나는'} 장면이 없다`)) { if (r === 4) await sleep(200); await p.shot(`journey_${r + 4 < 10 ? '0' : ''}${r + 4}_${r < 4 ? 'lend' + r : 'leave'}`); }
          await h.idle(); const a = await look(p); need(K.lend, a.round === r, `${r}판이어야 하는데 ${a.round}판이다`); need(K.lend, a.lent.join() === ((r < 4 && LENT[r - 1]) || ''), `${r}판의 빌린 패가 ${a.lent.join('·') || '없다'}`); need(K.lend, !!a.badge === r < 4, `${r}판에 할머니 도움 표시가 ${a.badge ? '남아 있다' : '없다'}`); need(K.lend, a.J.length === 1, `${r}판에 할머니의 장면이 ${a.J.length}번 나왔다`);
          if (r === 2 && a.phase === 'choice') { await h.tap('#btn-fight'); await h.idle(); }
          if (r === 2) { const uid = await p.eval('__HWATU__.game.pan.hand.find((c) => c.lent)?.uid'); if (uid != null) { const n0 = a.turn; await h.card(uid); await h.idle(); laidSave = await p.eval('__HWATU__.game.pan.laid?.length ? __HWATU__.game.serialize() : null'); const b = await look(p); need(K.lend, !b.lent.length && !b.drawn.length && (b.phase !== 'play' || b.turn === n0), `빌린 패를 냈는데 손에 남았거나 차례가 넘어갔다 (${b.lent.join()} · ${n0}→${b.turn}턴)`); } }
          if (r !== 3) await again(p, h, `${r}판`); await leak(p, `${r}판`); }
        // 첫 런이 진다
        await jump(p, h, loss); await h.onward('S("#scr-result")'); await sleep(1500); if (await p.eval('!__Q.shown("#btn-result-bonus")')) await p.eval('import("/src/ui/result.js").then((m) => { m.skipResult(); return 1; })'); await sleep(500); await p.shot('journey_09_result'); /* 새 몸주신 알림은 결과가 다 나오고 0.9초 뒤에 화면을 덮는다. 사람처럼 읽고 닫는다 */ await p.until('__Q.shown(".rs-open")', 2500); for (let i = 0; i < 12 && await p.eval('__Q.shown(".rs-open")'); i++) { await sleep(300); await h.at(640, 360); await sleep(200); }
        need(K.bonus, await p.eval('__HWATU__.meta.stats.runs === 1'), '첫 런이 끝났는데 런 수가 1이 아니다'); await leak(p, '첫 런의 끝'); await h.tap('#btn-result-bonus'); if (!(await p.until('document.querySelector("#dlg-bonus[open]") && document.querySelectorAll("#bs-shelf .bs-slot").length')))
          throw new Error('보너스패 가게가 열리지 않는다. 마지막 누름: ' + await p.eval('(window.__T || []).join(" → ")')); await sleep(1200); await p.shot('journey_10_shop'); const v0 = await p.call((ids) => ({ vault: __HWATU__.meta.vault, slots: [...document.querySelectorAll('#bs-shelf .bs-slot')].map((x) => x.dataset.id), sold: document.querySelectorAll('#bs-shelf .sold').length, got: document.querySelector('#bs-count').innerText.replace(/\s+/g, ' '), mini: document.querySelectorAll('#bs-minis .bcard').length }), LENT);
        need(K.leak, !v0.slots.some((x) => LENT.includes(x)) && !v0.sold && !v0.mini && new RegExp(`패 ?0 ?/ ?${BONUS.length}$`).test(v0.got), `가게에 처음 왔는데 ${v0.got} · 산 것 ${v0.sold} · 모은 줄 ${v0.mini} · 진열 ${v0.slots.join('·')}`);
        const id = await p.call((lead) => [...document.querySelectorAll('#bs-shelf .bs-slot:not(.poor):not(.sold)')].map((x) => x.dataset.id).find((x) => !lead.includes(x)), BONUS.filter((x) => x.first).map((x) => x.id)); /* 길잡이패는 더미에 섞이지 않으니 보통 패를 산다 */ if (!id) throw new Error('첫 보너스패를 살 수 없다. 첫 장은 있는 만큼만 받아야 한다'); await h.tap(`#bs-shelf .bs-slot[data-id="${id}"] .bs-buy`); if (!(await p.until('__Q.shown("#bs-open .btn")', 12000))) throw new Error('산 패가 드러나지 않는다'); await sleep(600); await p.shot('journey_11_bought'); await h.tap('#bs-open .btn'); await sleep(900);
        await p.reload(); await spy(p); const v1 = await p.eval('({ own: Object.keys(__HWATU__.meta.bonus?.own || {}), vault: __HWATU__.meta.vault })'); need(K.keep, v1.own.join() === id, `사고 나서 새로고침하니 모은 패가 ${v1.own.join('·') || '없다'} (${id})`); need(K.bonus, v1.vault <= v0.vault && v1.vault >= 0, `시주함이 ${v0.vault} → ${v1.vault}`);
        await h.tap('#btn-codex'); await p.until('document.querySelector("#dlg-codex[open]")'); await sleep(200); await p.eval('[...document.querySelectorAll("#dlg-codex button")].find((b) => /^보너스패/.test(b.textContent.trim()))?.setAttribute("data-qa", "bonus")'); await h.tap('#dlg-codex [data-qa="bonus"]'); await sleep(400); await p.shot('journey_12_codex');
        const cx = await p.eval('[...document.querySelectorAll("#dlg-codex button")].find((b) => /^보너스패/.test(b.textContent.trim()))?.querySelector("b").textContent.trim() + " · " + /할머니의 (보자기|부채|금비녀)/.test(document.querySelector("#dlg-codex").innerText)'); need(K.leak, cx === `1 / ${BONUS.length} · false`, `도감의 보너스패 칸이 “${cx}” (1 / ${BONUS.length} 이고 할머니의 패가 없어야 한다)`); await h.tap('#dlg-codex [data-close], #dlg-codex .x');
        // 둘째 런
        await enter(p, h, 'journey_13_mix'); await h.idle(40000); const g2 = await look(p); need(K.bonus, g2.deck.join() === id, `둘째 런의 더미가 ${g2.deck.join('·') || '비었다'} (산 것은 ${id})`); need(K.lend, g2.help && g2.lent.join() === LENT[0], `둘째 런의 첫 판에 빌린 패가 ${g2.lent.join('·') || '없다'}`);
        const far = await p.call(async (want) => { const { Game, botPickCard, botShop } = await import('/src/engine.js'), s0 = __HWATU__.game.serialize(), t = performance.now(); for (let k = 0; k < 30 && performance.now() - t < 9000; k++) { const g = Game.load(s0); let q = 0; while (!g.over && q++ < 300) { const P = g.pan; if (!P || P.phase === 'ended') { if (g.shop) botShop(g); g.startRound(); continue; } if (P.phase === 'choice') { g.chooseFight(); continue; } if (P.phase === 'gostop') { g.canStop() ? g.stop() : g.go(); continue; } const c = P.hand.find((x) => x.id === want); if (c) return { save: g.serialize(), uid: c.uid, how: '손', round: g.round }; const l = P.hand.filter((x) => !x.bonus), m = k && l.length ? l[(k + q) % l.length] : botPickCard(g), was = g.serialize(); g.playCard(m.uid); if ((g.pan.bonusUsed || []).includes(want) && !g.over) return { save: was, uid: m.uid, how: '뒤집기', round: g.round }; } } return null; }, id);
        if (!far) throw new Error(`둘째 런에서 산 패 ${id} 가 끝까지 나오지 않는다`); await jump(p, h, far.save); await h.idle(); await sleep(400); await p.shot('journey_14_mine'); const w0 = await look(p); if (far.how === '손') need(K.bonus, await p.eval(`!!document.querySelector('#hand .card[data-uid="${far.uid}"]')`), '산 패가 손에 있는데 화면에 없다'); await h.card(far.uid); await sleep(500); await p.shot('journey_15_used'); await p.until('!__HWATU__.busy', 20000);
        need(K.bonus, await p.eval(`(__HWATU__.game.pan.bonusUsed || []).concat(__HWATU__.game.pan.cap.pi.map((c) => c.id)).includes(${JSON.stringify(id)})`) /* 더미가 비면 쓴 패가 다시 섞여 목록에서 빠진다. 낸 패는 피 칸에 남는다 */, `산 패 ${id} 를 냈는데 쓰이지 않았다`); if (far.how === '손') { const w1 = await look(p); need(K.bonus, w1.phase !== 'play' || w1.turn === w0.turn, `내 보너스패를 냈는데 차례가 넘어갔다 (${w0.turn} → ${w1.turn})`); } ctx.note('산 보너스패', `${BONUS.find((x) => x.id === id)?.name} · ${far.round}판에서 ${far.how}에 나왔다`);
        // 보너스패를 깔아 둔 차례에 판을 엎고 곧바로 새 런을 연다. 할머니가 첫 패를 건네는 동안 바닥과 피 칸을 본다
        if (need(K.clean, !!laidSave, '보너스패를 깔아 둔 차례를 만들지 못했다')) { await jump(p, h, laidSave); await h.idle(); await sleep(300); await h.tap('#btn-battle-menu'); await h.tap('#btn-giveup'); await sleep(150); await h.tap('#btn-giveup'); if (!(await p.until('__Q.shown("#scr-result")'))) throw new Error('판을 엎어도 끝 화면이 나오지 않는다'); await sleep(600); await p.eval('import("/src/ui/result.js").then((m) => { m.skipResult(); return 1; })'); await sleep(300); await p.eval('window.__On = 0; 1'); await h.tap('#btn-again'); if (!(await p.until('__Q.shown("#gd-go") || window.__On > 0', 25000))) throw new Error('끝 화면에서 다시 도전을 눌렀는데 몸주신 창이 뜨지 않는다'); if (await p.eval('__Q.shown("#gd-go")')) { await sleep(200); await h.tap('#gd-go'); await mix(p, h); } if (!(await p.until('window.__On > 0', 25000))) throw new Error('판을 엎은 뒤 새 런이 열리지 않는다'); await p.shot('journey_15b_fresh');
          const st = await p.eval('(() => { const g = __HWATU__.game, live = new Set([...g.pan.floor, ...g.pan.hand].map((c) => String(c.uid))), l = [...document.querySelectorAll("#floor .card")].filter((e) => __Q.shown(e) && e.classList.contains("mybonus") && !g.pan.floor.some((c) => String(c.uid) === e.dataset.uid)); return { round: g.round, old: l.map((e) => e.innerText.replace(/\\s+/g, " ").trim()), pi: __Q.plain(document.querySelector("#cap-pi b").textContent), want: String(g.pan.cap.pi.reduce((a, c) => a + (c.piValue || 1), 0) * (g.pan.piX || 1)) }; })()'); if (st.pi !== st.want) { /* 바닥에 깔린 공용 보너스를 거두는 중일 수 있다. 다 거둔 다음의 수를 견준다 */ await h.idle(); await sleep(500); Object.assign(st, await p.eval('({ pi: __Q.plain(document.querySelector("#cap-pi b").textContent), want: String(__HWATU__.game.pan.cap.pi.reduce((a, c) => a + (c.piValue || 1), 0) * (__HWATU__.game.pan.piX || 1)) })')); } need(K.clean, st.round === 1 && !st.old.length && st.pi === st.want, `새 런의 첫 판 바닥에 지난 판의 패 ${st.old.length}장 (${st.old.join('·')}) · 모은 피 ${st.pi} (엔진 ${st.want})`); }
      }));

      // ④ 두 번 제패한 사람이 세 번째로 이긴다 → 졸업 → 도움 없는 런
      jobs.push(() => part(K.grad, { query: 'mute=1', store: metaWith({ stats: { runs: 9, wins: 2 }, save: win, bonus: { own: Object.fromEntries(OWN.map((id, i) => [id, i + 1])), shelf: [], met: 1 }, seen: { danger: 1, debtor: 1 } }) }, async (p, h) => {
        await h.tap('#btn-continue'); await h.idle(); await h.onward('S("#scr-result")'); await sleep(1500); await p.shot('journey_16_win3'); need(K.grad, await p.eval('__HWATU__.meta.stats.wins === 3'), '세 번째 제패가 기록되지 않았다'); await p.eval('import("/src/ui/result.js").then((m) => { m.skipResult(); return 1; })'); await sleep(300); await h.tap('#btn-to-title'); await p.until('__Q.shown("#btn-start")'); await enter(p, h);
        const ok = await p.until('window.__On > 0 && (window.__J || []).some((x) => x.startsWith("떠남"))', 25000); /* 짧은 장면이라 붐비면 밖에서 놓친다. 페이지 안에서 적어 둔 것으로 센다 */ need(K.grad, ok, () => '세 번 제패한 뒤 첫 런에 졸업 장면이 없다'); if (!ok) { ctx.data.gradMiss = await p.eval('({ on: window.__On, j: window.__J, wins: __HWATU__.meta.stats.wins, round: __HWATU__.game?.round, turn: __HWATU__.game?.pan?.turn, mix: !!document.querySelector("#bonus-mix"), t: window.__T })'); await p.shot('journey_grad_miss'); } if (ok) { await sleep(200); await p.shot('journey_17_grad'); } const a = await look(p); need(K.solo, !a.help && !a.lent.length, `도움이 남아 있다 (${a.lent.join('·')})`);
        // 장면이 떠 있는 동안 새로고침한다. 첫 판을 다시 나누지만 졸업은 되풀이하지 않아야 한다
        const once = async (where) => { await h.idle(40000); await sleep(300); const b = await look(p); need(K.grad, !b.J.length, () => `${where}: 졸업 장면이 또 나왔다 (${b.J[0]})`); need(K.solo, !b.help && !b.lent.length && !b.badge, `${where}: 할머니의 도움이 나왔다 (${b.lent.join('·') || b.badge})`); need(K.keep, b.round === 1 && b.hand.length > 0, `${where}: 첫 판이 서지 않는다`); };
        await p.reload(); await spy(p); await h.tap('#btn-continue'); await once('졸업 장면 도중에 새로고침'); await p.reload(); await spy(p); await h.tap('#btn-continue'); await once('첫 판에서 새로고침'); await p.shot('journey_18_solo');
        await p.reload(); await spy(p); await p.until('__Q.shown("#btn-start")'); await enter(p, h); await p.until('__HWATU__.game?.pan'); await once('졸업한 뒤 둘째 런'); await p.shot('journey_19_next'); await leak(p, '졸업한 뒤');
      }));
      const line = jobs.slice(); await Promise.all(Array.from({ length: Math.min(3, Math.max(TABS, ctx.mem.seats)) }, async () => { while (line.length) await line.shift()(); }));
      for (const k of Object.values(K)) ctx.check(k, !bad[k], bad[k] || ''); if (dust.size) ctx.note('세지 않는 기록(seen.cards)에 남은 빌린 패', [...dust].join('·')); ctx.note('걸린 시간', Object.entries(ctx.data).filter(([, v]) => typeof v === "number").map(([k, v]) => `${k} ${v}초`).join(' · '));
    },
  },

  // 창 크기: 다섯 가지 창에서 잘림·치우침·대화 상자 크기
  sizes: {
    ko: '창 크기', limit: 60,
    async run(ctx) {
      const SIZES = [[1920, 1080], [1366, 768], [2560, 1440], [1024, 768], [800, 1280]]; const bad = [], dl = [], texts = new Map(); sweep('size');
      const base = new Map(); const lines = [['title', '타이틀'], ['normal', '전투'], ['gostop', '고스톱'], ['shop', '굿당'], ['victory', '승리']];
      const kindKey = (x) => `${x.k}|${x.el}|${x.t.replace(/[\d,.]+/g, '#')}`;
      await lanes([...lines, ['dlg', '대화 상자']], 6, async ([n, ko]) => withPage(ctx, { store: metaWith({ merit: 500 }) }, async (p) => {
        const screens = n === 'dlg' ? [['설정', `document.querySelector('#btn-settings').click()`], ['영구 강화', `document.querySelector('#btn-perma').click()`], ['족보 도감', `document.querySelector('#btn-codex').click()`]] : [[ko, `await __HWATU__.scene('${n}')`]];
        for (const [name, open] of screens) {
          await p.resize(1280, 720); await p.eval(`(async () => { for (const d of document.querySelectorAll('dialog[open]')) d.close(); ${open}; return 1; })()`); await sleep(300); await p.eval('__Q.settle()'); for (const x of await p.eval('__Q.audit({ geo: true })')) base.set(name + kindKey(x), 1); const ref = await p.eval(`(() => { const d = document.querySelector('dialog[open]'); return d ? d.getBoundingClientRect().width / document.querySelector('#stage').getBoundingClientRect().width : 0; })()`);
          for (const [w, h] of SIZES) {
            await p.resize(w, h); await p.until(`innerWidth === ${w} && innerHeight === ${h} && Math.abs(document.querySelector('#stage').getBoundingClientRect().width - 1280 * Math.min(innerWidth / 1280, innerHeight / 720)) < 2`, 6000); await sleep(60); const r = await p.eval(`(() => { const s = document.querySelector('#stage').getBoundingClientRect(), d = document.querySelector('dialog[open]'), q = d && d.getBoundingClientRect(), e = document.scrollingElement; return { s: [s.left, s.top, s.right, s.bottom], sc: e.scrollWidth > innerWidth || e.scrollHeight > innerHeight, d: q && [q.left, q.top, q.right, q.bottom] }; })()`); const [l, t, rr, b] = r.s; const nm = `${w}×${h} ${name}`;
            if (l < -1 || t < -1 || rr > w + 1 || b > h + 1) bad.push(`${nm}: 무대가 창 밖으로 나간다`); if (Math.abs(l - (w - rr)) > 2 || Math.abs(t - (h - b)) > 2) bad.push(`${nm}: 가운데가 아니다`); if (Math.min(w / 1280, h / 720) * 1280 - (rr - l) > 2) bad.push(`${nm}: 창을 다 쓰지 않는다`); if (r.sc) bad.push(`${nm}: 스크롤 막대가 생긴다`);
            if (r.d) { if (r.d[0] < -1 || r.d[1] < -1 || r.d[2] > w + 1 || r.d[3] > h + 1) dl.push(`${nm}: 대화 상자가 창 밖으로 나간다`); const k = (r.d[2] - r.d[0]) / (rr - l) / ref; if (Math.abs(k - 1) > 0.06) dl.push(`${nm}: 대화 상자가 화면에 견줘 ${k.toFixed(2)}배 크기로 보인다 (무대는 커지는데 대화 상자는 그대로)`); }
            for (const x of await p.eval('__Q.audit({ geo: true })')) if (!base.has(name + kindKey(x)) && x.k !== '깨진 그림') { const f = texts.get(name + kindKey(x)); if (f) f.at.push(`${w}×${h}`); else texts.set(name + kindKey(x), { ...x, name, at: [`${w}×${h}`] }); }
            if (['title', 'normal', 'shop'].includes(n) || (n === 'dlg' && name === '설정')) await p.shot(`size_${w}x${h}_${n}`);
          }
        }
      }).catch((e) => bad.push(`${ko}: ${e.message}`)));
      ctx.check('다섯 창에서 무대가 꽉 차고 가운데', !bad.length, bad); ctx.check('대화 상자도 창에 맞춰 커지고 줄어든다', !dl.length, dl); ctx.check('창 크기 때문에 새로 생긴 글자 문제 0', !texts.size, [...texts.values()].map((x) => `[${x.name} ${x.at.join(' ')}] ${x.k} ${x.el} "${x.t}" ${x.d}`));
    },
  },

  // 오래 돌리기: 런을 이어 돌리며 쌓이는 것이 없는지
  soak: {
    ko: '오래 돌리기', get limit() { return Math.max(90, +opt('soak', 60) + 40); },
    async run(ctx) {
      const secs = +opt('soak', 60);
      // 가벼운 화면을 쓰지 않는다: 끝없는 애니메이션을 손으로 멈춰 세우면 치운 백귀 칸이 붙들려 런마다 60개쯤 새는 것처럼 보인다
      await withPage(ctx, { fast: 4, lite: false }, async (p) => {
        await p.send('Performance.enable'); await p.send('HeapProfiler.enable'); const rows = [], took = [];
        // 런마다 남은 백귀 수와 요약 줄 수가 달라 요소가 수백 개씩 오르내린다. 잴 때마다 같은 저장본 셋(고·스톱, 굿당, 정산)을 거쳐 타이틀에 서서, 늘 같은 화면끼리 견준다
        await p.eval(`(async () => { window.__same = []; for (const n of ['gostop', 'shop', 'victory']) window.__same.push(JSON.stringify((await (await fetch('/tools/scenes/' + n + '.json')).json()).save)); return 1; })()`);
        const sample = async () => { const s0 = Date.now(); await p.eval('(async () => { const W = __HWATU__; await __Q.until(() => !W.busy, 6000); for (const [i, q] of ["#ov-gostop", "#scr-shop", "#scr-result"].entries()) { W.resume(__same[i]); if (!(await __Q.until(() => __Q.shown(q) && (!i || !W.busy), 8000))) throw new Error("재는 화면이 서지 않는다: " + q); await __Q.wait(500); } (await import("/src/ui/title.js")).openTitle(); await __Q.wait(1600); return 1; })()'); await p.send('HeapProfiler.collectGarbage'); await p.send('HeapProfiler.collectGarbage'); const m = Object.fromEntries((await p.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value])); rows.push({ heap: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, el: await p.eval('document.querySelectorAll("*").length'), vfx: await p.eval('Object.entries(window.__HWATU__.vfx).filter(([, v]) => Array.isArray(v)).reduce((a, [, v]) => a + v.length, 0)') }); took.push(sec(s0)); };
        await sample(); await p.eval('__Q.frStart(); 1'); const t = Date.now(); let runs = 0, steps = 0, stuck = null; let peak = 0;
        while (sec(t) < secs - 6 && !stuck) {
          await p.eval(`window.__HWATU__.start("qa-soak-${runs}"); 1`); const lim = Date.now() + 9000;
          for (;;) { const s = await p.eval('__Q.step({ go: 1 })'); steps++; if (s.stuck) { stuck = `${s.screen}/${s.phase} ${s.round}라운드`; break; } if (s.screen === 'scr-result') break; if (Date.now() > lim || sec(t) > secs - 4) { await p.eval('(async () => { await __Q.until(() => !__HWATU__.busy); const g = __HWATU__.game; if (!g.over) { g._gameOver(false, "판을 엎고 나갔다", []); (await import("/src/ui/result.js")).openResult(); } return 1; })()'); break; } if (steps % 10 === 0) peak = Math.max(peak, await p.eval('Object.values(window.__HWATU__.vfx).filter(Array.isArray).reduce((a, v) => a + v.length, 0)')); }
          await p.eval('__Q.until(() => __Q.shown("#scr-result"), 4000)'); runs++; await sample();
        }
        const f = await p.eval('__Q.frStop()'); ctx.data.rows = rows; ctx.data.took = took; ctx.check('멈추지 않고 이어진다', !stuck && runs >= 4, stuck ? `멈춘 곳 ${stuck}` : `${runs}런 · ${steps}걸음 · ${Math.round(sec(t))}초`);
        const use = rows.slice(2), n = use.length - 1; const low = (l, k) => Math.min(...l.map((r) => r[k])), per = (k) => (n > 1 ? (low(use.slice(-2), k) - low(use.slice(0, 2), k)) / (n - 1) : n > 0 ? (use.at(-1)[k] - use[0][k]) / n : 0); // 치우기 직전에 재면 튀므로 이웃한 두 번 가운데 낮은 쪽으로 견준다
         const line = (k, u = '') => `${rows.map((r) => r[k]).join(' → ')}${u} (런마다 ${per(k) >= 0 ? '+' : ''}${per(k).toFixed(1)})`;
        // 처음 두 런은 그림과 목록을 처음 싣는 몫이라 뺀다(그 뒤로 평평한 것을 열여덟 런으로 확인했다)
        ctx.check('메모리가 계속 늘지 않는다 (런마다 1MB 아래)', per('heap') < 1, line('heap', 'MB')); ctx.check('화면 요소가 계속 늘지 않는다 (런마다 20개 아래)', per('el') < 20, line('el', '개')); ctx.check('떨어져 나간 요소가 쌓이지 않는다 (런마다 200개 아래)', per('nodes') < 200, line('nodes', '개')); ctx.check('이벤트 걸이가 쌓이지 않는다 (런마다 50개 아래)', per('listeners') < 50, line('listeners', '개')); ctx.check('입자 배열이 비워진다', use.every((r) => r.vfx < 120), `타이틀에서 ${rows.map((r) => r.vfx).join(' → ')} · 판 중 최대 ${peak}`);
      });
    },
  },

  // 화면 속도: 다른 묶음이 다 끝난 뒤 혼자, 진짜 속도로
  frames: {
    ko: '화면 속도', limit: 90, alone: true,
    async run(ctx) {
      const rows = {}, idle = {}, t0 = Date.now();
      // 비교 탭: 가벼운 탭 하나를 재기 전, 재는 동안, 잰 뒤에 함께 잰다. 이것까지 느리면 공용 크롬이 붐비는 것이라 판정할 수 없다. 두 번 재서 나은 쪽을 쓴다(다른 세션이 순간순간 끼어든다)
      await withPage(ctx, { query: 'mute=1' }, async (c) => {
        const bare = async () => { await c.eval('__Q.frStart(); 1'); await sleep(700); return (await c.eval('__Q.frStop()')).avg; }; let before = await bare();
        const one = async (...a) => { for (let k = 0; k < 2 && (!k || sec(t0) < 24); k++) { const old = rows[a[1]], oi = idle[a[1]]; await take(...a); if (old && old.avg > rows[a[1]].avg) { rows[a[1]] = old; idle[a[1]] = oi; } if (rows[a[1]].avg >= 55) break; } };
        const take = async (n, ko, body, ms) => { let during; await withPage(ctx, { query: 'mute=1', store: metaWith(), lite: false }, async (p) => { await p.eval(`(async () => { const W = __HWATU__; const s = await (await fetch('/tools/scenes/${n}.json')).json(); W.resume(s.save); await __Q.wait(700); __Q.frStart(); ${body} return 1; })()`); await c.eval('__Q.frStart(); 1'); await sleep(ms); rows[ko] = await p.eval('__Q.frStop()'); during = (await c.eval('__Q.frStop()')).avg; }); const after = await bare(); idle[ko] = Math.min(before, during, after); before = after; };
        await one('normal', '평소 판', `(async () => { for (let i = 0; i < 2; i++) { await W.botStep(); await __Q.wait(150); } })();`, 3500); await one('storm', '강탈 폭풍', 'W.play(s.play.uid);', 3000); await one('settle9', '부적 9장 정산', `document.querySelector('#btn-stop').click();`, 5000);
      });
      ctx.data.fps = rows; const cpu = await cpuLoad(800); ctx.note('재고 난 뒤 이 PC', `셈 장치 ${Math.round(cpu * 100)}%`); for (const [ko, f] of Object.entries(rows)) { const n = `${ko}: 초당 화면 수 평균 55 이상`, why = `${fpsText(f)} · 빈 탭 ${idle[ko]}`; if (f && f.avg < 55 && idle[ko] < 58) ctx.defer(n, `${why} — 가벼운 비교 탭도 느리다. 한가할 때 frames 만 다시`); else ctx.check(n, f && f.avg >= 55, why); } for (const [ko, f] of Object.entries(rows)) ctx.note(ko, `${fpsText(f)} · 빈 탭 ${idle[ko]}`); const mine = Object.entries(rows).filter(([, f]) => f && f.mine > 0), text = mine.map(([k, f]) => `${k}: ${f.mine}번 (가장 길게 ${f.worstMs}ms) · 빈 탭 ${idle[k]}`), n = '게임 코드 때문에 50ms 넘게 멈춘 화면 0'; if (mine.length && mine.every(([k]) => idle[k] < 58)) ctx.defer(n, text); else ctx.check(n, !mine.length, text);
    },
  },
};

// ───────────────────────── 실행 ─────────────────────────
const wide = (s) => [...String(s)].reduce((a, c) => a + (c.charCodeAt(0) > 0x10ff ? 2 : 1), 0); const pad = (s, n) => String(s) + ' '.repeat(Math.max(0, n - wide(s)));
/** 공용 크롬이 지금 얼마나 붐비는가: 빈 탭 하나의 초당 화면 수. 제한 시간을 그만큼 늘려, 느려서 진 것을 게임 탓으로 적지 않는다 */
let slow = 1, bareFps = 0, basePort = 0;
async function crowd() { const ctx = { name: '', ko: '', port: basePort || PORT, errors: [], shots: [] }; const p = await openPage(ctx, { wait: false }); try { bareFps = await p.eval('new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; const d = performance.now() - t; d < 800 ? requestAnimationFrame(f) : r(+(n * 1000 / d).toFixed(1)); }; requestAnimationFrame(f); })'); } finally { await p.close(); } slow = Math.min(3, Math.max(1, 50 / Math.max(1, bareFps))); if (!opt('json', false)) console.log(`공용 크롬: 빈 탭 초당 ${bareFps}장${slow > 1.3 ? ` — 붐빈다. 제한 시간을 ${slow.toFixed(1)}배로 늘린다` : ''}`); }
/** 하나라도 실패면 false, 실패는 없고 미룬 것이 있으면 null, 다 통과면 true */
const verdict = (l) => (l.some((c) => c.ok === false) ? false : l.some((c) => c.ok === null) ? null : true), WORD = (ok) => (ok ? '통과' : ok === null ? '미룸' : '실패');
async function runGroup(name, port, together) {
  const G = GROUPS[name], t = Date.now(); autoSeats(); needTwo(name); const mem = { before: freeGB(), low: freeGB(), after: 0, tabMB: 0, seats: seats.free }, eye = setInterval(() => { mem.low = Math.min(mem.low, freeGB()); }, 1000); const ctx = { mem, name, ko: G.ko, port, together, rank: ['play', 'soak', 'keys', 'text', 'audio', 'scenes', 'sizes', 'save'].indexOf(name), checks: [], notes: [], shots: [], errors: [], data: {}, check(n, ok, detail = '') { ctx.checks.push({ name: n, ok: !!ok, detail }); }, defer(n, detail = '') { ctx.checks.push({ name: n, ok: null, detail }); }, note(n, detail) { ctx.notes.push({ name: n, detail }); } };
  let timer; /* 새 룰 묶음은 읽기만 하고 판정을 맨 끝에 적는다. 크롬이 답을 버린 오류일 때만 새 탭에서 한 번 다시 돌린다 */
  const go = () => G.run(ctx).catch((e) => { if (name !== 'rules' || !/Promise was collected/.test(e.message)) throw e; ctx.note('크롬 오류로 다시 돌린 묶음', e.message); return G.run(ctx); });
  try { await Promise.race([go(), new Promise((_, rej) => { const lim = Math.round((together ? 120 : G.limit) * slow * (TABS < 4 ? 2.5 : 1)); timer = setTimeout(() => rej(new Error(`${lim}초 안에 끝나지 않았다${slow > 1.3 ? ` (공용 크롬이 붐볐다: 빈 탭 초당 ${bareFps}장)` : ''}`)), lim * 1000); })]); } catch (e) { ctx.check('묶음이 끝까지 돌았다', false, e.message); } finally { clearTimeout(timer); }
  // 묶음이 끝나면(시간 초과로 끝나도) 이 묶음이 연 탭을 모두 닫고, 다음 묶음은 새 탭에서 연다
  ctx.over = true; const own = [...pages].filter((p) => p.ctx === ctx); await Promise.all(own.map((p) => p.close().catch(() => {}))); await sleep(together ? 0 : 700); clearInterval(eye); mem.after = freeGB(); mem.low = Math.min(mem.low, mem.after);
  const errs = new Map(); for (const e of ctx.errors) errs.set(e, (errs.get(e) || 0) + 1); ctx.errors = [...errs].map(([e, n]) => (n > 1 ? `${e} (${n}번)` : e)); ctx.check('콘솔·네트워크 오류 0', !ctx.errors.length, ctx.errors);
  const ok = verdict(ctx.checks); if (!opt('json', false)) console.log(`${sec().toFixed(0).padStart(4)}초  ${G.ko} ${WORD(ok)} · 남은 메모리 ${mem.before} → ${mem.after}GB(가장 적을 때 ${mem.low}) · 탭 ${mem.tabMB}MB${mem.seats > 1 ? ` · 한꺼번에 ${mem.seats}탭까지` : ''}`);
  return { ...ctx, ko: G.ko, sec: +sec(t).toFixed(1), ok };
}
async function shutdown() { await Promise.all([...pages].map((p) => p.close().catch(() => {}))); if (server) await server.terminate(); }
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => { shutdown().finally(() => process.exit(130)); });

/** 지난번에 남긴 표시 그림을 치운다. 이 꼬리표로 이 도구가 만든 것만 */
const sweep = (kind) => { for (const f of fs.readdirSync(QA)) if (f.startsWith(`${tag}_${kind}_`) && f.endsWith('.png')) fs.unlinkSync(path.join(QA, f)); };
const names = mode === 'all' ? Object.keys(GROUPS) : mode.split(','); const unknown = names.filter((n) => !GROUPS[n]);
if (unknown.length) { console.error(`모르는 묶음: ${unknown.join(', ')}\n쓸 수 있는 묶음: all, ${Object.keys(GROUPS).join(', ')}`); process.exit(2); }
const AUTO = opt('tabs', null) === null, TABS = AUTO ? 1 : Math.max(1, +opt('tabs', 1) || 1); seats.free = TABS;
/** 탭 하나가 0.5GB 쯤 쓴다. 셋을 열어도 3GB 문턱까지 넉넉할 때만 셋 */
const autoSeats = () => { if (AUTO) seats.free = freeGB() >= 8 ? 3 : 1; }; const needTwo = (n) => { if (n === 'frames') seats.free = Math.max(2, seats.free); }; // 화면 속도는 비교 탭이 있어 둘은 있어야 한다
// 다른 세션의 검사와 겹치지 않게 차례를 기다린다. 기다린 시간은 어느 제한 시간에도 넣지 않는다
const say = opt('json', false) ? () => {} : console.log; let short = '';
const freeLock = await qaLock(`qa-shot ${mode} --tag ${tag}`, { log: say }).catch((e) => { if (e.code !== 'LOWMEM') throw e; short = e.message; return () => {}; }); T0 = Date.now();
const WHOLE = TABS < 4 ? 25 : 7; let guard; const watch = () => { clearTimeout(guard); guard = setTimeout(() => { console.error(`전체 제한 시간 ${WHOLE}분을 넘겨 멈춘다`); shutdown().finally(() => process.exit(2)); }, WHOLE * 60000); }; watch(); let alone = null;
let results = [];
/** 남이 고치는 도중이라 코드가 서지 않으면 1분까지 기다린다. 그래도 안 서면 탭을 열지 않고 없는 이름을 알린다 (tools/name-check.mjs) */
let broken = ''; if (!short) for (const t = Date.now(); ;) { const c = spawnSync(process.execPath, ['--expose-internals', '--no-warnings', path.join(HOME, 'tools/name-check.mjs'), '--root', ROOT], { encoding: 'utf8', windowsHide: true }); broken = c.status ? c.stdout.trim() || c.stderr.slice(0, 400) : ''; if (!broken || Date.now() - t > 60000) break; say(`코드가 아직 서지 않는다. 고치는 중일 수 있어 기다린다: ${broken.split('\n')[0]}`); await sleep(8000); }
const unbuilt = (n) => ({ ...skipped(n), checks: [{ name: '코드가 서지 않아 돌리지 않았다', ok: false, detail: broken.split('\n') }] });
/** 메모리가 모자라 돌리지 못한 묶음. 통과로 치지 않는다 */
const skipped = (n) => ({ name: n, ko: GROUPS[n].ko, port: 0, sec: 0, ok: false, checks: [{ name: '메모리 부족', ok: false, detail: short }], notes: [], errors: [], shots: [], data: {}, mem: { before: freeGB(), low: freeGB(), after: freeGB(), tabMB: 0 } });
/** 묶음 사이: 메모리가 돌아올 때까지 기다린다. 기다린 시간은 전체 제한에 넣지 않는다 */
const room = async () => { if (short) return false; clearTimeout(guard); try { await memGate({ log: say }); } catch (e) { if (e.code !== 'LOWMEM') throw e; short = e.message; } watch(); return !short; };
try {
  if (short) results = names.map(skipped); else if (broken) results = names.map(unbuilt); else {
  const first = names.filter((n) => !GROUPS[n].alone), last = names.filter((n) => GROUPS[n].alone); const ports = {}; let main = true;
  for (const n of [...first, ...last]) { ports[n] = main || GROUPS[n].alone ? PORT : 0; main = false; } const base = await serve(PORT).catch(async () => { const q = await serveAny(); console.log(`포트 ${PORT} 는 쓰는 중이라 ${q} 로 돈다`); return q; }); for (const n of names) if (ports[n] === PORT) ports[n] = base; basePort = base; await crowd(); await Promise.all(names.filter((n) => !ports[n]).map(async (n) => { ports[n] = await serveAny(); }));
  if (TABS === 1) for (const [i, n] of first.entries()) results.push(!i || await room() ? await runGroup(n, ports[n], false) : skipped(n)); // 탭이 하나면 묶음도 차례로 돈다
  else results = await Promise.all(first.map((n) => runGroup(n, ports[n], first.length > 1)));
  for (const n of last) {
    if (results.length && !(await room())) { results.push(skipped(n)); continue; }
    if (n === 'frames') { // 화면 속도는 이 PC 에 다른 일이 없을 때만 잰다. 자리를 놓고, 두 자리를 다 잡을 수 있을 때까지 기다린다. 기다림은 제한 시간에 넣지 않는다
      clearTimeout(guard); freeLock(); alone = await qaAlone(`qa-shot frames --tag ${tag}`, { patience: 60000 * (opt('patience', null) === null ? 5 : +opt('patience')), log: opt('json', false) ? () => {} : console.log }); watch();
      if (!alone.ok) { results.push({ name: n, ko: GROUPS[n].ko, port: ports[n], sec: 0, ok: null, checks: [{ name: '화면 속도', ok: null, detail: `재지 않았다: ${alone.why}. 한가할 때 node tools/qa-shot.mjs frames 만 다시 돌린다 (지금 재도 되는지는 node tools/qa-lock.mjs quiet)` }], notes: [], errors: [], shots: [], data: {} }); if (!opt('json', false)) console.log(`${sec().toFixed(0).padStart(4)}초  ${GROUPS[n].ko} 미룸`); continue; }
    }
    if (n === 'frames' && TABS === 1 && !AUTO) seats.free++; results.push(await runGroup(n, ports[n], false)); } // 화면 속도는 비교 탭이 있어 둘을 연다
  }
} finally { clearTimeout(guard); await shutdown(); freeLock(); alone?.free(); }

const art = [...missingArt].sort(); const clean = !strayArt.size && !(FINAL && art.length), allOk = results.length > 0 && results.every((r) => r.ok) && clean, onlyLate = !allOk && !FINAL && results.length > 0 && clean && results.every((r) => r.ok !== false);
const report = { tag, mode, final: FINAL, allOk, sec: +sec().toFixed(1), at: new Date().toISOString(), bareFps, lowMemory: short || null, missingArt: art, strayArt: Object.fromEntries([...strayArt].sort().map(([k, v]) => [k, [...v]])), groups: results.map(({ name, ko, port, sec: s, ok, mem, checks, notes, errors, shots, data }) => ({ name, ko, port, sec: s, ok, mem, checks, notes, errors, shots, data })), checks: results.flatMap((r) => r.checks.map((c) => ({ ...c, name: `${r.ko} · ${c.name}` }))), shots: results.flatMap((r) => r.shots), errors: results.flatMap((r) => r.errors) };
fs.writeFileSync(path.join(QA, `${tag}_report.json`), JSON.stringify(report, null, 1));
if (opt('json', false)) console.log(JSON.stringify(report, null, 1));
else {
  console.log(`\n${pad('묶음', 14)}${pad('결과', 8)}${pad('검사', 10)}${pad('시간', 8)}포트`); for (const r of results) console.log(`${pad(r.ko, 14)}${pad(WORD(r.ok), 8)}${pad(`${r.checks.filter((c) => c.ok).length}/${r.checks.length}`, 10)}${pad(r.sec + '초', 8)}${r.port}`);
  for (const r of results) { const f = r.checks.filter((c) => !c.ok); if (f.length) console.log(`\n■ ${r.ko}`); for (const c of f) { const d = Array.isArray(c.detail) ? c.detail : c.detail ? [c.detail] : []; console.log(`  ${c.ok === null ? '△' : '✕'} ${c.name}${Array.isArray(c.detail) && d.length > 1 ? ` (${d.length}건)` : ''}`); for (const x of d.slice(0, 12)) console.log(`      ${typeof x === 'string' ? x : JSON.stringify(x)}`); if (d.length > 12) console.log(`      … 나머지 ${d.length - 12}건은 보고서 파일에`); } for (const n of r.notes) console.log(`  · ${r.ko} — ${n.name}: ${n.detail}`); }
  if (strayArt.size) console.log(`\n✕ 계약서와 설계 문서에 없는 파일을 부른다 ${strayArt.size}개 (실패): ${[...strayArt.keys()].sort().join(', ')}`);
  console.log(`\n아직 없는 그림 ${art.length}장${FINAL ? ' (최종 판정에서는 실패)' : ' (오류로 세지 않음)'}${art.length ? `: ${art.slice(0, 6).join(', ')}${art.length > 6 ? ' …' : ''}` : ''}`); console.log(`${short ? '메모리 부족으로 다 돌지 못했다' : allOk ? '전부 통과' : onlyLate ? '실패 없음, 미룬 것 있음' : '실패 있음'} · ${sec().toFixed(1)}초 · 그림 ${report.shots.length}장 · qa/${tag}_report.json`);
}
process.exitCode = short ? 4 : allOk ? 0 : onlyLate ? 3 : 1;
