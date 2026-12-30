// 누르기 격자 시험: 단추를 격자로 나눠, 밖에서 한 걸음에 들어가 진짜 마우스 입력으로 누른다.
//   node tools/click-grid.mjs [--root <작업폴더>] [--port 4727] [--cols 13] [--rows 6]
//   죽은 자리(눌러도 click 이 오지 않는 칸), 올림 소리가 한 번이 아닌 칸, 올려 두기만 해도 스스로 다시 그리는 칸이 하나라도 있으면 끝값 1.
// 공용 크롬(:9222)에 숨은 탭 하나만 열고, 끝나면 그 탭과 제가 켠 서버만 닫는다. 소리는 끈다(mute=1).
// qa-shot 에 넣을 때: import { grid, sweep, SHOP_CASES, openShopCase } from './click-grid.mjs'
//   io = { ev(식) → 값, mouse(type, x, y, button) → Input.dispatchMouseEvent, sleep(ms) }
import { Worker } from 'node:worker_threads';
import { qaLock, ledger, freeGB } from './qa-lock.mjs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';

/** 누름은 끝까지 보내되 게임에는 닿지 않게 붙잡아 센다. 올림 소리도 여기서 센다 */
const PROBE = `(async () => { if (window.__CG) return 1; const C = await import('/src/core.js'), G = window.__CG = { on: false, hits: [], hover: 0, mut: 0 };
  window.addEventListener('click', (ev) => { if (!G.on) return; ev.stopImmediatePropagation(); ev.preventDefault(); G.hits.push(ev.target); }, true);
  const a = C.audio, was = a.hover; a.hover = function (...x) { G.hover++; return was.apply(this, x); };
  G.watch = (n) => { G.mo?.disconnect(); G.mut = 0; G.mo = new MutationObserver((L) => { G.mut += L.filter((m) => m.type === 'childList').length; }); G.mo.observe(n, { childList: true, subtree: true }); }; return 1; })()`;
const q = (s) => JSON.stringify(s);
/** 고른 것 하나를 cols × rows 로 나눠 누른다. nth: 같은 고름 가운데 몇째 */
export async function grid(io, sel, { nth = 0, cols = 13, rows = 6, out = [4, 4], settle = 60 } = {}) {
  const { ev, mouse, sleep } = io, node = `document.querySelectorAll(${q(sel)})[${nth}]`; await ev(PROBE);
  await mouse('mouseMoved', ...out); await sleep(120);
  // 붐비면 등장 연출이 늦게 끝난다. 자리가 0.3초 동안 그대로일 때까지 기다린 뒤에 칸을 나눈다 (길어도 6초)
  await ev(`(async()=>{let was='',at=performance.now();const t0=at;while(performance.now()-t0<6000){const n=${node},r=n&&n.getBoundingClientRect(),k=r?[r.x,r.y,r.width,r.height].map(Math.round).join():'';if(k!==was){was=k;at=performance.now();}else if(performance.now()-at>300)break;await new Promise((f)=>setTimeout(f,50));}return 1;})()`);
  const r = JSON.parse(await ev(`(()=>{const n=${node};if(!n)return 'null';const r=n.getBoundingClientRect();return JSON.stringify([r.left,r.top,r.width,r.height])})()`)); if (!r || !r[2]) return { sel, nth, missing: true, dead: [], loud: [], quiet: [], redraw: [], n: 0 };
  const res = { sel, nth, n: 0, dead: [], loud: [], quiet: [], redraw: [], covered: 0 }; await ev('__CG.on=true;1');
  try {
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = r[0] + (x + 0.5) * r[2] / cols, py = r[1] + (y + 0.5) * r[3] / rows;
      await mouse('mouseMoved', ...out); await sleep(25);
      if (!(await ev(`(()=>{const n=${node},t=document.elementFromPoint(${px},${py});__CG.hits=[];__CG.hover=0;__CG.watch(n);if(!!t&&n.contains(t))return true;const w=t?(t.closest('[id]')?.id||'')+'.'+(t.className?.baseVal??t.className):'없음';(__CG.by||=new Set()).add(w);return false})()`))) { res.covered++; continue; } // 다른 것이 덮은 모서리는 이 단추의 자리가 아니다
      await mouse('mouseMoved', px, py); await sleep(settle); const [hover, mut] = JSON.parse(await ev('JSON.stringify([__CG.hover,__CG.mut])'));
      await mouse('mousePressed', px, py, 'left'); await sleep(30); await mouse('mouseReleased', px, py, 'left'); await sleep(10);
      const hit = await ev(`(()=>{const n=${node};return __CG.hits.some(t=>n===t||n.contains(t))})()`), at = `${x},${y}`; res.n++; if (!hit) res.dead.push(at); if (!hover) res.quiet.push(at); if (hover > 1) res.loud.push(`${at}:${hover}`); if (mut > 0) res.redraw.push(`${at}:${mut}`);
    }
  } finally { await ev('__CG.on=false;__CG.mo?.disconnect();1'); await mouse('mouseMoved', ...out); }
  if (res.covered) res.by = JSON.parse(await ev('JSON.stringify([...(__CG.by||[])].slice(0,4))')); await ev('__CG.by=null;1'); return res;
}
/** 여러 칸을 가운데 한 번씩만 올려 본다: 스스로 다시 그리는 것과 소리가 겹치는 것만 찾는다. 누르지 않는다 */
export async function sweep(io, sel, { max = 40, out = [4, 4] } = {}) {
  const { ev, mouse, sleep } = io, bad = []; await ev(PROBE); const n = Math.min(max, await ev(`document.querySelectorAll(${q(sel)}).length`)); let seen = 0;
  for (let i = 0; i < n; i++) {
    await mouse('mouseMoved', ...out); await sleep(25); const p = JSON.parse(await ev(`(()=>{const n=document.querySelectorAll(${q(sel)})[${i}];if(!n)return 'null';const r=n.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);if(!r.width||!t||!n.contains(t))return 'null';__CG.hover=0;__CG.watch(n);return JSON.stringify([x,y])})()`)); if (!p) continue;
    seen++; await mouse('mouseMoved', ...p); await sleep(120); const [h, m] = JSON.parse(await ev('JSON.stringify([__CG.hover,__CG.mut])')); if (h > 1 || m > 0) bad.push(`${i}: 소리 ${h}, 다시 그림 ${m}`);
  }
  await mouse('mouseMoved', ...out); return { sel, n: seen, bad };
}
/** 입장 단추에 작은 줄이 붙는 세 굿당. held 는 [부적 id], 자릿세 모자람은 실타래를 진열해 자력으로 선택할 수 있도록 한다 */
export const SHOP_CASES = [{ name: '5라운드 입장', round: 4, nyang: 900000, held: ['mirror'] }, { name: '결승 입장', round: 5, nyang: 900000, held: ['mirror'] }, { name: '자릿세 모자람', round: 1, nyang: 1200, held: ['obanggi', 'loom'] }];
export const openShopCase = (c) => `(async () => { const { Game } = await import('/src/engine.js'), C = await import('/src/core.js'), S = await import('/src/ui/shop.js'); C.meta.tutorialDone = true;
  const g = C.setGame(new Game({ seed: 'click-grid' })); g.startRound(); if (g.pan.phase === 'choice') g.chooseFight(); g.pan.phase = 'ended'; g.round = ${c.round}; for (const x of g.ghosts.slice(0, 13)) x.state = 'pasan';
  for (const id of ${JSON.stringify(c.held)}) g.addTalisman(id); g.nyang = ${c.nyang}; g._makeShop(); g.shop.jar = null;
  if (g.hunt && g.round>=4) g.hunt.cash=g.round===5?30000000:1000000;
  if (g.round===1){g.bok=100;g.shop.items[0]={kind:'talisman',id:'thread',price:5,sold:false};}
  S.openShop(); await new Promise((r) => setTimeout(r, 900)); return document.querySelector('#btn-shop-next').innerText.replace(/\\n+/g, ' / '); })()`;
export const line = (r) => `${r.sel}${r.nth ? `[${r.nth}]` : ''} ${r.missing ? '없음' : `${r.n}칸 · 죽은 자리 ${r.dead.length}${r.dead.length ? ` (${r.dead.join(' ')})` : ''} · 소리 겹침 ${r.loud.length}${r.loud.length ? ` (${r.loud.slice(0, 5).join(' ')})` : ''} · 소리 없음 ${r.quiet.length} · 다시 그림 ${r.redraw.length}${r.redraw.length ? ` (${r.redraw.slice(0, 5).join(' ')})` : ''}${r.covered ? ` · 덮인 칸 ${r.covered} (${(r.by || []).join(', ')})` : ''}`}`;
export const failed = (r) => !!(r.missing || !r.n || r.dead.length || r.loud.length || r.quiet.length || r.redraw.length);

/** 런 사이의 보너스패 가게. 살 수 있는 것과 모자란 것이 섞이게 연다 */
export const openBonusCase = `(async () => { const C = await import('/src/core.js'), D = await import('/src/data/bonus.js'), U = await import('/src/ui/bonus.js'); C.meta.stats.runs = 3; C.meta.vault = 3000; C.meta.bonus = { own: { [D.BONUS[0].id]: 1 }, met: 1 }; U.openBonus(); await new Promise((r) => setTimeout(r, 1500)); return document.querySelectorAll('.bs-slot').length + '장 진열'; })()`;
/** 굿당 시험 한 벌. 나쁜 것의 수를 돌려준다. io 를 여럿(탭마다 하나) 주면 서로 기대지 않는 조각으로 나눠 함께 돈다. 누르는 칸은 같다 */
export async function shopGrid(io, { cols = 13, rows = 6, log = console.log } = {}) {
  const at = (c, l) => ({ open: openShopCase(c), name: c.name, l }), item = (i) => ['#shop-grid .item', { nth: i, cols: 5, rows: 7 }], next = ['#btn-shop-next', { cols, rows }];
  const [a, b, c] = SHOP_CASES, jobs = [at(a, [next, ['#shop-next-info', { cols: 8, rows: 3 }], ['#btn-reroll', { cols: 8, rows: 2 }]]), at(a, [0, 1, 2].map(item)), at(a, [3, 4, 5].map(item)), at(b, [next]), at(c, [next]),
    { open: openBonusCase, name: '보너스패 가게', l: [...[0, 1, 2].map((i) => ['.bs-buy', { nth: i, cols: 6, rows: 3 }]), ['#bs-all', { cols: 4, rows: 2 }], ['#bs-out', { cols: 8, rows: 3 }]], shut: "document.querySelector('#dlg-bonus').close();1" }];
  let bad = 0, cells = 0, done = 0; const left = jobs.slice(), want = jobs.reduce((n, x) => n + x.l.length, 0);
  await Promise.all([io].flat().map(async (one) => { for (let x; (x = left.shift());) { const out = [`${x.name}: ${await one.ev(x.open)}`]; for (const [sel, o] of x.l) { const r = await grid(one, sel, o); done++; cells += r.n; if (failed(r)) bad++; out.push('  ' + line(r)); } if (x.shut) await one.ev(x.shut); log(out.join('\n')); } }));
  if (done !== want) bad++; log(`단추 ${done}/${want}개 · ${cells}칸`); return bad;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), av = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d), ROOT = path.resolve(av('--root', path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))), PORT = +av('--port', 4727);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), free = await qaLock('click-grid').catch((e) => { console.log(e.message); process.exit(e.code === 'LOWMEM' ? 4 : 1); }), book = ledger('click-grid'), srv = new Worker(path.join(ROOT, 'serve.mjs'), { argv: ['--port', String(PORT)], stdout: true, stderr: true }); /* 서버는 스레드라 이 도구가 어떻게 죽든 함께 꺼진다 */ srv.on('error', () => {}); setTimeout(() => { console.log('실패: 제한 시간을 넘겨 멈춘다. 다 눌러 보지 못했다'); process.exit(2); }, +av('--limit', 360) * 1000).unref(); /* 무엇이 멈추든 자리를 오래 쥐지 않는다 */ let ws, raw, code = 1; const mine = [], t0 = Date.now(); const errs = [];
  try {
    for (let i = 0; i < 50; i++) { try { if ((await fetch(`http://127.0.0.1:${PORT}/`)).ok) break; } catch {} await sleep(100); }
    ws = new WebSocket((await (await fetch('http://127.0.0.1:9222/json/version')).json()).webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; }); let id = 0; const wait = new Map();
    raw = (method, params = {}, sessionId) => new Promise((r, no) => { const k = ++id, stop = setTimeout(() => { wait.delete(k); no(new Error(`크롬이 25초 동안 답하지 않는다: ${method} ${String(params.expression || params.type || '').slice(0, 160)}`)); }, 25000); wait.set(k, (m) => { clearTimeout(stop); r(m); }); ws.send(JSON.stringify({ id: k, method, params, sessionId })); });
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } else if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
    // 탭 하나가 0.5GB 쯤 쓴다. 넉넉할 때만 셋을 열어 함께 돈다
    const open = async () => { const ctx = (await raw('Target.createBrowserContext', { disposeOnDetach: true })).result.browserContextId; mine.push(ctx); book.add(ctx); const t = (await raw('Target.createTarget', { url: 'about:blank', browserContextId: ctx, background: true })).result.targetId, s = (await raw('Target.attachToTarget', { targetId: t, flatten: true })).result.sessionId, send = (m, p) => raw(m, p, s);
    await send('Page.enable'); await send('Runtime.enable'); await send('Emulation.setFocusEmulationEnabled', { enabled: true }); await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false }); await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/?qa=1&mute=1` });
    const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval'); return r.result?.result?.value; };
    const mouse = (type, x, y, b = 'none') => send('Input.dispatchMouseEvent', { type, x, y, button: b, buttons: type === 'mousePressed' ? 1 : 0, clickCount: b === 'left' ? 1 : 0 });
    for (let i = 0; i < 200; i++) { if (await ev('!!(window.__HWATU__&&window.__HWATU__.ready())').catch(() => 0)) break; await sleep(100); }
    return { ev, mouse, sleep }; };
    const bad = await shopGrid(await Promise.all(Array.from({ length: +av('--tabs', freeGB() >= 8 ? 3 : 1) }, open)), { cols: +av('--cols', 13), rows: +av('--rows', 6) }); console.log(`${((Date.now() - t0) / 1000).toFixed(0)}초`); console.log(bad || errs.length ? `나쁨 ${bad} · 오류 ${errs.length}` : '모두 눌린다 · 오류 0'); if (errs.length) console.log([...new Set(errs)].slice(0, 5).join('\n')); code = bad || errs.length ? 1 : 0;
  } catch (e) { console.log('실패', e.stack || e); } finally { await Promise.all(mine.map((c) => Promise.race([raw('Target.disposeBrowserContext', { browserContextId: c }).then(() => book.drop(c), () => {}), sleep(8000)]))); ws?.close(); await srv.terminate(); free(); process.exitCode = code; }
}
