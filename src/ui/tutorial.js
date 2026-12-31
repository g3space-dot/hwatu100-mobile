// 첫 판 길잡이 — 어둠에 구멍을 내어 지금 볼 곳, 누를 곳만 밝힌다. 글은 한 번에 한 줄
import { trialNumber } from '../trials.js?v=r343';
import * as V from '../battle/view.js?v=r343';
import { $, $$, el, QA, params, mount, meta, saveMeta, audio, haptic, isReducedMotion, game, busy, lrect, fmt, art } from '../core.js?v=r343';
import { firstSet } from '../lesson-sets.js?v=r343';
import { firstPoints, pointText } from '../firstReceipt.js?v=r343';
import { readPairs } from '../captureReview.js?v=r343';
import { FACE, josa } from '../granny.js?v=r343';
import { onPlay } from '../battle/events.js?v=r343';
import { gEls } from '../battle/view.js?v=r343';
import { publicTable } from '../battle/compare.js?v=r343';
import { CFG, botPickCard } from '../engine.js?v=r343';
import { BONUS_BY_ID, isSplitBonus } from '../data/bonus.js?v=r343';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r343';
import { MONTH_NAMES, cardDef } from '../data/cards.js?v=r343';

mount('#tut', `
  <div class="tut-dark"></div><div class="tut-rings"></div>
  <div id="tut-capture" class="frame" hidden></div>
  <div class="tut-box frame"><img class="say-face" src="assets/granny/g1.png" alt=""><div id="tut-text"></div><div class="tut-btns"><button class="btn btn-gold" id="btn-tut-ok">알았다<kbd>엔터</kbd></button><button class="btn btn-iron" id="btn-tut-help" hidden>놀이법<kbd>H</kbd></button><button id="btn-tut-off">길잡이 끄기</button></div></div>
`);

const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟'];
const inBattle = () => !$('#scr-battle').hidden && !!game && !!game.pan;
const playing = () => inBattle() && !busy && game.pan.phase === 'play' && !$('dialog[open]') && !$('#scr-battle').classList.contains('choosing-pair');
// 실제로 챙긴 두 장만 다음 설명에 쓴다. 뻑, 다른 패 선택, 다음 판은 제외한다.
let taughtPair = null;
function visiblePair() {
  if (!pair || pair.kind !== 'match' || pair.targets.length !== 1) return null;
  const p = game.pan;
  const card = p.hand.find(c => c.uid === pair.uid);
  const target = p.floor.find(c => c.uid === pair.targets[0]);
  if (!card?.month || !target || card.faceless || card.wild || card.bonus ||
      target.hidden || target.faceless || target.month !== card.month) return null;
  return { pan:p, card, target };
}
/** 여러 짝이면 단순한 한 쌍을 먼저 가르친다. 어디까지나 권장 표시다. */
function firstPair() {
  if (!playing()) return null;
  if (cur?.key==='match' && pair && game.pan.hand.some(c => c.uid===pair.uid)) return pair;
  const table=publicTable(game), best=botPickCard(table), hand=table.pan.hand;
  let fallback = null;
  for (const c of best ? [best, ...hand.filter(h => h.uid !== best.uid)] : hand) {
    const pv=table.preview(c.uid,{odds:false});
    if (!pv?.targets?.length) continue;
    const choice={uid:c.uid,targets:pv.targets,kind:pv.kind};
    if (pv.kind==='match' && !pv.ttadakChance &&
        table.pan.floor.some(f => f.uid===pv.targets[0] && !f.hidden && f.month===c.month)) return choice;
    fallback ||= choice;
  }
  if (fallback) return fallback;
  // 짝이 전혀 없을 때에도 같은 달을 찾는 이유와 다음 동작을 함께 가르친다.
  const loose=table.pan.hand.filter(h=>h.month&&!h.faceless&&!h.bonus&&!h.curse&&!h.wild&&table.preview(h.uid,{odds:false})?.kind==='none');
  const looseCard=loose.find(h=>h.type==='pi'&&h.piValue===1)||loose[0];
  return looseCard?{uid:looseCard.uid,targets:[],loose:true}:null;
}
/** 처음 난 점수의 까닭과, 날 때까지 남은 점수. 피가 먼저고, 없으면 가장 큰 족보 */
function scoreWhy() {
  const sc = game && game.pan ? game.score() : null; if (!sc || !(sc.base > 0) || !((sc.own ?? sc.base) > 0)) return null;
  const own=sc.own??sc.base,left=Math.max(0,game.askNeed()-own),block=game.askBlock();
  const rest=left?'. '+(game.pan.go?'다시 고르려면 ':'이제 ')+'<b>'+left+'점</b> 남았다':block?'. 칠성방울 때문에 <b>강탈 '+block.left+'번</b> 더 해야 한다':game.canStop()?'. 이제 <b>날 수 있다</b>':'. 아직 <b>'+game.needGo()+'고</b>를 채워야 멈춘다';
  const l = sc.lines.filter((x) => !x.relic && x.pts > 0).sort((a, b) => b.pts - a.pts)[0]; if (l && l.zone !== 'pi') return { text: `<b>${l.label} ${l.pts}점</b>이다${rest}`, at: l.zone ? '#cap-' + l.zone : '#score-plate' };
  if (sc.hasPiPts && !(meta.tutSeen || {}).steal) return { text: `쌍피는 둘로 친다. 피 <b>10장</b>부터 한 장에 <b>1점</b>이다${rest}`, at: '#cap-pi' }; return null;
}
/** 할머니가 이번 판에 빌려준 보너스패 */
const lentCard = () => (game?.pan?.hand || []).find((c) => c.lent && c.bonus) || null;
/** 바닥에 같은 달 3장(쓰리패·뻑)이 쌓여 있고 손에 같은 달이 있을 때 */
function threeStackSpot() {
  if (!playing()) return null;
  const p = game.pan, byM = {};
  for (const f of p.floor) if (f.month && !f.hidden && !f.faceless) (byM[f.month] ||= []).push(f);
  for (const c of p.hand) {
    if (!c.month || c.faceless || c.wild || c.bonus || c.curse || game.tied?.(c.uid)) continue;
    const fl = byM[c.month];
    if (fl && fl.length >= 3) return { uid: c.uid, month: c.month, targets: fl.map((x) => x.uid) };
  }
  return null;
}
/** 손에 보너스패(할머니 대여패 외 도깨비 쌍피/황금 피/내 보너스패 등)가 있을 때 */
function bonusCardSpot() {
  if (!playing()) return null;
  const c = (game.pan.hand || []).find((x) => x.bonus && !x.lent && !x.faceless && !game.tied?.(x.uid));
  return c ? { uid: c.uid, name: c.name || BONUS_BY_ID[c.id]?.name || '보너스패' } : null;
}
/** 손에 같은 달 3장 + 바닥에 짝이 있어 폭탄이 가능할 때 */
function bombTutSpot() {
  if (!playing()) return null;
  const p = game.pan, byM = {};
  for (const c of p.hand) if (c.month && !c.faceless && !c.wild && !c.bonus && !c.curse && !game.tied?.(c.uid)) (byM[c.month] ||= []).push(c);
  for (const [mStr, list] of Object.entries(byM)) {
    if (list.length < 3) continue;
    const m = +mStr, fl = p.floor.filter((f) => f.month === m && !f.hidden && !f.faceless);
    if (fl.length >= 1) return { month: m, uids: list.map((x) => x.uid), uid: list[0].uid, targets: fl.map((x) => x.uid) };
  }
  return null;
}
/** 손패에 '깨기' 배지가 뜬 패 */
function breakCardEl() {
  return playing() ? ($('#hand .card .brk')?.closest('.card') || null) : null;
}
let spot3 = null, spotBonus = null, spotBomb = null;
// 자릿세가 위태로우면 입장 내역부터, 아니면 이번 승리 부적의 실제 진열 칸부터 짚는다.
function shopFocus() {
  if (rentState() !== 'ok') return null;
  const prize = $('#shop-grid .item.just-won:not(.exchange):not(.short)');
  if (prize) return prize;
  const items = $$('#shop-grid .item:not(.sold):not(.poor):not(.short)');
  return items.find(n=>n.classList.contains('gift')) || items.find(n=>n.dataset.trialTotal) || items[0] || null;
}
function shopLesson(){
  const state=rentState(), node=shopFocus();
  if(state==='help')return '자릿세가 모자라는구나. <b>이번 한 번은 내가 대 주마.</b>';
  if(state==='short')return '<b>자릿세</b>가 모자라구나. 들어가기 전에 남은 냥과 부적을 살펴라.';
  if(game.victoryPool?.length && !game.winsFromPlay?.length && !game.shop?.items.some(it=>it.kind==='talisman'||it.kind==='relic'))
    return '판을 이기면 <b>부적 한 종류를 영구 소장</b>해.<br>굿당에 나오면 복전으로 사서 쓰렴.';
  if(!node)return '살 만한 게 없구나. <b>자릿세</b>를 남겨 다음 판으로 가라.';
  const it=game.shop?.items[Number(node.dataset.k?.split(':')[1])];
  const card=it&&['talisman','relic'].includes(it.kind)&&TALISMAN_BY_ID[it.id];
  if(game.bok==null)return '거둔 냥으로 <b>부적</b>을 사라. 자릿세는 남겨 두고.';
  const pig=game._piggy();
  if(node.classList.contains('just-won') && node.classList.contains('poor')){
    const a=game.pan?.result?.bokAward;
    const earn=a?'판마다 기본 '+a.base+'복전'+(a.bonus?' · 승리 시 +'+a.bonus+'복전':''):'남은 복전은 다음 판에 이월';
    return '<b>'+card.name+'</b>은 소장했어. 장착까지 <b>'+fmt(it.price-game.bok)+'복전 부족</b>.<br>'+earn;
  }
  if(!card||!game.usesBok(it)||node.classList.contains('exchange'))return pig?'물건을 받으면 복돼지 <b>+'+fmt(pig)+'냥</b>은 못 받아.<br>자릿세는 남겨 두어라.':'부적·비법·단지는 <b>복전</b>, 요괴패·덱 손질은 <b>냥</b>이다. 자릿세는 남겨 두어라.';
  const cost=it.free?'선물 · <b>'+fmt(game.bok)+'복전 그대로</b>':'<b>'+fmt(it.price)+'복전</b> · 사고 나면 '+fmt(game.bok-it.price)+'복전';
  const a=node.dataset;
  const why=pig?'받으면 복돼지 <b>+'+fmt(pig)+'냥</b>은 못 받아.'
    : a.trialTotal?'지난 패에 붙였다면 <b>'+fmt(+a.trialWas)+'점 → '+fmt(+a.trialTotal)+'점</b>.'
    : '다른 부적과 함께 쓸 수 있어. <b>냥</b>은 자릿세로 남겨 둬.';
  return '<b>'+card.name+'</b> · '+cost+'<br>'+why;
}
/** 지금 냥으로 다음 자릿세를 못 내는가. 처음 한 번은 할머니가 대 준다 */
const rentState=()=>{const a=game.leavePreview();return a.help?'help':a.short?'short':'ok';};
/** 부적 단지나 합굿이 굿당을 덮고 있는가. 그 위에 길잡이를 띄우지 않는다 */
const growing = () => ['#jar', '#fuse'].some((q) => { const n = $(q); return !!n && !n.hidden; });
/** 다음 차례에 먼저 날 수 있는 백귀의 칸. 많아도 셋까지만 짚는다 */
const reds = () => gEls.filter((c) => c && c.classList.contains('d2')).slice(0, 3);
/** 이번 판에 피를 뺏었는가 */
const robbed = () => game.pan.stolenPi > 0;
let pair = null, shopR = 0;
function showCapturedPair(key) {
  const box=$('#tut-capture');
  box.hidden=true;
  box.replaceChildren();
  if(key!=='gostop'||!game.canStop())return;
  const pan=game.pan, last=pan.trace?.turns?.at(-1);
  if(!last||last.turn!==pan.turn||last.go)return;
  const pairs=readPairs(last), pick=pairs.find(x=>x.charged)||pairs[0];
  if(!pick||pick.parts.reduce((n,x)=>n+x.cards.length,0)>6)return;
  const wrap=last.kind==='split'&&isSplitBonus(last.id)&&cardDef(last.id);
  if(wrap){
    const from=el('span','tc-group tc-origin'),img=el('img');
    img.src=art(wrap.img);img.alt=wrap.name;img.draggable=false;
    from.append(img,el('small','','보자기'));box.append(from,el('span','tc-plus','→'));
  }
  for(const part of pick.parts){
    if(part!==pick.parts[0])box.append(el('span','tc-plus','+'));
    const group=el('span','tc-group');
    for(const c of part.cards){
      const img=el('img');img.src=art(c.img);img.alt=c.name;img.draggable=false;group.append(img);
    }
    group.append(el('small','',part.label+' '+part.cards.length+'장'));
    box.append(group);
  }
  const copy=el('span','tc-copy');
  copy.append(el('b','',pick.title+' · '+pick.why));
  if(pick.reason)copy.append(el('span','tc-why',pick.reason));
  copy.append(el('span','',pick.payoff));
  box.append(copy);
}
function openingScore(){
  const points=firstPoints(game.score(),game.pan);
  const words=pointText(points);
  const detail=words.length<=34?words:points.terms[0].label+' '+points.terms[0].pts+'점 외';
  const result=points.terms.length===1?'':' = 족보 '+fmt(points.own)+'점';
  const pi=points.stolen&&!(meta.tutSeen||{}).steal
    ? '<span data-lesson="steal">강탈한 <b>'+fmt(points.stolen)+'장</b>'+(points.piX>1?' ×'+points.piX:'')+' 포함 · 피는 <b>10장째부터 1점씩</b></span><br>':'';
  return pi+'<b>'+detail+result+'</b>';
}
/** when: 지금 보여도 되는가 · at: 밝힐 곳 · act: 누를 곳이 곧 답이라 확인 단추가 없다 */
/** 창이 다 올라와 멎었는가. 움직이는 동안 재면 금테가 어긋난다. 늘 도는 움직임은 치지 않는다 */
const still3 = (q) => { const n = $(q); return !!n && !n.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect?.getComputedTiming().endTime < 5000); };
function showFirstPair(){
  const p=game.pan,c=p.hand.find(x=>x.uid===pair.uid);
  const other=pair.targets.length===1?p.floor.find(f=>f.uid===pair.targets[0]&&!f.hidden):null;
  const kind=x=>x.bird?'새':x.piValue===2?'쌍피':({pi:'피',yeol:'열끗',tti:'띠',gwang:'광'}[x.type]||'패');
  if(pair.loose)return '<b>같은 달</b>이 짝이다. 지금은 짝이 없구나.<br>빛나는 패를 내면 덱에서 한 장 뒤집는다.';
  const doubles=c?.id&&[...p.hand,...p.floor].some(x=>x.uid!==c.uid&&!x.hidden&&!x.faceless&&x.id===c.id);
  if(!c?.month||c.faceless||c.bonus||c.wild)return '<b>같은 달</b>이 짝이다. 손에서 빛나는 패를 누르렴.';
  if (pair.kind==='bomb') return '손에 같은 달이 석 장이구나. <b>'+c.month+'월 폭탄</b>이란다.<br>아래에서 빛나는 패를 누르고 폭탄을 고를 수 있어.';
  if (!doubles && visiblePair()) return '같은 달이 짝이야. <b>'+c.month+'월 '+josa(kind(c),'을')+'</b> 눌러 봐.';
  const next=other&&other.month===c.month?'바닥의 <b>'+other.month+'월 '+josa(kind(other),'과')+'</b> 같은 달이라 짝이란다.':'같은 달이 짝이란다.';
  return '손에서 <b>'+c.month+'월 '+josa(kind(c),'을')+'</b> 누르렴.<br>'+next+(doubles?' 여러 벌이라 같은 그림도 또 나온다.':'');
}
function showSet(plan,receipt,progress){
  const {key,cards,count,need,name,pts}=plan;
  const missing=cards.filter(c=>!c.got), either=missing.length>need-count;
  const months=missing.map(c=>c.def.month+'월').join(either?' 또는 ':'·');
  const picture=cards.map(({id,def,got})=>{
    const label=got?'획득':either?'후보':'필요';
    return '<span class="catch-card '+(got?'taken':'wanted')+'" data-card="'+id+'">'+
      '<img src="'+art(def.img)+'" width="50" height="75" alt="'+def.name+'">'+
      '<span>'+def.month+'월 '+label+'</span></span>';
  }).join('');
  const find=key==='godori'?'새':'띠';
  return '<span class="catch-set"><span class="catch-copy">'+(receipt||'')+progress+
    '<strong>'+name+' '+count+'/'+need+' · 완성 시 '+pts+'점</strong>'+
    '<span>'+months+' '+find+(either?' 중 하나를':'를')+' 모으렴.</span></span>'+
    '<span class="catch-pics">'+picture+'</span></span>';
}
function firstCatch(){
  const p=game.pan, sc=game.score(), cap=p.cap, pts=sc.own;
  const need=game.askNeed(), left=Math.max(0,need-pts);
  const got=taughtPair?.pan===p && [taughtPair.card,taughtPair.target].every(c=>cap[c.type]?.some(x=>x.uid===c.uid));
  const receipt=got ? '<b>'+taughtPair.card.month+'월 짝</b>을 챙겼구나. ' : '';
  const progress='<b>족보 '+pts+'/'+need+'점</b>'+(left?' · '+left+'점 더':'');
  if(pts){
    const best=sc.lines.filter(x=>!x.relic&&x.pts>0).sort((a,b)=>b.pts-a.pts)[0];
    return receipt+progress+'<br>'+(best?'<b>'+josa(best.label,'으로')+' '+best.pts+'점</b>을 얻었다. ':'')+'배수는 판 점수에만 붙는다.';
  }
  const plan=firstSet(game,sc);
  if(plan)return showSet(plan,got?'<b>'+taughtPair.card.month+'월 짝 획득</b> · ':'',left?'족보 '+left+'점 더':progress);
  if(sc.pi>0&&sc.pi<10&&(!cap.gwang.length||game.cnt('darkmoon'))){
    const dots=Array.from({length:10},(_,i)=>i<sc.pi?'<i class="full"></i>':'<i></i>').join('');
    return receipt+progress+'<br><b>피 '+sc.pi+'/10장</b> · '+(10-sc.pi)+'장 더 모으면 1점'+
      '<span class="catch-pi" aria-hidden="true">'+dots+'</span>';
  }
  let goal='';
  if(cap.gwang.length&&!game.cnt('darkmoon')){
    goal='광을 <b>'+cap.gwang.length+'장</b> 모았구나. 세 장부터 점수가 난다.';
  }
  else if(cap.tti.length)goal='띠를 <b>'+cap.tti.length+'장</b> 모았구나. 같은 단의 다른 달도 노려라.';
  else if(cap.yeol.length&&!game.cnt('shears'))goal='열끗을 <b>'+cap.yeol.length+'장</b> 모았구나. 다른 열끗도 모으렴.';
  else goal='먹은 패는 여기에 모인다.';
  return receipt+progress+'<br>'+goal;
}
const STEPS = {
  match: { act: true, when: () => playing() && !!(pair = firstPair()), text: showFirstPair, at: () => { V.focusCard?.(pair.uid); return [`#hand .card[data-uid="${pair.uid}"]`, ...pair.targets.map((u) => `#floor .card[data-uid="${u}"]`)]; }, shun: [{ x: 300, y: 508, w: 680, h: 70 }] }, // 권하는 패를 들어 올려 테두리에 옆 패가 끼지 않게 한다
  threeStack: { act: true, sit: true, when: () => !!(spot3 = threeStackSpot()), text: () => `바닥에 <b>${spot3.month}월 석 장(쓰리패·뻑)</b>이 쌓였구나!<br>손의 <b>${spot3.month}월</b>을 눌러 <b>쓰기(내기)</b>하면 <b>네 장을 한꺼번에 먹고</b> 백귀 피까지 뺏는 대박 수다!`, at: () => { V.focusCard?.(spot3.uid); return [`#hand .card[data-uid="${spot3.uid}"]`, ...spot3.targets.map((u) => `#floor .card[data-uid="${u}"]`)]; }, shun: [{ x: 300, y: 508, w: 680, h: 70 }] },
  bonusCard: { act: true, sit: true, when: () => !!(spotBonus = bonusCardSpot()), text: () => `이건 <b>보너스패(${spotBonus.name})</b>란다!<br>짝 없이 바로 눌러 <b>쓰기(내기)</b>하면 <b>피가 쌓이고, 새 패를 받아 한 장 더</b> 낼 수 있다!`, at: () => { V.focusCard?.(spotBonus.uid); return [`#hand .card[data-uid="${spotBonus.uid}"]`]; }, shun: [{ x: 300, y: 508, w: 680, h: 70 }] },
  bombTut: { act: true, sit: true, when: () => !!(spotBomb = bombTutSpot()), text: () => `손에 같은 달 <b>${spotBomb.month}월 석 장</b>과 바닥 짝이 모였구나! 이게 <b>폭탄</b>이다.<br>한꺼번에 터뜨리면 <b>피 강탈 + 배수 2배</b>! 빛나는 패를 눌러 폭탄을 써 보거라!`, at: () => { V.focusCard?.(spotBomb.uid); return [...spotBomb.uids.map((u) => `#hand .card[data-uid="${u}"]`), ...spotBomb.targets.map((u) => `#floor .card[data-uid="${u}"]`)]; }, shun: [{ x: 300, y: 508, w: 680, h: 70 }] },
  breakTut: { sit: true, when: () => !!breakCardEl(), text: () => `패 위의 <b>‘깨기’</b>는 백귀가 모으는 족보 패를 네가 먼저 먹어 <b>상대 족보를 부수고 ${CFG.rivalStun}차례 쉬게 하는 수</b>다.<br>손패를 눌러 <b>쓰기(내기)</b>하면 바로 견제할 수 있단다.`, at: () => [breakCardEl(), $('#threat:not(.empty) .rv:not(.off)')].filter(Boolean), shun: [{ x: 300, y: 508, w: 680, h: 70 }] },
  lent: { act: true, when: () => playing() && !!lentCard() && (!isSplitBonus(lentCard().id)||game.bojagiTargets().length>0) && (!!(meta.tutSeen || {}).caps || game.pan.turn > 1), text: () => (isSplitBonus(lentCard()?.id) ? '<b>처음이니까</b> 할머니가 챙겨준 <b>초보자 대여패</b>란다! 손에 익으면 더 이상 못 챙겨준다.<br>먼저 <b>할머니의 보자기</b>를 누르고 바닥패를 고르면 <b>폭탄</b>이 된단다.' : '<b>처음이니까</b> 빌려준 <b>초보자 대여패</b>다(익숙해지면 제공 중단). 누르면 힘을 쓰고 <b>한 장 더</b> 낸다.'), at: () => { const c = lentCard(); V.focusCard?.(c.uid); return [`#hand .card[data-uid="${c.uid}"]`]; }, shun: [{ x: 300, y: 508, w: 680, h: 70 }] },
  caps: { when: playing, text: firstCatch, at: () => ['#cap-gwang', '#cap-yeol', '#cap-tti', '#cap-pi'], join: true, shun:['#hint-tip'] },
  score: { when: () => playing() && !!scoreWhy(), text: () => scoreWhy().text, at: () => [scoreWhy().at, '#score-plate'] },
  steal: { when: () => playing() && robbed(), text: () => '뺏은 피도 <b>네 점수</b>다! 쌍피는 둘로 센다.<br>피 <b>10장에 1점</b>, 그 뒤로 한 장마다 1점이다.', // 뺏는 연출이 다 끝나고 내 차례가 온 다음에 말한다
    at: () => ['#cap-pi', '#score-plate'] },
  rivals: {
    light:'rivals',when:()=>playing()&&!!$('#threat:not(.empty) img'),
    text:()=>{
      const lead=$('#threat .rv:not(.off)'), foe=lead&&game.ghosts[Number(lead.dataset.i)];
      if(!foe)return '백귀 얼굴 옆에 <b>몇 점 더 모으면 나는지</b> 보인단다.';
      const left=Math.max(0,game.ghostNeed(foe)-foe.score);
      return '<b>'+String(foe.i+1)+'번 백귀</b>는 '+(left?'<b>'+left+'점</b>만 더 모으면 날 수 있어.':'이미 날 점수를 모았구나.')+
        '<br>판세를 열면 먼저 먹어 막을 패를 볼 수 있다.';
    },
    at:()=>[$('#threat .rv:not(.off)')||$('#threat'),'#btn-tactics'],shun:['#hand']
  },
  kill: { light: 'kill', when: playing, text: '몇 점에 멈추면 <b>백귀가 파산</b>하는지 여기 적힌다', at: () => ['#round-plate .rp-kill'] },
  gostop: { when: () => inBattle() && !busy && !$('#ov-gostop').hidden, text: () => {
    if(!game.canStop()) return '염라전은 <b>'+game.needGo()+'고</b> 뒤에 족보 점수가 다시 오르면 멈출 수 있어.<br>시켜서 부른 고는 <b>독박에서 빠진다.</b>';
    const cash=game.stopPreview(), budget=game.stopBudget(cash);
    const bonus=budget.piggy?'안 사면 복돼지 <b>+'+fmt(budget.piggy)+'냥</b>. ':'';
    const stop='<b>스톱</b>하면 지금 <b>'+trialNumber(cash.sum)+'냥</b>을 받는다.';
    if(budget.help)return stop+'<br>'+(budget.piggy?'안 사면 복돼지 <b>+'+fmt(budget.piggy)+'냥</b>. ':'')+'자릿세 부족분 <b>'+fmt(budget.help)+'냥</b>은 내가 한 번 대 주마.';
    if(budget.short)return stop+'<br>'+bonus+(budget.lottery?'귀신 복권 당첨 전 기준 ':'')+'자릿세가 <b class="bad">'+fmt(-budget.left)+'냥</b> 부족해.';
    if(budget.piggy&&budget.wallet<budget.rent)return stop+'<br>굿당에서 안 사면 복돼지 <b>+'+fmt(budget.piggy)+'냥</b>으로 자릿세를 낼 수 있어.';
    const ask=fmt(game.askNeed())+'점부터 선택';
    if(game.practice?.back&&!game.practice.lost)
      return '<span class="first-call">'+ask+' · <b>스톱</b>은 지금 수금 · <b>고</b>는 수금을 미루고 계속<br>'+openingScore()+'</span>';
    const risk='<b>고</b> 뒤 백귀가 먼저 나면 <b class="bad">독박</b> 위험';
    return '<span class="first-call">'+openingScore()+'<br>'+ask+' · <b>스톱 +'+trialNumber(cash.sum)+'냥</b> · '+risk+'</span>';
  }, ready: () => still3('.gostop-wrap'), at: () => ['#btn-go', '#btn-stop', '#gostop-risk', ...reds()], shun: ['.scroll-banner', '#gs-granny', '#gostop-rent'] },
  shop: { when: () => !$('#scr-shop').hidden && !$('dialog[open]') && !growing(), text:shopLesson,
    at: () => [shopFocus(), '#shop-next-info', ...(game.bok != null ? ['#shop-funds', $('#shop-nyang')?.parentElement] : [])].filter(Boolean) },
  help: { when: () => !$('#scr-shop').hidden && !!game && game.round > shopR && !$('dialog[open]') && !growing(), /* 부적을 가르친 굿당에서는 말풍선을 하나 더 띄우지 않고 다음 굿당에서 말한다 */ text: () => (game.trialBoss ? '저승 ' + game.stake + '단계(<b>' + game.trialBoss.name + '</b>): <b>10판 기한</b> 안에 스톱 누적 <b>' + fmt(game.finalGoal.target) + '냥</b>을 모으거나 한 판에 모두 파산시키면 즉시 제패한다.' : game.hunt ? '백귀 <b>아흔아홉</b>은 다음 판에 돌아온다. <b>수금</b>을 쌓으면 중간 보스가, 더 쌓으면 <b>염라</b>가 나온다' : `<b>${NUM[CFG.finalRound] || CFG.finalRound}째 판</b>까지 백귀를 다 쓰러뜨리면 이긴다`), at: () => [], help: true },
};
// ── 연계의 까닭 ── 방금 실제로 이어진 고리 하나를 골라 왜 이어졌는지 말한다. 글은 그 순간의 패 이름으로 짓는다
let lesson = null; // { key, text, pan }
const CHAIN_PAGE = '연계의 원리';
for (const [k, at] of Object.entries({ chainGranny: '#hand', chainRefill: '#hand', chainBonus: '#hand', chainFlip: '#deck', chainMark: '#hand', chainTali: '#hand' })) STEPS[k] = { when: () => playing() && lesson?.key === k && lesson.pan === game.pan, text: () => lesson.text, at: () => [at], page: CHAIN_PAGE };
const cardName = (c) => (c?.month ? `${c.month}월 ${MONTH_NAMES[c.month]}` : c?.name || BONUS_BY_ID[c?.id]?.name || '패');
const isLent = (c) => !!(c && (c.lent || BONUS_BY_ID[c.id]?.lent));
/** 부른 것이 무엇을 시켰는가 */
const did = (e) => (e.kind === 'auto' ? '손패가 <b>저절로</b> 나갔다' : e.kind === 'flip' ? '덱을 <b>한 장 더</b> 뒤집었다' : e.steal ? '백귀의 <b>피</b>를 뜯었다' : e.draws?.length ? '패를 <b>새로</b> 받았다' : '힘이 <b>이어졌다</b>');
/** 고리마다 가르칠 것. 배울 것이 없으면 null */
const TEACH = {
  chainGranny: (e) => { const c = isLent(e.card) ? e.card : e.by?.src === 'bonus' && isLent(e.by) ? e.by : null; return c && `방금 것은 연계가 아니라 <b>${BONUS_BY_ID[c.id]?.name || '할머니 패'}</b>의 힘이다.<br>내가 빌려준 패가 한 일이니, 네 <b>연계</b>와는 따로 보아라`; },
  chainRefill: (e) => e.kind === 'auto' && e.by?.src === 'reserve'
    ? `방금 받은 패로 <b>${cardDef(e.by.id).month}월 폭탄</b>이 완성됐다.<br>세 장은 아끼고 <b>${cardName(e.card)}</b>부터 냈다.`
    : (e.kind === 'auto' && e.by?.src === 'card' && e.card?.month ? `왜 또 나갔나? 패를 내고 <b>새로 받은 ${cardName(e.card)}</b>, 바닥에도 <b>${e.card.month}월</b>이 있었다.<br>같은 달이면 <b>저절로</b> 나간다. 나간 만큼 또 받으니 다음도 이어질 수 있다` : null),
  chainBonus: (e) => (e.kind === 'bonus' && !e.by && e.from === 'hand' ? `<b>${cardName(e.card)}</b>, 보너스패를 냈다.<br>${e.draws?.length ? '한 장을 <b>새로 받고</b> ' : ''}차례는 그대로 <b>네 것</b>이다. 한 장 더 내라`
    : e.by?.src === 'bonus' ? `보너스패 <b>${BONUS_BY_ID[e.by.id]?.name || ''}</b>의 힘으로 ${did(e)}.<br>그 패가 또 다른 패를 부르면 <b>연계</b>가 길어진다`
    : e.kind === 'bonus' && (e.from === 'deck' || e.from === 'pile') ? `${e.from === 'deck' ? '덱을 뒤집다' : '새로 받다가'} 보너스패 <b>${cardName(e.card)}</b>가 나왔다.<br>보너스패는 <b>나오자마자</b> 힘을 쓴다${e.draws?.length ? '. 그래서 한 장을 더 받았다' : ''}` : null),
  chainFlip: (e) => (e.kind === 'flip' && e.by?.src === 'card' && e.n > 1 && e.takes?.length && e.card?.month ? `패가 나가면 덱도 <b>한 장</b> 뒤집힌다.<br>뒤집힌 <b>${cardName(e.card)}</b>, 바닥에도 <b>${e.card.month}월</b>이 있어 짝을 먹고 이어졌다` : null),
  chainMark: (e) => (e.by?.src === 'mark' ? `연계가 <b>${e.by.n || e.n}번</b>에 닿아 상이 터졌다. ${did(e)}.<br>길게 이을수록 상이 커진다` : null),
  chainTali: (e) => (e.by?.src === 'talisman' ? `부적 <b>${TALISMAN_BY_ID[e.by.id]?.name || ''}</b>의 힘으로 ${did(e)}.<br>붙여 둔 부적은 조건이 맞을 때마다 연계를 돕는다` : null),
};
/** 예전 번호로 부르는 곳을 위한 이름표 */
const ALIAS = { 1: 'match', 1.5: 'caps', 2: 'steal', 3: 'gostop', 4: 'shop' };
export const TUT = STEPS;
const OFF = QA && !params.has('tut');

export let tutStep = 0;
/** 판을 시작하거나 이어할 때 부른다. 이미 다 배운 사람에게는 다시 나오지 않는다 */
/** 첫 런의 첫 두 라운드에는 당장 쓰지 않는 글(머리줄의 덱·순위, 남는 자판 안내)을 접어 둔다. 길잡이를 끈 사람에게는 처음부터 다 보인다 */
function calmBoard() { const on = !OFF && !!game && !meta.stats.runs && !game.loop && !(meta.tutSeen || {}).off, c = $('#scr-battle').classList; c.toggle('night1', on && game.round <= 1); c.toggle('night2', on && game.round <= 2); }
export function setTutStep() { taughtPair=null; calmBoard(); tutStep = meta.tutorialDone ? 99 : 0; tutQ.length = 0; close(); }
export const tutSeen = new Set();
export const tutOn = () => !OFF && !meta.tutorialDone;
export const tutQ = [];
let cur = null, tick = 0, shape = '';
/** 쓰리패·보너스카드·폭탄·깨기 등 처음 마주치는 핵심 상황은 초기 5단계 이후라도 1회 강제 안내한다(길잡이 끄기 전까지) */
export function checkSituationalTut() {
  const seen = (meta.tutSeen = meta.tutSeen || {});
  if (OFF || seen.off || !playing() || cur) return;
  if (tutOn() && !seen.match) return;
  for (const key of ['threeStack', 'bonusCard', 'bombTut', 'breakTut']) {
    if (seen[key] || tutQ.includes(key)) continue;
    if (STEPS[key].when()) {
      tutQ.unshift(key);
      nextTut();
      if (!tick) tick = setInterval(watch, 110);
      return;
    }
  }
}
export function maybeTut(step) {
  calmBoard();
  const key = ALIAS[step] || step; const seen = (meta.tutSeen = meta.tutSeen || {});
  if (!STEPS[key] || seen[key] || seen.off || tutQ.includes(key) || (cur && cur.key === key)) return;
  if (!STEPS[key].sit && !tutOn()) return;
  if (['score', 'rivals', 'kill'].includes(key) && tutQ.includes('steal') && playing() && robbed()) return; // 한 차례에 하나만
  tutQ.push(key); if (key === 'match' && lentCard() && !seen.lent) tutQ.push('lent'); nextTut(); if (!tick) tick = setInterval(watch, 110);
}
/** 내 차례가 끝날 때 그 차례의 이벤트를 받는다. 처음 보는 연계를 한 차례에 하나만, 종류마다 한 번 말한다. 첫 판 길잡이를 마친 뒤에도 가르치고, 길잡이를 끈 사람에게는 말하지 않는다 */
export function teachChain(evs) {
  const seen = (meta.tutSeen = meta.tutSeen || {}); if (OFF || seen.off || !Array.isArray(evs) || !game?.pan) return;
  for (let i = tutQ.length - 1; i >= 0; i--) if (TEACH[tutQ[i]]) tutQ.splice(i, 1); // 못 보여 준 지난 차례의 말은 버린다
  const links = evs.filter((e) => e?.t === 'link'); if (!links.length || (cur && TEACH[cur.key])) return;
  for (const key of Object.keys(TEACH)) {
    if (seen[key]) continue; let text = null; for (const e of links) if ((text = TEACH[key](e))) break; if (!text) continue;
    lesson = { key, text, pan: game.pan }; tutQ.push(key); if (!tick) tick = setInterval(watch, 110); return; // 연출이 끝나고 손이 돌아오면 watch 가 띄운다
  }
}
/** 연출 한가운데서 가르친다. 말풍선을 닫을 때까지 기다리게 한다 */
export function tutNow(key) {
  if (key === 'steal') { maybeTut(key); return Promise.resolve(); } // 손을 멈추지 않는다. 내 차례가 오면 뜬다
  if (!tutOn() || (meta.tutSeen || {})[key] || !STEPS[key].when()) return Promise.resolve(); meta.tutSeen = meta.tutSeen || {}; close(); const k = tutQ.indexOf(key); if (k >= 0) tutQ.splice(k, 1);
  open(key, STEPS[key]); if (!tick) tick = setInterval(watch, 110); return new Promise((r) => { onClose = r; });
}
/** 볼 수 있게 된 것부터 하나 꺼낸다 */
export function nextTut() { if (cur || ((!$('#toast').hidden || !$('#banner').hidden) && inBattle() && $('#ov-gostop').hidden)) return; /* 알림과 현판을 다 읽은 다음에 말한다 */ const L = tutQ.indexOf('lent'); if (L >= 0 && playing() && !lentCard()) tutQ.splice(L, 1); /* 이미 낸 패는 가르치지 않는다 */ const i = tutQ.findIndex((k) => STEPS[k].when() && (!STEPS[k].ready || STEPS[k].ready())); if (i < 0) return; const key = tutQ.splice(i, 1)[0]; open(key, STEPS[key]); }
function open(key, st) {
  if (key==='match') taughtPair=visiblePair();
  // 선택 안내가 강탈을 실제로 설명했을 때만 대기 중인 강탈 안내를 합친다.
  const callText=key==='gostop'?st.text():null;
  if(callText?.includes('data-lesson="steal"')){
    const k=tutQ.indexOf('steal');
    if(k>=0)tutQ.splice(k,1);
    tutSeen.add('steal');meta.tutSeen.steal=1;
  }
  if (st.light) { V.lightSide?.(st.light); } // 숨겨 둔 칸을 켠 다음에 자리를 잰다
  if (key === 'shop') shopR = game.round; cur = { key, st, t: performance.now() }; shape = ''; meta.tutSeen[key] = 1; tutSeen.add(key); if (['match', 'caps', 'steal', 'gostop', 'shop'].every((k) => meta.tutSeen[k])) { if (!meta.tutorialDone && !meta.tutSeen.help) tutQ.push('help'); meta.tutorialDone = true; } saveMeta();
  $('#btn-tut-help').hidden = !st.help && !st.page; $('#btn-tut-off').hidden = !!st.help;
  showCapturedPair(key);
  $('#tut-text').innerHTML = callText ?? (typeof st.text === 'function' ? st.text() : st.text); $('#btn-tut-ok').hidden = !!st.act; $('#tut .say-face').src = FACE.calm; $('#tut').classList.toggle('tut-force', !!st.act); $('#tut').hidden = false; place();
  if (!meta.settings.lowSpec && !isReducedMotion()) {
    $$('.catch-set .catch-card').forEach((card, idx) => card.style.setProperty('--ci', String(idx)));
  }
  const b = $('.tut-box'); b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); audio.reveal ? audio.reveal() : audio.ui(); haptic(8);
}
let onClose = null; function close() { cur = null; $('#tut').classList.remove('tut-force'); $('#tut').hidden = true; const f = onClose; onClose = null; if (f) f(); }
function watch() {
  if (cur) { if (cur.st.when()) place(); else close(); }
  if (!cur && playing()) checkSituationalTut();
  if (!cur && !tutQ.length) { clearInterval(tick); tick = 0; return; } nextTut();
}
// 패의 테두리에서 맞은편 테두리까지만 잇는다. 글과 패 그림 위는 비워 둔다.
function markPair(box,rs) {
  const [a,b]=rs;
  if (!a || cur.key!=='match') return [];
  const label = (hole,cls,text) => {
    const mark=el('span',cls);
    mark.textContent=text;
    hole.appendChild(mark);
  };
  const link=visiblePair();
  label(box.firstElementChild,'tut-play',link?link.card.month+'월 내기':'손패 누르기');
  if (!link || !b || rs.length!==2) return [];
  label(box.lastElementChild,'tut-mate',link.card.month+'월 짝');
  const dx=b.x+b.w/2-a.x-a.w/2, dy=b.y+b.h/2-a.y-a.h/2;
  const length=Math.hypot(dx,dy);
  if (length<1) return [];
  const x=dx/length,y=dy/length;
  const edge=r=>Math.min((r.w/2+6)/Math.abs(x),(r.h/2+6)/Math.abs(y));
  const start=edge(a), gap=length-start-edge(b);
  if (gap<9) return [];
  const sx=a.x+a.w/2+x*start,sy=a.y+a.h/2+y*start;
  const thread=el('i','tut-thread');
  thread.style.cssText=`left:${sx}px;top:${sy}px;width:${gap}px;transform:rotate(${Math.atan2(y,x)}rad)`;
  box.prepend(thread);
  return Array.from({length:7},(_,i)=>({x:sx+x*gap*i/6-6,y:sy+y*gap*i/6-6,w:12,h:12}));
}
/** 겹치는 구멍 사각형들을 병합해 path(evenodd) 교차 상쇄(검은 섬·옆 패 밝힘)를 원천 차단한다 */
function mergeRects(list) {
  const out = list.map((r) => ({ ...r }));
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i], b = out[j];
        if (a.x <= b.x + b.w && a.x + a.w >= b.x && a.y <= b.y + b.h && a.y + a.h >= b.y) {
          const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
          out[i] = { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
          out.splice(j, 1);
          changed = true;
          break;
        }
      }
      if (changed) break;
    }
  }
  return out;
}
/** 밝힐 곳마다 구멍을 내고, 그 어디도 가리지 않는 자리에 말풍선을 놓는다 */
function place() {
  let rs = cur.st.at().map((q) => (typeof q === 'string' ? $(q) : q)).filter((n) => n && n.offsetWidth).map((n) => { const r = lrect(n); const up = n.classList.contains('rec') ? 20 : 0; /* 추천 딱지까지 밝힌다 */ return { x: r.x - 5, y: r.y - 5 - up, w: r.w + 10, h: r.h + 10 + up }; });
  if (cur.st.join && rs.length > 1) { const x = Math.min(...rs.map((r) => r.x)), y = Math.min(...rs.map((r) => r.y)); rs = [{ x, y, w: Math.max(...rs.map((r) => r.x + r.w)) - x, h: Math.max(...rs.map((r) => r.y + r.h)) - y }]; }
  else if (rs.length > 1) rs = mergeRects(rs);
  const tip = $('#hint-tip'), tr = (cur.st.act || cur.key==='caps') && inBattle() && tip && !tip.hidden && tip.offsetWidth ? lrect(tip) : null, lit = mergeRects(tr ? [...rs, { x: tr.x - 3, y: tr.y - 3, w: tr.w + 6, h: tr.h + 6 }] : rs); /* 패의 설명 글도 밝힌다. 금테는 두르지 않는다 */
  const detail=cur.key==='gostop'&&!!$('#ov-gostop.first-choice #gostop-risk.open');
  const now = (detail?'detail':'')+JSON.stringify(lit.map((r) => [r.x, r.y, r.w, r.h].map(Math.round))); if (now === shape) return; shape = now;
  $('.tut-dark').style.clipPath = `path(evenodd, "M0 0H1280V720H0Z ${lit.map((r) => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`).join(' ')}")`;
  const box = $('.tut-rings'); box.classList.toggle('call-rings',cur.key==='gostop');
  box.innerHTML = ''; for (const r of rs) { const h = el('div', 'tut-hole'); h.style.cssText = `left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px`; box.appendChild(h); }
  const b = $('.tut-box'), w = b.offsetWidth, h = b.offsetHeight; if (!rs.length) { b.style.left = '640px'; b.style.top = '300px'; return; }
  const pictures=$('#tut-capture');
  pictures.hidden=detail||!pictures.childElementCount;
  // 첫 선택의 두 상세 탭은 높이가 다르다. 위험 칸을 가리지 않고 탭을 바꿔도 같은 자리에 머문다.
  if(detail) {
    const room=lrect($('#gostop-title')).y-h;
    if(room>=20) { b.style.left='640px'; b.style.top=Math.min(32,room-10)+'px'; return; }
  }
  const cx = Math.max(w / 2 + 10, Math.min(1270 - w / 2, rs[0].x + rs[0].w / 2)); const no = rs.concat((cur.st.shun || []).map((q) => (typeof q === 'string' ? $(q) && lrect($(q)) : q)).filter(Boolean)); const hit = (x, y) => no.reduce((a, r) => a + Math.max(0, Math.min(x + w / 2, r.x + r.w) - Math.max(x - w / 2, r.x)) * Math.max(0, Math.min(y + h, r.y + r.h) - Math.max(y, r.y)), 0);
  no.push(...markPair(box,rs));
  if(cur.key==='gostop')for(const r of rs)no.push({x:r.x-8,y:r.y-8,w:r.w+16,h:r.h+16});
  let best = null; for (const x of [cx, ...[640, 360, 920].map((v) => Math.max(w / 2 + 10, Math.min(1270 - w / 2, v)))]) for (let y = 50; y <= 712 - h; y += 12) { const near = Math.min(Math.abs(y + h + 14 - rs[0].y), Math.abs(y - 14 - rs[0].y - rs[0].h)); const v = hit(x, y) * 10 + near + Math.abs(x - cx) * 0.4; if (!best || v < best.v) best = { v, x, y }; }
  b.style.left = best.x + 'px'; b.style.top = best.y + 'px';
  if(best.y<142)pictures.hidden=true;
}
function skip() { audio.ui(); haptic(7); close(); nextTut(); }
$('#btn-tut-ok').addEventListener('click', skip);
// 거래가 끝나면 진열대가 바뀌기 전에 이전 상품과 지갑에 대한 안내를 닫는다.
export function finishShopLesson(){
  if(cur?.key==='shop')close();
}
// 고나 스톱을 누르는 순간 그 말풍선을 닫는다. 살피는 박자(watch)를 기다리면 느린 PC 에서는 누른 뒤에도 남는다
window.addEventListener('click', (ev) => { if (cur && cur.key === 'gostop' && ev.target.closest?.('#btn-go, #btn-stop:not(:disabled)')) close(); }, true);
function help() { const page = cur?.st.page || 0; audio.ui(); haptic(7); close(); import('./meta.js?v=r343').then((m) => m.openHelp && m.openHelp(page)); }
$('#btn-tut-help').addEventListener('click', help);
$('#btn-tut-off').addEventListener('click', () => { audio.ui(); haptic(7); meta.tutorialDone = true; (meta.tutSeen ||= {}).off = 1; tutStep = 99; tutQ.length = 0; saveMeta(); close(); calmBoard(); });
// 비춘 구멍의 모서리(기운 패의 그림 밖)를 눌러도 그 패가 나간다. 전투 화면이 먼저 받게 한 박자 늦춘다. 그쪽이 냈으면 busy 라 여기서는 아무것도 하지 않는다
/** 지금 눌러 보라고 강제 포커싱 중인 패(목록) */
const targetUids = () => {
  if (!cur || !cur.st.act) return [];
  if (cur.key === 'lent') { const c = lentCard(); return c ? [c.uid] : []; }
  if (cur.key === 'threeStack') return spot3 ? [spot3.uid] : [];
  if (cur.key === 'bonusCard') return spotBonus ? [spotBonus.uid] : [];
  if (cur.key === 'bombTut') return spotBomb ? spotBomb.uids : [];
  return pair ? [pair.uid] : [];
};
const target = () => targetUids()[0] ?? null;
export function tutForceAllow(uid) {
  if (!cur || !cur.st.act || $('#tut').hidden) return true;
  const allow = targetUids();
  return !allow.length || allow.includes(+uid);
}
export function pulseTutHole() {
  for (const h of $$('#tut .tut-hole')) h.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
}
const inHole = (ev) => {
  if (!cur || !cur.st.act) return null;
  const uids = targetUids();
  for (const u of uids) {
    const cardEl = $(`#hand .card[data-uid="${u}"]`);
    const r = cardEl && cardEl.getBoundingClientRect();
    if (r && ev.clientX >= r.left - 8 && ev.clientX <= r.right + 8 && ev.clientY >= r.top - 8 && ev.clientY <= r.bottom + 8) return u;
  }
  const h = $('.tut-hole'), r = h && h.getBoundingClientRect();
  return (r && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) ? target() : null;
};
let holeUid = null, holeWasLit = false;
let holePid = null;
window.addEventListener('pointerdown', (ev) => {
  if (holePid != null && ev.pointerId !== holePid) return;
  const u = (ev.isTrusted && ev.button === 0 && !ev.target.closest?.('button')) ? inHole(ev) : null;
  holeUid = u;
  holePid = u != null ? ev.pointerId : null;
  holeWasLit = holeUid != null && !!$(`#hand .card[data-uid="${holeUid}"]`)?.classList.contains('lit');
}, true);
window.addEventListener('pointercancel', (ev) => {
  if (ev.pointerId === holePid) { holeUid = null; holeWasLit = false; holePid = null; }
}, true);
window.addEventListener('pointerup', (ev) => {
  if (holePid != null && ev.pointerId !== holePid) return;
  const hitU = holeUid != null ? inHole(ev) : null, wasLit = holeWasLit, c = cur; holeUid = null; holeWasLit = false; holePid = null; if (hitU == null) return;
  // 모바일 2탭 미리보기·바닥패 둘 중 고르기(choosing-pair)와 충돌하지 않게 이미 선택창이 열렸으면 끼어들지 않는다
  setTimeout(() => {
    if (cur !== c || !cur || !playing() || !tutForceAllow(hitU)) return;
    if (document.documentElement.classList.contains('is-mobile') && !wasLit) return;
    close(); onPlay(hitU);
  }, 30);
}, true);
// 길잡이가 떠 있는 동안에는 엔터·스페이스·이에스시가 길잡이의 것이다
window.addEventListener('keydown', (ev) => {
  if (!cur || $('#tut').hidden || ev.repeat) return; if ((cur.st.help || cur.st.page) && ev.code === 'KeyH') { ev.preventDefault(); ev.stopImmediatePropagation(); help(); return; } const ok = ev.code === 'Enter' || ev.code === 'NumpadEnter' || ev.code === 'Space'; if (!ok && ev.code !== 'Escape') return;
  if (ok && ['btn-tut-off', 'btn-tut-help'].includes(document.activeElement && document.activeElement.id)) return; ev.preventDefault(); ev.stopImmediatePropagation();
  if (cur.st.act && ok) { const u = target(); close(); if (u != null) onPlay(u); } else skip();
}, true);
