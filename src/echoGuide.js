// 장착한 순서만 읽는다. 대상과 배수는 실제 판정과 같은 자료를 쓴다.
import { echoTarget, millFood } from './talismans.js?v=r325';
import { TALISMAN_BY_ID, TV } from './data/relics.js?v=r325';
import { SINMUL_BY_ID } from './data/growth.js?v=r325';

const data=t=>TALISMAN_BY_ID[t.id]||SINMUL_BY_ID[t.id];
const slot=(list,i)=>(i+1)+'번 '+data(list[i]).name;

export function echoState(list,i){
  const t=list[i];
  if(t?.id!=='echo')return null;
  if(t.asleep)return {target:-1,badge:'잠듦',text:'메아리가 잠들어 복제 중지'};
  const target=echoTarget(list,i);
  if(target>=0)return {target,badge:'→'+(target+1)+'번',
    text:slot(list,target)+' 복제 중 · 메아리 ×'+TV.echo.x};
  // 복제 불가 사유만 구분한다. 이어진 메아리 사이에 잠든 칸이 있으면 그 자리에서 막힌다.
  const j=list.findIndex((o,k)=>k>i&&(o.id!=='echo'||o.asleep));
  if(j<0)return {target,badge:'대기',text:i===list.length-1?'오른쪽이 비어 복제 대기':'오른쪽에 메아리만 있어 복제 대기'};
  const other=list[j],name=slot(list,j);
  if(other.asleep)return {target,badge:'대기',text:name+' 잠듦 · 복제 중지'};
  const kind=data(other).rarity===4?'금기':'소모성';
  return {target,badge:'불가',text:name+' · '+kind+' 부적은 복제 불가'};
}

// 움직이는 봉인과 맷돌의 소모 대상이 바뀔 때는 한 칸 안내를 생략한다.
// 실제 보유 배열을 바꾸지 않고, 옮긴 뒤의 대상만 알려 준다.
export function echoMove(list,i){
  if(list[i]?.id!=='echo'||list.some(o=>o.asleep)||echoTarget(list,i)>=0)return '';
  for(const delta of [-1,1]){
    const k=i+delta;
    if(!list[k])continue;
    const after=list.slice();
    [after[k],after[i]]=[after[i],after[k]];
    const j=echoTarget(after,k);
    if(j<0||list.some((m,a)=>m.id==='millstone'&&millFood(list,a)!==millFood(after,after.indexOf(m))))continue;
    if(list.some((m,a)=>m.id==='echo'&&a!==i&&echoTarget(list,a)>=0&&
      list[echoTarget(list,a)]!==after[echoTarget(after,after.indexOf(m))]))continue;
    return (delta<0?'왼쪽':'오른쪽')+' 한 칸 옮기면 '+data(after[j]).name+' 복제';
  }
  return '';
}
