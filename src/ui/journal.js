import { groupTitle } from '../data/relics.js?v=r349';
import { $, $$, el, game, meta, audio, art, fmt, mount, saveRun, toast, show, scale, isMobile, haptic, isReducedMotion, wireScrollEnd } from '../core.js?v=r349';
import { entryLines, matchesEntry } from '../stopReview.js?v=r349';
import { goComparison } from '../goReview.js?v=r349';
import { stealLine, piReceipt, piTrail } from '../stealReview.js?v=r349';
import { readPairs } from '../captureReview.js?v=r349';
import { arrivalLine } from '../seatReview.js?v=r349';
import { fullOpening } from '../openingOdds.js?v=r349';
import { choiceMoney } from '../trials.js?v=r349';
import { tryTactics, trialPlaces, trialScorer } from '../trial.js?v=r349';
import { openCredits } from './credits.js?v=r349';
import { TALISMAN_BY_ID, TV, EDITIONS } from '../data/relics.js?v=r349';
import { SINMUL_BY_ID } from '../data/growth.js?v=r349';
import { cardDef } from '../data/cards.js?v=r349';
import { BONUS_BY_ID } from '../data/bonus.js?v=r349';
import { GHOSTS, BOSSES } from '../data/ghosts.js?v=r349';
import { millFood } from '../talismans.js?v=r349';
import { hideTalismanTip, positionGuide } from './talisman.js?v=r349';

import { nameOf } from '../people.js?v=r349';
import { linkWords } from '../link-words.js?v=r349';
const T={...TALISMAN_BY_ID,...SINMUL_BY_ID};
const clean=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const n=x=>Number.isFinite(x)?x:0;
const money=x=>fmt(n(x))+'냥';
const exactMoney=x=>n(x).toLocaleString('ko-KR')+'냥';
const delta=x=>(x>0?'+':x<0?'−':'')+exactMoney(Math.abs(x));
const card=id=>typeof id==='string'&&/^[a-z0-9_]+$/.test(id)?cardDef(id):null;
const pic=(d,alt='')=>d?.img?'<img src="'+clean(art(d.img))+'" alt="'+clean(alt)+'" draggable="false">':'';
const label=(r)=>r.type==='lotto'?'광팔이':r.type==='stop'?(r.go?r.go+'고 스톱':'스톱'):r.type==='ghostStop'?(r.charge?'백귀 고박':r.dokbak?'독박':'백귀 스톱'):r.why==='gobak'?'고박':'나가리';
const sheet=(key,value,cls='')=>'<div class="jr-row '+cls+'"><span>'+clean(key)+'</span><b>'+clean(value)+'</b></div>';
const kinds={ppuk:'뻑',bomb:'폭탄',split:'분열 폭탄',jjok:'쪽',ttadak:'따닥',ppukEat:'뻑 먹기',sseul:'판쓸',match:'짝 맞춤',bonus:'보너스',none:'패 내기',sweep:'뭉친 달'};
mount('#dialogs', `<dialog class="dlg frame" id="dlg-journal" aria-labelledby="jr-title">
<header><h2 id="jr-title">승부첩</h2><span id="jr-night"></span><nav><button data-jr="log">판별 복기</button><button data-jr="deals" hidden>보너스 첫손</button><button data-jr="mix">부적 맞춰 보기</button></nav><button class="x" data-jr="close" aria-label="승부첩 닫기">✕</button></header>
<div id="jr-main"></div></dialog>`);
const dlg=$('#dlg-journal'), main=$('#jr-main');
let pages=[],pick=0,mode='log',lab=null;
function size(){
  if (!dlg.open)return;
  const ae=document.activeElement;
  if (isMobile && ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName))return;
  const vv=window.visualViewport, vw=vv?vv.width:innerWidth, vh=vv?vv.height:innerHeight;
  const cs=getComputedStyle(document.documentElement);
  const safeW=Math.max(240,vw-(parseFloat(cs.getPropertyValue('--sal'))||0)-(parseFloat(cs.getPropertyValue('--sar'))||0));
  const safeH=Math.max(180,vh-(parseFloat(cs.getPropertyValue('--sat'))||0)-(parseFloat(cs.getPropertyValue('--sab'))||0));
  dlg.style.setProperty('--dlg-scale',Math.min(1.22,safeW*.95/dlg.offsetWidth,safeH*.94/dlg.offsetHeight));
}
window.addEventListener('resize',size);
window.visualViewport?.addEventListener('resize',size);

function playedPairs(t,pairs,receipt){
  return pairs.map(x=>{
    const faces=x.parts.map(p=>'<span>'+p.cards.slice(0,3).map(c=>pic(c,c.name)).join('')+
      (p.cards.length>3?'+'+(p.cards.length-3):'')+'</span>').join('<u>+</u>');
    return '<span class="jr-match"><span class="jr-pics">'+faces+'</span><span>'+x.title+'<br>'+x.formula+
      (x.reason?'<br>'+x.reason:'')+(x.charged?'<br>'+x.payoff:'')+'</span>'+
      (receipt&&x.charged?'<em class="jr-earned">'+receipt+'</em>':'')+'</span>';
  }).join('');
}
function lastPi(r){
  const run=piTrail(r);
  if(!run)return '';
  const value=x=>x.toLocaleString('ko-KR');
  const delta=x=>x<0?'−'+value(-x):'+'+value(x);
  const lines=run.changes.map(({index,same,by,to})=>{
    const t=index===null?null:r.turns[index];
    const step=!t?'정산까지':same?'같은 수 마무리':t.turn+'수 · '+(t.go?t.go+'고':card(t.id)?.name||kinds[t.kind]||'패 처리');
    return '<span>'+clean(step)+'<b>'+delta(by)+'장 → '+value(to)+'장</b></span>';
  });
  return '<li class="jr-pi-path"><details><summary>마지막 강탈 뒤 피 '+value(run.from)+'장 → 최종 '+value(run.to)+'장</summary>'+
    '<em>각 수가 끝날 때의 피 변동</em>'+lines.join('')+'</details></li>';
}
function renderTurn(t) {
  const c=card(t.id), label=t.go?t.go+'고':kinds[t.kind]||'패 내기';
  const more=[...new Set((t.effects||[]).map(k=>kinds[k]).filter(k=>k&&k!==label&&!(k==='폭탄'&&t.kind==='split')))];
  const haul=stealLine(t).replace(/(?:총 피|피|강탈|부적) \+?\d[\d,]*[장점]/g,'<span>$&</span>');
  const pairs=readPairs(t);
  const receipt=haul&&pairs.filter(x=>x.charged).length===1?piReceipt(t.haul):'';
  const tags=[...more,t.steals&&!haul?'피 +'+fmt(t.steals):'',t.chain?t.chain+'연쇄':'',t.other?clean(t.other.name)+'도 고':''].filter(Boolean);
  const b=t.stopEntry;
  const skipped=t.go&&t.declined?'<strong class="jr-declined">스톱했다면 '+n(t.declined).toLocaleString('ko-KR')+'냥 수금'+
    (matchesEntry(b,t.go,t.declined)?'<small>바로 출발'+(b.lottery?' (귀신 복권 제외)':'')+' · '+entryLines(b).join('<br>')+'</small>':'')+'</strong>':'';
  if(t.sweep) {
    const a=t.sweep.at?.[0];
    tags.unshift('판쓸 '+n(t.sweep.count)+'회로 피 '+n(t.sweep.pi)+'장'+(a?' · 바닥 '+n(a[0])+'장, 손 '+n(a[1])+'장':'')+(t.sweep.seen?' · 현판 표시':' · 현판 미확인'));
  } else if(t.table) tags.push('바닥 '+n(t.table[0])+'장 · 손 '+n(t.table[1])+'장'+(t.table[0]===0 && t.table[1]===0?' · 마지막 패로 판쓸 제외':''));
  return '<li'+(t.go?' data-jr-call="'+n(t.go)+'"':'')+'><small>'+n(t.turn)+'수</small><i>'+pic(c)+'</i><span><b>'+clean(c?.name||'')+' '+clean(label)+'</b>'+
    playedPairs(t,pairs,receipt)+
    (tags.length?'<em>'+tags.join(' · ')+'</em>':'')+
    (haul&&!receipt?'<em class="jr-haul">'+haul+'</em>':'')+skipped+'</span><aside>'+(t.causes||[]).slice(0,4).map(id=>pic(card(id))).join('')+'</aside></li>';
}
function replay(){
  const r=pages[pick], root=$('#jr-detail');
  if(!Array.isArray(r.flow)||!r.flow.length)return;
  const rows=r.flow.map(([step,action,id,from,how,src,byId,byN,flag,pi,stolen])=>{
    const c=card(id);
    const why=linkWords({action,card:c,from,how,by:src?{src,id:byId}:null,takes:flag&1?[1]:[],draws:flag&2?[1]:[],steal:{total:flag&4}});
    const result=why.action||(how==='bomb'?'폭탄을 냈다':action==='play'?'직접 낸 패로 연계 시작':'연계 시작');
    const d=byN&&byN<step?n(byN)+'번째 · ':'';
    const change=pi?(pi>0?'+':'')+fmt(pi)+'피':'';
    const source=stolen?'강탈 '+fmt(stolen)+'장'+(pi>stolen?' · 그 밖에 '+fmt(pi-stolen)+'장':''):'';
    return '<li><b>'+n(step)+'</b><div><small>'+d+'</small>'+clean(why.source)+'</div><i>→</i>'+pic(c)+'<div><strong>'+clean(c?.name)+'</strong>'+clean(result)+(source?'<small class="jr-stolen">'+source+'</small>':'')+'</div><em>'+change+'</em></li>';
  }).join('');
  root.innerHTML='<section class="jr-receipt"><header><button data-jr="return-log">◀ 판 요약</button><h3>연계가 이어진 이유</h3><strong>'+n(r.hand)+'번째 판</strong></header>'+
    '<p>같은 차례에 이어진 효과를 순서대로 적었다. 한 수에서 폭탄과 뻑 먹기가 함께 터질 수도 있다.</p>'+
    '<div class="jr-sums">까닭　→　일어난 일　·　오른쪽은 먹은 피와 강탈한 피를 합친 변화량</div><ol class="jr-flow" tabindex="0">'+rows+'</ol></section>';
  $('[data-jr="return-log"]',root)?.focus({preventScroll:true});
}
const points=x=>n(x).toLocaleString('ko-KR',{maximumFractionDigits:2});
const formula=(r,display=fmt)=>display(n(r.base))+'점 × '+display(n(r.mult))+'배'+(r.final?' + '+display(n(r.final))+'점':'')+(r.capped?' (상한)':'');
function story(r){
  if(r.type==='lotto')return r.soldN?'내 광 '+n(r.soldN)+'장을 팔고 광값 '+money(r.fee)+'을 받았다.':'이전 광팔이 정산 기록이다.';
  if(r.type==='ghostStop'){
    if(r.charge)return clean(r.charge.name||'다른 백귀')+'의 마지막 고. 내 몫까지 '+money(r.chargePaid)+'을 냈다.';
    return (r.dokbak?'마지막 고를 부른 내 독박. ':r.pibak?'피박을 썼다. ':'')+clean(r.foe?.name||'백귀')+'의 '+fmt(r.enemyScore)+'점 스톱.'+(r.rivalN&&!r.dokbak?' 다른 백귀들도 판돈을 냈다.':'');
  }
  if(r.type==='stop'){
    if(r.risk){const delta=r.amount-r.risk;return '마지막 고를 부르기 전 '+money(r.risk)+'에서 '+(delta===0?'수금은 그대로였다.':money(Math.abs(delta))+(delta>0?' 더 벌었다.':' 줄었다.'));}
    return r.bust?'이번 판에 백귀 '+fmt(r.bust)+'명을 파산시켰다.':'피와 족보를 모아 먼저 스톱했다.';
  }
  return r.why==='gobak'?'고를 외친 뒤 점수를 더 올리지 못했다.':'이번 판에는 아무도 수금하지 못했다.';
}
// 실제로 전액을 낸 두 자리만 예로 쓴다. 다른 박이나 도끼, 판 보전이 섞인 행은 비교하지 않는다.
function paidPair(rows){
  const ordinary=new Map();
  for(const a of rows)if(a[3]===0 && a[2]===0 && Number.isSafeInteger(a[1]) && a[1]>0 && !ordinary.has(a[1]))ordinary.set(a[1],a);
  for(const b of rows)if(b[3]===1 && b[2]===0 && Number.isSafeInteger(b[1]) && ordinary.has(b[1]/2))return [ordinary.get(b[1]/2),b];
  return null;
}
function receipt(previous){
  const r=pages[pick],pays=r?.receipts;
  if(!Array.isArray(pays)||!pays.length)return;
  const rate=n(r.rate),per=rate<1?100:1;
  const money=x=>n(x).toLocaleString('ko-KR',{maximumFractionDigits:6})+'냥';
  const reason=bits=>['피박 ×2','광박','고박','도끼'].filter((_,k)=>bits&(1<<k)).join(' · ')||'기본';
  const bins=new Map();
  for(const row of pays)if(Array.isArray(row)){
    const v=n(row[1])+n(row[2]);bins.set(v,(bins.get(v)||0)+1);
  }
  const groups=[...bins].sort((a,b)=>b[1]-a[1]);
  const rolls=groups.slice(0,3).map(([v,k])=>money(v)+' × '+k+'명').join('　+　');
  const sorted=pays.filter(Array.isArray).slice().sort((a,b)=>n(b[1])+n(b[2])-n(a[1])-n(a[2])||a[0]-b[0]);
  const direct=rate>0&&Number.isSafeInteger(n(r.score)*rate)&&r.score>0;
  const totalOfGroups=groups.reduce((sum,[v,k])=>sum+v*k,0);
  const whole=groups.length<=3&&!r.debt&&Number.isSafeInteger(totalOfGroups)&&totalOfGroups===r.amount;
  const equationTotal=whole&&rolls.length<50?' = '+money(r.amount):'';
  const pair=paidPair(sorted);
  const equation=pair&&rate>0&&n(r.score)*rate===pair[0][1]?points(r.score)+'점 × '+money(rate)+' = ':'';
  const comparison=pair?equation+'기본 '+money(pair[0][1])+' → 피박 ×2 = '+money(pair[1][1]):'';
  const root=$('#jr-detail');
  const seat=(i,id,k)=>Number.isInteger(id)&&id>0&&id<=101?
    `<button data-payer="${id}" data-row="${k}" tabindex="${k?-1:0}" title="이 백귀의 기억을 본다">${n(i)}번 ${clean(nameOf(id))} ›</button>`:n(i)+'번';
  root.innerHTML=`<section class="jr-receipt">
    <header><button data-jr="back">◀ 판 요약</button><h3>${n(r.hand)}번째 판 · 수금 ${sorted.length}명</h3><strong>${money(r.amount)}</strong></header>
    <p>${direct?'판 점수 '+points(r.score)+'점 × '+money(rate)+' = 한 명당 기본 '+money(r.score*rate):'판 점수 '+points(r.score)+'점 · 기본 '+per+'점에 '+money(rate*per)}　·　박과 부적은 자리마다 적용</p>
    <div class="jr-sums"><span>백귀 ${money(r.source)}</span><span>+ 판에서 보탠 돈 ${money(r.cover)}</span>${r.debt?'<span>− 차용증 '+money(r.debt)+'</span>':''}<b>= ${money(r.amount)}</b></div>
    <div class="jr-breakdown">${pair?'<button type="button" id="jr-pair" aria-pressed="false">피박 비교</button>':''}
      <p class="jr-rolls">${rolls}${equationTotal}${groups.length>3?'　외 '+(groups.length-3)+'종':''}${r.cover?'　·　부족한 판돈은 즉시 지급':''}</p></div>
    <div class="jr-find">
      <label>자리·이름 <input id="jr-query" type="search" placeholder="예) 22 또는 무녀귀" maxlength="32" autocomplete="off" spellcheck="false"></label>
      <button type="button" id="jr-sort" aria-pressed="false">자리순</button>
      <button type="button" id="jr-clear">전체 보기</button>
      <span id="jr-found" aria-live="polite"></span>
    </div>
    <div class="jr-bills" tabindex="0"><table><thead><tr><th>자리와 백귀</th><th>적용</th><th>백귀가 낸 돈</th><th>판에서 보탠 돈</th><th>합계</th></tr></thead>
    <tbody>${sorted.map(([i,paid,cover,bits,id],k)=>'<tr><td>'+seat(i,id,k)+'</td><td>'+reason(bits)+'</td><td>'+money(paid)+'</td><td>'+(cover?money(cover):'—')+'</td><td>'+money(n(paid)+n(cover))+'</td></tr>').join('')}</tbody></table></div></section>`;
  const query=$('#jr-query',root),sort=$('#jr-sort',root),reset=$('#jr-clear',root);
  const area=$('.jr-bills',root),tbody=$('tbody',area),report=$('#jr-found',root);
  const rows=Array.from(tbody.rows,(tr,k)=>({tr,b:$('[data-payer]',tr),row:sorted[k]}));
  let bySeat=!!previous?.bySeat;
  const compare=$('#jr-pair',root),info=$('.jr-rolls',root),summary=info.textContent;
  let paired=!!(pair&&previous?.paired);
  query.value=previous?.query||'';
  function filter(){
    const q=query.value.replace(/\s+/gu,'').normalize('NFC'), index=/^([0-9]{1,3})번?$/.exec(q);
    let count=0,amount=0,first=false;
    if(compare){
      compare.setAttribute('aria-pressed',String(paired));
      compare.textContent=paired?'비교 닫기':'피박 비교';
      info.textContent=paired?comparison:summary;
    }
    for(const tr of tbody.rows){
      const {b,row:[seat,paid,cover,,id]}=rows[tr.dataset.key];
      tr.hidden=paired?!pair.includes(rows[tr.dataset.key].row):!!q&&(index?+index[1]!==seat:!id||!(nameOf(id)||'').replace(/\s+/gu,'').normalize('NFC').includes(q));
      if(b){b.tabIndex=!tr.hidden&&!first?0:-1;if(!tr.hidden)first=true;}
      if(!tr.hidden){count++;amount+=paid+cover;}
    }
    report.textContent=paired?'실제 지불한 두 자리 예시':!q?'스톱할 때 살아 있던 백귀만 정산 · '+(bySeat?'자리순':'큰 금액순'):
      count?count+'명 · 합계 '+money(amount):'해당 수금 내역 없음';
    area.scrollTop=0;
  }
  rows.forEach((r,k)=>r.tr.dataset.key=String(k));
  function reorder(){
    sort.setAttribute('aria-pressed',String(bySeat));
    const order=bySeat?rows.slice().sort((a,b)=>a.row[0]-b.row[0]):rows;
    tbody.replaceChildren(...order.map(x=>x.tr));filter();
  }
  sort.onclick=()=>{bySeat=!bySeat;reorder();};
  reset.onclick=()=>{paired=false;query.value='';bySeat=false;reorder();query.focus();};
  if(compare)compare.onclick=()=>{paired=!paired;if(paired)query.value='';filter();};
  query.addEventListener('input',()=>{paired=false;filter();});
  query.addEventListener('keydown',event=>{
    if(event.isComposing)return;
    if(event.code==='Escape'&&query.value){event.preventDefault();event.stopPropagation();query.value='';filter();}
    if(['Enter','NumpadEnter','ArrowDown'].includes(event.code)){
      event.preventDefault();event.stopPropagation();
      const first=$('tr:not([hidden]) [data-payer]',tbody);
      if(first)payerFocus(first);
    }
  });
  reorder();
  $('[data-jr="back"]',root)?.focus({preventScroll:true});
}
function finalLedger(r){
  const x=r.finale;
  if(!x||!Number.isSafeInteger(x.target)||x.target<=0||!Number.isSafeInteger(x.cash)||x.cash<0)return '';
  const exact=v=>choiceMoney(v)+'냥';
  const left=Math.max(0,x.target-x.cash);
  const verdict=x.sweep?(left?'전원 파산으로 제패':'전원 파산 · 목표 달성'):x.cleared?'수금 목표로 제패':x.toTrue?'진 염라 결전 진출':left<=0?'목표 달성 · 진 염라 결전':exact(left)+' 남음';
  const cell=(label,value,cls='')=>'<div><small>'+clean(label)+'</small><b class="'+cls+'">'+clean(value)+'</b></div>';
  const gate=Number.isInteger(x.doors)?' · 문 '+x.doors+'/3':'';
  return '<div class="jr-final">'+cell('10판 누적 수금',exact(x.cash))+
    cell('목표'+(n(x.raised)>0?' · 불길 +'+exact(x.raised):''),exact(x.target))+
    cell((x.boss||'결승')+gate,verdict,x.cleared?'good':'')+'</div>';
}
// 같은 고에서 본 숫자를 나란히 둔다. 첫 열은 이미 포기한 스톱, 가운데는 예고, 마지막이 진짜 수금이다.
function showGoComparison() {
  const c=goComparison(pages[pick]);
  if(!c)return false;
  const a=c.expected,b=c.actual;
  const tile=(title,cash,style)=>'<div class="'+style+(cash>=1e9?' gc-large':'')+'"><span>'+title+'</span><b>'+exactMoney(cash)+'</b></div>';
  const line=(title,from,to,unit)=>{
    const diff=to-from;
    return '<tr><th scope="row">'+title+'</th><td>'+from.toLocaleString('ko-KR')+unit+'</td><td>'+to.toLocaleString('ko-KR')+unit+'</td><td class="'+(diff<0?'loss':diff>0?'good':'')+'">'+(diff>0?'+':'')+diff.toLocaleString('ko-KR')+unit+'</td></tr>';
  };
  const ordinary=x=>Number.isSafeInteger(x.units)&&x.total*x.rate*x.units===x.sum&&x.units===x.count+x.pi+x.light+3*x.both;
  const prices=ordinary(a)&&ordinary(b);
  const count=x=>x.count-x.pi-x.light-x.both;
  const change=(label,value)=>'<span>'+label+' <b class="'+(value<0?'loss':'good')+'">'+delta(value)+'</b></span>';
  const group='기본액 환산';
  const formula=x=>exactMoney(x.total*x.rate)+' × '+x.units+' = '+exactMoney(x.sum);
  const desc=!b.count?'스톱 시점에 남은 백귀가 없어 수금은 0냥이다.':
    prices?'기본 1명분 · 피박 또는 광박 2명분 · 두 박 모두 4명분':'부적과 백귀의 보유금에 따라 내는 금액이 달라진다.';
  const rule=prices?'<div class="gc-math"><span>예상 '+formula(a)+'</span><span>실제 '+formula(b)+'</span></div>':'';
  const root=$('#jr-detail');
  root.innerHTML='<section class="jr-go-compare"><header><button data-jr="from-go">◀ 판 요약</button><h3>'+c.go+'고 수금 비교</h3>'+(b.count?'<button data-jr="bills">자리별 수금 ▶</button>':'<span>수금 대상 없음</span>')+'</header>'+
    '<div class="gc-totals">'+tile('고 직전 스톱했다면',c.stop,'gc-stop')+tile('당시 패로 예상',a.sum,'gc-estimate')+tile('실제로 받은 돈',b.sum,'gc-sum')+'</div>'+
    '<div class="gc-deltas">'+change('바로 멈췄을 때보다',c.profit)+change('예상과 차이',c.difference)+'</div>'+
    '<table><thead><tr><th>비교 항목</th><th>고를 부를 때 예상</th><th>실제 스톱</th><th>변화</th></tr></thead><tbody>'+
    line('판 점수',a.total,b.total,'점')+line('수금 대상',a.count,b.count,'명')+
    line('피박만',a.pi,b.pi,'명')+line('광박만',a.light,b.light,'명')+line('피박과 광박 모두',a.both,b.both,'명')+
    (prices?line(group,a.units,b.units,'명분'):line('두 박 모두 없음',count(a),count(b),'명'))+'</tbody></table>'+
    rule+'<p>'+desc+(b.cover?' · 판 보전 '+exactMoney(b.cover)+' 포함':'')+(b.debt?' · 차용증 '+exactMoney(b.debt)+' 차감.':'')+'</p></section>';
  $('[data-jr="from-go"]',root)?.focus({preventScroll:true});
  return true;
}
// 한 수의 짝, 강탈 인원, 피 점수를 함께 읽을 수 있도록 항목 단위로 이동한다.
function stepTurn(dir){
  const list=$('.jr-turns',main);
  if(!list)return;
  const box=list.getBoundingClientRect(),rows=[...list.children];
  const target=dir<0?rows.reverse().find(row=>row.getBoundingClientRect().top<box.top-2):
    rows.find(row=>row.getBoundingClientRect().bottom>box.bottom+2);
  if(!target)return;
  const scale=box.height/list.offsetHeight;
  const r=target.getBoundingClientRect();
  const dy=dir<0?r.top-box.top:r.bottom-box.bottom;
  list.scrollTop+=Math.sign(dy)*Math.min(Math.abs(dy)/scale,list.clientHeight-18);
}
function setupTurns(){
  const list=$('.jr-turns',main),keys=$('.jr-steps',main);
  if(!list||!keys||!dlg.open)return;
  const sync=()=>{
    const max=list.scrollHeight-list.clientHeight;
    keys.hidden=max<=1;
    keys.firstElementChild.setAttribute('aria-disabled',String(list.scrollTop<=1));
    keys.lastElementChild.setAttribute('aria-disabled',String(list.scrollTop>=max-1));
  };
  list.onscroll=sync;
  const path=$('.jr-pi-path details',list);
  if(path)path.ontoggle=()=>{
    if(!path.isConnected)return;
    if(path.open){
      const top=list.getBoundingClientRect().top, item=path.getBoundingClientRect();
      list.scrollTop+=(item.top-top)*list.offsetHeight/list.getBoundingClientRect().height-6;
    }
    sync();
  };
  list.onkeydown=e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();stepTurn(e.key==='ArrowUp'?-1:1);
  };
  list.scrollTop=list.scrollHeight;
  sync();
}
function detail(){
  const r=pages[pick], foe=r.foe, portrait=foe?.face?GHOSTS[foe.face-1]:{img:BOSSES.find(b=>b&&b.portrait===foe?.portrait)?.portrait};
  const net=r.start==null?null:r.closing-r.start,other=(net??0)+r.rent-r.amount-r.help-n(r.piggy)-n(r.firstPpuk);
  const review=goComparison(r);
  const next=r.nextEntry;
  const route=r.type==='stop'&&next&&Number.isSafeInteger(next.rent)&&next.rent>=0&&
    Number.isSafeInteger(next.left)&&next.left>=0&&r.closing-next.rent===next.left?
    '미구매 기준 · 정산 후 '+exactMoney(r.closing)+' − 다음 자릿세 '+exactMoney(next.rent)+' = '+exactMoney(next.left):'';
  const note=r.type==='stop'?'받은 돈':r.type==='lotto'?'광팔이 순익':r.type==='ghostStop'?'내가 낸 돈':'받은 개평';
  const result=[
    r.start==null?'':sheet('입장 전',exactMoney(r.start)),
    n(r.piggy)>0?sheet('복돼지 부적',delta(r.piggy),'good'):'',
    r.partial?sheet('이어한 판','복귀 뒤부터 기록'):sheet('이번 판 자릿세',delta(-r.rent)),r.help?sheet('할머니 지원',delta(r.help)):'',
    n(r.firstPpuk)>0?sheet(n(r.firstSeats) ? '첫뻑 '+exactMoney(r.firstEach)+' × '+n(r.firstSeats)+'명' : '첫뻑',delta(r.firstPpuk),'good'):'',
    sheet(note,delta(r.amount),r.amount<0?'loss':'gold'),
    r.cover||r.debt?sheet('백귀가 낸 몫',exactMoney(r.source),'sub'):'',
    r.cover?sheet('판에서 즉시 보탠 몫',exactMoney(r.cover),'sub'):'',
    r.debt?sheet('차용증 부적이 거둔 몫',delta(-r.debt),'sub'):'',
    r.goPayer?sheet((n(r.goPayer.i)+1)+'번 '+r.goPayer.name+' 고박',exactMoney(r.goPaid),'sub'):'',
    net!==null&&other?sheet('그 밖의 변동',delta(other)):'',
    sheet('정산 직후',exactMoney(r.closing),'em'),sheet(r.baseBok?'기본 '+n(r.baseBok)+(r.winBok?' + 승리 '+n(r.winBok):'')+'복전':'받은 복전','+'+fmt(n(r.award))+'복전','good'),
    r.rivalN?sheet('다른 백귀 '+n(r.rivalN)+'명 지출',exactMoney(r.rivalCash),'sub'):''
  ].join('');
  $('#jr-detail').innerHTML=`<div class="jr-head">
    ${foe?.soul?`<button class="jr-foe" data-jr="foe" title="백귀 명부에서 보기" aria-label="${clean(foe.name)}의 기억 보기">${pic(portrait)}<span>기억 보기</span></button>`:`<div class="jr-foe">${pic(portrait)}</div>`}<div><small>${n(r.hand)}번째 판　·　${n(r.round)>=6?'결승':n(r.hand)!==n(r.round)?`${n(r.round)}단계`:`${n(r.round)}라운드`}${r.ot?' 연장 '+n(r.ot):''}
      ${foe?'　·　'+(n(foe.i)+1)+'번 '+clean(foe.name)+(r.type==='stop'?' · 최다 지불':' · 승자'):''}</small>
      <h3>${clean(label(r))}　<b class="${(net??r.amount)<0?'loss':''}">${delta(net??r.amount)}</b><small>${net===null?'정산금':r.rent?'이번 판 순증감':'이번 판 자릿세 없음'}</small></h3>
      <p>${review?'<button data-jr="go-compare">'+review.go+'고 수금 비교 · 바로 멈췄을 때보다 '+delta(review.profit)+' ▶</button>':route&&route.length<=53&&!r.bust&&!r.risk?route:story(r)}</p></div></div>
    ${finalLedger(r)}
    <div class="jr-columns"><section><h4>승부 흐름 <span class="jr-steps" hidden><button data-jr="up" aria-label="이전 수">▲</button><button data-jr="down" aria-label="다음 수">▼</button></span><small>강탈 ${fmt(n(r.stolen))}장　${r.flow?.length?'<button data-jr="replay">'+r.flow.length+'연쇄 복기 ›</button>':'최장 '+fmt(n(r.longest))+'연쇄'}</small></h4>
    <ol class="jr-turns" tabindex="0" aria-label="승부의 흐름">${r.firstBonus?'<li><small>시작</small><span><b>선 보너스 · 내 피 +'+n(r.firstBonus.pi)+'장</b><em>처음 깔린 공용 보너스패 '+n(r.firstBonus.count)+'장</em></span></li>':''}${(r.returned||r.opening?.length||r.finale)&&arrivalLine(r)?'<li class="jr-entry"><small>입장</small><span><b>'+arrivalLine(r)+'</b>'+(r.opening?.length?'<em>'+r.opening.map(i=>n(i)+'번').join(' · ')+' 자리</em>':'')+'</span></li>':r.opening?.length?'<li><small>시작</small><span><b>저승 명부로 '+n(r.opening.length)+'명 탈락</b><em>'+r.opening.map(i=>n(i)+'번').join(' · ')+' 자리</em></span></li>':''}${r.turns.length?r.turns.map(renderTurn).join('')+lastPi(r):'<li>패를 내기 전에 끝난 판</li>'}</ol>
    <div class="jr-talis">${r.build.length?'<span>'+(r.partial?'복귀 시 부적':'시작 부적')+'</span>':''}${r.build.map(id=>pic(T[id],T[id]?.name)+(r.build.length<=2?'<b>'+clean(T[id]?.name)+'</b>':'')).join('')||'붙인 부적 없음'}${r.credits?.length?'<button data-jr="credits">부적 점수</button>':''}</div></section>
    <section tabindex="0" aria-label="내 주머니 및 점수 계산"><h4>내 주머니 ${r.receipts?.length?'<button data-jr="bills">수금 '+r.receipts.length+'명 보기 ▶</button>':'<small>굿당 거래 전</small>'}</h4>${result}
    <div class="jr-score"><span>${r.type==='lotto'?'광값 '+money(r.fee):r.type==='stop'?formula(r,points):'내 판 점수'}</span><b>${r.type==='lotto'?'':points(r.score)+'점'}</b></div>
    <div class="jr-lines">${(r.cards||[]).slice(0,4).map(([name,v])=>clean(name)+' +'+n(v)).join(' · ')}</div>
    <div class="jr-factors">${(r.factors||[]).map(([name,plus,x])=>clean(name)+(plus?' 배수 +'+n(plus):' 배수 x'+n(x))).join(' · ')}</div></section></div>`;
  for (const b of $$('[data-hand]',main))b.setAttribute('aria-current',String(+b.dataset.hand===pick));
  setupTurns();
}
// 지난 판을 현재 더미나 보유 부적으로 다시 계산하지 않는다.
function dealtOf(r) {
  const a=r.dealt;
  if(!a||!Number.isSafeInteger(a.size)||a.size<0||!Array.isArray(a.draw)||!Array.isArray(a.bell))return null;
  const count=Number(!!a.fixed)+a.draw.length+a.bell.length;
  return count<=a.size?{...a,count}:null;
}
// 승부첩은 이 판의 실제 사건만, 도감은 여러 판의 누적 기록만 보여 준다.
function bonusUseLine(r){
  const u=r.bonusUse;
  if(!u||!['met','plain','called'].every(k=>Array.isArray(u[k])))return '';
  const names=k=>u[k].filter(id=>typeof id==='string'&&Object.hasOwn(BONUS_BY_ID,id))
    .map(id=>clean(BONUS_BY_ID[id].name)).join(', ');
  const lines=[['met','조건 충족'],['plain','기본만'],['called','부름만']].map(([k,label])=>{
    const cards=names(k);
    return cards?'<p><b>'+label+'</b>'+cards+'</p>':'';
  }).join('');
  return lines?'<details class="jr-bonus-use"><summary>연계 내역 ▾</summary>'+lines+'</details>':'<small>사용 없음</small>';
}
function firstHands(){
  const rows=pages.map((r,i)=>({r,i,o:dealtOf(r)})).filter(x=>x.o);
  const own=rows.filter(x=>x.o.size);
  const full=own.filter(x=>x.o.count===x.o.size).length;
  const cell=ids=>ids.length?ids.map(id=>{
    const c=BONUS_BY_ID[id];
    return '<span>'+pic(c)+clean(c?.name||'이름 없음')+'</span>';
  }).join(''):'—';
  const drawn=ids=>{
    const all='<div>'+cell(ids)+'</div>';
    if(ids.length<=3)return all;
    const top=ids.slice(0,3).map(id=>pic(BONUS_BY_ID[id])).join('');
    return '<details><summary><span>'+top+'</span>'+ids.length+'장 <i>펼치기 ▾</i><i>접기 ▴</i></summary>'+all+'</details>';
  };
  const deals=rows.map(({r,i,o})=>{
    const extra=[o.public&&'공용 '+o.public+'장',o.lent&&'대여 '+o.lent+'장'].filter(Boolean);
    const got=o.size?'<b>'+o.count+' / '+o.size+'장</b>':'—';
    const fullOdds=o.size && o.drawRule?.pile===o.size-Number(!!o.fixed) ? fullOpening(o.drawRule) : null;
    const odds=fullOdds?'<small class="jr-full-odds">'+fullOdds.label+'</small>':'';
    return `<tr${i===pick?' class="jr-picked"':''}>
      <th scope="row"><button data-round-log="${i}" aria-label="${n(r.hand)}판 복기">${n(r.hand)}판 복기 ›</button></th>
      <td class="${o.size&&o.count===o.size?'good':''}">${got}${odds}</td>
      <td>${cell(o.fixed?[o.fixed]:[])}</td>
      <td>${drawn(o.draw)}${bonusUseLine(r)}</td>
      <td>${o.hasBell&&!o.bell.length?'<small>추가 0장</small>':cell(o.bell)}</td>
      <td>${extra.join('<br>')||'—'}</td></tr>`;
  }).join('');
  main.innerHTML=`<div id="jr-openings">
    <h3>편성한 보너스패가 모두 첫손에 온 판　<b>${own.length}판 중 ${full}판</b></h3>
    <p>편성은 이번 도전에 쓸 패입니다. 길잡이가 있으면 한 장은 첫손에 고정되고 나머지는 매판 추첨합니다.${rows.some(x=>x.r.bonusUse)?'<br>연계 내역은 첫손 이후까지 포함합니다. 부름만 나온 패는 피와 연쇄만 보탰습니다.':''}</p>
    <div tabindex="0" role="region" aria-label="판별 첫손 보너스패"><table>
      <thead><tr><th>판별 기록</th><th>첫손 / 편성</th><th>길잡이 고정</th><th>추첨${rows.some(x=>x.r.bonusUse)?' · 판 전체 연계':''}</th><th>요령 추가</th><th>별도 지급</th></tr></thead>
      <tbody>${deals}</tbody></table></div>
    <small>장수 아래의 %는 편성한 패를 모두 받을 확률입니다. 요령은 첫손을 더 주는 부적입니다. 공용패와 대여패는 뺍니다.</small>
  </div>`;
  $('.jr-picked',main)?.scrollIntoView({block:'nearest'});
}
function journal(){
  if(!pages.length){main.innerHTML='<div class="jr-empty"><h3>아직 끝난 판이 없다</h3>첫 판을 마치면 승부와 정산 내역을 여기에서 볼 수 있다.</div>';return;}
  main.innerHTML='<div class="jr-rail">'+pages.map((r,i)=>{
    const net=r.start==null?r.amount:r.closing-r.start;
    const when=r.finale?(r.ot?'연장 '+n(r.ot)+'차':r.round<6?(r.finale.cleared?n(r.hand)+'판 제패':n(r.hand)+'판 목표'):'결승'):n(r.hand)+'판';
    const full=delta(net);
    const amount=full.length<=12?full:'약 '+(net<0?'−':'+')+money(Math.abs(net));
    return '<button data-hand="'+i+'" title="'+n(r.hand)+'번째 판 · '+full+'"><span>'+when+'　'+clean(label(r))+'</span><b class="'+(net<0?'loss':'')+'">'+amount+'</b></button>';
  }).join('')+'</div><div id="jr-detail"></div>';
  detail();
}

const keyOf=L=>L.map(t=>String(t.uid)).join('|');
const foodOf=L=>L.map((t,i)=>t.id==='millstone'?t.uid+'>'+ (millFood(L,i)?.uid??'없음'):'').filter(Boolean).sort().join();
function practice(times=1){
  const cases=[[],lab.start,lab.list],runs=cases.map(list=>tryTactics(list,times)),ref=runs[0];
  const bell=runs.some(x=>x.left||x.bell);
  const cost=x=>x.short?'스톱까지 '+x.short+'점':x.guard==='pangwan'?'최판관이 방어':x.guard==='bribe'?'뇌물로 방어':x.guard==='ghostgate'?'귀문으로 반전':money(x.pay)+(x.pibak?' · 피박':'');
  const rows=[
    ['쪽 '+times+'회로 뺏은 피',x=>fmt(x.raw)+'장'],
    ['내 족보에 더할 피',x=>fmt(x.pi)+'장'],
    ['강탈 후 판 점수',x=>fmt(x.points)+'점'+(x.left?' · 발동까지 '+x.left+'회':x.bell?' · 방울 발동':'')],
    ['상대의 스톱 기준',x=>x.need+'점'],
    ['고 전에 낼 돈',x=>cost(x.before)],
    ['내가 1고 뒤 낼 돈',x=>cost(x.go)]
  ];
  const artRow=list=>list.map(t=>pic(T[t.id],T[t.id]?.name)).join('');
  const table=rows.map(([name,f])=>'<tr><th scope="row">'+name+'</th>'+runs.map((r,i)=>'<td'+(i===2&&f(r)!==f(runs[1])?' class="changed"':'')+'>'+f(r)+'</td>').join('')+'</tr>').join('');
  const toy=lab.list.find(t=>t.uid<0);
  main.innerHTML=`<div id="jr-practice">
    <div class="jr-pr-title"><h3>같은 상황에 부적만 바꿔 보면</h3><div><button data-jr="one" aria-pressed="${times===1}">쪽 1번</button> <button data-jr="three" aria-pressed="${times===3}">쪽 3번</button></div><button data-jr="mix">◀ 배치로 돌아가기</button></div>
    <div class="jr-pr-hand"><strong>가상 배치</strong>${artRow(lab.list)||'<span>부적 없음</span>'}${toy?'<b>시험 · '+clean(T[toy.id].name)+'</b>':''}</div>
    <table><thead><tr><th>첫 판 기준</th><th>부적 없이</th><th>지금 순서</th><th>가상 배치</th></tr></thead><tbody>${table}</tbody></table>
    <p>강탈은 백귀 ${ref.count}명이 각각 피 5장을 가진 상태에서 쪽 ${times}회.${bell?' 칠성방울은 '+TV.bell7.need+'번째 강탈 시 판 배수 x'+TV.bell7.win+' (판당 1회).':''}</p>
    <p>수비는 별도 판에서 내 피 ${ref.mine}장, 보유 1만 냥, 상대는 피 19장으로 ${ref.score}점입니다. 뇌물로 막으면 뇌물값은 따로 듭니다.</p>
    <small>강탈로 얻은 피만 점수에 넣습니다. 쪽의 짝과 판 시작 효과, 추가 연계는 제외합니다. 실제 지갑과 부적은 그대로입니다.</small>
  </div>`;
  $('[data-jr="'+(times===3?'three':'one')+'"]',main)?.focus({preventScroll:true});
}
// 선택한 부적 하나만 옮겨 본다. 앞판의 패와 남은 부적의 순서는 그대로다.
function betterSlot({list,score,focus},now){
  if(!list[focus])return null;
  const before=foodOf(list);
  let best=null;
  for(let i=0;i<list.length;++i){
    if(i===focus)continue;
    const candidate=list.slice();
    candidate.splice(i,0,candidate.splice(focus,1)[0]);
    if(before!==foodOf(candidate))continue;
    const gain=score(candidate).total-now;
    if(gain<=0)continue;
    if(!best||gain>best.gain||(gain===best.gain&&Math.abs(i-focus)<Math.abs(best.i-focus)))best={i,gain};
  }
  return best;
}
// 장착 중인 부적은 팔지 않는다. 한 자리를 고르면 그 가상 배치로 바로 돌아간다.
function placePreview(){
  const {sample,goods,pre,score,base,list}=lab;
  const item=goods[sample];
  if(!item)return;
  const plans=trialPlaces(game,pre,item);
  const options=plans.map(({pos,out,list:arr,blocked})=>{
    const name=out?T[out.id].name+' 대신':pos===pre.length?'맨 뒤에 추가':T[pre[pos].id].name+' 앞에';
    const current=arr&&keyOf(arr)===keyOf(list);
    const result=arr&&score(arr), delta=result?.total-base.total;
    const change=delta>0?'+'+fmt(delta)+'점':delta<0?'−'+fmt(-delta)+'점':'변동 없음';
    const icon=out||pre[pos];
    return `<button type="button" data-place="${pos}" aria-pressed="${!!current}" ${blocked?'disabled':''}>
      ${pic(T[icon?.id||item.id])}<span><small>${pos+1}번 칸${current?' · 시험 중':''}</small><strong>${clean(name)}</strong></span>
      ${blocked?'<b>칸 부족</b>':`<b class="${delta<0?'loss':delta>0?'good':'even'}">${change}<small>${fmt(result.total)}점</small></b>`}
    </button>`;
  }).join('');
  main.innerHTML=`<section id="jr-places">
    <div>${pic(T[item.id])}<h3>${clean(T[item.id].name)} · ${plans[0]?.out?'어느 부적과 바꿀까?':'어디에 끼울까?'}</h3>
    <button data-jr="mix">◀ 배치로 돌아가기</button></div>
    <p>지난 판에 내 부적을 지금 순서로 놓으면 <b>${fmt(base.total)}점</b>입니다. 이 점수에서 얼마나 달라지는지 비교하세요.</p>
    <div class="jr-choices">${options}</div>
    <p>칸을 누르면 그 배치를 시험합니다. 부적을 팔거나 돈을 쓰지 않습니다.</p>
  </section>`;
  ($('[data-place][aria-pressed=true]',main)||$('[data-place]:not(:disabled)',main)||$('[data-jr="mix"]',main)).focus({preventScroll:true});
}
function previewAt(index,pos){
  const item=lab.goods[index];
  if(!item)return false;
  const basis=lab.sample==null?lab.list:lab.pre;
  const plans=trialPlaces(game,basis,item);
  if(!plans.length)return false;
  const plan=plans[pos??(plans[0]?.out?Math.min(lab.focus,basis.length-1):basis.length)];
  if(!plan||plan.blocked){
    $('#jr-advice').textContent='혼 계약서를 빼면 칸이 줄어듭니다. 다른 부적을 고르세요.';audio.deny();return false;
  }
  lab.pre=basis.slice();lab.sample=index;lab.list=plan.list;lab.focus=plan.pos;lab.out=plan.out;
  return true;
}
// 부적 순서 변경 버튼과 독립적으로 계산 과정만 세 줄씩 넘긴다.
function showCalc(index){
  const box=$('.jr-calc',main);if(!box)return;
  const steps=[...$$('li',box)],pages=Math.ceil(steps.length/3);
  if(pages<=1)return;
  const page=Math.max(0,Math.min(pages-1,index));
  box.dataset.page=page;
  for(const [i,step] of steps.entries())step.hidden=Math.floor(i/3)!==page;
  $('[data-readout]',box).textContent='계산 '+(page+1)+' / '+pages;
  const prev=$('[data-jr="calc-prev"]',box),next=$('[data-jr="calc-next"]',box);
  prev.disabled=!page;next.disabled=page===pages-1;
}
function mix(){
  if(!lab)return;
  const {list,start,focus,base,score,sample}=lab, total=score(list);
  const selected=list[focus], dirty=keyOf(start)!==keyOf(list), foodChanged=foodOf(list)!==foodOf(start);
  const trial=sample!=null, canApply=!trial&&!foodChanged&&dirty;
  const delta=total.total-base.total;
  const hint=meta.settings.hint&&!foodChanged&&betterSlot(lab,total.total);
  const tryHint=hint?'<button data-jr="suggest" title="선택한 부적만 가상으로 옮깁니다">'+(focus+1)+'번 → '+(hint.i+1)+'번 시험　+'+fmt(hint.gain)+'점</button>':'';
  const effects=total.steps.filter(x=>x.tuid!=null || x.kind==='x'||x.kind==='plus');
  const selectedEffect=selected&&effects.find(x=>x.tuid===selected.uid && x.src!=='edition');
  const place=positionGuide(list,focus);
  const why=!selected?'':selected.id==='bell7'&&lab.steals<TV.bell7.need
    ?' · 강탈 '+lab.steals+'/'+TV.bell7.need+'회라 아직 발동하지 않았다'
    : selectedEffect?' · '+(selectedEffect.kind==='plus'?'배수 +':selectedEffect.kind==='x'?'배수 x':'점수 +')+fmt(selectedEffect.v): ' · 이 패로는 점수 변화 없음';
  const row=list.map((t,i)=>`<button data-slot="${i}" title="${clean(T[t.id]?.short)}" aria-pressed="${i===focus}" class="${t.uid<0?'jr-sample':''}"><em>${i+1}${t.uid<0?' 시험':''}</em>${pic(T[t.id])}${EDITIONS[t.ed]?'<b class="jr-ed">'+clean(EDITIONS[t.ed].name)+'</b>':''}<small>${clean(groupTitle(T[t.id]?.group)||'신물')}</small><span>${clean(T[t.id]?.name)}</span></button>`).join('');
  const shop=lab.goods.map((it,i)=>`<button type="button" data-sample="${i}" aria-pressed="${sample===i}">${pic(T[it.id])}<span>${clean(T[it.id].name)}<br><small>${sample===i?'시험 취소':'무료 시험'}</small></span></button>`).join('');
  const caption=trial?(lab.out?clean(T[lab.out.id].name)+' 대신 ':'')+clean(T[lab.goods[sample].id].name)+' 시험 중 · 보유 부적과 돈은 그대로입니다.':'지난 판의 패로 비교합니다. 진열 부적은 팔거나 사지 않고 시험합니다.';
  main.innerHTML=`<div id="jr-lab">
     <div class="jr-totals"><div>지금 순서<b>${fmt(base.total)}점</b></div><i>→</i><div>가상 배치<b>${fmt(total.total)}점</b></div>
       <div class="${delta<0?'loss':'good'}">${formula(total)}<b>변동 ${delta>0?'+':''}${fmt(delta)}점</b></div></div>
     <p>${caption}　<button data-jr="practice">강탈·수비 시험 ▶</button></p>
     <div class="jr-strip">${row||'<p>아래 진열대에서 부적을 골라 보자.</p>'}</div>
     <div class="jr-action"><button data-jr="left" ${focus<=0?'disabled':''}>◀ 왼쪽</button><button data-jr="right" ${focus>=list.length-1||!selected?'disabled':''}>오른쪽 ▶</button>
     <span>${selected?clean(T[selected.id]?.name)+'　'+(place?clean(place):clean(T[selected.id]?.short)+why):'부적을 눌러 자리를 고른다.'}</span></div>
     <div class="jr-calc"><strong>${effects.length>3?'<small data-readout aria-live="polite"></small><button data-jr="calc-prev" aria-label="이전 계산 단계">◀</button><button data-jr="calc-next" aria-label="다음 계산 단계">▶</button>':'왼쪽부터<br>계산'}</strong><ol>${effects.map(x=>`<li>${clean(x.label)}${x.kind==='plus'?' · 배수 +'+fmt(x.v):x.kind==='x'?' · 배수 x'+fmt(x.v):x.kind==='pts'?' · 점수 +'+fmt(x.v):''}${x.src==='edition'?' · '+(list.findIndex(t=>t.uid===x.tuid)+1)+'번':''} <b>${x.kind==='final'?'완성 점수 +'+fmt(x.v):fmt(x.base)+'점 × '+fmt(x.mult)}</b></li>`).join('')||'<li>지금 패로는 점수에 더해지는 부적이 없다.</li>'}</ol></div>
     <div class="jr-stand"><strong>진열 부적<br><small>${trial?'한 장씩 시험':start.length>=game.slots?'선택 칸에 시험':'빈칸에 시험'}</small></strong>${shop||'<span>지금 시험할 부적이 없다.</span>'}</div>
     <footer>${trial?'<button data-jr="places">자리별 점수 비교 ›</button>':''}${tryHint}<span id="jr-advice" role="status">${trial?(lab.goods[sample].free?'굿당 선물':'굿당 가격 '+fmt(lab.goods[sample].price)+game.unitFor(lab.goods[sample]))+' · 시험은 무료':foodChanged?'맷돌이 갈아 버릴 부적이 달라진다. 굿당에서 직접 옮겨라.':dirty?'적용하면 부적 순서만 바뀐다.':hint?'마지막 판에서 더 유리한 자리입니다.':'부적을 고르고 좌우로 옮겨 점수를 비교해 보자.'}</span>
       <button data-jr="reset" ${dirty||trial?'':'disabled'}>처음대로</button><button class="btn btn-gold" data-jr="apply" ${canApply?'':'disabled'}>순서 적용</button></footer>
    </div>`;
  const effectIndex=selected ? effects.indexOf(selectedEffect) : -1;
  showCalc(Math.max(0,Math.floor(effectIndex/3)));
}
function render(){
  for(const b of $$('header nav button',dlg))b.setAttribute('aria-pressed',String(b.dataset.jr===mode));
  if(mode==='mix')mix();else if(mode==='deals')firstHands();else journal();size();
}
export function openJournal({pan,apply,returnTo,tryFirst=false}={}){
  if(dlg.open)return;
  hideTalismanTip();audio.ui();
  const isRoom=!$('#scr-title').hidden;
  const history=isRoom?meta.lastNight:game?.recentHands;
  pages=Array.isArray(history)?history.filter(x=>x&&Array.isArray(x.turns)&&Array.isArray(x.build)).slice(-40).reverse():[];
  pick=returnTo?.index>=0&&returnTo.index<pages.length?returnTo.index:0;lab=null;
  if(apply&&pan?.cap&&game?.shop&&!game.shop.jar&&game.pan?.phase==='ended'){
    const start=game.talismans.map(t=>({...t})),score=trialScorer(game,pan);
    const goods=game.shop.items.filter(it=>it.kind==='talisman'&&!it.sold&&T[it.id]&&!start.some(t=>t.id===it.id));
    lab={g:game,steals:pan.steals||0,apply,start,list:start.slice(),score,base:score(start),goods,focus:0,sample:null};
  }
  $('[data-jr="mix"]',dlg).hidden=!lab;
  $('[data-jr="deals"]',dlg).hidden=!pages.some(r=>dealtOf(r)?.size);
  $('#jr-night').textContent=(isRoom?'지난 밤':'이번 밤')+'　·　최근 '+pages.length+'판';
  mode=lab&&(tryFirst||!pages.length)?'mix':'log';render();dlg.showModal();size();setupTurns();
  if(tryFirst&&lab&&lab.goods.length){$('[data-sample]',main)?.focus({preventScroll:true});return;}
  if(returnTo){
    const chosen=$('[data-hand="'+pick+'"]',main);
    chosen?.scrollIntoView({block:'nearest'});
    if(returnTo.compare && showGoComparison())return;
    if(returnTo.go){
      const row=$('[data-jr-call="'+n(returnTo.go)+'"]',main);
      if(row){row.classList.add('jr-last-go');row.tabIndex=-1;row.focus({preventScroll:true});row.scrollIntoView({block:'nearest'});return;}
    }
    if(returnTo.bill&&pages[pick]?.receipts){
      receipt(returnTo);
      const target=$('[data-payer="'+n(returnTo.id)+'"]',main);
      if(target){payerFocus(target);return;}
    }
    if(chosen){chosen.focus({preventScroll:true});return;}
  }
  ($('[data-hand="0"]',main)||$('button:not([disabled])',main)||$('.x',dlg)).focus({preventScroll:true});
}
dlg.addEventListener('click',ev=>{
  const b=ev.target.closest('button');if(!b||b.disabled)return;
  const {jr,slot,sample,hand}=b.dataset;
  if(jr==='calc-prev'||jr==='calc-next'){
    const box=b.closest('.jr-calc');showCalc(Number(box.dataset.page)+(jr==='calc-prev'?-1:1));
    if(b.disabled)$('button:not(:disabled)',box)?.focus({preventScroll:true});
    return;
  }
  if(jr==='up'||jr==='down'){stepTurn(jr==='up'?-1:1);return;}
  if(jr==='close'){dlg.close();return;}
  if(jr==='credits'){const r=pages[pick];openCredits(r.credits,{total:r.score,base:r.base,mult:r.mult,final:r.final,capped:r.capped},n(r.hand)+'판 스톱');return;}
  if(jr==='go-compare'){showGoComparison();return;}
  if(jr==='from-go'){detail();$('[data-jr="go-compare"]',main)?.focus({preventScroll:true});return;}
  if(jr==='replay'){replay();return;}
  if(jr==='return-log'){detail();$('[data-jr="replay"]',main)?.focus();return;}
  if(jr==='bills'){receipt();return;}
  if(jr==='back'){detail();$('[data-jr="bills"]',main)?.focus({preventScroll:true});return;}
  if(jr==='foe'||b.dataset.payer){
    const r=pages[pick],bill=!!b.dataset.payer;
    const id=bill?Number(b.dataset.payer):r?.foe?.soul;
    if(!Number.isInteger(id)||id<1||id>101)return;
    const row=r.receipts?.find(x=>x[4]===id);
    const detail={id,index:pick,hand:r.hand,bill,seat:row?.[0]??n(r.foe?.i)+1,paid:row?.[1],cover:row?.[2]};
    if(bill){detail.paired=$('#jr-pair',main)?.getAttribute('aria-pressed')==='true';detail.bySeat=$('#jr-sort',main)?.getAttribute('aria-pressed')==='true';detail.query=$('#jr-query',main)?.value||'';}
    dlg.close();dlg.dispatchEvent(new CustomEvent('journal-soul',{detail}));return;
  }
  if(hand!=null){pick=+hand;audio.flip?.();haptic(8);detail();if(!meta.settings.lowSpec&&!isReducedMotion()){b.classList.add('jr-card-flip');setTimeout(()=>b.classList.remove('jr-card-flip'),190);}return;}
  if(b.dataset.roundLog!=null){
    pick=+b.dataset.roundLog;mode='log';audio.flip?.();haptic(8);render();
    const target=$('[data-hand="'+pick+'"]',main);
    target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest'});return;
  }
  if(jr==='mix'||jr==='log'||jr==='deals'){
    const places=!!$('#jr-places',main);mode=jr;audio.flip?.();haptic(8);render();
    if(!meta.settings.lowSpec&&!isReducedMotion()){b.classList.add('jr-tab-pop');setTimeout(()=>b.classList.remove('jr-tab-pop'),180);}
    if(places&&mode==='mix')$('[data-jr="places"]',main)?.focus({preventScroll:true});
    return;
  }
  if(!lab||mode!=='mix')return;
  const l=lab;
  if(jr==='places'&&l.sample!=null){placePreview();audio.flip?.();return;}
  if(b.dataset.place!=null&&l.sample!=null){
    if(previewAt(l.sample,+b.dataset.place)){
      mix();audio.flip?.();$('.jr-sample',main)?.focus({preventScroll:true});
    }
    return;
  }
  if(jr==='practice'||jr==='one'||jr==='three'){practice(jr==='three'?3:1);if(jr!=='practice')$('[data-jr="'+jr+'"]',main)?.focus({preventScroll:true});audio.ui();return;}
  if(jr==='apply'){
    if(l.sample!=null||foodOf(l.list)!==foodOf(l.start)||game!==l.g||!game.shop||game.shop.jar||keyOf(game.talismans)!==keyOf(l.start))return;
    l.list.forEach((t,i)=>{ if(game.talismans[i].uid!==t.uid)game.moveTalisman(t.uid,i); });
    l.apply();saveRun();dlg.close();audio.ui();toast('부적 순서를 바꿨다');return;
  }
  if(jr==='suggest'){
    const found=meta.settings.hint&&betterSlot(l,l.score(l.list).total);
    if(!found||foodOf(l.list)!==foodOf(l.start))return;
    l.list.splice(found.i,0,l.list.splice(l.focus,1)[0]);l.focus=found.i;
    mix();audio.flip?.();
    $('[data-slot="'+l.focus+'"]',main)?.focus({preventScroll:true});
    return;
  }
  if(jr==='reset'){l.list=l.start.slice();l.sample=null;l.focus=0;}
  if(slot!=null)l.focus=+slot;
  if(jr==='left'||jr==='right'){
    const target=l.focus+(jr==='left'?-1:1);
    if(target<0||target>=l.list.length)return;
    l.list.splice(target,0,l.list.splice(l.focus,1)[0]);l.focus=target;
  }
  if(sample!=null){
    if(l.sample===+sample){
      l.list=l.pre.slice();l.focus=Math.min(l.focus,Math.max(0,l.list.length-1));l.sample=null;
    }else if(!previewAt(+sample))return;
  }
  audio.flip?.();mix();
  const focus=slot!=null?'[data-slot="'+l.focus+'"]':sample!=null?'[data-sample="'+sample+'"]':'[data-jr="'+jr+'"]';
  const next=$(focus,main);
  (next&&!next.disabled?next:$('[data-slot="'+l.focus+'"]',main))?.focus({preventScroll:true});
});
function payerFocus(b){
  for(const x of $$('tr:not([hidden]) [data-payer]',main))x.tabIndex=x===b?0:-1;
  b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'});
}
dlg.addEventListener('keydown',e=>{
  if(!e.target.matches?.('[data-payer]')||e.altKey||e.ctrlKey||e.metaKey)return;
  const a=[...$$('tr:not([hidden]) [data-payer]',main)],i=a.indexOf(e.target);
  const jump=({ArrowUp:i-1,ArrowDown:i+1,PageUp:i-5,PageDown:i+5,Home:0,End:a.length-1})[e.code];
  if(!Number.isInteger(jump))return;
  e.preventDefault();e.stopImmediatePropagation();payerFocus(a[Math.max(0,Math.min(a.length-1,jump))]);
});
dlg.addEventListener('close',()=>{lab=null;pages=[]; main.replaceChildren();});
wireScrollEnd(dlg, main);
