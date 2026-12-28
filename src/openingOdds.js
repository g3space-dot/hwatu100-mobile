// 첫손을 나눌 당시의 조건만 사용한다. 남은 더미나 이후에 바뀐 부적으로 다시 계산하지 않는다.
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=100;
export function fullOpening(rule) {
  if(!rule)return null;
  const {pile,seats,p,cap,extra}=rule;
  if(![pile,seats,cap,extra].every(valid)||cap>pile||cap>seats||
     !Number.isFinite(p)||p<0||p>1)return null;
  if(pile===0)return {probability:1,label:'100%',reason:'길잡이 한 장만 편성'};
  if(cap<pile)return {probability:0,label:'0%',reason:'추첨 대상 '+pile+'장 중 최대 '+cap+'장'};
  const need=pile-extra;
  if(need<=0)return {probability:1,label:'100%',reason:'요령이 남은 패를 채워 줌'};
  // 자리가 하나 늘 때마다 추첨으로 받은 장수의 분포를 갱신한다. 마지막 칸은 필요 장수 이상이다.
  const bins=Array(need+1).fill(0);
  bins[0]=1;
  for(let i=0;i<seats;i++){
    bins[need]+=bins[need-1]*p;
    for(let k=need-1;k>0;k--)bins[k]=bins[k]*(1-p)+bins[k-1]*p;
    bins[0]*=1-p;
  }
  const probability=Math.min(1,bins[need]);
  const pct=probability*100;
  const label=p===0?'0%':p===1?'100%':pct<0.1?'0.1% 미만':pct>99.9?'99.9% 초과':'약 '+Number(pct.toFixed(1))+'%';
  const reason=seats+'번 중 '+need+'번 이상 당첨'+(extra?' · 요령 포함':'');
  return {probability,label,reason,need};
}
