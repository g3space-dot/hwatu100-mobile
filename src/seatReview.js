// 입장 순간의 사실을 보관한다. 다음 수에 탈락한 사람을 거꾸로 추정하거나 다른 판에서 가져오지 않는다.
const index=i=>Number.isSafeInteger(i)&&i>=0&&i<99;
const valid=n=>Number.isSafeInteger(n)&&n>0&&n<=99;
const causes=['저승 명부','망나니 칼','시한폭탄'];

export function recordSeats(g,book,events){
  const place=events.findIndex(e=>e.t==='deal');
  if(place>=0&&g.fullSeats&&g.ghosts?.length===99){
    const back=new Set(), seated=new Set(g.ghosts.filter(x=>x.state==='alive').map(x=>x.i));
    for(const e of events.slice(0,place)){
      if(e.t==='revenant')for(const i of e.ids||[])back.add(i);
      if(e.t==='bossBack')back.add(e.id);
      if(e.t==='yeomra'&&e.early===false)back.add(g.ghosts.find(x=>x.bossRound===6)?.i);
    }
    // 인수로 넘어온 게임은 배패 직후의 명부 탈락까지 반영되어 있다.
    for(const e of events.slice(place+1))if(e.t==='ghostOut')for(const i of e.ids||[])seated.add(i);
    if(seated.size&&[...seated].every(index)){
      book.arrived=seated.size;
      if(back.size&&[...back].every(i=>seated.has(i)))book.returned=back.size;
    }
  }
  for(const e of events){
    if(e.t!=='ghostOut'||e.kind!=='dead'||!causes.includes(e.label))continue;
    for(const i of e.ids||[])if(index(i))(book.deadBy??={})[i]=e.label;
  }
}

export function lossReason(book,i){
  if(!index(i))return '';
  const cause=book?.deadBy?.[i];
  if(causes.includes(cause))return cause;
  // 예전 승부첩의 opening에는 1부터 시작하는 자리 번호가 있다.
  return Array.isArray(book?.opening)&&book.opening.includes(i+1)?'저승 명부':'';
}
export function ledgerCount(book){
  const list=book?.opening;
  return Array.isArray(list)&&valid(list.length)&&list.every(valid)&&new Set(list).size===list.length?list.length:0;
}
export function arrivalLine(book,compact=false){
  if(!valid(book?.arrived))return '';
  const n=ledgerCount(book), back=book.returned;
  const show=valid(back)&&back<=book.arrived;
  let txt='백귀 '+book.arrived+'명 입장';
  if(show&&(!compact||!n))txt+=' · '+back+'명 복귀';
  if(n&&n<=book.arrived)txt+=' · '+(compact?'명부':'저승 명부')+'로 '+n+'명 탈락';
  return txt;
}
