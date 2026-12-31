// 비교할 때마다 새 연습판에서 같은 쪽과 같은 상대의 스톱을 따로 계산한다.
// 실제 진행의 손패, 다음에 나올 패, 백귀의 기록이나 난수는 읽지 않는다.
import { Game, piCount, calcScore } from './engine.js?v=r328';
import { isOf, countOf } from './talismans.js?v=r328';

// 굿당 쪽지와 승부첩은 같은 패, 같은 자리, 같은 부적 효과로 비교한다.
export function trialScorer(game,pan){
  const env=game._env();
  return list=>calcScore(pan,list,{...env,
    half:game._rule('halfMult')&&!countOf(list,'strawdoll'),
    slots:Math.max(list.length,game._slotsWith(list.some(t=>isOf(t,'soulbond'))))
  });
}

export function trialWorth(game,pan,list,item){
  const score=trialScorer(game,pan), was=score(list);
  if(!was.base||!was.total)return null;
  const choices=trialPlaces(game,list,item);
  // 빈칸이 있으면 실제 구매 직후처럼 맨 뒤에 붙인다. 교체일 때만 자리별로 견준다.
  const candidates=choices[0].out?choices:[choices.at(-1)];
  let best;
  for(const plan of candidates){
    if(plan.blocked)continue;
    const total=score(plan.list).total;
    if(!best||total>best.total)best={...plan,total};
  }
  if(!best||best.total<=was.total*1.05)return null;
  const plain=item.ed?score(best.list.map(t=>t.uid===-1?{...t,ed:null}:t)).total:best.total;
  return {x:best.total/was.total,was:was.total,total:best.total,out:best.out,plain,pos:best.pos};
}

// 되돌릴 수 없는 판매 전, 사본에서 같은 순서로 팔고 사 본다.
// 판매는 가능해도 자리가 줄거나 다른 통화가 모자라면 구매가 실패할 수 있다.
export function trialSwap(game, index, uid, pan) {
  const item=game.shop?.items[index];
  if(!item||item.sold||!['talisman','relic'].includes(item.kind))return {ok:false,reason:'진열대에서 새 부적을 다시 골라라'};
  const copy=Game.load(game.serialize());
  if(!copy)return {ok:false,reason:'교체할 부적을 다시 확인해라'};
  const sale=copy.sellTalisman(uid);
  if(!sale.ok)return sale;
  const buy=copy.buy(index);
  if(!buy.ok)return buy;
  const worn=copy.talismans;
  const report={ok:true,position:worn.length,balance:copy.balanceFor(item),rent:copy.leavePreview()};
  if(pan?.cap){
    report.was=trialScorer(game,pan)(game.talismans).total;
    report.total=trialScorer(copy,pan)(worn).total;
  }
  return report;
}

// 진열 부적 하나를 어느 칸에 둘지 비교한다. 모두 시험 직전의 같은 순서에서 출발한다.
// 칸이 찼으면 그 자리를 바꾸고, 빈칸이 있으면 나머지 순서를 지킨 채 끼워 넣는다.
export function trialPlaces(game, basis, item) {
  const swap = basis.length >= game.slots && item.id !== 'soulbond';
  return Array.from({length:basis.length + (swap ? 0 : 1)}, (_, pos) => {
    const out = swap ? basis[pos] : null;
    if (out?.id === 'soulbond' && basis.length > game._slotsWith(
      basis.some((t,i) => i !== pos && isOf(t,'soulbond')))) return {pos, out, blocked:true};
    const list = basis.slice();
    list.splice(pos, swap ? 1 : 0, {id:item.id, uid:-1, ed:item.ed||null, n:0, paid:item.price});
    return {pos, out, list};
  });
}

function table(list) {
  const g=new Game({seed:'부적연습'});
  g.startRound();
  if(g.pan.phase==='choice')g.chooseFight();
  // 시작 시에 얻는 혜택은 제외한다. 비교하는 값은 현재 배치가 사건 하나에 주는 효과다.
  g.talismans=list.map((t,i)=>({...t,uid:i+1}));
  g._sync();
  g.nyang=10000;
  g.pan.dbl=1;
  return g;
}

export function tryTactics(list,times=1) {
  const g=table(list), hits=[];
  for(const foe of g.alive)foe.pi=5;
  const timesPlayed=times===3?3:1;
  for(let i=0;i<timesPlayed;i++)g._steal(hits,'jjok');
  const taken=hits.filter(x=>x.t==='steal');
  const score=g.score(),left=g.askBlock()?.left||0;
  const example=table(list), opp=example.alive[0];
  Object.assign(opp,{pi:19,cp:19,ct:0,cy:0,c9:0,cg:0,cr:0,cs:0,go:0,warn:2,stun:0,took:[]});
  opp.score=example._ghostScore(opp);
  const need=example.ghostNeed(opp), mine=piCount(example.pan);
  const loss=go=>{
    example.pan.go=go;
    if(need>opp.score)return {short:need-opp.score};
    const guard=example.guardBy(), bill=example.ghostPay(opp);
    return {guard,pay:bill.pay,pibak:bill.pibak,dokbak:bill.dokbak};
  };
  return {count:g.aliveCount,raw:taken.flatMap(x=>x.hits).reduce((s,x)=>s+x.n,0),pi:taken.reduce((s,x)=>s+x.total,0),points:score.total,left,bell:!left&&!!g.cnt('bell7'),mine,need,score:opp.score,before:loss(0),go:loss(1)};
}
