import { shopBudget } from './shopBudget.js?v=r319';
import { countOf, echoTarget, isOf, millFood } from '../talismans.js?v=r319';

function discount(list) {
  const times=countOf(list,'nojat');
  const direct=list.filter(t=>!t.asleep && isOf(t,'nojat')).length;
  return {times,copied:times-direct};
}

// 굿당에서 이미 보이는 부적만 비교한다. 다음 리롤과 단지 속은 열어 보지 않는다.
function millMeals(list) {
  return list.flatMap((t,i)=>isOf(t,'millstone')?[t.uid+'>'+ (millFood(list,i)?.uid??'-')]:[]).join(',');
}
function affordableMove(g) {
  const list=g.talismans, meals=millMeals(list);
  let best=null;
  for(const [from,t] of list.entries()){
    if(t.id!=='echo'||t.asleep)continue;
    for(let to=0;to<list.length-1;to++){
      if(from===to)continue;
      const next=list.slice();
      next.splice(from,1);next.splice(to,0,t);
      const target=next[echoTarget(next,to)];
      if(!target||(!isOf(target,'nojat')&&!isOf(target,'piggy'))||millMeals(next)!==meals)continue;
      const b=shopBudget(Object.assign(Object.create(g),{talismans:next}));
      if(b.short||b.help||b.after===null)continue;
      if(!best||b.after>best.budget.after)
        best={kind:'move',uid:t.uid,from,to,target:target.id,budget:b,discount:discount(next)};
    }
  }
  return best;
}

// 부적을 뗀 뒤 복전, 남은 칸과 할인 효과를 함께 확인한다. 혼 계약서는 다른 칸을 먼저 비우고 판다.
// 주머니와 판은 사본으로만 건드린다. 이 과정에서 구매·리롤·난수 호출은 없다.
function purchase(g,it,index){
  const cost=it.free?0:it.price;
  if(g.owns(it.id))return null;
  const list=g.talismans;
  const order=list.filter(t=>g.sellPrice(t.uid)>=0)
    .sort((a,b)=>Number(isOf(a,'soulbond'))-Number(isOf(b,'soulbond')));
  if(g.bok+order.reduce((n,t)=>n+g.sellPrice(t.uid),0)<cost)return null;
  let best=null;
  function visit(copy,at,sold){
    if(best && best.sold.length<sold.length)return;
    if(copy.bok>=cost && copy.talismans.length<copy.slots){
      const budget=shopBudget(copy,it);
      if(budget.after!==null && !budget.help && (!best || best.sold.length>sold.length ||
        (best.sold.length===sold.length && budget.after>best.budget.after))){
        best={kind:'buy',index,id:it.id,cost,sold,budget,discount:discount([...copy.talismans,{id:it.id}])};
      }
      return;
    }
    for(let i=at;i<order.length;i++){
      const t=order[i], balance=copy.bok;
      const next=Object.assign(Object.create(g),{nyang:copy.nyang,bok:balance,
        pan:{phase:'ended'},talismans:copy.talismans.slice()});
      if(next.sellTalisman(t.uid).ok)visit(next,i+1,[...sold,{uid:t.uid,id:t.id,bok:next.bok-balance}]);
    }
  }
  visit(g,0,[]);
  return best;
}

export function rentPlan(g) {
  if(g.over||!g.shop||g.shop.jar||g.isFinal||g.bok==null||g.pan?.phase!=='ended')return null;
  if(shopBudget(g).after!==null)return null;
  const move=affordableMove(g);
  if(move)return move;
  const plans=[];
  for(const [i,it] of g.shop.items.entries()){
    if(it.sold||!['talisman','relic'].includes(it.kind)||!['taxfree','nojat','thread','iou'].includes(it.id))continue;
    const plan=purchase(g,it,i);
    if(plan)plans.push(plan);
  }
  plans.sort((a,b)=>a.sold.length-b.sold.length||Number(a.budget.revived)-Number(b.budget.revived)||a.cost-b.cost);
  return plans[0]??null;
}

