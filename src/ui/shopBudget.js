import { TV } from '../data/relics.js?v=r331';

// 그대로 나가거나 한 건만 거래한 다음의 지갑과 입장 결과. 기존 부족액은 파산 경고와 교체 검사에 쓴다.
// 실제 도전의 부적 배열이나 구매 횟수를 건드리지 않고 leavePreview와 같은 경로로 계산한다.
export function shopBudget(game, item=null, sold=[]) {
  const g=Object.create(game);
  g.talismans=game.talismans.filter(t=>!sold.includes(t.uid));
  for(const uid of sold){
    const v=game.sellPrice(uid);
    if(game.bok==null||v<0)g.nyang+=v;
  }
  if(item){
    g.bought=game.bought+1;
    if(!item.free&&!game.usesBok(item))g.nyang-=item.price;
    if(item.kind==='talisman'||item.kind==='relic'){
      g.talismans.push({uid:-1,id:item.id,ed:item.ed||null,n:0});
      if(item.id==='iou')g.nyang+=TV.iou.ny*g.scale;
    }
  }
  const due=g.leavePreview();
  const revived=due.short&&g.talismans.some(t=>t.id==='thread'&&!t.asleep);
  return {...due,wallet:g.nyang,revived,after:revived?TV.thread.ny*g.scale:due.short?null:due.left};
}

// 리롤은 상품 구매 횟수를 올리지 않는다. 줄어든 냥을 기준으로 복돼지부터 다시 계산한다.
// 새 상품을 뽑지 않아 다음 진열과 난수 상태도 그대로 둔다.
export function rerollBudget(game) {
  const cost=game.rerollCost(), missing=Math.max(0,cost-game.nyang);
  const before=shopBudget(game);
  if(missing)return {cost,missing,before,after:null,warn:false};
  const g=Object.create(game);
  g.nyang=game.nyang-cost;
  const after=cost?shopBudget(g):before;
  return {cost,missing,before,after,
    warn:cost>0 && after.short && !after.revived && after.left<before.left};
}
