#!/usr/bin/env node
/**
 * 01-B Nano Banana Web Generator (Gemini Ultra /u/1/app via R-049 Chrome :9222)
 * - 100% subscription-included Gemini Web Nano Banana (0 paid API keys)
 * - Hidden background tab (background: true, hud: false)
 * - Closes ONLY its own tab on exit
 */
import fs from 'node:fs';
import path from 'node:path';
import { openTurboTab } from 'file:///C:/KAMZA/tools/cdp-core.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SLOT_URL = process.env.NB_WEB_URL || 'https://gemini.google.com/u/1/app';

async function listButtons(evalJs) {
  return evalJs(`(() => {
    return [...document.querySelectorAll('button, [role="button"], [role="menuitem"], [role="menuitemcheckbox"], [role="option"]')]
      .map((el) => {
        const r = el.getBoundingClientRect();
        return {
          text: (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 80),
          aria: (el.getAttribute('aria-label') || '').trim().slice(0, 80),
          x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height),
        };
      })
      .filter((b) => b.width > 4 && b.height > 4 && (b.text || b.aria));
  })()`);
}

async function clickCenter(send, rect) {
  const x = Math.round(rect.x + rect.width / 2);
  const y = Math.round(rect.y + rect.height / 2);
  await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

async function enableCreateImageTool(session) {
  const btns = await listButtons((e) => session.evalJs(e));
  // Check if image creation chip is already active
  if (btns.some((b) => /이미지|Image/i.test(b.text) && b.y > 450 && b.width < 180)) {
    return true;
  }
  const toolsBtn = btns.find((b) =>
    /업로드\s*및\s*도구|^(도구|Tools)$/i.test(b.aria + ' ' + b.text) ||
    /도구|Tools|toolbox/i.test(b.aria)
  );
  if (!toolsBtn) return false;
  await clickCenter((m, p) => session.send(m, p), toolsBtn);
  await sleep(700);
  const items = await listButtons((e) => session.evalJs(e));
  const imgBtn = items.find((b) => /이미지\s*생성|이미지\s*만들기|Create\s*image|Imagen|Nano\s*Banana/i.test(b.text + ' ' + b.aria));
  if (imgBtn) {
    await clickCenter((m, p) => session.send(m, p), imgBtn);
    await sleep(600);
    return true;
  }
  await session.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
  return false;
}

async function generateOne(item) {
  const absOut = path.resolve(item.out);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });

  const session = await openTurboTab(SLOT_URL, {
    port: 9222,
    width: 1280,
    height: 900,
    hud: false,
    background: true,
  });

  try {
    await session
      .waitForSelector('rich-textarea .ql-editor, [contenteditable="true"][role="textbox"], textarea', {
        visible: true,
        timeoutMs: 15000,
      })
      .catch(() => {});
    await sleep(800);

    const toolSelected = await enableCreateImageTool(session);
    const fullPrompt = `${toolSelected ? '' : 'Generate an image: '}${item.prompt}${item.ratio ? `\nAspect ratio: ${item.ratio}.` : ''}`;

    const okFocus = await session.evalJs(`(() => {
      const ed = document.querySelector('rich-textarea .ql-editor, [contenteditable="true"][role="textbox"], textarea');
      if (!ed) return false;
      ed.focus();
      if (ed.tagName === 'TEXTAREA') {
        ed.value = ${JSON.stringify(fullPrompt)};
        ed.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        document.execCommand('selectAll', false, null);
        document.execCommand('insertText', false, ${JSON.stringify(fullPrompt)});
      }
      return true;
    })()`);
    if (!okFocus) throw new Error('PROMPT_BOX_NOT_FOUND');
    await sleep(500);

    const btns = await listButtons((e) => session.evalJs(e));
    const sendBtn = btns.find((b) =>
      b.x > 300 &&
      (/메시지\s*보내기|Send\s*message/i.test(b.aria) || /^(제출|보내기|전송|Send|Submit)$/i.test(b.text.trim()))
    );
    if (sendBtn) {
      await clickCenter((m, p) => session.send(m, p), sendBtn);
    } else {
      await session.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await session.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
    }

    // Wait for generated image inside response container
    const deadline = Date.now() + (item.timeoutSec || 120) * 1000;
    let foundSrc = null;
    while (Date.now() < deadline) {
      await sleep(2500);
      const imgs = await session.evalJs(`(() => {
        const list = [...document.querySelectorAll('generated-image img, single-image img, response-container img, model-response img, img')];
        return list
          .map(img => ({
            src: img.currentSrc || img.src || '',
            nw: img.naturalWidth || 0,
            nh: img.naturalHeight || 0,
            alt: img.alt || '',
            cls: img.className || '',
          }))
          .filter(i => i.nw >= 400 && i.nh >= 400 && /googleusercontent|blob:|data:image/i.test(i.src) && !/avatar|profile|photo/i.test(i.alt + ' ' + i.cls));
      })()`);
      if (imgs && imgs.length > 0) {
        // pick largest
        imgs.sort((a, b) => (b.nw * b.nh) - (a.nw * a.nh));
        foundSrc = imgs[0];
        await sleep(1500); // wait for final crisp load
        break;
      }
      // Check rate limit text
      const errText = await session.evalJs(`document.body.innerText.slice(-400)`);
      if (/한도에\s*도달|rate\s*limit|can't\s*generate\s*more|quota/i.test(errText)) {
        throw new Error('GEMINI_WEB_LIMIT: ' + errText.slice(-160));
      }
    }

    if (!foundSrc) {
      let tail = '';
      try {
        tail = await session.evalJs(`(() => { const m = [...document.querySelectorAll('model-response, response-container')].pop(); return (m ? m.innerText : document.body.innerText).slice(-500); })()`);
        const r = await session.send('Page.captureScreenshot', { format: 'png' });
        fs.writeFileSync(absOut + '.timeout.png', Buffer.from(r.data, 'base64'));
      } catch {}
      throw new Error('IMAGE_TIMEOUT: ' + String(tail).replace(/\s+/g, ' '));
    }

    // Fetch full-resolution image via canvas/fetch in page context
    // Prefer full-res googleusercontent URL (=s0 or original) if possible
    const dataUrl = await session.evalJs(`(async () => {
      const src = ${JSON.stringify(foundSrc.src)};
      try {
        // Try upgrading googleusercontent size param for crisp full resolution
        const hiSrc = src.includes('googleusercontent.com') ? src.replace(/=w\\d+(-h\\d+)?[^&]*/i, '=s0').replace(/=s\\d+[^&]*/i, '=s0') : src;
        let resp = await fetch(hiSrc, { credentials: 'include' });
        if (!resp.ok) resp = await fetch(src, { credentials: 'include' });
        const blob = await resp.blob();
        return await new Promise((res, rej) => {
          const fr = new FileReader();
          fr.onload = () => res(fr.result);
          fr.onerror = rej;
          fr.readAsDataURL(blob);
        });
      } catch (e) {
        // Fallback: draw img element onto canvas
        const img = [...document.querySelectorAll('img')].find(i => (i.currentSrc || i.src) === src);
        if (!img) return null;
        const c = document.createElement('canvas');
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        return c.toDataURL('image/png');
      }
    })()`);

    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      throw new Error('IMAGE_EXTRACT_FAILED');
    }
    const base64 = dataUrl.split(',')[1];
    const buf = Buffer.from(base64, 'base64');
    fs.writeFileSync(absOut, buf);
    return { ok: true, out: absOut, bytes: buf.length, nw: foundSrc.nw, nh: foundSrc.nh };
  } finally {
    await session.close().catch(() => {});
  }
}

const args = process.argv.slice(2);
if (args[0] === '--batch' && args[1]) {
  const jobs = JSON.parse(fs.readFileSync(args[1], 'utf8'));
  const concurrency = Math.max(1, parseInt(args[2] || '2', 10));
  const results = new Array(jobs.length);
  let idx = 0;
  async function worker() {
    while (idx < jobs.length) {
      const myIdx = idx++;
      const job = jobs[myIdx];
      if (fs.existsSync(job.out) && fs.statSync(job.out).size > 30000) {
        results[myIdx] = { ok: true, skipped: true, out: job.out, bytes: fs.statSync(job.out).size };
        console.log(`[SKIP ${myIdx + 1}/${jobs.length}] ${path.basename(job.out)}`);
        continue;
      }
      try {
        console.log(`[GEN ${myIdx + 1}/${jobs.length}] ${path.basename(job.out)}...`);
        const r = await generateOne(job);
        results[myIdx] = r;
        console.log(`[OK  ${myIdx + 1}/${jobs.length}] ${path.basename(job.out)} (${r.bytes}B, ${r.nw}x${r.nh})`);
      } catch (e) {
        results[myIdx] = { ok: false, out: job.out, error: e.message };
        console.error(`[ERR ${myIdx + 1}/${jobs.length}] ${path.basename(job.out)}: ${e.message}`);
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, worker));
  console.log(JSON.stringify({ total: jobs.length, ok: results.filter(r => r?.ok).length, results }, null, 2));
} else {
  const promptIdx = args.indexOf('--prompt');
  const outIdx = args.indexOf('--out');
  const ratioIdx = args.indexOf('--ratio');
  if (promptIdx < 0 || outIdx < 0) {
    console.error('Usage: node nb-web-gen.mjs --prompt "..." --out "..." [--ratio 16:9]  OR  --batch jobs.json [concurrency]');
    process.exit(2);
  }
  const r = await generateOne({
    prompt: args[promptIdx + 1],
    out: args[outIdx + 1],
    ratio: ratioIdx >= 0 ? args[ratioIdx + 1] : '16:9',
  });
  console.log(JSON.stringify(r, null, 2));
}
