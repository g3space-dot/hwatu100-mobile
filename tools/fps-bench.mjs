#!/usr/bin/env node
/**
 * 이펙트 성능·안전 측정 도구 (R-049: 공용 크롬 :9222 격리 컨텍스트 · 히든 · 음소거 · 자기 탭만 정리)
 *
 *   node tools/fps-bench.mjs --port 4724                 장면별 초당 화면 수 + 그리기 시간 표
 *   node tools/fps-bench.mjs --port 4724 --checks        clear()·숨김 복귀·누수·콘솔 오류 검사
 *   node tools/fps-bench.mjs --port 4724 --shots vfx     장면 캡처 qa/vfx_*.png
 *   옵션  --vfx <파일>   src/vfx.js 대신 이 파일을 끼워 잰다 (고치기 전/후 비교)
 *         --bare         게임 화면 없이 캔버스만 띄워 잰다 (다른 세션이 화면 코드를 고치는 중일 때)
 *         --json <파일>  결과를 JSON 으로도 남긴다
 *         --root <폴더>  그 폴더의 게임을 잰다 (기본은 이 도구가 든 폴더)
 *
 * 검사 줄(qa-lock)을 선다. 재기 앞뒤에 빈 탭의 속도와 셈 장치를 재고, 재는 동안 셈을 쓴 다른 프로그램을 결과에 함께 적는다.
 * "다른 부하" 가 적힌 값은 이 PC 가 한가할 때 다시 재야 게임의 값으로 믿을 수 있다.
 *
 * 숫자 읽는 법
 *   그리기(명령)  : 한 화면을 그리는 자바스크립트가 메인 스레드를 잡은 시간
 *   그리기(완료)  : 같은 장면을 눈에 보이지 않게 연달아 그리고 GPU 가 끝낼 때까지 기다린 시간 ÷ 장수. 주된 판단 기준
 *   초당 화면 수  : 같은 크롬을 여러 세션이 쓰므로 참고값
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { Worker } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { qaLock, ledger, cpuLoad, freeGB } from './qa-lock.mjs';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf('--' + k); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const HOME = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ROOT = path.resolve(String(opt('root', HOME)));
const PORT = +opt('port', 4724);
const VFX_FILE = opt('vfx', null);
const BARE = !!opt('bare', false);
const SHOTS = opt('shots', null);
const CHECKS = !!opt('checks', false);
const ONLY = opt('only', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ORIGIN = `http://127.0.0.1:${PORT}`;
const BARE_HTML = `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0;background:#1a0a10"><canvas id="fx" width="1280" height="720"></canvas>
<script type="module">import { Vfx } from '/src/vfx.js'; const vfx = new Vfx(document.querySelector('#fx')); window.__HWATU__ = { vfx, ready: () => true, start() {}, state: () => ({}) };</script>`;

async function openPage(url) {
  const ver = await (await fetch('http://127.0.0.1:9222/json/version')).json();
  const ws = new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = () => rej(new Error('CDP :9222 연결 실패')); });
  let id = 0; const waiting = new Map(); const errors = []; let sessionId = null;
  const rawSend = (method, params = {}, sid) => new Promise((res, rej) => { waiting.set(++id, { res, rej }); ws.send(JSON.stringify({ id, method, params, sessionId: sid })); });
  const send = (m, p) => rawSend(m, p, sessionId);
  const fulfil = (requestId, type, body) => send('Fetch.fulfillRequest', { requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: type }], body: Buffer.from(body).toString('base64') });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id) { const p = waiting.get(m.id); waiting.delete(m.id); if (p) (m.error ? p.rej(new Error(m.error.message)) : p.res(m.result)); return; }
    if (m.method === 'Fetch.requestPaused') {
      const u = m.params.request.url;
      const p = u.includes('/__bare__') ? fulfil(m.params.requestId, 'text/html; charset=utf-8', BARE_HTML)
        : VFX_FILE && u.includes('/src/vfx.js') ? fulfil(m.params.requestId, 'application/javascript; charset=utf-8', fs.readFileSync(VFX_FILE))
          : send('Fetch.continueRequest', { requestId: m.params.requestId });
      p.catch(() => {}); return;
    }
    if (m.method === 'Runtime.exceptionThrown') errors.push('exception: ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
    else if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push('console: ' + m.params.args.map((a) => a.value ?? a.description).join(' '));
    else if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) errors.push(`http ${m.params.response.status}: ${m.params.response.url}`);
  };
  const { browserContextId } = await rawSend('Target.createBrowserContext', { disposeOnDetach: true }); book.add(browserContextId);
  const { targetId } = await rawSend('Target.createTarget', { url: 'about:blank', browserContextId, background: true });
  ({ sessionId } = await rawSend('Target.attachToTarget', { targetId, flatten: true }));
  await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Network.enable')]);
  await send('Fetch.enable', { patterns: [{ urlPattern: '*/src/vfx.js*' }, { urlPattern: '*/__bare__*' }] });
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url });
  return {
    errors,
    async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
    async shot(file) { const { data } = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(data, 'base64')); return file; },
    async close() { if (ws.readyState !== 1) return; /* 이미 닫았다. 닫힌 줄에 보내면 답이 영영 오지 않는다 */ await rawSend('Target.disposeBrowserContext', { browserContextId }).then(() => book.drop(browserContextId), () => {}); ws.close(); },
  };
}

/** 페이지 안에서 도는 측정기. 옛 vfx 와 새 vfx 를 같은 방법으로 부른다. */
function installBench() {
  const V = window.__HWATU__.vfx;
  const caps = { x: 526, y: 679 }, plate = { x: 1142, y: 664 }, purse = { x: 1010, y: 26 };
  // 사방 백귀 99명의 자리 (위 27 + 왼쪽 36 + 오른쪽 36)
  const spots = [];
  for (let i = 0; i < 27; i++) spots.push({ x: 30 + i * 47, y: 73 });
  for (let r = 0; r < 9; r++) for (let c = 0; c < 4; c++) { spots.push({ x: 30 + c * 47, y: 122 + r * 49 }); spots.push({ x: 1109 + c * 47, y: 122 + r * 49 }); }
  // 실제 게임과 같은 화면 요소가 있으면 그 자리를 쓴다
  const box = (s) => { const n = document.querySelector(s); if (!n) return null; const r = n.getBoundingClientRect(); return r.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null; };
  Object.assign(caps, box('#cap-pi') || {}); Object.assign(plate, box('#score-plate') || {}); Object.assign(purse, box('#hud-nyang') || {});
  const storm = () => spots.slice(0, 99).forEach((p) => V.stream('pi', p, caps, { delay: 60 + Math.random() * 520, dur: 520, size: 20 + Math.random() * 14 }));
  const scenes = {
    idle: { name: '평소(불티만)', every: 1e9, start() { V.setEmbers(0.05); }, fire() {} },
    storm: { name: '99줄기 강탈', every: 700, start() { V.setEmbers(0.05); }, fire: storm },
    go5: { name: '고 5단계', every: 1500, start() { V.setEmbers(0.43); V.setScoreAnchor?.({ x: 1012, y: 614, w: 256 }); V.scoreFire?.(5); V.heat?.(3); }, fire() { V.flameLine(340, 235, 600, 11, 80, 1600); for (let k = 0; k < 38; k++) V.stream('coin', spots[(k * 7) % 99], plate, { delay: k * 26, dur: 1500, size: 26 }); } },
    talisman: { name: '부적 9장 연쇄', every: 1000, start() { V.setEmbers(0.05); }, fire() { for (let k = 0; k < 9; k++) setTimeout(() => (V.talismanFire ? V.talismanFire(416 + k * 56, 139, { rarity: 1 + (k % 4), big: k === 8 }) : V.burst(416 + k * 56, 139, 14, 'soul', 16)), k * 100); } },
    victory: { name: '승리 폭죽', every: 480, start() { V.setEmbers(0.25); }, fire() { V.explosion(240 + Math.random() * 800, 120 + Math.random() * 260, 280); V.burst(340 + Math.random() * 600, 200 + Math.random() * 200, 30, 'coin', 22); } },
  };
  const reset = () => { V.clear(); V.scoreFire?.(0); V.heat?.(0); V.speed = 1; };
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  window.__BENCH__ = {
    V, scenes, spots, caps, plate, purse, reset, storm,
    /** 실제 화면 흐름 그대로 ms 동안 돌리며 화면 간격과 명령 시간을 모은다 */
    async live(key, ms) {
      const s = scenes[key]; reset(); s.start(); const orig = V._loop; const cost = [], gap = []; let last = 0;
      V._loop = (t) => { const a = performance.now(); if (last) gap.push(a - last); last = a; orig(t); cost.push(performance.now() - a); };
      s.fire(); const iv = setInterval(() => s.fire(), s.every);
      await new Promise((r) => setTimeout(r, ms)); clearInterval(iv); V._loop = orig;
      gap.splice(0, 3); cost.splice(0, 3); const g = [...gap].sort((a, b) => b - a), c = [...cost].sort((a, b) => b - a); const n1 = Math.max(1, Math.ceil(g.length / 100));
      const out = { frames: gap.length, fpsAvg: 1000 / (sum(gap) / gap.length), fpsLow1: 1000 / (sum(g.slice(0, n1)) / n1), fpsMin: 1000 / g[0], jsAvg: sum(cost) / cost.length, jsP99: c[n1 - 1], jsMax: c[0] };
      await new Promise((r) => setTimeout(r, 60)); reset(); return out;
    },
    /** 가짜 시계로 n 장을 연달아 그리고, 매 장을 누적 캔버스에 옮겨 실제로 그려지게 한 뒤 GPU 완료까지 기다린다 */
    async full(key, n) {
      const s = scenes[key]; reset(); await new Promise((r) => setTimeout(r, 50));
      const acc = document.createElement('canvas'); acc.width = 1280; acc.height = 720; const ax = acc.getContext('2d');
      const raf = window.requestAnimationFrame, st = window.setTimeout; const q = []; let clock = 0;
      window.requestAnimationFrame = () => 0; window.setTimeout = (f, d) => { q.push({ f, at: clock + (d || 0) }); return 0; };
      const t0 = V._last ?? performance.now(); let total = 0, base = 0, peak = 0;
      const pass = (draw) => { const a = performance.now(); for (let i = 0; i < n; i++) { if (draw) { clock = i * 16.7; if (i % Math.max(1, Math.round(s.every / 16.7)) === 0) s.fire(); for (let j = q.length - 1; j >= 0; j--) if (q[j].at <= clock) q.splice(j, 1)[0].f(); V._loop(t0 + (i + 1) * 16.7); peak = Math.max(peak, V.count ? V.count() : V.items.length + V.flames.length + V.embers.length); } ax.drawImage(V.cv, 0, 0); } ax.getImageData(0, 0, 1, 1); return performance.now() - a; };
      try { ax.drawImage(V.cv, 0, 0); s.start(); total = pass(true); base = pass(false); } finally { window.requestAnimationFrame = raf; window.setTimeout = st; V._last = performance.now(); }
      reset(); return { fullMs: (total - base) / n, peak };
    },
  };
  return true;
}

/** 재는 동안 이 PC 에서 셈을 쓴 다른 프로그램. 파워셸 하나를 띄워 두고 앞뒤 두 번만 센다. 크롬과 이 도구는 뺀다 */
function rivals() {
  const c = spawn('powershell', ['-NoProfile', '-Command', "$me=" + process.pid + "; function Snap { $h=@{}; foreach($p in Get-Process){ if($p.Id -ne $me -and $p.Id -ne $PID -and $p.Id -ne 0 -and $p.CPU){ $h[$p.Id]=@($p.ProcessName,$p.CPU) } }; $h }; $a=Snap; $t=Get-Date; [Console]::Out.WriteLine('go'); [void][Console]::In.ReadLine(); $b=Snap; $s=((Get-Date)-$t).TotalSeconds; foreach($k in $b.Keys){ $x=0; if($a.ContainsKey($k)){$x=$a[$k][1]}; $v=($b[$k][1]-$x)/$s; if($v -ge 0.3){ [Console]::Out.WriteLine(('{0} {1} {2:n2}' -f $b[$k][0],$k,$v)) } }"], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  let out = '', ready; const up = new Promise((r) => { ready = r; }), done = new Promise((r) => { c.on('close', r); c.on('error', () => { ready(); r(); }); }); c.stdout.on('data', (d) => { out += d; if (/go/.test(out)) ready(); });
  return { up, async end() { c.stdin.end('\n'); await done; return out.split(/\r?\n/).slice(1).filter(Boolean).map((l) => { const [cores, pid, ...n] = l.split(' ').reverse(); return { name: n.reverse().join(' '), pid: +pid, cores: +cores }; }).filter((x) => x.name !== 'chrome').sort((a, b) => b.cores - a.cores); } };
}
/** 빈 탭의 초당 화면 수. 이것까지 느리면 게임이 아니라 크롬이나 PC 가 붐비는 것이다 */
async function bareTab() { const p = await openPage('about:blank'); try { await sleep(300); return await p.eval('new Promise((r) => { let n = 0, last = 0, worst = 0; const t = performance.now(), f = (x) => { if (last) worst = Math.max(worst, x - last); last = x; n++; const d = performance.now() - t; d < 1500 ? requestAnimationFrame(f) : r({ fps: +(n * 1000 / d).toFixed(1), worstMs: +worst.toFixed(1) }); }; requestAnimationFrame(f); })'); } finally { await p.close(); } }

/** 무엇이 멈추든 자리를 오래 쥐지 않는다. 차례를 얻은 때부터 센다 */
const book = ledger('fps-bench'), free = await qaLock('fps-bench').catch((e) => { console.error(e.message); process.exit(e.code === 'LOWMEM' ? 4 : 1); });
setTimeout(() => { console.error('제한 시간 6분을 넘겨 멈춘다'); process.exit(2); }, 360000).unref();
// 이미 같은 포트에 서버가 떠 있으면 그것을 쓰고, 끝날 때 끄지 않는다 (조각을 나눠 동시에 돌릴 때)
const alive = await fetch(ORIGIN).then((r) => r.ok, () => false);
const server = alive ? { terminate() {} } : new Worker(path.join(ROOT, 'serve.mjs'), { argv: ['--port', String(PORT)], stdout: true, stderr: true }); // 스레드라 이 도구가 어떻게 끝나든 함께 꺼진다
if (alive) console.log(`포트 ${PORT} 에 이미 떠 있는 서버를 쓴다. 그 서버가 내주는 판을 잰다`); else server.on('error', () => {});
let page, rv = null; const result = { at: new Date().toISOString(), vfx: VFX_FILE || 'src/vfx.js', bare: BARE, scenes: {}, checks: [], errors: [] };
const t00 = Date.now();
try {
  for (let i = 0; i < 50; i++) { try { if ((await fetch(ORIGIN)).ok) break; } catch { /* 서버 뜨는 중 */ } await sleep(120); }
  const load = result.load = { before: { cpu: +(await cpuLoad()).toFixed(2), bare: await bareTab(), freeGB: freeGB() } }; if (!SHOTS && !CHECKS) { rv = rivals(); await rv.up; }
  page = await openPage(BARE ? `${ORIGIN}/__bare__` : `${ORIGIN}/?qa=1&mute=1`);
  let ok = false; for (let i = 0; i < 100 && !ok; i++) { ok = await page.eval('!!(window.__HWATU__ && window.__HWATU__.ready())').catch(() => false); if (!ok) await sleep(150); }
  if (!ok) throw new Error('게임이 뜨지 않았다 (다른 세션이 화면 코드를 고치는 중이면 --bare 로 다시): ' + page.errors.slice(0, 3).join(' | '));
  if (!BARE) { await page.eval('window.__HWATU__.start("fps-bench"); 1'); await sleep(900); await page.eval('document.querySelector("#btn-fight")?.click(); 1'); await sleep(300); }
  await page.eval(`(${installBench.toString()})()`); await sleep(300);

  if (SHOTS) {
    const dir = path.join(HOME, 'qa'); const tag = SHOTS === true ? 'vfx' : SHOTS;
    const want = (k) => !ONLY || String(ONLY).split(',').includes(k);
    /** 연출을 시작하고 at 밀리초마다 입자를 얼려 찍는다 */
    const shoot = async (key, setup, at, after = '') => {
      if (!want(key)) return; await page.eval(`(() => { const B = window.__BENCH__, V = B.V; B.reset(); ${setup}; return 1; })()`); let t = 0;
      for (const [i, w] of at.entries()) { await sleep(w - t); t = w; await page.eval('window.__BENCH__.V.speed = 0; new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))).then(() => 1)'); console.log(await page.shot(path.join(dir, `${tag}_${key}${at.length > 1 ? '_' + (i + 1) : ''}.png`))); await page.eval('window.__BENCH__.V.speed = 1; 1'); }
      if (after) { await page.eval(after); await sleep(150); }
    };
    const release = 'window.__HOLD__ = false; window.__HOLD_BANNER__ = false; document.querySelector("#banner").hidden = true; document.querySelector("#btn-lotto-ok")?.click(); 1';
    await shoot('talisman', 'for (let k = 0; k < 9; k++) setTimeout(() => V.talismanFire(416 + k * 56, 139, { rarity: 1 + (k % 4), big: k > 3 }), k * 100)', [450, 950]);
    await shoot('talisman4', 'for (let k = 0; k < 4; k++) V.talismanFire(472 + k * 112, 139, { rarity: k + 1 })', [170]);
    await shoot('calm', 'V.calm = true; V.explosion(640, 420, 300); V.talismanFire(640, 139, { rarity: 3, big: true }); B.storm()', [110], 'window.__BENCH__.V.calm = false; 1');
    await shoot('scorefire', 'V.setScoreAnchor({ x: 1016, y: 640, w: 244 }); V.scoreFire(2); V.heat(1); setTimeout(() => { V.scoreFire(6); V.heat(3); }, 1300)', [1200, 2800]);
    if (!BARE) {
      await shoot('storm', 'window.__HWATU__.scene("storm")', [900, 1150, 1450], release);
      await shoot('gostop', 'window.__HWATU__.scene("gostop")', [1500, 2300], release);
      await shoot('collect', 'B.spots.slice(0, 80).forEach((p, k) => V.stream("coin", p, B.purse, { delay: k * 8 + Math.random() * 200, dur: 640, size: 26, clear: { rx: 72, ry: 24, dy: 0 } }))', [520, 800]);
      await shoot('lotto', 'window.__HWATU__.scene("lotto")', [6200], release);
      await shoot('victory', 'window.__HWATU__.scene("victory"); [[190, 150], [1090, 140], [300, 240], [980, 230], [160, 210], [1120, 250]].forEach(([x, y], k) => setTimeout(() => { V.explosion(x, y, 230); V.burst(x, y, 16, "coin", 26); }, 250 + k * 260))', [420, 1010], release);
    }
  } else if (CHECKS) {
    const check = async (name, expr) => { if (ONLY && (ONLY === 'soak') !== name.startsWith('10분')) return; let v; try { v = await page.eval(`(async () => { const B = window.__BENCH__, V = B.V, wait = (ms) => new Promise((r) => setTimeout(r, ms)); ${expr} })()`); } catch (e) { v = { ok: false, error: e.message }; } result.checks.push({ name, ...v }); };
    await check('clear() 뒤 입자 0', `B.reset(); B.storm(); V.talismanFire(400, 300, { rarity: 3, big: true }); V.scoreFire(5); V.heat(3); V.explosion(600, 300, 300); V.flameLine(300, 200, 500); await wait(500); const before = V.count(); V.clear(); const now = V.count(); await wait(700); const px = V.ctx.getImageData(0, 0, 1280, 720).data; let lit = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 8) lit++; return { ok: before > 50 && now === 0 && V.count() <= 3 && lit < 2000, before, now, later: V.count(), lit };`);
    await check('숨김 동안 부른 것은 쌓이지 않는다', `B.reset(); V.setEmbers(0); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); for (let k = 0; k < 30; k++) { B.storm(); V.burst(500, 300, 20, 'coin', 20); V.explosion(500, 300); V.talismanFire(500, 300, { rarity: 3 }); } const hid = V.count(); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); await wait(100); return { ok: hid === 0 && V.count() === 0, hid, after: V.count() };`);
    await check('날아가던 중 숨겼다 돌아오면 비워진다', `B.reset(); B.storm(); await wait(300); const mid = V.count(); Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); await wait(50); delete document.hidden; document.dispatchEvent(new Event('visibilitychange')); return { ok: mid > 50 && V.count() <= 3, mid, after: V.count() };`);
    await check('섬광 줄이기', `B.reset(); V.setReduced(true); const peak = (n) => { let m = 0; for (let k = 0; k < n; k++) V.talismanFire(300, 300, { rarity: 3, big: true }); m = V.count(); V.clear(); return m; }; const low = peak(3); V.setReduced(false); const full = peak(3); return { ok: low < full, low, full };`);
    await check('onDone 99번 모두 온다', `B.reset(); let n = 0; B.spots.slice(0, 99).forEach((p) => V.stream('pi', p, B.caps, { delay: Math.random() * 200, dur: 300, onDone: () => n++ })); for (let i = 0; i < 60 && n < 99; i++) await wait(50); return { ok: n === 99, n };`);
    await check('10분치를 빨리 돌려도 배열이 커지지 않는다', `B.reset(); V.setEmbers(0.4); V.scoreFire(5); V.heat(3); const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0; let t = V._last, peakA = 0, peakB = 0; const N = 36000; try { for (let i = 0; i < N; i++) { if (i % 60 === 0) B.storm(); if (i % 40 === 0) V.talismanFire(500, 300, { rarity: 1 + (i / 40) % 4, big: true }); if (i % 90 === 0) { V.explosion(400, 300, 300); V.burst(400, 300, 40, 'coin', 20); V.flameLine(300, 200, 600, 11, 80, 1200); } V._loop(t += 16.7); const c = V.count(); if (i < N / 2) peakA = Math.max(peakA, c); else peakB = Math.max(peakB, c); if (i % 1500 === 0) await wait(0); } } finally { window.requestAnimationFrame = raf; V._last = performance.now(); } B.reset(); return { ok: peakB <= peakA * 1.15, peakA, peakB, left: V.count() };`);
    for (const c of result.checks) console.log(`${c.ok ? '통과' : '실패'}  ${JSON.stringify(c)}`);
  } else {
    const keys = ['idle', 'storm', 'go5', 'talisman', 'victory'].filter((k) => !ONLY || String(ONLY).split(',').includes(k));
    for (const k of keys) { const f = await page.eval(`window.__BENCH__.full('${k}', 240)`); const l = await page.eval(`window.__BENCH__.live('${k}', 4000)`); result.scenes[k] = { name: await page.eval(`window.__BENCH__.scenes['${k}'].name`), ...l, ...f }; }
    const n = (v, d = 2) => v.toFixed(d);
    console.log(`\n대상 ${result.vfx}${BARE ? ' (캔버스만)' : ' (게임 화면 위)'}`);
    console.log('| 장면 | 그리기 완료 ms/장 | 그리기 명령 평균 ms | 느린 1% ms | 최대 ms | 초당 화면 평균 | 느린 1% | 최저 | 최대 물체 수 |\n|---|---|---|---|---|---|---|---|---|');
    for (const s of Object.values(result.scenes)) console.log(`| ${s.name} | ${n(s.fullMs)} | ${n(s.jsAvg)} | ${n(s.jsP99)} | ${n(s.jsMax)} | ${n(s.fpsAvg, 1)} | ${n(s.fpsLow1, 1)} | ${n(s.fpsMin, 1)} | ${s.peak} |`);
  }
  if (rv) {
    const others = await rv.end(); rv = null; await page.close(); await sleep(500); load.after = { cpu: +(await cpuLoad()).toFixed(2), bare: await bareTab(), freeGB: freeGB() }; load.others = others;
    const why = []; for (const [k, ko] of [['before', '재기 전'], ['after', '잰 뒤']]) { if (load[k].bare.fps < 58) why.push(`${ko} 빈 탭도 초당 ${load[k].bare.fps}장`); if (load[k].cpu > 0.2) why.push(`${ko} 셈 장치 ${Math.round(load[k].cpu * 100)}%`); } if (others.length) why.push('재는 동안 셈을 쓴 것: ' + others.slice(0, 6).map((x) => `${x.name}(${x.pid}) ${x.cores}개분`).join(', ')); load.busy = why;
    console.log(`빈 탭 초당 ${load.before.bare.fps} → ${load.after.bare.fps}장 · 셈 장치 ${Math.round(load.before.cpu * 100)} → ${Math.round(load.after.cpu * 100)}%`); console.log(why.length ? `△ 다른 부하가 있을 때 잰 값이다: ${why.join(' · ')}` : '다른 부하 없음');
  }
  result.errors = [...new Set(page.errors)]; result.sec = (Date.now() - t00) / 1000;
  console.log(`콘솔 오류 ${result.errors.length}건 · ${result.sec.toFixed(0)}초`); for (const e of result.errors.filter((x) => /assets\/fx|vfx|exception|console/.test(x)).slice(0, 8)) console.log('  ' + e);
  if (opt('json', null)) fs.writeFileSync(opt('json'), JSON.stringify(result, null, 1));
  if (result.errors.some((e) => /assets\/fx|vfx/.test(e)) || result.checks.some((c) => !c.ok)) process.exitCode = 1;
} finally { if (rv) await rv.end(); if (page) await page.close().catch(() => {}); await server.terminate(); free(); }
