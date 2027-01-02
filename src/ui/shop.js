import { groupTitle } from '../data/relics.js?v=r351';
import { victoryOffer } from '../victoryOffer.js?v=r351';
import { trialNumber } from '../trials.js?v=r351';
// 할머니 굿당 상점 — 진열대, 내 부적 줄, 덱 손질
import { openJournal } from './journal.js?v=r351';
import { trialSwap } from '../trial.js?v=r351';
import { compareOffers } from '../offer.js?v=r351';
import { shopBudget, rerollBudget } from './shopBudget.js?v=r351';
import { rentPlan } from './rentGuide.js?v=r351';
import { missedStop, entryLines, actualPaid } from '../stopReview.js?v=r351';
import { $, $$, el, fmt, mount, scale, meta, saveRun, vfx, audio, game, busy, spd, sleep, lrect, show, shake, flash, floatNum, pick, art, missing, isMobile, isReducedMotion, haptic, QA, params, onSkinChanged, onBigTextChanged } from '../core.js?v=r351';
import { pickGate } from './gate.js?v=r351';
import { auraEffects } from '../data/gates.js?v=r351';
import { LINES } from '../data/lines.js?v=r351';
import { FACE, onceLine, josa } from '../granny.js?v=r351';
import { shouldShowGrannyDual } from '../grannyDual.js?v=r351';
import { nextRound } from '../battle/events.js?v=r351';
import { maybeTut, finishShopLesson } from './tutorial.js?v=r351';
import { talismanCard, talismanSlot, talismanGrowth, showTalismanTip, hideTalismanTip, ruleLines } from './talisman.js?v=r351';
import { CFG, calcScore } from '../engine.js?v=r351';
import * as TX from '../talismans.js?v=r351';
import { MONTH_NAMES, CARDS, SPECIAL_BY_ID } from '../data/cards.js?v=r351';
import * as RD from '../data/relics.js?v=r351';
import { TALISMAN_BY_ID as TB, RELIC_BY_ID, RARITY, EDITIONS, TV } from '../data/relics.js?v=r351';
import { GV, BOOKS, BOOK_BY_ID, JARS, SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { bookLevel, jarPool } from '../growth.js?v=r351';
import { mateLine, openJar, askFuse, growUp, closeGrow, setGrow, growArt } from './jar.js?v=r351';
import { linkOf, linksWith, setWith, setTimes, setSay as sayStep } from './links.js?v=r351';
import { asked, rested } from './again.js?v=r351';
import { bonusOpen } from './bonusbook.js?v=r351';
import { termify, termList, termsIn, explain, termsDone, trimTerms } from './terms.js?v=r351';

/** 비법을 n번 배웠을 때 붙는 값 */
const bookUp = (id, n) => `${fmt(GV.book[id].pts * n)}점 · 배수 +${fmt(GV.book[id].plus * n)}`;
const TALISMAN_BY_ID = { ...SINMUL_BY_ID, ...TB }; // 신물도 부적 줄에 선다

mount('#scr-shop', `
<div id="shop-air"></div>
<header id="shop-bar" class="frame">
  <span><i class="ic ic-bell"></i>할머니 굿당</span><span class="dot">·</span>
  <span><i class="ic ic-coin"></i>보유 <b id="shop-nyang">0</b>냥</span><span class="dot">·</span>
  <span id="shop-funds" title="부적·비법·단지는 복전 정가입니다. 요괴패와 덱 손질에는 냥을 씁니다. 이번 게임이 끝나면 사라집니다."><i class="ic ic-pouch"></i> <b id="shop-bok">0</b>복전</span>
  <button type="button" id="shop-pact" class="shop-pact-pill" data-k="pact" hidden></button>
  <button class="link-btn" id="btn-reroll" data-k="reroll"><kbd>R</kbd> 리롤 (<span id="reroll-say"><b id="reroll-cost">500</b>냥</span>)</button>
</header>
<button type="button" class="btn btn-iron" id="btn-jr-shop" data-k="journal">승부첩 · 부적 배치</button>
<button type="button" class="btn btn-gold" id="btn-jr-try" data-k="try" hidden>부적 무료 시험</button>
<div id="shop-mine"></div>
<div id="shop-mine-lbl"></div>
<div id="shop-pouch"></div>
<div id="shop-boss" class="tex" hidden></div>
<div id="shop-fuse"></div>
<div id="shop-grid"></div>
<div id="shop-say" class="say frame"><img class="say-face" src="assets/granny/g1.png" alt=""><div class="shop-talk"><span id="shop-say-text"></span><div id="shop-piggy" role="status" hidden></div></div></div>
<div id="shop-keys"><kbd>방향키</kbd>이동 <kbd>엔터</kbd>선택 <kbd>P</kbd>고정 <kbd>Z</kbd><kbd>C</kbd>부적 순서 <kbd>X</kbd>따로 팔기 <kbd>R</kbd>리롤 <kbd>N</kbd>입장 <kbd>ESC</kbd>설정</div>
<button id="shop-next-info" data-k="rent" aria-live="polite" aria-atomic="true"></button>
<button class="btn btn-red big" id="btn-shop-next" data-k="next">다음 100인전 입장 ▶</button>
`);
mount('#dialogs', `
<dialog id="dlg-month" class="dlg frame" aria-labelledby="month-title">
  <header><h2 id="month-title">월 고르기</h2><span id="month-price" class="plate small"></span><button class="x" data-close aria-label="닫기">✕</button></header>
  <p id="month-desc"></p>
  <div class="month-cols"><div id="month-grid"></div><div id="month-side" class="tex"></div></div>
</dialog>
<dialog id="dlg-burn" class="dlg frame small" aria-labelledby="burn-title">
  <header><h2 id="burn-title">부정풀이</h2><span id="burn-price" class="plate small"></span><button class="x" data-close aria-label="닫기">✕</button></header>
  <div id="burn-body"></div>
  <div class="dlg-row"><button class="btn btn-red" id="btn-burn-ok">모두 태운다</button><button class="btn btn-iron" data-close>그만두기</button></div>
</dialog>
<dialog id="dlg-broke" class="dlg frame small" aria-labelledby="broke-title">
  <header><h2 id="broke-title">자릿세가 모자라다</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <div id="broke-body"></div>
  <div class="dlg-row"></div>
</dialog>
<dialog id="dlg-short" class="dlg frame small" aria-labelledby="short-title">
  <header><h2 id="short-title">사면 자릿세가 모자란다</h2><button class="x" data-close aria-label="닫기">✕</button></header>
  <div id="short-body"></div>
  <div class="dlg-row"><button class="btn btn-gold" data-close>그만둔다</button><button class="btn btn-red" id="btn-short-ok">그래도 산다</button></div>
</dialog>
`);

// ───────────────────────── 읽기 도우미 ─────────────────────────
const isT = (it) => it.kind === 'talisman' || it.kind === 'relic';
/** 할머니의 첫 선물은 자릿세가 모자라도 받을 수 있다. */
const given = (it) => !!it.free;
const due = it=>it.free?0:it.price;
const bok=it=>game.usesBok(it), balance=it=>game.balanceFor(it), unit=it=>game.unitFor(it);
// 복전으로 사도 빈손으로 나갈 때만 받는 복돼지 몫은 사라진다.
const worsensRent=(it,a,soldUid=null)=>a.left<0 && it.id!=='thread' &&
  !(soldUid==null?game.has('thread'):held().some(t=>t.uid!==soldUid&&!t.asleep&&TX.isOf(t,'thread'))) &&
  ((!bok(it)&&!given(it))||a.left<game.leavePreview().left);
const sellUnit=n=>game.bok!=null && n>=0?'복전':'냥';
const wallet=n=>n==='복전'?$('#shop-bok'):$('#shop-nyang');
const shortFunds=it=>fmt(due(it)-balance(it))+unit(it)+'이 모자라다';

/** 장착한 부적 (옛 엔진이면 유물 아이디로 만든다) */
const held = () => game.talismans || game.relics.map((id, k) => ({ uid: 'r' + k, id }));
const slots = () => game.slots || CFG.slots || 5;
const rarityOf = (it) => (isT(it) ? (TALISMAN_BY_ID[it.id] || {}).rarity || 0 : 0);
/** 요괴패는 판마다 손에 든다. 한 번 쓰면 없어지는 폭탄패는 그 둘을 한 문장으로 잇는다 (엔진: 터질 때 주머니에서 빠진다) */
const carried = (s, d) => (s.curse ? d : s.bomb ? d.replace(/ ?판마다 손패에 들어온다\.| ?한 번 터지면[^.]*\./g, '') + ' 쓸 때까지 판마다 손패에 들어오고, 한 번 터지면 재가 되어 사라진다.' : /판마다 손패에/.test(d) ? d : d + ' 판마다 손패에 들어온다.');
export function itemInfo(it) { let r = infoOf(it);
  if (it.id==='jar_yogoe') {
    const pool=game.shopSpecials(), choices=Math.min(3,pool.length);
    r.short='요괴패 '+choices+'장 중 1장';
    r.desc=(pool.length>choices ? '요괴패 '+pool.length+'종에서 무작위로 '+choices+'장 공개.' : '지금 받을 수 있는 요괴패 '+choices+'장 공개.') +
      ' 1장을 골라 주머니에 넣는다.' + (game.novice ? ' 첫 도전에는 보너스패 2종이 빠진다.' : '');
  } const s = it.kind === 'special' && SPECIAL_BY_ID[it.id]; if (s) r = { ...r, desc: carried(s, r.desc) }; return r; } // 요괴패는 각 카드의 실제 규칙(cards.js)을 그대로 적는다
function infoOf(it) {
  if (game && game.itemInfo) { const r = game.itemInfo(it); if (r) return r; }
  const d = isT(it) ? TALISMAN_BY_ID[it.id] : it.kind === 'special' ? SPECIAL_BY_ID[it.id] : it.kind === 'book' ? BOOK_BY_ID[it.id] : it.kind === 'jar' ? JARS[it.id] : RELIC_BY_ID[it.kind]; const ed = EDITIONS[it.ed];
  return { kind: it.kind, name: d.name, short: d.short, desc: d.desc, img: d.img, rarity: rarityOf(it), rarityName: isT(it) ? RARITY[d.rarity]?.name || '신물' : it.kind === 'special' ? '요괴패' : it.kind === 'book' ? `${bookLevel(game, it.id)}단 → ${bookLevel(game, it.id) + 1}단` : it.kind === 'jar' ? '신줏단지' : '덱 손질', ed: ed && it.ed, edName: ed ? ed.name : '', edDesc: ed ? ed.desc : '', group: d.group || '덱' };
}
// 같은 자리에서 미구매 결과와 거래 뒤의 결과를 비교한다. 자릿세를 낼 수 없을 때도 0냥 입장과 구분한다.
function compareEntry(a,action){
  const now=afterBuy(null);
  const row=(title,b)=>{
    const warn=b.after==null;
    const words=warn?'자릿세 '+exactCash(-b.left)+' 부족'
      :b.revived?'실타래 소모 → '+exactCash(b.after)
      :b.help?'할머니 지원 '+exactCash(b.help)+' → 0냥'
      :exactCash(b.after);
    return '<div class="tp-entry'+(warn?' danger':'')+'"><span>'+title+'</span><b>'+words+'</b></div>';
  };
  if(a.after===now.after&&a.short===now.short&&a.revived===now.revived&&a.help===now.help&&a.left===now.left){
    return row('입장 결과',a);
  }
  return row('지금 입장',now)+row(action+' 입장',a);
}
const kin = (it) => (isT(it) ? held().filter((t) => TALISMAN_BY_ID[t.id].group === TALISMAN_BY_ID[it.id].group) : []);
export function afterBuy(it, sellUid = null) {
  return shopBudget(game,it,sellUid==null?[]:[sellUid]);
}
const exactCash=n=>n.toLocaleString('ko-KR')+'냥';
function entryText(a){
  const label=a.help?'할머니 지원 후':a.revived?'실타래 부활 후':a.short?'부족':'입장 잔액';
  const amount=exactCash(a.short&&!a.revived?-a.left:a.after);
  return label+' <b>'+amount+'</b>';
}
function cashPath(a){
  if(a.help)return '할머니 지원 '+exactCash(a.help)+' · 입장 0냥';
  if(a.revived)return '자릿세 '+exactCash(-a.left)+' 부족 · 실타래 소모 후 <b>'+exactCash(a.after)+'</b>';
  if(a.short)return '자릿세 <b>'+exactCash(-a.left)+' 부족</b>';
  return '입장 잔액 <b>'+exactCash(a.after)+'</b>';
}
/** 마지막으로 직접 친 판. 광을 팔고 건너뛴 판은 견주지 않는다. 엔진이 남겨 두면(game.lastPan) 그것을, 아니면 이 창에서 본 앞 판을 쓴다. 둘 다 없으면 견주지 않는다 */
let played = null; const lotto = () => game.pan?.result?.type === 'lotto', lastPan = () => (!lotto() ? game.pan : game.lastPan || (played?.g === game ? played.pan : null));
/**
 * 지난 판에 이 부적이 있었다면 점수가 몇 배였나. 지난 판에 먹은 패를 엔진의 calcScore 로 다시 센다. 칸이 찼으면 하나를 팔고 바꿔 끼운 것 가운데 가장 나은 것.
 * 점수를 바꾸지 않는 부적(냥, 견제, 앞으로 자라는 것)은 null 이다. 없는 효과를 지어내지 않는다
 */
let study={offers:[],exchanges:[],lessons:[],pick:null};
// 교체가 가능한 것과 지난 패로 권할 만한 것은 다르다. 판매액이 필요한 경우도 별도로 밝힌다.
function exchangeNote(it,index){
  const ex=study.exchanges[index];
  if(!ex||!bok(it))return null;
  const viable=ex.viable, can=viable.length>0;
  const top=study.offers[index];
  const missing=Math.max(0,due(it)-balance(it));
  const price=unit(it);
  const safe=viable.filter(r=>!r.guarded&&!r.rent.short&&!r.rent.help);
  const protectedOnly=can&&viable.every(r=>r.guarded);
  const label=!can?'교체 불가':missing?'팔면 가능':'교체';
  const funds=!can?(ex.gap?'한 장 팔아도 '+fmt(ex.gap)+price+' 부족':'교체할 수 있는 부적이 없다')
    :top?(top.pos+1)+'번 칸 교체 후 <b>'+fmt(top.balance)+price+'</b>'
    :missing?'판매금 <b>'+fmt(missing)+price+' 이상</b> 필요'
    :'판매금 제외 <b>'+fmt(balance(it)-due(it))+price+'</b> 남음';
  const hint=!can?'':top?' · '+(game.isFinal?'잔액 ':'자릿세 뒤 ')+fmt(top.rent.left)+'냥'
    :protectedOnly?'<br>'+(viable.length===1?TALISMAN_BY_ID[held()[viable[0].pos].id].name+'만 교체 가능':'부활·추가 칸·빚이 걸린 부적만 교체 가능')
    :!safe.length?'<br>교체 전 자릿세와 부적 효과를 확인하세요'
    :' · 교체 가능 '+viable.length+'장';
  return {can,label,funds,hint,top,missing,protectedOnly};
}
function studyShop(){
  study=compareOffers(game,lastPan());
}
function worth(it) {
  const index=game.shop.items.indexOf(it);
  if(index<0||it.sold)return null;
  return study.offers[index]||null;
}
/** 갈래로 모으면 무엇이 달라지는가. 엔진 데이터(relics.js 의 WAYS)에 있을 때만 보인다: { n 몇 장부터 | id 그 일을 하는 부적, short, desc }. 길이 둘인 갈래(피)의 둘째 길 alt 는 그 일을 하는 부적에만 붙인다 */
export const wayOf = (g, id) => { const w = RD.WAYS?.[g]; return !w ? null : w.alt?.id === id ? w.alt : w; };
/** 갈래 세트: 같은 갈래를 n장 모으면 판의 룰이 하나 바뀐다. 글은 relics.js 의 SETS. 옛 엔진이면 null */
export const setOf = (g) => (RD.SETS?.[g] ? { group: g, n: RD.SV?.[g]?.n || 3, ...RD.SETS[g] } : null);
const NUM = ['', '하나', '둘', '셋', '넷', '다섯'], num = (n) => NUM[n] || `${n}장`;
/** 이 물건을 샀을 때 그 갈래가 어디까지 차는가 */
const setIf = (it) => (isT(it) && game.setInfo ? game.setInfo({ add: it.id }).find((s) => s.group === TALISMAN_BY_ID[it.id]?.group) : null);
/** 이 부적을 떼면 깨지는 세트. 갈래에 딱 n장일 때만 */
const setLost = (t, to = null) => { const s = game.setInfo?.().find((x) => x.group === TALISMAN_BY_ID[t.id]?.group && x.on && x.have <= x.n); return s && TALISMAN_BY_ID[to?.id]?.group !== s.group ? s : null; };
const lostText = (s) => (s ? `<br><b class="r">${groupTitle(s.group)} 부적 ${num(s.n)}이 깨진다.</b> ${s.short}` : '');
/** 자리 넘치는 글자는 옆으로 눌러 담는다 (잘리거나 삐져나오지 않게) */
function squeeze(box) { const b = box.firstElementChild; if (!b) return; b.style.transform = ''; if (box.classList.contains('ishort')) { const it = box.parentElement; it.classList.remove('two'); if (b.offsetWidth > box.clientWidth) it.classList.add('two'); } // 긴 효과 글은 누르지 않고 두 줄로 쓴다
  const k = box.clientWidth / b.offsetWidth; if (k < 1) b.style.transform = `scaleX(${k.toFixed(3)})`; }

// ───────────────────────── 할머니 말 ─────────────────────────
const SAY = {
  omen3: ['허허… 저건 나도 함부로 안 꺼내는 물건이다.', '오늘 네 운이 좋구나. 저 금빛을 보아라.'],
  omen4: ['그건… 만지지 마라. 아니, 네가 정 원한다면.', '값은 냥으로만 치르는 게 아니란다.'],
  heirloom: ['네가 맡긴 그 부적, 잘 간직해 뒀단다.'],
  prey: ['그걸 맷돌 옆에 두고 갈 셈이냐?'],
  jar: ['뚜껑 열면 도로 못 덮는다. 뭐가 튀어나올지는 나도 모른다.', '오래 묵힌 단지다. 손부터 씻고 열어라.'], jarTook: ['옳지, 그놈이 너를 골랐구나.', '그건 내가 아끼던 건데… 가져가라.'], jarSkip: ['열어 놓고 도로 덮어? 배포 한번 크구나.'],
  book: ['잘 봐 둬라. 이 수는 네 어미한테도 안 가르쳤다.', '한 단 올랐으니 손끝이 달라질 게다.'], fuse: ['둘을 한데 태우면 신이 내린다. 합굿을 벌여 보겠느냐?'], fused: ['내렸다, 내렸어! 이게 바로 신물이다.'],
  swap: ['먼저 바꿀 부적을 골라라. 값을 보고 결정해도 된다.'],
  cursed: ['부정이 탔구나. 저주패부터 태워 없애라.'],
};
/** 대사 한 줄. {m} 자리에는 냥이 들어간다 */
export function shopSay(key, face = 'calm', m = null) {
  const all = LINES[key] || SAY[key] || [key], ok = m == null ? all.filter((t) => !t.includes('{m}')) : all;
  $('#shop-say-text').textContent = `"${pick(ok.length ? ok : all).replace('{m}', fmt(m || 0))}"`; $('#shop-say .say-face').src = FACE[face] || FACE.calm;
}
/** r305/r306 Dots 100/100 SSOT: 구매(또는 교체 판매) 직후 엔진 _checkSamhap()이 실제로 주사 각성시킬 대상 부적을 순수 계산 */
export function samhapTargetAfter(it, g = game, sellUid = null) {
  if (!it || it.sold || (it.kind !== 'talisman' && it.kind !== 'relic')) return null;
  const grp = TALISMAN_BY_ID[it.id]?.group;
  if (!grp || g?.samhapDone?.[grp]) return null;
  const remaining = (g?.talismans || []).filter((t) => sellUid == null || t.uid !== sellUid);
  const afterKin = [...remaining.filter((t) => TALISMAN_BY_ID[t.id]?.group === grp), it];
  if (afterKin.length < 3) return null;
  return afterKin
    .filter((x) => !x.ed)
    .sort((a, b) => (TALISMAN_BY_ID[b.id]?.price || 0) - (TALISMAN_BY_ID[a.id]?.price || 0))[0] || null;
}
function viableSwapUids(it, g = game, idx = -1, exchangeOpt = null) {
  const owned = g?.talismans || [];
  const cap = typeof g?.slots === 'number' ? g.slots : (typeof g?.maxTalismans === 'number' ? g.maxTalismans : (g?.stake === 5 ? 4 : 5));
  const ex = exchangeOpt || (idx >= 0 && g === game ? study.exchanges?.[idx] : null);
  if (ex && Array.isArray(ex.viable)) return ex.viable.map((v) => v.uid);
  const price = it.free ? 0 : (it.price || 0);
  const usesBok = g?.usesBok ? g.usesBok(it) : g?.bok != null;
  const hasBal = usesBok ? Number.isFinite(g?.bok) : Number.isFinite(g?.nyang);
  const curBal = usesBok ? (g?.bok ?? 0) : (g?.nyang ?? 0);
  return owned.filter((t) => {
    if (t.id === 'soulbond') {
      const otherSb = owned.some((x) => x.uid !== t.uid && x.id === 'soulbond');
      const nextCap = g?._slotsWith ? g._slotsWith(otherSb) : (cap - 1);
      if (owned.length > nextCap) return false;
    }
    const sp = g?.sellPrice ? g.sellPrice(t.uid) : 0;
    if (sp < 0 && Number.isFinite(g?.nyang) && g.nyang + sp < 0) return false;
    if (price > 0 && hasBal) {
      const gainToSame = usesBok ? (sp >= 0 ? sp : 0) : sp;
      if (curBal + gainToSame < price) return false;
    }
    return true;
  }).map((t) => t.uid);
}
/** r306 Dots 100/100 SSOT: 가득 찬 칸 교체 시 합법 교체 후보별 거래 후 갈래 수 범위 { min, max } */
export function exchangeGroupRange(it, g = game, idx = -1, exchangeOpt = null) {
  if (!it || it.sold || (it.kind !== 'talisman' && it.kind !== 'relic')) return null;
  const grp = TALISMAN_BY_ID[it.id]?.group;
  if (!grp) return null;
  const owned = g?.talismans || [];
  const cap = typeof g?.slots === 'number' ? g.slots : (typeof g?.maxTalismans === 'number' ? g.maxTalismans : (g?.stake === 5 ? 4 : 5));
  if (it.id === 'soulbond' || !owned.length || owned.length < cap) return null;
  const uids = viableSwapUids(it, g, idx, exchangeOpt);
  const basis = uids.length ? uids : owned.map((t) => t.uid);
  let min = Infinity, max = 0;
  for (const uid of basis) {
    const cnt = owned.filter((t) => t.uid !== uid && TALISMAN_BY_ID[t.id]?.group === grp).length + 1;
    if (cnt < min) min = cnt;
    if (cnt > max) max = cnt;
  }
  return Number.isFinite(min) ? { min, max, viableCount: uids.length } : null;
}
/** r306 Dots 100/100 SSOT: 직접 구매·가득 찬 칸 교체(동갈래/타갈래 · 대상 변동성 · 교체 후 갈래 수)를 엔진 _checkSamhap과 1:1 동치 판정 */
export function samhapOfferInfo(it, g = game, idx = -1, exchangeOpt = null) {
  const NO = { ready: false, conditional: false, targetVaries: false, target: null, targets: [], outcomes: [], minPostCount: 0, maxPostCount: 0, qualifyingUids: [], totalViable: 0, matesCount: 0 };
  if (!it || it.sold || (it.kind !== 'talisman' && it.kind !== 'relic')) return NO;
  const grp = TALISMAN_BY_ID[it.id]?.group;
  if (!grp || g?.samhapDone?.[grp]) return NO;
  if (g?.owns ? g.owns(it.id) : (g?.talismans || []).some((t) => t.id === it.id)) return NO;
  const owned = g?.talismans || [];
  const matesCount = owned.filter((t) => TALISMAN_BY_ID[t.id]?.group === grp).length;
  const cap = typeof g?.slots === 'number' ? g.slots : (typeof g?.maxTalismans === 'number' ? g.maxTalismans : (g?.stake === 5 ? 4 : 5));
  const needsSwap = it.id !== 'soulbond' && owned.length > 0 && owned.length >= cap;
  const price = it.free ? 0 : (it.price || 0);
  const usesBok = g?.usesBok ? g.usesBok(it) : g?.bok != null;
  const hasBal = usesBok ? Number.isFinite(g?.bok) : Number.isFinite(g?.nyang);
  const curBal = usesBok ? (g?.bok ?? 0) : (g?.nyang ?? 0);

  if (!needsSwap) {
    if (price > 0 && hasBal && curBal < price) return NO;
    const target = samhapTargetAfter(it, g, null);
    if (!target) return NO;
    const postCount = matesCount + 1;
    return { ready: true, conditional: false, targetVaries: false, target, targets: [target.id], outcomes: [{ uid: null, postCount, target }], minPostCount: postCount, maxPostCount: postCount, qualifyingUids: [], totalViable: 0, matesCount };
  }

  const viableUids = viableSwapUids(it, g, idx, exchangeOpt);
  if (!viableUids.length) return NO;
  const outcomes = viableUids.map((uid) => ({
    uid,
    postCount: owned.filter((t) => t.uid !== uid && TALISMAN_BY_ID[t.id]?.group === grp).length + 1,
    target: samhapTargetAfter(it, g, uid),
  }));
  const qualifying = outcomes.filter((o) => o.target);
  if (!qualifying.length) return NO;
  const distinctTargets = [...new Set(qualifying.map((q) => q.target.id))];
  const targetVaries = distinctTargets.length > 1;
  const postCounts = outcomes.map((o) => o.postCount);
  return {
    ready: true,
    conditional: qualifying.length < viableUids.length,
    targetVaries,
    target: targetVaries ? null : qualifying[0].target,
    targets: distinctTargets,
    outcomes,
    minPostCount: Math.min(...postCounts),
    maxPostCount: Math.max(...postCounts),
    qualifyingUids: qualifying.map((q) => q.uid),
    totalViable: viableUids.length,
    matesCount,
  };
}
export function isSamhapOffer(it, g = game, idx = -1, exchangeOpt = null) {
  return samhapOfferInfo(it, g, idx, exchangeOpt).ready;
}
/** r307 Dots 100/100 SSOT: 교체 판매(sellUid 제거) 후 보너스패를 보존한 실제 연쇄 묶음 목록 */
export function postSwapBuild(g = game, sellUid = null) {
  const base = g?.setCards ? g.setCards.slice() : [...(g?.talismans || []).map((t) => t.id), ...(g?.bonusDeck || []).map((b) => b?.id || b)];
  if (sellUid == null) return base;
  const outT = (g?.talismans || []).find((t) => t.uid === sellUid);
  if (!outT) return base;
  const pos = base.indexOf(outT.id);
  if (pos >= 0) base.splice(pos, 1);
  return base;
}
/** r307 Dots 100/100 SSOT: 가득 찬 칸 교체 시 합법 교체 후보별 연쇄 묶음 장수·반복 한도·시너지 파트너 변동 예측 (실제 교체 전 대비 순증 up 판정) */
export function exchangeChainInfo(it, g = game, idx = -1, exchangeOpt = null) {
  if (!it || it.sold || (it.kind !== 'talisman' && it.kind !== 'relic')) return null;
  const owned = g?.talismans || [];
  const cap = typeof g?.slots === 'number' ? g.slots : (typeof g?.maxTalismans === 'number' ? g.maxTalismans : (g?.stake === 5 ? 4 : 5));
  if (it.id === 'soulbond' || !owned.length || owned.length < cap) return null;
  const viableUids = viableSwapUids(it, g, idx, exchangeOpt);
  if (!viableUids.length) {
    return { empty: true, viableCount: 0, outcomes: [], name: null, setKey: null, beforeN: 0, beforeTimes: 0, minN: 0, maxN: 0, minTimes: 0, maxTimes: 0, upAny: false, upAll: false, varies: false, minL: 0, maxL: 0, retainedLinks: [], conditionalLinks: [] };
  }
  const beforeBuild = postSwapBuild(g, null);
  const setKey0 = linkOf(it.id)?.set || null;
  const beforeN = setKey0 ? beforeBuild.filter((o) => linkOf(o)?.set === setKey0).length : 0;
  const beforeTimes = setKey0 ? setTimes(beforeN) : 0;
  const outcomes = viableUids.map((uid) => {
    const pb = postSwapBuild(g, uid);
    const rawSet = setWith(it.id, pb);
    const set = rawSet ? { ...rawSet, beforeN, beforeTimes, up: rawSet.times > beforeTimes } : null;
    return { uid, set, links: linksWith(it.id, pb) };
  });
  const sets = outcomes.map((o) => o.set).filter(Boolean);
  const name = sets[0]?.name || null;
  const setKey = sets[0]?.set || null;
  const minN = sets.length ? Math.min(...sets.map((s) => s.n)) : 0;
  const maxN = sets.length ? Math.max(...sets.map((s) => s.n)) : 0;
  const minTimes = sets.length ? Math.min(...sets.map((s) => s.times)) : 0;
  const maxTimes = sets.length ? Math.max(...sets.map((s) => s.times)) : 0;
  const upAny = sets.some((s) => s.up);
  const upAll = sets.length > 0 && sets.every((s) => s.up);
  const varies = minN !== maxN || minTimes !== maxTimes || upAny !== upAll;
  const linkCounts = outcomes.map((o) => o.links.length);
  const minL = linkCounts.length ? Math.min(...linkCounts) : 0;
  const maxL = linkCounts.length ? Math.max(...linkCounts) : 0;
  const seenMap = new Map();
  for (const o of outcomes) for (const l of o.links) if (!seenMap.has(l.id)) seenMap.set(l.id, l);
  const retainedLinks = [], conditionalLinks = [];
  for (const [lid, link] of seenMap.entries()) {
    if (outcomes.every((o) => o.links.some((l) => l.id === lid))) retainedLinks.push(link);
    else conditionalLinks.push(link);
  }
  return { empty: false, viableCount: viableUids.length, outcomes, name, setKey, beforeN, beforeTimes, minN, maxN, minTimes, maxTimes, upAny, upAll, varies, minL, maxL, retainedLinks, conditionalLinks };
}
/** Muse r293 §3 TOP 1: 한국어 말맛 + 실규칙 수치 이중 코딩 할머니 한마디 (장·단문 이원화, 0ms 비차단) */
export function grannyDualTip(g = game, narrow = typeof window !== 'undefined' && window.innerWidth < 760) {
  if (!g || !g.shop) return '';
  const items = g.shop.items || [];
  // 1) 삼합 주사 각성 후보가 진열대에 있을 때
  let samhapHit = null, samhapInfo = null;
  for (let idx = 0; idx < items.length; idx++) {
    const info = samhapOfferInfo(items[idx], g, idx);
    if (info.ready) { samhapHit = items[idx]; samhapInfo = info; break; }
  }
  if (samhapHit) {
    const gt = groupTitle(TALISMAN_BY_ID[samhapHit.id]?.group) || '같은 갈래';
    if (samhapInfo.conditional) {
      return narrow
        ? `교체 잘 고르면 삼합여 — <b>${gt}</b> 무료 주사 ×1.5`
        : `교체할 부적만 잘 고르면 — <b>${gt}</b> 삼합 무료 주사 ×1.5`;
    }
    return narrow
      ? `삼합 각성 기회여 — <b>${gt}</b> 무료 주사 ×1.5`
      : `둘이 모였으면 셋째로 각성시켜라 — <b>${gt}</b> 삼합 무료 주사 ×1.5`;
  }
  // 2) 다음 리롤 1회로 희귀+ 천장 확정일 때
  if ((g.shopPity || 0) >= 3 && g.hasAvailableRare?.()) {
    return narrow
      ? `다음 리롤 금빛이여 — <b>1회</b> 뒤 희귀+ 확정`
      : `세 번을 참았으니 다음엔 금빛이여 — 리롤 <b>1회</b> 뒤 희귀+ 확정`;
  }
  // 3) 10판 도전 누적 목표 진행 중일 때
  if (g.trial && g.finalGoal && !g.finalGoal.won) {
    const leftTxt = trialNumber(g.finalGoal.left);
    const pans = g.finalGoal.pansLeft;
    const pTxt = pans > 0 ? `${pans}판` : '마지막 판';
    return narrow
      ? `새벽 <b>${pTxt}</b> — 목표까지 <b>${leftTxt}냥</b>`
      : `새벽이 코앞이여, 한 판이 아깝다 — 남은 <b>${pTxt}</b> · 목표까지 <b>${leftTxt}냥</b>`;
  }
  // 4) 일반 헌트 모드 목표 거리
  if (g.hunt && g.gate && g.gate.left > 0) {
    const leftTxt = trialNumber(g.gate.left);
    return narrow
      ? `패는 모을수록 세진다 — <b>${g.gate.title}</b>까지 <b>${leftTxt}냥</b>`
      : `부적은 아끼면 종이여, 맞춰 써라 — <b>${g.gate.title}</b>까지 <b>${leftTxt}냥</b>`;
  }
  return '';
}
/** 굿당의 알림은 위쪽 알림판 대신 할머니 말상자 둘째 줄에 적는다 (진열대와 부적 줄을 가리지 않게) */
function tell(msg, bad = false, key = '') {
  $('#shop-say-text small')?.remove();
  const s=el('small', bad?'bad':'', msg);
  if(key)s.dataset.forItem=key;
  $('#shop-say-text').appendChild(s);
}

// ───────────────────────── 그리기 ─────────────────────────
let cur = 'i:0';        // 지금 고른 것 (data-k)
let swap = null;        // 칸이 꽉 차 "무엇을 팔까"를 묻는 중이면 진열 번호
let sure = -1;          // 부적을 팔고 바로 사는 길에서 이미 물어본 진열 번호
let touchPick = -1;     // 모바일 1탭 미리보기 중인 진열 번호 (2탭 시 실제 구매)
let act = null;         // 단추 달린 쪽지를 연 부적 uid
function clearTouchPick() {
  if (touchPick < 0) return;
  touchPick = -1;
  $$('#shop-grid .item.mob-pick').forEach((n) => {
    n.classList.remove('mob-pick');
    if (n.classList.contains('poor')) n.setAttribute('aria-description', '잔액 부족 · 정보만 확인');
    else n.removeAttribute('aria-description');
  });
}
const landing = new Set(); // 날아오는 중이라 아직 안 보이는 부적

/** 부적 칸이 다 찼는가 */
const crammed = () => !!game.sellTalisman && held().length > 0 && held().length >= slots();
function displayEffect(it,inf){
  if(it.id==='bell7')return TV.bell7.need+'번째 강탈 시 판 배수 x'+TV.bell7.win+' (판당 1회)';
  if(it.id==='bloodtalisman')return '폭탄 연쇄 · 판 배수 x'+TV.bloodtalisman.x+' (판당 1회)';
  return inf.short;
}
function rentBadge(it,a){
  const missing=(-a.left).toLocaleString('ko-KR'), pig=(bok(it)||given(it))&&game._piggy();
  const why=pig?'복돼지 수익 없음':'사면 자릿세';
  const label=(pig?'복돼지 '+pig.toLocaleString('ko-KR')+'냥을 못 받아 ':'')+'구매 후 자릿세 '+missing+'냥 부족';
  return '<span class="iwarn'+(pig?' pig-loss':'')+'" aria-label="'+label+'"><span>'+why+'</span><b>'+(pig?'자릿세 ':'')+fmt(-a.left)+'냥 부족</b></span>';
}
function itemNode(it, i) {
  const inf = itemInfo(it); const r = rarityOf(it); const mates = it.sold ? [] : kin(it); const aft = it.sold ? null : afterBuy(it);
  const trade=exchangeNote(it,i);
  const packed = !it.sold && crammed(), can = packed && aft.left >= 0 && balance(it) >= due(it), free = can && !isT(it) && it.id !== 'jar_tali' && !(it.id === 'jar_yogoe' && game.specials.length >= (game.pouchMax || CFG.pouch || 4));
  const cls = ['item', isT(it) ? 'r' + r : it.kind === 'special' ? 'k-special' : it.kind === 'book' ? 'k-book' : it.kind === 'jar' ? 'k-jar' : 'k-deck'];
  const isPoor = !it.sold && (trade ? !trade.can : balance(it) < due(it));
  if (it.ed) cls.push('ed-' + it.ed); if (it.sold) cls.push('sold'); if (isPoor) cls.push('poor'); else if (!trade && aft && worsensRent(it,aft)) cls.push('short'); if (it.free) cls.push('gift');
  if (it.heirloom) cls.push('heir'); if (it.pinned && !it.sold) cls.push('pinned'); if (it.pityHit && !it.sold) cls.push('pity-hit'); if (mates.length) cls.push('kin'); if (swap === i) cls.push('want');
  const wt = it.sold ? null : worth(it), way = isT(it) ? wayOf(inf.group, it.id) : null, si = isT(it) && !it.sold ? setIf(it) : null, setWin = !!(si && mates.length && si.have === si.n);
  const exchange=!it.sold&&isT(it)&&it.id!=='soulbond'&&crammed();
  const samhapInfo = samhapOfferInfo(it, game, i);
  const samhapReady = samhapInfo.ready;
  const mate = isT(it) && !it.sold ? game.fuseHint?.(it.id) : null; if (mate) cls.push('mate'); if (setWin) cls.push('setwin'); if (samhapReady) cls.push('samhap-ready');
  if(exchange)cls.push('exchange');
  const prize = !it.sold && it.id && game.pan?.result?.winTalisman === it.id ? victoryOffer(game) : null;
  const earned = prize?.index === i;
  if (earned) cls.push('just-won');
  if(wt&&wt===study.pick&&game.round>=2&&game.bok!=null&&swap==null)cls.push('past-best');
  const b = el('button', cls.join(' ')); b.dataset.k = 'i:' + i; const img = it.kind === 'book' || it.kind === 'jar' ? growArt((it.kind === 'book' ? BOOK_BY_ID : JARS)[it.id]) : art(inf.img);
  const full = it.heirloom && bok(it) && isT(it) ? game.charmPrice(TALISMAN_BY_ID[it.id].price) : 0;
  const paper = `assets/talismans/paper_${r}.png`;
  const samhapBadge = samhapInfo.conditional ? '삼합 조건부 · 주사 각성' : (mates.length === 2 ? '삼합 2/3 · 주사 각성!' : '삼합 · 주사 각성!');
  const exRange = exchange ? exchangeGroupRange(it, game, i) : null;
  const groupTag = !isT(it) ? '' : mates.length
    ? (exRange
        ? `<i class="ic ic-knot"></i>${groupTitle(inf.group)} ${exRange.min === exRange.max ? (exRange.min === mates.length ? `${exRange.min}장 유지` : (si && exRange.min <= si.n ? `${exRange.min}/${si.n}` : `${exRange.min}장`)) : `${exRange.min}~${exRange.max}장`}`
        : `<i class="ic ic-knot"></i>${groupTitle(inf.group)} ${way?.n && mates.length < way.n ? `${mates.length + 1}/${way.n}` : si ? `${it.ed ? '' : '부적 '}${si.have > si.n ? `${si.have}장` : `${si.have}/${si.n}`}` : `${it.ed ? '' : '부적 '}${mates.length + 1}장째`}`)
    : groupTitle(inf.group);
  b.innerHTML = `<i class="iframe"></i><i class="iglow"></i>${r && !missing.has(paper) ? `<i class="ipaper" style="background-image:url('${paper}')"></i>` : ''}<i class="ipic" style="background-image:url('${img}')"></i>`
    + (it.ed ? `<i class="ised"${missing.has(`assets/talismans/ed_${it.ed}.png`) ? '' : ` style="background-image:url('assets/talismans/ed_${it.ed}.png')"`}></i><i class="ised-shine"></i>` : '')
    + (isT(it) ? `<span class="igroup">${groupTag}</span>` : free ? '<span class="igroup ifree">칸 필요 없음</span>' : '')
    + (it.ed ? `<span class="ied">${inf.edName}</span>` : '')
    + (it.heirloom ? `<span class="iheir"><b>${full > it.price ? '맡긴 부적 · 반값' : '맡긴 부적'}</b></span>` : samhapReady ? `<span class="iheir isamhap"><b>${samhapBadge}</b></span>` : mate ? '<span class="iheir imate"><b>합굿 짝</b></span>' : setWin ? `<span class="iheir isetwin"><b>${groupTitle(inf.group)} 세트 완성!</b></span>` : (it.pityHit && !it.sold) ? '<span class="iheir ipity"><b>천장 확정!</b></span>' : '')
    + `<span class="irare"><b>${inf.rarityName}${it.pityHit && !it.sold ? '<em class="pity-flag"> · 천장</em>' : ''}${exchange?'<em class="swap-flag"> · '+(trade?.label||'교체')+'</em>':''}</b></span><span class="iname"><b>${inf.name}</b></span><span class="ishort"><b>${displayEffect(it,inf)}</b></span>${marks(it, wt, i)}<span class="iprice ${bok(it)?'price-bok':''}"><b><i class="ic ${bok(it)?'ic-pouch':'ic-coin'}"></i>${full > it.price ? `<s>${fmt(full)}</s> → ` : ''}${it.free ? '거저' : `${fmt(it.price)}${unit(it)}`}</b></span>`
    + (!it.sold ? `<span class="ipin${it.pinned ? ' on' : ''}" aria-hidden="true"><b>${it.pinned ? '고정됨' : (isMobile ? '리롤 고정' : '고정')}</b></span>` : '')
    + (it.sold ? '<span class="isold">팔림</span>' : isPoor ? '<span class="ipoor-tag" aria-hidden="true">잔액 부족</span>' : !trade && aft && balance(it) >= due(it) && worsensRent(it,aft) ? rentBadge(it,aft) : '');
  if (earned && !$('.iheir', b)) {
    const cost = !exchange && prize.missing ? ' · '+fmt(prize.missing)+prize.unit+' 부족' : '';
    b.append(el('span', 'iheir won-tag', '<b>새로 소장'+cost+'</b>'));
  }
  if(wt&&wt===study.pick&&game.round>=2&&game.bok!=null&&swap==null)b.setAttribute('aria-describedby','shop-up');
  if(wt&&!wt.out){b.dataset.trialWas=String(wt.was);b.dataset.trialTotal=String(wt.total);}
  if (it.sold) b.tabIndex = -1;
  b.setAttribute('aria-label', `${inf.name} · ${inf.rarityName} · ${it.sold ? '팔림' : it.free ? '거저' : `${fmt(it.price)}${unit(it)}`}${isPoor ? ' · 잔액 부족' : ''}${it.pinned && !it.sold ? ' · 고정됨' : ''}${it.pityHit && !it.sold ? ' · 천장 확정' : ''}`);
  if (isPoor) b.setAttribute('aria-description', '잔액 부족 · 정보만 확인');
  b.addEventListener('click', (ev) => {
    setKeys(false);
    const pinEl = $('.ipin', b);
    let nearPin = !!ev.target.closest?.('.ipin');
    // KEI L-18 / Duet L13: Chromium 터치 보정(touch-adjustment)이 카드 정중앙 탭을 상단 .ipin으로 끌어당긴 오판정 차단
    if (nearPin && isMobile && pinEl && ev.clientX && ev.clientY) {
      const pr = pinEl.getBoundingClientRect();
      if (pr.width > 0 && (ev.clientY > pr.bottom + 10 || ev.clientX < pr.left - 12)) nearPin = false;
    }
    // SUSU H3: 선택된 카드에서 .ipin 근접 오탭(화면 기준 10px 이내)은 오구매 대신 고정 토글로 처리
    if (!nearPin && isMobile && touchPick === i && pinEl && ev.clientX && ev.clientY) {
      const pr = pinEl.getBoundingClientRect();
      if (pr.width > 0 && ev.clientX >= pr.left - 10 && ev.clientX <= pr.right + 12 && ev.clientY >= pr.top - 14 && ev.clientY <= pr.bottom + 8) nearPin = true;
    }
    if (nearPin) {
      if (it.sold || swap != null || growUp() || rolling) return;
      ev.stopPropagation();
      clearTouchPick();
      doTogglePin(i);
      return;
    }
    if (isMobile && !it.sold && swap == null && !growUp() && touchPick !== i) {
      ev.stopPropagation();
      clearTouchPick();
      touchPick = i;
      b.classList.add('mob-pick');
      if (!meta.settings.lowSpec && !isReducedMotion()) {
        b.classList.remove('scan-flash');
        void b.offsetWidth;
        b.classList.add('scan-flash');
        setTimeout(() => b.classList.remove('scan-flash'), 170);
      }
      b.setAttribute('aria-description', b.classList.contains('poor') ? '잔액 부족 · 정보만 확인' : '한 번 더 누르면 구매');
      audio.hover(); haptic(6);
      itemTip(b, i);
      return;
    }
    clearTouchPick();
    buyItem(i);
  });
  b.addEventListener('contextmenu', (ev) => {
    if (it.sold || swap != null || growUp() || rolling) return;
    ev.preventDefault();
    doTogglePin(i);
  });
  return b;
}
/** 이어짐: 붙인 부적과 이번 런에 섞인 보너스패 가운데 서로 부르는 것. 부적이 먼저 온다 */
const build = () => game.setCards || [...held().map((t) => t.id), ...(game.bonusDeck || []).map((b) => b?.id || b)]; // 엔진이 묶음을 세는 바로 그 목록(길잡이패도 한 장)
const linksOf = (id) => linksWith(id, build());
/** 묶음의 뜻을 아직 모르는가. 서로 다른 물건에서 세 번 볼 때까지는 풀어서 적고, 그 뒤로는 짧게 적는다 */
let setFor = null; const newSet = (id) => { const n = meta.seen.setTold | 0; if (n >= 3 && setFor !== id) return false; if (setFor !== id) { setFor = id; meta.seen.setTold = n + 1; } return true; };
/** 쪽지에 적는 묶음과 서로 맞는 것. 한 줄 까닭을 접으면 둘, 펴면 넷까지. 가득 찬 칸 교체 시 합법 교체 후보별 변동 범위를 표시한다 */
function linkText(id, it = null, idx = -1) {
  const ex = it ? exchangeChainInfo(it, game, idx) : null;
  if (ex) {
    if (ex.empty) return '';
    const n = more ? 4 : 2;
    const nTxt = ex.minN === ex.maxN ? `${ex.minN}장` : `${ex.minN}~${ex.maxN}장`;
    const tTxt = ex.minTimes === ex.maxTimes ? `${ex.minTimes}회` : `${ex.minTimes}~${ex.maxTimes}회`;
    let set = '';
    if (ex.name) {
      if (ex.varies) {
        set = `<span class="tl-set">${ex.name} ${nTxt} · <b>반복 최대 ${tTxt}</b> (교체 선택에 따라)</span>`;
      } else if (ex.upAll) {
        set = `<span class="tl-set">${ex.name} ${nTxt} 편성 · <b>반복은 차례당 최대 ${tTxt}</b></span>`;
      } else if (ex.minN >= 2 || more) {
        set = `<span class="tl-set">${ex.name} 묶음 ${nTxt}${ex.minTimes > 1 ? ` · <b>반복 최대 ${tTxt}</b>` : ''}</span>`;
      }
    }
    const allL = [...ex.retainedLinks.map((x) => ({ ...x, cond: false })), ...ex.conditionalLinks.map((x) => ({ ...x, cond: true }))];
    if (!set && !ex.maxL) return '';
    const cTxt = ex.minL === ex.maxL ? `${ex.minL}장` : `${ex.minL}~${ex.maxL}장`;
    const linkHead = ex.maxL > 0
      ? (ex.conditionalLinks.length && allL.length > ex.maxL
          ? `<b>교체 후 ${cTxt}과 맞는다</b> · <small>${ex.retainedLinks.length ? '전체' : '유지 조건'} 후보 ${allL.length}장</small>`
          : `<b>교체 후 ${cTxt}과 맞는다</b>`)
      : '';
    const fmtWhy = (x) => `<span class="tl">${x.why}${x.cond ? ' (유지 시)' : ''}</span>`;
    return `<div class="tp-kin tp-link">${set}${ex.maxL > 0 ? `${linkHead}${fmtWhy(allL[0])}` : ''}${ex.maxL > 0 && allL.length > 1 ? `<span class="tl-more">${allL.slice(1, n).map(fmtWhy).join('')}${allL.length > n ? `<span class="tl">그 밖에 ${allL.length - n}장</span>` : ''}</span>` : ''}</div>`;
  }
  const l = linksOf(id), s = setWith(id, build()), n = more ? 4 : 2; if (!l.length && !s) return '';
  const set = !s ? '' : held().some(t=>t.id===id)
    ? `<span class="tl-set">${s.name} 묶음 · <b>현재 ${s.n}${s.next?'/'+s.next[0]:'장'}</b>${s.next?` · ${s.next[0]}장 시 반복 최대 ${s.next[1]}회`:''}</span>`
    : s.up ? `<span class="tl-set">${s.name} ${s.n}장 편성 · <b>반복은 차례당 최대 ${s.times}회</b></span>` : (s.n > 1 || more) && s.next && newSet(id) ? `<span class="tl-set">${s.name} 부적과 보너스패 ${sayStep(s.next)}. <b>사면 ${s.n}/${s.next[0]}</b></span>` : s.n < 2 && !more ? '' : `<span class="tl-set">${s.name} 묶음 ${s.n}장째${s.times > 1 ? ` · <b>반복 최대 ${s.times}회</b>` : ''}${s.next ? ` · ${sayStep(s.next)}` : ''}</span>`;
  if (!set && !l.length) return ''; return `<div class="tp-kin tp-link">${set}${l.length ? `<b>내 것 ${l.length}장과 맞는다</b><span class="tl">${l[0].why}</span>` : ''}${l.length > 1 ? `<span class="tl-more">${l.slice(1, n).map((x) => `<span class="tl">${x.why}</span>`).join('')}${l.length > n ? `<span class="tl">그 밖에 ${l.length - n}장</span>` : ''}</span>` : ''}</div>`;
}
/** 물건에 붙는 딱지. 이 한 장으로 묶음이 고비를 넘으면 그것을 먼저 알린다 */
function marks(it, wt, idx = -1) {
  const link = isT(it) && !it.sold ? linkChip(it, !!wt, idx) : '';
  const worthPrefix = link && (meta.settings?.bigText || /~\d\d/.test(link) || (wt && wt.x >= 99.5)) ? '' : '지난 판 ';
  const l = [wt ? `<em class="iworth">${worthPrefix}x${wt.x < 10 ? Number(wt.x.toFixed(1)) : fmt(Math.round(wt.x))}</em>` : '', link].filter(Boolean);
  return l.length ? `<span class="imark"><b>${l.join('')}</b></span>` : '';
} // 그림을 덮지 않게 효과 글과 값 사이에 둔다
function linkChip(itOrId, low, idx = -1) {
  const it = typeof itOrId === 'string' ? null : itOrId;
  const id = typeof itOrId === 'string' ? itOrId : itOrId.id;
  const ex = it ? exchangeChainInfo(it, game, idx) : null;
  const big = !!meta.settings?.bigText;
  if (ex) {
    if (ex.empty) return '';
    if (ex.upAny) {
      const nTxt = ex.minN === ex.maxN ? `${ex.minN}장` : `${ex.minN}~${ex.maxN}장`;
      const tTxt = ex.minTimes === ex.maxTimes ? `${ex.minTimes}회` : `${ex.minTimes}~${ex.maxTimes}회`;
      const rng = ex.minN !== ex.maxN || ex.minTimes !== ex.maxTimes;
      if (big) return `<em class="ilink up">${low ? '' : `${nTxt} · `}최대 ${tTxt}</em>`;
      return `<em class="ilink up">${low ? '' : `${(rng && ex.maxTimes >= 10) || ex.maxN >= 10 ? '' : '묶음 '}${nTxt} · `}${rng || low || ex.maxTimes >= 10 ? '' : '반복 '}최대 ${tTxt}</em>`;
    }
    if (ex.maxL > 0) {
      const cTxt = ex.minL === ex.maxL ? `${ex.minL}장` : `${ex.minL}~${ex.maxL}장`;
      return `<em class="ilink">${low ? `${cTxt} 맞음` : `내 것 ${cTxt}과 맞음`}</em>`;
    }
    return '';
  }
  const n = linksOf(id).length, s = setWith(id, build());
  if (s?.up) {
    if (big) return `<em class="ilink up">${low ? '' : `${s.n}장 · `}최대 ${s.times}회</em>`;
    return `<em class="ilink up">${low ? '' : `${s.n >= 10 ? '' : '묶음 '}${s.n}장 · `}${low || s.times >= 10 ? '' : '반복 '}최대 ${s.times}회</em>`;
  }
  return n ? `<em class="ilink">${low ? `${n}장 맞음` : `내 것 ${n}장과 맞음`}</em>` : '';
}
/** 실제 판 종료와 같은 조건으로 소모될 부적을 표시한다. */
function preyMap() {
  const list = held(), out = new Map();
  for (const [i,t] of list.entries()) if (t.id==='millstone') {
    const food = TX.millFood(list,i);
    if (food) out.set(food.uid,t);
  }
  return out;
}
/** 부적 줄 위에 적는 갈래 소식: 모인 것 먼저, 다음은 하나 모자란 것 */
const setSay = () => { const s = game.setInfo?.()[0]; return !s ? '' : s.on ? `<em class="gain">${groupTitle(s.group)} 부적 ${num(s.n)}: ${s.short}</em>` : s.left === 1 ? `<em>${groupTitle(s.group)} 부적 하나 더: ${s.short}</em>` : ''; };
let saving = new Set(); // 자릿세가 모자랄 때, 하나만 팔아도 살 수 있는 부적
let preySeen = ''; // 이미 일러 준 먹이
const preyKey = () => [...preyMap().keys()].join();
/** 먹이가 바뀌면 할머니가 알려 준다 */
function warnPrey() {
  const m = preyMap(), k = preyKey(); if (k === preySeen) return false; preySeen = k; if (!m.size) return false;
  const [, mill] = [...m][0]; audio.curse?.(); tell('판이 끝나면 ' + talismanGrowth(mill), true); return true;
}
/**
 * 부적 하나를 옮겨 이득이면 어디로 몇 칸, 배수가 얼마에서 얼마로 가는지. 지난 판에 먹은 패를 엔진의 calcScore 로 다시 센다.
 * 맷돌의 먹이가 달라지는 자리는 권하지 않는다(맷돌이 몇째 칸인지는 상관없다). 점수가 3% 넘게 오를 때만 말하고, 배수는 그대로면 점수로 말한다
 */
function shifts() {
  const out = new Map(), list = held(), p = lastPan(); if (!game.talismans || !p?.cap || list.length < 2) return out;
  const env = game._env(), food = (L) => L.map((t, i) => (/다음 먹이/.test(talismanGrowth(t)) || t.id === 'millstone' ? `${t.uid}>${TX.millFood(L, i)?.uid ?? 0}` : '')).filter(Boolean).sort().join(), was = calcScore(p, list, env), eat = food(list); if (!was.base) return out;
  list.forEach((t, i) => {
    let best = null; for (let j = 0; j < list.length; j++) {
      if (j === i) continue; const L = list.slice(); L.splice(i, 1); L.splice(j, 0, t); if (food(L) !== eat) continue; const s = calcScore(p, L, env);
      if (s.total > was.total * 1.03 && (!best || s.total > best.total || (s.total === best.total && Math.abs(j - i) < Math.abs(best.d)))) best = { from: i + 1, to: j + 1, d: j - i, total: s.total, gain: s.mult > was.mult * 1.03 ? `배수 ${X1(was.mult)} → ${X1(s.mult)}` : `${fmt(was.total)}점 → ${fmt(s.total)}점` };
    } if (best) out.set(t.uid, best);
  }); return out;
}
let shift = new Map(); const X1 = (v) => `×${fmt(v < 100 ? Math.round(v * 10) / 10 : Math.round(v))}`, HAN = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const bestShift = () => [...shift].sort((a, b) => b[1].total - a[1].total || Math.abs(a[1].d) - Math.abs(b[1].d))[0];
const shiftText = (s) => `<b>${s.d < 0 ? '왼쪽' : '오른쪽'}으로 ${HAN[Math.abs(s.d)] || Math.abs(s.d)} 칸</b> 옮기면 <b class="g">${s.gain}</b><small>${lotto() ? '마지막으로 친 판' : '지난 판'} 패로 센 값</small>`;
const shiftNote = (tip, t) => {
  const s=shift.get(t.uid);
  if (!s || !tip || tip.hidden) return;
  const move=$('.echo-move',tip);
  if(move) {
    if(Math.abs(s.d)===1&&move.textContent.startsWith(s.d<0?'왼쪽':'오른쪽')){
      move.insertAdjacentHTML('beforeend','<br>지난 판 기준 '+s.gain);
      return;
    }
    // 굿당이 지난 판으로 확인한 이동과 다른 방향의 안내를 함께 붙이지 않는다.
    move.remove();
  }
  const n=el('div','tt-shift',shiftText(s)), a=$('.tt-act',tip);
  a?a.before(n):tip.appendChild(n);
};
function mineNode(t, prey) {
  const c = talismanCard(t, { size: 'm', equipped:held() }); c.dataset.k = 't:' + t.uid; c.tabIndex = 0; if (landing.has(t.uid)) c.style.visibility = 'hidden'; if (act === t.uid) c.classList.add('open');
  if (swap != null) {
    const p=game.sellPrice?game.sellPrice(t.uid):0;
    const example=study.offers[swap]?.out?.uid===t.uid;
    const ex=study.exchanges[swap], row=ex?.viable.find(v=>v.uid===t.uid);
    const blocked=!!ex&&!row;
    const fallbackRec=!study.offers[swap]?.out && !blocked && !t.ed && ex?.viable?.length &&
      t.uid===ex.viable.filter(v=>!v.guarded).sort((a,b)=>(TALISMAN_BY_ID[held()[a.pos]?.id]?.price||0)-(TALISMAN_BY_ID[held()[b.pos]?.id]?.price||0))[0]?.uid;
    if(example||fallbackRec)c.classList.add('past-sell','swap-rec');
    const caution=row?.guarded?(t.debt?'빚 상환':TX.isOf(t,'thread')?'부활 포기':'칸 감소'):'';
    const price=(p<0?'':'+')+fmt(p)+sellUnit(p);
    c.classList.toggle('swap-blocked',blocked);
    c.appendChild(el('span','sell-tag'+(!blocked&&(p<0||caution)?' bad':''),blocked?'교체 불가':(example||fallbackRec)&&!caution?'추천 교체':caution||price));
  }
  if (prey.has(t.uid)) { c.classList.add('prey'); if (swap == null) c.appendChild(el('span', 'prey-tag', '갈려 나간다')); }
  if ([...prey.values()].includes(t)) c.classList.add('mill');
  if (swap == null && !prey.has(t.uid) && saving.has(t.uid)) { c.classList.add('save'); c.appendChild(el('span', 'sell-tag', '팔면 통과')); }
  else if (swap == null && !prey.has(t.uid) && bestShift()?.[0] === t.uid) { const d = shift.get(t.uid).d; c.classList.add('shift'); c.appendChild(el('span', 'sell-tag go', d < 0 ? `◀ ${-d}칸 옮기기` : `${d}칸 옮기기 ▶`)); }
  c.addEventListener('pointerdown', (ev) => dragStart(ev, t, c));
  return c;
}
function renderMine() {
  const row = $('#shop-mine'); row.innerHTML = ''; const list = held(), n = Math.max(slots(), list.length);
  row.classList.toggle('many', n > 7); row.style.setProperty('--mine', n > 9 ? Math.floor((640 - 6 * (n - 1)) / n) + 'px' : ''); row.classList.toggle('tight', n > 9); row.classList.toggle('swap', swap != null);
  saving = new Set(savers().map((t) => t.uid)); const prey = preyMap(); const plan=rentPlan(game); shift = plan?new Map():shifts(); const gain = swap == null && bestShift()?.[1]; row.classList.toggle('milling', prey.size > 0); for (const t of list) row.appendChild(mineNode(t, prey));
  for (let k = list.length; k < n; k++) { const s = talismanSlot('m'); if (missing.has('assets/talismans/slot.png')) s.classList.add('noart'); row.appendChild(s); }
  $('#shop-mine-lbl').innerHTML = `내 부적 <b>${list.length} / ${n}</b>${crammed()&&swap==null?'<em class="jr-tight">칸 가득 · 새 부적부터 선택</em>':''}${swap == null && n && list.length >= n && game.fusions?.().some((f) => f.price <= game.nyang) ? '<em class="gain">합굿하면 칸이 하나 빈다</em>' : gain ? `<em class="gain">추천 ${gain.from}번→${gain.to}번 · ${gain.gain}</em>` : crammed() ? (swap==null?'':'<em>바꿀 부적 선택 → 값 확인</em><button type="button" id="btn-swap-cancel">교체 취소</button>') : setSay() || (list.length > 1 ? '<em>왼쪽부터 차례로 발동한다</em>' : list.length ? '' : '<em>부적을 붙이면 여기 걸린다</em>')}`;
  if (swap != null) $('#btn-swap-cancel')?.addEventListener('click', (ev) => { ev.stopPropagation(); audio.ui(); haptic(8); endSwap(); });
  if(plan && swap==null){
    const title=plan.kind==='move'?'메아리 '+(plan.from+1)+'번 → '+(plan.to+1)+'번':(plan.sold.length?'판매 후 ':'')+TB[plan.id].name;
    $('#shop-mine-lbl').innerHTML='내 부적 <b>'+list.length+' / '+n+'</b><em class="gain">'+title+' · 입장 후 '+exactCash(plan.budget.after)+'</em>';
  }
}
function renderPouch() {
  const box = $('#shop-pouch'); box.innerHTML = ''; const group = (name) => { box.appendChild(el('span', 'lbl', name)); };
  const chip = (k, img, tip, cls = '') => { const c = el('button', 'pchip ' + cls); c.dataset.k = 'c:' + k; c.style.backgroundImage = `url('${art(img)}')`; c._tip = tip; c.addEventListener('click', (ev) => { ev.stopPropagation(); clearTouchPick(); audio.ui(); haptic(6); if ($('#shop-tip')?.dataset?.for === c.dataset.k) hideTip(); else { describe(c); if ($('#shop-tip')) $('#shop-tip').dataset.for = c.dataset.k; } }); box.appendChild(c); };
  if (game.specials.length) { group(`요괴패 <b>${game.specials.length}/${CFG.pouch || 4}</b>`); game.specials.forEach((id, k) => { const s = SPECIAL_BY_ID[id]; chip('s' + k, s.img, [s.name, carried(s, s.desc)], s.curse ? 'curse' : ''); }); }
  if (game.banished.length) { group('덱 봉인'); game.banished.forEach((m) => chip('b' + m, CARDS[(m - 1) * 4].img, [`${m}월 ${MONTH_NAMES[m]} 봉인`, `${m}월 기본패 ${baseMonthSize(m)}장을 뺐다. 이번 도전 내내 나와 백귀 모두에게 적용된다.`], 'off')); }
  if (game.blessedMonths?.length) { group('달 축복'); game.blessedMonths.forEach((m) => chip('l' + m, CARDS[(m - 1) * 4].img, [`${m}월 ${MONTH_NAMES[m]} 축복`, `${m}월 패를 짝지어 먹을 때마다 신령의 복으로 피 +2장을 추가로 얻는다.`])); }
  if (game.ssangMonths.length) { group('덱 쌍피'); game.ssangMonths.forEach((m) => chip('p' + m, CARDS[(m - 1) * 4 + 3].img, [`${m}월 ${MONTH_NAMES[m]} 쌍피 각인`, `${m}월의 피가 전부 두 장짜리 쌍피다.`])); }
  const learnt = BOOKS.filter((b) => game.books?.[b.id]); if (learnt.length) { group('비법'); for (const b of learnt) { const n = bookLevel(game, b.id); chip('k' + b.id, growArt(b), [`${b.name} ${n}단`, `${b.desc}<br>지금 <b class="g">+${bookUp(b.id, n - 1)}</b>`], 'book'); box.lastChild.appendChild(el('b', '', n)); } }
  box.classList.toggle('deck-only',!!box.childElementCount&&!game.specials.length&&!learnt.length);
  if (box.classList.contains('deck-only')) {
    const labels=box.querySelectorAll('.lbl');for(const lab of labels)lab.textContent=lab.textContent.replace(/^덱 /,'');
    box.prepend(el('strong','deck-head','덱 변화'));
  }
  box.classList.toggle('tight', box.childElementCount > 20); box.hidden = !box.childElementCount;
}
/** 짝이 다 모인 합굿. 두 부적이 함께 빛나고 단추가 뜬다 */
function renderFuse() {
  const box = $('#shop-fuse'); box.innerHTML = ''; if (swap != null) return;
  for (const f of (game.fusions?.() || []).slice(0, 3)) {
    const S = SINMUL_BY_ID[f.id], b = el('button', 'fbtn' + (game.nyang < f.price ? ' poor' : ''), `<i style="background-image:url('${art(S.img)}')"></i><span>합굿 <b>${fmt(f.price)}냥</b></span><em>${S.name}</em>`); b.dataset.k = 'f:' + f.id; b._tip = [S.name, `${josa(TB[S.from[0]].name, '과')} ${josa(TB[S.from[1]].name, '을')} 합굿한다.<br>${S.desc.replace(/^.*?힘을 모두 지닌다\. ?/, '')}`]; b.addEventListener('click', () => { setKeys(false); closeAct(); askFuse(f); }); box.appendChild(b);
    for (const u of [f.a, f.b]) $(`#shop-mine [data-uid="${u}"]`)?.classList.add('fusing');
  }
}
/** 보스마다 무엇을 챙기면 좋은지 한 줄. 규칙 이름(rule)으로 찾는다 */
const COUNTER = {
  hideFloor: '가려져도 짝은 맞는다. 귀신 덱 압축으로 한 달을 빼 두면 더 잘 맞는다.', swapHand: '아끼는 패는 오래 쥐지 말고 먼저 내라.', flipFloor: '노린 바닥패는 미루지 말고 먹어라.', burnPi: '피만 쌓으면 탄다. 피 말고 다른 점수도 챙겨라.',
  mustGo: '고를 외칠수록 세지는 부적이 빛난다.', sleepTalisman: '부적 하나에 다 걸지 말고 힘을 나눠라.', taxSteal: '강탈에만 기대지 마라. 족보와 고를 챙겨라.', drown: '바닥이 마른다. 노린 패는 바로 먹어라.', faceless: '굿당의 귀신 덱 압축으로 한 달을 빼 두면, 모르고 내도 잘 맞는다.', halfMult: '고도리와 단 말고 다른 배수를 챙겨라.',
};
const nextBoss = () => (game.isFinal || !game.bossAt ? null : game.bossAt(game.nextRound));
/** 벌써 털린 보스인가. 털렸어도 제 라운드에는 새 밑천을 들고 반드시 돌아온다 (엔진의 bossBack) */
const bossBack = (b) => !game.hunt && !!b && !!game.ghosts && !game.ghosts.some((g) => g.bossId === b.id && g.state === 'alive');
/** 벽에 걸린 방: 다음 판에 앉을 보스의 얼굴과 규칙. 벌써 털린 보스면 '다시 온다' 도장을 찍는다 */
function renderBoss() {
  const box = $('#shop-boss'), b = nextBoss(); box.hidden = !b; if (!b) return; box.classList.toggle('last', game.nextRound >= CFG.finalRound);
  box.innerHTML = `<h4>${game.nextRound >= CFG.finalRound ? '결승의 주인' : '다음 판 보스'}</h4><i style="background-image:url('${art(b.portrait, 'assets/icons/i03.png')}')"></i>${bossBack(b) ? '<span class="bstamp">다시 온다</span>' : ''}<b>${b.name}</b><em>${b.ruleName}</em><p>${b.ruleDesc.replace(/\s*\(.*?\)/g, '')}</p>${COUNTER[b.rule] ? `<p class="how">${COUNTER[b.rule]}</p>` : ''}`;
}
/** 글이 정말 달라졌을 때만 쓴다. 커서 밑의 글자를 새것으로 갈면 pointerover 가 끝없이 다시 나고, 그 사이의 누름이 사라진다 */
function put(n, html) { if (n._put === html && n.innerHTML === n._got) return; n.innerHTML = html; n._put = html; n._got = n.innerHTML; }
const rentWhy = (rent, r = game.nextRound) => ' <small>점당 ' + fmt(game.rateAt(r)) + '냥</small>';
function rentDetails(a) {
  if (game.isFinal || game.nextRound === 1) return '<br>첫판과 연장에는 자릿세가 없다.';
  const price = game.rateAt(game.nextRound), base = price * CFG.rentPoints;
  const bill = a.rent === base ? '' : ' · 효과 적용 후 <b>' + fmt(a.rent) + '냥</b>';
  return '<br>자릿세 <b>점당 ' + fmt(price) + '냥 × ' + fmt(CFG.rentPoints) + '점 = ' + fmt(base) + '냥</b>' + bill +
    '<br>가진 냥이 늘어도 자릿세는 같다.';
}
// 냥이 들어온 뒤 바로 자릿세가 빠지므로, 굿당에 있는 동안 발동 조건과 금액을 함께 보인다.
function piggyLine(offer = null) {
  const el = $('#shop-piggy'), has = game.cnt('piggy') > 0;
  el.hidden = !has;
  if (!has) { el.textContent = ''; return; }
  const gain = game._piggy();
  const preview = !!offer && gain > 0;
  const reason = game.bought > 0 ? '이번엔 구매·진열 선물·합굿으로 미발동' : '받을 냥이 없어요';
  el.classList.toggle('miss', !gain || preview);
  el.textContent = '복돼지 부적 · ' + (preview ? (offer.free ? '이걸 받으면 +' : '이걸 사면 +') + fmt(gain) + '냥을 못 받아요' :
    gain ? '그냥 나가면 +' + fmt(gain) + '냥' + (game.isFinal ? '' : ' · 자릿세 내기 전') : reason);
}
function renderRent() {
  piggyLine();
  const a = afterBuy(null), box = $('#shop-next-info'), next = $('#btn-shop-next'); let bad = false, go;
  const boss = nextBoss();
  if (!$('.r1', box)) box.innerHTML = `<i class="rboss" style="background-image:url('assets/icons/i14.png')"></i><span class="r1"></span><span class="r2"></span><span class="r3"></span>`;
  const l1 = $('.r1', box), l2 = $('.r2', box);
  box.classList.remove('buying','wide-amount'); delete box.dataset.preview; delete box.dataset.entry;
  const trialExtra = game.isFinal && game.finalGoal;
  box.classList.toggle('trial-extra',!!trialExtra);
  if (trialExtra) {
    put(l1, '10판 누적 <b>'+trialNumber(trialExtra.cash)+'냥</b>');
    put(l2, '목표 <b>'+trialNumber(trialExtra.target)+'냥</b>');
    go = '결승 재대결 ▶';
  } else if (game.isFinal) { put(l1, game.hunt ? '염라전 연장 '+game.overtime+'차' : '결승 연장전'); put(l2, game.fullSeats ? '생존 <b>'+game.aliveCount+'명</b> · 다시 99명' : `남은 백귀 <b>${game.aliveCount}명</b>`); go = '결승 재대결 ▶'; }
  else { put(l1, `자릿세 <b>${fmt(a.rent)}냥</b>${rentWhy(a.rent)}`); put(l2, a.help ? '<b class="g">할머니가 대 준다</b>' : a.left < 0 ? `<b>${fmt(-a.left)}냥 모자라다</b>` : `${swap!=null?'그냥 나가면':'입장 후'} <b>${fmt(a.left)}냥</b>`); bad = a.left < 0; go = game.nextRound >= CFG.finalRound ? '결승 백귀야행 입장 ▶' : game.hunt && game.nextRound === 4 ? '중간 보스 입장 ▶' : '다음 100인전 입장 ▶'; }
  after2(box, a.left);
  if(a.revived){
    put(l2,entryText(a));box.classList.add('buying');bad=false;
  }
  const need = (r) => CFG.stopScore + (CFG.askMore?.[Math.min(r, CFG.finalRound)] || 0), n1 = need(game.nextRound); // 멈출 수 있는 점수가 바뀌는 판이면 들어가기 전에 알린다
  next.classList.toggle('ask', !game.isFinal && n1 !== need(game.round)); let btn = game.gate && game.gate.left > 0 ? `${go}<small>${game.gate.title}까지 ${game.gate.left.toLocaleString('ko-KR')}냥</small>` : go; if (next.classList.contains('ask')) btn = `${go}<small>${game.nextRound >= CFG.finalRound && !game.trial ? `<b>${n1}점</b>부터 고, 스톱은 <b>2고</b>부터` : `이번 판은 <b>${n1}점</b>부터 고·스톱`}</small>`;
  if (a.help) { next.classList.add('ask'); btn = `${go}<small>모자란 <b>${fmt(a.help)}냥</b>은 할머니가 대 준다</small>`; }
  const lack = Math.max(0,shortBy()), dead = lack > 0 && stuck() === 2; next.classList.toggle('broke', lack > 0);
  const pouchFull = game.specials.length >= (CFG.pouch || 4);
  const hasFreeReroll = (game.perk?.reroll || 0) > 0;
  const canActShop = hasFreeReroll || !!game.shop?.jar || game.shop?.items?.some((it, i) => {
    if (it.sold) return false;
    if (it.id === 'jar_yogoe' && pouchFull) return false;
    if (isT(it) && held().length >= slots()) {
      const ex = exchangeNote(it, i);
      return !!ex?.can;
    }
    if (!it.free && balance(it) < due(it)) return false;
    return !worsensRent(it, afterBuy(it));
  });
  next.classList.toggle('ready-go', lack === 0 && !canActShop);
  if (lack > 0) btn = dead ? `여기서 접는다<small>자릿세 ${fmt(lack)}냥 모자람 · 파산</small>` : `자릿세 ${fmt(lack)}냥 모자람<small>${game.has('thread') ? '지금 입장하면 실타래 소모' : bySale() ? '부적을 팔면 낼 수 있다' : '지금 그대로 나가면 파산'}</small>`;
  if(lack>0&&!a.revived){
    const plan=rentPlan(game);
    if(plan)btn='입장 방법 보기<small>'+exactCash(lack)+' 부족 · '+(plan.kind==='move'?'부적 자리 변경':'진열 부적 활용')+'</small>';
    else if(game.bok!=null)btn='자릿세 '+exactCash(lack)+' 부족<small>지금 나가면 파산 · 내역 보기</small>';
  }
  if (game.gate?.left && !lack) next.classList.add('ask');
  if (game.stake > 0 && !game.isFinal && !lack && !next.classList.contains('ask') && game.aliveCount < game.ghosts.length) {
    next.classList.add('ask');
    btn = go + '<small>백귀 ' + (game.ghosts.length - game.aliveCount) + '명 복귀 · 총 99명</small>';
  }
  if (game.trial && game.nextRound >= CFG.finalRound && !lack && !a.help) {
    next.classList.add('ask');
    const end = game.isFinal ? '연장 ' + game.overtime + '차' : '결승';
    btn = game.trialBoss.name + ' · ' + end + ' ▶<small>백귀 99명 · 제패까지 ' + trialNumber(game.finalGoal.left) + '냥</small>';
  }
  put(next, btn); box.classList.toggle('bad', bad);
  const pg = game._piggy(), pig = pg ? `<br><b class="g">${TALISMAN_BY_ID.piggy.name}</b> — 아무것도 사지 않고 나가면 자릿세보다 먼저 <b class="g">+${fmt(pg)}냥</b>이 붙는다. 남는 냥은 그것까지 센 값이다.` : '';
  const more = boss?.ruleDesc.match(/\((.*?)\)/)?.[1]; // 보스의 룰은 벽의 방에 걸려 있다. 방에서 뺀 괄호 속 말만 여기 적는다
  box._tip = ['다음 판', `${more ? `<b class="g">${boss.ruleName}</b> ${more}.<br>` : ''}${bossBack(boss) ? `<b>${boss.name}</b> 파산했어도 새 밑천을 들고 다시 온다.<br>` : ''}${game.hunt ? `다음 판은 백귀 99명과 친다. 누적 수금은 <b>${fmt(game.hunt.cash)}냥</b>이다. 물건을 사도 줄지 않는다.` : game.fullSeats ? '다음 판에는 탈락한 백귀도 돌아와 <b>99명</b>이 된다.' : `남은 백귀 <b>${game.aliveCount}명</b>.`} ${a.revived ? "삼신 실타래가 한 장 사라지고 부활한다. 자릿세는 다시 내지 않는다." : a.help ? '<b class="g">첫 밤이라 모자란 자릿세를 할머니가 대 준다.</b> 이번 한 번뿐이다. 다음부터는 못 내면 파산이다.' : game.isFinal?'':game.has('thread')?'자릿세가 모자라면 삼신 실타래로 부활한다.':'자릿세를 못 내면 그 자리에서 파산이다.'}${rentDetails(a)}${pig}<br>지금 나가면 ${cashPath(a)}`];
}
/** 물건 위에 있는 동안: 사고 자릿세까지 내면 얼마가 남는지 미리 보여 준다 */
function nextRent() {
  const r = game.round + 2;
  return game.isFinal || r > CFG.finalRound ? 0 : game.rentFor(r);
}
function after2(box, left) {
  if (game.finalGoal && game.nextRound >= CFG.finalRound) {
    // 다음 단추에는 남은 액수, 왼쪽에는 누적액과 목표를 따로 표시한다.
    put($('.r3', box), game.isFinal ? '연장 무료 · 백귀 <b>' + (game.fullSeats ? 99 : game.aliveCount) + '명</b>' : '결승 목표 <b>' + trialNumber(game.finalGoal.target) + '냥</b>');
    return;
  }
  if (game.hunt) {
    put($('.r3', box), game.isFinal ? '연장 자릿세 없음' : `누적 수금 <b>${fmt(game.hunt.cash)}냥</b>`);
    return;
  }
  const n = nextRent(); put($('.r3', box), n ? `그다음 자릿세 <b>${fmt(n)}냥</b>` : game.isFinal ? '' : game.round + 2 > CFG.finalRound ? '이것이 마지막 자릿세다' : '그다음 자릿세 없음'); }
// 거래 직후의 지갑과 다음 판 입장 후의 잔액은 시점이 다르다.
const dueText=n=>n?exactCash(n):'면제';
function showQuote(kind,rows,state='ok'){
  const box=$('#shop-next-info');
  box.dataset.preview=kind;
  box.dataset.entry=state;
  box.classList.add('buying');
  box.classList.toggle('bad',state==='short'||state==='poor');
  box.classList.remove('wide-amount');
  for(const [i,[label,value]] of rows.entries()){
    const line=$('.r'+(i+1),box);
    put(line,'<i>'+label+'</i><b>'+value+'</b>');
    line.classList.toggle('long',line.textContent.length>17);
  }
}
function entryRow(a) {
  if(a.revived)return ['실타래 소모 후',exactCash(a.after)];
  if(a.help)return ['지원 +'+exactCash(a.help),'입장 후 '+exactCash(a.after)];
  if(a.short)return ['입장 불가',exactCash(-a.left)+' 부족'];
  return ['입장 후',exactCash(a.after)];
}
function quoteEntry(kind,a,first) {
  showQuote(kind,[first,['자릿세',dueText(a.rent)],entryRow(a)],
    a.revived?'revive':a.help?'help':a.short?'short':'ok');
}
function quotePoor(kind,amount,price,currency){
  const fmt=n=>n.toLocaleString('ko-KR')+currency;
  showQuote(kind,[['보유',fmt(amount)],[kind==='reroll'?'리롤 비용':'상품 가격',fmt(price)],
    [kind==='reroll'?'리롤 불가':'구매 불가',fmt(price-amount)+' 부족']],'poor');
}
function previewReroll(node) {
  const {cost,after,missing}=rerollBudget(game);
  const price=cost?'지금 '+exactCash(cost)+' 사용':'무료 리롤 1회 사용';
  const pity = game.hasAvailableRare?.() ? (game.shopPity || 0) : 0;
  const pityNote = pity >= 3 ? '<br><b class="g">이번 리롤에서 희귀+ 부적 1장 확정!</b>' : pity > 0 ? `<br>희귀+ 천장 <b>${pity}/3</b> (4회째 확정)` : '';
  if(missing)quotePoor('reroll',game.nyang,cost,'냥');
  else quoteEntry('reroll',after,['리롤 후',exactCash(after.wallet)]);
  const cash=missing?'<div class="tp-money bad">'+exactCash(missing)+' 부족</div>':
    (after.piggy?'<div class="tp-money">이대로 나가면 복돼지 +'+exactCash(after.piggy)+'</div>':'')+compareEntry(after,'리롤 후');
  boxTip(node,'<div class="tt-head"><b>진열 바꾸기</b><em>'+price+'</em></div>'+
    '<div class="tt-desc">진열된 상품을 새로 뽑는다. 유료 리롤은 쓸수록 비싸지고 다음 굿당에서 처음 값으로 돌아간다.'+
    (perkText()?'<br>'+perkText():'')+pityNote+'</div>'+cash);
}
function previewRent(it, sellUid = null) {
  if (!it || it.sold) return renderRent();
  piggyLine(it);
  const i=game.shop.items.indexOf(it),trade=exchangeNote(it,i),box=$('#shop-next-info'),l2=$('.r2',box);
  const example=trade&&sellUid==null?trade.top:null;
  if(trade&&sellUid==null&&!example){
    renderRent();piggyLine(it);
    put($('.r1',box),trade.can?'팔 부적을 고르면':'교체 불가');
    put(l2,trade.can?'자릿세와 잔액 확인':'부적 칸이 가득 찼다');
    put($('.r3',box),trade.funds);
    box.classList.toggle('bad',!trade.can);
    return;
  }
  const exact=sellUid==null?null:study.exchanges[i]?.viable.find(t=>t.uid===sellUid);
  if(trade&&sellUid!=null&&!exact){
    renderRent();
    put($('.r1',box),'이 칸은 교체 불가');
    put($('.r3',box),'다른 부적을 고르세요');
    return;
  }
  if(!trade&&sellUid==null&&balance(it)<due(it)){
    quotePoor('buy',balance(it),due(it),unit(it));return;
  }
  const outgoing=example?.out?.uid??sellUid;
  const a=afterBuy(it,outgoing);
  const sale=outgoing==null?0:game.sellPrice(outgoing);
  const rest=(game.bok??0)+(sellUnit(sale)==='복전'?sale:0)-(bok(it)?due(it):0);
  const label=example?(example.pos+1)+'번 교체 예시':outgoing!=null?'교체 후':it.free?'선물 후':'구매 후';
  const balanceText=bok(it)?fmt(rest)+'복전':exactCash(a.wallet);
  quoteEntry('buy',a,[label,balanceText]);
}
/** 이 부적들을 판다면(없으면 지금 이대로) 자릿세가 얼마나 모자란가. 0 이하면 낼 수 있다. 빈손으로 나갈 때 복돼지가 주는 냥도 엔진처럼 먼저 셈한다 */
function shortBy(uids = []) {
  if (game.isFinal || !game.talismans) return 0;
  return -shopBudget(game,null,uids).left;
}
/** 하나만 팔아도 자릿세를 낼 수 있는 부적. 값싼 것부터 */
const savers = () => game.bok!=null?[]:(shortBy() > 0 ? held().filter((t) => shortBy([t.uid]) <= 0).sort((a, b) => game.sellPrice(a.uid) - game.sellPrice(b.uid)) : []);
/** 팔면 냥이 되는 부적과, 그것을 팔아 자릿세를 낼 수 있는가 */
const goods = () => game.bok!=null?[]:held().filter((t) => game.sellPrice(t.uid) > 0), bySale = () => { const L = goods(); return L.length > 0 && (savers().length > 0 || shortBy(L.map((t) => t.uid)) <= 0); };
/** 자릿세도 못 내고, 살 것도 팔 것도 없고, 막다른 굿당인가. 2 리롤해도 길이 없다 · 1 리롤에서 구해 줄 부적이 나올 수는 있다 · 0 아직 할 것이 있다 */
const pawnSum = () => goods().reduce((s, t) => s + game.sellPrice(t.uid), 0);
/** 진열대에서 자릿세를 메울 길이 되는 물건. 틀림없는 것을 앞에, 무엇이 나올지 모르는 단지는 맨 뒤에 */
function rescue() {
  if(game.bok!=null){
    const plan=rentPlan(game);
    if(plan?.kind==='buy')return [game.shop.items[plan.index]];
    // 단지는 열기 전까지 결과를 알 수 없다.
    const available=game.bok+held().reduce((sum,t)=>sum+Math.max(0,game.sellPrice(t.uid)),0);
    return game.shop.items.filter(it=>!it.sold&&it.id==='jar_tali'&&due(it)<=available);
  }
  const sum = pawnSum(), purse = game.nyang + sum; // 부적을 다 판 냥까지 쥐고 본다
  const saves = (it) => it.id === 'thread' || it.id === 'jar_tali' || (isT(it) && afterBuy(it).left + sum >= 0);
  return game.shop.items.filter((it) => !it.sold && due(it) <= (bok(it)?game.bok+held().reduce((s,t)=>s+Math.max(0,game.sellPrice(t.uid)),0):purse) && saves(it)).sort((a, b) => (a.kind === 'jar') - (b.kind === 'jar') || due(a) - due(b));
}
/** 그 길을 한 문장으로. 팔아야 살 수 있으면 파는 것부터 말한다 */
function wayWord() {
  if(game.bok!=null){
    const p=rentPlan(game);
    if(p?.kind==='move')return '메아리를 '+(p.to+1)+'번으로 옮겨라. 돈을 쓰지 않아도 된다.';
    if(p)return (p.sold.length?'부적을 팔아 ':'')+josa(TB[p.id].name,'을')+(p.cost?' 사면':' 받으면')+' 다음 판에 갈 수 있다.';
    if(rescue().length)return '부적 단지는 무작위란다.';
    return '';
  }
  const it = rescue()[0]; if (!it) return ''; const sell = balance(it) < due(it) || (it.kind !== 'jar' && it.id !== 'thread' && afterBuy(it).left < 0) ? '부적을 팔아 ' : '', name = itemInfo(it).name;
  return it.kind === 'jar' ? `${sell}${josa(name, '을')} 열어 보아라.` : `${sell}${josa(name, '을')} ${it.free ? '받아라' : '사라'}. ${it.id === 'thread' ? '파산해도 한 번 살아난다.' : '그러면 낸다.'}`;
}
function stuck() {
  if (shortBy() <= 0 || game.has('thread') || game.shop.jar || bySale() || rentPlan(game) || rescue().length) return 0; const sum = pawnSum(), purse = game.nyang + sum;
  if (game.bok!=null && purse < game.rerollCost()) return 2;
  const cash = game.bok!=null ? game.bok+held().reduce((s,t)=>s+Math.max(0,game.sellPrice(t.uid)),0) : purse-game.rerollCost(); return cash >= game.charmPrice(GV.jar.jar_tali) || Object.values(TB).some((t) => { if (game.locked?.includes(t.id)) return false; const it = { kind: 'talisman', id: t.id, price: game.charmPrice(t.price) }; return it.price <= cash && !held().some((x) => x.id === t.id) && (t.id === 'thread' || afterBuy(it).left + sum - game.rerollCost() >= 0); }) ? 1 : 2; // 차용증처럼 냥을 주거나 자릿세를 깎는 부적, 실타래가 나올 단지까지 본다
}
/** 자릿세가 모자란 채 나서려 할 때 한 번 되묻는다. 들어가겠다고 하면 true */
// 방향키로 닫기·판매·계속·정산을 모두 오갈 수 있다. 자동으로 창이 뜰 때 연타가 파산을 승인하지 않게 한다.
$('#dlg-broke').addEventListener('keydown', (ev)=>{
  if (ev.ctrlKey || ev.altKey || ev.metaKey) return;
  const delta = {ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1}[ev.key];
  if (!delta) return;
  const buttons = $$('button:not(:disabled)',ev.currentTarget).filter(x=>x.offsetWidth);
  if(!buttons.length) return;
  ev.preventDefault(); ev.stopPropagation();
  buttons[(buttons.indexOf(document.activeElement)+delta+buttons.length)%buttons.length].focus({focusVisible:true});
},true);
// 입장하기 전에 지금 지갑과 다음 판의 실제 비용을 나란히 보여 준다.
function showRentGuide(d,body,row,plan,leave,stay,no) {
  const a=shopBudget(game), lack=-a.left;
  const head=$('h2',d), n=exactCash, name=id=>TB[id]?.name??itemInfo({kind:'talisman',id}).name;
  const moving=plan?.kind==='move', preview=plan?.budget;
  d.classList.add('rent-guide');
  head.textContent=moving?'부적 자리만 바꾸면 입장 가능':plan?'입장할 방법이 있다':'지금 나가면 파산';
  const place=game.nextRound===CFG.finalRound?'결승':game.nextRound+'라운드';
  const base=el('div','rent-facts');
  const fact=(label,text)=>base.append(el('div','', '<span>'+label+'</span><b>'+text+'</b>'));
  fact('보유',n(game.nyang));
  if(a.piggy)fact('빈손으로 나갈 때 복돼지','+'+n(a.piggy));
  fact(place+' 자릿세',n(a.rent));
  fact('지금 나가면',n(lack)+' 부족');
  body.replaceChildren(base);
  const way=el('div','rent-way');
  body.append(way);
  if(plan){
    const action=el('button','btn btn-gold rent-step',
      moving?'자리만 옮기기':plan.sold.length?'팔 부적 보기':'상품 보기');
    action.type='button';
    if(moving){
      way.append(el('b','','메아리 부적 '+(plan.from+1)+'번 → '+(plan.to+1)+'번'),
        el('div','',name(plan.target)+' 복제 · 구매와 판매 없이 이동'));
    }else{
      const taken=plan.sold;
      const total=taken.reduce((v,t)=>v+t.bok,0);
      if(taken.length)way.append(el('div','rent-sell',taken.map(t=>name(t.id)).join(' → ')+' 판매 · +'+total+'복전'));
      way.append(el('b','',name(plan.id)+(plan.cost?' 구매 · '+plan.cost+'복전':' 받기 · 무료')));
      if(plan.cost||total)way.append(el('div','rent-coin','현재 '+game.bok+'복전 → 거래 후 '+(game.bok+total-plan.cost)+'복전'));
      if(plan.id==='iou')way.append(el('div','','지금 '+n(preview.wallet-game.nyang)+' 대출 · 스톱 수금의 '+Math.round(TV.iou.r*100)+'% 차감'),
        el('div','','차감액으로 빚이 줄지 않습니다. 뗄 때 원금을 갚습니다.'));
    }
    const {times,copied}=plan.discount;
    if(a.rent!==preview.rent&&times&&plan.id!=='taxfree'){
      const rate=Math.round((1-TV.nojat.x)*100);
      way.append(el('div','','저승 노잣돈 '+rate+'% 할인'+(times>1?' '+times+'회':'')+(copied?' · 메아리 복제 '+copied+'회 포함':'')));
    }
    const rent='자릿세 '+(a.rent!==preview.rent?n(a.rent)+' → ':'')+n(preview.rent);
    const important=preview.revived?'자릿세 부족으로 실타래 1회 소모':(preview.piggy?'복돼지 +'+n(preview.piggy)+' · ':'')+rent;
    way.append(el('div','',important),el('strong','','입장 후 '+n(preview.after)));
    action.onclick=()=>{
      const fresh=rentPlan(game);
      d.close();
      if(!fresh||JSON.stringify(plan)!==JSON.stringify(fresh))return;
      if(moving){
        const t=findT(plan.uid);
        if(!t||!moveTo(t,plan.to))return;
        cur='t:'+t.uid;mark();warnPrey();
        tell('메아리를 옮겼다. 바로 입장하면 '+exactCash(shopBudget(game).after)+'이 남는다.');
      }else{
        const k=fresh.sold.length?'t:'+fresh.sold[0].uid:'i:'+fresh.index;
        setKeys(true);cur=k;mark();const node=nodeOf(k);if(node)describe(node);
      }
    };
    row.prepend(action);
    stay.textContent='남기';
  }else{
    const cost=game.rerollCost(), jar=rescue().find(it=>it.id==='jar_tali');
    if(jar)way.append(el('b','','부적 단지 · '+due(jar)+'복전'),el('div','','필요한 부적이 나온다는 보장은 없습니다.'));
    else if(no===1)way.append(el('b','',cost?'리롤 비용 '+n(cost):'무료 리롤 가능'),
      el('div','','리롤해도 자릿세를 낼 수 있다는 보장은 없습니다.'));
    else way.append(el('b','','자릿세는 냥으로만 낼 수 있습니다.'),
      el('div','',game.nyang<cost?'리롤 비용 '+n(cost)+'도 부족합니다.':'진열된 부적 한 장으로 해결할 방법을 찾지 못했습니다.'));
    if(game.talismans.some(t=>game.sellPrice(t.uid)>0))way.append(el('div','rent-coin','부적 판매로 받는 복전은 자릿세에 쓸 수 없습니다.'));
    const stop=missedStop(game.pan);
    if(stop?.entry){
      const paid=actualPaid(game.pan.result), b=stop.entry;
      const review=el('div','rent-review');
      review.append(el('b','',stop.go+'고 직전 스톱을 골랐다면'),
        el('div','','수금 '+n(stop.sum)+' · 굿당 구매 없이 출발'+(b.lottery?' (귀신 복권 제외)':'')),
        el('div','',entryLines(b).join(' · ')),
        el('div','rent-real','실제 결과 · '+(game.pan.result.type==='nagari'?'고박으로 수금 0냥':paid?'백귀에게 '+n(paid)+' 지급':'백귀 승리 · 지급 0냥')));
      body.append(review);
    }
    if(no===2)row.prepend(stay);
  }
  leave.textContent='파산하고 끝내기';
  d.addEventListener('close',()=>d.classList.remove('rent-guide'),{once:true});
}
function askBroke() {
  return new Promise((res) => {
    const d = $('#dlg-broke'), body = $('#broke-body'), row = $('.dlg-row', d), lack = shortBy(), one = savers(), good = goods(), all = good.length ? shortBy(good.map((t) => t.uid)) : lack, list = one.length ? one : all <= 0 ? good : []; let go = false;
    const {piggy,rent}=game.leavePreview(), pigNote=piggy?' · 복돼지 +'+fmt(piggy)+'냥':'';
    body.innerHTML = `<p class="bk-sum">자릿세 <b>${fmt(rent)}냥</b> · 보유 <b>${fmt(game.nyang)}냥</b>${pigNote}<br><strong>${fmt(lack)}냥이 모자라다. 이대로 들어가면 여기서 파산이다.</strong></p>`
      + (list.length ? `<p>${one.length ? '이 가운데 <b class="g">하나만 팔면</b> 자릿세를 낸다.' : '부적을 <b class="g">둘 이상 팔면</b> 자릿세를 낸다.'} 팔 것을 골라라.</p><div class="bk-row"></div>` : `<p>${good.length ? `부적을 다 팔아도 <b class="r">${fmt(all)}냥</b>이 모자라다.` : game.bok!=null?'부적을 팔면 복전이 생긴다. 자릿세는 냥으로만 낸다.':'팔 수 있는 부적도 없다.'}${wayWord() ? `<br><b class="g">${wayWord()}</b>` : ''}</p>`);
    for (const t of list) { const b = el('button', 'js'); b.setAttribute('aria-label', `${TALISMAN_BY_ID[t.id].name} 팔기`); b.append(talismanCard(t, { size: 'm' }), el('span', 'sell-tag', `+${fmt(game.sellPrice(t.uid))}냥`)); b.addEventListener('click', () => { d.close(); cur = 't:' + t.uid; mark(); openAct(findT(t.uid), true); }); $('.bk-row', body).appendChild(b); }
    const no = stuck(), end = no === 2; $('h2', d).textContent = end ? '자릿세를 낼 길이 없다' : no ? '남은 길은 리롤뿐이다' : '자릿세가 모자라다'; if (no) body.innerHTML = `<p class="bk-sum">자릿세 <b>${fmt(rent)}냥</b> · 보유 <b>${fmt(game.nyang)}냥</b>${pigNote}</p><p><strong>${fmt(lack)}냥이 모자라다.</strong><br>${good.length ? `부적을 다 팔아도 <b class="r">${fmt(all)}냥</b>이 더 필요하다.` : game.bok!=null?'부적을 팔아도 복전만 생긴다.':'팔 수 있는 부적이 없다.'} 지금 진열된 물건으로는 자릿세를 메울 수 없다.${end ? '' : '<br>리롤해서 자릿세를 메워 줄 부적이 나오기를 바라는 수밖에 없다.'}</p>`;
    row.innerHTML = ''; const stay = el('button', 'btn btn-gold', '굿당에 남는다'), leave = el('button', 'btn btn-red', '그래도 들어간다'); stay.addEventListener('click', () => d.close()); leave.addEventListener('click', () => { go = true; d.close(); }); if (end) { leave.innerHTML = '여기서 접는다<small>파산으로 끝난다</small>'; row.append(leave); } else row.append(stay, leave);
    if(game.bok!=null)showRentGuide(d,body,row,rentPlan(game),leave,stay,no);
    d.addEventListener('close', () => res(go), { once: true }); d.showModal(); (end && game.bok==null ? $('.x', d) : stay).focus({ focusVisible: $('#scr-shop').classList.contains('keys') });
  });
}
// 비활성 탭에서는 close 이벤트가 다음 화면 갱신까지 밀린다. 실제로 닫힌 즉시 한 번만 처리한다.
function confirmDialog(dialog,done) {
  const watched=new MutationObserver(()=>{
    if(dialog.open)return;
    watched.disconnect();
    done();
  });
  dialog.showModal();
  watched.observe(dialog,{attributes:true,attributeFilter:['open']});
}
// 자릿세가 더 모자라게 될 때만 재확인한다. 취소와 닫기에는 결제 코드를 실행하지 않는다.
function askShort(it,a,op='구매'){
  return new Promise(res=>{
    const d=$('#dlg-short'), now=afterBuy(null), reroll=op==='리롤', oldGame=game;
    const price=reroll?exactCash(game.rerollCost()):it.free?'선물':fmt(due(it))+unit(it);
    const action=reroll?'진열 바꾸기':itemInfo(it).name;
    let go=false; hideTip();
    $('h2',d).textContent='자릿세 '+exactCash(-a.left)+' 부족';
    $('#btn-short-ok').textContent=reroll?'그래도 리롤':op==='교체'?'그래도 교체':it.free?'그래도 받기':'그래도 구매';
    const row=(what,x,y,cls='')=>'<tr class="'+cls+'"><th scope="row">'+what+'</th><td>'+x+'</td><td>'+y+'</td></tr>';
    const change=(v)=>v?'+'+exactCash(v):'없음';
    const balance=v=>v.revived?'실타래 사용 · '+exactCash(v.after):v.short?exactCash(-v.left)+' 부족':exactCash(v.after);
    $('#short-body').innerHTML='<div class="short-item"><b>'+action+'</b><span>'+price+'</span></div>'+
      '<table class="entry-check"><thead><tr><td></td><th scope="col">지금 입장</th><th scope="col">'+op+' 후 입장</th></tr></thead><tbody>'+
      row('지갑',exactCash(now.wallet),exactCash(a.wallet))+
      (now.piggy||a.piggy?row('복돼지',change(now.piggy),change(a.piggy)):'')+
      (now.help||a.help?row('할머니 지원',change(now.help),change(a.help)):'')+
      row('자릿세',dueText(now.rent),dueText(a.rent))+
      row('입장 후',balance(now),balance(a),'outcome'+(now.short&&!now.revived?' both-short':''))+
      '</tbody></table><p class="short-note">'+(now.piggy&&!a.piggy?'거래하면 복돼지 수익이 사라집니다. ':'')+
      '부족한 채로 굿당을 나가면 파산합니다.</p>';
    $('#btn-short-ok').onclick=()=>{go=true;d.close();};
    confirmDialog(d,()=>{
      const valid=game===oldGame&&!$('#scr-shop').hidden;
      if(valid){renderRent();if(!go)mark();}
      res(go&&valid);
    });
    $('.dlg-row [data-close]',d).focus({focusVisible:$('#scr-shop').classList.contains('keys')});
  });
}
/** 들어서면 할머니가 맡아 둔 부적부터 내민다 */
function greet() {
  const h = game.shop.items.find((it) => it.heirloom && !it.sold); if (h) { shopSay('heirloom', 'laugh'); tell(`${itemInfo(h).name} — ${bok(h) ? '맡긴 부적 · ' + h.price + '복전' : '맡아 둔 부적'}`); }
  const f = !h && !game.shop.jar && game.shop.items.find((it) => it.free && !it.sold && it.say); if (f) shopSay(f.say, 'laugh'); // 거저 주는 것이 있으면 그 말부터
  if (!h && game.help > 0 && game.round === game.help && !game.loop) { shopSay(bonusOpen(meta) ? '빌려줄 패는 여기까지다. 이제 네 패로 쳐라.' : '빌려줄 패는 여기까지다. 네 보너스패는 이 밤이 끝나면 가게에서 판다. 오늘은 요괴패와 부적으로 버텨라.'); if (!warnPrey()) rentWord(); return; }
  fuseSeen = ''; if (!h && !f && !game.shop.jar && !warnFuse()) { const has = (k) => game.shop.items.some((it) => it.kind === k && !it.sold), one = (has('jar') && onceLine('firstJar')) || (has('book') && onceLine('firstBook')); if (one) shopSay(one); } // 처음 보는 물건은 한 번만 일러 준다
  if (!warnPrey() && !h) rentWord();
}
/** 들어섰는데 자릿세가 모자라면 길부터 일러 준다: 할머니가 대 준다 · 부적을 판다 · 길이 없다 */
function rentWord() {
  const a = afterBuy(null), lack = shortBy(); if (a.help) return tell('첫 밤이니 모자란 자릿세는 내가 대 주마. 이번 한 번뿐이다.'); if (lack <= 0 || game.has('thread')) { if (perkText()) tell(`넘친 점수의 상 — ${perkText()}`); return; }
  if(game.bok!=null){tell(wayWord()||'지금 나가면 자릿세가 '+exactCash(lack)+' 부족하다. 아래에서 내역을 보렴.',true);return;}
  const one = savers()[0], no = stuck(); tell('자릿세가 모자라다. ' + (one ? `${TALISMAN_BY_ID[one.id].name} 하나만 팔면 낸다.` : bySale() ? '부적을 둘 이상 팔면 낸다.' : no === 2 ? '사도 팔아도 메울 길이 없다.' : no ? `${game.nyang < game.rerollCost() ? '부적을 팔아 ' : ''}리롤해 보아라.` : wayWord() || '단지부터 골라라.'), true);
}
/** 전설·금기가 깔리면 굿당 공기가 달라진다 */
function setOmen(say = true) {
  const top = Math.max(0, ...game.shop.items.filter((it) => !it.sold).map(rarityOf)); const s = $('#scr-shop'); const had = s.dataset.omen || '0'; const now = top >= 3 ? String(top) : '0'; s.dataset.omen = now;
  vfx.setEmbers(top === 4 ? 0.16 : top === 3 ? 0.12 : 0.03);
  if (say && now !== '0' && now !== had) shopSay('omen' + top, top === 4 ? 'shock' : 'laugh');
}
const times = (n) => `${+n.toFixed(1)}배`;
/** 복전의 값과 냥으로 내는 비용을 구분한다. */
function renderUp() {
  let p = $('#shop-up'); if (!p) { p = el('div'); p.id = 'shop-up'; $('#scr-shop').insertBefore(p, $('#shop-grid')); }
  const pity = game.hasAvailableRare?.() ? (game.shopPity || 0) : 0;
  const pityTag = pity >= 3 ? ' · <span class="up-pity ready">다음 리롤 희귀+ 확정!</span>' : pity > 0 ? ` · <span class="up-pity">희귀 천장 ${pity}/3</span>` : '';
  if(game.bok!=null){
    p.hidden=!!game.shop.jar;
    p.classList.remove('past-line');
    const w=rolling?null:swap!=null?study.offers[swap]:game.round>=2?study.pick:null;
    if(w&&!p.hidden){
      const it=game.shop.items[w.index],title=itemInfo(it).name;
      const cost=w.out?(w.pos+1)+'번 칸 '+TALISMAN_BY_ID[w.out.id].name+' 판매 → ':it.kind==='book'?'부적 유지 · ':'';
      const coins=game.isFinal?'잔액 ':'자릿세 뒤 ';
      p.classList.add('past-line');
      p.innerHTML='<span class="up-line"><b><em>지난 패</em> '+cost+'<strong>'+title+'</strong> · '+fmt(w.was)+'→'+fmt(w.total)+'점 · '+coins+fmt(w.rent.left)+'냥'+pityTag+'</b></span>';
      squeeze(p);
      return;
    }
    p.innerHTML='<span class="up-line"><b>부적·비법·단지 복전 정가</b> · 요괴패·덱 손질은 냥'+pityTag+'</span>';
    squeeze(p);
    return;
  }
  const step = game.buyStep || 1, up = game.shopUp?.() || 1; p.hidden = (step <= 1 && !pity) || !!game.shop.jar || !game.shop.items.some((it) => !it.sold);
  const body = step <= 1 ? (pityTag ? pityTag.replace(/^ · /, '') : '') : (up > 1 ? `남은 상품 값 (냥) <b>${times(up)}</b> · 리롤 시 제값` : `살 때마다 남은 상품 값 (냥) <b>${times(step)}</b>`) + pityTag;
  p.innerHTML = `<span class="up-line">${body}</span>`;
  squeeze(p);
}
/** 넘친 점수의 상: 공짜 리롤과 변형 기운. 이번 굿당에서만 듣는다. 엔진의 game.perk 에서 읽는다 */
const perkText = () => { const p = game.perk || {}; return [p.reroll > 0 ? `공짜 리롤 <b class="g">${p.reroll}번</b>` : '', p.edition > 0 ? '변형이 <b class="g">더 잘 붙는다</b>' : ''].filter(Boolean).join(' · '); };
let _lastShopPity = 0;
function renderReroll() {
  const n = game.perk?.reroll || 0, cost = game.rerollCost();
  const nextCost = game.nextRerollCost ? game.nextRerollCost() : cost * 2;
  const pity = game.hasAvailableRare?.() ? (game.shopPity || 0) : 0;
  const pityHitNow = pity >= 3 && _lastShopPity < 3;
  _lastShopPity = pity;
  put($('#reroll-say'), n > 0 ? `<b id="reroll-cost">공짜 ${n}번</b>` : `<b id="reroll-cost">${fmt(cost)}</b>냥`);
  const rb = $('#btn-reroll');
  if (rb) {
    rb.classList.toggle('free-roll', n > 0);
    rb.classList.toggle('pity-ready', pity >= 3);
    if (pityHitNow) {
      if (!meta.settings.lowSpec && !isReducedMotion()) {
        rb.classList.remove('pity-arm'); void rb.offsetWidth; rb.classList.add('pity-arm');
        setTimeout(() => rb.classList.remove('pity-arm'), 220);
      }
      if (!QA) { haptic(12, 1); audio.gong?.(0.25); }
    }
    const pSuffix = pity >= 3 ? ' · 이번 리롤 희귀+ 확정!' : pity > 0 ? ` · 희귀 천장 ${pity}/3` : '';
    rb.title = (n > 0 ? `공짜 리롤 ${n}회 남음` : `진열 새로고침 ${fmt(cost)}냥 (다음 ${fmt(nextCost)}냥)`) + pSuffix;
  }
}
let _synChimedGen = -1;
export function renderShop() {
  clearRerollArm();
  $('#shop-funds').hidden=game.bok==null; $('#shop-bok').textContent=fmt(game.bok||0);
  hideTip(); $('#shop-bar').classList.toggle('wide-wallet',game.nyang >= 1e11); $('#shop-nyang').textContent = game.nyang.toLocaleString('ko-KR'); renderReroll(); $('#btn-reroll').classList.toggle('poor', game.nyang < game.rerollCost());
  $('#scr-shop').classList.toggle('swapping', swap != null);
  $('#btn-jr-try').hidden=swap!=null||game.shop.jar!=null||!lastPan()?.cap||game.pan?.phase!=='ended'||
    !game.shop.items.some(it=>it.kind==='talisman'&&TALISMAN_BY_ID[it.id]&&!it.sold&&!held().some(t=>t.id===it.id));
  studyShop();
  const grid = $('#shop-grid'); grid.innerHTML = ''; game.shop.items.forEach((it, i) => grid.appendChild(itemNode(it, i)));
  // Grok R21 TOP 3 + KEI r350 L-1: 진열 세대(shopGen) 최초 1회만 삼합·갈래 세트 완성 가능 카드 펄스 & 클릭음
  const liveCount = game.shop.items.filter((it) => !it.sold).length;
  if (liveCount >= 3 && _synChimedGen !== shopGen) {
    const synCards = $$('.item.samhap-ready, .item.setwin', grid);
    if (synCards.length) {
      _synChimedGen = shopGen;
      if (!meta.settings.lowSpec && !isReducedMotion()) {
        for (const c of synCards) c.classList.add('syn-pulse');
      }
      audio.tack?.(6);
    }
  }
  for (const q of $$('.iname, .ishort, .imark, .iprice', grid)) squeeze(q);
  renderPactSeal();
  renderMine(); renderPouch(); renderBoss(); renderFuse(); renderRent(); renderUp(); mark();
}
/** 굿당 상단 서약·귀기·소지 제단 잔향 인장 표시 + 호버/클릭 툴팁 */
function renderPactSeal() {
  const pill = $('#shop-pact');
  if (!pill) return;
  const tb = game.taboo || null;
  const p = game.pact && game.pact.id !== 'none' ? game.pact : null;
  const aura = game.ghostAura | 0;
  const echo = game.altarEcho || 0;
  if (!tb && !p && !aura && !echo) { pill.hidden = true; pill._tip = null; return; }
  pill.hidden = false;
  const shortParts = [];
  if (tb) shortParts.push(`금기·${tb.name.replace(/\s*의\s*밤$/, '')}`);
  if (p) shortParts.push(p.name.replace(/\s*의\s*대?서약$/, ''));
  if (aura > 0) shortParts.push(`귀기${aura}`);
  if (echo > 0) shortParts.push(`+${echo}배`);
  pill.textContent = shortParts.join(' · ');
  pill.classList.toggle('grand', !!(tb || p?.grand));
  const tipLines = [];
  if (tb) tipLines.push(`<b>금기의 밤 · ${tb.name}</b> — ${tb.rule} (${tb.bonus})`);
  if (p) tipLines.push(`<b>${p.name}</b> — 축복: ${p.bless} / 대가: ${p.cost}`);
  if (aura > 0) { const ae = auraEffects(aura); tipLines.push(`<b>${ae.label}</b> — ${ae.desc}`); }
  if (echo > 0) tipLines.push(`<b>소지의 제단 잔향</b> — 영구 배수 +${echo} (소지 ${game.altarUsed | 0}/2회)`);
  pill._tip = [tb ? `금기의 밤 · ${tb.name}` : p ? `활성 서약 · ${p.name}` : '귀기 · 제단 잔향', tipLines.join('<br>'), true];
  pill.title = tipLines.map((s) => s.replace(/<[^>]+>/g, '')).join(' | ');
}
/** 굿당을 떠나면 열려 있던 창과 장면을 모두 접는다. 어떤 길로 나가든 통하도록 화면이 숨는 것을 지켜본다 */
function shopJournal(tryFirst){
  if(rolling || growUp() || !game.shop || game.shop.jar || swap!=null)return;
  closeAct();hideTip();openJournal({pan:lastPan(),tryFirst,apply:()=>{renderShop();warnPrey();}});
}
$('#btn-jr-shop').addEventListener('click',()=>shopJournal(false));
$('#btn-jr-try').addEventListener('click',()=>shopJournal(true));
let _samhapT = 0, _rerollArmT = 0, _lastRerollAt = 0, _shopRerollStreak = 0, shopGen = 0;
function clearRerollArm() {
  clearTimeout(_rerollArmT); _rerollArmT = 0;
  const rb = $('#btn-reroll');
  if (rb && rb.classList.contains('arm-roll')) {
    rb.classList.remove('arm-roll');
    if (game?.shop) renderReroll();
  }
}
function leaveShop() { cancelDrag?.(); shopGen++; audio.holdDuck?.(1); clearTimeout(_samhapT); _samhapT = 0; _shopRerollStreak = 0; clearRerollArm(); clearTouchPick(); for (const d of $$('#dlg-month[open], #dlg-burn[open], #dlg-broke[open], #dlg-short[open]')) d.close(); closeGrow(); closeAct(); hideTip(); swap = null; rolling = false; $$('#scr-shop :is(.buyfly, .buycoin, .buydim, .slotcall, .combo-pop), #scr-shop .gone, #scr-shop .sealhit').forEach((n) => n.remove()); }
$('#scr-shop').addEventListener('pointerdown', (ev) => { if (!ev.target.closest?.('#btn-reroll')) clearRerollArm(); }, true);
$('#scr-shop').addEventListener('click', (ev) => { if (isMobile && (touchPick >= 0 || $('#shop-tip')) && !ev.target.closest?.('#shop-grid .item, #shop-tip')) { clearTouchPick(); hideTip(); } });
new MutationObserver(() => { if ($('#scr-shop').hidden) leaveShop(); }).observe($('#scr-shop'), { attributes: true, attributeFilter: ['hidden'] });
onSkinChanged(() => { if (game?.shop && !$('#scr-shop').hidden) renderShop(); });
export function openShop() {
  openedAt = lastSpace = performance.now(); calm = false; closeGrow(); more = false; clearTouchPick(); if (game.pan?.cap && !lotto()) played = { g: game, pan: game.pan };
  swap = null; act = null; sure = -1; preySeen = ''; landing.clear(); cur = 'i:0'; $('#scr-shop').dataset.omen = '0'; setKeys(false);
  show('scr-shop'); audio.bgm('shop');
  // 다음 판 보스 BGM 압축 바이트 선페치(PCM 0MB · 첫 보스 진입 무음 대폭 단축)
  if (game.round >= 5 || game.isTrueYeomra) audio.prefetchBgm?.('boss_yeomra');
  else if (game.round >= 1) audio.prefetchBgm?.('boss');
  renderShop(); shopSay(game.specials.includes('sp_curse') ? 'cursed' : 'shop', 'calm', game.nyang); const dualTip = grannyDualTip(game); if (dualTip && !game.specials.includes('sp_curse')) { const dualKey = 'shop:' + dualTip.replace(/<[^>]+>/g, '').slice(0, 10); if (shouldShowGrannyDual(dualKey)) { tell(dualTip); const ss = $('#shop-say'); if (ss && meta.settings?.flash !== false && !meta.settings?.lowSpec) { ss.classList.remove('dual-in'); void ss.offsetWidth; ss.classList.add('dual-in'); } } } setOmen(); greet();
  const J = game.shop.jar, gift = J && J.free && !J.seen; if (gift) J.seen = true; // 염라가 준 단지는 처음 한 번만 위에서 내려와 깨진다. 이어하기로 돌아오면 깨진 채로 보인다
  saveRun(); if (J) openJar(gift ? { cx: 640, cy: -120 } : null); else if (stuck()) { const g = game, r = g.round; setTimeout(() => { if (game === g && g.round === r && !$('#scr-shop').hidden && !$('dialog[open]') && $('#tut').hidden && !growUp() && stuck()) $('#btn-shop-next').click(); }, 900 / spd()); } // 들러 봐야 할 것이 없으면 곧바로 되묻는다
  else maybeTut(4);
  $$('#shop-grid .item').forEach((n, k) => n.animate([{ transform: 'translateY(-26px) rotateX(70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 230 / spd(), delay: k * 55 / spd(), easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' }));
}

// ───────────────────────── 설명 쪽지 ─────────────────────────
let _lastKinIdx = -1;
function clearKinThreads() { $$('#scr-shop .kin-thread').forEach((n) => n.remove()); }
function hideTip() { $('#shop-tip')?.remove(); clearKinThreads(); _lastKinIdx = -1; if (act == null) hideTalismanTip(); $$('.kinlit').forEach((n) => n.classList.remove('kinlit')); }
function closeAct() { if (act == null) return; act = null; hideTalismanTip(); $$('#shop-mine .open').forEach((n) => n.classList.remove('open')); }
/** 주머니 줄(요괴패·봉인·쌍피·비법)의 아래 끝. 비어 있으면 부적 줄 바로 아래 */
const pouchEnd = () => { const b = $('#shop-pouch'), n = b && [...b.children].filter((c) => c.offsetHeight); return n?.length ? Math.ceil(Math.max(...n.map((c) => { const r = lrect(c); return r.y + r.h; }))) + 3 : 226; };
function boxTip(node, html, side) {
  $('#shop-tip')?.remove(); const t = el('div', '', html); t.id = 'shop-tip'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); $('#scr-shop').appendChild(t);
  // 물건 쪽지는 말풍선 위에 서서 위로 자란다. 요괴패·봉인 줄이 있으면 그 아래까지만 자라고, 모자라면 옆으로 넓힌 뒤 그래도 넘치면 풀이를 덜어 낸다
  // 덱 변화 줄과 할머니 말풍선 사이에 남은 높이는 구매 직후와 큰 글자에서 달라진다.
  const floor=side?Math.min(584,Math.floor(lrect($('#shop-say')).y)-5):0;
  const top=side?pouchEnd():0;
  if(side){
    const tall=()=>t.offsetHeight>floor-top;
    for(let k=0;k<5&&tall()&&t.offsetWidth<432;k++)t.style.width=Math.min(432,t.offsetWidth+32)+'px';
    const wd=$('.wdesc',t);
    if(wd?.dataset.short&&tall())wd.textContent=wd.dataset.short;
    // 최대한 원문을 살려 왼쪽 상품 설명 영역 안에서 먼저 넓힌다.
    if(tall())t.style.width='534px';
    if(tall())t.style.width='604px';
    trimTerms(t,tall);
    for(const c of ['.tp-way','.tp-mates','.tp-place','.tl-more'])if(tall())$(c,t)?.remove();
    if(tall())t.classList.add('brief-fit');
    if(tall()){t.style.maxHeight=Math.max(180,floor-top)+'px';t.style.overflowY='auto';}
  }
  const r=lrect(node),w=t.offsetWidth,h=t.offsetHeight;
  if(side){t.style.left=Math.max(16,652-w)+'px';t.style.top=(floor-h)+'px';}
  else { t.style.left = Math.max(8, Math.min(1272 - w, r.cx - w / 2)) + 'px'; t.style.top = Math.max(6, Math.min(714 - h, r.y > 400 ? r.y - h - 6 : r.y + r.h + 6)) + 'px'; }
}
/** 첫 굿당에서는 나온 용어를 셋까지 풀어 준다. 그다음부터는 둘까지 */
const lines = () => (meta.termsSeen?.shop ? 2 : 3);
function wayLine(it, inf, mates, brief) {
  const w = isT(it) && wayOf(inf.group, it.id); if (!w) return ''; const n = mates.length + 1;
  const head = w.n ? (n > w.n ? `${groupTitle(inf.group)} ${w.n}장의 덤` : n === w.n ? `사면 ${groupTitle(inf.group)} ${w.n}장이 찬다` : `${groupTitle(inf.group)} ${w.n}장을 모으면`) : w.id === it.id ? `${groupTitle(inf.group)} 갈래의 길` : `${groupTitle(inf.group)} 갈래의 길 · ${TALISMAN_BY_ID[w.id]?.name || ''}`;
  if (brief) return `<div class="tp-kin tp-way"><b>${head}</b> — ${w.short || w.desc}</div>`; // 세트의 룰을 다 적은 자리에서는 갈래의 길은 짧게
  return `<div class="tp-kin"><b>${head}</b> — <span class="wdesc" data-short="${w.short || ''}">${termify(w.desc || w.short)}</span></div>`;
}
function bookHistory(it){
  const stats=game.stats?.jokbo,b=it.kind==='book'&&BOOK_BY_ID[it.id];
  if(!stats||!b)return '';
  const counts=b.id==='dan'?b.keys.map((key,i)=>['홍단','청단','초단'][i]+' '+fmt(stats[key]||0)+'회').join(' · ')
    :b.fam+' 득점 '+fmt(stats[b.keys[0]]||0)+'회';
  return '<div class="tp-kin">이번 도전 스톱 때'+(b.id==='dan'?'<br>':' · ')+'<b>'+counts+'</b></div>';
}
function worthLine(it) {
  const w = worth(it),lesson=study.lessons[game.shop.items.indexOf(it)];
  if(lesson&&!w){
    const what=lesson.active?fmt(lesson.was)+'점 → '+fmt(lesson.total)+'점':'해당 족보 없음 · 비법 보너스 0점';
    return '<div class="tp-kin"><b class="g">지난 패 기준</b> '+what+'</div>';
  }
  return w ? `<div class="tp-kin"><b class="g">${lotto() ? '마지막으로 친 패' : '지난 패'}를 구매 뒤 다시 세면</b> ${fmt(w.was)}점 → <b class="g">${fmt(w.total)}점</b>${w.out ? `<br>${w.pos+1}번 칸 ${TALISMAN_BY_ID[w.out.id].name} 판매 → 맨 뒤 ${w.position}번` : ''}${it.ed ? `<br>${w.plain <= w.was ? `모두 <b>${EDITIONS[it.ed].name}</b> 덕이다. 부적의 제 힘은 그 판에 듣지 않았다` : `${EDITIONS[it.ed].name} 없이 부적만이면 ${fmt(w.plain)}점`}` : ''}</div>` : '';
}
/** 어디에 붙이면 이득인가. 부적의 효과와 입은 빛(오방빛 +배, 주사 ×배)을 함께 본다. 둘 다 주는 부적은 그 사이가 제자리다 */
function nextJar(it) {
  if(it.kind!=='jar'||it.free)return '';
  const ids=jarPool(game);
  if(!ids.length)return '<div class="tp-kin">지금 리롤하면 고를 수 있는 단지가 없다.</div>';
  const names=ids.map(id=>JARS[id].name.replace(' 단지','')).join(' · ');
  const noTali=ids.includes('jar_tali')?'':'<br>고를 수 있는 부적이 세 종류 미만이라 부적 단지는 빠진다.';
  const noBook=ids.includes('jar_book')?'':'<br>더 배울 비법이 세 종류 미만이라 비법 단지는 빠진다.';
  const reason=ids.includes('jar_yogoe')?'':'<br>요괴패 주머니가 가득 차서 요괴 단지는 안 나온다.';
  return '<div class="tp-kin"><b>지금 리롤하면</b> '+names+(ids.length>1?' 단지 각 1/'+ids.length:' 단지만 등장')+reason+noBook+noTali+'</div>';
}
function placeText(it, inf) {
  if (!isT(it) || !TX.orderWeight) return '';
  if (it.id==='millstone') return '예시 · 여우 구슬 소모 시 <b>배수 +18</b>. 4 → 22';
  const w=TX.orderWeight({id:it.id}), add=w===0||it.ed==='holo', mul=(w>=2&&/x[0-9]|×|배수[가를도에]/.test(inf.short+inf.desc))||it.ed==='jusa';
  return add||mul ? '왼쪽 칸부터 계산 · <b>배수 +</b> 뒤에 <b>배수 x</b>를 두면 더한 값도 곱한다.' : '';
}
let more = false; // 탭으로 펼쳤는가. 굿당에 들어설 때마다 접힌다
const moreKey = () => isMobile ? `<button type="button" class="tt-more">${more ? '접기 ▲' : '자세히 보기 ▼'}</button>` : `<div class="tt-more"><kbd>탭</kbd>${more ? '접기' : '자세히'}</div>`;
function itemTip(node, i) {
  const it = game.shop.items[i]; if (!it || it.sold) return; const inf = itemInfo(it), mates = kin(it), a = afterBuy(it), full = isT(it) && held().length >= slots() && it.id !== 'soulbond';
  const trade=exchangeNote(it,i);
  const pig=game._piggy(), loss=pig?'복돼지 +'+fmt(pig)+'냥을 못 받는다':'';
  const compare=compareEntry(a,it.free?'선물 후':'구매 후');
  const riskText=(loss?' · '+loss:'')+compare;
  const place = placeText(it, inf), set = setIf(it), full3 = set && mates.length && set.have === set.n; // 갈래가 이어지는 부적은 접힌 채로도 몇 장째인지, 모이면 무엇이 바뀌는지 보인다
  const novice = !meta.stats.runs, pair0 = isT(it) ? mateLine(it.id) : '', pair = pair0.startsWith('<b>') || (more && !novice) ? pair0 : ''; // 첫 런에는 지금 가진 것과 이어지는 말만 한다. 합굿 짝은 가지고 있을 때, 갈래의 길은 다음 런부터
  const setLine = !set || ((!more || novice) && (!mates.length || (set.on && !full3))) ? '' : `<div class="tp-kin${full3 ? ' tp-set' : ''}"><i class="ic ic-knot"></i><b>${full3 ? `사면 ${groupTitle(set.group)} 부적 ${num(set.n)}이 모인다` : set.on ? `${groupTitle(set.group)} 부적 ${num(set.n)}이 이미 모였다` : mates.length ? `${groupTitle(set.group)} 부적 ${set.have}/${set.n} · ${num(set.n)}이 모이면` : `${groupTitle(set.group)} 부적 ${num(set.n)}을 모으면`}</b>${set.on && !full3 && !more ? '' : `<br><span class="wdesc" data-short="${set.short}">${more ? termify(set.desc) : set.short}</span>`}</div>`;
  const sInfo = samhapOfferInfo(it, game, i);
  const exRangeTip = full ? exchangeGroupRange(it, game, i) : null;
  const targetNames = (sInfo.targets || []).map((id) => TALISMAN_BY_ID[id]?.name || id).join(' · ');
  const qualNames = sInfo.qualifyingUids.map((uid) => TALISMAN_BY_ID[held().find((x) => x.uid === uid)?.id]?.name).filter(Boolean).slice(0, 3).join('·');
  const samhapLine = sInfo.ready
    ? (sInfo.conditional
        ? `<div class="tp-kin tp-samhap"><i class="ic ic-knot"></i><b>교체 선택 시 삼합 주사(×1.5배) 무료 각성!</b><br>${sInfo.targetVaries ? `교체에 따라 각성 부적 변경 (${targetNames})` : `${qualNames} 교체 시 ${TALISMAN_BY_ID[sInfo.target?.id]?.name || inf.name} 승급`}</div>`
        : sInfo.targetVaries
          ? `<div class="tp-kin tp-samhap"><i class="ic ic-knot"></i><b>삼합 · 교체 시 주사(×1.5배) 무료 각성!</b><br>교체에 따라 각성 부적 변경 (${targetNames})</div>`
          : `<div class="tp-kin tp-samhap"><i class="ic ic-knot"></i><b>삼합 ${mates.length === 2 ? '2/3 · ' : ''}구매 시 주사(×1.5배) 무료 각성!</b><br>${TALISMAN_BY_ID[sInfo.target?.id]?.name || inf.name} 승급 예정</div>`)
    : '';
  const pityLine = it.pityHit && !it.sold ? '<div class="tp-kin tp-pity"><b>4리롤 천장 확정!</b> 희귀 이상 부적이 보장되어 내려앉았다.</div>' : '';
  const postRangeLbl = exRangeTip ? (exRangeTip.min === exRangeTip.max ? `교체 후 ${exRangeTip.min}장` : `교체 후 ${exRangeTip.min}~${exRangeTip.max}장`) : `${mates.length + 1}장째`;
  const extra = termList([inf.desc, !mates.length ? '' : set ? '갈래.' : `${postRangeLbl}.`, pair ? '합굿. 신물.' : '', it.kind === 'book' ? '비법 단.' : ''].reverse().join(' '), lines()) + (place ? `<div class="tp-place">${place}</div>` : '')
    + (it.heirloom ? `<div class="tp-kin">${bok(it) ? '첫 굿당에서 맡긴 한 장만 반값 · 홀수는 내림, 최소 1복전' : '할머니가 맡아 둔 부적이다.'}</div>` : '') + (it.base && it.price > it.base ? `<div class="tp-kin">제값 <b>${fmt(it.base)}${unit(it)}</b></div>` : '')
    + (it.kind === 'book' ? `<div class="tp-kin">배우면 <b>+${bookUp(it.id, bookLevel(game, it.id))}</b> (${bookLevel(game, it.id) + 1}단)</div>` : '')
    + (mates.length && !(novice && set) ? `<div class="tp-kin tp-mates"><i class="ic ic-knot"></i><b>${set ? '함께 모은 것:' : `${groupTitle(inf.group)} ${postRangeLbl}`}</b> ${set ? '' : '· 지금 붙인 것: '} ${mates.map((t) => TALISMAN_BY_ID[t.id].name).join(', ')}</div>` : '')
    + (novice ? '' : wayLine(it, inf, mates, !!set));
  // 먼저 효과와 지난 판 견주기, 자릿세 뒤 남는 냥만 보인다. 나머지는 탭으로 편다
  const pinBtn = isMobile
    ? `<button type="button" class="tt-pin${it.pinned ? ' on' : ''}" aria-pressed="${it.pinned ? 'true' : 'false'}">${it.pinned ? '고정 해제' : '리롤해도 남기기'}</button>`
    : `<div class="tt-pin-hint"><kbd>P</kbd>·우클릭 ${it.pinned ? '고정 해제' : '리롤 고정'}</div>`;
  const footBar = isMobile
    ? `<div class="tt-foot">${pinBtn}${extra ? moreKey() : ''}</div>`
    : `${extra ? moreKey() : ''}${pinBtn}`;
  boxTip(node, `<div class="tt-head r${inf.rarity || 0}"><b>${inf.name}</b><em>${inf.rarityName}</em></div><div class="tt-desc">${ruleLines(termify(inf.desc))}</div>${nextJar(it)}${inf.ed ? `<div class="tt-ed ed-${inf.ed}"><b>${inf.edName}</b> ${it.ed==='holo'&&it.id==='monomania'?'곱한 뒤 +4 · 3배일 때 4장 미만 7배, 4장 10배, 6장 16배':inf.edDesc}</div>` : ''}${pityLine}${samhapLine}${setLine}${isT(it) ? linkText(it.id, it, i) : ''}${pair ? `<div class="tp-kin tp-pair">${pair}</div>` : ''}${more ? extra : ''}${worthLine(it)}${bookHistory(it)}`

    + (full ? '<div class="tp-full">새 부적 → 바꿀 부적 → 팔고 산다</div>' : '')
    + (trade ? '<div class="tp-money '+(trade.can?'bok-info':'bad')+'">'+trade.funds+trade.hint+(trade.can&&loss?'<br>'+loss:'')+'</div>' : bok(it) ? (balance(it)<due(it)?`<div class="tp-money bad">${shortFunds(it)}</div>`:`<div class="tp-money bok-info">사고 나면 <b>${fmt(balance(it)-due(it))}복전</b>${riskText}</div>`) : balance(it) < due(it) ? `<div class="tp-money bad">${fmt(it.price - game.nyang)}냥이 모자라 못 산다</div>` : `<div class="tp-money">${compare}</div>`) + footBar, true);
  if (isMobile) {
    $('#shop-tip .tt-more')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      more = !more;
      audio.ui();
      itemTip(node, i);
    });
    $('#shop-tip .tt-pin')?.addEventListener('click', (ev) => {
      ev.stopPropagation();
      doTogglePin(i);
    });
  }
  const pal = isT(it) && game.fuseHint?.(it.id); if (pal) for (const t of held()) if (t.id === pal.with) $(`#shop-mine [data-uid="${t.uid}"]`)?.classList.add('kinlit');
  const lk = isT(it) ? new Set(linksOf(it.id).map((l) => l.id)) : new Set(); for (const t of held()) if (mates.includes(t) || lk.has(t.id)) $(`#shop-mine [data-uid="${t.uid}"]`)?.classList.add('kinlit');
  const kinNodes = $$('#shop-mine .tali.kinlit');
  clearKinThreads();
  if (kinNodes.length && _lastKinIdx !== i) {
    _lastKinIdx = i;
    audio.tack?.(2);
    haptic(8);
    if (!isReducedMotion()) {
      const scr = $('#scr-shop'), from = lrect(node);
      for (const kn of kinNodes.slice(0, 3)) {
        const to = lrect(kn), dx = to.cx - from.cx, dy = to.cy - from.cy, len = Math.hypot(dx, dy);
        if (len < 12) continue;
        const th = el('i', 'kin-thread');
        th.style.left = `${from.cx}px`;
        th.style.top = `${from.cy}px`;
        th.style.width = `${len.toFixed(1)}px`;
        th.style.transform = `rotate(${Math.atan2(dy, dx).toFixed(4)}rad)`;
        scr.appendChild(th);
        setTimeout(() => th.remove(), 440);
      }
    }
  }
}
const findT = (uid) => held().find((t) => String(t.uid) === String(uid));
/** 부적 쪽지가 보스 방을 가리지 않게 오른쪽으로 비켜 세운다 */
function clearBoss(tip) { if (!$('#shop-boss').hidden && parseFloat(tip.style.left) < 214) tip.style.left = '214px'; }
/** 먹이가 된 부적의 쪽지에는 왜 사라지는지, 어떻게 살리는지 적는다 */
function preyTip(t) {
  const mill = preyMap().get(t.uid), tip = $('#tali-tip'); if (!tip || tip.hidden) return; clearBoss(tip); if (!mill) return;
  tip.appendChild(el('div', 'tt-prey', `<b>다음 판이 끝나면 갈려 나간다.</b><br>${TALISMAN_BY_ID[mill.id].name} 바로 오른쪽 자리다. 다른 칸으로 옮기면 산다.`));
}
// 상품과 할머니 얼굴 사이 빈 자리에 장착 부적 설명을 놓는다.
function placeMineGuide(tip) {
  tip.style.maxHeight = ''; tip.style.overflowY = '';
  tip.classList.add('mine-guide');
  const right=634, bottom=lrect($('#shop-say')).y-6;
  // 긴 설명은 덱 변화와 장착 칸을 침범하지 않게 대사 위나 대사 자리에 펼친다.
  let top=301;
  if(tip.offsetHeight>bottom-top){
    tip.classList.add('wide-guide');
    if(!$('#shop-boss').hidden)tip.classList.add('beside-boss');
    let h=tip.offsetHeight;
    // 왼쪽은 부적 자체의 효과, 오른쪽은 내 편성과 지난 판에서 얻는 이득.
    if(h>248 && tip.querySelector('.tt-shift,.tp-link')){
      const nodes=[...tip.children], rule=el('div'), kin=el('div');
      for(const n of nodes)(n.matches('.tt-shift,.tp-link,.tt-more,.tt-act')?kin:rule).append(n);
      const pair=el('div','tt-columns');
      pair.append(rule,kin);tip.append(pair);
      if(tip.offsetHeight<h && tip.scrollWidth<=tip.clientWidth+1)h=tip.offsetHeight;
      else tip.replaceChildren(...nodes);
    }
    if(h>278){tip.classList.add('tight-guide');h=tip.offsetHeight;}
    if(h<=bottom-398)top=bottom-h;
    else {
      tip.classList.add('on-say');
      top=Math.max(398,678-tip.offsetHeight);
    }
  }
  if (tip.offsetHeight > 708) { tip.style.maxHeight = '708px'; tip.style.overflowY = 'auto'; }
  tip.style.left=(right-tip.offsetWidth)+'px';
  tip.style.top=Math.max(6,Math.min(714-tip.offsetHeight,top))+'px';
}
function lastCreditNote(t) {
  const r = lastPan()?.result;
  if (!r || r.type !== 'stop' || r.gobak || !Array.isArray(r.credits)) return '';
  const cr = r.credits.find((x) => x.uid === t.uid && x.id === t.id);
  if (!cr || !Number.isFinite(cr.without) || !Number.isFinite(r.score?.total)) return '';
  const diff = r.score.total - cr.without;
  const txt = (diff > 0 ? '+' : diff < 0 ? '−' : '') + Math.abs(diff).toLocaleString('ko-KR') + '점';
  return `<div class="tt-calc${diff < 0 ? ' bad' : ''}">지난 판 스톱 기여 <b>${txt}</b>${cr.asleep ? ' (봉인)' : ''}</div>`;
}
function describe(node) {
  if (act != null && $('#tali-tip')?.hidden) closeAct();
  if (act != null) return; hideTip(); if (!node) return; const [k, v] = node.dataset.k.split(':');
  // 다른 상품을 고르면 직전에 거절된 상품의 부족액만 거둔다. 자릿세·첫 도전 안내는 남겨 둔다.
  const notice=$('#shop-say-text small[data-for-item]');
  if(notice&&notice.dataset.forItem!==node.dataset.k)notice.remove();
  if (k === 'i') { itemTip(node, +v); previewRent(game.shop.items[+v]); return; }
  if(k==='t'&&swap==null&&$('#shop-next-info').dataset.preview)renderRent();
  if (k === 't') { const t = findT(v); if (t) { const tip = showTalismanTip(node, t, { sell: game.sellPrice ? game.sellPrice(t.uid) : null }), has = termsIn($('.tt-desc', tip).innerHTML).length; const lc = lastCreditNote(t); if (lc) tip.insertAdjacentHTML('beforeend', lc); if (more) explain(tip, lines()); if (swap != null) previewRent(game.shop.items[swap], t.uid); else shiftNote($('#tali-tip'), t); preyTip(t); tip.insertAdjacentHTML('beforeend', linkText(t.id)); if (has) { tip.insertAdjacentHTML('beforeend', moreKey()); if (isMobile) $('.tt-more', tip)?.addEventListener('click', (ev) => { ev.stopPropagation(); more = !more; audio.ui(); describe(node); }); } placeMineGuide(tip); } return; }
  renderRent(); if (node._tip) boxTip(node, `<div class="tt-head"><b>${node._tip[0]}</b></div><div class="tt-desc">${node._tip[2] ? node._tip[1] : termify(node._tip[1])}</div>${node._tip[2] ? '' : termList(node._tip[1], lines())}`);
  if(k==='reroll')previewReroll(node);
}

// ───────────────────────── 고르기 (마우스·방향키) ─────────────────────────
const setKeys = (on) => $('#scr-shop').classList.toggle('keys', on);
/** 방향으로 가장 가까운 것을 고른다. 도감·강화 같은 창에서도 같이 쓴다 */
export function spatial(nodes, from, dir) {
  if (!from) return nodes[0]; const a = from.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bv = 1e9;
  for (const n of nodes) {
    if (n === from) continue; const r = n.getBoundingClientRect(); if (!r.width) continue; const dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay;
    const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy, side = Math.abs(dir === 'left' || dir === 'right' ? dy : dx);
    if (main < 4 || side > main * 3 + 60) continue; const v = main + side * 2.2; if (v < bv) { bv = v; best = n; }
  }
  return best || from;
}
const navNodes = () => (act != null ? $$('#tali-tip.has-act .btn') : swap != null ? $$('#shop-mine .tali[data-k]') : [...$$('#scr-shop [data-k]')].filter((n) => !n.classList.contains('sold') && n.offsetParent));
const nodeOf = (k) => $(`#scr-shop [data-k="${k}"]`);
function mark() { $$('#scr-shop .sel').forEach((n) => n.classList.remove('sel')); const n = nodeOf(cur); if (!n) return; n.classList.add('sel'); if ($('#scr-shop').classList.contains('keys') && act == null && document.activeElement !== n && !$('dialog[open]')) n.focus({ preventScroll: true }); }
// 탭 키로 옮겨 다녀도 고른 자리가 따라온다
$('#scr-shop').addEventListener('focusin', (ev) => { const n = ev.target.closest('[data-k]'); if (!n || drag || !n.matches(':focus-visible')) return;
  if(n.dataset.k===cur) {
    if(!$('#shop-next-info').dataset.preview && !$('#shop-tip') && !rolling && !act && !$('dialog[open]')) describe(n);
    return;
  }
  setKeys(true); select(n); });
function select(node) { if (!node || !node.dataset.k) return; if (cur !== node.dataset.k) sure = -1; cur = node.dataset.k; mark(); describe(node); }
let over = null; // 지금 커서가 올라가 있는 칸. 나갔다 와야 다시 고른다
$('#scr-shop').addEventListener('pointerover', (ev) => { if (ev.pointerType === 'touch' || (isMobile && touchPick >= 0)) return; const n = ev.target.closest('[data-k]'); if (!n || drag || n === over || n.contains(ev.relatedTarget)) return; over = n; setKeys(false); if (!n.matches('.btn')) audio.hover(); /* .btn 의 소리는 app.js 가 낸다 */ select(n); });
$('#scr-shop').addEventListener('pointerout', (ev) => { const n = ev.target.closest('[data-k]'); if (!n || n.contains(ev.relatedTarget)) return; over = null; if (isMobile && touchPick >= 0) return; if (ev.relatedTarget?.closest?.('#shop-tip')) return; hideTip(); if (game && game.shop) renderRent(); });
$('#scr-shop').addEventListener('pointerdown', (ev) => { if (act != null && !ev.target.closest('.tali')) closeAct(); });

const DIR = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
/** 판에서 연타하던 자판이 굿당까지 흘러들지 않게 한다. 열리고 0.8초는 그 전부터 누르고 있거나 연타하던 자판을, 스페이스는 0.7초 손을 뗄 때까지 듣지 않는다. 새로 누른 자판은 바로 듣는다. 파산을 묻는 창에서는 스페이스가 아예 듣지 않는다 */
/** 길잡이가 덮은 동안에는 밝힌 구멍 안의 것만 눌리고 골라진다 */
const veiled = (ev) => { if ($('#tut').hidden || $('#scr-shop').hidden) return false; return !$$('#tut .tut-hole').some((h) => { const r = h.getBoundingClientRect(); return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom; }); };
for (const t of ['pointerdown', 'pointerup', 'click', 'pointerover']) $('#scr-shop').addEventListener(t, (ev) => { if (veiled(ev)) { ev.preventDefault(); ev.stopImmediatePropagation(); } }, true);
let openedAt = 0, lastSpace = 0, calm = true; const lastAt = {}; window.addEventListener('keyup', (ev) => { lastAt[ev.code] = performance.now(); }, true);
window.addEventListener('keydown', (ev) => {
  const now = performance.now(), was = lastAt[ev.code] ?? -1e9, sp = ev.code === 'Space'; lastAt[ev.code] = now;
  if ($('#scr-shop').hidden || ev.ctrlKey || ev.altKey || ev.metaKey) return; if (!$('#tut').hidden && ev.repeat && !$('dialog[open]')) { ev.preventDefault(); ev.stopImmediatePropagation(); return; } let stop = now - openedAt < 800 && (ev.repeat || now - was < 500);
  if ($('#dlg-broke').open && !ev.repeat && ev.code !== 'Space') return;
  if (sp) { if (!calm && now - lastSpace > 700) calm = true; lastSpace = now; stop ||= !calm || $('#dlg-broke').open; } if (stop) { ev.preventDefault(); ev.stopImmediatePropagation(); }
}, true);
window.addEventListener('keydown', (ev) => {
  if ($('#scr-shop').hidden || !game || !game.shop || !$('#tut').hidden || growUp() || rolling || drag || $('dialog[open]') || ev.ctrlKey || ev.altKey || ev.metaKey) return;
  if (act != null && $('#tali-tip')?.hidden) closeAct();
  if (ev.code === 'Tab' && !ev.shiftKey && act == null && /^[it]:/.test(cur) && $('#shop-tip, #tali-tip:not([hidden])')) { ev.preventDefault(); if (ev.repeat || !$('#shop-tip .tt-more, #tali-tip:not([hidden]) .tt-more')) return; more = !more; audio.ui(); describe(nodeOf(cur)); return; } // 설명을 펴고 접는다. 물건 설명이 떠 있지 않으면 탭은 하던 대로 다음 자리로 간다
  const dir = DIR[ev.key], c = ev.code; const enter = c === 'Enter' || c === 'NumpadEnter' || c === 'Space';
  if (!dir && !enter && !['KeyZ', 'KeyC', 'KeyX', 'KeyR', 'KeyN', 'KeyP', 'Escape'].includes(c) && !/^Digit[1-6]$/.test(c)) return;
  ev.preventDefault(); if (ev.repeat && !dir) return;
  if (!$('#scr-shop').classList.contains('keys')) { setKeys(true); if (dir) { select(nodeOf(cur) || navNodes()[0]); if (act == null) return; } }
  if (act != null) {
    const bs = navNodes(), at = bs.find((b) => b.classList.contains('sel')) || bs[0];
    if (dir) { const nx = spatial(bs, at, dir); bs.forEach((b) => b.classList.toggle('sel', b === nx)); audio.hover(); } else if (enter) { if ($('#tali-tip').dataset.sure && at.matches('.btn-red') && !rested($('#tali-tip'), ev)) return; at.click(); } else if (c === 'Escape') { closeAct(); if (swap != null) endSwap(); }
    else if ((c === 'KeyZ' || c === 'KeyC') && swap == null) { const t = findT(act), at = held().indexOf(t), to = at + (c === 'KeyZ' ? -1 : 1); if (!t || to < 0 || to >= held().length) audio.deny(); else { move(t, to - at); openAct(t); } } // 설명을 연 채로도 옮긴다
    else if (c === 'KeyX' && $('#tali-tip').dataset.sure) { if (rested($('#tali-tip'), ev)) $('#tali-tip .btn-red').click(); return; } // 팔기를 물은 채로 한 번 더 누르면 판다
    if (!['KeyN', 'KeyR', 'KeyX'].includes(c) && !/^Digit/.test(c)) return; closeAct(); // 쪽지를 연 채로도 입장·리롤·팔기·바로 사기는 듣는다. 쪽지를 접고 넘어간다
  }
  const node = nodeOf(cur); const uid = node && node.dataset.uid;
  if (dir) { audio.hover(); select(spatial(navNodes(), node && navNodes().includes(node) ? node : null, dir)); }
  else if (enter) { if (!node) return; if (cur[0] === 'i') buyItem(+cur.slice(2)); else if (uid) openAct(findT(uid)); else if (c === 'Space' && node.id === 'btn-shop-next') { audio.deny(); tell('들어가려면 <b>엔터</b>를 눌러라'); } else node.click(); }
  else if (c === 'Escape') { if (swap != null) endSwap(); else import('./meta.js?v=r351').then((m) => m.openSettings()); }
  else if (/^Digit/.test(c)) { const i = +c.slice(5) - 1; const n = nodeOf('i:' + i); if (n && !n.classList.contains('sold')) { select(n); buyItem(i); } }
  else if (c === 'KeyR') doReroll(true); else if (c === 'KeyN') $('#btn-shop-next').click();
  else if (c === 'KeyP' && cur[0] === 'i') doTogglePin(+cur.slice(2));
  else if (uid && c === 'KeyX') openAct(findT(uid), true);
  else if (uid) move(findT(uid), c === 'KeyZ' ? -1 : 1);
});

// ───────────────────────── 내 부적: 순서와 팔기 ─────────────────────────
function moveTo(t, to) {
  const list = held(), at = list.indexOf(t); to = Math.max(0, Math.min(list.length - 1, to)); if (!game.moveTalisman || at < 0 || to === at) return false;
  const old = Object.fromEntries($$('#shop-mine .tali[data-uid]').map((n) => [n.dataset.uid, lrect(n).x])); game.moveTalisman(t.uid, to); audio.slotMove?.(); renderShop();
  for (const n of $$('#shop-mine .tali[data-uid]')) { const dx = old[n.dataset.uid] - lrect(n).x; if (dx) n.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 170 / spd(), easing: 'ease-out' }); }
  saveRun(); return true;
}
function move(t, d) { closeAct(); if (moveTo(t, held().indexOf(t) + d)) { cur = 't:' + t.uid; mark(); shopSay('move'); describe(nodeOf(cur)); warnPrey(); } else audio.deny(); }
/** 부적을 눌렀을 때: 옮기기와 팔기 단추가 달린 쪽지. confirm 이면 바로 팔지 묻는다 */
function openAct(t, confirm = false) {
  clearRerollArm();
  if (!t) return; const node = $(`#shop-mine [data-uid="${t.uid}"]`); if (!node) return; closeAct(); hideTip(); act = t.uid; node.classList.add('open'); audio.ui();
  const p = game.sellPrice ? game.sellPrice(t.uid) : 0, d = TALISMAN_BY_ID[t.id], gain = `${p < 0 ? '' : '+'}${fmt(p)}${sellUnit(p)}`; let tip;
  if (swap != null) {
    const it=game.shop.items[swap], plan=trialSwap(game,swap,t.uid,lastPan());
    const acts=[{label:'다른 것 고르기',on:closeAct}];
    if(plan.ok)acts.unshift({label:'팔고 산다',cls:'btn-red',on:()=>doSwap(t)});
    tip=showTalismanTip(node,t,{actions:acts});
    const price=it.free?'선물':'−'+fmt(due(it))+unit(it);
    const lines=[
      '<b>'+d.name+'</b> '+(p<0?'갚고 떼기':'팔기')+' <b class="g">'+gain+'</b>',
      '<b>'+itemInfo(it).name+'</b> 사기 <b class="r">'+price+'</b>'
    ];
    if(plan.ok&&TX.isOf(t,'thread'))lines.push('<b class="r">팔면 이 부적의 파산 부활이 사라진다.</b>');
    if(plan.ok&&isT(it)){
      const grp=TALISMAN_BY_ID[it.id]?.group;
      const postCnt=grp?(game.talismans||[]).filter((x)=>x.uid!==t.uid&&TALISMAN_BY_ID[x.id]?.group===grp).length+1:0;
      if(grp&&postCnt>=2)lines.push('교체 후 '+groupTitle(grp)+' <b>'+postCnt+'장</b>');
      const postBuild=postSwapBuild(game,t.uid);
      const rawPostSet=setWith(it.id,postBuild);
      const beforeSetN=rawPostSet?postSwapBuild(game,null).filter((o)=>linkOf(o)?.set===rawPostSet.set).length:0;
      const postUp=!!rawPostSet&&rawPostSet.times>setTimes(beforeSetN);
      if(rawPostSet&&rawPostSet.n>=2)lines.push('교체 후 묶음 '+rawPostSet.name+' <b>'+rawPostSet.n+'장'+(rawPostSet.n===beforeSetN?' 유지':'')+' · 반복 최대 '+rawPostSet.times+'회</b>'+(postUp?' <b class="g">(증폭!)</b>':rawPostSet.next?' ('+rawPostSet.next[0]+'장 시 '+rawPostSet.next[1]+'회)':''));
      const postLinks=linksWith(it.id,postBuild);
      if(postLinks.length){
        const pNames=postLinks.slice(0,3).map((x)=>x.name).join('·')+(postLinks.length>3?' 외 '+(postLinks.length-3)+'장':'');
        lines.push('교체 후 시너지 <b>'+postLinks.length+'장</b> ('+pNames+')');
      } else if((exchangeChainInfo(it,game,swap)?.maxL||0)>0){
        lines.push('<b class="r">이 부적을 팔면 시너지가 끊긴다.</b>');
      }
      const exactTarget=samhapTargetAfter(it,game,t.uid);
      if(exactTarget)lines.push('<b class="g">삼합 주사(×1.5배) 각성: '+(TALISMAN_BY_ID[exactTarget.id]?.name||itemInfo(it).name)+' 승급 확정!</b>');
      else if(isSamhapOffer(it,game,swap))lines.push('<b class="r">이 부적을 팔면 삼합 주사 각성이 발동하지 않는다.</b>');
    }
    if(!plan.ok){
      const short=due(it)-balance(it)-(sellUnit(p)===unit(it)?p:0);
      lines.push('<b class="r">'+(short>0?fmt(short)+unit(it)+'이 모자라다':plan.reason)+'</b>','교체할 수 없어 팔지 않는다.');
    }else{
      const a=afterBuy(it,t.uid);
      lines.push('잔액 <b class="g">'+fmt(plan.balance)+unit(it)+'</b>');
      lines.push(compareEntry(a,'교체 후'));
      lines.push('산 부적은 맨 뒤 <b>'+plan.position+'번</b>에 붙는다.');
      if(plan.total!=null)lines.push('지난 판 기준 <b>'+fmt(plan.was)+'점 → '+fmt(plan.total)+'점</b>');
      lines.push('한 번 더 누르면 사고판다. 되돌릴 수 없다.');
    }
    note(tip,lines.join('<br>')+lostText(setLost(t,it)));
    clearBoss(tip);
    const mineR = lrect($('#shop-mine')), minTop = Math.ceil(mineR.y + mineR.h + 6);
    const maxH = Math.max(160, 712 - minTop);
    if (tip.offsetHeight > maxH) { tip.style.maxHeight = maxH + 'px'; tip.style.overflowY = 'auto'; }
    const sayTop = lrect($('#shop-say')).y - 5;
    const idealTop = Math.min(parseFloat(tip.style.top) || minTop, Math.max(minTop, sayTop - tip.offsetHeight));
    tip.style.top = Math.max(minTop, Math.min(712 - tip.offsetHeight, idealTop)) + 'px';
  } else if (confirm) {
    tip = showTalismanTip(node, t, { actions: [{ label: p < 0 ? `갚고 뗀다 ${gain}` : `판다 ${gain}`, cls: 'btn-red', on: () => sell(t) }, { label: '그만두기', on: closeAct }] });
    note(tip, p < 0 ? `빌린 냥 <b class="r">${fmt(-p)}냥</b>을 갚아야 떼어 낼 수 있다.` : `산값 ${fmt(t.paid || 0)}${sellUnit(p)} → 파는 값 <b class="g">${fmt(p)}${sellUnit(p)}</b><br>판 부적은 <b class="r">돌아오지 않는다.</b> 한 번 더 누르면 판다.${t.n ? '<br>쌓아 둔 값도 함께 사라진다.' : ''}${lostText(setLost(t))}`);
  } else {
    const at = held().indexOf(t), acts = []; if (at > 0) acts.push({ label: '◀ 왼쪽', on: () => move(t, -1) }); acts.push({ label: `팔기 ${gain}`, cls: 'btn-red', on: () => openAct(t, true) }); if (at < held().length - 1) acts.push({ label: '오른쪽 ▶', on: () => move(t, 1) });
    tip = showTalismanTip(node, t, { actions: acts }); shiftNote(tip, t); clearBoss(tip);
    if (preyMap().has(t.uid)) note(tip, `<b class="r">다음 판이 끝나면 갈려 나간다.</b><br>${TALISMAN_BY_ID[preyMap().get(t.uid).id].name} 바로 오른쪽 자리다.`);
  }
  if(swap==null)placeMineGuide(tip);
  tip.dataset.sure = (swap != null || confirm) && $('.btn-red', tip) ? '1' : ''; asked(tip); $$('.btn', tip).forEach((b, k) => b.classList.toggle('sel', k === (acts0(tip))));
}
const acts0 = (tip) => Math.max(0, $$('.btn', tip).findIndex((b) => b.classList.contains('btn-red')));
function note(tip, html) { $('.tt-act', tip).before(el('div', 'tt-note', html)); }
function sell(t, quiet = false) {
  const node = $(`#shop-mine [data-uid="${t.uid}"]`), r0 = node ? lrect(node) : null, u=sellUnit(game.sellPrice(t.uid)),before=u==='복전'?game.bok:game.nyang; const at0 = Object.fromEntries($$('#shop-mine .tali[data-uid]').map((n) => [n.dataset.uid, lrect(n).x])); const r = game.sellTalisman(t.uid);
  if (!r.ok) { audio.deny(); tell(r.reason || '지금은 팔 수 없다', true); closeAct(); return false; }
  closeAct(); const scr = $('#scr-shop'), now=u==='복전'?game.bok:game.nyang, q = 1 / spd(), pot = { x: 452, y: 470 };
  if (r0) { // 떼어 내 상 위의 향로에 던져 태운다. 불 속에서 엽전이 튀어나와 주머니로 들어간다
    const g = talismanCard(t, { size: 'm' }); g.classList.add('gone'); g.style.left = r0.x + 'px'; g.style.top = r0.y + 'px'; scr.appendChild(g); const x = pot.x - r0.cx, y = pot.y - r0.cy; audio.flip?.();
    g.animate([{ transform: 'none', easing: 'cubic-bezier(.2,1.4,.4,1)' }, { transform: 'translateY(-14px) scale(1.4) rotate(-9deg)', offset: 0.3 }, { transform: 'translateY(-18px) scale(1.42) rotate(5deg)', offset: 0.45, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: `translate(${x}px, ${y}px) scale(.3) rotate(200deg)`, opacity: 1 }], { duration: 420 * q, fill: 'forwards' });
    setTimeout(() => { g.remove(); if (scr.hidden) return; audio.slap?.(0.5); vfx.burst(pot.x, pot.y, 18, 'soul', 15); vfx.ring?.(pot.x, pot.y, 170, 'red'); shake(); }, 420 * q);
  }
  if (!quiet) {
    renderShop(); for (const n of $$('#shop-mine .tali[data-uid]')) { const dx = at0[n.dataset.uid] - lrect(n).x; if (dx) n.animate([{ transform: `translateX(${dx}px)` }, { transform: 'none' }], { duration: 200 * q, delay: 120 * q, easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'backwards' }); }
    if (r0 && now > before) { // 돈은 불에서 나온 엽전이 닿을 때 오른다
      const no = ++purseNo, p = lrect(wallet(u)), n = Math.min(9, 4 + TALISMAN_BY_ID[t.id].rarity), px = p.x - 11, py = p.cy; wallet(u).textContent = before.toLocaleString('ko-KR');
      for (let k = 0; k < n; k++) setTimeout(() => { if (scr.hidden) return; const c = el('i', 'buycoin'), sx = (k % 3 - 1) * 46; c.style.left = pot.x - 13 + 'px'; c.style.top = pot.y - 13 + 'px'; scr.appendChild(c); c.animate([{ transform: 'scale(.5)', easing: 'ease-out' }, { transform: `translate(${sx}px, ${-120 - (k % 2) * 34}px) rotate(200deg) scale(1.15)`, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${px - pot.x}px, ${py - pot.y}px) rotate(520deg)` }], { duration: 380 * q, fill: 'forwards' }).onfinish = () => { c.remove(); if (scr.hidden) return; audio.tack?.(k); if (!k) { audio.sell?.(); if (no === purseNo) money(before, now,u); } }; }, (420 + k * 48) * q);
    } else { audio.sell?.(); money(before,now,u); }
    shopSay(u==='복전'?`부적값 ${fmt(r.gain)}복전, 여기 있다.`:'sell', 'laugh', Math.abs(r.gain)); warnPrey(); saveRun();
  } else audio.sell?.();
  return true;
}
/** 보유 냥이 바뀌는 순간: 숫자가 굴러가고 차액이 떠오른다 */
let purseNo = 0; // 냥 표시를 마지막으로 맡은 일의 번호. 앞선 일이 늦게 와서 옛 숫자를 쓰지 않게 한다
function money(before, now = game.nyang,u='냥') {
  const token = ++purseNo, n = wallet(u), r = lrect(n), d = now - before;
  if (!d) return;
  const started=performance.now(),dur=420/spd(),owner=game,shelf=game.shop;
  if (u==='냥') $('#shop-bar').classList.toggle('wide-wallet',Math.max(before,now) >= 1e11);
  let finished=false;
  const writeEnd=()=>{
    if(finished)return;
    finished=true;
    if(token===purseNo && owner===game && shelf===game.shop)n.textContent=now.toLocaleString('ko-KR');
  };
  if(document.hidden){writeEnd();return;}
  // 애니메이션 도중 탭이 가려져도 마지막 금액을 남긴다. 새 거래의 지갑에는 쓰지 않는다.
  const endTimer=setTimeout(writeEnd,dur+100);
  const step = at => {
    if(finished || token!==purseNo || game!==owner || game.shop!==shelf) {clearTimeout(endTimer);return;}
    const t=Math.min(1,Math.max(0,(at-started)/dur));
    if(t===1){clearTimeout(endTimer);writeEnd();return;}
    n.textContent=Math.round(before+d*(1-(1-t)**3)).toLocaleString('ko-KR');
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  floatNum((d>0?'+':'-')+trialNumber(Math.abs(d))+u,r.cx-44,r.y+56,d>0?'nyup':'nydown');
  n.classList.remove('hit-up', 'hit-down'); void n.offsetWidth; n.classList.add(d > 0 ? 'hit-up' : 'hit-down');
}
// 끌어서 순서 바꾸기 (멀티터치 pointerId·blur·leaveShop 안전 정리)
let drag = null, dragPid = null, cancelDrag = null;
function dragStart(ev, t, node) {
  if (ev.button || dragPid != null) return; ev.preventDefault(); const pid = ev.pointerId, x0 = ev.clientX, y0 = ev.clientY; dragPid = pid; drag = null; let done = false;
  const cleanup = () => {
    window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', onCancel); window.removeEventListener('blur', onCancel);
    if (dragPid === pid) dragPid = null;
    if (cancelDrag === onCancel) cancelDrag = null;
  };
  const mv = (e) => {
    if (done || e.pointerId !== pid) return;
    const dx = (e.clientX - x0) / scale, dy = (e.clientY - y0) / scale; if (!drag && Math.hypot(dx, dy) < 7) return;
    if (!drag) { if (swap != null || held().length < 2) return; drag = node; closeAct(); hideTip(); node.classList.add('drag'); }
    node.style.transform = `translate(${dx}px, ${dy}px) scale(1.12) rotate(${Math.max(-8, Math.min(8, dx / 14))}deg)`;
  };
  const onCancel = (e) => {
    if (done || (e && e.pointerId != null && e.pointerId !== pid)) return;
    done = true; cleanup();
    if (drag) { node.classList.remove('drag'); node.style.transform = ''; drag = null; }
  };
  const up = (e) => {
    if (done || e.pointerId !== pid) return;
    done = true; cleanup();
    if (!drag) { setKeys(false); if (ev.target.closest?.('.sell-tag.go') && shift.has(t.uid)) { move(t, shift.get(t.uid).d); return; } if (act === t.uid && swap == null) closeAct(); else if (act === t.uid && $('#tali-tip .btn-red')) doSwap(t); else openAct(t); return; }
    const x = lrect(node).cx, others = $$('#shop-mine .tali[data-uid]').filter((n) => n !== node); node.classList.remove('drag'); node.style.transform = ''; drag = null; cur = 't:' + t.uid; if (moveTo(t, others.filter((n) => lrect(n).cx < x).length)) warnPrey(); else mark();
  };
  cancelDrag = onCancel;
  window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', onCancel); window.addEventListener('blur', onCancel);
}

// ───────────────────────── 사기 ─────────────────────────
function startSwap(i) {
  const it = game.shop.items[i], best = Math.max(...held().map((t) => game.sellPrice(t.uid)));
  const ex=study.exchanges[i];
  if(ex&&!ex.viable.length){
    audio.deny();shopSay('poor','angry');
    tell(ex.gap?'한 장 팔아도 '+fmt(ex.gap)+unit(it)+' 부족':'팔고 나서 이 부적을 붙일 수 있는 칸이 없다',true,'i:'+i);
    return;
  }
  if (balance(it) + Math.max(0,best) < due(it)) { audio.deny(); shopSay('poor', 'angry'); tell(`무엇을 팔아도 ${fmt(due(it) - balance(it) - Math.max(0,best))}${unit(it)}이 모자라다`, true,'i:'+i); return; }
  swap = i; audio.ui(); haptic(10); shopSay('swap'); cur = 't:' + (study.offers[i]?.out?.uid??held()[0].uid); renderShop(); if ($('#scr-shop').classList.contains('keys')) describe(nodeOf(cur));
  tell(`${itemInfo(it).name} 들일 자리를 골라라. 값을 확인한 뒤 한 번 더 누르면 바뀐다.`);
}
function endSwap() { const i = swap; swap = null; closeAct(); cur = 'i:' + i; renderShop(); shopSay('shop'); }
async function doSwap(t) {
  if(swap==null)return;
  const i=swap,g=game,it=g.shop.items[i],before=balance(it),a=afterBuy(it,t.uid);
  if(worsensRent(it,a,t.uid)){
    if(!(await askShort(it,a,'교체'))||game!==g||swap!==i||it!==g.shop?.items[i]||it.sold)return;
  }
  // 자릿세 경고가 열려 있던 동안에도 상품과 팔 부적이 그대로인지 확인한다.
  if(game!==g||swap!==i||it!==g.shop?.items[i]||!held().includes(t))return;
  const check=trialSwap(g,i,t.uid,lastPan());
  if(!check.ok){closeAct();tell(check.reason,true);audio.deny();return;}
  haptic(14, 1);
  if (!sell(t, true)) return; swap = null; renderShop(); sure = i; buyItem(i, before,check);
}
export async function buyItem(i, from0 = null,exchange = null) {
  if (rolling) return;
  clearTouchPick(); clearRerollArm();
  const it = game.shop.items[i]; if (!it || it.sold || growUp()) return; closeAct();
  if (swap != null) { if (swap === i) { endSwap(); return; } swap = null; renderShop(); }
  const node = $$('#shop-grid .item')[i];
  const nope = () => node && node.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 200 / spd() });
  if (isT(it) && game.sellTalisman && held().length && held().length >= slots() && it.id !== 'soulbond') { startSwap(i); return; }
  if (balance(it) < due(it)) { audio.deny(); nope(); shopSay('poor', 'angry'); tell(itemInfo(it).name+' · '+shortFunds(it),true,'i:'+i); return; }
  const a = afterBuy(it);
  if (it.id === 'jar_yogoe' && game.specials.length >= (game.pouchMax || CFG.pouch || 4)) { audio.deny(); nope(); tell('요괴패 주머니가 꽉 찼다. 열어도 품을 자리가 없다', true,'i:'+i); return; }
  if (sure !== i && worsensRent(it,a)) { audio.deny(); nope(); shopSay('poor', 'angry'); const shelf=game.shop;
    if (!(await askShort(it,a,it.free?'선물':'구매'))||shelf!==game.shop||game.shop.items[i]!==it||it.sold) return; }
  let arg;
  if (it.kind === 'compress' || it.kind === 'inscribe' || it.kind === 'bless') { arg = await pickMonth(it.kind, it.price); if (!arg) return; }
  if (it.kind === 'burn' && !(await askBurn(it.price))) return;
  const pic = node && $('.ipic', node), src = pic ? lrect(pic) : null, before = from0 ?? balance(it);
  // 교체는 팔기 전과 비교한다. 팔고 난 뒤를 기준으로 삼으면 손해도 이득으로 보인다.
  const wt=exchange?(exchange.total>exchange.was*1.05?exchange:null):worth(it);
  const comboUp = isT(it) ? setWith(it.id, build()) : null;
  const r = game.buy(i, arg); sure = -1;
  if (!r.ok) { audio.deny(); if (r.needSlot && game.sellTalisman) { startSwap(i); return; } tell(r.reason); return; }
  haptic(comboUp?.up || rarityOf(it) >= 3 ? [16, 10, 28, 10, 34] : [12, 8, 20], 1);
  if (comboUp?.up && src) vfx.ring?.(src.cx, src.cy, 160, 'gold');
  finishShopLesson();
  if (r.jar) { audio.buy(); shopSay('jar', 'shock'); renderShop(); money(before,balance(it),unit(it)); saveRun(); openJar(src || lrect($('#shop-grid'))); return; }
  if (it.kind === 'book') audio.rankUp?.();
  if (!src) audio.buy(); shopSay(bok(it)&&!it.free ? `${itemInfo(it).name} 값으로 ${fmt(it.price)}복전을 받았다. 잘 써 보거라.` : it.free ? 'jarTook' : it.kind === 'book' ? onceLine('firstBook') || 'book' : rarityOf(it) === 4 && LINES.buyTaboo ? 'buyTaboo' : 'buy', rarityOf(it) === 4 ? 'shock' : 'laugh', it.price); const S = meta.seen; if (isT(it)) S.relics[it.id] = 1; else if (it.kind === 'special') S.specials[it.id] = 1; else if (it.kind !== 'book') S.relics[it.kind] = 1;
  const t = isT(it) ? held()[held().length - 1] : null; if (t && src) landing.add(t.uid);
  if ($('#scr-shop').classList.contains('keys')) { const left = game.shop.items.map((x, k) => k).filter((k) => !game.shop.items[k].sold).sort((x, y) => Math.abs(x - i) - Math.abs(y - i)); cur = left.length ? 'i:' + left[0] : 'next'; } // 팔린 칸에 머물지 않는다
  renderShop(); setOmen(false); saveRun(); if (src) land(it, t, src, before, wt, comboUp?.up ? comboUp : null, r.samhap || null); else { money(before,balance(it),unit(it)); if (comboUp?.up && t) celebrateCombo(comboUp, t.uid); if (r.samhap) { clearTimeout(_samhapT); _samhapT = setTimeout(() => { _samhapT = 0; celebrateSamhap(r.samhap); }, (comboUp?.up ? 900 : 120) / spd()); } }
  if (it.kind === 'compress') tell(`${arg}월 기본패 ${baseMonthSize(+arg)}장 봉인 · 다음 판 일반패 ${fmt(deckStats().total)}장`);
  else if (it.kind === 'bless') { audio.blessFx?.(); vfx.ring?.(640, 340, 280, 'gold'); tell(`${arg}월 달 축복 완료 · ${arg}월을 먹을 때마다 피 +2장!`); }
  else if (it.kind === 'inscribe') { audio.inscribeFx?.(); tell(`${arg}월 피가 전부 쌍피가 됐다`); }
  else if (it.kind === 'burn') { audio.burnFx?.(); vfx.explosion?.(640, 340, 220); tell('저주패를 모두 태웠다'); }
  else if (it.kind === 'book') tell(bookSaid(it));
  else warnPrey();

  warnFuse();
}
const bookSaid = (it) => { const n = bookLevel(game, it.id), b = BOOK_BY_ID[it.id]; return `${b.name} ${n}단 — ${b.when} +${bookUp(b.id, n - 1)}`; };
/** 새 부적이 들어와 합굿 짝이 맞았으면 할머니가 알려 준다 */
let fuseSeen = ''; function warnFuse() { const k = (game.fusions?.() || []).map((f) => f.id).join(); if (k === fuseSeen) return false; const more = k && k.length > fuseSeen.length; fuseSeen = k; if (more) { shopSay(onceLine('firstFuse') || 'fuse', 'shock'); audio.talisman?.(6); } return !!more; }
setGrow({
  info: itemInfo, after: (price) => afterBuy({ kind: 'fuse', price }),
  took(c) { const S = meta.seen; if (isT(c)) S.relics[c.id] = 1; else if (c.kind === 'special') S.specials[c.id] = 1; saveRun(); },
  done(c, at, samhap = null) { const t = c && isT(c) ? held()[held().length - 1] : null; if (t && at) landing.add(t.uid); cur = 'next'; renderShop(); shopSay(c ? 'jarTook' : 'jarSkip', c ? 'laugh' : 'angry'); if (!c) return; if (c.kind === 'book') tell(bookSaid(c)); if (at) land(c, t, at, null, null, null, samhap); else if (samhap) { clearTimeout(_samhapT); _samhapT = setTimeout(() => { _samhapT = 0; celebrateSamhap(samhap); }, 120 / spd()); } warnPrey(); warnFuse(); },
  fused(r, before) { meta.seen.relics[r.talisman.id] = 1; saveRun(); renderShop(); money(before); },
  fuseDone(t, at) { landing.add(t.uid); cur = 't:' + t.uid; renderShop(); shopSay('fused', 'laugh'); land({ kind: 'talisman', id: t.id }, t, at); warnPrey(); warnFuse(); },
});
/**
 * 산 물건이 내 자리에 붙기까지 세 박자: 집어 든다(진열대에서 떠오른다) → 치른다(엽전이 날아와 손에 든 물건에 하나씩 부딪고 보유 냥이 줄어든다) → 붙는다(높이 들었다가 내리찍는다).
 * 전설 위로는 주위가 어두워지고 더 크게, 더 오래 든다. 셈과 저장은 이미 끝났고 다른 단추를 막지 않는다. before: 치르기 전의 냥(없으면 치르는 박자를 건너뛴다)
 */
function land(it, t, src, before = null, wt = null, combo = null, samhap = null) {
  const chips = $$('#shop-pouch .pchip'); const dst = t ? $(`#shop-mine [data-uid="${t.uid}"]`) : chips.length ? (it.kind === 'book' ? $(`#shop-pouch [data-k="c:k${it.id}"]`) : it.kind === 'special' ? $$('#shop-pouch [data-k^="c:s"]').pop() : it.kind === 'compress' ? $$('#shop-pouch [data-k^="c:b"]').pop() : it.kind === 'bless' ? $$('#shop-pouch [data-k^="c:l"]').pop() : $$('#shop-pouch [data-k^="c:p"]').pop()) || chips[chips.length - 1] : $('#shop-nyang');
  const scr = $('#scr-shop'), to = lrect(dst), g = el('div', 'buyfly'), r = t ? TALISMAN_BY_ID[t.id].rarity : 0, big = r >= 3, now = balance(it), cost = before == null ? 0 : before - now, q = 1 / spd(), at = (ms, f) => setTimeout(() => { if (!scr.hidden) f(); }, ms * q);
  g.style.cssText = `left:${to.cx - to.w / 2}px;top:${to.cy - to.h / 2}px;width:${to.w}px;height:${to.h}px`;
  if (t) g.appendChild(talismanCard(t, { size: 'm' })); else g.style.backgroundImage = `url('${it.kind === 'book' ? growArt(BOOK_BY_ID[it.id]) : art(itemInfo(it).img)}')`;
  const n = cost > 0 ? (big ? 8 : 4) : 0, A = big ? 240 : 170, B = A + (n ? 130 + n * 45 : 40), C = B + (big ? 430 : 250), D = C + (big ? 150 : 70), E = D + 95; // 다 들었다 · 다 치렀다 · 자리 위 · 멈칫 · 쾅
  const s0 = t ? 1.5 : Math.min(1.8, 56 / to.h), s1 = s0 * (big ? 1.4 : 1.2), top = big ? 2.3 : t ? 1.75 : s0 * 1.1, dx = src.cx - to.cx, dy = src.cy - to.cy, lift = Math.min(big ? 44 : 30, src.cy - 66 - to.h * s1 / 2), /* 윗줄 물건을 들어도 보유 냥을 가리지 않는다 */ hang = big ? 6 : 34; // 큰 것은 부적 줄이 화면 위쪽이라 덜 띄운다
  const f = (ms, x, y, z, a, easing = 'ease-out') => ({ transform: `translate(${x}px, ${y}px) scale(${z}) rotate(${a}deg)`, offset: ms / E, easing });
  if (big) { const dim = el('i', 'buydim'); scr.appendChild(dim); dim.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: (E + 180) * q, fill: 'both' }); setTimeout(() => dim.remove(), (E + 180) * q); }
  scr.appendChild(g); g.animate([f(0, dx, dy, s0, 0, 'cubic-bezier(.2,1.4,.4,1)'), f(A, dx, dy - lift, s1, -5), f(B, dx, dy - lift - 6, s1, 3, 'cubic-bezier(.4,0,.3,1)'), f(C, 0, hang * -1, top, -8), f(D, 0, -hang - 8, top * 1.05, 0, 'cubic-bezier(.7,0,1,.5)'), f(E, 0, 0, 1, 0)], { duration: E * q, fill: 'forwards' });
  audio.flip?.(); if (big) audio.holdDuck?.(0.4);
  if (n) {
    const purse = lrect(wallet(unit(it))), hand = { x: src.cx, y: src.cy - lift }; wallet(unit(it)).textContent = before.toLocaleString('ko-KR');
    for (let k = 0; k < n; k++) { const c = el('i', 'buycoin'), ms = (big ? 240 : 200) * q, wait = (A - 60 + k * 45) * q, ex = hand.x + (k % 3 - 1) * 13, ey = hand.y + (k % 2 ? 9 : -9); c.style.left = purse.x - 24 + 'px'; c.style.top = purse.cy - 13 + 'px'; scr.appendChild(c); const x = ex - purse.x + 11, y = ey - purse.cy; c.animate([{ opacity: 0, transform: 'none' }, { opacity: 1, offset: 0.12 }, { transform: `translate(${x * 0.55}px, ${y * 0.3 + 26}px) rotate(200deg)`, offset: 0.5 }, { opacity: 1, transform: `translate(${x}px, ${y}px) rotate(400deg)` }], { duration: ms, delay: wait, easing: 'ease-in', fill: 'both' }); setTimeout(() => { c.remove(); if (scr.hidden) return; audio.tack?.(k + (big ? 3 : 0)); vfx.burst(ex, ey, 2, 'coin', 9); }, wait + ms); }
    const no = ++purseNo; at(A - 40, () => { audio.buy(); if (no === purseNo) money(before, now,unit(it)); });
  }
  if (t) { const reduced = !!meta.settings?.lowSpec || !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); const c = el('i', 'slotcall'); c.style.cssText = `left:${to.cx - to.w / 2}px;top:${to.cy - to.h / 2}px;width:${to.w}px;height:${to.h}px`; scr.appendChild(c); if (reduced) { c.style.opacity = '0.82'; } else { c.animate([{ opacity: 0.5, transform: 'scale(.94)' }, { opacity: 1, transform: 'scale(1.08)' }], { duration: 170 * q, direction: 'alternate', iterations: Math.max(2, Math.ceil(E / 170)) }); } setTimeout(() => c.remove(), E * q); } // 빈 자리가 저를 부른다 (Dots r325 P1: 유한 반복 · 동작 줄이기 정적)
  const myGen = shopGen;
  at(B, () => audio.whoosh()); if (big) at(C, () => audio.talisman?.(6));
  setTimeout(() => {
    g.remove(); if (t) landing.delete(t.uid); if (myGen !== shopGen || scr.hidden) return;
    if (big) audio.holdDuck?.(1);
    const own = t && $(`#shop-mine [data-uid="${t.uid}"]`); if (own) { own.style.visibility = ''; own.classList.add('slam'); if (!meta.settings.lowSpec && !isReducedMotion()) { own.classList.add('brass-sweep'); own.classList.add('seal-hit'); setTimeout(() => own.classList.remove('brass-sweep', 'seal-hit'), 420); } if (isMobile) haptic([10, 30, 16]); }
    if (!t) { audio.stamp(); vfx.burst(to.cx, to.cy, 8, 'coin', 10); dst.isConnected && dst.animate([{ scale: 1 }, { scale: 1.35 }, { scale: 0.94 }, { scale: 1 }], { duration: 260 * q }); return; }
    (audio.seal || audio.stamp).call(audio); audio.slap?.(big ? 1 : 0.6); if (big) audio.gong(1); shake(big); if (r === 4) flash(true); /* 전설은 어둠이 걷히는 것으로 충분하다 */ vfx.ring?.(to.cx, to.cy, big ? 300 : 210, ['', 'red', 'red', 'gold', 'purple', 'gold'][r]); if (big) at(90, () => vfx.ring?.(to.cx, to.cy, 460, r === 4 ? 'purple' : 'gold')); vfx.talismanFire?.(to.cx, to.cy, { rarity: Math.min(r, 4), big }); vfx.burst(to.cx, to.cy + 30, big ? 20 : 14, 'soul', big ? 18 : 14);
    if (meta.settings.shake) { $('#shop-mine').animate([{ transform: 'none' }, { transform: `translateY(${big ? 10 : 6}px)`, offset: 0.25 }, { transform: 'translateY(-3px)', offset: 0.6 }, { transform: 'none' }], { duration: 260 * q }); const all = $$('#shop-mine .tali[data-uid]'), me = all.indexOf(own), h = big ? 13 : 9; all.forEach((x, k) => { if (k !== me) x.animate([{ translate: '0 0' }, { translate: `0 ${-h / Math.max(1, Math.abs(k - me) * 0.8)}px`, easing: 'ease-in' }, { translate: '0 2px' }, { translate: '0 0' }], { duration: 230 * q, delay: Math.abs(k - me) * 28 * q }); }); } // 옆 부적들이 들썩인다
    const s = el('i', 'sealhit'); s.style.left = to.cx - 38 + 'px'; s.style.top = to.cy - 62 + 'px'; scr.appendChild(s); setTimeout(() => s.remove(), 520 * q); floatNum('쾅!', to.cx - (big ? 32 : 18), to.y + 60, big ? 'thud big' : 'thud');
    if (combo?.up) at(180, () => celebrateCombo(combo, t.uid));
    if (samhap) { clearTimeout(_samhapT); _samhapT = setTimeout(() => { _samhapT = 0; celebrateSamhap(samhap); }, (combo?.up ? 1050 : 220) * q); }
    if (wt && !wt.out) at(combo?.up ? 680 : 430, () => proof(t, wt));
  }, E * q);
}
/** 연쇄 조합식(2/4/6/8장) 개방·승급 공명 연출: 파트너 부적들과 황금 빛줄기 연결 + 충격파 링 + 비차단 배너 + 전용 공명음 */
function celebrateCombo(combo, uid) {
  const scr = $('#scr-shop'); if (!scr || scr.hidden || window.__HOLD__) return;
  const q = 1 / spd(), tier = combo.n >= 6 ? 3 : combo.n >= 4 ? 2 : 1;
  audio.comboUnlock?.(tier); shake(tier >= 2); if (tier >= 2) flash();
  const mine = $$('#shop-mine .tali[data-uid]');
  const own = mine.find((n) => String(n.dataset.uid) === String(uid));
  const ownPt = own ? lrect(own) : { cx: 640, cy: 130 };
  vfx.ring?.(ownPt.cx, ownPt.cy, 250 + tier * 30, 'gold');
  vfx.ring?.(ownPt.cx, ownPt.cy, 175 + tier * 20, 'red');
  vfx.burst(ownPt.cx, ownPt.cy, 18 + tier * 4, 'coin', 16);
  const partners = mine.filter((n) => n !== own && linkOf(n.dataset.id)?.set === combo.set);
  partners.forEach((pNode, k) => {
    const pr = lrect(pNode);
    vfx.stream('soul', { x: pr.cx, y: pr.cy }, { x: ownPt.cx, y: ownPt.cy }, { delay: k * 55, dur: 280, size: 22, tint: 'gold', clear: false });
    vfx.ring?.(pr.cx, pr.cy, 145, 'gold');
    if (meta.settings.shake) pNode.animate([{ scale: 1 }, { scale: 1.24, offset: 0.45 }, { scale: 1 }], { duration: 300 * q, delay: k * 55 * q });
  });
  const tag = combo.n >= 8 ? '극연쇄 완성!' : combo.n >= 6 ? '대연쇄 개방!' : combo.n >= 4 ? '조합 증폭!' : '연쇄 조합 개방!';
  const pop = el('div', 'combo-pop frame', `<em>${tag}</em><b>「${combo.name}」 ${combo.n}장 공명</b><span>한 차례 반복 연쇄 최대 <strong>${combo.times}회</strong></span>`);
  scr.appendChild(pop);
  pop.animate([
    { opacity: 0, transform: 'translate(-50%, -18px) scale(.86)' },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1.04)', offset: 0.14 },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.82 },
    { opacity: 0, transform: 'translate(-50%, -12px) scale(.96)' }
  ], { duration: 1850 * q, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => pop.remove(), 1900 * q);
}
/** 삼합 주사 각성(같은 갈래 부적 3장 달성) 무료 주사(×1.5배) 변형 축하 연출 */
function celebrateSamhap(samhap) {
  const scr = $('#scr-shop'); if (!scr || scr.hidden || window.__HOLD__ || !samhap) return;
  const q = 1 / spd();
  audio.jackpot?.(); audio.comboUnlock?.(3); haptic([30, 30, 60]); shake(true); flash(true);
  const node = $(`#shop-mine .tali[data-uid="${samhap.uid}"]`);
  const pt = node ? lrect(node) : { cx: 640, cy: 130 };
  if (!meta.settings.lowSpec) { vfx.ring?.(pt.cx, pt.cy, 340, 'gold'); vfx.burst(pt.cx, pt.cy, 28, 'coin', 20); }
  if (!meta.settings.lowSpec && meta.settings.shake) {
    for (const sel of ['#shop-bok', '#shop-nyang']) {
      const mEl = $(sel);
      if (mEl) { mEl.classList.remove('purse-rattle'); void mEl.offsetWidth; mEl.classList.add('purse-rattle'); setTimeout(() => mEl.classList.remove('purse-rattle'), 320); }
    }
  }
  if (node && meta.settings.shake) node.animate([{ scale: 1 }, { scale: 1.32, filter: 'brightness(2)', offset: 0.4 }, { scale: 1 }], { duration: 480 * q });
  const pop = el('div', 'combo-pop samhap frame', `<em>삼합 주사 각성!</em><b>「${groupTitle(samhap.group)}」 3장 공명</b><span><strong>${samhap.name}</strong> 무료 주사(×1.5배) 변형 승급!</span>`);
  scr.appendChild(pop);
  pop.animate([
    { opacity: 0, transform: 'translate(-50%, -18px) scale(.86)' },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1.06)', offset: 0.14 },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)', offset: 0.84 },
    { opacity: 0, transform: 'translate(-50%, -12px) scale(.96)' }
  ], { duration: 2200 * q, easing: 'ease-out', fill: 'forwards' });
  setTimeout(() => pop.remove(), 2250 * q);
  tell(`삼합 각성! ${samhap.name} 부적이 주사(×1.5배)로 승급했다!`);
}
/** 붙자마자 한 번 돌려 본다: 부적이 왼쪽부터 차례로 울리고, 지난 판에 있었다면 몇 점이었는지가 새 부적에서 터진다 */
function proof(t, wt) {
  const q = 1 / spd(), all = $$('#shop-mine .tali[data-uid]'), me = all.findIndex((n) => +n.dataset.uid === t.uid || n.dataset.uid === String(t.uid)); if (me < 0 || swap != null || act != null) return;
  all.slice(0, me + 1).forEach((n, k) => { const last = k === me; n.animate([{ scale: 1 }, { scale: last ? 1.3 : 1.13 }, { scale: 1 }], { duration: (last ? 260 : 150) * q, delay: k * 80 * q }); setTimeout(() => { if ($('#scr-shop').hidden || !n.isConnected) return; audio.tack?.(k * 2); if (!last) return; const r = lrect(n); audio.plus?.(3); vfx.burst(r.cx, r.cy, 10, 'coin', 12); floatNum(`지난 판 ${fmt(wt.was)}점 → ${fmt(wt.total)}점`, r.cx, r.y + r.h + 26, 'proof'); const f = $$('.float-num.proof').at(-1), half = f.offsetWidth * 0.63 + 8; /* 글자는 제 가운데로 서고 1.25배까지 부푼다 */ f.style.left = Math.max(half, Math.min(r.cx, 650 - half)) + 'px'; }, k * 80 * q); });
}

// ───────────────────────── 고정(붙들기) & 리롤 ─────────────────────────
function doTogglePin(i) {
  if (rolling || growUp() || $('dialog[open]') || swap != null || !game?.togglePin) return;
  const hadTip = !!$('#shop-tip');
  const prevPick = touchPick;
  const r = game.togglePin(i);
  if (!r.ok) { audio.deny?.(); tell(r.reason, true); return; }
  (r.pinned ? (audio.seal || audio.ui) : audio.ui).call(audio);
  haptic(r.pinned ? 12 : 7);
  saveRun();
  renderShop();
  const pinTarget = $$('#shop-grid .item')[i]?.querySelector('.ipin');
  if (pinTarget && !meta.settings.lowSpec && !isReducedMotion()) {
    pinTarget.classList.add('pin-pop');
    setTimeout(() => pinTarget.classList.remove('pin-pop'), 220);
  }
  const node = nodeOf('i:' + i);
  if (isMobile && prevPick === i && node) {
    touchPick = i;
    node.classList.add('mob-pick');
    node.setAttribute('aria-description', node.classList.contains('poor') ? '잔액 부족 · 정보만 확인' : node.classList.contains('gift') ? '한 번 더 누르면 받기' : '한 번 더 누르면 구매');
    itemTip(node, i);
  } else if (!isMobile && node && (hadTip || $('#scr-shop').classList.contains('keys'))) {
    itemTip(node, i);
    previewRent(game.shop.items[i]);
  }
  const nm = itemInfo(game.shop.items[i])?.name || '상품';
  tell(r.pinned ? `${nm} 고정 — 리롤해도 이 자리에 남는다` : `${nm} 고정 해제`);
}
let rolling = false;
async function doReroll(fromKey = false) {
  if(rolling||growUp()||$('dialog[open]'))return;
  clearTouchPick();
  if(swap!=null)endSwap();
  closeAct();
  const cost = game.rerollCost(), shelf=game.shop, before=game.nyang, quote=rerollBudget(game);
  // DUET S2 + SUSU M5 + KEI H2: 모바일 유료 리롤 오터치 방지 (1탭 무장 → 2탭 실행, 4초 유지 · 버튼 텍스트 + 말풍선 동시 고지)
  if (isMobile && !fromKey && !QA && !window.__REPLAYING__ && cost > 0 && !quote.warn && game.nyang >= cost && performance.now() - _lastRerollAt > 2500) {
    const rb = $('#btn-reroll');
    if (rb && !rb.classList.contains('arm-roll')) {
      rb.classList.add('arm-roll');
      const rs = $('#reroll-say', rb);
      if (rs) rs.innerHTML = `한 번 더 탭 · <b>${fmt(cost)}</b>냥`;
      const hasPinned = game.shop.items.some((x) => x && x.pinned && !x.sold);
      tell(hasPinned ? '한 번 더 누르면 고정품을 남기고 리롤한다' : '남길 상품은 먼저 고정 · 한 번 더 누르면 리롤한다', false, 'reroll');
      audio.hover?.(); haptic(8);
      clearTimeout(_rerollArmT);
      _rerollArmT = setTimeout(clearRerollArm, 4000);
      return;
    }
  }
  clearRerollArm();
  if(quote.warn){
    if(!(await askShort(null,quote.after,'리롤')))return;
    if(game.shop!==shelf||rolling||game.nyang!==before||game.rerollCost()!==quote.cost)return;
  }
  const old=$$('#shop-grid .item'), baseQ=1/spd(), r=game.reroll();
  if (!r.ok) { audio.deny(); shopSay('poor', 'angry'); tell(r.reason,true,'reroll'); return; }
  _lastRerollAt = performance.now();
  _shopRerollStreak++;
  // KEI §2-2: 같은 굿당 2회차 이상 연속 리롤은 WAAPI + 대기 게이트 모두 1.6배속 동기화 가속
  const streakMul = _shopRerollStreak >= 2 ? 1.6 : 1;
  const q = baseQ / streakMul;
  const rWait = (ms) => sleep(ms / streakMul);
  haptic(14, 1);
  finishShopLesson();
  rolling = true; studyShop(); sure = -1; (audio.rerollFx || audio.whoosh).call(audio); shake(); $('#btn-reroll').animate([{ scale: 1 }, { scale: 0.86 }, { scale: 1.1 }, { scale: 1 }], { duration: 220 * q }); hideTip(); saveRun(); money(before); renderReroll(); renderRent(); renderUp(); let top = 0;
  // 헌 물건이 쏟아져 내리고, 새 물건이 엎어진 채 탁탁 깔린 뒤 하나씩 뒤집힌다. 귀한 것은 맨 뒤에 덜컹거리다 열린다
  const grid = $('#shop-grid'), items = game.shop.items.slice(), live = (k) => rolling && !grid.hidden && !$('#scr-shop').hidden && game.shop.items[k] === items[k], nodes = [];
  await Promise.all(items.map(async (it, k) => {
    const o = old[k];
    if (it.pinned) {
      // 고정된 상품은 리롤 중에도 자리를 지키며 금빛 맥박으로 강조
      const n = itemNode(it, k);
      if (o && o.parentNode === grid) o.replaceWith(n); else if (!o) grid.appendChild(n); else return;
      for (const x of $$('.iname, .ishort, .imark, .iprice', n)) squeeze(x);
      n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)', filter: 'brightness(1.3)' }, { transform: 'scale(1)' }], { duration: 240 * q, easing: 'ease-out' });
      nodes[k] = n;
      return;
    }
    await rWait(k * 32); if (o) { o.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-10px) rotate(-2deg)', opacity: 1, offset: 0.3 }, { transform: `translateY(120px) rotate(${k % 2 ? 14 : -14}deg) scale(.8)`, opacity: 0 }], { duration: 170 * q, easing: 'ease-in', fill: 'forwards' }); await rWait(150); }
    if (!live(k) || (o && o.parentNode !== grid)) return; const n = itemNode(it, k), back = el('i', 'iback'); if (o) o.replaceWith(n); else grid.appendChild(n); for (const x of $$('.iname, .ishort, .imark, .iprice', n)) squeeze(x); n.appendChild(back); n.classList.add('shut'); nodes[k] = n;
    back.animate([{ transform: 'translateY(-90px) scale(1.35) rotate(8deg)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: 'scale(.95)', offset: 0.85 }, { transform: 'none' }], { duration: 170 * q, easing: 'ease-in' }); await rWait(115); audio.slap?.(0.22);
  }));
  const rare = (k) => rarityOf(items[k]) >= 3, order = [...items.keys()].filter((k) => !items[k]?.pinned).sort((x, y) => rare(x) - rare(y) || rarityOf(items[x]) - rarityOf(items[y]) || x - y); await rWait(50);
  for (const k of order) {
    const n = nodes[k], rr = rarityOf(items[k]); top = Math.max(top, rr); if (!n?.isConnected || !live(k)) continue; const back = $('.iback', n), p = lrect(n);
    if (rare(k)) { audio.talisman?.(rr + 2); for (let j = 1; j <= 3 && n.isConnected; j++) { audio.tack?.(j * 3); back.animate([{ transform: 'none' }, { transform: `rotate(${-j * 2.5}deg) scale(${1 + j * 0.03})` }, { transform: `rotate(${j * 2.5}deg) scale(${1 + j * 0.05})` }, { transform: 'none' }], { duration: 110 * q }); await rWait(115); } if (!live(k)) continue; }
    const low = !!meta.settings.lowSpec;
    if (low) {
      back.remove(); n.classList.remove('shut');
      if (n.isConnected && !$('#scr-shop').hidden) {
        n.animate([{ opacity: 0.25, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 110 * q, easing: 'ease-out' });
        audio.flip(items[k].ed != null);
        if (items[k].pityHit) { audio.reveal?.(); haptic([10, 14, 14], 1); }
      }
      await rWait(28);
      continue;
    }
    back.animate([{ transform: 'none' }, { transform: 'perspective(600px) rotateY(88deg)' }], { duration: 70 * q, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { back.remove(); n.classList.remove('shut'); if (!n.isConnected || $('#scr-shop').hidden) return; n.animate([{ transform: 'perspective(600px) rotateY(-88deg)' }, { transform: `perspective(600px) rotateY(10deg) scale(${rr >= 3 ? 1.14 : 1.06})`, offset: 0.65 }, { transform: 'none' }], { duration: (rr >= 3 ? 260 : 180) * q, easing: 'ease-out' }); audio.flip(items[k].ed != null);
      if (rr >= 3 || items[k].ed) { vfx.ring?.(p.cx, p.cy - 30, rr >= 3 ? 260 : 160, rr === 4 ? 'purple' : 'gold'); if (rr >= 3) { audio.slap?.(0.7); shake(); vfx.burst(p.cx, p.cy - 30, 14, 'soul', 15); } }
      if (items[k].pityHit) { audio.reveal?.(); haptic([10, 14, 28], 1); n.classList.add('pity-pop'); setTimeout(() => n.classList.remove('pity-pop'), 240); vfx.ring?.(p.cx, p.cy - 30, 310, 'gold'); vfx.burst(p.cx, p.cy - 30, 18, 'coin', 16); } }, 70 * q);
    await rWait(rare(k) ? 190 : 62);
  }
  await rWait(110);
  rolling = false; if ($('#scr-shop').hidden) return; renderUp(); const omen = $('#scr-shop').dataset.omen; $('#scr-shop').dataset.omen = '0'; if (top < 3) shopSay('reroll'); setOmen(top >= 3); if (top >= 3 && omen !== String(top)) { (top === 4 ? audio.curse : audio.gong)?.call(audio, 1); flash(top === 4); }
  if (r.pityHit) { if (top < 4) shopSay('천장이 열렸다! 귀한 부적이 내려앉았구나.', 'laugh'); tell('4리롤 천장 확정! 귀한 부적이 내려앉았다.'); }
  mark(); if ($('#scr-shop').classList.contains('keys')) describe(nodeOf(cur));
}
$('#btn-reroll').addEventListener('click', () => doReroll(false));
onBigTextChanged(() => { if (!$('#scr-shop')?.hidden && game?.shop) renderShop(); });
$('#shop-next-info').addEventListener('click', (ev) => { ev.stopPropagation(); clearTouchPick(); if ($('#shop-tip')?.dataset?.for === 'rent') hideTip(); else { describe($('#shop-next-info')); if ($('#shop-tip')) $('#shop-tip').dataset.for = 'rent'; } });
$('#shop-pact')?.addEventListener('click', (ev) => { ev.stopPropagation(); clearTouchPick(); if ($('#shop-tip')?.dataset?.for === 'pact') hideTip(); else { describe($('#shop-pact')); if ($('#shop-tip')) $('#shop-tip').dataset.for = 'pact'; } });
$('#btn-shop-next').addEventListener('click', async () => {
  if (busy || growUp()) return; if (swap != null) endSwap(); closeAct(); const b = $('#btn-shop-next');
  if (shortBy() > 0 && !game.has('thread')) { audio.deny(); shopSay('poor', 'angry'); if (!(await askBroke())) return; }
  // 맷돌이 귀한 부적을 노리고 있으면 한 번 붙잡는다
  const eaten = [...preyMap().keys()].map(findT).find((t) => TALISMAN_BY_ID[t.id].rarity >= 3 || t.ed || talismanGrowth(t));
  if (eaten && b.dataset.prey !== String(eaten.uid)) { b.dataset.prey = eaten.uid; audio.deny(); shopSay('prey','angry'); tell(talismanGrowth(preyMap().get(eaten.uid))+' · 계속하려면 한 번 더 누르세요.',true); return; }
  delete b.dataset.prey; termsDone('shop'); leaveShop(); for (const d of $$('dialog[open]')) d.close(); audio.ui();
  const wantGate = !game.tutorial && !game.isFinal && game.round >= 1 && game.round < CFG.finalRound && (game.mode === 'daily' || game._fairChallenge || ((meta.stats.runs | 0) >= 1 && !QA) || params.get('w3') === '1');
  if (wantGate) { await pickGate(game); saveRun(); }
  await nextRound();
});

// ───────────────────────── 덱 손질 창 ─────────────────────────
const baseMonthSize = m => CFG.sets * CARDS.filter(c => c.month === m).length;
/** 지금(또는 손질한 뒤) 덱의 구성 */
function deckStats(ban = game.banished, ssang = game.ssangMonths) {
  const s = { total: 0, gwang: 0, yeol: 0, tti: 0, pi: 0, piv: 0, months: 12 - ban.length }; const n = CFG.sets;
  for (const c of CARDS) { if (ban.includes(c.month)) continue; s[c.type] += n; s.total += n; if (c.type === 'pi') s.piv += n * (c.piValue === 1 && ssang.includes(c.month) ? 2 : c.piValue); }
  const brush = game.cnt && TV.redbrush ? TV.redbrush.n * game.cnt('redbrush') : 0; s.gwang += brush; s.total += brush; return s;
}
const JOKBO_MONTHS = [['고도리', [2, 4, 8]], ['홍단', [1, 2, 3]], ['청단', [6, 9, 10]], ['초단', [4, 5, 7]]];
const LEAN = { fullmoon: [8], raincoat: [12], boar: [7], chrysanwine: [9], redleaf: [9, 10], indigo: [6, 9, 10], birdcage: [2, 4, 8], mourning: [4, 5, 7] };
const priceMark=(kind,price)=>`<i class="ic ${bok({kind})?'ic-pouch':'ic-coin'}"></i><b>${fmt(price)}${unit({kind})}</b>`;
export function pickMonth(op, price) {
  if (op !== 'compress' && op !== 'inscribe' && op !== 'bless') op = /축복/.test(op) ? 'bless' : /각인|쌍피/.test(op) ? 'inscribe' : 'compress';
  if (typeof price !== 'number') price = game.shop?.items.find((x) => x.kind === op)?.price ?? 0;
  return new Promise((res) => {
    const d = $('#dlg-month'), g = $('#month-grid'), side = $('#month-side'), press = op === 'compress', bless = op === 'bless'; let sel = 0, done = false;
    const off = (m) => game.banished.includes(m) || (bless ? (game.blessedMonths || []).includes(m) : !press && (game.ssangMonths.includes(m) || !CARDS.some((c) => c.month === m && c.type === 'pi' && c.piValue === 1)));
    const why = (m) => (game.banished.includes(m) ? '봉인됨' : bless && (game.blessedMonths || []).includes(m) ? '축복됨' : game.ssangMonths.includes(m) ? '각인됨' : '홑피 없음');
    $('#month-title').textContent = press ? '귀신 덱 압축' : bless ? '달 축복' : '쌍피 각인'; $('#month-price').innerHTML = priceMark(op,price);
    $('#month-desc').textContent = press ? `도전이 끝날 때까지 나와 백귀가 함께 쓰는 덱에서 한 달의 기본패 ${baseMonthSize(1)}장을 뺀다.` : bless ? '월 하나를 골라라. 그 달 패를 짝지어 먹을 때마다 신령의 복으로 피 +2장을 추가로 얻는다.' : '월 하나를 골라라. 그 월의 홑피가 전부 두 장짜리 쌍피가 된다.';
    const row = (name, a, b, unit = '장') => `<li><span>${name}</span><b>${a}${unit}</b><i>▶</i><b class="${a === b ? '' : 'chg'}">${b}${unit}</b></li>`;
    const draw = (m) => {
      const A = deckStats(), B = press ? deckStats([...game.banished, m]) : deckStats(game.banished, [...game.ssangMonths, m]);
      const lost = press ? JOKBO_MONTHS.filter(([, ms]) => ms.includes(m) && !ms.some((x) => game.banished.includes(x))).map(([n]) => n) : []; const hurt = press ? held().filter((t) => (LEAN[t.id] || []).includes(m)).map((t) => TALISMAN_BY_ID[t.id].name) : [];
      side.innerHTML = `<h3>${m}월 ${MONTH_NAMES[m]}</h3><div class="mcards">${CARDS.filter((c) => c.month === m).map((c) => `<i style="background-image:url('${art(c.img)}')" class="${press ? 'die' : bless ? 'up' : c.type === 'pi' && c.piValue === 1 ? 'up' : 'dim'}"></i>`).join('')}</div><ul>`
        + (press ? row('일반패', fmt(A.total), fmt(B.total)) + row('남은 월', A.months, B.months, '개') + row('광', A.gwang, B.gwang) + row('열끗', A.yeol, B.yeol) + row('띠', A.tti, B.tti) + row('피', A.pi, B.pi)
          : bless ? row('축복 달', (game.blessedMonths || []).length, (game.blessedMonths || []).length + 1, '개') + row(`${m}월 획득 보너스`, '없음', '피 +2장', '') + row('일반패', fmt(A.total), fmt(A.total))
          : row('덱의 피 몫', A.piv, B.piv) + row(`${m}월 피 한 장`, 1, 2) + row('일반패', fmt(A.total), fmt(B.total)))
        + `</ul><div class="mwarn">${lost.length ? `<b class="r">${lost.join('·')}</b>을(를) 더는 만들 수 없다.`.replace(/(.)<\/b>을\(를\)/, (x, c) => `${c}</b>${(c.charCodeAt(0) - 0xac00) % 28 ? '을' : '를'}`) : press ? '막히는 족보가 없다.' : bless ? `${m}월 패를 먹을 때마다 덱을 줄이지 않고 피가 2장씩 추가로 쌓인다.` : '피가 두 배로 쌓여 피박을 피하고 밑천이 는다.'}${hurt.length ? `<br>붙인 부적 <b class="r">${hurt.join(', ')}</b>의 힘이 준다.` : ''}</div>`;
      const b = el('button', 'btn btn-red', press ? `${m}월을 봉인한다` : bless ? `${m}월에 축복을 내린다` : `${m}월에 각인한다`); b.addEventListener('click', () => { done = true; (audio.seal || audio.stamp).call(audio); haptic([18, 40, 22], 1); b.classList.add('month-seal'); d.close(); res(m); }); side.appendChild(b);
      for (const n of g.children) { const on = +n.dataset.m === m; n.classList.toggle('on', on); n.setAttribute('aria-pressed', String(on)); }
    };
    g.innerHTML = '';
    for (let m = 1; m <= 12; m++) {
      const b = el('button', 'mbtn', `<div class="pic" style="background-image:url('${art(CARDS[(m - 1) * 4].img)}')"></div><b>${m}월</b> ${MONTH_NAMES[m]}${off(m) ? `<em>${why(m)}</em>` : ''}`); b.dataset.m = m; b.disabled = off(m);
      b.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch' && !sel && !b.disabled) draw(m); }); b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { sel = m; draw(m); } }); b.addEventListener('click', () => { audio.ui(); sel = m; draw(m); if (b.matches(':focus-visible')) $('.btn', side).focus(); }); g.appendChild(b);
    }
    d.addEventListener('close', () => { if (!done) res(null); }, { once: true });
    draw([...g.children].map((n) => +n.dataset.m).find((m) => !off(m)) || 1); d.showModal(); $('.on', g)?.focus({ focusVisible: false });
  });
}
function askBurn(price) {
  return new Promise((res) => {
    const d = $('#dlg-burn'), n = game.specials.filter((x) => x === 'sp_curse').length, cap = CFG.pouch || 4; let ok = false; $('#burn-price').innerHTML = priceMark('burn',price);
    $('#burn-body').innerHTML = `<div class="burn-pics">${`<i style="background-image:url('${art(SPECIAL_BY_ID.sp_curse.img, 'assets/cards/back.png')}')"></i>`.repeat(n)}</div><p>저주패 <b class="r">${n}장</b>을 불태운다. 다음 판부터 손패를 막지 않는다.<br>요괴패 주머니 <b>${game.specials.length}/${cap}</b> ▶ <b class="g">${game.specials.length - n}/${cap}</b></p>`;
    const oldGame=game,shelf=game.shop;
    $('#btn-burn-ok').onclick=()=>{ok=true;audio.boom?.();haptic(18,1);d.close();};
    d.onkeydown=ev=>{if(ev.repeat&&ev.key==='Enter')ev.preventDefault();};
    confirmDialog(d,()=>res(ok&&oldGame===game&&shelf===game.shop&&!$('#scr-shop').hidden));
    $('.dlg-row [data-close]',d).focus({focusVisible:$('#scr-shop').classList.contains('keys')});
  });
}
