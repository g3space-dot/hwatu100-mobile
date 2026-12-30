#!/usr/bin/env node
/**
 * 파일에 글이 나타날 때까지 프로세스 하나로 기다린다. 셸의 "until grep …; do sleep 5; done" 은 한 바퀴에 프로세스를 네댓 개 띄우고, 이 PC 는 끝난 프로세스를 커널에 쌓아 두어 메모리가 준다.
 *   node tools/wait-for.mjs <파일> <정규식>                나타나면 끝 (종료 코드 0)
 *   node tools/wait-for.mjs <파일> --lines 12              열두 줄이 되면 끝
 *   옵션  --count 5 (맞는 줄이 다섯이 되면)  --sec 170 (여기까지만 기다린다. 넘으면 종료 코드 3)  --show 40 (끝나면 마지막 40줄을 보여 준다)
 */
import fs from 'node:fs';
const a = process.argv.slice(2), o = {}; const pos = []; for (let i = 0; i < a.length; i++) if (/^--(count|sec|lines|show)$/.test(a[i])) o[a[i].slice(2)] = +a[++i]; else pos.push(a[i]);
const [file, re] = pos; if (!file || (!re && !o.lines)) { console.error('쓰는 법: node tools/wait-for.mjs <파일> <정규식> [--count n] [--lines n] [--sec 초] [--show 줄수]'); process.exit(2); }
const rx = re && new RegExp(re), end = Date.now() + (o.sec || 6 * 3600) * 1000; let was = '', text = '';
for (;;) { try { const s = fs.statSync(file), k = s.size + '|' + s.mtimeMs; if (k !== was) { was = k; text = fs.readFileSync(file, 'utf8'); } } catch { text = ''; } const l = text.split(/\r?\n/).filter(Boolean); const ok = (!o.lines || l.length >= o.lines) && (!rx || l.filter((x) => rx.test(x)).length >= (o.count || 1)); if (ok || Date.now() > end) { if (o.show) console.log(l.slice(-o.show).join('\n')); if (!ok) console.log(`아직이다 (${l.length}줄)`); process.exitCode = ok ? 0 : 3; break; } await new Promise((r) => setTimeout(r, 1000)); }
