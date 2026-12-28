// 길잡이는 판정이 끝난 뒤의 족보와 실제 납부 내역만 읽는다.
const amount = x => Number.isSafeInteger(x) && x >= 0;
const number = x => x.toLocaleString('ko-KR');

// 세 가지까지는 이름을 그대로 남긴다. 그보다 많으면 두 가지와 나머지 합계를 보여 준다.
export function firstPoints(sc, pan) {
  const own = sc.own ?? sc.jokbo;
  const lines = sc.lines.filter(x => !x.relic && x.pts > 0).sort((a,b) => b.pts-a.pts);
  const known = lines.reduce((sum,x) => sum+x.pts,0) === own;
  const named = known ? lines.slice(0,lines.length<=3?3:2) : [];
  const terms = named.map(x => ({label:x.label, pts:x.pts}));
  const rest = own - named.reduce((sum,x) => sum+x.pts,0);
  if (rest>0) terms.push({label:named.length?'나머지':'족보',pts:rest});
  const pi = named.find(x => x.key==='pi');
  const stolen = pi && pan.stolenPi>0 ? pan.stolenPi : 0;
  return {own,terms,stolen,pi:pi?sc.pi:0,piX:pan.piX||1};
}

const marks = [['pibak','피박'],['gwangbak','광박'],['goBak','고박'],['axe','도끼']];

// 부적·박을 다시 계산하지 않는다. 부족분 보전은 해당 자리에 합치고 차용증은 마지막에 뺀다.
export function firstBill(stop) {
  if(!stop?.pays?.length || !amount(stop.sum) || !(stop.rate>0))return null;
  const rows = new Map(), seats=new Set();
  let gross=0, cover=0;
  for(const p of stop.pays){
    if(!p || !amount(p.i)||seats.has(p.i)||!amount(p.paid)||!amount(p.cover??0))return null;
    seats.add(p.i);
    const cash=p.paid+(p.cover??0);
    const label=marks.filter(([key])=>p[key]).map(([,name])=>name).join('·')||'기본';
    const row=rows.get(label) || {label,count:0,each:cash,sum:0};
    if(row.each!==cash)row.each=null;
    row.count++;row.sum+=cash;gross+=cash;cover+=p.cover??0;
    rows.set(label,row);
  }
  const debt=stop.debt??0;
  if(!amount(debt)||!amount(gross)||gross-debt!==stop.sum||cover!==(stop.supplement??0))return null;
  // 동률이면 기본, 피박, 광박, 피박·광박 순으로 두어 백귀가 앉은 순서에 영향받지 않는다.
  const order = x => marks.reduce((rank,[,name],i)=>rank+(x.label.includes(name)?2**i:0),0);
  const list=[...rows.values()].sort((a,b) => (a.label!=='기본')-(b.label!=='기본') || b.count-a.count || order(a)-order(b));
  if(list.length>4){
    const other={label:'그 밖의 자리',count:0,each:null,sum:0};
    for(const row of list.splice(3)){other.sum+=row.sum;other.count+=row.count;}
    list.push(other);
  }
  return {rate:stop.rate,total:stop.sum,people:seats.size,rows:list,debt,cover,...(amount(stop.piLine)&&stop.piLine?{piLine:stop.piLine}:{})};
}

// 같은 자리가 두 박에 모두 잡힌다. 정산 때의 기준과 지급 분류가 온전히 남았을 때만 해설한다.
export function firstBak(bill, score) {
  if(!bill?.piLine || !score?.lines || !bill.rows.every(x=>['기본','피박','광박','피박·광박'].includes(x.label)))return null;
  const byName = label=>bill.rows.find(r=>r.label===label);
  const both=byName('피박·광박'), n=both?.count||0;
  const parts=[];
  for(const [key,label] of [['pi','피박'],['gwang','광박']]){
    const single=byName(label)?.count||0;
    if(!(single+n))continue;
    const line=score.lines.find(l=>l.key===key&&!l.relic&&l.pts>0);
    if(!line)return null;
    parts.push({label,own:line.label+' '+number(line.pts)+'점',
      who:key==='pi'?'피가 '+bill.piLine+'장 미만':'광이 한 장도 없음',count:single+n,single});
  }
  if(!parts.length)return null;
  // 혼합 단가·보전·다른 효과가 끼면 기본 금액과의 배수 비교를 생략한다.
  const example=[both,byName('피박'),byName('광박')].find(r=>r&&paidFactor(bill,r));
  const compare=example?{label:example.label,basic:byName('기본').each,each:example.each,factor:paidFactor(bill,example)}:null;
  return {parts,both:n,compare};
}

// 비교 가능한 기본 수금이 있고 실제로 그 배수만큼 거둔 경우만 표기한다.
export function paidFactor(bill, row) {
  if (bill.cover || !row.each) return null;
  const basic=bill.rows.find(r=>r.label==='기본')?.each;
  const ratio=row.label==='피박·광박'?4:row.label==='피박'||row.label==='광박'?2:0;
  return basic>0 && ratio && row.each===basic*ratio ? ratio : null;
}

// 일반판 수금을 마쳤을 때의 두 집계 시점. 실제 수금과 정원 처리 내역이 맞을 때만 나눈다.
export function firstSeats(bill, total, alive, busted, cut) {
  if (!bill || ![total, alive, busted, cut, bill.people].every(amount) ||
      bill.people>total || bill.people-busted-cut!==alive) return null;
  return {paid:bill.people, before:total-bill.people, busted, cut, alive, returning:total-alive, total};
}

export function pointText({terms}) {
  return terms.map(t=>t.label+' '+number(t.pts)+'점').join(' + ');
}
