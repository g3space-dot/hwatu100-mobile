// 공개된 패 자체가 만드는 족보만 따진다. 뒤집기·강탈·연계는 다음에 일어난다.
import { calcScore } from './engine.js?v=r325';
import { CARD_BY_ID } from './data/cards.js?v=r325';
import { isSplitBonus } from './data/bonus.js?v=r325';

const known=c=>c&&!c.hidden&&!c.faceless&&Object.hasOwn(CARD_BY_ID,c.id)&&CARD_BY_ID[c.id].month===c.month;
const lines=sc=>new Map(sc.lines.filter(x=>!x.relic).map(x=>[x.key,x]));
const zones=['gwang','yeol','tti','pi'];

export function captureOnly(g,cards,before=g.score()){
  if(!cards.length||!cards.every(known))return null;
  const p=g.pan, cap=Object.fromEntries(zones.map(k=>[k,p.cap[k].slice()]));
  for(const c of cards) {
    if(!zones.includes(c.type))return null;
    cap[c.type].push(c);
  }
  const sc=calcScore({...p,cap},g.relics);
  const old=lines(before), now=lines(sc), changed=[];
  for(const key of new Set([...now.keys(),...old.keys()])){
    const from=old.get(key), to=now.get(key);
    const pts=(to?.pts||0)-(from?.pts||0);
    if(pts)changed.push({key,label:(to||from).label,pts});
  }
  const counts={};
  for(const k of zones) {
    const n=k==='pi'?sc.pi-before.pi:cap[k].length-p.cap[k].length;
    if(n)counts[k]=n;
  }
  return {before:before.own,after:sc.own,gain:sc.own-before.own,changed,counts,
    cards:cards.map(c=>({id:c.id,type:c.type,piValue:c.piValue,inscribed:!!c.inscribed}))};
}

// 단추의 순서와 실제 바닥패 번호를 유지한다. 이름이 같은 다른 패로 바꾸지 않는다.
export function splitOptions(g,card){
  if(!g?.pan||g.pan.phase!=='play'||g.over||!card||card.faceless||card.hidden||!isSplitBonus(card.id)||
    !g.pan.hand.some(x=>x.uid===card.uid&&x.id===card.id&&!x.faceless&&!x.hidden)||g.tied(card.uid))return [];
  const before=g.score();
  return g.bojagiTargets().filter(known).map(c=>{
    const trio=g.splitTrio(c,true);
    return {uid:c.uid,month:c.month,view:captureOnly(g,[...trio,c],before)};
  }).filter(x=>x.view);
}
// 뒤집기에 따라 뻑이 날 수 있는 한 장 내기에는 점수를 약속하지 않는다.
export function openBomb(g,c) {
  const p=g?.pan;
  if(!p||p.phase!=='play'||g.over||!known(c)||g.tied(c.uid)||
    !p.hand.some(x=>x.uid===c.uid&&x.id===c.id)||p.hand.some(x=>x.faceless||x.hidden)||p.floor.some(x=>x.hidden||x.faceless))return null;
  const prev=g.preview(c.uid,{odds:false});
  if(!prev?.bomb||!prev.handUids?.length||!prev.targets.length)return null;
  const hand=prev.handUids.map(u=>p.hand.find(x=>x.uid===u));
  const floor=prev.targets.map(u=>p.floor.find(x=>x.uid===u));
  return captureOnly(g,[...hand,...floor]);
}

