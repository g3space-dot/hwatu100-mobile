#!/usr/bin/env node
/**
 * 룰 시험(tests/*.test.mjs)을 서로 기대지 않는 조각 둘로 고르게 나눠 돌린다. 시험 파일마다 프로세스를 따로 띄우므로 순서와 조각은 결과에 영향을 주지 않는다.
 *
 *   node tools/test-split.mjs 1            조각 1만 (다른 창에서 2 를 함께 돌린다). 한 조각은 한 번에 파일 하나만 돌린다
 *   node tools/test-split.mjs all          두 조각을 함께. 무거운 계산 둘 몫을 다 쓴다
 *   node tools/test-split.mjs check        나눔이 맞는지만 본다: 모든 시험 파일이 빠짐없이 꼭 한 번씩
 *   node tools/test-split.mjs verdict      따로 돌린 조각 1·2 의 결과를 합쳐 판정한다. 코드나 시험이 그 사이 바뀌었으면 통과로 치지 않는다
 *   node tools/test-split.mjs measure      두 조각을 돌리며 시간을 재고, 그 시간으로 다시 고르게 나눠 tools/test-times.json 에 적는다
 *   옵션  --gentle  조각, 시험 파일, 망설임 표본을 하나씩 실행. 매번 가용 메모리가 3GB 이상일 때까지 기다린다.
 *   옵션  --root <폴더>   그 폴더의 src·tests 를 본다 (기본은 이 도구가 든 폴더)
 *
 * 나눔은 test-times.json 에 적힌 대로다. 도는 동안에는 바뀌지 않는다. 표에 없는 새 시험은 이름으로 조각을 정하므로, 새 파일이 생겨도 다른 파일의 자리는 그대로다.
 * 하나라도 실패하면 종료 코드 1, 나눔이 어긋나면 시작하지 않고 2.
 */
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { createHash } from 'node:crypto'; import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), ri = args.indexOf('--root'), ROOT = path.resolve(ri < 0 ? path.join(HERE, '..') : args[ri + 1]), cmd = args[0] || 'check', TABLE = path.join(HERE, 'test-times.json');
// --gentle 은 두 조각과 파일 안의 일꾼까지 하나씩 돌린다. 기다림은 별도 셸을 띄우지 않는다.
const gentle = args.includes('--gentle');
if (gentle) {
  process.env.HWATU_SERIAL = '1';
  // freeGB()가 소수 둘째 자리까지 반올림해도 3GiB 미만에서 시작하지 않게 한다.
  process.env.QA_MEM_FLOOR = String(Math.max(3.01, Number(process.env.QA_MEM_FLOOR) || 0));
}
const beforeFile = gentle ? (await import('./qa-lock.mjs')).memGate : null;
if (beforeFile) await beforeFile();
const table = (() => { try { return JSON.parse(fs.readFileSync(TABLE, 'utf8')); } catch { return { files: {} }; } })();
const listFiles = () => fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => f.endsWith('.test.mjs')).sort();
const known = (f) => table.files[f], pieceOf = (f) => known(f)?.piece || 1 + (createHash('md5').update(f).digest()[0] & 1), secOf = (f) => known(f)?.sec ?? 0;
/** 오래 걸리는 것부터 */
const slowFirst = (l) => [...l].sort((a, b) => secOf(b) - secOf(a) || (a < b ? -1 : 1));
const piece = (k) => slowFirst(listFiles().filter((f) => pieceOf(f) === k));
/** 합치면 모든 파일이 꼭 한 번씩인가. 폴더를 다시 읽어, 조각을 만든 식을 믿지 않고 센다 */
function check() {
  const on = fs.readdirSync(path.join(ROOT, 'tests')).filter((f) => /\.test\.mjs$/.test(f)), n = new Map(on.map((f) => [f, 0])), bad = []; for (const f of [...piece(1), ...piece(2)]) { if (!n.has(f)) bad.push(`없는 파일 ${f}`); n.set(f, (n.get(f) || 0) + 1); }
  for (const [f, c] of n) if (c !== 1) bad.push(`${f} 가 ${c}번 들어간다`); if (!on.length) bad.push('시험 파일이 없다'); return { bad, total: on.length, fresh: on.filter((f) => !known(f)) };
}
/** 무엇을 시험했는지: src 와 tests 의 코드 전부의 지문. 조각 둘이 같은 판을 봤는지 가린다 */
function print() { const h = createHash('sha1'); const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(m?js|json|css|html)$/.test(e.name)) { h.update(path.relative(ROOT, p)); h.update(fs.readFileSync(p)); } } }; walk(path.join(ROOT, 'src')); walk(path.join(ROOT, 'tests')); return h.digest('hex').slice(0, 12); }
const resultFile = (k) => path.join(os.tmpdir(), `test-split-${createHash('md5').update(ROOT.toLowerCase()).digest('hex').slice(0, 8)}-${k}.json`);
const kids = new Set(); for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(s, () => { for (const c of kids) c.kill(); process.exit(130); }); process.on('exit', () => { for (const c of kids) c.kill(); });
const runOne = (f) => new Promise((ok) => { const t = Date.now(), c = spawn(process.execPath, ['--test-reporter=tap', path.join('tests', f)], { cwd: ROOT, windowsHide: true }); let out = ''; kids.add(c); for (const s of [c.stdout, c.stderr]) s.on('data', (d) => { out += d; }); c.on('error', (e) => { out += e.message; }); c.on('close', (code) => { kids.delete(c); const num = (k) => +(new RegExp(`^# ${k} (\\d+)`, 'm').exec(out)?.[1] ?? NaN); const tests = num('tests'), fail = num('fail'); ok({ f, sec: +((Date.now() - t) / 1000).toFixed(1), tests: tests || 0, skipped: (num('skipped') || 0) + (num('todo') || 0) + (num('cancelled') || 0), ok: code === 0 && fail === 0 && tests > 0, code, out }); }); });
async function runPiece(k, seal) { const t = Date.now(), rows = []; for (const f of piece(k)) { if (beforeFile) await beforeFile(); const r = await runOne(f); rows.push(r); console.log(`[${k}] ${r.ok ? '통과' : '실패'} ${r.sec.toFixed(1).padStart(6)}초 ${String(r.tests).padStart(4)}개  ${f}${r.skipped ? ` (건너뜀 ${r.skipped})` : ''}`); if (!r.ok) console.log(r.out.split('\n').filter((l) => /^\s*not ok|error:|expected|actual|Error/.test(l)).slice(0, 14).join('\n') || r.out.slice(-800)); } const o = { piece: k, root: ROOT, seal, sealEnd: print(), at: new Date().toISOString(), sec: +((Date.now() - t) / 1000).toFixed(1), rows: rows.map(({ out, ...r }) => r) }; fs.writeFileSync(resultFile(k), JSON.stringify(o)); return o; }
function verdict(a) {
  const bad = []; if (a.some((x) => !x)) bad.push('아직 돌리지 않은 조각이 있다'); const l = a.filter(Boolean), now = print(); if (l.some((x) => x.seal !== now || x.sealEnd !== now)) bad.push('도는 동안이나 그 뒤에 코드·시험이 바뀌었다. 다시 돌려야 한다');
  const ran = l.flatMap((x) => x.rows), files = listFiles(); for (const f of files) { const n = ran.filter((r) => r.f === f).length; if (n !== 1) bad.push(`${f} 가 ${n}번 돌았다`); } const skipped = ran.filter((r) => r.skipped); if (skipped.length) bad.push('건너뛴 시험이 있는 파일 ' + skipped.map((r) => r.f).join(', '));
  const lost = ran.filter((r) => !r.ok).map((r) => r.f); if (lost.length) bad.push(`실패한 파일 ${lost.length}개: ${lost.join(', ')}`);
  console.log(`시험 파일 ${files.length}개 · 시험 ${ran.reduce((s, r) => s + r.tests, 0)}개 · 조각 ${l.map((x) => `${x.piece}: ${x.sec}초`).join(' · ')} · ${bad.length ? '실패' : '전부 통과'}`); for (const b of bad) console.log('  ✕ ' + b); return !bad.length;
}
const load = (k) => { try { return JSON.parse(fs.readFileSync(resultFile(k), 'utf8')); } catch { return null; } };

const c = check(); console.log(`나눔 확인: 시험 파일 ${c.total}개 = 조각 1 ${piece(1).length}개 + 조각 2 ${piece(2).length}개 · ${c.bad.length ? '어긋남' : '빠짐없이 한 번씩'}${c.fresh.length ? ` · 시간을 재지 않은 새 파일 ${c.fresh.length}개(${c.fresh.slice(0, 5).join(', ')}${c.fresh.length > 5 ? ' …' : ''})` : ''}`);
if (c.bad.length) { for (const b of c.bad) console.log('  ✕ ' + b); process.exitCode = 2; }
else if (cmd === '1' || cmd === '2') { const o = await runPiece(+cmd, print()); const lost = o.rows.filter((r) => !r.ok); console.log(`조각 ${cmd}: ${o.rows.length}개 가운데 실패 ${lost.length} · ${o.sec}초`); process.exitCode = lost.length ? 1 : 0; }
else if (cmd === 'all' || cmd === 'measure') {
  const seal = print(), a = gentle ? [await runPiece(1, seal), await runPiece(2, seal)] : await Promise.all([1, 2].map((k) => runPiece(k, seal))); process.exitCode = verdict(a) ? 0 : 1;
  if (cmd === 'measure') { // 오래 걸리는 것부터 가벼운 조각에 얹는다. 실패한 파일의 시간은 믿을 수 없지만 자리는 있어야 하므로 표시해 둔다
    const sum = [0, 0], files = {}; for (const r of a.flatMap((x) => x.rows).sort((x, y) => y.sec - x.sec)) { const k = sum[0] <= sum[1] ? 0 : 1; sum[k] += r.sec; files[r.f] = { sec: r.sec, piece: k + 1, ...(r.ok ? {} : { failed: true }) }; }
    fs.writeFileSync(TABLE, JSON.stringify({ at: new Date().toISOString(), root: ROOT, sums: sum.map((x) => +x.toFixed(1)), files }, null, 1)); console.log(`새 나눔: 조각 1 ${sum[0].toFixed(1)}초 · 조각 2 ${sum[1].toFixed(1)}초 → ${TABLE}`); }
}
else if (cmd === 'verdict') process.exitCode = verdict([load(1), load(2)]) ? 0 : 1;
else if (cmd !== 'check') { console.log(`모르는 말: ${cmd}`); process.exitCode = 2; }
