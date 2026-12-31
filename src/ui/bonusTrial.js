// 선물을 고르기 전에 보는 한 수. 도전과 분리한 연습판에서 실제 손패 처리 경로를 쓴다.
// 비교를 위해 같은 시드로 손패를 받고, 그중 한 장은 지정한 보너스패로 대신한다.
import { Game, piCount, cardPiValue } from '../engine.js?v=r310';
import { BONUS_BY_ID, CHAIN } from '../data/bonus.js?v=r310';

export function trialDeal(id, collection = [], example = 0, afterGo = false) {
  const b = BONUS_BY_ID[id];
  if (!b || b.lent) throw new RangeError('선물로 받을 수 없는 패');
  const have = [...new Set(collection)].filter(k => k !== id && BONUS_BY_ID[k] && !BONUS_BY_ID[k].first && !BONUS_BY_ID[k].lent);
  const g = new Game({ seed: '선물연습-' + example, runs: 15, wins: 9, guardian: 'halmi', town: false, bonus: [] });
  g.startRound();
  if (g.pan.phase === 'choice') g.chooseFight();
  const p = g.pan;
  p.phase = 'play';
  p.go = afterGo ? 1 : 0;
  // 길잡이를 시연할 때만 그 한 장을 지정한다. 일반패 시연에는 가진 길잡이 한 장과 실제 묶음 수를 반영한다.
  g.lead = b.first ? id : g._pickLead(collection);
  g.bonusDeck = g._pickBonus(b.first ? have : [...have, id]);
  if (!b.first && !g.bonusDeck.includes(id)) g.bonusDeck[g.bonusDeck.length-1] = id;
  p.bonus = g._bonusPile().filter(k => k !== id);
  const give = key => {
    const k=p.hand.findLastIndex(c=>c.month&&!c.bonus);
    if (k < 0) return null;
    p.deck.unshift(p.hand[k].id);
    return p.hand[k]=g._inst(key);
  };
  if (!b.first && g.lead) give(g.lead);
  const card=give(id) || (p.hand[0] = g._inst(id));
  return {g,card};
}

export function trialPlay(id, collection, example, afterGo) {
  const {g,card} = trialDeal(id, collection, example, afterGo);
  const p=g.pan, start=piCount(p), cash=g.nyang, stolen0=p.stolenPi, before=p.bonus.length;
  const floor=new Map(p.floor.filter(c=>!c.hidden).map(c=>[c.uid,c]));
  const value=cards=>cards.reduce((n,c)=>n+(c.type==='pi'?cardPiValue(c,p.piX):0),0);
  // 이 연습판에서만 각 연쇄가 끝나는 순간 국진을 몇 장의 피로 세었는지 보관한다.
  // 열끗 일곱 장을 채우면 이전 연쇄에서 얻은 쌍피도 열끗으로 돌아갈 수 있다.
  const summarize=g._chainSum.bind(g);
  g._chainSum=()=>{
    const sum=summarize();
    const raw=piCount({...p,cap:{pi:p.cap.pi,yeol:[]}});
    return {...sum,guk:start+sum.pi-raw};
  };
  const events=g.playCard(card.uid);
  const links=events.filter(e=>e.t==='link'), next=events.find(e=>e.t==='bonus'&&e.called);
  const who=events.find(e=>e.t==='bonus'&&e.card.uid===card.uid) || { did: [], pi: 0, hit: false };
  // 폭탄은 자동 내기 한 번에 손에서 세 장이 빠진다. 연쇄 수와 장수는 별개다.
  const auto=links.filter(e=>e.kind==='auto').reduce((n,e)=>n+e.cards.length,0);
  const acts=who.did||[], ear=[...BONUS_BY_ID[id].base,...BONUS_BY_ID[id].do].find(d=>d.act==='ear');
  // 같은 월과 그림이 여러 패에 겹친다. 실제로 먹은 바닥패의 uid와 해당 연쇄의 집계만 읽는다.
  const bonusAt=new Map();
  for(const event of events){
    if((event.t==='bonus'&&event.who==='me'||event.t==='bonusWake')&&event.chain>0)
      bonusAt.set(event.chain,event);
  }
  const steps=[];
  let total=0, robbed=0, guk=0;
  for (const e of events) {
    if (e.t==='link') {
      const label=e.kind==='bonus'?BONUS_BY_ID[e.card.id]?.name||'보너스패':e.how==='bomb'?'폭탄':(e.card.month+'월 '+(e.kind==='auto'?'자동':'뒤집기'));
      const matched=e.takes.map(uid=>floor.get(uid)).filter(Boolean);
      const take=matched.map(c=>c.id);
      const playedPi=e.kind==='bonus'?(e.from==='floor'?0:value(e.cards)):take.length?value(e.cards):0;
      for (const uid of e.takes) floor.delete(uid);
      if(e.how==='lay'||e.how==='ppuk')floor.set(e.card.uid,e.card);
      const nextTotal=e.sum?.pi??(total+e.pi), nextRob=e.sum?.stolen??robbed;
      const play=e.kind==='bonus'?bonusAt.get(e.n):null;
      const effect=play&&play.card.uid===e.card.uid&&play.card.own
        ? (play.called?'called':play.hit?'met':'plain') : '';
      steps.push({id:e.card.id,label,chain:e.n,how:e.how,kind:e.kind,from:e.from,effect,
        played:e.cards.map(c=>c.id),take,playedPi,takenPi:value(matched),pi:nextTotal-total,rob:nextRob-robbed,
        guk:(e.sum?.guk??guk)-guk,total:nextTotal});
      total=nextTotal;robbed=nextRob;guk=e.sum?.guk??guk;
    } else {
      const cards=e.t==='bonusCard'?e.cards:e.t==='chainFlip'?[e.card]:[];
      for (const c of cards) if(c?.month) {
        const drawn=e.t==='bonusCard';
        if(!drawn)floor.set(c.uid,c);
        steps.push({id:c.id,label:c.month+'월 '+(drawn?'받기':'뒤집기'),chain:0,
          how:drawn?'draw':e.how,kind:drawn?'draw':'flip',played:[c.id],take:[],playedPi:0,takenPi:0,pi:0,rob:0,guk:0,total});
      }
    }
  }
  const frames=steps.slice(0,3);
  const stolen=(p.stolenPi-stolen0)*p.piX, pi=piCount(p)-start;
  const rest=pi-who.pi-stolen, more=links.length-frames.filter(f=>f.chain).length;
  // 폭탄처럼 일부만 피를 내거나 여러 번 뜯길 수 있다. 실제로 똑같이 낸 경우에만 인원 × 장수로 표시한다.
  const paid = new Map();
  for (const e of events) if (e.t==='steal') {
    for (const {i,n} of e.hits) paid.set(i,(paid.get(i)||0)+n*p.piX);
  }
  const each=paid.values().next().value;
  const even=paid.size && paid.size*each===stolen && [...paid.values()].every(n=>n===each);
  const take=even ? '백귀 '+paid.size+'명 × '+each+'장' : '강탈 '+stolen+'장';
  const parts=['낸 패 '+who.pi+'장',...(rest?['추가 '+rest+'장']:[]),...(stolen?[take]:[])];
  let note='';
  if (card.first) {
    if (next) note=BONUS_BY_ID[next.card.id].name+'의 피와 연쇄만 받았다. 그 패의 능력은 발동하지 않는다.';
    else if (!before) note='부를 패가 없어 자동으로 화투를 냈다.'+(stolen&&links.some(e=>e.mark?.includes('steal'))?' 더미가 비어 연쇄 보상이 강탈로 바뀌었다.':' 짝이 맞으면 계속 이어진다.');
    else note='부르기에 실패하면 낼 수 있는 화투 한 장이 대신 나간다.';
  } else if (!who.hit) {
    const cond=({go:'고를 부른 뒤',made:'고도리 완성 뒤',robbed:'같은 차례에 강탈한 뒤'})[BONUS_BY_ID[id].when.if];
    note='지금은 기본 효과만 발동한다. '+(cond||'조건을 채운 뒤')+'에 내면 추가 효과가 붙는다.';
  } else if (stolen && g.nyang!==cash) note='강탈 외에 '+(g.nyang-cash).toLocaleString('ko-KR')+'냥도 더 받았다.';
  else if (stolen) note='강탈 '+(p.steals-p.steal0||p.steals)+'회로 백귀에게서 피 '+stolen.toLocaleString('ko-KR')+'장을 빼앗았다.';
  else if (acts.some(a=>a.act==='twin')) note='다음에 터지는 보너스패의 능력이 두 번 발동한다.';
  else if (acts.some(a=>a.act==='nextPi')) note='다음에 내는 보너스패의 피가 '+p.nextPi+'배로 늘어난다.';
  else if (acts.some(a=>a.act==='back'&&!a.n)) note='아직 쓴 보너스패가 없어 되돌릴 패가 없다.';
  else if (ear) note='이번 차례에만 이어지는 효과다. 이 예시에서는 최대 '+Math.max(CHAIN.earMin,g.setTimes(BONUS_BY_ID[id].set))+'번 발동한다.';
  else if (g.nyang!==cash) note='이번 한 수로 '+(g.nyang-cash).toLocaleString('ko-KR')+'냥을 더 받았다.';
  else if (auto) note='화투 '+auto+'장이 자동으로 나갔다. 짝이 맞으면 바닥패도 함께 먹는다.';
  else if (acts.some(a=>a.act==='gather')) note='같은 달을 모아 석 장이 되면 바닥에 짝이 있을 때 폭탄이 나간다.';
  else note='패가 움직인 횟수가 연쇄다. 손패와 바닥패에 따라 결과가 달라진다.';
  return { steps, frames, note, pi, stolen, rest, parts, more, lead:g.lead, count:links.length, base:who.pi, auto, called:next?.card.id||null, active:who.hit, pile:before };
}


// 전체 결과는 전체 보기에서만 사용한다. 강탈도 이 고리에 붙은 수만 읽는다.
export function bonusStepNote(f){
  const card=BONUS_BY_ID[f.id];
  const condition=({go:'고를 부르기 전',made:'고도리를 모으기 전',robbed:'이번 차례에 강탈하기 전'})[card?.when?.if];
  const reason=f.effect==='called'?'길잡이가 불러 피와 연쇄만 보탰다. 이 패의 능력은 쓰지 않았다.'
    :f.effect==='plain'?(condition?condition+'이라 기본 효과만 썼다.':'추가 조건을 못 채워 기본 효과만 썼다.')
    :f.effect==='met'&&card?.first?'길잡이가 같은 묶음부터 찾는다. 부른 패는 피와 연쇄만 보탠다.'
    :f.effect==='met'&&card?.when?.if==='go'?'고를 불러 기본 효과에 추가 효과도 붙었다.'
    :f.effect==='met'&&card?.when?.if==='made'?'고도리를 완성해 추가 효과도 붙었다.'
    :f.effect==='met'&&card?.when?.if==='robbed'?'이번 차례에 먼저 강탈해 추가 효과도 붙었다.'
    :f.from==='floor'?'바닥에서 깨어난 패다. 이미 받은 피는 다시 세지 않는다.'
    :f.kind==='bonus'?'보너스패 한 장이 연쇄에 더해졌다.'
    :'이번에 움직인 패와 얻은 피를 따로 센다.';
  return reason+(f.rob>0?' 이 고리에서 피 '+f.rob+'장을 강탈했다.':'');
}
