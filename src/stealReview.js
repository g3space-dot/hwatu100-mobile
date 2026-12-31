import { piPoints, piCount } from './engine.js?v=r308';

const nat=n=>Number.isSafeInteger(n)&&n>=0;
const num=n=>n.toLocaleString('ko-KR');

// 연계의 link에도 같은 강탈이 있다. 실제 지급 사건만 더하고, 마지막 지급 직후의 셈판을 보관한다.
// 국진이 열끗으로 돌아갈 수 있어 총 피에서 강탈량을 빼서 이전 장수를 만들면 안 된다.
export function stealReview(events) {
  let last, count=0, taken=0;
  for (const e of events) {
    if(e?.t!=='steal'||!e.total)continue;
    if(!nat(e.total)||!nat(taken+e.total))return null;
    last=e; count++; taken+=e.total;
  }
  if(!last||!nat(last.pi)||last.score?.pi!==last.pi||!Array.isArray(last.score.lines))return null;
  const pi=last.pi;
  let base=0, bonus=0;
  for(const l of last.score.lines) {
    if(l?.key==='pi')base=l.pts;
    else if(l?.relic==='overflow'||l?.key==='t_overflow') {
      if(!nat(l.pts)||!nat(bonus+l.pts))return null;
      bonus+=l.pts;
    }
  }
  if(base!==piPoints(pi))return null;
  return {count,taken,pi,base,bonus};
}

export function piReceipt(h) {
  if(!h||![h.count,h.taken,h.pi,h.base,h.bonus].every(nat)||!h.count||!h.taken||
     h.count>h.taken||h.base!==piPoints(h.pi))return '';
  const pts=h.base?'피 '+num(h.base)+'점':'1점까지 '+(10-h.pi)+'장';
  return '총 피 '+num(h.pi)+'장 → '+pts+(h.bonus?' · 부적 +'+num(h.bonus)+'점':'');
}

export function stealLine(turn) {
  const h=turn?.haul;
  if(!h||h.taken!==turn.steals)return '';
  const receipt=piReceipt(h);
  if(!receipt)return '';
  const total='강탈'+(h.count>1?' 성공 '+num(h.count)+'회':'')+' +'+num(h.taken)+'장';
  return total+(h.count>1?' · 마지막 획득 직후 ':' → ')+receipt;
}

export function snapPi(p,t){
  if(!Array.isArray(p?.cap?.pi)||!Array.isArray(p.cap.yeol))return;
  const value=piCount(p);
  if(nat(value))t.afterPi=value;
}

// 국진 전환이나 피 손실도 순변동 그대로 보여준다. 줄마다 다른 수를 강탈로 돌리지 않는다.
export function piTrail(r){
  if(r?.type!=='stop'||r.partial||!nat(r.endPi)||!Array.isArray(r.turns))return;
  const start=r.turns.findLastIndex(t=>t?.steals>0);
  if(start<0)return;
  const last=r.turns[start];
  if(!stealLine(last))return;
  let prev=last.haul.pi;
  const from=prev, changes=[];
  for(let i=start;i<r.turns.length;i++){
    const t=r.turns[i];
    if(!nat(t?.afterPi)||!nat(t.turn))return;
    if(t.afterPi!==prev){
      changes.push({index:i,same:i===start,by:t.afterPi-prev,to:t.afterPi});
      prev=t.afterPi;
    }
  }
  if(prev!==r.endPi)changes.push({index:null,by:r.endPi-prev,to:r.endPi});
  if(changes.length)return {from,to:r.endPi,changes};
}
