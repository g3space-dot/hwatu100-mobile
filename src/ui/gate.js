// 귀문 삼갈래 (판 사이 위험·보상 관문) + 소지의 제단 (Inscryption 부적 희생 잔향)
import { $, $$, el, fmt, mount, meta, saveMeta, audio, vfx, haptic, toast, isReducedMotion } from '../core.js?v=r351';
import { rollGates, GHOST_AURA_TIERS, auraEffects, altarRewardFor } from '../data/gates.js?v=r351';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r351';
import { NO_MILL } from '../talismans.js?v=r351';
import { SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { talismanCard } from './talisman.js?v=r351';

const ALL_TALI = { ...SINMUL_BY_ID, ...TALISMAN_BY_ID };

mount('#stage', `
<div id="gate-screen" class="overlay" hidden>
  <div class="gate-panel frame">
    <header class="gate-head">
      <em id="gate-kicker">귀문 삼갈래 · 다음 판의 문턱</em>
      <h2 id="gate-title">어느 귀문으로 들어서겠느냐</h2>
      <div id="gate-aura-bar" class="gate-aura-bar"></div>
    </header>
    <div id="gate-doors" class="gate-doors" role="radiogroup" aria-label="귀문 선택"></div>
    <div id="gate-altar" class="gate-altar" hidden>
      <p class="ga-lead">부적 1장을 골라 <b>소지(소멸→영구 잔향·복전)</b>하거나 <b>금간(×2.2 · 3판)</b> · <b>피칠(×1.8 · 복전 2, 부족하면 냥 최대 5%)</b> 저주 각인을 새기세요. (런당 최대 2회)</p>
      <div id="ga-talis" class="ga-talis"></div>
      <div class="ga-foot">
        <button type="button" class="btn btn-red big" id="btn-ga-burn" disabled>소지 · 부적 선택</button>
        <button type="button" class="btn btn-gold big" id="btn-ga-geum" disabled>금간 ×2.2 (3판)</button>
        <button type="button" class="btn btn-dark big" id="btn-ga-pichil" disabled>피칠 ×1.8 (복전2/냥5%)</button>
        <button type="button" class="btn btn-iron" id="btn-ga-cancel">다른 문</button>
      </div>
    </div>
    <div id="gate-foot" class="gate-foot">
      <button type="button" class="btn btn-gold big" id="btn-gate-go" disabled>귀문을 고르세요</button>
    </div>
    <div class="gate-keys"><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 문 선택 · <kbd>Enter</kbd> 입장 · <kbd>ESC</kbd> 잔잔한 문</div>
  </div>
</div>
`);

let _open = false;
export const pickingGate = () => _open;

const KIND_TAG = { safe: '안전', risk: '위험 · 귀기 +1', prep: '정비', altar: '희생 제단' };

/** 굿당 퇴장 직후 귀문 3개 선택. 반환: 선택한 gate 객체 (또는 소지 완료 결과) */
export function pickGate(game) {
  const wrap = $('#gate-screen');
  if (!wrap || !game || game.over) return Promise.resolve(null);

  // KEI L-2: 오늘의 도전·공정 도전장에서는 계정 연차와 무관하게 전원 동일 귀문·제단 조건 제공
  const runs = (game.mode === 'daily' || game._fairChallenge) ? 5 : (meta.stats?.runs | 0);
  const doors = rollGates(game, { runs });
  const firstGate = !(meta.tutSeen || {}).gate;
  if (firstGate) {
    meta.tutSeen = { ...(meta.tutSeen || {}), gate: 1 };
    saveMeta();
  }
  const kicker = $('#gate-kicker');
  if (kicker) {
    kicker.textContent = firstGate
      ? '첫 귀문 안내 · 안전은 [잔잔한 문], 큰 보상은 [위험 문]을 골라라'
      : '귀문 삼갈래 · 다음 판의 문턱';
  }
  const auraNow = game.ghostAura | 0;
  const ae = auraEffects(auraNow);
  const nextAe = auraNow < 5 ? GHOST_AURA_TIERS[auraNow + 1] : null;

  const auraBar = $('#gate-aura-bar');
  auraBar.innerHTML = `
    <span class="gab-meter">귀기 <b>${auraNow}/5</b>${auraNow > 0 ? ` (${ae.label})` : ''}</span>
    <span class="gab-desc">${auraNow > 0 ? ae.desc : '위험 문을 넘으면 귀기가 쌓여 이후 런 전체가 강해진다'}${nextAe ? ` · 다음: <em>${nextAe.desc}</em>` : ''}</span>
    ${(game.altarEcho || 0) > 0 ? `<span class="gab-echo">제단 잔향 <b>+${game.altarEcho}배</b></span>` : ''}
  `;

  const doorsBox = $('#gate-doors');
  const altarBox = $('#gate-altar');
  const footBox = $('#gate-foot');
  const goBtn = $('#btn-gate-go');
  const titleEl = $('#gate-title');

  let picked = null;
  let altarMode = false;
  let burnUid = null;

  const showDoors = () => {
    altarMode = false;
    burnUid = null;
    doorsBox.hidden = false;
    footBox.hidden = false;
    altarBox.hidden = true;
    titleEl.textContent = '어느 귀문으로 들어서겠느냐';
  };

  const openAltarPicker = () => {
    altarMode = true;
    burnUid = null;
    doorsBox.hidden = true;
    footBox.hidden = true;
    altarBox.hidden = false;
    titleEl.textContent = '소지의 제단 · 의식할 부적을 골라라';
    const box = $('#ga-talis');
    const burnBtn = $('#btn-ga-burn');
    const geumBtn = $('#btn-ga-geum');
    const pichilBtn = $('#btn-ga-pichil');
    burnBtn.disabled = true;
    burnBtn.textContent = '소지 · 부적 선택';
    geumBtn.disabled = true;
    geumBtn.textContent = '금간 ×2.2 (3판)';
    pichilBtn.disabled = true;
    pichilBtn.textContent = '피칠 ×1.8 (복전2/냥5%)';

    const list = (game.talismans || []).filter((t) => ALL_TALI[t.id]);
    box.replaceChildren(...list.map((t) => {
      const def = ALL_TALI[t.id];
      const rw = altarRewardFor(t, def);
      const gain = game.feats?.[t.uid]?.gain || 0;
      const canImbue = !t.ed && !t.debt && !NO_MILL.has(t.id);
      const canGeum = canImbue && t.id !== 'soulbond';
      const canPichil = canImbue;
      const item = el('button', 'ga-item frame');
      item.type = 'button';
      item.dataset.uid = String(t.uid);
      const card = talismanCard({ ...t, asleep: false }, { size: 'm', name: false });
      const metaDiv = el('div', 'ga-meta', `
        <b>${def.name}</b>
        <span>${gain > 0 ? `누적 +${fmt(gain)}점` : '누적 0점'}${t.ed ? ' · 변형 보유' : !canImbue ? ' · 각인 불가' : ' · 각인 가능'}</span>
        <em>소지 → +${rw.echo}배 · +${rw.bok}복전</em>
      `);
      item.append(card, metaDiv);
      item.addEventListener('click', () => {
        audio.ui?.();
        burnUid = t.uid;
        for (const n of $$('.ga-item', box)) n.classList.toggle('sel', n.dataset.uid === String(t.uid));
        burnBtn.disabled = false;
        burnBtn.textContent = `소지 (+${rw.echo}배·+${rw.bok}복전) ▶`;
        const noReason = t.ed ? '이미 변형이 붙은 부적이다' : '소모성·차용증 부적 불가';
        geumBtn.disabled = !canGeum;
        geumBtn.textContent = canGeum ? '금간 ×2.2 (3판) ▶' : '금간 불가';
        geumBtn.title = canGeum ? '배수 ×2.2, 3판 뒤 부서짐' : (t.id === 'soulbond' && canImbue ? '혼 계약서에는 금간 각인 불가' : noReason);
        pichilBtn.disabled = !canPichil;
        pichilBtn.textContent = canPichil ? '피칠 ×1.8 (복전2/냥5%) ▶' : '피칠 불가';
        pichilBtn.title = canPichil ? '배수 ×1.8, 매 판 복전 2 (부족하면 냥 최대 5%)' : noReason;
      });
      return item;
    }));

    const runImbue = (kind) => {
      if (burnUid == null) return;
      const res = game.altarImbue(burnUid, kind);
      if (!res.ok) {
        audio.deny?.();
        toast(res.reason || '이 부적에는 각인할 수 없다', 2200);
        return;
      }
      audio.boom?.();
      audio.gong?.(1);
      if (!isReducedMotion()) {
        vfx.ring?.(640, 360, 420, kind === 'geum' ? 'gold' : 'red');
        vfx.burst?.(640, 360, 22, 'soul', 18);
        haptic([16, 22, 26], 2);
      }
      const msg = kind === 'geum'
        ? `소지의 제단 · 「${res.imbued.name}」 금간 각인! 배수 ×2.2 (3판 유지)`
        : `소지의 제단 · 「${res.imbued.name}」 피칠 각인! 배수 ×1.8 (매 판 복전 2 · 부족하면 냥 최대 5%)`;
      toast(msg, 3000);
      finish({ gateId: 'altar', imbued: res.imbued });
    };

    burnBtn.onclick = () => {
      if (burnUid == null) return;
      const res = game.sacrificeTalisman(burnUid);
      if (!res.ok) {
        audio.deny?.();
        toast(res.reason || '이 부적은 바칠 수 없다', 2200);
        return;
      }
      audio.boom?.();
      audio.gong?.(1);
      if (!isReducedMotion()) {
        vfx.ring?.(640, 360, 420, 'red');
        vfx.burst?.(640, 360, 22, 'soul', 18);
        haptic([18, 24, 30], 2);
      }
      toast(`소지의 제단 · 「${res.burned.name}」 소멸 → 영구 배수 +${res.echoGain} (누적 +${res.altarEcho}) · +${res.bokGain}복전!`, 3000);
      finish({ gateId: 'altar', sacrificed: res.burned });
    };
    geumBtn.onclick = () => runImbue('geum');
    pichilBtn.onclick = () => runImbue('pichil');
    $('#btn-ga-cancel').onclick = () => { audio.ui?.(); showDoors(); };
  };

  const selectDoor = (d, confirmIfSame = false) => {
    const same = picked && picked.id === d.id;
    picked = d;
    for (const n of $$('.gate-door', doorsBox)) {
      const on = n.dataset.id === d.id;
      n.classList.toggle('sel', on);
      n.setAttribute('aria-checked', String(on));
    }
    goBtn.disabled = false;
    goBtn.textContent = d.id === 'altar' ? '소지의 제단 열기 ▶' : `「${d.name}」으로 입장 ▶`;
    audio.ui?.();
    if (!isReducedMotion()) haptic(10, 0);
    if (confirmIfSame && same) confirmDoor();
  };

  const confirmDoor = () => {
    if (!picked) return;
    if (picked.id === 'altar') {
      openAltarPicker();
      return;
    }
    const r = game.applyGate(picked.id);
    if (!r.ok) { finish(null); return; }
    if (picked.id !== 'calm') {
      toast(`${picked.name} 입장${r.ghostAura > auraNow ? ` · 귀기 ${r.ghostAura}단!` : ''}`, 2400);
    }
    finish({ gateId: picked.id, gate: picked, ghostAura: r.ghostAura });
  };

  doorsBox.replaceChildren(...doors.map((d, idx) => {
    const card = el('button', `gate-door frame kind-${d.kind}`);
    card.type = 'button';
    card.dataset.id = d.id;
    card.setAttribute('role', 'radio');
    card.setAttribute('aria-checked', 'false');
    card.innerHTML = `
      <div class="gd-top">
        <kbd>${idx + 1}</kbd>
        <span class="gd-kind">${KIND_TAG[d.kind] || '관문'}</span>
      </div>
      <h3 class="gd-name">${d.name}</h3>
      <div class="gd-row risk"><em>위험</em><p>${d.risk}</p></div>
      <div class="gd-row reward"><em>보상</em><p>${d.reward}</p></div>
    `;
    card.addEventListener('click', () => selectDoor(d, true));
    return card;
  }));

  showDoors();

  let done = false;
  let resolveFn = null;
  const finish = (val) => {
    if (done) return;
    done = true;
    _open = false;
    wrap.hidden = true;
    window.removeEventListener('keydown', onKey, true);
    if (val && val.gateId !== 'altar') {
      audio.seal?.();
      if (!isReducedMotion()) haptic(12, 1);
    }
    resolveFn(val);
  };

  const onKey = (ev) => {
    if (wrap.hidden) return;
    if (ev.code === 'Escape') {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      if (altarMode) { audio.ui?.(); showDoors(); return; }
      game.applyGate('calm');
      finish({ gateId: 'calm' });
      return;
    }
    if (altarMode) return;
    if (ev.code === 'Digit1' && doors[0]) { ev.preventDefault(); selectDoor(doors[0]); return; }
    if (ev.code === 'Digit2' && doors[1]) { ev.preventDefault(); selectDoor(doors[1]); return; }
    if (ev.code === 'Digit3' && doors[2]) { ev.preventDefault(); selectDoor(doors[2]); return; }
    if (ev.code === 'Enter' && !ev.repeat && picked) { ev.preventDefault(); confirmDoor(); }
  };

  return new Promise((res) => {
    resolveFn = res;
    _open = true;
    wrap.hidden = false;
    goBtn.onclick = confirmDoor;
    window.addEventListener('keydown', onKey, true);
    selectDoor(doors[0], false);
    $('.gate-door', doorsBox)?.focus({ preventScroll: true });
  });
}
