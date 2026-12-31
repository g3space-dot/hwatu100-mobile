// 보스의 다음 행동. 공개 정보만 읽고 무작위 대상은 정해 두지 않는다.
import { TV } from './data/relics.js?v=r303';
import { sealIndex, heatStep, burning } from './trials.js?v=r303';

const periodic=new Set(['hideFloor','flipFloor','swapHand','burnPi','sleepTalisman']);
const guarded=new Set([...periodic,'taxSteal','drown','faceless']);
const regular={
  hideFloor:['바닥 1장 더 가림','보이는 짝부터 잡자'],
  flipFloor:['바닥 최대 2장 교체','노리는 짝은 미리 잡자'],
  swapHand:['손패 1장 교체','아낀 패도 바뀔 수 있어'],
  burnPi:['모은 피 일부 소각','피 말고 광·열끗도 보자'],
  sleepTalisman:['부적 1개 잠듦','잠든 부적은 효과가 없어'],
  taxSteal:['강탈 피 40% 압류','직접 먹은 피는 그대로'],
  drown:['바닥 1장 사라짐','사라지기 전에 짝부터'],
  faceless:['그림 지운 손패','낼 때 정체가 드러나'],
  halfMult:['고도리·단 절반','광과 피는 그대로']
};
function shield(g){
  return Math.max(0,g.cnt('strawdoll')*TV.strawdoll.n-(g.pan.doll||0));
}
function sealed(g){
  const p=g.pan, i=p.sealedSlot;
  if(!g.talismans.length)return '봉인할 부적 없음';
  const next=sealIndex(g,(p.sealTurn??0)+1);
  if(i==null||!g.talismans[i]?.asleep)return '부적을 차례로 봉인';
  return (i+1)+'번 봉인'+(next>=0&&next!==i?' → 다음 '+(next+1)+'번':'');
}
function heat(g){
  const left=3-g.finalGoal.clock;
  const amount=heatStep(g)/1e8;
  return {when:left===1?'이번 수':left+'수 안',urgent:left===1,
    effect:'강탈 없으면 +'+amount+'억냥',counter:'강탈하면 다시 3수'};
}
// 내 점수가 먼저 오른 고·스톱 선택에서는 아직 백귀와 보스의 차례를 치르지 않았다.
export function pendingAttack(g){
  const p=g.pan;
  if(!p?.owed||p.phase!=='gostop'||!g.bossActive)return '';
  const warnings=[];
  for(const {rule} of g.bossRules){
    if(rule==='drown'||(p.turn>0&&p.turn%3===0&&periodic.has(rule))){
      if(rule==='sleepTalisman'&&!g.talismans.some(t=>!t.asleep))continue;
      if(rule==='swapHand'&&!p.hand.some(c=>!c.wild&&!c.curse))continue;
      if(rule==='hideFloor'&&!p.floor.some(c=>!c.hidden))continue;
      if((rule==='drown'||rule==='flipFloor')&&!p.floor.some(c=>!c.ppuk))continue;
      warnings.push(regular[rule][0]);
    }
  }
  if(warnings.length<=shield(g))return '';
  return '고 뒤 '+warnings.join(' · ')+' 위험'+(shield(g)?' (제웅 방어 '+shield(g)+'회)':'');
}

export function bossCue(g,rule){
  const p=g.pan;
  if(!p||p.phase==='ended')return null;
  if(rule==='mustGo'){
    const need=g.needGo(),left=Math.max(0,need-p.go);
    return {when:left?'잠김':'',effect:need?need+'고 후 득점 시 스톱':'고 없이 스톱 가능',
      counter:left?'고 '+left+'번 더 필요':need?'고 횟수 조건 충족':'제웅으로 잠금 해제'};
  }
  if(rule==='iron'){
    const n=g.ironLeft;
    return {when:n?'빗장 '+n:'해제',effect:n?'강탈 '+n+'회 더 차단':'다시 강탈 가능',
      counter:n?'강탈로 빗장 깨기':'이제 피를 뺏을 수 있어'};
  }
  if(rule==='ferry'){
    const n=(p.ferry||[]).filter(uid=>g.tied(uid)).length;
    return {when:'매 차례',effect:n?'이번 수 '+n+'장 묶임':'지금 묶인 패 없음',counter:'후보는 다음 수에 묶일 수 있어'};
  }
  if(rule==='anvil')return {when:'매 차례',effect:sealed(g),counter:'봉인된 부적은 효과가 없어'};
  if(rule==='furnace')return heat(g);
  if(rule==='abyss'){
    const extra=p.trialExtra??g.overtime;
    if(burning(g))return {...heat(g),counter:sealed(g)};
    if(extra)return {when:'연장',effect:sealed(g),counter:'마지막 연장엔 불길 추가'};
    return {when:'문 '+g.finalGoal.gates+'/3',effect:'20억냥마다 한 문',counter:'연장에선 부적 봉인'};
  }
  if(!regular[rule])return null;
  let [effect,counter]=regular[rule],when='',urgent=false;
  if(periodic.has(rule)){
    const owed=p.phase==='gostop'&&p.owed&&p.turn>0&&p.turn%3===0;
    const left=3-p.turn%3;
    urgent=!!owed||left===1;
    when=owed?'고 뒤':left===1?'이번 수':left===2?'다음 수':(p.turn+left)+'수째';
  }
  if(rule==='taxSteal')when='강탈 시';
  if(rule==='drown')when='매 차례';
  if(rule==='sleepTalisman'){
    const i=g.talismans.findIndex(t=>t.asleep);
    if(i>=0)effect=(i+1)+'번 잠듦 · 교대';
    if(!g.talismans.some(t=>!t.asleep)){
      effect=i>=0?(i+1)+'번 부적 잠듦':'잠들 부적 없음';when='';urgent=false;
    }
  }
  if(rule==='faceless'){
    const n=p.hand.filter(c=>c.faceless).length;
    effect=n?'손패 '+n+'장 가려짐':'가려진 손패 없음';
    if(!n)counter='';
  }
  if(rule==='halfMult'&&g.cnt('strawdoll'))return {when:'제웅',effect:'고도리·단 정상 적용',counter:'점수 감소 방어'};
  const left=guarded.has(rule)&&rule!=='faceless'?shield(g):0;
  return {effect,counter,when,urgent,guard:left};
}
