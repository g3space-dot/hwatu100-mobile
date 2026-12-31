import {startLedger,watchBonus,finishLedger} from './bonusHistory.js?v=r306';
// 한 판이 끝날 때 복기할 공개 사실만 기록한다. 난수·덱·미래의 패·판정에는 접근하지 않는다.
import { soul } from './people.js?v=r306';
import { actualPaid, matchesEntry } from './stopReview.js?v=r306';
import { stealReview, snapPi } from './stealReview.js?v=r306';
import { capturePairs, directHaul } from './captureReview.js?v=r306';
import { recordSeats } from './seatReview.js?v=r306';
const whole=x=>Number.isSafeInteger(x)&&x>0?x:0;
const cuts=(s,n=40)=>typeof s==='string'?s.slice(0,n):'';
const snap=(g,i)=>{ const a=g.ghosts[i]; return a ? {i, name:cuts(a.name),portrait:cuts(a.portrait,100),face:a.face,soul:g.town?soul(a):null} : null; };
const add=(a,b)=>Math.min(Number.MAX_SAFE_INTEGER,whole(a)+whole(b));
const TURNS=56, HANDS=40;
// 이번 도전에 편성된 패 중 실제로 첫손에서 본 것만 남긴다. 남은 더미의 순서는 저장하지 않는다.
function noteOpening(g, book) {
  const o=g.pan.firstBonus;
  if(!Array.isArray(o?.cards)||!Array.isArray(g.bonusDeck))return;
  const fixed=o.fixed&&g.lead?g.lead:null;
  const size=g.bonusDeck.length+Number(!!fixed);
  if(!size&&!o.public&&!o.lent)return;
  const slots=key=>o.cards.filter(c=>c.source===key).map(c=>c.id);
  book.dealt={size,fixed,draw:slots('draw'),bell:slots('bell'),hasBell:o.hasBell,public:whole(o.public),lent:whole(o.lent)};
  if(o.drawRule?.pile===g.bonusDeck.length)book.dealt.drawRule={...o.drawRule};
}
// 옛 저장본을 이어 하는 경우 이미 지나간 수와 자릿세는 만들어 내지 않는다.
export function resumeTrace(g) {
  const p=g?.pan;
  if(!p || p.trace || p.phase==='ended' || g.over)return;
  p.trace={round:g.round,hand:g.handNo||g.stats.pans||1,ot:g.overtime||0,start:null,rent:0,help:0,turns:[],
    build:g.talismans.slice(0,12).map(t=>t.id),offered:0,partial:true};
  noteOpening(g,p.trace);
  if(p.phase==='gostop'&&g.canStop())p.trace.offered=whole(g.stopPreview()?.sum);
}
export function noteTable(g,events,meta) {
  if(!g?.pan || !events?.length || g._quick || g._imagined)return;
  const closed=g._closedPan;
  if(closed){
    delete g._closedPan;
    if(closed.trace&&closed.result){
      const next=g.pan, at=events.findIndex(e=>e.t==='deal'); g.pan=closed;
      try{noteTable(g,at<0?events:events.slice(0,at),meta);}finally{g.pan=next;}
      return at<0?resumeTrace(g):noteTable(g,events.slice(at),meta);
    }
  }
  const p=g.pan;
  if(events.some(e=>e.t==='practiceLost') || g.practice?.lost){delete p.trace;return;}
  if(events.some(e=>e.t==='deal')){
    p.trace={round:g.round,hand:g.handNo||g.stats.pans||1,ot:g.overtime||0,
      start:g.entryCash??null,rent:whole(events.find(e=>e.t==='rent')?.amount),
      piggy:whole(events.find(e=>e.t==='interest'&&e.src==='piggy')?.amount),
      help:whole(events.find(e=>e.t==='rookieRent')?.short), turns:[],build:g.talismans.slice(0,12).map(t=>t.id),offered:0};
    const ledger=events.filter(e=>e.t==='ghostOut'&&e.label==='저승 명부').flatMap(e=>e.ids.map(i=>i+1));
    if(ledger.length)p.trace.opening=ledger;
    noteOpening(g,p.trace);
    const log=startLedger(g);
    if(log)p.trace.bonusLedger=log;
    if(g.isFinal && g.trial && !g.isTrueYeomra && g.finalGoal)p.trace.openTarget=g.finalGoal.target;
    delete g.entryCash;
  }
  const book=p.trace;
  if(book)for(const e of events)if(e.t==='interest' && e.src==='firstPpuk') {
    book.firstPpuk=whole(e.amount);
    if(p.firstPpuk) { book.firstEach=whole(p.firstPpuk.each); book.firstSeats=whole(p.firstPpuk.count); }
  }
  if(!book||book.done)return;
  recordSeats(g,book,events);
  watchBonus(book.bonusLedger,events);
  const play=events.find(e=>e.t==='play'),bonus=events.find(e=>e.t==='bonus'&&e.who==='me'&&e.from==='hand');
  const go=events.find(e=>e.t==='go'),ask=events.find(e=>e.t==='gostop');
  const card=play?.split||play?.cards?.[0]||bonus?.card;
  const steals=events.filter(e=>e.t==='steal').reduce((n,e)=>add(n,e.total),0);
  const kinds=events.filter(e=>e.t==='event').map(e=>e.kind);
  const links=events.filter(e=>e.t==='link');
  // 한 판에서 가장 길었던 연계 한 번만 보관한다. 여러 번 손패를 내며 이어진 경우 앞부분을 잇는다.
  for(const e of links){
    if(!book.tail||e.n===1)book.tail=[];
    if(book.tail.length>=120)continue;
    const src=e.by?.src==='play'?null:e.by?.src;
    book.tail.push([e.n,e.kind,e.card?.id,e.from,e.how,src,e.by?.id,e.by?.n||0,
      (e.takes?.length?1:0)|(e.draws?.length?2:0)|(e.steal?.total?4:0),e.pi||0,whole(e.steal?.total)]);
    if(book.tail.length>(book.flow?.length||0))book.flow=book.tail;
  }
  if(events.some(e=>e.t==='linkEnd'))delete book.tail;
  const causes=links.map(e=>e.card?.id).filter(Boolean).slice(0,6);
  const otherGo=events.filter(e=>e.t==='ghostGo').at(-1);
  if(otherGo){book.lastCaller=snap(g,otherGo.i);book.lastCallerGo=otherGo.go;}
  const firstBonus=events.filter(e=>e.t==='bonus' && e.from==='floor' && e.chain===0 && e.who==='me');
  if(firstBonus.length) book.firstBonus={count:firstBonus.length,pi:firstBonus.reduce((n,e)=>add(n,e.pi),0)};
  let sweep;
  if(card||go||steals||links.length||kinds.includes('sseul')){
    const t={turn:bonus&&!play?(p.turn||0)+1:p.turn||1,id:card?.id,month:card?.month,kind:play?.split?'split':play?.kind==='bomb'?'bomb':kinds[0]||play?.kind||'bonus',
      effects:[...new Set(kinds)].slice(0,8),steals,chain:links.at(-1)?.n||links.length,causes,go:go?.go,declined:go?book.offered:null,other:otherGo&&snap(g,otherGo.i)};
    const haul=steals&&stealReview(events);
    if(haul&&haul.taken===steals)t.haul=haul;
    // 강탈을 시작한 시점부터만 기록한다. 다 치고 저장한 오래된 판에는 추가하지 않는다.
    if(t.haul||book.turns.some(v=>v.haul))snapPi(p,t);
    if(play){
      const pairs=capturePairs(events);
      if(pairs.length){
        t.pairs=pairs;
        const direct=t.haul&&directHaul(events);
        if(direct)t.direct=direct;
      }
    }
    if (go && matchesEntry(p.stopEntry,go.go,p.stopSum)) {
      t.declined=p.stopSum;
      t.stopEntry={...p.stopEntry};
    }
    if (play?.table) t.table=play.table;
    const calls=events.filter(e=>e.t==='event'&&e.kind==='sseul');
    if (calls.length) {
      const hits=events.filter(e=>e.t==='steal'&&e.kind==='sseul');
      sweep=t.sweep={count:calls.length,pi:hits.reduce((n,e)=>add(n,e.total),0),seen:false,
        at:calls.slice(0,8).map(e=>e.table||play?.table||null)};
    }
    book.turns.push(t); if(book.turns.length>TURNS) book.turns.shift();
    book.stolen=add(book.stolen,steals);book.longest=Math.max(book.longest||0,p.chainTop||0,t.chain);
    if(go){
      book.lastGo=go.go;book.risk=t.declined;book.offered=0;
      if(go.estimate?.go===go.go)book.estimate={...go.estimate};
      else delete book.estimate;
    }
  }
  if(ask && ask.canStop)book.offered=whole(ask.preview?.sum);
  const r=p.result;
  if(!r||r.type==='practice'||p.phase!=='ended'||!['stop','nagari','ghostStop','lotto'].includes(r.type))return sweep;
  const evt=events.find(e=>e.t==='stop'),paid=actualPaid(r);
  const winners=evt?.pays?.filter(x=>x.paid>0).slice().sort((a,b)=>b.paid-a.paid)||[];
  const liable=evt?.pays?.find(x=>x.goBak);
  const foe=r.type==='ghostStop'?snap(g,r.ghost):snap(g,winners[0]?.i);
  const back=whole(events.find(e=>e.t==='lotto')?.back);
  const amount=r.type==='lotto'?whole(r.win)+back+whole(r.fee)-whole(r.stake):r.type==='ghostStop'?-paid:r.type==='stop'?whole(r.sum):whole(r.gaepyeong);
  Object.assign(book,{done:true,type:r.type,why:r.why,score:r.score?.total??r.myScore??0,own:r.score?.own,base:r.score?.base,mult:r.score?.mult,final:r.score?.final,capped:r.score?.capped,go:p.go,
    amount,debt:whole(r.debt),goPayer:liable?snap(g,liable.i):null,goPaid:whole(liable?.paid),closing:g.nyang,award:whole(r.bokAward?.total),baseBok:r.bokAward?.base,winBok:r.bokAward?.bonus,bust:whole(r.bankrupt),count:evt?.pays?.length,cover:whole(r.supplement),source:whole(r.collected),
    back,soldN:r.soldCards?.length,rank:r.rank,fee:r.fee,bet:r.stake,win:r.win,foe,duel:r.type==='ghostStop'?paid:winners[0]?.paid,enemyScore:r.type==='ghostStop'?r.score:0,
    rivalCash:r.pool?.paid,rivalN:r.pool?.n,charge:r.charge?snap(g,r.charge.i):null,chargePaid:r.charge?.paid,dokbak:!!r.dokbak,pibak:!!r.pibak,
    factors:(r.score?.mults||[]).slice(0,25).map(x=>[cuts(x.label,22),x.plus||0,x.x]),
    cards:(r.score?.lines||[]).slice(0,8).map(x=>[cuts(x.label,20),x.pts])});
  if(r.type==='stop'&&r.credits?.length)book.credits=r.credits.map(t=>({...t}));
  // 무한 회차를 넘기면 원귀와 목표가 초기화된다. 스톱은 그 전에 남긴 결산을 우선한다.
  const goal=((book.round>=6 || r.finalGoal?.won) ? r.finalGoal : null) || (g.isFinal && g.trial && !g.isTrueYeomra ? g.finalGoal : null);
  if(goal && whole(goal.target) && whole(goal.cash)===goal.cash){
    const cleared=events.some(e=>e.t==='loop'||(e.t==='gameOver'&&e.win));
    const sweep=evt?.pays && evt?.bankrupt ? evt.pays.length===evt.bankrupt.length : !g.aliveCount;
    const raised=book.openTarget>0 ? whole(goal.target-book.openTarget) : 0;
    book.finale={boss:cuts(g.trialBoss?.name),target:goal.target,cash:goal.cash,raised,
      sweep:!!(cleared&&sweep),cleared,toTrue:!!(g.trueYeomraMode&&!cleared),doors:g.stake===5?whole(goal.gates):null};
  }
  delete book.openTarget;
  // 스톱 정산 이벤트에 확정된 장부만 묶는다. 다음 판의 단가나 명부를 거꾸로 적용하지 않는다.
  if(Array.isArray(evt?.pays)){
    book.rate=evt.rate??g.rate;
    book.receipts=evt.pays.map(x=>[x.i+1,whole(x.paid),whole(x.cover),
      (x.pibak?1:0)|(x.gwangbak?2:0)|(x.goBak?4:0)|(x.axe?8:0),g.town?soul(g.ghosts[x.i]):null]);
    book.debt=whole(evt.debt);
    book.source=evt.pays.reduce((sum,x)=>add(sum,x.paid),0);
  }
  if(r.type==='stop'&&g.shop&&!g.over&&!g.isFinal&&typeof g.leavePreview==='function'){
    const b=g.leavePreview();
    if(!b.piggy&&!b.help&&!b.short&&Number.isSafeInteger(b.rent)&&b.rent>=0&&
       Number.isSafeInteger(b.left)&&b.left>=0&&book.closing-b.rent===b.left){
      book.nextEntry={rent:b.rent,left:b.left};
    }
  }
  if(r.type==='stop'&&Number.isSafeInteger(r.score?.pi)&&r.score.pi>=0)book.endPi=r.score.pi;
  finishLedger(meta,book);
  delete book.tail;
  book.turns=book.turns.slice(-TURNS);
  const old=Array.isArray(g.recentHands)?g.recentHands:[];
  g.recentHands=[...old.slice(1-HANDS),book];
  delete p.trace;
  return sweep;
}
