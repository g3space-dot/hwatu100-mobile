#!/usr/bin/env node
/**
 * 01-B 나노바나나 생성기 v2 (Gemini 웹 "이미지" 화면 · 구독 포함 · 유료 API 0)
 * - R-049: 공용 크롬 :9222, 히든 백그라운드 탭 1개만 열고 자기 탭만 닫는다.
 * - 가로세로 비율/해상도 칩을 직접 고르고, 전송 실패·오류 응답은 자동 재시도한다.
 * 사용: node tools/nb-gen.mjs --batch jobs.json   (jobs: [{out, prompt, ratio, res}])
 *       node tools/nb-gen.mjs --prompt "..." --out x.png [--ratio 16:9] [--res 2K]
 */
import fs from 'node:fs';
import path from 'node:path';
import { openTurboTab } from 'file:///C:/KAMZA/tools/cdp-core.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL = process.env.NB_WEB_URL || 'https://gemini.google.com/u/1/image';

async function gen(item) {
  const absOut = path.resolve(item.out);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  const s = await openTurboTab(URL, { port: 9222, width: 1280, height: 900, hud: false, background: true });
  const ev = (js) => s.evalJs(js);
  const click = async (b) => {
    const x = b.x + b.w / 2, y = b.y + b.h / 2;
    for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await s.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  };
  const find = (reSrc, minY = 0) => ev(`(() => { const re = new RegExp(${JSON.stringify(reSrc)}, 'i');
    for (const el of document.querySelectorAll('button,[role=button],[role=menuitem],[role=menuitemradio],[role=option],[role=radio]')) {
      const r = el.getBoundingClientRect(); if (r.width < 5 || r.y < ${minY}) continue;
      const t = ((el.innerText || '').replace(/\\s+/g, ' ').trim() + '|' + (el.getAttribute('aria-label') || ''));
      if (re.test(t)) return { x: r.x, y: r.y, w: r.width, h: r.height, t };
    } return null; })()`);
  const pickChip = async (chipRe, optRe) => {
    const chip = await find(chipRe, 600); if (!chip) return false;
    await click(chip); await sleep(800);
    const opt = await find(optRe, 300); if (!opt) return false;
    await click(opt); await sleep(500); return true;
  };
  try {
    for (let i = 0; i < 40; i++) { if (await find('가로세로 비율|Aspect ratio', 600)) break; await sleep(500); }
    await sleep(600);
    const ratio = item.ratio || '1:1';
    const okRatio = await pickChip('가로세로 비율|Aspect ratio', `^${ratio}\\|`);
    if (item.res === '2K') await pickChip('해상도|Resolution', '^2K\\|');
    const prompt = okRatio ? item.prompt : `${item.prompt}\nAspect ratio: ${ratio}.`;
    const typed = await ev(`(() => { const ed = document.querySelector('rich-textarea .ql-editor, [contenteditable="true"][role="textbox"]'); if (!ed) return false; ed.focus();
      document.execCommand('selectAll', false, null); document.execCommand('insertText', false, ${JSON.stringify(prompt)}); return true; })()`);
    if (!typed) throw new Error('PROMPT_BOX_NOT_FOUND');
    await sleep(700);
    // 전송 (버튼 → Enter 폴백), 전송 확인
    let sent = false;
    for (let a = 0; a < 4 && !sent; a++) {
      const btn = await find('메시지 보내기|보내기|Send message|^Send', 600);
      if (btn && a < 2) await click(btn);
      else { await ev(`document.querySelector('rich-textarea .ql-editor, [contenteditable="true"][role="textbox"]')?.focus()`);
        await s.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' });
        await s.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); }
      await sleep(2500);
      sent = await ev(`(() => { const ed = document.querySelector('rich-textarea .ql-editor, [contenteditable="true"][role="textbox"]'); const empty = !ed || (ed.innerText || '').trim().length < 3;
        return empty || !!document.querySelector('user-query, .user-query-container, model-response'); })()`);
    }
    if (!sent) throw new Error('SEND_FAILED');

    const deadline = Date.now() + (item.timeoutSec || 150) * 1000;
    let found = null;
    while (Date.now() < deadline) {
      await sleep(2500);
      const imgs = await ev(`[...document.querySelectorAll('generated-image img, single-image img, response-container img, model-response img')]
        .map(i => ({ src: i.currentSrc || i.src || '', nw: i.naturalWidth || 0, nh: i.naturalHeight || 0 }))
        .filter(i => i.nw >= 400 && i.nh >= 300 && /googleusercontent|blob:|data:image/i.test(i.src))`);
      if (imgs && imgs.length) { imgs.sort((a, b) => b.nw * b.nh - a.nw * a.nh); found = imgs[0]; await sleep(1500); break; }
      const st = await ev(`(() => { const m = [...document.querySelectorAll('model-response')].pop(); if (!m) return ''; const busy = !!document.querySelector('[aria-label*="중지"], [aria-label*="Stop"]'); return (busy ? 'BUSY ' : 'DONE ') + (m.innerText || '').slice(-300); })()`);
      if (/^DONE/.test(st) && /error|오류|문제가 발생|할 수 없|can't|cannot|unable|한도|limit/i.test(st)) throw new Error('RESPONSE_ERROR: ' + st.replace(/\s+/g, ' ').slice(0, 200));
    }
    if (!found) throw new Error('IMAGE_TIMEOUT');
    const dataUrl = await ev(`(async () => { const src = ${JSON.stringify(found.src)};
      const hi = src.includes('googleusercontent.com') ? src.replace(/=w\\d+(-h\\d+)?[^&]*/i, '=s0').replace(/=s\\d+[^&]*/i, '=s0') : src;
      for (const u of [hi, src]) { try { const r = await fetch(u, { credentials: 'include' }); if (!r.ok) continue; const b = await r.blob();
        return await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(b); }); } catch (e) {} }
      const img = [...document.querySelectorAll('img')].find(i => (i.currentSrc || i.src) === src); if (!img) return null;
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); return c.toDataURL('image/png'); })()`);
    if (!dataUrl || !dataUrl.startsWith('data:image/')) throw new Error('IMAGE_EXTRACT_FAILED');
    const buf = Buffer.from(dataUrl.split(',')[1], 'base64');
    fs.writeFileSync(absOut, buf);
    return { ok: true, out: absOut, bytes: buf.length, nw: found.nw, nh: found.nh, ratioChip: okRatio };
  } finally { await s.close().catch(() => {}); }
}

async function genRetry(item, tries = 3) {
  let last;
  for (let t = 1; t <= tries; t++) {
    try { return await gen(item); } catch (e) { last = e; console.error(`  retry ${t}/${tries} ${path.basename(item.out)}: ${e.message.slice(0, 160)}`); if (/한도|limit/i.test(e.message)) break; await sleep(4000 * t); }
  }
  return { ok: false, out: item.out, error: last.message };
}

const args = process.argv.slice(2);
if (args[0] === '--batch') {
  const jobs = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  const conc = Math.max(1, parseInt(args[2] || '1', 10));
  let idx = 0, okN = 0; const failed = [];
  async function worker() {
    while (idx < jobs.length) {
      const k = idx++; const job = jobs[k];
      if (fs.existsSync(job.out) && fs.statSync(job.out).size > 30000) { okN++; console.log(`[SKIP ${k + 1}/${jobs.length}] ${path.basename(job.out)}`); continue; }
      const r = await genRetry(job);
      if (r.ok) { okN++; console.log(`[OK ${k + 1}/${jobs.length}] ${path.basename(job.out)} ${r.nw}x${r.nh} ${r.bytes}B`); }
      else { failed.push(path.basename(job.out)); console.log(`[FAIL ${k + 1}/${jobs.length}] ${path.basename(job.out)}: ${r.error.slice(0, 200)}`); }
    }
  }
  await Promise.all(Array.from({ length: conc }, worker));
  console.log(`DONE ok=${okN}/${jobs.length} failed=${JSON.stringify(failed)}`);
  process.exit(0);
} else {
  const get = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
  const r = await genRetry({ prompt: get('--prompt'), out: get('--out'), ratio: get('--ratio', '1:1'), res: get('--res') });
  console.log(JSON.stringify(r));
  process.exit(r.ok ? 0 : 1);
}
