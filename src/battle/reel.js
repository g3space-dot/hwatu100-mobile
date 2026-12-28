// 한 판에 딱 한 번. 마지막 배수 상승을 소리와 함께 표시할 때 쓰는 눈금이다.
// 큰 수에서도 앞뒤는 1칸씩 움직이고, 중간만 건너뛴다. 마지막은 실제 값 그대로다.
export function reelSteps(from,to){
  if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to<=from)return [];
  const first=Math.floor(from)+1,last=Math.ceil(to)-1,values=[];
  const push=v=>{if(v>(values.at(-1)??from)&&v<to)values.push(v)};
  if(to<=Number.MAX_SAFE_INTEGER){
    if(last-first<23){
      for(let k=0;k<=last-first;k++)push(first+k);
    }else{
      for(let k=0;k<5;k++)push(first+k);
      const lo=first+4,hi=last-12;
      for(let k=1;k<=6;k++)push(Math.round(lo+(hi-lo)*k/6));
      for(let k=11;k>=0;k--)push(last-k);
    }
  }
  values.push(to);
  return values.map((value,i)=>{
    const left=values.length-1-i;
    return {value,ms:values.length===1?65:([154,104,68,46,32,25][left]??21),left};
  });
}
export function lastRise(steps){
  let at=-1,previous=1;
  steps.forEach((s,i)=>{if(s.mult>previous)at=i;previous=s.mult});
  return at;
}
