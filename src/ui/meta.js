import { groupTitle } from '../data/relics.js?v=r351';
import { openShrine } from './shrine.js?v=r351';
import { collected, DRAW_COST, LABELS, preference } from '../shrine.js?v=r351';
// 판 밖의 것 — 영구 강화, 매일 복권, 도감, 놀이법, 설정
import { $, $$, el, fmt, mount, whenReady, scale, META_KEY, meta, saveMeta, applySettings, isFull, toggleFull, isMobile, isReducedMotion, isDemoNoSave, toast, audio, vfx, haptic, game, busy, spd, sleep, art, pick, stage, activeCardSkin, setCardSkin, wireScrollEnd } from '../core.js?v=r351';
import { CARD_SKINS } from '../skins.js?v=r351';
import { resetMeta } from '../profile.js?v=r351';
import { markHints } from '../battle/view.js?v=r351';
import { hideOverlays, spinReels, armConfirmGuard } from '../battle/overlays.js?v=r351';
import { syncYeomraP2, cancelYeomraConfirm } from '../battle/yeomraDuel.js?v=r351';
import { syncTrueYeomra, cancelTrueConfirm } from '../battle/trueYeomra.js?v=r351';
import { syncYeomraEnemyTray } from '../battle/yeomraCards.js?v=r351';
import { isYeomraAutoBusy } from '../battle/events.js?v=r351';
import { DAILY, dailyReels, dailyTier, ATTEND_DAYS, attendanceState } from './dailylotto.js?v=r351';
import { openResult } from './result.js?v=r351';
import { spatial, wayOf, setOf } from './shop.js?v=r351';
import { talismanCard } from './talisman.js?v=r351';
import { guardianPic, isOpen } from './guardian.js?v=r351';
import { veil } from './veil.js?v=r351';
import { asked, rested } from './again.js?v=r351';
import { drawDeeds, deedCount, deedCount48 } from './deeds.js?v=r351';
import { drawBonus, bonusCount } from './bonus.js?v=r351';
import { bonusCard } from './bonuscard.js?v=r351';
import { BOSS_RUMOR } from '../data/stories.js?v=r351';
import { BONUS } from '../data/bonus.js?v=r351';
import { RELEASE_TAG } from '../qa-beta.js?v=r351';
import { bonusOpen, owned as ownedBonus } from './bonusbook.js?v=r351';
import { CFG, Game, dailySeed, goMult } from '../engine.js?v=r351';
import { CHAIN } from '../data/bonus.js?v=r351';
import { CARDS, SPECIAL_CARDS, SPECIAL_BY_ID, MONTH_NAMES, cardDef } from '../data/cards.js?v=r351';
import { GHOSTS, FINALISTS, ALL_BOSSES as BOSSES, portraitPath } from '../data/ghosts.js?v=r351';
import { GOALS, trialNumber } from '../trials.js?v=r351';
import { SINMUL, BOOKS } from '../data/growth.js?v=r351';
import { bookLevel } from '../growth.js?v=r351';
import { termify, termGroups, TERMS, FIRST } from './terms.js?v=r351';
export { termify };
import * as RD from '../data/relics.js?v=r351';
import { TALISMANS, TALISMAN_BY_ID, RARITY, EDITIONS, PERMA, TV } from '../data/relics.js?v=r351';
import { SEAL_DEFS, sealsOf, sealSummary } from '../seals.js?v=r351';

mount('#dialogs', `
<dialog id="dlg-codex" tabindex="-1" class="dlg frame wide" aria-labelledby="codex-title">
  <header><h2 id="codex-title">도감</h2><nav id="codex-tabs"></nav><button class="x" data-close aria-label="닫기">✕</button></header>
  <div id="codex-body"></div>
  <div id="unbox" hidden></div>
</dialog>
<dialog id="dlg-perma" tabindex="-1" class="dlg frame" aria-labelledby="perma-title">
  <header><h2 id="perma-title">무당 굿당 — 영구 강화</h2><span id="perma-merit" class="plate small"></span><button class="x" data-close aria-label="닫기">✕</button></header>
  <p class="perma-lead"><b>공덕</b>으로 올리면 모든 판에 듣는다. 판 사이 굿당과는 따로다. <b>시주함</b>의 냥으로 부적을 뽑고 등장 빈도를 조절한다.</p>
  <div id="perma-body"></div>
</dialog>
<dialog id="dlg-settings" tabindex="-1" class="dlg frame small" aria-labelledby="settings-title">
  <header><h2 id="settings-title">설정</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <div class="set-body"><div class="set-col">
    <div class="set-line"><span>배경 음악</span><input type="range" id="set-bgm" min="0" max="100" step="5" aria-label="배경 음악"><b id="val-bgm"></b></div>
    <div class="set-line"><span>효과음</span><input type="range" id="set-sfx" min="0" max="100" step="5" aria-label="효과음"><b id="val-sfx"></b></div>
    <div class="set-line"><span>연출 속도</span><div class="seg" id="set-speed"><button data-v="1">보통</button><button data-v="1.6">빠르게</button><button data-v="2.4">아주 빠르게</button></div></div>
    <div class="set-line"><span>패 스킨</span><div class="seg" id="set-skin"></div></div>
    <div class="set-line"><span>짝 고르기</span><div class="seg" id="set-pair"></div></div>
    <div class="set-tog" id="set-tog"></div>
    <div id="set-more-hint" aria-hidden="true">▼ 아래로 스크롤 · 저사양·진동·힌트 더 있음</div>
    </div><div class="set-keys tex">
      <div class="set-touch">
        <h4>모바일 조작</h4>
        <b>전투</b><span><u>1탭 미리보기</u> <u>2탭·위 스와이프 패 내기</u> <u>우상단 ☰ 설정</u></span>
        <b>굿당</b><span><u>1탭 설명·리롤 고정</u> <u>2탭 구매</u> <u>리롤 2탭 확인</u></span>
        <b>창 닫기</b><span><u>뒤로가기·우상단 ✕</u></span>
      </div>
      <div class="set-pc">
      <h4>자판</h4>
      <b>어디서나</b><span><u><kbd>방향키</kbd>고르기</u> <u><kbd>엔터</kbd>누르기</u> <u><kbd>ESC</kbd>뒤로·설정</u></span>
      <b>전투</b><span><u><kbd>1</kbd>~<kbd>0</kbd>손패 내기</u> <u><kbd>스페이스</kbd>추천 패 내기</u> <u><kbd>탭</kbd>패 읽기</u> <u><kbd>G</kbd>고</u> <u><kbd>S</kbd>스톱</u></span>
      <b>굿당</b><span><u><kbd>1</kbd>~<kbd>6</kbd>바로 사기</u> <u><kbd>P</kbd>·우클릭 고정</u> <u><kbd>Z</kbd><kbd>C</kbd>부적 옮기기</u> <u><kbd>X</kbd>팔기</u> <u><kbd>R</kbd>리롤</u> <u><kbd>N</kbd>입장</u></span>
      <h4>패드</h4>
      <b>어디서나</b><span><u><kbd>십자</kbd><kbd>왼쪽 막대</kbd>고르기</u> <u><kbd>A</kbd>누르기</u> <u><kbd>B</kbd>뒤로·설정</u></span>
      <b>전투</b><span><u><kbd>X</kbd>추천 패 내기</u> <u><kbd>Y</kbd>패 읽기</u></span>
      <b>굿당</b><span><u><kbd>LB</kbd><kbd>RB</kbd>부적 옮기기</u> <u><kbd>X</kbd>팔기</u> <u><kbd>Y</kbd>리롤</u> <u><kbd>보기</kbd>입장</u></span>
      <b>정산</b><span><u><kbd>X</kbd>바로 다시</u></span>
      </div>
    </div>
    <div class="dlg-row">
      <button class="btn btn-iron" id="btn-howto">놀이법</button>
      <button class="btn btn-iron" id="btn-giveup" hidden>이번 판 포기</button>
      <button class="btn btn-iron" id="btn-reset">기록 지우기</button>
    </div>
    <p class="legal-note">본 게임의 냥·복전·시주함은 현금·경품으로 교환 불가한 게임 내 가상 점수입니다. <span class="set-ver">· 버전 <span id="set-release-tag">${RELEASE_TAG}</span></span></p>
  </div>
</dialog>
<dialog id="dlg-reset" tabindex="-1" class="dlg frame small" aria-labelledby="reset-title">
  <header><h2 id="reset-title">기록 지우기</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <p id="reset-text"></p>
  <div class="dlg-row"><button class="btn btn-gold" data-close>그만두기</button><button class="btn btn-iron" id="btn-reset-ok"></button></div>
</dialog>
<dialog id="dlg-lotto" tabindex="-1" class="dlg" aria-labelledby="dlotto-title">
  <h2 id="dlotto-title">출석 · 오늘의 점괘 (하루 한 번 무료)</h2><button class="x" data-close aria-label="닫기">✕</button>
  <div id="dlotto-streak" aria-label="7일 누적 출석 보상"></div>
  <div id="dlotto-reels"></div>
  <div id="dlotto-result"></div>
  <div id="dlotto-foot" class="frame"><div id="dlotto-table"></div><div id="dlotto-side"><p id="dlotto-desc"></p><button class="btn btn-gold" id="btn-dlotto-spin">출석 도장 + 점괘 보기</button></div></div>
</dialog>
<dialog id="dlg-help" tabindex="-1" class="dlg frame wide" aria-labelledby="help-title">
  <header><h2 id="help-title">놀이법</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <div class="help-cols"><nav id="help-nav"></nav><div id="help-body"></div></div>
</dialog>
`);

// ── 창 크기: 떠 있는 창은 무대의 확대를 물려받지 못하므로 같은 배율을 따로 준다 ──
const show = (d) => { d.showModal(); d.focus({ focusVisible: false }); }; // 닫기 단추에 빛이 먼저 들어오지 않게 창 자체를 잡는다
const fitDialogs = () => document.documentElement.style.setProperty('--dlg-scale', scale);
window.addEventListener('resize', fitDialogs); fitDialogs();

// ── 창 안에서도 방향키로 옮겨 다닌다 ──
window.addEventListener('keydown', (ev) => {
  const dir = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' }[ev.key]; if (!dir) return;
  const d = $$('dialog[open]').pop(); if (!d) return; const at = document.activeElement; if (at && at.matches('input[type=range]') && (dir === 'left' || dir === 'right')) return; if (at && at.matches('input:not([type=range])')) return;
  const nodes = $$('button, input', d).filter((n) => !n.disabled && n.offsetParent && !n.closest('[hidden]')); if (!nodes.length) return;
  ev.preventDefault(); let nx = spatial(nodes, d.contains(at) && nodes.includes(at) ? at : null, dir);
  // 도감: 부적 줄의 오른쪽 끝에서는 위의 탭으로 튀지 않고 그 부적의 단추(봉인 풀기, 찜)로 간다. 거기서 왼쪽은 고른 부적으로 돌아온다
  if (dir === 'right' && at?.closest('.tx-grid') && !nx.closest('.tx-grid')) nx = nodes.find((n) => n.closest('.tx-side')) || at; else if (dir === 'left' && at?.closest('.tx-side')) nx = nodes.find((n) => n.matches('.tx-grid .on')) || nx;
  nx.focus({ focusVisible: true }); nx.scrollIntoView({ block: 'nearest' }); audio.hover();
});
const refreshMerit = () => { const m = $('#title-merit'); if (m) m.innerHTML = `<i class="ic ic-seal"></i>공덕 <b>${fmt(meta.merit)}</b> · 제패 <b>${meta.stats.wins}</b>회`; };
const eul = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');

// ───────────────────────── 영구 강화 ─────────────────────────
const PERMA_IC = { p_purse: 'assets/relics/r16.png', p_hand: 'assets/icons/i05.png', p_steal: 'assets/relics/r17.png', p_lotto: 'assets/relics/r23.png', p_rent: 'assets/relics/r22.png', p_shop: 'assets/relics/r01.png', p_slot: 'assets/relics/r08.png' };
/** '시작 냥 +2,500' 같은 한 단계 설명을 n 단계 합으로 바꾼다 */
const permaAt = (p, n) => p.desc.replace(/([+-]?)(\d[\d,.]*)/, (m, s, v) => (n ? s + fmt(+v.replace(/,/g, '') * n) : '0'));
export function openPerma() {
  const d = $('#dlg-perma'), body = $('#perma-body'); body.innerHTML = ''; $('#perma-merit').innerHTML = `<i class="ic ic-seal"></i>공덕 <b>${fmt(meta.merit)}</b>`;
  for (const p of PERMA) {
    const lv = Math.min(p.max, meta.perma[p.id] || 0), full = lv >= p.max, cost = p.cost[lv], can = !full && meta.merit >= cost;
    const row = el('div', 'pm tex' + (full ? ' full' : can ? ' can' : ''), `<i class="pmic" style="background-image:url('${art(PERMA_IC[p.id] || 'assets/icons/i16.png')}')"></i><div class="pinfo"><b>${p.name}</b><div class="pips">${'<i class="on"></i>'.repeat(lv)}${'<i></i>'.repeat(p.max - lv)}<em>${lv} / ${p.max}</em></div>`
      + `${lv ? `<div class="pnow">지금 <b>${permaAt(p, lv)}</b></div>` : ''}<div class="pnext">${full ? '더 올릴 것이 없다' : `다음 <b>${permaAt(p, lv + 1)}</b>`}</div></div>`);
    const b = el('button', 'btn ' + (full ? 'btn-iron' : 'btn-gold'), full ? '끝까지 올림' : `<i class="ic ic-seal"></i>${fmt(cost)}${can ? '' : `<small>${meta.merit ? fmt(cost - meta.merit) + ' ' : ''}모자람</small>`}`); b.disabled = !can;
    b.addEventListener('click', () => {
      if (meta.merit < cost) return;
      const quiet = !!(meta.settings.lowSpec || isReducedMotion());
      meta.merit -= cost; meta.perma[p.id] = lv + 1; saveMeta(); audio.buy(); audio.seal?.(); haptic(quiet ? 8 : [18, 50, 10], 1);
      openPerma();
      const n = $$('.pm', body)[PERMA.indexOf(p)];
      if (!quiet) {
        n?.classList.add('up');
        const mEl = $('#perma-merit');
        if (mEl) { mEl.classList.remove('merit-spent'); void mEl.offsetWidth; mEl.classList.add('merit-spent'); }
      }
      refreshMerit();
    });
    row.appendChild(b); body.appendChild(row);
  }
  if (PERMA.length % 2) body.appendChild(el('div', 'pm tex pm-note', `<i class="pmic" style="background-image:url('${art('assets/icons/i16.png')}')"></i><div class="pinfo"><b>공덕 쌓는 길</b><div>멀리 갈수록, 백귀를 많이 파산시킬수록 쌓인다.</div><div>마지막 판까지 이기면 <b>크게</b> 오른다.</div></div>`));
  termify($('.perma-lead', d)); if (!d.open) show(d);
}
export function canAffordPerma() {
  return PERMA.some((p) => {
    const lv = Math.min(p.max, meta.perma[p.id] || 0);
    return lv < p.max && (meta.merit || 0) >= p.cost[lv];
  });
}
export function openPermaAsync() {
  const d = $('#dlg-perma');
  if (!d) return Promise.resolve();
  openPerma();
  if (!d.open) return Promise.resolve();
  return new Promise((resolve) => { d.addEventListener('close', () => resolve(), { once: true }); });
}
whenReady(() => $('#btn-perma').addEventListener('click', () => { audio.ui(); openPerma(); }));

// ───────────────────────── 매일 복권 · 하루 한 번 무료 (타이틀) ─────────────────────────
// 하루 한 번 공짜 판돈으로 긁고, 상금은 시주함에 들어가 부적을 푸는 데 쓴다.
const DAILY_MERIT = [1, 5, 15, 50];
const dailyP = () => CFG.lottoBaseP + 0.02 * (meta.perma.p_lotto || 0);
const dailyWin = (hits) => Math.round((CFG.lottoPayout[hits] || 0) * CFG.lottoStake * dailyTier(meta).mult);
const pct = (x) => (x * 100 >= 10 ? Math.round(x * 100) : Math.round(x * 1000) / 10) + '%';
const pct1 = (x) => (Math.round(x * 1000) / 10).toFixed(1) + '%';
function renderStreak(tier, att, justStamped = false) {
  const box = $('#dlotto-streak'); if (!box) return;
  const quiet = !!(meta.settings.lowSpec || isReducedMotion());
  box.innerHTML = ATTEND_DAYS.map((d, i) => {
    const done = att.done ? i <= att.idx : i < att.idx;
    const isToday = !att.done && i === att.idx;
    const stamped = justStamped && att.done && i === att.idx && !quiet;
    const ny = Math.round(d.nyang * tier.mult);
    const shortNy = ny >= 10000 ? (ny % 10000 === 0 ? (ny / 10000) + '만' : (ny / 10000).toFixed(1) + '만') : fmt(ny);
    return `<div class="dst${done ? ' done' : ''}${isToday ? ' today' : ''}${d.day === 7 ? ' big' : ''}${stamped ? ' just-stamped' : ''}"><b>${d.day}일차</b><span>${d.day === 7 ? '×2+' + shortNy + '냥' : shortNy + '냥'}</span></div>`;
  }).join('');
}
export function openDailyLotto() {
  const d = $('#dlg-lotto'), today = dailySeed(), used = meta.dailyLotto === today, p = dailyP(), tier = dailyTier(meta), att = attendanceState(meta, today);
  $$('.spark', d).forEach((s) => s.remove());
  const chance = [(1 - p) ** 3, 3 * p * (1 - p) ** 2, 3 * p * p * (1 - p), p ** 3];
  const dayMult = att.reward.mult || 1;
  renderStreak(tier, att);
  $('#dlotto-title').textContent = `출석 ${att.day}일차 · 오늘의 점괘 (${tier.label} ×${tier.mult * dayMult})`;
  $('#dlotto-table').innerHTML = [3, 2, 1].map((h) => `<div class="dl r${h}"><b>${4 - h}등</b><span>광 ${h}장 적중</span><span>복주머니 ×${fmt(CFG.lottoPayout[h] * tier.mult * dayMult)}</span><strong>+${fmt(dailyWin(h) * dayMult)}냥</strong><em>${pct1(chance[h])}</em></div>`).join('') + `<div class="dl r0"><b>참가</b><span>광 0장 (미적중)</span><span>출석 기본 보상</span><strong>+${fmt(Math.round(att.reward.nyang * tier.mult))}냥</strong><em>${pct1(chance[0])}</em></div>`;
  $('#dlotto-desc').innerHTML = `오늘 출석 보너스 <b>+${fmt(att.reward.nyang * tier.mult)}냥 · 공덕 +${att.reward.merit}</b>${tier.next ? `<br>다음 진척 시 <b>×${tier.next.mult}</b>로 상승!` : '<br>최고 진척 보상 <b>×30</b> 적용 중!'}<br>시주함 <b class="g">${fmt(meta.vault)}냥</b>`;
  $('#dlotto-reels').classList.remove('won'); $('#dlotto-reels').innerHTML = DAILY.map((id) => `<div class="reel" style="background-image:url('${art(cardDef(id).img)}')"></div>`).join('');
  $('#dlotto-result').innerHTML = used ? '오늘 출석과 점괘를 마쳤다. 내일 다시 오너라.' : `출석 도장 즉시 지급 + 광 적중 확률 <b>${pct(p)}</b>`; const b = $('#btn-dlotto-spin'); b.disabled = used; b.textContent = used ? '내일 다시' : `${att.day}일차 출석 + 점괘 보기`; if (!d.open) show(d);
}
whenReady(() => $('#btn-lotto').addEventListener('click', () => { audio.ui(); openDailyLotto(); }));
$('#btn-dlotto-spin').addEventListener('click', async () => {
  const today = dailySeed(); if (meta.dailyLotto === today) return; const p = dailyP(), tier = dailyTier(meta), att = attendanceState(meta, today);
  const dayMult = att.reward.mult || 1, bonusNy = Math.round(att.reward.nyang * tier.mult), bonusMerit = att.reward.merit;
  const reels = dailyReels(p).map(({ id, hit }) => ({ card: { id, img: art(cardDef(id).img), name: cardDef(id).name }, hit }));
  const hits = reels.filter((r) => r.hit).length, win = dailyWin(hits) * dayMult + bonusNy, merit = DAILY_MERIT[hits] + bonusMerit;
  meta.dailyLotto = today; meta.attendStreak = ((meta.attendStreak | 0) || 0) + 1; meta.merit += merit; meta.vault = (meta.vault || 0) + win; const v0 = meta.vault; if (hits === 3) deedCount('lotto1'); else saveMeta(); // 도는 동안 창을 닫아도 상금은 남는다
  renderStreak(tier, attendanceState(meta, today), true);
  audio.seal?.(); haptic(att.day === 7 ? 20 : 10, att.day === 7 ? 2 : 1);
  $('#btn-dlotto-spin').disabled = true; $('#dlotto-result').textContent = '광패가 돌아간다…'; await spinReels($('#dlotto-reels'), reels, (n, r, k) => { if (r.hit && $('#dlg-lotto').open) { haptic(10, 1); sparks($('#dlg-lotto'), $('#dlotto-reels').offsetLeft + n.offsetLeft + n.offsetWidth / 2, 280, 8 + k * 5); } }); if (!$('#dlg-lotto').open) { refreshMerit(); return; }
  armConfirmGuard($('#dlg-lotto .x'), 220);
  $('#dlotto-title').textContent = hits ? `${att.day}일차 출석 + 점괘 ${['', '소길!', '대길!!', '초대길!!!'][hits]}` : `${att.day}일차 출석 완료!`; $('#dlotto-result').innerHTML = hits ? `시주함 <b>+${fmt(win)}냥</b>${meta.vault > v0 ? ` · 업적 상금 <b>+${fmt(meta.vault - v0)}냥</b>` : ''} · 공덕 <b>+${merit}</b>` : `출석 보너스 <b>+${fmt(bonusNy)}냥</b> · 공덕 <b>+${merit}</b> 지급!`;
  $$('#dlotto-table .dl').forEach((n) => n.classList.toggle('won', hits > 0 && n.classList.contains('r' + hits))); $('#btn-dlotto-spin').textContent = '내일 다시'; $('#dlotto-desc .g').textContent = fmt(meta.vault) + '냥';
  const lb = $('#btn-lotto'); if (lb) lb.innerHTML = '출석 · 오늘의 점괘';
  if (hits) dailyWon(hits, win); else audio.seal?.(); refreshMerit();
});
const DAILY_SAY = ['', '한 장이라도 섰으니 빈손은 아니다.', '하나만 더 섰으면 1등이었다. 아깝구나!', '셋이 다 섰다! 백 년 만에 보는구나!'];
/** 맞은 만큼 커지는 당첨 장면. 3등: 맞은 광이 튀어 오르고 엽전이 솟는다 · 2등: 징이 울리고 빗나간 한 장이 어두워지며 엽전 비가 내린다 · 1등: 셋이 다 타오른다. 상금은 0에서 굴러 올라간다 */
function dailyWon(hits, win) {
  const d = $('#dlg-lotto'), wrap = $('#dlotto-reels'), q = 1 / spd(), quiet = !!(meta.settings.lowSpec || isReducedMotion()), calm = !meta.settings.shake || quiet, t = $('#dlotto-title'), b = $('#dlotto-result b'); $('#dlotto-result').insertAdjacentHTML('beforeend', `<small class="dl-say">"${DAILY_SAY[hits]}"</small>`); wrap.classList.add('won');
  if (!quiet) t.animate([{ scale: 2.1, opacity: 0 }, { scale: 0.92, opacity: 1, offset: 0.7 }, { scale: 1 }], { duration: 300 * q, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  if (quiet) { b.textContent = `+${fmt(win)}냥`; } else { const t0 = performance.now(), roll = (now) => { if (!b.isConnected || !d.open) return; const k = Math.min(1, (now - t0) / (620 * q)); b.textContent = `+${fmt(Math.round(win * (1 - (1 - k) ** 3)))}냥`; if (k < 1) requestAnimationFrame(roll); }; roll(t0); }
  if (!quiet) $$('.reel.hit', wrap).forEach((n, k) => { n.animate([{ transform: 'none' }, { transform: `translateY(-${10 + hits * 5}px) scale(${1.04 + hits * 0.03})`, offset: 0.35 }, { transform: 'translateY(3px)', offset: 0.75 }, { transform: 'none' }], { duration: 420 * q, delay: k * 110 * q, iterations: hits }); setTimeout(() => { if (d.open) sparks(d, wrap.offsetLeft + n.offsetLeft + n.offsetWidth / 2, 260, 8 + hits * 6); }, k * 110 * q); });
  if (hits === 3) audio.jackpot(); else { audio.pang(hits, hits * 5); if (hits === 2) audio.gong(1); }
  haptic(hits >= 2 ? [24, 24, 48] : 14, 2);
  if (hits < 2 || quiet) return; if (!calm) d.animate([{ translate: '0 0' }, { translate: '-7px 4px' }, { translate: '6px -4px' }, { translate: '-3px 2px' }, { translate: '0 0' }], { duration: 260 * q });
  const rainN = meta.settings.lowSpec ? 8 : (hits === 3 ? 44 : 20);
  for (let k = 0; k < rainN; k++) { const s = el('i', 'spark'), x = 30 + Math.random() * 760, z = 18 + Math.random() * 14; s.style.cssText = `left:${x}px;top:-30px;width:${z}px;height:${z}px;background-image:url('assets/icons/i01.png')`; d.appendChild(s); s.animate([{ transform: 'none', opacity: 1 }, { transform: `translateY(470px) rotate(${Math.random() * 500 - 250}deg)`, opacity: 1, offset: 0.9 }, { transform: 'translateY(500px)', opacity: 0 }], { duration: 760 * q, delay: (180 + k * 42) * q, easing: 'cubic-bezier(.5,0,.9,.7)', fill: 'both' }).onfinish = () => s.remove(); }
}
$('#dlg-lotto')?.addEventListener('close', () => { $$('.spark', $('#dlg-lotto')).forEach((s) => s.remove()); });
/** 창 안에서 튀는 엽전과 불티 (이펙트 화면은 창 뒤에 깔려 보이지 않는다) */
function sparks(box, x, y, n, imgs = ['assets/icons/i01.png', 'assets/icons/i02.png']) {
  const count = meta.settings.lowSpec ? Math.min(n, 4) : n;
  for (let k = 0; k < count; k++) {
    const s = el('i', 'spark'); const a = Math.random() * Math.PI * 2, r = 110 + Math.random() * 270, z = 14 + Math.random() * 22; s.style.cssText = `left:${x}px;top:${y}px;width:${z}px;height:${z}px;background-image:url('${pick(imgs)}')`; box.appendChild(s);
    s.animate([{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px, ${Math.sin(a) * r - 60}px) scale(1) rotate(${a * 200}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * r * 1.15}px, ${Math.sin(a) * r + 190}px) scale(.7) rotate(${a * 420}deg)`, opacity: 0 }], { duration: (900 + Math.random() * 600) / spd(), easing: 'cubic-bezier(.1,.8,.4,1)', fill: 'forwards' });
    setTimeout(() => s.remove(), 1600 / spd());
  }
}

// ───────────────────────── 도감 ─────────────────────────
// [열쇠, 이름, 설명, 그림 패, 달성을 세는가]
export const JOKBO = [
  ['gwang', '삼광 · 사광 · 오광', '광 석 장 3점(비광이 끼면 2점), 넉 장 4점, 다섯 장 15점', ['c01_1', 'c03_1', 'c08_1'], 1],
  ['gwang10', '십광 · 이십광', '광 10장 50점, 20장 250점. 100인전에서만 터진다', ['c01_1', 'c03_1', 'c08_1', 'c11_1', 'c12_1']],
  ['godori', '고도리', '매조·흑싸리·공산의 새 석 장. 한 벌마다 5점', ['c02_1', 'c04_1', 'c08_2'], 1],
  ['hong', '홍단', '송학·매조·벚꽃의 붉은 띠. 한 벌마다 3점', ['c01_2', 'c02_2', 'c03_2'], 1],
  ['cheong', '청단', '모란·국화·단풍의 푸른 띠. 한 벌마다 3점', ['c06_2', 'c09_2', 'c10_2'], 1],
  ['cho', '초단', '흑싸리·난초·홍싸리의 풀빛 띠. 한 벌마다 3점', ['c04_2', 'c05_2', 'c07_2'], 1],
  ['yeol', '열끗', '다섯 장(열끗 세트면 세 장)부터 1점, 한 장마다 +1점. 일곱 장이면 멍따, 배수 2배', ['c05_1', 'c07_1', 'c10_1'], 1],
  ['tti', '띠', '다섯 장(띠 세트면 세 장)부터 1점, 한 장마다 +1점', ['c01_2', 'c06_2', 'c12_3'], 1],
  ['pi', '피', '열 장부터 1점, 그 뒤로 끝까지 한 장마다 +1점. 쌍피는 두 장, 도깨비 쌍피는 세 장. 100장이면 백피', ['c01_3', 'c05_3', 'c11_2'], 1],
  ['tong', '총통 · 뻑 세 번', `첫 손에 같은 달 넉 장, 또는 한 판에 뻑 세 번. 저마다 ${CFG.instantPts}점`, ['c08_1', 'c08_2', 'c08_3', 'c08_4']],
  ['go', '고', `고 한 번에 두 배. 1고 ${goMult(1)}배, 2고 ${goMult(2)}배, 3고 ${goMult(3)}배. 점수를 못 올리고 끝나면 고박`, []],
  ['bomb', '폭탄 · 흔들기', '같은 월 석 장. 바닥에 짝이 있으면 폭탄(강탈에 2배, 세 방까지), 없으면 흔들기(2배)', ['c03_1', 'c03_2', 'c03_3']],
  ['steal', '쪽 · 따닥 · 뻑 먹기 · 판쓸', '터질 때마다 살아 있는 백귀 전원의 피를 강탈한다', []],
  ['bak', '피박 · 광박', '피로 점수를 냈을 때만 피가 모자란 백귀가, 광으로 냈을 때만 광이 없는 백귀가 2배로 낸다', []],
];
const JOKBO_N = JOKBO.filter((j) => j[4]).length;
const unlockedT = t => collected(meta,t);
const count = {
  talis: () => [TALISMANS.filter(unlockedT).length, TALISMANS.length], cards: () => [CARDS.filter((c) => meta.seen.cards[c.id]).length, CARDS.length],
  jokbo: () => [JOKBO.filter((j) => j[4] && meta.seen.jokbo[j[0]]).length, JOKBO_N], ghosts: () => [GHOSTS.filter((x) => meta.seen.faces[x.n]).length, GHOSTS.length], bosses: () => [BOSSES.filter((b) => b && meta.seen.bosses[b.id]).length, BOSSES.filter(Boolean).length],
};
const TABS = [['bonus', '보너스패'], ['talis', '부적'], ['cards', '화투'], ['jokbo', '족보'], ['ghosts', '백귀'], ['bosses', '보스'], ['sinmul', '신물'], ['deeds', '업적']];
count.deeds = deedCount48; count.bonus = bonusCount; count.sinmul = () => [SINMUL.filter((s) => meta.seen.relics[s.id]).length, SINMUL.length];
// ── 새것 표시 ── 본 것을 meta.seenNew[칸][아이디] 에 적는다. 도감을 열면 그 칸의 새것은 본 것이 된다
const FOUND = {
  talis: () => TALISMANS.filter((t) => meta.seen.relics[t.id]).map((t) => t.id), cards: () => SPECIAL_CARDS.filter((s) => meta.seen.specials[s.id]).map((s) => s.id), jokbo: () => JOKBO.filter((j) => j[4] && meta.seen.jokbo[j[0]]).map((j) => j[0]),
  sinmul: () => SINMUL.filter((s) => meta.seen.relics[s.id]).map((s) => s.id), ghosts: () => GHOSTS.map((x) => x.n).filter((n) => meta.seen.faces[n]), bosses: () => BOSSES.filter((b) => b && meta.seen.bosses[b.id]).map((b) => b.id), deeds: () => Object.keys(meta.deeds || {}), bonus: () => ownedBonus(meta), gods: () => GODS.filter((g) => isOpen(g)).map((g) => g.id),
};
/** 이 표시가 생기기 전부터 모아 둔 것은 새것으로 치지 않는다 */
const baseline = (tab) => { const s = (meta.seenNew ||= {}); if (!s[tab]) s[tab] = Object.fromEntries(FOUND[tab]().map((k) => [k, 1])); };
const freshIn = (tab) => (meta.seenNew?.[tab] ? FOUND[tab]().filter((k) => !meta.seenNew[tab][k]) : []);
let stamps = {}; // 이번에 도감을 연 동안 새것으로 보일 것들
const isNew = (tab) => (id) => !!stamps[tab]?.has(id), newMark = (tab, id) => (isNew(tab)(id) ? '<b class="newmark">새</b>' : '');
function seeTab(tab) { const f = freshIn(tab); const s = (stamps[tab] ||= new Set()); if (!f.length) return; for (const k of f) { s.add(k); meta.seenNew[tab][k] = 1; } saveMeta(); }
/** 도감에 새로 들어왔는데 아직 보지 않은 것의 수. 타이틀의 도감 단추가 도장으로 보인다 */
export const codexNew = () => Object.keys(FOUND).reduce((n, t) => n + freshIn(t).length, 0);
// 몸주신은 엔진의 data/guardians.js 가 있을 때만 탭이 생긴다
let GODS = [];
import('../data/guardians.js?v=r351').then((m) => {
  GODS = Array.isArray(m.GUARDIANS) ? m.GUARDIANS : Object.values(m.GUARDIANS || {}); if (!GODS.length) return;
  count.gods = () => [GODS.filter((g) => isOpen(g)).length, GODS.length]; TABS.splice(TABS.length - 1, 0, ['gods', '몸주신']); baseline('gods'); if ($('#dlg-codex').open && $('#unbox').hidden) openCodex(codexTab);
}).catch(() => { /* 아직 없다 */ });
for (const t of Object.keys(FOUND)) if (t !== 'gods') baseline(t);
const filt = { r: 0, g: '', lock: false }; let picked = null, codexTab = 'talis', talisRO = null;
$('#dlg-codex')?.addEventListener('close', () => { talisRO?.disconnect(); talisRO = null; $('#dlg-codex')?.classList.remove('first-open-sheen'); });
let _codexFirstOpen = false;
export function openCodex(tab = 'talis') {
  talisRO?.disconnect(); talisRO = null;
  if (tab === 'relics' || !count[tab] || (tab === 'bonus' && !bonusOpen(meta))) tab = 'talis'; codexTab = tab; const d = $('#dlg-codex'); if (!d.open) stamps = {}; seeTab(tab); const tabs = $('#codex-tabs'), body = $('#codex-body'); const at = document.activeElement, inTab = tabs.contains(at), fk = at && at.dataset && at.dataset.f; tabs.innerHTML = '';
  tabs.setAttribute('role', 'tablist');
  tabs.classList.toggle('many', bonusOpen(meta)); for (const [id, name] of TABS) { if (id === 'bonus' && !bonusOpen(meta)) continue; const [a, b] = count[id](); const on = id === tab; const t = el('button', (on ? 'on' : '') + (a >= b ? ' done' : ''), `${name} <b>${a} / ${b}</b>${freshIn(id).length ? `<i class="newmark">${freshIn(id).length}</i>` : ''}`); t.setAttribute('role', 'tab'); t.setAttribute('aria-selected', String(on)); t.addEventListener('click', () => { audio.ui(); openCodex(id); }); tabs.appendChild(t); }
  const was = d.open && $('.tx-grid', body), keep = was ? [was.dataset.q, was.scrollTop] : null; body.className = 'cx-' + tab; body.removeAttribute('tabindex'); body.innerHTML = ''; ({ talis: drawTalis, cards: drawCards, jokbo: drawJokbo, ghosts: drawGhosts, bosses: drawBosses, gods: drawGods, sinmul: drawSinmul, bonus: (b) => drawBonus(b, isNew('bonus'), () => openCodex('bonus')), deeds: (b) => drawDeeds(b, isNew('deeds')) })[tab](body);
  const grid = $('.tx-grid', body);
  if (!d.open) {
    $('#unbox').hidden = true; show(d); if (grid) grid.scrollTop = 0;
    if (!_codexFirstOpen) {
      _codexFirstOpen = true;
      if (!meta.settings.lowSpec && !isReducedMotion()) {
        d.classList.add('first-open-sheen');
        setTimeout(() => d.classList.remove('first-open-sheen'), 280);
        haptic([8, 40, 8], 0);
        audio.tack?.(2);
      }
    }
  } else { const back = inTab ? $('.on', tabs) : fk ? $(`[data-f="${fk}"]`, body) : null; if (back) back.focus(); if (grid) grid.scrollTop = keep && keep[0] === grid.dataset.q ? keep[1] : 0; } // 부적은 늘 맨 윗줄부터 보인다. 같은 거르개로 다시 그려도 고르던 자리를 잃지 않는다
}
whenReady(() => $('#btn-codex').addEventListener('click', () => { audio.ui(); openCodex(); }));

function drawTalis(body) {
  const left = el('div', 'tx-filter'), grid = el('div', 'tx-grid'), side = el('div', 'tx-side tex'); body.append(left, grid, side);
  grid.dataset.q = [filt.r, filt.g, filt.lock].join(); const list = TALISMANS.filter((t) => (!filt.r || t.rarity === filt.r) && (!filt.g || t.group === filt.g) && (!filt.lock || !unlockedT(t))).sort((a, b) => a.rarity - b.rarity || a.n - b.n);
  const chip = (name, on, set, cls = '', set2 = TALISMANS) => { const got = set2.filter(unlockedT).length; const b = el('button', cls + (on ? ' on' : ''), `<span>${name}</span><em>${got}/${set2.length}</em>`); b.dataset.f = 'r' + (cls || 'q0'); b.setAttribute('aria-pressed', String(!!on)); b.addEventListener('click', () => { audio.ui(); set(); openCodex('talis'); }); return b; };
  const ss = sealSummary(meta);
  left.appendChild(el('h4', 'tx-h4-seal', `<span>등급</span><span class="tx-seal-sum" title="부적 각인첩: 100부적 × 5도장 (완전 각인 ${ss.mastered}종)">각인 <b>${ss.earned}/${ss.total}</b></span>`));
  left.appendChild(chip('전부', !filt.r, () => { filt.r = 0; })); for (const r of [1, 2, 3, 4]) left.appendChild(chip(RARITY[r].name, filt.r === r, () => { filt.r = r; }, 'q' + r, TALISMANS.filter((t) => t.rarity === r)));
  left.appendChild(el('h4', '', '갈래')); const gs = el('div', 'tx-groups'); left.appendChild(gs); for (const g of ['', ...new Set(TALISMANS.map((t) => t.group))]) { const b = el('button', filt.g === g ? 'on' : '', groupTitle(g) || '전부'); b.dataset.f = 'g' + g; b.setAttribute('aria-pressed', String(filt.g === g)); b.addEventListener('click', () => { audio.ui(); filt.g = g; openCodex('talis'); }); gs.appendChild(b); }
  const lk = el('button', 'tx-lock' + (filt.lock ? ' on' : ''), `<i class="ic ic-lock"></i>잠긴 것만`); lk.dataset.f = 'lock'; lk.setAttribute('aria-pressed', String(!!filt.lock)); lk.addEventListener('click', () => { audio.ui(); filt.lock = !filt.lock; openCodex('talis'); }); left.appendChild(lk);
  const draw = el('button', 'tx-vault tx-draw', '부적 뽑기 · 편성<b>' + fmt(meta.vault) + '냥</b>');
  draw.onclick = () => openShrine({ refresh: () => openCodex('talis') });
  left.appendChild(draw);
  if (!list.length) grid.appendChild(el('p', 'tx-none', '여기에는 부적이 없다.'));
  for (const t of list) {
    const open = unlockedT(t), tSeals = open ? sealsOf(meta, t.id) : [], b = el('button', `tc r${t.rarity}${open ? '' : ' shut'}${!open && t.unlock && meta.vault >= DRAW_COST ? ' can' : ''}`); b.dataset.id = t.id; b.appendChild(talismanCard(t.id, { size: 'l', name: false, locked: !open }));
    b.appendChild(el('span', 'tn', t.name)); if (isNew('talis')(t.id)) b.appendChild(el('b', 'newmark', '새')); if (!open) b.appendChild(el('span', 'tl', t.unlock?'뽑기':'승리')); else if (preference(meta,t).stored) b.appendChild(el('span', 'tl', '보관')); else if (meta.seen.relics[t.id]) b.appendChild(el('i', 'tseal'));
    if (tSeals.length) b.appendChild(el('span', 'tc-seals', SEAL_DEFS.map((sd) => `<i class="${tSeals.includes(sd.id) ? 'on' : ''}"></i>`).join('')));
    b.addEventListener('click', () => { audio.ui(); choose(t); if (b.matches(':focus-visible')) $('button:not(:disabled)', side)?.focus({ focusVisible: true }); }); b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') audio.hover(); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) choose(t); }); grid.appendChild(b);
  }
  const choose = (t) => { picked = t.id; for (const n of grid.children) { const on = n.dataset.id === t.id; n.classList.toggle('on', on); n.setAttribute('aria-pressed', on ? 'true' : 'false'); } drawPicked(side, t); fit(); };
  const fit = () => { side.classList.remove('slim'); if (side.scrollHeight > side.clientHeight + 1) side.classList.add('slim'); const w = $('.wset', side), f = $('.ts-foot', side), over = () => side.scrollHeight > side.clientHeight + 1 || (f && f.previousElementSibling.getBoundingClientRect().bottom > f.getBoundingClientRect().top + 1); if (w && over()) w.textContent = w.dataset.short; }; talisRO?.disconnect(); talisRO = new ResizeObserver(fit); talisRO.observe(side); // 글이 길면 그림을 줄여 자리를 낸다
  const first = list.find((t) => t.id === picked) || list[0]; if (first) { choose(first); }
}
function drawPicked(side, t) {
  const open = unlockedT(t); side.innerHTML = ''; const box = el('div', 'ts-card r' + t.rarity); box.appendChild(talismanCard(t.id, { size: 'l', name: false, locked: !open })); side.appendChild(box);
  const gotSeals = sealsOf(meta, t.id);
  const sealStrip = `<div class="ts-seals" aria-label="부적 각인 ${gotSeals.length}/5"><span class="tss-lbl">각인 <b>${gotSeals.length}/5</b></span>${SEAL_DEFS.map((sd) => `<em class="${gotSeals.includes(sd.id) ? 'on' : ''}" title="${sd.name}: ${sd.desc}">${sd.name}</em>`).join('')}</div>`;
  side.appendChild(el('div', 'ts-text', `<h3>${t.name}</h3><div class="ts-tag"><b class="q${t.rarity}">${RARITY[t.rarity].name}</b><b>${termify(`${groupTitle(t.group)} 갈래`)}</b></div>${sealStrip}<p>${termify(t.desc)}</p>${((s) => (s ? `<p class="ts-way"><b>${groupTitle(t.group)} 부적 ${s.n}장을 모으면</b> <span class="wset" data-short="${s.short}">${s.desc}</span></p>` : ''))(setOf(t.group))}${((w) => (w ? `<p class="ts-way"><b>${w.n ? `${groupTitle(t.group)} ${w.n}장을 모으면` : `${groupTitle(t.group)} 갈래의 길`}</b> ${setOf(t.group) && w.short ? w.short : termify(w.desc || w.short)}</p>` : ''))(wayOf(t.group, t.id))}`));
  const p = preference(meta, t);
  const price = game && game.bok == null ? fmt(t.price) + '냥' : fmt(Game.bokPrice(t.price, game?.perma || meta.perma)) + '복전';
  const foot = el('div', 'ts-foot', open ? '<span>굿당 기본가 <b>' + price + '</b> · ' + (p.stored ? '보관 중' : LABELS[2 + p.level]) + '</span>' : (t.unlock?'<span>뽑기 전용 · 중복 없이 한 장</span>':'<span>한 판 승리 시 무작위 해금</span>'));
  const b = el('button', 'btn btn-gold', open ? '편성 · 빈도 조절' : t.unlock?'부적 뽑기':'승리 보상');
  b.onclick = () => openShrine({ id: open ? t.id : null, refresh: () => openCodex('talis') });
  if(open||t.unlock)foot.appendChild(b); side.appendChild(foot);
}

const TYPE = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
const cardNote = (c) => (c.type === 'gwang' ? (c.rain ? '비광. 석 장짜리 삼광에 끼면 값이 깎인다.' : '석 장을 모으면 삼광이다.') : c.id === 'c09_1' ? '국진. 열끗과 쌍피 가운데 나은 쪽으로 친다.' : c.bird ? '고도리 새. 매조·흑싸리·공산의 새 석 장이면 고도리다.' : c.type === 'yeol' ? '다섯 장부터 점수가 된다.' : c.type === 'tti' ? { hong: '홍단 띠. 1·2·3월을 모으면 홍단이다.', cheong: '청단 띠. 6·9·10월을 모으면 청단이다.', cho: '초단 띠. 4·5·7월을 모으면 초단이다.', bi: '비 띠. 단에는 들지 않지만 띠 장수에는 든다.' }[c.ribbon] : c.piValue === 2 ? '쌍피. 피 두 장으로 친다.' : '열 장부터 점수가 된다. 강탈로도 는다.');
function drawCards(body) {
  const wall = el('div', 'cw'), note = el('div', 'cw-note tex'), row = el('div', 'cw-low'); body.append(wall, row);
  const tell = (img, name, tag, text) => { note.innerHTML = `<i style="background-image:url('${art(img)}')"></i><div><b>${name}</b><em>${tag}</em><p>${text}</p></div>`; };
  const cell = (img, seen, show, aria) => { const b = el('button', 'cc' + (seen ? '' : ' shut')); b.type = 'button'; b.setAttribute('aria-label', aria); b.style.backgroundImage = `url('${art(img, 'assets/cards/back.png')}')`; b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') show(); }); b.addEventListener('focus', show); b.addEventListener('click', show); return b; };
  for (let m = 1; m <= 12; m++) { const col = el('div', 'cm', `<h4>${m}월<small>${MONTH_NAMES[m]}</small></h4>`); const mCards = CARDS.filter((x) => x.month === m); mCards.forEach((c, idx) => { const s = meta.seen.cards[c.id]; const dup = mCards.filter((x) => x.name === c.name).length > 1; col.appendChild(cell(c.img, s, () => tell(c.img, s ? c.name : '아직 먹어 보지 못한 패', `${m}월 · ${c.piValue === 2 ? '쌍피' : TYPE[c.type]}`, s ? cardNote(c) : `판에서 ${m}월 ${TYPE[c.type]}을(를) 먹으면 채워진다.`.replace(/(.)을\(를\)/, (x, k) => eul(k))), s ? `${m}월 ${c.name}${dup ? ` (${idx + 1})` : ''}` : `${m}월 ${idx + 1}번 ${c.piValue === 2 ? '쌍피' : TYPE[c.type]} · 아직 못 본 패`)); }); wall.appendChild(col); }
  const sp = el('div', 'cs', '<h4>요괴패</h4>'); for (const s of SPECIAL_CARDS) { const got = meta.seen.specials[s.id]; const one = sp.appendChild(cell(s.img, got, () => tell(s.img, s.name, `요괴패 · ${s.short}`, s.desc), `요괴패 ${s.name}`)); if (isNew('cards')(s.id)) one.appendChild(el('b', 'newmark', '새')); } row.append(sp, note); tell(CARDS[0].img, '화투 48장', '열두 달 × 넉 장', isMobile ? '같은 달끼리 짝이 맞는다. 패를 누르면 무엇에 쓰는지 알려 준다.' : '같은 달끼리 짝이 맞는다. 패에 손을 올리면 무엇에 쓰는지 알려 준다.');
}
/** 이번 런에서 배운 비법 단. 판을 쉬는 중이면 말하지 않는다 */
const bookOf = (k) => { const b = game && !game.over && game.books && BOOKS.find((x) => x.keys.includes(k)); return b && game.books[b.id] ? ` <i class="jlv">비법 ${bookLevel(game, b.id)}단</i>` : ''; };
/** 신물 여덟: 짝 둘은 처음부터 보여 주고, 신물은 만들어 봐야 그림이 드러난다 */
function drawSinmul(body) {
  body.appendChild(el('p', 'sm-lead', '정해진 부적 둘을 함께 붙이고 굿당에 가면 <b>합굿</b>으로 하나가 된다. 두 힘과 두 갈래를 모두 지니고, 칸이 하나 빈다.'));
  for (const s of SINMUL) {
    const got = !!meta.seen.relics[s.id], c = el('div', 'sm tex' + (got ? '' : ' shut')), row = el('div', 'sm-row'); const one = (id) => { const w = el('div', 'sm-p'); w.append(talismanCard(id, { size: 'm' }), el('span', '', TALISMAN_BY_ID[id].name)); return w; };
    const big = el('div', 'sm-p big'); big.append(talismanCard(s.id, { size: 'm', locked: !got })); row.append(one(s.from[0]), el('b', '', '+'), one(s.from[1]), el('b', '', '▶'), big); c.append(row, el('div', 'sm-t', `<h3>${s.name}</h3><p>${got ? s.bonus : s.short}</p>`)); if (isNew('sinmul')(s.id)) c.appendChild(el('b', 'newmark', '새')); body.appendChild(c);
  }
}
function drawJokbo(body) {
  for (const [k, name, desc, pics, cnt] of JOKBO) { const n = meta.seen.jokbo[k] || 0; body.appendChild(el('div', 'jk tex' + (cnt && !n ? ' yet' : ''), `<div class="jp n${pics.length}">${pics.length ? pics.map((id) => `<i style="background-image:url('${art(cardDef(id).img)}')"></i>`).join('') : `<i class="jic" style="background-image:url('${{ go: 'assets/icons/i15.png', steal: 'assets/icons/i02.png', bak: 'assets/icons/i03.png' }[k]}')"></i>`}</div>${newMark('jokbo', k)}<div class="jt"><b>${name}${bookOf(k)}</b><p>${desc}</p></div>${cnt ? `<em>${n ? `${fmt(n)}번` : '아직'}</em>` : ''}`)); }
}
/** 백귀 도감의 갈래. 자료(ghosts99)의 src 를 그대로 따른다 */
const KIN = { 옛: '옛이야기의 귀신', 전: '산과 물의 요괴', 창: '밤에 찾아온 손님' };
function drawGhosts(body) {
  body.scrollTop = 0; body.tabIndex = 0; let kin = null; // 누를 것이 없는 칸이라 자판으로도 굴릴 수 있게 한다
  for (const x of GHOSTS) {
    if (x.src !== kin) { const all = GHOSTS.filter((g) => g.src === x.src), met = all.filter((g) => meta.seen.faces[g.n]).length; body.appendChild(el('div', 'gh', `<h3>${KIN[x.src] || '백귀'}</h3><em>${met} / ${all.length}</em>${kin == null ? '<span>파산시키면 이름과 사연이 드러난다</span>' : ''}`)); kin = x.src; }
    const n = meta.seen.faces[x.n] || 0; body.appendChild(el('div', 'gk tex' + (n ? '' : ' shut'), `${newMark('ghosts', x.n)}<div class="gp"><i${n ? ` style="background-image:url('${x.img}')"` : ''}></i></div><b>${n ? x.name : '???'}</b>${n ? `<p>“${x.line}”</p><span>파산 <em>${fmt(n)}번</em></span>` : ''}`)); if (!n) $('.gp i', body.lastChild).appendChild(veil(x.img, 16, 16, { round: true }));
  }
}
function drawBosses(body) {
  for (const b of BOSSES.filter(Boolean)) { const s = meta.seen.bosses[b.id]; body.appendChild(el('div', 'bk tex' + (s ? '' : ' shut') + ((b.id === 'yeomra' || b.finalist) ? ' fin' : ''), `${newMark('bosses', b.id)}<i${s ? ` style="--pic:url('${new URL(art(b.portrait, 'assets/icons/i03.png'), document.baseURI)}')"` : ''}></i><b>${s ? b.name : '???'}</b><em>${s ? b.ruleName : (b.id === 'yeomra' || b.finalist) ? '결승 보스' : '2~5라운드 보스'}</em><p>${s ? b.ruleDesc : BOSS_RUMOR[b.id] ? `“${BOSS_RUMOR[b.id]}”` : '아직 마주치지 못했다'}</p>`)); if (!s) $('i', body.lastChild).appendChild(veil(art(b.portrait, 'assets/icons/i03.png'), 16, 16, { round: true })); }
}

function drawGods(body) {
  for (const g of GODS) {
    const open = isOpen(g), rec = meta.guardians?.[g.id], c = el('div', 'sg tex' + (open ? '' : ' shut')), pic = el('div', 'sg-pic'); pic.appendChild(guardianPic(g, !open)); if (!open) pic.appendChild(el('i', 'ic ic-lock')); c.appendChild(pic);
    c.appendChild(el('div', 'sg-t', `<h3>${open ? g.name : '???'}</h3>` + (open ? `<p class="give"><em>받는 것</em>${g.perk && g.perk !== '없음' ? g.perk : '덤이 없다. 네 손재주로만 친다'}</p><p class="${g.detail ? 'how' : 'pay'}"><em>${g.detail ? '적용 방식' : '치르는 것'}</em>${g.detail || g.cost}</p>` : `<p class="how"><em>모시려면</em>${g.unlockText}</p>`)
      + `<span>${!open ? '아직 모실 수 없다' : rec?.wins ? `<i class="ic ic-crown"></i>제패 ${fmt(rec.wins)}번${rec.stake > 0 ? ` · 저승 ${rec.stake}단계` : ''}` : rec?.runs ? `함께한 밤 ${fmt(rec.runs)}번` : '아직 모신 적 없다'}</span>`)); if (isNew('gods')(g.id)) c.appendChild(el('b', 'newmark', '새')); body.appendChild(c);
  }
}

// ───────────────────────── 놀이법 ─────────────────────────
const C = (...ids) => `<span class="hc">${ids.map((id) => `<i style="background-image:url('${art(id === 'back' ? 'assets/cards/back.png' : cardDef(id).img)}')"></i>`).join('')}</span>`;
const T = (...ids) => ids.filter((id) => TALISMAN_BY_ID[id]).map((id) => `<span class="ht" data-t="${id}"></span>`).join('');
const I = (p) => `<i class="hi" style="background-image:url('assets/${p}.png')"></i>`;
/** 놀이법 한 칸: 큰 그림 아래 이름과 두 줄 글. tiles(칸 수, …)로 묶는다 */
const step = (pic, name, text, cls = '') => `<div class="hs ${cls}"><div class="hp">${pic}</div>${name ? `<h4>${name}</h4>` : ''}${text ? `<p>${text}</p>` : ''}</div>`;
const tiles = (n, ...L) => `<div class="hq q-${n}">${L.filter(Boolean).join('')}</div>`;
const faces = (...ks) => ks.map((k) => `<i class="hi face" style="background-image:url('${typeof k === 'number' ? portraitPath(k) : BOSSES.find((b) => b && b.id === k).portrait}')"></i>`).join('');
/** 놀이법에 보기로 세울 보너스패: 그 노릇을 하는 첫 장. 능력은 데이터에서 찾는다 */
const B = (f) => `<span class="hb" data-b="${(BONUS.find(f) || BONUS[0]).id}"></span>`;
/** 열두 달 표: 달마다 넉 장과 그 갈래 */
const KIND = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
const months = () => `<div class="hm">${Array.from({ length: 12 }, (_, k) => k + 1).map((m) => `<div><b>${m}월<em>${MONTH_NAMES[m]}</em></b>${CARDS.filter((c) => c.month === m).map((c) => `<span class="${c.type}"><i style="background-image:url('${art(c.img)}')"></i>${c.piValue === 2 ? '쌍피' : KIND[c.type]}</span>`).join('')}</div>`).join('')}</div>`;
const plusV = TV.heartdrum?.plus ?? 2, xV = TV.kingseal?.x ?? 2; // 놀이법의 셈 보기도 부적 수치를 따라간다
/** 멈출 수 있는 점수가 더 높은 라운드. 엔진 값(CFG.askMore)에서 읽는다 */
const askMore = () => { const L = (CFG.askMore || []).map((v, r) => (v ? `${r}라운드는 ${CFG.stopScore + v}점` : '')).filter(Boolean); return L.length ? `(${L.join(', ')})` : ''; };
const ORD = ['', '한', '두', '세', '넷', '다섯', '여섯', '일곱'];
/** 고스톱을 아는 사람에게는 이 한 장만 보여 준다 */
const DIFF = '고스톱과 다른 점', CHAIN_HELP = '연계의 원리'; // 길잡이(tutorial.js)가 이 이름으로 연다
/** 수금으로 보스를 여는 판인가. 판 밖에서는 새 판의 룰로 말한다 */
const selectedStake = () => game ? (game.trial ? game.stake : 0) : (meta.stake || 0);
const hunting = () => game ? !!game.hunt : !selectedStake();
function bossLesson() {
  const k=selectedStake(), b=FINALISTS[k];
  if (b) return step(faces(b.id), b.name, b.ruleDesc);
  return step(faces('gumiho','yeomra'),'보스',hunting() ?
    '수금 <b>'+fmt(game?.hunt?.mid || 350000)+'냥</b>에 중간 보스, <b>'+fmt(game?.hunt?.last || 8000000)+'냥</b>에 염라가 열린다.' :
    '2라운드부터 판을 비튼다. 털려도 제 라운드에 돌아온다.');
}
function trialIntro() {
  const k=selectedStake(), goal=game?.finalGoal?.target || GOALS[k];
  return '<h3>저승길 '+k+' · 10판 누적 목표 '+trialNumber(goal)+'냥</h3><div class="lead"><b>10판 기한</b> 안에 스톱 수금을 합쳐 목표를 채우면 즉시 제패한다. 한 판에 <b>전원 파산</b>시켜도 제패한다.</div>';
}
export const HELP = () => [
  ['짝 맞추기', `<h3>같은 달끼리 짝이다</h3><div class="lead">화투는 열두 달, 달마다 넉 장이다. 나와 백귀 아흔아홉이 한 바닥에서 친다.</div>`
    + tiles(3, step(`${C('c03_3')}<b class="op">+</b>${C('c03_1')}`, '', '손패를 내 바닥의 <b>같은 달</b>과 맞추면 둘 다 내 것이다.'), step(`${C('back')}<b class="op">▶</b>${C('c08_1')}`, '', '이어서 덱에서 한 장이 <b>뒤집힌다</b>. 짝이 맞으면 또 먹는다.'), step(C('c01_1', 'c02_1', 'c01_2', 'c01_3'), '', '먹은 패는 <b>광·열끗·띠·피</b>로 쌓여 점수가 된다.')) + months()],
  ['점수 내기', `<h3>족보를 모은다</h3><div class="lead"><b>${CFG.stopScore}점</b>을 모으면 판을 끝낼 수 있다. 피는 어디서 왔든 다 <b>네 점수</b>다.</div>`
    + tiles(6, step(C('c01_1', 'c03_1', 'c08_1'), '삼광', '광 석 장에 3점. 비광이 끼면 2점.'), step(C('c02_1', 'c04_1', 'c08_2'), '고도리', '새 석 장에 5점.'), step(C('c01_2', 'c02_2', 'c03_2'), '홍단 · 청단 · 초단', '같은 띠 석 장에 3점.'),
      step(C('c01_3', 'c05_3', 'c11_2'), '피', '열 장이면 1점, 그 뒤로 한 장에 1점. 쌍피는 두 장, 도깨비 쌍피는 세 장.'), step(C('c05_1', 'c06_1', 'c07_1'), '열끗 · 띠', '다섯 장이면 1점, 그 뒤로 한 장에 1점. 열끗 일곱 장은 <b>멍따</b>, 2배.'), step(C('sp_dokkaebi', 'sp_goldpi'), '보너스패', (game?.stake ?? meta.stake) ? '내고 한 장 더 친다. 저승길에선 할머니 대여패가 없다.' : CFG.help?.length ? `내면 한 장 더 받고 또 낸다. 처음 ${ORD[CFG.help.length]} 판은 할머니가 한 장씩 빌려준다.` : '내면 한 장 더 받고 또 낸다. 먹을 때 함께 들어온다.'))],
  ['고와 스톱', `<h3>더 갈까, 멈출까</h3><div class="lead"><b>${CFG.stopScore}점</b>${askMore()}이면 할머니가 묻는다. 바로 멈추면 <b>조금</b>, 고를 이으면 <b>크게</b> 번다. 고 뒤에는 ${CFG.goStep || 1}점만 더 올려도 다시 묻는다.</div>`
    + tiles(3, step(I('icons/i14'), '스톱', '멈춘 쪽이 생존자에게 받는다. 2배로 내는 <b>피박</b>은 피로 점수를 냈을 때만, <b>광박</b>은 광으로 냈을 때만이다.'), step(I('icons/i15'), '고', `판을 이어 간다. 고 한 번에 <b>두 배</b>다.<br>1고 ${goMult(1)}배, 2고 ${goMult(2)}배, 3고 ${goMult(3)}배.`), step(I('icons/i03'), '고박 · 독박', '내 고 뒤 백귀가 나면 <b>독박</b>이다. 염라가 시킨 고는 제외한다. 이승 일반판은 백귀가 고를 부르면 내 독박이 풀린다.', 'bad'))],
  [CHAIN_HELP, `<h3>왜 패가 저절로 나가나</h3><div class="lead"><b>연쇄 조합식</b>(같은 묶음 2장+·갈래 3세트·극희소 단독 연쇄 부적)이 성립하면 새로 받은 패가 바닥과 <b>같은 달</b>일 때 한 번 더 자동으로 나간다. 폭탄이 완성되면 다른 화투부터 낸다.</div>`
    + tiles(6, step(`${C('back')}<b class="op">▶</b>${C('c03_3')}<b class="op">=</b>${C('c03_1')}`, '받은 패가 같은 달', '3월을 받았는데 바닥에도 3월이 있다. 그래서 <b>저절로</b> 나간다.'), step(`${C('back')}<b class="op">▶</b>${C('c08_1')}`, '나가면 뒤집는다', '저절로 나간 패도 한 수다. 덱을 <b>한 장</b> 뒤집고, 다시 새로 받는다.'), step(C('sp_dokkaebi'), '보너스패', '내도 차례가 끝나지 않는다. 한 장 받고 <b>한 장 더</b> 낸다.'),
      step(C('c02_2', 'c02_3', 'c02_4'), '폭탄은 맨 나중', '<b>같은 달 3장</b>은 마지막에 쓴다. 바닥 짝이 둘이면 점수가 더 높은 한 장을 자동으로 먹는다. 솥불처럼 폭탄을 모으는 효과는 그 달을 쓴다.'), step(I('icons/i02'), '연쇄 수', '한 번 이어질 때마다 1연쇄. 숫자 밑에 <b>까닭 → 한 일</b>이 적힌다.'), step(C('h_bojagi'), '할머니 패는 따로', '할머니 이름이 뜨면 <b>빌려준 패의 힘</b>이다. 연계와는 다르다.'))],
  ['총통과 나가리', `<h3>아는 그대로 친다</h3><div class="lead">드물지만 판을 뒤집는 넷이다.</div>`
    + tiles(4, step(C('c08_1', 'c08_2', 'c08_3', 'c08_4'), '총통', `같은 달 넉 장을 쥐고 시작하면 <b>${CFG.instantPts}점</b>. 치기도 전에 고냐 스톱이냐다.`), step(C('c02_2', 'c02_3', 'c02_4'), '세 번 뻑', `한 판에 뻑을 세 번 싸면 <b>${CFG.instantPts}점</b>. 곧바로 날 수 있다.`), step(C('back', 'back', 'back'), '나가리', `아무도 못 나면 다음 판이 <b>두 배</b>. 이어지면 ${CFG.nagariMax}배까지 분다. 물어낼 냥도 는다.`), step(C('c09_1'), '국진', '9월 열끗. 열끗과 쌍피 가운데 <b>나은 쪽</b>으로 친다.'))],
  ['피 강탈', `<h3>피를 뺏어 내 점수를 올린다</h3><div class="lead">쪽 · 따닥 · 폭탄 · 뻑 먹기 · 판쓸로 피를 뺏는다. ${selectedStake()===1 ? '쇠귀는 결승에서 <b>첫 두 강탈</b>을 막는다. 이때는 빈손 보너스도 없다.' : `연계 중 뺏을 피가 없으면 <b>배수 +${CHAIN.dryPlus}</b>. 피·광·월 세트 강탈은 제외한다.`}</div>`
    + tiles(4, step(`${C('c05_3')}<b class="op">◀</b>${C('c05_4')}`, '쪽', '짝 없이 낸 패를, 뒤집은 패가 바로 먹는다.'), step(C('c03_1', 'c03_2', 'c03_3'), '폭탄', '같은 달 석 장으로 낸다. 바닥 짝이 둘이면 <b>한 장을 선택</b>한다. 피 강탈과 세 번까지 ×2씩. 같은 달 흔들기와 겹치지 않는다.'), step(C('c07_1', 'c07_2', 'c07_3', 'c07_4'), '따닥', '바닥 두 장과 낸 패에 같은 달이 뒤집히면 전원 1피씩. 마지막 차례와 연속 가산은 제외한다.'), step(C('c09_1', 'c09_2', 'c09_3'), '흔들기', '바닥에 없는 달 석 장을 쥐고 시작하면 저절로 흔든다. 강탈 없이 배수만 2배.'))],
  bonusOpen(meta) ? ['보너스 연쇄', `<h3>패가 패를 부른다</h3><div class="lead">패가 한 번 움직일 때마다 1연쇄다. 보너스는 운으로 나온다.${BONUS.some((b) => b.first) ? ' <b>도전마다 뽑힌 길잡이패 한 장만 매 판 첫손에 온다.</b>' : ''}</div>`
    + tiles(6, step(B((b) => b.when.if === 'always' && b.do[0]?.act === 'auto'), '저절로 나간다', '손의 화투가 저절로 나가 짝을 먹는다. 나간 만큼 새로 받는다.'), step(B((b) => b.when.if === 'always' && b.do[0]?.act === 'draw'), '다시 뽑힌다', '뽑힌 보너스는 그 자리에서 터져 또 다음을 부른다.'), step(B((b) => b.when.if === 'always' && b.do[0]?.act === 'flip'), '더 뒤집는다', '덱에서 더 뒤집어 <b>같은 달</b>이면 먹는다.'),
      step(B((b) => b.id === 'b_sulzan') + B((b) => b.id === 'b_doraebi'), '서로 맞는 것', (CHAIN.sets?.[0] ? `<b>같은 묶음 ${CHAIN.sets[0][0]}장</b> 모으면 반복 효과는 한 차례 최대 ${CHAIN.sets[0][1]}회.` : '<b>맞는 것끼리 모을수록</b> 길어진다.')), step(I('icons/i02'), '저절로 터지는 고비', `${Object.entries(CHAIN.marks).map(([n, [k]]) => `<b>${n}연쇄</b> ${{ draw: '한 장 더', steal: '강탈', x: `이번 판 ${CHAIN.markX}배` }[k]}`).reduce((a, x, n) => a + (n % 2 ? ' · ' : '<br>') + x)}`), step(C('c05_3') + B((b) => b.do.some((d) => d.act === 'steal')), '피가 는다', `${CHAIN.step}연쇄마다 보너스의 피가 ${CHAIN.tierPi}장씩 는다. 차례 끝에 모두 들어온다.`))] : null, // 첫 런을 마치기 전에는 보너스패가 보이지 않는다
  ['백귀들', `<h3>아흔아홉이 모두 적이다</h3><div class="lead">산 백귀는 누구나 <b>${CFG.ghostStopScore}점</b>이면 먼저 난다. 앞선 ${CFG.rivals}명은 화면이 따라간다.</div>`
    + tiles(6, step(C('c01_2', 'c02_2', 'c03_2'), '백귀의 점수', '나처럼 한 장 내고 한 장 뒤집는다. 점수는 <b>진짜 먹은 패</b>로만 센다.'), step(I('icons/i10'), '견제', `노리는 패를 <b>내가 먼저 먹으면</b> 족보가 깨지고 ${CFG.rivalStun}차례를 쉰다.`), step(faces(0, 1, 3), '솜씨', '서툰 놈이 먼저 떨어진다. 뒤 라운드에는 <b>고수만</b> 남는다.'),
      step(I('icons/i03'), '스톱 예고', `${CFG.ghostStopScore}점을 채우면 붉게 뜬다. 내가 고를 외친 뒤에는 <b>예고 없이</b> 멈춘다.`, 'bad'), step(I('icons/i15'), '백귀의 고', '멈추지 않고 고를 부르기도 한다. 그놈이 나면 <b>벌금이 커진다</b>.', 'bad'), step(I('icons/i14'), '고박 잡기', '이승 일반판은 마지막 고를 부른 백귀가 지면 내 몫도 낸다. 저승길에서는 내가 나면 고를 부른 백귀 모두 고박이다.'))],
  ['부적', `<h3>부적으로 판을 짠다</h3><div class="lead">부적은 <b>왼쪽부터 차례로</b> 발동한다. ${setOf('피') ? `같은 <b>갈래 ${setOf('피').n}장</b>을 모으면 판의 룰이 하나 바뀐다.` : '순서가 곧 점수다.'}</div>`
    + tiles('t', step(`<span class="hcalc"><b>10점 × 2배</b>${T('heartdrum')}<em>+${plusV}배</em>${T('kingseal')}<em>×${xV}</em><b class="g">= ${10 * (2 + plusV) * xV}점</b></span>`, '', `<b>+배</b>는 왼쪽, <b>×배</b>는 오른쪽. 뒤집으면 ${10 * (2 * xV + plusV)}점이다.`),
      step(`<span class="hts">${T('loom', 'knot', 'kingseal', 'darkmoon')}</span>`, '네 등급', '일반 · 희귀 · 전설 · 금기. 금기는 세지만 대가가 있다.'), step(`<span class="heds">${Object.values(EDITIONS).filter((e) => !e.altar).map((e) => `<span><b class="ed-${e.id}">${e.name}</b>${e.desc.replace(/^점수를 셀 때 /, '').replace(/\.$/, '')}</span>`).join('')}</span>`, '빛을 입은 부적', ''))],
  ['굿당과 보스', (selectedStake() ? trialIntro() : hunting() ? `<h3>수금을 쌓아 염라를 부른다</h3><div class="lead">판마다 <b>백귀 아흔아홉</b>이 새로 앉는다. 스톱으로 거둔 <b>수금</b>이 쌓이면 보스가 열리고, <b>염라</b>를 쓰러뜨리면 이긴다.</div>` : `<h3>결승에서 모두 없앤다</h3><div class="lead"><b>${ORD[CFG.finalRound] || CFG.finalRound}째 판, 결승</b>이 끝날 때 한 명도 없으면 이긴다. 그 전에 쓰러진 놈들은 빚을 내서 돌아온다.</div>`)
    + tiles(6, step(I('relics/r04'), '굿당 · 자릿세', !game || game.bok != null ? '부적·비법·단지는 <b>복전</b>. 요괴패·덱 손질·<b>자릿세</b>는 냥이다.' : '판이 끝나면 들른다. 다음 판 <b>자릿세</b>가 없으면 파산이다.'), bossLesson(), step(I('icons/i03'), '저승 단계', CFG.stakeSlots?.[5] ? '오를수록 모두 독해진다. 5단계는 부적 칸도 하나 적다.' : '오를수록 자릿세도 백귀도 보스도 독해진다.'),
      step(I('icons/i14') + I('icons/i16'), '시주함 · 공덕', '시주함에서 부적을 뽑고 공덕으로 영구 강화를 올린다.'), step(I('guardians/g_sansin'), '몸주신', '도전마다 한 분을 모신다. 선택한 몸주신의 능력만 적용된다.'),
      (hunting() || (game?.stake ?? meta.stake)>0) ? step(faces(1, 2), '판마다 아흔아홉', '지난 판에 쓰러뜨렸어도 다음 판은 다시 <b>아흔아홉</b>으로 시작한다.') : Game.prototype._revenants ? step(faces(1, 2), '빚쟁이와 원귀', `${CFG.debtors ? '빚쟁이는 조금만 따도 파산한다.<br>' : ''}라운드가 바뀌면 원귀가 돌아온다.`) : '')], // 원귀 칸은 엔진에 그 룰이 있을 때만 나온다
  ['광팔이', `<h3>광값을 받고 다음 판으로</h3><div class="lead">지난 판에 져서 끝자리에 앉고 내 손에 광이 있으면 팔 수 있다. 첫 판과 결승에서는 팔지 못한다. 금두꺼비·광팔이 승부부·광팔이 세트가 있으면 지난 판 결과와 관계없이 팔 수 있다.</div>`
    + tiles(3, step(C('c01_1','c03_1'), '내 손의 광', '받은 광만 보여 준다. 직접 치면 그대로 손에 남는다.'), step(I('icons/i14'), '광값 전액', `광이 몇 장이든 그 판의 광값을 한 번 받는다. 2라운드 기본 <b class="g">${fmt(CFG.lottoFee[2])}냥</b>.`), step(C('c08_1'), '다음 판', '광값을 받으면 이 판은 끝난다. 스톱으로 거둔 냥에는 넣지 않는다.'))],
  [DIFF, `<h3>이것만 다르다</h3><div class="lead">나머지는 치던 고스톱 그대로다. 같은 달끼리만 먹는다.</div>`
    + tiles(6, step(faces(0, 1, 3), '백귀 아흔아홉', '한 바닥에서 함께 친다. 쪽이 나면 피가 있는 백귀에게서 피를 뺏는다.'), step(C('c01_1', 'c03_1', 'c08_1'), CFG.ghostStopScore === CFG.stopScore ? `나도 백귀도 ${CFG.stopScore}점부터` : `나는 ${CFG.stopScore}점, 백귀는 ${CFG.ghostStopScore}점`, '이 점수면 날 수 있다. 뺏은 피도 다 <b>네 점수</b>다.'), step(I('icons/i15'), '고는 두 배씩', `첫 고부터 곱한다. ${goMult(1)}배, ${goMult(2)}배, ${goMult(3)}배, ${goMult(4)}배.`),
      step(C('sp_dokkaebi', 'sp_goldpi'), '보너스패', '<b>나만</b> 쓴다. 내면 한 장 더 받고 또 낸다.'), step(I('icons/i03'), '고박 · 독박', '내가 고를 부른 뒤 백귀가 먼저 나면 <b>독박</b>이다. 강제 고는 제외한다.', 'bad'), step(I('relics/r04'), '부적과 자릿세', `${!game || game.bok != null ? '부적·비법·단지는 <b>복전</b>, 요괴패·덱 손질은 냥이다.' : '딴 냥으로 부적을 산다.'} <b>자릿세</b>는 다음 판 1,000점 값. 첫 판과 연장은 무료다.`))
    + `<div class="hsm">${[['흔들기', '저절로 선언된다'], ['첫뻑', '첫 차례 뻑은 생존 백귀마다 3점 냥 즉시 획득'], ['따닥', '상대당 피 1장 · 연속·막판 강탈 없음'], ['막판 쪽', '마지막 장의 쪽도 피를 뜯는다'], ['피박', '피가 한 장도 없어도 피박이다'], ['피박 기준', '백귀가 줄수록 오른다'], ['사광', '비광이 끼어도 4점이다']].map(([k, t]) => `<p><b>${k}</b>${t}</p>`).join('')}</div>`],
  ['처음 볼 말', `<h3>이 열 마디면 친다</h3><div class="hw">${FIRST.map((k) => `<p><b>${k}</b><span>${TERMS[k].text}</span></p>`).join('')}</div><h4 class="hw-h">쓰러진 놈과 쓰러질 놈</h4><div class="hf">${FATE().map(([k, t, c]) => `<div class="hs ${c}"><h4>${k}</h4><p>${t}</p></div>`).join('')}</div>`],
  ['말 풀이', `<h3>말 풀이</h3><div class="wt">${WORDS().map(([g], i) => `<button type="button" class="${i === wordAt ? 'on' : ''}">${g}</button>`).join('')}</div><div class="hg">${WORDS()[wordAt][1].map(([k, t]) => `<p><b>${k}</b>${t}</p>`).join('')}</div>`],
].filter(Boolean);
/** 파산·탈락·반죽음·빚쟁이: 헷갈리는 넷을 나란히 */
const FATE = () => [['파산', '내 스톱에 냥을 다 털렸다. 그 냥은 <b>내 것</b>이다.', ''], ['탈락', '판 끝에 자리가 모자라 밀려났다. <b>내가 받는 냥은 없다.</b>', ''], ['반죽음', `지갑의 ${CFG.halfDead === 0.5 ? '절반' : Math.round(CFG.halfDead * 100) + '%'} 넘게 털리고도 <b>살아 있다.</b>`, 'bad'], ['빚쟁이', '빚에 쪼들려 지갑이 얇다. <b>조금만 따도 파산</b>한다.', 'bad']];
/** 나머지 말은 갈래 단추로 하나씩 편다. 앞 쪽에서 푼 말은 되풀이하지 않는다 */
let wordAt = 0;
const WORDS = () => { const skip = new Set([...FIRST, ...FATE().map(([k]) => k)]), G = termGroups().map(([g, L]) => [g, L.filter(([k]) => !skip.has(k))]), at = (n) => G.find(([g]) => g === n)?.[1] || []; return [['패', at('패')], ['족보', at('족보')], ['강탈과 견제', at('강탈')], ['냥과 복전', at('돈')], ['굿당', at('굿당')]]; };
let helpAt = 0, helpAll = false;
const HELP_FIRST = 4; // 첫 런을 마치기 전에는 앞의 네 쪽만 보인다. '더 보기'를 누르거나 다른 쪽을 바로 열면 모두 편다
/** 놀이법을 연다. 쪽은 0부터 세는 번호 또는 이름('부적', '말 풀이'). 어느 화면에서 불러도 된다 */
/** 글이 칸의 테두리를 밟지 않을 때까지 그 장의 그림을 조금씩 줄인다. 한 장의 그림은 모두 같은 만큼 준다 */
function fitHelp() {
  const L = $$('#help-body .hs').filter((s) => $('.hp', s)); if (!L.length) return; const hq = L[0].parentNode, z = stage.getBoundingClientRect().width / 1280 || 1;
  const free = (s) => { const r = s.getBoundingClientRect(), u = [...s.children].map((x) => x.getBoundingClientRect()); return Math.min(u[0].top - r.top, r.bottom - u[u.length - 1].bottom) / z; };
  for (let k = 1; k >= 0.44; k -= 0.05) { hq.style.setProperty('--hz', k.toFixed(2)); if (L.every((s) => free(s) >= 14)) return; }
}
export function openHelp(k = 0, only = false) { queueMicrotask(fitHelp); // only: '고스톱을 안다'로 들어와 다른 점 한 장만 본다
  const pages = HELP(); if (typeof k === 'string') k = pages.findIndex(([n]) => n === k); k = Math.max(0, Math.min(pages.length - 1, k | 0)); if (meta.stats.runs || (k >= HELP_FIRST && !only)) helpAll = true; const brief = !helpAll; if (window.event?.type === 'keydown') window.event.preventDefault();
  helpAt = k; const nav = $('#help-nav'), body = $('#help-body'); nav.innerHTML = ''; pages.slice(0, brief ? HELP_FIRST : pages.length).forEach(([name], i) => { const b = el('button', i === k ? 'on' : '', `<b>${i + 1}</b>${name}`); if (!brief && !isMobile && pages.length > 13) b.style.height = '36px'; /* 열네 쪽도 한 줄로 다 선다 */ b.addEventListener('click', () => { audio.flip?.(); openHelp(i); $$('#help-nav button')[i]?.focus({ focusVisible: false }); }); nav.appendChild(b); });
  const more = (cls, name) => { const b = el('button', cls, name); b.addEventListener('click', () => { audio.flip?.(); openHelp(HELP_FIRST); $$('#help-nav button')[HELP_FIRST]?.focus({ focusVisible: false }); }); return b; }; if (brief) nav.appendChild(more('more', '더 보기'));
  body.innerHTML = pages[k][1]; body.scrollTop = 0; $$('.wt button', body).forEach((b, i) => b.addEventListener('click', () => { audio.flip?.(); wordAt = i; openHelp(k); $$('.wt button', body)[i]?.focus({ focusVisible: false }); })); if (!$('.hg, .hw', body)) { const own = []; for (const p of $$('.lead, .hs h4, .hs p', body)) { p.innerHTML = termify(p.innerHTML, { focus: true, skip: own }); own.push(...$$('.term', p).map((n) => n.dataset.term)); } } for (const n of $$('.ht', body)) n.replaceWith(talismanCard(n.dataset.t, { size: 'm' })); for (const n of $$('.hb', body)) n.replaceWith(bonusCard(n.dataset.b, { size: 62 }));
  const hint = el('div', 'help-more-hint', '아래로 내려 더 보기 ▼'); hint.id = 'help-more-hint'; hint.hidden = true; hint.setAttribute('aria-hidden', 'true');
  const syncHelpHint = () => { hint.hidden = (body.scrollHeight - body.clientHeight - body.scrollTop) <= 16; };
  if (!body._helpHintWired) { body._helpHintWired = true; body.addEventListener('scroll', () => { const h = $('#help-more-hint', body); if (h) h.hidden = (body.scrollHeight - body.clientHeight - body.scrollTop) <= 16; }, { passive: true }); }
  const row = el('div', 'dlg-row help-go');
  if (only) { const a = el('button', 'btn btn-iron', '처음부터 보기'), z = el('button', 'btn btn-gold', '이제 친다'); a.addEventListener('click', () => { audio.flip?.(); openHelp(0); }); z.addEventListener('click', () => { audio.flip?.(); $('#dlg-help').close(); }); row.append(a, z); body.append(hint, row); if (!$('#dlg-help').open) show($('#dlg-help')); body.scrollTop = 0; queueMicrotask(() => { fitHelp(); body.scrollTop = 0; syncHelpHint(); requestAnimationFrame(syncHelpHint); }); return; }
  if (!k) { const b = el('button', 'btn btn-iron', '고스톱을 안다'); b.id = 'btn-help-know'; b.addEventListener('click', () => { audio.flip?.(); openHelp(DIFF, true); $('.help-go .btn-gold', body)?.focus({ focusVisible: false }); }); row.appendChild(b); }
  if (k) { const b = el('button', 'btn btn-iron', '◀ 앞 장'); b.addEventListener('click', () => { audio.flip?.(); openHelp(k - 1); }); row.appendChild(b); } const last = k >= (brief ? HELP_FIRST : pages.length) - 1; if (brief && last) row.appendChild(more('btn btn-iron', '더 보기')); const n = el('button', 'btn ' + (last ? 'btn-gold' : 'btn-red'), !last ? '다음 장 ▶' : brief ? '이제 친다' : '다 읽었다'); n.addEventListener('click', () => { audio.flip?.(); if (!last) openHelp(k + 1); else $('#dlg-help').close(); }); row.appendChild(n); body.append(hint, row);
  if (!$('#dlg-help').open) show($('#dlg-help'));
  body.scrollTop = 0; queueMicrotask(() => { fitHelp(); body.scrollTop = 0; syncHelpHint(); requestAnimationFrame(syncHelpHint); });
}

// ───────────────────────── 설정 ─────────────────────────
const PAIR = [[true, '물어보기'], [false, '자동']]; // 같은 달 바닥패가 둘일 때. false 만 자동이다 (meta.settings.askPair, 읽는 곳은 battle/view.js)
const TOG = [['bigText', '글자 크게'], ['lowSpec', '저사양 모드'], ['rumble', isMobile ? '진동 (햅틱)' : '패드 진동'], ['shake', '화면 흔들림'], ['flash', '번쩍임'], ['hint', '짝 맞추기 힌트'], ['monthTags', '달 이름표']];
const DEF_FALSE = new Set(['bigText', 'lowSpec']);
// 전체 화면: 게임이 켠 것과 브라우저가 켠 것(F11)을 함께 본다. F11 로 켠 것은 F11 로만 끌 수 있다
const wide = window.matchMedia('(display-mode: fullscreen)'), fullOn = () => isFull() || wide.matches;
function drawSettings() {
  const s = meta.settings; for (const k of ['bgm', 'sfx']) { $('#set-' + k).value = s[k]; $('#set-' + k).style.setProperty('--v', s[k] + '%'); $('#val-' + k).textContent = s[k] ? s[k] : '끔'; }
  for (const b of $$('#set-speed button')) { const on = +b.dataset.v === +s.speed; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
  const curSkin = activeCardSkin();
  for (const b of $$('#set-skin button')) { const on = b.dataset.v === curSkin; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  for (const b of $$('#set-pair button')) { const on = b.dataset.v === String(s.askPair !== false); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  for (const b of $$('#set-tog button')) { const k = b.dataset.k, on = k === 'full' ? fullOn() : !!(s[k] ?? !DEF_FALSE.has(k)); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); $('em', b).textContent = on ? '켬' : '끔'; }
}
const segPop = (btn) => { if (!btn || meta.settings.lowSpec || isReducedMotion()) return; btn.classList.remove('seg-pop'); void btn.offsetWidth; btn.classList.add('seg-pop'); };
const changed = () => { applySettings(); saveMeta(); drawSettings(); if (game && game.pan && !$('#scr-battle').hidden) markHints(); };
for (const sk of CARD_SKINS) { const b = el('button', '', sk.name); b.type = 'button'; b.dataset.v = sk.id; b.addEventListener('click', () => { setCardSkin(sk.id); changed(); segPop(b); audio.ui(); haptic(8); }); $('#set-skin').appendChild(b); }
for (const [v, name] of PAIR) { const b = el('button', '', name); b.type = 'button'; b.dataset.v = v; b.addEventListener('click', () => { meta.settings.askPair = v; changed(); segPop(b); audio.ui(); haptic(8); }); $('#set-pair').appendChild(b); }
for (const [k, name] of TOG) { const b = el('button', '', `<span>${name}</span><em></em>`); b.type = 'button'; b.dataset.k = k; b.id = 'set-' + k; b.addEventListener('click', () => { meta.settings[k] = !(meta.settings[k] ?? !DEF_FALSE.has(k)); changed(); segPop(b); audio.ui(); haptic(8); }); $('#set-tog').appendChild(b); }
{ const b = el('button', '', '<span>전체 화면</span><em></em>'); b.type = 'button'; b.dataset.k = 'full'; b.id = 'set-full'; $('#set-tog').prepend(b);
  b.addEventListener('click', () => { if (wide.matches && !isFull()) { audio.deny(); $('em', b).textContent = 'F11로 끈다'; return; } segPop(b); audio.ui(); haptic(8); toggleFull(); });
  document.addEventListener('fullscreenchange', drawSettings); wide.addEventListener('change', drawSettings); }
for (const k of ['bgm', 'sfx']) { $('#set-' + k).addEventListener('input', () => { meta.settings[k] = +$('#set-' + k).value; changed(); }); }
$('#set-sfx').addEventListener('change', () => audio.slap?.());
for (const b of $$('#set-speed button')) b.addEventListener('click', () => { meta.settings.speed = +b.dataset.v; changed(); segPop(b); audio.ui(); haptic(8); });
export function openSettings() {
  if (window.event && window.event.type === 'keydown') window.event.preventDefault(); // ESC 로 열면 같은 ESC 가 창까지 닫아 버린다
  drawSettings(); $('#btn-giveup').hidden = !game || !!game.over || !$('#scr-title').hidden; delete $('#btn-giveup').dataset.sure; $('#btn-giveup').textContent = '이번 판 포기'; if (!$('#dlg-settings').open) show($('#dlg-settings'));
  const col = $('#dlg-settings .set-col'), hint = $('#set-more-hint');
  if (col && hint) {
    const syncHint = () => { hint.hidden = (col.scrollHeight - col.clientHeight - col.scrollTop) <= 16; };
    if (!col._hintWired) { col._hintWired = true; col.addEventListener('scroll', syncHint, { passive: true }); }
    requestAnimationFrame(syncHint);
  }
}
whenReady(() => $('#btn-settings').addEventListener('click', () => { audio.ui(); openSettings(); }));
whenReady(() => $('#btn-battle-menu').addEventListener('click', () => { audio.ui(); openSettings(); }));
$('#btn-howto').addEventListener('click', () => { audio.ui(); $('#dlg-settings').close(); openHelp(0); });
// 기록 지우기: 무엇이 사라지는지 보여 주고 두 번 묻는다
function askReset(step2) {
  const [a, b] = count.talis(); $('#reset-text').innerHTML = step2 ? '<b class="r">마지막으로 묻는다.</b> 지운 기록은 할머니도 되살리지 못한다.' : `공덕 <b>${fmt(meta.merit)}</b>, 시주함 <b>${fmt(meta.vault)}냥</b>, 부적 <b>${a} / ${b}</b>${ownedBonus(meta).length ? `, 보너스패 <b>${ownedBonus(meta).length}장</b>` : ''}, 제패 <b>${meta.stats.wins}회</b>, 이어 치던 판과 <b>백귀 기록</b>까지 모두 사라진다.`;
  const o = $('#btn-reset-ok'); o.textContent = step2 ? '정말 모두 지운다' : '지우겠다'; o.classList.toggle('btn-red', step2); o.classList.toggle('btn-iron', !step2); o.dataset.sure = step2 ? '1' : ''; asked(o);
}
$('#btn-reset').addEventListener('click', () => { audio.ui(); askReset(false); show($('#dlg-reset')); });
$('#btn-reset-ok').addEventListener('click', async () => {
  const o = $('#btn-reset-ok'); if (!o.dataset.sure) { audio.deny(); askReset(true); return; } if (!rested(o)) return;
  if (isDemoNoSave()) { audio.ui(); $('#dlg-reset').close(); toast('QA 미리보기 모드에서는 실제 기록을 지우지 않는다.', 2400); return; }
  const held = window.__HOLD__; window.__HOLD__ = true; o.disabled = true; let home = ''; // 지우는 동안에는 아무도 저장하지 못한다
  try { home = await resetMeta(META_KEY); } catch (e) { window.__HOLD__ = held; o.disabled = false; audio.deny(); $('#reset-text').innerHTML = '<b class="r">지우지 못했다.</b> 기록은 그대로 있다. 잠시 뒤 다시 눌러 다오.'; return; }
  if (home) location.replace(home); else location.reload();
});
$('#btn-giveup').addEventListener('click', () => { const b = $('#btn-giveup'); if (!game || game.over || busy || isYeomraAutoBusy()) { audio.deny(); return; } if (!b.dataset.sure) { b.dataset.sure = '1'; asked(b); b.textContent = '정말 판을 엎는다'; audio.deny(); return; } if (!rested(b)) return; $('#dlg-settings').close(); game._gameOver(false, '판을 엎고 나갔다', []); cancelTrueConfirm(); cancelYeomraConfirm(); hideOverlays(); $('#scr-battle')?.classList.remove('fever-on'); syncYeomraP2(); syncTrueYeomra(); syncYeomraEnemyTray(); audio.heat?.(0); vfx.heat?.(0); audio.heartbeat(0); audio.holdDuck(1); openResult(); });
// 백귀 도감: 자판으로 굴린다. 맨 위에서 위로, 맨 아래에서 아래로 누르면 늘 하던 대로 다른 단추로 간다
$('#codex-body').addEventListener('keydown', (ev) => {
  const b = ev.currentTarget, by = { ArrowDown: 244, ArrowUp: -244, PageDown: 488, PageUp: -488, Home: -1e5, End: 1e5 }[ev.code]; if (ev.target !== b || !by) return;
  const was = b.scrollTop; b.scrollTop += by; if (Math.abs(b.scrollTop - was) < 1) return; ev.preventDefault(); ev.stopPropagation(); audio.hover();
});
// Cycle 67: 닫힌 대형 도감/영구강화 창이 570~1,000+ DOM·이미지·ResizeObserver를 전투 내내 붙잡지 않도록 즉시 해제
$('#dlg-codex')?.addEventListener('close', () => {
  if (talisRO) { talisRO.disconnect(); talisRO = null; }
  $('#codex-body')?.replaceChildren();
  const ub = $('#unbox'); if (ub) { ub.replaceChildren(); ub.hidden = true; }
});
$('#dlg-perma')?.addEventListener('close', () => { $('#perma-body')?.replaceChildren(); });
wireScrollEnd($('#dlg-codex'), $('#codex-body'));
wireScrollEnd($('#dlg-help'), $('#help-body'));
