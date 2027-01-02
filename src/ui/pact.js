// 첫 굿판 서약 (Slay the Spire Neow's Blessing) — 3장 서약 + 무서약 선택 오버레이
import { $, $$, el, mount, meta, saveMeta, audio, haptic, isReducedMotion } from '../core.js?v=r351';
import { PACT_FAMILIES, NO_PACT, rollPacts } from '../data/pacts.js?v=r351';
import { guardianOf } from './guardian.js?v=r351';

mount('#stage', `
<div id="pact-screen" class="overlay" hidden>
  <div class="pact-panel frame">
    <header class="pact-head">
      <em id="pact-kicker">첫 굿판 서약 · 축복과 대가</em>
      <h2>이번 밤의 서약을 고르거라</h2>
      <p id="pact-sub"></p>
    </header>
    <div id="pact-cards" class="pact-cards" role="radiogroup" aria-label="첫 굿판 서약 선택"></div>
    <div class="pact-foot">
      <button type="button" class="btn btn-dark" id="btn-pact-none">서약 없이 간다 <small>첫 판 수금 +20% · 대가 없음</small></button>
      <button type="button" class="btn btn-gold big" id="btn-pact-ok" disabled>서약을 고르세요</button>
      <button type="button" class="btn btn-iron" id="btn-pact-back">돌아가기</button>
    </div>
    <div class="pact-keys"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 서약 선택 · <kbd>0</kbd> 무서약 · <kbd>Enter</kbd> 확정 · <kbd>ESC</kbd> 돌아가기</div>
  </div>
</div>
`);

let _open = false;
export const pickingPact = () => _open;

/** 서약 3장 + 무서약 선택. 반환: 선택한 서약 객체 (또는 NO_PACT), 취소 시 null */
export function pickPact({ seed, guardianId = 'halmi', stake = 0, winStreak = 0, winStreakMinStake = 0, nemesisName = '' } = {}) {
  const wrap = $('#pact-screen');
  if (!wrap) return Promise.resolve(NO_PACT);

  const recent = Array.isArray(meta.recentPacts) ? meta.recentPacts : [];
  const offers = rollPacts(seed, guardianId, stake, recent, { winStreak, winStreakMinStake, nemesisName });
  const gInfo = guardianOf(guardianId);

  // 최근 제시 서약 6개 기록 (연속 런 다양성 보장)
  meta.recentPacts = [...offers.map((x) => x.id), ...recent.filter((id) => !offers.some((o) => o.id === id))].slice(0, 6);
  saveMeta();

  const kicker = $('#pact-kicker');
  const sub = $('#pact-sub');
  const firstPact = !(meta.tutSeen || {}).pact;
  if (firstPact) {
    meta.tutSeen = { ...(meta.tutSeen || {}), pact: 1 };
    saveMeta();
  }
  const grandNote = stake >= 1 ? `저승 ${stake}단계 대서약 개방` : winStreak >= 2 ? `${winStreak}연승 특권 · 대서약 개방` : '모든 서약은 축복과 대가가 한 쌍이다';
  kicker.textContent = nemesisName ? `설욕의 밤 · ${nemesisName} 타도 서약` : firstPact ? '첫 굿판 서약 안내 · 이번 런의 방향을 정한다' : `첫 굿판 서약 · ${grandNote}`;
  sub.textContent = firstPact
    ? '마음에 드는 축복 1개를 고르거나, 부담되면 아래 [서약 없이 간다]를 눌러도 첫 판 수금 +20%를 받는다.'
    : `${gInfo?.name || '삼신할미'}와 궁합 맞는 서약이 함께 내려왔다. 이번 런 전체의 결이 바뀐다.`;

  const cardsBox = $('#pact-cards');
  const okBtn = $('#btn-pact-ok');
  const noneBtn = $('#btn-pact-none');
  const backBtn = $('#btn-pact-back');

  let picked = null;
  const select = (p, autoConfirm = false) => {
    const same = picked && picked.id === p.id;
    picked = p;
    for (const n of $$('.pact-card', cardsBox)) {
      const on = n.dataset.id === p.id;
      n.classList.toggle('sel', on);
      n.setAttribute('aria-checked', String(on));
    }
    okBtn.disabled = false;
    okBtn.textContent = `「${p.name}」 맺고 입장 ▶`;
    audio.ui?.();
    if (!isReducedMotion()) haptic(10, 0);
    if (autoConfirm && same) finish(picked);
  };

  cardsBox.replaceChildren(...offers.map((p, idx) => {
    const card = el('button', `pact-card frame${p.grand ? ' grand' : ''}${p.synergy ? ' syn' : ''}`);
    card.type = 'button';
    card.dataset.id = p.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.innerHTML = `
      <div class="pc-top">
        <kbd>${idx + 1}</kbd>
        <span class="pc-fam">${PACT_FAMILIES[p.family] || '서약'}</span>
        ${p.grand ? '<b class="pc-grand">대서약</b>' : ''}
        ${p.synergy ? '<b class="pc-syn">몸주신 궁합</b>' : ''}
      </div>
      <h3 class="pc-name">${p.name}</h3>
      <div class="pc-row bless"><em>축복</em><p>${p.bless}</p></div>
      <div class="pc-row cost"><em>대가</em><p>${p.cost}</p></div>
    `;
    card.addEventListener('click', () => select(p, true));
    return card;
  }));

  okBtn.disabled = true;
  okBtn.textContent = '서약을 고르세요';

  let done = false;
  let resolveFn = null;
  const finish = (val) => {
    if (done) return;
    done = true;
    _open = false;
    wrap.hidden = true;
    window.removeEventListener('keydown', onKey, true);
    if (val) { audio.seal?.(); if (!isReducedMotion()) haptic([14, 18], 1); }
    else audio.ui?.();
    resolveFn(val);
  };

  const onKey = (ev) => {
    if (wrap.hidden) return;
    if (ev.code === 'Escape') { ev.preventDefault(); ev.stopImmediatePropagation(); finish(null); return; }
    if (ev.code === 'Digit1' && offers[0]) { ev.preventDefault(); select(offers[0]); return; }
    if (ev.code === 'Digit2' && offers[1]) { ev.preventDefault(); select(offers[1]); return; }
    if (ev.code === 'Digit3' && offers[2]) { ev.preventDefault(); select(offers[2]); return; }
    if (ev.code === 'Digit0') { ev.preventDefault(); finish(NO_PACT); return; }
    if (ev.code === 'Enter' && !ev.repeat && picked) { ev.preventDefault(); finish(picked); }
  };

  return new Promise((res) => {
    resolveFn = res;
    _open = true;
    wrap.hidden = false;
    okBtn.onclick = () => { if (picked) finish(picked); };
    noneBtn.onclick = () => finish(NO_PACT);
    backBtn.onclick = () => finish(null);
    window.addEventListener('keydown', onKey, true);
    // 첫 번째 궁합 서약을 미리 포커스하되 확정은 1탭(선택)+1탭(확정) 또는 버튼 클릭
    select(offers[0], false);
    $('.pact-card', cardsBox)?.focus({ preventScroll: true });
  });
}
