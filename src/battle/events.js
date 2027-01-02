import { groupTitle } from '../data/relics.js?v=r351';
import { trialNumber } from '../trials.js?v=r351';
import { noteTable } from '../chronicle.js?v=r351';
import { firstBill } from '../firstReceipt.js?v=r351';
import { stealReview, piReceipt } from '../stealReview.js?v=r351';
import { recordTalk } from '../people.js?v=r351';
// 엔진 이벤트를 받아 차례로 연출하고, 패 내기와 라운드 진행을 맡는다
import { $, $$, el, fmt, stage, art, meta, saveMeta, saveRun, vfx, audio, game, busy, setBusy, spd, setSpeedBoost, applySettings, sleep, lrect, shake, flash, hitstop, toast, show, QA, isMobile, isReducedMotion } from '../core.js?v=r351';
import { granny, nextTurn, spokeAt, hushGranny, josa, grannyOnce, pastLine, remember, sayText } from '../granny.js?v=r351';
import { pickGrannyDual, shouldShowGrannyDual } from '../grannyDual.js?v=r351';
import { makeCard, gEls, pendingOut, setPendingOut, buildGhostGrid, STAMP, stampGhost, updateGhosts, view, floorSlots, resetFloor, slotPos, syncFloor, layoutHand, syncHand, hoverCard, renderCaps, renderScore, renderHud, renderBattle } from './view.js?v=r351';
import * as V from './view.js?v=r351';
import { askFloor, whySum, rateLabel, banner, hideOverlays, openChoice, openGoStop, prepGoStop, countCascade, openPanEnd, yeomraFalls, revenantsRise, sweepGift, autoWhy, gateFlips, setFlow, finishScore, raised, lastOvertime, setReplay, replaying, fight, pop, roll, kick, still, dokWhy, warmScroll, fitText, showOracle, haptic } from './overlays.js?v=r351';
import { openResult } from '../ui/result.js?v=r351';
import { chooseBojagi, chooseBomb } from '../ui/bomb.js?v=r351';
import { maybeTut, tutOn, teachChain, tutForceAllow, pulseTutHole, checkSituationalTut } from '../ui/tutorial.js?v=r351';
import { calcScore, CFG } from '../engine.js?v=r351';
import { MONTH_NAMES } from '../data/cards.js?v=r351';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r351';
import * as TL from '../talismans.js?v=r351';
import { bonusFx, newTally, pilePt, landAt } from './bonusfx.js?v=r351';
import { chainFx, foldLinks, markLinks, linkFloor, linkSeats, piOf } from './chain.js?v=r351';
import { practiceBack } from './practice.js?v=r351';
import { goShadow, goRelease, gutChain, gutEnd, gutDeal, foldGo, ghostGo, ghostWin, bakSlam, bakLoot, tierOf, impact, spread, goBeat, swell, drain, bonusBeat, hold as pressHold } from './gut.js?v=r351';
import { BONUS_BY_ID, isSplitBonus } from '../data/bonus.js?v=r351';
import { bonusCard } from '../ui/bonuscard.js?v=r351';
import { lendCard, lendLeave, lendDone } from '../ui/lend.js?v=r351';
import { syncYeomraP2, playYeomraP2Enter, playYeomraSal, playYeomraSalBlocked, playHalmaeRescue, playCounterSalStrike, playYeomraShatter } from './yeomraDuel.js?v=r351';
import { syncYeomraEnemyTray, playYeomraPlay } from './yeomraCards.js?v=r351';
import { syncTrueYeomra, playTrueYeomraIntro, playTrueYeomraEnter, playTrueYeomraCombo, playTrueYeomraHit, playTrueYeomraRealm, playTrueYeomraFinale, pulseTrueBossHit, registerTrueCallbacks } from './trueYeomra.js?v=r351';

// ───────────────────────── 도우미 ─────────────────────────
/** 한 차례를 재생하는 동안의 기억. at: 마지막으로 패가 떨어진 자리, sc: 화면에 보이는 점수, stolen: 화면에 보이는 뜯은 피 */
const S = { src: new Map(), at: { x: 640, y: 380 }, sc: null, stolen: 0, rank: 0, label: null, warnPan: null, bossPan: null, lastPan: null, rent: null, firstMatchRun: null, firstGwangRun: null, bossPulsePan: null, bossPulseN: 0 };
/** KEI r350 L-4: 쇠귀 빗장 파괴 · 제웅 부적 방어 · 염라 강제 고 충족 등 보스 규칙 파훼 시 통일 배지 표시 */
function markBossRuleBreak(label = '파훼') {
  const rp = $('#round-plate .rp-boss');
  if (rp && !$('.rule-break-badge', rp)) {
    const bd = el('em', 'rule-break-badge', '파훼');
    if (label && label !== '파훼') bd.textContent = label;
    rp.appendChild(bd);
  }
}
/** Muse r292 TOP 5: 보스전 역전·위기 순간 가장자리 칠기 맥동 (판당 최대 2회, 빛 줄이기/저사양 시 비활성) */
function bossTurningPoint(kind) {
  if (!game?.pan) return;
  if (!game.pan._bossTurnAt) {
    try { game.pan._bossTurnAt = { turn: Math.max(1, game.pan.turn || 1), score: game.score().total }; } catch {}
  }
  if (!game.pan._dualSpokenBossTurn) {
    game.pan._dualSpokenBossTurn = true;
    const dual = pickGrannyDual(game.pan, game, { bossTurningPoint: true, narrow: typeof window !== 'undefined' && window.innerWidth < 760 });
    if (dual && shouldShowGrannyDual(dual.id)) sayText(dual.text, kind === 'player' ? 'laugh' : 'shock', 2800, 2, true);
  }
  if (!meta.settings.flash || meta.settings.lowSpec) return;
  if (S.bossPulsePan !== game.pan) { S.bossPulsePan = game.pan; S.bossPulseN = 0; }
  if (S.bossPulseN >= 2) return;
  S.bossPulseN++;
  const scr = $('#scr-battle');
  if (!scr || scr.hidden) return;
  const cls = kind === 'player' ? 'boss-turn-player' : 'boss-turn-boss';
  scr.classList.remove('boss-turn-player', 'boss-turn-boss');
  void scr.offsetWidth;
  scr.classList.add(cls);
  setTimeout(() => scr.classList.remove(cls), 900);
}
export let queued = null;
/** 다음 패를 미리 눌러 두면 남은 연출이 두 배로 빨라진다 */
const durationMs = ms => ms / spd() / (queued != null ? 2 : 1);
const nap = ms => new Promise(r => setTimeout(r, durationMs(ms)));
/** 움직임이 끝나는 때를 시계로 잰다. 화면이 느린 컴퓨터에서도 차례가 늘어지지 않는다 */
const wait = (ms) => new Promise((r) => setTimeout(r, ms / spd()));
const later = (ms, fn) => setTimeout(() => { if (game && !$('#scr-battle').hidden) fn(); }, ms / spd());
const chance = (p) => Math.random() < p;
export function ghostPt(i) { return V.ghostAt(i); }
const taliEl = (uid) => $(`#talisman-bar .tali[data-uid="${uid}"]`);
const piPt = () => { const r = still('#cap-pi'); return { x: r.cx, y: r.cy + 4 }; };
/** 냥이 드나드는 글자가 뜨는 높이: 맨 위 정보 줄 바로 아래 */
const NY_Y = 50;
const nyPt = () => { const r = lrect($('#hud-nyang')); return { x: r.cx, y: r.cy }; };
// 발동한 좌석과 화면에 남은 패를 연결한다. 판정이 끝난 뒤의 화면만 읽는다.
function bossSource(b) {
  const g=game.bossGhost;
  return g && g.bossId===b?.id && gEls[g.i] ? ghostPt(g.i) : null;
}
function centre(node) {
  const r=node&&lrect(node);
  return r&&r.w&&r.h?{x:r.cx,y:r.cy}:null;
}
const handSpot=uid=>centre($('#hand .card[data-uid="'+uid+'"]'));
function cast(b,rule,targets) {
  const from=bossSource(b);
  if(!from)return;
  targets.filter(Boolean).slice(0,5).forEach((at,i)=>vfx.rite('curse',at,{from,rule,boss:b,show:i===0,compact:targets.length>1||at.y>575}));
}
/** 충격점 주변 바닥패를 방사형으로 미세하게 들썩이게 한다 (폭탄·쪽·따닥·보스 공격 손맛 · 모바일은 최근접 4장 캡) */
function floorRipple(origin, power = 1) {
  if (!meta.settings.shake || meta.settings.lowSpec || !origin || window.__HOLD__) return;
  const k = spd();
  const hits = [];
  for (const elCard of $$('#floor .card')) {
    const r = lrect(elCard); if (!r.w) continue;
    const dx = r.cx - origin.x, dy = r.cy - origin.y, dist = Math.hypot(dx, dy);
    if (dist < 18 || dist > 380) continue;
    hits.push({ elCard, dx, dy, dist });
  }
  if (isMobile && hits.length > 4) { hits.sort((a, b) => a.dist - b.dist); hits.length = 4; }
  for (const { elCard, dx, dy, dist } of hits) {
    const f = Math.max(0.25, 1 - dist / 420) * power;
    const pushX = (dx / dist) * 7 * f, pushY = (dy / dist) * 5 * f - 4 * f, rot = (dx >= 0 ? 1 : -1) * 4 * f;
    const base = elCard.style.transform || '';
    elCard.animate([
      { transform: base },
      { transform: `${base} translate(${pushX.toFixed(1)}px, ${pushY.toFixed(1)}px) rotate(${rot.toFixed(1)}deg)`, offset: 0.35 },
      { transform: base }
    ], { duration: Math.round(220 / k), delay: Math.round((dist * 0.14) / k), easing: 'ease-out' });
  }
}
function aimBoss(e) {
  const card=uid=>centre(floorCard(uid));
  const fire=targets=>cast(e.boss,e.rule,targets);
  switch(e.rule) {
    case 'iron': fire([piPt()]);break;
    case 'burnPi': if(e.burned>0)fire([piPt()]);break;
    case 'taxSteal': if(e.seized>0)fire([piPt()]);break;
    case 'sleepTalisman': fire([V.talismanPt(e.uid)]);break;
    case 'drown': fire([card(e.uid)]);break;
    case 'hideFloor': fire(e.uid!=null?[card(e.uid)]:[centre($('#floor'))]);break;
    case 'faceless': fire(e.uids.map(handSpot)); break;
    case 'flipFloor': fire(e.changes.map(c=>card(c.from?.uid??c.from)));break;
    case 'swapHand': fire([handSpot(e.from.uid)]);break;
  }
}
// 묶임과 봉인은 다음 차례 예고가 아닌 이번 차례 판을 한 번만 그린다.
const trialView=new WeakMap();
function trialCast() {
  const g=game, p=g?.pan;
  if(!p||!g.trial||!g.isFinal)return;
  const o=trialView.get(p)||{heat:g.trial.heat,gates:g.finalGoal.gates};
  trialView.set(p,o);
  if(g.trial.heat>o.heat){ cast(g.boss,'furnace',[centre($('#hud-left'))]); audio.bossCastFx?.('furnace'); }
  o.heat=g.trial.heat;
  if(g.stake===5&&g.finalGoal.gates>o.gates) {
    const pos=centre($('#hud-left')); if(pos)vfx.rite('break',pos,{rule:'abyss'});
    audio.bossCastFx?.('abyss');
  }
  o.gates=g.finalGoal.gates;
  if(p.phase!=='play')return;
  if(p.ferry?.length&&o.tie!==p.turn) {
    o.tie=p.turn; cast(g.boss,'ferry',p.ferry.filter(u=>g.tied(u)).map(handSpot));
    audio.bossCastFx?.('ferry');
  }
  const tal=g.talismans[p.sealedSlot];
  if(tal?.asleep&&p.sealTurn!=null&&o.seal!==p.sealTurn){
    o.seal=p.sealTurn; cast(g.boss,'anvil',[V.talismanPt(tal.uid)]);
    audio.bossCastFx?.('anvil');
  }
}

const bossI = () => (game.bossGhost ? game.bossGhost.i : 0);
/** 빚쟁이 수를 말로: 스물이다, 서른하나다 */
const countWord = (n) => { if (n > 99) return `${n}이다`; const t = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'][Math.floor(n / 10)], o = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'][n % 10], w = t + o; return w + (o === '하나' ? '다' : '이다'); };
const linePts = (sc, key) => (sc ? sc.lines.filter((l) => l.key === key).reduce((a, l) => a + l.pts, 0) : 0);
const bump = (box) => kick(box, 'bump');
/** 평생 처음이면 true. 낯선 말은 이때만 풀어서 말한다 */
const firstTime = (k) => { const s = (meta.grannySaid ||= {}); if (s[k]) return false; s[k] = 1; saveMeta(); return true; };
/** 가장자리 칸 위의 글자가 화면 밖으로 나가지 않게 한다 */
/** 백귀 자리의 글. 왼쪽과 위 왼편은 라운드 판과 점수를 덮으므로 판 안쪽으로 들인다 */
function popAt(text, q, dy, cls, m = 70) {
  if (q.x > 420) { pop(text, edgeX(q.x, m), q.y + dy, cls); return; }
  pop(text, 340, Math.max(272, q.y + dy), cls + ' from-left');
}
const edgeX = (x, m = 70) => Math.max(m, Math.min(1280 - m, x));
const cellFlash = (i, f = 'brightness(2.4) saturate(2)') => { const c = gEls[i]; if (c) c.animate([{ filter: f }, { filter: 'none' }], { duration: 420 / spd() }); };
/** 피 칸의 숫자를 바꾼다 */
function setPi(n) { view.pi = n - V.heldPi(); renderCaps(); }
/** 지금 판에 맞는 배경음으로 돌아간다:
 *  - 일반 라운드(1~5R, 중간보스 포함): battle (고 2+ 시 tension)
 *  - 결승 보스 1페이즈(6R 염라 1P · 저승길 결승 보스): boss (V15 곡성 드럼)
 *  - 염라 2페이즈(1차 염라 2P · 진 염라 2P): boss_yeomra (V11)
 *  - 히든 보스 2페이즈: boss_hidden (V8 메탈) */
export const bgmBattle = () => {
  if (!game) return audio.bgm('battle');
  if (game.trueYeomraP2) {
    return audio.bgm((game.isHiddenBoss || game.boss?.id === 'hidden_yeomra') ? 'boss_hidden' : 'boss_yeomra');
  }
  if (game.yeomraP2) return audio.bgm('boss_yeomra');
  const isFinalBoss = !!(game.isFinal || game.isTrueYeomra || game.isYeomra1 || game.isHiddenBoss || game.boss?.id === 'yeomra' || game.boss?.id === 'hidden_yeomra');
  if (isFinalBoss) return audio.bgm('boss');
  return audio.bgm((game.pan?.go || 0) >= 2 ? 'tension' : 'battle');
};
/** 전투곡의 겹: 고마다 한 겹, 질 확률이 크면 음악이 비켜선다 */
export const bgmLayer = (go = 0, danger = 0) => { if (game) audio.bgmLayer?.(go, game.round, danger, game.isFinal); };
/** 판이 끝났다: 심장 소리와 열기를 거둔다 */
/** 위 막대를 새로 그리되, 아직 보여 주지 않은 돈은 감춘다 */
function hudHeld() { renderHud(); if (S.holdNy != null) $('#hud-nyang').textContent = fmt(S.holdNy); }
function calmDown() { goRelease(); $('#scr-battle')?.classList.remove('fever-on'); audio.heartbeat(0); audio.heat?.(0); audio.holdDuck(1); bgmLayer(); vfx.heat?.(0); vfx.scoreFire?.(0); }

/** 저장. 끝난 판도 정산을 마칠 때까지 남겨 둔다 — 그 사이에 새로고침해도 시주함 몫이 사라지지 않는다.
 *  지우는 것은 정산(result.js 의 settle)이 상금을 적는 바로 그 저장에서 함께 하므로 두 번 받을 수 없다 */
function keepRun() { if (game && game.over) { meta.save = game.serialize(); saveMeta(); } else saveRun(); }

export function fly(node, to, { dur = 260, scaleTo = 1, remove = false, ease = 'cubic-bezier(.3,.7,.3,1)', delay = 0, origin = null } = {}) {
  // node를 스테이지 최상위 비행 레이어로 띄워 to(스테이지 좌표 중심)로 날린다
  const r = origin || lrect(node); const f = el('div', 'flycard'); f.style.backgroundImage = node.classList.contains('back') ? `url('${art('assets/cards/back.png')}')` : node.style.backgroundImage;
  f.style.left = r.x + 'px'; f.style.top = r.y + 'px'; f.style.width = r.w + 'px'; f.style.height = r.h + 'px'; stage.appendChild(f);
  { const face = node.querySelector('.bcard'); if (face) { const k = face.cloneNode(true); k.style.cssText = `position:absolute;inset:0;width:100%;height:100%;filter:none;--bw:${r.w}px;background-image:${face.style.backgroundImage}`; /* 제 그림을 이어받는다. 빠뜨리면 뒷면이 드러난다 */ f.appendChild(k); } } node.style.visibility = 'hidden'; const dx = to.x - r.cx, dy = to.y - r.cy;
  f.animate([{ transform: 'translate(0,0) scale(1.12) rotate(0deg)' }, { transform: `translate(${dx}px, ${dy}px) scale(${scaleTo}) rotate(${(Math.random() - 0.5) * 16}deg)` }], { duration: dur / spd(), delay: delay / spd(), easing: ease, fill: 'both' });
  return wait(dur + delay).then(() => { f.remove(); if (remove) node.remove(); else node.style.visibility = ''; });
}
/** 바닥에 자리를 하나 잡는다 */
function claimSlot(uid) { let k = floorSlots.indexOf(uid); if (k < 0) k = floorSlots.indexOf(null); if (k < 0) { k = floorSlots.length; floorSlots.push(null); } floorSlots[k] = uid; return k; }
const floorCard = (uid) => $(`#floor .card[data-uid="${uid}"]`);
/** 바닥패 바로 위에 비스듬히 포갠 자리 */
function overlapPos(tgt, k = 0) { const r = lrect(tgt), fr = lrect($('#floor')); const s = parseFloat(getComputedStyle(tgt).getPropertyValue('--fs')) || 1; return { left: r.cx - fr.x - 41 + (17 + k * 13) * s, top: r.cy - fr.y - 61.5 + (15 + k * 7) * s, rot: 3, s }; }
function putCard(ne, p, z) { ne.style.left = p.left + 'px'; ne.style.top = p.top + 'px'; ne.style.setProperty('--rot', (p.rot || 0) + 'deg'); if (p.s) ne.style.setProperty('--fs', p.s); if (z) ne.style.zIndex = z; }
const centerOf = (p) => { const fr = lrect($('#floor')); return { x: fr.x + p.left + 41, y: fr.y + p.top + 61.5 }; };

export function hurtFlash() { kick($('#hurt'), 'go'); }
export function syncCapView() { const c = game.pan.cap; view.cap = { gwang: [...c.gwang], yeol: [...c.yeol], tti: [...c.tti], pi: c.pi.filter((x) => !V.laid.has(x.uid)) }; }
export function capView() { if (!view.cap) syncCapView(); return view.cap; }
export function scoreWithPi(pi) { const pan = game.pan; const cardPi = pan.cap.pi.reduce((a, c) => a + (c.piValue || 1), 0); return calcScore({ ...pan, stolenPi: Math.max(0, pi - cardPi) }, game.relics); }
/** 지금 화면에 보이는 패만으로 셈한 점수 */
const shownNow = () => calcScore({ ...game.pan, cap: V.laid.size ? { ...capView(), pi: [...capView().pi, ...[...V.laid.values()].filter((x) => x.on).map((x) => x.c)] } : capView(), stolenPi: S.stolen }, game.relics);
/** 연쇄가 도는 차례의 점수: 엔진의 판은 이미 끝 상태라 배수를 거기서 가져오면 끝 값이 샌다. 지나간 고리의 점수(S.track)를 넘지 않게 묶는다 */
const shownScore = () => { const s = shownNow(), t = S.track; if (!t) return s; const next = t.list[t.at + 1], base = Math.max(t.base, next ? Math.min(s.base, next.base) : s.base); return { ...s, base, mult: t.mult, total: Math.floor(Math.round(base * t.mult * 100) / 100) }; };
/** 고리의 점수를 점수판에 올린다. 연쇄 중에 배수와 점수를 쓰는 길은 이것 하나다. 이미 지나간 고리의 점수는 버린다 */
/** 끝 현판이 설 연쇄에서, 점수가 마지막으로 바뀐 고리의 차례. 그 뒤로 셋 넘게 그대로면 붙들지 않는다 */
function holdFrom(list, evs) { const end = evs.find((e) => e.t === 'linkEnd'), F = list.at(-1).total; if (!end || end.n < 3) return -1; let j = list.length - 1; while (j > 0 && list[j - 1].total === F) j--; return list.length - j <= 3 ? j : -1; }
// 전체 배수의 변화가 두 보너스 연산만으로 정확히 설명될 때만 중간값을 표시한다.
function explainBonus(prev,now,a,b){
  const key=(list,k)=>list?.find(m=>m.key===k);
  const plus=list=>key(list,'bonus_plus')?.plus??0;
  const mul=list=>key(list,'bonus_x')?.x??1;
  if(plus(now)<=plus(prev)||mul(now)<=mul(prev))return null;
  const other=list=>(list||[]).filter(x=>x.key!=='bonus_plus'&&x.key!=='bonus_x');
  const before=other(prev),after=other(now);
  if(before.length!==after.length || before.some((m,i)=>{
    const n=after[i];return m.key!==n.key||m.tuid!==n.tuid||m.x!==n.x||m.plus!==n.plus;
  }))return null;
  const added=plus(now)-plus(prev),factor=mul(prev)*(key(now,'gox')?.x??1);
  const inc=added*factor,mid=a+inc,scale=mul(now)/mul(prev);
  if(![a,b,added,factor,inc,mid,scale].every(v=>Number.isSafeInteger(v)&&v>0&&v<1e6)||mid*scale!==b)return null;
  return {added,factor,inc,mid,scale};
}
// 연쇄 중 배수 문구를 고를 때 판 전체의 배치를 여러 번 확정하지 않고 글자 너비만 잰다.
let whyMeter;
function fitReason(node, max, size, linking) {
  if (linking) whyMeter ||= document.createElement('canvas').getContext('2d');
  if (!linking || !whyMeter) {
    fitText(node,max,size);
    return parseFloat(node.style.fontSize)>=15 && node.offsetWidth<=max;
  }
  const measure=px=>{
    whyMeter.font='900 '+px+'px Hwatu, "Noto Sans KR", sans-serif';
    return whyMeter.measureText(node.textContent).width;
  };
  const width=measure(size), available=Math.min(270,max)-3;
  const px=width>available?Math.max(13,Math.floor(size*available/width)):size;
  node.style.fontSize=px+'px';
  const actual=px===size?width:measure(px);
  node.style.transform=actual>available?'scaleX('+(available/actual)+')':'';
  return px>=15 && actual<=available;
}
/** 배수가 뛴 까닭을 점수판 위에 작게 적는다: 새로 붙었거나 커진 것만, 큰 것 셋까지. 고 배수는 고를 부를 때 따로 말한다 */
let whyT = 0; export function whyMult(sc) {
  if (!sc?.mults) return; const id = (m) => m.key + '|' + (m.tuid ?? ''), old = new Map((S.mw || []).map((m) => [id(m), m])); const prior=S.mwTotal, earlier=S.mw; S.mw = sc.mults; S.mwTotal=sc.mult;
  const up = sc.mults.map((m) => { const o = old.get(id(m)), x = m.x / (o ? o.x : 1), d = m.plus ? m.plus - (o?.plus || 0) : 0; return m.key === 'gox' || (m.plus ? d <= 0.001 : x <= 1.001) ? null : { x, label:m.label, t: `${m.label} <b>${m.plus ? `배수 +${fmt(Math.round(d * 100) / 100)}` : `배수 x${fmt(Math.round(x * 100) / 100)}`}</b>` }; }).filter(Boolean);
  if (!up.length || !$('#ov-gostop').hidden) return; $('#mult-why')?.remove(); clearTimeout(whyT);
  const n = el('div', '', '<span></span>'), t = n.firstChild, rank = [...up].sort((a, b) => b.x - a.x); n.id = 'mult-why'; $('#score-plate').appendChild(n);
  const linking=stage.classList.contains("linking");
  for (let k = Math.min(3,rank.length); k > 0; k--) { const top = new Set(rank.slice(0, k)), rest = up.length - top.size; t.innerHTML = up.filter((u) => top.has(u)).map((u,i,l) => i&&u.label&&u.label===l[i-1].label?'이어 '+u.t.slice(u.label.length+1):u.t).join(' · ') + (rest ? ` · 그 밖에 ${rest}가지` : ''); if (fitReason(t,280,19,linking)) break; } /* 글씨를 줄여도 칸을 넘으면 큰 것부터 덜 적는다 */
  if (linking&&Number.isFinite(prior)&&Number.isFinite(sc.mult)&&prior!==sc.mult){
    let path='전체 배수　×'+fmt(prior)+' → ×'+fmt(sc.mult);
    // +배는 원래 누적된 보너스 곱과 고 배수 앞에 들어간다. 다른 부적이
    // 같이 바뀌거나 단계 반올림이 끼면 단순한 등식 대신 결과만 표시한다.
    const bonus=explainBonus(earlier,sc.mults,prior,sc.mult);
    if(bonus){
      const {added,factor,inc,mid,scale}=bonus;
      t.innerHTML='보너스패 <b>+'+fmt(added)+' × 기존 '+fmt(factor)+' = +'+fmt(inc)+'</b>';
      fitReason(t,270,17,true);
      path=fmt(prior)+' → '+fmt(mid)+' ×'+fmt(scale)+' → ×'+fmt(sc.mult);
    }
    const delta=el('small','mult-before',path);
    n.appendChild(delta);fitReason(delta,270,16,true);
  }
  if (n.animate) n.animate([{ opacity: 0.94, translate: '0 4px' }, { opacity: 1, translate: '0 0' }], { duration: 160 / spd(), easing: 'ease-out' }); whyT = setTimeout(() => n.remove(), 2600 / spd());
}
function trackTo(sc) { const t = S.track; if (!t || !sc) return; const k = t.list.indexOf(sc); if (k >= 0) { if (k <= t.at) return; t.at = k; if (t.hold >= 0 && k >= t.hold) return; /* 마지막 값은 끝 현판과 함께 오른다 */ } t.base = sc.base; t.mult = sc.mult; S.sc = { ...S.sc, ...sc }; V.setLiveScore(sc.base, sc.mult, { hot: true, total: sc.total, own: sc.own }); whyMult(sc); }
/** 패를 내기 직전의 화면을 기억한다 */
/** 기세의 단은 라운드 이름표의 글 끝에 붙인다 */
function showAwe() { const n = (game && game.isFinal && game.pan && game.pan.awe) || 0, box = $('#round-plate'); if (box) box.style.setProperty('--awe', n ? `" · 기세 ${n}단"` : '""'); }
new MutationObserver(() => { if (!$('#scr-battle').hidden) showAwe(); }).observe($('#scr-battle'), { attributes: true, attributeFilter: ['hidden'] }); // 이어하기로 들어올 때
export function snap() { showAwe(); S.ny = game.nyang; S.ot = { g: game, n: game.overtime }; syncCapView(); S.asleep = (game.rivals?.() || []).filter((g) => g.stun > 0).map((g) => g.i); S.stolen = game.pan.stolenPi || 0; S.sc = game.score(); S.mw = S.sc.mults; S.mwTotal=S.sc.mult; S.rank = V.myRank(); S.label = null; S.at = { x: 640, y: 380 }; }

/** 족보가 새로 완성되는 순간: 먹은 패 칸에서 이름이 솟는다 */
export function jokboPop(before, after) {
  const old = new Map(before.lines.map((l) => [l.key, l.pts])); const was = (l) => old.get(l.key) || 0;
  const news = after.lines.filter((l) => l.key !== 'go' && l.key !== 'pi' && !l.relic && was(l) < l.pts && (was(l) === 0 || l.pts - was(l) >= 3)); if (!news.length) return false;
  const l = news.sort((a,b)=>(b.pts-was(b))-(a.pts-was(a)))[0]; const box = l.zone && $('#cap-' + l.zone); const r = lrect(box || $('#score-plate')); const d = l.pts - was(l);
  if(game.bossActive && news.some(v=>['hong','cheong','cho','godori'].includes(v.key))&&game._env().half) {
    const line=news.find(v=>['hong','cheong','cho','godori'].includes(v.key));
    cast(game.boss,'halfMult',[centre($('#cap-'+line.zone))]);
    audio.bossCastFx?.('halfMult');
  }
  if(d>=3||news.length>1)vfx.rite('peak',{x:r.cx,y:r.y},{n:d});
  const gains=after.lines.filter(a=>a.key!=='pi'&&a.key!=='go'&&!a.relic&&a.pts>was(a));
  const extra=gains.filter(a=>a!==l), bonus=extra.reduce((s,a)=>s+a.pts-was(a),0);
  const also=extra.length===1?extra[0].label.split(' ')[0]:'외 '+extra.length+'개';
  const text=bonus?`${l.label.split(' ')[0]} +${fmt(d)} · ${also} +${fmt(bonus)}점`:`${l.label.split(' ')[0]}! +${fmt(d)}점`;
  pop(text, Math.min(950,Math.max(330, r.cx)), Math.min(584, r.y - 52), d >= 5 && !bonus ? 'jokbo big' : 'jokbo'); audio.jokbo();
  vfx.burst(r.cx, r.y, d >= 5 ? 24 : 12, 'coin', 14);
  vfx.ring?.(r.cx, r.cy, d >= 5 ? 250 : 160, 'gold');
  if (d >= 5) { vfx.ring?.(r.cx, r.cy, 175, 'red'); flash(); shake(true); floorRipple(S.at, 1.0); }
  else if (d >= 3) { shake(); }
  if (box) bump(box); renderScore(after); bump($('#score-plate')); return true;
}

// ───────────────────────── 스톱 경고: 화면이 멎는다 ─────────────────────────
async function freezeOn(i, { ms = 350, tag = '', sub = '' } = {}) {
  $('#toast').hidden = true;
  const inYeomraDuel = !!(game?.yeomraP2 || game?.trueYeomraP2);
  const p = inYeomraDuel ? { x: 640, y: 190 } : ghostPt(i);
  const sp = el('div'); sp.id = 'warn-spot'; sp.style.setProperty('--x', p.x + 'px'); sp.style.setProperty('--y', p.y + 'px'); stage.appendChild(sp);
  const t = el('div', '', `${tag}${sub ? `<small>${sub}</small>` : ''}`); t.id = 'warn-tag'; t.className = 'tex'; stage.appendChild(t); const w = t.offsetWidth, h = t.offsetHeight;
  if (inYeomraDuel) {
    t.style.left = Math.max(8, Math.min(1272 - w, Math.round(640 - w / 2))) + 'px';
    t.style.top = '238px';
  } else {
    t.style.left = Math.max(8, Math.min(1272 - w, p.y < 96 ? p.x - w / 2 : p.x < 640 ? p.x + 34 : p.x - w - 34)) + 'px';
    t.style.top = Math.max(50, Math.min(700 - h, p.y < 96 ? p.y + 34 : p.y - h / 2)) + 'px';
  }
  const c = inYeomraDuel ? null : gEls[i]; if (c) { c.style.zIndex = 63; c.style.scale = '1.5'; } const sp0 = vfx.speed; vfx.speed = 0; stage.classList.add('frozen'); audio.freeze?.(Math.max(0.3, ms / 1000));
  await new Promise((r) => setTimeout(r, ms / spd())); stage.classList.remove('frozen'); vfx.speed = sp0 || spd();
  if (c) { c.style.zIndex = ''; c.style.transition = 'scale .16s'; c.style.scale = ''; }
  sp.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170 / spd(), delay: 260 / spd(), fill: 'both' }).finished.then(() => sp.remove(), () => sp.remove()); t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170 / spd(), delay: 260 / spd(), fill: 'both' }).finished.then(() => t.remove(), () => t.remove()); // 글자와 막은 함께 걷힌다
}

// ───────────────────────── 이벤트 연출 ─────────────────────────
/** 첫 런의 둘째 라운드부터: 판이 열릴 때는 가장 중요한 한 줄만 말하고, 새 말은 그 일을 처음 겪을 때 하나씩 한다 */
const calmOpen = () => !!game && !meta.stats.runs && game.round > 1;
/** 광팔이 창을 고르는 동안 미뤄 둔 말. 직접 치기로 했을 때 하나만 꺼낸다 */
export function heldOpening() { const h = S.wait; S.wait = null; return h && h.pan === game.pan ? [h.e] : []; }
const hold = (e, rank) => { if (!S.wait || S.wait.pan !== game.pan || S.wait.rank < rank) S.wait = { pan: game.pan, e, rank }; };

// 첫뻑 한 건에 현판, 실제 납부 좌석, 보유금 변화를 맞춘다. 이어지는 이자 기록은 장부에만 한 번 남는다.
async function payFirstPpuk(e) {
  const g=game, id=token, note=e.first, node=$('#hud-nyang'),to=nyPt();
  const calm=vfx.calm || vfx.reduced;
  const before=e.walletBefore??Math.max(0,g.nyang-note.amount);
  const live=()=>g===game && id===token && !$('#scr-battle').hidden;
  const held=Math.max(1550,1120*spd());
  const paid=(e.payers||[]).map(([i,n])=>({i,n,p:ghostPt(i)}));
  const exact=n=>n.toLocaleString('ko-KR');
  const rate=exact(note.each/CFG.firstPpukPts);
  const price=CFG.firstPpukPts+'점 × 점당 '+rate+'냥 × '+note.count+'명';
  const sub=price+(note.cover?' · 부족분 '+exact(note.cover)+'냥 보충':'');
  const stamp=banner('첫뻑!  +'+exact(note.amount)+'냥',sub,{ms:held,cls:'scroll gold reap first-bounty',top:310});
  const board=$('#banner');
  board.dataset.receipt=exact(before)+'냥  →  '+exact(before+note.amount)+'냥';
  audio.gong(1);
  if(!calm) {
    const waves=[[],[],[]];
    for(const coin of paid)waves[coin.p.x<200?0:coin.p.x>1080?2:1].push(coin);
    for(const [j,group] of waves.entries()) {
      group.sort((a,b)=>a.p.y-b.p.y||a.p.x-b.p.x);
      group.forEach(({i,p},k)=>{
        const delay=32+j*170+140*k/Math.max(1,group.length-1);
        const lane=1+(i%7);
        vfx.stream('coin',p,to,{delay,dur:450,surge:lane,size:k%7===0?25:17,tint:'gold',onBeat:true,clear:false});
        if(k%3===0)gEls[i]?.animate([{filter:'brightness(1)'},{filter:'brightness(1.85) sepia(.6)'},{filter:'brightness(1)'}],
          {delay:delay/spd(),duration:255/spd()});
      });
    }
    vfx.ring?.(S.at.x,S.at.y,185,'gold');
    node.textContent=fmt(before);
    let running=before;
    const beats=[];
    for(const [j,wave] of waves.entries()){
      const cut=Math.ceil(wave.length/2);
      for(const [i,part] of [wave.slice(0,cut),wave.slice(cut)].entries()){
        running+=part.reduce((n,x)=>n+x.n,0);
        if(part.length)beats.push([512+j*170+i*80,running]);
      }
    }
    if(note.cover||!beats.length)beats.push([990,before+note.amount]);
    let at=0;
    for(const [t,cash] of beats){
      await wait(t-at);at=t;
      if(!live())break;
      node.textContent=fmt(cash);audio.coin(Math.floor((t-510)/30));
      node.animate([{scale:'1.11',color:'#fff4b2'},{scale:'1'}],{duration:158/spd()});
    }
    if(live()){
      vfx.ring?.(to.x,to.y,105,'gold');
      vfx.burst(to.x,to.y,13,'soul',7);
      pop('+'+fmt(note.amount)+'냥',to.x-24,NY_Y,'ny');
    }
  }
  if(live())node.textContent=fmt(before+note.amount);
  await stamp;
}

export const H = {
  // ── 판 시작 ──
  async rent(e) { S.rent = e; },
  async stakes(e) { S.stakes = e; }, // 판이 깔린 뒤에 보여 준다
  async bossBack(e) { S.back = e; }, // 되살아난 보스. 등장 장면이 그 말까지 한다. 다른 원귀와 함께면 revenant 가 뒤따른다
  async revenant(e) { S.rev = e; }, // 판이 깔린 뒤에 되살아난다
  async debtors(e) { S.debt = e; }, // 판과 보스를 다 보여 준 뒤에 짚어 준다
  /** 이번 판의 빚쟁이. 칸마다 "빚" 한 글자가 왼쪽부터 찍히고 할머니가 한마디 한다. 0.5초만 붙들고 나머지는 치면서 본다 */
  async _showDebt(e) {
    const ids = e.ids.filter((i) => gEls[i] && game.ghosts[i].state === 'alive').map((i) => ({ i, p: ghostPt(i) })).sort((a, b) => a.p.x + a.p.y * 0.6 - b.p.x - b.p.y * 0.6), n = ids.length; if (!n) return;
    const gap = Math.min(34, 420 / n); audio.coin(0); granny('debtors', 'laugh', 3800, { n: countWord(n) }, 4);
    ids.forEach(({ i, p }, k) => later(k * gap, () => { cellFlash(i, 'brightness(2) sepia(1) saturate(4)'); if (k % 4 === 0) audio.coin(k); const t = el('b', 'debt-tag', '빚'); t.style.left = p.x + 'px'; t.style.top = p.y + 'px'; $('#scr-battle').appendChild(t); setTimeout(() => t.remove(), 1500 / spd()); }));
    await nap(480);
  },
  async _showStakes(e, not = [], quiet = false) {
    const live = game.alive.filter((g) => !not.includes(g.i)); audio.coin(0); live.forEach((g) => { const q = ghostPt(g.i), d = ((q.x + q.y) / 2000) * 420; later(d, () => cellFlash(g.i, 'brightness(2.2) sepia(1) saturate(5)')); }); for (let k = 0; k < 6; k++) later(k * 70, () => audio.coin(k * 4));
    if (quiet) return; await banner(`백귀들 지갑이 ${fmt(e.x)}배로 불었다`, `이번 판은 ${rateLabel(game.rate)} · 100점이면 한 명당 ${fmt(100*game.rate)}냥`, { ms: 700, cls: 'small' });
  },
  /** 첫 런 한 번: 모자란 자릿세를 할머니가 대 준다. 바로 뒤의 rent 가 온전히 걷는다 */
  rookieRent(e) { S.lent = e; },
  /** 할머니의 도움: 첫 세 판에 한 장씩 빌려주고, 네 번째 판에 물러난다 */
  async helpLend(e) { if (e.late) V.syncHand(); /* 첫 손님은 셋째 차례에 받는다: 손에 자리를 먼저 비워 두고 그리로 날아온다 */ await lendCard({ n: e.round, id: e.id, uid: e.uid, of: e.round + e.left }); if (e.late) maybeTut('lent'); /* 'match' 때는 아직 손에 없던 패다. 내 차례가 열리면 뜬다 */ },
  /** 첫 손에 늘 오는 길잡이패: 화투가 돌기 전에 가운데에서 이름을 보이고 먼저 손에 꽂힌다. 매판 나오므로 0.55초, 그 끝에 화투가 겹쳐 돈다 */
  async _leadIn(e) {
    const n = $(`#hand .card[data-uid="${e.uid}"]`), b = BONUS_BY_ID[e.id]; if (!n || !b) return; const k = spd(), J = meta.settings.shake, r = lrect(n), c = { x: 640, y: 372 }, W = 118, f = el('div', 'flycard'), w = el('b', 'link-word', `길잡이패 · ${b.name}`), to = `translate(${r.cx - c.x}px, ${r.cy - c.y}px) scale(.63)`;
    f.style.cssText = `left:${c.x - W / 2}px;top:${c.y - W * 0.75}px;width:${W}px;height:${W * 1.5}px;z-index:61`; f.appendChild(bonusCard(e.id, { size: W })); w.style.cssText = `left:${c.x}px;top:${c.y + W * 0.75 + 30}px;font-size:34px`; stage.append(f, w); n.style.visibility = 'hidden'; audio.whoosh(); vfx.ring?.(c.x, c.y, 210, 'gold');
    f.animate(J ? [{ transform: 'scale(.5)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.6, easing: 'cubic-bezier(.5,0,.8,.5)' }, { transform: to, opacity: 1 }] : [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }], { duration: 550 / k, fill: 'both' });
    w.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], { duration: 550 / k, fill: 'both' });
    setTimeout(() => { f.remove(); w.remove(); const m = $(`#hand .card[data-uid="${e.uid}"]`); if (!m) return; m.style.visibility = ''; audio.slap(0.4); const q = lrect(m); vfx.ring?.(q.cx, q.cy, 110, 'gold'); if (J) m.animate([{ scale: 1.2 }, { scale: 0.96, offset: 0.6 }, { scale: 1 }], { duration: 160 / k }); }, 550 / k);
    await nap(400);
  },
  async helpEnd() { await lendLeave(); },
  async _showLent(e) {
    const hn = nyPt(); audio.coin(6); granny('rookieRent', 'laugh', 4200, { m: e.short }, 4); for (let k = 0; k < 10; k++) vfx.stream('coin', { x: 900, y: 150 }, hn, { delay: k * 40, dur: 420, size: 20, clear: false }); pop(`할머니가 +${fmt(e.short)}냥`, hn.x - 50, NY_Y, 'ny'); await nap(900);
  },
  _showRent(e) {
    const hn = nyPt(); const node = $('#hud-nyang'); audio.coin(); node.classList.add('losing'); roll(node, game.nyang + e.amount, game.nyang, 600); setTimeout(() => node.classList.remove('losing'), 1000 / spd());
    for (let k = 0; k < 6; k++) vfx.stream('coin', hn, { x: hn.x - 60 + k * 24, y: 760 }, { delay: k * 50, dur: 520, size: 18, clear: false }); pop(`자릿세 -${fmt(e.amount)}냥`, hn.x - 50, NY_Y, 'ny red');
    const broke = game.nyang < e.amount; granny(broke ? 'broke' : 'rent', broke ? 'angry' : 'calm', 2600, { m: broke ? game.nyang : e.amount }, 1);
  },
  async deal(e) {
    show('scr-battle'); $('#scr-battle').classList.remove('sold', 'fever-on'); resetFloor(); const back = S.back; S.back = null; V.setPendingBack(game.fullSeats ? [] : [...(S.rev ? S.rev.ids : []), ...(back ? [back.id] : [])]); /* 99명 복귀판은 첫 화면부터 모두 표시한다. */ buildGhostGrid(); view.cap = null; renderBattle(); hideOverlays(); snap(); S.warnPan = S.bossPan = null; await gutDeal(e);
    audio.heat?.(0); audio.heartbeat(0); bgmBattle(); bgmLayer(); vfx.setEmbers(0.05); vfx.heat?.(0); vfx.speed = window.__HOLD__ ? 1 : spd();
    const deck = lrect($('#deck')); const cards = [...$$('#floor .card'), ...$$('#hand .card')].filter((c) => +c.dataset.uid !== +e.lead?.uid && +c.dataset.uid !== e.lent); if (e.lent != null) { const n = $(`#hand .card[data-uid="${e.lent}"]`); if (n) n.style.visibility = 'hidden'; } /* 할머니의 패는 건네는 장면(lendCard)이 손에 놓는다 */ if (e.lead) { for (const c of cards) c.style.visibility = 'hidden'; await H._leadIn(e.lead); for (const c of cards) c.style.visibility = ''; } const gap = Math.min(38, 760 / cards.length);
    cards.forEach((c, i) => { const r = lrect(c); c.animate([{ transform: `translate(${deck.cx - r.cx}px, ${deck.cy - r.cy}px) rotate(-30deg) scale(.6)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: getComputedStyle(c).transform, opacity: 1 }], { duration: 300 / spd(), delay: (i * gap) / spd(), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); setTimeout(() => audio.flip(false), (i * gap) / spd()); });
    const calm0 = calmOpen(), plain = S.open && !e.boss && !game.isFinal && !(e.overtime > 0) && !S.lent && !S.rent && !S.stakes && !S.rev && !back && !(!game.stake && e.round === 1 && (meta.stats.wins | 0) >= (CFG.helpWins || 3) && !meta.seen.lendDone); // 곁들일 소식이 없는 판: 패가 도는 동안 현판이 먼저 뜬다
    if (plain) later(260, () => H._roundSign(e, calm0, false, 0)); await nap(cards.length * gap + 240);
    const calm = calmOpen(); let rose = false, fat = 0; // 원귀가 돌아왔으면 할머니는 그 이야기를 마저 한다
    if (e.round === 1 && !game.loop && !e.overtime && !game.stake && !game.help && !game.mode?.startsWith?.('daily')) await lendDone(CFG.helpWins); // 세 번 제패한 뒤 첫 판에 한 번: 이제 초짜가 아니다
    if (S.lent) { const le = S.lent; S.lent = null; await H._showLent(le); }
    if (S.rent) { const re = S.rent; S.rent = null; H._showRent(re); await nap(380); }
    if (S.stakes) { const st = S.stakes; S.stakes = null; fat = st.x; await H._showStakes(st, [...(S.rev ? S.rev.ids : []), ...(back ? [back.id] : [])], calm); }
    if (S.rev) { const rv = S.rev; S.rev = null; if (game.fullSeats) {
      if (rv.ids.length && !e.boss && !e.overtime) toast('백귀 ' + rv.ids.length + '명 복귀 · 99명으로 시작', 1900);
    } else { await revenantsRise(rv); rose = true; } }
    if (e.overtime > 0) { audio.gong(1); const last = lastOvertime(); if (last) { audio.boom(); shake(true); } await banner(last && replaying() ? '마지막 연장, 다시!' : last ? '마지막 연장!' : `결승 연장 ${e.overtime}차전!`, game.finalGoal ? '제패까지 ' + trialNumber(game.finalGoal.left) + '냥 · 전원 파산도 승리' : last ? `못 끝내면 진다 — ${fmt(finishScore())}점이면 모두 파산` : `백귀 ${game.aliveCount}명 · ${fmt(finishScore())}점이면 모두 파산`, { ms: last ? 2000 : 1400 }); }
    else { if (game.isFinal) { audio.gong(0); const fg = !game.isTrueYeomra && game.finalGoal; const say = (t) => (e.boss && vfx.bossIntro ? later(2600, () => toast(t, 4200)) : banner('결승 백귀야행', t, { ms: 1500 })); await say(fg ? '10판 누적 수금 ' + trialNumber(fg.target) + '냥 또는 전원 파산 · 제패까지 ' + trialNumber(fg.left) + '냥' : V.finalRule()); }
    if (e.boss && vfx.bossIntro) { // 앞의 알림을 다 걷고 이 장면만 세운다
      $('#banner').hidden = $('#toast').hidden = true; for (const f of $$('.float-num')) f.remove(); hushGranny();
      const fg = !game.isTrueYeomra && game.finalGoal;
      const say = e.boss.finalist ? e.boss.ruleDesc : BOSS_SAY[e.boss.rule] || e.boss.ruleDesc, rise = () => { if (back) V.reviveGhost(back.id, false); };
      await vfx.bossIntro(e.boss, { seat:bossSource(e.boss), goal: e.boss.finalist && fg ? '저승길 ' + game.stake + ' · 10판 누적 ' + trialNumber(fg.target) + '냥 또는 전원 파산' : '', line: back && !e.boss.finalist ? `쓰러뜨린 ${josa(e.boss.name, '이')} 빚을 내어 돌아왔다 — ${say}` : say, ...(e.boss.finalist ? { ms: Math.max(2400, 1800 * spd()) } : back ? { ms: 2300 } : {}), speed: spd(), on: (k) => { if(k==='rush')audio.whoosh();
        if(k==='land') {const at=bossSource(e.boss);if(at){vfx.rite('break',at,{rule:e.boss.rule});audio.slap(.76);cellFlash(game.bossGhost.i);}}
        if (k === 'stand') audio.whoosh(); if (k === 'hit') {
        if (e.boss.rule === 'iron') audio.door();
        else if (e.boss.rule === 'ferry') audio.soulHit(35);
        else if (e.boss.rule === 'anvil') audio.stamp();
        else if (e.boss.rule === 'abyss') audio.gong(3);
        else audio.boom();
        if (e.boss.rule !== 'ferry') shake(true);
        rise();
      }
      if (k === 'name') audio.seal?.(); } });
      rise(); if (!rose) granny('boss', 'angry', 3600, { name: e.boss.name }, 3); meta.seen.bosses[e.boss.id] = 1;
    } else if (e.boss) { const p = ghostPt(bossI()); if (!rose) granny('boss', 'angry', 3600, { name: e.boss.name }, 3); audio.boom(); shake(true); flash(true); vfx.explosion(p.x, p.y + 8, 170); await banner(`${e.boss.name} 등장!`, `${e.boss.ruleName} — ${BOSS_SAY[e.boss.rule] || e.boss.ruleDesc}`, { ms: 1600 }); meta.seen.bosses[e.boss.id] = 1; }
    else if (!game.isFinal && !plain) { const p = H._roundSign(e, calm, rose, fat); if (!S.open) await p; } } // 광을 팔지 고르는 창이 이어지면 현판이 걷힌 다음에
    if (e.dbl > 1) { if (plain) await nap(700); await H._carryX({ x: e.dbl }); } // 지난 판이 나가리였다
    const debt = S.debt; S.debt = null; if (debt && !calm && V.debtKnown?.() !== false) await H._showDebt(debt); // 첫 런에는 처음 가리키거나 넘어갈 때 전투 화면이 말한다
    if (calm && game.pan.phase === 'choice') hold({ t: 'askNote', round: e.round }, 1); else H._askNote(e);
  },
  /** 몇 라운드인가. 두 번째 런부터는 짧게 */
  async _roundSign(e, calm, rose, fat) {
    const open = e.round === 1, past = open && !game.loop && !rose ? pastLine('deal') : null; if (past) sayText(past.text, past.face, 4200, 2); else if (!rose && !calm) granny('deal', 'calm', 2600, { n: game.aliveCount }); const real = S.real === game; S.real = null; await banner(real ? '진짜 첫 판' : game.hunt ? `${game.handNo}번째 판 · 백귀야행` : `${e.round}라운드`, real ? '이제부터는 물러 주지 않는다' : game.trial && (game.isFinal || open) ? (game.isFinal ? '제패까지 ' + trialNumber(game.finalGoal.left) + '냥 · 전원 파산도 승리' : '결승 목표 ' + trialNumber(game.finalGoal.target) + '냥 · ' + game.trialBoss.name) : game.gate ? `스톱으로 ${fmt(game.gate.target)}냥을 모으면 ${game.gate.title} 등장` : open ? `여섯 판 안에 ${game.aliveCount}명을 모두 없애라` : calm && fat > 1 ? `백귀들 지갑이 ${fmt(fat)}배로 불었다` : `살아남은 백귀 ${game.aliveCount}명 · ${rateLabel(game.rate)}`, { ms: real ? 1700 : open ? (meta.stats.runs ? 1000 : 1500) : calm ? 1100 : 760, cls: 'small' });
  },
  async oracle(e) {
    renderHud();
    if (!e?.oracle || e.oracle.id === 'calm') return;
    await showOracle(e.oracle);
  },
  async oracleShield(e) {
    audio.seal?.(); audio.gong?.(1); flash(); shake(); haptic([25, 30, 45]);
    vfx.ring?.(640, 340, 440, 'gold'); vfx.burst(640, 340, 18, 'coin', 16);
    renderHud();
    await banner('삼신 호신패 발동!', `${e.name || '백귀'}의 스톱을 막아냈다!`, { ms: 960, cls: 'scroll gold' });
  },
  async fever(e) {
    $('#scr-battle')?.classList.add('fever-on');
    audio.jackpot?.(); audio.gong?.(2); flash(true); shake(true); haptic([35, 30, 60]);
    const ny = $('#hud-nyang');
    if (ny && !meta.settings.lowSpec && meta.settings.shake) {
      ny.classList.remove('purse-rattle'); void ny.offsetWidth; ny.classList.add('purse-rattle');
      setTimeout(() => ny.classList.remove('purse-rattle'), 320);
    }
    vfx.ring?.(640, 330, 560, 'gold'); vfx.burst(640, 330, 24, 'coin', 20);
    renderHud();
    await banner(`${e.go}고 ${e.label || '신내림 피버'}!!`, e.desc || '이번 판 수금 폭주!', { ms: 1020, cls: 'scroll gold' });
  },
  async askNote(e) { await H._askNote(e); },
  async _askNote(e) { const a = askFloor(e.round); if (e.round > 1 && !game.isFinal && a > askFloor(e.round - 1)) toast(`이번 판은 ${a}점부터 멈출 수 있다`, 2600); },
  async gift(e) { toast(`${e.label} — ${josa(e.card.name, '을')} 먹고 시작한다`, 1600); const r = lrect($('#cap-' + (e.card.type || 'gwang'))); vfx.ring?.(r.cx, r.cy, 170, 'gold'); vfx.burst(r.cx, r.cy, 8, 'coin', 14); renderCaps(); audio.take(); await nap(300); },
  /** 첫 런의 도움: 폭탄감을 쥐여 주었다고 할머니가 말한다. 광팔이 창이 먼저다 */
  async firstBomb(e) {
    if (game.pan.phase === 'choice') { hold(e, 3); return; }
    audio.gong(0); sayText(e.say, 'laugh', 4600, 4); await nap(200);
  },
  async shake(e) {
    if (!meta.stats.runs && game.pan.phase === 'choice') { hold(e, 2); return; } // 첫 런: 광팔이 창을 먼저 끝낸다
    S.shook = game.pan; audio.gong(0); shake(true); granny('bomb', 'laugh', 2600, { m: e.months[0] }); const first = firstTime('shake'); toast(`흔들었다! ${e.months.map((m) => `${m}월`).join('·')} 석 장 — ${first ? '이기면 배수 2배' : '이기면 배수가 뛴다'}`, first ? 2600 : 1900); for (const c of game.pan.hand.filter((c) => e.months.includes(c.month))) { const n = $(`#hand .card[data-uid="${c.uid}"]`); if (n) n.animate([{ translate: '0 0' }, { translate: '-5px -16px', offset: 0.2 }, { translate: '5px -18px', offset: 0.4 }, { translate: '-4px -16px', offset: 0.6 }, { translate: '4px -12px', offset: 0.8 }, { translate: '0 0' }], { duration: (meta.settings.shake ? 460 : 1) / spd() }); } await nap(80); /* 판을 붙들지 않는다. 그 석 장이 손에서 흔들린다 */ },

  // ── 내 차례 ──
  async play(e) {
    if (e.blank || e.cards[0]?.blank) { await H._playBlank(e.cards[0]); return; } const floor = $('#floor'); const tgt = e.targets.length ? floorCard(e.targets[0]) : null; if (e.curse) audio.curse?.();
    if (e.split) {
      const src = $('#hand .card[data-uid="' + e.split.uid + '"]');
      audio.gong(0); toast('할머니의 분열 폭탄!  ' + e.cards[0].month + '월 3장 + 바닥 1장 · 헛패 없음', 1900);
      if (src) {
        const center = lrect(src);
        vfx.ring?.(center.cx, center.cy, 240, 'gold');
        e.cards.forEach((c,k) => {
          const node = makeCard(c); node.style.left = src.style.left; node.style.top = src.style.top;
          node.style.position='absolute'; node.style.zIndex=String(90+k);
          node.classList.remove('back'); src.parentNode.appendChild(node);
          const fan = 'translate(' + ((k-1)*62) + 'px,' + (k===1?-88:-68) + 'px) rotate(' + ((k-1)*19) + 'deg)';
          node.animate([{transform:'scale(.76)',filter:'brightness(4)'},{transform:fan, filter:'brightness(1.25)'}], {duration:330/spd(),easing:'ease-out'});
          node.style.transform=fan;
        });
        src.remove(); await nap(490);
      }
    }
    const jobs = e.cards.map((c, k) => {
      const node = $(`#hand .card[data-uid="${c.uid}"]`); if (!node) return null;
      const p = tgt ? overlapPos(tgt, k) : slotPos(claimSlot(c.uid)); const dest = centerOf(p); if (k === 0) S.at = dest; const face = makeCard(c); face.classList.remove('back'); node.style.backgroundImage = face.style.backgroundImage;
      if(e.kind==='bomb'){
        const from=centre(node);
        if(from)later(k*95,()=>vfx.rite('fuse',dest,{from}));
      }
      return fly(node, dest, { dur: 185, delay: k * 95, scaleTo: (82 * (p.s || 1)) / 74, remove: true, ease: 'cubic-bezier(.5,0,.9,.4)' }).then(() => {
        const ne = floorCard(c.uid) || face; putCard(ne, p, tgt ? 6 : 0); if (!ne.parentNode) floor.appendChild(ne); // 처음 붙이는 패는 이전 위치가 없다.
        ne.animate([{ scale: 1.3 }, { scale: 0.96, offset: 0.7 }, { scale: 1 }], { duration: 120 / spd(), easing: 'ease-out' });
        if (!meta.settings?.lowSpec) { ne.classList.remove('landing'); void ne.offsetWidth; ne.classList.add('landing'); setTimeout(() => ne.classList.remove('landing'), 190); }
        haptic(e.kind === 'none' ? 8 : c.type === 'gwang' ? [12, 8, 22] : [10, 6, 16]);
        audio.slap(e.kind === 'bomb' ? (k===e.cards.length-1 ? 1 : k===0 ? .55 : .75) : e.kind === 'none' ? 0.35 : 0.72);
        // 일반 짝 먹기는 담백한 황동 링, 광 매치는 이중 황동 링(Muse TOP 1 강도 계단), 폭탄·쓸기에만 대형 적색 충격파 집중
        if (e.kind === 'bomb' || e.kind === 'sweep') { vfx.burst(dest.x, dest.y + 16, 12, 'soul', 13); vfx.ring?.(dest.x, dest.y, 175, 'red'); }
        else if (e.kind !== 'none' && c.type === 'gwang') { vfx.burst(dest.x, dest.y + 14, 8, 'coin', 11); vfx.ring?.(dest.x, dest.y, 134, 'gold'); vfx.ring?.(dest.x, dest.y, 82, 'gold'); }
        else if (e.kind !== 'none') { vfx.burst(dest.x, dest.y + 14, 5, 'coin', 9); vfx.ring?.(dest.x, dest.y, 92, 'gold'); }
        else { vfx.burst(dest.x, dest.y + 20, 3, 'soul', 9); }
      });
    }).filter(Boolean);
    layoutHand(); await Promise.all(jobs);
    if(e.cards[0]?.wildGwang && e.targets.length && !vfx.calm){
      // 고른 짝 사이로 금빛이 번진 뒤 광 한 장으로 모인다.
      const many=e.targets.length>=3;
      for(const id of e.targets){
        const p=centre(floorCard(id));
        if(!p)continue;
        vfx.ring?.(p.x,p.y,many?102:148,'gold');
        vfx.burst(p.x,p.y,many?6:12,'soul',10);
      }
      if(many)audio.gong(0);
    }
    if (e.kind === 'bomb') { haptic([28, 22, 40]); vfx.rite('bomb',S.at,{n:e.cards.length}); vfx.explosion(S.at.x, S.at.y, 380); vfx.ring?.(S.at.x, S.at.y, 340, 'red'); vfx.ring?.(S.at.x, S.at.y, 230, 'gold'); audio.boom(); flash(true); floorRipple(S.at, 1.35); await hitstop(130 / spd()); shake(true); vfx.burst(S.at.x, S.at.y, 24, 'soul', 20); granny(e.cards.length === 2 ? 'bomb2' : 'bomb', 'laugh', 2600, { m: e.cards[0].month || undefined }, 2); await nap(S.hurry ? 40 : 150); }
    else if (e.kind === 'sweep') { haptic([24, 18, 34]); vfx.ring?.(S.at.x, S.at.y, 230, 'gold'); floorRipple(S.at, 1.0); await hitstop(100 / spd()); shake(true); await nap(70); }
    else if (e.kind !== 'none') { haptic([10, 16, 16]); await hitstop(42 / spd()); }
    await nap(S.hurry ? 20 : e.kind === 'none' ? 60 : 90);
  },
  /** 폭탄 뒤의 헛패: 바닥에 깔리지 않는다. 더미를 톡 치고 사라지고, 뒤이어 더미만 뒤집힌다 */
  async _playBlank(c) {
    const d = lrect($('#deck')), n = $(`#hand .card[data-uid="${c.uid}"]`); S.at = { x: 640, y: 380 }; if (n) { const p = fly(n, { x: d.cx, y: d.cy }, { dur: 170, scaleTo: 0.76, remove: true }); layoutHand(); await p; } audio.tack(0); vfx.ring?.(d.cx, d.cy, 100, 'gold'); if (meta.settings.shake) $('#deck').animate([{ scale: 1 }, { scale: 1.1, offset: 0.4 }, { scale: 1 }], { duration: 150 / spd() }); await nap(40);
  },
  async flip(e) {
    const q = S.hurry ? 0.7 : 1;
    const floor = $('#floor'), c = e.card; const d = lrect($('#deck')); const tgt = e.targets.length ? floorCard(e.targets[0]) : null; audio.whoosh();
    const p = tgt ? overlapPos(tgt, 0) : slotPos(claimSlot(c.uid)); const at = centerOf(p); S.at = at; const ne = makeCard(c); ne.style.transition = 'none'; ne.classList.add('back'); putCard(ne, p, 8); floor.appendChild(ne);
    const dx = d.cx - at.x, dy = d.cy - at.y, s0 = 62 / (82 * (p.s || 1));
    const a1 = ne.animate([{ transform: `translate(${dx}px, ${dy}px) rotate(-6deg) scale(${s0})` }, { transform: `translate(${dx * 0.86}px, ${dy * 0.86 - 34}px) rotate(-3deg) scale(${s0 * 0.06}, ${s0 * 1.25})` }], { duration: (110 * q) / spd(), easing: 'ease-in', fill: 'forwards' }); await wait(110 * q);
    ne.classList.remove('back');
    const a2 = ne.animate([{ transform: `translate(${dx * 0.86}px, ${dy * 0.86 - 34}px) scale(${s0 * 0.06}, ${s0 * 1.25})` }, { transform: `translate(${dx * 0.3}px, ${dy * 0.3 - 30}px) scale(1.3)`, offset: 0.55 }, { transform: `translate(0,0) rotate(${p.rot || 0}deg) scale(1)` }], { duration: (215 * q) / spd(), easing: 'cubic-bezier(.4,0,.8,.5)', fill: 'forwards' }); a1.cancel(); /* 가려진 움직임은 getAnimations 에 안 나온다. 남겨 두면 접힌 모습이 되살아난다 */ await wait(215 * q);
    a2.cancel(); ne.style.transition = ''; if (!tgt) ne.style.zIndex = '';
    const match = e.kind !== 'none' && e.kind !== 'ppuk'; audio.flip(match);
    const bigFlip = e.kind === 'jjok' || e.kind === 'ttadak' || e.kind === 'sweep';
    if (bigFlip) { audio.slap(0.82); vfx.burst(at.x, at.y + 16, 12, 'soul', 13); vfx.ring?.(at.x, at.y, 185, 'red'); vfx.ring?.(at.x, at.y, 125, 'gold'); floorRipple(at, 0.95); await hitstop(65 / spd()); shake(); }
    else if (match) {
      audio.slap(0.58);
      haptic(meta.settings.lowSpec ? 10 : 14);
      if (!meta.settings.lowSpec) { vfx.burst(at.x, at.y + 14, 5, 'coin', 9); if (meta.settings.flash !== false) vfx.ring?.(at.x, at.y, 92, 'gold'); }
      if (!S.hurry) pop('짝!', at.x, at.y - 36, 'match-pop');
      await hitstop((meta.settings.lowSpec ? 18 : 38) / spd());
    }
    else vfx.burst(at.x, at.y + 24, 3, 'soul', 9);
    const n = $('#hud-deck'); n.textContent = Math.max(0, +n.textContent - 1); await nap((match ? 130 : 80) * (S.hurry ? 0.4 : 1));
  },
  async capture(e) {
    const cv = capView(); const before = S.sc || shownScore(); const q = S.hurry ? 0.6 : 1, gap = Math.min(42, 170 / e.cards.length) * q; audio.take(); const bon = new Set(e.bonus ? e.bonus.uids.map(Number) : []), cards = e.cards.filter((c) => !bon.has(c.uid));
    // 패를 한 장씩 숨기기 전에 모든 출발점과 도착점을 한 번에 잰다.
    const targets = new Map(), paths = cards.map(c => {
      const node = floorCard(c.uid), box = $('#cap-' + c.type);
      if (!node) return null;
      if (!targets.has(box)) targets.set(box,lrect(box));
      return { node, box, origin: lrect(node), target: targets.get(box) };
    });
    await Promise.all([e.bonus && H.bonusTake({ ...e.bonus, quiet: true }), ...cards.map((c, k) => {
      meta.seen.cards[c.id] = 1; const i = floorSlots.indexOf(c.uid); if (i >= 0) floorSlots[i] = null;
      if (!paths[k]) return null;
      const {node, box, origin, target} = paths[k];
      return fly(node, { x: target.cx, y: target.cy }, { origin, dur: 250 * q, delay: k * gap, scaleTo: 0.36, remove: true }).then(() => { audio.tack(k); bump(box); });
    })]);
    H._keep(cards, cv); const now = shownScore(); S.sc = now;
    const isFirstGwang = !!(game && game.round === 1 && !game.loop && S.firstGwangRun !== game && cards.some((c) => c.type === 'gwang'));
    const isFirstMatch = !!(game && game.round === 1 && !game.loop && (game.pan?.turn || 0) <= 1 && S.firstMatchRun !== game && e.cards.length >= 2);
    if (isFirstGwang) {
      S.firstGwangRun = game;
      if (isFirstMatch) S.firstMatchRun = game;
      audio.coin?.(2);
      haptic(meta.settings.lowSpec ? 18 : [16, 24, 22, 24, 34], 2);
      if (meta.settings.flash !== false) vfx.ring?.(S.at.x, S.at.y, 195, 'gold');
      if (!meta.settings.lowSpec) vfx.burst(S.at.x, S.at.y, 14, 'coin', 14);
      pop('광이다!', S.at.x, S.at.y - 48, 'jokbo');
      if (!isFirstMatch && !S.hurry && !tutOn()) sayText('첫 광이구나! 기세가 좋다.', 'laugh', 1800, 1);
    } else if (isFirstMatch) {
      S.firstMatchRun = game;
      audio.coin?.(1);
      audio.chainSubHit?.();
      haptic(meta.settings.lowSpec ? 14 : 25, 1);
      if (!meta.settings.lowSpec && !isReducedMotion()) {
        vfx.ring?.(S.at.x, S.at.y, 165, 'gold'); vfx.burst(S.at.x, S.at.y, 10, 'coin', 12);
        const sp = $('#score-plate');
        if (sp) { sp.classList.remove('first-match-pop'); void sp.offsetWidth; sp.classList.add('first-match-pop'); setTimeout(() => sp.classList.remove('first-match-pop'), 200); }
      }
      pop('첫 짝!', S.at.x, S.at.y - 44, 'jokbo');
    }
    if (jokboPop(before, now)) await nap(60); else if (now.total > before.total) { renderScore(now); bump($('#score-plate')); } if (!S.track) whyMult(now); await nap(40);
  },
  /** 먹은 패를 화면의 칸에 넣는다 */
  _keep(cards, cv) { let pi = 0; for (const c of cards) { if (!cv[c.type].includes(c)) cv[c.type].push(c); if (c.type === 'pi') pi += piOf(c); } if (pi) view.pi += pi; renderCaps(); syncFloor(); },
  /** 부적이 바닥이나 덱에서 패를 더 물어 온다 */
  async autoTake(e) {
    const cv = capView(), t = e.at || V.talismanPt(e.uid); const before = S.sc || shownScore(); audio.take();
    await Promise.all(e.cards.map((c, k) => {
      const box = $('#cap-' + c.type), r = lrect(box); const i = floorSlots.indexOf(c.uid); if (i >= 0) floorSlots[i] = null; let node = floorCard(c.uid); const fr = lrect($('#floor'));
      if (!node) { node = makeCard(c); node.classList.remove('back'); putCard(node, { left: t.x - fr.x - 41 + k * 12, top: t.y - fr.y - 20, rot: 0, s: 0.7 }, 9); $('#floor').appendChild(node); }
      const q = lrect(node); vfx.stream('soul', t, { x: q.cx, y: q.cy }, { dur: 150, size: 16, tint: 'gold', clear: false }); later(130, () => vfx.ring?.(q.cx, q.cy, 130, 'gold')); meta.seen.cards[c.id] = 1;
      return fly(node, { x: r.cx, y: r.cy }, { dur: 270, delay: 130 + k * 50, scaleTo: 0.36, remove: true }).then(() => { audio.tack(k); bump(box); });
    }));
    H._keep(e.cards, cv); const now = shownScore(); S.sc = now; if (!jokboPop(before, now)) renderScore(now);
  },
  async firstBonus(e) {
    audio.bonusTurn?.(); vfx.burst(640, 340, 14, 'coin', 14);
    await banner('선 보너스 · 내 피 +'+fmt(e.pi)+'장', '바닥에 처음 깔린 공용 보너스패 '+e.count+'장', {ms:Math.max(1050,720*spd()),cls:'scroll gold'});
  },
  // 강탈 계산은 이미 끝났다. 이 현판은 결과만 읽고 전원 1피를 다시 지급하지 않는다.
  async ttadakNotice(e) {
    const title = e.count > 1 ? '따닥 ' + e.count + '회!' : '따닥!';
    const line = e.people ? '백귀 ' + fmt(e.people) + '명' + (e.count === 1 ? '에게서 1피씩' : '에게서 강탈') +
      ' · ' + (e.linked ? '연쇄에 ' : '내 피 ') + '+' + fmt(e.pi) + '장' : '같은 달 네 장 획득 · 뺏을 피 없음';
    const b = $('#banner');
    const quiet = !!(meta.settings.lowSpec || isReducedMotion());
    haptic(quiet ? 6 : [8, 12, 18], 1);
    const show = banner(title, line, { ms: Math.max(1090, 810 * spd()), cls: 'storm ttadak' + (quiet ? '' : ' fx-special-hit'), size: .76 });
    const main = b.querySelector('.banner-main');
    const first = el('span','tta-first','따'), last = el('span','tta-last',title.slice(1));
    main.replaceChildren(first, last);
    if (e.cards?.length === 4) {
      for (const [i,c] of e.cards.entries()) {
        const n = el('img','tta-card tta-' + i);
        n.alt = ''; n.src = V.cardImg(c);
        main.appendChild(n);
      }
    }
    audio.ttadakFx ? audio.ttadakFx() : audio.slap(.64);
    await new Promise(ok => setTimeout(ok, 130));
    if (!b.hidden && main.contains(last) && b.classList.contains('ttadak')) audio.slap(1);
    await show;
  },
  async sweepNotice(e) {
    const title=e.count>1 ? '판쓸 '+e.count+'회!' : '판쓸!';
    const sub=e.pi>0 ? (e.linked?'연쇄 합계에 포함된 피 '+fmt(e.pi)+'장':'바닥을 모두 쓸어 피 '+fmt(e.pi)+'장 강탈') : e.blocked ? '바닥은 모두 획득 · 쇠귀가 강탈 차단' : '바닥을 모두 쓸었다 · 뺏을 피 없음';
    const quiet = !!(meta.settings.lowSpec || isReducedMotion());
    haptic(quiet ? 6 : [8, 12, 18], 1);
    audio.sweepFx?.(); vfx.ring?.(640, 350, 260, 'gold');
    const shown=banner(title,sub,{ms:Math.max(1060,760*spd()),cls:'scroll gold' + (quiet ? '' : ' fx-special-hit')});
    const b=$('#banner');
    await new Promise(resolve=>setTimeout(resolve,160));
    if(e.record && !b.hidden && Number(getComputedStyle(b).opacity)>0 && getComputedStyle(b).visibility==='visible' && b.querySelector('.banner-main')?.textContent===title && b.getClientRects().length && !document.hidden) {
      e.record.seen=true;
      keepRun();
    }
    await shown;
  },
  async event(e) {
    const k = e.kind, p = S.at;
    if(k==='ppuk'&&e.first){await payFirstPpuk(e);return;}
    if (k === 'ppuk') { const quiet = !!(meta.settings.lowSpec || isReducedMotion()); haptic(quiet ? 6 : [8, 12, 18], 1); (audio.ppukFx || audio.hurt).call(audio); shake(); floorRipple(p, 0.85); granny('ppuk', 'shock', 2800, {}, 2); vfx.ring?.(p.x, p.y, 230, 'purple'); await banner(e.n === 2 ? '두 번째 뻑!' : e.label, e.n === 2 ? '한 번 더 싸면 그 자리에서 난다' : game.ironLeft ? '같은 달로 먹으면 쇠귀의 빗장을 깬다' : '석 장이 묶였다 — 같은 월로 다시 먹으면 전원 강탈!', { ms: e.n === 2 ? 900 : 760, cls: 'small' + (quiet ? '' : ' fx-special-hit') }); return; }
    S.label = e.label.replace(/[!.]+$/, ''); if (e.blocked) return;
    if (k === 'ppukEat') { haptic([22, 18, 36]); (audio.ppukEatFx || audio.jokbo).call(audio); vfx.ring?.(p.x, p.y, 220, 'gold'); vfx.ring?.(p.x, p.y, 150, 'red'); floorRipple(p, 1.05); shake(); }
    else if (k === 'jjok' || k === 'ttadak' || k === 'sseul') {
      haptic([22, 18, 36]);
      granny(k === 'sseul' ? 'sweep' : 'jjok', 'laugh', 2600, {}, 1);
      if (k === 'jjok') { (audio.jjokFx || audio.jokbo).call(audio); vfx.ring?.(p.x, p.y, 200, 'gold'); vfx.burst(p.x, p.y, 12, 'coin', 12); floorRipple(p, 0.8); }
      else if (k === 'ttadak') { (audio.ttadakFx || audio.jokbo).call(audio); vfx.ring?.(p.x, p.y, 230, 'red'); floorRipple(p, 1.0); }
      else { (audio.sweepFx || audio.jokbo).call(audio); vfx.ring?.(640, 350, 280, 'gold'); floorRipple({ x: 640, y: 350 }, 1.1); }
    }
  },
  /** 갈래 세트가 들었다: 그 갈래의 부적이 함께 빛나고, 기운이 세트가 한 일이 벌어지는 곳으로 간다. 강탈이 뒤따르면 그 강탈에 갈래 이름이 붙는다 */
  async set(e) {
    const l = (game.talismans || []).filter((t) => TL.groupCount?.([t])[e.group] > 0), name = `${groupTitle(e.group)} 세트`, mid = l[l.length >> 1], from = l.map((t) => V.fireTalisman(t.uid, t === mid ? name + (e.left != null ? ` · ${e.left > 0 ? `${e.left}번 남음` : '이번이 끝'}` : '') : '', 'plus')); audio.talisman?.(0);
    haptic([14, 18, 26], 1);
    if (from.length) {
      const midPt=from.reduce((a,p)=>({x:a.x+p.x/from.length,y:a.y+p.y/from.length}),{x:0,y:0});
      vfx.rite('set',midPt,{from,n:from.length});
      if (from.length >= 2) {
        if (!meta.settings.lowSpec) vfx.burst(midPt.x, midPt.y, 10, 'coin', 13);
        pop(`${name} 공명!`, midPt.x, midPt.y + 42, 'jokbo');
      }
    }
    if (!from.length) from.push({ x: 640, y: 138 }); for (const p of from) vfx.ring?.(p.x, p.y, 110, 'gold');
    const lone = e.uid == null && !e.ids && e.left == null; if (lone) S.label = name; // 피·광·월: 바로 뒤에 강탈이 온다
    const to = e.ids ? e.ids.map((i) => ghostPt(i)) : [e.left != null ? (({ cx: x, cy: y }) => ({ x, y }))(lrect($('#deck') || $('#floor'))) : S.at];
    if (e.ids) for (const i of e.ids) cellFlash(i); to.slice(0, 12).forEach((p, k) => vfx.stream('soul', from[k % from.length], p, { delay: k * 18, dur: 240, size: 19, tint: 'gold', clear: false }));
    if (!lone) { const said = S.setSaid && S.setSaid.g === game ? S.setSaid.m : (S.setSaid = { g: game, m: new Set() }).m; if (!said.has(e.group)) { said.add(e.group); granny('set', 'laugh', 2800, { g: groupTitle(e.group) }, 1); } }
    await nap(230);
  },
  /** 강탈 폭풍. 뜯은 피가 많을수록 줄기·현판·흔들림·불길이 함께 커진다 */
  async steal(e) {
    const box = $('#cap-pi'), r = still('#cap-pi'), dest = {x:r.cx, y:r.cy+4}, plate = e.score && e.total > 0 ? still('#score-plate') : null; const before = view.pi, now = e.pi - V.heldPi(), n = e.total, label = S.label || '강탈'; S.hurry = false; if (!e.chained) S.label = null; if (n > 0) $('#banner').hidden = true; /* 앞 현판이 강탈의 첫 순간을 가리지 않는다 */
    if (n <= 0 && e.ttadak) {
      if (e.score) { if (S.track) trackTo(e.score); else { S.sc = e.score; renderScore(e.score); } }
      await H.ttadakNotice(e.ttadak); return;
    }
    if (n <= 0) { pop(`${label}!`, S.at.x, S.at.y - 30, 'jokbo'); toast(`${label} — 그러나 뜯을 피가 없다`, 1300); if (e.score) { if (S.track) trackTo(e.score); else { S.sc = e.score; renderScore(e.score); } } await nap(220); return; }
    const size = Math.max(0, Math.min(1, (Math.log10(n) - 0.9) / 1.5)), small = n < 30 && !e.chained; const gain = linePts(e.score, 'pi') - linePts(S.sc, 'pi');
    if (S.tally && S.tally.pan === game.pan) S.tally.steal += n; // 연쇄의 끝 현판이 이 강탈까지 합쳐 부른다
    const totalLine=gain>0?`피 ${fmt(before)} → ${fmt(now)}장　+${fmt(gain)}점`:`피 ${fmt(before)} → ${fmt(now)}장`;
    // 새 강탈로 넘어가면 이전 애니메이션이 이 칸에 다시 쓰지 않도록 매번 새 노드를 쓴다.
    const meter=el('span','', '피 '+fmt(before)+'장 · 강탈 시작');
    $('#storm-score').replaceChildren(meter);
    stage.classList.add('storming'); box.classList.add('hot'); // 강탈이 시작한 시각에 배속을 고정한다. 패를 예약해도 이미 울리기로 한 대북과 함께 떨어진다.
    const landMs=durationMs(landAt(n)), arrives=performance.now()+landMs;
    audio.steal(Math.min(100, n),landMs); if (!e.chained) V.jeer?.(12, 420);
    if (!e.chained) { vfx.explosion(S.at.x, S.at.y, 150 + size * 190); if (!e.ttadak) pop(`${label}!`, S.at.x, S.at.y - 26, 'jokbo' + (size > 0.4 ? ' big' : '')); } else flash(true);
    const spread = 175 + size * 245, each = n >= 220 ? 2 : 1; let landed = 0;
    // 좌표를 먼저 읽고 나서 백귀마다 연출을 시작한다. 큰 강탈의 출발광은 피와 함께 캔버스에 그린다.
    const sources=e.hits.map(h=>ghostPt(h.i)), surge=e.hits.length>=45 && meta.settings.flash;
    const arrived=()=>{if(++landed%3===0)audio.soulHit(landed);};
    // 양옆과 위쪽의 피가 세 차례 몰려와 가운데 물결이 예약한 북소리에 맞는다.
    const pace=landMs*(vfx.speed||1)/landAt(n);
    let pos=0;
    for (const h of e.hits) {
      const phase=((h.i*37)%101)/101;
      const delay=18+phase*spread;
      const beat=(Math.floor(phase*3)-1)*74;
      const flight=Math.max(160,landAt(n)+beat-delay);
      // 백귀가 실제로 피를 내놓는 순간을 줄기의 출발과 맞춘다.
      if(meta.settings.flash && !surge) gEls[h.i]?.animate([
        {filter:'brightness(1.75) saturate(1.5)',boxShadow:'inset 0 0 8px 2px #ff6c32'},
        {filter:'none',boxShadow:'inset 0 0 0 0 transparent'}
      ], {delay:durationMs(delay),duration:durationMs(320)});
      drain(h.i,durationMs(delay),durationMs(310));
      const from=sources[pos++];
      for (let j=0;j<each;j++) vfx.stream('pi',from,dest,{
        delay:(delay+j*100)*pace,dur:flight*pace,onBeat:true,size:(16+Math.min(9,h.n*2)+size*3)*(n>=60?.8:1),bend:.29,
        surge: surge ? 1 + (h.i * 13 + j) % 7 : 0,
        onDone:arrived
      });
    }
    if (e.extra && e.extra.ids) for (const i of e.extra.ids) { const p = ghostPt(i); pop(`-${CFG.shed}장`, p.x, p.y, 'red'); }
    shake(size > 0.55); await nap(small ? 130 : 200);
    const living = game.ghosts.filter((g) => gEls[g.i] && !gEls[g.i].classList.contains('out')).length, part = e.hits.length < living; // 폭탄은 일부만 뜯는다
    const main = e.chained ? `연쇄 강탈! 피 ${fmt(n)}장` : `${part ? `백귀 ${e.hits.length}명` : '전원'}에게서 피 ${fmt(n)}장 강탈!`;
    const receipt=piReceipt(stealReview([e]));
    const cause=e.chained || label==='강탈' ? '' : label+' · ';
    // 실제 시작 장수와 지급 장수가 맞을 때만 덧셈을 쓴다. 국진의 전환·압류 등으로 달라진 장수를 추측하지 않는다.
    const add=before+n===e.pi && now===e.pi ? '기존 '+fmt(before)+'장 + 강탈 '+fmt(n)+'장 = ' : '';
    const detail=receipt && (cause+add+receipt).length<=47 ? add+receipt : receipt;
    const sub=cause+(detail || (gain>0 ? '피 점수 +'+fmt(gain)+'점' : '백귀 '+e.hits.length+'명에게서 강탈'));
    const p = e.ttadak ? H.ttadakNotice(e.ttadak) : banner(main, sub, { ms: small ? 480 : e.chained ? 540 : 620 + size * 230, cls: 'storm', size });
    let counter=null;
    if (receipt && !e.ttadak) {
      const pts=counter=el('span','take-points');
      $('#banner .banner-sub').replaceChildren(cause,pts);
      if (meta.settings.shake) pts.animate([
        {transform:'translateY(3px) scale(.98)'}, {transform:'translateY(-2px) scale(1.06)',offset:.4}, {transform:'none'}
      ],{duration:durationMs(240),delay:Math.max(0,arrives-performance.now()-durationMs(96)),easing:'ease-out'});
    }
    const rollMs = small ? 360 : 560 + size * 160;
    const finishCount=V.rollPiCount(before,now,rollMs,(count,points,held)=>{
      const live='피 '+fmt(count)+(held?' + '+fmt(held):'')+'장 · '+fmt(points)+'점';
      meter.textContent=count===now ? totalLine : live;
      // 같은 장수와 점수로 세 곳을 갱신한다. 마지막 장이 들어와야 최종 합계식을 공개한다.
      if(counter)counter.textContent=count===now ? detail : '집계 중　'+live;
    }); view.pi = now;
    await new Promise(r=>setTimeout(r,Math.max(0,arrives-performance.now())));
    // 쏟아져 들어오는 순간
    if (n >= 50) { await hitstop((n >= 80 ? 90 : 55) / spd()); vfx.ring?.(dest.x, dest.y, 280 + size * 180, 'gold'); }
    vfx.ring?.(dest.x, dest.y, 170 + size * 190, size > 0.6 ? 'gold' : 'red'); if (!e.ttadak) audio.slap(0.5 + size * 0.5); shake(size > 0.4); if (size > 0.5) { flash(true); vfx.flameLine(r.x + 8, r.y - 6, r.w - 16, 4, 24 + size * 16, 460); } if (size > 0.8) later(130, () => { shake(true); vfx.burst(dest.x, dest.y, 22, 'soul', 22); vfx.ring?.(dest.x, dest.y, 460, 'red'); });
    S.stolen += Math.max(0, now - before) / (game.pan.piX || 1); if (e.score) { const prevTotal = S.sc?.total || 0; S.sc = e.score; const sp = plate, up = gain > 0; // 피 칸에 모인 피가 점수판으로 한 번 더 솟구친다
      if (up) for (let k = 0; k < 5 + size * 12; k++) vfx.stream('pi', dest, { x: sp.cx - 40 + Math.random() * 80, y: sp.y + 54 }, { delay: k * 15, dur: 250, size: 19 + size * 7, bend: 0.3, clear: false }); later(up ? 230 : 0, () => { if (S.track) trackTo(e.score); else { renderScore(e.score); if (up && e.score.total > prevTotal) roll($('#score-num'), prevTotal, e.score.total, 260); } bump($('#score-plate')); if (up) { vfx.ring?.(sp.cx, sp.y + 60, 170 + size * 130, 'gold'); audio.tick(8 + Math.round(size * 10)); } }); }
    if (e.seized) pop(`세무귀가 ${fmt(e.seized)}피 압류`, dest.x + 70, r.y - 60, 'red');
    if (before < 100 && e.pi >= 100) { granny('baekpi', 'laugh', 3000, {}, 3); later(small ? 200 : 420, () => { audio.jokbo(); pop('피 백 장!', dest.x, r.y - 50, 'jokbo big'); vfx.burst(dest.x, dest.y - 20, 18, 'coin', 16); vfx.ring?.(dest.x, dest.y, 260, 'gold'); }); }
    else if (e.chained) granny('chain', 'laugh', 2600, { n }, 2); else granny(n >= 100 ? 'stealBig' : 'steal', n >= 100 ? 'shock' : 'laugh', 2800, { n }, 2);
    await p; finishCount(); box.classList.remove('hot'); stage.classList.remove('storming'); renderCaps(); updateGhosts();
    maybeTut('steal'); // 길잡이는 연출이 다 끝나고 내 차례가 온 다음에 스스로 뜬다
  },
  async piLoss(e) { const p = piPt(); setPi(e.pi); audio.hurt(); vfx.ring?.(p.x, p.y, 150, 'purple'); pop(`-${fmt(e.n)}피`, p.x, p.y - 94, 'red'); await nap(160); },
  async piGain(e) { const p = piPt(); for (const i of e.ids || []) { cellFlash(i); vfx.stream('pi', ghostPt(i), p, { dur: 340, size: 20 }); } await nap(230); setPi(e.pi); audio.soulHit(30); pop(e.src === 'ragpicker' ? `넝마주이 · 내 피 +${fmt(e.n)}장` : e.src === 'karmamirror' ? `업보! +${fmt(e.n)}피` : e.src === 'bribe' ? `뇌물 값! +${fmt(e.n)}피` : `+${fmt(e.n)}피`, p.x, p.y - 94); await nap(80); },
  async blessPi(e) { const p = piPt(); S.stolen += e.pi; view.pi += e.pi; vfx.ring?.(p.x, p.y, 130, 'gold'); audio.coin?.(2); const ms = (e.months || []).map((m) => `${m}월`).join('·'); pop(`${ms ? ms + ' ' : ''}달 축복 · 피 +${fmt(e.pi)}장`, p.x, p.y - 84, 'jokbo'); renderCaps(); const now = shownScore(); S.sc = now; renderScore(now); },

  // ── 저절로 막고 늦춘 일 ── 플레이어가 한 일이 아니니 치는 흐름을 붙들지 않는다
  /** 예고한 놈의 스톱을 풀었으면 그 자리에만 한마디. */
  async aimCrit(e) {
    if (e.kind !== 'calm') return; for (const i of e.ids.slice(0, 3)) { const c = gEls[i], q = ghostPt(i); if (c) c.classList.remove('warn', 'warn2'); vfx.ring?.(q.x, q.y, 96, 'gold'); } popAt('스톱을 늦췄다', ghostPt(e.ids[0]), 46, 'guard ink'); await nap(120);
  },
  /** 앞선 백귀가 모으던 패를 바닥에 떨군다. 차례마다 올 수 있어 짧게 */
  async aimDrop(e) {
    const q = ghostPt(e.i), f = still('#floor'); cellFlash(e.i); vfx.ring?.(q.x, q.y, 96, 'gold'); audio.flip(false);
    if (e.floor) await V.dropFloor?.([e.card], e.i); else { vfx.stream('soul', q, { x: f.cx, y: f.cy }, { dur: 200, size: 18, tint: 'gold', clear: false }); await nap(120); }
  },
  /** 점수가 눌린 백귀. 이번 차례에 날 뻔한 놈을 막았을 때만 말한다. 엔진이 정말 막은 놈만 준다 */
  async held(e) {
    const h = game.pan.phase !== 'ended' && e.saved ? (e.hits || []).find((x) => e.saved.includes(x.i)) : null, c = h && gEls[h.i]; if (!c || c.classList.contains('out')) return;
    const q = ghostPt(h.i); audio.tack(0); vfx.ring?.(q.x, q.y, 96, 'gold'); c.classList.add('heldup'); setTimeout(() => c.classList.remove('heldup'), 620 / spd()); popAt('스톱이 한 차례 늦춰졌다', q, 46, 'guard ink'); await nap(160);
  },
  awe: playAwe,
  /** 뒷자리 백귀가 외치거나 옆 백귀를 턴다. 치는 흐름은 붙들지 않는다 */
  crowd(e) {
    const c = gEls[e.id], a = ghostPt(e.id); if (!c || !e.say) return;
    const t = el('div', 'crowd-say', e.say); t.style.left = edgeX(a.x, 46) + 'px'; t.style.top = a.y + 24 + 'px'; stage.appendChild(t); setTimeout(() => t.remove(), 1150 / spd()); cellFlash(e.id); V.cheer?.(e.id); vfx.ring?.(a.x, a.y, 84, 'gold');
    if (e.victim == null) return; const b = ghostPt(e.victim); later(160, () => { cellFlash(e.victim, 'brightness(3)'); for (let k = 0; k < 4; k++) vfx.stream('coin', b, a, { delay: k * 45, dur: 330, size: 15, clear: false }); gEls[e.victim]?.animate([{ transform: 'none' }, { transform: 'translate(-3px,2px)' }, { transform: 'translate(3px,-2px)' }, { transform: 'none' }], { duration: 240 / spd() }); });
  },
  async aim(e) {
    const p = piPt(); if (!e.ids.length) return;
    for (const i of e.ids) { cellFlash(i); vfx.stream('pi', ghostPt(i), p, { delay: Math.random() * 60, dur: 330, size: 18 }); }
    await nap(230); const d = e.pi - V.heldPi() - view.pi; setPi(e.pi); if (d > 0) { audio.soulHit(20); pop(`+${fmt(d)}피`, p.x, p.y - 92); } await nap(60);
  },
  async ghostOut(e) {
    const kind = e.kind; const gap = Math.min(26, 420 / Math.max(1, e.ids.length));
    e.ids.forEach((i, k) => later(k * gap, () => { stampGhost(i, kind); const p = ghostPt(i); if (k % 2 === 0) vfx.ring?.(p.x, p.y, 78, kind === 'dead' ? 'purple' : 'red'); if (k % 3 === 0) audio.stamp(); }));
    const bossId = kind === 'talrak' ? null : game.boss?.id, boss = bossId ? e.ids.map((i) => game.ghosts[i]).find((g) => g && g.bossId === bossId) : null; if (boss) { const p = ghostPt(boss.i); haptic([24, 20, 44], 2); bossTurningPoint('player'); later(80, () => { vfx.rite('break',p,{rule:game.boss?.rule});vfx.explosion(p.x, p.y, 190); shake(true); audio.boom(); }); if (!meta.settings.lowSpec) await hitstop(65 / spd()); granny('bossDown', 'laugh', 3400, { name: boss.name }, 3); toast(`${josa(boss.name, '이')} 쓰러졌다!`, 1600); }
    else if (e.label === '저승 명부') toast((game.fullSeats?'100명으로 시작 · ':'')+'저승 명부로 '+e.ids.length+'명 탈락', 2450);
    else if (e.label && e.ids.length >= 3) { const first = kind === 'talrak' && firstTime('talrak'); toast(first ? `자리가 모자라 가난한 백귀 ${e.ids.length}명이 정원 밖으로 밀려났다` : `${e.label}: ${e.ids.length}명 ${STAMP[kind]}`, first ? 2400 : 1500); }
    await nap(e.ids.length * gap + 90); hudHeld();
  },

  // ── 백귀의 손 ──
  async floorTake(e) { audio.take(); await V.takeFloor?.(e.uids, e.by); },
  // ── 보너스패 ──
  /** 내면 바닥에 깔리고 새 패가 손에 든다. 이어질수록 높고 크고 빨라진다 */
  async bonus(e) {
    const c = e.card; if (e.chain === 0) { await V.layBonus(c, null, { ms: 160, own: e.own }); V.laid.delete(+c.uid); audio.slap(0.4); await nap(260); await H.bonusTake({ who: e.who, uids: [c.uid], quiet: true }); return; } // 판을 열 때 바닥에 깔린 공용 보너스는 선이 가져간다
    if (e.who !== 'me') { await V.layBonus(c, e.from === 'floor' ? null : ghostPt(e.who), { ms: 130, own: e.own, scale: 0.5 }); audio.slap(0.25); return; }
    const n = Math.max(1, e.chain || 1), L = Math.min(n, 12), q = S.rush = Math.max(0.3, Math.pow(0.88, n - 1)), acts = BONUS_BY_ID[c.id]?.do.length > 0, hit = acts && !!e.hit && !(e.did?.length && e.did.every((d) => !d.n)) /* 맞았어도 한 일이 없으면 헛일이다 */, miss = acts && !hit && !e.called /* 길잡이패가 부른 패는 피와 고리만 보탠다. 헛일이 아니다 */, pi = e.pi ?? c.piValue ?? 0; if (n === 1 || S.chPan !== game.pan) S.chPi = 0; S.chPan = game.pan; S.chain = n; S.chPi += pi; meta.seen.cards[c.id] = 1;
    if (n === 1 || !S.tally || S.tally.pan !== game.pan || S.tally.n >= n) S.tally = newTally(game.pan, n); S.tally.n = n; const next = S.next && S.next.pan === game.pan ? S.next.x : 0; S.next = null; if (!e.auto) S.echo = null; S.say = 0; const call = e.auto ? S.call : null; S.call = null;
    const h = e.from !== 'flip' ? $(`#hand .card[data-uid="${c.uid}"]`) : null, r = h ? lrect(h) : e.from === 'flip' ? lrect($('#deck')) : e.from === 'floor' ? null : lrect($('#hand')); const turn = e.from === 'flip' && e.own && r ? await bonusBeat(c, { x: r.cx, y: r.cy }, (n > 1 ? 0.7 : 1) / (queued != null ? 2 : 1)) : null; V.laid.set(+c.uid, { c, on: true }); if (n === 1) S.src.clear(); S.src.delete(c.id); S.src.set(c.id, { uid: +c.uid, name: c.name }); if (h) { h.remove(); layoutHand(); } audio.whoosh();
    const at = await V.layBonus(c, turn || (r && { x: r.cx, y: r.cy }), { ms: (200 * q) / (queued != null ? 2 : 1), own: e.own, ...(turn ? { scale: 1.85 } : {}) }); S.at = at; await gutChain(n, !!turn); if (!miss) impact(n, c.uid, at); if (!miss || n >= 8) spread(n, at); if (turn) { vfx.explosion(at.x, at.y, 260); shake(true); } if (call) { const p = FX.src(call).at; for (let k = 0; k < 3; k++) vfx.stream('soul', p, at, { delay: k * 18, dur: 130, size: 20, tint: 'gold', clear: false }); }
    if (miss) { audio.slap(0.35); audio.tack(Math.min(n, 12)); vfx.burst(at.x, at.y, 3, 'soul', 10); } // 조건이 안 맞았다: 피만 담담하게
    else {
      audio.slap(Math.min(1, 0.48 + L * 0.065)); audio.talisman?.(n - 1); if (n >= 5 && !audio.gutLayer) audio.boom(); vfx.explosion(at.x, at.y, 80 + L * 26 + (hit ? 50 : 0)); vfx.burst(at.x, at.y, 4 + L * 2, e.own ? 'coin' : 'soul', 12 + L); vfx.ring?.(at.x, at.y, 130 + L * 22, n >= 3 || hit ? 'gold' : 'red'); if (n >= 3) shake(n >= 7); if (n >= 6 && n % 3 === 0) flash(n >= 9);
      if(hit)vfx.rite('bonus',at,{card:c.id,bonus:BONUS_BY_ID[c.id],n,from:call?FX.src(call).at:null});
      if (hit) floorCard(c.uid)?.animate([{ filter: 'brightness(2.6)', scale: 1.34 }, { filter: 'brightness(1.3)', scale: 1.12, offset: 0.6 }, { filter: 'none', scale: 1 }], { duration: (420 * q) / spd(), easing: 'ease-out' });
    }
    if (next > 1) { pop(`피 ×${fmt(next)}!`, at.x, at.y - 6, 'red big'); vfx.explosion(at.x, at.y, 190); vfx.ring?.(at.x, at.y, 250, 'red'); audio.pang(1, L); }
    H._chain(n, at, miss); if (e.times > 1) pop(`${e.times}번 듣는다!`, at.x, at.y - 40, 'jokbo big'); await nap((miss ? 50 : 90) * q);
  },
  /** 묶여 있던 내 보너스를 거둬 이제야 능력이 듣는다. 피는 이미 들어왔으니 패만 다시 떠오른다 */
  async bonusWake(e) {
    const c = e.card, n = Math.max(1, e.chain || 1), q = (S.rush = Math.max(0.3, Math.pow(0.88, n - 1))), at = { x: 640, y: 350 }; if (n === 1 || !S.tally || S.tally.pan !== game.pan || S.tally.n >= n) { S.tally = newTally(game.pan, n); S.src.clear(); } S.tally.n = n; if (n === 1 || S.chPan !== game.pan) S.chPi = 0; S.chPan = game.pan; S.chain = n; S.echo = null; S.say = 0; S.at = at; S.src.set(c.id, { uid: -1, name: c.name });
    const p = piPt(), f = el('div', 'flycard gut-turn'); f.style.cssText = `left:${at.x - 41}px;top:${at.y - 61}px;width:82px;height:123px`; f.appendChild(bonusCard(c.id, { size: 82 })); stage.appendChild(f); audio.whoosh(); f.animate([{ transform: `translate(${p.x - at.x}px, ${p.y - at.y}px) scale(.4)` }, { transform: 'scale(1.35)', offset: 0.7 }, { transform: 'scale(1.1)' }], { duration: (240 * q) / spd(), easing: 'ease-out', fill: 'both' }); await nap(240 * q);
    await gutChain(n);
    if(e.hit&&e.did?.some(d=>d.n))vfx.rite('bonus',at,{card:c.id,bonus:BONUS_BY_ID[c.id],n,from:p});
    audio.slap(0.6); audio.talisman?.(n - 1); vfx.explosion(at.x, at.y, 130 + n * 20); vfx.ring?.(at.x, at.y, 200, 'gold'); pop('풀려났다!', at.x, at.y + 84, 'jokbo big'); H._chain(n, at); later(420, () => f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 / spd(), fill: 'forwards' })); setTimeout(() => f.remove(), 700 / spd()); await nap(200 * q);
  },
  // 능력마다 하나씩. 무엇이 불렀는지는 e.by 가 말한다
  async bonusDraw(e) { await FX.play(BONUS_BY_ID[e.by]?.do.some((d) => d.act === 'seek') ? 'seek' : 'draw', e, { n: e.uids.length }); },
  async bonusCard(e) { await FX.play('card', e, { n: e.uids.length }); },
  async bonusBack(e) { await FX.play('back', e, { n: e.ids.length }); },
  async bonusAgain(e) { await FX.play('again', e); },
  async bonusNext(e) { await FX.play('nextPi', e); },
  async bonusMult(e) { await FX.play(e.x ? 'x' : 'plus', e, { n: e.plus }); },
  async bonusCalm(e) { await FX.play('calm', e); },
  async bonusSteal(e) { await FX.play('steal', e); },
  /** 손패가 저절로 나간다. 보너스면 뒤따르는 bonus 가 그 뒤를 잇고, 화투면 여기서 짝을 먹거나 깔린다 */
  async toss(e) {
    await FX.play('toss', e, { uids: [e.card.uid] }); if (e.card.bonus) { S.call = e.by; return; } const l = e.takes.map((u) => V.cardFace(u)).filter(Boolean); V.unhold(e.card.uid);
    await H.play({ cards: [e.card], targets: e.takes, kind: l.length ? 'match' : 'none' }); if (l.length) await H.capture({ cards: [...l, e.card] });
  },
  /** 보너스를 다 냈다: 빈 손자리를 화투로 채우고 점수를 맞춘다 */
  async bonusEnd(e) { const q = S.rush || 1; await Promise.all(e.draws.map(async (d, k) => { await nap(k * 60 * q); await H._draw(d, q); })); if (game.pan.phase !== 'play') return; const now = game.score(), up = now.total !== S.sc?.total; S.sc = now; if (up) { renderScore(now); bump($('#score-plate')); } },
  /** 연쇄의 끝: 이번 연쇄로 거둔 것을 한 번 크게. 석 장부터 */
  async chainEnd() {
    const t = S.tally; S.tally = null; H._unchain(120); if (!t || t.pan !== game.pan || t.n < 3) return; const { pi, sub } = t.whole ? FX.reap(t) : { pi: 0, sub: '' }, k = Math.min(1, t.n / 14), one = t.n >= 5 && !!audio.chainEnd; /* 한 덩어리로 만든 끝소리가 있으면 그것만 */ if (t.n >= 5) { await nap(180); if (S.tally || !game.pan || t.pan !== game.pan) return; if (one) audio.chainEnd(t.n); else audio.boom(); } if (!audio.gutEnd) audio.gong(1 + Math.round(k * 3)); /* 징은 gut.js 가 연쇄를 닫으며 친다 */ if (one); else if (t.n >= 8) audio.jackpot(); else audio.jokbo(); vfx.explosion(640, 390, 200 + k * 260); vfx.burst(640, 380, 12 + Math.round(k * 26), 'coin', 18 + k * 8); vfx.ring?.(640, 390, 300 + k * 320, 'gold'); shake(t.n >= 7); if (t.n >= 6) flash(t.n >= 9);
    vfx.rite('finish',{x:640,y:365},{n:t.n});
    const p = banner(`${t.n}연쇄!${pi ? ` +${fmt(pi)}피` : ''}`, sub, { ms: 640 + k * 420, cls: 'scroll gold reap' }), m = $('#banner .banner-main'); swell(1.12 + k * 0.5, 640 + k * 420); if (pi) { const b = el('span'); m.textContent = `${t.n}연쇄! +`; m.appendChild(b); roll(b, 0, pi, 300 + k * 160, '피'); } granny('chain', 'laugh', 2600, { n: pi || t.n }, 1); await p;
  },
  /** 더미에서 새 패 한 장이 손으로 */
  async _draw(d, q) {
    const u = typeof d === 'object' ? d.uid : d, at = () => $(`#hand .card[data-uid="${u}"]`), mine = game.pan.hand.some((c) => c.uid === u); if (at() || (!mine && !S.leave?.has(u))) return; syncHand(S.leave); let n = at();
    if (!n && !mine && typeof d === 'object') { n = makeCard(d); n.classList.remove('back'); n.style.cssText += ';left:366px;top:17px;z-index:30'; $('#hand').appendChild(n); } if (!n) return; // 받자마자 저절로 나갈 패
    const pile = typeof d === 'object' && d.own ? pilePt() : null;
    const a = pile ? { cx: pile.x, cy: pile.y } : lrect($('#deck')), b = lrect(n), t = n.style.transform; audio.flip(true); if (pile) vfx.ring?.(pile.x, pile.y, 110, 'gold'); n.animate([{ transform: `translate(${a.cx - b.cx}px, ${a.cy - b.cy}px) rotate(-30deg) scale(.8)`, filter: 'brightness(2)' }, { transform: `translate(0, -46px) ${t} scale(1.12)`, filter: 'brightness(1.5)', offset: 0.7 }, { transform: t, filter: 'none' }], { duration: (230 * q) / spd(), easing: 'cubic-bezier(.3,.7,.4,1)' }); await nap(230 * q);
  },
  /** 이어진 수와 모인 피. 이어질수록 글자가 커지고 달아오른다 */
  _chain(n, at, soft = false) {
    let b = $('#chain-num'); if (!b) { b = el('div', '', '<b></b><i></i>'); b.id = 'chain-num'; stage.appendChild(b); } b.getAnimations().forEach((a) => a.cancel()); const k = Math.min(n, 16), mid = n >= 5; b.style.setProperty('--k', k); b.dataset.tier = tierOf(n); b.dataset.hot = n >= 7 ? 3 : n >= 4 ? 2 : 1; b.dataset.heat = n >= 14 ? 3 : n >= 11 ? 2 : n >= 8 ? 1 : 0; b.classList.toggle('mid', mid);
    b.classList.remove('rest'); b.style.left = mid ? '640px' : Math.max(400, Math.min(900, at.x)) + 'px'; b.style.top = mid ? '300px' : Math.max(236, Math.min(480, at.y - 98 - k * 2 - tierOf(n) * 7)) + 'px'; b.firstChild.textContent = n > 1 ? `${n}연쇄` : ''; H._chainPi(); delete b.dataset.next;
    b.animate([{ scale: soft && n < 8 ? 1.12 : 1.5 + Math.min(k, 8) * 0.05, filter: soft && n < 8 ? 'none' : 'brightness(2.2)' }, { scale: 0.94, offset: 0.6 }, { scale: 1, filter: 'none' }], { duration: 230 / spd(), easing: 'ease-out' });
  },
  /** 이번 연쇄로 내게 온 피: 보너스패의 피와 털어 온 피 */
  _chainPi() { const b = $('#chain-num'), v = S.chPi * (game.pan.piX || 1) + (S.tally?.steal || 0); if (b) b.lastChild.textContent = v ? `+${fmt(v)}피` : ''; },
  /** 손패를 고르는 동안: 바닥패를 가리지 않게 작아져 보너스 더미 옆으로 비켜선다. 다음 연쇄가 터지면 제자리로 돌아온다 */
  _restChain() { const b = $('#chain-num'); if (!b || b.classList.contains('rest')) return; const L = parseFloat(b.style.left), T = parseFloat(b.style.top); b.style.setProperty('--rx', `${312 - L}px`); b.style.setProperty('--ry', `${578 - T}px`); b.classList.add('rest'); },
  _unchain(ms = 160) { if (stage.classList.contains('linking')) return; /* 긴 연쇄는 chain.js 가 닫는다 */ gutEnd(); S.chain = 0; S.rush = 1; const b = $('#chain-num'); if (!b) return; b.id = ''; b.className = 'chain-off'; b.animate([{ opacity: 1 }, { opacity: 0, scale: 0.8 }], { duration: ms / spd(), fill: 'forwards' }); setTimeout(() => b.remove(), ms / spd() + 20); },
  /** 못 먹었거나 뻑이다: 보너스가 그 패 위에 묶인다 */
  async bonusBound(e) {
    const mine = S.chain > 0 && e.by == null; if (e.card && !floorCard(e.uid)) await V.layBonus(e.card, e.by != null ? ghostPt(e.by) : (({ cx: x, cy: y }) => ({ x, y }))(lrect($('#deck'))), { ms: 120, own: e.own, scale: 0.5 });
    const p = V.bindBonus(e.uid, e.with || []); if (!p) return; later(130, () => { vfx.ring?.(p.x, p.y, 110, 'purple'); audio.slap(0.3); const n = floorCard(e.uid); if (n) n.animate([{ filter: 'brightness(1.7)' }, { filter: 'none' }], { duration: 320 / spd() }); }); if (mine && S.tally) S.tally.bound += floorPi(e.uid); if (mine) H._unchain(260); await nap(mine ? 170 : 70);
  },
  /** 거둔다: 깔려 있던 보너스가 먹은 패와 함께 한꺼번에 들어온다. 뒤로 갈수록 빨라진다 */
  async bonusTake(e) {
    if (e.who !== 'me') { const l = V.pickBonus(e.uids), g = ghostPt(e.who), origins = l.map(lrect); l.forEach((n, k) => fly(n, g, { origin: origins[k], dur: 200, delay: k * 25, scaleTo: 0.36, remove: true })); if (l.length) { audio.take(); cellFlash(e.who); await nap(90); } V.refloor(); return; }
    for (const u of e.uids) V.laid.delete(+u); const all = game.pan.cap.pi, l = V.pickBonus(e.uids), cv = capView(), before = S.sc || shownScore(), box = $('#cap-pi'), t = piPt(), n = l.length, jobs = []; let sum = 0, wait0 = 0, step = e.quiet ? Math.min(60, 200 / n) : 85; /* 연쇄의 끝에서는 몇 장이든 0.45초에 거둔다 */
    // 연쇄 끝에 쌓인 보너스는 하나의 장면에서 출발한다. 비행 레이어를 붙이기 전에 위치를 모두 읽는다.
    const origins = l.map(lrect);
    let paint = null;
    const showPi = () => { paint = null; box.dataset.hot = 1; bump(box); renderCaps(); };
    l.forEach((node, k) => { node.style.zIndex = 20 + k; const u = +node.dataset.uid, c = all.find((x) => x.uid === u) || V.cardFace(u), pi = piOf(c || {}), had = cv.pi.some((x) => x.uid === u); if (c && !had) cv.pi.push(c); const at = wait0; wait0 += step; if (!e.quiet) step = Math.max(20, step * 0.86);
      jobs.push(fly(node, { x: t.x, y: t.y }, { origin: origins[k], dur: 240, delay: at, scaleTo: 0.42, remove: true }).then(() => { sum += pi; if (!had) view.pi += pi; audio.tick(k + Math.min(8, S.chain || 0)); vfx.burst(t.x, t.y, 4 + Math.min(k, 10), 'coin', 13);
        // 한 프레임에 여럿이 닿을 때도 각 장의 피와 소리는 모두 처리하고 숫자만 한 번 그린다.
        if (e.quiet && n > 1) paint ??= requestAnimationFrame(showPi);
        else { showPi(); if (!e.quiet) H._sum(sum, n, k); } /* 연쇄의 끝에서는 왼쪽의 합계와 다른 수가 함께 뜨지 않는다 */ })); });
    H._unchain(120); if (!n) return; await Promise.all(jobs);
    if (paint !== null) { cancelAnimationFrame(paint); showPi(); }
    if (S.tally) S.tally.pi += sum; vfx.explosion(t.x, t.y, 110 + Math.min(n, 12) * 22); vfx.ring?.(t.x, t.y, 150 + Math.min(n, 12) * 16, 'gold'); if (n >= 3 && !e.quiet) { audio.pang(Math.min(2, n >> 2), 6 + n, n >= 8 ? 0.5 : 0.8); shake(n >= 7); } if (n >= 6 && !e.quiet) flash(n >= 9); /* 끝 한 방은 현판의 것이다 */
    if (!e.quiet) { const now = shownScore(); S.sc = now; if (!jokboPop(before, now) && now.total > before.total) { renderScore(now); bump($('#score-plate')); } } later(560, () => $('#bonus-sum')?.remove()); await nap(60);
  },
  /** 들어온 피의 합이 자라며 오른다 */
  _sum(v, n, k) { let b = $('#bonus-sum'); if (!b) { b = el('div'); b.id = 'bonus-sum'; stage.appendChild(b); } const p = piPt(); b.style.left = p.x + 'px'; b.style.top = p.y - 118 + 'px'; b.style.fontSize = 26 + Math.min(22, n * 1.8) * ((k + 1) / n) + 'px'; b.textContent = `+${fmt(v)}피`; b.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 130 / spd() }); },
  /** 백귀들이 바닥을 치는 한 바퀴. 앞선 셋은 또렷하게, 나머지는 겹쳐서 빠르게 */
  async lap(e) {
    if (!e.plays.length) return; const g = game, my = token, r = (game.ghostLines && V.frontThree ? V.frontThree() : game.rivals?.() || []).map((x) => x.i), on = r.filter((i) => e.plays.some((p) => p.i === i)).slice(0, 3), live = live0(e).size, early = (game.pan.turn || 0) <= 1, len = Math.min(1750, 560 + live * 5.4 + (e.news ? 650 : early ? 350 : 0)), /* 평범한 바퀴는 짧게, 산 백귀가 줄수록 더 짧게. 고·경고·족보가 걸린 바퀴만 길게 */ who = (on.length ? on : [...live0(e)]).slice(0, e.news || early ? 3 : 1), uids = new Set((e.got || []).map((x) => x.card.uid)), lead = new Set(); let hit = 0;
    for (const i of who) { const l = e.plays.filter((p) => p.i === i); lead.add(l[l.length - 1]); for (const p of l) if ([p.card.uid, p.flip?.uid, ...(p.takes || []), ...(p.flipTakes || [])].some((u) => uids.has(u))) lead.add(p); } /* 여러 순배를 돌면 족보 패를 집을 때와 마지막 한 번만 크게 */
    const soft = () => { const t = performance.now(); if (t - hit < 45) return false; hit = t; return true; };
    await V.lapFloor(e.plays, { lead, fast: () => queued != null, gone: () => game !== g || token !== my, extra: e.extra, away: e.away, len,
      slam(st, at) { const eat = st.takes.length > 0; if (st.big) { audio.slap(eat ? 0.6 : 0.4); if (eat) { vfx.ring?.(at.x, at.y, 130, 'red'); vfx.burst(at.x, at.y + 16, 5, 'soul', 11); } } else if (soft()) audio.slap(0.22); },
      took(st) { const p = ghostPt(st.i); if (st.big) { audio.take(); cellFlash(st.i); H._loom(st.i); vfx.ring?.(p.x, p.y, 84, 'gold'); } else cellFlash(st.i, 'brightness(1.8)'); for (const x of e.got || []) if (x.i === st.i && (x.card.uid === st.card.uid || st.takes.includes(x.card.uid))) H._took(x, p); },
    });
  },
  /** 자리: 지난 판을 이기면 선이라 못 판다. 지면 끝자리이고, 광이 있으면 고르는 창(openChoice)이 말한다. 판을 붙들지 않는다 */
  seat(e) {
    if (e.seat === 1 && !e.sell && game.round > 1) toast('지난 판을 이겨 네가 선이다', 1500);
    else if (!e.sell && !game.isFinal && game.sellSeat() !== 1 && (e.why === 'draw' || e.why === 'sold') && game.pan.hand.some(c => c.type === 'gwang'))
      toast(e.why === 'draw' ? '나가리 다음 판에는 광을 못 판다' : '광을 판 다음 판에는 다시 못 판다', 1800);
  },
  // ── 앞선 세 명: 진짜 패를 친다 ──
  async rivals(e) {
    const l = (e.come || e.ids).map((i) => game.ghosts[i]).filter(Boolean); if (!l.length) return; audio.whoosh();
    l.forEach((g, k) => later(k * 90, () => { const p = ghostPt(g.i); vfx.ring?.(p.x, p.y, 110, 'gold'); cellFlash(g.i, 'brightness(2.2) sepia(1) saturate(4)'); }));
    if (e.first && calmOpen() && !(game.pan.turn > 0)) { await nap(60); return; } // 첫 런: 판이 열릴 때는 얼굴만 밝힌다
    if (e.first) { if (!grannyOnce('firstRival', 'shock') && S.shook !== game.pan) toast(`앞선 백귀 — ${l.map((g) => (g.plan ? `${g.name}(${g.plan.name})` : g.name)).join(' · ')}`, 1900); } else popAt(l[0].plan ? `${l[0].plan.name}${josa(l[0].plan.name, '을').slice(l[0].plan.name.length)} 노린다` : '치고 올라온다', ghostPt(l[0].i), 30, 'jokbo');
    await nap(140);
  },
  /** 앞선 셋이 먹는 순간: 그 초상이 잠깐 커진다. 판 위와 오른쪽 아래 칸이 함께 */
  _loom(i) { for (const n of [gEls[i], $(`#threat .rv[data-i="${i}"] img`)]) if (n) { n.style.zIndex = 63; n.animate([{ scale: 1 }, { scale: 1.3, offset: 0.25 }, { scale: 1.3, offset: 0.65 }, { scale: 1 }], { duration: 520 / spd(), easing: 'ease-out' }).finished.then(() => (n.style.zIndex = ''), () => (n.style.zIndex = '')); } },
  /** 채 간 패의 뒤를 짧은 꼬리가 따른다 */
  _tail(from, to) { for (let k = 0; k < 3; k++) vfx.stream('soul', from, to, { delay: 50 + k * 34, dur: 280, size: 21 - k * 4, tint: 'gold', bend: 0, clear: false }); },
  async rivalTake(e) {
    const p = ghostPt(e.i), near = e.n >= e.of - 1; audio.take();
    if (e.from === 'floor') { const c = floorCard(e.card.uid); if (c) { const r = lrect(c); vfx.ring?.(r.cx, r.cy, 130, 'red'); c.classList.add('robbed'); await nap(150); H._tail({ x: r.cx, y: r.cy }, p); } await V.takeFloor?.([e.card.uid], e.i); } // 바닥패를 집어 가는 것이 보여야 한다
    else { const d = $('#deck'), r = lrect(d), n = el('div', 'flycard'); n.style.cssText = `left:${r.cx - 41}px;top:${r.cy - 61}px;width:82px;height:123px;background-image:url('${art(e.card.img || 'assets/cards/back.png')}')`; stage.appendChild(n); H._tail({ x: r.cx, y: r.cy }, p); n.animate([{ transform: 'scale(.7)', opacity: 0 }, { transform: 'scale(1)', opacity: 1, offset: 0.35 }, { transform: `translate(${p.x - r.cx}px, ${p.y - r.cy}px) scale(.3)`, opacity: 0.7 }], { duration: 330 / spd(), easing: 'cubic-bezier(.4,0,.7,.6)', fill: 'both' }); await wait(330); n.remove(); }
    cellFlash(e.i); H._loom(e.i); H._took(e, p); vfx.ring?.(p.x, p.y, near ? 120 : 84, near ? 'red' : 'gold'); await nap(90);
  },
  /** 앞선 백귀의 족보가 한 장 찼다 */
  _took(e, p) { const near = e.n >= e.of - 1; popAt(`${e.name} ${e.n}/${e.of}`, p, 44, (near ? 'red' : 'jokbo') + ' ink'); if (near && e.n < e.of) audio.intent?.(); },
  async rivalDone(e) {
    const g = game.ghosts[e.i], p = ghostPt(e.i); audio.alarm(); vfx.explosion(p.x, p.y, 190); shake(); cellFlash(e.i, 'brightness(3)'); popAt(`${e.name} 완성! +${fmt(e.pts)}점`, p, 46, 'red big ink', 90); toast(`${josa(g.name, '이')} ${josa(e.name, '을')} 맞췄다 — ${fmt(e.score)}점`, 1700); S.doneAt = performance.now(); if (chance(0.6)) granny('rivalDone', 'angry', 2800, { name: g.name }, 2); await nap(360);
  },
  /** 견제 성공: 내가 채 온 패가 날아가 족보를 두 동강 낸다 */
  async rivalBroken(e) {
    const g = game.ghosts[e.i], p = ghostPt(e.i), from = still('#cap-' + (e.card.type || 'pi')), n = (S.brk && S.brk.pan === game.pan ? S.brk.n : 0) + 1, big = e.warned || (!e.calm && !S.hurry && e.lost > 0 && n <= 2); S.brk = { pan: game.pan, n }; /* 한 판에 두 번까지만 크게. 스톱을 막은 것은 언제나 크게 */ vfx.stream('soul', { x: from.cx, y: from.cy }, p, { dur: 220, size: 26, tint: 'gold', clear: false }); audio.whoosh(); if (S.hurry && !big) { later(210, () => { vfx.explosion(p.x, p.y, 150); cellFlash(e.i, 'brightness(3.4)'); const c = gEls[e.i]; if (c) { c.classList.remove('warn', 'warn2'); kick(c, 'snapped'); later(700, () => c.classList.remove('snapped')); } if (!e.mute) popAt(`${e.name} 깨짐!`, p, 44, 'guard ink'); }); return; } /* 강탈과 겹쳐 터진다 */ await nap(210);
    audio.boom(0.35); /* 뒤이을 강탈보다 작게 */ vfx.explosion(p.x, p.y, big ? 230 : 150); vfx.burst(p.x, p.y, big ? 16 : 8, 'coin', 15); shake(big); cellFlash(e.i, 'brightness(3.4)'); gEls[e.i]?.classList.remove('warn', 'warn2'); const c = gEls[e.i]; if (c) { kick(c, 'snapped'); later(700, () => c.classList.remove('snapped')); }
    if (!big) { if (!e.mute) popAt(`${e.name} 깨짐!`, p, 44, 'guard ink'); audio.pang(1, 6, 0.7); await nap(220); return; }
    if (e.warned) flash(false); audio.pang(1, 8, 0.7); audio.gong(1); vfx.ring?.(p.x, p.y, 260, 'gold'); granny('rivalBroken', 'laugh', 3400, { name: g.name }, 3);
    await banner(`${josa(e.name, '이')} 깨졌다!`, [e.warned ? `${g.name}의 스톱을 막았다` : g.name, e.lost > 0 ? `모은 패 ${e.lost}장을 버린다` : '', e.stun > 0 ? `${e.stun}차례 쉰다` : ''].filter(Boolean).join(' · '), { ms: e.warned ? 1250 : 950, cls: 'scroll gold' });
  },
  async floorDrop(e) { e.cards.forEach((c, k) => later(120 + k * 40, () => audio.flip(false))); await V.dropFloor?.(e.cards, e.by); },
  async judgment(e) {
    const pt = ghostPt(e.i);
    cellFlash(e.i); vfx.ring?.(pt.x, pt.y, 150, 'gold');
    haptic(meta.settings.lowSpec || isReducedMotion() ? 8 : 16, 1);
    const thr = $('#threat');
    if (thr && !meta.settings.lowSpec && !isReducedMotion()) {
      thr.classList.remove('judge-pulse');
      void thr.offsetWidth;
      thr.classList.add('judge-pulse');
      setTimeout(() => thr.classList.remove('judge-pulse'), 260);
    }
    if (e.count > 1) { audio.seal?.(); popAt('기각! ' + e.count + '회', pt, 31, 'guard ink'); return; }
    audio.gong(1); audio.seal?.();
    await banner('최판관 · 기각!', e.name + '의 스톱 차단 · 이번 판 끝까지 고박 방어', { ms: 1050, cls: 'scroll gold' });
  },
  async ghostWarn(e) {
    if (game.guardBy() === 'pangwan') return;
    const i = e.ids[0], g = game.ghosts[i]; for (const k of e.ids) gEls[k]?.classList.add('warn'); if (!g) return; const first = S.warnPan !== game.pan; S.warnPan = game.pan; const {pay,charge} = game.ghostPay({ ...g, score: Math.max(g.score, game.ghostNeed(g)) });
    await freezeOn(i, { ms: first ? 350 : 130, tag: `${g.name} — 스톱 임박!`, sub: charge ? `지금 스톱하면 ${charge.name}의 고박 · 나는 0냥` : first ? `먼저 나면 ${fmt(pay)}냥을 뜯긴다` : '' }); audio.alarm(); if (first && !charge) { hurtFlash(); shake(); granny('warn', 'shock', 3000, { name: g.name }, 3); }
    const q = ghostPt(i); vfx.ring?.(q.x, q.y, 130, 'gold'); await nap(first ? 160 : 60);
  },
  /** 백귀가 고를 불렀다. 기다리지 않는다 */
  ghostGo(e) { if (e.late) later(300, () => { if (game.pan && game.pan.phase !== 'ended') ghostGo(e.list || [e]); }); /* 경고의 막이 다 걷힌 다음 */ else ghostGo(e.list || [e]); },
  /** 부적이 덱에서 손패를 더 뽑아 준다 */
  async draw(e) {
    const g = game, pan = g.pan, now = pan.hand, blank = !!e.blank || e.id === 'blank', d = blank ? { cx: S.at.x, cy: S.at.y } : lrect($('#deck')); S.soon = null; if (e.hand) pan.hand = e.hand; try { syncHand(); } finally { pan.hand = now; } // 뒤이은 보스 룰로 바뀔 손패가 미리 보이지 않게 그때의 손을 그린다
    const l = e.uids.map((u) => $(`#hand .card[data-uid="${u}"]`)).filter(Boolean), gap = Math.min(70, 160 / Math.max(1, l.length)), n = $('#hud-deck'); if (!blank) n.textContent = Math.max(0, +n.textContent - e.uids.length); /* 헛패는 덱에서 온 것이 아니다 */ audio.whoosh();
    pop(blank ? `폭탄 — 헛패 +${e.uids.length}장` : `${(TALISMAN_BY_ID[e.id] || {}).name || '덱'} — 손패 +${e.uids.length}장`, 762, 566, 'jokbo');
    l.forEach((m, k) => { const r = lrect(m), to = m.style.transform || 'none'; later(k * gap + 200, () => audio.flip(false)); m.animate([{ transform: `translate(${d.cx - r.cx}px, ${d.cy - r.cy}px) scale(.7)`, opacity: 0 }, { opacity: 1, offset: 0.2 }, { transform: `${to} translateY(-26px) scale(1.12)`, filter: `brightness(${blank ? 1.15 : 1.7})`, offset: 0.78 }, { transform: to, filter: 'none', opacity: 1 }], { duration: 280 / spd(), delay: (k * gap) / spd(), easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' }); });
    await nap(300 + gap * Math.max(0, l.length - 1));
  },
  /** 운수 월이 다음 달로 넘어간다: 왼쪽 위 팻말 옆에서 달 이름이 굴러 바뀐다 */
  async lucky(e) {
    for (const x of $$('.lucky-turn')) x.remove(); const tag = $$('#round-plate .rp-tags span').find((s) => /^운수/.test(s.textContent)), r = lrect(tag || $('#round-plate')); if (e.mute) { if (tag) tag.textContent = `운수 ${e.to}월`; return; }
    const t = el('div', 'lucky-turn', `운수 <i><b>${e.from}월</b><b>${e.to}월</b></i>`); t.style.left = r.x + 'px'; t.style.top = r.y + r.h + 4 + 'px'; t.style.setProperty('--t', 760 / spd() + 'ms'); stage.appendChild(t);
    if (tag) tag.textContent = `운수 ${e.to}월`; later(230, () => { audio.flip(true); vfx.ring?.(r.x + 60, r.y + r.h + 20, 130, 'gold'); }); later(780, () => t.remove()); await nap(260);
  },
  /** 백귀들이 이번 차례를 쉰다: 칸이 한 번 가라앉고 앞선 셋에 "쉰다" */
  async _calm() {
    audio.take(); game.alive.forEach((g) => gEls[g.i]?.animate([{ filter: 'none' }, { filter: 'brightness(.5) saturate(.2)', offset: 0.25 }, { filter: 'brightness(.5) saturate(.2)', offset: 0.7 }, { filter: 'none' }], { duration: 620 / spd() }));
    const l = (game.rivals?.() || []).slice(0, 3); for (const g of l) { const p = ghostPt(g.i); pop('쉰다', p.x, p.y + 6, 'guard'); } toast('백귀들이 이번 차례를 쉰다', 1100); await nap(260);
  },
  async tick(e) { await nap(150); $('#hud-deck').textContent = e.deck; hudHeld(); updateGhosts(); if (e.calm) await H._calm(); const now = V.myRank(); if (S.rank && now < S.rank) { audio.rankUp?.(); const q = lrect($('#hud-rank')); pop(`순위 상승! ${now}위`, q.cx, NY_Y, 'ny'); } S.rank = now; },
  async handSwap(e) {
    const d = lrect($('#deck')), kept = new Set(e.kept), drawn = new Set(e.drawn);
    // 패가 이미 새로 그려진 첫 차례에도 새 패를 다시 걷지 않는다.
    const old = $$('#hand .card').filter(c=>!kept.has(+c.dataset.uid)&&!drawn.has(+c.dataset.uid));
    audio.whoosh(); granny('handSwap', 'laugh', 2600);
    await Promise.all(old.map((c, k) => fly(c, { x: d.cx, y: d.cy }, { dur: 190, delay: k * 16, scaleTo: 0.6, remove: true }))); syncHand();
    const incoming = $$('#hand .card').filter(c=>drawn.has(+c.dataset.uid));
    const starts = incoming.map(c=>lrect(c));
    incoming.forEach((c,k)=>{ const r=starts[k]; const to = c.style.transform || 'none'; c.animate([{ transform: `translate(${d.cx - r.cx}px, ${d.cy - r.cy}px) scale(.6)`, opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: to, opacity: 1 }], { duration: 230 / spd(), delay: (k * 22) / spd(), easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'backwards' }); setTimeout(() => audio.flip(false), (k * 22) / spd()); });
    await nap(230 + Math.max(0,incoming.length-1)*22);
  },

  // ── 부적·돈·저주 ──
  async talisman(e) {
    if (e.fx === 'grow') { H._grow(e); return; } if (e.id === 'yut') { await H._yut(e); return; }
    const T = TALISMAN_BY_ID[e.id] || {}; const own = !e.mute && e.label !== T.name && !/^메아리/.test(e.label); const p = V.fireTalisman(e.uid, e.fx === 'guard' && !own && !e.mute ? (e.id === 'loom' || e.id === 'persimmon' ? '쉬어라!' : '막았다!') : '', 'red'); vfx.talismanFire?.(p.x, p.y, { rarity: T.rarity || 1 });
    if(!e.mute&&e.fx!=='curse')vfx.rite('guard',p,{n:T.rarity||1});
    if (e.fx === 'curse') { audio.curse?.(); vfx.ring?.(p.x, p.y, 200, 'purple'); if (chance(0.5)) granny('curse', 'shock', 2600); } else audio.talisman?.(S.chain ? S.chain + (S.beat = (S.beat || 0) + 1) : 0);
    const to = { card: { x: 640, y: 380 }, steal: S.at, nyang: nyPt() }[e.fx]; if (to) vfx.stream(e.fx === 'nyang' ? 'coin' : 'soul', p, to, { dur: 260, size: 17, tint: 'gold', clear: false });
    if (own) toast(e.label.replace(/(\S+)을\(를\)/, (_, w) => josa(w, '을')), 1500);
    if (e.id === 'strawdoll' && e.fx === 'guard') markBossRuleBreak();
    if (e.fx === 'guard' && !e.mute && chance(0.5)) granny('guard', 'laugh', 2600); if (S.chain) { const b = $('#chain-num'); if (b) { const q = lrect(b); vfx.stream('soul', p, { x: q.cx, y: q.cy }, { dur: 200, size: 18 + Math.min(10, S.chain), tint: 'gold', clear: false }); later(200, () => kick(b, 'fed')); } } await nap(150 * (S.rush || 1));
  },
  /** 자라는 부적: 살짝 부풀고 새 값이 떠오른다. 판 흐름을 기다리게 하지 않는다 */
  _grow(e) {
    const T = TALISMAN_BY_ID[e.id] || {}, info = game.talismanInfo?.(e.uid), num = /[+×]\s?[\d.,]+[점배]?/.exec((info && info.growth) || (e.label !== T.name && e.label) || ''); V.renderTalismans(); const n = taliEl(e.uid), p = V.talismanPt(e.uid);
    n?.animate([{ scale: '1' }, { scale: '1.22', filter: 'brightness(1.8)' }, { scale: '1' }], { duration: 420 / spd(), easing: 'cubic-bezier(.2,1.6,.4,1)' }); V.fireTalisman(e.uid, num ? num[0] : '자랐다', 'plus'); vfx.ring?.(p.x, p.y, 110, 'gold'); audio.plus?.(4);
  },
  /** 윷가락: 네 개가 던져져 또각또각 떨어지고 끗수가 크게 뜬다 (0.8초 안) */
  async _yut(e) {
    const p = V.fireTalisman(e.uid, '', ''), word = (/[도개걸윷모](?=\s|!|$|[+×·,—-])/.exec(e.label.replace('윷가락', '')) || [])[0]; const gain = (/[+×]\s?[\d.,]+[점배]?/.exec(e.label) || [''])[0]; audio.whoosh();
    for (let k = 0; k < 4; k++) { vfx.stream('soul', p, { x: 500 + k * 94, y: 350 + (k % 2) * 34 }, { delay: k * 45, dur: 230, size: 24, tint: 'gold', clear: false, bend: 0.25 }); later(230 + k * 45, () => audio.tack(k)); }
    await nap(370); const big = word === '모' || word === '윷'; const shownYut = banner(word ? `${word}!` : e.label, gain ? `윷가락 부적 ${gain}` : '윷가락 부적', { ms: 380, cls: 'small' }); vfx.ring?.(640, 350, big ? 420 : 240, 'gold'); if (big) { audio.jackpot(); vfx.burst(640, 350, 22, 'coin', 22); shake(); if (word === '모') granny('yutMo', 'laugh', 3000, {}, 3); } else audio.jokbo(); await shownYut;
  },
  /** 업둥이가 부적을 데려왔다: 하늘에서 툭 떨어져 빈 칸에 꽂힌다 */
  async talismanGain(e) {
    const t = e.talisman; V.renderTalismans(true); const n = taliEl(t.uid), p = V.talismanPt(t.uid), T = TALISMAN_BY_ID[t.id] || {}; audio.whoosh();
    n?.animate([{ translate: '0 -190px', rotate: '-24deg', opacity: 0 }, { opacity: 1, offset: 0.25 }, { translate: '0 0', rotate: '4deg', offset: 0.8 }, { translate: '0 0', rotate: '0deg' }], { duration: 380 / spd(), easing: 'cubic-bezier(.5,0,.9,.6)' });
    await nap(310); audio.seal?.(); shake(); V.fireTalisman(t.uid); vfx.talismanFire?.(p.x, p.y, { rarity: T.rarity || 1 }); toast(`${josa(T.name || '부적', '이')} 굴러들었다`, 1500); await nap(180);
  },
  /** Wave 6 (Duet W5d L-3 / Muse W5 L-5): 탐욕의 문 손패 하한 도달 대체 대가 1줄 알림 */
  gateFloorCost(e) {
    if (!e) return;
    const msg = e.kind === 'bok'
      ? `탐욕의 문 · 손패 하한(6장) 도달 — 대신 복전 ${e.amount} 소모`
      : `탐욕의 문 · 손패 하한(6장) 도달 — 대신 판돈 ${fmt(e.amount)}냥(10%) 소모`;
    toast(msg, 2800);
    hudHeld();
  },
  /** Wave 6b/6d (Balatro Spectral / Duet L-3): 제단 피칠 각인 판 종료 복전/냥 대가 알림 */
  altarCost(e) {
    if (!e) return;
    const name = TALISMAN_BY_ID[e.id]?.name || '부적';
    const msg = e.kind === 'mixed'
      ? `피칠 각인 · 「${name}」 대가 복전 -${e.amount} · -${fmt(e.nyangAmount)}냥`
      : e.kind === 'bok'
        ? `피칠 각인 · 「${name}」 대가 복전 -${e.amount}`
        : `피칠 각인 · 「${name}」 대가 -${fmt(e.amount)}냥`;
    toast(msg, 2200);
    hudHeld();
  },
  /** 부적이 사라진다: 맷돌이 갈아 먹음 · 곶감을 다 먹음 · 금기의 밤 깨짐 · 쓰고 탐 */
  async talismanGone(e) {
    const T = TALISMAN_BY_ID[e.id] || {}, name = T.name || '부적', n = taliEl(e.uid), p = V.talismanPt(e.uid), ms = (d) => d / spd();
    if (e.why === 'eaten') {
      const mill = (game.talismans || []).find((t) => t.uid === e.by || t.id === e.by), m = mill ? V.talismanPt(mill.uid) : { x: p.x - 70, y: p.y }; const mn = mill && taliEl(mill.uid); audio.reel(420); mn?.animate([0, -7, 7, -7, 7, -7, 0].map((r) => ({ rotate: r + 'deg' })), { duration: ms(480) });
      n?.animate([{ translate: '0 0', scale: '1', opacity: 1 }, { translate: `${(m.x - p.x) * 0.5}px 0`, scale: '.7 .95', rotate: '-12deg', opacity: 1, offset: 0.55 }, { translate: `${m.x - p.x}px 0`, scale: '.05 .5', rotate: '-26deg', opacity: 0 }], { duration: ms(460), easing: 'ease-in', fill: 'forwards' });
      await nap(420); audio.slap(0.7); vfx.burst(m.x, m.y, 14, 'soul', 14); vfx.ring?.(m.x, m.y, 170, 'red'); toast(`맷돌이 ${josa(name, '을')} 갈아 먹었다`, 1600); if ((T.rarity || 1) >= 3) granny('millAte', 'laugh', 3200, { name }, 3);
    } else if (e.why === 'spoiled') { n?.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0.7, translate: '0 4px', filter: 'grayscale(1)', offset: 0.4 }, { opacity: 0, translate: '0 26px', filter: 'grayscale(1)' }], { duration: ms(440), fill: 'forwards' }); audio.take(); toast(`${josa(name, '은')} 이제 빈 줄만 남았다`, 1600); granny('spoiled', 'calm', 3000, {}, 2); await nap(420); }
    else if (e.why === 'broken') {
      const isGeum = e.by === 'geum';
      if (!isReducedMotion()) n?.animate([{ opacity: 1, scale: '1' }, { opacity: 0.9, scale: isGeum ? '1.16' : '1.08', filter: isGeum ? 'brightness(2.2) sepia(.7) saturate(3)' : 'brightness(1.9) contrast(1.6)', offset: 0.35 }, { opacity: 0, scale: '.55', translate: '0 22px', filter: 'grayscale(1)' }], { duration: ms(500), fill: 'forwards' });
      if (isGeum) {
        audio.boom?.();
        if (!meta.settings.lowSpec && !isReducedMotion()) shake();
        vfx.ring?.(p.x, p.y, 210, 'gold');
        if (!meta.settings.lowSpec) vfx.burst?.(p.x, p.y, 16, 'soul', 14);
        if (!isReducedMotion()) haptic([14, 20, 26], 2);
      } else {
        audio.slap(0.6);
        vfx.ring?.(p.x, p.y, 140, 'red');
      }
      toast(isGeum ? `금간 각인 수명 만료! 「${name}」이(가) 산산이 부서졌다` : `${josa(name, '이')} 금이 가 부서졌다`, isGeum ? 2600 : 1700);
      await nap(440);
    } else {
      n?.animate([{ filter: 'none', opacity: 1 }, { filter: 'brightness(2.6) sepia(1) saturate(4)', offset: 0.35 }, { filter: 'brightness(.1)', opacity: 0, translate: '0 -16px' }], { duration: ms(480), fill: 'forwards' }); vfx.talismanFire?.(p.x, p.y, { rarity: T.rarity || 1, big: true }); audio.talisman?.(0); toast(`${josa(name, '이')} 타서 재가 되었다`, 1500); await nap(440);
    }
    V.renderTalismans(true);
  },
  /** 해골이 눈을 뜬다: 강탈이 세진다 */
  async skull(e) {
    const s = $$('#skulls .sk')[e.n - 1], r = lrect(s || $('#score-plate')), hal = e.pct % 10 ? `${Math.floor(e.pct / 10)}할 ${e.pct % 10}푼` : `${e.pct / 10}할`; audio.boom(); shake(true); flash(true); vfx.explosion(r.cx, r.cy, 200); vfx.flameLine(r.cx - 34, r.cy + 22, 68, 3, 84, 900); vfx.ring?.(r.cx, r.cy, 300, 'red'); s?.classList.add('on');
    s?.animate([{ scale: '1' }, { scale: '1.9', filter: 'brightness(2.4)' }, { scale: '1' }], { duration: 620 / spd(), easing: 'cubic-bezier(.2,1.5,.4,1)' }); if (!grannyOnce('firstSkull', 'laugh', 3600, { n: e.n })) granny('skull', 'laugh', 2800, { n: e.n }, 2); await banner('해골이 눈을 떴다!', `강탈이 ${hal} 세진다`, { ms: 760, cls: 'small' });
  },
  async pay(e) { const p = nyPt(), node = $('#hud-nyang'); const to = e.ghost != null ? ghostPt(e.ghost) : { x: p.x, y: -40 }; for (let k = 0; k < 8; k++) vfx.stream('coin', p, to, { delay: k * 28, dur: 380, size: 18, clear: false }); audio.coin(); node.classList.add('losing'); later(700, () => { node.classList.remove('losing'); renderHud(); }); pop(`${e.label} -${fmt(e.amount)}냥`, p.x - 40, NY_Y, 'ny red'); await nap(260); },
  async interest(e) { if(e.src==='firstPpuk')return; if (BONUS_BY_ID[e.src] || S.chain > 0) { await FX.play('nyang', { ...e, by: e.src }, { got: e.amount }); return; } const p = nyPt(); const t = (game.talismans || []).find((x) => x.id === e.src); const from = t ? V.talismanPt(t.uid) : { x: 640, y: 380 }; for (let k = 0; k < 7; k++) vfx.stream('coin', from, p, { delay: k * 30, dur: 360, size: 18, clear: { rx: 72, ry: 24, dy: 0 }, onDone: () => audio.coin(k * 5) }); await nap(260); pop(`${e.label || '이자'} +${fmt(e.amount)}냥`, p.x - 40, NY_Y, 'ny'); renderHud(); await nap(160); },
  async curse(e) { audio.curse?.(); hurtFlash(); vfx.ring?.(640, 380, 520, 'purple'); granny('curse', 'shock', 3000, {}, 3); await banner(`${e.label}!`, '저주패 한 장이 주머니에 숨었다 — 굿당에서 태워라', { ms: 1100, cls: 'small' }); },

  // ── 보스 룰 ──
  async boss(e) {
    aimBoss(e);
    const rpBoss = $('#round-plate .rp-boss');
    if (rpBoss) {
      rpBoss.classList.remove('boss-cast-telegraph');
      void rpBoss.offsetWidth;
      rpBoss.classList.add('boss-cast-telegraph');
      later(280, () => rpBoss.classList.remove('boss-cast-telegraph'));
    }
    haptic(18);
    const b = e.boss, origin=bossSource(b), from=origin||{x:640,y:115}, first = S.bossPan !== game.pan; S.bossPan = game.pan; const beam = (to, o = {}) => vfx.stream('soul', from, to, { dur: 240, size: 22, clear: false, ...o }); if(origin) cellFlash(game.bossGhost.i, 'brightness(2.8) saturate(1.8)'); vfx.ring?.(from.x, from.y, 175, 'purple'); vfx.burst(from.x, from.y, 10, 'soul', 12);
    const at = (uid) => { const n = uid != null && floorCard(uid); const r = n && lrect(n); return r ? { x: r.cx, y: r.cy } : { x: 640, y: 380 }; }; const uidOf = (c) => (c && c.uid != null ? c.uid : c); let sub = b.ruleDesc, act = async () => {};
    if (e.rule === 'iron') {
      const tag = {jjok:'쪽',ttadak:'따닥',bomb:'폭탄',sseul:'판쓸',ppukEat:'뻑 먹기',bonus:'보너스패',bell:'방울',set:'세트'}[e.blockedKind];
      const text = tag ? tag + ' · 강탈 차단' : '강탈 차단';
      sub = e.left ? '쇠귀의 빗장 1개 남음' : '빗장 해제 · 다음부터 강탈 가능';
      const p = piPt(), broke = !e.left;
      beam(p, { tint: broke ? 'gold' : 'red' });
      (audio.bossCastFx ? audio.bossCastFx('iron', broke) : audio.deny());
      vfx.ring?.(p.x, p.y, broke ? 260 : 200, broke ? 'gold' : 'red');
      vfx.burst(p.x, p.y, broke ? 18 : 12, broke ? 'coin' : 'soul', 14);
      if (broke) {
        flash(); shake(true);
        haptic([15, 20, 25], 2);
        markBossRuleBreak();
      } else shake();
      pop(broke ? '빗장 파괴!' : '강탈 차단', p.x, p.y - 78, broke ? 'jokbo' : 'red');
      if (e.blockedKind === 'sseul') { toast(sub,1700); await nap(200); }
      else await banner(text,sub,{ms:Math.max(880,680*spd()),cls:'small'});
      syncFloor(); renderCaps(); return;
    } else if (e.rule === 'sleepTalisman') { sub = `${josa(e.name, '이')} 홀려 잠들었다`; act = async () => { const p = V.talismanPt(e.uid); beam(p); await nap(220); vfx.ring?.(p.x, p.y, 210, 'purple'); vfx.ring?.(p.x, p.y, 130, 'red'); vfx.burst(p.x, p.y, 14, 'soul', 14); V.renderTalismans(true); V.fireTalisman(e.uid, '잠들었다', 'red'); }; }
    else if (e.rule === 'taxSteal') { sub = `강탈한 피에서 ${fmt(e.seized)}피를 떼어 갔다`; act = async () => { const p = piPt(); vfx.ring?.(p.x, p.y, 190, 'red'); for (let k = 0; k < 10; k++) vfx.stream('pi', p, from, { delay: k * 28, dur: 320, size: 19, clear: false }); if (!e.linked) setPi(e.pi); pop(`세금 -${fmt(e.seized)}피`, p.x, p.y - 94, 'red'); await nap(240); }; }
    else if (e.rule === 'drown') { sub = '바닥패 한 장이 물에 잠겼다'; act = async () => { const p = at(e.uid); beam(p); await nap(200); vfx.ring?.(p.x, p.y, 210, 'purple'); vfx.burst(p.x, p.y, 14, 'soul', 13); floorRipple(p, 0.9); await V.takeFloor?.([e.uid], bossI()); }; }
    else if (e.rule === 'faceless') { sub = `손패 ${e.uids.length}장의 얼굴이 지워졌다`; act = async () => { for (const u of e.uids) { const n = $(`#hand .card[data-uid="${u}"]`); if (!n) continue; const r = lrect(n); beam({ x: r.cx, y: r.cy }); later(150, () => vfx.ring?.(r.cx, r.cy, 135, 'purple')); n.animate([{ scale: '1 1' }, { scale: '.05 1.1' }, { scale: '1 1' }], { duration: 300 / spd() }); } await nap(150); syncHand(); audio.flip(false); }; }
    else if (e.rule === 'hideFloor') { sub = '바닥패가 어둠에 가려졌다'; act = async () => { const p = at(e.uid); beam(p); await nap(190); vfx.ring?.(p.x, p.y, e.uid != null ? 210 : 440, 'purple'); vfx.burst(p.x, p.y, 12, 'soul', 13); floorRipple(p, 0.85); syncFloor(); const n = e.uid != null && floorCard(e.uid); if (n) n.animate([{ scale: '.05 1.1' }, { scale: '1 1' }], { duration: 150 / spd() }); audio.flip(false); }; }
    else if (e.rule === 'swapHand') { sub = `${e.from.name} → ${e.to.name}`; act = async () => { const n = $(`#hand .card[data-uid="${e.from.uid}"]`); if (n) { const nr = lrect(n); vfx.ring?.(nr.cx, nr.cy, 150, 'purple'); await fly(n, from, { dur: 260, scaleTo: 0.4, remove: true }); } syncHand(); const m = $(`#hand .card[data-uid="${e.to.uid}"]`); if (m) { const r = lrect(m); m.animate([{ transform: `translate(${from.x - r.cx}px, ${from.y - r.cy}px) scale(.4)` }, { transform: m.style.transform || 'none' }], { duration: 240 / spd(), easing: 'cubic-bezier(.2,.8,.3,1)' }); vfx.ring?.(r.cx, r.cy, 145, 'red'); await nap(200); } }; }
    else if (e.rule === 'flipFloor') { sub = `바닥패 ${e.changes.length}장이 둔갑했다`; act = async () => { for (const c of e.changes) { const p = at(uidOf(c.from)); beam(p); later(170, () => { vfx.ring?.(p.x, p.y, 200, 'purple'); vfx.burst(p.x, p.y, 10, 'soul', 12); floorRipple(p, 0.8); }); } await nap(190); await Promise.all([V.takeFloor?.(e.changes.map((c) => uidOf(c.from)), bossI()), V.dropFloor?.(e.changes.map((c) => c.to), e.changes.map(() => bossI()))]); }; }
    else if (e.rule === 'burnPi') { sub = `내 피 ${fmt(e.burned)}장이 불탔다`; act = async () => { const p = piPt(), r = lrect($('#cap-pi')); beam(p, { tint: 'red' }); await nap(210); vfx.explosion(p.x, p.y, 220); vfx.ring?.(p.x, p.y, 220, 'red'); vfx.flameLine(r.x, r.y + 20, r.w, 8, 65, 820); setPi(e.pi); pop(`-${fmt(e.burned)}피`, p.x, p.y - 94, 'red'); }; }
    (audio.bossCastFx ? audio.bossCastFx(e.rule) : audio.hurt()); shake(); const go = act();
    if (first && calmOpen() && !(game.pan.turn > 0)) { await go; await nap(120); } /* 첫 런: 등장 장면이 방금 그 룰을 말했다 */ else if (first) await Promise.all([go, banner(`${b.name}의 ${b.ruleName}!`, sub, { ms: 860, cls: 'small' })]); else { toast(`${b.ruleName} — ${sub}`, 1400); await go; await nap(120); }
    syncFloor(); renderCaps();
  },

  // ── 고 / 스톱 / 판의 끝 ──
  async gostop(e) {
    renderBattle(); trialCast();
    if (game?.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto) return;
    if(e.canStop===false&&game.boss?.rule==='mustGo'){cast(game.boss,'mustGo',[centre($('#score-plate'))]);audio.bossCastFx?.('mustGo');}
    else if(e.canStop===true&&game.boss?.rule==='mustGo'){markBossRuleBreak();}
    await Promise.all([nap(120), warmScroll(), nap(34).then(() => prepGoStop(e))]); openGoStop(e); V.jeer?.(14, 700); maybeTut('gostop'); },
  async go(e) {
    if (e.yeomraFinale) { hideOverlays(); renderScore(e.score); return; }
    const bigGo = (n) => { $('#banner .banner-main').style.fontSize = Math.min(116, 40 + (n - 1) * (n > 5 ? 10 : 8)) + 'px'; }; // 고마다 글씨가 자란다
    hideOverlays(); const n = e.go; haptic([18, 22, 32]); goShadow(n); await goBeat(n); V.jeer?.(26, 500); audio.gong(n); audio.heat?.(Math.min(3, n)); bgmLayer(n); flash(true); shake(true); granny(n >= 4 ? 'greed' : 'go', n >= 4 ? 'shock' : 'laugh', 3000, { n }, 3); vfx.setEmbers(Math.min(0.5, 0.08 + n * 0.07));
    (S.asleep || []).forEach((i, k) => later(320 + k * 170, () => { const g = game.ghosts[i]; if (!g || g.state !== 'alive' || g.stun > 0) return; const p = ghostPt(i); audio.tack(k); H.crowd({ id: i, say: '깨어났다!' }); vfx.ring?.(p.x, p.y, 130, 'red'); $(`.rv[data-i="${i}"]`)?.classList.add('woke'); })); S.asleep = [];
    if (n >= 2 && !game.bossActive) audio.bgm('tension'); renderScore(e.score); /* 판 전체는 아직 그리지 않는다: 뒤이어 백귀 차례가 오면 결과가 먼저 보인다 */ vfx.heat?.(Math.min(3, n)); vfx.ring?.(640, 330, 480 + n * 60, 'red'); vfx.burst(640, 330, 12 + n * 4, 'soul', 20); const inYeomraBoss = !!(game.yeomraP2 || game.trueYeomraP2); if (n >= 3 && !inYeomraBoss) { vfx.explosion(400, 330, 200); vfx.explosion(880, 330, 200); } if (n >= 5 && !inYeomraBoss) { for (let k = 0; k < Math.min(4, n - 3); k++) later(110 + k * 90, () => { const x = k % 2 ? 980 - k * 40 : 300 + k * 40; vfx.explosion(x, 250 + (k >> 1) * 150, 190 + n * 14); vfx.burst(x, 260, 6 + n, 'coin', 18 + n); }); }
    const sc = e.score || game.score(), more = game.askNeed && sc.own != null ? Math.max(1, game.askNeed() - sc.own) : 0; const yAuto = !!(game.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto); const tyFall = !!(game.trueYeomraP2?.stage === 'fall'); const goMs = yAuto ? 460 : tyFall ? 520 : ([0, 900, 820, 800, 820, 860][n] || 900); /* 여러 번 이어 부를수록 크기로 키우고 시간은 늘리지 않는다 */ const goSub = yAuto ? `배수 ×${fmt(sc.mult)} — 신내림 고속 오토 · 주술 역살 폭주!` : tyFall ? `배수 ×${fmt(sc.mult)} — 무간 추락 가속 ×${(game.trueYeomraP2.speed || 1).toFixed(1)}!` : (more ? `배수 ×${fmt(sc.mult)} — 내 점수를 ${fmt(more)}점 더 못 올리면 고박이다` : `배수 ×${fmt(sc.mult)} — 점수를 더 못 올리면 고박이다`); await Promise.all([banner(`${n}고!`, goSub, { ms: goMs, cls: n >= 4 || yAuto || tyFall ? 'gohot' : '' }), bigGo(n), swell(Math.min(1.4, 1 + (n - 1) * 0.1), goMs)]);
  },
  async stop(e) {
    hideOverlays(); trialCast(); calmDown(); if (game?.round === 1 && !game.loop) haptic([18, 22, 34], 2); else haptic([20, 24, 36], 2); if (!meta.settings.lowSpec && meta.settings.flash !== false) vfx.ring?.(640, 340, 300, 'gold'); const mine = () => { if (!e.auto || e.score.own == null) return; const w = $('#stop-why'); w.textContent = `${autoWhy()} 스톱 · 내 점수 ${fmt(e.score.own)}점`; w.hidden = false; $('#score-plate').classList.remove('locked'); }; mine(); await bakSlam(e); const loot = bakLoot(e); try { await countCascade(e); } finally { loot(); } renderScore(e.score); mine(); renderHud(); updateGhosts();
    // Duet r290 M3-b: 스톱으로 중간 보스를 파산시켰을 때도 격파 연출 보장 (결승 전용 컷신과 비중복)
    const down = !game.isFinal && e.boss ? (e.bankrupt || []).map((i) => game.ghosts[i]).find((g) => g?.bossId === e.boss) : null;
    if (game._nemesisTarget?.name && !game._nemesisAvengedShown) {
      const hitNem = (e.bankrupt || []).map((i) => game.ghosts[i]).find((g) => g?.name === game._nemesisTarget.name);
      if (hitNem) {
        game._nemesisAvengedShown = true;
        audio.seal?.();
        toast(`원한 설욕!! ${hitNem.name} 파산 — 제패 시 +150 공덕`, 3000);
      }
    }
    if (down) {
      const p = ghostPt(down.i);
      haptic([24, 20, 44], 2);
      bossTurningPoint('player');
      vfx.rite('break', p, { rule: game.boss?.rule });
      vfx.explosion(p.x, p.y, 190);
      shake(true);
      audio.boom();
      if (!meta.settings.lowSpec) await hitstop(65 / spd());
      granny('bossDown', 'laugh', 3400, { name: down.name }, 3);
      toast(`${josa(down.name, '이')} 쓰러졌다!`, 1600);
      await nap(520);
    }
  },
  async halfGoal(e) {
    audio.gong?.(0); audio.coin?.(2); haptic([12, 16, 20], 1);
    if (!meta.settings.lowSpec) {
      vfx.ring?.(640, 320, 420, 'gold');
      vfx.burst(640, 320, 22, 'coin', 18);
    }
    granny('목표의 절반을 넘겼구나! 기세를 몰아 끝까지 밀어붙여라.', 'laugh', 3400, {}, 3);
    const goalLabel = game?.hunt ? '염라까지' : '10판 목표까지';
    await banner('목표 절반 돌파!', `누적 ${e.pct}% 달성 · ${goalLabel} ${trialNumber(e.left)}냥 남음`, { ms: 1350, cls: 'scroll gold' });
  },
  async nearGoal(e) {
    audio.gong?.(1); audio.coin?.(4); haptic([18, 28, 36], 2);
    if (!meta.settings.lowSpec) {
      vfx.ring?.(640, 320, 520, 'gold');
      vfx.ring?.(640, 320, 360, 'red');
      vfx.burst(640, 320, 28, 'coin', 20);
    }
    granny('거의 다 왔다! 한 끗 차이다, 다음 판에 끝장을 보자꾸나!', 'shock', 3600, {}, 3);
    const goalLabel = game?.hunt ? '염라까지' : '10판 목표까지';
    await banner('목표 코앞!', `누적 ${e.pct}% · ${goalLabel} 단 ${trialNumber(e.left)}냥 — 한 판만 더!`, { ms: 1450, cls: 'scroll gold' });
  },
  async ghostStop(e) {
    if (!S.prac) renderScore(game.score()); /* 마지막에 먹은 패의 점수까지. 요약표와 점수판이 같은 수를 말한다 */ hideOverlays(); calmDown(); gEls[e.ghost]?.classList.add('warn'); await freezeOn(e.ghost, { ms: 460, tag: `${e.name} — 스톱!`, sub: `${raised() ? '내가 멈추기 전에 ' : ''}${e.score}점으로 먼저 났다` });
    if (e.charge) {
      const v=e.charge;
      await ghostWin(e, ()=>{
        const a=ghostPt(v.i), b=ghostPt(e.ghost); audio.coin();
        cellFlash(v.i,'brightness(2)');
        for(let k=0;k<10;k++) vfx.stream('coin',a,b,{delay:k*34,dur:520,size:17,clear:false});
      },2500);
      hudHeld(); return;
    }
    if (!audio.ghostWin) audio.fail(); shake(true); flash(true); hurtFlash(); granny(e.dokbak ? 'dokbak' : 'ghostStop', 'angry', 3800, { m: e.pay, name: e.name }, 4);
    const hn = nyPt(), node = $('#hud-nyang'), had = e.had ?? game.nyang + e.pay, p = { x: 308, y: 300 }; const paid = () => { audio.coin(); const cn = Math.min(34, 12 + Math.round(Math.log10(Math.max(10, e.pay)) * 5)); for (let k = 0; k < cn; k++) vfx.stream('coin', hn, p, { delay: k * 24, dur: 520, size: 21, clear: false });
    node.classList.add('losing'); roll(node, had, Math.max(0, had - e.pay), 850); setTimeout(() => node.classList.remove('losing'), 1500 / spd()); };
    await ghostWin(e, paid, firstTime('ghostWin') ? 2500 : 2100); if (S.prac) S.holdNy = Math.max(0, had - e.pay); hudHeld(); // 연습판은 엔진이 돈을 이미 돌려놓았다. 물러 줄 때까지 잃은 채로 둔다
  },
  /** 연습판에서 졌다: 할머니가 까닭을 짚고 돈을 물러 준다. 정산 창은 열지 않고 afterTurn 이 진짜 1라운드를 연다 */
  async practiceLost(e) {
    hideOverlays(); calmDown(); hushGranny(); await practiceBack(e, S.holdNy ?? game.nyang); S.holdNy = null; renderHud();
  },
  /** 고를 외친 뒤 백귀가 먼저 났는데 귀문 반전부가 뒤집는다 (run 이 부적 소식 앞에 끼워 넣는다) */
  async gate(e) {
    const g = game.ghosts[e.ghost]; if (!g) return; hideOverlays(); gEls[e.ghost]?.classList.add('warn'); await freezeOn(e.ghost, { ms: 420, tag: `${g.name} — 스톱!`, sub: '내가 멈추기 전에 먼저 났다' });
    S.holdNy = null; await gateFlips(e); if (game.pan.go >= 2 && !game.bossActive) audio.bgm('tension'); else bgmBattle(); bgmLayer(game.pan.go); vfx.heat?.(Math.min(3, game.pan.go)); granny('gateFlip', 'laugh', 4200, { name: g.name }, 4);
  },
  async revive() { calmDown(); audio.jackpot(); flash(); vfx.ring?.(640, 330, 620, 'gold'); granny('thread', 'shock', 4000, {}, 4); for (let k = 0; k < 14; k++) vfx.stream('coin', { x: 640, y: 740 }, { x: 400 + Math.random() * 480, y: 60 }, { delay: k * 40, dur: 620, size: 22, clear: false }); await banner('삼신 실타래!', '끊어진 명줄이 다시 이어졌다', { ms: 1500 }); renderHud(); },
  async nagari(e) {
    if (!S.prac) renderScore(game.score()); hideOverlays(); calmDown();
    if (e.why === 'gobak') { const quiet = !!(meta.settings.lowSpec || isReducedMotion()); haptic(quiet ? 10 : [12, 8, 24, 16], 2); audio.fail(); shake(true); hurtFlash(); flash(true); granny('gobak', 'angry', 3800, {}, 4); await banner('고박!', '고를 외치고 점수를 못 올렸다 — 수금 없이 판이 깨졌다', { ms: 1500, cls: quiet ? '' : 'fx-special-hit' }); }
    else if (e.why === 'mustGo') { audio.fail(); granny('nagari', 'angry', 3000, {}, 3); await banner('염라의 심판', `${game.needGo ? game.needGo() : 2}고를 채우지 못해 수금이 막혔다`, { ms: 1400 }); }
    else { audio.gong?.(0); granny('nagari', 'calm', 3000, {}, 3); await banner('나가리', e.next > 1 ? `아무도 나지 못했다 — 다음 판은 ${e.next === 2 ? '두' : fmt(e.next)} 배!` : e.gaepyeong > 0 ? `아무도 나지 못했다 — 개평 +${fmt(e.gaepyeong)}냥` : '아무도 나지 못했다', { ms: e.next > 1 ? 1400 : 1100 }); if (e.gaepyeong > 0) { audio.coin(); renderHud(); } }
  },
  /** 나가리 뒤의 판: 묵은 판돈이 얹혀 배수로 시작한다 */
  async _carryX(e) {
    const p = lrect($('#score-plate')); audio.gong(2); audio.boom(); shake(true); vfx.explosion(640, 330, 280); for (let k = 0; k < 14; k++) vfx.stream('coin', { x: 640, y: 330 }, { x: p.cx, y: p.cy }, { delay: 260 + k * 26, dur: 420, size: 20, clear: false }); later(700, () => { kick($('#score-plate'), 'bump'); vfx.ring?.(p.cx, p.cy, 200, 'gold'); audio.pang(2, 10, 0.6); });
    await banner(e.x === 2 ? '이번 판 두 배!' : `이번 판 ${fmt(e.x)}배!`, e.x > 2 ? `나가리가 이어졌다 — 누가 나든 ${fmt(e.x)}배` : '지난 판이 나가리였다 — 누가 나든 두 배', { ms: 1300 });
  },
  /** 패를 한 장씩 판 가운데에 내리친다. from 은 떠나는 자리. 거두는 함수를 돌려준다 */
  async _slam(cards, from, gap = 170) {
    const l = [], w = 96, x0 = 640 - ((cards.length - 1) * w) / 2; for (const [k, c] of cards.entries()) {
      const n = $(`#hand .card[data-uid="${c.uid}"]`), r = from || (n && lrect(n)) || { cx: 640, cy: 660 }, f = el('div', 'flycard linkcard'), x = x0 + k * w; f.style.cssText = `left:${x - 41}px;top:394px;width:82px;height:123px`; f.style.backgroundImage = V.makeCard(c).style.backgroundImage; stage.appendChild(f); l.push(f); if (n) n.style.visibility = 'hidden'; audio.whoosh();
      f.animate([{ transform: `translate(${r.cx - x}px, ${r.cy - 455.5}px) scale(.7)` }, { transform: 'translate(0, -46px) scale(1.5)', offset: 0.6 }, { transform: `rotate(${k % 2 ? 2 : -2}deg) scale(1.1)` }], { duration: 230 / spd(), fill: 'forwards', easing: 'cubic-bezier(.4,0,.8,.5)' }); await nap(230); audio.slap(Math.min(1, 0.6 + k * 0.13)); audio.tack(4 + k * 3); vfx.ring?.(x, 455, 130 + k * 26, 'gold'); vfx.burst(x, 466, 8 + k * 3, 'soul', 14); shake(k === cards.length - 1); await nap(gap - k * 25);
    }
    return () => { for (const f of l) { f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 / spd(), fill: 'forwards' }); setTimeout(() => f.remove(), 180 / spd()); } for (const c of cards) { const n = $(`#hand .card[data-uid="${c.uid}"]`); if (n) n.style.visibility = ''; } };
  },
  /** 총통: 첫 손에 같은 달 넉 장. 넉 장을 하나씩 내리쳐 보이고 손으로 돌려준다. 바로 뒤에 고·스톱 창이 온다 */
  async chongtong(e) {
    hideOverlays(); const off = await H._slam(e.uids.map((u) => game.pan.hand.find((c) => c.uid === u)).filter(Boolean)); vfx.explosion(640, 380, 420); audio.jackpot(); vfx.burst(640, 380, 30, 'coin', 24); if (meta.settings.flash) flash(true); shake(true);
    await banner('총통!', `첫 손에 ${e.month}월 넉 장 — ${e.pts}점${game.pan.phase === 'gostop' ? ', 바로 날 수 있다' : '을 얹고 시작한다'}`, { ms: 1500 }); off(); await nap(160);
  },
  /** 세 번 뻑: 싸 놓은 무더기가 차례로 울리고, 셋째에서 터진다 */
  async sampuk(e) {
    const m = [...new Set(game.pan.floor.filter((c) => c.ppuk).map((c) => c.month))];
    for (let k = 0; k < 3; k++) { const l = game.pan.floor.filter((c) => c.ppuk && c.month === m[k]).map((c) => floorCard(c.uid)).filter(Boolean), r = l[0] && lrect(l[0]), x = r ? r.cx : 640 + (k - 1) * 150, y = r ? r.cy : 380; for (const n of l) n.animate([{ scale: 1 }, { scale: 1.3, offset: 0.35 }, { scale: 0.95, offset: 0.7 }, { scale: 1 }], { duration: 260 / spd() }); audio.slap(0.6 + k * 0.2); audio.gong(1 + k); vfx.ring?.(x, y, 200 + k * 60, 'purple'); vfx.burst(x, y, 10 + k * 6, 'soul', 16); shake(k === 2); await nap(300 + k * 60); }
    vfx.explosion(640, 380, 400); audio.jackpot(); vfx.burst(640, 380, 28, 'coin', 24); if (meta.settings.flash) flash(true); await banner('세 번 뻑!', `한 판에 세 번 쌌다 — 싸고도 ${e.pts}점을 얹는다`, { ms: 1500 });
  },
  async overtime() { /* 다음 판 시작 때 안내 */ },
  async loop(e) {
    vfx.rite('finish',{x:640,y:350},{n:e.loop*5}); audio.jackpot(); audio.gong?.(2); haptic([12, 40, 12], 2); flash();
    for (const elNode of [$('#table-wager'), $('#round-plate')]) {
      if (!elNode) continue;
      elNode.classList.remove('loop-ascend'); void elNode.offsetWidth; elNode.classList.add('loop-ascend');
      later(300, () => elNode.classList.remove('loop-ascend'));
    }
    for (const [x, y, d] of [[260, 200, 0], [1020, 200, 160], [640, 160, 320]]) later(d, () => { vfx.explosion(x, y, 260); vfx.burst(x, y, 18, 'coin', 24); });
    await banner(`백귀야행 ${e.loop}회 제패!`, '더 독한 백귀 아흔아홉이 몰려온다', { ms: 1700 });
  },
  // 조기 결승 진출. 저승길에서는 다음 판에 만나는 보스의 이름을 보여 준다.
  async yeomra(e) {
    if (!e.early) return;
    calmDown();
    if (!game.trialBoss) return yeomraFalls(e.gift);
    hideOverlays(); hushGranny(); $('#toast').hidden = true;
    audio.jackpot(); vfx.ring?.(640,335,650,'gold');
    const reward = e.gift?.length ? ' · 전설 부적 1장 선택' : '';
    await banner('결승 직행! ' + game.trialBoss.name,'다음 판 백귀 99명 · 목표 ' + trialNumber(game.finalGoal.target) + '냥' + reward, {ms:Math.max(2000,1400*spd()),cls:'scroll gold'});
  },
  async sweep(e) { calmDown(); await sweepGift(e.gift); },
  async yeomraP2Enter(e) { calmDown(); keepRun(); await playYeomraP2Enter(e); syncYeomraEnemyTray(); },
  async yeomraPlay(e) { await playYeomraPlay(e, renderBattle); },
  async yeomraSal(e) { bossTurningPoint('boss'); await playYeomraSal(e); },
  async yeomraSalBlocked(e) { bossTurningPoint('player'); await playYeomraSalBlocked(e); },
  async halmaeRescue(e) { keepRun(); bossTurningPoint('player'); await playHalmaeRescue(e); },
  async yeomraShatter(e) { calmDown(); await playYeomraShatter(e); },
  async trueYeomraIntro(e) { calmDown(); keepRun(); await playTrueYeomraIntro(e); },
  async trueYeomraEnter(e) { calmDown(); keepRun(); await playTrueYeomraEnter(e); },
  async trueYeomraCombo(e) { bossTurningPoint('boss'); await playTrueYeomraCombo(e); },
  async trueYeomraHit(e) { if (e.crit || e.jokboBlast) bossTurningPoint('player'); await playTrueYeomraHit(e); },
  async trueYeomraRealm(e) { await playTrueYeomraRealm(e); },
  async trueYeomraFinale(e) { calmDown(); await playTrueYeomraFinale(e); },
  async panEnd(e) { keepRun(); await openPanEnd(e); },
  async gameOver(e) {
    const bossWin = !!(e.win && (game?.yeomraP2?.stage === 'shatter' || game?.trueYeomraP2?.stage === 'defeated'));
    calmDown(); hideOverlays(); syncYeomraP2(); syncTrueYeomra(); syncYeomraEnemyTray(); keepRun();
    await nap(bossWin ? 1450 : e.win ? 750 : 900);
    openResult();
  },
};

// ───────────────────────── 재생 ─────────────────────────
/** 자잘한 이벤트는 앞엣것이 끝나길 기다리지 않고 조금씩 엇갈려 시작한다. 값은 다음 것까지의 틈 */
const LIGHT = { held: 90, ghostGo: 120, aimDrop: 110, crowd: 0, talisman: 110, set: 120, talismanGain: 160, stakes: 0, revenant: 0, bossBack: 0, debtors: 0, floorTake: 90, rivals: 0, rivalTake: 110, rivalDone: 170, floorDrop: 110, tick: 0, aim: 90, piGain: 90, blessPi: 110, piLoss: 90, ghostOut: 70, pay: 90, interest: 120, gift: 120, autoTake: 90, lucky: 210 };
/** 최근 재생 길이 (검사용) */
export const turnLog = [];
let token = 0;
let cancelAwe = null;

/** 판 중앙에서 발한 첫 고리가 좌석에 닿는 순간 그 백귀가 눌린다. */
async function playAwe(e) {
  cancelAwe?.();
  showAwe();
  const battle = $('#scr-battle'), owner = game, pan = game?.pan, id = token;
  const live = () => !document.hidden && !battle.hidden && game === owner && game?.pan === pan && id === token;
  if (!live()) return;
  const tier = e.n, pct = Math.round((1 - (e.x ?? CFG.aweX[tier])) * 100);
  const calm = !!(vfx.calm || vfx.reduced || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const first = firstTime('awe');
  const duration = Math.max(first ? 1080 : 850, durationMs((first ? 1690 : 1310) + tier * 90));
  const { x, y } = centre($('#floor')) || { x: 640, y: 380 };
  const seats = [];
  for (const { i } of game.alive) {
    const cell = gEls[i];
    if (!cell || cell.classList.contains('out')) continue;
    const pt = ghostPt(i), dx = pt.x - x, dy = pt.y - y;
    seats.push({ cell, dx, dy, dist: Math.hypot(dx, dy) || 1 });
  }
  const root = el('div', 'awe-rite', `
    <div class="awe-seal">
      <div class="awe-title">기세 <b>${tier}</b>단</div>
      <div class="awe-rate">백귀 한 명당 스톱 확률 <strong>${pct}% 감소</strong></div>
    </div>`);
  root.id = 'awe-rite';
  root.setAttribute('role', 'status');
  Object.assign(root.dataset, { tier, calm, seats: seats.length });
  root.style.setProperty('--ax', x + 'px');
  root.style.setProperty('--ay', y + 'px');
  const animations = [], seal = root.querySelector('.awe-seal');
  const animate = (node, frames, start, length, options = {}) => {
    animations.push(node.animate(frames, { delay: duration * start, duration: duration * length, ...options }));
  };
  let beat, end, frame, release, pulse;
  const done = new Promise(resolve => { release = resolve; });
  const stop = cancelAwe = () => {
    clearTimeout(beat);
    clearTimeout(end);
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', stop);
    window.removeEventListener('pagehide', stop);
    for (const a of animations) a.cancel();
    // 공유 캔버스에서 이 장면의 고리만 걷는다.
    const index = pulse ? vfx.items.indexOf(pulse) : -1;
    if (index >= 0) vfx.items.splice(index, 1);
    root.remove();
    if (cancelAwe === stop) cancelAwe = null;
    release();
  };
  const watch = () => {
    if (!live() || !root.isConnected) return stop();
    frame = requestAnimationFrame(watch);
  };
  try {
    stage.append(root);
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', stop);
    watch();
    end = setTimeout(stop, duration);
    if (calm) {
      audio.gong(1);
    } else {
      audio.whoosh();
      animate(root, [{opacity:0}, {opacity:1, offset:.08}, {opacity:1, offset:.87}, {opacity:0}], 0, 1, {fill:'both'});
      animate(seal, [
        {transform:'scale(1.56) rotate(-8deg)', opacity:0},
        {transform:'scale(.9) rotate(1deg)', opacity:1, offset:.48},
        {transform:'scale(1.06) rotate(-1deg)', offset:.72},
        {transform:'scale(1) rotate(0deg)'}
      ], 0, .25, {fill:'both'});
      // ring.png의 금선은 원본 반지름의 약 84% 위치에 있다.
      const radius = Math.max(735, ...seats.map(s => s.dist + 55));
      const travel = .48 - tier * .03;
      for (let k = 0; k < tier; ++k) {
        const ring = el('i', 'awe-wave');
        ring.style.setProperty('--diameter', 2 * radius / .84 + 'px');
        root.insertBefore(ring, seal);
        animate(ring, [
          {transform:'scale(0) rotate(0deg)', opacity:1},
          {opacity:k ? .65 : .96, offset:.78},
          {transform:`scale(1) rotate(${k % 2 ? -36 : 36}deg)`, opacity:0}
        ], .12 + k * .084, travel, {fill:'both'});
      }
      for (const { cell, dx, dy, dist } of seats) {
        const kick = (4 + 2 * tier) / dist;
        const press = meta.settings.shake ? { transform:`translate(${dx * kick}px,${dy * kick + 3}px) scale(${.9 - tier * .05},${.82 - tier * .07})` } : {};
        animate(cell, [
          {},
          {filter:'brightness(1.9) saturate(1.6)', boxShadow:'inset 0 0 12px #fff4ac', offset:.09},
          {...press, filter:'brightness(.36) saturate(.5)', offset:.28},
          {...press, filter:'brightness(.55)', offset:.54},
          {}
        ], .12 + travel * dist / radius, .23 + tier * .027, {id:'awe-press'});
      }
      beat = setTimeout(() => {
        if (!live()) return stop();
        audio.gong(tier);
        audio.boom(.42 + .15 * tier);
        const start = vfx.items?.length;
        vfx.ring?.(x, y, 460 + tier * 106, ['','gold','purple','red'][tier]);
        pulse = vfx.items?.[start];
      }, duration * .12);
    }
    await done;
  } finally {
    if (cancelAwe === stop) stop();
  }
}
/** 보스 등장 현판의 짧은 말. 자세한 설명은 왼쪽 위 보스 판에 손을 올리면 나온다 */
const BOSS_SAY = { hideFloor: '바닥패가 뒷면으로 가려진다', swapHand: '3차례마다 손패 하나가 바뀐다', flipFloor: '3차례마다 바닥패 둘이 둔갑한다', burnPi: '3차례마다 내 피를 불태운다', mustGo: '고를 두 번 부른 뒤 1점 더 올리면 멈출 수 있다', sleepTalisman: '부적 하나가 홀려 잠든다', taxSteal: '뜯은 피의 4할을 빼앗긴다', drown: '차례마다 바닥패 하나가 잠긴다', faceless: '손패 석 장의 그림이 지워진다', halfMult: '고도리와 단 점수가 절반이다' };
/** 뒤쪽 백귀끼리도 친다: 이번 차례에 점수가 오른 놈은 "쪽!", 못 오른 놈은 "뻑!". 오른 놈을 먼저 고르고 "뻑!"은 하나까지만. 기다리지 않고, 소리와 고리 없이 작게 */
function crowd(evs) {
  const p = game.pan, was = S.gs && S.gs.pan === p ? S.gs.m : null; S.gs = { pan: p, m: new Map(game.alive.map((g) => [g.i, g.score])) }; if (!was || evs.some((e) => e.t === 'tick' && e.calm)) return; // 쉬는 차례에는 아무도 치지 않는다
 
  const no = new Set((game.rivals?.() || []).map((g) => g.i)); for (const e of evs) { for (const i of e.ids || []) no.add(i); for (const h of e.hits || []) if (h && h.i != null) no.add(h.i); if (e.t === 'crowd') { no.add(e.id); no.add(e.victim); } if (e.i != null) no.add(e.i); if (e.ghost != null) no.add(e.ghost); }
  const l = game.alive.filter((g) => !no.has(g.i) && !g.bossId && was.has(g.i)), pull = (t) => { const c = l.filter(t); if (!c.length) return null; const g = c[Math.floor(Math.random() * c.length)]; l.splice(l.indexOf(g), 1); return g; }, ups = (g) => g.score > was.get(g.i), show = [pull(ups), pull(ups), pull((g) => !ups(g))].filter(Boolean);
  show.forEach((g, k) => {
    const up = ups(g);
    later(k * 110, () => {
      const c = gEls[g.i]; if (!c || c.classList.contains('out')) return; const a = ghostPt(g.i), t = el('div', 'crowd-pop' + (up ? '' : ' bad'), up ? '쪽!' : '뻑!'); t.style.cssText = `left:${edgeX(a.x, 24)}px;top:${a.y}px`; stage.appendChild(t);
      t.animate([{ transform: 'translate(-50%, -30%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%, -62%)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%, -90%)', opacity: 0 }], { duration: 400 / spd(), fill: 'both' }); setTimeout(() => t.remove(), 420 / spd());
      if (!up) return; let near = null, nd = 110; for (const x of l) { const b = ghostPt(x.i), d = Math.hypot(a.x - b.x, a.y - b.y); if (d > 20 && d < nd) { nd = d; near = b; } } if (near) vfx.stream('pi', near, a, { dur: 300, size: 11, bend: 0.4, clear: false });
    });
  });
}
/** 판 끝 요약의 합이 맞게: 시작한 냥 + 거둔 냥 + 드나든 냥 = 가진 냥 */
export function flowOf(evs, g, ny) {
  const m = new Map(), st = evs.find((e) => e.t === 'stop'); for (const e of evs) if (e.t === 'interest' || e.t === 'pay') { const k = e.label || (TALISMAN_BY_ID[e.src] || {}).name || '이자', v = e.t === 'pay' ? -e.amount : e.amount; m.set(k, (m.get(k) || 0) + v); }
  let l = [...m].map(([label, v]) => ({ label, v })).filter((x) => x.v); const sum = l.reduce((a, x) => a + x.v, 0), had = ny ?? g.nyang - (st ? st.sum : 0) - sum, miss = g.nyang - had - (st ? st.sum : 0) - sum; if (miss) l.push({ label: '그 밖', v: miss });
  if (l.length > 3) { l.sort((a, b) => Math.abs(b.v) - Math.abs(a.v)); const rest = l.slice(2); l = [...l.slice(0, 2), { label: `그 밖의 부적 ${rest.length}`, v: rest.reduce((a, x) => a + x.v, 0) }]; } return { pan: g.pan, had, rows: l,
    first: st && g.novice && !g.loop && g.round===1 && tutOn() && !meta.tutSeen?.off ? firstBill(st) : null,
    why: st ? whySum(st, g) : null, cut: evs.reduce((a, e) => a + (e.t === 'ghostOut' && e.kind === 'talrak' ? e.ids.length : 0), 0) };
}
const floorPi = (u) => { const c = V.cardFace(u) || game.pan.floor.find((x) => x.uid === u); return c?.piValue ? piOf(c) : 0; };
/** 엔진의 차례를 화면의 차례로: 보너스의 강탈은 한 덩어리로, 묶이는 것은 뒤집힌 패가 놓인 다음에, 빈 손을 채우는 것은 연쇄가 다 돈 다음에 */
function foldBy(evs) {
  const out = [], draws = [], bound = [], sums = []; let last = -1; const dig = (l, by) => { for (const d of l || []) { if (d.to != null) sums.push({ by, to: d.to }); dig(d.did, d.id); } };
  for (let i = 0; i < evs.length; i++) {
    const e = evs[i];
    if (e.t === 'event' && e.kind === 'bonus') { const steals = [], rest = []; let j = i + 1; for (; j < evs.length && ['steal', 'talisman', 'set'].includes(evs[j].t) && !(evs[j].t === 'steal' && steals.length && !evs[j].chained); j++) (evs[j].t === 'steal' ? steals : rest).push(evs[j]); i = j - 1; if (steals.length || !e.blocked) out.push({ t: 'bonusSteal', by: e.by, steals }); out.push(...rest); continue; }
    if (e.t === 'bonusBound') { bound.push(e); continue; } out.push(e); if (e.t === 'flip') out.push(...bound.splice(0));
    if (e.t === 'bonusMult') { const k = sums.findIndex((x) => x.by === e.by); if (k >= 0) out[out.length - 1] = { ...e, mult: sums.splice(k, 1)[0].to }; } // 움직임은 자세한 이벤트로, 바뀐 배수는 did 의 값으로
    if (e.t === 'bonus' && e.who === 'me' && e.chain) { dig(e.did, e.card.id); if (e.draw) draws.push(e.draw); last = 1; } else if (e.t === 'bonusWake') { dig(e.did, e.card.id); last = 1; }
    if (e.t === 'lap') for (const p of e.plays) if (p.bonus?.length && !p.bound) (e.gives ||= []).push(...p.bonus.map((card) => ({ i: p.i, card })));
  }
  out.push(...bound); if (last > 0) { const k = out.findIndex((e) => ['play', 'bonusTake', 'stop', 'nagari', 'gostop', 'panEnd', 'sweep', 'yeomra', 'gameOver'].includes(e.t)); if (draws.length || k < 0) out.splice(k < 0 ? out.length : k, 0, { t: 'bonusEnd', draws }); } return out;
}
/** 결정적인 순간끼리 덮지 않게 차례를 다듬는다
 *  1) 이번에 백귀가 스톱해 버렸으면 "스톱 임박!"은 헛경고다  2) 백귀의 고는 경고의 막이 걷힌 다음에  3) 자리뽑기는 라운드 현판과 겹쳐, 할머니의 패와 알림보다 먼저 */
function tidy(evs) {
  if (evs.some((e) => e.t === 'ghostStop')) evs = evs.filter((e) => e.t !== 'ghostWarn'); const cry = evs.find((e) => e.t === 'ghostGo');
  if (cry && evs.some((e) => e.t === 'ghostWarn')) { evs = evs.filter((e) => e !== cry); evs.splice(evs.findLastIndex((e) => e.t === 'ghostWarn') + 1, 0, { ...cry, late: true }); }
  const d = evs.findIndex((e) => e.t === 'deal'), seat = evs.find((e) => e.t === 'seat'); S.open = d >= 0 && !(seat && seat.sell) && !(game.pan && game.pan.phase === 'choice'); if (S.open && seat) { evs = evs.filter((e) => e !== seat); evs.splice(d + 1, 0, seat); }
  const news = evs.some((e) => ['ghostGo', 'ghostWarn', 'ghostStop', 'rivalDone'].includes(e.t)); return evs.map((e) => (e.t === 'lap' ? Object.assign(e, { news: news || (e.got || []).some((x) => x.n >= x.of - 1) }) : e));
}
const FX = bonusFx({ S, H, nap, durationMs, later, piPt, nyPt, ghostPt, cellFlash, popAt });
Object.assign(H, chainFx({ S, H, piPt, ghostPt, cellFlash, claimSlot, floorCard, overlapPos, putCard, centerOf, capView, trackTo, whyMult, pop, hold: pressHold })); // 긴 연쇄: link · linkEnd
const live0 = (e) => new Set(e.plays.map((p) => p.i));
/** 연쇄가 끝나는 자리: 내 패를 다 거둔 뒤, 백귀들이 움직이거나 창이 열리기 앞 */
const AFTER = new Set(['lap', 'awe', 'floorTake', 'floorDrop', 'rivalTake', 'rivals', 'crowd', 'held', 'ghostWarn', 'gostop', 'stop', 'ghostStop', 'nagari', 'panEnd', 'tick']);
function markEnd(evs) { if (!(S.chain > 0 || S.tally || evs.some((e) => e.t === 'bonusWake' || (e.t === 'bonus' && e.who === 'me'))) || !evs.some((e) => ['lap', 'tick', 'gostop', 'panEnd', 'stop'].includes(e.t))) return evs; let k = -1; evs.forEach((e, i) => { if ((e.t === 'bonus' && e.who === 'me') || e.t === 'bonusWake' || e.t === 'capture' || e.t === 'bonusBound' || (e.t === 'bonusTake' && e.who === 'me')) k = i; }); const at = evs.findIndex((e, i) => i > k && AFTER.has(e.t)); return at < 0 ? evs : [...evs.slice(0, at), { t: 'chainEnd' }, ...evs.slice(at)]; }
/** 보너스패: 먹는 순간에 함께 들어오게 그 capture 에 붙인다. 백귀들의 것은 한 바퀴 안에서 보인다 */
function foldBonus(evs) {
  evs = foldBy(evs);
  if (!evs.some((e) => /^bonus/.test(e.t))) return evs; const lap = evs.find((e) => e.t === 'lap'), laid = new Map(evs.filter((e) => e.t === 'bonus').map((e) => [e.card.uid, e])), tied = new Set(evs.filter((e) => e.t === 'bonusBound').map((e) => e.uid)), out = []; if (lap) { lap.extra = lap.gives || []; lap.away = []; }
  for (const e of evs) {
    if (e.t === 'bonusBound') { const b = laid.get(e.uid); out.push(b ? { ...e, card: b.card, own: b.own, by: b.who === 'me' ? null : b.who } : e); continue; }
    if (e.t === 'bonus' && e.who !== 'me') { if (tied.has(e.card.uid)) continue; if (lap) { lap.extra.push({ i: e.who, card: e.card }); continue; } }
    if (e.t === 'bonusTake') { if (e.who !== 'me') { if (lap) { lap.away.push(...e.uids); continue; } } else { const c = out.findLast((x) => x.t === 'capture' || x.t === 'lap'); if (c && c.t === 'capture') { const late = new Set(out.slice(out.indexOf(c)).flatMap((x) => (x.t === 'bonus' && x.who === 'me' ? [x.card.uid] : x.t === 'bonusBound' || x.t === 'linkBound' ? [x.uid] : []))) /* 연쇄 도중 묶였다가 먹힌 공용 보너스도 나중에 깔린 것이다 */, now = e.uids.filter((u) => !late.has(u)), after = e.uids.filter((u) => late.has(u)); /* 뒤집혀 나온 보너스는 먹은 뒤에 깔린다. 그것은 깔리고 나서 거둔다 */ if (now.length) out[out.indexOf(c)] = { ...c, bonus: c.bonus ? { ...c.bonus, uids: [...c.bonus.uids, ...now] } : { ...e, uids: now } }; if (after.length) out.push({ ...e, uids: after }); continue; } } }
    out.push(e);
  }
  return out;
}
/** 한 바퀴가 이미 보여 주는 패는 옛 연출(바닥패 걷기·깔기·족보 패 집기)에서 뺀다. 족보가 찬 소식은 그 패를 먹는 순간에 뜬다 */
function foldLap(evs) {
  if (!evs.some((e) => e.t === 'lap')) return evs; const ate = new Set(), put = new Set(), laps = evs.filter((e) => e.t === 'lap');
  for (const l of laps) { l.got = []; for (const p of l.plays) { for (const u of [...(p.takes || []), ...(p.flipTakes || [])]) ate.add(u); for (const c of [p.card, p.flip]) if (c) put.add(c.uid); } }
  return evs.flatMap((e) => {
    if (e.t === 'rivalTake' && (ate.has(e.card.uid) || put.has(e.card.uid))) { const l = laps.find((x) => x.plays.some((p) => p.i === e.i && [p.card.uid, p.flip?.uid, ...(p.takes || []), ...(p.flipTakes || [])].includes(e.card.uid))); if (l) { l.got.push(e); return []; } }
    if (e.t === 'floorTake') { const uids = e.uids.filter((u) => !ate.has(u)); return uids.length ? [{ ...e, uids }] : []; }
    if (e.t === 'floorDrop') { const keep = e.cards.map((c) => !put.has(c.uid)), cards = e.cards.filter((c, k) => keep[k]); return cards.length ? [{ ...e, cards, by: Array.isArray(e.by) ? e.by.filter((x, k) => keep[k]) : e.by }] : []; }
    return [e];
  });
}
export async function run(evs) {
  cancelAwe?.();
  const g = game, my = ++token, t0 = performance.now(); setBusy(true); V.holdHints(true); /* 엔진의 셈은 끝났다. 이 재생이 도는 동안 추천은 바뀌지 않는다 */ $('#hand').classList.add('locked'); hoverCard(null); V.closeTips(); $('#hint-tip').hidden = true; stage.classList.remove('keys');
  if (evs.some((e) => e.t === 'halmaeRescue')) $('#scr-battle')?.classList.add('halmae-pending');
  const sweep=noteTable(g,evs,meta);
  // 차단된 강탈만 구분한다. 손패를 내서 얻은 패와 뒤이어 성공한 강탈은 그대로 보여 준다.
  const iron = evs.filter(e => e.t === 'boss' && e.rule === 'iron');
  for (const block of iron) {
    const before = evs.slice(0,evs.indexOf(block));
    const cue = before.findLast(e => e.t === 'event' && e.kind === block.blockedKind);
    if (!cue) continue;
    cue.blocked = true;
    if (cue.kind === 'bonus' && cue.chain) {
      const link = before.findLast(e => e.t === 'link' && e.n === cue.chain);
      if (link?.mark && !link.steal?.total) link.mark = link.mark.filter(x=>x !== 'steal');
    }
  }
  // 연쇄 애니메이션이 합칠 수 있는 따닥도 원래 강탈 기록에서 실제 인원과 받은 피만 읽는다.
  const ttadaks = evs.filter(e => e.t === 'steal' && e.kind === 'ttadak');
  const ttInfo = (rows, linked = false) => {
    let cards;
    if (rows.length === 1 && !linked) {
      const pile = evs.slice(0, evs.indexOf(rows[0])).findLast(e => e.t === 'capture')?.cards || [];
      const group = pile.filter(c => c.month && !c.hidden && !c.faceless);
      if (group.length === 4 && group.every(c => c.month === group[0].month)) cards = group;
    }
    return {t:'ttadakNotice', count:rows.length, linked, cards,
      people:new Set(rows.flatMap(x => x.hits.map(h => h.i))).size, pi:rows.reduce((n,x) => n + x.total, 0)};
  };
  const ttSingle = new Map(ttadaks.map(e => [e, ttInfo([e])]));
  // 연쇄 요약이 강탈을 합치기 전에 판쓸을 센다. 연출은 한 번만 추가하고 피를 다시 뺏지 않는다.
  const sweeps=evs.filter(e=>e.t==='event'&&e.kind==='sseul');
  const sweepPi=sweeps.length ? evs.filter(e=>e.t==='steal'&&e.kind==='sseul').reduce((s,e)=>s+e.total,0) : 0;
  recordTalk(g,evs,meta.invitedGhost);
  if (g?.town && evs.some(e=>e.t==='deal') && g.town.roster.includes(meta.invitedGhost?.id)) delete meta.invitedGhost;
  if (g?.town && g.pan?.remembered && !g.practice?.lost) meta.town = JSON.parse(JSON.stringify(g.town));
  if (g && g.over) remember(g); // 할머니가 기억할 일을 같은 저장에 함께 적는다
  const ot = evs.find((e) => e.t === 'overtime'); if (ot) setReplay(S.ot && S.ot.g === g && S.ot.n === ot.n ? ot.n : 0); S.holdNy = null; S.prac = evs.some((e) => e.t === 'practiceLost'); if (S.prac) evs = evs.filter((e) => e.t !== 'panEnd'); keepRun(); // 연출 전에 먼저 저장 — 새로고침으로 결과를 되돌릴 수 없다
  setPendingOut(new Set()); for (const e of evs) { if (e.t === 'ghostOut') for (const i of e.ids) pendingOut.add(i); if (e.t === 'link') for (const i of e.out || []) pendingOut.add(i); if (e.t === 'stop') for (const i of e.bankrupt) pendingOut.add(i); }
  const yk = evs.findIndex((e) => e.t === 'yeomra' || e.t === 'sweep'), pk = evs.findIndex((e) => e.t === 'panEnd'); if (pk >= 0 && yk > pk) { evs = evs.slice(); evs.splice(pk, 0, evs.splice(yk, 1)[0]); } // 염라는 요약 창보다 먼저 내려온다
  { const l = evs.find((e) => e.t === 'lead'); if (l) evs = evs.filter((e) => e !== l).map((e) => (e.t === 'deal' ? { ...e, lead: l } : e)); } // 길잡이패는 판을 여는 장면의 첫머리다
  { const h = evs.find((e) => e.t === 'helpLend' && !e.late); if (h) evs = evs.map((e) => (e.t === 'deal' ? { ...e, lent: +h.uid } : e)); } // 건네기 전까지 손에 보이지 않게
  if (evs.some((e) => e.t === 'panEnd')) setFlow(flowOf(evs, g, S.ny));
  if (evs.some((e) => e.t === 'rivalBroken')) { // 족보는 내가 그 패를 가져온 다음에 깨진다
    evs = evs.slice(); for (const b of evs.filter((e) => e.t === 'rivalBroken').reverse()) { const k = evs.indexOf(b), at = evs.findIndex((e, i) => i > k && (e.t === 'capture' || e.t === 'autoTake') && e.cards && e.cards.some((c) => c.uid === b.card.uid)); if (at > k) { const n = evs[k + 1] && evs[k + 1].t === 'set' && evs[k + 1].ids && evs[k + 1].group === '수비' ? (evs[k + 2] && evs[k + 2].t === 'ghostOut' ? 3 : 2) : 1, mv = evs.splice(k, n); /* 수비 세트의 파산도 함께 옮긴다 */ evs.splice(at - n + 1, 0, ...mv); } }
  }
  const gk = evs.findIndex((e) => e.t === 'talisman' && e.id === 'ghostgate' && e.fx === 'guard'); if (gk >= 0) { const o = evs.slice(gk).find((e) => e.t === 'ghostOut'), y = evs.slice(gk).find((e) => e.t === 'interest' && e.src === 'ghostgate'); if (o) { evs = evs.slice(); evs.splice(gk, 0, { t: 'gate', ghost: o.ids[0], loot: y ? y.amount : 0, on: !evs.some((e) => e.t === 'panEnd' || e.t === 'nagari' || e.t === 'stop') }); S.holdNy = y ? g.nyang - y.amount : null; } } // 뒤집힐 돈은 뒤집힌 다음에 보인다
  S.beat = 0; S.hurry = evs.some((e) => e.t === 'steal' && e.kind === 'bomb'); /* 폭발이 식기 전에 피가 온다 */ const gifts = evs.filter((e) => e.t === 'bonus' || e.t === 'bonusTake'); for (const e of evs) if (e.t === 'bonus' && e.who === 'me') V.laid.set(+e.card.uid, { c: e.card, on: e.chain === 0 }); evs = tidy(markLinks(markEnd(foldLap(foldBonus(foldGo(foldLinks(evs))))))); { const l = evs.filter((e) => e.t === 'draw').flatMap((e) => e.uids); S.soon = l.length ? new Set(l) : null; } /* 연쇄가 닫힐 때 손을 맞추면 아직 받지 않은 패가 먼저 보인다 */ S.leave = new Set(evs.flatMap((e) => (e.t === 'bonus' && e.who === 'me' ? [e.card.uid] : e.t === 'play' ? e.cards.map((c) => c.uid) : e.t === 'toss' || (e.t === 'link' && e.card) ? [e.card.uid] : []))); V.holdFloor?.([...gifts, ...evs].flatMap(linkFloor).flatMap((e) => (e.t === 'rivalTake' && e.from === 'floor' ? [e, { t: 'floorTake', uids: [e.card.uid] }] : e.t === 'aimDrop' && e.floor ? [{ t: 'floorDrop', cards: [e.card] }] : [e]))); if (!S.sc && g && g.pan) snap(); { const list = evs.filter((e) => e.t === 'link' && e.score).map((e) => e.score); S.track = list.length && S.sc ? { base: S.sc.base, mult: S.sc.mult, from: { m: S.sc.mult, t: S.sc.total }, list, at: -1, hold: holdFrom(list, evs) } : null; V.pinFloor(linkSeats(evs)); }
  const firstBonus=evs.filter(e=>e.t==='bonus' && e.from==='floor' && e.chain===0 && e.who==='me');
  if (firstBonus.length) {
    const pos=evs.lastIndexOf(firstBonus.at(-1));
    evs.splice(pos+1,0,{t:'firstBonus',count:firstBonus.length,pi:firstBonus.reduce((n,e)=>n+e.pi,0)});
  }
  if (sweeps.length) {
    let pos=evs.findLastIndex(e=>e.t==='linkEnd'||e.t==='linkPause'||(e.t==='steal'&&e.kind==='sseul')||e.blockedKind==='sseul');
    if (pos<0) pos=evs.findLastIndex(e=>e.t==='link'||e.t==='capture'||e.t==='flip');
    evs.splice(pos+1,0,{t:'sweepNotice',count:sweeps.length,pi:sweepPi,blocked:iron.some(e=>e.blockedKind==='sseul'),linked:sweeps.some(e=>e.chain>0),record:sweep});
  }
  if (ttadaks.length) {
    const shown = evs.filter(e => e.t === 'steal' && e.kind === 'ttadak');
    const rest = ttadaks.slice();
    for (const e of shown) {
      let i = rest.indexOf(e);
      if (i < 0) i = rest.findIndex(x => x.chain === e.chain && x.pi === e.pi && x.total === e.total);
      const raw = i < 0 ? e : rest.splice(i, 1)[0];
      evs[evs.indexOf(e)] = {...e, ttadak:ttSingle.get(raw) || ttInfo([e])};
    }
    if (rest.length) {
      const pos = evs.findLastIndex(e => ['linkEnd','linkPause','link','capture','flip'].includes(e.t));
      const sweepAt = evs.findIndex(e => e.t === 'sweepNotice');
      evs.splice(sweepAt < 0 ? pos + 1 : sweepAt, 0, ttInfo(rest, true));
    }
  }
  const safe = (h, e) => { try { return Promise.resolve(h.call(H, e)).catch((err) => console.error('연출 오류', e.t, err)); } catch (err) { console.error('연출 오류', e.t, err); return Promise.resolve(); } };
  // 연출 도중 판이 통째로 바뀌었으면 손을 뗀다. 뒤를 이은 재생이 없으면 잠금도 풀고 나간다
  const gone = () => { if (game === g && my === token) return false; if (my === token) { setBusy(false); V.holdHints(false); stage.classList.remove('storming', 'frozen'); $('#scr-battle')?.classList.remove('halmae-pending', 'halmae-empty-hold'); } return true; }; let pend = [];
  const HAND = new Set(['rivalTake', 'ghostOut', 'floorDrop', 'ghostWarn', 'tick', 'held']), cue = g && g.pan && g.pan.phase === 'play' && evs.some((e) => e.t === 'tick') ? evs.find((e, i) => HAND.has(e.t) && !evs.slice(i).some((x) => x.t === 'capture' || x.t === 'flip')) : null;
  for (const e of evs) {
    if (gone()) return; if (e === cue && !evs.some((x) => x.t === 'lap')) crowd(evs); const h = H[e.t]; if (!h || e.t.startsWith('_')) continue;
    if (e.t in LIGHT) { pend.push(safe(h, e)); if (LIGHT[e.t] && e.fx !== 'grow') await nap(LIGHT[e.t] * (S.rush || 1)); } else { if (pend.length) { await Promise.all(pend); pend = []; if (gone()) return; } await safe(h, e); }
  }
  if (pend.length) await Promise.all(pend); if (gone()) return; $('#scr-battle')?.classList.remove('halmae-pending', 'halmae-empty-hold'); S.track = null; if (g && g.pan && g.pan.phase === 'play') whyMult(g.score());
  if (evs.some((e) => e.t === 'tick' || e.t === 'deal' || e.t === 'panEnd')) H._unchain(); // 차례가 넘어가면 연쇄도 끝난다
  stage.classList.remove('storming', 'frozen', 'collecting'); setBusy(false); setPendingOut(new Set()); turnLog.push({ all: evs.map((e) => e.t).join(' '), ms: Math.round(performance.now() - t0) }); if (turnLog.length > 80) turnLog.shift();
  if (queued != null && game && game.pan && game.pan.phase === 'play') { const u = queued; queued = null; if (game.pan.hand.some((c) => c.uid === +u)) { renderBattle(); if (!V.askPair?.(+u)) onPlay(+u); return; } } queued = null;
  if (game && game.pan && !$('#scr-battle').hidden) { if (game.pan.phase === 'play') { renderBattle(); trialCast(); H._restChain(); stage.classList.add('keys'); if (game.pan.hand.length === 1 && S.lastPan !== game.pan) { S.lastPan = game.pan; granny('lateHand', 'shock', 2600, { n: 1 }); S.mute = 0; } else if (evs.some((e) => e.t === 'tick')) remark(t0); } else { updateGhosts(); renderHud(); } } if (my === token) V.holdHints(false);
}

/** 두 차례 내리 말이 없었으면 할머니가 판세를 짚는다. 앞서 짚은 것과 같은 이야기면 다음 것을, 그것도 없으면 입을 다문다 */
function remark(t0) {
  S.mute = spokeAt() >= t0 ? 0 : (S.mute || 0) + 1; if (S.mute < 2 || !$('#tut').hidden) return; const pan = game.pan, sc = game.score(), left = game.askBlock?.() ? 0 : game.askNeed() - sc.own, near = game.rivals().find((g) => !(g.stun > 0) && g.score > 0 && game.ghostNeed(g) - g.score <= 1), n = pan.hand.length;
  // KEI r296: 백귀 스톱 임박(near) 경고를 최우선 출력, 그 외에는 8쌍 이중 코딩(90초 쿨다운 + 차선 후보 탐색)
  if (near && S.told !== 'warn') { S.told = 'warn'; S.mute = 0; granny('warn', 'shock', 3000, { name: near.name }, 0); return; }
  const dual = pickGrannyDual(pan, game, { narrow: typeof window !== 'undefined' && window.innerWidth < 760, canPick: shouldShowGrannyDual });
  if (dual) { S.mute = 0; sayText(dual.text, dual.face, 3000, 1, true); return; }
  const say = [near && ['warn', 'shock', { name: near.name }], left > 0 && left <= 2 && ['nearGo', 'laugh', { n: left }], left > 0 && n <= 3 && ['lateHand', 'shock', { n }], game.aliveCount <= 12 && game.aliveCount > 1 && ['last', 'laugh', { n: game.aliveCount }], left > 2 && ['farGo', 'calm', { n: left }]].filter(Boolean).find((x) => x[0] !== S.told);
  if (!say) return; S.told = say[0]; S.mute = 0; granny(say[0], say[1], 3000, say[2], 0);
}
// ── 패 내기 ──
import { bombOffer } from './compare.js?v=r351';
export async function onPlay(uid, opt) { // opt: { take: 먹을 바닥패 }
  if (yeomraAutoBusy || (game?.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto)) return;
  if (busy && game && game.pan && game.pan.phase === 'play') { if (!game.pan.hand.some((c) => c.uid === +uid)) return; queued = uid; for (const c of $$('#hand .card')) c.classList.toggle('queued', c.dataset.uid === String(uid)); audio.hover(); return; }
  if (busy || !game || !game.pan || game.pan.phase !== 'play') return;
  if (!opt?.auto && !tutForceAllow(+uid)) { audio.deny(); pulseTutHole(); return; }
  if (game.tied(+uid)) { audio.deny(); toast('이번 차례에 묶인 패다. 다른 패를 내자.', 1300); return; }
  const card = game.pan.hand.find(c => c.uid === +uid);
  if (!card) return;
  if (!opt?.decided && !card.faceless) {
    const hand = game.pan;
    const accept = choice => { if (game?.pan === hand && !busy) return onPlay(+uid, { ...opt, ...choice, decided:true }); };
    if (isSplitBonus(card.id)) {
      V.closeTips(); return chooseBojagi(card, game.bojagiTargets(), id => accept({ splitTarget:id }));
    }
    const offer=bombOffer(game,card);
    if (offer?.unsure) opt = { ...opt, bomb: false };
    else if (offer) {
      V.closeTips(); return chooseBomb(card, offer.targets, (mode, take) => accept({ bomb:mode === 'bomb', ...(take != null ? { take } : {}) }), offer);
    }
  }
  touched(); hoverCard(null); snap(); const evs = game.playCard(+uid, opt); if (!evs.length) return; nextTurn(); await run(evs); afterTurn(evs);
}
let yeomraAutoBusy = false;
export const isYeomraAutoBusy = () => yeomraAutoBusy;
/** 1차 염라대왕 2페이즈 3고 이후: 실제 패 내기·연쇄작용 고속 오토플레이 + 주술/화염 역살 공격 → 5고 격파 */
export async function runYeomraAutoPlay() {
  if (yeomraAutoBusy || !game || !game.pan || game.over) return;
  if (game.yeomraP2?.stage !== 'halmae' || !game.yeomraP2.auto) return;
  yeomraAutoBusy = true;
  document.querySelector('#dlg-bomb[open]')?.close();
  const owner = game;
  setSpeedBoost(2.35);
  applySettings();
  syncYeomraP2();
  let strikes = 0;
  try {
    await playCounterSalStrike({ power: 1, crack: 0.28, say: '크윽—! 감히 내 살을 되돌려…?!!' });
    let guard = 0;
    while (game === owner && !game.over && game.pan && game.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto && guard++ < 28) {
      if (game.pan.phase === 'gostop') {
        hideOverlays();
        const nextGo = game.pan.go + 1;
        snap();
        const ev = game.go();
        if (!ev.length) break;
        nextTurn();
        await run(ev);
        if (game !== owner || game.over) break;
        if (nextGo === 4) {
          await playCounterSalStrike({ power: 2, crack: 0.72, say: '멈춰라—!! 내 몸이 타들어간다!!' });
        } else {
          await sleep(80);
        }
      } else if (game.pan.phase === 'play') {
        const hand = game.pan.hand.filter((c) => !game.tied(c.uid));
        if (!hand.length) break;
        const targets = game.bojagiTargets?.() || [];
        const splitCard = targets.length ? hand.find((c) => isSplitBonus(c.id)) : null;
        const card = splitCard || hand[0];
        const opt = splitCard ? { splitTarget: targets[0].uid } : {};
        hoverCard(null);
        snap();
        const ev = game.playCard(card.uid, opt);
        if (!ev.length) break;
        nextTurn();
        await run(ev);
        if (game !== owner || game.over || !game.yeomraP2?.auto) break;
        strikes++;
        const crack = Math.min(0.88, 0.34 + strikes * 0.14);
        await playCounterSalStrike({ power: strikes >= 2 ? 2 : 1, crack });
      } else {
        break;
      }
    }
  } finally {
    yeomraAutoBusy = false;
    setSpeedBoost(1);
    applySettings();
    syncYeomraP2();
  }
}

/** 한 차례가 끝난 뒤의 길잡이. 패를 냈을 때와 고를 외쳤을 때가 같은 길을 쓴다 */
export function afterTurn(evs) {
  if (!game || !game.pan || game.over) return;
  if (evs.some((e) => e.t === 'practiceLost')) { if (!window.__REPLAYING__ && game.pan.phase === 'ended') nextRound(); return; }
  if (game.trueYeomraP2?.stage === 'fall') {
    syncTrueYeomra();
    if (evs.some((e) => e.t === 'capture' || e.t === 'steal')) pulseTrueBossHit(evs.some((e) => e.t === 'steal') ? 2 : 1);
  }
  if (!window.__REPLAYING__ && game.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto && !yeomraAutoBusy) { runYeomraAutoPlay(); return; }
  teachChain(evs);
  checkSituationalTut();
  const seen = meta.tutSeen || {}, next = [['caps', evs.some((e) => e.t === 'capture')], ['score', game.pan.phase === 'play' && game.score().base > 0], ['rivals', game.pan.turn >= 3], ['kill', game.pan.turn >= 4 && !!seen.rivals]].find(([k, on]) => on && !seen[k]); if (next) maybeTut(next[0]); // 한 차례에 하나만
}
export async function nextRound() {
  if (game.over) { openResult(); return; } // 정산 직전에 끊긴 판을 이어받았다
  syncYeomraP2();
  syncTrueYeomra();
  const g = game; if (g.pan && g.pan.result && g.pan.result.type === 'practice') S.real = g; /* 물러 주는 도중에 새로고침했어도 진짜 판임을 알린다 */ g.entryCash = g.nyang; const evs = game.startRound(); await run(evs); if (game !== g || game.over) return; saveRun();
  // 첫 판은 고를 것 없이 바로 친다 — 10초 안에 첫 짝을 맞추게 한다
  if (game.pan.phase === 'choice') { if (tutOn() && game.round === 1) { await fight(); return; } openChoice(); } else { maybeTut('match'); checkSituationalTut(); }
}

// ── 할머니의 혼잣말: 오래 가만히 있으면 말을 건다 ──
registerTrueCallbacks({ onPlay });
let last = performance.now(); export function touched() { last = performance.now(); }
for (const t of ['pointerdown', 'keydown']) window.addEventListener(t, touched, { capture: true, passive: true });
if (!QA) setInterval(() => { if (busy || !game || !game.pan || game.pan.phase !== 'play' || document.hidden || $('#scr-battle').hidden || !$('#tut').hidden || $('dialog[open]') || performance.now() - last < 14000) return; last = performance.now() + 6000; granny('idle', chance(0.4) ? 'laugh' : 'calm', 3000, {}, 0); }, 1000);
