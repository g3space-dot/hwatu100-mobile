// 백귀들의 장부와 기억. 대국용 난수를 소비하지 않는다. 저장에는 사건과 그 당사자만 남긴다.
import { GHOSTS, BOSS_TWIN, BOSS_BY_ID } from './data/ghosts.js?v=r349';
import { VOICES, RECALL } from './data/voices.js?v=r349';

const LIMIT = Number.MAX_SAFE_INTEGER;
const whole = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
const add = (x, y) => Math.min(LIMIT, whole(x) + whole(y));
const coin = n => whole(n).toLocaleString('ko-KR') + '냥';
export const soul = g => g?.bossId ? (BOSS_TWIN[g.bossId] || (g.bossId === 'yeomra' ? 100 : 101)) : g?.face;
export const nameOf = n => n === 100 ? '염라대왕' : n === 101 ? '저승 세무귀' : GHOSTS[n - 1]?.name || '나';
export const portraitOf = n => n === 100 ? BOSS_BY_ID.yeomra.portrait : n === 101 ? BOSS_BY_ID.taxman.portrait : GHOSTS[n - 1]?.img;
export const nature = (n,t) => t?.people?.[n]?.personality || ({
  caution: [84,48,17][(n * 7 + 1) % 3], pride: (n * 37 + 31) % 101, memory: (n * 71 + 23) % 101,
  habit: VOICES[n]?.[0] || '', style: ['신중파', '승부사', '욕심쟁이'][(n * 7 + 1) % 3]
});
const empty = () => ({ visits: 0, won: 0, broke: 0, gos: 0, caught: 0, took: 0, lost: 0, high: 0,
  mood: 0, bonds: [], log: [] });
export function historyOf(town, id) { return town?.people?.[id] || empty(); }
export function openTown(old) {
  const town = { v: 1, hands: 0, people: {}, news: [], roster: [], playerGo: 0 };
  if (!old || old.v !== 1 || !old.people) return town;
  const prev = JSON.parse(JSON.stringify(old));
  town.hands = whole(prev.hands); town.playerGo = whole(prev.playerGo);
  town.roster = Array.isArray(prev.roster) ? prev.roster.slice(0,99) : [];
  town.chat = Array.isArray(prev.chat) ? prev.chat.slice(0,16) : [];
  if (Array.isArray(prev.news)) town.news = prev.news.slice(0,24);
  for (let id=1; id<=101; id++) {
    const r = prev.people[id];
    if (r && Array.isArray(r.bonds) && Array.isArray(r.log)) town.people[id] = r;
  }
  return town;
}
export function sitDown(game) {
  const t = game.town;
  if (!t) return;
  t.roster = game.ghosts.map(soul);
  for (const g of game.ghosts) {
    const n = soul(g);
    const r = t.people[n] ||= empty();
    // 자리는 이 판의 상한만 정한다. 이전 게임의 지갑은 인물에게 남는다.
    r.character ||= { id:n, name:nameOf(n), portrait:portraitOf(n) };
    r.personality ||= nature(n);
    r.stakeLimit = g.stakeLimit = Math.max(1,whole(g.nyang));
    if (r.wealth == null) r.wealth = g.stakeLimit;
    if (!r.wealth) {
      r.wealth = g.stakeLimit;
      r.restarts = (r.restarts || 0) + 1;
      r.restartedAt = t.hands+1;
    }
    r.lastStake = g.inHandCash = g.nyang = Math.min(g.stakeLimit,r.wealth);
    const mind = temper(t,n);
    g.resolve = mind.delta;
    g.motive = mind.why;
    g.foes = r.bonds.filter(b=>b.heat>=5).map(b=>b.id);
  }
}

// 상대를 만난 계기, 누가 이겼는지, 빼앗긴 판돈을 방향별로 구별한다.
function note(row, event) {
  row.log.unshift(event);
  if (row.log.length > 5) row.log.length = 5;
}
function bond(t, me, other, won, kind, value) {
  const row = t.people[me];
  const a = row.bonds.find(b => b.id === other) || { id: other, wins: 0, losses: 0, heat: 0, taken: 0, paid: 0 };
  if (!row.bonds.includes(a)) row.bonds.push(a);
  if (won) { a.wins++; a.taken = add(a.taken,value); } else { a.losses++; a.paid = add(a.paid,value); }
  const gain = kind === 'rob' || kind === 'charge' ? 5 : kind === 'overtake' ? 3 : 1;
  a.heat = Math.min(99,a.heat + (won ? gain : gain + (nature(me,t).pride >= 65 ? 2 : 1)));
  a.last = t.hands; a.kind = kind;
  row.bonds.sort((x,y)=>y.heat-x.heat || y.last-x.last);
  if (row.bonds.length > 7) row.bonds.length = 7;
  note(row, { hand:t.hands, kind, who:other, won, value });
}
function encounter(t, winner, loser, kind, value=0) {
  if (!winner || !loser || winner === loser || !t.people[winner] || !t.people[loser]) return;
  bond(t,winner,loser,true,kind,value); bond(t,loser,winner,false,kind,value);
  t.news.unshift({ hand:t.hands, kind, who:winner, other:loser, value });
}
export function witnessRobbery(game, g, victim, money) {
  if (game.town && !game._imagined && !game._quick)
    (game.pan.feuds ||= []).push([soul(g),soul(victim),whole(money)]);
}
export function closeHand(game, stop) {
  const t = game.town, p = game.pan, r = p?.result;
  if (!t || game._imagined || game._quick || !r || p.remembered || (game.practice && ['ghostStop','nagari'].includes(r.type))) return;
  p.remembered = ++t.hands;
  if (p.go) t.playerGo++;
  const gs = game.ghosts, winner = r.type === 'ghostStop' ? gs[r.ghost] : null;
  const payments = new Map((stop?.pays || []).map(x=>[x.i,x]));
  const turn = t.hands;
  for (const g of gs) {
    const n = soul(g), a=t.people[n]; if (!a) continue;
    const own = g === winner, go = whole(g.go), busted = g.state === 'pasan' || (g.inHandCash>0 && !g.nyang);
    const delta = whole(g.nyang) - whole(g.inHandCash);
    a.wealth = Math.max(0,Math.min(LIMIT, a.wealth + delta));
    a.lastStake = whole(g.nyang);
    a.visits++; a.gos += go; if (own) a.won++; if (busted) a.broke++;
    a.high = Math.max(a.high,whole(g.score));
    const payment = payments.get(g.i), pay = whole(payment?.paid), gain = own ? Math.min(whole(r.pay),whole(r.had)) : 0;
    a.took=add(a.took,gain); a.lost=add(a.lost,pay);
    if ((payment?.goBak && pay) || r.charge?.i===g.i) { a.caught++; a.lastCaught=turn; }
    if (gain || pay) {
      const e={hand:turn, kind:own?'took':'paid', value:own?gain:pay, go:own?p.go:payment?.goBak?go:0, busted};
      a.player=e; note(a,e);
    } else if (busted) note(a,{hand:turn,kind:'out'});
    if (go) a.lastGo=turn;
    const keep = 0.35 + nature(n,t).memory / 200;
    a.mood = Math.max(-9,Math.min(9, Math.trunc(a.mood * keep) + (own?5:busted?-5:pay?-2:delta>0?2:0)));
  }
  for (const [a,b,c] of p.feuds||[]) encounter(t,a,b,'rob',c);
  if (winner) {
    if (r.charge) {
      const loser=soul(gs[r.charge.i]);
      encounter(t,soul(winner),loser,'charge',r.charge.paid);
      t.people[loser].mood=Math.min(-4,t.people[loser].mood);
    }
    const near = gs.filter(g=>g!==winner && g.i!==r.charge?.i && (g.state==='alive' || r.pool?.pays.some(x => x.i === g.i)) && (g.go || g.warn || g.score>0))
      .sort((a,b)=>(b.go||0)-(a.go||0)||b.score-a.score);
    for (const g of near.filter((g,i)=>g.go || i===0).reverse())
      encounter(t,soul(winner),soul(g),g.go?'overtake':'race',r.pool?.pays.find(x => x.i === g.i)?.paid);
    if (!r.charge) t.news.unshift({hand:turn, kind:'took', who:soul(winner), value:Math.min(whole(r.pay),whole(r.had)), go:p.go});
  } else if (r.type==='stop') {
    const hit=stop?.pays?.slice().sort((x,y)=>y.paid-x.paid)[0];
    if (hit?.paid) t.news.unshift({hand:turn,kind:'paid',who:soul(gs[hit.i]),value:hit.paid,go:hit.goBak?gs[hit.i].go:0});
  }
  t.news.length=Math.min(t.news.length,24);
}

export const moodText = a => a.mood <= -4 ? '이를 가는 중' : a.mood < 0 ? '속이 쓰림' : a.mood >= 4 ? '기세등등' : a.mood>0 ? '콧노래' : '태연함';
export const tieText = b => b.heat>=5?'앙숙':b.heat>=3?'경쟁자':'맞수';
export function describe(e, id) {
  const who = nameOf(e.who), rival = nameOf(e.other), amount = coin(e.value);
  if (id) {
    if (e.kind==='out') return '판돈을 잃고 퇴장';
    if (e.kind==='paid') return (e.go ? e.go+'고 뒤 고박 · ' : '')+'나에게 '+amount+' 지급';
    if (e.kind==='took') return (e.go ? '내가 '+e.go+'고 · ' : '')+'내게서 '+amount+' 수금';
    if (e.kind==='rob') return who+(e.won?' 상대로 '+amount+' 강탈':'에게 '+amount+' 빼앗김');
    if (e.kind==='charge') return who+(e.won?'에게서 고박 '+amount+' 수금':'에게 고박 '+amount+' 지급');
    if (e.kind==='overtake') return e.won ? who+'의 고를 스톱으로 끊음' : '고를 불렀지만 '+who+' 선착';
    return e.won ? who+'보다 먼저 남' : who+'에게 선수를 뺏김';
  }
  if (e.kind==='paid') return who+' → 나　'+amount+(e.go?' · 고박':'');
  if (e.kind==='took') return '나 → '+who+'　'+amount;
  if (e.kind==='rob') return who+' · '+rival+'의 '+amount+' 강탈';
  if (e.kind==='charge') return rival+' → '+who+'　고박 '+amount;
  if (e.kind==='overtake') return rival+'의 고를 '+who+'의 스톱이 끊었다';
  return who+' 선착 · '+rival+' 한발 늦었다';
}

// 개별 관심사. 상대와 함께 앉은 때에만 그 상대의 기억을 꺼낸다.
// 판정용 RNG, 손패와 덱을 들여다보지 않고 본인이 경험한 일로 관심과 발언 순서를 고른다.
export function mind(t,n) {
  const a=historyOf(t,n), k=nature(n,t), p=a.player, age=h=>Math.max(0,(t?.hands||0)-h);
  const ideas=[{score:16, text:VOICES[n]?.[1]||'', why:'첫인사', aim:k.caution>=80?'판돈 지키기':k.pride>=60?'누구보다 먼저 나기':'큰 판 기다리기'}];
  if (p) {
    const loss=p.kind==='paid', amount=coin(p.value);
    const text=loss ? p.busted ? '내 밑천 다 털어 간 거, 기억하지?' : p.go ? '내 '+p.go+'고를 꺾었지. 이번엔 어림없어.' :
      k.pride>50 ? '내 '+amount+', 오늘은 도로 가져간다.' : '그때 '+amount+'이나 냈어. 살살 해.' :
      p.go ? '그때도 고 부르다 내게 잡혔잖아.' : '저번에 내게 낸 '+amount+', 아깝지 않아?';
    ideas.push({score:35+(loss?k.pride:100-k.caution)*.36+(p.go?12:0)-age(p.hand)*(6-k.memory*.045),
      text,why:p.hand+'판째 · '+describe(p,n), aim:loss?'내게 진 판 설욕하기':'나를 또 앞지르기'});
  }
  for (const b of a.bonds) {
    if (!t?.roster?.includes(b.id)) continue;
    const whom=nameOf(b.id), loss=b.losses>b.wins;
    ideas.push({score:40+Math.min(30,b.heat*3)+k.pride*.24-age(b.last)*(5-k.memory*.04),
      text:loss ? b.kind==='rob'?whom+', 내 돈 털어 간 거 안 잊었다.':whom+', 이번엔 내가 먼저 난다.' :
         whom+', 또 나한테 질 셈이야?', other:b.id,why:tieText(b)+' · '+whom+' 상대 '+b.wins+'승 '+b.losses+'패',aim:whom+'보다 먼저 나기'});
  }
  if (a.visits && !p && !a.bonds.length) ideas[0].why='다시 만남';
  return ideas.sort((x,y)=>y.score-x.score)[0];
}

export function recordTalk(game,events,invited) {
  const t=game?.town, pan=game?.pan;
  if (!t || !pan || game.practice?.lost || game._imagined || game._quick || !events.length) return;
  const gs=game.ghosts, proposals=[], chat=t.chat ||= [], count=pan.remembered||t.hands+1;
  function propose(g,weight,phrase,why,other) {
    const id=soul(g); if (!id) return;
    const k=nature(id,t), row=historyOf(t,id);
    const variety=(id*59+count*31+pan.turn*11)%37;
    const priority=weight+variety+k.pride*.1+Math.abs(row.mood)- (chat.slice(0,3).some(c=>c.id===id)?39:0);
    proposals.push({id,priority, text:phrase, why, other, hand:count});
  }
  for (const e of events) {
    if (e.t==='deal') for (const g of gs) {
      const n=soul(g), m=mind(t,n);
      if (n===invited?.id) {
        const foe=historyOf(t,n).bonds.find(b=>t.roster.includes(b.id));
        const q=invited.topic;
        const words=q==='foe' && foe ? nameOf(foe.id)+', 마침 잘 만났다.' :
          q==='go' ? '고 좋아하냐고 했지? 두고 봐.' : q==='mood' ? '아까 내 기분을 묻더니, 같이 치려고?' :
          '아까 말 걸어 준 손님이네. 반가워!';
        propose(g,180,words,'조금 전 나눈 이야기',q==='foe'?foe?.id:null);
      } else propose(g,m.score,m.text,m.why,m.other);
    }
    if (e.t==='crowd' && e.kind==='rob') {
      const g=gs[e.id], v=gs[e.victim];
      propose(v,270,g.name+', 내 '+coin(e.nyang)+' 돌려놔!','판돈 강탈 피해',soul(g));
    }
    if (e.t==='ghostGo') {
      const g=gs[e.i], n=soul(g), m=mind(t,n);
      propose(g,160+e.go*5,m.other ? nameOf(m.other)+', 내 '+e.go+'고 받아 봐.' : VOICES[n][2],e.go+'고 · '+e.score+'점',m.other);
    }
    if (e.t==='ghostStop') {
      const g=gs[e.ghost], n=soul(g);
      if (e.charge) {
        const v=gs[e.charge.i];
        propose(v,460,VOICES[soul(v)][4],g.name+'에게 고박 '+coin(e.charge.paid),n);
      } else propose(g,450,VOICES[n][3],'스톱 · '+coin(Math.min(e.pay,e.had))+' 수금');
    }
    if (e.t==='stop') for (const x of e.pays) {
      if (!x.paid) continue;
      const g=gs[x.i], n=soul(g);
      propose(g,310+(x.goBak?75:0)+(x.paid>=g.inHandCash?18:0)+Math.log2(x.paid+1),
        x.goBak?VOICES[n][4]:nature(n).pride>50?'내 '+coin(x.paid)+'은 다음에 꼭 되찾는다.':'아이고, '+coin(x.paid)+'이나 뜯겼네.',(x.goBak?'고박':'내게 지급')+' · '+coin(x.paid));
    }
    if (e.t==='steal' && (pan.turn||0)!==pan.lastComment && (pan.turn||0)-(pan.lastComment??-4)>=3) {
      for (const hit of e.hits || []) {
        const g=gs[hit.i], n=soul(g); if (!n || !hit.n) continue;
        const r=historyOf(t,n), v=nature(n);
        if (v.pride<50 && !r.lost) continue;
        const line=r.player?.kind==='paid'?'내 돈도 가져가더니 피까지?':v.caution>=80?'내 피 한 장이 얼마나 귀한데.':v.pride>80?'피는 가져가도 판은 못 줘!':'이번엔 나부터 노리는 거야?';
        propose(g,50+hit.n+(r.player?.kind==='paid'?10:0),line,'피 '+hit.n+'장 빼앗김');
      }
    }
  }
  const s=proposals.sort((a,b)=>b.priority-a.priority)[0]; if (!s) return;
  delete s.priority;
  if (!s.other) delete s.other;
  pan.talk=s; pan.lastComment=pan.turn||0;
  const actor=t.people[s.id]; if (actor) actor.said=s;
  chat.unshift(s);
  if (s.other && t.people[s.other]) {
    const reply={id:s.other, other:s.id, hand:count,why:nameOf(s.id)+'에게 답함',
      text:events.some(e=>e.t==='ghostStop'&&e.charge)?VOICES[s.other][3]:nature(s.other).pride>=55?'말은 그만하고 패부터 내 봐.':'흥, 지난 일은 지난 일이지.'};
    chat.splice(1,0,reply); t.people[s.other].said=reply;
  }
  chat.length=Math.min(16,chat.length);
}

// 말을 걸면 마지막 대면, 서로의 손익과 맞수 기록을 근거로 답한다.
// 발언 자체는 장부의 금액, 고·스톱, 상대 행동을 바꾸지 않는다.
export const TOPICS={me:'나 기억해?',foe:'누가 신경 쓰여?',go:'고 좋아해?',mood:'오늘 기분은?'};
export function answer(t,n,topic,previous,g){
  const a=historyOf(t,n), k=nature(n,t), p=a.player, v=VOICES[n] || ['', '', '', '', ''];
  const familiar=previous?.count>0, again=previous?.topic===topic && previous?.hand===(t?.hands||0);
  const base=previous?.count||0;
  const phrase=(one,two)=>base%2?two:one;
  if (topic==='me'){
    if (!p && !a.visits) return familiar ? '기억하지. 아까도 내게 말을 걸어 줬잖아. '+v[1] : v[1]+' 우리, 오늘 처음이지?';
    if (!p) return '같이 '+a.visits+'판이나 앉았는데 모를까. 아직 서로 돈이 오간 적은 없지.';
    if (again || (familiar && a.visits>=3 && a.took && a.lost)) {
      return '내가 딴 돈은 '+coin(a.took)+', 네게 내준 건 '+coin(a.lost)+'. '+(a.lost>a.took?'아직 받을 게 많아.':'내 셈은 정확해.');
    }
    if(g && !previous && RECALL[n]){
      const act=p.kind==='paid'?(p.go?p.go+'고에 내준':p.busted?'파산하며 낸':'내가 낸'):(p.go?'그쪽 '+p.go+'고에 딴':'내가 딴');
      const fact=p.hand+'판째 '+act+' '+coin(p.value);
      // 판과 돈은 실제 거래만 인용하고, 그날을 떠올리는 방식은 제각각이다.
      if(n===32)return '승천은 미뤄도 '+fact+'은 안 잊네.';
      if(n===50)return fact+'! 가위질이 딱 멎었소.';
      if(n===93)return '사진에 남았어요. '+fact+'에 놀란 그 표정.';
      return n%3===1?fact+'… '+RECALL[n]:RECALL[n]+' '+fact+'.';
    }
    if (p.kind==='paid') return (p.go?'그때 '+p.go+'고까지 불렀다가 당했지. ':p.busted?'내 밑천을 몽땅 턴 손님이잖아. ':'기억하지. ')+p.hand+'판째에 내 '+coin(p.value)+' 받아 갔잖아.';
    return '그럼. '+p.hand+'판째에 '+(p.go?'네가 '+p.go+'고를 외쳤을 때 ':'')+'내가 먼저 나서 '+coin(p.value)+' 땄지.';
  }
  if (topic==='foe') {
    const b=a.bonds[0];
    if (!b) return p?.kind==='paid'?'글쎄, 지금은 네가 제일 신경 쓰이는데. 내 '+coin(p.value)+'도 가져갔잖아.':
       phrase('아직 콕 집을 상대는 없어. '+v[1],'너부터 지켜보려고. 패 내는 걸 보면 알겠지.');
    const who=nameOf(b.id);
    if (again) return who+' 상대로 '+b.wins+'번 이기고 '+b.losses+'번 졌어. '+(b.losses?'아직도 그 판이 생각나.':'다음에도 먼저 나야지.');
    if (b.paid) return who+'. 내 '+coin(b.paid)+'을 빼앗아 간 걸 어떻게 잊어.';
    if (b.taken) return who+'. 내가 '+coin(b.taken)+'이나 뺏었으니 날 꽤나 벼르고 있겠지.';
    return who+'. '+(b.losses?'내가 먼저 날 줄 알았는데 눈앞에서 선수를 뺏겼어.':'번번이 마주치면 재미있겠어. 지난번엔 내가 먼저 났지.');
  }
  if (topic==='go'){
    if (g?.go && g.state==='alive') return '벌써 '+g.go+'고를 불렀잖아. '+v[2];
    if (a.caught && (!again || !a.gos)) return '고박만 '+a.caught+'번 썼어. '+v[4];
    if (a.gos) return '지금까지 고를 '+a.gos+'번 불렀지. '+v[2];
    // 각자의 말투를 먼저 들려주고, 같은 판에 한 번 더 물었을 때 지난 정산과 성격을 꺼낸다.
    if (!again) return v[2];
    if (p?.kind==='paid') return '네게 '+coin(p.value)+' 내준 거 기억해.'+(k.caution>=80?' 이번에는 판돈부터 셀 거야.':k.pride>=60?' 잃은 건 찾아야지.':' 한 번 뜯겨 봤으니 조심해야지.');
    if (p?.kind==='took') return '지난번에 네게서 '+coin(p.value)+' 땄잖아.'+(k.caution>=80?' 딴 돈은 지켜야지.':' 이번엔 얼마나 걸 거야?');
    return v[2]+(k.caution>=80?' 판돈은 세어 가면서.':k.caution<20?' 한 번 더 가야 제맛이지.':' 패가 따라 준다면야.');
  }
  if (again) return '또 내 속이 궁금해? '+(k.pride>50?'자존심만큼은 지키고 싶어.':'한 판 더 어울려 주면 좋지.');
  if (a.mood>=4 && a.won) return v[3]+' 아직도 그 손맛이 남아 있네.';
  if (a.mood<0 && p?.kind==='paid') return '그 '+coin(p.value)+' 생각에 속이 쓰려. '+(k.pride>50?'다음엔 내가 딸 거야.':'오늘은 더 조심해야지.');
  if (a.mood<0) return '한숨부터 나와. 밑천을 지키기가 영 어렵네.';
  if (a.mood>0) return '어깨에 절로 힘이 들어가네. '+v[1];
  return '오늘은 마음이 편하네. '+v[1];
}

// 실제 고·스톱 판단. 위험 성향에 최근 사건을 보태되 판정 난수는 원래 엔진의 한 번만 쓴다.
function temper(t,n) {
  const r=t.people[n], k=nature(n,t);
  const recent=(h)=>h && t.hands-h<=1+Math.floor(k.memory/25);
  let delta=0, why='평소 성향';
  if (recent(r.lastCaught)) { delta=0.12; why='최근 고박을 경계'; }
  else if (r.restartedAt===t.hands+1) { delta=0.09; why='재기한 첫 판이라 신중'; }
  else if (r.player?.kind==='paid' && recent(r.player.hand)) {
    if (k.pride>=55 && k.caution<80) { delta=-0.09; why='잃은 돈을 크게 만회'; }
    else { delta=0.06; why='지난 손해를 의식'; }
  } else if (r.mood>=3) { delta=-0.07; why='최근 승리로 자신만만'; }
  else if (r.mood<=-3) { delta=0.05; why='연이은 손실을 경계'; }
  return {delta,why};
}
export function settlePot(game, out, rest, share, portion) {
  if (!game.town || game._imagined || game._quick || !game.pan.remembered || !share) return;
  // 탈락자 몫에서 실제로 나눈 액수만 이전한다. 나누고 남는 끝전은 당사자에게 둔다.
  let remaining=share*rest.length;
  const pot=out.reduce((s,g)=>s+Math.floor(g.nyang*portion),0);
  let base=pot;
  for(const g of out) {
    const slice=Math.floor(g.nyang*portion);
    const paid=base?Math.min(slice,Math.floor(remaining*slice/base)):0;
    const r=game.town.people[soul(g)];
    if (r) r.wealth=Math.max(0,r.wealth-paid);
    g.nyang-=paid; remaining-=paid; base-=slice;
    if (paid && r) r.pot={hand:game.town.hands,value:-paid};
  }
  for(const g of rest){ const r=game.town.people[soul(g)]; if (!r) continue; r.wealth=add(r.wealth,share); r.pot={hand:game.town.hands,value:share}; }
}
