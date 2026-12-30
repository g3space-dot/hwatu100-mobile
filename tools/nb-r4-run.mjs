#!/usr/bin/env node
// 작업표를 로컬 나노바나나 작업기(구독 · 127.0.0.1:17795)로 돌린다. 한 번에 두 개까지만 건다(다른 게임과 같이 쓴다).
// 사용: node tools/nb-r4-run.mjs [--jobs _work/r4/art/jobs-r4.json] [--only a,b] [--again] [--dry]
//   이미 있는 원본은 건너뛴다. --again 이면 옛 원본을 <이름>.prevN.png 로 남기고 다시 뽑는다.
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; }; const has = (k) => process.argv.includes(k);
const only = arg('--only', '').split(',').filter(Boolean); const name = (j) => path.basename(j.out, '.png'); const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let queue = JSON.parse(fs.readFileSync(arg('--jobs', '_work/r4/art/jobs-r4.json'), 'utf8')).filter((j) => !only.length || only.includes(name(j)));
if (!has('--again')) queue = queue.filter((j) => !fs.existsSync(j.out));
console.log(`할 일 ${queue.length}: ${queue.map(name).join(', ')}`); if (has('--dry')) process.exit(0);
const STAGE = path.resolve('C:/KAMZA/nb-worker/staging'); const failed = [];
const head = (j) => { const r = (j.refs || []).map((p) => path.resolve(p)); if (!r.length) return '';
  const how = j.refMode === 'edit' ? 'EDIT the FIRST attached reference image: keep its composition, camera angle, and the exact position and size of everything, and change only what is described below. The second image only shows the wanted decoration details; do not copy its cards, portraits, effects or text.'
    : j.refMode === 'design' ? 'Use the attached reference image file(s) as the design to recreate: same shape, colors, proportions and pixel art style, but isolated and without any text.'
    : 'Use the attached reference image file(s) ONLY as an art-style reference (same pixel size, same outline weight, same palette, same lighting). Do not copy their subjects.';
  return `${how}\nReference image paths to pass to the image generator: ${r.join(' ; ')}\n\n`; };
// fetch 는 5분이면 끊는다. 다른 게임 뒤에 줄 서면 그보다 오래 걸리므로 http 로 부른다(최대 15분)
const post = (body) => new Promise((ok, no) => { const d = JSON.stringify(body);
  const r = http.request({ host: '127.0.0.1', port: 17795, path: '/generate', method: 'POST', headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(d) }, timeout: 900000 }, (res) => { let o = ''; res.setEncoding('utf8'); res.on('data', (c) => { o += c; }); res.on('end', () => { try { ok(JSON.parse(o)); } catch (e) { no(e); } }); });
  r.on('timeout', () => r.destroy(new Error('15분 초과'))); r.on('error', no); r.end(d); });
async function one(j) {
  for (let t = 1, q = 0; t <= 3;) {
    const t0 = Date.now(); let a;
    try { a = await post({ prompt: head(j) + j.prompt, out: path.resolve(j.out), ratio: j.ratio, waitSec: 280 }); }
    catch (e) { a = { ok: false, status: e.message }; }
    if (a.ok && a.out && fs.existsSync(a.out)) {
      fs.mkdirSync(path.dirname(j.out), { recursive: true });
      if (fs.existsSync(j.out)) { let n = 1; while (fs.existsSync(j.out.replace('.png', `.prev${n}.png`))) n++; fs.renameSync(j.out, j.out.replace('.png', `.prev${n}.png`)); }
      fs.copyFileSync(a.out, j.out);
      if (path.dirname(path.resolve(a.out)) === STAGE && path.basename(a.out).endsWith(path.basename(j.out))) fs.unlinkSync(a.out);   // 우리가 만든 것만
      console.log(`[완료] ${name(j)} ${Math.round((Date.now() - t0) / 1000)}초`); return;
    }
    console.log(`[다시] ${name(j)} ${a.status || a.error} ${String(a.detail || '').replace(/\S+@\S+/g, '(가림)').replace(/\s+/g, ' ').slice(0, 140)}`);
    if (a.status === 'quota_blocked' && q++ < 40) { await sleep(q > 10 ? 60000 : 30000); continue; }
    t++;
  }
  failed.push(name(j));
}
await Promise.all([0, 1].map(async () => { while (queue.length) { const j = queue.shift(); if (!has('--again') && fs.existsSync(j.out)) continue; await one(j); } }));
console.log(`끝 · 못 한 것 ${JSON.stringify(failed)}`);
