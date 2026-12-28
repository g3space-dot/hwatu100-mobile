// 1:1 염라대왕전(1차 염라 2페이즈 · 진 염라대왕 2페이즈 공용) — 염라 손패 · 자기 차례 패 투하 · 획득패(광·열끗·띠·피) 트레이
import { $, el, fmt, mount, audio, vfx, game, spd, sleep, lrect } from '../core.js';
import { skinCardPath } from '../skins.js';

let mounted = false;

function ensureMount() {
  if (mounted && $('#ym-enemy-tray')) return;
  if (!$('#scr-battle')) return;
  mount('#scr-battle', `
<aside id="ym-enemy-tray" aria-label="염라대왕 패 현황" hidden>
  <div class="yme-head">
    <span class="yme-title">염라 손패 <b id="yme-hand-n">8</b>장</span>
    <span class="yme-score">염라 <b id="yme-score-n">0</b>점</span>
  </div>
  <div id="yme-hand" class="yme-hand" aria-hidden="true"></div>
  <div class="yme-cap-grid" id="yme-cap">
    <div class="yme-slot" data-k="gwang"><span class="yme-lbl">광 <b id="yme-cg">0</b></span><div class="yme-cards" id="yme-cards-gwang"></div></div>
    <div class="yme-slot" data-k="yeol"><span class="yme-lbl">열끗 <b id="yme-cy">0</b></span><div class="yme-cards" id="yme-cards-yeol"></div></div>
    <div class="yme-slot" data-k="tti"><span class="yme-lbl">띠 <b id="yme-ct">0</b></span><div class="yme-cards" id="yme-cards-tti"></div></div>
    <div class="yme-slot" data-k="pi"><span class="yme-lbl">피 <b id="yme-cp">0</b></span><div class="yme-cards" id="yme-cards-pi"></div></div>
  </div>
</aside>
`);
  mounted = true;
}

function activeState() {
  if (!game || game.over) return null;
  if (game.trueYeomraP2 && game.trueYeomraP2.stage !== 'defeated') return game.trueYeomraP2;
  if (game.yeomraP2 && game.yeomraP2.stage !== 'shatter') return game.yeomraP2;
  return null;
}

export function syncYeomraEnemyTray() {
  ensureMount();
  const tray = $('#ym-enemy-tray');
  if (!tray) return;
  const st = activeState();
  if (!st) {
    tray.hidden = true;
    return;
  }
  tray.hidden = false;
  const handCount = Array.isArray(st.yeomraHand) ? st.yeomraHand.length : 0;
  const cap = st.yeomraCap || { gwang: [], yeol: [], tti: [], pi: [] };
  const sc = st.yeomraScore || 0;

  const hn = $('#yme-hand-n'); if (hn) hn.textContent = String(handCount);
  const sn = $('#yme-score-n'); if (sn) sn.textContent = fmt(sc);

  const handBox = $('#yme-hand');
  if (handBox) {
    const backUrl = skinCardPath('assets/cards/back.png');
    const showN = Math.min(8, handCount);
    handBox.innerHTML = '';
    for (let i = 0; i < showN; i++) {
      const c = el('i', 'yme-back');
      c.style.backgroundImage = `url('${backUrl}')`;
      c.style.setProperty('--i', String(i));
      c.style.setProperty('--n', String(showN));
      handBox.appendChild(c);
    }
  }

  const piVal = (cap.pi || []).reduce((a, c) => a + (c.piVal || 1), 0);
  const counts = { gwang: (cap.gwang || []).length, yeol: (cap.yeol || []).length, tti: (cap.tti || []).length, pi: piVal };
  const ids = { gwang: '#yme-cg', yeol: '#yme-cy', tti: '#yme-ct', pi: '#yme-cp' };
  for (const k of ['gwang', 'yeol', 'tti', 'pi']) {
    const numEl = $(ids[k]); if (numEl) numEl.textContent = String(counts[k]);
    const box = $(`#yme-cards-${k}`); if (!box) continue;
    box.innerHTML = '';
    const list = (cap[k] || []).slice(-10);
    const step = list.length > 5 ? 11 : 16;
    list.forEach((c, idx) => {
      const cardEl = el('div', 'yme-mini');
      cardEl.style.left = `${idx * step}px`;
      cardEl.style.backgroundImage = `url('${skinCardPath(c.img)}')`;
      cardEl.title = c.name || '';
      box.appendChild(cardEl);
    });
  }
}

function flyEnemyCard(imgPath, from, to, ms = 240, { glow = false, scaleFrom = 0.72, scaleTo = 1.0 } = {}) {
  const scr = $('#scr-battle');
  if (!scr) return Promise.resolve();
  const node = el('div', 'yme-fly' + (glow ? ' glow' : ''));
  node.style.backgroundImage = `url('${imgPath}')`;
  node.style.left = `${from.x - 36}px`;
  node.style.top = `${from.y - 54}px`;
  scr.appendChild(node);
  const dx = to.x - from.x, dy = to.y - from.y;
  const anim = node.animate([
    { transform: `translate3d(0,0,0) scale(${scaleFrom}) rotate(-8deg)`, opacity: 0.9 },
    { transform: `translate3d(${dx * 0.55}px, ${dy * 0.55 - 24}px, 0) scale(${Math.max(scaleFrom, scaleTo) * 1.14}) rotate(4deg)`, opacity: 1, offset: 0.55 },
    { transform: `translate3d(${dx}px, ${dy}px, 0) scale(${scaleTo}) rotate(0deg)`, opacity: 1 },
  ], { duration: Math.max(90, ms / Math.max(0.6, spd())), easing: 'cubic-bezier(.22,.88,.32,1)', fill: 'forwards' });
  return anim.finished.catch(() => {}).finally(() => node.remove());
}

/** 염라대왕 차례 실제 패 내기 + 획득 애니메이션 */
export async function playYeomraPlay(e, renderBattle) {
  ensureMount();
  syncYeomraEnemyTray();
  const tray = $('#ym-enemy-tray');
  const handEl = $('#yme-hand');
  const capEl = $('#yme-cap');
  if (!tray || !e?.card) {
    renderBattle?.();
    return;
  }
  const fast = e.mode === 'true';
  const from = handEl ? lrect(handEl) : { cx: 1140, cy: 170 };
  const capRect = capEl ? lrect(capEl) : { cx: 1140, cy: 330 };
  const center = { x: 640 + (Math.random() - 0.5) * 90, y: 360 + (Math.random() - 0.5) * 30 };

  tray.classList.add('acting');
  const cardImg = skinCardPath(e.card.img);
  audio.flip?.(!!e.matched);
  await flyEnemyCard(cardImg, { x: from.cx, y: from.cy }, center, fast ? 190 : 280, { glow: true, scaleFrom: 0.65, scaleTo: 1.08 });
  audio.slap?.(e.matched ? 0.9 : 0.68);
  vfx.ring?.(center.x, center.y, e.matched ? 120 : 80, e.matched ? 'red' : 'gold');

  if (e.captured?.length) {
    await sleep((fast ? 70 : 120) / Math.max(0.6, spd()));
    audio.take?.();
    const jobs = e.captured.slice(0, 4).map((c, idx) =>
      flyEnemyCard(
        skinCardPath(c.img),
        { x: center.x + (idx - 1) * 26, y: center.y },
        { x: capRect.cx, y: capRect.cy },
        fast ? 170 : 240,
        { scaleFrom: 0.95, scaleTo: 0.58 }
      )
    );
    await Promise.all(jobs);
    tray.classList.add('got');
    setTimeout(() => tray.classList.remove('got'), 280);
  }

  tray.classList.remove('acting');
  syncYeomraEnemyTray();
  renderBattle?.();
}
