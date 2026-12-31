// 굿당에서 진열 부적과 비법을 지난 패로 비교한다. 배치 시험은 trialPlaces에 남겨 둔다.
import { trialScorer } from './trial.js?v=r340';
import { isOf } from './talismans.js?v=r340';

// 엔진의 실제 sellTalisman·buy에서 쓰는 영역만 분리한다. 패, 백귀, 난수는 건드리지 않는다.
// 부적의 성장, 피 환산, 진열 가격, 지갑, 통계, 새 부적 번호는 반드시 사본 안에서만 바뀐다.
function counter(game) {
  return Object.assign(Object.create(Object.getPrototypeOf(game)),game,{
    books:{...game.books},
    feats:{...(game.feats||{})},
    samhapDone:{...(game.samhapDone||{})},
    specials:Array.isArray(game.specials)?game.specials.slice():[],
    talismans:game.talismans.map(t=>({...t})), stats:{...game.stats}, _grown:new Set(),
    pan:{...game.pan}, shop:{...game.shop,items:game.shop.items.map(it=>({...it}))}
  });
}
function better(a,b){
  return !b||a.total>b.total||a.total===b.total&&(
    Number(!!a.out)<Number(!!b.out)||!!a.out===!!b.out&&a.balance>b.balance);
}

// 실타래와 혼 계약서(합굿한 신물 포함), 갚을 돈이 있는 부적은 직접 고를 수만 있다.
const guarded=t=>t&&(!!t.debt||isOf(t,'thread')||isOf(t,'soulbond'));

export function compareOffers(game,pan=game.pan) {
  const items=game.shop?.items||[], offers=[], exchanges=[], lessons=[];
  const result={offers,exchanges,lessons,pick:null};
  if(!game.talismans||!items.length||game.shop.jar||game.over||game.pan?.phase!=='ended')return result;
  const list=game.talismans, full=list.length>=game.slots;
  const was=pan?.cap?trialScorer(game,pan)(list).total:0;
  // 한 판에만 잘 맞았던 비법이 오래 쓸 부적보다 앞서지 않게 한다.
  let bestBook=null;
  for(const [index,item] of items.entries()){
    const book=item.kind==='book';
    if(item.sold||(!book&&(!['talisman','relic'].includes(item.kind)||game.owns(item.id))))continue;
    const swap=!book&&full&&item.id!=='soulbond';
    if(!was&&!swap)continue;
    const summary=swap?{viable:[],gap:null}:null;
    if(swap)exchanges[index]=summary;
    const rows=swap?list:[null];
    let best=null;
    for(const [pos,out] of rows.entries()){
      const copy=counter(game);
      if(out){
        if(!copy.sellTalisman(out.uid).ok||copy.talismans.length>=copy.slots)continue;
        const gap=Math.max(0,(item.free?0:item.price)-copy.balanceFor(item));
        if(gap>0)summary.gap=Math.min(summary.gap??Infinity,gap);
      }
      if(!copy.buy(index).ok)continue;
      const rent=copy.leavePreview(),balance=copy.balanceFor(item);
      if(out)summary.viable.push({pos,uid:out.uid,guarded:guarded(out),balance,rent});
      if(!was||guarded(out))continue;
      const worn=copy.talismans;
      const score=trialScorer(copy,pan===game.pan?copy.pan:pan);
      const scored=score(worn),total=scored.total;
      if(book){
        // 구매로 자라는 부적이 있어도 지난 판에 해당 족보가 없으면 비법의 효과로 알리지 않는다.
        const active=scored.lines.some(row=>row.key==='bk_'+item.id);
        lessons[index]={active,was,total,rent,balance};
        if(!active)continue;
      }
      if(rent.short||rent.help||total<=was*1.05)continue;
      const plan={index,was,total,out,pos:book?null:out?pos:worn.length-1,position:book?null:worn.length,
        balance,rent,x:total/was,plain:total};
      if(!better(plan,best))continue;
      if(item.ed)plan.plain=score(worn.map((t,i)=>i===worn.length-1?{...t,ed:null}:t)).total;
      best=plan;
    }
    if(!best)continue;
    offers[index]=best;
    if(book){
      if(full&&better(best,bestBook))bestBook=best;
    }else if(better(best,result.pick))result.pick=best;
  }
  result.pick??=bestBook;
  return result;
}

