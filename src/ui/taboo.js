// Wave 6: 「금기의 밤 10종 (Taboo Night Challenges)」 선택 다이얼로그 (Balatro 챌린지 모드 · 100% 옻칠·황동 질감 UI)
import { $, $$, el, fmt, mount, meta, audio, toast, haptic, isReducedMotion, QA } from '../core.js?v=r351';
import { TABOOS, TABOO_STAKE, tabooModeUnlocked, tabooClearedCount, tabooMasteryTitle, isTabooOpen } from '../data/taboo.js?v=r351';

const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

mount('#dialogs', `
<dialog id="dlg-taboo" class="dlg wide frame" aria-labelledby="tb-title">
  <header>
    <h2 id="tb-title">금기의 밤 <small id="tb-progress">0/10 제패</small></h2>
    <span class="tb-head-rule">삼신할미 · 저승 ${TABOO_STAKE}단계 고정 · 무강화 · 서약 없음</span>
    <button type="button" class="x" data-close aria-label="닫기">✕</button>
  </header>
  <div class="tb-body">
    <div id="tb-grid" class="tb-grid" role="radiogroup" aria-label="금기의 밤 목록"></div>
    <aside id="tb-detail" class="tb-detail frame">
      <div id="tb-det-body" class="tb-det-body"></div>
      <div class="tb-det-foot">
        <button type="button" class="btn btn-red big" id="btn-tb-start" disabled>금기의 밤 입장 ▶</button>
      </div>
    </aside>
  </div>
</dialog>
`);

let selectedId = TABOOS[0].id;
let onStartTaboo = null;

export function setTabooStartHandler(fn) {
  onStartTaboo = fn;
}

const forceAll = () => QA;

function renderDetail(t) {
  const box = $('#tb-det-body');
  const startBtn = $('#btn-tb-start');
  if (!box || !startBtn || !t) return;
  const open = isTabooOpen(t, meta, forceAll());
  const rec = meta.tabooWins?.[t.id];
  const cleared = (rec?.wins | 0) > 0;
  const stars = '★'.repeat(t.stars) + '☆'.repeat(Math.max(0, 5 - t.stars));
  const clearedN = tabooClearedCount(meta);
  const lockMsg = !tabooModeUnlocked(meta, forceAll())
    ? '1회 이상 백귀야행을 제패하면 금기의 밤이 열린다.'
    : `금기의 밤 ${t.needWins}종 제패 시 해금 (현재 ${clearedN}종 제패)`;
  box.innerHTML = `
    <div class="tbd-top">
      <span class="tbd-ord">#${String(t.order).padStart(2, '0')}</span>
      <span class="tbd-stars" aria-label="난이도 ${t.stars}단계">${stars}</span>
      ${cleared ? '<em class="tbd-clear">제패 완료</em>' : open ? '<em class="tbd-open">도전 가능</em>' : '<em class="tbd-lock">봉인됨</em>'}
    </div>
    <h3 class="tbd-name">${escHtml(t.name)}</h3>
    <div class="tbd-row rule"><span>금기 규칙</span><p>${escHtml(t.rule)}</p></div>
    <div class="tbd-row bonus"><span>전용 보정</span><p>${escHtml(t.bonus)}</p></div>
    <div class="tbd-row ban"><span>금지 목록</span><p>${escHtml(t.banNote)}</p></div>
    ${t.tip ? `<div class="tbd-row tip"><span>공략 힌트</span><p>${escHtml(t.tip)}</p></div>` : ''}
    <div class="tbd-meta">
      ${cleared ? `<b>제패 ${rec.wins}회 · 최고 ${fmt(rec.bestScore || 0)}점</b>` : !open ? `<b class="lock-msg">${escHtml(lockMsg)}</b>` : '<b>첫 제패 보상: 금기 인장 + 공덕 120</b>'}
    </div>
  `;
  startBtn.disabled = !open;
  startBtn.textContent = open ? `「${t.name}」 입장 ▶` : '봉인된 금기';
}

function renderList() {
  const grid = $('#tb-grid');
  const prog = $('#tb-progress');
  const clearedN = tabooClearedCount(meta);
  const mTitle = tabooMasteryTitle(meta).title;
  if (prog) prog.textContent = mTitle ? `${clearedN}/${TABOOS.length} 제패 · 「${mTitle}」` : `${clearedN}/${TABOOS.length} 제패`;
  if (!grid) return;
  const fAll = forceAll();
  grid.replaceChildren(...TABOOS.map((t) => {
    const open = isTabooOpen(t, meta, fAll);
    const cleared = (meta.tabooWins?.[t.id]?.wins | 0) > 0;
    const on = selectedId === t.id;
    const card = el('button', `tb-card frame${open ? '' : ' locked'}${cleared ? ' cleared' : ''}${on ? ' sel' : ''}`);
    card.type = 'button';
    card.dataset.id = t.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', String(on));
    card.innerHTML = `
      <div class="tbc-top">
        <em>#${String(t.order).padStart(2, '0')}</em>
        <span class="tbc-badge">${cleared ? '★ 제패' : open ? '★'.repeat(t.stars) : `잠금 (${t.needWins}승)`}</span>
      </div>
      <b class="tbc-name">${escHtml(t.name)}</b>
      <small class="tbc-sub">${escHtml(t.rule)}</small>
    `;
    card.addEventListener('click', () => {
      audio.ui?.();
      if (!isReducedMotion()) haptic(8, 0);
      selectedId = t.id;
      for (const n of $$('.tb-card', grid)) {
        const hit = n.dataset.id === t.id;
        n.classList.toggle('sel', hit);
        n.setAttribute('aria-checked', String(hit));
      }
      renderDetail(t);
    });
    return card;
  }));
  const cur = TABOOS.find((x) => x.id === selectedId) || TABOOS[0];
  renderDetail(cur);
}

export function openTaboo() {
  const dlg = $('#dlg-taboo');
  if (!dlg) return;
  renderList();
  if (!dlg.open) dlg.showModal();
  if (!isReducedMotion()) haptic(10, 0);
}

$('#dlg-taboo .x')?.addEventListener('click', () => { audio.ui?.(); $('#dlg-taboo').close(); });
$('#btn-tb-start')?.addEventListener('click', () => {
  const t = TABOOS.find((x) => x.id === selectedId);
  if (!t || !isTabooOpen(t, meta, forceAll())) {
    audio.deny?.();
    toast('아직 봉인된 금기다', 2000);
    return;
  }
  audio.ui?.();
  audio.gong?.(1);
  if (!isReducedMotion()) haptic([12, 18, 12], 1);
  $('#dlg-taboo').close();
  if (typeof onStartTaboo === 'function') onStartTaboo(t);
});
