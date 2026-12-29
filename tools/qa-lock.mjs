/**
 * 검사 줄 세우기: 공용 크롬에 탭을 여는 도구는 이 줄을 거친다. 한 번에 하나만, 온 차례대로.
 * 차례가 와도 이 PC 에 남은 메모리가 3GB 아래면 시작하지 않는다. 그렇게 20분을 넘기면 '메모리 부족' 으로 끝난다(종료 코드 4, 통과가 아니다).
 * 앞선 검사가 죽으며 남긴 탭은 다음 차례가 닫는다. 도구가 장부(mine-*.json)에 적어 둔 탭만 닫는다.
 *
 *   import { qaLock } from '../tools/qa-lock.mjs';
 *   const free = await qaLock('look view');   // 자리가 날 때까지 기다린다. 기다리는 동안 "앞에 N개" 를 찍는다
 *   try { ... 탭을 연다 ... } finally { free(); }   // 잊어도 프로세스가 끝나면 풀린다
 *
 *   node tools/qa-lock.mjs            지금 누가 쓰고 누가 기다리는지 본다
 *   node tools/qa-lock.mjs run <명령>   아무 명령이나 자리를 얻은 뒤 돌린다
 *   node tools/qa-lock.mjs quiet      지금 화면 속도를 재도 되는가 (되면 종료 코드 0)
 *
 *   const a = await qaAlone('frames', { patience: 300000 });   // 자리를 혼자 쥐고, 이 PC 가 한가할 때까지 기다린다
 *   if (!a.ok) ... a.why 에 까닭 ...; a.free();
 *
 * 자리는 폴더 만들기로 잡는다(이미 있으면 실패하므로 둘이 함께 잡을 수 없다). 주인은 10초마다 살아 있다고 적는다.
 * 주인 프로세스가 죽었거나 5분 넘게 소식이 없으면 다음 사람이 치우고 들어간다.
 * 자리를 쥔 도구가 부른 도구는 다시 줄을 서지 않는다(QA_LOCK_HELD).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const DIR = process.env.QA_LOCK_DIR || 'Z:/_DEV/_GAMES/_TEMP/200_01B/qa_lock';
export const SLOTS = 1, STALE = +(process.env.QA_LOCK_STALE || 300000), BEAT = 10000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), HOST = os.hostname();
const read = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const age = (f) => { try { return Date.now() - fs.statSync(f).mtimeMs; } catch { return -1; } }; // 없으면 -1
const drop = (f) => { try { fs.unlinkSync(f); } catch { /* 이미 없다 */ } };
const alive = (o) => { if (o.host !== HOST) return true; try { process.kill(o.pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } }; // 신호 0 은 있는지만 묻는다
const slotDir = (i) => path.join(DIR, `slot-${i}`), ownerOf = (i) => path.join(slotDir(i), 'owner.json');
const free1 = (i) => { drop(ownerOf(i)); try { fs.rmdirSync(slotDir(i)); } catch { /* 이미 없다 */ } }; // 주인 표 하나와 빈 폴더만 치운다

/** 메모리: 이만큼(GB) 남지 않으면 새 검사를 시작하지 않고, 이만큼(밀리초) 기다려도 안 되면 그만둔다 */
export const FLOOR = +(process.env.QA_MEM_FLOOR || 3), MEM_WAIT = +(process.env.QA_MEM_WAIT || 1200000);
export const freeGB = () => +(os.freemem() / 2 ** 30).toFixed(2);
export const lowMem = (gb = freeGB()) => Object.assign(new Error(`메모리 부족: 남은 메모리 ${gb}GB. ${FLOOR}GB 가 되기를 ${Math.round(MEM_WAIT / 60000)}분 기다렸지만 모자라 검사하지 않았다(통과가 아니다)`), { code: 'LOWMEM' });
/** 묶음과 묶음 사이에 쓴다. 메모리가 돌아올 때까지 기다린다. 끝내 모자라면 LOWMEM 을 던진다. 기다린 밀리초를 돌려준다 */
export async function memGate({ log = console.log } = {}) { const t0 = Date.now(); let ok = 0, said = 0; for (;;) { const gb = freeGB(); if (gb >= FLOOR) { if (!said || ++ok >= 2) return said ? Date.now() - t0 : 0; } else { ok = 0; if (Date.now() - t0 > MEM_WAIT) throw lowMem(gb); if (!said || Date.now() - said > 60000) { said = Date.now(); log(`남은 메모리 ${gb}GB. ${FLOOR}GB 가 될 때까지 다음 묶음을 시작하지 않는다`); } } await sleep(1000); } }

/** 장부: 내가 크롬에 연 격리 자리를 적어 둔다. 닫으면 지우고, 다 닫고 끝나면 장부도 없앤다. 도구가 죽으면 장부가 남아 다음 차례가 그 탭만 닫는다 */
export function ledger(tool) {
  fs.mkdirSync(DIR, { recursive: true }); const f = path.join(DIR, `mine-${process.pid}-${Math.random().toString(36).slice(2, 8)}.json`), o = { tool, pid: process.pid, host: HOST, since: new Date().toISOString(), contexts: [] };
  const save = () => { try { if (o.contexts.length) fs.writeFileSync(f, JSON.stringify(o)); else drop(f); } catch { /* 못 적어도 검사는 한다 */ } };
  return { add(id) { o.contexts.push(id); save(); }, drop(id) { o.contexts = o.contexts.filter((x) => x !== id); save(); } };
}
const books = () => { try { return fs.readdirSync(DIR).filter((n) => /^mine-.*\.json$/.test(n)).map((n) => ({ f: path.join(DIR, n), o: read(path.join(DIR, n)) })).filter((b) => b.o); } catch { return []; } };
/** 주인 프로세스가 끝났는데 남은 탭을 닫는다. 이 PC 의 장부에 적힌 자리만, 그 안의 주소가 모두 우리 검사 주소일 때만. 대표님이 해 보시는 포트(4708~4719)는 두고 알린다 */
export async function sweepTabs({ log = console.log } = {}) {
  const left = books().filter(({ o }) => o.host === HOST && !alive(o)); if (!left.length) return 0; let ws, n = 0;
  try {
    const v = await (await fetch('http://127.0.0.1:9222/json/version', { signal: AbortSignal.timeout(4000) })).json(); ws = new WebSocket(v.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('크롬에 닿지 않는다')); setTimeout(() => j(new Error('크롬이 답하지 않는다')), 4000).unref(); });
    let id = 0; const w = new Map(); ws.onmessage = (e) => { const m = JSON.parse(e.data); if (w.has(m.id)) { w.get(m.id)(m.result || {}); w.delete(m.id); } }; const ask = (method, params = {}) => new Promise((r) => { w.set(++id, r); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => r({}), 5000).unref(); });
    const open = (await ask('Target.getBrowserContexts')).browserContextIds, all = (await ask('Target.getTargets')).targetInfos; if (!open || !all) return 0;
    for (const { f, o } of left) { let keep = false; for (const c of o.contexts) { if (!open.includes(c)) continue; const urls = all.filter((t) => t.browserContextId === c).map((t) => t.url);
      const ours = urls.every((u) => { if (u === 'about:blank' || u === '') return true; const m = /^http:\/\/127\.0\.0\.1:(\d+)\//.exec(u); return !!m && !(+m[1] >= 4708 && +m[1] <= 4719); });
      if (!ours) { keep = true; log(`남은 탭을 닫지 않고 둔다(${o.tool}): 검사 주소가 아니다`); continue; } await ask('Target.disposeBrowserContext', { browserContextId: c }); n++; } if (!keep) drop(f); }
    if (n) log(`죽은 검사가 남긴 탭 ${n}개를 닫았다 (${[...new Set(left.map((b) => b.o.tool))].join(', ')})`);
  } catch { /* 크롬이 꺼져 있으면 닫을 탭도 없다. 장부는 다음 차례에 다시 본다 */ } finally { try { ws?.close(); } catch { /* 이미 닫혔다 */ } } return n;
}

/** 이 자리가 죽었는가. 폴더만 있고 주인 표가 없으면 막 잡는 중일 수 있어 30초는 봐준다 */
function dead(i) { const o = read(ownerOf(i)); if (!o) return age(slotDir(i)) > 30000; return !alive(o) || age(ownerOf(i)) > STALE; }
const goneTicket = (n) => { const f = path.join(DIR, n), o = read(f); return o ? !alive(o) || age(f) > STALE : age(f) > 30000; };
/** 줄 선 표. 이름이 온 차례다 */
const line = () => fs.readdirSync(DIR).filter((n) => /^wait-.*\.json$/.test(n)).sort();
export function status() {
  fs.mkdirSync(DIR, { recursive: true }); const using = []; for (let i = 1; i <= SLOTS; i++) if (fs.existsSync(slotDir(i))) using.push({ slot: i, dead: dead(i), ...(read(ownerOf(i)) || {}) });
  return { using, waiting: line().filter((n) => !goneTicket(n)).map((n) => read(path.join(DIR, n))).filter(Boolean) };
}
/** 죽은 자리와 표를 치운다. 둘이 함께 치우다 새 주인의 자리를 지우지 않게 한 번에 하나만 한다 */
function sweep() {
  const m = path.join(DIR, 'sweeping'); try { fs.mkdirSync(m); } catch { if (age(m) > 30000) try { fs.rmdirSync(m); } catch { /* 남이 치웠다 */ } return; }
  try { for (let i = 1; i <= SLOTS; i++) if (fs.existsSync(slotDir(i)) && dead(i)) free1(i); for (const n of line()) if (goneTicket(n)) drop(path.join(DIR, n)); } finally { try { fs.rmdirSync(m); } catch { /* 이미 없다 */ } }
}

export async function qaLock(name = path.basename(process.argv[1] || 'qa'), { log = console.log } = {}) {
  if (process.env.QA_LOCK_HELD) return Object.assign(() => {}, { waited: 0, slot: 0 });
  fs.mkdirSync(DIR, { recursive: true }); const me = { name, pid: process.pid, host: HOST, since: new Date().toISOString() }, t0 = Date.now(), id = `${String(t0).padStart(15, '0')}-${process.pid}-${Math.random().toString(36).slice(2, 7)}`;
  const tick = path.join(DIR, `wait-${id}.json`); fs.writeFileSync(tick, JSON.stringify(me)); let slot = 0, said = -1, saidAt = 0, beat = null, enough = 0, low = 0, lowAt = 0, seen = Date.now();
  const release = () => { clearInterval(beat); drop(tick); if (slot) { const o = read(ownerOf(slot)); if (o && o.id === id) free1(slot); slot = 0; delete process.env.QA_LOCK_HELD; } }; process.once('exit', release);
  beat = setInterval(() => { const now = new Date(), f = slot ? ownerOf(slot) : tick; try { fs.utimesSync(f, now, now); } catch { /* 남이 치웠다 */ } }, BEAT); beat.unref();
  await sleep(60); // 같은 때 온 표가 다 보이게
  for (;;) {
    sweep(); const l = line(), at = l.indexOf(path.basename(tick)); if (at < 0) fs.writeFileSync(tick, JSON.stringify(me)); // 너무 오래 멈춰 있어 표가 치워졌으면 다시 선다
    const busy = [1, 2].slice(0, SLOTS).filter((i) => fs.existsSync(slotDir(i))).length, ahead = Math.max(0, at);
    // 앞의 검사가 도는 동안 모자란 것은 세지 않는다. 비었는데도 모자란 시간만 모아 한도와 견준다
    const gb = freeGB(), dt = Math.min(5000, Date.now() - seen); seen = Date.now(); enough = gb >= FLOOR ? enough + 1 : 0;
    if (!busy && !enough) { low += dt; if (low > MEM_WAIT) { release(); throw lowMem(gb); } if (Date.now() - lowAt > 60000) { lowAt = Date.now(); log(`남은 메모리 ${gb}GB. ${FLOOR}GB 가 될 때까지 시작하지 않는다 (앞으로 ${Math.max(1, Math.round((MEM_WAIT - low) / 60000))}분까지 기다린다)`); } }
    if (at >= 0 && at < SLOTS - busy && enough >= 2) for (let i = 1; i <= SLOTS && !slot; i++) try { fs.mkdirSync(slotDir(i)); fs.writeFileSync(ownerOf(i), JSON.stringify({ ...me, id, got: new Date().toISOString() })); slot = i; } catch { /* 남의 자리 */ }
    if (slot) break;
    const n = ahead + busy; if (n && (n !== said || Date.now() - saidAt > 30000)) { said = n; saidAt = Date.now(); const s = status().using.map((u) => u.name || '?').join(', '); log(`검사 차례를 기다린다: 앞에 ${n}개${s ? ` (지금 도는 것: ${s})` : ''}`); }
    await sleep(700 + Math.random() * 500);
  }
  drop(tick); process.env.QA_LOCK_HELD = String(process.pid); const waited = (Date.now() - t0) / 1000; if (said >= 0) log(`차례가 왔다 (${waited.toFixed(0)}초 기다림)`);
  await sweepTabs({ log }); return Object.assign(release, { waited, slot });
}

/** 이 PC 의 셈 장치가 지금 얼마나 바쁜가 (0~1) */
export async function cpuLoad(ms = 1500) { const now = () => os.cpus().reduce((a, c) => { const t = Object.values(c.times).reduce((x, y) => x + y, 0); return [a[0] + t, a[1] + c.times.idle]; }, [0, 0]); const a = now(); await sleep(ms); const b = now(); return b[0] > a[0] ? 1 - (b[1] - a[1]) / (b[0] - a[0]) : 0; }
export const CPU_QUIET = 0.5;
/** 화면 속도를 재도 될 만큼 조용한가. 다른 검사가 크롬을 쓰거나 셈이 바쁘면 까닭을 적어 준다 */
export async function quiet() {
  const s = status(), others = s.using.filter((u) => !u.dead && u.pid !== process.pid), cpu = await cpuLoad(), why = [];
  if (others.length) why.push(`크롬을 쓰는 검사: ${others.map((u) => u.name || '?').join(', ')}`); if (cpu > CPU_QUIET) why.push(`이 PC 가 바쁘다 (셈 장치 ${Math.round(cpu * 100)}%)`); if (freeGB() < FLOOR) why.push(`남은 메모리가 ${freeGB()}GB 다`);
  return { ok: !why.length, cpu, others, why: why.join(' · ') };
}
/** 자리를 혼자 쥔다. 다른 검사가 끝나고 PC 가 한가해질 때까지 기다리되, patience 를 넘기면 잡지 않고 까닭을 돌려준다. PC 가 바빠 기다리는 동안에는 줄을 막지 않는다 */
export async function qaAlone(name, { log = console.log, patience = 300000 } = {}) {
  if (process.env.QA_LOCK_HELD) { const c = await cpuLoad(); return { ok: false, why: '부른 도구가 이미 자리를 쥐고 있어 혼자 쓸 수 없다', cpu: c, waited: 0, free() {} }; }
  const t0 = Date.now(); let q, said = ''; for (;;) {
    q = await quiet(); if (q.ok) {
      const got = []; const me = { name: name + ' (혼자)', pid: process.pid, host: HOST, since: new Date().toISOString(), id: `alone-${process.pid}-${t0}` };
      for (let i = 1; i <= SLOTS; i++) try { fs.mkdirSync(slotDir(i)); fs.writeFileSync(ownerOf(i), JSON.stringify({ ...me, got: new Date().toISOString() })); got.push(i); } catch { /* 남이 먼저 잡았다 */ }
      const beat = setInterval(() => { const now = new Date(); for (const i of got) try { fs.utimesSync(ownerOf(i), now, now); } catch { /* 남이 치웠다 */ } }, BEAT); beat.unref();
      const free = () => { clearInterval(beat); for (const i of got.splice(0)) { const o = read(ownerOf(i)); if (o && o.id === me.id) free1(i); } delete process.env.QA_LOCK_HELD; };
      if (got.length === SLOTS) { process.once('exit', free); process.env.QA_LOCK_HELD = String(process.pid); return { ok: true, why: '', cpu: q.cpu, waited: (Date.now() - t0) / 1000, free }; }
      free(); q.why = '다른 검사가 막 자리를 잡았다'; // 하나만 잡았으면 놓는다. 하나씩 쥐고 서로 기다리지 않게
    }
    if (Date.now() - t0 > patience) return { ok: false, why: q.why, cpu: q.cpu, waited: (Date.now() - t0) / 1000, free() {} };
    if (q.why !== said) { said = q.why; log(`조용해지기를 기다린다: ${q.why}`); } await sleep(3000 + Math.random() * 1500);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'run' && rest.length) { const free = await qaLock(rest.slice(0, 3).join(' ')).catch((e) => { console.error(e.message); process.exit(e.code === 'LOWMEM' ? 4 : 1); }); const c = spawn(rest[0] === 'node' ? process.execPath : rest[0], rest.slice(1), { stdio: 'inherit', windowsHide: true }); for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => c.kill()); c.on('error', (e) => { console.error(e.message); free(); process.exit(1); }); c.on('exit', (k) => { free(); process.exit(k ?? 1); }); }
  else if (cmd === 'quiet') { const q = await quiet(); console.log(q.ok ? `화면 속도를 재도 된다 (셈 장치 ${Math.round(q.cpu * 100)}%)` : `지금은 재지 않는 것이 좋다: ${q.why}`); process.exitCode = q.ok ? 0 : 1; }
  else { const s = status(); for (const u of s.using) console.log(`자리 ${u.slot}: ${u.name || '?'} · 프로세스 ${u.pid || '?'} · ${u.got || ''}${u.dead ? ' (죽음, 다음 사람이 치운다)' : ''}`); for (const [i, u] of s.waiting.entries()) console.log(`기다림 ${i + 1}: ${u.name} · 프로세스 ${u.pid} · ${u.since}`); if (!s.using.length && !s.waiting.length) console.log('비어 있다'); const l = books().filter(({ o }) => !alive(o)).length; console.log(`남은 메모리 ${freeGB()}GB${freeGB() < FLOOR ? ` (${FLOOR}GB 아래라 새 검사는 기다린다)` : ''}${l ? ` · 죽은 검사의 장부 ${l}개` : ''}`); }
}
