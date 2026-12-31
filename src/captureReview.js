import { CARD_BY_ID, MONTH_NAMES } from './data/cards.js?v=r334';

// 공개된 획득 사건의 uid만 사용한다. 낸 패와 같은 그림이라도 별개 패일 수 있다.
export function capturePairs(events) {
  const at=events.findIndex(e=>e.t==='play');
  if(at<0)return [];
  const p=events[at];
  let flip,got;
  for(let i=at+1;i<events.length;i++){
    const e=events[i];
    if(e.t==='play')break;
    if(e.t==='flip'&&!flip)flip=e;
    if(e.t==='capture'){got=e.cards;break;}
  }
  if(!Array.isArray(got)||!got.length||flip?.kind==='ppuk')return [];
  const earned=new Map(got.map(c=>[c.uid,c]));
  const sources=new Map();
  for(const c of p.cards||[])sources.set(c.uid,p.split?'split':'hand');
  if(flip?.card)sources.set(flip.card.uid,'flip');
  for(const id of [...(p.targets||[]),...(flip?.targets||[])])if(!sources.has(id))sources.set(id,'floor');
  const months=new Map();
  for(const [uid,source] of sources){
    const c=earned.get(uid);
    if(!c||!Number.isSafeInteger(uid)||c.hidden||c.faceless||CARD_BY_ID[c.id]?.month!==c.month||!c.month)continue;
    if(!months.has(c.month))months.set(c.month,[]);
    months.get(c.month).push([source,c.id]);
  }
  return [...months.values()].filter(group=>group.length>1 && group.length<=12 &&
    group.some(([s])=>s!=='floor') && new Set(group.map(([s])=>s)).size>=2).slice(0,2);
}

// 합계가 실제로 일치할 때만 누구에게 몇 장씩 받았는지 덧붙인다.
export function directHaul(events) {
  const charges=events.filter(e=>e.t==='steal'&&e.total>0);
  if(charges.length!==1)return null;
  const {hits,kind,total,chained,seized}=charges[0];
  if(chained||seized||!Array.isArray(hits)||!hits.length||hits.length>99||
     !hits.every(h=>Number.isInteger(h.i)&&h.i>=0&&h.i<99&&Number.isSafeInteger(h.n)&&h.n>0)||
     new Set(hits.map(h=>h.i)).size!==hits.length||hits.reduce((s,h)=>s+h.n,0)!==total)return null;
  const info={kind,people:hits.length}, draw=charges[0].bombDraw;
  if(kind==='bomb'&&draw?.baseTaken===total&&total===hits.length&&
     validDraw(draw,hits.length))info.draw={eligible:draw.eligible,pct:draw.pct};
  return info;
}
function validDraw(draw,people){
  return Number.isInteger(draw?.eligible)&&draw.eligible>=people&&draw.eligible<=99&&
    Number.isInteger(draw.pct)&&draw.pct>0&&draw.pct<100;
}

const origin={hand:'손',split:'분열',flip:'뒤집기',floor:'바닥'};
export function readPairs(t) {
  if(!Array.isArray(t?.pairs))return [];
  const result=[];
  for(const pair of t.pairs.slice(0,2)){
    if(!Array.isArray(pair)||pair.length<2||pair.length>12)continue;
    let month=0,ok=true;
    const groups=new Map();
    for(const a of pair){
      if(!Array.isArray(a)||!Object.hasOwn(origin,a[0])||typeof a[1]!=='string'){ok=false;break;}
      const [s,id]=a,def=CARD_BY_ID[id];
      if(!def?.month||month&&month!==def.month){ok=false;break;}
      month=def.month;
      if(!groups.has(s))groups.set(s,{source:s,label:origin[s],cards:[]});
      groups.get(s).cards.push(def);
    }
    if(!ok||groups.size<2)continue;
    const parts=[...groups.values()];
    const title=month+'월 '+MONTH_NAMES[month];
    const formula=parts.map(x=>x.label+' '+x.cards.length+'장').join(' + ');
    const lead=t.direct, isBomb=groups.has('split')||groups.get('hand')?.cards.length===3;
    const linked=isBomb&&lead?.kind==='bomb'||t.kind==='jjok'&&lead?.kind==='jjok'&&groups.has('hand')&&groups.has('flip')||
      t.kind==='ttadak'&&lead?.kind==='ttadak'&&pair.length>=4;
    const charged=linked&&Number.isSafeInteger(lead.people)&&lead.people>0&&lead.people<=99&&
      Number.isSafeInteger(t.steals)&&t.steals>=lead.people&&t.haul?.taken===t.steals&&t.haul.count===1;
    const why=isBomb?(groups.has('split')?'분열 폭탄':'폭탄'):linked?(t.kind==='jjok'?'쪽':'따닥'):'같은 달';
    const payoff=charged?'백귀 '+lead.people+'명에게서 피 '+t.steals+'장 강탈':'같은 달 '+pair.length+'장 획득';
    const reason=charged&&isBomb&&lead.people===t.steals&&validDraw(lead.draw,lead.people)
      ? '피 있는 '+lead.draw.eligible+'명 · 각 '+lead.draw.pct+'%로 1장씩' : '';
    result.push({title,formula,why,payoff,parts,charged,reason});
  }
  return result;
}

