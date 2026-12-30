#!/usr/bin/env node
/**
 * 01-B 실기 캡처·검증 도구 (R-049: 공용 크롬 :9222 격리 컨텍스트 · 히든 · 음소거 · 자기 탭만 정리)
 *
 *   node tools/qa-shot.mjs all    --port 4740 --tag r7     전부. 묶음끼리 동시에 돌린다 (1분 안팎)
 *   node tools/qa-shot.mjs scenes --port 4725 --tag view   장면 캡처만. 쉼표로 여럿: text,save
 *
 *   묶음  scenes 장면 · play 완주 · audio 소리 · text 글자 · save 저장 · keys 키보드 · sizes 창 크기 · soak 오래 돌리기 · frames 화면 속도
 *   --only storm,shop   장면 묶음에서 고른 장면만
 *   --final             최종 판정. 아직 없는 그림과 낡은 장면도 실패로 친다
 *   --root <폴더>        다른 폴더에 떠 둔 사본을 검사한다. 결과 그림은 여전히 여기 qa/ 에
 *   --json              표 대신 JSON 을 찍는다
 *   결과  qa/<tag>_*.png · qa/<tag>_report.json · 하나라도 실패하면 종료 코드 1
 *
 * 묶음마다 하는 일과 판정 기준은 _work/r4/reports/qatool.md
 */
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';

const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const QA = path.join(HOME, 'qa'); fs.mkdirSync(QA, { recursive: true });
const args = process.argv.slice(2);
const opt = (k, d = null) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const ROOT = opt('root', null) ? path.resolve(String(opt('root'))) : HOME; // 검사할 게임 폴더. 다른 세션이 고치는 중이면 사본을 떠서 준다
const mode = args[0] && !args[0].startsWith('--') ? args[0] : 'all';
const tag = opt('tag', 'r'), PORT = +opt('port', 4712), FINAL = !!opt('final', false), ONLY = opt('only', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const T0 = Date.now(); const sec = (t = T0) => (Date.now() - t) / 1000;

// ───────────────────────── 아직 없는 그림 (계약서 §3 목록) ─────────────────────────
const LATER = /\/assets\/(relics\/r(3[3-9]|[4-9]\d|10[01])\.png|talismans\/(paper_[1-4]|slot|ed_(foil|holo|jusa))\.png|ghosts\/boss_(jangsan|taxman|mulgwi|dalgyal|dueoksini)\.png|cards\/sp_(curse|timebomb)\.png|ui\/(banner_gold|ribbon_win)\.png|fx\/(comet_red|comet_gold|ring|glyph)\.png)$/;
/** 뒤에 나온 설계 문서(DESIGN*.md)가 적어 둔 그림도 같은 대접을 한다. <아이디> 는 아무 이름이나 */
const PLANNED = (() => { const out = []; const dir = path.join(HOME, '_work/r4'); try { for (const f of fs.readdirSync(dir)) if (/^DESIGN.*\.md$/.test(f)) for (const m of fs.readFileSync(path.join(dir, f), 'utf8').matchAll(/[\w/]*[\w<>{},가-힣]+\.(?:png|jpg)/g)) out.push(new RegExp((m[0].startsWith('assets/') ? '/' : '/assets/\\w+/') + m[0].replace(/<[^>]+>/g, '@@').replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{([^}]+)\}/g, (_, l) => `(${l.split(',').join('|')})`).replace(/@@/g, '\\w+') + '$')); } catch { /* 문서가 없으면 계약서 목록만 쓴다 */ } return out; })();
const isLater = (u) => LATER.test(u) || PLANNED.some((r) => r.test(u));
const missingArt = new Set(), strayArt = new Map();

// ───────────────────────── 서버: 스레드로 띄운다. 이 프로세스가 어떻게 죽든 함께 꺼진다 ─────────────────────────
// 스레드 하나가 포트 여럿을 듣는다. 파일은 처음 읽은 것을 기억해 모든 묶음에 똑같이 준다. NAS 를 탭마다 다시 읽지 않고,
// 도는 동안 다른 세션이 파일을 바꿔도 이번 검사는 같은 판을 끝까지 본다. 게임의 진짜 서버 serve.mjs 는 완주 묶음에서 따로 확인한다
const SERVER = `
const { parentPort, workerData: ROOT } = require('node:worker_threads'), http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const MIME = { html: 'text/html; charset=utf-8', js: 'application/javascript; charset=utf-8', mjs: 'application/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', svg: 'image/svg+xml', wav: 'audio/wav', mp3: 'audio/mpeg', ogg: 'audio/ogg', woff2: 'font/woff2', ttf: 'font/ttf' };
const kept = new Map(); const read = (f) => { if (!kept.has(f)) kept.set(f, (async () => { for (let i = 0; i < 4; i++) { try { return await fs.promises.readFile(f); } catch (e) { if (e.code === 'ENOENT' || e.code === 'EISDIR') return null; await new Promise((r) => setTimeout(r, 120)); } } return null; })()); return kept.get(f); };
const on = async (req, res) => { try {
  const u = decodeURIComponent(req.url.split('?')[0]), f = path.resolve(ROOT, u === '/' ? 'index.html' : u.replace(/^\\/+/, '')); const d = f.startsWith(ROOT) ? await read(f) : null; if (!d) { res.writeHead(404); res.end(); return; }
  const h = { 'Content-Type': MIME[path.extname(f).slice(1).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes' }; const m = /^bytes=(\\d*)-(\\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) { const s = m[1] ? +m[1] : Math.max(0, d.length - +m[2]), e = m[1] && m[2] ? Math.min(+m[2], d.length - 1) : d.length - 1; if (s > e) { res.writeHead(416); res.end(); return; } res.writeHead(206, { ...h, 'Content-Range': 'bytes ' + s + '-' + e + '/' + d.length, 'Content-Length': e - s + 1 }); res.end(d.subarray(s, e + 1)); return; }
  res.writeHead(200, { ...h, 'Content-Length': d.length }); res.end(d); } catch (e) { try { res.writeHead(500); res.end(); } catch {} } };
parentPort.on('message', (port) => { const s = http.createServer(on); s.once('error', (e) => parentPort.postMessage({ port, code: e.code || 'ERR' })); s.listen(port, '127.0.0.1', () => parentPort.postMessage({ port: s.address().port, asked: port })); });
`;
let server = null; const asks = new Map(), taken = new Set();
function listen(port) {
  if (!server) { server = new Worker(SERVER, { eval: true, workerData: ROOT }); server.on('message', (m) => { const k = m.asked ?? m.port, f = asks.get(k); asks.delete(k); if (f) f(m); }); server.on('error', (e) => { for (const f of asks.values()) f({ code: e.message }); asks.clear(); }); }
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
const pages = new Set();
/** 한꺼번에 여는 탭은 아홉까지. 공용 크롬을 다른 세션도 쓴다. 오래 걸리는 묶음이 먼저 자리를 잡는다 */
const seats = { free: 9, line: [] }; // --tabs 1 이면 한 번에 하나만 연다(메모리가 적을 때). 아래에서 정한다
const sit = (rank) => (seats.free > 0 ? (seats.free--, Promise.resolve()) : new Promise((r) => { seats.line.push({ r, rank }); seats.line.sort((a, b) => a.rank - b.rank); }));
const leave = () => { const n = seats.line.shift(); if (n) n.r(); else seats.free++; };
/** 다른 세션도 같은 크롬에서 돌린다. 모두 합쳐 열다섯 개가 넘으면 자리가 날 때까지 조금 기다린다 (길어도 12초) */
async function roomy() { for (let i = 0; i < 24; i++) { const l = await fetch('http://127.0.0.1:9222/json/list').then((r) => r.json()).catch(() => []); if (l.filter((x) => x.type === 'page').length < 15) return; await sleep(400 + Math.random() * 200); } }
async function openPage(ctx, { query = 'qa=1&mute=1', w = 1280, h = 720, rand = 1, fast = 1, store = null, wait = true, lite = true, art = true } = {}) {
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
  const { browserContextId } = await raw('Target.createBrowserContext', { disposeOnDetach: true });
  const { targetId } = await raw('Target.createTarget', { url: 'about:blank', browserContextId, background: true });
  const { sessionId } = await raw('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p) => raw(m, p, sessionId); const url = `http://127.0.0.1:${ctx.port}/?${query}`;
  const page = {
    send, leaving: false,
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception?.description || r.exceptionDetails.text).split('\n').slice(0, 2).join(' ')); return r.result.value; },
    /** 함수를 페이지 안에서 부른다 */
    call(fn, ...a) { return page.eval(`(${fn})(${a.map((x) => JSON.stringify(x)).join(',')})`); },
    async until(expr, ms = 8000, step = 40) { ms *= slow; const t = Date.now(); for (;;) { if (await page.eval(`!!(${expr})`).catch(() => false)) return true; if (Date.now() - t > ms) return false; await sleep(step); } },
    async shot(name) { const big = page.w > 1400 ? { clip: { x: 0, y: 0, width: page.w, height: page.h, scale: 0.5 } } : {}; const { data } = await send('Page.captureScreenshot', { format: 'png', ...big }); const f = `${tag}_${name}.png`; fs.writeFileSync(path.join(QA, f), Buffer.from(data, 'base64')); ctx.shots.push(f); return f; },
    async resize(w2, h2) { page.w = w2; page.h = h2; await send('Emulation.setDeviceMetricsOverride', { width: w2, height: h2, deviceScaleFactor: 1, mobile: false }); },
    async key(code, key = code, text = null, vk = 0) { const p = { code, key, windowsVirtualKeyCode: vk, ...(text ? { text } : {}) }; await send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...p }); await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key, windowsVirtualKeyCode: vk }); },
    async reload() { page.leaving = true; await send('Page.navigate', { url: 'about:blank' }); page.leaving = false; await page.go(); },
    async go() { await send('Page.navigate', { url }); if (!(await page.until('window.__HWATU__ && window.__HWATU__.ready()', 20000))) throw new Error('게임이 20초 안에 뜨지 않는다'); },
    async close() { pages.delete(page); page.leaving = true; await raw('Target.disposeBrowserContext', { browserContextId }).catch(() => {}); ws.close(); },
  };
  pages.add(page);
  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable'), send('Emulation.setFocusEmulationEnabled', { enabled: true }), page.resize(w, h)]);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${pageLib})(${JSON.stringify({ rand, fast, store, lite })})` });
  if (!art) await send('Network.setBlockedURLs', { urls: ['*.png', '*.jpg', '*.webp'] }); // 그림을 보지 않는 묶음은 읽지 않는다
  if (wait) await page.go();
  return page;
}
const withPage = async (ctx, o, fn) => { await sit(ctx.rank); await roomy(); const t0 = performance.now(); try { const p = await openPage(ctx, o); try { return await fn(p); } finally { await p.close(); if (opt('times', false)) console.log(`      ${sec().toFixed(1)}초 ${ctx.name} 탭 ${(performance.now() - t0) / 1000 | 0}초`); } } finally { leave(); } };

// ───────────────────────── 페이지 안에서 도는 도구 (window.__Q) ─────────────────────────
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
  const T = window.__trace = []; const t00 = performance.now(), nm = (e) => e && e.nodeType === 1 ? e.tagName + (e.id ? '#' + e.id : '') + '.' + String(e.className).slice(0, 20) : '' + e;
  for (const k of ['pointermove', 'pointerenter', 'pointerleave', 'pointerover', 'mousemove']) window.addEventListener(k, (e) => { if (T.length < 60) T.push([Math.round(performance.now() - t00), k, e.isTrusted ? '진짜' : '흉내', e.clientX | 0, e.clientY | 0, nm(e.target)]); }, true);
  document.addEventListener('DOMContentLoaded', () => new MutationObserver((l) => { for (const m of l) if (m.target.id === 'info-tip') T.push([Math.round(performance.now() - t00), 'TIP', m.target.hidden ? '숨음' : '뜸', m.target.textContent.slice(0, 40)]); }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['hidden'] }));
  Q.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  Q.shown = (q) => { const e = typeof q === 'string' ? $(q) : q; return !!e && !e.hidden && !!e.getClientRects().length; };
  Q.until = async (fn, ms = 8000) => { const t = performance.now(); while (!fn()) { if (performance.now() - t > ms) return false; await new Promise((r) => requestAnimationFrame(r)); } return true; };

  // ── 가벼운 화면 ── 화면 속도를 재지 않는 묶음은 흐림·그림자·입자 그림과 끝없이 도는 장식만 끈다. 배치·글자·규칙·연출 시간은 그대로다
  const ls = document.createElement('style'); ls.textContent = '*,*::before,*::after{filter:none!important;backdrop-filter:none!important;box-shadow:none!important;text-shadow:none!important;mix-blend-mode:normal!important}#fx{display:none!important}';
  const endless = (a) => a.effect && a.effect.getComputedTiming().endTime === Infinity; let light = false;
  Q.lite = (on) => { light = on; if (on) (document.head || document.documentElement).appendChild(ls); else ls.remove(); for (const a of document.getAnimations()) if (endless(a)) on ? a.pause() : a.play(); };
  if (lite) { document.addEventListener('DOMContentLoaded', () => Q.lite(true)); setInterval(() => { if (light) for (const a of document.getAnimations()) if (a.playState === 'running' && endless(a)) a.pause(); }, 400); }
  /** 등장 연출을 끝까지 밀어 자리를 잡게 한다 */
  Q.settle = async () => { for (let i = 0; i < 3; i++) { const l = document.getAnimations().filter((a) => a.playState === 'running' && !endless(a)); if (!l.length) break; for (const a of l) try { a.finish(); } catch { /* 끝낼 수 없는 것은 둔다 */ } await new Promise((r) => setTimeout(r, 25)); } };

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
  Q.audit = async (o = {}) => { const r = Q.audit1(o); if ([...ART.values()].every((a) => a.d || a.done)) return r; await Promise.all([...ART.values()].map((a) => a.p.then(() => { a.done = 1; }))); return Q.audit1(o); };
  Q.audit1 = ({ root = '#stage', attrs = true, geo = false } = {}) => {
    if (!css.isConnected) document.head.appendChild(css);
    document.documentElement.classList.add('qa-hit');
    const out = [], rects = []; const stage = $('#stage'), S = stage.getBoundingClientRect(), k = S.width / 1280, top = $(root); if (!top) { document.documentElement.classList.remove('qa-hit'); return [{ k: '열지 못함', el: root, t: '' }]; }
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
      if (seen && hid && by) add('일부 가린 글자', p, t, `${nameOf(by)} 이(가) 가림`, u);
      if (seen && !hid) texts.push({ p, t, rs, u });
    }
    // 글자끼리 겹침
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length; j++) {
      const a = texts[i], b = texts[j]; if (a.u.r <= b.u.l || b.u.r <= a.u.l || a.u.b <= b.u.t || b.u.b <= a.u.t || a.p === b.p || a.p.contains(b.p) || b.p.contains(a.p) || (a.p.parentElement === b.p.parentElement && a.t.length === 1 && b.t.length === 1) || (a.p.closest('.overlay, dialog') !== b.p.closest('.overlay, dialog')) || (inMove(a.p) && a.p.matches('.float-num')) || (inMove(b.p) && b.p.matches('.float-num'))) continue; // 한 글자씩 휘어 놓은 제목의 옆 글자끼리는 뺀다
      for (const r of a.rs) { const q = b.rs.find((s) => Math.min(r.r, s.r) - Math.max(r.l, s.l) > 4 * k && Math.min(r.b, s.b) - Math.max(r.t, s.t) > 4 * k); if (q) { add('겹친 글자', a.p, a.t, `${nameOf(b.p)} "${b.t.slice(0, 24)}" 와`, a.u); break; } }
    }
    for (const e of $$('button, dialog[open], [id$="tip"], .panel, .frame', top)) { if (!Q.shown(e) || opac(e) < 0.2) continue; const r = e.getBoundingClientRect(), m = e.closest('dialog:modal'), b = m ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : S; let s = false; for (let a = e.parentElement; a && a !== stage; a = a.parentElement) if (/auto|scroll|hidden/.test(cs(a).overflowY)) s = true; if (s) continue; if (r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top - 2 || r.bottom > b.bottom + 2) add('무대 밖 요소', e, e.textContent.trim(), `${Math.round(r.left)},${Math.round(r.top)} ~ ${Math.round(r.right)},${Math.round(r.bottom)}`, { l: r.left, r: r.right, t: r.top, b: r.bottom }); }
    for (const im of $$('img', top)) if (im.complete && !im.naturalWidth && im.getAttribute('src')) out.push({ k: '깨진 그림', el: nameOf(im), t: im.src.replace(/^http:\/\/[^/]+/, ''), d: '' });
    if (attrs) for (const e of $$('[title],[placeholder],[aria-label],img[alt]', top)) for (const a of ['title', 'placeholder', 'aria-label', 'alt']) { const v = e.getAttribute(a); if (v && /[A-Za-z]{2,}/.test(v)) add('영문', e, v, a); }
    document.documentElement.classList.remove('qa-hit'); Q.rects = rects; return out;
  };
  Q.mark = () => { const host = $('dialog[open]') || document.body; for (const r of (Q.rects || []).slice(0, 60)) { const m = document.createElement('div'); m.className = 'qa-mark'; const h = host === document.body ? { left: 0, top: 0 } : null; m.style.cssText = `left:${r.l}px;top:${r.t}px;width:${r.r - r.l}px;height:${r.b - r.t}px`; if (h) document.body.appendChild(m); else { m.style.position = 'fixed'; document.body.appendChild(m); } } };
  Q.unmark = () => { for (const m of $$('.qa-mark')) m.remove(); };

  Q.dlgClosed = 0; document.addEventListener('close', () => { Q.dlgClosed++; }, true);
  /** 지금 울리는 배경음 재생기 */
  Q.bgm = () => { const c = window.__HWATU__.audio.cur; return c && (c.el || (c.decks && c.decks[c.act || 0].el)); };

  /** 봇의 판단. 화면으로 둘 때도, 미리 굴려 볼 때도 같은 것을 쓴다 */
  Q.want = (g, i, it) => { const keep = g.isFinal ? 0 : g.rentFor(g.round + 1) * 1.5; return !!it && !it.sold && !/compress|inscribe|burn/.test(it.kind) && g.nyang - it.price >= keep && !(it.kind === 'talisman' && g.talismans.length >= g.slots); };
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
    const W = window.__HWATU__; const idle = await Q.until(() => { const g = W.game; return !W.busy || Q.shown('#scr-result'); }, 15000); const s = W.state(); if (!idle) return { ...s, stuck: true };
    for (const d of $$('dialog[open]')) d.close();
    if (s.screen === 'scr-shop') {
      const g = W.game; await Q.openJar();
      if (buy) { const items = $$('#shop-grid .item'); for (let i = 0; i < items.length; i++) { if (!Q.want(g, i, g.shop.items[i])) continue; $$('#shop-grid .item')[i]?.click(); await Q.wait(20); await Q.openJar(); for (const d of $$('dialog[open]')) d.close(); } }
      const r = g.round; $('#btn-shop-next').click(); await Q.wait(30); if (!W.busy && g.round === r && Q.shown('#scr-shop') && !Q.leaveBroke()) { $('#btn-shop-next').click(); await Q.wait(30); Q.leaveBroke(); } return s;
    }
    if (s.screen !== 'scr-battle') return s;
    if (Q.shown('#btn-lotto-ok')) $('#btn-lotto-ok').click(); else if (Q.shown('#btn-panend-ok')) $('#btn-panend-ok').click();
    else if (s.phase === 'choice') $('#btn-fight').click();
    else if (s.phase === 'gostop') { await Q.until(() => Q.shown('#btn-go'), 3000); $(Q.goOn(W.game, go) ? '#btn-go' : '#btn-stop').click(); }
    else if (s.phase === 'play') await W.botStep();
    await Q.wait(10); return s;
  };
  /** 화면 숫자와 엔진 숫자를 견준다. 다른 것만 돌려준다 */
  Q.numbers = async (ms = 4000) => { const t = performance.now(); let r; while ((r = await Q.numbers1()).length && performance.now() - t < ms) await Q.wait(120); return r; }; // 굴러가는 숫자가 멎을 때까지 기다린다
  Q.numbers1 = async () => {
    const W = window.__HWATU__, g = W.game, { fmt } = await import('/src/core.js'), { piCount } = await import('/src/engine.js'); const bad = [], T = (q) => ($(q) ? $(q).textContent.replace(/\s+/g, ' ').trim() : null);
    const eq = (what, q, want) => { const got = T(q); if (got == null) bad.push(`${what}: 자리 ${q} 가 없다`); else if (got !== String(want)) bad.push(`${what}: 화면 "${got}" · 엔진 "${want}"`); }; const has = (what, q, want) => { const got = T(q); if (got == null) bad.push(`${what}: 자리 ${q} 가 없다`); else if (!got.includes(String(want))) bad.push(`${what}: 화면 "${got.slice(0, 60)}" 에 엔진 값 "${want}" 이 없다`); }; const cnt = (what, got, want) => { if (got !== want) bad.push(`${what}: 화면 ${got} · 엔진 ${want}`); };
    if (Q.shown('#ov-lotto')) { // 상금은 단추를 눌러야 들어온다. 뒤에 깔린 판 숫자는 아직 받기 전이 맞다
      // 고르기 전 저장본을 엔진으로 다시 불러 lottoInfo() 가 알린 상금과 견준다
      const r = g.pan && g.pan.result, { Game } = await import('/src/engine.js'), s = W.info && W.info.name && await (await fetch(`/tools/scenes/${W.info.name}.json`)).json(), was = s && Game.load(s.save); if (was && r) { const won = was.lottoInfo().win[4 - r.rank]; has('로또 상금(lottoInfo)', '#ov-lotto', `+${fmt(won)}냥`); if (r.win !== won) bad.push(`로또 상금: 실제로 준 것 ${r.win} · lottoInfo ${won}`); }
    } else if (Q.shown('#scr-battle')) {
      const p = g.pan, sc = g.score(); eq('생존', '#hud-alive', g.aliveCount + 1); eq('보유 냥', '#hud-nyang', fmt(g.nyang)); eq('남은 덱', '#hud-deck', p.deck.length); has('점수판', '#score-plate', fmt(sc.total));
      for (const [k, n] of [['gwang', p.cap.gwang.length], ['yeol', p.cap.yeol.length], ['tti', p.cap.tti.length], ['pi', piCount(p)]]) { const v = (T(`#cap-${k} .cap-head`) || '').match(/[\d,]+/); cnt({ gwang: '광', yeol: '열', tti: '띠', pi: '피' }[k] + ' 칸', v ? v[0] : null, String(n)); }
      cnt('바닥패', $$('#floor .card').length, p.floor.length); cnt('손패', $$('#hand .card').length, p.hand.length); cnt('탈락 도장', $$('.ghost-grid .gcell.out').length, g.ghosts.filter((x) => x.state !== 'alive').length); cnt('부적', $$('#talisman-bar .tali:not(.empty)').length, (g.talismans || g.relics).length);
      if (Q.shown('#ov-gostop')) { const pv = g.stopPreview(); has('스톱 수금액', '#btn-stop', fmt(pv.sum)); if (pv.bankrupt) has('동시 파산', '#ov-gostop', `${pv.bankrupt}명`); has('지금 배수', '#btn-go', `×${fmt(sc.mult)}`); has('남은 손패', '#ov-gostop', g.canStop() && !document.querySelector('#gostop-risk.danger') ? `${p.hand.length}장` : ''); }
    } else if (Q.shown('#scr-shop')) { has('보유 냥', '#shop-bar', fmt(g.nyang)); has('리롤 값', '#shop-bar', fmt(g.rerollCost())); g.shop.items.forEach((it, i) => { const e = $$('#shop-grid .item')[i], inf = g.itemInfo ? g.itemInfo(it) : null; if (!e) bad.push(`물건 ${i + 1}번이 없다`); else { if (!e.textContent.includes(fmt(it.price))) bad.push(`물건 ${i + 1}번 값이 다르다`); if (inf && !e.textContent.includes(inf.name)) bad.push(`물건 ${i + 1}번 이름 "${inf.name}" 이 없다`); } }); if (!g.isFinal) has('다음 자릿세', '#scr-shop', fmt(g.rentFor(g.round + 1))); }
    else if (Q.shown('#scr-result')) { const s = g.summary(); has('순위', '#scr-result', `${s.rank}위`); has('최고 점수', '#result-stats', fmt(s.stats.bestScore)); has('고', '#result-stats', `${s.stats.bestGo}고`); has('최대 강탈', '#result-stats', fmt(s.stats.maxSteal)); has('파산', '#result-stats', `${s.stats.bankrupt}명`); has('상금', '#result-stats', fmt(s.stats.earned)); }
    return bad;
  };
}

// ───────────────────────── 묶음 ─────────────────────────
const SHOTS = { title: '01_title', storm: '02_storm', lotto: '03_lotto', gostop: '04_gostop', shop: '05_shop', victory: '06_victory', defeat: '07_defeat', normal: '11_normal', settle9: '12_settle9', yeomra: '13_yeomra', lottobust: '14_lottobust', rival: '15_rival', rivalbreak: '16_rivalbreak' };
const META = 'hwatu100_meta_v1';
const fpsText = (f) => (f ? `평균 ${f.avg} · 느린 1% ${f.low1} · 최저 ${f.min} · 멈춤 ${f.stalls}번 ${f.stallMs}ms (게임 코드 탓 ${f.mine}번)` : '재지 못함');
/** 저장해 둔 메타 (튜토리얼 끝냄 · 속도 1) */
const metaWith = (o = {}) => ({ [META]: JSON.stringify({ tutorialDone: true, ...o }) });
const sceneSave = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'scenes', `${name}.json`), 'utf8'));
/** 여러 일을 n 개씩 나란히 */
const lanes = async (list, n, fn) => { const q = list.slice(); await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { while (q.length) await fn(q.shift()); })); };

const GROUPS = {
  // 장면: 진짜 속도로 불러와 찍고, 화면 숫자를 엔진과 견준다
  scenes: {
    ko: '장면', limit: 60,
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
            for (const u of await p.eval('[...document.images].filter((i) => i.complete && !i.naturalWidth && i.getAttribute("src")).map((i) => i.src)')) if (!isLater(u.split('?')[0])) broken.add(u.replace(/^http:\/\/[^/]+/, ''));
            if (n === 'rival') { const m = await p.eval('(() => { const g = __HWATU__.game, w = Object.keys(g.rivalWants()).sort().join(), s = [...document.querySelectorAll("#floor .card.wanted")].map((e) => e.dataset.uid).sort().join(), k = document.querySelectorAll("#threat .rv").length; return (w === s ? "" : `노리는 바닥패: 화면 ${s || "없음"} · 엔진 ${w}`) + (k === g.rivals().length ? "" : ` 앞선 백귀: 화면 ${k} · 엔진 ${g.rivals().length}`); })()'); if (m) nums.push('rival · ' + m); }
            if (n === 'rivalbreak') { // 끊은 한 수를 엔진으로 두고 이어받은 판: 깨진 놈이 쉬는 모습
              await p.eval('(async () => { const s = await (await fetch("/tools/scenes/rivalbreak.json")).json(), { Game } = await import("/src/engine.js"), g = Game.load(s.save); g.playCard(s.play.uid); await __HWATU__.scene("title"); __HWATU__.resume(g.serialize()); return 1; })()'); if (!(await p.until('__Q.shown("#scr-battle") && !__HWATU__.busy', 8000))) throw new Error('끊은 뒤의 판이 서지 않는다'); await sleep(900); await p.shot(SHOTS[n] + '_2'); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${n} 뒤 · ${x}`)); if (!(await p.eval('!!document.querySelector("#threat .rv.off")'))) nums.push('rivalbreak 뒤 · 쉬는 백귀가 화면에 보이지 않는다'); }
            if (n === 'gostop') { await p.eval('document.querySelector("#btn-stop").click(); 1'); if (await p.until('document.querySelector("#ov-count").hidden', 9000)) { await sleep(420); await p.shot('04_gostop_collect'); } }
          });
        } catch (e) { ctx.check(`장면 ${n}`, false, e.message); }
      });
      ctx.check('화면 숫자 = 엔진 숫자', !nums.length, nums); ctx.check('깨진 그림 0', !broken.size, [...broken]);
    },
  },

  // 완주: 봇이 화면을 눌러 한 런을 끝까지 간다
  play: {
    ko: '완주', limit: 75,
    async run(ctx) {
      await withPage(ctx, { fast: 6 }, async (p) => {
        const plan = await p.eval('__Q.plan("qa-play-")'); await p.eval(`window.__HWATU__.start(${JSON.stringify(plan.seed)}); 1`); let steps = 0, st = {}, nP = 0, nums = []; const seen = new Set(), t = Date.now(); const once = async (k, f, ms) => { if (seen.has(k)) return; seen.add(k); await p.eval('__Q.lite(false); 1'); await sleep(ms); await p.shot(f); await p.eval('__Q.lite(true); 1'); nums.push(...(await p.eval('__Q.numbers()')).map((x) => `${k} · ${x}`)); };
        while (Date.now() - t < 65000 * slow && steps < 900) {
          st = await p.eval('window.__HWATU__.state()'); if (st.screen === 'scr-result') break;
          if (!st.busy) { if (st.screen === 'scr-shop') await once('굿당', '10_real_shop', 300); else if (st.phase === 'gostop') await once('고스톱', '09_real_gostop', 350); else if (st.phase === 'play') { nP++; if (nP === 4) await once('판1', '08_real_play1', 400); if (nP === 9) await once('판2', '08_real_play2', 400); } }
          st = await p.eval('__Q.step({ go: 2 })'); steps++; if (st.stuck) break; if (st.screen === 'scr-result') break;
        }
        await p.until('__Q.shown("#scr-result")', 6000); st = await p.eval('window.__HWATU__.state()'); await p.eval('__Q.lite(false); 1'); await sleep(500); await p.shot('07_play_result');
        ctx.check('정산까지 완주', st.screen === 'scr-result', `시드 ${plan.seed} · ${steps}걸음(미리 굴린 값 ${plan.n}) · ${Math.round(sec(t))}초 · ${st.round}라운드 · ${st.over ? st.over.reason : `멈춘 곳 ${st.screen}/${st.phase}${st.busy ? ' (연출 중)' : ''}`}`);
        if (st.screen === 'scr-result') nums.push(...(await p.eval('__Q.numbers()')).map((x) => `정산 · ${x}`));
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
    ko: '글자', limit: 75,
    async run(ctx) {
      const found = new Map(), failed = []; let looks = 0; sweep('text');
      const look = async (p, where, { root, shot = true, wait = 0 } = {}) => {
        if (wait) await sleep(wait); await p.eval('__Q.settle()'); const r = await p.eval(`__Q.audit(${JSON.stringify(root ? { root } : {})})`); looks++; const fresh = note(r, where);
        if (fresh && shot) { await p.eval('__Q.mark(); 1'); await p.shot(`text_${where.replace(/[^\w가-힣]+/g, '_')}`); await p.eval('__Q.unmark(); 1'); }
      };
      const watch = async (p, where) => { const w = await p.eval('__Q.watch("#ov-count")'); looks += w.n; note(w.r, where); if (w.n < 5) throw new Error(`정산 카운팅을 ${w.n}번밖에 못 봤다`); };
      const keyOf = (x) => `${x.k}|${x.el}|${x.k === '작은 글자' ? '' : x.t.replace(/[\d,.]+/g, '#')}`;
      const note = (r, where) => { let fresh = 0;
        for (const x of r) { if (x.k === '깨진 그림' && isLater(x.t)) continue; const key = keyOf(x); const f = found.get(key); if (f) { f.where.add(where); f.n++; } else { found.set(key, { ...x, n: 1, where: new Set([where]) }); fresh++; } } return fresh;
      };
      // 크롬이 기다리던 약속을 치워 버리는 일이 드물게 있다. 그 오류일 때만 같은 화면을 한 번 더 열고, 또 나면 실패다
      const tryDo = async (where, fn, again) => { try { await fn(); } catch (e) { if (!again && /Promise was collected/.test(e.message)) { ctx.note('크롬 오류로 다시 연 화면', where); return tryDo(where, fn, true); } failed.push(`${where}: ${e.message}`); } };
      const mods = `const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]; const W = window.__HWATU__; const [core, view, ov, ev, shop, meta, title, tut, tal, eng, rel, gho, res] = await Promise.all(['core.js', 'battle/view.js', 'battle/overlays.js', 'battle/events.js', 'ui/shop.js', 'ui/meta.js', 'ui/title.js', 'ui/tutorial.js', 'ui/talisman.js', 'engine.js', 'data/relics.js', 'data/ghosts.js', 'ui/result.js'].map((m) => import('/src/' + m)));`;
      const js = (p, body) => p.eval(`(async () => { ${mods} ${body} })()`);
      const longName = `(() => { const r = new eng.Rng(7); let b = ''; for (let i = 0; i < 4000; i++) { const s = gho.ghostName(r, i % 16); if (s.length > b.length) b = s; } return b; })()`;
      const clear = (p) => js(p, `for (const d of $$('dialog[open]')) d.close(); $('#tut').hidden = true; $('#banner').hidden = true; tal.hideTalismanTip(); $('#shop-tip')?.remove(); $('#toast').hidden = true; if ($('#ghost-tip')) $('#ghost-tip').hidden = true; return 1;`);
      const bigMeta = metaWith({ merit: 9999999, vault: 987654321, stakeMax: 5, stake: 5, stats: { runs: 999, wins: 999, bestScore: 2e15, maxSteal: 99999, bestGo: 25, bankrupt: 99999, bestLoop: 14, dailyBest: null } });
      const withDoor = async (fn) => { const d = await openPage(ctx, { query: 'qa=1&mute=1&door=1', wait: false }); try { await d.send('Page.navigate', { url: `http://127.0.0.1:${ctx.port}/?qa=1&mute=1&door=1` }); if (!(await d.until('window.__HWATU__', 9000))) throw new Error('뜨지 않는다'); if (await d.eval('!!document.querySelector("#door")')) await fn(d); } finally { await d.close(); } };
      await withPage(ctx, { store: metaWith() }, async (p) => {
  const mv = (x, y) => p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }), tip = () => p.eval('document.querySelector("#info-tip").hidden ? "숨음" : "떠 있음: " + document.querySelector("#info-tip").textContent.slice(0, 40)');
  const load = async (n) => { await mv(640, 700); await p.eval('window.__S = window.__HWATU__.scene("' + n + '")'); await sleep(600); };
  const mid = (q) => p.eval('(() => { const e = document.querySelector(' + JSON.stringify(q) + '); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()');
  await load('rival');
  for (const q of ['#score-live', '#skulls', '#cap-pi', '#cap-yeol', '#round-plate', '#threat .rv', '.tgt', '#talisman-bar .tali.empty, #talisman-bar .slot, #talisman-bar > :nth-last-child(1)']) { const m = await mid(q); if (!m) { console.log(q, '없음'); continue; } await mv(...m); await sleep(120); const on = await tip(); await mv(640, 690); await sleep(120); console.log('올렸다 떼기', q.slice(0, 40), '|', on, '|', await tip()); }
  const slot = await p.eval('(() => { const bar = document.querySelector("#talisman-bar"); const l = [...bar.children].filter((e) => !e.matches("i") && !e.dataset.uid); const e = l.at(-1); if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, e.className]; })()'); console.log('빈 칸', JSON.stringify(slot));
  if (slot) { await mv(slot[0], slot[1]); await sleep(150); console.log('빈 칸에 올림:', await tip()); await p.eval('import("/src/battle/view.js").then((v) => { v.renderTalismans(true); return 1; })'); await sleep(150); console.log('부적 줄을 다시 그림:', await tip()); await mv(640, 690); await sleep(200); console.log('마우스를 뗌:', await tip()); await sleep(1500); console.log('1.5초 뒤:', await tip());
    await load('rival'); await mv(slot[0], slot[1]); await sleep(150); console.log('--- 진짜 판: 빈 칸에 올림:', await tip()); for (let k = 0; k < 4; k++) { const r = await p.eval('(async () => { const W = __HWATU__, e0 = [...document.querySelectorAll("#talisman-bar > *")].at(-1); const s = await W.botStep(); await __Q.until(() => !W.busy, 15000); return [s, e0.isConnected, W.state().phase]; })()'); console.log('한 수 둠', JSON.stringify(r), await tip()); await mv(640, 690); await sleep(200); console.log('  뗌:', await tip()); await mv(slot[0], slot[1]); await sleep(150); if (r[2] !== 'play') break; } }
}); return;
      const A = () => withPage(ctx, { store: bigMeta }, async (p) => { // 타이틀과 대화 상자
        await tryDo('첫 문', () => withDoor(async (d) => { await d.until('document.querySelector("#door.wait")', 9000); await look(d, '첫 문', { root: '#door', wait: 300 }); }));
        await look(p, '타이틀', { wait: 300 }); await js(p, `W.meta.save = '{}'; title.openTitle(); return 1;`); await look(p, '타이틀 이어하기', { wait: 100 });
        for (const [n, open] of [['시드', `$('#btn-seed').click()`], ['오늘의 로또', `meta.openDailyLotto()`], ['영구 강화', `meta.openPerma()`], ['설정', `meta.openSettings()`], ['놀이법', `$('#dlg-help').showModal()`]]) await tryDo(n, async () => { await js(p, `${open}; return 1;`); await look(p, n, { wait: 80 }); await scrollAll(p, n); await clear(p); });
        for (const seen of [0, 1]) { if (seen) await js(p, `for (const k of ['cards', 'relics', 'jokbo', 'kinds', 'bosses', 'specials']) W.meta.seen[k] = new Proxy({}, { get: () => 9999, has: () => true }); W.meta.unlocked = new Proxy({}, { get: () => 1 }); return 1;`); const tabs = await js(p, `meta.openCodex(); return $$('#codex-tabs button').map((b) => b.textContent);`); for (let i = 0; i < tabs.length; i++) await tryDo('도감 ' + tabs[i], async () => { await js(p, `$$('#codex-tabs button')[${i}].click(); return 1;`); const n = `도감 ${tabs[i]}${seen ? '' : ' (못 본 것)'}`; await look(p, n, { wait: 60 }); await scrollAll(p, n); }); await clear(p); }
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
        await scene('gostop'); await look(p, '고스톱', { wait: 500 }); await scene('storm'); await look(p, '강탈 폭풍');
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
        await tryDo('굿당 모든 물건', async () => { const n = await js(p, `W.__all = [...rel.TALISMANS.map((t, i) => ({ kind: 'talisman', id: t.id, ed: [null, 'foil', 'holo', 'jusa'][i % 4], price: 1.23e12, sold: false })), ...(await import('/src/data/cards.js')).SPECIAL_CARDS.map((c) => ({ kind: 'special', id: c.id, ed: null, price: 88888800, sold: false })), ...['compress', 'inscribe', 'burn'].map((id) => ({ kind: id, id, ed: null, price: 999900, sold: false })), ...(await import('/src/data/growth.js')).BOOKS.map((b) => ({ kind: 'book', id: b.id, ed: null, price: 8.8e12, sold: false })), ...Object.keys((await import('/src/data/growth.js')).JARS).map((id) => ({ kind: 'jar', id, ed: null, price: 8.8e12, sold: false }))]; return Math.ceil(W.__all.length / 6);`); for (let i = 0; i < n; i++) { await js(p, `W.game.nyang = ${i % 2 ? 2.2e15 : 100}; W.game.shop.items = W.__all.slice(${i * 6}, ${i * 6 + 6}); shop.renderShop(); return 1;`); await look(p, '굿당 모든 물건', { shot: i % 6 === 0 }); if (i % 3 === 0) await tips('굿당 쪽지', false); } });
        await tryDo('파산 창', async () => { for (const [ko, js1] of [['하나만 팔면', 'g.nyang = rent - 100;'], ['여럿 팔면', 'g.nyang = Math.max(0, rent - g.talismans.reduce((a, t) => a + Math.max(0, g.sellPrice(t.uid)), 0));'], ['다 팔아도', 'g.nyang = 0; g.talismans.length = 1;'], ['팔 것 없음', 'g.nyang = 0; g.talismans.length = 0;']]) { await scene('shop'); await js(p, `const g = W.game, rent = g.rentBase(g.round + 1); g.talismans = g.talismans.filter((t) => !['piggy', 'thread'].includes(t.id)); ${js1} shop.renderShop(); $('#btn-shop-next').click(); return 1;`); if (!(await p.until('document.querySelector("#dlg-broke[open]")', 1500))) throw new Error(ko + ': 창이 뜨지 않는다'); await look(p, '파산 창 ' + ko, { wait: 150 }); await clear(p); } await scene('shop'); });
        await tryDo('월 고르기', async () => { await js(p, `shop.pickMonth('귀신 덱 압축 — 봉인할 월', '고른 월의 패 80장이 덱에서 사라진다. 남은 월끼리 더 자주 짝이 맞는다. (2·4·8월을 봉인하면 고도리를 못 만든다)', [1]); return 1;`); await look(p, '월 고르기', { wait: 100 }); await clear(p); });
        await tryDo('굿당 칸 꽉 참', async () => { await scene('shop'); await js(p, `const g = W.game; for (const t of rel.TALISMANS.filter((x) => !g.owns(x.id) && !g.shop.items.some((i) => i.id === x.id)).slice(20, 60)) if (g.talismans.length < g.slots) g.addTalisman(t.id); shop.renderShop(); const i = g.shop.items.findIndex((x) => x.kind === 'talisman'); $$('#shop-grid .item')[i].click(); return 1;`); await look(p, '굿당 칸 꽉 참', { wait: 300 }); await clear(p); });
        for (const n of ['victory', 'defeat']) { await scene(n); await look(p, n === 'victory' ? '승리' : '패배', { wait: 700 }); }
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
        await tryDo('출전 고르기', async () => { await js(p, `const s = await (await fetch('/tools/scenes/lotto.json')).json(); W.resume(s.save); return 1;`); await look(p, '출전 고르기', { wait: 300 }); });
        await p.eval('window.__HWATU__.scene("lotto")'); await look(p, '로또 1등', { wait: 200 });
        await tryDo('정산 카운팅', async () => { await p.eval('window.__HWATU__.scene("settle9"); 1'); await watch(p, '정산 카운팅'); });
        await tryDo('정산 큰 수', async () => { await p.eval('window.__HWATU__.scene("title")'); await js(p, `const s = await (await fetch('/tools/scenes/settle9.json')).json(); W.resume((${stressSave})(s.save)); await __Q.until(() => __Q.shown('#btn-stop')); $('#btn-stop').click(); return 1;`); await watch(p, '정산 카운팅 큰 수'); });
      });
      await Promise.all([['타이틀·대화 상자', A], ['전투', B], ['쪽지·현판', E], ['굿당·정산', C], ['로또·카운팅', D], ['단지·합굿·몸주신', F]].map(([n, f]) => f().catch((e) => failed.push(`${n}: ${e.message}`))));
      ctx.check(`모든 화면을 열어 봤다 (${looks}번)`, !failed.length, failed);
      for (const kind of ['상자 넘침', '잘린 글자', '무대 밖 글자', '무대 밖 요소', '겹친 글자', '일부 가린 글자', '작은 글자', '영문', '깨진 그림', '열지 못함']) { const l = [...found.values()].filter((x) => x.k === kind); if (l.length || kind !== '열지 못함') ctx.check(kind, !l.length, l.map((x) => `[${[...x.where].slice(0, 3).join(' / ')}${x.where.size > 3 ? ` 외 ${x.where.size - 3}` : ''}] ${x.el} "${x.t}" ${x.d}`)); }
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
      mid('shop', '굿당에서 산 직후', '__Q.shown("#scr-shop")', `const g = __HWATU__.game, l = g.shop.items, i = l.indexOf(l.filter((x) => x.kind === 'special').sort((a, b) => a.price - b.price)[0]); document.querySelectorAll('#shop-grid .item')[i].click()`, 400); mid('shop', '다음 판에 들어간 직후', '__Q.shown("#scr-shop")', `document.querySelector('#btn-shop-next').click()`, 250); if (fs.existsSync(path.join(ROOT, 'tools/scenes/death.json'))) mid('death', '독박으로 죽는 순간', '__Q.shown("#scr-battle")', `__HWATU__.play(${sceneSave('death').play.uid})`);
      mid('lotto', '출전을 고른 직후', '__Q.shown("#ov-choice")', `document.querySelector('#btn-fight').click()`, 200);
      await lanes(jobs, 4, (f) => f().catch((e) => ctx.check('저장 왕복', false, e.message)));
    },
  },

  // 키보드: 마우스 없이 타이틀에서 정산까지, 그리고 다시 타이틀로
  keys: {
    ko: '키보드', limit: 75,
    async run(ctx) {
      /** 파산 창에서 방향키(안 되면 탭)로 "그래도 들어간다"까지 가서 엔터 */
      const leave = async (p, hit) => { for (let k = 0; k < 24; k++) { if (await p.eval('/그래도 들어간다/.test(document.activeElement?.textContent || "") && !!document.activeElement.closest("#dlg-broke")')) { await hit('Enter'); return p.until('!document.querySelector("#dlg-broke[open]")', 1500); } await hit(k < 12 ? ['Down', 'Right'][k % 2] : 'Tab'); await sleep(30); } return false; };
      /** 자릿세가 모자라면 되묻고, 넉넉하면 바로 들어가는가. 자릿세와 결말은 엔진 값과 견준다 */
      const broke = () => withPage(ctx, { query: 'mute=1', fast: 3, store: metaWith() }, async (p) => {
        const hit = (k) => p.key(...{ N: ['KeyN', 'n', 'n', 78], Esc: ['Escape', 'Escape', null, 27], Enter: ['Enter', 'Enter', '\r', 13], Tab: ['Tab', 'Tab', null, 9], Down: ['ArrowDown', 'ArrowDown', null, 40], Right: ['ArrowRight', 'ArrowRight', null, 39] }[k]); const bad = []; const OPEN = 'document.querySelector("#dlg-broke[open]")';
        /** 굿당 장면에서 가진 냥을 정해진 자릿세(rentBase) + d 로 맞춘다. rentFor 는 가진 냥을 따라가므로 쓰지 않는다. 셈을 바꾸는 복돼지와 삼신 실타래는 뗀다 */
        const at = async (d) => { await p.eval('window.__S = window.__HWATU__.scene("shop")'); await p.until('__Q.shown("#scr-shop") && !__HWATU__.busy', 6000); return p.eval(`(async () => { const g = __HWATU__.game; g.talismans = g.talismans.filter((t) => !['piggy', 'thread'].includes(t.id)); g.nyang = g.rentBase(g.round + 1) + (${d}); (await import('/src/ui/shop.js')).renderShop(); return g.round; })()`); };
        for (const [ko, d] of [['1냥 모자랄 때', -1], ['한 푼도 없을 때', '-g.rentBase(g.round + 1)']]) { await at(d); await hit('N'); if (!(await p.until(OPEN, 1500))) { bad.push(`${ko} N 을 눌러도 파산 창이 뜨지 않는다`); continue; }
          const r = await p.eval('__HWATU__.game.round'); await hit('Esc'); if (!(await p.until('!' + OPEN, 1500))) bad.push(`${ko} 파산 창이 ESC 로 닫히지 않는다`); await sleep(120); if (!(await p.eval(`__Q.shown("#scr-shop") && __HWATU__.game.round === ${r} && !__HWATU__.game.over`))) bad.push(`${ko} ESC 로 닫았는데 굿당에 남지 않는다`); }
        await hit('N'); if (!(await p.until(OPEN, 1500))) bad.push('닫은 뒤 다시 N 을 누르면 파산 창이 뜨지 않는다'); else if (!(await leave(p, hit))) bad.push('키보드로 "그래도 들어간다"를 고를 수 없다'); else if (!(await p.until('__HWATU__.game.over && !__HWATU__.game.over.win && __Q.shown("#scr-result")', 9000))) bad.push('그래도 들어갔는데 파산 정산이 나오지 않는다');
        for (const [ko, d] of [['자릿세와 꼭 같을 때', 0], ['넉넉할 때', 50000]]) { const r = await at(d); await hit('N'); if (!(await p.until(`${OPEN} || __HWATU__.game.round > ${r}`, 3000))) bad.push(`${ko} N 을 눌러도 들어가지 않는다`); else if (await p.eval('!!' + OPEN)) bad.push(`${ko}도 파산 창이 뜬다`); }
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
          const plan = await p.eval('(async () => { const r = await __Q.plan("7", { go: 0, lo: 25, hi: 45, buy: false }); localStorage.clear(); return r; })()'); await p.reload(); await reach('#btn-start'); await p.eval(`(() => { const r = Math.random, W = __HWATU__, g = W.game; Math.random = () => (W.game !== g ? (Math.random = r)() : ${plan.seed} / 1e9 + 1e-12); })()`); await hit('Enter'); } let last = '', lastT = Date.now(), end = null, shops = 0, plays = 0, bought = 0; const t = Date.now();
        while (Date.now() - t < 62000 * slow) {
          const s = await p.eval(`(() => { const W = __HWATU__, S = __Q.shown, g = W.game; return { ...W.state(), hand: g && g.pan ? g.pan.hand.length : 0, go: g && g.pan ? g.pan.go : 0, can: g && g.pan ? g.canStop() : 0, tut: S('#tut'), dlg: !!document.querySelector('dialog[open]'), ch: S('#ov-choice'), gs: S('#ov-gostop'), cnt: S('#ov-count'), lot: S('#btn-lotto-ok'), pe: S('#btn-panend-ok'), jar: S('#jar'), gd: S('#guardian'), broke: !!document.querySelector('#dlg-broke[open]') }; })()`); const key = JSON.stringify([s.screen, s.phase, s.round, s.hand, s.go, s.tut, s.dlg, s.pe, s.cnt, s.gs, s.nyang, s.jar, s.gd]); if (key !== last) { last = key; lastT = Date.now(); } else if (Date.now() - lastT > 7000 * slow) { await p.shot('keys_stuck'); problems.push(`여기서 키보드로 더 나아가지 못한다: ${s.screen}/${s.phase}${s.busy ? ' (연출 중)' : ''}${s.tut ? ' 길잡이' : ''}${s.dlg ? ' 대화 상자' : ''}${s.jar ? ' 단지' : ''}${s.gd ? ' 몸주신' : ''}`); break; }
          if (s.screen === 'scr-result') { end = s; break; }
          if (s.tut || s.gd || s.jar) { await hit('Enter'); await sleep(60); continue; } // 단지: 재촉 → 고르기, 꽉 찼으면 팔고 받기까지 엔터로 된다
          if (s.screen === 'scr-shop') { if (s.broke) { if (!(await leave(p, hit))) { problems.push('파산 창에서 키보드로 "그래도 들어간다"를 고를 수 없다'); break; } await sleep(150); continue; } if (s.busy) { await sleep(40); continue; } if (s.dlg) { await hit('Esc'); await sleep(60); continue; } if (!shops++ || !bought) { // 방향키로 살 수 있는 물건까지 가서 엔터
              const sold = () => p.eval('__HWATU__.game.shop.items.filter((x) => x.sold).length'); const i = await p.eval('(() => { const g = __HWATU__.game; return g.shop.items.findIndex((x, i) => __Q.want(g, i, x)); })()');
              if (i >= 0) { const n = await sold(); let on = false; for (let k = 0; k < 14 && !on; k++) { on = await p.eval(`document.querySelectorAll('#shop-grid .item')[${i}].classList.contains('sel') || document.querySelectorAll('#shop-grid .item')[${i}].contains(document.activeElement)`); if (!on) await hit(await p.eval(`(() => { const a = document.querySelector('#scr-shop .sel'), b = document.querySelectorAll('#shop-grid .item')[${i}]; if (!a) return 'Right'; const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(), dx = q.x + q.width / 2 - r.x - r.width / 2, dy = q.y + q.height / 2 - r.y - r.height / 2; return Math.abs(dy) > q.height / 2 ? (dy > 0 ? 'Down' : 'Up') : dx > 0 ? 'Right' : 'Left'; })()`)); await sleep(30); } if (!on) problems.push('굿당에서 방향키로 물건에 닿지 못한다'); else { await hit('Enter'); await sleep(250); if ((await sold()) > n) bought++; else problems.push('굿당에서 엔터로 물건을 살 수 없다'); } } }
            await hit('N'); await sleep(150); continue; }
          if (s.ch) await hit('Enter'); else if (s.lot || s.pe) await hit('Enter'); else if (s.cnt) { await hit('Space'); await sleep(120); }
          else if (s.gs && !s.busy) await hit(s.can ? 'S' : 'G');
          else if (s.phase === 'play' && !s.busy) { plays++; if (plays === 2) { const closed = await p.eval('__Q.dlgClosed'); let up = false; for (let k = 0; k < 3 && !up; k++) { await p.until('!__HWATU__.busy', 4000); await hit('Esc'); up = await p.until('document.querySelector("dialog[open]")', 700); } /* 연출 중의 ESC 는 원래 듣지 않는다 */ if (!up) problems.push((await p.eval('__Q.dlgClosed')) > closed ? '판에서 ESC 를 누르면 설정이 열리자마자 닫힌다(같은 키가 창까지 닫는다)' : '판에서 ESC 로 설정이 열리지 않는다'); else { await hit('Esc'); if (!(await p.until('!document.querySelector("dialog[open]")', 1200))) { problems.push('설정이 ESC 로 닫히지 않는다'); await p.eval('for (const d of document.querySelectorAll("dialog[open]")) d.close(); 1'); } } await hit('E'); if (!(await p.until('__HWATU__.game.target === "counter"', 800))) problems.push('E 키로 조준이 바뀌지 않는다'); } await hit(plays % 3 === 1 ? 'One' : 'Space'); }
          await sleep(35);
        }
        ctx.check('키보드만으로 타이틀 → 정산', !!end, end ? `${end.round}라운드 · 패 ${plays}번 · 굿당 ${shops}번 · 산 것 ${bought}개` : problems.at(-1) || '시간 초과'); if (end) { const home = () => p.eval('__Q.shown("#scr-title")'); await hit('Enter'); for (let i = 0; i < 6 && !(await home()); i++) { await sleep(700); if ((await reach('#btn-to-title')) < 0) break; await hit('Enter'); await sleep(200); } if (!(await home())) { problems.push(`정산에서 엔터로 타이틀에 돌아가지 못한다 (고른 단추 ${await at()})`); await p.shot('keys_stuck'); } } ctx.check('키보드 불편', !problems.length, [...new Set(problems)]); ctx.note('누른 키', Object.entries(used).map(([k, n]) => `${k} ${n}`).join(' · '));
      });
      await side;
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
    ko: '오래 돌리기', limit: 80,
    async run(ctx) {
      const secs = +opt('soak', 42);
      await withPage(ctx, { fast: 4 }, async (p) => {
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
        const f = await p.eval('__Q.frStop()'); ctx.data.rows = rows; ctx.data.took = took; ctx.check('멈추지 않고 이어진다', !stuck && runs >= 3, stuck ? `멈춘 곳 ${stuck}` : `${runs}런 · ${steps}걸음 · ${Math.round(sec(t))}초`);
        const use = rows.slice(1), n = use.length - 1; const low = (l, k) => Math.min(...l.map((r) => r[k])), per = (k) => (n > 1 ? (low(use.slice(-2), k) - low(use.slice(0, 2), k)) / (n - 1) : n > 0 ? (use.at(-1)[k] - use[0][k]) / n : 0); // 치우기 직전에 재면 튀므로 이웃한 두 번 가운데 낮은 쪽으로 견준다
         const line = (k, u = '') => `${rows.map((r) => r[k]).join(' → ')}${u} (런마다 ${per(k) >= 0 ? '+' : ''}${per(k).toFixed(1)})`;
        // 첫 런은 그림과 목록을 처음 싣는 몫이라 뺀다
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
      ctx.data.fps = rows; for (const [ko, f] of Object.entries(rows)) ctx.check(`${ko}: 초당 화면 수 평균 55 이상`, f && f.avg >= 55, `${fpsText(f)}${f && f.avg < 55 && idle[ko] < 58 ? ` — 판정 보류: 가벼운 비교 탭도 ${idle[ko]}. 공용 크롬이 붐빈다. 한가할 때 frames 만 다시` : ` · 빈 탭 ${idle[ko]}`}`); for (const [ko, f] of Object.entries(rows)) ctx.note(ko, `${fpsText(f)} · 빈 탭 ${idle[ko]}`); const mine = Object.entries(rows).filter(([, f]) => f && f.mine > 0); ctx.check('게임 코드 때문에 50ms 넘게 멈춘 화면 0', !mine.length, mine.map(([k, f]) => `${k}: ${f.mine}번 (가장 길게 ${f.worstMs}ms)${idle[k] < 58 ? ` — 판정 보류: 빈 탭도 ${idle[k]}` : ''}`));
    },
  },
};

// ───────────────────────── 실행 ─────────────────────────
const wide = (s) => [...String(s)].reduce((a, c) => a + (c.charCodeAt(0) > 0x10ff ? 2 : 1), 0); const pad = (s, n) => String(s) + ' '.repeat(Math.max(0, n - wide(s)));
/** 공용 크롬이 지금 얼마나 붐비는가: 빈 탭 하나의 초당 화면 수. 제한 시간을 그만큼 늘려, 느려서 진 것을 게임 탓으로 적지 않는다 */
let slow = 1, bareFps = 0;
async function crowd() { const ctx = { name: '', ko: '', port: PORT, errors: [], shots: [] }; const p = await openPage(ctx, { wait: false }); try { bareFps = await p.eval('new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; const d = performance.now() - t; d < 800 ? requestAnimationFrame(f) : r(+(n * 1000 / d).toFixed(1)); }; requestAnimationFrame(f); })'); } finally { await p.close(); } slow = Math.min(3, Math.max(1, 50 / Math.max(1, bareFps))); if (!opt('json', false)) console.log(`공용 크롬: 빈 탭 초당 ${bareFps}장${slow > 1.3 ? ` — 붐빈다. 제한 시간을 ${slow.toFixed(1)}배로 늘린다` : ''}`); }
async function runGroup(name, port, together) {
  const G = GROUPS[name], t = Date.now(); const ctx = { name, ko: G.ko, port, together, rank: ['play', 'soak', 'keys', 'text', 'audio', 'scenes', 'sizes', 'save'].indexOf(name), checks: [], notes: [], shots: [], errors: [], data: {}, check(n, ok, detail = '') { ctx.checks.push({ name: n, ok: !!ok, detail }); }, note(n, detail) { ctx.notes.push({ name: n, detail }); } };
  let timer; try { await Promise.race([G.run(ctx), new Promise((_, rej) => { const lim = Math.round((together ? 120 : G.limit) * slow * (TABS < 4 ? 2.5 : 1)); timer = setTimeout(() => rej(new Error(`${lim}초 안에 끝나지 않았다${slow > 1.3 ? ` (공용 크롬이 붐볐다: 빈 탭 초당 ${bareFps}장)` : ''}`)), lim * 1000); })]); } catch (e) { ctx.check('묶음이 끝까지 돌았다', false, e.message); } finally { clearTimeout(timer); }
  const errs = new Map(); for (const e of ctx.errors) errs.set(e, (errs.get(e) || 0) + 1); ctx.errors = [...errs].map(([e, n]) => (n > 1 ? `${e} (${n}번)` : e)); ctx.check('콘솔·네트워크 오류 0', !ctx.errors.length, ctx.errors);
  const ok = ctx.checks.every((c) => c.ok); if (!opt('json', false)) console.log(`${sec().toFixed(0).padStart(4)}초  ${G.ko} ${ok ? '통과' : '실패'}`);
  return { ...ctx, ko: G.ko, sec: +sec(t).toFixed(1), ok };
}
async function shutdown() { await Promise.all([...pages].map((p) => p.close().catch(() => {}))); if (server) await server.terminate(); }
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) process.on(s, () => { shutdown().finally(() => process.exit(130)); });

/** 지난번에 남긴 표시 그림을 치운다. 이 꼬리표로 이 도구가 만든 것만 */
const sweep = (kind) => { for (const f of fs.readdirSync(QA)) if (f.startsWith(`${tag}_${kind}_`) && f.endsWith('.png')) fs.unlinkSync(path.join(QA, f)); };
const names = mode === 'all' ? Object.keys(GROUPS) : mode.split(','); const unknown = names.filter((n) => !GROUPS[n]);
if (unknown.length) { console.error(`모르는 묶음: ${unknown.join(', ')}\n쓸 수 있는 묶음: all, ${Object.keys(GROUPS).join(', ')}`); process.exit(2); }
const guard = setTimeout(() => { console.error('전체 제한 시간 7분을 넘겨 멈춘다'); shutdown().finally(() => process.exit(2)); }, 420000);
const TABS = Math.max(names.includes('frames') ? 2 : 1, +opt('tabs', 9) || 9); seats.free = TABS; // 화면 속도는 비교 탭이 있어 둘은 있어야 한다
let results = [];
try {
  const first = names.filter((n) => !GROUPS[n].alone), last = names.filter((n) => GROUPS[n].alone); const ports = {}; let main = true;
  for (const n of [...first, ...last]) { ports[n] = main || GROUPS[n].alone ? PORT : 0; main = false; } await serve(PORT); await crowd(); await Promise.all(names.filter((n) => !ports[n]).map(async (n) => { ports[n] = await serveAny(); }));
  results = await Promise.all(first.map((n) => runGroup(n, ports[n], first.length > 1))); for (const n of last) results.push(await runGroup(n, ports[n], false));
} finally { clearTimeout(guard); await shutdown(); }

const art = [...missingArt].sort(); const allOk = results.length > 0 && results.every((r) => r.ok) && !strayArt.size && !(FINAL && art.length);
const report = { tag, mode, final: FINAL, allOk, sec: +sec().toFixed(1), at: new Date().toISOString(), bareFps, missingArt: art, strayArt: Object.fromEntries([...strayArt].sort().map(([k, v]) => [k, [...v]])), groups: results.map(({ name, ko, port, sec: s, ok, checks, notes, errors, shots, data }) => ({ name, ko, port, sec: s, ok, checks, notes, errors, shots, data })), checks: results.flatMap((r) => r.checks.map((c) => ({ ...c, name: `${r.ko} · ${c.name}` }))), shots: results.flatMap((r) => r.shots), errors: results.flatMap((r) => r.errors) };
fs.writeFileSync(path.join(QA, `${tag}_report.json`), JSON.stringify(report, null, 1));
if (opt('json', false)) console.log(JSON.stringify(report, null, 1));
else {
  console.log(`\n${pad('묶음', 14)}${pad('결과', 8)}${pad('검사', 10)}${pad('시간', 8)}포트`); for (const r of results) console.log(`${pad(r.ko, 14)}${pad(r.ok ? '통과' : '실패', 8)}${pad(`${r.checks.filter((c) => c.ok).length}/${r.checks.length}`, 10)}${pad(r.sec + '초', 8)}${r.port}`);
  for (const r of results) { const f = r.checks.filter((c) => !c.ok); if (f.length) console.log(`\n■ ${r.ko}`); for (const c of f) { const d = Array.isArray(c.detail) ? c.detail : c.detail ? [c.detail] : []; console.log(`  ✕ ${c.name}${Array.isArray(c.detail) && d.length > 1 ? ` (${d.length}건)` : ''}`); for (const x of d.slice(0, 12)) console.log(`      ${typeof x === 'string' ? x : JSON.stringify(x)}`); if (d.length > 12) console.log(`      … 나머지 ${d.length - 12}건은 보고서 파일에`); } for (const n of r.notes) console.log(`  · ${r.ko} — ${n.name}: ${n.detail}`); }
  if (strayArt.size) console.log(`\n✕ 계약서와 설계 문서에 없는 파일을 부른다 ${strayArt.size}개 (실패): ${[...strayArt.keys()].sort().join(', ')}`);
  console.log(`\n아직 없는 그림 ${art.length}장${FINAL ? ' (최종 판정에서는 실패)' : ' (오류로 세지 않음)'}${art.length ? `: ${art.slice(0, 6).join(', ')}${art.length > 6 ? ' …' : ''}` : ''}`); console.log(`${allOk ? '전부 통과' : '실패 있음'} · ${sec().toFixed(1)}초 · 그림 ${report.shots.length}장 · qa/${tag}_report.json`);
}
process.exitCode = allOk ? 0 : 1;
