#!/usr/bin/env node
/** 남은 메모리가 넉넉해질 때까지 프로세스 하나로 기다린다. node tools/wait-mem.mjs [--gb 3] [--sec 170]  6초 간격으로 세 번 내리 넘으면 끝(0), 시간을 넘기면 종료 코드 3 */
import { freeGB } from './qa-lock.mjs'; const a = process.argv.slice(2), v = (k, d) => (a.includes('--' + k) ? +a[a.indexOf('--' + k) + 1] : d), need = v('gb', 3), end = Date.now() + v('sec', 170) * 1000; let ok = 0, g = 0;
while (Date.now() < end) { g = freeGB(); ok = g >= need ? ok + 1 : 0; if (ok >= 3) { console.log(`남은 메모리 ${g}GB`); process.exit(0); } await new Promise((r) => setTimeout(r, ok ? 6000 : 9000)); } console.log(`아직 모자라다: ${g}GB`); process.exit(3);
