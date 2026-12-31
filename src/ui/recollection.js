// 이름과 자리를 분리한다. 지난 사건에는 인물만 남아 있고 좌석은 이번 판의 것이다.
import { soul, nameOf, portraitOf, describe, moodText, historyOf, nature, tieText, answer } from '../people.js?v=r321';

const mine=e=>e.kind==='took'||e.kind==='paid';
const money=n=>Number(n||0).toLocaleString('ko-KR')+'냥';
const titles={paid:'내게 낸 돈',took:'내게서 딴 돈',out:'판돈 소진',charge:'고박',rob:'강탈',overtake:'고를 끊은 스톱',race:'먼저 난 쪽'};
export function recent(t,n){
  return (historyOf(t,n).log||[]).filter(e=>Object.hasOwn(titles,e.kind)).slice(0,5);
}
export function recollection(g,n,at=0){
  const t=g.town,h=historyOf(t,n), events=recent(t,n), e=events[at];
  if(!e)return null;
  const seats=[n,e.who].filter(Boolean).map(id=>{
    const now=g.ghosts.find(x=>soul(x)===id);
    return {now,id,face:portraitOf(id),name:nameOf(id),style:nature(id,t).style,mood:moodText(historyOf(t,id)),address:now?'이번 판 '+(now.i+1)+'번'+(now.state!=='alive'?' · 탈락':''):'이번 판 불참'};
  });
  const other=e.who&&h.bonds.find(b=>b.id===e.who);
  const reverse=e.who&&historyOf(t,e.who).log?.find(f=>f.who===n&&e.hand===f.hand&&e.kind===f.kind&&!!e.won!==!!f.won&&e.value===f.value);
  const record=other?tieText(other)+' · '+nameOf(n)+' 쪽 기록 '+other.wins+'승 '+other.losses+'패':mine(e)?'나와의 정산 누계':'함께한 판';
  const totals=other?'상대에게서 받은 돈 '+money(other.taken)+' · 내준 돈 '+money(other.paid):
    mine(e)?'내게서 딴 돈 '+money(h.took)+' · 내게 낸 돈 '+money(h.lost):
    '함께 '+h.visits+'판 · '+h.won+'승 · 판돈 소진 '+h.broke+'번';
  const line=mine(e)&&e.hand===h.player?.hand?answer(t,n,'me',null,seats[0].now):null;
  return {seats,events,e,title:titles[e.kind],record,totals,line,source:describe(e,n),
    target:reverse?describe(reverse,e.who):null,
    labels:events.map(a=>a.hand+'판째　'+titles[a.kind]+(a.who?' · '+nameOf(a.who):a.value?' · '+money(a.value):''))};
}

/** 이번 판의 마지막 고와 지난 판 사건을 구분한다. 번호는 현재 자리, 관계와 사건은 인물 기준이다. */
export function rivalry(game, visible) {
  if (!game.town) return null;
  const front = visible.filter(g=>g.state==='alive');
  const caller = game._lastGo();
  if (caller) {
    // 고를 외친 뒤 차례가 멎은 백귀는 현재 스톱 후보로 올리지 않는다.
    const g = front.find(g=>g!==caller && !g.stun &&
      g.foes?.includes(soul(caller)) && game.inclination(g)!==(g.resolve||0));
    if (g) {
      const log = recent(game.town,soul(g));
      const at = log.findIndex(e=>e.who===soul(caller));
      return {g,other:caller,active:true,at,event:log[at]};
    }
  }
  // 서로 앞에 보이는 두 사람의 최근 앙숙 사건만 꺼낸다. 돈의 방향은 사건에 기록된 승자로 판단한다.
  let past=null;
  for (const g of front) {
    const log=recent(game.town,soul(g));
    for (const [at,event] of log.entries()) {
      if (!event.who || !g.foes?.includes(event.who)) continue;
      const other=front.find(x=>x!==g&&soul(x)===event.who);
      if (other && (!past || event.hand>past.event.hand)) past={g,other,active:false,at,event};
    }
  }
  return past;
}
