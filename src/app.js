// 할머니의 비밀 화투방: 100인 백귀야행 고스톱 — 시작점: 공통 버튼 소리, 키보드, 선로딩
import { $, $$, el, runReady, mount, stage, audio, game, busy, toast, missing, meta, setGame, QA, isMobile, isIOS, activeCardSkin, onSkinChanged, flushBootRecover } from './core.js?v=r330';
import { prepareArt, preparePortraits, loadArt } from './load-art.js?v=r330';
import { skinCardPath } from './skins.js?v=r330';
import { FACE } from './granny.js?v=r330';
import * as V from './battle/view.js?v=r330';
import { hurryUp, focusBtn, toggleRisk, toggleSum } from './battle/overlays.js?v=r330';
import { queued, onPlay, isYeomraAutoBusy } from './battle/events.js?v=r330';
import { openTitle } from './ui/title.js?v=r330';
import { renderShop } from './ui/shop.js?v=r330';
import { openSettings } from './ui/meta.js?v=r330';
import { talismanArt } from './ui/talisman.js?v=r330';
import { boot } from './qa-hooks.js?v=r330';
import { door, tableArt } from './ui/boot.js?v=r330';
import { Game, CFG } from './engine.js?v=r330';
import { openResult } from './ui/result.js?v=r330';
import { CARDS, SPECIAL_CARDS } from './data/cards.js?v=r330';
import { BOSSES, GHOSTS, PORTRAIT_COUNT, portraitPath } from './data/ghosts.js?v=r330';
import './ui/tutorial.js?v=r330';
import './ui/pad.js?v=r330';
import './battle/night.js?v=r330';
import './ui/marks.js?v=r330';

if (window.__hwatuBootStarted) { throw new Error('hwatu_boot_duplicate'); }
window.__hwatuBootStarted = true;
let bootHalted = false;
try { runReady(); } catch (e) {
  bootHalted = true;
  console.error('boot_runReady_err', e);
  (window.__hwatuBootFatal || window.__hwatuBootRecover)?.();
}
for (const b of $$('[data-close]')) b.addEventListener('click', () => { audio.ui(); b.closest('dialog').close(); });
// 창 바깥을 누르고 바깥에서 뗐을 때만 닫는다. 창 안의 두 곳에 걸쳐 누르고 떼면 클릭이 창의 것(target)이 되고, 테두리와 여백도 창의 것이라 target 만 봐서는 저절로 닫힌다
for (const d of $$('dialog')) {
  let from = false; const outside = (ev) => { const r = d.getBoundingClientRect(); return ev.target === d && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom); };
  d.addEventListener('pointerdown', (ev) => { from = outside(ev); }, true); d.addEventListener('click', (ev) => { if (from && outside(ev)) d.close(); from = false; });
}
for (const b of $$('.btn')) b.addEventListener('pointerenter', () => audio.hover());

// ── 키보드: 전투 화면 (타이틀·굿당·결과·창은 각자 맡는다) ──
mount('#scr-battle', '<div id="key-hint"><div class="kh-all"><kbd>←</kbd><kbd>→</kbd> 고르기 <kbd>엔터</kbd> 내기 <kbd>스페이스</kbd> 추천 패<br><kbd>탭</kbd> 패 읽기 <kbd>V</kbd> 백귀 <span class="kh-b"><kbd>B</kbd> 보너스 </span><kbd>ESC</kbd> 설정</div><button type="button" id="btn-keys"><kbd>?</kbd><span>접기</span></button></div>');
$('#btn-keys').addEventListener('click', (ev) => { V.toggleKeys(); ev.currentTarget.blur(); });
const shown = (q) => { const n = $(q); return n && !n.hidden ? n : null; };
/** 지금 떠 있는 고르기 창의 단추들. 왼쪽부터 */
const choices = () => (shown('#ov-gostop') ? [$('#btn-go'), $('#btn-stop')] : shown('#ov-choice') ? [$('#btn-fight'), $('#btn-sell')] : []).filter((x) => !x.disabled && x.offsetParent);
// 판 요약에서 스페이스: 치던 손으로 이어 누른 것은 받지 않는다. 진 판의 요약은 엔터나 클릭으로만 넘긴다
let spaceAt = 0, boxAt = 0;
for (const q of ['#ov-panend']) new MutationObserver(() => { if (shown(q)) boxAt = performance.now(); }).observe($(q), { attributes: true, attributeFilter: ['hidden'] });
function spaceOk(ok) {
  const now = performance.now(), gap = now - spaceAt; spaceAt = now; if (!ok) return true; if (hurryUp()) { boxAt = now; return false; }
  const lost = shown('#ov-panend') && game.pan?.result?.type !== 'stop'; if (!lost && now - boxAt > 800 && gap > 800) return true;
  ok.animate([{ transform: 'none' }, { transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 260 }); return false;
}
window.addEventListener('keydown', (ev) => {
  if (!game || $('#scr-battle').hidden || $('dialog[open]') || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  const c = ev.code, dir = c === 'ArrowLeft' ? -1 : c === 'ArrowRight' ? 1 : 0, enter = c === 'Enter' || c === 'NumpadEnter', space = c === 'Space', phase = game.pan && game.pan.phase;
  if (dir || enter || space || c === 'Tab') ev.preventDefault(); if (ev.repeat && !dir) { if (space) spaceAt = performance.now(); return; }
  if (space && !spaceOk((shown('#ov-panend') && $('#btn-panend-ok')))) return;
  if (c === 'Escape') { if ($('#month-read').classList.contains('open')) { V.toggleRead?.(false); audio.ui(); } else if (!busy && !isYeomraAutoBusy()) openSettings(); return; }
  if(c==='KeyR'&&shown('#ov-panend')&&shown('#btn-pan-review')){
    ev.preventDefault();$('#btn-pan-review').click();return;
  }
  if(c==='KeyD'&&shown('#ov-panend')){
    const action=shown('#btn-pan-credits')||shown('#btn-pan-review');
    if(action){ev.preventDefault();action.click();return;}
  }
  if (c==='KeyD'&&shown('#ov-gostop')&&$('#gostop-risk.open #risk-switch')&&!$('#stage').classList.contains('inspect-board')){
    ev.preventDefault();$('#risk-switch').click();return;
  }
  if (c === 'Tab') { if (shown('#ov-gostop')) toggleRisk(); else if (shown('#ov-panend')) { toggleSum(); return; } else V.toggleRead?.(); audio.ui(); return; }
  // 연출이 도는 중: 재촉하거나, 떠 있는 확인 단추를 누르거나, 다음 패를 예약한다
  if ((enter || space) && hurryUp() && !shown('#ov-panend')) return;
  if (enter || space) { const ok = (shown('#ov-panend') && $('#btn-panend-ok')); if (ok) { ok.click(); return; } }
  if (shown('#ov-panend') || shown('#ov-count')) return;
  if (c === 'KeyB') { V.togglePile?.(); return; } // 내 보너스 더미의 목록
  if (c === 'KeyV') { V.nextDanger(); return; } // 위험한 백귀를 하나씩 들여다본다. 고를 묻는 동안에도
  const bs = choices();
  if (bs.length) {
    if (busy) return; const at = bs.findIndex((b) => b.classList.contains('kfocus'));
    if (dir) { focusBtn(bs[at < 0 ? (dir < 0 ? 0 : bs.length - 1) : (at + dir + bs.length) % bs.length]); audio.hover(); }
    else if (enter || space) { if (at >= 0) bs[at].click(); else { focusBtn(bs[bs.length - 1]); audio.hover(); } }
    else if (shown('#ov-gostop') && (c === 'KeyG' || c === 'KeyS')) $(c === 'KeyG' ? '#btn-go' : '#btn-stop').click();
    return;
  }
  if (c === 'Slash') { V.toggleKeys(); return; } // 물음표 글쇠: 자판 안내를 펴고 접는다
  if (phase !== 'play') return;
  if (c === 'KeyK' && !busy && !ev.repeat) { V.askCoveredBomb(); return; }
  if (dir) { if (!busy) V.moveFocus?.(dir); }
  else if (V.handIndex(c)>=0) { const card = game.pan.hand[V.handIndex(c)]; if (card) onPlay(card.uid); }
  else if (enter || space) { if (busy && queued != null) return; const u = space || busy ? null : V.focusedUid?.(); const card = u != null ? { uid: u } : V.bestPick(); if (card) onPlay(card.uid); }
});
// 마우스가 단추 위로 오면 키보드 표시는 비켜 준다
stage.addEventListener('pointerover', (ev) => { if (ev.target.closest && ev.target.closest('#ov-gostop .btn, #ov-choice .btn')) focusBtn(null); });

// ───────────────────────── 에셋 선로딩 & 시작 ─────────────────────────
function preload() {
  const portraitReady=preparePortraits(GHOSTS);
  const skin = activeCardSkin();
  const cpath = (p) => skinCardPath(p, skin);
  const lobby=new Set(['assets/bg/title.jpg','assets/bg/shop.jpg',cpath('assets/cards/back.png'),
    'assets/ui/panel.png','assets/ui/btn_red.png','assets/ui/btn_gold.png','assets/ui/btn_dark.png',
    'assets/ui/btn_iron.png','assets/ui/banner_gold.png','assets/ui/scroll.png',...Object.values(FACE)]);
  // 모바일/iOS 첫 로딩 단축(38초→수 초): 문 열리기 전엔 로비 핵심 16명만 선로딩하고 나머지 백귀는 지연 로드
  const initGhosts = isMobile ? GHOSTS.slice(0, 16) : GHOSTS;
  for(const x of initGhosts)lobby.add(x.img);
  for(let i=1;i<=16;i++)lobby.add('assets/icons/i'+String(i).padStart(2,'0')+'.png');
  const table=new Set(['assets/bg/battle.jpg',cpath('assets/cards/pb_blank.png'),
    'assets/ui/banner_ink.png','assets/ui/banner_scroll.png','assets/ui/itemcard.png','assets/ui/scoreplate.png','assets/ui/lotto_frame.png']);
  for(const c of [...CARDS,...SPECIAL_CARDS])table.add(cpath(c.img));
  for(const b of BOSSES.filter(Boolean))table.add(b.portrait);
  if (isMobile) for(const x of GHOSTS.slice(16))table.add(x.img);
  // 대형 보스전·승리 배경과 염라 컷신 스프라이트(~6MB / RGBA ~55MB)는 iOS Jetsam 메모리 리로드 방지를 위해 iOS에서는 온디맨드 로드
  const archive=new Set(isIOS ? [] : [
    'assets/bg/yeomra_buckshot_25d.jpg','assets/bg/yeomra_cavern_only.jpg','assets/bg/yeomra_table_only.png',
    'assets/bg/yeomra_hell_cliff.jpg','assets/bg/yeomra_tunnel_wall.jpg','assets/bg/yeomra_tunnel_roof.jpg',
    'assets/bg/yeomra_true_table.png','assets/bg/victory.jpg',
    'assets/boss/yeomra_hand_palm.png','assets/boss/yeomra_canon_buckshot.png','assets/boss/yeomra_canon_sal.png',
    'assets/boss/yeomra_canon_obangfire.png','assets/boss/yeomra_true_fall.png','assets/boss/table_crack.png','assets/boss/halmae_block.png',
  ]);
  if (!isMobile) {
    for(let i=0;i<PORTRAIT_COUNT;i++)archive.add(portraitPath(i));
    for(const url of talismanArt())table.add(url);
  } else if (!isIOS) {
    for(const url of talismanArt())archive.add(url);
  }
  const saved=meta.save&&Game.load(meta.save);
  // 옛 저장·후반 결승 저장일 때만 archive를 table에 합쳐 초반 1~4R 메모리 폭주를 방지
  if(saved && !isIOS && (saved.round >= 5 || saved.yeomraP2 || saved.trueYeomraP2 || saved.over)) {
    for(const url of archive)table.add(url);
  }
  const full=QA || !door.shut;
  const [title,play,all]=prepareArt([lobby,table,archive],missing,(part,value)=>{
    if(full)door.tick((part+value)/3);
    else if(!part)door.tick(value);
    if(part===1)tableArt.tick(value);
  },portraitReady, isIOS ? 4 : 6);
  tableArt.watch(play);
  // 폰트는 font-display: swap으로 비동기 로드해 모바일 LTE 첫 문 열림 지연(15초→4초)을 제거한다
  document.fonts?.load('900 20px Hwatu').catch(()=>{});
  all.then(()=>{boot.ready=true;});
  // 정산은 타이틀 없이 나타나므로 해당 저장은 전부 준비한 뒤 연다. ?yeomra= 데모는 QA 모드에서만 허용한다.
  const qParams = new URLSearchParams(location.search);
  const replayId = qParams.get('replay');
  const rawYm = QA ? qParams.get('yeomra') : null;
  const ym = rawYm && (rawYm !== 'hidden' && rawYm !== 'hiddenbgm' || qParams.get('dev') === '1') ? rawYm : null;
  const bootTarget = Promise.resolve(full||saved?.over ? all : (ym||replayId ? play : title));
  return Promise.race([bootTarget, new Promise((r) => setTimeout(r, 12000))]).catch(() => {}).then(()=>{
    if (bootHalted || window.__hwatuBootFatalState) return;
    if(!missing.has('assets/ui/banner_gold.png'))stage.dataset.gold='1';
    const enterApp = () => {
      if (bootHalted || window.__hwatuBootFatalState) return;
      try {
        if (replayId) { startReplayFromUrl({ runId: replayId, rkey: qParams.get('rkey') || '', endpoint: QA_ENDPOINT }); window.__hwatuBootReady?.(); return; }
        if (ym && window.__HWATU__?.yeomraDemo) { window.__HWATU__.yeomraDemo(ym); window.__hwatuBootReady?.(); return; }
        if(saved?.over){setGame(saved);openResult();}else openTitle();
        flushBootRecover();
        window.__hwatuBootReady?.();
      } catch (e) {
        bootHalted = true;
        console.error('boot_enter_err', e);
        (window.__hwatuBootFatal || window.__hwatuBootRecover)?.();
      }
    };
    const hasDoor = door.shut;
    door.ready(enterApp);
    if (hasDoor) (window.__hwatuBootDoorReady || window.__hwatuBootReady)?.();
  });
}
import { initBossBeatFx } from './battle/beatFx.js?v=r330';
import { syncYeomraEnemyTray } from './battle/yeomraCards.js?v=r330';
import { initBetaQa, QA_ENDPOINT } from './qa-beta.js?v=r330';
import { startReplayFromUrl } from './qa-replay-player.js?v=r330';
const candle=el('div','candle-heat');
$('#scr-battle').prepend(candle);
if (!bootHalted) {
  initBossBeatFx();
  initBetaQa();
  // 모바일 저사양 기기에서 고/스톱 위험도 시뮬레이션(goPreview) 프리징 방지 (5× 고속화, 정확도 ±5% 이내 유지)
  if (isMobile) { CFG.riskN = 64; CFG.riskDeep = 24; CFG.riskWatch = 32; }
  preload();
}
// 스킨 전환 시 해당 스킨의 카드 이미지를 백그라운드 선로딩하고 열려 있는 전투판을 즉시 갱신한다
const loadedSkins = new Set([activeCardSkin()]);
onSkinChanged((skin) => {
  if (!loadedSkins.has(skin)) {
    loadedSkins.add(skin);
    const urls = [skinCardPath('assets/cards/back.png', skin), skinCardPath('assets/cards/pb_blank.png', skin), ...[...CARDS, ...SPECIAL_CARDS].map((c) => skinCardPath(c.img, skin))];
    loadArt(urls, missing, () => {});
  }
  if (game && game.pan && !$('#scr-battle').hidden) {
    V.resetFloor?.();
    V.renderBattle?.();
    syncYeomraEnemyTray();
  }
  if (game && game.shop && !$('#scr-shop').hidden) {
    renderShop?.();
  }
});
// 화면이나 창이 바뀌면 떠 있던 말풀이 쪽지를 닫는다
new MutationObserver((l) => { const t = $('#term-tip'); if (t && !t.hidden && l.some((m) => /^(ov|scr)-/.test(m.target.id))) t.hidden = true; }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
