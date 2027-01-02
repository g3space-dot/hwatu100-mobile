import { groupTitle } from '../data/relics.js?v=r351';
import { fullOpening } from '../openingOdds.js?v=r351';
import { arrivalLine, lossReason, ledgerCount } from '../seatReview.js?v=r351';
import { trialPair, trialNumber, ferryCandidates, heatStep, burning } from '../trials.js?v=r351';
import { bossCue } from '../bossCue.js?v=r351';
import { signature as spellStyle } from '../rites.js?v=r351';
import { setProgress, setFinish, setNeed, charmMoveCue } from '../lesson-sets.js?v=r351';
import { aimForPreview, bombFactor, sameBombPi, coveredBombCards, covered, publicTable } from './compare.js?v=r351';
import { chooseCoveredBomb } from '../ui/bomb.js?v=r351';
import { installTactics } from '../ui/tactics.js?v=r351';
import { showSouls, renderTalk } from '../ui/people.js?v=r351';
import { soul } from '../people.js?v=r351';
// 전투 화면 그리기 — 백귀 그리드, 부적 줄, 바닥, 손패, 점수판, 안내판
import { DG_FAINT, oddsTxt, pctTxt } from './odds.js?v=r351';
import { $, $$, el, fmt, walletText, mount, stage, meta, saveMeta, audio, vfx, game, busy, scale, spd, lrect, stageRect, toast, saveRun, art, missing, QA, isMobile, isReducedMotion, params, onSkinChanged, activeCardSkin, haptic } from '../core.js?v=r351';
import { onPlay } from './events.js?v=r351';
import { finishScore } from './overlays.js?v=r351';
import { syncGo } from './gut.js?v=r351';
import { CFG, SAFE, calcScore, cardPiValue, piCount, piPoints, botPickCard, gwangPoints } from '../engine.js?v=r351';
import { overkillInfo } from '../overkill.js?v=r351';
import { setLines, repeatExample, repeatHint, linkOf, linksWith, setWith, setSay } from '../ui/links.js?v=r351';
import * as REL from '../data/relics.js?v=r351';
import { MONTH_NAMES, CARDS, cardDef } from '../data/cards.js?v=r351';
import { portraitPath, ghostOf, BOSSES, BOSS_BY_ID } from '../data/ghosts.js?v=r351';
import { BONUS, BONUS_BY_ID, isSplitBonus, WHEN, DO, LEAD_RULE, CHAIN } from '../data/bonus.js?v=r351';
import { bonusCard } from '../ui/bonuscard.js?v=r351';
import { lendBadge } from '../ui/lend.js?v=r351';
import { talismanCard, talismanSlot, showTalismanTip, hideTalismanTip } from '../ui/talisman.js?v=r351';
import { noted, termify, termList, trimTerms } from '../ui/terms.js?v=r351';
const { TV, TALISMAN_BY_ID } = REL;

mount('#scr-battle', `
<header id="hud" class="frame">
  <div id="table-wager" role="status" aria-live="polite"></div>
  <div id="hud-left">할머니의 비밀 화투방: 100인 백귀야행 고스톱</div>
  <span id="hud-pact" hidden></span>
  <span id="hud-oracle" hidden></span>
  <span id="bak-warn" class="bak-warn tex" role="status" aria-live="polite" hidden></span>
  <div id="watch-seat" hidden></div>
  <span id="lotto-goal">광값은 스톱 수금에서 제외</span>
  <button type="button" id="btn-inspect" aria-pressed="false" title="고·스톱 결정 전 패 보기 (I)"><span>바닥과 손패 보기</span><strong>고·스톱으로 돌아가기</strong><span class="kb-only">　[I]</span> ›</button>
  <div id="jr-cause"></div><div id="jr-action-help"><span>짧게 누르면 다음 고비로</span><b>떼면 원래 속도</b></div>
  <button type="button" id="btn-memory" hidden><img alt=""><b></b><span></span><i>›</i></button>
  <span id="entry-seats" hidden></span>
  <div id="hud-right">
    <span class="hud-item" title="생존 백귀"><i class="ic ic-cards"></i><b id="hud-alive">100</b>/100</span>
    <span class="hud-item hi-rank"><i class="ic ic-medal"></i><span id="hud-rank-label">순위</span> <b id="hud-rank">1위</b></span>
    <span class="hud-item"><i class="ic ic-coin"></i><b id="hud-nyang">0</b>냥</span>
    <span class="hud-item hi-deck" title="남은 덱"><i class="ic ic-deck"></i><b id="hud-deck"></b>/<span id="hud-deck-total"></span></span>
    <button type="button" class="hud-btn hud-speed" id="btn-battle-speed" title="연출 속도 전환" aria-label="연출 속도 1×">1×</button>
    <button type="button" class="hud-btn" id="btn-battle-menu" title="설정" aria-label="설정">☰</button>
  </div>
</header>
<div id="grid-top" class="ghost-grid"></div>
<div id="grid-left" class="ghost-grid"></div>
<div id="grid-right" class="ghost-grid"></div>

<div id="table">
  <div id="deck"><div class="deck-stack"></div><div class="deck-peek" id="deck-peek" hidden></div></div>
  <div id="floor"></div>
</div>
<div id="fever-rim" aria-hidden="true"></div>

<div id="round-plate"></div>
<button type="button" id="covered-bomb" class="frame" hidden>가린 패 폭탄 <kbd>K</kbd></button>
<div id="talisman-bar"></div>
<button type="button" id="btn-tactics" class="frame" title="판세 보기 (I)" hidden><div><b></b><em>판세 보기 ›</em></div><span></span><small hidden></small></button>
<div id="granny-bubble" class="say"><img class="say-face" src="assets/granny/g1.png" alt=""><span id="granny-text"></span></div>
<div id="month-read"></div>
<div id="ghost-tip" class="tex" hidden></div>
<div id="info-tip" class="tex" hidden></div>
<div id="threat" class="frame"></div>

<div id="cap-row">
  <div class="cap-box frame" id="cap-gwang"><div class="cap-head">광 <b>0</b></div><div class="cap-cards"></div></div>
  <div class="cap-box frame" id="cap-yeol"><div class="cap-head">열끗 <b>0</b></div><div class="cap-cards"></div></div>
  <div class="cap-box frame" id="cap-tti"><div class="cap-head">띠 <b>0</b></div><div class="cap-cards"></div></div>
  <div class="cap-box frame" id="cap-pi"><div class="cap-head">피 <b>0</b></div><div class="cap-cards"></div></div>
</div>
<div id="bonus-pile" hidden><i class="bc-back"></i><i class="bc-back"></i><i class="bc-back"></i><b>0</b><span>보너스</span><em></em></div>
<div id="hand"></div>
<div id="drag-cancel" class="drag-cancel" hidden aria-hidden="true"><span>여기로 내려 취소</span></div>
<div id="context-toast" class="context-toast frame" role="status" aria-live="polite" hidden></div>
<div id="more-play" hidden>한 장 더!</div>
<div id="hint-tip" hidden></div>
<div id="score-plate">
  <div id="overkill-badge" hidden aria-live="polite"></div>
  <div id="skulls"><i class="sk"><u></u><u></u></i><i class="sk"><u></u><u></u></i><i class="sk"><u></u><u></u></i></div>
  <div id="storm-score"></div><div id="score-live"><span class="chip chip-pts"><span class="base-caption">기본</span><b id="score-base">0</b><i>점</i></span><em>×</em><span class="chip chip-mult"><b id="score-mult">1</b><i>배</i></span></div>
  <div id="score-text"><i class="ic ic-coin"></i><span id="score-label">판 점수</span> <b id="score-num">0</b>점<span id="score-go"></span></div>
  <div id="stop-why" hidden></div>
</div>
`, 'afterbegin');

// ───────────────────────── 카드 ─────────────────────────
/** 글자가 바뀌었을 때만 쓴다. 같은 글자를 다시 써도 화면 전체 배치를 다시 셈하기 때문이다 */
const txt = (node, s) => { s = String(s); if (node.textContent !== s) node.textContent = s; };
/** 화면에 나온 적이 있는 패. 바닥 배치가 묶인 뻑을 알아보는 데 쓴다 */
const cardOf = new Map();
/** 패 그림. 아직 없는 요괴패 그림은 폭탄패(저주패는 뒷면)로 대신한다 */
export function cardImg(c) { return art(c.img || (cardDef(c.id) || {}).img, c.curse || c.id === 'sp_curse' ? 'assets/cards/back.png' : 'assets/cards/sp_bomb.png'); }
/** 보너스패: 달이 없고 아무 패와도 짝이 아닌 피 */
export const isBonus = (c) => !!c && (!!c.bonus || (!c.month && c.type === 'pi' && !c.wild && !c.curse && !c.bomb));
/** 내 보너스패의 바탕. 앞면은 가게·도감과 같은 부품(bonusCard)이 그 위에 그린다 */
const bonusFace = (b) => (missing.has(b.img) ? '' : `url('${b.img}'), `) + `url('${art('assets/cards/back.png')}')`;
/** 손에서 겹쳐도 읽히는 보너스패의 효과 한마디. 두 글자 폭을 넘지 않는다 */
const WORD = { auto: '자동', toss: '자동', draw: '뽑기', seek: '찾기', flip: '뒤집', until: '뒤집', flipDraw: '뒤집', gather: '모음', card: '화투', steal: '강탈', strip: '뜯기', back: '회수', twin: '두번', ear: '이음', split: '폭탄', nextPi: (d) => `피×${d.x}`, plus: (d) => `+${d.n}배`, chainPlus: (d) => `+${d.n}배`, x: (d) => `×${d.x}`, nyang: '냥', calm: '재움' };
/** 그 패가 하는 일 모두: 늘 하는 것과 조건이 맞을 때 하는 것 */
const actsOf = (b) => [...(b.base || []), ...b.do];
const bonusWord = (b) => { const d = actsOf(b)[0], w = d && WORD[d.act]; return !d ? `피 ${b.pi}` : typeof w === 'function' ? w(d) : w || DO[d.act].name; };
export function makeCard(c, cls = '') {
  const e = el('div', 'card ' + cls); e.dataset.uid = c.uid; e._face = c.id; e._skin = activeCardSkin(); cardOf.set(+c.uid, c);
  if (c.faceless) { e.classList.add('faceless'); e.style.backgroundImage = `url('${art('assets/cards/back.png')}')`; e.appendChild(el('i', 'blank')); return e; }
  const mine = BONUS_BY_ID[c.id]; e.style.backgroundImage = mine ? bonusFace(mine) : `url('${cardImg(c)}')`; if (mine) e.classList.add('mybonus');
  if (c.hidden) e.classList.add('back');
  if (c.own && isBonus(c)) e.classList.add('own');
  if (c.ppuk) e.classList.add('ppuk');
  if (c.month && !c.hidden && (c.month === 2 || c.month === 3)) e.dataset.bloom = MONTH_NAMES[c.month];
  if (c.month) { const m = el('span', c.month === 4 || c.month === 12 ? 'mon' : 'mon mon-x', String(c.month)); m.appendChild(el('u', '', '월')); e.appendChild(m); } /* 손패가 많으면 '월'을 감추고 수만 크게 보인다 */ // 흑싸리와 비는 둘 다 늘어진 잎이라 띠가 똑같아 보인다. 나머지 달(mon-x)은 설정 meta.settings.monthTags 가 false 일 때만 숨는다
  if (mine) { e.append(bonusCard(c.id, { size: 74 }), el('span', 'bname' + (mine.name.replace('할머니의 ', '').length > 5 ? ' long' : ''), mine.name.replace('할머니의 ', '')), el('span', 'bdo', bonusWord(mine))); return e; }
  if (c.curse) e.appendChild(el('span', 'ssang' + (c.blank ? ' only-flip' : ''), c.blank ? '헛패' : '저주패')); // 폭탄으로 먼저 나간 몫의 헛패(blank)는 벌이 아니다
  else if (c.wild || isBonus(c)) e.appendChild(el('span', 'ssang', c.wildGwang ? '만능 광' : c.type === 'gwang' ? '자석 광' : `피 ${c.piValue}`));
  else if (c.inscribed || c.piValue >= 2) e.appendChild(el('span', 'ssang', '쌍피'));
  else if(c.month && !c.hidden && c.type){
    const ribbon=({hong:'홍단',cho:'초단',cheong:'청단',bi:'비띠'})[c.ribbon||cardDef(c.id)?.ribbon];
    const note=el('span','suit-note',({gwang:'광',yeol:'열끗',tti:ribbon||'띠',pi:'피'})[c.type]||'');
    if(c.type==='tti')note.classList.add('ribbon',c.month===12?'rain':ribbon==='청단'?'blue':'red');
    e.appendChild(note);
  }
  return e;
}

// ───────────────────────── 백귀 99칸 ─────────────────────────
/** 백귀 칸 99개. 번호 = game.ghosts 순서 */
export const gEls = [];
/** 연출이 끝나기 전까지 도장을 미뤄 둘 백귀 번호 */
export let pendingOut = new Set(); export function setPendingOut(s) { pendingOut = s; }
/** 돌아오는 연출이 끝나기 전까지 쓰러진 모습으로 둘 백귀 번호. 엔진에서는 이미 살아 있다. 연출이 다 끝나면(busy 가 풀리면) 남은 것은 저절로 되살아난다 */
export let pendingBack = new Set(); export function setPendingBack(ids = []) { pendingBack = new Set(ids); if (gEls.length) updateGhosts(); }
export function ghostImg(g) {
  if(g.bossId) {
    const fallback='assets/ghosts/boss_eoduksini.png';
    const portrait=g.portrait||BOSS_BY_ID[g.bossId]?.portrait;
    return portrait?art(portrait,fallback):fallback;
  }
  return ghostOf(g)?art(ghostOf(g).img,ghostOf(g).old):portraitPath(g.portraitIdx);
}
/** 몸이 온통 검은 초상(어둠 요괴 셋과 어둑시니). 작은 칸에서 묻히므로 바탕과 눈빛을 밝힌다 */
const DARK = new Set([9, 25, 41]); const isDark = (g) => (g.bossId ? g.bossId === 'eoduksini' : ghostOf(g) ? g.face === 9 : DARK.has((g.portraitIdx % 48) + 1));
export function buildGhostGrid() {
  const top = $('#grid-top'), left = $('#grid-left'), right = $('#grid-right');
  const fTop = document.createDocumentFragment(), fLeft = document.createDocumentFragment(), fRight = document.createDocumentFragment();
  top.innerHTML = left.innerHTML = right.innerHTML = ''; gEls.length = 0;
  game.ghosts.forEach((g, i) => {
    const c = el('div', 'gcell' + (g.bossId ? ' boss' : '') + (isDark(g) ? ' shade' : '')); c.dataset.i = i; c.dataset.seat = i + 1;
    c.setAttribute('aria-label', `${i+1}번 자리 · ${g.name}`);
    const im = el('img'); im.decoding = 'async'; im.src = ghostImg(g); im.alt = ''; im.loading = 'eager'; c.appendChild(im);
    c.append(el('span', 'gbar'), el('span', 'gseat', String(i + 1)), el('b', 'g-stop', '임박'), el('i', 'g-debt'), el('b', 'g-go')); 
    (i < 27 ? fTop : i < 63 ? fLeft : fRight).appendChild(c); gEls.push(c);
  });
  top.appendChild(fTop); left.appendChild(fLeft); right.appendChild(fRight);
}
export const STATE_KO = { ko: '저희끼리 치다 털렸다', talrak: '돈이 모자라 밀려났다', pasan: '내게 털려 파산했다', dead: '이번 판에서 쓰러졌다' };
const stopNeed = (g) => (game.ghostNeed ? game.ghostNeed(g) : CFG.ghostStopScore + (game.has('moonjar') ? 2 : 0));
/** 지금 몇 점으로 스톱하면 이 백귀가 파산하는가. 셈은 엔진의 것이다. 모르면 0 */
function killPts(g) {
  if (!game._killed || !game._flags || !game.pan || game.pan.phase === 'ended') return 0; const f = game._flags(1), dies = (n) => game._killed({ ...f, total: n }, g); let hi = 1; while (hi < 1e15 && !dies(hi)) hi *= 2; if (hi >= 1e15) return 0;
  let lo = Math.floor(hi / 2) + 1; if (hi === 1) return 1; while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (dies(m)) hi = m; else lo = m + 1; } return hi;
}
/** 첫 런에는 빚쟁이를 처음 올려 보거나 처음 파산시킬 때 배운다. 그 전에는 칸의 빚문서도, 시작할 때의 알림도 없다 (연출의 _showDebt 도 이것을 본다) */
export const debtKnown = () => !!meta.stats.runs || !!meta.seen.debtor;
function learnDebt() { if (debtKnown()) return false; meta.seen.debtor = 1; saveMeta(); game.ghosts.forEach((g, i) => gEls[i]?.classList.toggle('debtor', !!g.debtor && g.state === 'alive')); return true; }
// ── 위험한 백귀 ── 엔진의 dangers() 가 고른다. level 2 는 다음 차례에 날 수 있는 놈(붉은 테두리), 1 은 두 차례 안(주황 테두리). 그 이름이 없는 엔진이면 아무것도 달라지지 않는다
const dg = { key: '', fn: null, l: [], go: null, ask: '' };
/** 백귀 아흔아홉이 모두 날 수 있어서, 고를 물을 때 엔진은 '만에 하나'까지 아흔 명을 다 적는다. 다 켜면 아무 말도 아니게 되므로 문턱을 둔다: 붉은 것은 다음 차례 2% 부터,
 *  주황은 다음 차례 0.5% 를 넘거나 두 차례 안 5% 부터. 40런에서 먼저 난 207번 가운데 201번은 난 놈이 그 전에 켜져 있었다. 거른 놈도 쪽지의 확률은 남는다 (level 0) */
const DG_NOW = 0.02, DG_SOON = 0.05, DG_FEW = 4; /* 주황 테두리는 가장 급한 넷까지. 문턱을 넘은 나머지는 옅은 선(dw)으로 남는다. 문턱 아래(다음 차례 0.5% 이하이고 두 차례 안 5% 미만)는 표시가 없다 */
/** 차례를 세울 때의 다음 차례 확률. 아주 드문 놈(rare)의 작은 몫이 진짜 위험을 앞지르지 않게 0으로 친다 */
const now1 = (d) => (!d || d.rare ? 0 : d.p1 || 0);
const sift = (l) => (l || []).filter((d) => game.ghosts[d.i]?.state === 'alive').map((d) => ({ ...d, level: d.p1 == null ? d.level : d.p1 >= DG_NOW ? 2 : d.p1 > DG_FAINT || d.p2 >= DG_SOON ? 1 : 0 })).sort((a, b) => b.level - a.level || now1(b) - now1(a) || (b.p2 || 0) - (a.p2 || 0));
/** 지금 판을 다 셈했는가. 셈하는 동안에는 앞 차례의 확률을 적지 않는다 */
const dgFresh = () => !game.dangers || (dg.fn === game.dangers && dg.key === dangerKey());
/** 한 번 셈하는 데 50~100ms 라 패를 낼 차례의 셈은 따로 도는 일꾼이 한다. 일꾼을 못 쓰는 곳에서는 손이 빌 때 여기서 한다 */
let dgW; function dangerWorker() {
  if (dgW !== undefined) return dgW; try { dgW = new Worker(new URL('./danger-worker.js?v=r351', import.meta.url), { type: 'module' }); } catch { return (dgW = null); }
  dgW.onmessage = ({ data: d }) => {
    if (d.pick) { gotIf(d); return; }
    if (d.run === true && d.bad) { if (d.key === riskAsk) riskAsk = ''; try { dgW?.terminate(); } catch {} dgW = null; iff.sent = iff.next = null; if (dg.ask) askDanger(dg.ask); return; }
    if (d.run) { gotRisk(d.key, d.run); return; }
    if (d.key !== dg.ask) return;
    if (d.bad) { try { dgW?.terminate(); } catch {} dgW = null; iff.sent = iff.next = null; askDanger(d.key); } else gotDanger(d.key, d.l);
  };
  dgW.onerror = () => { try { dgW?.terminate(); } catch {} dgW = null; iff.sent = iff.next = null; riskAsk = ''; if (dg.ask) askDanger(dg.ask); }; return dgW;
}
// ── 고른 패를 내면 앞선 백귀의 확률이 어떻게 되나 ── 엔진의 dangersIf() 를 일꾼이 셈한다. 추천 패를 냈을 때와의 견줌이고, 믿을 만한 차이(sure)만 앞선 셋의 칸에 적는다. 없으면 아무것도 바뀌지 않는다
const iff = { base: '', memo: new Map(), want: '', sent: null, next: null, t: 0 };
function askIf(uid, take) {
  clearTimeout(iff.t); iff.next = null; if (uid == null || !meta.settings.hint || busy || !game?.dangersIf || game.yeomraP2 || game.trueYeomraP2 || game.pan?.phase !== 'play') { iff.want = ''; paintIf(); return; }
  const base = dangerKey() + '|' + game.talismans.map((t) => t.id + (t.asleep ? '-' : '')).join(); if (base !== iff.base) { iff.base = base; iff.memo.clear(); }
  const key = base + '|' + uid + '|' + (take ?? ''); iff.want = key; paintIf(); if (iff.memo.has(key) || iff.sent === key) return;
  iff.t = setTimeout(() => { if (iff.want !== key || busy) return; if (!game?.pan || game.yeomraP2 || game.trueYeomraP2 || game.pan.phase !== 'play' || !game.pan.hand.some(c => c.uid === uid)) return; iff.next = { key, pick: { uid, take: take ?? undefined } }; sendIf(); }, 90); // 훑고 지나가는 패는 묻지 않는다
}
/** 일꾼에게는 한 번에 하나만 맡기고, 기다리는 것은 마지막 하나만 남긴다 */
const riskCfg = () => ({ riskN: CFG.riskN, riskDeep: CFG.riskDeep, riskWatch: CFG.riskWatch });
function sendIf() {
  if (!game || game.yeomraP2 || game.trueYeomraP2 || game.pan?.phase !== 'play' || $('#scr-battle').hidden) { iff.next = null; return; }
  const q = iff.next, w = q && !iff.sent && !Object.hasOwn(game, 'dangers') && dangerWorker(); if (!w) return; iff.next = null; iff.sent = q.key; w.postMessage({ ...q, json: riskText(game), cfg: riskCfg() }); }
function gotIf(d) { if (iff.sent === d.key) iff.sent = null; if (d.key.startsWith(iff.base + '|') && !d.bad) iff.memo.set(d.key, d.l); if (d.key === iff.want) paintIf(); sendIf(); }
function paintIf() {
  const box = $('#threat'), l = (iff.want && !busy && iff.memo.get(iff.want)) || [], cells = $$('.rv', box).filter((c) => !c.classList.contains('off')), of = (k) => cells.map((c) => [c, l.find((d) => d.i === +c.dataset.i && d['sure' + k])]).filter((x) => x[1]); let k = 1, hit = of(1); if (!hit.length) { k = 2; hit = of(2); }
  const key = hit.length ? iff.want + k : ''; if ((box._if || '') === key && (!key || $('.if-head', box))) return; box._if = key; for (const n of $$('.rv-if, .if-head', box)) n.remove(); for (const c of $$('.rv.cmp', box)) c.classList.remove('cmp'); if (!key) return;
  for (const [c, d] of hit) { const p = d['p' + k], was = d['was' + k]; c.classList.add('cmp'); c.appendChild(el('div', 'rv-if ' + (p < was ? 'good' : 'bad'), `<b>${oddsTxt(p, d.rare)}</b><small>추천 패 ${oddsTxt(was, dangerOf(d.i)?.rare)}</small>`)); }
  box.appendChild(el('div', 'if-head', `이 패를 내면 ${k === 2 ? '두 차례 안에 ' : ''}먼저 날 확률`));
}
function gotDanger(key, l) { if (key !== dg.ask || key !== dangerKey()) return; dg.ask = ''; dg.key = key; dg.fn = game.dangers; dg.l = sift(l); dg.go = null; paintDanger(); const t = $('#ghost-tip'); if (!t.hidden && tipG != null) showGhostTip(tipG, tipN); }
function askDanger(key) {
  if (!game || game.yeomraP2 || game.trueYeomraP2) { dg.ask = ''; dg.key = key; dg.fn = game?.dangers; dg.l = []; dg.go = null; return; }
  dg.ask = key; const w = Object.hasOwn(game, 'dangers') ? null : dangerWorker();
  if (w) w.postMessage({ key, json: riskText(game), cfg: riskCfg() });
  else setTimeout(() => { if (key === dg.ask && key === dangerKey()) gotDanger(key, game.dangers()); }, 60);
}
/** 고 물음 창의 셈은 0.3초가 넘는다. 패를 낸 연출이 도는 동안 일꾼이 미리 해 두고, 창이 뜰 때 엔진이 그것을 읽는다. 판이 조금이라도 다르면 쓰지 않는다 */
let riskAsk = '', riskGame = null;
/** 판을 글로. 연출이 도중에 적는 명장면 기록(stats.hot)과 recentHands는 확률과 상관없으니 뺀다. 넣어 두면 셈을 다시 하느라 창이 뜰 때 멈춘다 */
function riskText(g) { const t = g.stats, hot = t && t.hot, rh = g.recentHands; if (!hot && rh === undefined) return g.serialize(); if (t) t.hot = undefined; g.recentHands = undefined; try { return g.serialize(); } finally { if (t) t.hot = hot; g.recentHands = rh; } }
function warmRisk() { const w = game && !game.yeomraP2 && !game.trueYeomraP2 && game._riskNow && game.pan && game.pan.phase === 'gostop' && !Object.hasOwn(game, 'dangers') && dangerWorker(); if (!w) return; const json = riskText(game); if (json === riskAsk && riskGame === game) return; riskAsk = json; riskGame = game; /* 저장한 판을 다시 열면 글은 같아도 새 판이다 */ w.postMessage({ key: json, json, run: true, cfg: riskCfg() }); }
function gotRisk(key, run) {
  if (key !== riskAsk || game !== riskGame || !game || !game.pan || game.pan.phase !== 'gostop') return; const g = game, now = Object.getPrototypeOf(g)._riskNow;
  Object.defineProperty(g, '_riskNow', { configurable: true, writable: true, enumerable: false, value() { return this === g && g.pan && g.pan.phase === 'gostop' && riskText(g) === key ? run : now.call(this); } });
}
/** 차례가 같으면 셈도 같다. */
let dangerPan=null,dangerEpoch=0;
function dangerKey() {
  const pan=game?.pan;
  // 같은 번호·같은 패라도 이어하기로 불러온 판의 백귀 장부는 다를 수 있다.
  if(pan!==dangerPan){
    dangerPan=pan;dangerEpoch++;
    dg.key=dg.ask='';dg.l=[];dg.go=null;
    clearTimeout(iff.t);iff.memo.clear();iff.base=iff.want='';iff.sent=iff.next=null;
  }
  return pan?[dangerEpoch,game.seed,game.loop,game.handNo,game.round,game.overtime,pan.turn,pan.go,pan.phase,pan.hand.map(c=>c.uid),pan.floor.map(c=>c.uid)].join():'';
}
/** 지금 아는 위험. 아직 셈하는 중이면 바로 앞의 것을 그대로 준다 */
function readDanger() {
  const pan = game && game.pan; if (!pan || !game.dangers || pan.phase === 'ended') { dg.key = dg.ask = ''; dg.l = []; dg.go = null; return dg.l; }
  const key = dangerKey(); if (key === dg.key && dg.fn === game.dangers) return dg.l; if (dg.l.length) dg.l = sift(dg.l);
  if (pan.phase !== 'gostop') { if (key !== dg.ask) { if (!pan.turn) { dg.l = []; } dg.go = null; askDanger(key); } return dg.l; }
  if ($('#ov-gostop').hidden) { warmRisk(); return dg.l; } // 물음 창이 뜰 때 창과 함께 읽는다. 그 전의 연출 도중에 셈하면 그림이 멈춘다
  dg.ask = ''; dg.key = key; dg.fn = game.dangers; dg.l = sift(game.dangers()); dg.go = game.goPreview ? game.goPreview()?.rivals || null : null; return dg.l; // 고를 물을 때의 확률은 물음 창이 적는 값과 같은 데서 온다
}
const dangerOf = (i) => dg.l.find((d) => d.i === i) || null;
/** 테두리를 다시 칠한다. 연출이 도는 동안에는 엔진이 앞서 가 있으므로 기다린다. 고를 물을 때는 곧바로 */
export function paintDanger() {
  const pan = game && game.pan, box = $('#scr-battle'); box.classList.toggle('dg', !!(game && game.dangers)); if (busy && pan && pan.phase === 'play') return; const l = readDanger(); if (l !== dg.was) { dg.was = l; if (pan && pan.phase !== 'ended') renderThreat(); }
  const soon = new Set(l.filter((d) => d.level === 1).slice(0, DG_FEW).map((d) => d.i));
  gEls.forEach((c, i) => { const d = c.classList.contains('out') ? null : dangerOf(i), o = !!d && d.level === 1; c.classList.toggle('d2', !!d && d.level >= 2); c.classList.toggle('d1', o && soon.has(i)); c.classList.toggle('dw', o && !soon.has(i)); c.classList.toggle('d0', !!d && d.level > 0 && d === l[0]); }); liftOne(); markWants(); paintTactics(); // d0 하나만 뛴다: 여럿이 켜져도 가장 급한 놈이 먼저 보인다

  const first=l[0] && gEls[l[0].i];
  if (first && l[0].level >= 2 && !busy && pan.phase === 'play' && !meta.seen.danger) { clearTimeout(dg.t); dg.t = setTimeout(firstDanger, 1100); }
}
export const dangerText=i=>'붉은 테두리는 다음 차례 스톱 경고다. 느낌표가 붙은 '+(i+1)+'번이 가장 급하다';
export function warnStop(i,ms=4200) {
  toast(dangerText(i),ms);
  // 다음 알림이 textContent를 교체하면 경계 표식도 함께 사라진다.
  $('#toast').replaceChildren(el('span','danger-guide',dangerText(i)));
}
/** 처음 한 번만: 다른 알림이 걷힌 뒤에 뜻을 말한다 */
function firstDanger() {
  if (!game || !game.pan || game.pan.phase !== 'play' || busy || meta.seen.danger || !dg.l[0] || dg.l[0].level < 2 || $('#scr-battle').hidden || $('dialog[open]') || !$('#tut').hidden || !$('#toast').hidden) return; { meta.seen.danger = 1; saveMeta(); warnStop(dg.l[0].i); }
}

/** 기다리는 패가 지금 어디 있는가. 엔진이 알려 주지 않는 놈은 같은 뜻으로 여기서 찾는다 */
const WHERE = { hand: '내 손', floor: '바닥', mine: '내 더미', out: '안 나옴' };
function needsOf(g, d) {
  if (d && d.needs) return d.needs; const p = g.plan, pan = game.pan; if (!p) return []; const pi = p.kind === 'pi';
  return p.want.map((id) => { const month = cardDef(id).month, is = (c) => !c.hidden && !c.faceless && (pi ? c.type === 'pi' && c.month === month : c.id === id); return { id, month, where: pan.hand.some(is) ? 'hand' : pan.floor.some(is) ? 'floor' : !pi && Object.values(pan.cap).flat().some(is) ? 'mine' : 'out' }; });
}
/** 먼저 날 확률 [다음 차례, 두 차례 안]. 날 길이 없거나 아직 셈하는 중이면 null */
function firstOdds(g, d, fresh = dgFresh()) {
  if (!fresh) return null; const r = game.pan.phase === 'gostop' && dg.go && dg.go.find((x) => x.i === g.i); if (r) return [r.now || 0, Math.max(r.now || 0, r.next || 0), !!r.rare]; return d ? [d.p1 || 0, Math.max(d.p1 || 0, d.p2 || 0), !!d.rare] : null;
}
/** 무엇을 먹으면 나는가. 엔진의 점수 셈에 그 패를 얹어 본다. n 은 몇 장이면 되는지(1 이나 2), l 은 그 패들, pi 는 피만으로 날 때의 장수. 이미 날 점수면 n 0, 두 장으로도 멀면 null */
function winCards(g) {
  if (!game._own || !game._ghostScore) return null; const need = stopNeed(g), per = game.pan.per; if (g.score >= need) return { n: 0, l: [], pi: 0 };
  const eat = (x, c) => { const y = { ...x }; if (c.type === 'pi') { y.cp = (y.cp || 0) + c.piValue; y.pi += c.piValue * per; } else game._own(y, c.id); return y; }, ok = (x) => game._ghostScore(x) >= need, all = CARDS.filter((c) => c.id && !game.banished.includes(c.month)), big = all.filter((c) => c.type !== 'pi');
  let pi = 0; for (let k = 1; k <= 6 && !pi; k++) if (ok({ ...g, cp: (g.cp || 0) + k, pi: g.pi + k * per })) pi = k;
  const one = big.filter((c) => ok(eat(g, c))); if (one.length || (pi && pi < 3)) return { n: 1, l: one.map((c) => c.id), pi: pi < 3 ? pi : 0 };
  const hit = new Map(); for (const c of big) { const x = eat(g, c); for (const e of big) if (e.id !== c.id && ok(eat(x, e))) hit.set(c.id, (hit.get(c.id) || 0) + 1); }
  return hit.size || pi ? { n: 2, l: [...hit].sort((p, q) => q[1] - p[1]).map((x) => x[0]), pi } : null;
}
/** 그 패가 지금 어디 있는가 */
const whereIs = (id) => { const pan = game.pan, is = (c) => c.id === id && !c.hidden && !c.faceless; return pan.floor.some(is) ? 'floor' : pan.hand.some(is) ? 'hand' : Object.values(pan.cap).flat().some(is) ? 'mine' : 'out'; };
const NEAR = ['floor', 'out', 'hand', 'mine'];
/** 살아 있는 백귀의 쪽지: 점수와 확률은 큰 수로, 먹은 패와 나는 패는 그림으로. 초상에 올려도 오른쪽 아래 칸에 올려도 이것 하나다 */
function capturedRow(g) {
  const guk=game._gukOf(g), pi=game.ghostPi(g)+guk*2;
  const info=[['족보 피',pi],['띠',g.ct||0],['열끗',Math.max(0,(g.cy||0)-guk)],['광',g.cg||0]];
  return '<div class="gt-breakdown" aria-label="족보에 쓰는 패">'+info.map(([k,v])=>`<span>${k} <b>${v}</b></span>`).join('')+'</div>'+
    (guk?`<div class="gt-convert">국진 ${guk}장을 쌍피로 계산</div>`:'');
}
function frontTip(g, d) {
  const need = stopNeed(g), left = stopLeft(g), o = firstOdds(g, d), wait = !dgFresh(), pan = game.pan, fig = (v, w, c = '') => `<span class="${c}"><b>${v}</b>${w}</span>`, kp = killPts(g), note = [], go = g.go || 0, who = [game.ghostRank && game.ghostRank(g).name, game.ghostTemper && !g.bossId && game.ghostTemper(g).name].filter(Boolean).join(' · ');
  if (game.guardBy() === 'pangwan') note.push('최판관 · 이번 판 끝까지 백귀 스톱 차단');
  else if (game.town && go) {
    const last=game._lastGo();
    note.push(last?.i===g.i ? '마지막 고 · 다른 사람이 나면 이 백귀의 고박' : '뒤에 다른 고가 나와 고박이 풀렸다');
  } else if (go) note.push(`먼저 나면 내가 ${game.ghostGoX ? game.ghostGoX(g) : 1}배로 문다`, `내가 먼저 나면 고박 ${CFG.goBakX || 1}배로 받는다`); if (g.stun > 0) note.push(`족보가 깨져 ${g.stun}차례 쉰다`);
  if (g.debtor) { learnDebt(); note.push('빚쟁이: 조금만 따도 쓰러진다'); }  if ((g.hurt || 0) >= (CFG.halfDead || 1)) note.push('지난 수금에 지갑의 반 넘게 털렸다');
  const T = { gwang: 0, yeol: 1, tti: 2 }, took = (g.took || []).map((id) => cardDef(id)).sort((a, b) => T[a.type] - T[b.type] || a.month - b.month), pi = game.ghostPi ? game.ghostPi(g) : 0, room = pi ? 196 : 236, step = took.length > 1 ? Math.min(27, (room - 26) / (took.length - 1)) : 0;
  const pile = took.map((c, k) => `<i style="left:${Math.round(k * step)}px;background-image:url('${art(c.img)}')"></i>`).join('') + (pi ? `<i class="gk-pi" style="left:${took.length ? Math.round((took.length - 1) * step) + 32 : 0}px;background-image:url('${art(cardDef('c01_3').img)}')"><b>${pi}</b></i>` : ''), lines = game.ghostLines ? game.ghostLines(g) : [];
  const w = winCards(g), cards = w ? w.l.map((id) => ({ id, m: cardDef(id).month, w: whereIs(id) })).sort((a, b) => (w.n === 1 ? NEAR.indexOf(a.w) - NEAR.indexOf(b.w) : 0)).slice(0, w.pi ? 4 : 5).map((c) => `<i class="w-${c.w}" style="background-image:url('${art(cardDef(c.id).img)}')"><u>${c.m}월</u><s>${WHERE[c.w]}</s></i>`).join('') + (w.pi ? `<i class="w-pi" style="background-image:url('${art(cardDef('c01_3').img)}')"><s>피 ${w.pi}장</s></i>` : '') : '';
  return `<img src="${ghostImg(g)}" alt=""><div><strong>${g.i+1}번 · ${g.name}</strong>${go ? `<em class="gt-go">${go}고</em>` : ''}${g.bossId ? '<em>보스</em>' : ''}${dokOn() && !(g.stun>0) ? '<em>내 독박</em>' : ''}${who ? `<small class="gt-who">${who}</small>` : ''}<div class="gt-fig">${fig(`${g.score}<q>/${need}점</q>`, left ? `${left}점 남음` : '날 수 있다', left <= 1 ? 'bad' : '')}${wait ? fig('···', '셈하는 중') : ''}${o && (o[0] > 0 || o[2]) ? fig(oddsTxt(o[0], o[2]), '다음 차례', o[0] >= DG_NOW ? 'bad' : '') : ''}${o && o[1] > o[0] && !(o[2] && o[1] < 0.01) ? fig(oddsTxt(o[1], o[2]), '두 차례 안') : ''}</div></div>`
    + capturedRow(g) + `<div class="gt-took">${pile || '<span>아직 먹은 패가 없다</span>'}</div>${lines.length ? `<div class="gt-lines">${lines.map((x) => `<span>${x.name} <b>${x.pts}점</b></span>`).join('')}</div>` : ''}`
    + (cards ? `<div class="gt-plan"><b>${!w.l.length ? `피 ${w.pi}장이면 난다` : w.n === 1 ? (w.l.length + !!w.pi > 1 ? '하나만 먹으면 난다' : '이걸 먹으면 난다') : w.pi ? `두 장 조합 후보 · 또는 피 ${w.pi}장` : '두 장 조합에 쓰이는 패'}</b></div><div class="gt-cards">${cards}</div>` : '')
    + `<div class="gt-foot">${note.slice(0, 3).map((x) => `<span class="gt-out">${x}</span>`).join('')}${ghostOf(g) && !(d && d.level) && !go ? `<span class="gt-line">“${ghostOf(g).line}”</span>` : ''}<span>판돈 <b>${fmt(Math.floor(g.nyang))}냥</b> · 강탈용 피 <b>${g.pi}장</b>${g.pi < game.pibakThr() ? ' <em>피박</em>' : ''}${g.gwang === 0 ? ' <em>광박</em>' : ''}</span>${kp ? `<span>내가 <b>${fmt(kp)}점</b>으로 스톱하면 이놈이 파산</span>` : ''}</div>`;
}
let tipG = null, tipN = null;
export function showGhostTip(i, node = null) {
  if(tipNow?.node?.closest?.('#floor'))info(null);
  if(pointedSeat)signalTarget();
  tipG = i; tipN = node;
  const tip = $('#ghost-tip'); const g = game && game.ghosts[i]; const c = gEls[i]; for (const e of $$('.gcell.look')) e.classList.remove('look');
  if (!g || !c) { tip.hidden = true; return; }
  const need = stopNeed(g), pan = game.pan; const thr = pan ? game.pibakThr() : 7, live = g.state === 'alive' && !pendingBack.has(i), d = live ? dangerOf(i) : null, front = live && pan && pan.phase !== 'ended' && !!game.ghostLines;
  tip.classList.remove('gt-wide');
  tip.classList.toggle('front', !!front);
  if (front) { tip.innerHTML = frontTip(g, d); tip.hidden = false; c.classList.add('look'); placeTip(tip, node || c, !node); return; }
  const say = [], kp = g.state === 'alive' ? killPts(g) : 0;
  if (g.state === 'alive' && pan) {
    if (g.debtor) { say.push('빚쟁이: 조금만 따도 쓰러진다'); learnDebt(); } if ((g.hurt || 0) >= (CFG.halfDead || 1)) say.push('지난 수금에 지갑의 반 넘게 털렸다');
  }
  const cause=g.state==='dead'?lossReason(game.pan?.trace,g.i):'';
  const body = !live ? `<span class="gt-out">${['ko', 'talrak', 'dead'].includes(g.state) ? '탈락 · ' : ''}${cause ? cause+' 효과' : STATE_KO[g.state] || STATE_KO.pasan}</span>`
    : `<span>판돈 <b>${fmt(Math.floor(g.nyang))}냥</b></span><span>강탈용 피 <b>${g.pi}장</b>${pan && g.pi < thr ? ' <em>피박</em>' : ''}${g.gwang === 0 ? ' <em>광박</em>' : ''}</span><span>점수 <b>${g.score}</b> / 스톱 ${need}점</span>${kp ? `<span><b>${fmt(kp)}점</b>으로 스톱하면 이놈이 파산</span>` : ''}${say.map((s) => `<span class="gt-out">${s}</span>`).join('')}`;
  tip.innerHTML = `<img src="${ghostImg(g)}" alt=""><div><strong>${g.i+1}번 · ${g.name}</strong>${g.bossId ? '<em>보스</em>' : ''}${ghostOf(g) ? `<span class="gt-line">“${ghostOf(g).line}”</span>` : ''}${noted(body)}</div>`;
  if(live && pan) tip.lastElementChild.insertAdjacentHTML('beforeend',capturedRow(g));
  tip.hidden = false; trimTerms(tip, () => tip.offsetHeight > 260); placeTip(tip, c);
}
new MutationObserver(() => { if (tipG != null && !$('#ghost-tip').hidden) placeTip($('#ghost-tip'), tipN || gEls[tipG], !tipN); }).observe($('#ov-gostop'), { attributes: true, attributeFilter: ['hidden'] }); // 떠 있던 쪽지도 창이 열리면 비킨다
function hideGhostTip() { tipG = null; $('#ghost-tip').hidden = true; vAt = -1; for (const e of $$('.gcell.look')) e.classList.remove('look'); }
/** 자판(V): 위험한 백귀를 급한 순서로 여섯까지 하나씩 본다. 없으면 점수가 높은 셋. 끝까지 보면 닫힌다 */
let vAt = -1;
export function nextDanger() {
  const l = [...new Set([...readDanger().filter((d) => d.level > 0).slice(0, 6).map((d) => d.i), ...frontThree().map((g) => g.i)])]; const k = $('#ghost-tip').hidden ? 0 : vAt + 1; if (!l.length || k >= l.length) { hideGhostTip(); return; } showGhostTip(l[k]); vAt = k; audio.hover();
}
window.addEventListener('keydown', (ev) => { if (vAt >= 0 && ev.code !== 'KeyV') hideGhostTip(); }, true);
/** 쪽지를 칸 옆에 붙인다. 무대 밖으로 나가지 않는다 */
// 포인터가 한 프레임 사이 여러 장을 지나도 화면에 남은 마지막 쪽지만 측정한다.
const tipLayouts = new WeakMap();
function afterTipLayout(tip, place) {
  if (typeof ResizeObserver !== 'function') { place(); return; }
  tipLayouts.get(tip)?.disconnect();
  const observer = new ResizeObserver(() => {
    observer.disconnect();
    if (tipLayouts.get(tip) !== observer) return;
    tipLayouts.delete(tip);
    if (!tip.hidden && tip.isConnected) place();
  });
  tipLayouts.set(tip,observer);
  observer.observe(tip);
}
function placeTip(tip, node, side = true) {
  afterTipLayout(tip, () => {
    if (node?.isConnected === false) { tip.hidden = true; return; }
    positionTip(tip,node,side);
  });
}
function positionTip(tip, node, side) {
  if (tip.id==='ghost-tip' && tip.classList.contains('front') && game?.pan?.phase==='play' && $('#ov-gostop').hidden) {
    // 바닥과 다른 백귀는 그대로 보이도록 모은 패와 판돈을 한 줄짜리 인물판에 묶는다.
    const wide=!tip.querySelector('.gt-cards,.gt-plan,.gt-convert,.gt-lines');
    tip.classList.toggle('gt-wide',wide);
    if(wide && tip.offsetHeight<=118 && tip.scrollWidth<=tip.clientWidth+1){
      tip.style.left='198px';tip.style.top='97px';return;
    }
    tip.classList.remove('gt-wide');
  }
  const r = lrect(node), w = tip.offsetWidth, h = tip.offsetHeight;
  const x = side ? (r.cx < 640 ? r.x + r.w + 6 : r.x - w - 6) : r.cx - w / 2; const y = side ? (r.y < 98 ? r.y + r.h + 6 : r.y - 10) : (r.y > 360 ? r.y - h - 8 : r.y + r.h + 8);
  let X = Math.max(6, Math.min(1274 - w, x)), Y = Math.max(48, Math.min(714 - h, y)); if (!$('#ov-gostop').hidden) [X, Y] = clearOfAsk(tip, r, w, h, X, Y);
  if((tip.id==='ghost-tip'||node.closest?.('#floor')) && $('#ov-gostop').hidden && game?.pan?.phase==='play'){
    // 바닥패와 손패의 위치를 먼저 읽고 난 뒤 한 번만 옮긴다. 겹치는 면적이 작으면 가까운 쪽을 택한다.
    const cards=$$('#floor .card, #hand .card, #score-plate, #threat').filter(e=>e.offsetWidth).map(e=>lrect(e));
    const overlap=(x,y,b)=>Math.max(0,Math.min(x+w,b.x+b.w+2)-Math.max(x,b.x-2))*Math.max(0,Math.min(y+h,b.y+b.h+2)-Math.max(y,b.y-2));
    let cost=Infinity;
    const ys=[Y,48,98,193,r.y-h-6,r.y+r.h+6,536-h,575-h].map(t=>Math.max(48,Math.min(714-h,t)));
    for(const a of [X,6,1274-w,195,1085-w])for(const b of ys){
      const v=overlap(a,b,r)*1000+cards.reduce((s,c)=>s+overlap(a,b,c),0)*10+Math.hypot(a+w/2-r.cx,b+h/2-r.cy);
      if(v<cost){X=a;Y=b;cost=v;}
    }
  }
  if (tip.id === 'info-tip' && $('#ov-gostop').hidden) {
    if (/^(score-(live|text)|stop-why)$/.test(node.id)) Y = Math.max(48, 556 - h);
    else if (tip.dataset.of === 'cap') Y = Math.max(48, r.y - h - 2);
  }
  tip.style.left = X + 'px'; tip.style.top = Y + 'px';
}
/** 고·스톱을 묻는 동안에는 쪽지가 창 밖으로 비킨다. 백귀 쪽지는 창 전체를, 다른 설명은 두 단추만 피한다. 가리키는 칸도 덮지 않는다 */
function clearOfAsk(tip, r, w, h, X, Y) {
  const ghost = tip.id === 'ghost-tip', box = $$(ghost ? '#ov-gostop :is(.scroll-banner, .btn, #gostop-risk, #gostop-rent)' : '#ov-gostop .btn').filter((e) => e.offsetWidth).map((e) => [lrect(e), e.matches('.btn') ? 50 : 1]);
  const over = (x, y, b, p = 0) => Math.max(0, Math.min(x + w, b.x + b.w + p) - Math.max(x, b.x - p)) * Math.max(0, Math.min(y + h, b.y + b.h + p) - Math.max(y, b.y - p)), bad = (x, y) => box.reduce((a, [b, k]) => a + over(x, y, b, 4) * k, 0) + over(x, y, r) * 20;
  if (!bad(X, Y)) return [X, Y]; const xs = [X, 6, 1274 - w], ys = [Y, r.y + r.h + 6, r.y - h - 6, 48, 714 - h].map((y) => Math.max(48, Math.min(714 - h, y)));
  return xs.flatMap((x) => ys.map((y) => [x, y, bad(x, y), Math.hypot(x + w / 2 - r.cx, y + h / 2 - r.cy)])).sort((a, b) => a[2] - b[2] || a[3] - b[3])[0];
}
/** 필요할 때만 뜨는 설명 (먹은 패, 빈 부적 칸, 보스 룰). 짧은 글만 띄우고, 말풀이와 나머지는 탭으로 편다. html 이 [짧은 글, 다 적은 글] 이면 둘을 나눠 쓴다 */
let tipNow = null;
/** 고 창이나 정산 창에서는 탭이 그 창의 것이다. 그때는 처음부터 다 편다 */
const tabMine = () => !$('#stage').classList.contains('deciding') && !$('#scr-battle').classList.contains('modal') && !$('#scr-battle').hidden && !$('dialog[open]');
let tipBye = 0;
function info(node, html, full=false) { clearTimeout(tipBye); if (busy && html) tipBye = setTimeout(() => { if (busy) info(null); }, 2600); /* 연출이 도는 동안 띄운 설명은 저절로 걷힌다 */ if (!html || !html.length) { tipNow = null; $('#info-tip').hidden = true; return; } if(tipG!=null&&node.closest?.('#floor'))hideGhostTip(); tipNow = { node, html, full, open: !!(tipNow && tipNow.node === node && tipNow.open) }; drawInfo(); }
function drawInfo() {
  const t = $('#info-tip'), { node, html, open } = tipNow, [short, full] = Array.isArray(html) ? html : [html, html], mine = tabMine(), wide = open || !mine, list = termList(full, 2), more = mine && (short !== full || !!list);
  t.innerHTML = (more ? `<em class="tip-key"><kbd>탭</kbd>${open ? '접기' : '말풀이'}</em>` : '') + termify(wide ? full : short) + (wide ? list : ''); t.classList.toggle('sums', !!$('.sn-p', t)); t.dataset.of = node.classList.contains('tgt') ? 'aim' : /^cap-/.test(node.id) ? 'cap' : ''; t.hidden = false;
  if (node.id==='bonus-pile') { placePile(t); return; }
  if (wide) trimTerms(t, () => t.offsetHeight > (open ? 460 : 300)); placeTip(t, node, false);
}
// 탭: 한 번 누르면 펴고 접는다. 누르고 있었으면 뗄 때 접는다
let tabAt = 0;
window.addEventListener('keydown', (ev) => { if (ev.code !== 'Tab' || ev.ctrlKey || ev.altKey || ev.metaKey || !tipNow || $('#info-tip').hidden || !tabMine() || !$('#info-tip .tip-key')) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat) return; tipNow.open = !tipNow.open; tabAt = tipNow.open ? performance.now() : 0; audio.ui(); drawInfo(); }, true);
window.addEventListener('keyup', (ev) => { if (ev.code !== 'Tab' || !tabAt) return; const held = performance.now() - tabAt > 350; tabAt = 0; if (held && tipNow && tipNow.open) { tipNow.open = false; drawInfo(); } }, true);
const tipOn = (node, fn) => {
  if (!node) return;
  node.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') info(node, fn()); });
  node.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') info(null); });
  node.addEventListener('click', (ev) => {
    if (!isMobile || ev.target.closest?.('button')) return;
    ev.stopPropagation();
    const t = $('#info-tip');
    if (tipNow?.node === node && t && !t.hidden) info(null);
    else { const html = fn(); if (html) { audio.ui?.(); info(node, html); } }
  });
};
$('#scr-battle').addEventListener('pointerdown', (ev) => {
  if (!isMobile || !tipNow || $('#info-tip').hidden) return;
  if (ev.target.closest?.('#info-tip') || (tipNow.node && tipNow.node.contains?.(ev.target))) return;
  info(null);
}, true);
for (const id of ['grid-top', 'grid-left', 'grid-right']) {
  $('#' + id).addEventListener('pointerover', (e) => { if (e.pointerType === 'touch') return; const c = e.target.closest('.gcell'); if (c) showGhostTip(+c.dataset.i); });
  $('#' + id).addEventListener('pointerleave', hideGhostTip);
  $('#' + id).addEventListener('click', ev=>{
    const c=ev.target.closest('.gcell');
    if(c && game?.town && !busy) { closeTips(); showSouls(soul(game.ghosts[+c.dataset.i])); }
  });
}
/** 창이나 다른 화면이 열리면 떠 있던 설명 상자를 모두 닫는다. 그 뒤로는 마우스가 실제로 움직이기 전까지 어떤 설명도 뜨지 않는다(결과·상점 화면의 것도) */
let tipStop = null; const mouseAt = [-1, -1]; const stirred = (ev) => Math.hypot(ev.clientX - tipStop[0], ev.clientY - tipStop[1]) > 2;
export function closeTips() { cancelTaliDrag?.(); closeFloorRead(); $('#month-read')?.classList.remove('open', 'peek'); $('#talisman-bar')?.classList.remove('dragging'); tipStop = mouseAt.slice(); hideGhostTip(); $('#info-tip').hidden = true; if (pinned != null) unpin(); hideTalismanTip(); }
for (const t of ['pointerover', 'pointerenter']) window.addEventListener(t, (ev) => { if (!tipStop || !ev.isTrusted) return; if (stirred(ev)) tipStop = null; else ev.stopImmediatePropagation(); }, true);
window.addEventListener('pointermove', (ev) => {
  if (!ev.isTrusted) return; mouseAt[0] = ev.clientX; mouseAt[1] = ev.clientY; if (!tipStop || !stirred(ev)) return; tipStop = null; const o = { clientX: ev.clientX, clientY: ev.clientY, pointerId: ev.pointerId, pointerType: ev.pointerType }, up = []; // 같은 칸 안에서 움직이면 브라우저가 새 신호를 주지 않으므로 대신 준다
  for (let n = ev.target; n && n.nodeType === 1; n = n.parentElement) up.unshift(n); for (const n of up) if (!n.matches('#hand .card')) n.dispatchEvent(new PointerEvent('pointerenter', o)); ev.target.dispatchEvent(new PointerEvent('pointerover', { ...o, bubbles: true }));
}, true);
new MutationObserver((l) => { if (l.some((m) => (m.attributeName === 'open' ? m.target.open : /^(ov|scr)-/.test(m.target.id) && !m.target.hidden && m.oldValue != null))) closeTips(); if (l.some((m) => m.target.id === 'ov-gostop')) paintDanger(); }).observe($('#stage'), { subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['hidden', 'open'] });
export const STAMP = { ko: '탈락', talrak: '탈락', pasan: '파산!', dead: '탈락' };
const MARKS = ['top1', 'pibak', 'fresh', 'warn', 'warn2', 'bossnow', 'rival', 'debtor', 'cracked', 'd1', 'd2', 'd0', 'dw', 'goer', 'nap', 'look'];
export function stampGhost(i, kind, animate = true) {
  if (animate && kind === 'pasan' && !game?.isFinal && game?.ghosts[i]?.debtor && learnDebt()) toast('빚쟁이를 털었다. 지갑이 얇아 조금만 따도 파산한다', 3200);
  const c = gEls[i]; if (!c || c.querySelector('.gstamp')) return;
  c.classList.add('out', kind === 'pasan' ? 'out-pasan' : 'out-talrak'); c.classList.remove(...MARKS);
  const source=kind==='dead'?lossReason(game.pan?.trace,i):'';
  const mark=source==='저승 명부'?'명부':source==='망나니 칼'?'망나니':source==='시한폭탄'?'폭탄':'탈락';
  const s = el('div', 'gstamp ' + (kind === 'pasan' ? 'pasan' : 'talrak'), source?mark:STAMP[kind] || '탈락'), seal = () => { s.textContent = kind === 'pasan' ? '파산' : mark; s.classList.add('seal'); }; if (kind !== 'pasan' && !knows('ko')) seal(); if (!animate) { s.style.animation = 'none'; seal(); } else { c.classList.add('just'); setTimeout(() => { c.classList.remove('just'); seal(); }, 1600 / spd()); } if(source){s.dataset.loss=source;s.setAttribute('aria-label',source+' 탈락');} c.appendChild(s); // 쓰러지는 순간만 글자로 크게, 그 뒤엔 어두운 얼굴에 작은 도장이 남는다
}
/** 쓰러진 칸을 되살린다. 복귀한 칸도 다른 백귀와 같은 모습이다. 칸을 돌려준다 */
export function reviveGhost(i, animate = true) {
  const c = gEls[i], g = game.ghosts[i]; if (!c || !g || g.state !== 'alive') return null; pendingBack.delete(i);
  c.classList.remove('out', 'out-pasan', 'out-talrak', 'just'); c.querySelector('.gstamp')?.remove(); 
  c.style.setProperty('--pi', Math.max(0, Math.min(7, Math.round(g.pi / (game.pan ? game.pan.per : 1)))));
  paintAlive(); return c;
}
/** 한 번에 한 가지만 띄운다. 급한 순서: 스톱 임박 > 1위. 나머지는 조용한 모양만 남는다 */
function liftOne() { const has = (k) => gEls.some((c) => c.classList.contains(k)), on = !!(game && game.dangers); $('#scr-battle').dataset.lift = on && (has('d2') || has('d1')) ? 'danger' : has('warn') ? 'warn' : on ? 'none' : 'top'; }
export function updateGhosts() {
  if (!game) return;
  const pan = game.pan; const thr = pan ? game.pibakThr() : 7; const on = pan && pan.phase !== 'ended'; const per = pan ? pan.per : 1;
  const showPibak = pan && pan.steals > 0; const bossI = game.bossActive ? game.bossGhost.i : -1;
  const near = on ? game.alive.filter((g) => g.score >= stopNeed(g) && g.score > 0 && !(g.stun > 0)).sort((a, b) => now1(dangerOf(b.i)) - now1(dangerOf(a.i)) || b.score - a.score || a.i - b.i).map((g) => g.i) : []; const hot = new Set(near.slice(0, 3)), warm = new Set(near.slice(3)); // 딱지는 가장 급한 셋만
  const front = new Set(on ? rivals().map((g) => g.i) : []);
  const lead = on ? game.alive.reduce((a, g) => (!a || g.score > a.score ? g : a), null) : null;
  if (!busy) pendingBack.clear();
  $('#scr-battle').classList.toggle('few', game.aliveCount <= FEW); // 남은 놈이 적으면 산 칸을 금빛으로 세운다
  $('#scr-battle').classList.toggle('midfew', game.aliveCount > FEW && game.aliveCount <= 40);
  game.ghosts.forEach((g, i) => {
    const c = gEls[i]; if (!c) return;
    if (g.state === 'alive' && pendingBack.has(i)) { stampGhost(i, 'pasan', false); return; }
    if (g.state === 'alive' && c.classList.contains('out')) reviveGhost(i, false);
    if (g.state !== 'alive') { if (!pendingOut.has(i)) { stampGhost(i, g.state, false); c.classList.remove(...MARKS); } return; }
    c.style.setProperty('--pi', Math.max(0, Math.min(7, Math.round(g.pi / per))));
    const pb = !!showPibak && g.pi < thr, was = c.classList.contains('pibak');
    c.classList.toggle('pibak', pb); if (pb && !was) { c.classList.add('fresh'); setTimeout(() => c.classList.remove('fresh'), 900); }
    const go = on ? g.go || 0 : 0, tag = c.querySelector('.g-go'); const nap = on && g.stun > 0; if (tag) txt(tag, nap ? '쉰다' : go ? `${go}고` : ''); c.classList.toggle('goer', go > 0 || nap); c.classList.toggle('nap', nap); c.classList.toggle('warn', hot.has(i)); c.classList.toggle('warn2', warm.has(i));
    c.classList.toggle('debtor', !!g.debtor && debtKnown()); if (!busy) c.classList.toggle('cracked', (g.hurt || 0) >= (CFG.halfDead || 1)); c.classList.toggle('bossnow', i === bossI); c.classList.toggle('rival', front.has(i)); c.classList.toggle('top1', !!lead && lead.i === i);
  });
  liftOne(); paintDanger();
}
// ── 내가 생각하는 동안의 백귀들 ── 겉모습뿐이다. 점수도 규칙도 바꾸거나 말하지 않는다. 번쩍임을 끈 사람에게는 나오지 않고, 떨림은 화면 흔들림 설정을 따른다
const MUTTER = ['뻑!', '흔든다', '에잇!', '옳지!', '어허!', '받아라'];
const quiet = () => !!(game && game.pan && game.pan.phase === 'play' && !busy && !document.hidden && !$('#scr-battle').hidden && !$('#scr-battle').classList.contains('modal') && !$('#stage.deciding') && $('#tut').hidden && !$('dialog[open]') && !PK.ask && press == null);
/** 패 셋과 말 여섯을 미리 만들어 돌려 쓴다. 그때그때 넣고 빼면 화면 전체의 :has() 를 다시 셈해 한 장이 늦는다 */
const IDLE = { cards: [], says: [], at: 0 };
$('#scr-battle').append(...(IDLE.cards = [0, 1, 2].map(() => el('i', 'idle-card'))), ...(IDLE.says = MUTTER.map((w) => el('b', 'idle-say', w))));
function slam(i, wait, word) {
  const c = gEls[i], im = c && c.querySelector('img'); if (!im) return; const p = lrect(c), dx = i < 27 ? 0 : i < 63 ? 3 : -3, dy = i < 27 ? 3 : 1, x = Math.round(p.cx - 8), y = Math.round(p.y + p.h - 25);
  if (meta.settings.shake) im.animate([{ transform: 'none' }, { transform: `translate(${-dx}px,${-dy}px) scale(1.05)`, offset: .4 }, { transform: `translate(${dx}px,${dy}px) scale(1.12)`, offset: .6 }, { transform: 'none' }], { duration: 420, delay: wait, easing: 'ease-out' });
  const at = `translate(${x}px,${y}px) `; IDLE.cards[IDLE.at++ % 3].animate([{ transform: at + 'translateY(-16px) rotate(-24deg) scale(1.5)', opacity: 0 }, { opacity: 1, offset: .22 }, { transform: at + 'rotate(7deg)', opacity: 1, offset: .32 }, { transform: at + 'rotate(7deg)', opacity: 1, offset: .75 }, { transform: at + 'rotate(7deg)', opacity: 0 }], { duration: 900, delay: wait + 90 });
  const t = word && IDLE.says.find((e) => e.textContent === word); if (!t) return; const m = (d) => `translate(${Math.round(p.cx)}px,${Math.round(p.y + 17) + d}px) translateX(-50%)`; // 피 숫자 아래
  t.animate([{ transform: m(5), opacity: 0 }, { transform: m(0), opacity: 1, offset: .15 }, { transform: m(0), opacity: 1, offset: .75 }, { transform: m(-4), opacity: 0 }], { duration: 1000, delay: wait + 200 });
}
/** 한꺼번에 움직이는 초상은 넷까지. 패를 내리치는 놈과 움찔하는 놈을 함께 센다 (칸 → 끝나는 때) */
const stir = new Map(); const room = () => { const t = performance.now(); for (const [c, e] of stir) if (e < t) stir.delete(c); return 4 - stir.size; };
/** 처음 겪을 때 한 줄로 가르치고 켜는 표시들. 배우기 전에는 화면에 없다(meta.seen). 한 차례에 하나만 말한다 */
const seeAll = () => QA && !window.__IDLE__, knows = (k) => seeAll() || !!meta.seen[k] || (k === 'ko' && !freshRun());
/** 아직 몇 런 안 친 사람: 지금 쓰지 않는 숫자는 쓸 일이 생길 때 나타난다 */
const young = () => !!game && !game.loop && (meta.stats.runs || 0) < 3 && !seeAll();
const LESSON = [
  ['seat', (p) => !meta.stats.runs && game.round === 1 && (p.steals > 0 || p.turn >= 3), () => '초상 위 숫자는 자리, 아래 붉은 칸은 피다. 피 열 장부터 1점이다', 'numlit'],
  ['brk', (p) => brkHid && !isVeiled('rivals') && (game.round > 1 || p.turn >= 2), () => `‘깨기’는 백귀가 노리는 패다. 네가 먹으면 그놈이 ${CFG.rivalStun}차례 쉰다`, 'brklit'],
  ['pile', () => !$('#bonus-pile').hidden && pileOdds() > 0, () => `덱을 뒤집을 때마다 ${pctTxt(pileOdds())}로 네 보너스패가 함께 나온다`, 'pilelit'],
  ['ko', (p) => freshRun() && (game.round > 1 || p.turn >= 5) && game.ghosts.some((g) => g.state === 'ko'), () => '회색 도장은 저희끼리 치다 탈락한 백귀다'],
];
let taught = '', brkHid = false;
function teach(pan) {
  const at = game.seed + '/' + game.round + '/' + pan.turn; if (taught === at || !$('#toast').hidden) return false; const l = LESSON.find(([k, when]) => !meta.seen[k] && when(pan)); if (!l) return false;
  taught = at; meta.seen[l[0]] = 1; saveMeta(); updateGhosts(); markHints(); renderPile(); paintVeil(); toast(l[2](), 4600); if (l[3]) { const b = $('#scr-battle'); b.classList.add(l[3]); setTimeout(() => b.classList.remove(l[3]), 4600); } return true;
}
function idleBeat() {
  setTimeout(idleBeat, 1000 + Math.random() * 1000); if ((QA && !window.__IDLE__) || !quiet()) return; const pan = game.pan;
  if (teach(pan)) return;
  if (vfx.calm) return; if (gEls.length - game.aliveCount > 30) jeer(2, 500); room(); const free = gEls.map((c, i) => i).filter((i) => !gEls[i].matches('.out, .warn, :hover') && !stir.has(gEls[i])), n = Math.min(free.length, room(), 2 + (Math.random() < .4 ? 1 : 0));
  for (let k = 0; k < n; k++) { const i = free.splice(Math.floor(Math.random() * free.length), 1)[0]; stir.set(gEls[i], performance.now() + k * 210 + 420); slam(i, k * 210, k === 0 ? MUTTER[Math.floor(Math.random() * MUTTER.length)] : ''); }
  if (meta.settings.shake) for (const c of gEls) if (c.classList.contains('warn')) c.querySelector('img').animate([0, -1.5, 1.5, -1.5, 1.5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 }); // 곧 날 놈이 몸을 떤다
}
setTimeout(idleBeat, 1500);
/** 치는 놈들 사이에서 몇 명이 눈을 깜박이거나 고개를 까딱이거나 몸을 내민다. 흔들림을 끄면 없다 */
const TWITCH = [[[{ scale: '1 1' }, { scale: '1 .93' }, { scale: '1 1' }], 130], [[{ translate: '0 0' }, { translate: '0 2px', offset: .3 }, { translate: '0 0', offset: .55 }, { translate: '0 1px', offset: .75 }, { translate: '0 0' }], 420], [[{ scale: '1', translate: '0 0' }, { scale: '1.09', translate: '0 -1px', offset: .35 }, { scale: '1.09', translate: '0 -1px', offset: .65 }, { scale: '1', translate: '0 0' }], 700]];
function twitchBeat() {
  setTimeout(twitchBeat, 550 + Math.random() * 650); if ((QA && !window.__IDLE__) || !meta.settings.shake || meta.settings.lowSpec || vfx.reduced || !quiet()) return; const n = Math.min(room(), 2 + (Math.random() < .5 ? 1 : 0)), live = gEls.filter((c) => !c.classList.contains('out'));
  for (let k = 0; k < n && k < live.length; k++) { const c = live[Math.floor(Math.random() * live.length)], im = c.querySelector('img'); if (stir.has(c) || !im) continue; const [f, ms] = TWITCH[Math.random() < .55 ? 0 : Math.random() < .6 ? 1 : 2], delay = k * 90 + Math.random() * 120, iterations = ms < 200 && Math.random() < .4 ? 2 : 1; stir.set(c, performance.now() + delay + ms * iterations); im.animate(f, { duration: ms, delay, easing: 'ease-in-out', iterations }); }
}
setTimeout(twitchBeat, 1200);
/** 외친 백귀의 초상이 담요 쪽으로 들썩인다 (다른 초상은 가만히 있어 누구인지 보인다) */
export function cheer(i) {
  const c = gEls[i]; if (!c || c.classList.contains('out')) return; const p = ghostAt(i), dx = 640 - p.x, dy = 380 - p.y, d = Math.hypot(dx, dy) || 1, at = (k, z, a = 0) => ({ transform: `translate(${(dx / d) * k}px,${(dy / d) * k}px) scale(${z}) rotate(${a}deg)` }); c.style.zIndex = 5;
  c.animate([at(0, 1), at(13, 1.34, -4), at(6, 1.16, 3), at(11, 1.26, -2), at(0, 1)], { duration: 620 / spd(), easing: 'ease-out' }).finished.then(() => { c.style.zIndex = ''; }, () => {});
}
/** 산 백귀가 이만큼 남으면 그 칸을 돋보이게 한다 */
const FEW = 12;
/** 죽은 백귀가 구경꾼으로 들썩인다. 칸 안에서만 움직이고 글도 소리도 없다. n 마리, spread 동안 물결처럼 */
export function jeer(n = 12, spread = 420) {
  if (vfx.calm || document.hidden || !game) return; const l = gEls.filter((c) => c.classList.contains('out') && !c.classList.contains('just')); for (let k = l.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [l[k], l[j]] = [l[j], l[k]]; }
  const go = l.slice(0, n), hop = meta.settings.shake; go.forEach((c, k) => c.querySelector('img').animate([{ transform: 'none' }, { transform: hop ? 'translateY(-3px) scale(1.16)' : 'none', filter: 'grayscale(.35) brightness(1.05)', offset: .3 }, { transform: hop ? 'translateY(1px) scale(1.05)' : 'none', filter: 'grayscale(.45) brightness(.9)', offset: .6 }, { transform: 'none' }], { duration: 760 / spd(), delay: (k / Math.max(1, go.length)) * spread / spd(), easing: 'ease-out' }));
}
/** 마지막 차례의 연출이 도는 동안(busy)까지는 이번 판으로 친다. 도중에 돈 순위로 바뀌면 가짜 순위 상승이 뜬다 */
const inPan = () => !!(game.pan && (game.pan.phase === 'play' || game.pan.phase === 'gostop' || (game.pan.phase === 'ended' && busy)));
const last = { pan: null, n: 100 };
/** 위 막대에 뜨는 순위. 판이 도는 동안은 이번 판 점수 순위(같은 점수면 백귀가 앞), 그 밖에는 돈 순위 */
export function myRank() {
  if (last.pan !== game.pan) { last.pan = game.pan; last.n = game.aliveCount + 1; }
  const s = inPan() ? game.score().total : null; if (s === 0) return last.n; // 점수를 내기 전에는 꼴찌 자리 그대로. 백귀가 쓰러졌다고 오르지 않는다
  let r = 1; for (const g of game.ghosts) if (g.state === 'alive' && (s != null ? g.score >= s : g.nyang > game.nyang)) r++; return r;
}
/** 순위 숫자를 고친다. 같은 잣대로 올랐을 때만 튄다 */
function renderRank() {
  const b = $('#hud-rank'), mode = inPan() ? '이번 판 순위' : '내 순위', now = myRank(), was = parseInt(b.textContent, 10), same = b.dataset.of === mode && renderRank.pan === game.pan;
  txt($('#hud-rank-label'), !$('#entry-seats').hidden?'순위':mode); txt(b, now + '위'); if (b.dataset.of !== mode) b.dataset.of = mode; renderRank.pan = game.pan;
  if (same && now < was) b.animate([{ transform: 'none', color: '#fff' }, { transform: 'scale(1.75)', color: '#fff6cf', offset: 0.25 }, { transform: 'scale(1.5)', color: '#ffe08a', offset: 0.6 }, { transform: 'none' }], { duration: 650 / spd(), easing: 'ease-out' });
}

// ───────────────────────── 바닥 ─────────────────────────
export const view = { pi: 0 };
/** 바닥에 놓인 순서대로의 패 번호. 비어 있으면 null */
export let floorSlots = [];
/** 연출이 끝날 때까지 미뤄 둔 바닥 변화: drop = 아직 안 깔린 패, keep = 아직 안 걷힌 패 */
const hold = { drop: new Set(), keep: new Set() };
/** 바닥에 깔린 보너스패: 번호 → { on: 얹힌 패 번호(없으면 한데 쌓인다), turn } */
const loose = new Map();
/** 판을 새로 깔 때. 이번 차례에 깔아 둔 보너스의 명단(laid)도 이 판에 없는 것은 버린다: 판을 엎고 나가면 거둘 차례가 오지 않아, 새 런의 바닥에 지난 패가 남고 피가 그만큼 모자라게 보인다 */
export function resetFloor() { const pi = game?.pan?.cap.pi || []; for (const [u, x] of [...laid]) if (!pi.includes(x.c)) laid.delete(u); floorSlots = []; loose.clear(); hold.drop.clear(); hold.keep.clear(); cardOf.clear(); $('#floor').innerHTML = ''; }
/** 엔진은 연출 전에 바닥을 끝 상태로 바꿔 둔다. 이번에 재생할 이벤트를 미리 보고, 백귀가 깔 패는 숨기고 걷어 갈 패는 남겨 둔다 */
export function holdFloor(evs = []) {
  settle(); hold.drop.clear(); hold.keep.clear();
  for (const e of evs) {
    if (e.t === 'floorDrop') for (const c of e.cards) hold.drop.add(c.uid);
    else if (e.t === 'rivalTake' && e.from === 'floor') hold.keep.add(e.card.uid);
    else if (e.t === 'floorTake') for (const u of e.uids) hold.keep.add(u);
    else if (e.t === 'bonus') { if (e.from === 'floor') hold.keep.add(e.card.uid); else hold.drop.add(e.card.uid); }
    else if (e.t === 'bonusTake') for (const u of e.uids) hold.keep.add(u);
    else if (e.t === 'bonusBound') hold.drop.add(e.uid);
    else if (e.t === 'toss') { if (!e.card.bonus && !e.takes.length) hold.drop.add(e.card.uid); for (const u of e.takes) hold.keep.add(u); }
    else if (e.t === 'lap') for (const p of e.plays) { if (p.bound) for (const c of p.bonus || []) hold.drop.add(c.uid); for (const u of p.ties || []) hold.keep.add(u); for (const c of [p.card, p.flip]) if (c) hold.drop.add(c.uid); for (const u of [...(p.takes || []), ...(p.flipTakes || [])]) hold.keep.add(u); }
    else if (e.t === 'autoTake' || e.t === 'capture') for (const c of e.cards) hold.keep.add(c.uid);
    else if (e.t === 'boss' && e.uid != null && e.rule === 'drown') hold.keep.add(e.uid);
    else if (e.t === 'boss' && e.changes) for (const x of e.changes) { hold.keep.add(x.from); hold.drop.add(x.to.uid); }
  }
}
const CW = 82, CH = 123, FX = 290, FY = 196; // #floor 의 무대 좌표
// 주변 패가 흔들리는 방향은 마지막으로 놓인 자리에서 계산한다. 직전에 튀던 흔들림을 또 더하지 않는다.
export function floorLanding(e) {
  const x=e.style.left,y=e.style.top;
  if(!x.endsWith('px')||!y.endsWith('px'))return lrect(e);
  return {cx:FX+parseFloat(x)+CW/2,cy:FY+parseFloat(y)+CH/2};
}
/** 장수에 맞춰 줄 수·크기·간격을 정한다. 덱이 있는 왼쪽 위는 비켜 간다 */
const plans = new Map();
export function floorPlan(n) {
  if (plans.has(n)) return plans.get(n);
  const TOP = 205, H = 354, DECK = 352; let best = null;
  const row = (R, r, s) => { const h = CH * s, gap = Math.min(16, R > 1 ? (H - R * h) / (R - 1) : 0), all = R * h + (R - 1) * gap, cy = TOP + (H - all) / 2 + h / 2 + r * (h + gap), t = (cy - 200) / 363; const L = cy - h / 2 < DECK ? 414 : 318 - 59 * t + 12, W = 975 + 50 * t - 14 - L; return { cy, L, W, cap: Math.floor((W + 9) / (CW * s + 9)) }; };
  for (let R = 1; R <= 4; R++) for (let s = 1.2; s >= 0.5; s -= 0.02) {
    if (R * CH * s + (R - 1) * 8 > H) continue; if (n > 4 && R === 1) continue;
    const rows = Array.from({ length: R }, (_, r) => row(R, r, s)); if (rows.reduce((a, x) => a + x.cap, 0) < n || R > n) continue;
    if (!best || s > best.s + 0.001) best = { s, rows }; break;
  }
  if (!best) best = { s: 0.5, rows: [0, 1, 2, 3].map((r) => ({ ...row(4, r, 0.5), cap: 99 })) };
  const { s, rows } = best; let left = n, wAll = rows.reduce((a, x) => a + x.W, 0); const out = [];
  rows.forEach((x, r) => { const rest = rows.slice(r + 1).reduce((a, y) => a + y.cap, 0); const k = r === rows.length - 1 ? left : Math.min(x.cap, Math.max(left - rest, Math.round((left * x.W) / wAll))); wAll -= x.W; left -= k;
    const w = CW * s, step = k > 1 ? Math.min(w * 1.6, (x.W - w) / (k - 1)) : 0, x0 = x.L + x.W / 2 - (step * (k - 1)) / 2; for (let i = 0; i < k; i++) out.push({ x: x0 + i * step, y: x.cy, s }); });
  if (plans.size > 60) plans.clear(); plans.set(n, out); return out;
}
/** 자리 q 에 놓인 묶음 n 장 가운데 j 번째 패 u 의 좌표 */
function seatOf(q, u, j, n) { const off = n > 1 ? j - (n - 1) / 2 : 0, h = (u * 7919) % 97; return { left: q.x - CW / 2 - FX + (h % 7) - 3 + off * 20, top: q.y - CH / 2 - FY + ((h * 3) % 9) - 4 + off * 9, rot: n > 1 ? off * 9 : ((h % 11) - 5) * 0.9, s: q.s, z: j, under: j < n-1 }; }
/** 묶인 보너스는 그 패의 오른쪽 아래에 포갠다. 달 글자와 그림이 가려지지 않게 조금 작다 */
function tieSeats(l, pos) { const n = new Map(); for (const u of l) { const on = loose.get(u).on, p = pos.get(on), j = n.get(on) || 0; if (!p) continue; n.set(on, j + 1); pos.set(u, { left: p.left + (22 - Math.min(j,3) * 12) * p.s, top: p.top + (23 - Math.min(j,3)*3) * p.s, rot: p.rot + 5 - j * 4, s: p.s * 0.53, z: (p.z || 0) + 4 + j }); } }
const tiedTo = (uids) => { const s = new Set(uids.map(Number)); return [...loose].filter(([, L]) => L.on != null && s.has(L.on)).map(([u]) => u); };
/** 연쇄가 도는 동안에는 자리를 굳힌다: 놓인 패는 그 자리에 남고, 빠진 자리는 비워 두었다가 새 패만 받는다. 모으는 것은 연쇄가 끝난 뒤 한 번이다. want: 도중에 더 필요한 자리 수 */
const pin = { want: 1, plan: null, seat: new Map(), was: new Map() };
export function pinFloor(more = 1) { pin.want = Math.max(1, more); }
function pinSeats(unit) {
  if (!pin.plan || unit.length > pin.plan.length) { pin.plan = floorPlan(unit.length + (pin.plan ? 0 : pin.want)); pin.seat.clear(); }
  const used = new Set(), out = unit.map((g) => { const k = g.map((u) => pin.seat.get(+u)).find((x) => x != null && !used.has(x)); if (k != null) used.add(k); return k; });
  unit.forEach((g, i) => { if (out[i] != null) return; const p = g.map((u) => pin.was.get(+u)).find(Boolean) || { x: 660, y: 390 }; let best = -1, d = Infinity; pin.plan.forEach((q, k) => { const z = Math.hypot(q.x - p.x, q.y - p.y); if (!used.has(k) && z < d) { d = z; best = k; } }); out[i] = best; used.add(best); });
  pin.seat.clear(); unit.forEach((g, i) => { for (const u of g) pin.seat.set(+u, out[i]); }); return out.map((k) => pin.plan[k]);
}
/** 지금 놓인 패들의 자리. 뻑으로 묶인 석 장은 한 자리에 포개 둔다 */
function floorLayout() {
  const pos = new Map(), unit = [], piles = new Map(), stack = [], tied = [];
  for (const u of floorSlots) { if (u == null) continue; const L = loose.get(+u); if (L) { if (L.on != null && floorSlots.includes(L.on)) tied.push(+u); else { if (!stack.length) unit.push(stack); stack.push(u); } continue; } const c = cardOf.get(+u); if (c && c.ppuk) { let p = piles.get(c.month); if (!p) { p = []; piles.set(c.month, p); unit.push(p); } p.push(u); } else unit.push([u]); }
  const link = $('#stage').classList.contains('linking'); if (!link && pin.plan) { pin.plan = null; pin.want = 1; pin.seat.clear(); } const plan = link ? pinSeats(unit) : floorPlan(unit.length); pin.was = new Map(unit.flatMap((g, k) => g.map((u) => [+u, plan[k]])));
  unit.forEach((g, k) => g.forEach((u, j) => { const p = seatOf(plan[k], u, j, g.length); if (g === stack) { const off = j - (g.length - 1) / 2, n = g.length; p.left = plan[k].x - CW / 2 - FX + off * Math.min(20, 76 / n); p.top = plan[k].y - CH / 2 - FY + off * Math.min(8, 24 / n); p.rot = off * Math.min(8, 34 / n); } pos.set(+u, p); }));
  tieSeats(tied, pos);
  return pos;
}
function putFloor(e, p) { e.classList.toggle('beneath',!!p.under); e.style.left = p.left + 'px'; e.style.top = p.top + 'px'; e.style.setProperty('--rot', p.rot + 'deg'); e.style.setProperty('--fs', p.s); if (p.z) e.style.zIndex = p.z; else if (e.style.zIndex) e.style.zIndex = ''; }
function placeFloor(skip) { const pos = floorLayout(); const f = $('#floor'); const any = pos.values().next().value; if (any) f.style.setProperty('--floor-s', any.s); for (const e of f.children) { const u = +e.dataset.uid; const p = pos.get(u); if (p && !(skip && skip.has(u))) putFloor(e, p); } settleSoon(); return pos; }
// ── 멈춘 움직임 끝내기 ──
// 창이 가려지거나 숨으면 브라우저가 움직임의 시계만 세운다. 타이머로 도는 연출은 그대로 나아가므로 패가 접히거나 엉뚱한 자리에 선 채 남는다.
// 그래서 패마다 움직임이 시작된 때를 실제 시간으로 적어 두고, 제 길이를 넘긴 것은 끝으로 보낸다.
const born = new WeakMap(); let settleT = 0;
const endOf = (a) => (a.effect ? +a.effect.getComputedTiming().endTime : 0);
const endAnim = (a) => { try { a.finish(); } catch (err) { a.cancel(); } if (!(a instanceof CSSTransition) && !busy) a.cancel(); };
/** all: 나이를 묻지 않고 모두 끝낸다. 아직 움직이는 패가 있으면 true */
function settle(all = false) {
  const now = performance.now(); let live = false;
  for (const e of $$('#floor .card, #hand .card')) for (const a of e.getAnimations()) {
    const end = endOf(a); if (end === Infinity) continue; if (a.playState === 'finished') { if (!busy) a.cancel(); continue; }
    if (!born.has(a)) born.set(a, now); if (all || now - born.get(a) > end + 80) endAnim(a); else live = true;
  }
  return live;
}
/** 다 멈춘 뒤에도 접혔거나(뒤집기가 끊기면 두께 0.06 인 채 붙는다) 딴 자리에 있거나 안 보이는 패는 새 요소로 갈아 끼운다 */
function verify() {
  if (busy || !game || !game.pan || game.pan.phase === 'ended' || $('#scr-battle').hidden) return; let floor = false, hand = false;
  for (const e of $$('#floor .card, #hand .card')) {
    if (e.classList.contains('drag') || !e.offsetWidth) continue; const inF = e.parentNode.id === 'floor', r = lrect(e), cs = getComputedStyle(e), box = inF ? [FX, FY] : [HX, HY];
    const off = Math.abs(r.cx - (box[0] + e.offsetLeft + e.offsetWidth / 2)) > 40 || Math.abs(r.cy - (box[1] + e.offsetTop + e.offsetHeight / 2)) > 60;
    if (!off && r.w > e.offsetWidth * 0.9 && r.h > e.offsetHeight * 0.9 && cs.visibility === 'visible' && +cs.opacity > 0.9) continue; e.remove(); if (inF) floor = true; else hand = true;
  }
  if (floor) { syncFloor(); markWants(); if (PK.opts) paintPairs(); } if (hand) syncHand();
}
/** 움직이는 패가 없어질 때까지 지켜본다 */
function settleSoon() {
  if (settleT) return;
  const go = () => {
    settleT = 0;
    if (!game?.pan || $('#scr-battle').hidden) return;
    if (game.pan.phase !== 'play') return; // 고·스톱 창과 정산에서는 패 위치를 재검사하지 않는다.
    if (busy || settle()) settleT = setTimeout(go,150);
    else verify();
  };
  settleT = setTimeout(go,45);
}
/** 판을 다시 그린 뒤: 바닥패와 손패가 모두 보이게 하고, 남은 연출의 흔적을 걷는다 */
function standUp() {
  for (const e of $$('#floor .card, #hand .card')) {
    if (e.style.visibility) e.style.visibility = ''; if (e.style.opacity) e.style.opacity = ''; if (e.style.transition) e.style.transition = '';
    for (const a of e.getAnimations()) if (!(a instanceof CSSTransition) && endOf(a) !== Infinity) a.cancel();
  }
  settleSoon();
}
document.addEventListener('visibilitychange', () => { settle(true); settleSoon(); }); document.addEventListener('resume', settleSoon); window.addEventListener('pageshow', settleSoon);
window.addEventListener('hwatu:layout-snap', () => { if (!$('#scr-battle')?.hidden && game?.pan) layoutHand(); });

/** k번째 자리의 좌표. 부르는 순간 나머지 패도 새 배치로 비켜선다 */
export function slotPos(k) { const pos = placeFloor(); return pos.get(+floorSlots[k]) || { left: 640 - CW / 2 - FX, top: 382 - CH / 2 - FY, rot: 0, s: 1 }; }
const claim = (u) => { if (floorSlots.includes(u)) return; const k = floorSlots.indexOf(null); if (k < 0) floorSlots.push(u); else floorSlots[k] = u; };
/** 엔진이 바닥의 보너스패에 적어 둔 얹힌 자리: 번호 하나이거나 번호 목록 */
const bondOf = (c) => { const b = c.bound ?? c.on ?? c.with; const u = Array.isArray(b) ? b[b.length - 1] : b; return typeof u === 'number' ? u : null; };
/** 보너스패를 바닥에 깐다. from: 날아오는 자리(없으면 놓인 자리에서). 이미 바닥에 있던 패면 더미로 옮긴다. 놓인 자리를 돌려준다 */
export async function layBonus(c, from, { ms = 190, on = null, own = false, scale: k = 0.9 } = {}) {
  const floor = $('#floor'), u = +c.uid; hold.drop.delete(u); hold.keep.delete(u); loose.set(u, { on, turn: game.pan.turn }); claim(u); let e = $(`.card[data-uid="${u}"]`, floor); const old = !!e;
  if (!e) { e = makeCard(c); e.style.transition = 'none'; floor.appendChild(e); } if (own) e.classList.add('own');
  const p = placeFloor().get(u) || { left: 309, top: 125, rot: 0 }, at = { x: FX + p.left + CW / 2, y: FY + p.top + CH / 2 }; e.style.zIndex = 12;
  // 연쇄로 새로 놓인 패는 도착까지 직접 움직인다. 중간에 위치 전환을 켜기 위해 레이아웃을 당겨 읽지 않는다.
  const landing=!old && own && from && stage.classList.contains('linking');
  if(!old&&!landing){void e.offsetWidth;e.style.transition='';}
  if (from && !old) { const dx = from.x - at.x, dy = from.y - at.y; await done(e.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 24 : -24}deg) scale(${k})` }, { transform: `translate(${dx * 0.1}px, ${dy * 0.1 - 22}px) rotate(${p.rot}deg) scale(1.35)`, offset: 0.7 }, { transform: `rotate(${p.rot}deg) scale(1)` }], { duration: ms / spd(), easing: 'cubic-bezier(.4,.3,.6,1)' }), ms); } else await new Promise((r) => setTimeout(r, ms / spd()));
  if(landing)e.style.transition='';
  e.style.zIndex = p.z || ''; return at;
}
/** 더미에 있던 보너스가 그 패 위로 옮겨 묶인다 */
export function bindBonus(u, uids) { const on = [...uids].reverse().map(Number).find((x) => floorSlots.includes(x)); const L = loose.get(+u); if (!L || on == null) return null; L.on = on; const p = placeFloor().get(+u); return p ? { x: FX + p.left + CW / 2, y: FY + p.top + CH / 2 } : null; }
export const cardFace = (u) => cardOf.get(+u);
/** 걷어 갈 보너스들을 바닥에서 떼어 낸다. 남은 요소를 돌려준다 */
export function pickBonus(uids) { return uids.map((x) => { const u = +x, e = $(`#floor .card[data-uid="${u}"]`), k = floorSlots.indexOf(u); if (k >= 0) floorSlots[k] = null; loose.delete(u); hold.keep.delete(u); hold.drop.delete(u); return e; }).filter(Boolean); }
/** 이번 차례에 깔아 둔 내 보너스. 엔진은 내자마자 피 칸에 넣지만(pan.laid) 화면은 차례 끝에 함께 거둔다. uid → { c, on: 이미 깔린 모습이 보였나 } */
export const laid = new Map();
export const heldPi = () => { const X = game?.pan?.piX || 1; let n = 0; for (const x of laid.values()) if (x.on) { const v = x.c.piValue || 1; n += v === 1 && !x.c.wild ? X : v; } return n; }; // 엔진 piCount 와 같은 셈: 쌍피부는 한 장짜리 피만 두 배
export function syncLaid() { const p = game && game.pan; laid.clear(); if (p) for (const u of p.laid || []) { const c = p.cap.pi.find((x) => x.uid === u); if (c) laid.set(+u, { c, on: true }); } }
export const unhold = (u) => hold.drop.delete(+u);
export function syncFloor() {
  closeFloorRead();
  const pan = game.pan; const floor = $('#floor'); if (!busy) { hold.drop.clear(); hold.keep.clear(); }
  const have = new Map(); for (const e of $$('.card', floor)) { const u = +e.dataset.uid; have.get(u)?.remove(); have.set(u, e); } // 연출이 끊기면 같은 패가 두 벌 남기도 한다
  if (!busy) syncLaid(); const more = []; for (const f of pan.floor) for (const c of f.tied || []) more.push([c, f.uid]); for (const [, x] of laid) if (x.on) more.push([x.c, null]); // 바닥패에 묶인 보너스와 이번 차례에 깔아 둔 보너스
  for (const [c, on] of more) if (!hold.drop.has(c.uid) && !(loose.get(c.uid)?.on != null)) loose.set(c.uid, { on, turn: pan.turn });
  const list = [...pan.floor, ...more.map((x) => x[0])].filter((c) => !hold.drop.has(c.uid)); const uids = new Set(list.map((c) => c.uid));
  for (const c of list) if (isBonus(c) && !loose.has(c.uid)) loose.set(c.uid, { on: bondOf(c), turn: pan.turn }); // 이어하기로 들어오면 엔진이 적어 둔 대로 얹는다
  for (const [u, L] of [...loose]) { if (!uids.has(u) && (!have.has(u) || (!busy && !(L.on != null && uids.has(L.on)) && pan.turn !== L.turn))) loose.delete(u); else if (!uids.has(u)) uids.add(u); } for (const u of hold.keep) if (have.has(u)) uids.add(u);
  floorSlots = floorSlots.filter((u) => u != null && uids.has(u)); for (const c of list) claim(c.uid);
  for (const [u, e] of have) if (!uids.has(u)) e.remove();

  for (const c of list) {
    let e = have.get(c.uid);
    if (!e || e.classList.contains('back') !== !!c.hidden) { if (e) e.remove(); e = makeCard(c); floor.appendChild(e); }
    e.classList.toggle('ppuk', !!c.ppuk); cardOf.set(+c.uid, c);
  }
  // 직전에 새로 만든 패는 이전 위치가 없어 이동 효과를 끄거나 강제로 그릴 필요가 없다.
  placeFloor();
}
/** 지금 화면에 있는 패만 빈칸 없이 다시 모은다. 엔진 바닥은 보지 않는다(맞추는 일은 syncFloor) */
export function refloor() { placeFloor(); }
const spots = [];
/** 백귀 칸의 가운데. 칸은 움직이지 않으니 처음 한 번만 재고 기억한다(잴 때마다 2~3ms 든다) */
export function ghostAt(i) {
  if (game?.yeomraP2 || game?.trueYeomraP2) return { x: 640, y: 195 };
  const c = gEls[i]; if (!c) return { x: 640, y: 74 }; let s = spots[i]; if (!s || s.c !== c) { const r = lrect(c); if (!r.w) return { x: r.cx, y: r.cy }; s = spots[i] = { c, x: r.cx, y: r.cy }; } return { x: s.x, y: s.y };
}
/** 움직임이 끝나거나 제 시간이 지나면 넘어간다. 화면이 버벅여도 판이 늘어지지 않는다 */
const done = (an, ms) => Promise.race([an.finished.catch(() => {}), new Promise((r) => setTimeout(r, ms / spd() + 40))]).then(() => { try { an.finish(); } catch (err) { /* 이미 걷힌 움직임 */ } });
/** 백귀가 손을 뻗는 몸짓 — 자기 칸에서 담요 쪽으로 움찔한다 */
function lunge(i, delay = 0, at = null) {
  const c = gEls[i]; if (!c) return; const p = at || ghostAt(i), dx = 640 - p.x, dy = 380 - p.y, d = Math.hypot(dx, dy) || 1; c.style.zIndex = 4;
  c.animate([{ transform: 'none', filter: 'none' }, { transform: `translate(${(dx / d) * 11}px, ${(dy / d) * 11}px) scale(1.16)`, filter: 'brightness(1.7)' }, { transform: 'none', filter: 'none' }], { duration: 240 / spd(), delay: delay / spd(), easing: 'ease-out' }).finished.then(() => { c.style.zIndex = ''; }, () => {});
}
/** 백귀들이 패를 깐다. 전부 0.35초 안에 끝난다. 소리는 부르는 쪽(events.js)이 낸다 */
export async function dropFloor(cards = [], by = []) {
  const floor = $('#floor'); const who = Array.isArray(by) ? by : cards.map(() => by); const nodes = [];
  for (const c of cards) { hold.drop.delete(c.uid); claim(c.uid); let e = $(`.card[data-uid="${c.uid}"]`, floor); if (!e) { e = makeCard(c); e.style.transition = 'none'; e.style.visibility = 'hidden'; floor.appendChild(e); } nodes.push(e); }
  if (!nodes.length) return; const pos = placeFloor(); void floor.offsetWidth; const gap = Math.min(40, 110 / nodes.length);
  await Promise.all(nodes.map((e, k) => { const p = pos.get(+e.dataset.uid), g = ghostAt(who[k]); e.style.transition = ''; const dx = g.x - (FX + p.left + CW / 2), dy = g.y - (FY + p.top + CH / 2);
    e.style.visibility = ''; lunge(who[k], k * gap); return done(e.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 70 : -70}deg) scale(.34)` }, { transform: `translate(${dx * 0.08}px, ${dy * 0.08}px) rotate(${p.rot * 2}deg) scale(1.16)`, offset: 0.78 }, { transform: `rotate(${p.rot}deg) scale(1)` }], { duration: 170 / spd(), delay: (k * gap) / spd(), easing: 'cubic-bezier(.3,.5,.4,1)', fill: 'backwards' }), 170 + k * gap); }));
}
/** 바닥패가 백귀 칸으로 빨려 간다. 전부 0.35초 안에 끝난다 */
export async function takeFloor(uids = [], by) {
  const floor = $('#floor'); const g = ghostAt(by); const nodes = uids.map((u) => $(`.card[data-uid="${u}"]`, floor)).filter(Boolean); for (const u of uids) { hold.keep.delete(u); const k = floorSlots.indexOf(u); if (k >= 0) floorSlots[k] = null; }
  if (nodes.length) { lunge(by); const gap = Math.min(30, 90 / nodes.length);
    await Promise.all(nodes.map((e, k) => { const r = lrect(e); e.style.zIndex = 9; return done(e.animate([{ transform: `rotate(var(--rot)) scale(1)` }, { transform: `translate(${(r.cx - g.x) * 0.05}px, ${(r.cy - g.y) * 0.05}px) scale(1.12)`, offset: 0.25 }, { transform: `translate(${g.x - r.cx}px, ${g.y - r.cy}px) rotate(${g.x > r.cx ? 80 : -80}deg) scale(.3)`, opacity: 0.7 }], { duration: 190 / spd(), delay: (k * gap) / spd(), easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }), 190 + k * gap).then(() => e.remove()); }));
    const c = gEls[by]; if (c) c.animate([{ filter: 'brightness(2) saturate(1.6)' }, { filter: 'none' }], { duration: 300 / spd() }); }
  placeFloor();
}

// ── 백귀들의 한 바퀴 ──
const LAP = 1750; // 한 바퀴의 길이(ms). 몇 명이 치든 넘지 않는다
/** 바닥이 어떻게 바뀌는지 끝까지 미리 셈해 시간표를 짠다. 비워 둔 자리에 새 패가 앉으므로 남은 패는 움직이지 않는다 */
function lapPlan(plays, lead, len = LAP) {
  const cards = new Map(cardOf), units = [], where = new Map(), free = [], landed = new Map(), acts = []; let most = 0;
  for (const u of floorSlots) { if (u == null || loose.has(+u)) continue; const c = cards.get(+u), pile = c && c.ppuk && units.find((x) => x.month === c.month); const x = pile || { k: units.length, month: c && c.ppuk ? c.month : 0, l: [] }; if (!pile) units.push(x); x.l.push(+u); where.set(+u, x); }
  const first = units.map((x) => ({ ...x, l: [...x.l] })); most = units.length; let cur = 0, end = 0;
  const steps = plays.flatMap((p) => [[p.card, p.takes, 0], [p.flip, p.flipTakes, 1]].filter((x) => x[0]).map(([card, takes, deck]) => ({ i: p.i, card, deck, tie: deck && p.bound ? p.bonus || [] : [], big: lead.has(p), takes: (takes || []).filter((u) => u !== card.uid) })));
  const bigs = steps.filter((x) => x.big).length, gapBig = bigs ? Math.min(250, 1250 / bigs) : 0, gap = Math.max(4, Math.min(70, (len - 450 - bigs * gapBig) / Math.max(1, steps.length - bigs)));
  for (const st of steps) {
    const fly = st.big ? 170 : 130, u = +st.card.uid; cards.set(u, st.card); let land = cur + fly; for (const t of st.takes) land = Math.max(land, (landed.get(+t) || 0) + 50);
    const on = st.takes.map((t) => where.get(+t)).find(Boolean); let k;
    if (st.takes.length) { k = on ? on.k : 0; st.leave = land + (st.big ? 150 : 60); for (const t of st.takes) { const x = where.get(+t); if (!x) continue; where.delete(+t); x.l.splice(x.l.indexOf(+t), 1); if (!x.l.length) free.push({ k: x.k, at: st.leave + 30 }); } }
    else {
      let x = st.card.ppuk && [...where.values()].find((y) => (y.month || cards.get(y.l[0])?.month) === st.card.month);
      if (!x) { const f = free.shift(); if (f) land = Math.max(land, f.at); x = { k: f ? f.k : most++, month: 0, l: [] }; }
      x.l.push(u); if (st.card.ppuk) x.month = st.card.month; where.set(u, x); k = x.k; landed.set(u, land); st.j = x.l.length - 1; st.n = x.l.length;
    }
    Object.assign(st, { k, fly, land, start: land - fly }); acts.push(st); cur = Math.max(cur, st.start) + (st.big ? gapBig : gap); end = Math.max(end, st.leave ? st.leave + 190 : land + 110);
  }
  const rest = [...new Set(where.values())].sort((a, b) => a.k - b.k).flatMap((x) => x.l), z = Math.min(1, len / Math.max(1, end));
  return { first, most, steps: acts, rest, z, end: end * z };
}
/** 백귀가 낸 보너스패: 친 자리에 잠깐 깔렸다가 그 칸으로 돌아간다 */
function lapBonus(cards, g, at, v) {
  cards.slice(0, 4).forEach((c, j) => { const f = el('div', 'flycard lapcard'), T = 430 / v; f.style.cssText = `left:${g.x - 26}px;top:${g.y - 39}px;width:52px;height:78px;background-image:url('${cardImg(c)}')`; $('#stage').appendChild(f); const m = `translate(${at.x - g.x + 20 + j * 13}px, ${at.y - g.y + 22 + j * 8}px)`;
    f.animate([{ transform: 'scale(.6)' }, { transform: m, offset: 0.3 }, { transform: m, offset: 0.6 }, { transform: 'scale(.5)', opacity: 0.4 }], { duration: T, delay: (j * 40) / v, easing: 'ease-in-out', fill: 'both' }); setTimeout(() => f.remove(), T + (j * 40) / v + 20); });
}
function lapLine(a, b, ms) { const n = el('i', 'lapline'), dx = b.x - a.x, dy = b.y - a.y; n.style.cssText = `left:${a.x}px;top:${a.y}px;width:${Math.hypot(dx, dy)}px;rotate:${Math.atan2(dy, dx)}rad`; $('#stage').appendChild(n); n.animate([{ transform: 'scaleX(0)', opacity: 1 }, { transform: 'scaleX(1)', opacity: 1, offset: 0.35 }, { transform: 'scaleX(1)', opacity: 0 }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => n.remove(), ms + 20); }
/** 한 바퀴를 재생한다. 백귀 칸에서 날아와 내리치고, 짝이면 함께 그 칸 앞으로 가져가 잠깐 펼쳐 보인다. 다 끝난 바닥은 엔진과 맞춘다 */
export async function lapFloor(plays, { len = LAP, lead = new Set(), fast = () => false, gone = () => false, slam, took, extra = [], away = [] } = {}) {
  syncFloor(); const floor = $('#floor'), P = lapPlan(plays, lead, len), plan = floorPlan(P.most), z = P.z, node = (u) => $(`.card[data-uid="${u}"]`, floor), rate = () => (spd() * (fast() ? 2 : 1)) / z, laid = new Set(), deck = lrect($('#deck'));
  for (const x of P.first) x.l.forEach((u, j) => { const e = node(u); if (e) putFloor(e, seatOf(plan[x.k], u, j, x.l.length)); });
  { const pos = new Map(); for (const x of P.first) x.l.forEach((u, j) => pos.set(+u, seatOf(plan[x.k], u, j, x.l.length))); tieSeats([...loose.keys()].filter((u) => pos.has(loose.get(u).on)), pos); for (const u of loose.keys()) { const e = node(u); if (e && pos.has(u)) putFloor(e, pos.get(u)); } }
  const more = new Map(); for (const x of extra) { if (!more.has(x.i)) more.set(x.i, []); more.get(x.i).push(x.card); }
  const spots = new Map(), seat = (i) => spots.get(i); for (const st of P.steps) if (!spots.has(st.i)) spots.set(st.i, ghostAt(st.i)); // 자리와 크기를 미리 재 둔다. 패를 날리는 도중에 재면 그때마다 화면 전체 배치를 다시 셈해 멈칫한다
  const mid = (p) => ({ x: FX + p.left + CW / 2, y: FY + p.top + CH / 2 }), todo = [];
  for (const st of P.steps) {
    const u = +st.card.uid; let e, p;
    todo.push([st.start * z, () => {
      const on = st.takes.map(node).find(Boolean); p = seatOf(plan[st.k], u, st.j || 0, st.n || 1); if (on) p = { ...p, left: parseFloat(on.style.left) + 16, top: parseFloat(on.style.top) + 12, rot: 7 };
      node(u)?.remove(); e = makeCard(st.card); e.style.transition = 'none'; e.classList.toggle('lapsmall', !st.big); putFloor(e, p); e.style.zIndex = st.big ? 11 : 9; floor.appendChild(e); const at = mid(p), g = st.deck ? { x: deck.cx, y: deck.cy } : seat(st.i), dx = g.x - at.x, dy = g.y - at.y; if (!st.deck) lunge(st.i, 0, seat(st.i)); if (st.big) lapLine(seat(st.i), at, (st.fly + 260) / rate()); // 위험한 놈: 얼굴에서 패까지 줄 하나
      e.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(${dx > 0 ? 60 : -60}deg) scale(${st.deck ? 0.7 : 0.36})` }, { transform: `translate(${dx * 0.12}px, ${dy * 0.12 - 16}px) rotate(${p.rot}deg) scale(${st.big ? 1.5 : 1})`, offset: 0.76 }, { transform: `rotate(${p.rot}deg) scale(1)` }], { duration: st.fly / rate(), easing: 'cubic-bezier(.35,.4,.5,1)' });
    }]);
    todo.push([st.land * z, () => { if (!e) return; hold.drop.delete(u); e.style.transition = ''; if (!st.takes.length) { e.style.zIndex = p.z || ''; laid.add(u); } if (st.big) e.animate([{ scale: 1.3 }, { scale: 0.96, offset: 0.7 }, { scale: 1 }], { duration: 130 / rate() }); slam?.(st, mid(p)); st.tie.forEach((c, j) => { const old = node(c.uid), b = old || makeCard(c), q = { left: p.left + (28 - j * 24) * p.s, top: p.top + (32 - j * 5) * p.s, rot: p.rot + 9 - j * 9, s: p.s * 0.78, z: 6 + j }; hold.drop.delete(c.uid); loose.set(c.uid, { on: u, turn: game.pan.turn }); putFloor(b, q); if (!old) floor.appendChild(b); b.animate([{ scale: 1.5, opacity: 0.4 }, { scale: 1, opacity: 1 }], { duration: 150 / rate() }); }); const b = more.get(st.i); if (b) { more.delete(st.i); lapBonus(b, seat(st.i), mid(p), rate()); } }]);
    if (st.takes.length) todo.push([st.leave * z, () => {
      const g = seat(st.i), l = [...new Set([...st.takes, ...tiedTo(st.takes)].map(node)), e].filter(Boolean), cx = 640 - g.x, cy = 380 - g.y, d = Math.hypot(cx, cy) || 1, side = Math.abs(cx) / 640 > Math.abs(cy) / 360, stay = st.big ? 620 : 0, fly = st.big ? 190 : 230, sc = st.big ? 0.62 : 0.26, /* 나머지는 멈추지 않고 제 칸으로 흘러 들어간다 */ T = (fly + stay + 120) / rate();
      const to = side ? { x: g.x + Math.sign(cx) * (st.big ? 58 : 44), y: g.y } : { x: g.x, y: g.y + Math.sign(cy) * (st.big ? 64 : 50) }; lunge(st.i, 0, seat(st.i));
      l.forEach((n, j) => { const c = mid({ left: parseFloat(n.style.left), top: parseFloat(n.style.top) }), r = { cx: c.x, cy: c.y }, fs = parseFloat(n.style.getPropertyValue('--fs')) || 1, w = CW * fs, h = CH * fs, f = el('div', 'flycard lapcard'); f.style.cssText = `left:${r.cx - w / 2}px;top:${r.cy - h / 2}px;width:${w}px;height:${h}px;background-image:${n.classList.contains('back') ? `url('${art('assets/cards/back.png')}')` : n.style.backgroundImage}`; $('#stage').appendChild(f); const from = n.classList.contains('lapsmall') ? 'scale(.56)' : st.big ? 'none' : 'scale(.8)'; laid.delete(+n.dataset.uid); hold.keep.delete(+n.dataset.uid); loose.delete(+n.dataset.uid); n.remove();
        const o = (j - (l.length - 1) / 2) * w * sc * 0.72, x = to.x + o - r.cx, y = to.y - r.cy, a = `translate(${x}px, ${y}px) scale(${sc})`; f.animate([{ transform: from }, { transform: a, offset: fly / (fly + stay + 120) }, { transform: a, opacity: 1, offset: (fly + stay) / (fly + stay + 120) }, { transform: `translate(${g.x - r.cx}px, ${g.y - r.cy}px) scale(.16)`, opacity: 0.3 }], { duration: T, easing: 'ease-out', fill: 'forwards' }); setTimeout(() => f.remove(), T + 20); });
      setTimeout(() => { if (!gone()) took?.(st); }, fly / rate());
    }]);
  }
  todo.push([P.end, () => {}]); todo.map((x, n) => (x[2] = n)); todo.sort((a, b) => a[0] - b[0] || a[2] - b[2]); let now = 0, was = performance.now();
  for (const [at, fn] of todo) { // 시계로 잰다. 화면이 버벅이면 밀린 것을 한꺼번에 따라잡는다
    while (now < at) { await new Promise((r) => setTimeout(r, Math.max(1, (at - now) / (rate() * z)))); if (gone()) return; const t = performance.now(); now += (t - was) * rate() * z; was = t; } fn();
  }
  for (const pl of plays) { for (const c of [pl.card, pl.flip]) if (c) hold.drop.delete(c.uid); for (const c of pl.bonus || []) hold.drop.delete(c.uid); for (const u of [...(pl.takes || []), ...(pl.flipTakes || []), ...(pl.ties || [])]) { hold.keep.delete(u); hold.keep.delete(+u); } }
  pickBonus(away).forEach((e) => e.remove()); { for (const n of $$('.lapsmall', floor)) { n.classList.remove('lapsmall'); n.animate([{ scale: 0.56, opacity: 0.82 }, { scale: 1.06, opacity: 1, offset: 0.7 }, { scale: 1 }], { duration: 200 / spd(), easing: 'ease-out' }); } const live = new Set([...game.pan.floor.flatMap((f) => (f.tied || []).map((c) => c.uid)), ...game.pan.floor.map((c) => c.uid), ...laid.keys()]); for (const u of [...loose.keys()]) if (!live.has(u)) pickBonus([u]).forEach((e) => e.remove()); } floorSlots = [...P.rest, ...loose.keys()]; syncFloor(); for (const u of laid) node(u)?.animate([{ filter: 'none' }, { filter: 'brightness(1.35) drop-shadow(0 0 7px #ffd25a)', offset: 0.3 }, { filter: 'none' }], { duration: 620 / spd() }); // 새로 깔린 패가 한 번 함께 빛난다
}

// ───────────────────────── 손패 ─────────────────────────
const handKeys = ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0','Minus','Equal','BracketLeft','BracketRight','Backslash'];
export const handIndex = code => handKeys.indexOf(code);
let focusU = null, hoverU = null;
/** live: 연쇄가 도는 동안. 엔진의 손은 이미 끝 상태라 화면에 있는 패(.linkgo 는 떠나는 중)로 부채를 접고 편다. 떠난 칸에는 뒷면 한 장이 잠깐 비쳐 어디서 나갔는지 보인다 */
let seats = new Map();
export function layoutHand(live = false) {
  const pan = game && game.pan; const all = $$('#hand .card'); const cards = live ? all.filter((e) => !e.classList.contains('linkgo')) : pan ? all.filter((e) => pan.hand.some((c) => c.uid === +e.dataset.uid)) : all; const n = cards.length;
  if (live && !vfx.calm) { const now = new Set(cards.map((e) => e.dataset.uid)); for (const [u, s] of seats) if (!now.has(u)) { const h = el('i', 'hand-gap'); h.style.cssText = s; $('#hand').appendChild(h); h.animate([{ opacity: .75 }, { opacity: 0, scale: .82 }], { duration: 420 / spd(), easing: 'ease-in', fill: 'forwards' }); setTimeout(() => h.remove(), 440 / spd()); } }
  // 폭을 다시 나눈다: 보너스패는 이름과 효과가 들어가게 보통 화투보다 반쯤 넓다. 많이 쥘수록 부채를 덜 눕혀 아래쪽의 달 이름이 가리지 않는다
  const CWH = 74, big = cards.map((e) => e.classList.contains('mybonus')), pack = Math.max(0, Math.min(1, (n - 10) / 5)), room = HAND_WIDTH - CWH - 30 - 18 * (1 - pack), nb = big.slice(0, -1).filter(Boolean).length, nm = Math.max(0, n - 1 - nb);
  let sb = Math.min(72, Math.max(28, (room / Math.max(1, nm + nb * 1.5)) * 1.5)); if (nb && nm * 17 + nb * sb > room) sb = Math.max(20, (room - nm * 17) / nb); const maxStep = n <= 2 ? 94 : n === 3 ? 90 : 67; const sm = nm ? Math.min(maxStep, (room - nb * sb) / nm) : 0, step = big.map((b) => (b ? sb : sm)), len = step.slice(0, -1).reduce((x, y) => x + y, 0);
  const tilt = Math.min(2.4, (20 - 13 * pack) / Math.max(1, n - 1)), arc = Math.min(1.9, (12 - 7 * pack) / Math.max(1, (n - 1) / 2)); let x = (HAND_WIDTH - CWH - len) / 2; $('#hand').classList.toggle('tight', sm > 0 && sm < 33); $('#hand').classList.toggle('sparse', n > 0 && n <= 3);
  $('#hand').classList.toggle('ferry-tight',!!pan?.ferry && sm>0 && sm<48);
  cards.forEach((e, i) => { const off = i - (n - 1) / 2; e.style.left = x + 'px'; x += step[i]; e.style.top = 17 + Math.abs(off) * arc + 'px'; e.style.zIndex = 10 + i; e.style.transform = `translateX(var(--sx, 0px)) rotate(${off * tilt}deg)`; e.style.setProperty('--r', off * tilt + 'deg'); { const a = (off * tilt * Math.PI) / 180; e.style.setProperty('--dip', Math.max(0, 18.2 + Math.abs(off) * arc - 37 * Math.sin(a) - 22.2 * Math.cos(a)).toFixed(1) + 'px'); } /* 누운 패의 왼쪽 아래가 화면 밑으로 내려간 만큼. 달과 효과 글을 그만큼 올린다 */ e.classList.toggle('open', i === n - 1); e.style.setProperty('--strip', (i < n - 1 ? Math.min(CWH, step[i] + 5) : CWH) + 'px'); const no = e.querySelector('.no'); const s = '1234567890-=[]\\'[i] || ''; if (no && no.textContent !== s) no.textContent = s; if (no) e.classList.toggle('nokey', !s); if (no && no.hidden !== !s) no.hidden = !s; });
  seats = new Map(cards.map((e) => [e.dataset.uid, `left:${e.style.left};top:${e.style.top};rotate:${e.style.getPropertyValue('--r')}`])); spread();
}
/** 올린 패의 옆 패들이 좌우로 비켜선다. 가까운 패일수록 많이. 그림만 옮기고, 눌리는 자리는 쉬는 자리 그대로다 */
function spread() {
  const l = $$('#hand .card'), u = litU ?? focusU, k = u == null ? -1 : l.findIndex((e) => +e.dataset.uid === u), at = l.map((e) => parseFloat(e.style.left) || 0), n = l.length, R = k < 0 ? 0 : Math.min(30, (at[n - 1] - at[k]) * 0.35), L = k < 0 ? 0 : Math.min(16, (at[k] - at[0]) * 0.35);
  l.forEach((e, i) => { const v = k < 0 || i === k ? 0 : i > k ? R * (1 - (i - k - 1) / Math.max(1, n - k - 1)) : -L * (1 - (k - i - 1) / Math.max(1, k)); if (e._sx !== v) { e._sx = v; e.style.setProperty('--sx', v.toFixed(1) + 'px'); } });
}
/** keep: 이번 연출에서 곧 나갈 패. 엔진의 손에는 이미 없어도 제 차례까지 남긴다 */
export function syncHand(keep = null) {
  const scr = $('#scr-battle');
  if (scr?.classList.contains('halmae-empty-hold')) { $('#hand').innerHTML = ''; return; }
  const halmaePending = !!scr?.classList.contains('halmae-pending');
  const pan = game.pan; if (syncHand.pan !== pan) { syncHand.pan = pan; focusU = holdU = lockU = null; } // 새 판이면 고르던 것을 잊는다(패 번호는 런마다 다시 1부터다)
  const hand = $('#hand'); const have = new Map($$('.card', hand).map((e) => [+e.dataset.uid, e]));
  const visibleHand = halmaePending ? pan.hand.filter((c) => have.has(c.uid)) : pan.hand;
  const ids = new Set(visibleHand.map((c) => c.uid));
  for (const [u, e] of have) if (!ids.has(u) && !keep?.has(u)) e.remove();
  let at = 0;
  const curSkin = activeCardSkin();
  for (const c of visibleHand) {
    let e = have.get(c.uid);
    if (e && (e._face !== c.id || e._skin !== curSkin || e.classList.contains('faceless') !== !!c.faceless)) { // 런이나 스킨이 바뀌면 기존 손패 그림을 교체한다
      e.remove(); e = null; }
    if (!e) { e = makeCard(c); e.appendChild(el('kbd', 'no')); e.addEventListener('pointerenter', (ev) => { if (!ev.isTrusted && !PK.ask) hoverCard(c.uid, e); }); e.addEventListener('pointerleave', (ev) => { if (!ev.isTrusted && !PK.ask) linger(); }); e.addEventListener('click', (ev) => { if (!ev.detail) tryPlay(c.uid); }); }
    e.classList.remove('queued'); e.style.visibility = ''; if (hand.children[at] !== e) hand.insertBefore(e, hand.children[at] || null); at++;
  }
  layoutHand(); markHints();
  if (focusU != null && !ids.has(focusU)) focusU = null; setFocus(focusU);
  if (litU != null && !ids.has(litU)) litU = null; const under = ptr.on && !PK.ask && focusU == null ? handAt(ptr.x, ptr.y) : null; if (press == null && under !== litU) setLit(under);
  const h = litU != null && !busy && press == null ? cardEl(litU) : null; if (h) hoverCard(litU, h, true); else if (focusU == null && press == null) hoverCard(null);
}
// ── 손패 가리키기와 누르기 ──
// 들린 패는 커서 밑에서 움직인다. 브라우저에게 "커서 밑의 패"를 물으면 화면이 밀릴 때 옆 패가 잡히므로, 쉬고 있는 부채꼴의 자리로 직접 셈한다.
const HX = 361, HY = 573, HAND_WIDTH = 615; // #hand 의 무대 좌표
// 자동 보충 직후 정지할 자리. 손패의 회전축은 높이의 120%여서 중심은 축보다 77.7px 위에 있다.
// 보충패 착지와 불꽃이 향할 자리. 이미 움직이는 패가 손에서 날아가는 순간의 출발점은 화면에서 읽는다.
export function handLanding(e){
  if(!e.style.left.endsWith('px')||!e.style.top.endsWith('px'))return lrect(e);
  const a=(parseFloat(e.style.getPropertyValue('--r'))||0)*Math.PI/180;
  const sx=parseFloat(e.style.getPropertyValue('--sx'))||0;
  return {cx:HX+parseFloat(e.style.left)+37+sx+77.7*Math.sin(a),
          cy:HY+parseFloat(e.style.top)+133.2-77.7*Math.cos(a)};
}
let litU = null, seenU = null, press = null; const ptr = { on: false, x: 0, y: 0 };
const cardEl = (u) => $(`#hand .card[data-uid="${u}"]`);
// #stage는 Safe-Area 이동(offX/offY)과 scale이 적용되므로 실제 화면 사각형 기준으로 좌표를 환산한다.
const stageXY = (ev) => { const r = stageRect(); return [(ev.clientX - r.left) / scale, (ev.clientY - r.top) / scale]; };
const samePt = (x, y, d = 0.5) => ptr.on && Math.abs(x - ptr.x) < d && Math.abs(y - ptr.y) < d;
/** 들려 올라간 패가 차지하는 자리 (CSS 의 rotate(--r) translateY(-34px) scale(1.14), 축은 50% 120%). pad 만큼 넉넉히 본다 */
function raised(u, x, y, pad = 0) {
  const e = cardEl(u); if (!e) return false; const a = (-parseFloat(e.style.getPropertyValue('--r')) || 0) * Math.PI / 180, dx = x - HX - parseFloat(e.style.left) - 37, dy = y - HY - parseFloat(e.style.top) - 133.2;
  const px = (dx * Math.cos(a) - dy * Math.sin(a)) / 1.14, py = (dx * Math.sin(a) + dy * Math.cos(a) + 34) / 1.14 + 133.2; return Math.abs(px) <= 37.5 + pad && py >= -1 - pad && py <= 112 + pad;
}
/** 지금 이 순간 그려진 모양(들리거나 내려오는 도중이어도)이 그 점을 덮는가 */
function drawnAt(u, x, y) {
  const e = cardEl(u); if (!e) return false; const c = getComputedStyle(e), t = c.translate === 'none' ? [0, 0] : c.translate.split(' ').map(parseFloat), m = c.transform === 'none' ? new DOMMatrix() : new DOMMatrix(c.transform);
  m.m13 = m.m23 = m.m43 = m.m31 = m.m32 = m.m34 = 0; m.m33 = 1; // 기울어 보이는 모양을 화면 위의 자리로 되돌린다
  const q = m.inverse().transformPoint(new DOMPoint(x - HX - parseFloat(e.style.left) - 37 - t[0], y - HY - parseFloat(e.style.top) - 133.2 - (t[1] || 0))); const qx = q.x / q.w, qy = q.y / q.w; return Math.abs(qx) <= 37 && qy >= -133.2 && qy <= -22.2;
}
/** holdU: 커서가 오기 전부터 솟아 있던 패(화살표로 고른 패, 길잡이가 든 패). 커서가 그 그림을 벗어날 때까지 그 패가 임자다 */
let holdU = null, lockU = null, lockT = 0;
/** 길잡이가 비춘 패. 길잡이가 떠서 focusCard 를 되풀이해 부르는 동안만 산다. 그동안 다른 손패는 못 낸다 */
export const lockedCard = () => { const t = $('#tut'); return lockU != null && t && !t.hidden && performance.now() - lockT < 1500 && cardEl(lockU) ? lockU : null; };
/** 무대의 그 점에 있는 손패. 쉬는 자리에서 맨 위에 보이는 패가 먼저, 그다음이 들린 패와 이름표 */
function handAt(x, y) {
  const L = lockedCard(); if (L != null) return raised(L, x, y, 8) ? L : null; const H = PK.ask ? null : holdU ?? focusU; if (H != null && raised(H, x, y)) return H;
  const l = $$('#hand .card').reverse().filter((n) => PK.ask || focusU == null || +n.dataset.uid !== focusU); // 화살표로 든 패가 비운 자리는 그 밑에 보이는 패의 것이다
  const box = (e, up, down, half = 37) => {
    const a = (-parseFloat(e.style.getPropertyValue('--r')) || 0) * Math.PI / 180, dx = x - HX - parseFloat(e.style.left) - 37 - (focusU != null ? e._sx || 0 : 0), dy = y - HY - parseFloat(e.style.top) - 133.2 + (e.classList.contains('best') ? 15 : 0); // 화살표로 든 패 옆은 비켜선 자리가 보이는 자리다
    const px = dx * Math.cos(a) - dy * Math.sin(a), py = dx * Math.sin(a) + dy * Math.cos(a) + 133.2; return Math.abs(px) <= half && py >= -up && py <= 111 + down;
  };
  const wide = $('#hand')?.classList.contains('sparse') && !$('#hand .card.mybonus');
  const half = wide ? (l.length <= 2 ? 47 : 45) : 37.8;
  const e = l.find((n) => box(n, 0.8, 0.8, half)); if (e) return +e.dataset.uid; const top = litU ?? focusU; if (top != null && raised(top, x, y)) return top;
  const t = l.find((n) => { const g = n.querySelector('.tag'); return box(n, 2, 30, Math.max(39, half)) || (g && box(n, 24, 0, Math.max(37, g.offsetWidth / 2 + 1))); }); return t ? +t.dataset.uid : null; // 테두리 1픽셀과 이름표, 패 밑동까지 받아 준다
}
const drawn = { v: null, c: new MessageChannel() }; drawn.c.port1.onmessage = () => { seenU = drawn.v; }; // 그리기 바로 다음에 온다
// 올린 패: 커서 쪽으로 기울고 빛이 한 번 스친다. 기울기는 화면 흔들림을, 빛은 번쩍임을 끄면 없다
const GLEAM = el('i', 'gleam', '<b></b>'); let gleamU = null;
function gleam(u) { if (u === gleamU) return; gleamU = u; const e = u == null || vfx.calm ? null : cardEl(u); if (e) e.appendChild(GLEAM); else GLEAM.remove(); }
function lean(x, y) {
  const e = litU != null ? cardEl(litU) : null; if (!e) return; if (!meta.settings.shake) { e.style.removeProperty('--tx'); e.style.removeProperty('--ty'); return; } const c = (v) => Math.max(-1, Math.min(1, v)), kx = c((x - HX - parseFloat(e.style.left) - 37) / 42), ky = c((y - HY - parseFloat(e.style.top) - 20) / 62);
  e.style.setProperty('--ty', (kx * 13).toFixed(1) + 'deg'); e.style.setProperty('--tx', (-ky * 5).toFixed(1) + 'deg');
}
function syncHandAria() {
  for (const e of $$('#hand .card')) {
    const uid = +e.dataset.uid;
    const isLit = litU != null && uid === litU;
    const isFoc = focusU != null && uid === focusU;
    e.setAttribute('aria-pressed', isLit || isFoc ? 'true' : 'false');
    if (isLit && isMobile) e.setAttribute('aria-description', '한 번 더 누르면 낸다');
    else e.removeAttribute('aria-description');
  }
}
function syncHandLockAria() {
  const hand = $('#hand'); if (!hand) return;
  const locked = hand.classList.contains('locked');
  for (const e of $$('#hand .card')) {
    const off = locked || e.classList.contains('tied');
    if (off) { e.setAttribute('aria-disabled', 'true'); e.setAttribute('tabindex', '-1'); }
    else { e.removeAttribute('aria-disabled'); e.setAttribute('tabindex', '0'); }
  }
}
new MutationObserver(syncHandLockAria).observe($('#hand'), { attributes: true, attributeFilter: ['class'], childList: true });
/** 밝힐 패를 바꾼다. seenU 는 실제로 화면에 그려진 뒤에야 따라온다 */
function setLit(u) {
  litU = u; gleam(u);
  for (const e of $$('#hand .card')) e.classList.toggle('lit', u != null && +e.dataset.uid === u);
  syncHandAria();
  spread(); requestAnimationFrame(() => { drawn.v = litU; drawn.c.port2.postMessage(0); });
}
function light(u) { if (PK.ask || press != null || u === litU) return; if (u == null) { setLit(null); const L = lockedCard(); if (L != null) setFocus(L); linger(); return; } if (u === focusU) holdU = u; setFocus(null); setLit(u); hoverCard(u, cardEl(u)); }
/** 끝 패는 들리고 내려오는 동안 제자리를 비운다. 그 밑에 전투 바탕만 있으면 손패 상자 밖이어도 손패로 친다 (창·단추 위는 아니다) */
const onHand = (ev, x, y) => { const t = ev.target, tyBox = $('#ty-confirm'), ycBox = $('#yc-confirm'); const gateClosedRecently = (b) => b && (!b.hidden || (Number(b.dataset.closedAt || 0) > 0 && performance.now() - Number(b.dataset.closedAt) < 250)); if (!t.closest || $('#hand')?.inert || gateClosedRecently(tyBox) || gateClosedRecently(ycBox)) return false; if (lockedCard() != null) return !t.closest('button') && handAt(x, y) != null; if (t.closest('#hand')) return true; return y > HY && (t.matches('#stage, #scr-battle') || !!t.closest('#cap-row, #score-plate, #table')) && !t.closest('button') && !$('#stage.deciding') && !$('#scr-battle').classList.contains('modal') && !!(game && game.pan && game.pan.phase === 'play') && handAt(x, y) != null; };
window.addEventListener('pointermove', (ev) => { if (!ev.isTrusted || press != null) return; const [x, y] = stageXY(ev); if (samePt(x, y)) return; if (holdU != null && !raised(holdU, x, y)) holdU = null; if (!onHand(ev, x, y)) { ptr.on = false; light(null); return; } ptr.on = true; ptr.x = x; ptr.y = y; light(handAt(x, y)); lean(x, y); }, true); // 패가 움직여서 생긴 신호(커서는 그대로)는 받지 않는다
document.documentElement.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch' && press == null) { ptr.on = false; holdU = null; light(null); } });
/** 누른 순간에 낼 패를 정한다. 터치 기기에서는 첫 탭으로 패를 들어 미리보고, 같은 패를 한 번 더 탭하거나 위로 끌어 낸다 */
window.addEventListener('pointerdown', (ev) => {
  if (ev.button || press != null) return; const [x, y] = stageXY(ev);
  if (!onHand(ev, x, y)) {
    if (ev.pointerType === 'touch' && litU != null && !ev.target.closest?.('#floor .card.pair')) light(null);
    return;
  }
  const still = samePt(x, y, 3); let u = !still || PK.ask ? null : litU ?? (focusU != null && raised(focusU, x, y) ? focusU : null); u ??= handAt(x, y);
  if (!PK.ask && seenU != null && seenU !== u && game && game.pan && game.pan.hand.some((c) => c.uid === seenU) && (lockedCard() ?? seenU) === seenU && drawnAt(seenU, x, y)) u = seenU;
  const wasLit = litU ?? focusU;
  ptr.on = ev.pointerType === 'mouse'; ptr.x = x; ptr.y = y; if (u == null) return;
  if (!PK.ask && u !== litU && (u !== focusU || ev.pointerType === 'touch')) {
    setFocus(null); setLit(u); hoverCard(u, cardEl(u), true);
    if (ev.pointerType === 'touch' && u !== wasLit) {
      haptic(10);
      const ce = cardEl(u);
      if (ce && !meta.settings.lowSpec && !isReducedMotion()) {
        ce.classList.remove('tap-pulse'); void ce.offsetWidth; ce.classList.add('tap-pulse');
        setTimeout(() => ce.classList.remove('tap-pulse'), 260);
      }
    }
  }
  dragCard(cardEl(u), u, ev, wasLit);
}, true);
/** 뗄 때까지 임자는 바뀌지 않는다. 마우스는 1클릭 즉시 내기, 터치는 1탭 미리보기 → 2탭 내기(또는 1동작 위로 드래그 내기) */
function dragCard(e, uid, ev, wasLit = null) {
  if (!e) return;
  if (e?._spring) { e._spring.cancel(); e._spring = null; }
  const id = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY, isTouch = ev.pointerType === 'touch', can = !!(game && game.pan && game.pan.phase === 'play');
  const tableEl = $('#table');
  const cancelEl = $('#drag-cancel');
  const startY = stageXY(ev)[1]; let moved = false, over = false, inCancel = false, cancelReady = startY < 612, cachedPairs = null, cachedOptsRef = null, prevDx = 0, prevDy = 0, velX = 0, velY = 0, dragRot = 0, curMagX = 0, curMagY = 0, magNode = null, dragMiss = false; press = uid; try { e.setPointerCapture(id); } catch (err) { /* 이미 뗀 손 */ }
  const hideCancelZone = () => {
    inCancel = false;
    e.classList.remove('drag-canceling');
    if (cancelEl) { cancelEl.hidden = true; cancelEl.classList.remove('armed', 'onboarding'); const sp = $('span', cancelEl); if (sp) sp.textContent = '여기로 내려 취소'; }
  };
  const clearMag = () => { if (magNode) { magNode.classList.remove('mag-lock'); magNode = null; } };
  const pairHit = (x, y) => {
    if (!PK.opts) return -1;
    if (!cachedPairs || cachedOptsRef !== PK.opts) {
      cachedOptsRef = PK.opts;
      cachedPairs = PK.opts.map((o) => { const pe = pairEl(o); return pe ? lrect(pe) : null; });
    }
    return cachedPairs.findIndex((r) => r && x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8);
  };
  const move = (m) => {
    if (m.pointerId !== id) return;
    if (moved && (!game?.pan || game.pan.phase !== 'play' || busy)) {
      end({ pointerId: id, type: 'pointercancel', clientX: x0, clientY: y0, pointerType: ev.pointerType });
      return;
    }
    const dx = (m.clientX - x0) / scale, dy = (m.clientY - y0) / scale; if (!can || (!moved && Math.hypot(dx, dy) < (isTouch ? 14 : 10))) return;
    if (!moved) {
      moved = true; prevDx = dx; prevDy = dy; velX = 0; velY = 0; dragRot = 0; curMagX = 0; curMagY = 0; clearTimeout(PK.t); if (PK.uid !== uid) hoverCard(uid, e, true);
      e.style.removeProperty('--tx'); e.style.removeProperty('--ty');
      e.classList.add('drag');
      if (cancelEl) {
        cancelEl.hidden = false;
        cancelEl.classList.toggle('onboarding', (meta.stats?.runs || 0) < 3 && (game?.round || 1) <= 3);
      }
      cachedOptsRef = PK.opts;
      cachedPairs = PK.opts ? PK.opts.map((o) => { const pe = pairEl(o); return pe ? lrect(pe) : null; }) : null;
      const dragPv = game ? publicTable(game).preview(uid, { odds: false }) : null;
      dragMiss = !!(dragPv && dragPv.kind === 'none' && !dragPv.self && !dragPv.call);
    }
    const vx = dx - prevDx, vy = dy - prevDy; prevDx = dx; prevDy = dy;
    velX = velX * 0.5 + vx * 0.5; velY = velY * 0.5 + vy * 0.5;
    dragRot = Math.max(-14, Math.min(14, dragRot * 0.65 + vx * 0.55));
    e.style.setProperty('--drag-rot', dragRot.toFixed(1) + 'deg');
    const [x, y] = stageXY(m); const nextOver = (x > 200 && x < 1085 && y > 190 && y < 565) || dy < -42;
    if (isTouch && nextOver && !over) haptic(6);
    over = nextOver; e.classList.toggle('drag-ready', over); tableEl?.classList.toggle('dropon', over);
    tableEl?.classList.toggle('drop-miss', over && dragMiss);
    // Grok R26 TOP 3: 화면 하단 15%(y >= 612) 드래그 취소 영역 — 진입 시 황동 점선 강조 + 축소 + 1회 선택 햅틱
    // 취소 영역은 손패 아래쪽과 겹친다: 영역 안에서 잡은 패는 한 번 벗어나거나 20px(무대 끝 가까이에서는 10px) 더 내려야 켜진다
    if (!cancelReady && (y < 612 || y >= startY + 20 || (y >= 692 && y >= startY + 10))) cancelReady = true;
    const nextCancel = !over && cancelReady && y >= 612;
    if (nextCancel !== inCancel) {
      inCancel = nextCancel;
      e.classList.toggle('drag-canceling', inCancel);
      if (cancelEl) {
        cancelEl.classList.toggle('armed', inCancel);
        const sp = $('span', cancelEl);
        if (sp) sp.textContent = inCancel ? '놓으면 취소' : '여기로 내려 취소';
      }
      if (inCancel) { haptic(6, 0); audio.hover?.(); }
    }
    // Fresh QA #10 M3: 모바일 엄지 위 오프셋(-56px)·데스크톱(-34px) 시각 위치와 바닥 짝 히트박스를 정렬
    const hitY = y - (isTouch ? 48 : 24);
    const k = pairHit(x, hitY); if (k !== PK.at && PK.opts && !PK.ask) { PK.at = k; paintPairs(); }
    const nextMag = over && k >= 0 && PK.opts?.[k] ? pairEl(PK.opts[k]) : null;
    if (nextMag !== magNode) {
      clearMag();
      if (nextMag) { nextMag.classList.add('mag-lock'); magNode = nextMag; if (isTouch) haptic(5); }
    }
    let tMagX = 0, tMagY = 0;
    if (over && k >= 0 && cachedPairs?.[k]) {
      const pr = cachedPairs[k], cx = pr.x + pr.w / 2, cy = pr.y + pr.h / 2;
      const rx = pr.w / 2 + 8, ry = pr.h / 2 + 8;
      const dist = Math.hypot((x - cx) / rx, (hitY - cy) / ry);
      const tent = Math.max(0, 1 - dist);
      tMagX = (cx - x) * 0.16 * tent;
      tMagY = (cy - hitY) * 0.16 * tent;
    }
    curMagX += (tMagX - curMagX) * 0.35;
    curMagY += (tMagY - curMagY) * 0.35;
    e.style.translate = `${(dx + curMagX).toFixed(1)}px ${(dy + curMagY).toFixed(1)}px`;
  };
  const onBlur = () => end({ pointerId: id, type: 'pointercancel', clientX: x0, clientY: y0, pointerType: ev.pointerType });
  const on = [['pointermove', move], ['pointerup', end], ['pointercancel', end], ['blur', onBlur]]; for (const [t, f] of on) window.addEventListener(t, f, true);
  let ended = false;
  function end(m) {
    if (ended || m.pointerId !== id) return;
    if (m.type === 'pointerup') { move(m); if (ended) return; }
    ended = true;
    for (const [t, f] of on) window.removeEventListener(t, f, true); tableEl?.classList.remove('dropon', 'drop-miss'); clearMag(); hideCancelZone();
    const [x, y] = stageXY(m); press = null; ptr.x = x; ptr.y = y; ptr.on = m.pointerType === 'mouse' && handAt(x, y) != null;
    if (!moved) {
      if (m.type === 'pointerup' && can) {
        if (isTouch && wasLit !== uid && !PK.ask) {
          audio.hover?.(); haptic(8);
          return; // 터치 첫 탭: 패를 들어 올려 힌트와 바닥 짝을 보여 주고 유지
        }
        if (isTouch) haptic(14);
        tryPlay(uid);
      }
      if (!ptr.on) light(null);
      return;
    }
    e.classList.remove('drag', 'drag-ready');
    e.style.removeProperty('--drag-rot');
    const back = (spring = false) => {
      if (e._spring) { e._spring.cancel(); e._spring = null; }
      const from = e.style.translate;
      e.style.translate = '';
      if (spring && from && !vfx.calm && !vfx.reduced && !vfx.lowSpec && !QA && e.isConnected) {
        const rest = getComputedStyle(e).translate;
        const to = rest && rest !== 'none' ? rest : '0px 0px';
        e._spring = e.animate([{ translate: from }, { translate: to }], { duration: 165 / spd(), easing: 'cubic-bezier(.22,1.32,.36,1)' });
        e._spring.finished.then(() => { if (e._spring) e._spring = null; }, () => {});
      }
    };
    if (m.type !== 'pointerup' || !over || !game?.pan || game.pan.phase !== 'play') { back(true); if (PK.ask) return; setLit(null); hoverCard(null); if (ptr.on) light(handAt(x, y)); return; }
    const briskThrow = velY < -7 && !meta.settings.lowSpec && !isReducedMotion();
    if (briskThrow) {
      e.style.setProperty('--throw-rot', (Math.sign(velX || 1) * Math.min(8, Math.max(2, Math.abs(velX) * 0.5))).toFixed(1) + 'deg');
      e.classList.add('throwing');
      setTimeout(() => { e.classList.remove('throwing'); e.style.removeProperty('--throw-rot'); }, 240);
    }
    if (isTouch) haptic(briskThrow ? 18 : 14);
    const slow = () => { if (!busy) back(false); else setTimeout(() => back(false), 900 / spd()); }; if (!busy && PK.uid !== uid) { hoverCard(uid, e, true); cachedPairs = null; } const k = pairHit(x, y - (isTouch ? 48 : 24)); setLit(null); // 날아가는 연출이 놓은 자리에서 시작하게 잠깐 그대로 둔다
    if (!busy && k >= 0) { takePair(k); slow(); } else if (!busy && askPair(uid)) back(true); else { onPlay(uid); slow(); }
  }
}
/** 이 패를 내면 점수판이 어떻게 되는지. 셈은 엔진(playPreview)이 하고 화면은 읽기만 한다. 덱에서 뒤집힐 패만 모른다. about = 강탈이 터진다("약") */
export function previewPlay(uid, take = null) {
  const pan = game.pan; const c = pan && pan.hand.find((x) => x.uid === uid), opt = take == null ? {} : { take }; const table = c && publicTable(game), pv = c && table.preview(uid, opt); if (!pv) return null;
  if (c.faceless || pv.kind === 'unknown') return { pv, c, unknown: true };
  const r = (c.bonus?table:aimForPreview(table)).playPreview(uid, opt); if (!r) return null;
  return { pv, c, tg: pan.floor.filter((f) => pv.targets.includes(f.uid)), p: r.pan, sc: r.sc, about: !!r.steal, asks: !!r.asks };
}
/** 고를 짝 가운데 권하는 것: 점수, 깨는 백귀 수, 패의 값 순서. v = 짝마다 [점수, 깨는 수, 엔진이 고른 것] */
function rankPairs(uid, l) {
  const R = rivals(), v = l.map((o) => { const f = game.pan.floor.find((c) => c.uid === o.uid), q = previewPlay(uid, o.uid); return [q && q.sc ? q.sc.total : 0, R.filter((g) => g.plan && f && !f.hidden && wants(g.plan, f)).length, o.best ? 1 : 0]; });
  return { v, top: v.map((x, k) => k).sort((a, b) => v[b][0] - v[a][0] || v[b][1] - v[a][1] || v[b][2] - v[a][2])[0] };
}
/** 이 손패로 권하는 짝. 고를 것이 없으면 null */
function takeOf(uid) { if (onPlay.length < 2 || !game.choices || (meta.settings.askPair === false && !game.pan.hand.some(h=>h.uid===uid&&h.wildGwang)) || covered(game.pan)) return null; const l = game.choices(uid); return l && l.length > 1 ? l[rankPairs(uid, l).top].uid : null; }
/** 추천 패. 솟는 패, 스페이스, 길잡이가 모두 이 셈(엔진의 botPickCard)을 쓴다. take = 함께 권하는 짝 */
export function bestPick() { const b = game && game.pan && game.pan.phase === 'play' ? botPickCard(publicTable(game)) : null; return b ? { uid: b.uid, take: takeOf(b.uid) } : null; }
/** 짝 없이 내도 쪽이 틀림없이 나는가 (주술 세트, 거울에 비친 짝, 여우 꼬리). 옛 엔진이면 주술 세트만 안다 */
const calls = (q) => (q.pv.odds ? q.pv.kind === 'none' && q.pv.odds.jjok >= 1 : !!q.pv.call && deckMonths()[q.c.month] > 0);
/** 열끗·띠가 몇 장부터 점수인가. 갈래 세트가 켜지면 줄어든다 */
const fromN = (nm) => (game.hasSet?.(nm) && REL.SV?.[nm]?.min) || 5;
/** 추천하는 까닭 한마디. top = 손패 가운데 가장 크게 오르는 점수 */
function whyBest(q, up, top) {
  if (!q) return ''; if (q.unknown) return '얼굴 없음'; if (q.pv.odds?.ppuk>=1) return '뻑 확정'; if (q.pv.kind === 'bonus') { const b = BONUS_BY_ID[q.c.id]; return b && q.pv.ready && actsOf(b).length ? DO[(b.base?.length ? b.base : b.do)[0].act].name : `피 ${q.pv.pi ?? q.c.piValue}장`; } const k = q.pv.kind, name = k === 'bomb' ? '폭탄! ' : k === 'sweep' ? '싹쓸이 ' : '', pts = up > 0 ? `${name}${q.about ? '약 ' : ''}+${fmt(up)}점` : ''; if (pts && (up >= top || name)) return pts;
  if(q.c.wildGwang)return q.pv.kind==='sweep'?'광 + 바닥 '+q.pv.targets.length+'장':q.pv.self?'광 1장':'광 + 짝 선택';
  if (k === 'none') return q.pv.self ? (q.c.type === 'gwang' ? '내 광!' : '내 피!') : q.pv.blank || q.c.blank ? '헛패 · 뒤집기' : q.pv.curse || q.c.curse ? '저주 버리기' : calls(q) ? '쪽!' : '버릴 패'; if (knows('brk')) {
    const rival=rivals().find(g=>g.plan&&eaten(q).some(x=>wants(g.plan,x)));
    if(rival)return (rival.i+1)+'번 견제';
  } const s = steps(q)[0]; return s && s.r >= 0.3 ? s.t.replace(/^광 /, '삼광 ') : pts || name.trim() || (s ? s.t.replace(/^광 /, '삼광 ') : '먹기');
}
/** 재생이 도는 동안의 추천 셈. 엔진은 재생에 앞서 이미 다 셈을 마쳤으므로, 보너스가 잇달아 뽑혀 손패를 여러 번 맞춰도 한 번만 셈한다.
 * 판의 모습(sig)이 조금이라도 다르면 버린다. 재생이 시작되면 한가한 틈에 패 한 장씩 미리 셈해 둔다. 미리 못 한 것은 그 자리에서 셈하니, 추천이 늦거나 틀리지 않는다 */
let calc = null;
const hintSig = () => { const p = game.pan; return [p.turn, p.phase, p.go, p.chain, p.stolenPi, p.steals, p.deck.length, p.bonus?.length || 0, p.bPlus || 0, p.bX || 1, p.nextPi || 1, p.piX || 1, game.nyang, game.target, meta.settings.askPair, p.hand.map((c) => c.uid + c.id + (c.faceless ? 'x' : '')), p.floor.map((c) => c.uid + (c.hidden ? 'x' : '')), Object.values(p.cap).map((l) => l.length), (game.talismans || []).map((t) => t.uid + t.id + ':' + (t.n || 0) + (t.asleep ? '-' : ''))].join('|'); };
const memo = () => { if (!calc) return null; if (calc.g !== game || calc.pan !== game.pan) return (calc = null); const s = hintSig(); if (calc.sig !== s) { calc.sig = s; calc.pv = new Map(); calc.pick = undefined; } return calc; };
const hintOf = (uid) => { const m = memo(); if (!m) return previewPlay(uid, takeOf(uid)); if (!m.pv.has(uid)) m.pv.set(uid, previewPlay(uid, takeOf(uid))); return m.pv.get(uid); };
const pickOf = () => { const m = memo(); if (!m) return bestPick(); if (m.pick === undefined) m.pick = bestPick(); return m.pick; };
export function holdHints(on) {
  calc = on && game && game.pan ? { g: game, pan: game.pan, sig: '', pv: new Map(), pick: undefined } : null; const mine = calc; if (!mine || !window.requestIdleCallback || !meta.settings.hint || game.pan.phase !== 'play') return;
  const l = [...game.pan.hand.map((c) => () => hintOf(c.uid)), pickOf], step = () => { if (calc !== mine || !memo() || game.pan.phase !== 'play') return; l.shift()(); if (l.length) requestIdleCallback(step); }; requestIdleCallback(step);
}
const firstMoves = () => freshRun() && game.mode==='normal' && !game.stake && game.round===1 &&
  game.pan.turn<3 && !game.pan.go && !meta.tutorialDone && !meta.tutSeen?.off;
// 묶인 패, 가려진 패, 폭탄은 이 안내로 단순화하지 않는다.
// 이미 추천을 계산할 때 고른 take가 있을 때만 직접 선택을 안내한다.
function openingTargets(c,pv,manual){
  if(!c?.month||c.faceless||c.bonus||c.wild||c.curse||!firstMoves()||covered(game.pan)||
      pv?.kind!=='match'||pv.targets?.length!==1||pv.self)return null;
  const same=game.pan.floor.filter(f=>f.month===c.month&&!f.hidden);
  if(!same.length||same.length>2||same.some(f=>f.faceless||f.ppuk||f.tied?.length))return null;
  const target=same.findIndex(f=>f.uid===pv.targets[0]);
  if(target<0||same.length===2&&!pv.ttadakChance)return null;
  const nodes=same.map(f=>$('#floor .card[data-uid="'+f.uid+'"]'));
  if(nodes.some(n=>!n||n.matches('.back,.faceless,.beneath')))return null;
  const choose=same.length===2&&manual&&meta.settings.askPair!==false;
  return {two:same.length===2,choose,nodes:choose?nodes:[nodes[target]],card:same[target]};
}
function openingMatch(q,take) {
  if(!q||q.unknown)return '';
  const c=q.c, plan=openingTargets(c,q.pv,take!=null);
  if(!plan)return '';
  if(plan.two){
    for(const n of plan.nodes)n.classList.add('opening-match');
    return c.month+'월 · 한 장 '+(plan.choose?'선택':'자동');
  }
  const t=plan.card,node=plan.nodes[0];
  const kind=x=>x.type==='pi' ? (x.piValue===2?'쌍피':'피') :
    x.type==='gwang'?'광':x.type==='yeol'?'열끗':x.type==='tti'?'띠':'';
  const hand=kind(c), floor=kind(t);
  if (!hand || !floor) return '';
  node.classList.add('opening-match');
  return c.month+'월 짝 · '+hand+' + '+floor;
}
export function askCoveredBomb() {
  if (busy || !game?.pan || game.pan.phase !== 'play' || PK.ask || $('dialog[open]')) return;
  const pan = game.pan, cards = coveredBombCards(game);
  if (!cards.length) return;
  hoverCard(null); closeTips();
  chooseCoveredBomb(cards, uid => {
    if (!busy && pan === game?.pan && coveredBombCards(game).some(c=>c.uid===uid)) onPlay(uid,{ decided:true, bomb:true });
  });
}
$('#covered-bomb').addEventListener('click',askCoveredBomb);
function ferryLabel(e,tied,candidate) {
  let rope=e.querySelector('.ferry-tag');
  if(!tied&&!candidate){rope?.remove();return;}
  if(!rope){rope=el('span','ferry-tag');e.appendChild(rope);}
  // 패를 포갰을 때에도 드러나는 왼쪽에만 놓는다. 이번에 묶인 패가 다음 후보이기도 하면 둘 다 보인다.
  const status=tied?(candidate?'both':'bound'):'next';
  if(rope.dataset.status===status)return;
  rope.dataset.status=status;
  rope.replaceChildren();
  if(tied)rope.appendChild(el('span','bound','묶임'));
  if(candidate)rope.appendChild(el('span','next','후보'));
}
function showFerryPlan(uid) {
  const p=game?.pan;
  if(!p?.ferry||game.stake!==2||!game.isFinal)return;
  const c=uid!=null&&p.phase==='play'&&p.hand.find(x=>x.uid===uid);
  const plan=c&&!c.bonus&&!c.faceless&&!game.tied(uid)?hintOf(uid)?.p:null;
  const candidates=ferryCandidates(game,plan);
  for(const e of $$('#hand .card')){
    const id=+e.dataset.uid;
    ferryLabel(e,game.tied(id),candidates.includes(id));
  }
}
/** 짝이 있는 패는 빛나고, 추천하는 한 장은 까닭을 달고 솟아오른다 */
export function markHints() {
  paintKeys();
  $('#covered-bomb').hidden = !coveredBombCards(game).length;
  paintMonths(); // 설정을 바꾸면 이 함수가 불린다
  const pan = game.pan; if (!pan) return; const on = meta.settings.hint && pan.phase === 'play'; const cards = $$('#hand .card'); const before = on ? game.score() : null, now = before?.total ?? 0; let gain = 0; const seen = new Set(); const pvs = new Map(); brkHid = false;
  if (on) for (const e of cards) { const q = hintOf(+e.dataset.uid); if (!q) continue; pvs.set(e, q); if (q.sc) gain = Math.max(gain, q.sc.total - now); }
  const pick = on ? pickOf() : null, best = pick ? cards.find((e) => +e.dataset.uid === pick.uid) || null : null, bq = pvs.get(best), R = on ? rivals().filter((g) => g.plan) : [];
  // 공개된 짝의 미리보기만 활용한다. 뒤집을 패와 상대의 행동은 포함하지 않는다.
  const chase = on && pan.go && !game.askBlock?.() ? Math.max(0,askNeed()-ownOf(game.score())) : 0;
  const possible = q => !!(chase && q?.asks && !q.unknown && !covered(pan) && q?.sc?.own >= askNeed());
  for(const n of $$('#floor .card.opening-match'))n.classList.remove('opening-match');
  // r321 KEI L-21 완치: 바닥 같은 달 >=2장 단순 카운트(84% 일반 match 오탐) 금지 -> 엔진 preview kind==='sweep'||'bomb' + targets만 sweep-ready
  const sweepFloorUids = new Set();
  if (on) {
    for (const q of pvs.values()) {
      if (q?.pv && (q.pv.kind === 'sweep' || q.pv.kind === 'bomb') && Array.isArray(q.pv.targets)) {
        for (const tid of q.pv.targets) sweepFloorUids.add(tid);
      }
    }
  }
  for (const fn of $$('#floor .card')) {
    fn.classList.toggle('sweep-ready', on && sweepFloorUids.has(+fn.dataset.uid));
  }
  clearMonthPair();
  const lesson = on ? openingMatch(bq,pick?.take) : '';
  // 추천 및 폭탄 안내와 부딪히지 않는 대안만 손패 위에 띄운다. 나머지는 개별 풀이에서 확인한다.
  const occupied=[], alternatives=[];
  const visible=on&&!chase&&!lesson&&!covered(pan);
  const handIsLocked = pan.phase !== 'play' || busy || !!$('#hand')?.classList.contains('locked');
  for (const e of cards) {
    const uid = +e.dataset.uid, tied = game.tied(uid), off = tied || handIsLocked;
    ferryLabel(e,tied,!tied&&pan.ferryNext?.includes(uid));
    e.classList.toggle('ferry-tied', tied);
    e.setAttribute('role', 'button');
    e.setAttribute('tabindex', off ? '-1' : '0');
    if (off) e.setAttribute('aria-disabled', 'true'); else e.removeAttribute('aria-disabled');
    const q = pvs.get(e); const k = q && q.pv.kind; let tag = null;
    const cardObj = q?.c || pan.hand.find((h) => h.uid === uid);
    if (cardObj) {
      const cname = cardObj.faceless ? '가려진 패' : cardObj.bonus ? `보너스패 ${cardObj.name || ''}` : `${cardObj.month ? `${cardObj.month}월 ` : ''}${cardObj.name || '화투패'}`;
      const actState = tied ? '묶임 · 낼 수 없음' : k === 'bomb' ? '폭탄 가능' : k === 'sweep' ? '싹쓸이 가능' : k === 'match' ? '짝 맞춤 가능' : k === 'bonus' ? '바로 사용 가능' : '내기';
      e.setAttribute('aria-label', `${cname.trim()} · ${actState}`);
    }
    const wrapped=isSplitBonus(q?.c?.id) && !game.bojagiTargets().length;e.classList.toggle('wrap-wait',!!wrapped);
    e.classList.toggle('ready', k === 'bonus' && !wrapped && !!q.pv.ready); e.classList.toggle('self', !!q && !!q.pv.self); e.classList.toggle('can', !!q && !q.pv.self && (k !== 'none' || calls(q)) && k !== 'unknown' && k !== 'bonus'); e.classList.toggle('dim', !!q && k === 'none' && !q.pv.self && !calls(q) && e !== best); e.classList.toggle('best', e === best); e.classList.toggle('rec-card', e === best); e.classList.toggle('sweep-ready', on && (k === 'sweep' || k === 'bomb'));
    const name = k === 'bomb' ? '폭탄!' : k === 'sweep' ? '싹쓸이' : ''; const key = name && q.c.month ? name + q.c.month : e.dataset.uid;
    if (e === best) tag = whyBest(bq, bq && bq.sc ? bq.sc.total - now : 0, gain) || null; else if (name && !seen.has(key) && !(best && bq && bq.c.month === q.c.month) && !(best && Math.abs(parseFloat(best.style.left) - parseFloat(e.style.left)) < 104)) tag = name; seen.add(key);
    if (lesson && e===best) tag=lesson;
    e.classList.toggle('opening-hand',!!lesson&&e===best);
    e.classList.toggle('go-point',possible(q)&&!tied);
    if (chase && e === best) tag='족보 '+fmt(chase)+'점 더'+(possible(q)?' · ＋ 표시 후보':'');
    let brk = !!q && k !== 'unknown' && !!q.tg && R.length > 0 && eaten(q).some((x) => R.some((g) => wants(g.plan, x))); if (brk && !knows('brk')) { brk = false; brkHid = true; } const mark = e.querySelector('.brk'); if (mark && !brk) mark.remove(); else if (brk && !mark) e.appendChild(el('span', 'brk', '깨기')); // 내면 백귀의 족보가 깨지는 패
    const finish=visible&&setFinish(game,before,q);
    const cue=visible&&!tied?charmMoveCue(game,before,q):null;
    const isWarn=cue?.tone==='warn';
    e.classList.toggle('charm-warn',isWarn);
    const wmark=e.querySelector('.cwarn');
    if(wmark&&(!isWarn||wmark.textContent!==cue.badge))wmark.remove();
    if(isWarn&&!e.querySelector('.cwarn'))e.appendChild(el('span','cwarn',cue.badge));
    if(finish&&!finish.choice&&!tied){
      // 나란한 두 패는 모두 판 점수 증가량을 표시하고, 족보 원점수는 풀이에서만 구분한다.
      const delta=q.sc.total-now;
      if(delta>0){
        const label=finish.name+' · '+(q.about?'약 ':'')+'+'+fmt(delta)+'점';
        if(e===best&&tag?.startsWith('+'))tag=label;
        else if(!tag&&e!==best)alternatives.push({e,label,warn:false});
      }
    } else if (cue?.badge && !isWarn && !tag && e!==best) {
      alternatives.push({e,label:cue.badge,warn:false});
    }
    if(tag)occupied.push({x:parseFloat(e.style.left),size:tag.length});
    const old = e.querySelector('.tag:not(.set-move)'), cls = 'tag' + (k === 'bomb' ? '' : ' gold'); if (old && (old.textContent !== tag || old.className !== cls)) old.remove(); if (tag && !old?.isConnected) e.appendChild(el('span', cls, tag));
  }
  const badges=new Map();
  for(const {e,label,warn} of alternatives){
    const x=parseFloat(e.style.left);
    if(!Number.isFinite(x)||occupied.some(t=>!Number.isFinite(t.x)||Math.abs(t.x-x)<42+8*(label.length+t.size)))continue;
    occupied.push({x,size:label.length});
    badges.set(e,{label,warn});
  }
  for(const e of cards){
    const item=badges.get(e),label=item?.label,cls='tag '+(item?.warn?'warn':'gold')+' set-move',old=e.querySelector('.set-move');
    if(old&&(old.textContent!==label||old.className!==cls))old.remove();
    if(label&&!old?.isConnected)e.appendChild(el('span',cls,label));
  }
  const handLocked = pan.phase !== 'play' || busy;
  $('#hand').classList.toggle('locked', handLocked);
  if (handLocked) for (const e of cards) e.setAttribute('aria-disabled', 'true');
  syncHandAria();
  paintMore();
}
/** 보너스를 낸 뒤에도 내 차례다: 화투를 낼 때까지 한 장 더 내라고 붙잡아 말한다 */
function paintMore() { const p = game && game.pan, on = !!p && p.phase === 'play' && !busy && (p.chain || 0) > 0, n = $('#more-play'); if (n.hidden === on) n.hidden = !on; }
/** 이 패를 내면 내가 먹는 패들. 가려진 바닥패는 모르므로 뺀다 */
const eaten = (q) => (q.pv.self ? [q.c] : q.pv.kind === 'none' ? [] : (q.pv.handUids ? game.pan.hand.filter((h) => q.pv.handUids.includes(h.uid)) : [q.c]).concat(q.tg.filter((f) => !f.hidden)));
const SETS = [['고도리', 'yeol', [2, 4, 8], (c) => c.bird, 'godori'], ['홍단', 'tti', [1, 2, 3], (c) => c.ribbon === 'hong', 'hong'], ['청단', 'tti', [6, 9, 10], (c) => c.ribbon === 'cheong', 'cheong'], ['초단', 'tti', [4, 5, 7], (c) => c.ribbon === 'cho', 'cho']];
/** 이 패를 먹으면 족보까지 몇 장째가 되는가. 다 찬 것에 가까운 순서 */
function steps(q, only = null) {
  const cap = game.pan.cap, eat = eaten(q), see = only ? [only] : eat, out = []; const add = (nm, n, of) => { if (n < of) out.push({ nm, t: `${nm} ${n}/${of}`, r: n / of }); };
  for (const [nm, t, ms, ok, key] of SETS) if (see.some((c) => c.type === t && ok(c))) { if(key==='godori'&&game.cnt('shears'))continue; const all = cap[t].concat(eat).filter(ok); add(nm, ms.filter((m) => all.some((c) => c.month === m)).length, setNeed(game,key)); }
  for (const [t, nm, of] of [['gwang', '광', 3], ['yeol', '열끗', fromN('열끗')], ['tti', '띠', fromN('띠')]]) { const k = eat.filter((c) => c.type === t).length; if (k && see.some((c) => c.type === t)) add(nm, cap[t].length + k, of); }
  const k = eat.reduce((a, c) => a + (c.type === 'pi' ? c.piValue || 1 : 0), 0); if (k && see.some((c) => c.type === 'pi')) { const s = game.score(); add('피', s.pi + k, 10); }
  return out.sort((a, b) => b.r - a.r);
}
/** 그 족보를 채우면 무엇이 좋은가 한마디. 부적과 보스 룰까지 넣어 실제로 셈해 본다 */
function goalWorth(q, nm) {
  if (nm === '피') return '열 장부터 점수'; if (nm === '열끗' || nm === '띠') return `${fromN(nm) === 5 ? '다섯' : fromN(nm) === 3 ? '세' : fromN(nm)} 장부터 점수`; const set = SETS.find((x) => x[0] === nm), cap = { ...q.p.cap };
  if (set) { const [, t, ms, ok] = set; cap[t] = cap[t].concat(CARDS.filter((c) => c.type === t && ok(c) && ms.includes(c.month) && !cap[t].some((x) => x.month === c.month && ok(x)))); }
  else cap.gwang = cap.gwang.concat(CARDS.filter((c) => c.type === 'gwang' && !c.rain && !cap.gwang.some((x) => x.id === c.id)).slice(0, Math.max(0, 3 - cap.gwang.length)));
  const l = calcScore({ ...q.p, cap }, game.relics).lines.find((e) => (set ? e.label === nm : e.key === 'gwang')); // 족보에는 배수가 없다. 점수만 말한다
  const threshold=set&&setNeed(game,set[4])===2?'두 종류면':set?'세 종류면':'셋이면';
  return l ? `${threshold} ${set ? '' : l.label + ' '}+${l.pts}점` : '';
}
/** 점수가 줄 때 가장 크게 빠지는 까닭 한마디 */
function whyDown(a, b) {
  const key = (x) => `${x.kind}|${x.key}|${x.tuid ?? ''}`, B = new Map(b.steps.map((x) => [key(x), x])); let top = null, lost = 0;
  for (const x of a.steps) { const y = B.get(key(x)), l = x.kind === 'x' ? x.v / (y ? y.v : 1) - 1 : (x.v - (y ? y.v : 0)) / Math.max(1, x.kind === 'plus' ? a.mult : x.kind === 'pts' ? a.base : a.total); if (l > lost + 1e-6) { lost = l; top = { x, y }; } }
  return top ? `${ga(top.x.label)} ${top.y ? '약해진다' : top.x.src === 'jokbo' ? '사라진다' : '꺼진다'}` : '';
}
const minus = (n) => '−' + fmt(Math.abs(n));
/** 폭탄은 모두에게서 뜯지 않는다(몫 0.6, 해골과 부적으로 는다). 엔진의 강탈을 그림자 판에서 몇 번 돌려 몇 명이 뜯기는지 어림한다 */
const reach = { key: '', v: '' };
const ironWarning = () => game.ironLeft ? '쇠귀가 다음 강탈을 막음 · 빗장 ' + game.ironLeft + '개' : '';
function bombReach() {
  if (game.ironLeft) return ironWarning();
  const n = game.alive.filter((g) => g.pi > 0).length;
  if (!n) return '지금은 뺏을 피 없음';
  const key = [game.seed, game.round, game.overtime, game.pan.turn, game.target, game.aimPin, n, game.pan.steals, game.pan.per, game.skull?.n, (game.talismans || []).map((t) => t.id+(t.asleep?'!':''))].join();
  if (reach.key === key) return reach.v;
  let hit = 0, pct = 0;
  const T = 6;
  try {
    const aimed=aimForPreview(game);
    for (let k = 0; k < T; k++) {
      const sh = aimed._shadow(true), ev = [];
      sh.rng.s = (sh.rng.s + 7919 * (k + 1)) >>> 0;
      sh._steal(ev, 'bomb');
      const steal=ev.find(e=>e.t==='steal');
      hit += (steal?.hits.length || 0) / T;
      if(steal?.bombDraw?.eligible===n)pct=steal.bombDraw.pct;
    }
  } catch { hit = 0; pct = 0; }
  reach.key = key;
  const base = pct ? '피 있는 '+n+'명 · 기본 각 '+pct+'%로 1장' : '';
  const expected=hit<.5?'피 강탈 시도':'약 '+Math.round(hit)+'명 강탈';
  return reach.v = [base,expected,burning(game)?'강탈하면 불길 3턴으로 초기화':''].filter(Boolean).join(' · ');
}
/** 뒤집기의 확률. 엔진이 부적까지 셈해 준다. 옛 엔진이면 덱의 비율 */
function oddsOf(q) { const o = q.pv.odds; if (o) return o; const p = q.c.month ? deckMonths()[q.c.month] / Math.max(1, game.pan.deck.length) : 0; return { jjok: calls(q) ? 1 : p, ppuk: p, ttadak: p, by: calls(q) ? ['주술 세트'] : [] }; }
/** 그 확률을 한마디로. 0과 1은 틀림없는 값이라 까닭을 적고, 나머지는 1~99% 로 적는다 */
function flipSay(o, k, rest = '') {
  const txt = flipOdds(o,k,rest);
  return game.ironLeft && (k === 'jjok' || k === 'ttadak' && !o.last) && o[k] > 0 ? txt + ' · ' + ironWarning() : txt;
}
function flipOdds(o, k, rest) {
  const p = o[k], by = o.by || [], sure = p >= 1, never = p <= 0, n = `${Math.max(1, Math.min(99, Math.round(p * 100)))}%`, has = (x) => by.includes(x), good = (t) => `<b class="up">${t}</b>`;
  const seen = has('mirror') ? '거울에 비친 다음 패가 ' : '', fox = has('foxtail') ? '<b>여우 꼬리</b>가 짝을 뒤집어 ' : '';
  if (k === 'jjok') return sure ? (has('주술 세트') ? `<b>주술 세트</b>로 덱이 짝을 내준다. ${good('쪽!')}` : seen ? `${seen}짝이다. ${good('쪽!')}` : fox ? `<b>여우 꼬리</b>가 짝을 불러온다. ${good('쪽!')}` : `덱에 남은 화투가 모두 같은 달이다. ${good('쪽!')}`) : never ? (seen ? `${seen}짝이 아니다` : fox ? `<b>여우 꼬리</b>는 바닥패의 짝을 뒤집는다. 쪽은 안 난다` : '덱에 짝이 없어 쪽은 안 난다') : `뒤집어 쪽이 날 확률 ${n}`;
  if (k === 'ttadak' && o.last) return '마지막 차례에는 네 장을 먹어도 따닥 강탈은 없다';
  if (k === 'ttadak') return sure ? `${seen ? `${seen}같은 달이다. ` : fox}${good(`남은 ${rest}까지 따닥!`)}` : never ? (seen ? `${seen}다른 달이라 따닥은 안 난다` : '따닥은 안 난다') : `${fox}남은 ${rest}까지 따닥 확률 ${n}`;
  return has('gourd') ? '<b>호리병</b>이 뻑을 막는다' : sure ? `<b class="up down">${seen ? `${seen}같은 달이다. 뻑이 난다!` : '뻑이 난다!'}</b>` : never ? (seen ? `${seen}다른 달이라 뻑은 안 난다` : fox ? '<b>여우 꼬리</b>가 다른 짝을 뒤집어 뻑은 안 난다' : '뻑 걱정은 없다') : `뻑 위험 ${n}`;
}
/** 보너스패 한 장의 한 줄: 이름, 하는 일, 지금 들어올 피. 조건이 아직 안 맞으면 피만 들어온다고 말한다 */
// 첫손에 받았던 패가 더미로 돌아와도 새 인스턴스에는 옛 꼬리표를 붙이지 않는다.
function openingSource(uid) {
  const item=game.pan.firstBonus?.cards?.find(x=>x.uid===uid);
  return item?.source==='bell'?'요령 부적 추가':item?.source==='draw'?'첫손 추첨':'';
}
function bonusHint(c) {
  if (isSplitBonus(c.id)) return !game.bojagiTargets().length ? '<b>빌린 패를 아껴 두자</b> 지금은 한 장만 깔린 달이 없다. 다른 패부터 내자.' : `<b>할머니의 분열 폭탄</b> <span class="split-how">바닥에 한 장뿐인 달을 골라 네 장을 먹는다. </span>${bombReach()} · ${bombFactor(game.pan)} · 헛패 없음`;
  const b = BONUS_BY_ID[c.id], f = game.bonusInfo ? game.bonusInfo(c.uid) : null, pi = f ? f.pi : c.piValue; if (!b) return `<b>${c.name}</b> 피 ${pi}장. 내고 한 장 더 친다`;
  let text = b.text;
  if (b.first) text = text.replace(LEAD_RULE, '') + '. 같은 묶음이 없으면 다른 보너스패를 부른다. 뽑지 못하면 낼 수 있는 화투 한 장이 저절로 나간다.';
  if (actsOf(b).some(d=>d.act==='ear')) text=text.replaceAll('('+CHAIN.earMin+'번까지)', '('+Math.max(CHAIN.earMin,game.setTimes(b.set))+'번까지)');
  const money=actsOf(b).find(d=>d.act==='nyang');
  if (money) text=text.replace(money.n.toLocaleString('ko-KR')+'냥',fmt(game._money(money.n))+'냥');
  const now=f&&!f.full&&b.do.length ? '<span class="hint-2 bad">지금은 '+(b.base.map(quickBonusAction).join(' · ')||'피만 받는다')+'</span>' : '';
  const from=b.first?'첫손 고정':openingSource(c.uid);
  return '<b>'+b.name+(from?' · '+from:'')+'</b> · <b class="up">피 '+pi+'장</b> '+text+now;
}
export function jokboHint(uid, take = null) {
  // 이 패를 내면 얻는 것 한 줄
  { const c = game.pan.hand.find((x) => x.uid === uid); if (c && !c.faceless && (BONUS_BY_ID[c.id] || (c.bonus && isBonus(c)))) return bonusHint(c); }
  const q = previewPlay(uid, take); if (!q) return ''; const { pv, c } = q; const pan = game.pan;
  if (q.unknown) return '<b>달걀귀신 · 얼굴 없는 패</b>　이 패를 내면 월과 종류가 드러난다';
  if(c.month&&covered(game.pan))return `<b>${c.month}월 ${c.name}</b> 공개된 패만 보면 ${q.tg.length?'바닥에 짝이 있다':'짝이 없다'} · 가린 패에 따라 달라진다`;
  if (pv.blank || c.blank) return '<b>헛패</b> 폭탄으로 먼저 낸 몫이다. 내면 덱만 한 장 뒤집는다';
  if (pv.curse || c.curse) return '저주패 — 짝도 점수도 없다. 내면 이번 차례를 버린다';
  const od = oddsOf(q);
  const who = c.month ? `${c.month}월 ${c.name}` : c.name;
  if (pv.self) { const n = q.sc.total - game.score().total; return `${n > 0 ? `<b class="up">${q.about ? '약 ' : ''}+${fmt(n)}점</b> ` : ''}${who} — 짝 없이 <b>내 ${{ gwang: '광', yeol: '열끗', tti: '띠' }[c.type] || '피'}${c.type === 'gwang' ? '이' : c.type === 'yeol' ? '이' : '가'} 된다</b>${pv.bomb ? ` · <b>${bombFactor(pan)}</b> · ${bombReach()}` : ''}`; } // 달이 없는 요괴 패
  if(c.wildGwang && q.tg.some(t=>t.hidden))return '<b>만능 광</b> · 가려진 패도 고를 수 있다. 뒤집기 전까지 점수는 미정';
  if (pv.kind === 'none' && calls(q)) return `${who} — 짝은 없지만 ${flipSay(od, 'jjok')}`;
  if (pv.kind === 'none') { const g = rivals().find((x) => x.plan && wants(x.plan, c)); return `${who} — 짝이 없어 바닥에 깔린다 · ${flipSay(od, 'jjok')}${g ? `<span class="hint-2 bad">깔아 두면 ${ga(g.name)} ${planName(g.plan)}에 쓰려고 가져간다</span>` : ''}`; }
  if(pv.kind==='match'&&od.ppuk>=1)return '<b>'+who+'</b> · '+flipSay(od,'ppuk')+' · 세 장이 바닥에 묶인다';
  const before=game.score(), finish=setFinish(game,before,q);
  const had = new Set(before.lines.map((l) => l.key)); const made = od.ppuk>=1?[]:q.sc.lines.filter((l) => l.zone && !['pi', 'tti', 'yeol'].includes(l.key) && !had.has(l.key) && !/^t_/.test(l.key)).map((l) => l.label.split(' ')[0]);
  const ifTaken=od.ppuk>0?'먹으면 ':'';
  const complete=finish&&made.length===1?
    (finish.charm?finish.charm+' · ':'')+ifTaken+finish.name+' '+finish.need+'/'+finish.need+' 완성 · 족보 +'+finish.pts+'점':
    made.length?ifTaken+made.join('·')+' 완성':'';
  const nm = (t) => (t.hidden ? '가려진 패' : t.name); const rest = pv.ttadakChance ? pan.floor.filter((f) => !f.hidden && f.month === (c.wildGwang?q.tg[0]?.month:c.month) && !pv.targets.includes(f.uid)).map(nm).join(', ') : ''; // 바닥에 두 장이면 먹는 것은 한 장, 남은 한 장은 따닥이라야 먹는다
  const head = c.wildGwang ? '<b>만능 광</b> · '+(pv.kind==='sweep'?q.tg[0].month+'월 바닥 '+q.tg.length+'장 전부':'바닥에서 짝 선택')+' · 광 1장' : `${who} → ` + (pv.kind === 'bomb' ? `손패 ${pv.handUids.length}장 · <b>${bombFactor(pan,c.month)}</b> · ${bombReach()}` : pv.kind === 'sweep' ? '싹쓸이! ' + (ironWarning() || '전원 피 강탈') : `바닥 ${eul(q.tg.map(nm).join(', '))} 먹는다`);
  const bombFloor = pv.kind==='bomb' ? pan.floor.filter(f=>!f.hidden&&!f.faceless&&f.month===c.month) : null;
  const up = q.sc.total - before.total, eat = eaten(q), hit = rivals().filter((g) => g.plan && eat.some((x) => wants(g.plan, x)));
  const cue = !goesOut(q) ? charmMoveCue(game, before, q) : null;
  const cueText = cue?.detail && !complete.includes(cue.detail.split(' ')[0]) ? (cue.tone === 'warn' ? ` · <b class="up down">${cue.detail}</b>` : ` · <b class="up">${cue.detail}</b>`) : '';
  const st = up > 0 ? [] : steps(q).slice(0, 2), good = st.length && goalWorth(q, st[0].nm), goal = st.map((s, k) => ` · <b>${s.t}</b>${k === 0 && good ? `(${good})` : ''}`).join('');
  return `${up > 0 ? `<b class="up">${q.about ? '약 ' : ''}+${fmt(up)}점</b> ` : up < 0 ? `<b class="up down">${q.about ? '약 ' : ''}${minus(up)}점</b> ` : ''}${head}${complete ? ` · <b>${complete}</b>` : ''}${goesOut(q) ? ` · <b class="up down">${goesOut(q)}</b>` : ''}${cueText}${pv.kind === 'match' && (c.month || c.wildGwang) ? ` · ${pv.ttadakChance ? flipSay(od, 'ttadak', rest) : flipSay(od, 'ppuk')}` : ''}${goal}${bombFloor?.length===2?(sameBombPi(c,bombFloor)?'<span class="hint-2">폭탄은 같은 피 한 장 자동 획득 · 한 장 내기는 직접 선택</span>':'<span class="hint-2">폭탄과 한 장 내기 모두 바닥 두 장 중 한 장 선택</span>'):pv.kind==='bomb'&&pv.handUids?.length===3?'<span class="hint-2">직접 내면 폭탄과 낱장 중 선택 · 자동 연계에선 세 장을 맨 나중에 쓴다</span>':''}${hit.length ? `<span class="hint-2">먹으면 ${hit.map((g) => `<b>${g.name}</b>의 ${planName(g.plan)}`).join(', ').replace(/([가-힣])$/, (m) => ga(m))} 깨진다</span>` : ''}`;
}
/** 내면 바로 고를 물을 수 있는 패를 두고 다른 패를 권할 때, 그 까닭 한마디와 바로 묻는 패의 번호. 그런 자리가 아니면 빈 글.
 *  결승에서 끝까지 돌려 견준 승률: 고를 외친 뒤 쪽이 확실한 추천이 바로 묻는 패보다 5.3%p 높고, 나머지는 오차 안에서 같다 (view/recfinal2.mjs) */
function bestWhy(uid) {
  const b = bestPick(); if (!b || b.uid !== uid) return ''; const q = previewPlay(uid, b.take); if (!q || q.unknown || q.asks) return ''; const now = game.score().total;
  const l = game.pan.hand.filter((c) => c.uid !== uid && !c.faceless).map((c) => ({ c, q: previewPlay(c.uid, takeOf(c.uid)) })).filter((x) => x.q && x.q.asks).sort((x, y) => y.q.sc.total - x.q.sc.total); if (!l.length) return '';
  const st = steps(q)[0], hit = rivals().some((g) => g.plan && eaten(q).some((x) => wants(g.plan, x))), no = $(`#hand .card[data-uid="${l[0].c.uid}"] .no`)?.textContent;
  const clash = calls(q) || q.pv.kind === 'bomb' || q.pv.kind === 'sweep';
  const why = clash && game.ironLeft ? '쇠귀의 빗장을 깬다' : calls(q) ? '쪽이 확실해 피를 강탈한다' : q.pv.kind === 'bomb' || q.pv.kind === 'sweep' ? '피부터 강탈한다' : hit ? '백귀의 족보를 깬다' : q.sc.total > l[0].q.sc.total && q.sc.total > now ? '점수가 더 크게 오른다' : st ? `${st.t}까지 모은다` : '';
  if (hit && q.pv.kind === 'match') return no ? `바로 고를 물으려면 <b>${no}번</b>` : ''; // 족보를 깬다는 말은 쪽지에 이미 있다
  return `${why ? `추천 까닭: ${why}` : ''}${no ? `${why ? ' · ' : ''}바로 고를 물으려면 <b>${no}번</b>` : ''}`;
}
// 마우스와 키보드로 고를 때는 바닥패 위의 빈 띠에 결과만 남긴다. 상세는 기존 설명과 같은 자료를 쓴다.
let peek=null, shiftDetail=false;
function canPeek(){
  const el=$('#hint-tip');
  return !!peek && !busy && !PK.ask && !el?.hidden && el?.isConnected && !$('#scr-battle').hidden && !document.querySelector('dialog[open]');
}
function shiftPeek(on) {
  if(shiftDetail===on)return;
  shiftDetail=on;
  if(canPeek())paintTip(peek);
}
window.addEventListener('keydown',e=>{if(e.key==='Shift'&&!e.repeat)shiftPeek(true);});
window.addEventListener('keyup',e=>{if(e.key==='Shift')shiftPeek(false);});
window.addEventListener('blur',()=>{
  shiftDetail=false;
  if(peek){peek.pinned=false;if(canPeek())paintTip(peek);}
});
window.addEventListener('contextmenu',e=>{
  if(!canPeek()||!onHand(e,...stageXY(e)))return;
  e.preventDefault();peek.pinned=!peek.pinned;paintTip(peek);
});
// 손패 위의 한 줄은 지금 얻을 피와 발동하는 효과에 쓴다. 조건과 한도는 상세에서 확인한다.
function quickBonusAction(d) {
  switch (d.act) {
    case 'auto': return '자동 내기 '+d.n+'장';
    case 'draw': return '보너스 '+d.n+'장';
    case 'seek': return '뽑기패 찾기';
    case 'flip': return d.n+'장 뒤집기';
    case 'flipDraw': return d.n+'장 뒤집고 짝마다 보너스 1장';
    case 'gather': return '같은 달 '+d.n+'장 모으기';
    case 'card': return '화투 '+d.n+'장 받기';
    case 'steal': return '강탈 '+d.n+'회';
    case 'strip': return '연쇄만큼 전원 강탈';
    case 'back': return '쓴 패 '+d.n+'장까지 복귀';
    case 'twin': return '다음 효과 두 번';
    case 'chainPlus': return '연쇄당 배수 +'+d.n;
    case 'x': return '배수 ×'+d.x;
    case 'nextPi': return '다음 피 ×'+d.x;
    case 'nyang': return '+'+fmt(game._money(d.n))+'냥';
    case 'calm': return '스톱 예고 재우기';
    case 'ear': {
      const n=d.every, when={ auto:'자동 '+n+'장', draw:'뽑기', match:'뒤집어 짝'+(n>1?' '+n+'회':''), jjok:'쪽', steal:'강탈', bomb:'폭탄', pi:'피 '+n+'장', chain:n+'연쇄' };
      const act=d.do.act==='auto'?'자동 '+d.do.n+'장':quickBonusAction(d.do);
      return when[d.on]+'마다 '+act;
    }
    default: return DO[d.act].name;
  }
}
function quickBonus(b,c) {
  const f=game.bonusInfo(c.uid);
  const from=openingSource(c.uid);
  const title='<b>'+b.name+'</b> '+(from?'<b class="opening-source">'+from+'</b> · ':'')+'<b class="up">피 '+f.pi+'장</b> · ';
  if (b.first) {
    const p=game.pan;
    if (!p.bonus.length&&!p.bonusUsed.length) return title+'첫손 고정 · '+(game._loose().length?'더미가 비어 자동 내기 1장':'낼 화투 없음');
    return title+'첫손 고정 · 같은 묶음 우선, 피와 연쇄만';
  }
  const actions=f.full?actsOf(b):b.base;
  // 같은 동작이 조건 달성으로 더해지면 장수를 합해 표시한다.
  const parts=actions.length===2&&actions[0].act===actions[1].act&&['auto','draw'].includes(actions[0].act)
    ? [quickBonusAction({...actions[0],n:actions[0].n+actions[1].n})] : actions.map(quickBonusAction);
  if (actions.length>2) {
    const i=actions.findIndex(d=>d.act==='auto');
    if (i>=0) parts[i]='자동 '+actions[i].n+'장';
  }
  if (!f.full) parts.push(({go:'고 전',robbed:'강탈 전',made:'고도리 전'})[b.when.if]||'조건 미달');
  return title+parts.join(' · ');
}
function briefHint(html,trio,uid){
  // 예상 점수와 단축키를 분리한다. 상세 표시에서는 원래의 계산 과정을 모두 볼 수 있다.
  if (cardEl(uid)?.classList.contains('go-point')) {
    const key = cardEl(uid).querySelector('.no')?.textContent, q = hintOf(uid);
    if (key && q?.c && !q.unknown) {
      const danger = html.match(/뻑 위험 [^< ·]+|뻑이 난다!|뻑 걱정은 없다|호리병<\/b>이 뻑을 막는다/)?.[0];
      const cue = trio ? '폭탄 · 연계 맨 나중' : PK.opts ? '바닥에서 짝 선택' : danger?.startsWith('호리병') ? '뻑 방어' : danger || q.c.name;
      return (isMobile ? '<b>족보 ' : '<b>['+key+'] 단축키</b>　＋ 족보 ')+fmt(askNeed())+'점 도달 예상'+(isMobile ? '</b>' : '')+' · '+cue;
    }
  }
  const card=game.pan.hand.find(c=>c.uid===uid), b=card&&!card.faceless&&BONUS_BY_ID[card.id];
  if(card?.wildGwang&&!card.faceless)return html;
  if(firstMoves()&&meta.settings.hint&&!trio&&!PK.ask&&!game.askBlock?.()&&!b){
    const q=hintOf(uid);
    const plan=q&&!q.unknown&&q.pv.ttadakChance&&openingTargets(card,q.pv,!!PK.opts);
    if(plan?.two&&!html.includes('완성')){
      return '<b>바닥에 '+card.month+'월 두 장</b> · '+(plan.choose?'한 장을 골라요':'한 장이 자동으로 골라져요');
    }
  }
  if (b&&!b.lent&&!isSplitBonus(card.id)&&html.startsWith('<b>'+b.name)) return quickBonus(b,card);
  // 첫 세 수에는 짝 없는 패를 냈을 때의 행동을 먼저 읽힌다. 확률과 족보 설명은 상세에 남긴다.
  if (firstMoves() && !trio && !PK.opts && !covered(game.pan)) {
    const q=hintOf(uid), c=q?.c;
    if (c?.month && !c.faceless && !c.wild && !c.bonus && !c.curse && !q.unknown && !q.pv.self && q.pv.kind==='none' && !calls(q)) {
      return '<b>'+c.month+'월 '+MONTH_NAMES[c.month]+'</b> · 짝이 없어 바닥에 놓고 한 장 뒤집어요';
    }
  }
  if(firstMoves()&&meta.settings.hint&&!trio&&!PK.opts&&!covered(game.pan)&&!game.askBlock?.()){
    const q=hintOf(uid), mate=q?.tg?.[0];
    if(q?.pv.kind==='match'&&!q.unknown&&!q.about&&!q.pv.self&&q.tg?.length===1&&mate&&
        !mate.hidden&&!mate.faceless&&!mate.ppuk&&!mate.tied?.length&&mate.month===card?.month&&
        card?.month&&!card.wild&&!card.curse&&!card.bonus&&!card.faceless&&Number.isFinite(q.sc?.own)&&
        !game.pan.floor.some(x=>x.uid!==mate.uid&&x.month===card.month)&&!html.includes('완성')){
      const gap=askNeed()-q.sc.own;
      if(gap>0){
        const danger=html.match(/뻑 위험 [^< ·]+|뻑이 난다!|뻑 걱정은 없다|호리병<\/b>이 뻑을 막는다/)?.[0];
        if(danger!=='뻑이 난다!')return '<b>'+card.month+'월 짝</b> · 둘 다 먹으면 족보 '+fmt(gap)+'점 더 필요'+(danger?' · '+(danger.startsWith('호리병')?'뻑 방어':danger.replace('뻑 위험 ','뻑(세 장 묶임) ')):'');
      }
    }
  }
  const cut=html.indexOf('<span class="hint-2">');
  const first=cut<0?html:html.slice(0,cut);
  if(trio)return first+' · <b>연계 맨 나중</b>';
  return first+(PK.opts?' · <b>바닥에서 짝 선택</b>':'');
}
function tipAt(uid,html,node=null,trio=false) {
  const plain=html.startsWith('<b>헛패</b>');
  const expandable=!PK.ask && !plain && !$('#stage').classList.contains('pad') && !matchMedia('(pointer: coarse)').matches;
  const info={uid,html,node,plain,expandable,trio,pinned:peek?.uid===uid&&peek.pinned};
  peek=expandable?info:null;
  paintTip(info);
}
function paintTip({uid,html,node,plain,expandable,trio,pinned}) {
  const tip=$('#hint-tip'),ask=PK.ask,brief=expandable&&!shiftDetail&&!pinned;
  const detail=!brief&&!ask&&!plain;
  tip.classList.toggle('asking', ask);
  tip.classList.toggle('brief',brief);
  tip.classList.toggle('hand-detail',detail);
  tip.style.bottom='';
  const shortcut=brief&&game.pan.hand.some(c=>c.uid===uid&&!c.faceless&&BONUS_BY_ID[c.id])?'시프트 상세':'시프트 / 우클릭 자세히';
  tip.innerHTML=brief?'<span class="quick-fact">'+briefHint(html,trio,uid)+'</span><kbd>'+shortcut+'</kbd>':ask||plain?html:noted(html,0);
  tip.hidden=false;
  if(detail){
    const title=el('div','hint-detail-title');
    title.textContent=!expandable||isMobile?'손패 풀이':pinned?'손패 풀이 · 우클릭으로 닫기':'손패 풀이 · 시프트를 떼면 닫기';
    tip.prepend(title);
    // 획득 패 네 칸을 덮을 만큼 긴 경우에만 아래쪽 용어 풀이를 줄인다. 행동과 위험 문장은 남긴다.
    trimTerms(tip,()=>tip.offsetHeight>452);
    trimTerms(tip,()=>$('.term-list',tip).childElementCount>2);
  }
  if(brief||detail){
    tip.style.left='';
    tipLayouts.get(tip)?.disconnect();
    tipLayouts.delete(tip);
    return;
  }
  if(!ask&&!plain)trimTerms(tip,()=>$('.term-list',tip).childElementCount>2);
  afterTipLayout(tip, () => {
    const w = tip.offsetWidth;
    if (ask) { tip.style.left = 640 - w/2 + 'px'; return; }
    const card = node?.isConnected ? node : $('#hand .card[data-uid="' + uid + '"]');
    if (!card) { tip.hidden = true; return; }
    const r = lrect(card), edge = rivals().length ? 1008 : 1076;
    let bottom = 147;
    for (const tag of $$('#hand .tag')) {
      const p = lrect(tag);
      if (p.w > 0) bottom = Math.max(bottom, 720 - p.y + 5);
    }
    tip.style.left = Math.max(206, Math.min(edge - w, r.cx - w / 2)) + 'px';
    tip.style.bottom = Math.ceil(bottom) + 'px';
  });
}
let monthPair=[];
function clearMonthPair(){
  for(const n of monthPair)n.classList.remove('paired-month');
  monthPair=[];
}
function markMonthPair(uid,pv){
  if(!meta.settings.hint||meta.settings.monthTags===false||!firstMoves())return;
  const c=game.pan.hand.find(h=>h.uid===+uid);
  const plan=openingTargets(c,pv,!!PK.opts);
  const hand=cardEl(uid);
  if(!plan||!hand||hand.matches('.back,.faceless'))return;
  monthPair=[hand,...plan.nodes];
  for(const n of monthPair)n.classList.add('paired-month');
}
export function hoverCard(uid, node, quiet = false) {
  clearMonthPair();
  if(peek?.uid!==uid)peek=null;
  for (const e of $$('#hand .bomb-group')) e.classList.remove('bomb-group');
  for (const e of $$('#floor .card.target')) e.classList.remove('target');
  if (uid == null && busy) { hideGhostTip(); info(null); if (pinned != null) unpin(); hideTalismanTip(); } /* 패를 내면 떠 있던 설명을 모두 걷는다. 마우스가 멈춰 있어도 연쇄를 가리지 않는다 */ if (uid == null) queueMicrotask(warmRisk); /* onPlay 가 패를 내기 바로 앞에서 부른다: 낸 직후에 고 창의 셈을 일꾼에게 맡긴다 */ const tip = $('#hint-tip'); hoverU = uid; clearTimeout(PK.t); PK.uid = PK.opts = null; PK.at = -1; PK.ask = false; $('#scr-battle').classList.remove('choosing-pair');
  if (uid == null || !game || !game.pan || game.pan.phase !== 'play' || busy) { paintPairs(); tip.hidden = true; showPreview(null); askIf(null); return; }
  if (game.tied(+uid)) {
    paintPairs(); showPreview(null); askIf(null);
    tipAt(uid, '<b>뱃사공이 묶은 패</b> 지금은 낼 수 없다. 다음 후보는 낼 패와 뒤집은 패에 따라 바뀐다.'); return;
  }
  const tk = takeOf(uid), pv = publicTable(game).preview(uid, tk == null ? {} : { take: tk }); if (!pv) { paintPairs(); askIf(null); return; } askIf(uid, tk);
  PK.uid = uid; PK.opts = pairsOf(uid); paintPairs();
  for (const t of pv.targets) $(`#floor .card[data-uid="${t}"]`)?.classList.add('target');
  markMonthPair(uid,pv);
  if (meta.settings.hint && pv.kind==='bomb' && pv.handUids && !covered(game.pan)) {
    for(const id of pv.handUids) $(`#hand .card[data-uid="${id}"]`)?.classList.add('bomb-group');
  }
  if (meta.settings.hint) { const keyNode = cardEl(uid), key = keyNode?.querySelector('.no')?.textContent;
    const mark = keyNode?.classList.contains('go-point') && key ? (isMobile ? '<b class="up">＋ 족보 충족 예상</b>　' : '<b class="up">[' + key + '] 단축키 · ＋ 족보 충족 예상</b>　') : '';
    const w = bestWhy(uid), h0 = mark + jokboHint(uid, tk), h = !w ? h0 : /<\/span>$/.test(h0) ? `${h0.slice(0, -7)} · ${w}</span>` : `${h0}<span class="hint-2">${w}</span>`, two = /<\/span>$/.test(h); tipAt(uid, !PK.opts ? h : `${two ? h.slice(0, -7) + ' · ' : h + '<span class="hint-2">'}<u>짝이 둘, 바닥패를 눌러 고른다</u></span>`, node, pv.handUids?.length===3 && !covered(game.pan)); if (quiet && game.pan.chain > 0) tip.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], { duration: 500 / spd() }); /* 연쇄 중에 저절로 뜨는 쪽지는 방금 놓인 보너스를 가리지 않게 늦게 온다 */ showPreview(previewPlay(uid, tk)); }
  if (!quiet) audio.hover();
}

// ───────────────────────── 짝 고르기 ─────────────────────────
/** 바닥에 짝이 여럿이라 고를 수 있는 손패. ask: 냈는데 아직 짝을 안 골랐다 */
const PK = { uid: null, opts: null, at: -1, ask: false, t: 0, born: 0 };
const pairEl = (o) => $(`#floor .card[data-uid="${o.uid}"]`);
/** 물을 것이 있으면 고를 바닥패들, 없으면 null. onPlay 가 고른 짝을 받지 못하면 묻지 않는다 */
function pairsOf(uid) { if (onPlay.length < 2 || !game.choices) return null; let l = publicTable(game).choices(uid); if (!l || l.length < 2 || !l.every(pairEl)) return null;
  if (l.length > 2) { const at = (o) => { const e = pairEl(o); return [Math.round(parseFloat(e.style.top) / 60), parseFloat(e.style.left)]; }; l = l.map((o) => [o, at(o)]).sort((a, b) => a[1][0] - b[1][0] || a[1][1] - b[1][1]).map((x) => x[0]); } // 화살표가 눈에 보이는 순서로 옮겨 가게
  const { v, top } = rankPairs(uid, l);
  if(l[0].wildGwang)return l.map((o,k)=>({uid:o.uid,best:k===top,say:false,wildGwang:true}));
  if (l.length === 2) return l.map((o, k) => ({ uid: o.uid, best: k === top, say: true }));
  const cnt = new Map(); for (const x of v) cnt.set(x[0], (cnt.get(x[0]) || 0) + 1); const usual = [...cnt].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]; // 거의 다 같은 값이면 그것은 말하지 않는다
  const say = new Set(v.map((x, k) => k).filter((k) => k !== top && (v[k][0] !== usual || v[k][1])).sort((a, b) => v[b][0] - v[a][0] || v[b][1] - v[a][1]).slice(0, 3));
  return l.map((o, k) => ({ uid: o.uid, best: k === top, say: k === top || say.has(k) })); }
/** 그 패를 먹으면 꺼지는 부적(배수가 붙어 있다가 사라지는 것) */
function goesOut(q) { if (!q || !q.sc) return ''; const now = new Set(q.sc.steps.map((x) => x.key + '|' + (x.tuid ?? ''))); const l = game.score().steps.filter((x) => x.kind === 'x' && x.src === 'talisman' && !now.has(x.key + '|' + (x.tuid ?? ''))); return l.length ? `${ga([...new Set(l.map((x) => x.label))].join('·'))} 꺼진다` : ''; }
/** 그 짝을 먹으면 무엇이 좋은가 */
function pairNote(uid, take) {
  const q = previewPlay(uid, take), f = game.pan.floor.find((c) => c.uid === take); if (!q || !q.sc || !f) return ''; if (f.hidden) return '<b>가려진 패</b>'; const up = q.sc.total - game.score().total, st = steps(q, f)[0], good = st && goalWorth(q, st.nm), br = rivals().filter((g) => g.plan && wants(g.plan, f));
  if(q.c.wildGwang){
    const prize=q.tg.length>=3?f.month+'월 '+q.tg.length+'장 전부':f.name+' + 광';
    return '<b>'+prize+'</b>'+(up>0?' · <b class="up">'+(q.about?'약 ':'')+'+'+fmt(up)+'점</b>':'');
  }
  const L = [`<b>${f.inscribed ? MONTH_NAMES[f.month] + ' 쌍피' : f.name}</b>`]; if (up) L.push(`<b class="${up > 0 ? 'up' : 'down'}">${q.about ? '약 ' : ''}${up > 0 ? '+' + fmt(up) : minus(up)}점</b>`); const gone = goesOut(q); if (gone) L.push(`<i class="down">${gone}</i>`); if (up < 0) { const w = gone ? '' : whyDown(game.score(), q.sc); if (w) L.push(`<i class="down">${w}</i>`); } else if (!up && st) L.push(`<i><b>${st.t}</b> ${good}</i>`);
  const finish=meta.settings.hint&&setFinish(game,game.score(),q);
  if(finish)L.push('<i><b>'+finish.name+' 완성</b> · 족보 +'+finish.pts+'점</i>');
  for (const g of br.slice(0, 2)) L.push(`<i class="brk">${g.name}의 ${ga(planName(g.plan))} 깨진다</i>`); return L.join('');
}
$('#scr-battle').appendChild(Object.assign(el('div'), { id: 'pairs' }));
function paintPairs() {
  showFerryPlan(PK.uid);
  const chosen=PK.opts?.[PK.at], bundle=new Set(chosen?.wildGwang ? game.preview(PK.uid,{take:chosen.uid,odds:false})?.targets : []);
  const box = $('#pairs'), l = PK.opts; $('#scr-battle').classList.toggle('picking', PK.ask); const on = new Map((l || []).map((o, k) => [o.uid, k])); for (const e of $$('#floor .card')) { const k = on.get(+e.dataset.uid); e.classList.toggle('pair', k != null); e.classList.toggle('top', k != null && l[k].best); e.classList.toggle('on', k != null && k === PK.at); if (k == null || k !== PK.at) e.classList.remove('mag-lock'); e.classList.toggle('wild-mate',k!=null && bundle.size>=3 && bundle.has(+e.dataset.uid)); }
  if (!l || (!PK.ask && PK.at < 0)) { put(box, ''); return; } if (PK.ask) for (const e of $$('#floor .card.target')) e.classList.remove('target');
  put(box, l.map((o, k) => ((PK.ask && o.say) || k === PK.at ? `<div class="pair-n frame${k === PK.at ? ' on' : ''}" data-k="${k}">${o.best ? '<em>추천</em>' : ''}${pairNote(PK.uid, o.uid)}</div>` : '')).join(''));
  // 패가 미끄러지는 중이어도 맞게, 화면에 그려진 자리가 아니라 배치가 정한 자리에서 셈한다. 이름표는 늘 제 패의 가운데에 서고, 겹치면 위아래로만 비킨다
  const pos = floorLayout(), ns = $$('.pair-n', box).map((n) => { const o = l[+n.dataset.k], p = pos.get(+o.uid), w = n.offsetWidth, h = n.offsetHeight, hh = p ? (CH * p.s) / 2 : 60, q = p ? { x: FX + p.left + CW / 2, y: FY + p.top + CH / 2 } : (({ cx, cy }) => ({ x: cx, y: cy }))(lrect(pairEl(o))); return { n, w, h, k: +n.dataset.k, x: q.x - w / 2, y: q.y + hh - 24 }; });
  const hit = (a, b) => a.x < b.x + b.w + 4 && b.x < a.x + a.w + 4 && a.y < b.y + b.h + 2 && b.y < a.y + a.h + 2, rank = (o) => (o.k === PK.at ? 0 : l[o.k].best ? 1 : 2), set = [];
  for (const o of ns.slice().sort((a, b) => (l.length === 2 ? a.k - b.k : rank(a) - rank(b)))) { // 둘이면 고른 쪽이 바뀌어도 제자리를 지킨다. 여럿이면 지금 고른 것과 추천이 먼저 자리를 잡고, 설 곳이 없는 이름표는 빼 둔다
    const lo = 222, hi = 580 - o.h, y0 = Math.max(lo, Math.min(hi, o.y)), far = l.length === 2 ? 400 : 75; let ok = false;
    for (let d = 0; d <= far && !ok; d += 3) for (const y of d ? [y0 - d, y0 + d] : [y0]) { if (y < lo || y > hi) continue; o.y = y; if (!set.some((q) => hit(o, q))) { ok = true; break; } }
    if (ok) set.push(o); else o.n.remove();
  }
  for (const { n, x, y } of set) { n.style.left = x + 'px'; n.style.top = y + 'px'; }
}
/** 화살표로 옮겨 갈 짝. 여럿이면 그 쪽에서 가장 가까운 패, 그 쪽에 없으면 순서대로 다음 패 */
function stepPair(code) {
  const l = PK.opts, back = code === 'ArrowLeft' || code === 'ArrowUp', n = l.length, next = (PK.at + (back ? -1 : 1) + n) % n; if (n === 2 || PK.at < 0) return next;
  const side = code === 'ArrowLeft' || code === 'ArrowRight', P = l.map((o) => { const r = lrect(pairEl(o)); return side ? [r.cx, r.cy] : [r.cy, r.cx]; }), me = P[PK.at]; let best = -1, low = Infinity;
  P.forEach(([a, b], k) => { const d = (back ? -1 : 1) * (a - me[0]), w = Math.abs(b - me[1]); if (d < 12 || (side && w > 60) || (!side && d < 60)) return; const v = d + w * 2; if (v < low) { low = v; best = k; } }); return best < 0 ? next : best;
}
/** 고를 짝을 바꾼다. 점수판에는 그 짝을 먹었을 때의 점수가 나온다 */
function aimPair(k) {
  PK.at = k; const o = PK.opts[k]; if (!PK.ask && meta.settings.hint) tipAt(PK.uid, jokboHint(PK.uid, o.uid)); paintPairs(); if (meta.settings.hint) showPreview(previewPlay(PK.uid, o.uid)); askIf(PK.uid, o.uid);
}
/** 손을 바닥으로 옮기는 동안 밝힌 두 장을 잠깐 남겨 둔다 */
function linger() { clearTimeout(PK.t); if (!PK.opts) { hoverCard(null); return; } PK.t = setTimeout(() => { if (!PK.ask) hoverCard(null); }, 1400); }
function takePair(k) {
  if (PK.ask && performance.now() - (PK.born || 0) < 90) return;
  const u = PK.uid, o = PK.opts && PK.opts[k]; if (!o) return;
  if (!meta.settings.lowSpec && !isReducedMotion() && PK.opts.length > 1) {
    for (let j = 0; j < PK.opts.length; j++) if (j !== k) pairEl(PK.opts[j])?.classList.add('pair-dismiss');
  }
  haptic(8); setFocus(null); hoverCard(null); onPlay(u, { take: o.uid });
}
function dropPair() { setFocus(null); hoverCard(null); audio.ui(); }
function pairUnder(x, y) { return PK.opts ? PK.opts.findIndex((o) => { const r = lrect(pairEl(o)); return x > r.x - 8 && x < r.x + r.w + 8 && y > r.y - 8 && y < r.y + r.h + 8; }) : -1; }
/** 짝이 둘이면 어느 쪽을 먹을지 묻는다. 물었으면 true. 설정 `meta.settings.askPair` 가 false 면 묻지 않는다 */
export function askPair(uid) {
  uid = +uid; if (game?.tied(uid) || (meta.settings.askPair === false && !game?.pan?.hand.some(h=>h.uid===uid&&h.wildGwang)) || lockedCard() != null || busy || !game || !game.pan || game.pan.phase !== 'play') return false; const l = pairsOf(uid), c = l && game.pan.hand.find((h) => h.uid === uid); if (!c) return false;
  setFocus(uid); hoverCard(uid, null, true); PK.opts = l; PK.ask = true; $('#scr-battle').classList.add('choosing-pair'); PK.born = performance.now(); tipAt(uid, c.wildGwang?(isMobile?'<b>만능 광</b>　원하는 바닥패를 눌러 고르세요 · 같은 달 3장은 전부 획득':'<b>만능 광</b>　원하는 바닥패를 고르세요 · 같은 달 3장은 전부 획득　<kbd>엔터</kbd> 결정 <kbd>ESC</kbd> 취소'):(isMobile?`<b>${c.month}월 ${c.name}</b> — 먹을 바닥패를 눌러 고르세요`:`<b>${c.month}월 ${c.name}</b> — 바닥 두 장 중 하나를 고른다 <kbd>←</kbd><kbd>→</kbd><kbd>엔터</kbd> 취소 <kbd>ESC</kbd>`)); aimPair(Math.max(0, l.findIndex((o) => o.best))); if (!meta.settings.lowSpec && !isReducedMotion()) for (const o of l) { const pe = pairEl(o); if (pe) { pe.classList.remove('pair-enter', 'pair-dismiss'); void pe.offsetWidth; pe.classList.add('pair-enter'); } } audio.ui(); return true;
}
/** 손패를 낸다. 같은 패를 한 번 더 누르면 지금 밝은 짝으로 낸다 */
export function tryPlay(uid) { if (PK.ask && PK.uid === uid && !busy) { if (performance.now() - PK.born > 300) takePair(PK.at); return; } if (!askPair(uid)) onPlay(uid); }
// 바닥에서 공개된 패만 읽는다. 쌍피 각인과 부적으로 늘어난 피를 구분한다.
function inspectFloor(node) {
  const p = game?.pan, c = cardOf.get(+node.dataset.uid);
  if (busy || !p || p.phase !== 'play' || !c || c.hidden || c.faceless || node.matches('.back,.faceless') || !$('#ov-gostop').hidden) return;
  const month = c.month ? c.month + '월 ' + MONTH_NAMES[c.month] : '';
  const extra = [], base = c.piValue ?? 1;
  let title = c.name || month;
  if (c.type === 'pi') {
    const count = cardPiValue(c, p.piX);
    const kind = !c.month ? c.name : base === 2 ? '쌍피' : '피';
    title = (month ? month + ' · ' : '') + kind;
    extra.push('내가 먹으면 <b>피 ' + count + '장</b>');
    if (c.inscribed) extra.push('각인 · 상대에게는 1장');
    else if (base === 1 && count > 1) extra.push('도깨비 쌍피부 ×' + count);
  } else if (month) {
    title = c.month + '월 ' + c.name;
    if (c.month === 9 && c.type === 'yeol') extra.push(p.wine ? '국화주로 열끗과 피 ' + p.wine + '장을 함께 센다' : '열끗과 쌍피 중 높은 점수로 계산');
    else if (c.bird) extra.push('고도리 패');
  }
  if (c.ppuk) extra.push('<b>뻑 더미</b> · 같은 달로 석 장을 모두 먹고 피를 빼앗는다.');
  else if (c.month === 2) extra.push('가지에 띄엄띄엄 핀 매화');
  else if (c.month === 3) extra.push('무리 지어 핀 벚꽃');
  const bonus = (c.tied || []).filter(x => !x.hidden && !x.faceless);
  if (bonus.length) extra.push('함께 먹는 보너스패 ' + bonus.length + '장');
  info(node, '<div class="floor-read"><img alt="" src="' + cardImg(c) + '"><div><strong>' + title + '</strong>' + extra.map(x => '<span>' + x + '</span>').join('') + '</div></div>');
}
function closeFloorRead() { if (tipNow?.node?.closest?.('#floor') || $('#info-tip .floor-read')) info(null); }
window.addEventListener('blur', closeFloorRead);
$('#floor').addEventListener('pointerover', (ev) => {
  if (ev.pointerType === 'touch') return;
  const c = ev.target.closest('.card');
  if (!c || c.contains(ev.relatedTarget)) return;
  const k = PK.opts ? PK.opts.findIndex((o) => o.uid === +c.dataset.uid) : -1;
  if (k >= 0) { clearTimeout(PK.t); if (k !== PK.at) { aimPair(k); audio.hover(); } }
  if (!ev.buttons) inspectFloor(c);
});
$('#floor').addEventListener('pointerout', (ev) => {
  const c = ev.target.closest('.card'); if (!c || c.contains(ev.relatedTarget)) return;
  if (tipNow?.node === c) info(null);
  if (c.classList.contains('pair') && !PK.ask) { PK.at = -1; paintPairs(); linger(); }
});
$('#floor').addEventListener('click', (ev) => { if (lockedCard() != null) return; const c = ev.target.closest('.card.pair'); if (c && PK.opts && !busy) takePair(PK.opts.findIndex((o) => o.uid === +c.dataset.uid)); });
/** 길잡이가 비춘 바닥 짝을 눌러도 비춘 손패가 나간다. 길잡이의 테두리가 위에 덮여 있어 창에서 직접 자리로 받는다 */
window.addEventListener('click', (ev) => { const L = lockedCard(); if (L == null || busy || !ev.isTrusted || ev.target.closest?.('button')) return; const [x, y] = stageXY(ev); for (const u of publicTable(game).preview(L)?.targets || []) { const e = pairEl({ uid: u }), b = e && lrect(e); if (b && x > b.x - 5 && x < b.x + b.w + 5 && y > b.y - 5 && y < b.y + b.h + 5) { onPlay(L); return; } } }, true);
window.addEventListener('pointerdown', (ev) => { if (PK.ask && !ev.target.closest?.('#floor .card.pair, #hand .card')) dropPair(); }, true);
// 자판과 패드(자판 신호로 들어온다): 고르는 동안에는 여기서 받고, 물어볼 것이 있는 패를 낼 때는 먼저 묻는다
window.addEventListener('keydown', (ev) => {
  if (!game || !game.pan || busy || $('#scr-battle').hidden || $('dialog[open]') || ev.ctrlKey || ev.metaKey || ev.altKey) return; const t = $('#tut'), L = lockedCard(); if (L != null && (/^Arrow/.test(ev.code) || handIndex(ev.code)>=0)) { ev.preventDefault(); ev.stopImmediatePropagation(); const h = game.pan.hand[handIndex(ev.code)]; if (h && h.uid === L && !ev.repeat) onPlay(L); return; } if (t && !t.hidden) return;
  const c = ev.code, enter = c === 'Enter' || c === 'NumpadEnter', eat = () => { ev.preventDefault(); ev.stopImmediatePropagation(); };
  if (PK.ask) {
    if (/^Arrow/.test(c)) { eat(); aimPair(stepPair(c)); audio.hover(); }
    else if (enter || c === 'Space') { eat(); if (!ev.repeat) takePair(enter ? PK.at : Math.max(0, PK.opts.findIndex((o) => o.best))); } else if (c === 'Escape') { eat(); if (!ev.repeat) dropPair(); }
    if (handIndex(c)<0) return;
  }
  if (ev.repeat || game.pan.phase !== 'play') return; if (c === 'Space') { const b = bestPick(); if (b && b.take != null) { eat(); onPlay(b.uid, { take: b.take }); } return; } const h = game.pan.hand[handIndex(c)], u = h ? h.uid : enter ? focusedUid() : null;
  if (u != null && !(PK.ask && PK.uid === u) && askPair(u)) eat(); else if (PK.ask && h) { eat(); if (PK.uid === u) takePair(PK.at); else { dropPair(); onPlay(u); } }
}, true);
/** 화살표로 손패를 고른다 */
function setFocus(uid) { if (uid !== focusU && uid != null) { gleam(uid); const e = cardEl(uid); e?.style.removeProperty('--tx'); e?.style.removeProperty('--ty'); } focusU = uid; if (uid != null && litU != null) setLit(null); for (const e of $$('#hand .card')) e.classList.toggle('focus', uid != null && +e.dataset.uid === uid); syncHandAria(); spread(); }
/** 길잡이가 권하는 손패를 들어 올리고, 부르는 동안(1.5초마다 한 번은 불러야 한다) 그 패만 낼 수 있게 한다 */
export function focusCard(uid) { lockU = uid; lockT = performance.now(); if (focusU !== uid && litU !== uid) setFocus(uid); }
export function moveFocus(dir) { const h = game && game.pan && game.pan.phase === 'play' ? game.pan.hand : []; if (!h.length) return; const from = focusU ?? hoverU; let k = h.findIndex((c) => c.uid === from); k = k < 0 ? (dir > 0 ? 0 : h.length - 1) : (k + dir + h.length) % h.length; setFocus(h[k].uid); hoverCard(focusU, $(`#hand .card[data-uid="${focusU}"]`)); }
export function focusedUid() { return focusU != null && game.pan && game.pan.hand.some((c) => c.uid === focusU) ? focusU : null; }

// ───────────────────────── 먹은 패 ─────────────────────────
const CAP = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
/** 피 n장이 내는 점수. 셈은 엔진의 것을 쓴다 */
const piPts = (n, overflow=game.has('overflow')) => piPoints(n) + (overflow ? Math.max(0, Math.min(n, TV.overflow.max) - TV.overflow.from) : 0); // 끝까지 한 장에 1점. 넘치는 잔이 있으면 20장 넘긴 피는 2점(80장까지)
// 강탈 연출 중 점수판과 먹은 패가 다시 그려져도 집계용 숫자를 교체하지 않는다.
let piRolling=null;
function rollingPi() {
  return piRolling && piRolling.pan===game.pan && piRolling.head.isConnected && piRolling.num.parentNode===piRolling.f;
}
/** 피 칸 아래의 점수. 먹은 피·뺏은 피·보너스 피를 똑같이 센다. 바닥에 깔려 아직 못 거둔 보너스는 "+N장" 으로 앞에 적어, 점수판의 눈금과 어긋나지 않게 한다 */
function paintPiPts() {
  if(rollingPi())return;
  const pb = $('#cap-pi'), up = heldPi(), n = view.pi + up, p = piPts(n); let f = $('.pi-pts', pb); if (!f) { f = el('div', 'pi-pts'); f._n = 0; pb.appendChild(f); }
  if (busy && p < f._n && piPts(piCount(game.pan)) >= f._n) return; // 깔린 보너스가 칸으로 날아드는 동안에는 줄었다 늘지 않는다
  const t = n < 1 ? '' : n < 10 ? `${10 - n}장 더 = <b>1점</b>` : `${up ? `+${fmt(up)}장 ` : ''}${!up&&p>piPoints(n)?`<b>${fmt(piPoints(n))}점</b> <small>부적 +${fmt(p-piPoints(n))}</small>`:`= <b>${fmt(p)}점</b>`}`; f.hidden = !t; put(f, t); if (p > f._n) piUp(f); f._n = p;
}
// 숫자가 바뀔 때마다 배치를 다시 읽지 않고, 아직 재생 중인 같은 효과만 교체한다.
const pulses = new WeakMap();
function pulse(node, frames, duration, easing = 'ease-out') {
  if (vfx.reduced || !node.animate) return;
  pulses.get(node)?.cancel();
  const a = node.animate(frames, {duration,easing});
  pulses.set(node,a);
  a.onfinish = () => { if (pulses.get(node) === a) pulses.delete(node); };
}
const piUp = node => pulse(node,[{scale:'1'},{scale:'1.4',offset:.4},{scale:'1'}],340);
/** 피 장수를 먼저 정하고 같은 프레임에서 그 장수의 점수를 계산한다. 10장과 부적 문턱에서도 어긋나지 않는다. */
export function rollPiCount(from, to, ms, onCount) {
  const box=$('#cap-pi'), head=$('.cap-head b',box), held=heldPi(), overflow=game.has('overflow');
  let f=$('.pi-pts',box);
  if(!f){f=el('div','pi-pts'); f._n=0; box.appendChild(f);}
  const t0=performance.now(), duration=Math.max(1,ms/spd());
  const key=head._roll=(head._roll||0)+1;
  const num=el('b');
  f.replaceChildren(held?'+'+fmt(held)+'장 = ':'= ',num); f._h=null; f.hidden=false;
  const counting=el('span','pi-counting','집계 중');
  if(from!==to)f.append(counting);
  const roll=piRolling={pan:game.pan,head,num,f};
  function closeRoll(){
    counting.remove();
    if(piRolling===roll)piRolling=null;
  }
  let last, bounce=-Infinity;
  const step=time=>{
    if(piRolling!==roll||head._roll!==key||!rollingPi()){closeRoll();return;}
    const k=Math.max(0,Math.min(1,(time-t0)/duration));
    const n=Math.round(from+(to-from)*(1-(1-k)**3));
    if(n!==last) {
      const points=piPts(n+held,overflow);
      head.textContent=fmt(n);
      num.textContent=fmt(points)+'점';
      onCount?.(n,points,held);
      if(points>f._n&&(time-bounce>185||n===to)){piUp(f);bounce=time;}
      f._n=points;last=n;
      if(n===to){closeRoll();head._roll++;return;}
    }
    if(k<1)requestAnimationFrame(step);
    else head._roll++;
  };
  step(t0);
  const finish=()=>{if(piRolling===roll)step(t0+duration+1);};
  setTimeout(finish,duration+60);
  return finish;
}
/** 쌍피로 센 국진의 수. 엔진의 피 셈에서 열끗 칸이 보탠 장수로 거꾸로 읽는다. 국화주가 있으면 열끗이면서 쌍피라 0 */
const gukN = () => { const p = game.pan; return !p || p.wine || !p.cap.yeol.some((c) => c.month === 9) ? 0 : (piCount(p) - piCount({ ...p, cap: { ...p.cap, yeol: [] } })) / 2; };
export function renderCaps() {
  const pan = game.pan; if (!busy) syncLaid(); const two = pan.stolenPi > 0; paintPiPts();
  { const yb = $('#cap-yeol'), k = gukN(); let f = $('.guk-note', yb); if (!f && k) { f = el('div', 'guk-note'); yb.appendChild(f); } if (f) { f.hidden = !k; put(f, k ? `국진 <b>${fmt(k)}장</b>은 쌍피로` : ''); } } // 칸의 장수와 셈판의 장수가 다른 까닭
  for (const t of ['gwang', 'yeol', 'tti', 'pi']) {
    if(t==='pi'&&rollingPi())continue;
    const box = $('#cap-' + t); const arr = t === 'pi' && laid.size ? pan.cap.pi.filter((c) => !laid.has(c.uid)) : pan.cap[t]; const n = t === 'pi' ? view.pi : arr.length;
    const head = box.querySelector('.cap-head'); const hot = t === 'pi' && n >= 50 ? '!!' : ''; if (head.textContent !== `${CAP[t]} ${fmt(n)}${hot}`) head.innerHTML = `${CAP[t]} <b>${fmt(n)}</b>${hot}`; // 연출이 숫자를 직접 굴리므로 화면 글자와 견준다
    if (t === 'pi') head.classList.toggle('rage', n >= 50);
    const wrap = box.querySelector('.cap-cards'); const imgs = arr.slice(t === 'pi' && two ? -4 : -9).map(cardImg), own = imgs.length;
    if (t === 'pi' && pan.stolenPi > 0) for (let k = 0; k < Math.min(6, Math.ceil(pan.stolenPi / 9)); k++) imgs.push(art('assets/cards/back.png'));
    const half = t === 'pi' && two, key = half + imgs.join(); if (wrap._k === key && wrap.children.length === imgs.length) continue; const prevLen = wrap._n || 0; wrap._k = key; wrap._n = imgs.length; wrap.innerHTML = '';
    const animateLand = imgs.length > prevLen && !meta.settings.lowSpec && !isReducedMotion();
    const landFrom = Math.max(prevLen, imgs.length - 3);
    const step = imgs.length > 1 ? Math.min(17, 78 / (imgs.length - 1)) : 0; imgs.forEach((src, k) => { const m = el('div', 'mini'); m.style.backgroundImage = `url('${src}')`; m.style.left = (half ? (k < own ? k * Math.min(7, 20 / Math.max(1, own - 1)) : 54 + (k - own) * 4.6) : k * step) + 'px'; if (half && k >= own) m.classList.add('robbed'); if (animateLand && k >= landFrom) { m.classList.add('cap-land'); m.style.setProperty('--land-d', `${(k - landFrom) * 35}ms`); } wrap.appendChild(m); });
  }
}
/** 먹은 패 칸에 손을 올리면: 족보까지 얼마나 남았나 */
function capNote(t) {
  const cap = game.pan && game.pan.cap; if (!cap) return ''; const a = cap[t], L = [];
  if(t==='gwang'&&game.cnt('darkmoon'))return '<span class="cap-now cap-disabled">광 <b>'+a.length+'장</b> · 그믐 부적</span><span>광 점수와 광박이 사라진다.</span>';
  if(t==='yeol'&&game.cnt('shears'))return '<span class="cap-now cap-disabled">열끗 <b>'+a.length+'장</b> · 비단 가위 부적</span><span>열끗·고도리·멍따가 적용되지 않는다.</span>';
  const set = key => {
    const {cards,name,need,count,reduced,pts}=setProgress(game,key);
    const line=s.lines.find(l=>l.key===key&&l.pts>0);
    const tag=line?(count<need?'비띠로 완성':'완성'):(Math.min(count,need)+'/'+need+'종');
    const label=(reduced?TALISMAN_BY_ID[reduced].name+' · ':'기본 ')+pts+'점';
    const pics=cards.map(({id,got,def})=>{
      const seen=got?'획득':game.banished?.includes(def.month)?'봉인':'';
      return '<span data-ref="'+id+'" class="cap-piece'+(got?' picked':'')+'"><img src="'+art(def.img)+'" alt="'+def.name+'" width="28" height="42">'+
        '<span>'+def.month+'월'+(seen?'<small>'+seen+'</small>':'')+'</span></span>';
    }).join('');
    return '<span class="cap-set"><span class="cap-kind">'+name+' <b>'+tag+'</b><small>'+label+'</small></span>'+pics+'</span>';
  };
  const s = busy && lastScore ? lastScore : game.score(), n = t === 'pi' ? view.pi : a.length, guk = t === 'yeol' ? gukN() : 0, pts = t === 'pi' ? piPts(n) : s.lines.filter((l) => l.key === t).reduce((x, l) => x + l.pts, 0), from = { gwang: 3, yeol: fromN('열끗'), tti: fromN('띠'), pi: 10 }[t], KO = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' }[t];
  const each = t === 'gwang' ? '' : ` (${from}장부터 한 장에 1점${t === 'pi' && game.has('overflow') ? `, ${TV.overflow.from+1}~${TV.overflow.max}장은 2점` : ''})`; const top = (x) => `<span class="cap-now">${KO} <b>${fmt(n - guk)}장</b>${n - guk < from ? `, ${from}장부터 점수` : ` = <b>${fmt(pts)}점</b>${x}`}</span>`; L.push(top(each));
  if(t==='pi'&&pts>piPoints(n))L.push(`<span>피 족보 <b>${fmt(piPoints(n))}점</b> + 넘치는 잔 <b>${fmt(pts-piPoints(n))}점</b> · 부적 보너스는 날 점수에서 제외</span>`);
  if (t === 'gwang') {
    const five=game.cnt('lonelylight')?TV.lonelylight.need:5;
    const rain=game.cnt('raincoat')?'도롱이로 비광도 온전한 광':'비광이 끼면 2점';
    if(a.length<3)L.push('<span>'+(3-a.length)+'장 더 먹으면 <b>삼광</b> 3점 · '+rain+'</span>');
    else if(a.length<five)L.push('<span>'+(five-a.length)+'장 더 먹으면 <b>오광 '+gwangPoints(5,0)+'점</b></span>');
    else if(a.length<5)L.push('<span>외광 부적 · 광 '+five+'장과 5장은 모두 <b>오광 '+gwangPoints(5,0)+'점</b></span><span>광 6장부터 <b>'+gwangPoints(6,0)+'점</b>으로 오른다.</span>');
    else L.push('<span>'+(a.length===5?'오광 완성 · ':'')+'광 '+(a.length+1)+'장이면 <b>'+fmt(gwangPoints(a.length+1,0))+'점</b></span>');
  }
  if (guk) L.push(`<span>국진 <b>${fmt(guk)}장</b>은 점수가 높은 쌍피로 셌다</span>`);
  if (t === 'yeol') L.push(set('godori'), '<span>열끗 7장부터 멍따 · 판 배수 ×2</span>');
  if (t === 'tti') {
    L.push(set('hong'),set('cheong'),set('cho'));
    if(game.cnt('threads')&&a.some(c=>c.ribbon==='bi'))L.push('<span>청실홍실 · 비띠가 모자란 달을 채운다.</span>');
  }
  const made=s.lines.filter(l=>l.zone===t&&['godori','hong','cheong','cho'].includes(l.key)&&l.pts>0);
  if(made.length)L.push('<span>적용된 족보 <b>'+made.map(l=>l.label+' '+l.pts+'점').join(' · ')+'</b></span>');
  const brief = [top(''), ...L.slice(1)].join(''); // 여기까지가 짧은 글. 피박 기준은 펴야 나온다
  if (t === 'pi' && game.piBakLine) L.push(`<span>피로 점수를 내면, 피가 <b>${fmt(game.piBakLine())}장</b>보다 적은 백귀는 피박 2배</span>`, `<span>백귀가 피로 점수를 내고 먼저 나면, 내 피가 <b>${game.piBakLine(true)}장</b>보다 적을 때 내가 피박</span>`);
  return [brief, L.join('')];
}
for (const t of Object.keys(CAP)) tipOn($('#cap-' + t), () => capNote(t));

// ───────────────────────── 점수판 ─────────────────────────
let lastScore = null;
/** 칸에 맞게 글자 크기를 줄인다 */
const fitNum = (node, text) => { if (node.textContent !== text) node.textContent = text; const z = text.length > 12 ? 'xxl' : text.length > 9 ? 'xl' : text.length > 6 ? 'l' : ''; if (node.dataset.len !== z) node.dataset.len = z; };
function paintScore(base, mult, total, about = false) { fitNum($('#score-base'), fmt(base)); fitNum($('#score-mult'), fmt(mult)); fitNum($('#score-num'), (about ? '약 ' : '') + fmt(total)); }
/** 해골 셋: 스스로 파산시킨 백귀가 늘면 하나씩 눈에 불이 붙고 강탈이 세진다 */
function renderSkulls() { const n = game?.skull?.n || 0; $$('#skulls .sk').forEach((e, k) => e.classList.toggle('on', k < n)); }
const hal = (p) => [p >= 10 ? `${Math.floor(p / 10)}할` : '', p % 10 ? `${p % 10}푼` : ''].filter(Boolean).join(' ');
tipOn($('#skulls'), () => { const s = game?.skull; if (!s) return ''; return `<strong>해골의 눈 ${s.n}/3</strong><span>파산시킨 백귀 ${fmt(s.have)}명. ${s.pct > 0 ? `강탈이 ${hal(s.pct)} 세다.` : '아직 모두 잠들었다.'}</span>${s.need != null ? `<span>${fmt(s.need - s.have)}명 더 파산시키면 강탈이 ${hal(s.nextPct)} 세진다.</span>` : '<span>해골이 모두 눈을 떴다.</span>'}`; });
const fireLevel = (n) => (n >= 50000 ? 6 : n >= 20000 ? 5 : n >= 8000 ? 4 : n >= 2000 ? 3 : n >= 500 ? 2 : n >= 150 ? 1 : 0);
/** 날 자격을 따지는 점수와 문턱. 새 엔진은 먹은 피·뺏은 피·보너스 피를 모두 센 score.own 과 askNeed() 로, 옛 엔진은 족보 전체로 판정한다 */
const ownOf = (s) => (s.own != null ? s.own : s.jokbo);
const askNeed = () => (game.askNeed ? game.askNeed() : Math.max(CFG.stopScore, Math.floor(game.pan.lastGoScore) + 1));
/** 물을 자격이 되는가. 판정은 엔진의 canAsk() 하나를 함께 쓴다 */
const canAsk = (s) => (game.canAsk ? game.canAsk(s) : ownOf(s) >= askNeed());
/** 지금 고/스톱을 물어보지 않는 까닭 한 줄 */
/** 부적이 날 자격을 막고 있을 때(칠성방울): 강탈이 몇 번 더 터져야 하나. 막는 것이 없으면 빈 글 */
const blockWhy = (own) => { const b = game.askBlock && game.askBlock(); if (!b) return ''; const need = askNeed(), t = (TALISMAN_BY_ID[b.id] || {}).name || '부적'; return own >= need ? `${t}: 강탈 ${b.left}번 더 터져야 난다` : `내 점수 ${fmt(own)}/${fmt(need)} · 강탈 ${b.left}번 더`; };
/** 날 때까지를 일곱 눈금으로. 금빛은 내 점수(엔진의 own), 밝은 것은 이 패를 내면 차는 눈금. 다 차면(고·스톱을 묻는 순간) 눈금마다 불이 붙는다 */
function stopBar(s, was = null) {
  const pan = game.pan; if (!pan || !['play', 'gostop'].includes(pan.phase) || pan.go || s.own == null || (game.askBlock && game.askBlock())) return ''; const S = askNeed(), own = Math.min(S, Math.max(0, Math.floor(s.own))); if (S > 12 || (s.own >= S && game.needGo() > pan.go)) return '';
  return `<span class="sw-l">${was == null ? '족보' : '내면'} <b>${fmt(s.own)}</b>/${S}</span><span class="sw-p${own >= S ? ' full' : ''}${own >= S && was != null && was < S ? ' lit' : ''}" style="--pw:${Math.min(20, Math.floor((160 - 14 * Math.max(0, fmt(s.own).length - 1)) / S) - 3)}px">${Array.from({ length: S }, (_, k) => `<i class="${k < own ? (was != null && k >= was ? 'up' : 'on') : ''}"></i>`).join('')}</span>`;
}
export function stopWhy(s = game.score()) {
  const pan = game.pan; if (pan && pan.phase === 'gostop' && pan.tong && !pan.go && !pan.turn) { const l = (s.lines || []).find((x) => x.key === 'tong'); if (l) return `총통! ${pan.tong}월 넉 장 ${fmt(l.pts)}점`; } if (!pan || pan.phase !== 'play') return ''; const bar = blockWhy(ownOf(s)); if (bar) return bar;
  const S = game.pan.go ? CFG.stopScore : Math.max(CFG.stopScore, askNeed()), mine = ownOf(s), nm = '내 점수', left = askNeed() - mine, need = game.needGo(), late = need - pan.go, ok = canAsk(s), soon = game.canAsk ? '이번 패를 내면' : '이번 차례가 끝나면'; // 새 엔진은 백귀가 움직이기 전에 묻는다. late: 스톱하기 전에 더 불러야 하는 고
  if (late > 0) return mine < S && !pan.go ? `${nm} ${fmt(mine)}/${S}점 · 스톱은 ${need}고부터` : !ok ? `${nm} ${fmt(left)}점 더 오르면 고 · 스톱은 ${need}고부터` : `${soon} 고 · 스톱은 ${need}고부터`;
  if (ok) return `${soon} 스톱할 수 있다`;
  if (mine < S && !pan.go) return `${nm} ${fmt(mine)}/${S}`;
  return `${nm} ${fmt(left)}점 더 오르면 스톱`;
}
const dokOn = () => !!(game.pan && game.guardBy() !== 'pangwan' && !game._lastGo?.() && game.pan.go > (game.needGo ? game.needGo() : 0)); // 염라가 억지로 시킨 고는 독박으로 치지 않는다 (엔진과 같은 셈)
const goText = () => (game.pan && game.pan.go > 0 ? ` · ${game.pan.go}고` : '');
/** 패가 많이 겹치면 지금 실제로 난 족보를 모은 패 위에 표시한다. */
function showMadeHands(s) {
  for (const type of ['gwang','yeol','tti']) {
    const box=$('#cap-'+type);
    let out=$('.cap-proof',box);
    const lines=(s.lines||[]).filter(l=>l.zone===type&&l.pts>0&&!l.relic);
    const groups=lines.filter(l=>['godori','hong','cheong','cho'].includes(l.key));
    const many=(game.pan?.cap?.[type]?.length||0)>=8;
    let text='';
    if(groups.length>1)text=groups.map(l=>l.label.split(' ')[0]).join(' ');
    else if(groups.length)text=groups[0].label;
    else if(many&&lines.length)text=type==='gwang'?lines[0].label:CAP[type]+' '+fmt(lines[0].pts)+'점';
    if(!out&&!text)continue;
    if(!out){out=el('div','cap-proof');box.appendChild(out);}
    txt(out,text);out.hidden=!text;
  }
}
let _lastOkPan = null, _lastOkTier = 0;
function syncOverkillPlate(total) {
  const sp = $('#score-plate'), badge = $('#overkill-badge');
  if (!sp || !badge) return;
  const pan = game?.pan;
  if (_lastOkPan !== pan) { _lastOkPan = pan; _lastOkTier = 0; }
  const active = !!(pan && pan.phase !== 'ended');
  const ok = active ? overkillInfo(game, total) : { tier: 0, pct: 0, short: '', nearNext: false, nextLabel: '' };
  // Muse M-1/M-2/L-4: Tier1(150%)은 조용한 색온도만(배지 소음 0), Tier2+(250%+)부터 배지 표시, 근접(85~92%) vs 임박!(93~99%) 2단 분리
  const effTier = active ? Math.max(_lastOkTier, ok.tier) : 0;
  sp.dataset.overkill = String(effTier);
  sp.dataset.overkillNear = active && ok.nearStage > 0 ? String(ok.nearStage) : '0';
  const showNear = active && ok.nearStage > 0 && effTier >= 1;
  if (effTier >= 2) {
    badge.hidden = false;
    badge.dataset.tier = String(effTier);
    const lbl = showNear && ok.nextLabel
      ? `${ok.nextLabel} ${ok.nearStage >= 2 ? '임박!' : '근접'}`
      : `${ok.pct}% ${ok.short || (effTier >= 3 ? '한계돌파!' : '백귀 술렁')}`;
    txt(badge, lbl);
    if (effTier > _lastOkTier && !isReducedMotion()) {
      badge.classList.remove('ok-pop');
      void badge.offsetWidth;
      badge.classList.add('ok-pop');
      setTimeout(() => badge.classList.remove('ok-pop'), 260);
    }
  } else if (showNear && ok.nextLabel) {
    badge.hidden = false;
    badge.dataset.tier = 'near';
    txt(badge, `${ok.nextLabel} ${ok.nearStage >= 2 ? '임박!' : '근접'}`);
  } else {
    badge.hidden = true;
    delete badge.dataset.tier;
  }
  _lastOkTier = effTier;
}
export function renderScore(sc = null) {
  const s = sc || game.score(); const pan = game.pan; lastScore = s; $('#score-plate').classList.remove('pre', 'up', 'down', 'hot'); txt($('#score-label'), '판 점수'); paintScore(s.base, s.mult, s.total); renderSkulls(); paintPiPts();
  showMadeHands(s);
  txt($('#score-go'), goText());
  const w = $('#stop-why'); paintWhy(stopWhy(s)); if (w.hidden !== !w.textContent) w.hidden = !w.textContent;
  const cl = $('#scr-battle').classList; cl.toggle('go3', pan.go >= 5); cl.toggle('go2', pan.go >= 3 && pan.go < 5); cl.toggle('go1', pan.go >= 1 && pan.go < 3);
  const on = pan.phase !== 'ended'; vfx.setScoreAnchor?.({ x: 1006, y: 625, w: 252, h: 60 }); vfx.scoreFire?.(on ? fireLevel(s.total) : 0); vfx.heat?.(on ? Math.min(3, pan.go) : 0);
  syncOverkillPlate(s.total);
}
/** 날 자격 한 줄. 고를 외쳐 스톱이 잠긴 동안에는 짧고 크게 */
function paintWhy(why) { const w = $('#stop-why'), lock = why && game.pan && game.pan.go > 0 && !$('#score-plate').classList.contains('pre') ? stopLock() : ''; $('#score-plate').classList.toggle('locked', !!lock); const bar = !lock && lastScore ? stopBar(lastScore) : ''; w.classList.toggle('bar', !!bar); if (bar) { putBar(w, bar); pour(w, lastScore.own); } else say(w, lock ? (askNeed()>ownOf(lastScore) ? `족보 ${fmt(ownOf(lastScore))}점 · ${fmt(askNeed()-ownOf(lastScore))}점 더 따면 ${game.needGo()>game.pan.go?'고':'다시 선택'}` : `스톱 잠김 · ${lock}`) : why); }
/** 점수가 오르면 눈금이 하나씩 차오르고, 다 찬 다음에 불이 옮겨붙는다. 같은 글은 다시 그리지 않으므로(put) 움직임은 표시만 덧붙여 얹는다 */
const gauge = { pan: null, own: 0 };
function pour(w, own) {
  const was = gauge.pan === game.pan ? gauge.own : own; gauge.pan = game.pan; gauge.own = own; if (own <= was) return; const box = $('.sw-p', w), l = [...box.children], S = l.length, a = Math.max(0, Math.floor(was)), b = Math.min(S, Math.floor(own)); if (a >= S) return;
  l.slice(a, b).forEach((e, k) => { e.style.setProperty('--k', k); e.classList.add('new'); }); box.style.setProperty('--w', (b - a) * 70 + 'ms'); if (b >= S) box.classList.add('lit');
  const n = $('.sw-l b', w), t0 = performance.now(), ms = (b - a) * 70 + 120; if (own - was < 2) return; const go = () => { if (!n.isConnected || gauge.own !== own || n.closest('#score-plate').classList.contains('pre')) return; const r = Math.min(1, (performance.now() - t0) / ms); n.textContent = fmt(r < 1 ? Math.floor(was + (own - was) * r) : own); if (r < 1) requestAnimationFrame(go); }; go();
}
function putBar(w, html) { if (!w.firstElementChild) w._h = null; put(w, html); }
/** 눈금을 그렸던 자리에 글을 쓴다 */
function say(w, t) { w.classList.remove('bar'); w._h = null; txt(w, t); const z = t.length > 21 ? 'xl' : t.length > 16 ? 'l' : ''; if (w.dataset.len !== z) w.dataset.len = z; }
/** 점수판에 손을 올리면: 점은 무엇이 모였고 배는 어떤 차례로 붙었나. 손패를 고르는 중이면 그 패를 냈을 때의 셈 */
let shown = null;
function scoreNote() {
  if (shown && !PK.ask && focusU == null && press == null) hoverCard(null); // 손패에서 곧장 옮겨 오면 앞 패의 예상값이 아니라 지금 점수를 보인다
  const s = shown || lastScore; if (!s || !s.steps) return ''; const P = s.steps.filter((x) => x.kind === 'pts'), M = s.steps.filter((x) => x.kind === 'plus' || x.kind === 'x'), F = s.steps.filter((x) => x.kind === 'final');
  if (!P.length && !M.length && !F.length) return '<strong>점수 셈</strong><span>아직 낸 족보가 없다. 광 3장, 띠 5장, 열끗 5장, 피 10장부터 점수가 난다</span>';
  return `<strong>${fmt(s.base)}점 × ${fmt(s.mult)}배${s.final ? ` + ${fmt(s.final)}` : ''} = ${fmt(s.total)}점</strong><span class="sn-p">${P.map((x) => `${x.label} <b>${fmt(x.v)}</b>`).join(' + ') || '점 없음'}</span>${M.length ? `<span class="sn-m">${M.map((x) => `${x.label} <b>${x.kind === 'x' ? '배수 x' + fmt(x.v) : `배수 +${fmt(x.v)}`}</b>`).join(' → ')}</span>` : ''}${F.length ? `<span>마지막에 ${F.map((x) => `${x.label} <b>+${fmt(x.v)}</b>`).join(' + ')}</span>` : ''}`;
}
for (const q of ['#score-live', '#score-text']) tipOn($(q), scoreNote);
const pan0 = () => !(game.pan.go > 0);
/** 날 자격 한 줄에 손을 올리면: 무엇이 자격에 들어갔나 */
tipOn($('#stop-why'), () => {
  if (!game || !game.pan) return ''; const s = game.score(); if (s.own == null) return ''; const keys = new Set(s.ownKeys || []), L = s.lines.filter((l) => keys.has(l.key) && l.key !== 'pi' && l.key !== 'baekpi').map((l) => `${l.label} ${l.pts}점`); if (keys.has('pi')) L.push(`피 ${fmt(s.ownPi)}장 ${fmt(piPts(s.ownPi))}점`);
  return `<strong>내 점수 ${fmt(s.own)}점</strong><span>${L.length ? L.join(' · ') : '아직 낸 족보가 없다'}</span><span>족보 ${CFG.stopScore}점부터 고와 스톱을 고른다${game.pan?.go ? '. 이번에는 ' + askNeed() + '점이 되면 다시 고른다' : '. 고를 부른 뒤에는 1점만 올라도 다시 고른다'}</span><span>판 점수는 여기에 부적의 점수와 배수를 얹은 것이다. 스톱 수금은 판 점수에 단가와 상대별 박을 적용한다</span>${game.askBlock && game.askBlock() ? `<span class="bad">${stopWhy(s)}</span>` : ''}`;
});
/** 손을 올린 패를 냈을 때의 점수를 점수판에 미리 보여 준다 */
// 공개된 바닥패에 붙은 얼굴의 뜻. 손에서 먹을 때도, 바닥을 직접 가리킬 때도 같은 자리를 짚는다.
let pointedSeat=null,pointedCard=null,markTimer=0;
function expireMark(){ markTimer=setTimeout(()=>signalTarget(),3200); }
// 포인터로 상대가 노리는 패를 짚으면 내 손에서 그 패와 맞출 수 있는 패만 밝힌다.
// 뒤집을 패를 미리 쓰지 않고, 짝 선택이 없으면 실제 기본 선택을 따른다.
function matchingKeys(c,light=false){
  if(!meta.settings.hint||PK.ask||!c?.month||covered(game.pan))return [];
  const keys=[],lock=lockedCard(),mayAsk=meta.settings.askPair!==false&&lock==null;
  for(const h of game.pan.hand){
    if(lock!=null&&lock!==h.uid)continue;
    if(h.faceless||h.month!==c.month||h.curse||h.bonus||h.wild)continue;
    if(!game.preview(h.uid,{odds:false})?.targets.includes(c.uid)
        && !(mayAsk&&pairsOf(h.uid)?.some(o=>o.uid===c.uid)))continue;
    const node=cardEl(h.uid);
    if(!node)continue;
    if(light)node.classList.add('counter-pick');
    const key=node.querySelector('.no')?.textContent;
    if(key)keys.push(key);
  }
  return keys;
}
function showCounters(c){
  const keys=matchingKeys(c,true);
  return keys.length?'　·　견제할 손패  '+keys.join(' · '):'';
}
// 고·스톱을 결정하기 전에 패를 다시 본다. 이때 고와 스톱 입력은 모두 막는다.
const inspect=$('#btn-inspect');
function inspectBoard(want){
  const stage=$('#stage');
  if(want&&(busy||!stage.classList.contains('deciding')||game?.pan?.phase!=='gostop'))return;
  stage.classList.toggle('inspect-board',want);
  inspect.setAttribute('aria-pressed',String(want));
  inspect.blur();audio.ui();
}
inspect.addEventListener('click',()=>inspectBoard(!$('#stage').classList.contains('inspect-board')));
window.addEventListener('keydown',e=>{
  if($('dialog[open]')||$('#scr-battle').hidden||!$('#stage').classList.contains('deciding')||e.metaKey||e.altKey||e.ctrlKey)return;
  const on=$('#stage').classList.contains('inspect-board');
  if(e.code!=='KeyI'&&(!on||!['Escape','KeyG','KeyS','Space','Tab','Enter','NumpadEnter','ArrowLeft','ArrowRight','KeyV','KeyB'].includes(e.code)))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(!e.repeat&&['KeyI','Escape','Enter','Space','NumpadEnter'].includes(e.code))inspectBoard(!on);
},true);
const paintTactics=installTactics({
  dangers:()=>dg.l,fresh:dgFresh,front:frontThree,odds:firstOdds,plan:g=>planLine(g),wins:winCards,face:g=>ghostImg(g),left:g=>stopLeft(g),art:cardImg,
  held:capturedRow,dok:dokOn,narrow:()=>slotCount()>=7,choosing:()=>!!PK.ask||lockedCard()!=null,clear:()=>{hideGhostTip();signalTarget();},keys:matchingKeys,signal:c=>{signalTarget([c],true);expireMark();},
  pairs:pairsOf,keyOf:c=>cardEl(c.uid)?.querySelector('.no')?.textContent,
  mark(row){
    signalTarget(row.targets,true);
    for(const n of $$('#hand .counter-pick'))n.classList.remove('counter-pick');
    cardEl(row.c.uid)?.classList.add('counter-pick');
    for(const c of row.targets)pairEl(c)?.classList.add('duel-mark');
    expireMark();
  },
  motive(g,c){
    const hit=winCards(g);
    if(hit?.n===1&&hit.l.includes(c.id))return '스톱 점수 도달';
    return g.plan && wants(g.plan,c) ? planName(g.plan)+' 노림' : '';
  },
  target(c){
    const seat=$('#floor .card[data-uid="'+c.uid+'"] .wantby')?.dataset.k?.split(',')[0];
    const who=seat!=null&&game.ghosts[Number(seat)];
    return who?.state==='alive'&&!(who.stun>0)?who:null;
  },
});
function signalTarget(cards=[],floorOnly=false){
  clearTimeout(markTimer);
  for(const n of $$('#hand .counter-pick'))n.classList.remove('counter-pick');
  for(const n of $$('#floor .duel-mark'))n.classList.remove('duel-mark');
  const box=$('#watch-seat');
  if(pointedSeat)pointedSeat.classList.remove('watching');
  pointedCard?.classList.remove('watching');
  pointedSeat=null;pointedCard=null;box.hidden=true;
  if(busy||!game?.pan||game.pan.phase!=='play'||$('#scr-battle').classList.contains('veil-rivals'))return;
  for(const c of cards){
    if(!c||c.hidden||c.faceless)continue;
    const wanted=$('#floor .card[data-uid="'+c.uid+'"] .wantby')?.dataset.k;
    if(!wanted)continue;
    const i=Number(wanted.split(',')[0]),g=game.ghosts[i];
    if(g?.state!=='alive'||g.stun>0)continue;
    const w=winCards(g), almost=w?.n===1&&w.l.includes(c.id);
    const need=almost?((g.warn||0)+1<game._warnNeed()?'먹으면 스톱 점수 · 첫 예고':'먹으면 스톱 점수 도달'):g.plan&&wants(g.plan,c)?planName(g.plan)+' 노림':'노리는 패';
    box.textContent=(i+1)+'번 '+g.name+'　·　'+c.month+'월 '+({pi:'피',tti:'띠',gwang:'광',yeol:'열끗'}[c.type]||'패')+'　'+need+(floorOnly?showCounters(c):'');
    pointedCard=$('#floor .card[data-uid="'+c.uid+'"]');pointedCard?.classList.add('watching');
    box.hidden=false;pointedSeat=gEls[i];pointedSeat?.classList.add('watching');return;
  }
}
$('#floor').addEventListener('pointerover',ev=>{
  if (ev.pointerType === 'touch') return;
  const card=ev.target.closest('.card.wanted');if(!card)return;
  signalTarget([game?.pan?.floor.find(c=>c.uid===+card.dataset.uid)],true);
});
$('#floor').addEventListener('pointerout',ev=>{const e=ev.target.closest('.card.wanted');if(e&&!e.contains(ev.relatedTarget))signalTarget();});
export function clearPreview() {
  showPreview(null);
  setLit(null);
}
function showPreview(q) {
  signalTarget(q?.tg||[]);
  const sp = $('#score-plate'); shown = q && q.sc ? q.sc : null; if (!q || !q.sc) { if (sp.classList.contains('pre') && lastScore) { sp.classList.remove('pre', 'up', 'down'); txt($('#score-go'), goText()); $('#score-label').textContent = '판 점수'; paintScore(lastScore.base, lastScore.mult, lastScore.total); paintWhy(stopWhy(lastScore)); } return; }
  const d = q.sc.total - (lastScore ? lastScore.total : 0), up = d > 0, down = d < 0; sp.classList.add('pre'); sp.classList.remove('locked'); sp.classList.toggle('up', up); sp.classList.toggle('down', down); $('#score-label').textContent = up || down ? '내면 점수' : calls(q) ? '지금 점수' : '점수 그대로'; /* 쪽이 확실한 패는 뒤집은 뒤에 오른다. 그대로라고 하면 거짓이 된다 */ paintScore(q.sc.base, q.sc.mult, q.sc.total, q.about && d !== 0); txt($('#score-go'), down ? ` (${minus(d)})` : goText()); if (down) { say($('#stop-why'), whyDown(lastScore, q.sc) || '점수가 줄어든다'); return; }
  if (lastScore && q.sc.own != null) { const w = $('#stop-why'), more = q.sc.own > lastScore.own, bar = more ? stopBar(q.sc, lastScore.own) : stopBar(lastScore); if (bar) { w.classList.add('bar'); putBar(w, bar); } else say(w, more ? (game.askBlock && game.askBlock() ? stopWhy(q.sc) : `내면 ${fmt(q.sc.own)}/${fmt(askNeed())}`) : stopWhy(lastScore)); }
}
/** 점수판의 점 × 배 를 바꾸고 튕긴다 (정산 카운팅과 실시간 표시가 함께 쓴다). total 을 주면 최종 더하기까지 넣은 값으로 보인다 */
let _yakuScoreCount = 0;
export function setLiveScore(base, mult, { rolling = false, hot = false, total = null, own = null } = {}) { // own: 연쇄의 고리마다 '내 점수' 눈금도 함께 찬다
  if (own != null && $('#stage').classList.contains('linking')) { const w = $('#stop-why'), bar = stopBar({ own }); if (bar) { w.classList.add('bar'); w.hidden = false; putBar(w, bar); pour(w, own); } }
  const sum = total ?? Math.floor(Math.round(base * mult * 100) / 100); const sp = $('#score-plate'); const was = [$('#score-base').textContent, $('#score-mult').textContent]; if (sp.classList.contains('down')) txt($('#score-go'), goText()); sp.classList.remove('pre', 'up', 'down'); $('#score-label').textContent = '판 점수'; paintScore(base, mult, sum);
  sp.classList.toggle('hot', hot);
  if (rolling) return; // 배수가 돌아가는 동안은 숫자만 동기화하고 멈출 때 한 번 타격을 준다.
  let changed = false;
  for (const [k,q] of ['#score-base','#score-mult'].entries()) {
    const label = $(q);
    if (was[k] !== label.textContent) {
      changed = true;
      pulse(label.parentElement,[
        {transform:'none'}, {transform:'scale(1.24) rotate(-2deg)',filter:'brightness(1.7)',offset:.35},{transform:'none'}
      ],260,'cubic-bezier(.2,1.5,.4,1)');
    }
  }
  pulse(sp,[{transform:'scale(1)'},{transform:'scale(1.14) rotate(-2deg)',offset:.4},{transform:'scale(1)'}],300);
  if (changed && sum >= 3 && !isReducedMotion()) {
    const prev = $('.yaku-thread', sp); if (prev) prev.remove();
    const th = el('div', 'yaku-thread');
    sp.appendChild(th);
    setTimeout(() => th.remove(), 300);
    if ((++_yakuScoreCount % 4 === 0 || game?.bossActive || game?.yeomraP2 || game?.trueYeomraP2)) {
      const sn = $('#score-num');
      if (sn && !sn.classList.contains('score-tick')) {
        sn.classList.remove('session-breath');
        void sn.offsetWidth;
        sn.classList.add('session-breath');
        setTimeout(() => sn.classList.remove('session-breath'), 940);
      }
    }
  }
  vfx.scoreFire?.(fireLevel(sum));
  syncOverkillPlate(sum);
}

// ───────────────────────── 위 막대 · 라운드 · 추격 ─────────────────────────
/** 보스 룰을 한눈에 읽는 짧은 말. 자세한 설명은 손을 올리면 나온다 */
/** 결승에서 언제 멈출 수 있는가. 띠 글과 이름표가 같은 룰을 말하게 여기 하나만 둔다. 짚 인형은 불러야 할 고를 줄인다 */
export const finalRule = (short = false) => { const n = game.needGo ? game.needGo() : 0; return n > 0 ? (short ? `${n}고 뒤 ${CFG.goStep}점 더 올리면 스톱` : `고를 ${['', '한', '두', '세'][n] || n} 번 부른 뒤 ${CFG.goStep}점 더 올리면 멈출 수 있다`) : short ? `${CFG.stopScore}점부터 스톱` : `${CFG.stopScore}점부터 멈출 수 있다`; };
const put = (node, html) => { if (node._h !== html) { node._h = html; node.innerHTML = html; } };
const displayedWager = () => game.pan?.phase === 'ended' ? lastWager.get(game.pan) : null;
const roundName = () => {
  const stamp = displayedWager(), extra = stamp?.extra ?? game.overtime, round = stamp?.round ?? game.round;
  const otCap = game.overtimeMax ?? CFG.overtimeMax;
  if (round >= CFG.finalRound) return extra ? `${extra >= otCap ? '마지막' : '결승'} 연장 ${extra}/${otCap}차` : '결승 백귀야행';
  return game.hunt ? `${Math.max(1, game.handNo)}번째 판${round === 4 ? ' · 중간 보스' : ''}` : `${round}/${CFG.finalRound}라운드`;
};
/** 지금 보스가 쓰는 룰들. 저승 단계가 높으면 둘째 룰(extra)이 붙는다 */
const bossRules = () => game.bossRules || [game.boss];
const ruleOrigin = x => BOSSES.find(b=>b?.rule === x.rule)?.name || '저승';
/** 몇 점이면 모두 파산하는가(all), 지금 스톱하면 몇 명이 파산하는가(n) */
function killNow() { const pan = game && game.pan; if (!pan || pan.phase === 'ended' || !game.alive.length) return null; const all = game.killScore ? game.killScore() : finishScore(), now = game.score().total; return { all, now, n: !now ? 0 : game.killAt ? game.killAt(now) : game.alive.filter((g) => g.nyang <= now * game.rate).length }; }
/** 첫 런에는 꼭 필요한 글만: 위 막대의 덱 장수, 모두 파산하는 점수, 덜 쓰는 자판을 뺀다. 가리키면 나오는 설명은 그대로다 */
const freshRun = () => !!game && !meta.stats.runs && !game.loop;

/** 한 명이라도 파산하는 가장 낮은 점수 */
const fk = { key: '', v: 0 };
function firstKill(k) { if (!game.killAt) return 0; const key = [game.seed, game.round, game.pan.turn, k.now, k.all, game.aliveCount].join(); if (fk.key === key) return fk.v; let lo = 1, hi = Math.max(1, k.all); while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (game.killAt(m) > 0) hi = m; else lo = m + 1; } fk.key = key; return (fk.v = lo); }
/** 스톱하면 파산할 놈은 있는데 아직 멈출 자격이 없는가. 잠긴 까닭을 짧게, 열려 있으면 빈 글 */
function stopLock() {
  const pan = game && game.pan; if (!pan || pan.phase !== 'play') return ''; const s = game.score(), left = askNeed() - ownOf(s), late = game.needGo ? game.needGo() - pan.go : 0; if (left > 0) return `${fmt(left)}점 더`; const b = game.askBlock && game.askBlock(); if (b) return `강탈 ${b.left}번 더`; return late > 0 ? `${game.needGo()}고부터` : '';
}
/** 이름표 밑에 매단 작은 판. 덱 왼쪽 빈자리에 들어가야 해서 이름과 값만 쓰고, 풀어 쓴 말은 가리킬 때 나온다 */
const learningHand=()=>!game.loop && game.round===1 && !game.overtime && game.handNo===1 && !game.isFinal && game.pan?.phase==='play' && !game.pan.go && !game.stake;
// 보유 냥으로만 본 다음 판 자릿세다. 아직 받지 않은 수금이나 굿당 효과를 선반영하지 않는다.
function seatShortfall(detail=false){
  if(!game?.pan || game.isFinal || game.pan.phase!=='play') return '';
  const round=game.nextRound, due=game.rentFor(round), gap=due-game.nyang;
  if(gap<=0 || game.rentHelp?.(game.nyang))return '';
  const amount=gap.toLocaleString('ko-KR')+'냥';
  if(detail) return '<strong>다음 자릿세 '+due.toLocaleString('ko-KR')+'냥</strong><span>가진 '+game.nyang.toLocaleString('ko-KR')+'냥으로는 '+amount+'이 부족하다. 이번 판에 수금해 채울 수 있다. 보스전에 바로 가면 그 판의 자릿세로 바뀐다.</span>';
  return '<div class="rk-row seat-short"><span>자릿세 부족</span><b>'+fmt(gap)+'냥</b></div>';
}
function killPlate(tags, shield = '') {
  const k = learningHand() ? null : killNow(), calm = freshRun() && !game.isFinal, lock = k && k.n && !calm ? stopLock() : ''; if (!k && !tags) return ''; const row = (a, b) => `<div class="rk-row"><span>${a}</span><b>${b}</b></div>`;
  return `<div class="rp-kill frame">${shield}${k ? (k.n ? (lock ? `<div class="rk-lock">${row('스톱 시 파산', `${k.n}명`)}${row('스톱까지', lock)}</div>` : row('스톱 시 파산', `${k.n}명`)) : row('첫 파산', `${fmt(firstKill(k))}점`)) + (calm || (young() && !game.isFinal && !k.now) ? '' : row(game.isFinal ? '끝내기' : '모두 파산', `${fmt(k.all)}점`)) : ''}${seatShortfall()}${tags ? `<div class="rp-tags">${tags}</div>` : ''}</div>`;
}
const killTip = () => { const k = killNow(); return k ? `<strong>${fmt(k.all)}점이면 ${game.isFinal ? '끝' : '모두 파산'}</strong><span>한 판에 이 점수로 스톱하면 남은 백귀가 모두 파산한다.${k.now ? ` ${stopLock() ? `아직은 멈출 수 없다(${stopLock()}). 멈출 수 있다면` : '지금 스톱하면'} ${k.n ? `${k.n}명이 파산한다` : '파산하는 백귀가 없다'}.` : ''}${k.n ? '' : ` 가장 가난한 백귀는 ${fmt(firstKill(k))}점부터 파산한다.`}</span>` : ''; };
// 경고가 켜지는 한 수 동안만, 살이 실제로 출발할 백귀석 하나에 모인다.
const charge=el('i','sal-charge');
charge.setAttribute('aria-hidden','true');
function syncCharge(rule) {
  const seat=rule && game.bossActive && game.pan?.phase==='play' && !vfx.calm && !vfx.reduced
    ? gEls[game.bossGhost?.i] : null;
  if(!seat){if(charge.parentNode)charge.remove();return;}
  if(charge.dataset.rule!==rule){
    charge.dataset.rule=rule;
    charge.style.setProperty('--sal-ink',spellStyle(rule)[0]);
  }
  if(charge.parentNode!==seat)seat.appendChild(charge);
}
function showBossRules(rules){
  let guard=0,charging='';
  const rows=rules.map(x=>{
    const cue=bossCue(game,x.rule);
    const badge=cue?.when ? '<em>'+cue.when+'</em>' : '';
    const source=x.extra ? ' aria-label="추가 능력 · '+ruleOrigin(x)+'"' : '';
    const text=cue?.effect||x.ruleDesc;
    guard=Math.max(guard,cue?.guard||0);
    if(cue?.urgent && !charging)charging=x.rule;
    // 동시 능력은 두 효과를 먼저 보여 준다. 제웅 횟수는 두 능력이 공유한다.
    const advice=rules.length===1&&cue?.counter?'<span class="rp-advice">'+cue.counter+'</span>':'';
    return '<div class="rp-rule cue'+(x.extra?' extra':'')+(cue?.urgent?' imminent':'')+'" data-rule="'+x.rule+'"'+source+'>'+
      '<div class="rp-when"><b>'+x.ruleName+'</b>'+badge+'</div><p>'+text+'</p>'+advice+'</div>';
  });
  syncCharge(charging);
  return {body:rows.join(''),shield:guard?'<div class="rp-shield">제웅 방어 '+guard+'회</div>':''};
}
function bossRoundTitle(){
  const name=roundName();
  const short=name.replace(/마지막 연장 .+/, '마지막 연장').replace(/연장 (\d+)\/\d+차/,'연장 $1차').replace('번째 판 · 중간 보스','판 · 보스');
  return name===short?name:'<span class="rp-full">'+name+'</span><span class="rp-short">'+short+'</span>';
}
let _lastBossPlatePan = null;
function renderRound() {
  const pan = game.pan, b = game.bossActive || (game.trial && game.isFinal) ? game.boss : null; const box = $('#round-plate'); const dbl = pan?.dbl > 1 ? pan.dbl : 0, tags = [`<b class="rp-unit">점당 ${trialNumber(displayedWager()?.rate ?? game.rate)}냥</b>`, dbl ? `<b class="rp-dbl">${{ 2: '두', 4: '네', 8: '여덟' }[dbl] || dbl} 배 판</b>` : '', game.loop > 0 ? `무한 ${game.loop + 1}회차` : '', game.stake > 0 ? `저승 ${game.stake}단계` : '', pan && pan.luckyMonth ? `운수 ${pan.luckyMonth}월` : '', ].filter(Boolean).map((s) => (s.startsWith('<') ? s : `<span>${s}</span>`)).join('');
  const gone = !b && game.boss ? game.ghosts.find((g) => g.bossId === game.boss.id) : null; // 앞에서 이미 쓰러뜨린 보스의 라운드
  const rules=showBossRules(b?bossRules():[]),hang=killPlate(tags,rules.shield);
  put(box, b ? `<div class="rp-boss frame"><img src="${game.bossGhost ? ghostImg(game.bossGhost) : b.portrait}" alt=""><div class="rp-who"><small>${bossRoundTitle()}</small><b>${b.name}</b></div>${rules.body}</div>${hang}` : gone ? `<div class="rp-boss frame gone"><img src="${ghostImg(gone)}" alt=""><div class="rp-who"><small>${bossRoundTitle()}</small><b>${game.boss.name}</b></div><div class="rp-rule"><b>${gone.state === 'pasan' ? '이미 파산' : '이미 탈락'}</b> · 보스 룰 없음</div></div>${hang}` : `<div class="rp-name frame">${roundName()}</div>${hang}`);
  box.classList.toggle('has-boss', !!(b || gone));
  box.classList.toggle('quiet-cue',!!(vfx.calm||vfx.reduced));
  // Grok R23 TOP 2: 보스 라운드 최초 진입 시 상단 규칙 배너 220ms 슬라이드인 + 햅틱
  if (b && pan && _lastBossPlatePan !== pan) {
    _lastBossPlatePan = pan;
    const rb = $('.rp-boss', box);
    if (rb && !meta.settings.lowSpec && !isReducedMotion()) {
      rb.classList.add('boss-rule-in');
      setTimeout(() => rb.classList.remove('boss-rule-in'), 260);
    }
    if (!QA) haptic(28, 1);
  }
}
/** 이 판의 자리와 배. 까닭은 가리킬 때만 말한다 */
const SEAT = { first: '첫 판이라 내가 선이다', won: '지난 판을 이겨 내가 선이다', lost: '지난 판을 져서 끝자리다', draw: '지난 판이 나가리라 끝자리다', sold: '지난 판에 광을 팔아 끝자리다' };
const seatTip = () => { const p = game && game.pan; if (!p) return ''; const last = p.seat === 1 ? 'won' : 'lost', why = game.round === 1 && !game.last ? 'first' : game.last || last, sell = why === 'lost' || (why !== 'first' && game.sellSeat?.() === 1); /* 진 다음 판에만 판다. 황금 두꺼비·도박부·광팔이 세트는 예외 */ return `<span>${SEAT[why] || SEAT[last]}${game.isFinal ? '. 결승에서는 광을 못 판다' : sell ? '. 처음 받은 손에 광이 있으면 팔 수 있다' : '. 광은 지난 판을 졌을 때만 판다'}.</span>${p.dbl > 1 ? `<span>나가리 다음이라 이번 판은 <b>점수도 물어 줄 돈도 ${p.dbl}배</b>다.</span>` : ''}`; };
const lastWager = new WeakMap();
function renderWager() {
  const plate = $('#table-wager'), g = game, pan = g.pan;
  const stageName = g.mode === 'endless'
    ? (g.stake ? ('무한 ' + (g.loop + 1) + '회·저승' + g.stake) : ('무한 ' + (g.loop + 1) + (isMobile ? '회' : '회차')))
    : g.stake ? '저승 ' + g.stake + '단계' : g.mode === 'daily' ? '오늘의 판' : '기본';
  plate?.classList.toggle('endless-loop', g.mode === 'endless' && (g.loop || 0) > 0);
  const round = Math.min(CFG.finalRound, Math.max(1, g.round));
  const panNo = g.handNo || g.stats?.pans || round;
  // 정산에 들어가며 연장 횟수가 먼저 오를 수 있으므로 개시 때 기록한 단가를 쓴다.
  const stamp = displayedWager();
  if (pan && pan.phase !== 'ended') lastWager.set(pan, { rate: g.rate, round, panNo, extra: g.overtime, stageName });
  const price = stamp?.rate ?? g.rate, r = stamp?.round || round, pNo = stamp?.panNo || panNo, extra = stamp?.extra ?? g.overtime;
  const where = extra ? '연장 ' + extra + '차'
    : r === CFG.finalRound ? (g.trial ? (isMobile ? '결승' : '6라운드 결승') : (isMobile ? '염라전' : '6라운드 염라'))
    : (g.hunt && !g.stake && pNo !== r) ? (pNo + '판 (' + r + '단계)')
    : (g.trial && pNo > 1 && pNo !== r) ? (pNo + '판')
    : (r + '라운드');
  const wagerPrice = (n) => {
    if (isMobile && n >= 1e6) {
      if (n >= 1e12) { const j = Math.floor(n / 1e11) / 10; return (j >= 10 ? Math.floor(j) : j).toLocaleString('ko-KR') + '조'; }
      if (n >= 1e8) { const e = Math.floor(n / 1e7) / 10; return (e >= 10 ? Math.floor(e) : e).toLocaleString('ko-KR') + '억'; }
      return Math.floor(n / 1e4).toLocaleString('ko-KR') + '만';
    }
    return trialNumber(n);
  };
  put(plate, '<span>' + (stamp?.stageName || stageName) + '</span> · ' + where + ' · <b>점당 ' + wagerPrice(price) + '냥</b>');
}
function priceTip() {
  if (!game?.pan) return '';
  const value = lastWager.get(game.pan)?.rate ?? game.rate, count = game.aliveCount, first = game.pan.firstPpuk;
  const each = first?.each ?? CFG.firstPpukPts * value, seats = first?.count ?? count;
  const amount = first?.amount ?? (each * seats);
  const ppukText = first || game.pan.turn === 0 ? '<span><b>' + (first ? '첫뻑 지급 ' : '첫뻑 예상 ') + amount.toLocaleString('ko-KR') + '냥</b><br>' + CFG.firstPpukPts + '점 × ' + value.toLocaleString('ko-KR') + '냥 × ' + seats + '명</span>' : '';
  return '<strong>점당 ' + value.toLocaleString('ko-KR') + '냥 · 상대 한 명 기준</strong>' + ppukText +
    '<span>100점으로 스톱하면 한 명당 <b>' + trialNumber(value * 100) + '냥</b>' +
    (count > 1 ? ', ' + count + '명이 모두 내면 <b>' + trialNumber(value * 100 * count) + '냥</b>' : '') + '.</span>' +
    '<span>누가 이겨도 점당 단가는 같다. 박과 부적 효과는 별도다. ' + (game.town ? '백귀의 부족분은 보전된다.' : '백귀가 파산하면 가진 냥까지만 받는다.') + '</span>';
}
tipOn($('#table-wager'),priceTip);
function finalLedgerTip(){
  const g=game, x=g?.isFinal&&!g.isTrueYeomra&&!g.trueYeomraP2&&g.finalGoal;
  if(!x)return '';
  const money=n=>n.toLocaleString('ko-KR')+'냥';
  const p=g.pan, slot=p?.sealedSlot;
  const held=Number.isInteger(slot)&&g.talismans[slot]?.asleep;
  const seal=held?'<span>봉인된 '+(slot+1)+'번 부적은 이번 차례에 효과가 없다.</span>':'';
  const heat=burning(g)?'<span>강탈 없이 '+(3-x.clock)+'턴 지나면 목표가 '+money(heatStep(g))+' 오른다. 강탈하면 다시 3턴을 센다.</span>':'';
  return '<strong>제패까지 '+money(x.left)+'</strong><span>10판 누적 수금 '+money(x.cash)+' / 목표 '+money(x.target)+'</span>'+
    '<span>10판 동안 스톱으로 걷은 돈이 누적된다. 자릿세·굿당 지출은 빼지 않으며, 결승 백귀 전원을 파산시켜도 제패한다.</span>'+seal+heat;
}
tipOn($('#hud-left'), finalLedgerTip);
tipOn($('#hud-nyang').closest('.hud-item'), () => game?.pan
  ? '<strong>보유금 ' + Math.floor(game.nyang).toLocaleString('ko-KR') + '냥</strong>' + (game.isFinal && game.finalGoal && !game.isTrueYeomra && !game.trueYeomraP2 ? finalLedgerTip() : priceTip())
  : '');
tipOn($('#round-plate'), () => { const b = game && (game.bossActive || (game.trial && game.isFinal) || game.isTrueYeomra || game.trueYeomraP2) ? game.boss : null; const x = game?.isFinal && !game.isTrueYeomra && !game.trueYeomraP2 && game.finalGoal;
  const info = x ? '<strong>10판 누적 수금 ' + x.cash.toLocaleString('ko-KR') + '냥</strong><span>목표 ' + x.target.toLocaleString('ko-KR') + '냥 · 남은 금액 ' + x.left.toLocaleString('ko-KR') + '냥</span>' : '';
  return info + (b ? bossRules().map((x) => `<strong>${x.extra ? '추가 능력 · ' + ruleOrigin(x) + '의 ' : `${b.name}의 `}${x.ruleName}</strong><span>${x.ruleDesc}</span>`).join('') : '') + priceTip() + seatShortfall(true) + killTip() + seatTip(); });
/** 생존 수. 아직 쓰러지지 않은 놈은 더하고, 아직 돌아오지 않은 원귀는 뺀다 */
function paintAlive() { txt($('#hud-alive'), Math.min(100, game.aliveCount + 1 + [...pendingOut].filter((i) => gEls[i] && !gEls[i].classList.contains('out') && game.ghosts[i].state !== 'alive').length - [...pendingBack].filter((i) => game.ghosts[i].state === 'alive').length)); }
export function renderHud() {
  if(pointedSeat||busy||game.pan?.phase!=='play')signalTarget();
  const pan = game.pan;
  if(busy||pan?.phase!=='play')$('#btn-tactics').hidden=true;
  renderTalk();
  renderWager();
  // KEI M-1: 기본 모드(무제한 판)는 누적 85%+ 도달 시에만, 저승 10판 모드는 8·9·10판(pansLeft <= 2)에 켜진다
  const trialLate = !!(game?.trial && game.finalGoal && !game.finalGoal.won && game.finalGoal.pansLeft <= 2);
  const huntLate = !!(game?.hunt && !game.trial && !game.isFinal && game.hunt.last > 0 && game.hunt.cash >= game.hunt.last * 0.85);
  $('#scr-battle')?.classList.toggle('late-tension', !!(game && !game.over && !game.isTrueYeomra && !game.yeomraP2 && (trialLate || huntLate)));
  // KEI L-10: 진 염라 1·2페이즈 모두 주홍 대비 CSS(.true-yeomra / .true-yeomra-fall) 실바인딩
  $('#scr-battle')?.classList.toggle('true-yeomra', !!(game && !game.over && (game.isTrueYeomra || game.trueYeomraP2)));
  const head = $('#hud-left'), gate = game.gate;
  if (game.isTrueYeomra || game.trueYeomraP2) {
    head.removeAttribute('aria-label');
    const label = game.trueYeomraP2
      ? '<strong>진(眞) 염라 무간 추락전</strong> · 3초 제한'
      : '<strong>진(眞) 염라대왕</strong> · 30점 이상 · 2고 뒤 스톱';
    if (head.innerHTML !== label) head.innerHTML = label;
    head.title = game.trueYeomraP2 ? '연쇄 점수로 진 염라의 체력을 깎아 제패하라.' : '진(眞) 염라대왕 1페이즈 · 30점 이상 · 2고 뒤 스톱 시 2페이즈 돌입';
    head.classList.add('hunt');
  } else if (game.trial && game.finalGoal) {
    const x = game.finalGoal;
    const gates = game.stake === 5 && game.isFinal ? ' · 문 ' + x.gates + '/3' : '';
    const dawn = x.pansLeft > 0 ? '새벽까지 ' + x.pansLeft + '판' : '마지막 판';
    // KEI §1 + Fresh QA #6 M4: NaN 방어 + 제곱 로그 스케일로 초반(1~5판) 과장 없이 살아 있는 진행 막대
    const cVal = Number.isFinite(x.cash) ? x.cash : 0, tVal = Number.isFinite(x.target) ? x.target : 0;
    const rawLog = tVal > 0 ? Math.pow(Math.log10(1 + Math.max(0, cVal)) / Math.log10(1 + tVal), 2) * 100 : 100;
    const logPct = cVal <= 0 ? 0 : cVal >= tVal ? 100 : Math.max(4, Math.min(99, Math.round(rawLog)));
    const label = '<strong class="trial-meter" style="--progress:' + logPct + '%">' + dawn + ' · 누적 ' + trialPair(x) + gates + '</strong>';
    if (head.innerHTML !== label) head.innerHTML = label;
    head.removeAttribute('title');
    head.setAttribute('aria-label', dawn + ' · 10판 누적 스톱 수금 ' + x.cash.toLocaleString('ko-KR') + '냥 / 목표 ' + x.target.toLocaleString('ko-KR') + '냥 · ' + x.left.toLocaleString('ko-KR') + '냥 더 걷거나 결승 전원 파산 시 제패한다.');
    head.classList.add('hunt');
  } else if (game.hunt) {
    head.removeAttribute('aria-label');
    const finalTxt = game.trueYeomraP2 ? '진 염라 무간 추락전 · 3초 제한' : game.isTrueYeomra ? '진 염라 1페이즈 · 30점 이상 · 2고 뒤 스톱' : game.yeomraP2 ? (game.yeomraP2.stage === 'halmae' ? '5고로 염라 격파!' : '염라 일대일 · 5고 필수') : game.isYeomra1 ? '결승 1페이즈 · 2고 후 스톱' : '결승 · 전원 파산하면 제패';
    const left = gate ? (gate.left ? `${gate.title}까지 <b>${fmt(gate.left)}냥</b>` : `다음 판에 ${gate.title} 등장`) : finalTxt;
    const label = learningHand()?`<strong>족보 ${CFG.stopScore}점</strong>부터 고·스톱`:`<strong>누적 ${fmt(game.hunt.cash)}냥</strong> · ${left}`;
    if (head.innerHTML !== label) head.innerHTML = label;
    head.title = head.textContent+'　'+(learningHand()?left.replace(/<\/?b>/g,'')+'　':'')+'스톱 수금만 누적됩니다. 자릿세와 굿당 지출은 빼지 않습니다.';
    head.classList.add('hunt');
  } else if (head.classList.contains('hunt') || /^수금 (중|\+)/.test(head.textContent)) {
    head.removeAttribute('aria-label');
    head.classList.remove('hunt'); head.textContent = '할머니의 비밀 화투방: 100인 백귀야행 고스톱'; head.title = '';
  }
  const pactEl = $('#hud-pact');
  if (pactEl) {
    const hasTaboo = !!game.taboo;
    const hasPact = !!(game.pact && game.pact.id !== 'none');
    const hasGate = !!(game.activeGate && game.activeGate.id !== 'calm');
    const aura = game.ghostAura | 0;
    const echo = game.altarEcho || 0;
    const showPact = !!(pan?.phase !== 'ended' && (hasTaboo || hasPact || hasGate || aura > 0 || echo > 0));
    pactEl.hidden = !showPact;
    if (showPact) {
      const parts = [];
      const tips = [];
      if (hasTaboo) { parts.push(`금기·${game.taboo.name.replace(/\s*의\s*밤$/, '')}`); tips.push(`금기의 밤 [${game.taboo.name}] 규칙: ${game.taboo.rule} / 보정: ${game.taboo.bonus}`); }
      if (hasPact) {
        const setN = Math.min(3, (game.setInfo?.() || []).filter((x) => x.on).length);
        const resTag = setN >= 2 ? `★대각성×${setN}` : setN === 1 ? '★각성' : '';
        const resVal = Math.round((game.pact.grand ? 1.0 : 0.7) * setN * 10) / 10;
        parts.push(`${game.pact.name.replace(/\s*의\s*대?서약$/, '')}${resTag}`);
        tips.push(`서약 [${game.pact.name}] 축복: ${game.pact.bless} / 대가: ${game.pact.cost}${setN > 0 ? ` · ★${setN >= 2 ? `서약 대각성(${setN}세트)` : '서약 각성'} 발동(배수 +${resVal})` : ''}`);
      }
      if (hasGate) { parts.push(game.activeGate.name); tips.push(`귀문 [${game.activeGate.name}] 위험: ${game.activeGate.risk} / 보상: ${game.activeGate.reward}`); }
      if (aura > 0) { parts.push(`귀기${aura}`); tips.push(`귀기 ${aura}/5 누적 공명`); }
      if (echo > 0) { parts.push(`+${echo}배`); tips.push(`소지의 제단 영구 잔향: 배수 +${echo}`); }
      txt(pactEl, parts.join(' · '));
      pactEl.title = tips.join('\n');
      pactEl.dataset.grand = (hasTaboo || (hasPact && game.pact.grand)) ? '1' : '0';
    }
  }
  const oraEl = $('#hud-oracle'), ora = pan?.oracle;
  if (oraEl) {
    const hasOra = !!(ora && ora.id !== 'calm');
    const hasFever = (pan?.feverPayX || 1) > 1 || !!pan?.oracleShield;
    const showOra = !!(pan?.phase !== 'ended' && (hasOra || hasFever));
    oraEl.hidden = !showOra;
    if (showOra) {
      if (hasOra) {
        const fTxt = pan.feverPayX > 1 ? ` · 피버 ×${pan.feverPayX}` : '';
        const shieldTxt = ora.shield && !pan.oracleShield ? (isMobile && fTxt ? ' (소모)' : ' (방어 소모)') : '';
        const prefix = isMobile && (shieldTxt || fTxt) ? '' : '점괘 · ';
        txt(oraEl, `${prefix}${ora.name}${shieldTxt}${fTxt}`);
        oraEl.title = `${ora.name}: ${ora.desc}`;
        oraEl.dataset.tier = ora.id === 'divine' ? 'divine' : 'normal';
      } else {
        const fTxt = pan.feverPayX > 1 ? `피버 ×${pan.feverPayX}` : '신내림 호신';
        txt(oraEl, `신내림 · ${fTxt}`);
        oraEl.title = '3고/5고 신내림 피버 효과 활성';
        oraEl.dataset.tier = 'divine';
      }
    }
  }
  const seats=$('#entry-seats'), book=pan?.trace;
  const opening=pan?.turn===0&&pan.phase==='play'&&game.fullSeats&&
    (book?.returned||ledgerCount(book)||game.isFinal);
  const partial=book?.returned>0&&book.returned<book.arrived;
  const message=!opening?'':game.isFinal&&book?.arrived?
    partial?book.arrived+'명 중 '+book.returned+'명 복귀':
      '백귀 '+book.arrived+'명 '+(book.arrived===book.returned?'복귀':'입장'):arrivalLine(book,true);
  seats.hidden=!message;
  txt(seats,message);
  seats.title=$('#hud-alive').parentElement.title=book?.arrived?arrivalLine(book)+' · 생존 수는 나를 포함합니다.':'생존 수는 나를 포함합니다.';
  paintAlive(); renderRank();
  const wallet=$('#hud-nyang');
  // 연출 종료 뒤 남아 있는 프레임이 확정한 잔액을 다시 덮지 않게 한다.
  if(!busy && wallet._roll) wallet._roll++;
  const flooredNyang = Math.floor(game.nyang);
  txt(wallet, walletText(flooredNyang));
  const atCap = flooredNyang >= SAFE;
  wallet.classList.toggle('wallet-cap', atCap);
  if (atCap && !game._walletCapNotified) {
    game._walletCapNotified = true;
    toast('보유금이 최대 상한(2,252조 냥)에 도달했다!', 3200);
  }
  txt($('#hud-deck'), pan ? pan.deck.length : 0); txt($('#hud-deck-total'), pan ? pan.total : CFG.sets * 48);
  renderRound(); renderThreat(); renderRead(); renderDeck(); firstLook();
  const peek = $('#deck-peek');
  const next = pan && game.has('mirror') && pan.phase === 'play' ? (game.deckTop ? game.deckTop()?.id : pan.deck.at(-1)) : null; if (next) { peek.hidden = false; peek.style.backgroundImage = `url('${art(cardDef(next).img)}')`; } else peek.hidden = true;
  syncBakRisk();
}

// Grok R26 TOP 2: 연장전·파산 직전·피박 위험 0.5초 판단 시그널 (.bak-warn + .danger-card)
let _lastBakPan = null, _lastBakKind = null, _ackedDangerUids = new Set();
export function computeBakRisk(g = game) {
  const empty = { kind: null, label: '', need: 0, rescueUids: new Set() };
  if (!g || !g.pan || g.pan.phase === 'ended' || g.over) return empty;
  const pan = g.pan;
  const myPi = piCount(pan);
  const piLine = g.piBakLine ? g.piBakLine(true) : CFG.pibakPi;
  const th = g.threat?.();
  const thLeft = th ? Math.max(0, th.need - th.score) : 99;
  const rent = !g.isFinal && g.rentBase ? g.rentBase(g.nextRound) : 0;
  const floorMonths = new Set((pan.floor || []).filter((c) => c && !c.hidden && !c.faceless && c.month).map((c) => c.month));
  const handMonths = new Set((pan.hand || []).filter((c) => c && !c.hidden && !c.faceless && c.month).map((c) => c.month));
  // 엔진의 실제 정산(ghostPay)과 같은 기준: 피로 날 수 있는 백귀가 있을 때만 피박을 경고한다
  // 앞선 셋 밖에서도 스톱할 수 있으니 예고가 떴거나 스톱까지 2점 이내인 백귀도 본다
  const front = g.rivals?.() || [];
  const piThreat = (g.alive || front).some((x) => (front.includes(x) || x.warn > 0 || x.score >= g.ghostNeed(x) - 2) && g.ghostPay(x, true).pibak);
  if (piThreat && piLine > 0 && myPi < piLine && ((piLine - myPi) <= 2 || (thLeft <= 2 && pan.turn >= 1))) {
    const need = Math.max(1, piLine - myPi);
    const rescueUids = new Set();
    for (const c of pan.hand || []) {
      if (!c || c.hidden || c.faceless) continue;
      if (isBonus(c) || ((c.type === 'pi' || (c.piValue || 0) >= 1) && (!c.month || floorMonths.has(c.month)))) rescueUids.add(c.uid);
    }
    for (const c of pan.floor || []) {
      if (!c || c.hidden || c.faceless) continue;
      if ((c.type === 'pi' || (c.piValue || 0) >= 1) && (!c.month || handMonths.has(c.month))) rescueUids.add(c.uid);
    }
    return { kind: 'pibak', label: `피박 위험 · 피 ${need}장`, need, rescueUids };
  }
  // 광박은 백귀만 무는 벌금이다(ghostPay·용어집). 플레이어에게 경고하지 않는다
  if (rent > 0 && g.nyang < rent * 1.2 && pan.turn >= 1) {
    return { kind: 'rent', label: '자릿세 위험', need: Math.max(1, Math.ceil(rent - g.nyang)), rescueUids: new Set() };
  }
  return empty;
}
export function syncBakRisk() {
  const badge = $('#bak-warn');
  const risk = computeBakRisk(game);
  if (game?.pan !== _lastBakPan) {
    _lastBakPan = game?.pan || null;
    _lastBakKind = null;
    _ackedDangerUids.clear();
  }
  if (badge) {
    badge.hidden = !risk.kind;
    if (risk.kind) {
      badge.dataset.kind = risk.kind;
      txt(badge, risk.label);
    } else {
      delete badge.dataset.kind;
    }
  }
  for (const elCard of $$('#hand .card, #floor .card')) {
    const uid = +elCard.dataset.uid;
    const hit = !!(risk.kind && risk.rescueUids.has(uid) && !_ackedDangerUids.has(uid));
    elCard.classList.toggle('danger-card', hit);
  }
  if (risk.kind && risk.kind !== _lastBakKind && !QA && !document.hidden) {
    _lastBakKind = risk.kind;
    const quiet = !!(meta.settings.lowSpec || isReducedMotion());
    audio.tack?.(1);
    haptic(quiet ? 6 : [10, 18, 10], 1);
  } else if (!risk.kind) {
    _lastBakKind = null;
  }
}
$('#scr-battle').addEventListener('pointerdown', (ev) => {
  const dc = ev.target?.closest?.('.card.danger-card');
  if (dc) {
    dc.classList.remove('danger-card');
    const uid = +dc.dataset.uid;
    if (Number.isFinite(uid)) _ackedDangerUids.add(uid);
  }
}, true);

// Grok R26 TOP 3: 중단 후 포그라운드 복귀 컨텍스트 토스트 (2초 자동 소멸 · 부드러운 황동 클릭 · 무햅틱)
let _ctxToastT = 0;
export function showResumeContextToast() {
  const box = $('#context-toast');
  if (!box || !game?.pan || game.pan.phase === 'ended' || $('#scr-battle')?.hidden) return false;
  const parts = [
    game.isFinal ? '결승' : `${game.round || 1}판째`,
    game.pan.go > 0 ? `고 ${game.pan.go}회` : null,
    `남은 패 ${game.pan.hand.length}장`,
  ].filter(Boolean);
  txt(box, parts.join(' · '));
  box.hidden = false;
  box.classList.add('on');
  audio.tack?.(2);
  clearTimeout(_ctxToastT);
  _ctxToastT = setTimeout(() => {
    box.classList.remove('on');
    box.hidden = true;
    _ctxToastT = 0;
  }, 2000);
  return true;
}
window.addEventListener('hwatu:app-resume', () => {
  if (!QA) showResumeContextToast();
});
window.addEventListener('hwatu:lifecycle-hide', () => {
  const cancelEl = $('#drag-cancel');
  if (cancelEl) { cancelEl.hidden = true; cancelEl.classList.remove('armed', 'onboarding'); }
  const box = $('#context-toast');
  if (box) { clearTimeout(_ctxToastT); _ctxToastT = 0; box.classList.remove('on'); box.hidden = true; }
});
const eul = (s) => s + ((s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '을' : '를');
const ga = (s) => s + ((s.charCodeAt(s.length - 1) - 0xac00) % 28 ? '이' : '가');
// ── 앞선 세 명의 판 ── (game.rivals 가 없는 엔진이면 예전처럼 한 명만 보인다)
const rivals = () => (game && game.pan && game.rivals ? game.rivals() : []);
const planName = (p) => (p.kind === 'pi' ? '피 모으기' : p.name);
const wants = (p, c) => !c.hidden && (p.kind === 'pi' ? c.type === 'pi' && p.need.includes(c.month) : p.want.includes(c.id));
const planLine = (g) => (g.stun > 0 ? `족보가 깨져 ${g.stun}차례 쉰다` : g.plan ? `${planName(g.plan)}까지 ${g.plan.left}장` : '');
const stopLeft = (g) => Math.max(0, stopNeed(g) - g.score);
/** 칸에 세울 셋: 위험한 놈이 급한 순서로 먼저, 족보가 깨져 쉬는 놈이 한 자리, 그다음 점수가 난 놈, 남는 자리는 족보를 모으는 놈 */
export function frontThree() {
  const l = dg.l.filter((d) => d.level > 0 && game.ghosts[d.i].state === 'alive').slice(0, 3).map((d) => game.ghosts[d.i]), nap = game.alive.filter((g) => g.stun > 0 && !l.includes(g)).sort((a, b) => b.stun - a.stun || rivals().indexOf(b) - rivals().indexOf(a))[0];
  if (nap) { if (l.length > 2 && dangerOf(l[2].i)?.level > 1) return l; l.splice(2); l.push(nap); } if (l.length > 2) return l;
  const rv = rivals(), rest = game.alive.filter((g) => !l.includes(g)).sort((a, b) => stopLeft(a) - stopLeft(b) || b.score - a.score || (rv.includes(b) ? 1 : 0) - (rv.includes(a) ? 1 : 0) || (b.tier || 0) - (a.tier || 0) || a.i - b.i), t = l.concat(rest.slice(0, 3 - l.length)); return nap ? t.filter((g) => g !== nap).concat(nap) : t; // 쉬는 놈은 맨 끝에
}
/** 아직 점수도 위험도 없는 놈인가. 그러면 "7점 남음" 대신 모으는 족보를 그림으로 보인다 */
const fresh0 = (g) => !g.score && !g.go && !(g.stun > 0) && !dangerOf(g.i)?.level, planGot = (g) => (!g.plan ? 0 : g.plan.kind === 'pi' ? g.cp || 0 : g.plan.got.length);
const planCell = (g) => { const p = g.plan; if (!p) return ['', '']; if (p.kind === 'pi') return ['피', `<span class="rv-t">${g.cp || 0}/${p.of}장</span>`]; return [p.name, [...p.got.map((c) => [c.id, '']), ...p.want.map((id) => [id, ' class="need"'])].slice(0, Math.min(3, p.of)).map(([id, k]) => `<i${k} style="background-image:url('${art(cardDef(id).img)}')"></i>`).join('')]; };
/** 칸마다 셋만: 얼굴, 남은 점수, 먹으면 나는 패. 나머지는 손을 올리면 나온다 */
function renderRivals(box, list) {
  const dok = dokOn(), fresh = dgFresh();
  put(box, list.map((g) => { const n = stopLeft(g), off = g.stun > 0, d = dangerOf(g.i), go = g.go || 0, atRisk = dok && !off, early = fresh0(g), pl = early ? planCell(g) : null, w = off || early ? null : winCards(g), room = atRisk ? 2 : 3; const cards = w && w.n ? w.l.map((id) => [id, NEAR.indexOf(whereIs(id))]).sort((a, b) => (w.n === 1 ? a[1] - b[1] : 0)).slice(0, room).map(([id]) => `<i style="background-image:url('${art(cardDef(id).img)}')"></i>`).join('') : '';
    const body = off ? '' : early ? pl[1] : cards || (w && w.pi ? `<span class="rv-t">피 ${w.pi}${atRisk ? '' : '장'}</span>` : '');
    const o = !off && !early && !n ? firstOdds(g, d, fresh) : null;
    const odds = o && (o[0] > 0 || o[2]) ? oddsTxt(o[0], o[2]) : '';
    return `<div class="rv${off ? ' off' : ''}${d ? ` d${Math.min(2, d.level)}` : ''}${d && d.level > 1 ? ' hot' : ''}" data-i="${g.i}"><img class="${isDark(g) ? 'shade' : ''}" src="${ghostImg(g)}" alt=""><span class="rv-seat">${g.i+1}번</span>${go ? `<em class="rv-go">${go}고</em>` : ''}<div class="rv-n">${off ? `<b class="nap">쉰다</b><small>${g.stun}차례</small>` : early ? `<b class="pl">${pl[0]}</b>` : n ? `<b>${n}점</b><small>남음</small>` : odds ? `<b class="pc${odds === '100%' || odds === '드물게' ? ' n3' : ''}">${odds}</b><small class="pc">스톱</small><b class="im">스톱</b><small class="im rv-soon">임박</small>` : '<b>스톱</b><small class="rv-soon">임박</small>'}</div><div class="rv-c">${body}</div>${atRisk ? '<em class="rv-dok">독박</em>' : ''}</div>`; }).join(''));
}
/** 앞선 백귀의 칸 가운데. 그 백귀가 셋에 없으면 99칸 쪽 자리. 연출이 패를 날려 보낼 때 쓴다 */
export function rivalAt(i) { const n = $(`#threat .rv[data-i="${i}"] .rv-c`); if (!n) return ghostAt(i); const r = lrect(n); return { x: r.cx, y: r.cy }; }
/** 바닥패에 그 패를 노리는 백귀의 얼굴을 붙인다 */
export function markWants() {
  const w = game && game.rivalWants && game.pan && game.pan.phase !== 'ended' ? game.rivalWants() : {}; if (game && game.ghostLines && game.pan && game.pan.phase !== 'ended') for (const d of dg.l.filter((x) => x.level > 1).slice(0, 3).reverse()) { const g = game.ghosts[d.i], q = g.state === 'alive' && winCards(g); if (q && q.n === 1) for (const f of game.pan.floor) if (!f.hidden && q.l.includes(f.id)) w[f.uid] = [d.i, ...(w[f.uid] || []).filter((i) => i !== d.i)]; }
  for (const e of $$('#floor .card')) { const ids = (w[e.dataset.uid] || []).filter(i=>game.ghosts[i]?.state==='alive'&&!(game.ghosts[i].stun>0)).slice(0, 2), key = ids.join(), old = e.querySelector('.wantby'); if ((old ? old.dataset.k : '') === key) continue; old?.remove(); e.classList.toggle('wanted', !!key); if (!key) continue; const s = el('span', 'wantby', ids.map((i) => `<span class="want-slot"><img class="${isDark(game.ghosts[i]) ? 'shade' : ''}" src="${ghostImg(game.ghosts[i])}" alt=""><b>${i+1}</b></span>`).join('')); s.dataset.k = key; e.appendChild(s); }
}
$('#threat').addEventListener('pointerover', (ev) => { if (ev.pointerType === 'touch') return; const n = ev.target.closest('.rv'); if (!n) return; showGhostTip(+n.dataset.i, n); for (const e of $$('#floor .card.wanted')) e.classList.toggle('eyed', e.querySelector('.wantby').dataset.k.split(',').includes(n.dataset.i)); });
$('#threat').addEventListener('pointerleave', () => { hideGhostTip(); for (const e of $$('#floor .card.eyed')) e.classList.remove('eyed'); });
/** 스톱에 가장 가까운 백귀 */
function renderThreat() {
  const th = game.threat(), pan = game.pan; const box = $('#threat'); const on = !!(th && pan && pan.phase !== 'ended'); box.classList.toggle('empty', !on); if (!on) { put(box, ''); return; }
  if (game.guardBy() === 'pangwan') {
    box.classList.remove('danger','three');
    put(box, '<img src="assets/guardians/g_pangwan.png" alt=""><div class="t-name">최판관 · 고박 방어</div><div class="t-note">판 끝까지 · 기각 <b>' + (pan.judgeBlocks || 0) + '회</b></div>'); return;
  }
  const left = Math.max(0, th.need - th.score), g = game.ghosts[th.i]; box.classList.toggle('danger', left <= 1); box.dataset.i = th.i;
  const front = game.ghostLines ? frontThree() : rivals(); if (front.length && front.every((g) => fresh0(g) && !planGot(g))) { box.classList.add('empty'); put(box, ''); return; } /* 아무도 모은 것이 없는 첫머리에는 조용히 비운다 */ box.classList.toggle('three', front.length > 0); if (front.length) { box.classList.remove('danger'); renderRivals(box, front); paintIf(); return; }
  put(box, `<img src="${ghostImg(g)}" alt=""><div class="t-name">${th.name}</div><div class="t-note">${left <= 1 ? '<b>곧 스톱!</b>' : `스톱까지 <b>${left}</b>점`}${dokOn() ? '<em>독박</em>' : ''}</div><div class="t-bar"><i style="width:${Math.min(100, Math.round((th.score / th.need) * 100))}%"></i></div>`);
}
tipOn($('#threat'), () => { const th = game && game.pan && game.threat(); if (!th) return ''; if (game.ghostLines) return ''; const c = gEls[th.i]; if (c) { c.classList.remove('aimflash'); void c.offsetWidth; c.classList.add('aimflash'); setTimeout(() => c.classList.remove('aimflash'), 1000); } return `<strong>백귀 추격</strong><span>${ga(th.name)} 지금 ${th.score}점. ${th.score >= th.need ? '언제든 스톱을 외쳐 내 냥을 뜯어 갈 수 있다.' : `${th.need}점이 되면 스톱을 외쳐 내 냥을 뜯어 간다.`}</span>${dokOn() ? '<span class="bad">고를 외쳤으니 먼저 나면 독박 2배!</span>' : ''}`; });
/** 내 보너스 더미: 남은 장수만큼 뒷면이 쌓인다. 이번 런에 섞인 패가 없으면(첫 런) 자리도 없다 */
const pileLeft = () => (game && game.pan && Array.isArray(game.pan.bonus) ? game.pan.bonus : []);
const runBonus = () => { const p = game && game.pan; if (!p || !Array.isArray(p.bonus)) return []; return game.bonusDeck && game.bonusDeck.length ? game.bonusDeck : [...p.bonus, ...(p.bonusUsed || []), ...p.hand.filter((c) => BONUS_BY_ID[c.id]).map((c) => c.id)].filter((id) => !BONUS_BY_ID[id]?.lent && !BONUS_BY_ID[id]?.first); }; // 할머니가 빌려준 패는 내 더미가 아니다
/** 덱을 뒤집을 때 내 보너스가 함께 나올 확률. 더미가 비면 0 */
const pileOdds = () => (game && game.bonusOdds && pileLeft().length ? game.bonusOdds() : 0);
// 내 더미가 첫손에 전부 들어와도 B로 배분 내역을 볼 수 있다.
function firstBonusLine(o) {
  if (!o) return ''; // 이전 저장에는 첫손 내역이 없다.
  const own = o.fixed + o.drawn + o.bell;
  const inRun = (game.bonusDeck?.length || 0) + o.fixed;
  const title = own === inRun && own > 0 ? '내 보너스 '+own+'장 모두 첫손' : '내 보너스 첫손 '+own+'/'+inRun+'장';
  const parts = [];
  if (o.fixed) parts.push('<b>길잡이 고정 1</b>');
  if (inRun > o.fixed) parts.push('추첨 '+o.drawn);
  if (o.hasBell) parts.push('요령 부적 +'+o.bell);
  const extra = [o.public && '공용 '+o.public+'장', o.lent && '대여 '+o.lent+'장'].filter(Boolean);
  const chance = inRun && o.drawRule?.pile===inRun-o.fixed ? fullOpening(o.drawRule) : null;
  const plain=chance&&o.drawRule.extra>0?fullOpening({...o.drawRule,extra:0}):null;
  const compare=plain&&plain.label!==chance.label?'<small class="bp-no-bell">요령이 없으면 '+plain.label+'</small>':'';
  const detail = chance ? '<div class="bp-chance"><b>첫손에 모두 올 확률 '+chance.label+'</b><small>('+chance.reason+')</small>'+compare+'</div>' : '';
  return '<div class="bp-open"><span>'+title+'</span><div>'+parts.map(x=>'<i>'+x+'</i>').join('')+'</div>'+detail+
    (extra.length?'<small>따로 받은 패　'+extra.join(' · ')+'</small>':'')+'</div>';
}
export function renderPile(n = pileLeft().length) {
  const box = $('#bonus-pile'), on = (runBonus().length > 0 || !!game.lead) && game.pan.phase !== 'ended'; if (box.hidden === on) box.hidden = !on; if (!on) return; txt($('b', box), n); box.dataset.h = Math.min(3, Math.ceil(n / 4)); box.classList.toggle('none', !n); const p = n ? pileOdds() : 0, e = $('em', box); txt(e, ''); e.hidden = true; box.classList.toggle('wait', !!p && game.pan.phase === 'play' && !game.pan.hand.some((c) => c.own)); // 손에 한 장도 없으면 맨 윗장이 들썩인다
}
/** 이번 런에 모은 묶음, 많은 것부터. 셈과 글은 links.js 의 것을 그대로 쓴다 */
const kinLines = () => setLines(game.setCards || [...(game.bonusDeck || []), ...(game.talismans || []).map((t) => t.id)]);
/** 이번 런에 섞인 패를 묶음별 줄로 세운다. 줄 머리는 묶음의 수와 그 묶음의 부적 그림이라, 머리의 수가 그 줄에 보이는 그림의 수와 같다. 뜻풀이는 맨 위에 한 번만. 이미 나온 것은 어둡다. 더미의 순서는 말하지 않는다 */
function pileTip() {
  const left = pileLeft().slice(), hand = game.pan.hand.map((c) => c.id), all = runBonus().slice().sort((a, b) => BONUS.findIndex((x) => x.id === a) - BONUS.findIndex((x) => x.id === b)); if (game.lead) all.unshift(game.lead); // 길잡이패는 더미에 없지만 묶음 수에 든다. 제 묶음의 맨 앞에 선다
  const p = pileOdds(), lines = kinLines(), of = (id) => linkOf(id)?.set || '';
  const example=repeatExample(lines,game.setCards||all);
  const rule=repeatHint(example).replace(/한 차례 최대 \d+회 → \d+회$/, value=>'<b class="bp-limit">'+value+'</b>')||'‘할 때마다’ 효과만 한 차례에 여러 번 발동할 수 있습니다.';
  const one = (id) => {
    const b=BONUS_BY_ID[id], k=left.indexOf(id), h=hand.indexOf(id);
    let st='';
    if (k>=0) left.splice(k,1);
    else if (h>=0) {hand.splice(h,1);st='in';}
    else st='out';
    const held=st==='in'&&game.pan.hand.find(c=>c.id===id);
    const source=held&&game.pan.firstBonus?.cards?.find(c=>c.id===id&&c.uid===held.uid)?.source;
    const origin=b.first?'<em class="ld">첫손 고정</em>':source?'<em class="bp-source">'+(source==='bell'?'요령 추가':'첫손 추첨')+'</em>':'';
    return `<div class="${st}${b.first?' bp-first':''}"><i data-id="${id}"></i><p><b>${b.name}</b>${st==='in'?'<em>손패</em>':''}${origin?'<br>'+origin:''}<small>${bonusShort(b)}</small></p></div>`;
  };
  const row = (x, l, k) => `<div class="bp-row"><div class="bp-set${k ? '' : ' top'}${x.times > 1 ? ' has-times' : ''}"><span>${x.count}</span>${x.times > 1 ? `<small>반복 최대 ${x.times}회</small>` : ''}${x.next&&x.next[0]===x.n+1?`<small class="bp-near">1장 더 → 최대 ${x.next[1]}회</small>`:''}${game.talismans.filter((t) => of(t.id) === x.set).map((t) => `<u style="background-image:url('${REL.TALISMAN_BY_ID[t.id].img}')"></u>`).join('')}</div>${l.map(one).join('')}</div>`;
  return `${p ? `<strong>보너스 ${pileLeft().length}장 · 뒤집기 ${pctTxt(p)}</strong>` : '<strong>보너스 더미 0장</strong>'}${firstBonusLine(game.pan.firstBonus)}${rule ? `<div class="bp-rule">${rule}</div>` : ''}<div class="bp-list">${lines.map((x, k) => row(x, all.filter((id) => BONUS_BY_ID[id] && of(id) === x.set), k)).join('')}</div>`;
}
/** 조건과 하는 일을 낱말로만: "연쇄 · 뽑기" */
const bonusShort = (b) => [b.when.if === 'always' ? '' : WHEN[b.when.if].name, actsOf(b).length ? [...new Set(actsOf(b).map((d) => DO[d.act].name))].join('·') : `피 ${b.pi}장`].filter(Boolean).join(' → ');
function showPile(full=false) { info($('#bonus-pile'),pileTip(),full); }
// 라운드와 획득패 사이를 벗어나는 목록은 마우스로는 묶음만, B로는 전체를 읽는다.
function placePile(t) {
  t.dataset.of='pile';
  t.classList.remove('compact-pile','pile-reading');
  t.dataset.pile='list';
  const read=tipNow.full&&(scale<1||stage.classList.contains('big-text'));
  for (const n of $$('.bp-list i[data-id]',t)) n.replaceWith(bonusCard(n.dataset.id,{size:20}));
  const plate=lrect($('#round-plate')), bottom=Math.floor(lrect($('#cap-row')).y)-14;
  const room=bottom-Math.ceil(plate.y+plate.h)-6;
  if (t.offsetHeight>room && !tipNow.full && !tipNow.open) {
    t.dataset.pile='preview';
    const label=el('div','bp-key');
    label.innerHTML='<kbd>B</kbd> 전체 패와 효과 보기';
    t.append(label);
    if (t.offsetHeight>room) t.classList.add('compact-pile');
    // 긴 보스 설명이 열려 있을 때에도 마우스만으로 바닥을 가리지 않는다.
    if (t.offsetHeight>room) $('.bp-list',t).hidden=true;
  }
  if (!read && t.offsetHeight<=room) {
    t.style.left='4px';
    t.style.top=bottom-t.offsetHeight+'px';
    return;
  }
  t.dataset.pile='book';
  $('.bp-key',t)?.remove();
  const rows=$('.bp-list',t);
  rows.hidden=false;
  if (read) t.classList.add('pile-reading');
  if (t.offsetHeight>475) rows.classList.add('dense');
  if ($('.term-list',t)) trimTerms(t,()=>t.offsetHeight>502);
  // 말풀이와 긴 효과가 함께 뜨는 예외에는 손패를 덮기 전에 원래 폭으로 돌아간다.
  if (read && t.offsetHeight>502) {
    t.classList.remove('pile-reading');
    if ($('.term-list',t)) trimTerms(t,()=>t.offsetHeight>502);
  }
  const x=t.classList.contains('pile-reading')?(1280-t.offsetWidth)/2:plate.x+plate.w+14;
  t.style.left=Math.ceil(x)+'px';
  t.style.top=Math.max(46,Math.min(174,548-t.offsetHeight))+'px';
}
$('#cap-row').addEventListener('pointerdown', (ev) => {
  const box = ev.target.closest?.('.cap-box');
  if (!box) return;
  if (!meta.settings.lowSpec && !isReducedMotion()) {
    box.classList.remove('tap-ack'); void box.offsetWidth; box.classList.add('tap-ack');
    setTimeout(() => box.classList.remove('tap-ack'), 140);
  }
  haptic(8, 0);
});
$('#bonus-pile').addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') showPile(); });
$('#bonus-pile').addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') info(null); });
$('#bonus-pile').addEventListener('click', (ev) => { if (!isMobile) return; ev.stopPropagation(); togglePile(); });
export function togglePile() {
  if ($('#bonus-pile').hidden) return;
  const bp = $('#bonus-pile');
  if (!meta.settings.lowSpec && !isReducedMotion()) { bp.classList.remove('tap-ack'); void bp.offsetWidth; bp.classList.add('tap-ack'); setTimeout(() => bp.classList.remove('tap-ack'), 140); }
  haptic(8, 0);
  const t=$('#info-tip'), shown=tipNow?.node===bp && !t.hidden;
  if (shown && tipNow.full) info(null); else showPile(true);
  audio.hover();
}
let deckN = -1;
/** 덱 더미는 남은 장수만큼 높다 */
function renderDeck() {
  const pan = game.pan;
  const leftCards = pan ? pan.deck.length : 0;
  $('#deck')?.classList.toggle('deck-low', !!pan && leftCards <= 3);
  const n = pan ? Math.max(1, Math.round((leftCards / Math.max(1, pan.total)) * 24)) : 24;
  if (n === deckN) return;
  deckN = n;
  $('.deck-stack').innerHTML = Array.from({ length: n }, (_, k) => `<i style="--k:${k}"></i>`).join('');
  $('#deck').style.setProperty('--n', n);
}

// ───────────────────────── 패 읽기 (평소엔 접어 둔다) ─────────────────────────
export function deckMonths() { const cnt = new Array(13).fill(0); const pan = game.pan; if (pan) for (const id of pan.deck) cnt[+id.slice(1, 3)]++; return cnt; }
export function renderRead() {
  const box = $('#month-read'); const pan = game && game.pan; if (!box || !pan || !(box.classList.contains('open') || box.classList.contains('peek'))) return;
  const cnt = deckMonths(); const total = Math.max(1, pan.deck.length);
  const inHand = new Set(pan.hand.filter((c) => !c.faceless).map((c) => c.month)), onFloor = new Set(pan.floor.filter((c) => !c.hidden).map((c) => c.month));
  const seals = game.banished.map(m => m + '월').join('·');
  let html = '<div class="mr-head">뒤집을 확률' + (seals ? '<b>봉인 ' + seals + '</b>' : '') + ' <span class="k-mine">내 손에 있는 월</span><span class="k-floor">바닥에 있는 월</span></div><div class="mr-row">';
  for (let m = 1; m <= 12; m++) { const dead = game.banished.includes(m); html += `<div class="mr${inHand.has(m) ? ' mine' : ''}${onFloor.has(m) ? ' floor' : ''}${dead ? ' dead' : ''}"><i style="background-image:url('${art(CARDS[(m - 1) * 4 + 2].img)}')"></i><b>${m}월</b><span>${dead ? '봉인' : Math.round((cnt[m] / total) * 100) + '%'}</span></div>`; }
  put(box, html + '</div>');
}
export function toggleRead(on) { const box = $('#month-read'); const open = on == null ? !box.classList.contains('open') : !!on; box.classList.toggle('open', open); if (open) haptic(6); renderRead(); }
$('#deck').addEventListener('pointerenter', (ev) => { if (ev.pointerType === 'touch') return; if (!meta.seen.deck) { meta.seen.deck = 1; saveMeta(); paintVeil(); } $('#month-read').classList.add('peek'); renderRead(); });
$('#deck').addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'touch') return; $('#month-read').classList.remove('peek'); });
$('#deck').addEventListener('click', (ev) => {
  if (!game?.pan || $('#scr-battle').hidden || stage.classList.contains('deciding') || $('#scr-battle').classList.contains('modal')) return;
  ev.stopPropagation();
  const dk = $('#deck');
  if (dk && !meta.settings.lowSpec && !isReducedMotion()) { dk.classList.remove('tap-ack'); void dk.offsetWidth; dk.classList.add('tap-ack'); setTimeout(() => dk.classList.remove('tap-ack'), 140); }
  if (!meta.seen.deck) { meta.seen.deck = 1; saveMeta(); paintVeil(); }
  audio.ui(); haptic(8);
  toggleRead();
});
$('#month-read')?.addEventListener('click', () => { if ($('#month-read').classList.contains('open')) { audio.ui(); toggleRead(false); } });
window.addEventListener('pointerdown', (ev) => {
  const box = $('#month-read');
  if (box?.classList.contains('open') && !ev.target.closest('#month-read, #deck')) toggleRead(false);
}, true);

// ───────────────────────── 첫 런에 하나씩 켜는 칸 ─────────────────────────
/** 첫 런의 길잡이가 도는 1라운드에는 파산 상자(kill)·앞선 셋(rivals)을 숨겨 두고, 길잡이가 말할 때 하나씩 켠다. 켠 것은 meta.seen.shown 에 남아 다시 숨지 않는다 */
const VEIL = { kill: '#round-plate .rp-kill', rivals: '#threat' };
const veilOn = () => !!(game && game.pan) && !meta.stats.runs && !meta.tutorialDone && !(QA && !params.has('tut')) && !meta.seen.side && game.round === 1 && !game.loop;
export const isVeiled = (k) => veilOn() && !!VEIL[k] && !(meta.seen.shown || {})[k];
/** 숨겨 둔 칸을 켠다. 길잡이가 그 칸을 말하기 직전에 부른다. 이미 켜져 있으면 아무 일도 없다 */
export function reveal(k) {
  if (!isVeiled(k)) return false; (meta.seen.shown ||= {})[k] = 1; saveMeta(); paintVeil();
  for (const n of $$(VEIL[k])) n.animate([{ opacity: 0, filter: 'brightness(2.4)' }, { opacity: 1, filter: 'brightness(1.9) drop-shadow(0 0 12px #ffb52e)', offset: .35 }, { opacity: 1, filter: 'none' }], { duration: 900 / spd(), easing: 'ease-out' }); return true;
}
/** 길잡이(ui/tutorial.js)가 부르는 이름. 부른 즉시 제자리·제 크기라 곧바로 재도 된다 */
export const lightSide = reveal;
function paintVeil() { const cl = $('#scr-battle').classList; for (const k of Object.keys(VEIL)) cl.toggle('veil-' + k, isVeiled(k)); cl.toggle('fresh', freshRun()); cl.toggle('nodeck', young() && !meta.seen.deck && game.round < 3); paintMonths(); }
/** 자판 안내는 기본 접힘(? 자판 버튼). 필요할 때 눌러서 편다 */
const keysFold = () => (meta.seen.keysOpen != null ? !meta.seen.keysOpen : true);
/** 자판 안내: 자판과 뜻을 한 칸씩 묶어 두 줄로 세운다. 글자만 이어 놓으면 틀 밖으로 넘친다 */
const KEYS = [['← →', '고르기'], ['엔터', '내기'], ['스페이스', '추천 패'], ['탭', '패 읽기', 'kh-x'], ['V', '백귀', 'kh-x'], ['B', '보너스', 'kh-b kh-x'], ['ESC', '설정', 'kh-x']];
function paintKeys() { const h = $('#key-hint'), b = $('#btn-keys'); if (!h || !b) return; if (!$('.kh', h)) $('.kh-all', h).innerHTML = KEYS.map(([k, t, c]) => `<span class="kh${c ? ' ' + c : ''}">${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join('')}${t}</span>`).join(''); const fold = keysFold(); h.classList.toggle('fold', fold); h.classList.toggle('few', freshRun() && meta.seen.keysOpen == null); b.setAttribute('aria-expanded', String(!fold)); txt($('span', b), fold ? '자판' : '접기'); }
export function toggleKeys() { meta.seen.keysOpen = keysFold() ? 1 : 0; saveMeta(); paintKeys(); audio.ui(); }
/** 달 이름표. 늘 켜 두고, 설정에서 끈 사람에게만(false) 4월과 12월만 남긴다 */
function paintMonths() { $('#scr-battle').classList.toggle('sway', !!meta.settings.shake && (!QA || !!window.__IDLE__)); $('#scr-battle').classList.toggle('months', meta.settings.monthTags !== false); }
if (meta.settings.monthTags === undefined) meta.settings.monthTags = true; // 옛 저장에는 값이 없다
/** 길잡이가 부르지 않아도 꼭 필요한 때에는 스스로 켠다: 백귀가 나기 직전, 고를 물을 때 */
export function firstLook() {
  const p = game && game.pan; if (!p) return; $('#scr-battle').classList.toggle('learning-pairs',freshRun() && game.mode==='normal' && !game.stake && game.round===1 && !p.go && p.phase==='play' && !meta.tutorialDone && !meta.tutSeen?.off && !meta.tutSeen?.gostop); if (veilOn()) {
    const ask = p.phase === 'gostop' || p.go > 0; if (ask || game.alive.some((g) => !(g.stun > 0) && stopLeft(g) <= 1)) reveal('rivals'); if (ask) reveal('kill');
  }
  paintVeil();
}
window.addEventListener('click', (ev) => { if (ev.target.closest?.('#btn-tut-off')) setTimeout(firstLook); }, true); // 길잡이를 끄면 곧바로 모두 보인다
// ───────────────────────── 부적 줄 ─────────────────────────
// 연출 쪽에 내주는 이름과 뜻은 _work/r4/MODULES.md §4
/** 장착한 부적 목록 (옛 엔진이면 유물 아이디로 만든다) */
const held = () => game.talismans || game.relics.map((id, k) => ({ uid: 'r' + k, id }));
const slotCount = () => Math.max(game.slots || 5, held().length);
let taliKey = '', pinned = null, grown = new Map();
/** 줄을 걸고 1.2초 뒤부터 7초마다 부적 그림이 왼쪽부터 차례로 들썩인다. 움직이는 0.5초에만 층이 생기게 한다: 끝없는 움직임으로 걸어 두면 가만히 있는 동안에도 부적마다 그림자 판을 따로 그린다 */
let waveT = 0;
function taliWave(ms) {
  clearTimeout(waveT); waveT = setTimeout(() => { if (!document.hidden && !$('#scr-battle')?.hidden && !meta.settings.lowSpec && !vfx.reduced && !$('#stage').classList.contains('counting')) $$('#talisman-bar .tali-pic').forEach((n) => n.animate([{ translate: '0 0' }, { translate: '0 -5px', offset: 3 / 7 }, { translate: '0 0' }], { duration: 490, delay: (+n.parentElement.style.getPropertyValue('--k') || 0) * 160 })); taliWave(7000); }, ms);
}
/** 부적 줄을 다시 그린다. 바뀐 것이 없으면 그대로 둔다 */
export function renderTalismans(force = false) {
  const bar = $('#talisman-bar'), list = held(), n = slotCount(), kin = kinLines().find((x) => x.n > 1 && list.some((t) => linkOf(t.id)?.set === x.set))?.set; /* 붙인 부적이 있는 묶음 가운데 가장 많이 모은 것에 같은 고리를 단다 */ const key = n + '|' + kin + '|' + list.map((t) => [t.uid, t.id, t.ed, t.n, +!!t.asleep]).join('|'); if (key === taliKey && !force && bar.children.length) return; cancelTaliDrag?.(); taliKey = key;
  const gap = n <= 5 ? 20 : n === 6 ? 17 : n === 7 ? 14 : n === 8 ? 11 : 6, pad = n >= 9 ? 29 : 40; bar.style.setProperty('--gap', gap + 'px'); bar.style.setProperty('--pad', pad + 'px'); bar.classList.toggle('dense5', list.length >= 5); bar.innerHTML = '<i class="tb-end"></i>';
  $('#scr-battle').style.setProperty('--side', Math.floor(640 - (n * 50 + (n - 1) * gap) / 2 - pad - 206) + 'px');
  for (let k = 0; k < n; k++) {
    const t = list[k]; const c = t ? talismanCard(t,{equipped:list}) : talismanSlot(); c.style.setProperty('--k', k); if (k) bar.appendChild(el('i', 'tb-go' + (t ? ' lit' : ''))).style.setProperty('--k', k);
    if (t && kin && linkOf(t.id)?.set === kin) c.classList.add('kin');
    if (t) { bindTalisman(c, t); if (list.length >= 5) { const ord = el('em', 'tb-ord', String(k + 1)); ord.setAttribute('aria-hidden', 'true'); c.appendChild(ord); } const no = c.querySelector('.tali-n'), gr = no && no.textContent.length > 7 && /[+×]\s?[\d.,]+[점배장]?/.exec(no.textContent); if (gr) no.textContent = gr[0]; if (grown.has(t.uid) && (t.n || 0) > grown.get(t.uid)) c.classList.add('grew'); } else tipOn(c, () => '<strong>빈 부적 칸</strong><span>굿당에서 부적을 사면 여기에 걸린다. 왼쪽 부적부터 차례로 발동한다.</span>');
    bar.appendChild(c);
  }
  taliWave(1200); grown = new Map(list.map((t) => [t.uid, t.n || 0])); if (pinned != null) { const t = list.find((x) => x.uid === pinned); if (t) pinTalisman(t); else unpin(); }
}
const taliNode = (uid) => $(`#talisman-bar .tali[data-uid="${uid}"]`);
export function talismanPt(uid) { const c = taliNode(uid); if (!c) return { x: 640, y: 138 }; const b = lrect($('#talisman-bar')); return { x: b.x + c.offsetLeft + c.offsetWidth / 2, y: b.y + c.offsetTop + c.offsetHeight / 2 }; }
/** 부적 하나를 튀게 하고 아래에 글자를 띄운다. 가운데 좌표를 돌려준다 */
let _lastTaliHaptic = 0;
export function fireTalisman(uid, text = '', cls = '') {
  const c = taliNode(uid); const p = talismanPt(uid); if (!c) return p;
  c.classList.remove('fire', 'fire-pop'); void c.offsetWidth; c.classList.add('fire');
  const quietTali = !!(meta.settings.lowSpec || isReducedMotion());
  if (!quietTali) {
    c.classList.add('fire-pop');
    if (c.classList.contains('kin')) {
      const adj = c.previousElementSibling?.classList?.contains('tb-go') ? c.previousElementSibling : c.nextElementSibling?.classList?.contains('tb-go') ? c.nextElementSibling : null;
      if (adj) { adj.classList.remove('resonate'); void adj.offsetWidth; adj.classList.add('resonate'); setTimeout(() => adj.classList.remove('resonate'), 260); }
    }
  }
  clearTimeout(c._f); c._f = setTimeout(() => c.classList.remove('fire', 'fire-pop'), 420);
  if (!meta.settings.lowSpec && !vfx.lowSpec) vfx.burst?.(p.x, p.y, 6, 'coin', 6);
  const now = performance.now();
  if (now - _lastTaliHaptic >= 140) { _lastTaliHaptic = now; haptic(c.classList.contains('kin') ? [8, 30, 12] : 12); }
  if (text) { const f = el('b', 'tb-pop ' + cls, text); f.style.left = c.offsetLeft + c.offsetWidth / 2 + 'px'; $('#talisman-bar').appendChild(f); setTimeout(() => f.remove(), 900); } return p;
}
const sellOf = (t) => (game.sellPrice ? game.sellPrice(t.uid) : null);
const taliBuild = () => game.setCards || [...held().map((x) => x.id), ...(game.bonusDeck || []).map((b) => b?.id || b)];
/** 전투 부적 바에서 시너지가 이어지는 짝(같은 갈래 · 이어짐 · 합굿 짝)을 함께 밝힌다 */
function litTaliKin(t, on) {
  for (const x of $$('#talisman-bar .tali.kinlit')) x.classList.remove('kinlit');
  if (!on || !t) return;
  const d = TALISMAN_BY_ID[t.id], lk = new Set(linksWith(t.id, taliBuild()).map((x) => x.id)), pal = game.fuseHint?.(t.id)?.with;
  for (const o of held()) { if (o.uid === t.uid) continue; const od = TALISMAN_BY_ID[o.id]; if ((d?.group && od?.group === d.group) || lk.has(o.id) || (pal && o.id === pal)) taliNode(o.uid)?.classList.add('kinlit'); }
}
/** 전투 부적 쪽지에 붙이는 시너지·세트·합굿 요약 */
function appendTaliSynergy(tip, t) {
  if (!tip || tip.hidden || !t) return;
  const d = TALISMAN_BY_ID[t.id], rows = [], list = held(), b = taliBuild();
  const si = d?.group ? (game.setInfo?.() || []).find((x) => x.group === d.group) : null;
  if (si && (si.on || si.have > 1)) rows.push(`<span class="ts-set">${si.on ? `<b>${groupTitle(si.group)} 세트 발동!</b> ${si.short}` : `${groupTitle(si.group)} 부적 <b>${si.have}/${si.n}</b> · ${si.left}장 더 모으면 ${si.short}`}</span>`);
  const s = setWith(t.id, b);
  if (s && (s.n > 1 || s.times > 1)) rows.push(`<span class="ts-kin">${s.name} 묶음 <b>${s.n}장</b>${s.times > 1 ? ` · <b>반복 최대 ${s.times}회</b>` : s.next ? ` · ${setSay(s.next)}` : ''}</span>`);
  const lk = linksWith(t.id, b);
  if (lk.length) rows.push(`<span class="ts-lk"><b>내 것 ${lk.length}장과 맞물림</b> · ${lk[0].why}</span>`);
  const pal = game.fuseHint?.(t.id);
  if (pal && list.some((x) => x.id === pal.with)) rows.push(`<span class="ts-fuse"><b>합굿 가능!</b> 굿당에서 ${TALISMAN_BY_ID[pal.with]?.name || '짝'}과 신물로 합친다</span>`);
  if (!rows.length) return;
  const box = el('div', 'tt-syn', rows.join('')); const actRow = $('.tt-act', tip); actRow ? actRow.before(box) : tip.appendChild(box);
  const r = lrect(taliNode(t.uid) || tip); if (parseFloat(tip.style.top) + tip.offsetHeight > 714) tip.style.top = Math.max(6, r.y - tip.offsetHeight - 8) + 'px';
}
function unpin() { pinned = null; hideTalismanTip(); litTaliKin(null, false); for (const c of $$('#talisman-bar .tali.pick')) c.classList.remove('pick'); }
/** 누른 부적: 설명과 함께 순서 바꾸기·팔기 단추를 단다 */
function pinTalisman(t) {
  const c = taliNode(t.uid); if (!c) return; const list = held(), k = list.indexOf(t); pinned = t.uid; for (const x of $$('#talisman-bar .tali')) x.classList.toggle('pick', x === c); const price = sellOf(t); const acts = [];
  if (game.moveTalisman) acts.push({ label: '◀ 왼쪽', cls: 'btn-iron' + (k === 0 ? ' off' : ''), on: () => shift(t.uid, k - 1) }, { label: '오른쪽 ▶', cls: 'btn-iron' + (k === list.length - 1 ? ' off' : ''), on: () => shift(t.uid, k + 1) });
  if (game.sellTalisman) acts.push({ label: price < 0 ? `갚기 ${fmt(-price)}냥` : `팔기 ${fmt(price)}${game.bok!=null?'복전':'냥'}`, cls: 'btn-gold' + (game.pan && game.pan.phase !== 'ended' ? ' off' : ''), on: () => { const r = game.sellTalisman(t.uid); if (!r.ok) { toast(r.reason || '지금은 팔 수 없다', 1600); audio.ui(); return; } audio.sell?.(); unpin(); renderTalismans(); renderHud(); renderScore(); saveRun(); } });
  const tip = showTalismanTip(c, t, { actions: acts }); appendTaliSynergy(tip, t); litTaliKin(t, true);
  const fold=el('button','tt-fold','접기');
  fold.type='button';fold.onclick=unpin;
  $('.tt-head',tip).append(fold);
}
/** 부적 순서를 바꾼다. 자리를 비키는 부적들도 미끄러져 움직인다 */
function shift(uid, to) {
  const list = held(); if (busy) { toast('패가 다 놓인 뒤에 옮길 수 있다', 1200); return; } if (to < 0 || to >= list.length || !game.moveTalisman) return;
  const from = new Map($$('#talisman-bar .tali[data-uid]').map((c) => [c.dataset.uid, lrect(c).cx])); if (!game.moveTalisman(uid, to).ok) return; audio.slotMove?.(); renderTalismans(true);
  for (const c of $$('#talisman-bar .tali[data-uid]')) { const d = from.get(c.dataset.uid) - lrect(c).cx; if (Math.abs(d) > 1) c.animate([{ transform: `translateX(${d}px)` }, { transform: 'none' }], { duration: 170, easing: 'cubic-bezier(.2,.8,.3,1)' }); }
  renderScore(); markHints(); saveRun();
}
/** 손을 올리면 설명, 누르면 단추, 끌면 자리 바꾸기 */
let taliDragPid = null, cancelTaliDrag = null;
function bindTalisman(c, t) {
  c.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch' && pinned == null && !$('#talisman-bar').classList.contains('dragging')) { const tip = showTalismanTip(c, t, { sell: sellOf(t) }); appendTaliSynergy(tip, t); litTaliKin(t, true); } });
  c.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch' && pinned == null) { hideTalismanTip(); litTaliKin(null, false); } });
  c.addEventListener('pointerdown', (ev) => {
    if (ev.button || taliDragPid != null) return; ev.preventDefault(); const pid = ev.pointerId; taliDragPid = pid;
    const bar = $('#talisman-bar'), x0 = ev.clientX; const list = held(), k = list.indexOf(t), pitch = 50 + parseFloat(bar.style.getPropertyValue('--gap')); let to = k, moved = false, done = false; const nodes = list.map((x) => taliNode(x.uid)); try { c.setPointerCapture(pid); } catch (e) { /* 이미 뗀 손 */ }
    const move = (m) => { if (done || m.pointerId !== pid) return; const dx = (m.clientX - x0) / scale; if (!moved && Math.abs(dx) < 6) return; if (busy || !game.moveTalisman) return; if (!moved) { moved = true; unpin(); bar.classList.add('dragging'); c.classList.add('drag'); }
      const lim = Math.max(-k * pitch - 12, Math.min((list.length - 1 - k) * pitch + 12, dx)); c.style.translate = `${lim}px -7px`; const at = Math.max(0, Math.min(list.length - 1, k + Math.round(lim / pitch))); if (at !== to) { to = at; audio.hover(); nodes.forEach((n, j) => { if (n && j !== k) n.style.translate = j > k && j <= to ? `${-pitch}px 0` : j < k && j >= to ? `${pitch}px 0` : ''; }); } };
    const up = (m) => { if (done || (m && m.pointerId != null && m.pointerId !== pid)) return; done = true; if (taliDragPid === pid) taliDragPid = null; if (cancelTaliDrag === onBlur) cancelTaliDrag = null;
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); c.removeEventListener('lostpointercapture', up); window.removeEventListener('blur', onBlur);
      bar.classList.remove('dragging'); c.classList.remove('drag');
      if (!moved) { if (m && m.type === 'pointerup') { if (pinned === t.uid) unpin(); else { audio.ui(); pinTalisman(t); } } return; }
      if (m && m.type === 'pointerup' && to !== k) shift(t.uid, to); for (const n of nodes) if (n) n.style.translate = ''; };
    const onBlur = () => up(null);
    cancelTaliDrag = onBlur;
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up); c.addEventListener('lostpointercapture', up); window.addEventListener('blur', onBlur);
  });
}
window.addEventListener('pointerdown', (ev) => { if (pinned != null && !ev.target.closest('#tali-tip, #talisman-bar .tali')) unpin(); }, true);
window.addEventListener('keydown', (ev) => { if (pinned != null && !ev.target.closest?.('#tali-tip')) unpin(); }, true);

/** 옛 이름 */
export function renderRelics() { renderTalismans(); }
export function fireRelic(id) { const t = held().find((x) => x.id === id); if (t) { audio.relic(); fireTalisman(t.uid); } }
export function renderBattle() {
  const pan = game.pan; if (!pan) return;
  if (!busy) syncLaid(); view.pi = piCount(pan) - heldPi();
  renderTalismans(); syncFloor(); renderCaps(); renderScore(); syncHand(); renderPile(); renderHud(); updateGhosts(); markWants(); syncGo(); if (!busy) { standUp(); lendBadge(game.help && !game.loop && !game.overtime && !game.pan.lend ? game.handNo : 0, /* 첫 손님의 첫 판은 셋째 차례에 건넨다. 받기 전(pan.lend)에는 말하지 않는다 */ game.help === true ? CFG.help.length : game.help || 0); }
}

/** 판 도중 설정에서 패 스킨을 바꿔도 바닥·손패·먹은 패 그림이 즉시 전환된다 */
onSkinChanged(() => {
  for (const node of $$('#floor .card, #hand .card')) {
    const c = cardOf.get(+node.dataset.uid);
    if (!c) continue;
    if (c.faceless) node.style.backgroundImage = `url('${art('assets/cards/back.png')}')`;
    else if (!BONUS_BY_ID[c.id]) node.style.backgroundImage = `url('${cardImg(c)}')`;
  }
  if (game?.pan && !$('#scr-battle').hidden) { renderCaps(); renderRead(); renderThreat(); renderHud(); }
});
