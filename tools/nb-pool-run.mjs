#!/usr/bin/env node
// 작업표를 나노바나나 4계정 분산 도구(정본을 실행만 한다)로 돌린다. 계정마다 한 번에 한 장. 한도가 찬 계정은 그 자리에서 뺀다.
// 사용: node tools/nb-pool-run.mjs --names p3_door_a,p3_g_halmi [--accounts keia,g3a,susua]
// 다른 PC 는 Z: 의 참고 그림을 못 읽으므로 참고 그림 대신 화풍을 글로 붙인다. 참고 그림이 꼭 필요한 'edit' 작업은 하지 않는다.
import fs from 'node:fs'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url';
process.chdir(path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));   // 어느 PC, 어느 폴더에서 불러도 게임 폴더에서 돈다
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const TOOL = 'G:/내 드라이브/RIZO_SHARED/p05_AI_SHARED/nanobanana_router/nanobanana-dispatch.mjs';
const all = ['jobs-r4.json', 'jobs-redo2.json', 'jobs-redo3.json', 'jobs-redo4.json'].map((f) => '_work/r4/art/' + f).filter((f) => fs.existsSync(f)).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')));
const name = (j) => path.basename(j.out, '.png'); const names = arg('--names', '').split(',').filter(Boolean);
const queue = names.map((n) => all.findLast((j) => name(j) === n)).filter((j) => j && !fs.existsSync(j.out) && j.refMode !== 'edit'); const accts = arg('--accounts', 'keia,g3a,susua').split(',');
const FRAME = 'The frame is a flat square aged gold band with stepped Korean lattice fretwork in all four corners, small square knot ornaments at the middle of each side, on a dark red base, about one ninth of the width thick.';
const STYLE = {
  boss: `Hand-placed 32-bit era sprite art, painterly pixel clusters, dark brown-black outlines, strong rim light from embers. ${FRAME}`,
  full: 'Hand-placed 32-bit era pixel art like a dark late-1990s adventure game: visible small square pixels, clustered shading with light dithering, dark brown-black outlines, deep shadows, muted crimson, charcoal, aged gold and cream, warm candle rim light.',
  icon: 'Hand-placed 32-bit era item icons: each about 96 pixels wide, thick near-black outline, three or four shades per material, warm highlight from the upper left, muted aged colors.',
};
const styleOf = (j) => STYLE[/boss/.test(name(j)) ? 'boss' : j.process.kind === 'full' ? 'full' : 'icon'];
const clean = (p) => p.replace(/ (Same|same)[^.]*(reference|in the reference)[^.]*\./g, '').replace(/ are identical to the five portraits in the reference image/g, ' follow the description').replace(/ than the grandmother in the reference/g, '').replace(/ from the grandmother in the reference/g, ' from a grandmother with a hair pin').replace(/ exactly as small as in the reference image/g, '').replace(/ as in the reference image/g, '');
const run = (acct, j) => new Promise((ok) => { const tmp = path.resolve('_work/r4/art/out/nb', name(j) + '.png'); fs.mkdirSync(path.dirname(tmp), { recursive: true }); fs.rmSync(tmp, { force: true });
  const c = spawn(process.execPath, [TOOL, '--accounts', acct, '--prompt', `${clean(j.prompt)} ${styleOf(j)}`, '--out', tmp, '--ratio', j.ratio, '--wait', '300'], { windowsHide: true }); let o = '';
  c.stdout.on('data', (d) => { o += d; }); c.stderr.on('data', (d) => { o += d; });
  c.on('close', () => ok({ ok: fs.existsSync(tmp) && fs.statSync(tmp).size > 15000, tmp, o: o.replace(/\S+@\S+/g, '(가림)').replace(/\s+/g, ' ') })); });
const blocked = [], missed = [];
await Promise.all(accts.map(async (acct) => { let bad = 0;
  while (queue.length) { const j = queue.shift(); if (fs.existsSync(j.out)) continue; const t0 = Date.now(); const r = await run(acct, j);
    if (r.ok) { fs.mkdirSync(path.dirname(j.out), { recursive: true }); fs.copyFileSync(r.tmp, j.out); fs.rmSync(r.tmp); console.log(`[완료] ${name(j)} ${acct} ${Math.round((Date.now() - t0) / 1000)}초`); bad = 0; continue; }
    const quota = /quota|QUOTA|rate.?limit|exhausted|503/i.test(r.o); console.log(`[실패] ${name(j)} ${acct} ${r.o.slice(0, 420)}`);
    queue.unshift(j); if (quota || ++bad >= 2) { blocked.push(`${acct}:${quota ? '한도' : '오류'}`); return; } } }));
missed.push(...queue.map(name)); console.log(`끝 · 멈춘 계정 ${JSON.stringify(blocked)} · 못 한 것 ${JSON.stringify(missed)}`);
