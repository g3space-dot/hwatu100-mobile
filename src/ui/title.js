import { tableArt } from './boot.js?v=r347';
import { DRAW_COST, shopSettings, winPool, unopened } from '../shrine.js?v=r347';
import { ledgerCount } from '../seatReview.js?v=r347';
import { openShrine } from './shrine.js?v=r347';
import { historyOf, mind, nameOf, portraitOf, tieText } from '../people.js?v=r347';
import { resumeTrace } from '../chronicle.js?v=r347';
// 타이틀 로비와 런 시작
import { $, $$, QA, DEMO_SESSION, SANDBOX_SESSION, restoreDemoMeta, params, art, el, fmt, walletText, mount, meta, saveMeta, applySettings, activeCardSkin, setCardSkin, onSkinChanged, vfx, audio, game, setGame, saveRun, spd, toast, show, pick, whenReady, onSaved, isFull, toggleFull, isMobile, isReducedMotion, haptic } from '../core.js?v=r347';
import { skinLabel, nextCardSkin } from '../skins.js?v=r347';
import { LINES } from '../data/lines.js?v=r347';
import { lockedTalismans } from './talisman.js?v=r347';
import { TALISMANS } from '../data/relics.js?v=r347';
import { buildGhostGrid, resetFloor, renderBattle } from '../battle/view.js?v=r347';
import { openChoice, openGoStop } from '../battle/overlays.js?v=r347';
import { nextRound, bgmBattle, bgmLayer, runYeomraAutoPlay } from '../battle/events.js?v=r347';
import { syncYeomraP2 } from '../battle/yeomraDuel.js?v=r347';
import { syncTrueYeomra, promptTrueYeomraResume } from '../battle/trueYeomra.js?v=r347';
import { openShop } from './shop.js?v=r347';
import { codexNew, openHelp } from './meta.js?v=r347';
import { deedCount48 } from './deeds.js?v=r347';
import { DEED_BY_ID } from '../data/deeds.js?v=r347';
import { cardDef } from '../data/cards.js?v=r347';
import { setTutStep, checkSituationalTut } from './tutorial.js?v=r347';
import { openBonus, bonusBtn, bonusFirst, bonusCount, showMix } from './bonus.js?v=r347';
import { bonusOpen, owned as ownedBonus, mixed, freshShelf } from './bonusbook.js?v=r347';
import { markRun, fixedText, dailyUsed } from './fixed.js?v=r347';
import { asked, rested } from './again.js?v=r347';
import { Rng, dailySeed, Game, CFG, stakeInfo } from '../engine.js?v=r347';
import { GHOSTS, BOSS_BY_ID, DEFAULT_BOSS_PLAN } from '../data/ghosts.js?v=r347';
import { STAKE_NAME, stakeWhat, pickGuardian, showGuardian, dailyGuardian, guardianOf, isOpen, myGuardian, myHeirloom, picking } from './guardian.js?v=r347';

mount('#scr-title', `
<div class="lobby-grid left" id="lobby-left"></div>
<div class="lobby-grid right" id="lobby-right"></div>
<button type="button" id="btn-mob-full" title="전체화면 전환">전체화면</button>
<div id="title-status" class="plate"><span><button id="btn-shrine" type="button"><i class="ic ic-scroll"></i>부적 <b id="ts-tali"></b></button></span><span><button id="btn-skin-quick" type="button" title="눌러서 패 스킨 전환 (화투 · 트럼프 · 타로)">스킨 <b id="ts-skin">화투</b></button></span><span><i class="ic ic-pouch"></i>시주함 <b id="ts-vault"></b></span><span id="title-merit"></span></div>
<h1 id="title-logo"><span class="l1">할머니의 비밀 화투방:</span><span class="l2">100인 백귀야행 고스톱</span></h1>
<div id="title-heir" hidden><div class="th-plate"><b>할머니의 후계자</b></div><i class="th-card"></i></div>
<button id="lobby-plate" class="plate" title="백귀의 얼굴을 눌러 지난 판의 기억을 보세요">백귀 명부　<b id="lobby-count">99명</b>　›</button>
<button id="lobby-visitor" type="button" class="frame" hidden><strong>다시 온 손님</strong><span><img alt=""><b></b></span><em></em><small>그날의 기억　›</small></button>
<div id="title-say" class="frame"><span id="title-say-text"></span></div>
<div id="title-dim"></div>
<div id="title-dock">
  <div id="title-hint" class="plate"></div>
  <button class="btn btn-gold big" id="btn-continue" hidden></button>
  <nav id="title-menu">
    <button class="btn btn-red big" id="btn-start">100인 개인전 입장 ▶</button>
    <button class="btn btn-gold big" id="btn-bonus" hidden></button>
    <button class="btn btn-dark big" id="btn-lotto">출석 · 오늘의 점괘</button>
    <button class="btn btn-dark big" id="btn-perma">영구 강화</button>
    <button class="btn btn-dark big" id="btn-codex">도감</button>
  </nav>
  <nav id="title-sub">
    <button class="btn btn-iron" id="btn-daily">오늘의 도전</button>
    <button class="btn btn-iron" id="btn-endless">무한 모드</button>
    <button class="btn btn-iron" id="btn-seed">시드 판</button>
    <button class="btn btn-iron" id="btn-stake">저승 0단계</button>
    <button class="btn btn-iron" id="btn-settings">설정</button>
    <button class="btn btn-iron" id="btn-help">놀이법</button>
  </nav>
</div>
`);
mount('#dialogs', `
<dialog id="dlg-seed" class="dlg frame small" aria-labelledby="seed-title">
  <header><h2 id="seed-title">시드 판</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <p>같은 시드라도 강화와 보너스패, 할머니 도움에 따라 패가 달라진다.<br>백귀 명부와 별개로 진행하며 백귀의 판돈까지만 걷는다.<br>공덕과 시주함, 업적은 쌓이지 않는다.</p>
  <div class="sd-row"><input id="seed-input" aria-label="판 번호(시드) 입력" maxlength="24" placeholder="시드 글자를 넣어라" autocomplete="off"><button class="btn btn-iron" id="btn-seed-copy">복사</button></div>
  <p id="seed-warn" role="alert"></p>
  <div id="seed-boss"></div>
  <div id="seed-old"><b></b><span></span></div>
  <button class="btn btn-red big" id="btn-seed-go">이 시드로 입장 ▶</button>
</dialog>
`);

// ───────────────────────── 타이틀 ─────────────────────────
document.fonts?.load('900 39px HwatuBrush', '백').catch(() => {}); // 큰 제목 글꼴을 미리 부른다
/** 기록이 하나도 없는 사람 */
const isFirst = () => !QA && !meta.stats.runs && !meta.save && !meta.tutorialDone;
const today = () => { const d = meta.stats.dailyBest; return d && d.date === dailySeed() ? d : null; };
const roundName = (r) => (r >= CFG.finalRound ? '결승' : `${Math.max(1, r)}라운드`);
const saveWhere = (sv) => {
  if (sv.extra > 0) return `연장 ${sv.extra}차`;
  const r = Math.max(1, sv.round | 0);
  if (sv.hunt && r < CFG.finalRound && sv.panNo !== r) return `${sv.panNo}판 (${r}단계)`;
  return roundName(r);
};
/** 저장된 판을 살짝 들여다본다 (불러오지는 않는다) */
function peekSave() {
  if (!meta.save) return null;
  try { const d = typeof meta.save === 'string' ? JSON.parse(meta.save) : meta.save; if (!d || typeof d !== 'object' || d.over || !Array.isArray(d.ghosts) || !d.ghosts.length || !Number.isFinite(Number(d.nyang)) || (d.pan && (!Array.isArray(d.pan.hand) || !Array.isArray(d.pan.floor)))) return null; return { extra:d.overtime|0, ledger:d.pan?.turn===0?ledgerCount(d.pan.trace):0, mode:d.mode, stake:d.stake|0, hand:d.hunt && d.stats?.pans, hunt:!!d.hunt, panNo:Math.max(1, d.stats?.pans || d.round || 1), town:!!d.town, cash:d.hunt?.cash, shop:!!d.shop && d.pan?.phase==='ended', round:d.round, loop: d.loop | 0, nyang: d.nyang, alive: d.ghosts.filter((g) => g && g.state === 'alive').length, tali: (d.talismans || d.relics || []).length }; } catch { return null; }
}
// 실제로 돈을 주고받았거나 앙숙이 있는 백귀만 문 앞에서 말을 건다. 이 화면에서는 기억을 갱신하지 않는다.
function greetVisitor(first) {
  const b=$('#lobby-visitor'),t=meta.town;
  b.hidden=true;
  for(const cell of cells)cell.classList.remove('calling','called');
  if(first||!t?.hands)return;
  let lead=null;
  for(const cell of cells){
    const id=+cell.dataset.soul, a=historyOf(t,id);
    if(!a.player&&!a.bonds?.length)continue;
    const thought=mind(t,id);
    if(!thought.text||thought.score<=16)continue;
    if(!lead||lead.thought.score<thought.score)lead={cell,id,thought};
  }
  if(!lead)return;
  const {cell,id,thought}=lead;
  cell.classList.add('calling');
  b.dataset.visitor=id;b.dataset.topic=thought.other?'rivals':'me';
  $('img',b).src=art(portraitOf(id));
  $('b',b).textContent=cell.dataset.seat+'번\n'+nameOf(id);
  $('em',b).textContent='“'+thought.text+'”';
  const other=cells.find(c=>+c.dataset.soul===thought.other);
  if(other)other.classList.add('called');
  const tag=thought.other?(other?other.dataset.seat+'번 ':'')+nameOf(thought.other)+' 상대 기록':'나와의 기억';
  const bond=historyOf(t,id).bonds.find(x=>x.id===thought.other);
  $('strong',b).textContent=bond?'다시 온 손님 · '+tieText(bond)+' '+(other?other.dataset.seat+'번 ':nameOf(thought.other)):'다시 온 손님';
  $('small',b).textContent=(thought.other?'명부 · 맞수와 앙숙':'명부 · 나와의 기억')+'  ›';
  b.setAttribute('aria-label',nameOf(id)+' · '+tag+' 열기');
  b.hidden=false;
}
function showCollection() {
  $('#ts-tali').textContent = (TALISMANS.length - lockedTalismans().length) + ' / ' + TALISMANS.length;
  $('#ts-vault').textContent = (meta.vault || 0).toLocaleString('ko-KR') + '냥';
  const sk = $('#ts-skin'); if (sk) sk.textContent = skinLabel(activeCardSkin());
}
onSkinChanged((skin) => { const sk = $('#ts-skin'); if (sk) sk.textContent = skinLabel(skin); if (onTitle()) renderCodex(); });
$('#btn-skin-quick')?.addEventListener('click', () => {
  setCardSkin(nextCardSkin(activeCardSkin()));
  audio.ui();
  toast(`패 스킨: ${skinLabel(activeCardSkin())}`);
});
function syncMobFull() {
  const b = $('#btn-mob-full'); if (!b) return;
  const on = isFull();
  b.textContent = on ? '창모드' : '전체화면';
  b.setAttribute('aria-pressed', String(on));
}
document.addEventListener('fullscreenchange', syncMobFull);
$('#btn-mob-full')?.addEventListener('click', async () => {
  audio.ui();
  toggleFull();
  try { await screen.orientation?.lock?.('landscape'); } catch {}
  setTimeout(syncMobFull, 120);
});
$('#dlg-shrine').addEventListener('collectionchange', showCollection);
$('#btn-shrine').addEventListener('click', () => openShrine({ refresh: renderTitle }));
export function renderTitle() {
  const first = isFirst(), sv = peekSave(), scr = $('#scr-title'), d = today(); scr.classList.toggle('first', first); scr.classList.toggle('saved', !!sv);
  greetVisitor(first);
  showCollection();
  $('#title-merit').innerHTML = `<i class="ic ic-seal"></i>공덕 <b>${fmt(meta.merit)}</b> · 제패 <b>${meta.stats.wins}</b>`;
  const c = $('#btn-continue'); c.hidden = !sv; c.classList.toggle('lead', !!sv); $('#btn-start').classList.toggle('lead', !sv); disarm();
  if (sv) c.innerHTML = `이어하기 ▶ ${sv.stake ? `저승 ${sv.stake}단계` : '기본'} · ${saveWhere(sv)}<small>${walletText(sv.nyang)}냥 · 부적 ${sv.tali} · ${sv.shop?(sv.hunt && sv.round < CFG.finalRound && sv.panNo !== sv.round ? `굿당 (다음 ${sv.panNo + 1}판)` : '굿당'):`백귀 ${sv.alive}`}</small>`;
  $('#btn-daily').innerHTML = d ? `오늘의 도전<small>${fmt(d.score)}점</small>` : '오늘의 도전'; $('#btn-daily').classList.toggle('fresh', !d);
  $('#btn-lotto').innerHTML = meta.dailyLotto === dailySeed() ? '출석 · 오늘의 점괘' : '출석 · 오늘의 점괘<i class="lotto-new">출석</i>';
  $('#btn-endless').innerHTML = meta.stats.bestLoop ? `무한 모드<small>${meta.stats.bestLoop}회차</small>` : '무한 모드';
  const bo = bonusOpen(meta); scr.classList.toggle('has-bonus', bo); $('#btn-bonus').hidden = !bo; if (bo) $('#btn-bonus').innerHTML = bonusBtn();
  renderStake(); renderCodex(); syncMobFull();
}
/** 도감 단추의 새것 도장, 로고 옆의 후계자 현판 */
function renderCodex() {
  const fresh = codexNew(); $('#btn-codex').innerHTML = `도감${fresh ? `<i class="codex-new">${fresh > 99 ? 99 : fresh}</i>` : ''}`;
  const heir = !!meta.deeds?.heir, h = $('#title-heir'); h.hidden = !heir; if (heir) $('.th-card', h).style.backgroundImage = `url('${art(cardDef(DEED_BY_ID.heir.card).img)}')`;
}
onSaved(() => { if (onTitle()) renderCodex(); });
export function openTitle() {
  if (SANDBOX_SESSION) restoreDemoMeta();
  show('scr-title'); audio.bgm('title'); vfx.setEmbers(0.06); setGame(game && !game.over ? game : null);
  const rng = new Rng('lobby' + new Date().getDate()); cells = [];
  const faces = rng.shuffle([...GHOSTS]); let fi = 0; // 아흔아홉 칸에 아흔아홉 얼굴. 겹치지 않는다
  for (const [id, n] of [['lobby-left', 50], ['lobby-right', 49]]) {
    const g = $('#' + id), frag = document.createDocumentFragment(); g.innerHTML = '';
    for (let i = 0; i < n; i++) { const c = el('div', 'lobby-cell' + (rng.next() < 0.25 ? ' blink' : '')); c.style.animationDelay = `${-rng.next() * 3}s`; const im = el('img'); im.decoding = 'async'; c.dataset.soul = faces[fi % faces.length].n; c.dataset.seat = fi+1; c.title = (fi+1) + '번 자리 · ' + faces[fi % faces.length].name + '의 기억'; const face=faces[fi++ % faces.length]; im.src = art(face.img,face.old); im.alt = ''; c.appendChild(im); c.appendChild(el('b', '', String(fi))); frag.appendChild(c); cells.push(c); }
    if(id==='lobby-right')frag.appendChild(el('span','lobby-me','내 자리'));
    g.appendChild(frag);
  }
  $('#lobby-count').textContent = '99명'; $('#title-hint').classList.remove('on'); $('#title-say').classList.remove('on');
  renderTitle(); alive(); const c = $('#btn-continue');
  if (c && !c.hidden && !meta.settings.lowSpec && !isReducedMotion()) {
    c.classList.remove('cont-in'); void c.offsetWidth; c.classList.add('cont-in');
  }
  (c.hidden ? $('#btn-start') : c).focus({ preventScroll: true });
  clearTimeout(sealT);
  if (!meta.settings.lowSpec && !isReducedMotion()) {
    sealT = setTimeout(() => {
      if (!onTitle() || document.hidden || meta.settings.lowSpec || isReducedMotion()) return;
      const sb = $('#btn-start'); if (!sb) return;
      sb.classList.remove('seal-hit'); void sb.offsetWidth; sb.classList.add('seal-hit');
      setTimeout(() => sb.classList.remove('seal-hit'), 360);
    }, 1200);
  }
  window.__hwatuBootReady?.();
}

// ── 백귀들이 뒤척이고 할머니가 말을 건다 ──
let cells = [], lifeT = 0, sayT = 0, sealT = 0;
const onTitle = () => !$('#scr-title').hidden;
function alive() {
  clearInterval(lifeT); clearTimeout(sayT);
  lifeT = setInterval(() => {
    if (!onTitle()) { clearInterval(lifeT); return; } if (document.hidden || isReducedMotion()) return;
    const c = pick(cells), im = $('img', c), k = Math.random(); if (c.classList.contains('away')) return;
    if (k < 0.5 && !c.matches('.calling,.called')) { c.classList.toggle('turn'); setTimeout(() => c.classList.remove('turn'), 1400 + Math.random() * 1600); }
    else if (k < 0.86) { c.classList.add('stare'); setTimeout(() => c.classList.remove('stare'), 1100); }
    else { c.classList.add('stare'); setTimeout(()=>{c.classList.remove('stare');},1600); }
  }, 380);
  sayT = setTimeout(talk, isFirst() ? 500 : 2400);
}
function titleLine() {
  if (isFirst()) return '같은 월을 찾아 한 장 내 보렴. 처음엔 내가 짝을 짚어 주마.';
  const own = [], s = meta.stats, d = today(), sv = peekSave();
  if (sv) own.push(`${saveWhere(sv)}에서 두고 간 판이 아직 따뜻하다. 이어서 칠 테냐?`);
  if (freshShelf(meta)) { own.push('새 보너스패가 들어왔다. 한 장은 선물이니 골라 가거라.'); if (Math.random() < 0.6) return own.at(-1); }
  if (winPool(meta).length===73) own.push('한 판을 이기면 부적 하나가 열린다. 그때부터 굿당에 나온단다.');
  if (unopened(meta).length && meta.vault >= DRAW_COST) own.push('시주함이 찼구나. 아직 없는 부적을 뽑아 볼 테냐?');
  if (!d) own.push('오늘 치 패는 아직 아무도 안 만졌다. 네가 먼저 쳐 볼 테냐?'); else if (!d.win) own.push(`오늘 판은 ${fmt(d.score)}점에서 멈췄구나. 같은 패다, 이번엔 다르겠지?`);
  const won = s.bestTook ?? s.bestScore; if (won > 0) own.push(`${fmt(won)}점, 그게 네 제일 큰 판이었지. 귀신들도 기억하더라.`);
  return own.length && Math.random() < 0.6 ? pick(own) : pick(LINES.title);
}
function talk() {
  if (!onTitle()) return; const b = $('#title-say'); if (!document.hidden && !picking() && !$('dialog[open]')) { $('#title-say-text').textContent = titleLine(); b.classList.add('on'); }
  if (isFirst()) return; sayT = setTimeout(() => { b.classList.remove('on'); sayT = setTimeout(talk, 7000 + Math.random() * 6000); }, 5600);
}

// ── 단추 설명 ──
const HINT = {
  'btn-start': () => meta.stake?(meta.stake===5?'저승 5단계는 10판 누적 목표 달성 또는 전원 파산 뒤 진(眞) 염라대왕 결전이 기다린다.':'저승길은 매판 백귀 99명으로 시작한다. 10판 기한 안에 누적 수금 목표를 채우거나 전원 파산시키면 즉시 제패한다.'):'매 판 100명 · 백귀가 재산과 기억을 이어 간다. 스톱 수금을 모아 보스를 부른다.',
  'btn-continue': () => {const s=peekSave();return s?.stake ? '저승 ' + s.stake + '단계 · ' + (s.shop ? '다음 판에 탈락한 백귀도 돌아와 총 99명' : '보유금 '+s.nyang.toLocaleString('ko-KR')+'냥 · 다음 판 백귀 99명') : s?.hand ? (s.town?'백귀 명부와 이어진 판':'시드 판')+' · 누적 수금 '+fmt(s.cash)+'냥'+(s.shop?' · 다음 판에 100명이 다시 모인다.':'') : '두고 온 판으로 돌아간다. 패도 냥도 그대로다.';},
  'btn-bonus': () => '도전을 마칠 때마다 보너스패 한 장을 무료로 고른다. 새 도전부터 네 패에 섞인다.',
  'btn-lotto': () => '하루 한 번 무료 점괘. 복주머니 보상은 부적을 뽑는 시주함에 쌓인다.',
  'btn-perma': () => '쌓은 공덕으로 다음 판부터 계속 가는 힘을 얻는다.',
  'btn-codex': () => `${codexNew() ? `아직 안 본 것이 ${codexNew()}가지 있다. ` : ''}족보와 부적, 업적을 살핀다. 봉인된 부적 ${lockedTalismans().length}종.`,
  'btn-daily': () => { const d = today(), n = new Date(), m = 1440 - n.getHours() * 60 - n.getMinutes(), left = m >= 60 ? `${Math.floor(m / 60)}시간 남았다` : `${m}분 남았다`; return `명부·영구 강화 없이 모두 같은 판. ${d ? `오늘 최고 ${fmt(d.score)}점${d.rank ? ` · ${d.rank}위` : ''}. ` : ''}공덕은 첫 판에만 쌓인다. ${left}.`; },
  'btn-endless': () => '제패해도 더 큰 판돈으로 다음 회차가 열린다. 백귀 명부는 바뀌지 않는다.',
  'btn-seed': () => '친구와 같은 시드로 겨룬다. 백귀 명부는 그대로, 공덕은 쌓이지 않는다.',
  'btn-stake': () => { const mx = Math.min(5, meta.stakeMax | 0); return mx ? `${STAKE_NAME[meta.stake]}: ${stakeWhat(meta.stake)}. 독할수록 공덕을 더 준다.` : `백귀야행을 한 번 제패하면 1단계가 열린다. ${stakeWhat(1)}.`; },
  'btn-settings': () => '소리, 빠르기, 흔들림을 맞춘다.',
  'btn-help': () => '화투를 몰라도 된다. 고스톱을 알면 다른 점만 한 장으로 본다.',
};
const hint = (b) => { const h = $('#title-hint'), f = b && HINT[b.id]; if (f) h.textContent = f(); h.classList.toggle('on', !!f); };
for (const b of $$('#title-dock .btn')) { b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') hint(b); }); b.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch' && !armed) hint(null); }); b.addEventListener('focus', () => { if ($('#scr-title').classList.contains('keys')) hint(b); }); }
$('#scr-title').addEventListener('pointermove', () => { const c = $('#scr-title').classList; c.remove('keys'); c.add('mouse'); });
window.addEventListener('keydown', (ev) => { if (onTitle() && /^(Tab|Arrow)/.test(ev.code)) { const c = $('#scr-title').classList; c.add('keys'); c.remove('mouse'); } if (onTitle() && !picking() && !$('dialog[open]')) moveFocus(ev, $('#scr-title')); });
whenReady(() => { for (const d of $$('dialog')) d.addEventListener('close', () => { if (onTitle()) renderTitle(); }); });

export { STAKE_NAME };
export function renderStake() {
  const mx = Math.min(5, meta.stakeMax | 0);
  meta.stake = Math.min(meta.stake | 0, mx);
  const b = $('#btn-stake');
  b.innerHTML = meta.stake ? `저승 ${meta.stake}단계<small>${stakeInfo(meta.stake).range}</small>` : `저승 0단계`;
  b.classList.toggle('shut', mx === 0);
  const fresh = !!(meta.stakeNewNotice && mx >= meta.stakeNewNotice);
  b.classList.toggle('fresh', fresh);
  if (fresh && !$('#scr-title').hidden) {
    toast(`저승 ${meta.stake}단계 해금! 난이도가 자동 전환됐습니다 (여기서 단계 변경 가능)`, 4200);
    delete meta.stakeNewNotice;
    saveMeta();
  }
}
$('#btn-stake').addEventListener('click', () => { const mx = Math.min(5, meta.stakeMax | 0); if (mx === 0) { audio.deny(); toast('백귀야행을 한 번 제패하면 저승 1단계가 열린다', 2200); return; } audio.ui(); haptic(8); meta.stake = ((meta.stake | 0) + 1) % (mx + 1); saveMeta(); renderStake(); hint($('#btn-stake')); });
/** 백귀야행에서 친 시드 셋. 저절로 정해진 것도 남겨, 재미있던 판을 친구에게 줄 수 있다 */
const keepSeed = (s) => { meta.seeds = [s, ...(meta.seeds || []).filter((x) => x !== s)].slice(0, 3); };
/** 고르기 없이 바로 시작한다. 몸주신은 지난번에 모신 신, 맡아 둔 부적은 시드를 정하지 않은 판에서만 */
export function startRun(mode = 'normal', seed = null, replay = null) {
  if (SANDBOX_SESSION || window.__REPLAYING__) {
    restoreDemoMeta();
    window.__DEMO_NO_SAVE__ = true;
  } else {
    window.__DEMO_NO_SAVE__ = false;
  }
  // 이어하기 전에 타이틀에서 고른 설정은 다음 새 도전용이다. 결과 화면에서 바로 재도전할 때는 방금 끝낸 판의 조건을 쓴다.
  const previous=mode!=='daily'&&replay?.mode===mode?replay:null;
  const stake=mode==='daily'?0:Math.min((previous?.stake??meta.stake)|0,meta.stakeMax|0);
  const original=previous && guardianOf(previous.guardian);
  const guardian=mode==='daily'?undefined:original&&isOpen(original)?original.id:meta.stats.runs?myGuardian().id:'halmi';
  const s = seed || (mode === 'daily' ? dailySeed() : String(Math.floor(Math.random() * 1e9)));
  const fixed = markRun(mode, s, !!seed); if (mode === 'normal') keepSeed(s);
  setGame(new Game({ seed: s, mode, town: seed ? false : meta.town, stake, perma: mode === 'daily' ? {} : meta.perma, bonusNyang: mode === 'daily' ? 0 : meta.bonusNyang || 0, tutorial: !meta.tutorialDone, novice: !meta.stats.runs && !seed, rookie: !meta.stats.runs && !seed, wins: meta.stats.wins | 0, runs: meta.stats.runs | 0, /* 할머니가 도울 런인지 엔진이 정한다 */ locked: lockedTalismans(), victoryPool: fixed ? [] : winPool(meta), ...shopSettings(meta), bonus: ownedBonus(meta),
    guardian, heirloom: mode === 'daily' || seed ? null : myHeirloom()?.id ?? null }));
  if (meta.bonusNyang && mode !== 'daily') { toast(`이전 보상 +${fmt(meta.bonusNyang)}냥을 들고 입장`, 2200); meta.bonusNyang = 0; saveMeta(); }
  // 맡긴 한 장은 다음 도전의 저장에 넘긴다. 고정 시드나 오늘의 도전에서는 그대로 보관한다.
  if (meta.tutorialDone && game.heirloom) meta.heirloom = null;
  if (meta.tutorialDone) saveRun(); // 판과 그 표시(정한 판인가, 오늘 첫 판인가)를 한꺼번에 남긴다. 패를 나누는 동안 새로고침해도 어긋나지 않는다
  setTutStep(meta.tutorialDone ? 99 : 0);
  const go = () => { nextRound(); if (fixed) toast(fixedText(mode), 3600); }, mix = mixed(game), g = game; if (mix.length) showMix(mix).then(() => { if (game === g) go(); }); else go(); // 이번 런에 섞인 보너스패를 먼저 보여 준다. 전투 화면이 열리면서 알림을 지우므로 그 뒤에 띄운다
}
/** 두고 온 판이 있으면 한 번 더 묻는다 */
let armed = null, armT = 0;
function disarm() { clearTimeout(armT); if (armed) armed.classList.remove('armed'); armed = null; $('#title-hint').classList.remove('warn'); }
function sure(b) {
  if (!peekSave()) { disarm(); return true; } if (armed === b) { if (!rested(b)) return false; disarm(); return true; }
  disarm(); armed = b; asked(b); b.classList.add('armed'); audio.deny(); const h = $('#title-hint'); h.textContent = '두고 온 판이 사라진다. 한 번 더 누르면 새로 시작한다.'; h.classList.add('on', 'warn'); armT = setTimeout(() => { disarm(); h.classList.remove('on'); }, 4000); return false;
}
/** 몸주신을 고르고 들어간다. 들어갔으면 true, 돌아 나왔으면 false. 첫 런은 고르기 없이 삼신할미, 오늘의 도전은 누가 실렸는지만 알린다 */
let entering = false;
export async function enter(mode = 'normal', seed = null) {
  if (entering) return false;
  entering = true;
  try {
    if(!tableArt.ready && !(await tableArt.wait()))return false;
    if (bonusFirst()) { await openBonus(); if (onTitle()) renderTitle(); } // 첫 런을 마친 사람은 새 런 앞에서 가게를 한 번 꼭 만난다
    if (mode === 'daily') { const g = dailyGuardian(); if (g && !(await showGuardian(g, '오늘의 도전, 영구 강화 없이 모두 같은 판'))) { renderTitle(); return false; } }
    else if (meta.stats.runs) { if (!(await pickGuardian({ keep: !seed }))) { renderTitle(); return false; } }
    else audio.gong(1);
    startRun(mode, seed); return true;
  } finally {
    entering = false;
  }
}
$('#btn-start').addEventListener('click', (ev) => {
  if (!sure(ev.currentTarget)) return;
  audio.ui(); audio.tack?.(0); haptic([12, 18, 10], 1);
  const logo = $('#title-logo');
  if (logo && !isReducedMotion()) { logo.classList.remove('door-sheen'); void logo.offsetWidth; logo.classList.add('door-sheen'); setTimeout(() => logo.classList.remove('door-sheen'), 560); }
  enter('normal');
});
$('#btn-help').addEventListener('click', () => { audio.ui(); haptic(7); openHelp(0); });
$('#btn-bonus').addEventListener('click', () => { audio.ui(); haptic(7); openBonus(); });
$('#btn-daily').addEventListener('click', (ev) => { if (!sure(ev.currentTarget)) return; audio.ui(); haptic(10, 1); enter('daily'); });
$('#btn-endless').addEventListener('click', (ev) => { if (!sure(ev.currentTarget)) return; audio.ui(); haptic(10, 1); enter('endless'); });
const isDaily = (v) => /^일일\s*-/.test(v.normalize('NFC'));
$('#btn-seed').addEventListener('click', (ev) => { if (!sure(ev.currentTarget)) return; audio.ui(); haptic(7); $('#seed-warn').textContent = ''; renderSeeds(); $('#dlg-seed').showModal(); if (!isMobile) { $('#seed-input').focus(); $('#seed-input').select(); } }); // 모바일은 가상키보드가 시드창을 가리지 않게 자동 포커스 생략
$('#btn-seed-go').addEventListener('click', () => { const v = $('#seed-input').value.trim(); if (!v) { audio.deny(); return; }
  if (isDaily(v)) { audio.deny(); $('#seed-warn').textContent = '오늘의 도전 시드는 쓸 수 없다.'; $('#seed-input').select(); return; } // 내일 판을 미리 보는 길을 막는다
  $('#dlg-seed').close(); enter('normal', v); });
$('#seed-input').addEventListener('input', () => { $('#seed-warn').textContent = ''; seedBosses(); });
/** 글자를 칠 때마다 2라운드부터 결승까지 만날 우두머리가 바뀐다. 누가 어떤 몸주신으로 쳐도 같은 것이라 견줄 수 있다. 비었거나 쓸 수 없는 시드면 가려 둔다 */
function seedBosses() {
  const v = $('#seed-input').value.trim(), on = v && !isDaily(v), plan = on ? new Game({ seed: v }).bossPlan : DEFAULT_BOSS_PLAN;
  $('#seed-boss').innerHTML = `<p>${on ? '이 시드에서 만날 우두머리' : '글자를 넣으면 만날 우두머리가 드러난다'}</p>${plan.slice(2).map((id, k) => { const b = BOSS_BY_ID[id]; return `<div class="${on ? '' : 'veil'}"><img src="${b.portrait}" alt=""><b>${on ? b.name : '?'}</b><small>${roundName(k + 2)}</small></div>`; }).join('')}`;
}
function renderSeeds() {
  const old = meta.seeds || [], box = $('#seed-old span'); $('#seed-old b').textContent = old.length ? '최근에 친 판' : '이런 글자도 된다'; box.innerHTML = '';
  for (const s of old.length ? old : ['달그림자', '삼팔광땡', '백귀야행']) { const b = el('button', 'btn btn-iron'); b.textContent = s; b.addEventListener('click', () => { audio.ui(); $('#seed-warn').textContent = ''; $('#seed-input').value = s; seedBosses(); $('#btn-seed-go').focus({ focusVisible: false }); }); box.appendChild(b); }
  seedBosses();
}
/** 글을 복사한다. 됐으면 true */
export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { // 권한이 없는 창에서는 옛 방식으로. 열린 창이 있으면 그 안에 두어야 글자가 골라진다
    const at = document.activeElement, t = el('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; ($('dialog[open]') || document.body).appendChild(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 막힌 창 */ } t.remove(); at?.focus?.({ preventScroll: true }); return ok;
  }
}
$('#btn-seed-copy').addEventListener('click', async () => { const v = $('#seed-input').value.trim(), w = $('#seed-warn'); if (!v) { audio.deny(); w.textContent = '복사할 글자가 없다.'; $('#seed-input').focus(); return; } const ok = await copyText(v); if (ok) audio.seal?.(); else audio.deny(); w.innerHTML = ok ? '<b class="g">시드를 복사했다. 친구에게 붙여 넣어라.</b>' : '이 창에서는 복사할 수 없다.'; });
$('#seed-input').addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); if (!ev.repeat) $('#btn-seed-go').click(); } });
$('#btn-continue').addEventListener('click', async () => {
  if (entering) return;
  entering = true;
  try {
    if(!tableArt.ready && !(await tableArt.wait()))return;
    audio.ui(); haptic(12, 1); const g = Game.load(meta.save); if (!g) { meta.save = null; saveMeta(); openTitle(); return; }
    resumeTrace(g);
    setGame(g); if (g.over) { import('./result.js?v=r347').then((m) => m.openResult()); return; } setTutStep(99); vfx.speed = spd();
    if (game.pan && game.pan.phase !== 'ended') { show('scr-battle'); $('#scr-battle')?.classList.toggle('fever-on', !!(game.pan.fever3Kind || (game.pan.feverPayX || 1) > 1 || game.pan.go >= 3)); resetFloor(); buildGhostGrid(); syncYeomraP2(); syncTrueYeomra(); renderBattle(); bgmBattle(); bgmLayer(game.pan.go); const g0 = Math.min(3, game.pan.go || 0); if (g0) { audio.heat?.(g0); vfx.heat?.(g0); vfx.setEmbers(Math.min(0.5, 0.08 + game.pan.go * 0.07)); } if (game.trueYeomraP2 && game.pan.phase === 'play' && (!QA || params.get('resume_gate') === '1')) promptTrueYeomraResume(); else if (game.yeomraP2?.stage === 'halmae' && game.yeomraP2?.auto && (game.pan.phase === 'play' || game.pan.phase === 'gostop')) runYeomraAutoPlay(); else if (game.pan.phase === 'choice') openChoice(); else if (game.pan.phase === 'gostop') openGoStop({ score: game.score(), preview: game.stopPreview(), canStop: game.canStop() }); else if (game.pan.phase === 'play') checkSituationalTut(); }
    else if (game.shop) openShop(); else nextRound();
  } finally {
    entering = false;
  }
});

/** 화살표로 화면 안 단추를 오간다. 누른 방향에서 가장 가까운 단추로 가고, 끝이면 반대쪽 끝으로 돌아간다 */
export function moveFocus(ev, scr) {
  const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.code]; if (!D) return false;
  ev.preventDefault(); scr.classList.add('keys');
  const bs = [...scr.querySelectorAll('.btn')].filter((b) => b.offsetParent && !b.disabled), cur = bs.includes(document.activeElement) ? document.activeElement : null;
  if (!cur) { (bs.find((b) => b.classList.contains('lead')) || bs[0])?.focus({ preventScroll: true }); audio.hover(); return true; }
  const c = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, [x, y] = c(cur); let best = null, bd = 1e9;
  for (const way of [1, -1]) if (!best) for (const b of bs) { if (b === cur) continue; const [bx, by] = c(b), dx = bx - x, dy = by - y, f = dx * D[0] + dy * D[1], s = Math.abs(dx * D[1]) + Math.abs(dy * D[0]); if (f * way < 6 || (D[0] && s > 30)) continue; const d = f + s * 1.6; if (d < bd) { bd = d; best = b; } }
  if (best) { best.focus({ preventScroll: true }); audio.hover(); } return true;
}
