import { trialNumber, trialPair, choiceMoney, sealIndex, burning, heatStep } from '../trials.js?v=r351';
import { pendingAttack } from '../bossCue.js?v=r351';
import { firstPoints, pointText, paidFactor, firstBak, firstSeats } from '../firstReceipt.js?v=r351';
import { actualPaid, missedStop } from '../stopReview.js?v=r351';
import { goComparison } from '../goReview.js?v=r351';
import { gateChoice, gateWords, gatePace } from '../gateChoice.js?v=r351';
// 전투 위에 뜨는 것 — 현판, 출전/광팔이, 고·스톱, 정산 카운팅, 로또, 판 종료
import { reelSteps,lastRise } from './reel.js?v=r351';
import { params } from '../core.js?v=r351';
import { rivalOdds, displayRiskP } from './odds.js?v=r351';
import { openCredits } from '../ui/credits.js?v=r351';
import { openJournal } from '../ui/journal.js?v=r351';
import { $, $$, el, fmt, walletText, QA, stage, art, mount, meta, vfx, audio, game, busy, spd, sleep, lrect, shake, flash, hitstop, floatNum, pick, saveRun, isMobile, isReducedMotion, haptic } from '../core.js?v=r351';
export { haptic };
import { granny, josa, hushGranny, pastLine, FACE } from '../granny.js?v=r351';
import { cardImg, ghostImg, gEls, stampGhost, reviveGhost, setPendingBack, updateGhosts, renderHud, renderBattle, fireTalisman, setLiveScore } from './view.js?v=r351';
import { heldOpening, ghostPt, run, bgmBattle, bgmLayer } from './events.js?v=r351';
import { openShop, shopSay } from '../ui/shop.js?v=r351';
import { maybeTut, tutOn } from '../ui/tutorial.js?v=r351';
import { hurtFlash, snap, afterTurn } from './events.js?v=r351';
import { CFG, PLANS } from '../engine.js?v=r351';
import { overkillInfo, pickOverkillGrannyLine } from '../overkill.js?v=r351';
import * as REL from '../data/relics.js?v=r351';
import { cardDef } from '../data/cards.js?v=r351';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r351';
import { victoryOffer, firstCharmReceipt } from '../victoryOffer.js?v=r351';
import { buildPanRecap } from '../grannyDual.js?v=r351';

/** 현판과 두루마리의 그림. 붙들어 두지 않으면 브라우저가 버리고, 창이 뜰 때 460KB 를 다시 받아 푸느라 글자만 먼저 뜬다 */
const KEEP = ['banner_gold', 'banner_scroll', 'banner_ink', 'panel', 'btn_red', 'btn_gold'].map((n) => { const im = new Image(); im.src = `assets/ui/${n}.png`; return im; });
/** 두루마리를 풀어 둔다. 늦어도 0.25초까지만 기다린다 */
export const warmScroll = () => Promise.race([Promise.all(KEEP.slice(0, 2).map((im) => im.decode().catch(() => {}))), new Promise((r) => setTimeout(r, 250))]);

mount('#scr-battle', `
<div id="boss-edge" aria-hidden="true"></div>
<div id="banner" hidden><div class="banner-main"></div><div class="banner-sub"></div></div>
<div id="oracle-pop" class="frame" hidden role="status" aria-live="polite">
  <div class="op-kicker">삼신 점괘 3패</div>
  <div class="op-cards"><i></i><i></i><i></i></div>
  <div class="op-name"></div>
  <div class="op-desc"></div>
</div>

<div id="ov-choice" class="overlay" hidden>
  <div class="panel frame choice-panel">
    <h2 id="choice-title">패가 돌았다</h2>
    <div class="gw-offer">
      <div id="choice-cards"></div>
      <div class="gw-sale">
        <div id="gw-names"></div>
        <div class="gw-total"><span>광값 합계</span><b id="gw-price"></b></div>
        <small>광 장수와 관계없이 정해진 금액</small>
      </div>
    </div>
    <p id="choice-desc"></p>
    <div class="choice-row">
      <button type="button" class="btn btn-red huge" id="btn-fight">직접 친다<small>내 손으로 백귀들을 턴다</small></button>
      <button type="button" class="btn btn-gold huge" id="btn-sell">광을 판다<small id="sell-sub"></small></button>
    </div>
    <div class="keyline"><kbd>←</kbd><kbd>→</kbd> 고르기 <kbd>엔터</kbd> 결정</div>
  </div>
</div>

<div id="ov-gostop" class="overlay" hidden>
  <aside id="gs-hunt" class="tex" aria-label="수금 목표 비교" hidden></aside>
  <div id="gs-granny" aria-hidden="true"><i></i><u></u><u></u><u></u><u></u><u></u></div>
  <div class="gostop-wrap">
    <div class="scroll-banner"><span id="gostop-title" class="fit"></span></div>
    <div class="gostop-row">
      <button type="button" class="btn btn-red huge" id="btn-go"><kbd>G</kbd><span class="gs-action">고!<span id="gs-projection" class="gs-kind"></span></span><span id="go-need" hidden></span><small id="go-sub"></small></button>
      <button type="button" class="btn btn-gold huge" id="btn-stop"><kbd>S</kbd><span class="gs-action">스톱!<span id="gs-settlement" class="gs-kind"></span></span><small id="stop-sub"></small></button>
    </div>
    <div id="go-ledger" class="go-ledger tex" aria-live="polite" hidden></div>
    <div id="gostop-risk" class="tex"></div><div id="gostop-rent" class="tex" hidden></div>
  </div>
</div>

<div id="ov-count" class="overlay" hidden>
  <div id="count-board" class="frame">
    <h2 id="count-title">족보 정산</h2>
    <div id="count-nums">
      <div class="cnum pts"><b id="count-base">0</b><i>점</i></div><em>×</em><div class="cnum mul"><b id="count-mult">1</b><i>배</i></div>
    </div>
    <div id="count-total"><b id="count-final" class="fit">0</b><i>점</i></div>
    <div id="count-cols"><div id="count-pts"></div><div id="count-muls"></div></div>
    <div id="count-sum"></div>
  </div>
</div>


<div id="ov-gate" class="overlay" hidden><i></i><u></u><p><span class="fit"></span><small></small></p></div>

<div id="ov-panend" class="overlay" hidden>
  <div id="panend-wager"></div>
  <div class="panel frame panend-panel">
    <h2 id="panend-title"></h2>
    <div id="panend-body"></div>
    <div id="panend-goal"></div>
    <button type="button" class="btn btn-iron" id="btn-pan-credits" hidden><kbd>D</kbd><span>부적 점수</span></button>
    <button type="button" class="btn btn-iron" id="btn-pan-review" hidden><kbd>D</kbd><span>고 복기</span></button>
    <button type="button" class="btn btn-red big" id="btn-panend-ok">할머니 굿당으로 ▶<kbd>엔터</kbd></button>
  </div>
</div>
`);

// ───────────────────────── 공용 ─────────────────────────
/** 글이 자리보다 길면 글자를 줄여 한 줄에 담는다 */
export function fitText(node, max, size) { node.style.fontSize = size + 'px'; const w = node.offsetWidth; if (w > max) node.style.fontSize = Math.max(13, Math.floor((size * max) / w)) + 'px'; }
/** 여럿을 한꺼번에: 크기를 다 적고, 다 잰 다음, 넘친 것만 줄인다. 하나씩 하면 그때마다 화면 배치를 다시 셈한다 */
export function fitAll(l) { for (const [n, , z] of l) n.style.fontSize = z + 'px'; const w = l.map(([n]) => n.offsetWidth); l.forEach(([n, max, z], i) => { if (w[i] > max) n.style.fontSize = Math.max(13, Math.floor((z * max) / w[i])) + 'px'; }); }
/** 배수판은 감속 여부와 상관없이 같은 소수점 두 자리까지 보인다. */
export function countNum(node, v, size) { const t = reelFace(v); node.textContent = t; if (t.length > 4) fitText(node, 172, size); else node.style.fontSize = ''; }
/** 클래스로 거는 움직임을 처음부터 다시 돌린다. 모양만 다시 셈하고 화면 배치는 건드리지 않는다 */
export const kick = (node, cls) => { if (!node) return; if (node.classList.contains(cls)) { node.classList.remove(cls); void getComputedStyle(node).animationName; } node.classList.add(cls); };
/** 늘 제자리에 있는 칸의 자리. 한 번만 재고 기억한다 (글자 크게가 바뀌면 다시 잰다) */
const spot = {};
export function still(q) { const key = q + stage.classList.contains('big-text'); if (spot[key]) return spot[key]; const r = lrect($(q)); return r.w ? (spot[key] = r) : r; }
/** 자리마다 떠오르는 글자는 하나만. 겹쳐 남는 잔상을 막는다 */
export function pop(text, x, y, cls = '') { if (y < 112) y = 112; /* 위 막대 제목을 덮지 않는다 */ if (y < 200 && x > 800 && x < 1130 && $('#granny-bubble')?.classList.contains('on')) y = 206; /* 할머니 말풍선 아래로 */ for (const f of $$('.float-num')) if (Math.abs(parseFloat(f.style.left) - x) < 74 && Math.abs(parseFloat(f.style.top) - y) < 64) f.remove(); floatNum(text, x, y, cls); }
const nyangText = n => (n < 0 ? '−' : '') + trialNumber(Math.abs(n));
/** 숫자 굴리기. 화면 시각이 밀려도 처음과 끝 값 밖으로 나가지 않는다 */
export function roll(node, from, to, ms, unit = '') {
  const t0 = performance.now(), dur = Math.max(1, ms / spd()), my = (node._roll = (node._roll || 0) + 1);
  // 스톱 버튼과 정산서의 최종 수금은 같은 금액을 한 냥도 반올림하지 않고 표시한다.
  const receipt = unit === '냥' && node.parentElement?.matches('.pe-row');
  const number = node.id === 'hud-nyang' ? walletText : fmt;
  const finalText = (receipt ? nyangText(to) : number(to)) + unit;
  if (receipt && node.parentElement.classList.contains('hero') && Math.abs(to) >= 1e6) {
    const digits = Math.round(to).toLocaleString('ko-KR').length + 1;
    node.style.fontSize = Math.max(20, Math.min(34, Math.floor(470 / digits))) + 'px';
  }
  const step = () => { if (node._roll !== my) return; const k = Math.max(0, Math.min(1, (performance.now() - t0) / dur)); node.textContent = k === 1 ? finalText : number(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)))) + unit; if (k < 1) requestAnimationFrame(step); else if (node.id === 'score-num' && to > from && !meta.settings.lowSpec) kick(node, 'score-tick'); };
  step(); setTimeout(() => { if (node._roll === my) { node._roll++; node.textContent = finalText; } }, dur + 60);
}
/** 눌러서 재촉할 수 있는 기다림. 누르는 순간 지금 기다림이 끝나고 그 뒤로 5배속 */
let hurry = null;
export const hurryUp = () => { if (!hurry) return false; hurry(); return true; };
function pacer() {
  let fast = 1, wake = null; hurry = () => { fast = 5; if (wake) wake(); };
  return { wait: (ms) => new Promise((r) => { const done = () => { clearTimeout(t); wake = null; r(); }; const t = setTimeout(done, ms / spd() / fast); wake = done; }), get fast() { return fast; }, end() { hurry = null; } };
}
stage.addEventListener('pointerdown', () => hurryUp());

// ───────────────────────── 원귀의 귀환 ─────────────────────────
/** 도장이 갈라지고 푸른 불 속에서 얼굴이 되살아난다. 1.2초 안팎, 누르면 바로 끝난다 */
export async function revenantsRise(e) {
  for (const i of e.ids) if (gEls[i]) reviveGhost(i, false);
  setPendingBack(); updateGhosts(); renderHud();
}
/** 귀문 반전부: 먼저 난 백귀의 얼굴이 화면을 덮고, 멎은 한순간 뒤 부적이 내리꽂혀 그 얼굴이 거꾸로 뒤집힌다. 누르면 빨라진다 */
export async function gateFlips({ ghost, loot = 0, on = true }) {
  const g = game.ghosts[ghost]; if (!g) return; hideOverlays(); hushGranny(); const P = pacer(), ov = $('#ov-gate'), foe = $('i', ov), tal = $('u', ov), say = $('p .fit', ov), sub = $('p small', ov), ms = (d) => d / spd() / P.fast;
  foe.style.backgroundImage = `url('${ghostImg(g)}')`; tal.style.backgroundImage = `url('${art(TALISMAN_BY_ID.ghostgate.img)}')`; say.textContent = '귀문 반전!'; sub.textContent = (loot > 0 ? `${g.name}의 판돈 ${fmt(loot)}냥을 빼앗는다` : `${josa(g.name, '을')} 거꾸로 파산시켰다`) + (on ? ' — 판은 계속된다' : ''); fitText(sub, 560, 19);
  vfx.clear(); vfx.setEmbers(0); audio.bgm(null); audio.heartbeat(0); audio.whoosh(); ov.className = 'overlay foe'; ov.hidden = false; await P.wait(520); // 비웃는 얼굴. 소리가 끊긴다
  ov.classList.add('slam'); audio.whoosh(); await P.wait(200);
  const quietGate = !!(meta.settings.lowSpec || isReducedMotion());
  haptic(quietGate ? 10 : [12, 8, 24, 16], 2);
  audio.boom(); audio.gong(0); audio.seal?.(); shake(true); flash(true); vfx.explosion(640, 300, 520); vfx.ring?.(640, 300, 900, 'red'); await hitstop(ms(170)); // 꽂힌 채로 멎는다
  ov.classList.add('flip'); audio.stopGong(); vfx.ring?.(640, 300, 760, 'gold'); vfx.flameLine(180, 730, 920, 16, 96, 1700); await P.wait(330);
  ov.classList.add('say'); if (!quietGate) ov.classList.add('gate-impact'); audio.jackpot(); audio.boom(); shake(true); vfx.burst(640, 300, 30, 'coin', 26);
  if (loot > 0) { const n = lrect($('#hud-nyang')); for (let k = 0; k < 18; k++) vfx.stream('coin', { x: 520 + (k * 71) % 240, y: 220 + (k * 47) % 170 }, { x: n.cx, y: n.cy }, { delay: k * 34, dur: 560, size: 24, tint: 'gold', clear: false, onDone: () => audio.coin(k) }); setTimeout(() => roll($('#hud-nyang'), Math.max(0, game.nyang - loot), game.nyang, 700), 480 / spd()); }
  await P.wait(1350); ov.classList.add('gone'); await P.wait(200); P.end(); ov.hidden = true; vfx.flames.length = 0; vfx.setEmbers(0.05);
}
/** 1~3라운드에 백귀를 다 쓸었다: 염라 대신 저승이 상을 내린다. 고르는 것은 굿당에서 한다 */
export async function sweepGift(gift = null) {
  hideOverlays(); const P = pacer(); audio.jackpot(); audio.gong(2); shake(true); flash(true); granny('sweepAll', 'laugh', 4200, {}, 4);
  vfx.ring?.(640, 400, 760, 'gold'); vfx.burst(640, 390, 30, 'coin', 24); for (let k = 0; k < 14; k++) vfx.stream('coin', { x: 260 + k * 58, y: -20 }, { x: 640, y: 420 }, { delay: k * 45, dur: 520, size: 20, clear: false });
  banner(game.fullSeats ? '백귀가 모두 쓰러졌다!' : '전멸! 결승까지 버티면 제패', gift && gift.length ? `저승의 하사품 — 굿당에서 전설 부적 ${gift.length}장 가운데 하나를 거저 고른다` : game.fullSeats ? '다음 판에도 백귀 99명이 도전한다' : '쓰러진 놈들은 빚을 내서 돌아온다', { ms: 2100, cls: 'scroll gold' });
  await P.wait(2100); P.end();
}

let oracleGen = 0;
/** 판 시작 「삼신 점괘 3패」 — 1.05초 비차단(탭하면 즉시 닫힘), 실제 oracle.cards 화투패 공개 + 중단 안전 가드 */
export async function showOracle(oracle) {
  if (!oracle || oracle.id === 'calm' || QA || window.__REPLAYING__ || document.hidden) return;
  const box = $('#oracle-pop');
  if (!box) return;
  const gen = ++oracleGen;
  const cards = $$('.op-cards i', box);
  const gwangPool = ['c01_1', 'c03_1', 'c08_1', 'c11_1', 'c12_1'];
  const showIds = Array.isArray(oracle.cards) && oracle.cards.length >= 3 ? oracle.cards : [gwangPool[0], gwangPool[2], gwangPool[3]];
  $('.op-name', box).textContent = oracle.name;
  $('.op-desc', box).textContent = oracle.desc;
  box.dataset.tier = oracle.id === 'divine' ? 'divine' : oracle.id === 'gold' || oracle.id === 'fever' ? 'gold' : 'normal';
  cards.forEach((c) => { c.className = 'back'; c.style.backgroundImage = `url('${art('assets/cards/back.png')}')`; });
  box.hidden = false;
  box.classList.remove('out');
  let skipped = false, wake = null, timer = 0;
  const alive = () => gen === oracleGen && box.isConnected && !box.hidden && !document.hidden;
  const onSkip = () => { skipped = true; clearTimeout(timer); wake?.(); };
  box.addEventListener('pointerdown', onSkip, { once: true });
  const pause = (ms) => (skipped || !alive()) ? Promise.resolve() : new Promise((r) => { wake = r; timer = setTimeout(() => { wake = null; r(); }, ms / spd()); });
  try {
    audio.reel?.(640);
    for (let k = 0; k < 3; k++) {
      await pause(k === 0 ? 140 : 180);
      if (!alive()) return;
      const cid = showIds[k] || gwangPool[k % 5];
      cards[k].className = 'flipped';
      cards[k].style.backgroundImage = `url('${art(cardDef(cid).img)}')`;
      audio.reelStop?.(true);
      if (k === 2 && oracle.id === 'divine') { audio.jackpot?.(); haptic([30, 35, 50]); vfx.ring?.(640, 230, 280, 'gold'); }
      else if (k === 2) { audio.seal?.(); haptic(20); }
    }
    await pause(520);
  } finally {
    clearTimeout(timer);
    box.removeEventListener('pointerdown', onSkip);
    if (gen === oracleGen) {
      box.classList.add('out');
      setTimeout(() => { if (gen === oracleGen) { box.hidden = true; box.classList.remove('out'); } }, 180);
    }
  }
}

// ───────────────────────── 현판 ─────────────────────────
export let bannerT = 0;
let bannerN = 0; // 몇 번째 현판인가. 먼저 뜬 현판이 나중 것을 닫지 않게 한다
/** cls: small(작은 붓글씨) · scroll(금빛 두루명) · storm(강탈, 바닥패 아래). size 는 storm 의 크기 0~1 */
export async function banner(main, sub = '', { ms = 1100, cls = '', size = 0.5, top = 0 } = {}) {
  const b = $('#banner'), my = ++bannerN; clearTimeout(bannerT); b.className = cls + (cls.includes('scroll') && $('#stage').dataset.gold !== '1' ? ' tint' : ''); b.hidden = false;
  b.style.setProperty('--bs', (0.72 + size * 0.42).toFixed(3)); b.style.top = top ? top + 'px' : '';
  const m = b.querySelector('.banner-main'), s = b.querySelector('.banner-sub'); m.textContent = main; s.textContent = sub;
  const em = (t) => [...t].reduce((a, ch) => a + (ch === ' ' ? 0.3 : ch.charCodeAt(0) < 128 ? 0.58 : 0.92), 0), storm = cls.includes('storm');
  // 강탈 현판은 고정 폭이라 99명의 패가 도는 도중에는 배치를 읽지 않는다.
  const w = storm ? 760 : b.offsetWidth; const big = cls.includes('small') ? 32 : cls.includes('reap') ? 50 : storm ? 44 : 40; m.style.fontSize = ''; const need = storm ? em(main) * big : main.length * big * 0.84; if (need > w * 0.74) m.style.fontSize = Math.max(20, Math.floor((big * w * 0.74) / need)) + 'px';
  s.style.fontSize = ''; const sb = storm ? (cls.includes('ttadak') ? 22 : 21) : parseFloat(getComputedStyle(s).fontSize), sn = em(sub) * sb; if (sn > w * 0.7) s.style.fontSize = Math.max(12.5, (sb * w * 0.7) / sn).toFixed(1) + 'px';
  if (storm) b.style.animationName = b.style.animationName === 'storm-in' ? 'bannerin' : 'storm-in';
  else { b.style.animation = 'none'; void getComputedStyle(b).animationName; b.style.animation = ''; }
  await new Promise((r) => setTimeout(r, Math.max(ms / spd(), QA ? 0 : 420)));
  if (window.__HOLD_BANNER__ || my !== bannerN) return;
  b.classList.add('out'); bannerT = setTimeout(() => { b.hidden = true; b.classList.remove('out'); }, 220);
}

let pourT = 0;
const stopPour = () => { clearInterval(pourT); pourT = 0; };
/** 전투 위에 뜬 것을 모두 거두고, 그것이 걸어 둔 상태도 함께 푼다 */
export function hideOverlays() { stopPour(); vfx.keepOut?.('threat', null); cancelGoFit(); ready = null; $('#ov-gostop').classList.remove('prep'); for (const o of $$('#scr-battle .overlay')) o.hidden = true; stage.classList.remove('deciding', 'counting', 'landed', 'inspect-board'); $('#btn-inspect')?.setAttribute('aria-pressed','false'); }
/** 점수판에 붙는 불. 점수가 클수록 높다 (0~6) */
/** 화면 아랫변의 큰 불. 불꽃 그림 하나를 크게 늘리면 도트가 굵어지므로(그림은 224px, 도트 2.5px), 150 아래의 불꽃을 겹쳐 세운다. 밑동은 화면 밖에 둔다.
 * size 가운데 불꽃의 크기 · taper 가장자리로 갈수록 작아지는 몫 · gap 불꽃 사이(크기의 몫) */
export function pyre(x, w, size, { taper = 0, gap = 0.6, dur = 900 } = {}) { const n = Math.max(2, Math.round(w / (size * gap)) + 1); for (let i = 0; i < n; i++) { const u = i / (n - 1), z = size * (1 - taper * Math.abs(u * 2 - 1)); vfx.flameLine?.(x + u * w, 730 - z * 0.06, 0, 1, z, dur); } }
export const fireLevel = (n) => (n < 133 ? 0 : Math.min(6, Math.max(2.6, Math.log10(n / 30) * 1.55)));
/** 불자리. 약한 불을 넓게 펴면 납작한 띠가 되므로, 약할수록 좁은 자리(near)에 높게 피운다 */
const fireAt = (wide, near, L) => vfx.setScoreAnchor?.({ ...(L < 4 ? { ...wide, ...near } : wide), h: wide.h + Math.max(0, 6 - L) * 11 });
export function plateFire(n) { const r = still('#score-plate'); vfx.setScoreAnchor?.({ x: r.x + 14, y: r.y + 30, w: r.w - 28, h: 60 + Math.max(0, 6 - fireLevel(n)) * 7 }); vfx.scoreFire?.(fireLevel(n)); }

// ── 출전 / 광팔이 ──
const pct = (p) => { const v = p * 100; return (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)) + '%'; };
let choiceOpenedAt = 0, choiceBusy = false;
export function openChoice() {
  choiceBusy = false;
  $('#btn-fight')?.classList.remove('choice-stamp');
  $('#btn-sell')?.classList.remove('choice-stamp');
  const {cards, own, fee} = game.saleInfo();
  $('#choice-title').textContent = '광팔이 · 내 손의 광 ' + own + '장';
  const rack = $('#choice-cards'), names = new Map();
  const pitch = Math.min(66, 138 / Math.max(1, own - 1));
  rack.replaceChildren(...cards.map((c,k) => {
    const label = (c.month ? c.month + '월 ' : '') + (c.rain ? '비광' : c.name);
    names.set(label, (names.get(label) || 0) + 1);
    const face = el('i'), dx = (k - (own-1)/2) * pitch;
    face.title = label;
    face.style.backgroundImage = "url('" + cardImg(c) + "')";
    face.style.setProperty('--fan-x', dx+'px');
    face.style.setProperty('--fan-r', (dx/7)+'deg');
    face.style.animationDelay = Math.min(.24, .05*k)+'s';
    return face;
  }));
  const menu = $('#gw-names');
  menu.replaceChildren(...[...names].map(([label,n]) => {
    const item = el('span');
    item.textContent = label + (n>1 ? ' ×'+n : '');
    return item;
  }));
  menu.classList.toggle('many', names.size>3);
  const price = $('#gw-price'), amount = fee.toLocaleString('ko-KR');
  price.textContent = '+' + amount + '냥';
  price.style.fontSize = Math.max(16,Math.min(36,Math.floor(405/(amount.length+3))))+'px';
  const seat = game.last === 'lost' ? '지난 판에 져서 끝자리에 앉았다.' : '부적 덕에 이번에도 광을 팔 수 있다.';
  $('#choice-desc').innerHTML = seat + ' 광을 팔면 이번 판을 쉰다.' +
    (game.pan.dbl > 1 ? ' <b class="bad">이번 판 ' + game.pan.dbl + '배도 사라진다</b>' : '');
  $('#sell-sub').textContent = '+' + fmt(fee) + '냥 받기';
  $('#ov-choice').hidden = false;
  choiceOpenedAt = performance.now();
  focusBtn($('#btn-fight'));
}
const choiceGuarded = () => !QA && !window.__REPLAYING__ && performance.now() - choiceOpenedAt < 300;
/** 직접 친다. 판이 열리며 듣는 부적이 있으면 이어서 보여 준다 */
export async function fight() { choiceBusy = false; $('#ov-choice').hidden = true; const evs = [...heldOpening(), ...(game.chooseFight() || [])]; saveRun(); renderBattle(); if (evs.length) await run(evs); maybeTut('match'); }
async function commitChoice(btn, fn) {
  if (busy || choiceBusy || $('#ov-choice').hidden || choiceGuarded()) return;
  choiceBusy = true;
  audio.ui();
  audio.seal?.();
  haptic([22, 18, 36], 1);
  if (!QA && !window.__REPLAYING__ && !meta.settings.lowSpec && !isReducedMotion()) {
    btn.classList.remove('choice-stamp');
    void btn.offsetWidth;
    btn.classList.add('choice-stamp');
    await sleep(110);
  }
  if ($('#ov-choice').hidden) { choiceBusy = false; return; }
  await fn();
  choiceBusy = false;
}
$('#btn-fight').addEventListener('click', (ev) => { commitChoice(ev.currentTarget, fight); });
$('#btn-sell').addEventListener('click', (ev) => { commitChoice(ev.currentTarget, async () => { $('#ov-choice').hidden = true; heldOpening(); const evs = game.sellGwang(); if (evs.length) await run(evs); else await fight(); }); });

/** 키보드로 고른 단추 표시 */
export function focusBtn(b) { for (const x of $$('.btn.kfocus')) x.classList.remove('kfocus'); if (b) b.classList.add('kfocus'); }

// ── 낱말 풀이 ── 피박·광박·고박·독박 같은 말에 점선을 긋고 뜻을 붙인다. 숫자 칸은 붙들고 굴리므로 글만 든 요소에만 쓴다
let termify = null; import('../ui/terms.js?v=r351').then((m) => { termify = m.termify || null; }).catch(() => {});
const terms = (...ns) => { if (termify) for (const n of ns) n.innerHTML = termify(n.innerHTML); };

// ── 고 / 스톱 ──
let lastStop = null; // 같은 판에서 바로 앞에 물었을 때의 수금
/** 고를 외쳤는데 받을 돈이 줄었으면 가장 큰 까닭을 한 줄로 */
function dropNote(sc) {
  const st = game._settle ? game._settle(sc) : null, prev = lastStop && lastStop.pan === game.pan ? lastStop : null; if (!st || !st.pays) return '';
  const now = { pan: game.pan, sum: st.sum, total: sc.total, pays: new Map(st.pays.map((p) => [p.i, p])) }; if (prev && prev.total === now.total && prev.sum === now.sum) return prev.note || ''; lastStop = now;
  if (!prev || now.sum >= prev.sum) return '';
  const c = { gobak:[0,0], gone: [0, 0], pibak: [0, 0], gwang: [0, 0], purse: [0, 0] }; const add = (k, d) => { c[k][0] += d; c[k][1]++; };
  for (const [i, p] of prev.pays) { const q = now.pays.get(i), d = p.paid + (p.cover||0) - (q ? q.paid + (q.cover||0) : 0); if (d <= 0) continue; add(!q ? 'gone' : p.goBak&&!q.goBak ? 'gobak' : p.pibak && !q.pibak ? 'pibak' : p.gwangbak && !q.gwangbak ? 'gwang' : 'purse', d); }
  const [k, [, n]] = Object.entries(c).sort((a, b) => b[1][0] - a[1][0])[0];
  const why = now.total < prev.total ? `점수가 ${fmt(prev.total - now.total)}점 줄어` : { gobak:'마지막 고가 바뀌어', gone: `백귀 ${n}명이 빠져`, pibak: `${n}명이 피박을 면해`, gwang: `${n}명이 광박을 면해`, purse: game.town ? '수금 배수가 달라져' : '백귀 지갑이 얇아져' }[k];
  return (now.note = `${why} <b>-${fmt(prev.sum - now.sum)}냥</b>`);
}
/** 단추에 적는 배수. 100 이상은 소수를 떼고 1만 이상은 "4.8만" 으로 줄인다 */
const mulNum = fmt; // 점수판과 같은 표기. 한 화면에 ×305 와 304.8배가 함께 서지 않게
const FACES = { calm: 'g1', laugh: 'g2', angry: 'g3', shock: 'g4' };
/** 병풍 앞에 앉은 할머니. 고를 외칠 때마다 촛불이 하나씩 꺼지고 얼굴이 바뀐다 */
function seatGranny(go, face, box = $('#gs-granny')) {
  const us = $$('u', box), out = Math.min(us.length, go);
  const isYeomra = !!(game && (game.yeomraP2 || game.trueYeomraP2 || game.isYeomra1 || game.isTrueYeomra || game.boss?.id === 'yeomra'));
  $('i', box).style.backgroundImage = isYeomra ? `url('assets/guardians/g_halmi.png')` : `url('assets/granny/${FACES[face]}.png')`;
  box.style.setProperty('--lit', (1 - out / us.length).toFixed(2));
  us.forEach((u, k) => { u.className = k < out - 1 ? 'off' : k === out - 1 ? 'dying' : ''; });
}
/** 고를 외쳤다가 백귀가 먼저 나면 치를 값. 엔진의 goPreview 가 있으면 그 셈을 따른다 */
/** 독박 벌금은 두 배와 가진 냥의 몫 가운데 큰 쪽이다. 어느 쪽으로 물었는지 말한다 */
export function dokWhy(r) { const q = CFG.dokbakShare || 0; return q > 0 && r.had > 0 && r.pay === Math.round(r.had * q) ? `독박, 가진 냥의 ${Math.round(1 / q)}분의 1` : '독박 두 배'; }

function goCost(th, left, pv, canStop) {
  const p = game.goPreview?.(); if (p) return { stray: strayRisk(p), spill: p.spill || null, name: p.ghost?.name ?? th?.name, left: p.left ?? left, after: p.leftAfter ?? null, lose: canStop ? p.lose ?? pv.sum : 0, pay: p.pay || 0, mid: p.paySample, seat: p.ghost?.i!=null ? p.ghost.i+1 : null, dok: p.dokbak !== false, risk: Math.max(p.next?.p || 0, p.soon?.p || 0), now: p.next?.p || 0, soon: p.soon?.p || 0, each: Array.isArray(p.rivals) && p.rivals.length ? p.rivals : null, sum: p.risk && Number.isFinite(p.risk.next) ? p.risk : null, end: [p.risk?.end, p.end?.p, p.end, p.risk?.all].find(Number.isFinite) ?? null, fatal: !!p.fatal, why: p.fatalWhy || null, gobak: p.gobakFatal || null, gobP:p.gobakP, atFloor:p.atAskFloor, ask: p.risk && Number.isFinite(p.risk.ask) ? p.risk.ask : null, askN: p.risk?.askN ?? CFG.riskN, sampleN: p.risk?.sampleN ?? CFG.riskN, deepN: p.risk?.deepN ?? CFG.riskDeep, forced: !!p.risk?.forced, more: p.askMore > 0 ? p.askMore : 0 };
  if (!th) return { lose: 0, pay: 0, dok: false, risk: 0 }; const g = game.ghosts[th.i], q = game.ghostPay({ ...g, score: Math.max(g.score, th.need) });
  return { dok: game.pan.go + 1 > (game.needGo ? game.needGo() : 2), risk: 0, name: th.name, left, after: null, lose: canStop ? pv.sum : 0, pay: game.pan.go + 1 > (game.needGo ? game.needGo() : 2) && !q.dokbak ? q.pay * 2 : q.pay };
}
/** 다시 물을 때까지 질 확률 가운데 붉은 테두리가 없는 백귀들의 몫. 먼저 날 몫(each)은 서로 겹치지 않아 더하면 전체와 같다.
 *  첫 차례는 엔진의 값 그대로, 그 뒤는 둘째 차례에서 그들이 차지하는 비로 나눈다. 테두리의 문턱은 view.js 의 DG_FAINT·DG_SOON 과 같아야 한다 */
function strayRisk(p) {
  const T = p.risk; if (!T || !Array.isArray(p.others) || !Number.isFinite(T.ask)) return null; const red = [...(p.rivals || []), ...p.others].filter((r) => r.now > 0.005 || r.next >= 0.05), sum = (k) => red.reduce((a, r) => a + r[k], 0);
  const on = Math.max(0, T.now - sum('now')), ox = Math.max(on, T.next - sum('next')), more = T.next - T.now; return { red: red.length, p: Math.min(T.ask, on + (more > 0 ? (Math.max(0, Math.min(T.ask - T.now, more)) * (ox - on)) / more : 0)) };
}
/** 확률을 읽는 말. 33% 초과는 체감 경고를 위해 높게 표기하며 100%를 넘기지 않는다 */
export const pctOf = p => {
  if(!(p>0))return '0%';
  const d = displayRiskP(p);
  if(d<.0001)return '0.01% 미만';
  if(d<.01)return Math.min(.99,Math.round(10000*d)/100)+'%';
  return Math.min(99,Math.round(d*100))+'%';
};
/** 앞선 셋의 얼굴과 저마다 다음 차례에 먼저 날 확률. 오른쪽 아래 칸에 지금의 스톱 확률이 떠 있는 놈은 거기서 얼마로 뛰는지 잇는다. 0 이면 흐리게, 쉬는 놈은 "쉼" */
/** 다음 차례의 값은 어림이 아니라 엔진이 아는 값이라, 틀림없으면 100%라고 적는다 (오른쪽 칸과 같은 수) */
const nowPct = (p) => (p >= 0.995 ? '100%' : pctOf(p));
/** 고를 부르면 도리어 약해지는 가장 큰 까닭 하나 */
function goDown(a, b, gong = false) {
  if (gong) return game.has('gong') && !game.pan.go ? `${josa(TALISMAN_BY_ID.gong.name, '이')} 꺼진다` : '냥 세트가 꺼진다'; // 점수가 아니라 수금에 붙는 힘
  const key = (x) => `${x.kind}|${x.key}|${x.tuid ?? ''}`, B = new Map(b.steps.map((x) => [key(x), x])); let top = null, lost = 0;
  for (const x of a.steps) { const y = B.get(key(x)), l = x.kind === 'x' ? x.v / (y ? y.v : 1) - 1 : (x.v - (y ? y.v : 0)) / Math.max(1, x.kind === 'plus' ? a.mult : x.kind === 'pts' ? a.base : a.total); if (l > lost + 1e-6) { lost = l; top = { x, y }; } }
  return top ? `${josa(top.x.label, '이')} ${top.y ? '약해진다' : '꺼진다'}` : '';
}
/** 고를 부르고 다시 멈출 때의 셈. 그러려면 패를 한 장 더 내야 하므로 차례는 하나 늘고 손패는 하나 준다. 그때 꺼질 부적을 세지 않는다. 셈은 엔진의 goScore 와 미리보기(pv)가 한다. 아래쪽은 goScore 가 없는 옛 엔진에서만 쓴다 */
function afterGo(pv) {
  if (game.goScore) return { sc: game.goScore(), bankrupt: pv.goBankrupt, sum: pv.goSum, spill: pv.goSpill ?? null, dim: !!game._afterGo && game._afterGo(g => g._gong()) < game._gong() };
  const p = game.pan, was = [p.go, p.turn, p.hand], pay = game._gong?.() ?? 1; p.go++; p.turn++; p.hand = p.hand.slice(1);
  try { const sc = game.score(), st = game._settle(sc); return { sc, bankrupt: st.bankrupt.length, sum: st.sum, spill: game._spill?.(sc, st) ?? null, dim: (game._gong?.() ?? 1) < pay }; } finally { [p.go, p.turn, p.hand] = was; }
}
const exactCash = n => n.toLocaleString('ko-KR')+'냥';
function entryFactors(b) {
  if(!b)return [];
  return [
    b.revived==='pay'?'실타래로 '+exactCash(b.wallet+b.cost-b.interest)+' 부활':'',
    b.interest?'이자 +'+exactCash(b.interest):'',
    b.cost?'혼 계약서 −'+exactCash(b.cost):'',
    b.piggy?'복돼지 +'+exactCash(b.piggy):'',
    b.help?'할머니 +'+exactCash(b.help):'',
    b.revived==='rent'?'실타래로 '+exactCash(b.after)+' 부활 · 자릿세 면제':''
  ].filter(Boolean);
}
// 한쪽은 백귀 스톱의 한 사례, 다른 쪽은 지금 멈췄을 때다. 양쪽 모두 굿당에서 사지 않고 나간다고 본다.
function entryName(round) {
  if (round === CFG.finalRound) return '결승';
  const nextPan = (game?.handNo || game?.stats?.pans || game?.round || 1) + 1;
  if (game?.hunt && nextPan !== round) return `${nextPan}번째 판 (${round}단계)`;
  return round + '라운드';
}
function entryComparison(stop, lost, pay, sampled, guard, calm, more) {
  const money=exactCash;
  const row = (text,size) => '<span class="fit" data-w="266" data-s="'+size+'">'+text+'</span>';
  function column(side, label, receipt, fallback) {
    let balance=fallback;
    if (receipt?.state==='broke') balance='파산 · 입장 불가';
    if (receipt?.state==='short') balance='자릿세 '+money(-receipt.left)+' 부족';
    if (receipt?.state==='enter') {
      balance='입장 후 '+money(receipt.after);
    }
    if (receipt?.state==='clear') {
      balance=(game.stake===5 && game.mode==='normal' && !game.trueYeomraMode)?'진 염라 강림':game.mode==='endless'?'이번 회차 제패':'즉시 제패 확정';
    }
    const bad=['broke','short'].includes(receipt?.state);
    const notes=entryFactors(receipt);
    if(receipt?.state!=='clear' && stop.state!=='clear' && receipt?.rent!=null && lost?.rent!=null && (stop.round!==lost.round || stop.rent!==lost.rent)) {
      notes.unshift(entryName(receipt.round)+' 자릿세 '+money(receipt.rent));
    }
    const lines=[];
    for(const part of notes){
      if(lines.length && (lines.at(-1)+' · '+part).length<=22) lines[lines.length-1]+=' · '+part;
      else lines.push(part);
    }
    return '<div class="wallet-choice '+side+(bad?' denied':'')+'" data-outcome="'+(receipt?.state||'protected')+'">'+row(label,16)+row(balance,20)+lines.map(s=>row(s,15)).join('')+'</div>';
  }
  let go;
  if (guard==='pangwan') go=column('if-go','고 뒤 족보 '+fmt(more||1)+'점 더 필요',null,'점수 미달 시 수금 없음');
  else if (guard) go=column('if-go',guard==='oracle'?'삼신 호신패':(TALISMAN_BY_ID[guard]?.name||'호신 부적'),null,'백귀 스톱 1회 방어');
  else if (lost?.state==='practice') go=column('if-go','연습판에서 지면',lost,'처음 밑천으로 다시 치기');
  else if (calm || pay==null) go=column('if-go','고 뒤 '+fmt(more||1)+'점 못 올리면',lost);
  else {
    const label = (pay>999999999?'지면 ':'고 뒤 지면 · ')+(sampled?'중앙값 ':'지출 예시 ')+(pay?'−':'')+money(pay);
    go=column('if-go',label,lost);
  }
  const different = stop.state!=='clear' && lost?.rent!=null && (stop.round!==lost.round || stop.rent!==lost.rent);
  const rent=stop.state==='clear'
    ?(game.stake===5 && game.mode==='normal' && !game.trueYeomraMode?'목표 달성 · 진 염라 결전':'목표 달성 · 다음 자릿세 없음')
    :different?'다음 판에 따라 자릿세 변동':entryName(stop.round)+(stop.rent?' 자릿세 '+money(stop.rent):' 자릿세 면제');
  const caption='현재 '+money(game.nyang)+' · 굿당에서 안 사면 · '+rent+(stop.lottery||lost?.lottery?' · 귀신 복권 제외':'');
  return '<div class="gs-wallet"><div class="wallet-head fit" data-w="432" data-s="16">'+caption+'</div>'+
    go+column('if-stop','지금 스톱하고 수금하면',stop)+'</div>';
}
 
// 입장 지원과 추가 정산이 없는 첫 연습판에서는 보유금과 수금, 다음 판 입장 후 잔액을 구분한다.
function practiceWallet(after,sum,rent) {
  const math='정산 후 '+exactCash(game.nyang+sum)+' − 다음 자릿세 '+exactCash(rent)+' = '+exactCash(after);
  const why=game.nyang+sum-rent===after&&math.length<=47
    ? '<span class="fit wallet-head" data-w="550" data-s="18">'+math+'</span>' : '';
  return '<div class="gs-wallet">'+
    '<div class="wallet-choice if-go" data-outcome="practice"><span class="fit" data-w="262" data-s="17">연습판에서 지면</span><span class="fit" data-w="262" data-s="21">처음 밑천으로 한 번 더</span></div>'+
    '<div class="wallet-choice if-stop" data-outcome="enter"><span class="fit" data-w="262" data-s="17">굿당에서 안 사고 입장하면</span><span class="fit" data-w="262" data-s="21">입장 잔액 '+exactCash(after)+'</span></div>'+why+'</div>';
}

/** 고·스톱 창의 글을 쓰고 자리를 맞춘다. 창을 열기 앞의 짧은 숨 동안 보이지 않게 미리 해 두면(prepGoStop) 여는 순간 화면이 멎지 않는다 */
// 비교는 같은 시점의 두 정산액을 뺀다. 다음에 먹을 패와 패배 위험은 이 차액에 섞지 않는다.
function choiceCash(value){
  const units=choiceMoney(value)+'냥';
  return units.length<=15?units:exactCash(value);
}
function goDifference(now,after,exact=false){
  if(now===after)return '현재 패로는 수금 같음';
  const gap=(exact?exactCash:choiceCash)(Math.abs(after-now));
  const down=after<now;
  if(gap.length>15)return '차액 <b'+(down?' class="less"':'')+'>'+(down?'−':'+')+gap+'</b>';
  return '지금보다 <b'+(down?' class="less"':'')+'>'+gap+(down?' 적음':' 더')+'</b>';
}
function optionStats(mult,count,projected,lower=false){
  const label=mult>=1e4?'배수 약':'배수';
  return '<span class="fit gs-stats">'+label+' <b'+(lower?' class="less"':'')+'>x'+mulNum(mult)+'</b> · '+(projected?'예상 ':'')+'파산 '+fmt(count)+'명</span>';
}
// 고와 스톱 단추에 맞춰 같은 목표까지의 남은 수금액을 놓는다.
// 백귀 보전금과 입장 경고는 기존 자리에 유지한다.
function showHunt(path) {
  const box = $('#gs-hunt');
  box.replaceChildren();
  box.hidden = !path;
  $('#ov-gostop').classList.toggle('has-hunt', !!path);
  for (const [id, side] of [['#btn-go','go'], ['#btn-stop','stop']]) {
    const button = $(id);
    if (!path) { button.removeAttribute('aria-describedby'); continue; }
    const projected = side === 'go', step = path[side];
    const pace = gatePace(path, projected);
    const cell = el('div', 'gate-' + side + (step.reaches ? ' reached' : ''));
    cell.id = 'gs-gate-' + side;
    cell.innerHTML = '<span>' + (projected ? '고 · 현재 패 기준' : '지금 스톱') + '</span>' +
      '<b>' + gateWords(path, projected) + '</b>' +
      '<i aria-hidden="true"><u style="width:' + step.base + '%"></u><em style="width:' + step.gain + '%"></em></i>' +
      (pace ? '<div class="gate-pace">' + pace + '</div>' : '');
    box.append(cell);
    button.setAttribute('aria-describedby','gs-gate-name '+cell.id);
  }
  if (!path) return;
  const title = el('div','gate-top');
  title.id = 'gs-gate-name';
  title.innerHTML = '<b>' + path.name + '까지 ' + exactCash(path.left) + '</b>' +
    '<span>누적 수금 ' + path.total.toLocaleString('ko-KR') + ' / ' + exactCash(path.target) + '</span>';
  box.prepend(title);
  box.classList.toggle('still', !meta.settings.flash);
}

function fillGoStop(e) {
  const sc = e.score, pv = e.preview, pan = game.pan, th = game.threat(), left = th ? Math.max(0, th.need - th.score) : 99, gp = goCost(th, left, pv, e.canStop);
  const top = sc.lines.filter((l) => !l.relic && l.key !== 'go').sort((a, b) => b.pts - a.pts)[0];
  const gw = pan.cap.gwang.length, name = top && (gw > 10 && /광/.test(top.label) ? `${gw}광` : top.label); // 열 장을 넘은 광은 장수로 부른다
  const teaching=!!(e.canStop&&game.practice?.back&&!game.practice.lost&&tutOn()&&!(meta.tutSeen||{}).gostop);
  const few = pv.bankrupt <= 4 && pv.sum > 0; /* 파산이 서넛뿐이면 받을 냥을, 족보가 잘면 점수를 앞세운다 */ const head = `${top && !(few && top.pts < 5 && sc.total >= 20) ? name : `${fmt(sc.total)}점`}${pan.go > 0 ? ` + ${pan.go}고` : ''} 달성!!`;
  const allPi = pv.pibakN > 0 && pv.pibakN === pv.bankrupt && pv.bankrupt === game.aliveCount, tail = few ? ` 스톱 시 +${choiceMoney(pv.sum)}냥` : pv.bankrupt > 0 ? ` 스톱 시 ${allPi ? '피박 ' : ''}${fmt(pv.bankrupt)}명 파산` : pv.pibakN > 0 ? ` 스톱 시 피박 ${pv.pibakN}명` : '';
  const ov = $('#ov-gostop'); ov.className = 'overlay heat' + Math.min(3, pan.go >= 4 ? 3 : pan.go >= 2 ? 2 : pan.go) + (ov.hidden ? ' prep' : '');
  $('.scroll-banner').classList.toggle('tint', stage.dataset.gold !== '1'); const lock = e.canStop ? 0 : Math.max(1, (game.needGo ? game.needGo() : 2) - pan.go);
  const yFinisher = !!(game.yeomraP2?.stage === 'halmae' && pan.go >= 2);
  $('#btn-go').classList.toggle('yeomra-finisher', yFinisher);
  const riskBox = $('#gostop-risk');
  if (riskBox) riskBox.hidden = !!game.yeomraP2;
  $('#gostop-title').textContent = yFinisher
    ? '삼—고!! (3고!) · 신내림 고속 오토 역살 개방!!'
    : lock
      ? (game.yeomraP2 ? '염라의 절대 심판 · ' : pan.tong&&!pan.go&&!pan.turn?'총통! ':'')+'스톱하려면 고 '+lock+'번 더 필요'
      : teaching ? (name||fmt(sc.total)+'점')+' 달성! 고, 스톱?' : head + tail;
  // 세 가지만: 지금 멈추면 얼마 / 한 번 더 가면 배수가 얼마 / 무엇이 위험한지
  const aft = afterGo(pv), next = aft.sc; if (gp.spill) gp.spill = { ...gp.spill, go: aft.spill };
  const goN = aft.bankrupt, goSum = aft.sum, less = !lock && (next.mult < sc.mult || goSum < pv.sum || goN < pv.bankrupt), whyLess = less ? goDown(sc, next, next.total >= sc.total && aft.dim) : '', cutSum = !lock && goSum < pv.sum; /* 고 뒤가 지금보다 못하면 단추에서 바로 보인다 */ const spillGo = spillShort(gp.spill?.go), spillNow = spillShort(gp.spill?.now);
  const seal = sealIndex(game,pan.turn);
  const nextTali = seal>=0 ? TALISMAN_BY_ID[game.talismans[seal].id] : null;
  const nextRisk = [];
  const pending=pendingAttack(game);
  if(pending)nextRisk.push(pending);
  if(nextTali)nextRisk.push('고 뒤 '+(seal+1)+'번 '+nextTali.name+' 봉인'+(seal===pan.sealedSlot?' 유지':''));
  if(burning(game)&&game.trial.clock===2)nextRisk.push('다음 차례 강탈 없으면 목표 +'+choiceMoney(heatStep(game))+'냥');
  if(whyLess && (!nextTali || !whyLess.includes(nextTali.name)))nextRisk.push((nextTali?'':'고를 부르면 ')+whyLess);
  const budget=game.stopBudget(pv),rent0=budget.rent,rest0=budget.left;
  const intro=teaching && pan.go===0 && !game.isFinal && gp.more>0 && gp.ask>0 &&
    !game.guardBy?.(pan.go+1) && budget.state==='enter' && !budget.lottery && !entryFactors(budget).length &&
    !nextRisk.length && !spillNow && !cutSum && budget.round===game.round+1 && !pv.supplement;
  ov.classList.toggle('first-choice',!!intro);
  const cue=$('#go-need');
  cue.hidden=intro||!(teaching&&gp.more>0);
  cue.textContent=cue.hidden?'':'족보 +'+fmt(gp.more)+'점 뒤 스톱';
  const earlier=pan.trace?.estimate;
  const previous=e.canStop&&pan.go>0&&earlier?.go===pan.go&&Number.isSafeInteger(earlier.sum)?earlier:null;
  // 한 값이라도 한글 단위로 쓰기 길면 세 값 모두 냥 단위로 맞춘다.
  const digits=!!(teaching||previous||[pv.sum,goSum,Math.abs(goSum-pv.sum)].some(n=>(choiceMoney(n)+'냥').length>15));
  const noGo = !!game.taboo?.fx?.noGo;
  const goLine = noGo ? '잠김 · <b>무고의 밤</b> (고 불가)'
    : yFinisher ? '누르면 <b>3고!</b> · 고속 오토 연쇄·역살 개방!!'
    : lock ? '누르면 <b>'+(pan.go+1)+'고</b> · '+(lock>1?'고 '+(lock-1)+'번 더 필요':'다음 선택에 스톱 가능')
    : '<b'+(cutSum?' class="less"':'')+'>+'+(digits?exactCash(goSum):choiceCash(goSum))+'</b>';
  $('#btn-go').disabled = noGo;
  $('#btn-go').classList.toggle('two',!!goLine);
  $('#btn-go').classList.toggle('has-count',!lock && !noGo);
  const moneyLine='<span class="fit gs-sum">'+goLine+'</span>';
  const multiplierLine='<span class="fit">배수'+(sc.mult>=1e4||next.mult>=1e4?' 약':'')+' x'+mulNum(sc.mult)+' → <b'+(next.mult<sc.mult?' class="less"':'')+'>x'+mulNum(next.mult)+'</b></span>';
  $('#go-sub').innerHTML = noGo ? moneyLine + '<span class="fit gs-change">지금 스톱으로 승부하라</span>'
    : lock ? multiplierLine + moneyLine : intro
    ? moneyLine+'<span class="fit gs-change">족보 +'+fmt(gp.more)+'점 뒤 스톱 기준</span>'
    : moneyLine+'<span class="fit gs-change">'+goDifference(pv.sum,goSum,digits)+'</span>'+optionStats(next.mult,goN,true,next.mult<sc.mult);
  // 스톱은 이번 판만 끝낸다. 결승에서는 이번 선택으로 도전까지 끝나는지도 같이 보여 준다.
  const deciding = game.isFinal && e.canStop;
  const y1Win = !!(deciding && game.isYeomra1 && !game.yeomraP2);
  const trueP1 = !!(deciding && game.isTrueYeomra && !game.trueYeomraP2);
  const trueP1Any = !!(game.isTrueYeomra && !game.trueYeomraP2);
  const sweep = deciding && pv.bankrupt >= game.aliveCount;
  const clears = trueP1 || (e.canStop && !game.isTrueYeomra && ((deciding && (y1Win || sweep)) || !!pv.finalGoal?.won));
  const toTrue = !!(clears && !trueP1 && !y1Win && game.stake === 5 && game.mode === 'normal' && !game.trueYeomraMode);
  const expires = deciding && !clears && lastOvertime() && !pan.revived;
  const otCap = game.overtimeMax ?? CFG.overtimeMax;
  const nextExtra = Math.min(game.overtime + 1, otCap);
  const outcome = clears ? 'win' : !deciding ? '' : expires ? 'loss' : 'extra';
  ov.dataset.finish = outcome;
  // 한 번 더 고를 불렀을 때의 추정치와 지금 받을 돈을 분리한다. 잠김과 마지막 연장 패배는 확정으로 쓰지 않는다.
  const nextFever = !lock && game.feverPick ? game.feverPick(pan.go + 1) : null;
  const feverTag = nextFever === 'mult2' ? `${pan.go + 1}고 · 수금×2` : nextFever === 'steal' ? `${pan.go + 1}고 · 전원강탈` : nextFever === 'shield' ? `${pan.go + 1}고 · 호신` : '';
  $('#gs-projection').textContent=lock?'':feverTag || '다음 스톱 예상';
  $('#gs-projection').classList.toggle('fever-hint', !!feverTag);
  $('#gs-settlement').textContent=lock?'':expires?'마지막 수금':'지금 수금 확정';
  if (deciding || clears) {
    const title = trueP1 ? '진 염라 1페이즈 격파 · 스톱하면 무간 추락전'
      : y1Win ? '염라대왕 1페이즈 격파! · 스톱으로 결판!'
      : toTrue ? '저승 5단계 목표 달성 · 스톱하면 진 염라 강림'
      : clears ? (sweep ? '전원 파산' : '수금 목표 달성') + ' · 스톱하면 제패!'
      : expires ? '마지막 연장 · 지금 스톱하면 패배'
      : '스톱하면 연장 ' + nextExtra + '차' + (nextExtra === otCap ? ' · 마지막 기회' : '');
    $('#gostop-title').textContent = title;
  }
  const short = budget.state==='short';
  const support=budget.revived?'실타래로 부활':budget.help?'할머니가 '+fmt(budget.help)+'냥 지원'
    : budget.piggy&&budget.wallet<rent0&&!short?'안 사면 복돼지 +'+fmt(budget.piggy)+'냥'
    : budget.interest&&game.nyang+pv.sum<rent0&&!short?'이자 +'+fmt(budget.interest)+'냥 · 자릿세 통과':'';
  const entry=teaching&&rent0>0&&!short&&!support?'다음 판 입장 가능':'';
  const skipFinal=!game.isFinal && e.canStop && budget.round===CFG.finalRound && game.round<CFG.finalRound-1;
  const skipText=skipFinal?(game.hunt?'다음 판은 결승':pv.bankrupt===game.aliveCount?'전원 파산으로 결승 직행':'결승 직행'):'';
  const gap=previous?pv.sum-previous.sum:0;
  const changed=previous?pan.go+'고 예상과 같음':'';
  const update=previous&&gap?pan.go+'고 예상보다 '+exactCash(Math.abs(gap))+(gap>0?' 많음':' 적음'):changed;
  const drop = lock ? '' : short ? '<b class="bad">'+(skipFinal?'결승 자릿세 부족':'다음 자릿세 부족')+'</b>' : clears ? (trueP1 || y1Win ? '<b>2페이즈 돌입</b>' : toTrue ? '<b>진 염라 강림</b>' : game.mode === 'endless' ? '<b>이번 회차 제패 확정</b>' : '<b>지금 제패 확정</b>') : skipText || support || entry || (expires ? '<b class="stop-loss">스톱하면 패배</b>' : pv.finalGoal ? '목표까지 ' + choiceMoney(pv.finalGoal.left) + '냥' : deciding ? '연장 ' + nextExtra + '차로' : spillNow || dropNote(sc) || update || (pv.bankrupt > 0 && pv.pibakN > 0 && !allPi ? `피박 ${fmt(pv.pibakN)}명은 두 배` : !game.isFinal && rent0 > 0 && rest0 >= 0 ? '다음 자릿세 통과' : ''));
  $('#btn-stop').classList.add('two');
  $('#stop-sub').innerHTML = lock ? '<span class="fit gs-sum">잠김 · <b>'+ (pan.go+lock)+'고</b>를 부른 뒤</span><span class="fit">족보 점수가 다시 오르면 가능</span>'
    : '<span class="fit gs-sum"><b>+'+(digits?exactCash(pv.sum):choiceCash(pv.sum))+'</b></span>'+
      (intro?'<span class="fit gs-change">지금 받고 판 마치기</span>':
      '<span class="fit gs-change">'+(drop || '이번 판 마침')+'</span>'+optionStats(sc.mult,pv.bankrupt,false));
  const risk = $('#gostop-risk'); const need = game.needGo ? game.needGo() : 2; risk.className = 'tex';
  const near = gp.after ?? left, calm = e.canStop && gp.risk === 0 && gp.ask === 0; if (gp.sum) { gp.now = gp.sum.now || 0; gp.risk = Math.max(gp.now, gp.sum.next || 0); } const all = Number.isFinite(gp.end) ? Math.max(gp.risk, gp.end) : null, more2 = ((gp.sum && gp.sum.turns) || pan.hand.length + (pan.owed ? 1 : 0)) - 2; /* 두 차례 뒤에도 남는 백귀 차례 */ const guard = game.guardBy?.(pan.go + 1); if (guard) gp.pay = 0; if (calm) { gp.pay = 0; gp.fatal = false; } const sampled=Number.isFinite(gp.mid);
  const amount=calm||guard?null:sampled?gp.mid:gp.pay>0?gp.pay:null;
  const lost=game.isFinal||guard?null:game.ghostBudget(amount??0);
  let noIncome=null;
  if(!game.isFinal){
    gp.fatal=!!(lost&&['broke','short'].includes(lost.state));
    gp.why=gp.fatal?(lost.state==='short'?'rent':'broke'):null;
    const miss=lost&&!(amount>0)?lost:game.ghostBudget(0);
    gp.gobak=miss.state==='short'?'rent':null;
    if(e.canStop && budget.state==='enter' && miss.state==='short')noIncome=miss;
  }
  if (gp.fatal || !e.canStop || (!calm && (near <= 2 || (gp.ask ?? gp.risk) >= 0.15))) risk.classList.add('danger');
  const hand = pan.hand.length, now = gp.now || 0, later = all ?? gp.risk ?? 0, tail2 = all != null && more2 > 0, late = now < 0.05 && later >= 0.1, hue = (p) => (p >= 0.15 ? '' : ' class="ok"');
  // 중앙값이 0이어도 지출·파산·입장 세 판단이 같은 사례를 가리켜야 한다.
  const base=lost?.rent||0, doom=gp.why==='rent'&&gp.fatal;
  // 첫 줄: 가장 중요한 수 하나. 다음이 거의 0인데 그 뒤가 높으면 함께 말해 안심시키고 지는 일이 없게 한다
  // 엔진이 "다시 물을 때까지"의 값을 주면 그 수 하나만 쓴다. 끝까지 못 멈출 때의 값은 펼친 쪽에만 둔다
  const again=gp.more>0?'고 뒤 족보 +'+fmt(gp.more)+'점이면 다시 선택':'다음 고·스톱까지';
  const askN = gp.askN ?? CFG.riskN, sampleN = gp.sampleN ?? CFG.riskN, deepN = gp.deepN ?? CFG.riskDeep;
  const first = guard === 'pangwan'
    ? '<span class="calm">최판관 · 고 뒤 백귀 스톱 차단</span>'
    : calm && !(gp.ask > 0) ? '<small>'+again+'</small> · <span class="calm">다음 차례 안전</span>'
    : gp.ask != null ? `<small>${intro?'다시 고르기 전':again+' · 그전'}</small> 모의 ${askN}판 패배 <b${hue(gp.ask)}>${pctOf(gp.ask)}</b>${gp.atFloor?' <small>가중 최소치</small>':''}`
    : late ? `<small>모의 ${sampleN}판 백귀 스톱</small> 다음 <b class="ok">${pctOf(now)}</b> · 그 뒤 <b${hue(later)}>${tail2 ? '약 ' : ''}${pctOf(later)}</b>`
    : `<small>다음 차례 모의 ${sampleN}판</small> 백귀 스톱 <b${hue(now)}>${nowPct(now)}</b>`;
  const st = gp.stray, stray = !st || st.p < 0.005 || (calm && !(gp.ask > 0)) ? '' : `<span class="fit stray" data-s="16">${st.red ? `그 가운데 테두리 없는 백귀 모두 합쳐 <b>약 ${pctOf(st.p)}</b>` : '붉은 테두리가 없어도 누구든 먼저 날 수 있다'}</span>`;
  // 지면 벌어질 일 가운데 가장 나쁜 것 하나
  const judged = guard === 'pangwan', guardName = judged ? '최판관' : guard === 'oracle' ? '삼신 호신패' : guard ? (TALISMAN_BY_ID[guard]?.name || '호신 부적') : '', gobRisk = gp.more > 0 && (hand <= 2 || gp.gobP >= 0.2 || gp.more > hand); /* 코앞에 닥쳤을 때만. 그 밖에는 자세히에 있다 */
  // 고박은 백귀가 먼저 나는 것과 다른 길로 지는 것이다. 가까우면 파산 줄보다 먼저 따로 적는다
  const gobLine = gobRisk ? `<span class="fit bad" data-s="17">손패 <b>${hand}장</b> 안에 <b>${fmt(gp.more)}점</b> 더 못 올리면 ${gp.gobak && !gp.fatal && !game.practice?.back ? '고박, 여기서 끝난다' : '고박'}</span>` : '';
  const example = gp.seat ? gp.seat+'번 '+String(gp.name||'백귀').replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'})[c])+' 스톱 시' : '백귀가 스톱하면';
  const caught = gp.dok ? '내 고가 잡히면' : '백귀가 먼저 나면';
  const sample=amount!=null&&sampled ? '백귀 스톱 시 내 지출 중앙값 '+fmt(amount)+'냥' : '';
  const practice=!!game.practice?.back&&!game.practice.lost;
  const lose = judged ? (trueP1Any ? `백귀 스톱은 막지만, <b class="bad">족보 ${fmt(gp.more || 1)}점을 더 못 내면 여기서 끝난다</b>` : `판 끝까지 보호 · 족보 ${fmt(gp.more || 1)}점 더 못 내면 수금 실패`) : practice ? '<span class="calm">첫 연습판 · 지면 처음 가진 돈으로 한 번 다시 친다</span>' : guard ? `<span class="calm">${josa(guardName, '이')} 한 번 막아 준다</span>`
    : trueP1Any || gp.why === 'trueP1' ? '<b class="bad">진 염라 1페이즈 · 지면 여기서 끝난다 (실타래 무효)</b>'
    : gp.fatal || doom ? `${sample?sample+' ·':caught} <b class="bad">${doom || gp.why==='rent' ? (base>0?`다음 자릿세(${fmt(base)}냥) 미납 위험`:'자릿세 부족 위험') : (e.canStop?'고 실패 시 파산 위험':'파산 위험')}</b>`
    : gp.pay>0 ? (sample?sample:`${caught} <b class="bad">약 ${fmt(gp.pay)}냥</b> 지출 예시`)
    : gp.lose>0 ? `지면 <b class="bad">${fmt(gp.lose)}냥</b>을 놓친다` : lock ? '지면 이번 판이 깨진다' : '지면 이번 수금을 잃는다';
  const comparison = intro ? practiceWallet(budget.after,pv.sum,rent0) : !game.isFinal && e.canStop
    ? entryComparison(budget,lost,amount,sampled,guard,calm,gp.more)
    : '<span class="fit" data-s="21">'+lose+'</span>';
  // 할머니가 스톱을 권할 때: 권하는 까닭을 말로 붙인다. 끝까지 갈 때의 확률은 자세히에만 있다. 큰 수 곁에 다른 확률을 두면 어느 쪽을 믿을지 모른다
  const canPay = !short;
  const urge = !expires && tutOn() && !(meta.tutSeen || {}).gostop && e.canStop && canPay, far = '<i class="gs-why">처음이니 챙겨 두거라</i>';
  let how = '', cut = 0; if (sc.mult > 1) do how = howScored(sc, 0, cut)?.[1] || ''; while (how.replace(/<[^>]+>/g, '').length > 56 && ++cut < 3);
  const rivals = (gp.each || []).map((r) => {
    const odds = rivalOdds(r);
    return odds ? `${r.name}${r.wakes ? '(깨어남)' : ''} <b>${odds}</b>` : '';
  }).filter(Boolean);
  // 크게 쓴 값은 다시 결정하기 전의 위험. 내가 계속 칠 때 백귀가 먼저 멈추는 누적 확률과 세부 정산을 나눈다.
  const detailLine=t=>'<span class="fit" data-w="594">'+t+'</span>';
  // 배수 적용 순서는 점수판이 계산한 각 단계의 실제 반올림 결과를 따른다.
  const times=(sc.steps||[]).filter(s=>s.kind==='plus'||s.kind==='x');
  const num=n=>n.toLocaleString('ko-KR');
  const proof=times.map((s,i)=>{
    const before=i?times[i-1].mult:1;
    return '<li><span>'+(i+1)+'. '+s.label+'</span><b>'+num(before)+' '+(s.kind==='x'?'×':s.v<0?'−':'+')+' '+num(Math.abs(s.v))+' → '+num(s.mult)+'배</b></li>';
  }).join('');
  // 바로 읽을 수 있는 길이면 폭탄과 멍따부터 실제 순서대로 모두 적는다.
  if(how.includes('그 밖에')&&times.length){
    const all=times.map(s=>s.label+' <b>'+(s.kind==='x'?'×':s.v<0?'−':'+')+num(Math.abs(s.v))+'</b>').join(' → ');
    how=all.replace(/<[^>]*>/g,'').length<=52?all:times.length+'단계 · 아래에서 전체 배수 계산을 볼 수 있습니다';
  }
  const nowGift=spillText(gp.spill?.now),laterGift=spillText(gp.spill?.go);
  const numbers=[
    how ? `지금 배수 — ${how}` : '',
    spillNow||spillGo ? '초과 보상　'+(nowGift&&nowGift===laterGift?'지금과 고 뒤 모두 '+nowGift:[nowGift&&'지금 '+nowGift,laterGift&&'고 뒤 '+laterGift].filter(Boolean).join(' / ')) : '',
  ].filter(Boolean);
  const sampleNote = tail2 ? `<small class="gs-sample-note">${gp.forced ? `심화 ${askN}판 기준` : `모의 ${sampleN}판 · 끝까지 심화 ${deepN}판`}</small>` : '';
  const chance=gp.each||later>0?`<div class="gs-odds"><i>모의 ${sampleN}판 기준<br>백귀 스톱 비율</i><span>다음 차례 <b${hue(now)}>${nowPct(now)}</b></span><span>두 차례 안 <b${hue(gp.risk)}>${pctOf(gp.risk)}</b></span>${tail2?`<span>끝까지(${deepN}판) <b${hue(all)}>약 ${pctOf(all)}</b></span>`:''}</div>${sampleNote}`:'';
  // 첫 연습판은 한 가지 위험과 다음 판 입장 여부부터 보여 준다.
  const gate=teaching&&!short&&game.gate?.left>pv.sum&&!pv.supplement?game.gate:null;
  if(gate)numbers.unshift('스톱하면 '+gate.title+'까지 <b>'+(gate.left-pv.sum).toLocaleString('ko-KR')+'냥</b> 남는다');
  const det=[
    game.isFinal && pan.awe && !judged ? `기세 ${pan.awe}단 · 백귀 한 명당 스톱 확률 <b>${Math.round((1-CFG.aweX[pan.awe])*100)}% 감소</b> 반영` : '',
    practice ? '연습 기회 1회 · 패배 시 소지금을 되돌리고 패를 새로 섞는다' : '',
    gp.pay > 0 && !practice && !sampled && !lost ? `예시 · ${gp.dok ? '내가 마지막 고 · ' : ''}${example} ${gp.dok ? '내 독박 ' : '내 지출 '}약 <b>${fmt(gp.pay)}냥</b>` : '',
    game.town && gp.pay>0 && !practice ? '이후 백귀가 고, 다른 백귀가 스톱 → 마지막 고를 부른 쪽이 두 몫 · 나는 <b>0냥</b>' : '',
    `손패 <b>${hand}장</b> 안에 ${gp.more ? `내 점수 <b>${fmt(gp.more)}점</b>을 더` : ''} 못 올리면 고박${pv.lifeline ? `(동아줄 ${fmt(pv.lifeline)}냥)` : ''}${gp.gobak && !practice ? ' — 고박이면 여기서 끝난다' : ''}`,
    !judged && Number.isFinite(gp.gobP) ? `내 고박 통계 <b>${Math.round(gp.gobP*100)}%</b> · 손패 ${Math.min(hand,CFG.gobakP.length-1)}장${hand>=CFG.gobakP.length-1?' 이상':''} 모의판 기록` : '',
    gp.atFloor?'첫 줄은 최소 추정치 · 모의판에서 지지 않아도 위험은 남는다':'',
    judged ? '최판관이 고 뒤 백귀의 스톱을 모두 막는다. 족보 점수가 더 오르지 않으면 수금할 수 없다.' : guard ? `백귀가 먼저 나도 ${josa(guardName, '이')} 한 번 막는다` : '',
    lock ? `염라의 심판 — <b>${need}고</b> 뒤 점수가 또 오르면 멈출 수 있다` : '',
  ];
  if(!practice&&amount!=null&&sampled)numbers.push('백귀 스톱 때 내 예상 지출 중앙값 <b>'+num(amount)+'냥</b>'+(game.town?' · 백귀가 고박을 쓴 경우 포함':''));
  if(lost && amount!=null && !practice) det.splice(1,0,'백귀 승리 시 '+(sampled?'지출 중앙값 ':'지출 예시 ')+num(amount)+'냥'+(lost.state==='broke'?' · 즉시 파산':lost.state==='short'?' · 자릿세 '+num(-lost.left)+'냥 부족':' · '+(lost.revived?'실타래 부활 후 ':lost.help?'할머니 지원 후 잔액 ':'입장 후 ')+num(lost.after)+'냥'));
  if(nextRisk.length)numbers.push(nextRisk.join(' · '));
  if(intro) {
    det.unshift('스톱하고 굿당에서 사지 않으면 다음 판 입장 후 <b>'+exactCash(budget.after)+'</b>');
    numbers.unshift('지금 '+exactCash(game.nyang)+' + 스톱 '+exactCash(pv.sum)+' − 자릿세 '+exactCash(rent0)+' = '+exactCash(budget.after));
    numbers.push('현재 패로 비교하면 '+goDifference(pv.sum,goSum,digits));
  }
  if(intro)numbers.push('고 뒤 족보 +'+num(gp.more)+'점에 다시 선택 · 지금 패 기준 스톱 시 약 <b>'+num(goSum)+'냥</b>');
  else if(!lock&&gp.more>0)numbers.push('족보가 <b>'+num(gp.more)+'점</b> 더 올라야 다시 선택 · 고 뒤 스톱 시 약 <b>'+num(goSum)+'냥</b> (현재 패와 백귀 기준)');
  if(!lock)numbers.push((intro?'고를 부르면 ':'고 뒤 예상 수금은 현재 패와 백귀 기준 · ')+'배수 x'+num(sc.mult)+' → x'+num(next.mult)+' · 파산 '+pv.bankrupt+'명 → '+goN+'명');
  if(previous)numbers.unshift(pan.go+'고 때 예상 '+exactCash(previous.sum)+' → 지금 스톱 '+exactCash(pv.sum)+' · 판 점수 '+num(previous.total)+' → '+num(sc.total)+'점 · 백귀 '+previous.count+' → '+game.aliveCount+'명');
  if(rivals.length) numbers.unshift('백귀 스톱(다음 → 둘째까지)　'+rivals.map(t=>'<span class="rival-chance">'+t+'</span>').join(' · '));
  numbers.unshift('현재 기본 <b>'+fmt(sc.base)+'점</b>　배수 <b>×'+sc.mult.toLocaleString('ko-KR')+'</b>　판 점수 <b>'+fmt(sc.total)+'점</b>');
  if (!game.isFinal && e.canStop && !intro && budget.state !== 'clear') {
    const credits=entryFactors(budget);
    if(credits.length)numbers.push('굿당 미구매 시 '+credits.join(' · '));
    if (budget.revived) numbers.push('자릿세가 '+num(-rest0)+'냥 모자라 실타래로 부활 · 입장 후 <b>'+num(budget.after)+'냥</b>');
    else numbers.push((budget.lottery?'귀신 복권 제외 · ':'')+'바로 나오면 자릿세 '+num(rent0)+'냥 · <b>'+num(Math.abs(rest0))+'냥</b> '+(short?'부족':'남음'));
  }
  if (game.isFinal && e.canStop && game.aliveCount > pv.bankrupt) numbers.push(`<b>${fmt(finishScore())}점</b>이면 남은 백귀 모두 파산`);
  const riskVal = guard === 'pangwan' ? 0 : (gp.ask ?? gp.risk ?? 0);
  const severeLoss = !guard && !practice && gp.pay > 0 && gp.pay >= Math.max((pv.sum || 0) * 4, (game.nyang || 0) * 0.15);
  const pillCls = trueP1Any ? (judged ? (gobRisk || (gp.gobP ?? 0) >= 0.2 ? 'danger' : 'tense') : 'danger')
    : (gp.fatal || doom || gobRisk || riskVal >= 0.22 ? 'danger' : (riskVal >= 0.08 || severeLoss) ? 'tense' : 'safe');
  const pillText = trueP1Any ? (judged ? (pillCls === 'danger' ? '고박 즉사' : '고박 주의') : '지면 끝')
    : (pillCls === 'danger' ? '고박 위험' : pillCls === 'tense' ? (severeLoss && riskVal < 0.08 ? '고손실 주의' : '쫄깃') : '안전');
  const pillHtml = `<span id="gs-pill" class="risk-pill ${noGo ? 'safe' : pillCls}"><i class="rp-dot" aria-hidden="true"></i>${noGo ? '무고 스톱' : pillText}</span>`;
  risk.innerHTML = `${pillHtml}<span class="fit first" data-s="27" data-w="442">${noGo ? '<span class="calm">금기의 밤 · 무고 — 지금 스톱으로 수금 확정</span>' : (first + (urge && !teaching ? far : ''))}</span>${teaching||noGo?'':stray}<div class="brief">${noGo ? '' : comparison}${nextRisk.length && !noGo ? `<span class="fit trial-next" data-s="17" data-w="545">${nextRisk.join(" · ")}</span>` : ''}${noGo ? '' : gobLine}</div><div class="more"><div class="risk-pane">${teaching?stray:''}${chance}${det.filter(Boolean).map(detailLine).join('')}</div><div class="sum-pane" tabindex="0" aria-label="수금 세부 내역">${numbers.map(detailLine).join('')}</div><ol id="risk-proof" tabindex="0" aria-label="현재 배수 계산 순서" hidden>${proof}</ol><button type="button" id="risk-switch" aria-pressed="false">배수와 세부 내역<span class="kb-only">　[D]</span></button>${proof?'<button type="button" id="risk-calc" aria-controls="risk-proof" aria-expanded="false">배수 '+times.length+'단계 보기</button>':''}</div><span class="gs-tip"><kbd>탭</kbd><em></em></span>`;
  // 같은 판에서 두 선택을 비교할 때만 각 버튼 바로 아래에 입장 잔액을 둔다.
  const wallet=$('.gs-wallet',risk);
  if(wallet&&!intro)risk.prepend($('.brief',risk));
  if (doom) risk.classList.add('danger');
  // 자릿세 저울: 지금 멈추면 다음 자릿세를 내고 얼마가 남나
  const rentEl = $('#gostop-rent'), broke = e.canStop && short; rentEl.hidden = !broke; rentEl.className = 'tex' + (broke ? ' short' + (meta.settings.shake ? '' : ' still') : '');
  rentEl.innerHTML = broke ? '<span class="fit">'+(budget.lottery?'귀신 복권 당첨금 제외 · ':'')+'굿당에서 바로 나오면 <b>'+entryName(budget.round)+' 입장 불가</b></span>' : '';
  const route = e.canStop && !teaching && !broke && game.gate && game.round >= 3
    ? gateChoice(game.gate, pv) : null;
  showHunt(route);
  if (!route && !gate && game.gate && e.canStop && !broke) {
    const { title, left } = game.gate;
    rentEl.hidden = false;
    rentEl.innerHTML = left > pv.sum
      ? `<span class="fit">스톱하면 ${title}까지 <b>${(left - pv.sum).toLocaleString('ko-KR')}냥</b> 남는다</span>`
      : `<span class="fit">스톱하면 다음 판에 <b>${title}</b> 등장</span>`;
  }
  if (deciding && !trueP1) {
    const x = pv.finalGoal;
    const left = game.aliveCount - pv.bankrupt;
    const more = sweep ? '전원 파산' : clears ? '목표 달성' : expires ? '<b class="bad">' + (x ? '목표까지 ' + choiceMoney(x.left) + '냥 부족' : '전원 파산 실패') + '</b>' : game.fullSeats ? (x?'연장에 99명 복귀':'한 명이라도 남으면 99명과 다시 대결') : '연장';
    rentEl.hidden = false;
    rentEl.innerHTML = x
      ? '<span class="fit">10판 누적 수금 <b>' + choiceMoney(game.trial.cash) + ' → ' + choiceMoney(x.cash) + '냥</b> · 목표 ' + choiceMoney(x.target) + '냥</span>'
      : '<span class="fit">스톱하면 ' + (sweep ? '남은 백귀 모두 파산' : '백귀 <b>'+left+'명</b>이 남는다') + '</span>';
    let note = x && expires ? more + ' · 백귀 ' + left + '명 남음' : more;
    if (pv.supplement > 0) note += ' · 판돈 부족분 <b>' + choiceMoney(pv.supplement) + '냥</b> 포함';
    if (x || !sweep || pv.supplement > 0) rentEl.innerHTML += '<span class="fit">' + note + '</span>';
  } else if (game.trial && pv.finalGoal && e.canStop && !broke && !trueP1Any) {
    const x = pv.finalGoal, pctGoal = Math.min(100, Math.floor((x.cash / Math.max(1, x.target)) * 100));
    const panNote = x.pansLeft > 0 ? `새벽까지 <b>${x.pansLeft}판</b>` : '<b>마지막 판</b>';
    rentEl.hidden = false;
    rentEl.innerHTML = `<span class="fit">${panNote} · 지금 스톱 시 누적 <b>${trialPair(x)}</b> (${pctGoal}%${x.won ? (toTrue ? ' · 진 염라 강림!' : ' · 즉시 제패!') : ''})</span>`;
  } else if (e.canStop && pv.supplement > 0 && !broke) {
    const label=rentEl.hidden?'':($('.fit',rentEl)?.innerHTML??rentEl.innerHTML);
    rentEl.hidden=false;
    rentEl.innerHTML='<span class="fit">'+(label?label+'　·　':'')+'판돈 부족분 <b>'+choiceMoney(pv.supplement)+'냥</b>은 판이 즉시 지급</span>';
  }
  if(noIncome&&wallet){
    wallet.insertAdjacentHTML('beforeend','<span class="fit no-income" data-w="548" data-s="16">고 뒤 수금이 없으면 지출이 0냥이어도 <b class="bad">자릿세 '+exactCash(-noIncome.left)+' 부족</b></span>');
  }
  $('#btn-stop').disabled = !e.canStop;
  const first1 = urge;
  $('#btn-stop').classList.toggle('rec', first1);
  // 용어가 표시된 최종 문구로 폭을 잰다. 창이 열릴 때 같은 내용을 다시 만들지 않는다.
  terms($('#gostop-title'),risk);
  risk.classList.add('fitting');
  const ledgerEl = $('#go-ledger');
  if (ledgerEl) {
    const showLedger = !!(e.canStop && !lock && !intro && !trueP1Any && !yFinisher && !noGo);
    ledgerEl.hidden = !showLedger;
    if (showLedger) {
      const stopTxt = choiceMoney(pv.sum);
      const multTxt = mulNum(next.mult);
      ledgerEl.innerHTML = `<span class="fit"><span class="ledger-stop">스톱 <b>${stopTxt}냥</b> 확정</span> <span class="ledger-sep" aria-hidden="true">·</span> <span class="ledger-go">고 하면 배수 <b>×${multTxt}</b>, 지면 <b>${stopTxt}냥</b> 무효</span></span>`;
    }
  }
  const fields = [[$('#gostop-title'),520,36],
    ...$$('#go-sub .fit, #stop-sub .fit').map(f => [f,236, intro?(f.classList.contains('gs-sum')?24:19):f.classList.contains('gs-sum')?(lock?18:23):f.classList.contains('gs-stats')?16:17]),
    ...$$('.fit',risk).map(f => [f,+f.dataset.w || 640,+f.dataset.s || 16]),
    ...$$('.fit',rentEl).map(f => [f,640,16]),
    ...(ledgerEl && !ledgerEl.hidden ? $$('.fit', ledgerEl).map(f => [f, 640, 15]) : [])];
  for (const [node,,size] of fields) node.style.fontSize = size+'px';
  // 브라우저가 이미 배치를 마친 시점에 한 번만 측정한다. 빠른 연출에서도 강제 재배치를 피한다.
  cancelGoFit();
  let fitted = false, watcher;
  if (typeof ResizeObserver === 'function') {
    watcher = new ResizeObserver(() => {
      if (game?.pan !== pan || (ov.hidden && !ov.classList.contains('prep'))) { watcher.disconnect(); return; }
      fit();
    });
    cancelGoFit = () => watcher.disconnect();
    watcher.observe(risk);
  }
  function fit() {
    if (fitted) return;
    fitted = true;
    watcher?.disconnect();
    // 첫 프레임에서 글을 배치해 둔 뒤 너비와 불꽃의 기준점을 한꺼번에 읽는다.
    const widths = fields.map(([node]) => node.offsetWidth);
    still('#score-plate');
    fields.forEach(([node,max,size],i) => {
      if (widths[i] > max) node.style.fontSize = Math.max(13, Math.floor(size * max / widths[i])) + 'px';
    });
    risk.classList.remove('fitting');
    // 측정한 노드를 그대로 열어 글자 크기와 용어 표시를 유지한다.
  }
  return { e, sc, pv, pan, left, gp, broke, now, later, calm, first1, fit };
}
let ready = null, cancelGoFit = () => {}, goStopOpenedAt = 0;
export function prepGoStop(e) {
  if (!$('#ov-gostop').hidden || game?.pan?.phase !== 'gostop') return;
  const prepared = ready = fillGoStop(e);
  if (typeof ResizeObserver === 'function') return;
  requestAnimationFrame(() => {
    if (ready === prepared) requestAnimationFrame(() => {
      if (ready === prepared && game?.pan === prepared.pan) prepared.fit();
    });
  });
}
export function openGoStop(e) {
  const ov = $('#ov-gostop');
  const got = ready?.e === e && ready.pan === game.pan ? ready : fillGoStop(e);
  ready = null;
  // 사전 배치 알림이 늦거나 중단돼도 열 때 한 번은 맞춘다. 이미 끝난 경우 fit은 즉시 반환한다.
  got.fit();
  for (const f of $$('.float-num')) f.remove();
  $('#banner').hidden = $('#toast').hidden = $('#hint-tip').hidden = true;
  stage.classList.remove('keys');
  ov.hidden = false; stage.classList.add('deciding');
  if (!meta.settings.lowSpec) kick(ov, 'gs-hush');
  if (!meta.settings.lowSpec && meta.settings.flash !== false) vfx.ring?.(640, 340, 290, 'gold');
  goStopOpenedAt = performance.now();
  const gsRow = $('.gostop-row', ov);
  if (gsRow && !QA && !window.__REPLAYING__) {
    gsRow.classList.add('gs-guard');
    setTimeout(() => gsRow.classList.remove('gs-guard'), 280);
  }
  const { sc, pv, pan, left, gp, broke, now, later, calm, first1 } = got;
  const isClutch = !!(game.isFinal || game.overtime || (pan?.go || 0) >= 2 || (game.hunt && (game.panNo || 0) >= 9));
  ov.classList.remove('prep', 'clutch-enter');
  if (isClutch) {
    ov.classList.add('clutch-enter');
    if (!QA && !window.__REPLAYING__) { haptic([10, 20, 10], 1); audio.gong?.(0.25); }
  }
  focusBtn(first1 || game.taboo?.fx?.noGo ? $('#btn-stop') : null);
  if (!meta.settings.lowSpec && !isReducedMotion()) {
    const btns = [$('#btn-go'), $('#btn-stop')].filter((b) => b && !b.disabled);
    for (const b of btns) { b.classList.remove('brass-tension'); void b.offsetWidth; b.classList.add('brass-tension'); }
    setTimeout(() => { for (const b of btns) b.classList.remove('brass-tension'); }, 980);
    if (isMobile) setTimeout(() => { if (!ov.hidden) haptic([6, 40, 6, 40, 8]); }, 120);
  }
  // 사방에서 엽전과 영혼이 점수판으로 쏟아진다. 털릴 백귀가 많을수록 빽빽하다
  vfx.keepOut?.('threat', { x: 1004, y: 514, w: 274, h: 86, keep: 0.12 }); plateFire(sc.total); vfx.heat?.(Math.min(3, pan.go)); stopPour();
  const plate = still('#score-plate'); const to = { x: plate.cx, y: plate.y + 58 }; const alive = game.alive.filter((g) => ghostPt(g.i).x > 900); /* 오른쪽 백귀에게서만. 현판과 단추 위를 가로지르지 않는다 */ const rate = 460 - Math.min(220, (pv.bankrupt || pv.pibakN) * 3.2);
  const drip = () => { const g = pick(alive); if (g) vfx.stream(Math.random() < 0.62 ? 'coin' : 'soul', ghostPt(g.i), to, { dur: 900, size: 22 }); };
  if (!meta.settings.lowSpec) {
    for (let k = 0; k < 3 + Math.min(8, pv.bankrupt >> 1); k++) setTimeout(() => { if (!ov.hidden) drip(); }, (k * 45) / spd());
    if (!window.__HOLD__) pourT = setInterval(drip, rate); else for (let k = 0; k < 14; k++) setTimeout(() => { if (!ov.hidden) drip(); }, 200 + k * 60);
  }
  audio.heartbeat(Math.min(176, 64 + pan.go * 22 + (left <= 1 ? 34 : left <= 2 ? 16 : 0))); audio.holdDuck(0.68); bgmLayer(pan.go, calm && !(gp.ask > 0) ? 0 : gp.ask ?? Math.max(now, later) ?? 0); // 창에 적은 그 확률
  const face = broke ? 'angry' : pan.go >= 4 ? 'shock' : pan.go >= 2 ? 'laugh' : 'calm'; seatGranny(pan.go, face);
}
/** 고 창의 자세한 셈을 펴고 접는다 */
function setProof(show){
  const proof=$('#risk-proof'),open=$('#risk-calc');
  if(!proof||!open)return;
  proof.hidden=!show;
  open.setAttribute('aria-expanded',String(show));
  open.textContent=show?'세부 내역으로':'배수 '+proof.childElementCount+'단계 보기';
  if(show)proof.scrollTop=0;
}
export function toggleRisk(){
  setProof(false);
  const r=$('#gostop-risk');
  r.classList.toggle('open');r.classList.remove('breakdown');
  const b=$('#risk-switch');
  if(b){b.setAttribute('aria-pressed','false');b.innerHTML='배수와 세부 내역<span class="kb-only">　[D]</span>';}
}
$('#gostop-risk').addEventListener('click', e=>{
  audio.ui();
  if(e.target.closest('#risk-proof'))return;
  if(e.target.closest('#risk-calc')){setProof($('#risk-proof').hidden);return;}
  setProof(false);
  const b=e.target.closest('#risk-switch');
  if(!b)return toggleRisk();
  const on=$('#gostop-risk').classList.toggle('breakdown');
  b.innerHTML=on?'위험과 고박<span class="kb-only">　[D]</span>':'배수와 세부 내역<span class="kb-only">　[D]</span>';
  b.setAttribute('aria-pressed',String(on));b.blur();
});
const decide = (fn) => async () => { if (stage.classList.contains('inspect-board') || busy || $('#ov-gostop').hidden || !game || !game.pan || game.pan.phase !== 'gostop') return; if (!QA && !window.__REPLAYING__ && performance.now() - goStopOpenedAt < 320) return; stopPour(); vfx.keepOut?.('threat', null); vfx.flames.length = 0; audio.heartbeat(0); audio.holdDuck(1); bgmLayer(game.pan.go); focusBtn(null); const evs = fn(); await run(evs); afterTurn(evs); };
$('#btn-go').addEventListener('click', decide(() => { if (game.taboo?.fx?.noGo) return []; const goN = game.pan?.go || 0; haptic(goN >= 2 ? [36, 18, 56, 18, 72] : [26, 14, 42], 1); snap(); return game.go(); })); // 고 뒤에 미뤄 둔 백귀 차례가 이어질 수 있다
$('#btn-stop').addEventListener('click', decide(() => { haptic([20, 14, 34], 1); snap(); return game.stop(); }));

// ── 정산 카운팅 (타닥 → 타닥 → 팡!!) ──
const STEP_MS = { pts: 235, plus: 215, x: 330, edition: 135 };
const STEP_BUDGET = 2700; // 단계가 아무리 많아도 이 안에 끝낸다
/** 단계마다 머무는 시간. 뒤로 갈수록 빨라지고, 넘치면 전체를 같은 비율로 줄인다 */
export function stepTimes(steps) {
  const raw = steps.map((s, i) => Math.max(62, (s.src === 'edition' ? STEP_MS.edition : STEP_MS[s.kind] || 220) * Math.pow(0.945, i))); const sum = raw.reduce((a, b) => a + b, 0);
  return sum > STEP_BUDGET ? raw.map((x) => (x * STEP_BUDGET) / sum) : raw;
}
const opText = (s) => (s.kind === 'pts' ? `+${fmt(s.v)}점` : s.kind === 'plus' ? `배수 +${fmt(s.v)}` : s.kind === 'x' ? `배수 x${fmt(s.v)}` : `+${fmt(s.v)}점`);
/** 판의 크기 0~3. 소리·흔들림·글자 크기가 모두 이것을 따른다 */
const tierOf = (n) => (n >= 5000 ? 3 : n >= 500 ? 2 : n >= 60 ? 1 : 0);

/** 고 한 방. n = 1~4 */
async function goBlast(n, s, at, P) {
  const box = $('#count-mult').parentNode, big = el('div', 'go-blast', `${s.label}! <b>${opText(s)}</b>`); big.style.setProperty('--n', n); big.style.left = '640px'; big.style.top = at.y + 112 + 'px'; $('#count-cols').style.opacity = 0.18; /* 숫자를 가리지 않게 그 아래 줄 위에 찍는다 */ stage.appendChild(big); setTimeout(() => big.remove(), (560 + n * 60) / spd() / P.fast);
  box.style.setProperty('--punch', 1.3 + n * 0.12); kick(box, 'gohit'); audio.boom(); audio.gong(n - 1); shake(n >= 2); if (n >= 2) flash(true);
  vfx.explosion(at.x, at.y, 190 + n * 70); vfx.ring?.(at.x, at.y, 320 + n * 120, n >= 3 ? 'gold' : 'red'); vfx.burst(at.x, at.y, 10 + n * 8, 'coin', 16 + n * 3); if (n >= 3) setTimeout(() => { vfx.explosion(at.x - 330, at.y, 150 + n * 40); shake(true); }, 130 / spd());
  await P.wait(300 + n * 70); box.classList.remove('gohit'); $('#count-cols').style.opacity = '';
}
/** 정산 줄 앞의 그림: 발동한 부적, 고, 그 족보가 나온 칸의 패 */
function stepPic(s) {
  const t = s.tuid != null && (game.talismans || []).find((x) => x.uid === s.tuid), r = t && TALISMAN_BY_ID[t.id]; if (r) return `<i class="ci" style="background-image:url('${art(r.img)}')"></i>`;
  if (s.key === 'gox') return '<i class="ci go">고</i>'; const cap = game.pan && game.pan.cap, l = cap && s.zone && cap[s.zone], c = l && l[0]; return c && c.img ? `<i class="ci cd" style="background-image:url('${art(c.img)}')"></i>` : '';
}
/** 묻지 않고 저절로 스톱한 까닭 */
export const autoWhy = () => (!game.pan.hand.length ? '마지막 패라' : !game.pan.deck.length ? '덱이 다 떨어져' : '남은 백귀가 없어');
// 주소에 ?reel=0을 붙이면 기존 정산을 그대로 사용한다.
const reelOn = params.get('reel')!=='0';
const reelFormat = new Intl.NumberFormat('ko-KR',{maximumFractionDigits:2});
const reelFace = n => reelFormat.format(n);
export async function spinMultiplier(node,from,to,P,base){
  const steps=reelSteps(from,to);
  if(!steps.length||P.fast!==1||!reelOn)return false;
  const box=node.parentNode,calm=vfx.calm;
  const frames=steps.map(s=>({...s,text:reelFace(s.value)}));
  const len=Math.max(...frames.map(s=>s.text.length));
  node.style.fontSize=Math.max(13,Math.min(58,Math.floor(247/len)))+'px';
  const subtotal = $('#count-muls .crow:last-child b');
  if (subtotal) subtotal.style.visibility = 'hidden';
  if(!calm)box.classList.add('turning');
  const pace=spd();
  let lastSound=-Infinity;
  try{
    for(const tick of frames){
      await P.wait(tick.ms);
      if(P.fast!==1)break;
      node.textContent=tick.text;
      if (base != null) setLiveScore(base, tick.value, {rolling:true,hot:tick.value>=8});
      const now=performance.now();
      if(!tick.left||now-lastSound>=18){audio.reelTick(tick.left);lastSound=now;}
      if(!calm&&tick.left>0&&tick.left<5)node.animate([{transform:'translateY(-6px)',opacity:.7},{transform:'none',opacity:1}],{duration:Math.min(90,tick.ms)/pace,easing:'ease-out'});
    }
  }finally{
    box.classList.remove('turning');
    if (subtotal) subtotal.style.visibility = '';
    node.textContent=reelFace(to);
    fitText(node,172,58);
  }
  if(!calm&&P.fast===1)box.classList.add('latched');
  return true;
}
export async function countCascade(e) {
  const sc = e.score, steps = sc.steps.filter((s) => s.kind !== 'final'), finals = sc.steps.filter((s) => s.kind === 'final'); const tier = tierOf(sc.total); const T = stepTimes(steps); const P = pacer();
  const ov = $('#ov-count'), board = $('#count-board'), nums = $('#count-nums'), baseEl = $('#count-base'), multEl = $('#count-mult'); const cols = { pts: $('#count-pts'), mul: $('#count-muls') };
  // 줄 수에 맞춰 줄 높이와 판의 크기를 미리 정한다. 줄이 적으면 글씨와 그림이 커지고, 남는 자리는 판이 줄어든다
  const rowsN = Math.min(8, Math.max(1, [...steps, ...finals].filter((s) => s.kind !== 'x' && s.kind !== 'plus').length, steps.filter((s) => s.kind === 'x' || s.kind === 'plus').length)), rowH = [0, 52, 52, 48, 39, 31, 26, 24, 22][rowsN]; board.style.setProperty('--rh', rowH + 'px'); board.style.setProperty('--colh', rowH * rowsN + 'px'); $('#count-cols').classList.toggle('solo', !steps.some((s) => s.kind === 'x' || s.kind === 'plus'));
  cols.pts.innerHTML = cols.mul.innerHTML = ''; $('#count-sum').textContent = document.documentElement.classList.contains('is-mobile') && steps.length >= 6 ? '화면을 탭해 빠르게 ▶▶' : ''; baseEl.textContent = '0'; multEl.textContent = '1'; baseEl.style.fontSize = multEl.style.fontSize = ''; board.className = 'frame'; $('#count-over')?.remove(); $('#count-overkill')?.remove(); board.style.setProperty('--hot', 0); nums.className = '';
  $('#count-title').textContent = e.gobak ? '고박 — 동아줄로 절반만 건진다' : e.auto ? `${autoWhy()} 저절로 스톱!` : '스톱! 족보 정산'; terms($('#count-title'));
  for (const f of $$('.float-num, .tb-pop')) f.remove(); vfx.clear(); vfx.setEmbers(0.05); ov.hidden = false; stage.classList.remove('landed'); stage.classList.add('counting'); audio.stopGong();
  try {
  await P.wait(260);
  try {
  const nr = lrect(nums); const plateTop = { x: nr.x + 46, y: nr.y + 8, w: nr.w - 92, h: 70 }; const br = lrect(board); vfx.setScoreAnchor?.(plateTop);
  const pBase = { x: lrect(baseEl).cx, y: nr.cy }, pMult = { x: lrect(multEl).cx, y: nr.cy };
  const gukUsed = !game.pan?.wine && game.pan?.cap?.yeol ? Math.max(0, game.pan.cap.yeol.length - (sc.lines?.find((l) => l.key === 'yeol')?.label.match(/(\d+)장/) ? +sc.lines.find((l) => l.key === 'yeol').label.match(/(\d+)장/)[1] : game.pan.cap.yeol.length)) : 0;
  const row = (col, s) => { const gukNote = s.key === 'yeol' && s.kind === 'pts' && gukUsed > 0 ? ` <small>(국진 ${fmt(gukUsed)}장 쌍피)</small>` : ''; const r = el('div', `crow ${s.src}${s.v < 1 && s.kind === 'x' ? ' bad' : ''}`, `${stepPic(s)}<span>${s.label}${gukNote}${s.kind === 'x' && steps.some((p) => p.kind === 'pts' && p.label === s.label) ? ' 배수' : ''}</span><b>${opText(s)}</b>`); r._at = s.kind === 'pts' || s.kind === 'final' ? `${fmt(s.base)}점` : `×${fmt(s.mult)}배`; col.appendChild(r);
    while (col.children.length > 8) { // 여덟 줄이 넘으면 지우지 않고 앞줄부터 하나로 접는다. 접은 줄은 거기까지의 값을 말한다
      let f = col.firstChild; if (!f._n) { const a = f; f = el('div', 'crow fold', '<span></span><b></b>'); f._n = 1; f._at = a._at; a.replaceWith(f); } const x = f.nextSibling; f._n++; f._at = x._at; x.remove(); f.firstChild.textContent = `앞의 ${f._n}가지`; f.lastChild.textContent = f._at;
    } };
  const spinAt=reelOn&&!e.gobak?lastRise(steps):-1;
  multEl.parentNode.classList.remove('latched','turning');
  let k = 0, heat = 0, prevMult = 1;
  for (const [i, s] of steps.entries()) {
    const now = s.base * s.mult; const fromTali = s.src !== 'jokbo'; const huge = s.mult >= 16;
    const goN = s.key === 'gox' ? Math.min(5, Math.max(1, parseInt(s.label, 10) || 1)) : 0; if (goN) { if (P.fast === 1) audio.holdDuck(0.2, .04, true); board.classList.add('hush'); await P.wait(110 + goN * 40 + (goN===5?95:0)); board.classList.remove('hush'); audio.holdDuck(1);
      if(goN===5 && P.fast===1){audio.gong(2,false);if(!vfx.calm){shake(true);vfx.ring?.(640,315,390,'gold');}} }
    row(s.kind === 'pts' ? cols.pts : cols.mul, s);
    if (s.zone) { const box = $('#cap-' + s.zone); if (box) { kick(box, 'bump'); if (!fromTali) { const r = lrect(box); pop(opText(s), r.cx, r.y - 12, 'zone'); } } }
    if (fromTali && s.tuid != null) {
      const t = (game.talismans || []).find((x) => x.uid === s.tuid); const rar = t ? TALISMAN_BY_ID[t.id].rarity : 1;
      for (const f of $$('.tb-pop')) f.remove(); /* 옆 부적의 글자와 겹치지 않게 앞 글자는 바로 치운다 */ const p = fireTalisman(s.tuid, opText(s), (s.kind === 'x' ? 'x' : s.kind === 'plus' ? 'plus' : 'pts') + (s.kind === 'x' && s.v >= 2 ? ' big' : '')); const pp = $('#talisman-bar').lastElementChild; if (pp && pp.classList.contains('tb-pop')) pp.dataset.u = s.tuid;
      if (s.src === 'talisman') vfx.talismanFire?.(p.x, p.y, { rarity: rar, big: s.kind === 'x' && s.v >= 2 }); else vfx.ring?.(p.x, p.y, 96, 'gold');
      vfx.stream('soul', p, { x: (s.kind === 'pts' ? pBase : pMult).x, y: nr.y + 10 }, { dur: 170, size: 15, tint: s.kind === 'x' ? 'red' : 'gold', clear: false, bend: 0.08 });
      audio.talisman?.(i); if (P.fast === 1 && !meta.settings.lowSpec) haptic(s.kind === 'x' ? 14 : 7, s.kind === 'x' ? 1 : 0);
      if (s.kind === 'plus') setTimeout(() => audio.plus?.(i), Math.min(60, T[i] * 0.4));
      if (s.kind === 'x' && i !== spinAt) setTimeout(() => audio.xmult?.(i, huge), Math.min(110, T[i] * 0.4));
    } else if (s.kind === 'x') {
      if (i !== spinAt) audio.xmult?.(goN ? 12 + goN * 4 : i, !!goN || huge);
    } else { audio.tick(k); if (s.kind === 'plus') audio.plus?.(k); }
    if (s.src === 'jokbo' && s.kind === 'pts') meta.seen.jokbo[s.key] = (meta.seen.jokbo[s.key] || 0) + 1;
    k++;
    const spun=i===spinAt&&await spinMultiplier(multEl,prevMult,s.mult,P,s.base);
    // 마지막 곱셈은 눈금이 정지할 때 한 번. 재촉하면 건너뛴 마지막 값에 바로 찍는다.
    if (i === spinAt && s.kind === 'x') audio.xmult?.(goN ? 12 + goN * 4 : i, !!goN || huge);
    // 숫자: +는 톡, ×는 쾅. 배수가 클수록 판이 떨고 불이 높아진다
    setLiveScore(s.base, s.mult, { hot: s.mult >= 8, total: s.total ?? (sc.capped && now > sc.total ? sc.total : null) });
    heat = Math.min(1, Math.log10(Math.max(1, s.mult)) / 2.4); board.style.setProperty('--hot', heat.toFixed(2)); board.classList.toggle('rattle', s.mult >= 12); board.classList.toggle('rage', s.mult >= 60); board.classList.toggle('lit', now > 132);
    countNum(baseEl, s.base, 46); if(!spun)countNum(multEl, s.mult, 48 + Math.round(heat * 12));
    kick((s.kind === 'pts' ? baseEl : multEl).parentNode, s.kind === 'x' ? 'boom' : 'tap'); fireAt(plateTop, { x: pMult.x - 112, w: 224 }, fireLevel(now)); vfx.scoreFire?.(fireLevel(now));
    if (s.kind === 'x') {
      if (s.mult >= 6) shake(s.mult >= 48 || s.v >= 3); if (huge && s.v >= 1.5) flash(true); if (s.v >= 2) vfx.burst(pMult.x, pMult.y, 6 + Math.min(12, s.mult / 4), 'soul', 14);
      if (P.fast === 1 && !goN && (s.v >= 2 || s.mult >= 16)) await hitstop(48 / spd());
      const mile = [100, 1000, 10000, 100000, 1e6].find((m) => prevMult < m && s.mult >= m);
      if (mile) { pop(`×${fmt(s.mult)}배 돌파!!`, pMult.x, Math.max(120, nr.y - 18), 'jokbo big'); vfx.ring?.(pMult.x, pMult.y, 340, 'gold'); }
    }
    prevMult = s.mult;
    if (goN) await goBlast(goN, s, pMult, P); else await P.wait(spun?Math.min(T[i],118):T[i]);
  }
  if (sc.mult >= 40) granny('talismanBig', 'shock', 3000, { n: sc.mult }, 3);
  const ok = overkillInfo(game, sc.total, e.sum || 0);
  if (game?.stats && ok.pct > 0) {
    game.stats.bestOverkillPct = Math.max(game.stats.bestOverkillPct || 0, ok.pct);
    game.stats.bestOverkillTier = Math.max(game.stats.bestOverkillTier || 0, ok.tier);
  }
  // Muse W4 H-2 / W5 L-4 + Grok W4 M-1: 첫 런(runs===0) 2R+ 첫 스톱 1회성 맛보기 폭발 보장(점수 무변동, <150%면 숫자 숨김) + 결승 승리 시 최소 3단 피날레 보장
  const firstSpark = (meta.stats?.runs | 0) === 0 && !game._firstSparkDone && !e.gobak && (game.round | 0) >= 2 && (ok.pct >= 120 || (e.sum || 0) > 0) && ok.tier < 3;
  const finalClimax = !!(game?.isFinal && game?.over?.win && !e.gobak && ok.tier < 3);
  const fxTier = firstSpark || finalClimax ? 3 : ok.tier;
  if (firstSpark) game._firstSparkDone = true;
  // 숨을 한 번 죽였다가 두 숫자가 맞부딪친다 (SUSU §1-3 + 한계돌파 400%+ 무음 진공 의식 · Duet M-5 런당 페이싱 + Grok W3 H-1/L-1 4단 대폭발)
  const useSilence = fxTier >= 3 && P.fast === 1 && !QA && !isReducedMotion();
  const silenceDur = fxTier >= 4 ? ok.silenceMs : (!game._okFullDone ? (ok.silenceMs || 740) : 260);
  const preDuck = tier >= 3 ? 0.02 : tier >= 2 ? 0.06 : 0.15;
  if (P.fast === 1) audio.holdDuck(preDuck, tier >= 2 ? 0.02 : 0.04, true);
  if (useSilence) {
    game._okFullDone = true;
    audio.holdDuck(0.01, 0.015, true);
    stage.classList.add('overkill-breath');
  }
  board.classList.add('hush');
  if (useSilence) board.classList.add('overkill-silence');
  await P.wait(useSilence ? silenceDur : [130, 210, 280, 360][tier]);
  stage.classList.remove('overkill-breath');
  board.classList.remove('hush', 'rattle', 'overkill-silence');
  // 750%+ 최고 단계: 전체 화면 흑백+고대비 180ms 정지 프레임 → 전방위 폭발 (Grok C-2 / W3 H-1 · KEI M-5 번쩍임 끄기 존중)
  if (useSilence && fxTier >= 4 && ok.impactFreezeMs > 0 && P.fast === 1 && meta.settings?.flash !== false) {
    stage.classList.add('overkill-impact');
    await P.wait(ok.impactFreezeMs);
    stage.classList.remove('overkill-impact');
  }
  nums.classList.add('smash'); await P.wait(120);
  stage.classList.add('landed'); fireAt({ x: br.x + 40, y: br.y + 12, w: br.w - 80, h: 60 }, { x: 500, w: 280 }, fireLevel(sc.total)); const total = $('#count-final'), product = sc.total - (sc.final || 0); board.classList.add('landed', 't' + tier); const size = [58, 72, 88, 104][tier];
  const land = (n, last) => { total.textContent = reelFace(n); fitText(total, 500, size); kick($('#count-total'), 'slam'); if (!meta.settings.lowSpec && !isReducedMotion()) kick(board, 'count-ring'); setLiveScore(sc.base, sc.mult, { hot: tier >= 1, total: n }); if (last) { audio.holdDuck(1); audio.pang(tier === 0 ? 1 : 2, k); if (tier >= 2) haptic([24, 24, 48], 3); else if (tier >= 1) haptic(18, 2); else haptic(10, 1); if (tier >= 1) shake(tier >= 2); if (tier >= 2) flash(false); vfx.scoreFire?.(fireLevel(n)); const L = br.x + 6, X = br.x + br.w - 6, y = nr.cy; if (tier >= 1) { vfx.burst(L, y, 8 + tier * 8, 'coin', 18 + tier * 3); vfx.burst(X, y, 8 + tier * 8, 'coin', 18 + tier * 3); vfx.ring?.(640, y + 60, 620 + tier * 120, tier >= 2 ? 'gold' : 'red'); } if (tier >= 2) { vfx.explosion(L, y, 250 + tier * 40); setTimeout(() => vfx.explosion(X, y, 250 + tier * 40), 80 / spd()); } if (tier >= 3) setTimeout(() => { vfx.explosion(L + 40, br.y + br.h - 20, 300); vfx.explosion(X - 40, br.y + br.h - 20, 300); shake(true); }, 210 / spd()); } };
  land(product, !finals.length);
  if (finals.length) { audio.pang(1, k++); shake(); await P.wait(260); let sum = product; for (const [i, s] of finals.entries()) { const p = fireTalisman(s.tuid, opText(s), 'pts big'); vfx.talismanFire?.(p.x, p.y, { rarity: 3, big: true }); vfx.stream('coin', p, { x: 640, y: nr.cy }, { dur: 200, size: 20, clear: false }); audio.talisman?.(k++); row(cols.pts, s); await P.wait(200); sum = Math.min(sc.total, sum + s.v); land(sum, i === finals.length - 1); await P.wait(120); } }
  $('#count-over')?.remove(); if (sc.capped) { await P.wait(180); const o = el('b', 'slam', '저승 장부가 넘쳤다'); o.id = 'count-over'; board.appendChild(o); audio.stamp(); audio.gong(2); shake(true); vfx.ring?.(640, nr.cy + 60, 420, 'red'); granny('capped', 'shock', 3600, {}, 4); await P.wait(520); }
  $('#count-overkill')?.remove();
  $('#overkill-granny-slam')?.remove();
  if ((ok.tier >= 2 || fxTier >= 3) && !e.gobak) {
    const lblText = finalClimax && ok.tier < 3 ? '결승 피날레!!' : firstSpark ? '굿판 대폭발!!' : ok.label;
    const pctHtml = (finalClimax || firstSpark) && ok.pct < 150 ? '' : `<em>${ok.pct}%</em>`;
    const seal = el('div', `count-overkill${ok.overflow ? ' overflow' : ''}`, `${pctHtml}<b>${lblText}</b>`);
    seal.id = 'count-overkill';
    seal.dataset.tier = String(fxTier);
    board.appendChild(seal);
    board.dataset.overkill = String(fxTier);
    if (fxTier >= 3 && P.fast === 1) {
      audio.overkillDetonate?.(fxTier, ok.overflow);
      const allowFx = !isReducedMotion();
      const allowShake = allowFx && meta.settings?.shake !== false;
      const allowFlash = allowFx && meta.settings?.flash !== false;
      const allowRumble = allowFx && meta.settings?.rumble !== false;
      if (allowFx) {
        if (allowShake) shake(true);
        if (fxTier >= 4) {
          if (allowFlash) flash(true);
          if (allowShake) setTimeout(() => shake(true), 190 / spd());
          vfx.explosion?.(220, 210, 340);
          vfx.explosion?.(1060, 210, 340);
          setTimeout(() => {
            vfx.explosion?.(260, 520, 280);
            vfx.explosion?.(1020, 520, 280);
          }, 130 / spd());
          vfx.burst?.(240, 210, 22, 'coin', 24);
          vfx.burst?.(1040, 210, 22, 'coin', 24);
          vfx.burst?.(640, 180, 26, 'soul', 22);
        }
        vfx.ring?.(640, nr.cy + 40, fxTier >= 4 ? 860 : 720, 'gold');
        vfx.ring?.(640, nr.cy + 40, fxTier >= 4 ? 620 : 520, 'red');
        if (allowRumble) haptic(fxTier >= 4 ? [36, 20, 54, 24, 72] : [24, 24, 48], 3);
      }
      const gLine = pickOverkillGrannyLine(fxTier);
      if (gLine) {
        if (fxTier >= 4 && !QA) {
          const slam = el('div', `overkill-granny-slam frame${ok.overflow ? ' overflow' : ''}`, `<img src="${FACE.laugh}" alt=""><span>“${gLine}”</span>`);
          slam.id = 'overkill-granny-slam';
          stage.appendChild(slam);
          setTimeout(() => slam.remove(), (ok.overflow ? 1900 : 1650) / spd());
        } else {
          const gb = $('#granny-text'), wrap = $('#granny-bubble');
          if (gb && wrap) { gb.textContent = gLine; wrap.classList.add('on'); }
        }
      }
    }
  } else {
    delete board.dataset.overkill;
  }
  $('#count-sum').innerHTML = e.pays.length ? `백귀 <b>${e.pays.length}명</b> · 수금 <b>+${choiceMoney(e.sum)}냥</b>` : '';
  await P.wait(ok.tier >= 4 && P.fast === 1 && !QA ? 780 : [330, 420, 480, 500][tier]);
  } finally { stage.classList.remove('overkill-breath', 'overkill-impact'); }
  } finally { P.end(); audio.holdDuck(1); }
  board.classList.add('off'); setTimeout(() => { ov.hidden = true; stage.classList.remove('counting', 'landed'); }, 170 / spd()); vfx.scoreFire?.(0);
  await collect(e, tier);
}
/** 사방 수금: 엽전이 백귀에게서 쏟아져 들어오고 파산 도장이 연달아 찍힌다 */
async function collect(e, tier) {
  const hn = $('#hud-nyang'); const to = lrect(hn); const dest = { x: to.cx, y: to.cy + 38 }; const before = Math.max(0, (e.had ?? game.nyang - e.sum)); const n = e.bankrupt.length; let got = 0;
  stage.classList.add('collecting');
  const exact=n=>(n>=1e6?'약 ':'')+fmt(n||0)+'냥';
  const ledger='백귀 '+exact(e.collected)+' · 판에서 보탠 돈 '+exact(e.supplement)+(e.debt?' · 차용증 −'+exact(e.debt):'');
  $('#hud-left').textContent='수금 +'+trialNumber(e.sum)+'냥'+(e.supplement>0?'　·　'+ledger:'')+(e.sum>=1e6?'　·　상세는 승부첩':'');
  vfx.keepOut?.('collect-hud',{x:0,y:0,w:1280,h:44});
  // 파산 판정은 이미 끝났다. 생존 수는 전후로, 진행도는 도장 수로만 표시한다.
  const status=el('div','frame');
  status.id='collect-progress';
  // 2줄 현수막에 이어 실제 부담액과 판의 즉시 지급액을 함께 읽는다.
  const sources=e.supplement>0?el('div','frame',ledger):null;
  if(sources){
    sources.id='collect-sources';
    $('#scr-battle').appendChild(sources);
    vfx.keepOut?.('collection-sources',{x:326,y:406,w:628,h:39});
  }
  $('#scr-battle').appendChild(status);
  const progress=k=>{
    const beforeN=e.pays.length+1;
    status.innerHTML=n>0?'<b>생존 '+beforeN+' → '+(beforeN-n)+'명</b><span>자동 정산 · 파산 도장 '+k+' / '+n+'</span>':'<b>백귀 '+e.pays.length+'명 정산 중</b>';
  };
  progress(0);
  const pays = e.pays.filter((p) => p.paid > 0); const gap = Math.min(24, 770 / Math.max(1, pays.length));
  pays.forEach((p, k) => { if (tier === 0 && k % 2) return; for (let j = 0; j < (p.paid >= 500 && pays.length<34 ? 2 : 1); j++) vfx.stream('coin', ghostPt(p.i), dest, { delay: k * gap + j * 70 + Math.random() * 125, dur: 480, size: (pays.length>=30?[12,14,15,16]:[17,19,21,24])[tier], bend:.24, tint:k%4===0?'red':'gold', clear: { rx: 72, ry: 24, dy: 0 }, onDone: () => audio.coin(++got) }); });
  const beat = Math.min(38, 760 / Math.max(1, n)); e.bankrupt.forEach((i, k) => setTimeout(() => { if(!status.isConnected)return; stampGhost(i, 'pasan');progress(k+1);const c = gEls[i]; if (c && k % 3 === 0) { const r = lrect(c); vfx.ring?.(r.cx, r.cy, 84, 'red'); } if (k % 3 === 0) audio.stamp(); if (k % 8 === 0) shake(); }, (180 + k * beat) / spd()));
  const hurt = pays.filter((p) => p.half && !e.bankrupt.includes(p.i)); hurt.forEach((p, k) => setTimeout(() => { const c = gEls[p.i]; if (!c || c.querySelector('.gstamp, .half-dead')) return; const s = el('b', 'half-dead', '반죽음'); c.appendChild(s); c.classList.add('halved'); if (k % 3 === 0) audio.stamp(); }, (180 + n * beat + k * Math.min(38, 420 / hurt.length)) / spd())); // 못 쓰러뜨렸어도 지갑의 반 넘게 잃은 놈. 다음 판이 깔리면 칸을 새로 그리며 사라진다
  hn.classList.add('rolling');roll(hn,before,game.nyang,905);
  setTimeout(()=>{if(status.isConnected)hn.classList.remove('rolling');},970/spd());
  granny(n >= 12 ? 'stopBig' : tier === 0 ? 'stopSmall' : 'stop', 'laugh', 3600, { n: n || undefined, m: e.sum }, 3);
  const extra = [e.gwangbakN ? `광박 ${e.gwangbakN}명` : '', e.axeN ? `망나니 칼 ${e.axeN}명` : '', e.censusN ? `호적부 ${e.censusN}명` : '', e.bonus ? `금비 +${fmt(e.bonus)}냥` : '', e.dokbakN || e.dokbak ? (e.dokbakN > 0 ? `독박 ${e.dokbakN}명` : dokWhy(e)) : '', hurt.length ? `반죽음 ${hurt.length}명` : '', e.debt > 0 ? `차용증 몫 -${fmt(e.debt)}냥` : ''].filter(Boolean).join(' · ');
  const allPi = n > 0 && e.pays.filter(p=>e.bankrupt.includes(p.i)).length === n && e.pays.every(p=>!e.bankrupt.includes(p.i)||p.pibak) && e.pibakN===n;
  // 4단계 잭팟 도파민 카운팅 (대박 → 초대박!! → 백귀 싹쓸이!!! → 저승이 무너진다!!!!) + 모바일 햅틱
  const scTot = e.score?.total || 0;
  const jpTier = (scTot >= 500 || (n > 0 && game.aliveCount === 0)) ? 4 : (scTot >= 150 || n >= 75) ? 3 : (scTot >= 45 || n >= 40) ? 2 : (scTot >= 15 || n >= 15) ? 1 : 0;
  const jpPrefix = ['', '대박! ', '초대박!! ', '백귀 싹쓸이!!! ', '저승이 무너진다!!!! '][jpTier];
  if (jpTier === 1) haptic(25);
  else if (jpTier === 2) { haptic([30, 40, 50]); audio.gong?.(1); vfx.ring?.(640, 320, 460, 'gold'); }
  else if (jpTier === 3) { haptic([40, 30, 60, 30, 80]); audio.duckBgm?.(0.42, 0.5, true); audio.fireworkPop?.(); audio.gong?.(2); shake(true); vfx.ring?.(640, 320, 640, 'gold'); vfx.burst(640, 310, 26, 'coin', 24); }
  else if (jpTier === 4) { haptic([50, 30, 70, 30, 100, 40, 120]); audio.duckBgm?.(0.34, 0.65, true); audio.jackpot?.(); audio.gong?.(2); flash(true); shake(true); vfx.ring?.(640, 320, 760, 'gold'); vfx.ring?.(640, 320, 540, 'red'); vfx.burst(640, 310, 36, 'coin', 26); }
  if (n > 0) {
    const bp = banner(`${jpPrefix}${allPi ? '피박 ' : ''}${fmt(n)}명 파산 확정!`, `수금 +${trialNumber(e.sum)}냥${e.pibakN > 0 && !allPi ? ` · 피박 ${e.pibakN}명은 두 배` : ''}${extra ? ' · ' + extra : ''}`, { ms: jpTier >= 3 ? 1480 : n >= 10 ? 1350 : 1200, cls: jpTier >= 3 ? 'scroll gold' : 'scroll' });

    if (n >= 10 && jpTier < 3) setTimeout(() => { if (!game || $('#scr-battle').hidden) return; audio.gong(2); shake(true); vfx.ring?.(640, 320, 620, 'gold'); vfx.burst(640, 310, 20, 'coin', 22); }, Math.min(900, (180 + n * beat) / spd()));
    await bp;
  }
  else await banner(`${jpPrefix}수금 +${trialNumber(e.sum)}냥`, e.pibakN > 0 ? `피박 ${e.pibakN}명은 두 배로 냈다${extra ? ' · ' + extra : ''}` : extra || '백귀들의 주머니가 가벼워졌다', { ms: tier === 0 ? 850 : 1100, cls: jpTier >= 2 ? 'scroll gold' : 'scroll' });
  sources?.remove();vfx.keepOut?.('collection-sources',null);
  status.remove();hn.classList.remove('rolling');hn._roll++;
  stage.classList.remove('collecting');vfx.keepOut?.('collect-hud',null);renderHud();
}

// 타이틀의 무료 일일 복권 전용
const GW = ['c01_1', 'c03_1', 'c08_1', 'c11_1', 'c12_1'];
export const GW_NAME = { c01_1: '1월\n송학광', c03_1: '3월\n벚꽃광', c08_1: '8월\n공산광', c11_1: '11월\n오동광', c12_1: '12월\n비광', sp_magnet: '자석\n광패', sp_timebomb: '만능\n광' };
/** 릴을 돌려 왼쪽부터 세운다. 앞의 둘이 맞으면 마지막 하나는 천천히 기어가다 멎는다. 굿당 밖 '매일 복권'도 쓴다 */
/** Grok R26 TOP 1: 슬롯/보상 리빌 직후 오탭 방어 220ms 확정 가드 */
export function armConfirmGuard(btn, ms = 220) {
  if (!btn) return;
  btn.dataset.guardUntil = String(performance.now() + ms);
  btn.classList.add('confirm-arming');
  const prevDis = btn.disabled;
  if (!prevDis) btn.disabled = true;
  setTimeout(() => {
    btn.classList.remove('confirm-arming');
    if (!prevDis && btn.isConnected) btn.disabled = false;
  }, ms);
}
export async function spinReels(wrap, reels, onStop, lv = 0) {
  wrap.innerHTML = ''; wrap.classList.remove('tense'); const url = (id) => `url('${art(cardDef(id).img)}')`;
  const reduced = !!meta.settings?.lowSpec || !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
  const nodes = reels.map((r, k) => { const n = el('div', 'reel spin slot-reel'); const s = el('div', 'strip'); for (let j = 0; j < 6; j++) { const c = el('i'); c.style.backgroundImage = url(GW[(j + k * 2) % 5]); s.appendChild(c); } s.lastChild.style.backgroundImage = s.firstChild.style.backgroundImage; n.appendChild(s); wrap.appendChild(n); n._a = reduced ? null : s.animate([{ transform: 'translateY(-83.333%)' }, { transform: 'translateY(0)' }], { duration: 420 / spd(), iterations: Infinity }); return n; });
  let ticks = 0, beat = 0; const dlgHost = wrap.closest?.('dialog'); const dead = () => !wrap.isConnected || !nodes[0]?.isConnected || (dlgHost && !dlgHost.open);
  const iv = setInterval(() => { if (dead()) { clearInterval(iv); return; } const left = nodes.filter((n) => n.classList.contains('spin')).length; if (left) audio.reel([560, 700, 900, 1200][left] || 700); ticks++; }, 84 / Math.min(2, spd()));
  try {
    for (let k = 0; k < reels.length; k++) {
      if (dead()) return;
      const n = nodes[k], r = reels[k]; const last = k === reels.length - 1, tense = k > 0 && (last || lv > 1) && reels.slice(0, k).every((x) => x.hit); /* 몽땅 걸었으면 둘째 릴부터 뜸을 들인다 */ const strip = n.firstChild;
      await sleep(reduced ? 180 : (k === 0 ? 900 : 560) + lv * 130);
      if (dead()) return;
      if (tense && !reduced) { // 뜸: 불이 꺼지고 마지막 릴만 남아 점점 느려진다
        wrap.classList.add('tense'); n.classList.add('last'); if (last) clearInterval(iv); audio.holdDuck(0.22); audio.heartbeat(118); if (k === 2) granny('lottoTense', 'shock', 3000, {}, 3);
        for (const [rate, ms] of !last ? [[0.6, 300], [0.3, 420]] : lv > 1 ? [[0.6, 460], [0.34, 520], [0.18, 640], [0.1, 760]] : [[0.6, 420], [0.34, 460], [0.18, 560]]) {
          if (dead()) return;
          n._a?.updatePlaybackRate(rate); audio.heartbeat(118 + (0.6 - rate) * 130); beat = setInterval(() => { if (!dead()) audio.reel(420 + rate * 500); }, 90 / rate / 2.4); await sleep(ms); clearInterval(beat); beat = 0;
        }
      }
      if (dead()) return;
      // 마지막 한 칸: 다른 광이 걸친 채 올라가고 진짜 패가 내려온다 (Grok R26 TOP 1: 정지 직전 1회 황동 펄스 + 확정 스냅-락)
      n._a?.cancel(); strip.className = 'strip two'; const other = GW.filter((id) => id !== r.card.id); strip.innerHTML = ''; const a = el('i'), b = el('i'); a.style.backgroundImage = `url('${cardImg(r.card)}')`; b.style.backgroundImage = url(pick(other)); strip.append(a, b);
      if (reduced) { strip.style.transform = 'translateY(0)'; }
      else if (tense) { n.classList.add('brass-pulse'); haptic(6, 0); strip.animate([{ transform: 'translateY(-50%)' }, { transform: 'translateY(-27%)' }], { duration: 620 / spd(), easing: 'cubic-bezier(.1,.6,.3,1)', fill: 'forwards' }); await sleep(620); if (dead()) return; audio.heartbeat(0); await sleep(430); if (dead()) return; strip.animate([{ transform: 'translateY(-27%)' }, { transform: 'translateY(0)' }], { duration: 130 / spd(), easing: 'cubic-bezier(.6,0,.9,.5)', fill: 'forwards' }); await sleep(130); if (dead()) return; audio.holdDuck(1); if (lv > 1 && !last) audio.heartbeat(100); }
      else { n.classList.add('brass-pulse'); strip.animate([{ transform: 'translateY(-50%)' }, { transform: 'translateY(3%)', offset: 0.75 }, { transform: 'translateY(0)' }], { duration: 230 / spd(), easing: 'ease-out', fill: 'forwards' }); await sleep(230); if (dead()) return; }
      n.classList.remove('spin', 'last'); n.classList.remove('slot-reel', 'brass-pulse'); n.innerHTML = ''; n.style.backgroundImage = `url('${cardImg(r.card)}')`; n.classList.add(r.hit ? 'hit' : 'miss');
      if (reduced) { n.classList.add('brass-pulse'); setTimeout(() => n.classList.remove('brass-pulse'), 180); }
      else { n.classList.add('snap-lock'); setTimeout(() => n.classList.remove('snap-lock'), 140); }
      if (r.hit) n.appendChild(el('span', 'rname', (GW_NAME[r.card.id] || r.card.name).replace('\n', ' '))); wrap.classList.remove('tense');
      audio.reelStop(r.hit); haptic(reduced ? (r.hit ? 8 : 0) : (last && tense && !r.hit ? [24, 18, 36] : r.hit ? 12 : 6), last && tense && !r.hit ? 1 : 0);
      if (r.hit) { audio.tack?.(6); if (!reduced && k > 0) audio.gong?.(0.25); }
      if (!reduced) shake((r.hit && k > 0) || (last && tense && !r.hit)); if (last && tense && !r.hit) pop('아차! 한 끗 차!!', 640, 290, 'jokbo big'); if (onStop) onStop(n, r, k);
    }
  } finally { clearInterval(iv); clearInterval(beat); for (const n of nodes) { n._a?.cancel(); n.classList.remove('spin', 'last'); n.classList.remove('slot-reel', 'brass-pulse'); } wrap.classList.remove('tense'); audio.heartbeat(0); audio.holdDuck(1); }
}

// ── 판 종료 요약 ──
/** 결승에서 남은 백귀를 모두 파산시키는 점수. 피박·광박 두 배는 치지 않아 이만큼이면 틀림없다 */
export const finishScore = () => (game.killScore && game.pan && game.pan.phase !== 'ended' ? game.killScore() : 0) || Math.ceil(Math.max(0, ...game.alive.map((g) => g.nyang)) / Math.max(1, game.rate));
export const purseSum = () => game.alive.reduce((a, g) => a + g.nyang, 0);
/** 마지막 고 뒤에 점수를 올렸는가 (올리고도 백귀에게 진 까닭을 적을 때 쓴다) */
export function raised() { const p = game.pan; if (!p || !(p.go > 0) || p.lastGoScore == null) return false; const sc = game.score(); return (sc.own ?? sc.jokbo) > p.lastGoScore; }
/** 마지막 연장에서 실타래로 되살아나 같은 연장을 다시 치는가. 같은 번호의 연장 소식이 한 번 더 오면 켜진다 */
let replay = 0; export const setReplay = (n) => { replay = n; }; export const replaying = () => replay > 0 && replay === game.overtime;
export const lastOvertime = () => game.overtime > 0 && game.overtime >= (game.overtimeMax ?? CFG.overtimeMax ?? Infinity);
const overBook = (sc) => `장부 끝(${fmt(sc.total)})에서 멈춤`;
/** 접어 둔 셈: 점수 × 배수 한 줄 */
const howShort = (sc) => { const f = sc.final || 0, more = [f ? `${f < 0 ? '-' : '+'} <b>${fmt(Math.abs(f))}점</b>` : '', sc.capped ? overBook(sc) : ''].filter(Boolean).join(' · '); return `<b>${fmt(sc.base)}점</b> × <b>${fmt(sc.mult)}배</b>${more ? '<br>' + more : ''}`; };
/** 영영 비운 자리: 원귀가 돌아올 수 있는 수는 라운드마다 줄어드니, 이만큼은 다시 차지 않는다. 아직 올 보스는 뺀다 */
export const goneN = (alive, round) => (game.fullSeats || game.loop ? 0 : Math.max(0, game.ghosts.length - alive - game.ghosts.filter((g) => g.bossId && g.bossRound > round && g.state !== 'alive').length));
/** 넘친 점수의 쓸모 */
const spillShort = (x) => {
  if (!x) return '';
  const extra = Number(!!x.edition) + Number(!!x.merit);
  if (x.reroll) return `굿당 무료 리롤 <b>${x.reroll}회</b>` + (extra ? ' 외 ' + extra + '종' : '');
  return x.edition ? `굿당 변형 기운 <b>+${x.edition}</b>` : x.merit ? `초과 보상 · 공덕 <b>+${fmt(x.merit)}</b>` : '';
};
const spillText = (x) => (x ? [x.reroll ? `굿당 무료 리롤 <b>${x.reroll}회</b>` : '', x.edition ? `변형 기운 <b>+${x.edition}</b>` : '', x.merit ? `공덕 <b>+${fmt(x.merit)}</b>` : ''].filter(Boolean).join(' · ') : '');
/** 판 끝 창의 셈을 펴고 접는다 */
export const toggleSum = () => { const b = $('#panend-body'); if (!b.querySelector('.xt')) return false; b.classList.toggle('folded'); $('#ov-panend').classList.toggle('show-bak', !b.classList.contains('folded') && !!$('.pe-row.hero.gold.on', b)); audio.ui(); return true; };
$('#panend-body').addEventListener('click', () => toggleSum());
/** 이번에 재생하는 동안 드나든 냥. run() 이 이벤트에서 모아 넘긴다 */
let flow = { pan: null, had: 0, rows: [] }; export function setFlow(f) { flow = f; }
/** 최종 점수가 어떻게 나왔나. 윗줄 "피 31 + 띠 3", 아랫줄 "가위 ×4 → 옥새 ×2". 많으면 큰 것 셋만 차례대로 적고 나머지는 "그 밖에"로 묶는다. cutP·cutM 만큼 더 접는다 */
export function howScored(sc, cutP = 0, cutM = 0) {
  const st = (sc && sc.steps) || [], P = st.filter((s) => s.kind === 'pts'), M = st.filter((s) => s.kind === 'x' || s.kind === 'plus'), E = st.filter((s) => s.kind === 'final'); if (!P.length && !E.length) return null;
  const plus = (n) => (n < 0 ? '-' : '+') + fmt(Math.abs(n)), sum = (l) => l.reduce((a, s) => a + s.v, 0), r2 = (n) => Math.round(n * 100) / 100;
  const top = (l, cut, w) => { const n = Math.max(0, Math.min(l.length > 4 ? 3 : l.length, l.length - cut)); return new Set(l.map((s, k) => [s, w(s, k)]).sort((a, b) => b[1] - a[1]).slice(0, n).map((x) => x[0])); };
  const kp = top(P, cutP, (s) => Math.abs(s.v)), lowP = P.filter((s) => !kp.has(s));
  const pts = [...P.filter((s) => kp.has(s)).map((s) => `${s.label.replace(/\d{4,}/g, (x) => fmt(+x))} <b>${fmt(s.v)}</b>`), lowP.length ? `그 밖에 <b>${fmt(r2(sum(lowP)))}</b>` : ''].filter(Boolean).join(' + ') + (P.length > 1 ? ` = <b>${fmt(sc.base)}점</b>` : '');
  // 배: 더하기와 곱하기가 섞이므로 앞뒤 배수의 비로 크기를 견준다. 나머지의 곱은 고른 셋이 모두 곱하기일 때만 말이 된다
  const gain = (s, k) => Math.abs(Math.log(Math.max(0.01, s.mult) / Math.max(0.01, k ? M[k - 1].mult : 1))), km = top(M, cutM, gain), keep = M.filter((s) => km.has(s)), n = M.length - keep.length, rest = keep.every((s) => s.kind === 'x') ? sc.mult / keep.reduce((a, s) => a * s.v, 1) : 0;
  const mul = [...keep.map((s) => `${s.label} <b>${s.kind === 'x' ? `배수 x${fmt(s.v)}` : `배수 +${fmt(s.v)}`}</b>`), n ? `그 밖에 ${n}가지${rest > 0 && keep.length ? ` <b>×${fmt(r2(rest))}</b>` : ''}` : ''].filter(Boolean).join(' → ');
  const tail = E.length ? `마지막에 ${E.length > 1 && cutM ? `부적 ${E.length}장` : E.map((s) => s.label).join(' · ')} <b>${plus(r2(sum(E)))}점</b>` : '';
  return [pts, [mul + (M.length > 1 ? ` = <b>${fmt(sc.mult)}배</b>` : ''), tail, sc.capped ? overBook(sc) : ''].filter(Boolean).join(' · ')];
}
/** 거둔 냥이 왜 그만큼인가. 엔진이 거둔 값과 한 냥까지 맞을 때만 말한다. 가진 것보다 많이 물 백귀는 가진 것만 낸다 */
/** 수금 까닭의 둘째 줄: 갈래가 셋을 넘으면 큰 것 둘만 적고 나머지는 '그 밖에'로 묶는다 */
function whyLine(w, k = w.parts.length > 3 ? 2 : w.parts.length) {
  if (k >= w.parts.length) return w.parts.map((p) => p.t).join(' + ') + w.tail;
  const big = [...w.parts].sort((a, b) => b.v - a.v).slice(0, k), rest = w.parts.filter((p) => !big.includes(p)), sum = (key) => rest.reduce((a, p) => a + p[key], 0);
  return [...w.parts.filter((p) => big.includes(p)).map((p) => p.t), `그 밖에 <b>${sum('n')}명</b> ${fmt(sum('v'))}`].join(' + ') + w.tail;
}
/** 까닭 줄을 틀 안에 담는다: 글자를 줄이고, 그래도 넘치면 더 묶고, 끝내 넘치면 두 줄로 꺾는다 */
function fitWhy(box, why) {
  const max = box.clientWidth;
  $$('.fit', box).forEach((n, i) => {
    const w = why[i]; fitText(n, max, 14);
    if (w.parts) for (let k = Math.min(2, w.parts.length - 1); n.offsetWidth > max && k > 0; k--) { n.innerHTML = whyLine(w, k); fitText(n, max, 14); }
    n.classList.toggle('fold', n.offsetWidth > max);
  });
}
/** 냥 단가. 1냥 아래면 game.rateText 처럼 100점(더 싸면 1만 점 …)을 단위로 적는다 */
const rateUnit = (v) => [1, 100, 1e4, 1e6, 1e8].find((u) => v * u >= 1) || 1e8, perText = (u) => (u === 1 ? '점당' : `${{ 100: '100', 1e4: '1만 ', 1e6: '100만 ', 1e8: '1억 ' }[u]}점에`);
/** 라운드 안내에서도 정산과 같은 단위를 쓴다. 초반 단가를 0냥으로 반올림하지 않는다. */
export function rateLabel(rate) {
  const unit = rateUnit(rate);
  return perText(unit) + ' ' + fmt(rate * unit) + '냥';
}
export function whySum(st, g) {
  try {
    if (st?.supplement>0) {
      const debt=st.debt?' − 차용증 '+fmt(st.debt)+'냥':'';
      return Object.assign([`백귀가 낸 돈 <b>${fmt(st.collected)}냥</b> + 판 보전 <b>${fmt(st.supplement)}냥</b>${debt}`],
        {short:''});
    }
    if (!st || st.gobak || !st.pays.length || !(st.sum > 0)) return null; const T = st.score.total, gong = g._gong ? g._gong() : 1, NS = (REL.SV || {}).냥, nx = NS && g.hasSet?.('냥') && g.pan.hand.length >= NS.hand ? NS.x : 1, gw = g._due ? Math.round(g._due({ total: 1e6, hasGwangPts: true }, { pi: 1e9, gwang: 0 }).pay / (1e4 * g.rate * gong)) / 100 : 2, dead = new Set(st.bankrupt), num = (n) => (Math.round(n * 100) / 100).toLocaleString('ko-KR');
    // 정산 뒤 연장 차수나 무한 회차가 이미 바뀌었다. 새 기록은 스톱 시점의 단가를 쓴다.
    const rates = st.rate>0 ? [st.rate] : g.isFinal && g.overtime>0 ? [g.rate/CFG.overtimeRate,g.rate] : [g.rate];
    for (const rate of rates) {
      const due = (m) => Math.round(T * rate * m * gong), one = due(1), U = rateUnit(rate), shown = Math.round(rate * U * 100) / 100; if (Math.round((T * shown * gong) / U) !== one) continue;
      const full = new Map(); let poor = 0, poorN = 0, ok = true;
      for (const p of st.pays) { const m = (p.pibak ? 2 : 1) * (p.gwangbak ? gw : 1), k = p.pibak && p.gwangbak ? '피박·광박' : p.pibak ? '피박' : p.gwangbak ? '광박' : ''; if (p.paid === due(m)) { const x = full.get(k) || { k, m, n: 0, v: 0 }; x.n++; x.v += p.paid; full.set(k, x); } else if (dead.has(p.i)) { poor += p.paid; poorN++; } else ok = false; }
      const sum = poor + [...full.values()].reduce((a, x) => a + x.v, 0); if (!ok || sum - (st.debt || 0) !== st.sum) continue;
      const head = `<b>${fmt(T)}점</b> × ${perText(U)} <b>${num(shown)}냥</b>${gong / nx > 1.0001 ? ` × 놋쇠 징 <b>${num(gong / nx)}</b>` : ''}${nx > 1 ? ` × 냥 세트 <b>${num(nx)}</b>` : ''}`, l = [...full.values()].sort((a, b) => a.m - b.m), lines = (...x) => Object.assign(x, { short: l.length ? `${gong > 1.0001 ? '' : `<span class="pe-xs">${perText(U)} <em>${num(shown)}냥</em> → </span>`}기본 한 명 <em>${fmt(one)}냥</em>` : '모두 가진 것만 냈다' }); /* short: 접힌 정산표의 한마디. 가진 것만 낸 백귀가 있으면 곱이 맞지 않으므로 사람 수는 적지 않고, 모두 그랬으면 한 명 몫 대신 그렇다고만 적는다 */
      if (l.length === 1 && !l[0].k && !poorN && !st.debt && one * l[0].n === st.sum) return lines(`${head} × <b>${l[0].n}명</b>`);
      if (!l.length && !st.debt) return lines(`${head} = 한 명에 <b>${fmt(one)}냥</b> — <b>${poorN}명</b> 모두 가진 것만 냈다`);
      const parts = l.map((x) => ({ t: `${x.k ? `${x.k} ${x.m}배 ` : '다 낸 '}<b>${x.n}명</b> ${fmt(x.v)}`, n: x.n, v: x.v })); if (poorN) parts.push({ t: `가진 것만 낸 <b>${poorN}명</b> ${fmt(poor)}`, n: poorN, v: poor });
      return lines(`${head} = 기본 한 명에 <b>${fmt(one)}냥</b>`, { parts, tail: st.debt ? ` - 차용증 몫 ${fmt(st.debt)}` : '' });
    }
  } catch (err) { console.error('수금 까닭', err); } return null;
}
/** 셈 줄을 자리에 맞춘다. 글씨를 줄여도 넘치면 하나씩 접는다 */
function fitHow(box, sc) {
  const max = box.clientWidth, n = (sc.steps || []).length; [...box.querySelectorAll('[data-k]')].forEach((f) => { const k = +f.dataset.k, one = f.classList.contains('pe-one'), two = !one && k === 1 && box.parentNode.querySelectorAll('.pe-row').length < 8; /* 창에 자리가 있으면 배수 줄은 두 줄까지 쓴다 */ if (two) f.style.cssText = `white-space:normal;word-break:keep-all;width:${max}px;font-size:13px`; if (one) f.style.display = 'block'; /* 접은 창의 한 줄. 접기 전이라 숨어 있으니 잠깐 펴고 잰다 */ for (let c = 0; c <= n; c = c ? c + 1 : 2) { const h = howScored(sc, k ? 0 : c, k ? c : 0)[k]; if (c && c > n) break; f.innerHTML = one ? h.replace(/(그 밖에 \d+가지) <b>×[^<]*<\/b>/, '$1') : h; if (two) { if (f.offsetHeight <= 37) break; continue; } fitText(f, max, 14); if (f.offsetWidth <= max) break; } if (one) f.style.display = ''; });
}
/** 그 라운드에 처음 고/스톱을 물을 족보 점수 */
export const askFloor = (n) => CFG.stopScore + ((CFG.askMore || [])[Math.min(Math.max(n, 1), CFG.finalRound)] || 0);
/** 모두 파산시키고도 넘친 점수의 상. 자리 수는 엔진이 다섯까지만 친다 */
const overLine = (o, sp) => (spillText(sp) ? `<div class="pe-over xt">넘친 점수의 상 — ${spillText(sp)}</div>` : o ? `<div class="pe-over xt">모두 쓰러뜨릴 점수의 <b>${fmt(10 ** o.digits)}배</b>를 넘겼다 — ${o.merit > 0 ? `공덕 <b>+${fmt(o.merit)}</b>${o.full ? ' (이 밤의 몫을 다 받았다)' : ''}` : '이 밤의 공덕은 이미 다 받았다'}</div>` : '');
/** 가장 크게 난 족보의 패 석 장. 모자라면 귀한 갈래에서 채운다 */
function topCards(sc, cap) {
  const top = (sc.lines || []).filter((l) => l.zone && cap[l.zone] && l.key !== 'go').sort((a, b) => b.pts - a.pts)[0], out = [];
  const add = (l) => { for (const c of l) if (out.length < 3 && c && !out.some((x) => x.id === c.id)) out.push(c); };
  if (top) { const l = cap[top.zone], ids = top.key !== 'gwang' && PLANS[top.key]?.ids; if (ids) add(ids.map((id) => l.find((c) => c.id === id))); add(l); } add([...cap.gwang, ...cap.yeol, ...cap.tti, ...cap.pi]); return out;
}
/** 이름 옆 작은 글이 다 굴러 올라간 수와 부딪히면 덜 급한 토막부터 접는다 */
function fitShort(body, rows) { $$('.pe-row', body).forEach((n, i) => { const t = $('.pe-short', n), b = $('b[data-v]', n), r = rows[i]; if (!t || !r || !n.offsetParent) return; const was = b.textContent, cs = getComputedStyle(n); b.textContent = (r.unit === '냥' ? nyangText(r.v) : fmt(r.v)) + r.unit; const over = () => n.firstElementChild.offsetWidth + b.offsetWidth + 12 > n.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight); for (const x of $$('.pe-xs', t)) if (over()) x.remove(); if (over()) t.remove(); b.textContent = was; }); }
// 첫 수금은 족보, 배수, 박에 따라 실제로 낸 금액을 한 장에서 잇는다.
function showBakDetails(bill,score) {
  const info=firstBak(bill,score);
  if(!info)return;
  const box=el('aside','pe-bak-guide frame');
  box.append(el('strong','bak-title','누가 더 냈을까?'));
  for(const part of info.parts){
    const line=el('div','bak-case');
    const head=el('strong','',part.label);
    head.append(el('b','',part.count+'명'));
    line.append(head,el('div','','나 · '+part.own),el('div','','백귀 · '+part.who));
    if(info.both)line.append(el('small','',part.label+'만 '+part.single+'명 + 둘 다 '+info.both+'명'));
    box.append(line);
  }
  if(info.both)box.append(el('div','bak-both','두 박에 모두 걸린 '+info.both+'명은 수금표에서 한 번만 셉니다.'));
  const c=info.compare;
  if(c) {
    const ex=el('div','bak-compare','한 명이 낸 돈');
    ex.append(el('div','','기본 '+exactCash(c.basic)),el('strong','',c.label+' ×'+c.factor+'  '+exactCash(c.each)));
    box.append(ex);
  }
  $('#ov-panend').append(box);
  $('#ov-panend').classList.add('has-bak');
}

function showFirstBill(body, bill, result, pan) {
  if(!bill || bill.total!==result.sum || result.type!=='stop')return;
  const score=$('.pe-row.hero:not(.gold)',body), earned=$('.pe-row.hero.gold',body);
  if(!score||!earned)return;
  const points=firstPoints(result.score,pan);
  const origin=el('div','pe-origin');
  const labelled=pointText(points);
  const extra=result.score.base-points.own;
  origin.textContent=labelled+(extra?' · 부적 '+(extra>0?'+':'')+extra+'점':'');
  score.after(origin);
  let short=$('.pe-short',earned);
  if(!short){short=el('small','pe-short');earned.firstElementChild.appendChild(short);}
  short.textContent='점당 '+exactCash(bill.rate)+' · '+bill.people+'명';
  const rate=$('.pe-rate.xt',earned);
  if(rate)rate.textContent=short.textContent;
  // 펼친 내역에도 수금표를 그대로 둔다. 압축한 옛 내역을 중복해서 보이지 않는다.
  $('.pe-why',body)?.remove();
  const list=el('div','pe-paid');
  list.setAttribute('aria-label','백귀가 낸 금액'+(bill.cover?'과 판에서 보탠 금액':''));
  const line=(key,factor,total,ratio)=>{
    const row=el('div','payment'),reason=el('span','reason',key);
    if(ratio)reason.append(el('b','pe-times','×'+ratio));
    row.append(reason,el('span','factor',factor),el('strong','subtotal',total));
    list.append(row);
  };
  for(const x of bill.rows){
    const factor=x.each===null?x.count+'명 합계':exactCash(x.each)+' × '+x.count+'명';
    line(x.label,factor,exactCash(x.sum),paidFactor(bill,x));
  }
  if(bill.debt)line('차용증','수금에서 차감','−'+exactCash(bill.debt));
  earned.after(list);
  showBakDetails(bill,result.score);
}
// 새로 소장한 부적은 정산표를 밀지 않는 왼쪽 패에, 가격과 덧효과는 지금 진열분에만 표시한다.
// 지난 굿당의 승리 부적은 이번에 새로 소장한 부적과 마주 보게 한다.
function showFirstCharm(pan) {
  const root=$('#ov-panend');
  $('.pe-first-charm',root)?.remove();
  const entry=firstCharmReceipt(pan);
  if(!entry)return null;
  const {card,uid,edition,fusedFromName,statusTag,asleep,steps,table,actual,without,delta,change,hint}=entry;
  const box=el('aside','frame pe-first-charm');
  box.dataset.charm=card.id;
  box.setAttribute('aria-label','새로 장착한 부적의 첫 판');
  const title=el('div','pf-title');
  const img=el('img');img.alt='';img.src=art(card.img);
  const name=el('div');
  name.append(el('small','',fusedFromName?'지난 굿당에서 합굿':'지난 굿당에서 장착'),el('strong','',card.name));
  title.append(img,name);
  box.append(title);
  if(fusedFromName)box.append(el('div','pf-fuse','합굿 재료 · '+fusedFromName));
  if(statusTag)box.append(el('div','pf-status'+(asleep&&!entry.gone?' asleep':''),statusTag));
  const details=el('div','pf-details');
  if(edition)details.append(el('b','pf-ed',edition));
  details.append(el('span','',card.short));
  box.append(details);
  if(table)box.append(el('div','pf-effect',table));
  if(steps.length)box.append(el('div','pf-steps',steps.join(' → ')));
  if(delta!==null){
    const scores=el('div','pf-scores');
    for(const [label,value] of [['이 부적을 빼면',without],['실제 스톱',actual]]){
      const row=el('div');row.append(el('span','',label),el('b','',value));
      scores.append(row);
    }
    const diff=el('div','pf-change'+(delta===0?' even':delta<0?' down':''));
    diff.append(el('span','','같은 패로 비교'),el('strong','',change));
    scores.append(diff);box.append(scores);
  }
  box.append(el('p','',hint));
  if(delta!==null){
    const calc=el('button','btn btn-dark','계산 과정 보기');
    calc.type='button';calc.setAttribute('aria-label',card.name+' 계산 과정 보기');
    calc.append(el('kbd','','D'));
    calc.onclick=()=>$('#btn-pan-credits').click();
    box.append(calc);
  }
  root.append(box);
  if(meta.settings.flash&&!vfx.calm) img.animate([
    {transform:'translateY(12px) rotate(8deg) scale(.76)',filter:'brightness(1.6)'},
    {transform:'translateY(-3px) rotate(-3deg) scale(1.10)',offset:.68},
    {transform:'none'}
  ],{duration:420/spd(),easing:'ease-out'});
  return delta===null?null:uid;
}

function showPrize(g) {
  const root = $('#ov-panend');
  $('.pe-unlock', root)?.remove();
  const offer = victoryOffer(g);
  if (!offer) return;
  const {card, progress, edition, label, message, missing, balance, unit, index} = offer;
  const box = el('aside', 'frame pe-unlock');
  box.dataset.prize = card.id;
  box.setAttribute('aria-label', '승리 부적 영구 소장');
  box.innerHTML = `<div class="pe-prize-head">승리 부적 <b>${progress}</b></div>
    <div class="pe-prize-art"><img src="${art(card.img)}" alt=""><b>영구 소장</b></div>
    <strong>${card.name}</strong><div class="pe-prize-effect">${card.short}</div>
    <div class="pe-shelf">
      ${index < 0 ? '' : '<span>굿당 ' + (index+1) + '번 · 보유 ' + balance.toLocaleString('ko-KR') + unit + '</span>'}
      ${edition ? '<div class="pe-ed">' + edition.name + ' · ' + edition.desc + '</div>' : ''}
      <b class="${missing ? 'poor' : ''}">${label}</b>
      <span>${message}</span>
      ${missing && !offer.swap ? '<span>다음 굿당에는 다른 물건이 나올 수 있어요</span>' : ''}
    </div>`;
  root.append(box);
  if (meta.settings.flash) box.querySelector('.pe-prize-art img').animate([
    { transform:'translateY(-15px) rotate(-10deg) scale(.74)' },
    { transform:'rotate(3deg) scale(1.08)', offset:.72 },
    { transform:'none' }
  ], { duration:380/spd(), easing:'ease-out' });
}

export async function openPanEnd(e) {
  if (game.over) return;
  const r = e.result, g = game, S = g.pan; let title = '', note = ''; const rows = []; const add = (label, v, unit = '', cls = '') => rows.push({ label, v, unit, cls }), xt = (n = 1) => { for (const x of rows.slice(-n)) x.cls += ' xt'; }; /* xt: 자세히를 펴야 보이는 줄 */ const mini = [], tiny = (t) => mini.push(t); /* 큰 수가 아닌 것은 작은 한 줄로 모은다 */ const gain = (label, v) => add(label, v, '냥', v < 0 ? 'bad' : 'gold plus');
  if (r.type === 'stop') { title = r.gobak ? '고박 — 절반은 건졌다' : r.bankrupt > 0 ? `수금 완료 — ${r.bankrupt}명 파산!` : '수금 완료'; add('최종 점수', r.score.total, '점', 'hero'); rows[0].how = howScored(r.score); const F = flow.pan === S ? flow : null, side = F ? F.rows : []; if (side.length) { add('가지고 있던 냥', F.had, '냥'); xt(); } add('거둔 냥', r.sum, '냥', 'hero gold' + (side.length ? ' plus' : '')); if (F && F.why) Object.assign(rows[rows.length - 1], { why: F.why, short: F.why.short }); for (const x of side) { gain(x.label, x.v); xt(); } if (r.supplement>0 && !F?.why) tiny(`판 보전 <b>+${fmt(r.supplement)}냥</b> 포함`); if (S.go) tiny(`<b>${S.go}고</b>`); if (r.pibakN) tiny(`피박 <b>${r.pibakN}명</b>`); if (r.half > 0) tiny(`반죽음 <b>${r.half}명</b>`); if (S.maxSteal) tiny(`가장 큰 강탈 <b>${fmt(S.maxSteal)}피</b>`); }
  else if (r.type === 'ghostStop' && r.charge) {
    const c=r.charge; title='마지막 고를 부른 백귀가 부담';
    note=`${r.name} 스톱 · <b class="bad">${c.name}</b> 부담${c.busted?' · 판돈 파산':''}`;
    add(c.name+' → '+r.name,c.paid,'냥','bad');
    add('내가 낸 돈',0,'냥','hero gold');
  }
  else if (r.type === 'ghostStop') {
    title=r.dokbak?S.go+'고 뒤 독박':r.pibak?'백귀 승리 · 피박':'백귀가 먼저 스톱';
    const sc=g.score(), own=sc.own??sc.jokbo??0;
    note=(S.go?'내가 '+S.go+'고를 부른 뒤 ':'')+`<span class="bad">${josa(r.name,'이')}</span> ${fmt(r.score)}점으로 먼저 멈춰 이겼다.`;
    note+='<span class="pe-vs">내 족보 <b>'+fmt(own)+'점</b> · '+(r.dokbak?dokWhy(r):r.pibak?'피박 두 배':'스톱을 먼저 하면 승리')+'</span>';
    if(raised())note+='<span class="why xt">내 점수가 올라도 먼저 스톱한 쪽이 이긴다.</span>';
    add('내가 낸 돈',-actualPaid(r),'냥','bad');
    if(r.pay>actualPaid(r)){add('청구액',r.pay,'냥');xt();}
    if(r.dokbak&&g.specials.at(-1)==='sp_curse')note+='<span class="pe-vs">독박에 부정을 타 <b class="bad">저주패</b>가 주머니에 들었다. 굿당에서 태워라</span>';
    if(S.maxSteal){add('가장 큰 강탈',S.maxSteal,'피');xt();}
  }
  else if (r.type === 'lotto') {
    title = '광을 팔았다';
    note = r.soldCards ? '내 광 ' + r.soldCards.length + '장을 팔고 이번 판을 쉬었다' : '이전에 정산한 광팔이 기록';
    gain('광값', Math.floor(r.fee || 0));
    if (!r.soldCards && r.win !== r.stake) gain('이전 정산', (r.win || 0) - (r.stake || 0));
  }
  else if (r.why === 'gobak') { title = '고박'; note = '고를 외치고 점수를 더 올리지 못했다. <span class="bad">수금 없이 판이 깨졌다</span>'; }
  else if (r.why === 'mustGo') { title = '염라의 심판'; note = '고를 다 채우지 못해 수금이 막혔다'; }
  else { title = '나가리'; const own = g.score().own, need = askFloor(g.round); note = own < need ? `아무도 나지 못했다. 내 점수 <b class="bad">${fmt(own)}/${need}점</b>` : '아무도 나지 못했다'; if (r.gaepyeong) add('개평', r.gaepyeong, '냥', 'gold'); }
  if (r.type === 'stop' && !g.isFinal && !g.alive.some((x) => x.bossRound !== CFG.finalRound)) { title = `전멸! ${r.bankrupt > 0 ? `${r.bankrupt}명 파산` : '한 명도 없다'}`; note = `<b class="pe-wipe">${g.fullSeats ? '다음 판에도 백귀 99명' : g.round < CFG.sweepSkip ? '결승까지 버티면 제패' : '다음 판이 결승, 염라를 꺾으면 제패'}</b> · 상으로 <b>전설 부적</b> 하나`; }
  if (r.type === 'stop' && !g.isFinal) {
    const row = rows.find(x => x.label === '거둔 냥');
    if (row) row.label += '<small class="pe-rate xt">점당 ' + trialNumber(g.rate) + '냥</small>';
  }
  if (r.type === 'stop' && r.auto && !r.gobak && !note) { const w = rows.find((x) => x.label.startsWith('거둔 냥')); if (w) w.label += `<small class="pe-rate">${autoWhy()}<br>저절로 스톱</small>`; }
  const quote=missedStop(S);
  if(quote) add(quote.go+'고 직전 스톱 시 수금',quote.sum,'냥','lost');
  if (r.pool?.busted) tiny(`판돈 파산 <b>${fmt(r.pool.busted)}명</b>`);
  if(!g.hunt || g.isFinal)tiny(`이번 판 생존 백귀 <b>${g.aliveCount}명</b>`);
  add('가진 냥', g.nyang, '냥', 'gold');
  const leaving=g.leavePreview(),afterPig=g.nyang+leaving.piggy;
  const lack0 = r.type === 'stop' && !g.isFinal && (leaving.short||leaving.help); if (lack0 && !leaving.help) title = title.replace('수금 완료', '모자란 수금'); // 다음 자릿세를 못 내는 판에는 완납 도장을 찍지 않는다
  $('#panend-wager').innerHTML = $('#table-wager').innerHTML;
  const heading=$('#panend-title'); heading.textContent=title;
  showPrize(g);
  const firstUid=showFirstCharm(S);
  const recapLine = buildPanRecap(S, r, g, typeof window !== 'undefined' && window.innerWidth < 760);
  const recapHtml = recapLine ? `<div id="panend-recap" class="pe-recap">복기 · ${recapLine}</div>` : '';
  const body = $('#panend-body'); body.classList.toggle('dense', rows.length > 8); body.classList.remove('tight', 'folded', 'compact-bill'); body.innerHTML = (r.type === 'stop' && r.sum > 0 && !r.gobak && !lack0 ? '<i class="pe-stamp">완납</i>' : '') + (note ? `<p>${note}</p>` : '') + rows.map((x) => `<div class="pe-row ${x.cls}"><span>${x.label}${x.how || x.short ? `<small class="pe-short">${x.how ? howShort(r.score) : x.short}</small>` : ''}</span><b data-v="${x.v}">0</b></div>${x.how ? `<div class="pe-how${x.how[1] ? '' : ' xt'}">${x.how.map((h, k) => (h ? `<span class="fit xt" data-k="${k}">${h}</span>${k ? `<span class="fit pe-one" data-k="1">${h}</span>` : ''}` : '')).join('')}</div>` : ''}${x.why ? `<div class="pe-why xt">${x.why.map((h) => `<span class="fit">${h.parts ? whyLine(h) : h}</span>`).join('')}</div>` : ''}`).join('') + recapHtml + `<span class="pe-tip"><kbd>탭</kbd></span><div class="pe-mini xt">${mini.map((t) => `<span>${t}</span>`).join('')}</div>` + overLine(r.over, r.spill);
  $('.pe-bak-guide',$('#ov-panend'))?.remove();
  $('#ov-panend').classList.remove('has-bak', 'show-bak');
  if(flow.pan===S && flow.first)showFirstBill(body,flow.first,r,S);
  if (r.type==='stop' && r.supplement>0) {
    const summary=el('div','pe-cover');
    summary.textContent='백귀 '+fmt(r.collected)+'냥 + 판 보전 '+fmt(r.supplement)+'냥'+(r.debt?' − 차용증 '+fmt(r.debt)+'냥':'');
    $('.pe-row.hero.gold',body)?.after(summary);
  }
  if (r.pool?.n) {
    const payers = el('div','pe-table');
    payers.innerHTML = `다른 백귀 ${fmt(r.pool.n)}명이 낸 돈 <b>${fmt(r.pool.paid)}냥</b>${r.charge?' (고박 포함)':''}`;
    body.appendChild(payers);
  }
  if(r.bokAward) {
    const a=r.bokAward,line=el('div','pe-bok');
    line.innerHTML=`<i class="ic ic-pouch"></i> ${g._gd.bokX ? '바리공주 복전 ×2' : '굿당 복전'} <b>+${a.total}</b>　기본 ${a.base}${a.bonus?' + 승리 '+a.bonus:''}　·　보유 ${fmt(g.bok)}복전`;
    body.appendChild(line);
  }
  // 다음 목표: 자릿세까지 얼마나 남았나, 다음 자리에 누가 앉나
  const goal = $('#panend-goal'); const final = g.isFinal, rent = final ? 0 : g.rentFor(g.nextRound), short = Math.max(0, rent - afterPig), nb = !final && g.bossAt ? g.bossAt(g.nextRound) : null, nbG = nb && g.ghosts.find((x) => x.bossId === nb.id), nbDead = !g.hunt && !!nbG && nbG.state !== 'alive', help = short > 0 && !!leaving.help;
  goal.innerHTML = final && g.finalGoal ? '<div class="pe-goal-t">' + (lastOvertime() ? '마지막 연장' : '연장 ' + g.overtime + '차') + ' · 백귀 99명 · 남은 목표 <b>' + trialNumber(g.finalGoal.left) + '냥</b></div><div class="pe-goal-s">10판 누적 수금 ' + trialNumber(g.finalGoal.cash) + ' / ' + trialNumber(g.finalGoal.target) + '냥 · 전원 파산도 승리</div>' : final ? `<div class="pe-goal-t">${replaying() ? `되살아났으니 <b class="bad">마지막 연장</b>을 다시 친다. 이번에도 못 끝내면 진다. 남은 백귀 <b>${g.aliveCount}명</b>` : lastOvertime() ? `<b class="bad">마지막 연장.</b> 이번에도 못 끝내면 진다. 남은 백귀 <b>${g.aliveCount}명</b>` : `${g.overtime > 0 ? `다음은 <b>연장 ${g.overtime}차</b>. ` : '결승이다. '}남은 백귀 <b>${g.aliveCount}명</b>을 모두 파산시켜야 끝난다`}</div><div class="pe-goal-s">남은 판돈 <b>${fmt(purseSum())}냥</b> · 점당 <b>${fmt(g.rate)}냥</b> · <b>${fmt(finishScore())}점</b>이면 모두 파산</div>`
    : `<div class="pe-goal-t">다음 ${g.nextRound >= CFG.finalRound ? '결승' : g.hunt ? (g.nextRound === 4 ? '중간 보스' : '판') : g.nextRound + '라운드'} 자릿세 <b>${fmt(rent)}냥</b></div><div class="pe-gauge"><i></i></div><div class="pe-goal-s ${short && !help ? 'bad' : ''}">${leaving.piggy?`미구매 복돼지 +${fmt(leaving.piggy)}냥 · `:''}${help ? `할머니가 <b>${fmt(short)}냥</b>을 한 번 대 준다` : short ? `<b>${fmt(short)}냥</b> 부족` : `${leaving.piggy?'':'점당 '+fmt(g.rateAt(g.nextRound))+'냥 · '}내고 나면 <b>${fmt(afterPig - rent)}냥</b>이 남는다`}</div>`
      + (nb ? `<div class="pe-boss"><img src="${art(nb.portrait, 'assets/icons/i03.png')}" alt=""><span>${nbDead ? `<b>${nb.name}</b> — 네가 쓰러뜨렸지만 다시 온다` : `<b>${nb.name}</b>${josa(nb.name, '이').slice(nb.name.length)} 기다린다`}<small class="xt">${nb.ruleName} — ${nb.ruleDesc}</small></span></div>` : '');
  const best3 = r.type === 'stop' ? topCards(r.score, S.cap) : []; if (best3.length) { let box = $('.pe-boss', goal); if (!box) { box = el('div', 'pe-boss only'); goal.appendChild(box); } const f = el('div', 'pe-fan'); f.innerHTML = best3.map((x) => `<i style="background-image:url('${cardImg(x)}')"></i>`).join(''); box.appendChild(f); }
  if (g.fullSeats && final && !g.finalGoal) {
    goal.innerHTML = `<div class="pe-goal-t">백귀 <b>${g.aliveCount}명</b> 생존 · 염라전 연장 ${g.overtime}차</div><div class="pe-goal-s">${lastOvertime()?'마지막 기회 · ':''}99명이 돌아온다. 한 판에 전원 파산하면 제패</div>`;
  } else if (g.gate) {
    const gate = g.gate;
    goal.insertAdjacentHTML('afterbegin', `<div class="pe-cut">누적 수금 <b>${gate.total.toLocaleString('ko-KR')}냥</b> · ${gate.left ? gate.title + '까지 ' + gate.left.toLocaleString('ko-KR') + '냥' : gate.title + ' 등장'}</div>`);
  }
  const ask1 = askFloor(g.nextRound); if (!final && ask1 > askFloor(g.round)) $('.pe-goal-t', goal).insertAdjacentHTML('beforeend', ` · 스톱은 <b class="bad">${ask1}점부터</b>`);
  const swept = g.nextRound >= CFG.finalRound && !g.alive.some((x) => x.bossRound !== CFG.finalRound); /* 결승 전에 다 쓸었으면 원귀는 오지 않는다 */ const back = g.fullSeats || final || swept ? 0 : ((CFG.revFloor || [])[g.nextRound] || 0) - g.aliveCount; if (back > 0) goal.insertAdjacentHTML('beforeend', `<div class="pe-goal-s bad xt">다음 라운드에 백귀 <b>${fmt(back)}명</b>이 빚을 내서 돌아온다${goneN(g.aliveCount + back, g.nextRound) > 0 ? ` · 영영 비운 자리 <b class="pe-gone">${goneN(g.aliveCount + back, g.nextRound)}</b>` : ''}</div>`);
  const out = flow.pan === S ? flow.cut || 0 : 0;
  if (g.hunt && !final) {
    // 스톱 때 돈을 낸 수, 정원 정리 후의 생존 수, 다음 판을 여는 수는 서로 다르다.
    const alive=g.aliveCount, all=g.ghosts.length;
    const cut=out?'정원 밖 <b>'+fmt(out)+'명</b> · ':'';
    const seats=alive===all?'백귀 전원 생존':'생존 백귀 <b>'+fmt(alive)+'명</b> + 복귀 <b>'+fmt(all-alive)+'명</b>';
    const counts=flow.pan===S && r.type==='stop' && firstSeats(flow.first,all,alive,r.bankrupt,out);
    let note=cut+seats+' → 다음 판 백귀 <b>'+fmt(all)+'명</b>';
    if(counts && counts.returning){
      const drop=(counts.busted?' − 파산 '+counts.busted+'명':'')+(counts.cut?' − 정원 밖 '+counts.cut+'명':'');
      note='수금 '+counts.paid+'명'+drop+' = 백귀 <b>'+counts.alive+'명</b> (나 포함 '+(counts.alive+1)+'명)<br>'+
        (counts.before?'수금 전 탈락 '+counts.before+'명까지 ':'')+'총 <b>'+counts.returning+'명</b> 복귀 → 다음 판 백귀 <b>'+counts.total+'명</b>';
    }
    goal.insertAdjacentHTML('afterbegin','<div class="pe-cut" id="pe-return">'+note+'</div>');
  } else if (g.fullSeats && !final) {
    const returning = g.ghosts.length - g.aliveCount;
    goal.insertAdjacentHTML('afterbegin', '<div class="pe-cut" id="pe-return">다음 판 백귀 <b>99명</b>' + (returning ? ' · 탈락한 <b>' + returning + '명</b> 전원 복귀' : ' 전원 참가') + '</div>');
  } else if (!g.fullSeats && !final && out > 0) ($('.pe-goal-t', goal)).insertAdjacentHTML('beforebegin', `<div class="pe-cut${meta.stats.runs ? ' xt' : ''}">다음 자리는 <b>${g.aliveCount + 1}개</b>. 가난한 백귀 <b>${fmt(out)}명</b>이 밀려났다</div>`); /* 내 자리까지 센 수: 위 정보 줄의 생존과 같다 */
  const review=$('#btn-pan-review'), last=g.recentHands?.at(-1);
  const hasGo=quote&&last?.hand===g.handNo&&last.round===g.round&&last.type===r.type&&
    last.turns?.some(t=>t.go===quote.go&&t.declined===quote.sum);
  const won=r.type==='stop' && S.go && last?.hand===g.handNo && last.type==='stop' && last.amount===r.sum && last.go===S.go && goComparison(last);
  review.hidden=!(hasGo||won);
  $('span',review).textContent=won?won.go+'고 비교':hasGo?quote.go+'고 복기':'고 복기';
  review.onclick=won?()=>openJournal({returnTo:{index:0,compare:true}}):hasGo?()=>openJournal({returnTo:{index:0,go:quote.go}}):null;
  const credits=$('#btn-pan-credits');
  credits.hidden=!(r.type==='stop'&&r.credits?.length);
  $('kbd',review).textContent=credits.hidden?'D':'R';
  credits.onclick=credits.hidden?null:()=>openCredits(r.credits,r.score,'이번 스톱',firstUid);
  terms($('#panend-title'), ...$$('p, .pe-row span, .pe-mini, .pe-paid .reason', body)); $('#ov-panend').hidden = false; for (const h of $$('.pe-how', body)) fitHow(h, r.score); { const w = $('.pe-why', body), x = rows.find((q) => q.why); if (w && x) fitWhy(w, x.why); } if ($('.panend-panel').offsetHeight > 668) body.classList.add('dense', 'tight', 'compact-bill'); for (const q of ['.pe-why', '.pe-mini', '.pe-how']) if ($('.panend-panel').offsetHeight > 668) $(q, body)?.remove(); body.classList.add('folded');
  if($('.pe-paid',body) && $('.panend-panel').offsetHeight>666)body.classList.add('compact-bill');
  fitShort(body, rows); /* 정보 줄 아래에 다 들어가게. 그래도 넘치면 까닭 줄을 뺀다 */ bgmBattle();
  const P = pacer(); const ok = $('#btn-panend-ok'); ok.classList.remove('ok-ready'); let done = false; const wait = new Promise((res) => { ok.onclick = () => { ok.onclick = null; done = true; audio.ui(); haptic(10); if (P.fast === 1) hurryUp(); res(); }; if (QA && !window.__HOLD__) setTimeout(() => { if (!done) { done = true; res(); } }, 200); else if (window.__REPLAYING__) setTimeout(() => { if (!done && window.__REPLAYING__) ok.click(); }, Math.max(140, Math.round(620 / spd()))); });
  (async () => { // 숫자가 한 줄씩 굴러 올라간다. 재촉하면 바로 끝난다
    await P.wait(200); let k = 0, tick = 0;
    const nodes=$$('.pe-row',body), notes=nodes.reduce((sum,row)=>sum+(!row.offsetParent?0:Math.abs(+$('b[data-v]',row)?.dataset.v)>=100?5:2),0);
    // 정산에 보이는 모든 줄을 하나의 음계로 센다. 숨은 줄은 소리를 내지 않는다.
    for (const n of nodes) { if (done || !rows[k]) return; const b = $('b[data-v]', n), v = +b.dataset.v, u = rows[k].unit; n.classList.add('on'); if (!n.offsetParent) { roll(b, 0, v, 1, u); k++; continue; } /* 접힌 줄은 기다리지 않는다 */ const ms = Math.abs(v) >= 100 ? 340 : 140; roll(b, 0, v, ms / P.fast, u); for (let j = 0; j < (ms > 200 ? 5 : 2); j++) {
        const pitch=Math.round(tick++*Math.min(1,16/Math.max(1,notes-1)));
        setTimeout(() => { if (!done) audio.countUp?.(pitch); }, (j * 60) / spd() / P.fast);
      } await P.wait(ms + 60); kick(n, 'land'); k++; if (n.classList.contains('gold') && n.classList.contains('hero') && !done) { if (!body.classList.contains('folded')) $('#ov-panend').classList.add('show-bak'); const st = $('.pe-stamp', body); if (st) { st.classList.add('on'); audio.seal?.(); } for (const x of [330, 950]) vfx.burst(x, 230, 12, 'coin', 24); } }
    const bar = $('.pe-gauge i', goal); goal.classList.add('on'); if (bar) { bar.style.width = Math.min(100, (afterPig / Math.max(1, rent)) * 100) + '%'; await P.wait(420); if (!done) { const quiet = !!(meta.settings.lowSpec || isReducedMotion()); if (short&&!help) { audio.deny?.(); haptic(14, 1); } else { audio.seal?.(); haptic(quiet ? 10 : [10, 24, 16], 1); if (!quiet) { $('.pe-gauge', goal)?.classList.add('gauge-done'); kick(ok, 'ok-ready'); } } } }
    const best = r.type === 'stop' && (g.stats.tookScore ?? g.stats.bestScore) === r.score.total && r.score.total > (meta.stats.bestTook ?? meta.stats.bestScore ?? 0); if (best && !done) { $('#panend-title').insertAdjacentHTML('beforeend', '<em>내 최고 점수!</em>'); audio.rankUp?.(); }
    P.end();
  })();
  await wait; P.end(); goal.classList.remove('on'); $('#ov-panend').hidden = true;
  const once = JSON.stringify(meta.grannySaid || {}); openShop(); greetPast(once);
}
/** 이 밤 첫 굿당: 할머니가 지난 판을 떠올린다. 맡아 둔 부적·단지·처음 보는 물건 이야기가 먼저다 */
function greetPast(once) {
  if (!game || !game.shop || game.over || game.round !== 1 || game.loop || game.shop.jar || once !== JSON.stringify(meta.grannySaid || {}) || game.shop.items.some((it) => it.heirloom && !it.sold) || (game.fusions?.() || []).length) return;
  const p = pastLine('shop'); if (p) shopSay(p.text, p.face);
}

// ── 염라 강림: 결승 전에 다 쓸어버리면 끝나는 대신 염라가 그 자리에 앉는다 ──
mount('#scr-battle', `<div id="ov-yeomra" class="overlay" hidden><h2>백귀 전멸!</h2><i></i><p><span class="fit">네가 다 잡아먹었구나. 그럼 내가 앉으마.</span></p></div>`);
export async function yeomraFalls(gift = null) {
  hideOverlays(); hushGranny(); $('#toast').hidden = true; const ov = $('#ov-yeomra'); ov.className = 'overlay all'; ov.hidden = false; audio.jackpot(); vfx.burst(640, 330, 26, 'coin', 24); await sleep(480);
  ov.className = 'overlay dark'; vfx.clear(); vfx.setEmbers(0); audio.bgm(null); audio.heartbeat(0); audio.whoosh(); await sleep(420); // 등불이 꺼진다
  ov.className = 'overlay dark fall'; await sleep(260); audio.boom(); audio.gong(0); shake(true); flash(true); vfx.ring?.(640, 400, 900, 'red'); pyre(250, 780, 150, { taper: 0.25, dur: 1500 });
  const say = $('p .fit', ov); say.textContent = '네가 다 잡아먹었구나. 그럼 내가 앉으마.'; ov.className = 'overlay dark fall say'; audio.bgm('boss'); await sleep(1350); if (gift && gift.length) { say.textContent = '배짱값이다. 전설 부적 하나를 골라 가져라.'; kick(say, 'slam'); audio.gong(1); await sleep(1500); } ov.className = 'overlay dark fall say gone'; await sleep(200); ov.hidden = true; vfx.flames.length = 0; vfx.setEmbers(0.05);
}
