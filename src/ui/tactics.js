// 판세 보기. 손패와 공개된 바닥패, 이미 계산된 확률만 읽는다.
import { $, mount, game, meta, busy, audio, fmt, isMobile, haptic } from '../core.js?v=r341';
import { soul, historyOf, nature, answer, moodText, nameOf, tieText } from '../people.js?v=r341';
import { cardDef } from '../data/cards.js?v=r341';
import { covered, movesFor, measure } from '../battle/compare.js?v=r341';
import { recent, recollection, rivalry } from './recollection.js?v=r341';
import { josa } from '../granny.js?v=r341';
import { oddsTxt } from '../battle/odds.js?v=r341';

const safe = v => String(v ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const kind = c => ({pi:c.piValue>1?'쌍피':'피',tti:'띠',yeol:'열끗',gwang:'광'}[c.type] || '패');
export function installTactics(view) {
  mount('#dialogs', `<dialog class="dlg frame" id="dlg-tactics" aria-labelledby="tac-title">
    <header><h2 id="tac-title">판세 보기</h2><button id="tac-voices" type="button" aria-pressed="false">백귀 속내 보기</button><button id="tac-hands" type="button" aria-pressed="false">보유 패 비교</button><b id="tac-call"></b><button type="button" class="x" aria-label="판세 닫기">✕</button></header>
    <section id="tac-rivals" aria-live="polite"></section>
    <p id="tac-note">추천 패 기준 · 두 차례 안은 다음 차례를 포함합니다. ‘—’는 예상 불가</p>
    <div class="tac-line"><h3>먼저 가져올 패</h3><span id="tac-hint"></span><button type="button" id="tac-targets" aria-controls="tac-rivals" aria-pressed="false" hidden>견제 대상 보기</button><button type="button" id="tac-compare" hidden>두 수 비교 ›</button></div>
    <section id="tac-picks"></section>
    <section id="tac-memory" hidden aria-label="지난 사건"></section>
    <section id="tac-duel" hidden aria-label="두 수 비교">
      <div class="duel-head"><button id="tac-return" type="button">◀ 판세로 돌아가기</button><button id="duel-reason" type="button" aria-pressed="false">계산 과정</button><span>뒤집기 전 점수로 스톱을 가정합니다. 뒷패에 따라 달라집니다.</span></div>
      <div class="duel-options" aria-live="polite"></div>
      <p id="duel-diff"></p>
    </section>
  </dialog>`);
  const btn=$('#btn-tactics'), dlg=$('#dlg-tactics'), close=$('.x',dlg);
  function canRead(){
    const b=$('#scr-battle');
    return !busy && !b.hidden && !b.classList.contains('veil-rivals') &&
      game?.pan?.phase==='play' && !view.choosing() && view.fresh() && !btn.hidden;
  }
  function paint(){
    const d=view.dangers().find(x=>x.level>0);
    const live=!busy && game?.pan?.phase==='play' && view.fresh();
    btn.hidden=!live || (!d && !$('#threat .rv'));
    if(btn.hidden)return;
    // 위험 1순위와 내가 실제로 가로챌 수 있는 패는 다를 수 있다.
    const pick=targets()[0];
    const next=$('small',btn);
    next.hidden=!pick;
    btn.classList.toggle('compact',view.narrow());
    if(pick){
      const seat=pick.who.i+1;
      const alt=d&&d.i!==pick.who.i;
      const target=!view.narrow()&&view.motive(pick.who,pick.c).match(/오광|사광|삼광|고도리|청단|초단|홍단/);
      const prefix=isMobile?(alt?'대신':'추천')+' → '+seat+'번 ':(alt?'대신':'손패')+' ['+pick.keys[0]+'] → '+seat+'번 ';
      next.textContent=prefix+(target?target[0]+' ':'')+'견제';
      next.classList.toggle('other',!!alt);
      if(target&&next.clientWidth&&next.scrollWidth>next.clientWidth+1)next.textContent=prefix+'견제';
      next.title=(alt?(d.i+1)+'번과 맞는 패가 없어 대신 ':'')+seat+'번이 노리는 '+pick.c.month+'월 '+kind(pick.c)+' · 판세에서 짝 보기';
    }else{
      next.textContent='';
      next.removeAttribute('title');
    }
    if(!d){
      $('span',btn).removeAttribute('title');
      btn.classList.remove('urgent');
      $('b',btn).textContent='앞선 백귀';
      $('span',btn).textContent='노리는 패와 내 손패';
      return;
    }
    const first=d.level>=2, odds=oddsTxt(first?d.p1:d.p2,d.rare);
    btn.classList.toggle('urgent',first);
    $('b',btn).textContent=(d.i+1)+'번 경계';
    const alt=pick&&pick.who.i!==d.i;
    const when=alt||view.narrow()?(first?'다음':'두 수 안'):(first?'다음 차례':'두 차례 안');
    $('span',btn).textContent=alt?(view.narrow()?'짝 없음':(d.i+1)+'번 짝 없음')+' · '+when+' '+odds:when+' 스톱 '+odds;
    $('span',btn).title=alt?(d.i+1)+'번 얼굴이 표시된 바닥패와 맞는 손패가 없습니다.':'';
  }
  // 노리는 패와 나는 패를 구별한다. 두 장 조합의 일부를 한 장짜리 정답으로 보여 주지 않는다.
  function route(g){
    if(g.stun>0)return g.stun+'차례 쉼';
    const w=view.wins(g);
    if(w?.n===0)return '스톱 점수 도달';
    if(w?.n===1 && w.l.length){
      const c=cardDef(w.l[0]);
      return c.month+'월 '+kind(c)+' 한 장으로 가능';
    }
    if(w?.pi)return '피 '+w.pi+'장 더 먹으면 가능';
    return view.plan(g)||(w?.l.length?'두 장 조합으로 가능':'아직 패를 모으는 중');
  }
  function motive(g,h,k){
    if(g.motive==='지난 손해를 의식'&&h.player?.kind==='paid'){
      const v=h.player;
      if(v.go)return v.go+'고 때 잃은 돈을 경계';
      if(v.busted)return '지난 파산을 경계';
      if(k.caution>=80)return k.memory>=60?'지난 손실을 오래 기억':'잃은 뒤라 밑천을 지킴';
      return k.pride<55?'손해 뒤 작은 승리도 반김':'손실 뒤 무리한 고를 경계';
    }
    return g.motive||'평소 성향';
  }
  function thought(g){
    if(!game.town)return '';
    const id=soul(g), past=historyOf(game.town,id), k=nature(id,game.town);
    const rival=game.inclination(g)!==(g.resolve||0);
    const memory=past.player;
    const last=memory?.kind==='paid'?'내 스톱 → 내게 '+memory.value.toLocaleString('ko-KR')+'냥 지급'
      :memory?.kind==='took'?'상대 스톱 → 내게서 '+memory.value.toLocaleString('ko-KR')+'냥 수금':'';
    const reason=rival?'앙숙의 고를 노림':motive(g,past,k);
    return '<div class="tac-thought">'+safe(k.style)+' · '+safe(reason)+
      '<small>'+safe(last?'지난 정산　'+last:past.visits?'함께한 '+past.visits+'판 중 '+past.won+'승':'이번이 첫 만남')+'</small></div>';
  }
  // 자리를 옮겨도 인물 기록은 그대로 따라간다. 질문을 기록하거나 판정 난수를 쓰지 않는다.
  function recall(g,focused=false){
    const n=soul(g), h=historyOf(game.town,n), k=nature(n,game.town);
    const foe=h.bonds.find(b=>game.town.roster.includes(b.id));
    const foeSeat=foe?game.town.roster.indexOf(foe.id)+1:0;
    const tie=foe?tieText(foe)+'　'+foeSeat+'번 '+nameOf(foe.id)+' · '+foe.wins+'승 '+foe.losses+'패':'버릇　'+k.habit;
    const delta=game.inclination(g);
    const reason=g.stun>0?g.stun+'차례 쉼':delta!==(g.resolve||0)?'앙숙의 고를 노림':motive(g,h,k);
    const leaning=g.stun>0?'':delta>0?' · 스톱 쪽':delta<0?' · 고 쪽':'';
    // 명부에 남는 재산은 직전 정산 기준이다. 판 안에서 변한 돈은 패 비교의 판돈으로 확인한다.
    const balance=Number.isSafeInteger(h.wealth)?h.wealth.toLocaleString('ko-KR')+'냥':'기록 전';
    const memory=String(h.visits||0)+'판 '+String(h.won||0)+'승';
    return `<article class="tac-rival tac-voice">
      ${focused?`<div class="tac-section"><b>백귀 속내</b><span>${safe(k.style)} · ${safe(moodText(h))}</span></div>`:`<button type="button" class="tac-name" data-look="${g.i}" aria-label="${g.i+1}번 보유 패 확인"><img src="${safe(view.face(g))}" alt=""><span>
        <b>${g.i+1}번　${safe(g.name)}</b><span>${safe(k.style)} · ${safe(moodText(h))}</span>
      </span><i>패 보기 ›</i></button>`}
      <blockquote><button type="button" data-talk="${g.i}" data-topic="0" aria-label="${g.i+1}번의 다음 대답 듣기"><small>고 취향 ›</small>“${safe(answer(game.town,n,'go',null,g))}”</button></blockquote>
      ${recent(game.town,n).length?'<button class="past-open" type="button" data-history="'+g.i+'"><span>'+safe(tie)+'</span><b>기록 ›</b></button>':'<p>'+safe(tie)+'</p>'}
      <div class="tac-past"><span title="이번 판에 들어올 때의 총재산">재산 <b>${balance}</b></span><span>${memory}</span></div>
      <strong>${safe(reason+leaning)}</strong>
    </article>`;
  }
  function portrait(g){
    const d=view.dangers().find(d=>d.i===g.i), odds=view.odds(g,d);
    const line=route(g);
    const a=odds?oddsTxt(odds[0],odds[2]):'—';
    const b=odds?oddsTxt(odds[1],odds[2]):'—';
    const go=g.go?g.go+'고':'';
    return `<article class="tac-rival${d?.level>=2?' red':''}">
      <button type="button" class="tac-name" data-look="${g.i}" aria-label="${g.i+1}번 보유 패 확인"><img src="${safe(view.face(g))}" alt=""><span>
        <b>${g.i+1}번　${safe(g.name)}</b><span>${safe(line)}</span>
      </span><i>패 보기 ›</i></button>
      <div class="tac-score">현재 ${g.score}점　${go}<b>${view.left(g)?view.left(g)+'점 더':'스톱 점수 도달'}</b></div>
      <div class="tac-odds"><span>다음 차례 스톱<b>${a}</b></span><span>두 차례 안 스톱<b>${b}</b></span></div>
      ${thought(g)}
    </article>`;
  }
  // 세 백귀의 공개된 패를 같은 기준으로 비교한다. 국진·쌍피의 장수는 초상 설명과 같은 계산을 쓴다.
  function hand(g,focused=false){
    const cards=(g.took||[]).map(id=>cardDef(id));
    const pi=game.ghostPi(g);
    const step=Math.max(0,Math.min(35,(pi?202:249)/Math.max(1,cards.length-1)));
    const pics=cards.map((c,i)=>'<img style="left:'+Math.round(i*step)+'px" src="'+safe(view.art(c))+'" alt="'+c.month+'월 '+kind(c)+'">').join('');
    const pile=pi?'<span>피<br>'+pi+'</span>':'';
    return `<article class="tac-rival tac-hand" data-holder="${g.i}">
      ${focused?`<div class="tac-section"><b>이번 판 보유 패</b><span>현재 ${g.score}점 · 강탈용 피 ${g.pi}장</span></div>`:`<div class="tac-name"><img src="${safe(view.face(g))}" alt=""><div>
        <b>${g.i+1}번　${safe(g.name)}　${g.score}점</b><span>${safe(route(g))}</span>
      </div></div>`}
      ${view.held(g)}
      <div class="tac-cards">${pics||pile?'':'아직 가져온 패가 없습니다.'}${pics}${pile}</div>
      <p>${focused?'이번 ':('강탈용 피 '+g.pi+'장　')}판돈 ${Math.floor(g.nyang).toLocaleString('ko-KR')}냥</p>
    </article>`;
  }
  function lastCall() {
    if(view.dok())return '내가 마지막 고 · 다음 고 전에 백귀가 나면 내 독박';
    if(!game.town)return '';
    const g=game._lastGo();
    if(g)return (g.i+1)+'번이 마지막 고 · 다른 사람이 나면 '+(g.i+1)+'번 고박';
    if(game.pan.go)return '지금은 내 독박이 없습니다';
    return '아직 고를 부른 사람이 없습니다';
  }
  function targets(){
    const order=view.dangers().filter(o=>o.level).map(o=>o.i);
    const picks=[];
    if(!meta.settings.hint||view.choosing()||covered(game.pan))return picks;
    for(const c of game.pan.floor){
      if(c.hidden||c.faceless||!c.month)continue;
      const who=view.target(c);
      if(!who)continue;
      const keys=view.keys(c);
      if(keys.length)picks.push({c,who,keys,rank:order.includes(who.i)?order.indexOf(who.i):100});
    }
    return picks.sort((x,y)=>x.rank-y.rank).slice(0,3);
  }
  const choice=({c,who,keys},i)=>`<button type="button" data-pick="${i}">
    <img src="${safe(view.art(c))}" alt="">
    <span><b>${who.i+1}번 ${safe(who.name)}　${who.score}점</b>
      <em>${c.month}월 ${kind(c)} · ${safe(view.motive(who,c))}</em>
      <small>${isMobile ? `견제할 손패 ${keys.length}장 · 눌러서 표시` : `견제할 손패 ${safe(keys.slice(0,3).map(k=>'['+k+']').join(' · '))}${keys.length>3?' 외 '+(keys.length-3)+'장':''}`}</small></span>
    <i>›</i></button>`;
  const hands=$('#tac-hands'),voices=$('#tac-voices'),note=$('#tac-note'),original=note.textContent;
  let picks=[],pan,leading=[];
  // 위협 순위와 직접 막을 대상을 오간다. 수를 추천하는 순서와 내 손패는 그대로 둔다.
  const targetView=$('#tac-targets'),pickHint=$('#tac-hint');
  let front=[],opponents=[],link=null,returnTo=null;
  function describePicks(){
    const selected=targetView.getAttribute('aria-pressed')==='true';
    targetView.textContent=selected?'◀ 경계 순위로':'견제 대상 보기';
    pickHint.textContent=!picks.length?'':selected?'지금 짝을 가져올 수 있는 상대입니다. 아래 패를 누르면 짝이 보입니다.':
      picks.some(p=>front.includes(p.who))?'아래 패를 누르면 짝이 맞는 손패를 표시합니다.':
      '위 백귀는 막을 짝이 없습니다. 대신 아래 상대를 견제할 수 있습니다.';
  }
  targetView.addEventListener('click',()=>{
    if(!dlg.open||pan!==game.pan||!opponents.length||!meta.settings.hint||covered(pan))return;
    const selected=targetView.getAttribute('aria-pressed')!=='true';
    targetView.setAttribute('aria-pressed',String(selected));
    leading=selected?opponents:front;
    describePicks();
    display(voices.getAttribute('aria-pressed')==='true',hands.getAttribute('aria-pressed')==='true');
    fit();audio.flip?.();
  });
  function showRivalry(show,compare){
    dlg.classList.remove('with-feud');
    link=compare?null:rivalry(game,leading);
    if(!link||(!link.active&&!show))return;
    const {g,other,active,event}=link;
    const seat=o=>(o.i+1)+'번 '+o.name;
    const kind={charge:'고박',rob:'강탈',overtake:'고를 끊은 스톱',race:'먼저 난 쪽'};
    const then=event&&event.hand+'판째 '+kind[event.kind];
    const past=event&&(event.won?[other,g]:[g,other]);
    const paid=event&&['charge','rob'].includes(event.kind);
    const cost=paid?'　'+Number(event.value||0).toLocaleString('ko-KR')+'냥':'';
    const result=event&&(paid?seat(past[0])+' → '+seat(past[1])+cost:seat(past[1])+' 승 · '+seat(past[0])+' 패');
    const detail=active
      ?seat(other)+' 마지막 고 · '+seat(g)+' 스톱 시 '+(other.i+1)+'번이 두 몫, 나는 0냥'
      :then+'　'+result;
    const record=event?'<button type="button" data-feud>'+(active?safe(then):'둘의 기록')+' ›</button>':'';
    // 앙숙 안내가 떠도 위쪽의 확률이나 보유 패를 읽는 기준은 유지한다.
    const feud=document.createElement('span');
    dlg.classList.add('with-feud');
    feud.className='tac-feud';
    feud.innerHTML='<b>'+(active?'앙숙의 고':'앙숙의 기억')+'</b>　'+safe(detail)+'　'+record;
    note.append(feud);
  }
  note.addEventListener('click',e=>{
    if(!e.target.closest('[data-feud]')||pan!==game.pan||!link?.event)return;
    returnTo=e.target.closest('[data-feud]');
    showMemory(link.g,link.at);
  });
  let beforeHands=false;
  const panelName=()=>dlg.classList.contains('one-target')?leading[0].i+1+'번 '+leading[0].name+' 견제':'판세 보기';
  function display(show,compare=false,seat=null){
    const focused=targetView.getAttribute('aria-pressed')==='true'&&leading.length===1;
    dlg.classList.toggle('one-target',focused);
    $('#tac-title').textContent=panelName();
    hands.setAttribute('aria-pressed',String(compare));
    hands.textContent=compare?'◀ 판세로 돌아가기':'보유 패 비교';
    voices.hidden=!game.town;
    voices.setAttribute('aria-pressed',String(show));
    voices.textContent=show?'◀ 위험도 보기':'백귀 속내 보기';
    note.textContent=show?'대사를 눌러 지난 판과 앙숙 이야기를 들어 보세요. 재산은 입장할 때의 총액입니다. 이번 판돈은 패 보기에서 확인하세요.':original;
    if(compare)note.textContent='족보 피에는 쌍피와 피로 계산한 국진이 들어갑니다. 강탈용 피는 빼앗을 수 있는 장수입니다.';
    const row=$('#tac-rivals');
    if(focused){
      const who=leading[0];
      row.innerHTML=portrait(who)+hand(who,true)+(game.town?recall(who,true):'');
      // 같은 인물의 패가 가운데에 이미 보인다.
      for(const i of row.querySelectorAll('.tac-name i'))i.remove();
      for(const n of row.querySelectorAll('[data-look]')){
        n.setAttribute('aria-label',(who.i+1)+'번의 보유 패 강조');
        n.title='가운데 보유 패 강조';
      }
      $('.tac-hand',row).setAttribute('tabindex','-1');
      note.textContent='추천 패 기준 · 두 차례 안은 다음 차례를 포함합니다. 국진도 피로 셀 수 있습니다. 강탈용 피는 빼앗을 수 있는 장수입니다.';
      showRivalry(true,false);
      return;
    }
    row.innerHTML=leading.map(g=>compare?hand(g):show?recall(g):portrait(g)).join('');
    showRivalry(show,compare);
    if(compare&&seat!=null)$('#tac-rivals [data-holder="'+seat+'"]')?.classList.add('selected');
  }
  function seeHands(seat){
    if(dlg.classList.contains('one-target')){
      const cards=$('.tac-hand',dlg);
      if(cards){cards.classList.add('selected');cards.focus({preventScroll:true});}
      return;
    }
    beforeHands=voices.getAttribute('aria-pressed')==='true';
    display(false,true,seat);
    hands.focus({preventScroll:true});
    audio.hover();
  }
  hands.addEventListener('click',()=>{
    if(!dlg.open||pan!==game.pan)return;
    if(hands.getAttribute('aria-pressed')==='true'){display(beforeHands);audio.flip?.();haptic(8);}
    else seeHands(null);
  });
  voices.addEventListener('click',()=>{
    if(!dlg.open||!game.town||pan!==game.pan)return;
    display(voices.getAttribute('aria-pressed')!=='true');audio.flip?.();haptic(8);
  });
  const memory=$('#tac-memory');
  let remembering=null;
  function showMemory(g,at=0){
    const a=recollection(game,soul(g),at);
    if(!a)return;
    remembering=g;
    const subject=(s,i)=>`<article>
      <div class="past-face"><img src="${safe(s.now?view.face(s.now):s.face)}" alt="">
        <div><small>${safe(s.address)}</small><h3>${safe(s.name)}</h3>${safe(s.style)} · ${safe(s.mood)}</div></div>
      <p>${safe(i?a.target||'이쪽의 최근 기록에는 같은 사건이 남아 있지 않습니다.':a.source)}</p>
      ${!i&&a.line?'<blockquote>“'+safe(a.line)+'”</blockquote>':''}
    </article>`;
    memory.innerHTML=`<nav><button type="button" data-recall-back>◀ ${returnTo?"판세":"속내"}로 돌아가기</button><span>최근 다섯 사건 · 지금 자리로 표시합니다.</span></nav>
      <div class="past-frame"><div class="past-pages">${a.labels.map((s,i)=>'<button type="button" data-event="'+i+'" aria-pressed="'+(i===at)+'">'+safe(s)+'</button>').join('')}</div>
      <div class="past-spread" aria-live="polite">
        <h3>${a.e.hand}판째　${safe(a.title)}</h3>
        <div class="past-actors">${a.seats.map(subject).join('')}</div>
        <footer><b>${safe(a.record)}</b><span>${safe(a.totals)}</span></footer>
      </div></div>`;
    memory.hidden=false;dlg.classList.add('remembering');
    $('#tac-title').textContent=g.name+'의 기억';
    fit();
    $('[data-event="'+at+'"]',memory)?.focus({preventScroll:true,focusVisible:false});
    audio.flip?.();
  }
  function closeMemory(restore=true){
    const g=remembering,trigger=returnTo;returnTo=null;
    remembering=null;dlg.classList.remove('remembering');memory.hidden=true;memory.replaceChildren();
    if(!g)return;
    $('#tac-title').textContent=panelName();
    if(restore)(trigger||$('[data-history="'+g.i+'"]',dlg))?.focus({preventScroll:true});
  }
  memory.addEventListener('click',e=>{
    if(e.target.closest('[data-recall-back]'))return closeMemory();
    const row=e.target.closest('[data-event]');
    if(row&&remembering&&pan===game.pan)showMemory(remembering,Number(row.dataset.event));
  });
  $('#tac-rivals').addEventListener('click',e=>{
    const record=e.target.closest('[data-history]');
    if(record&&pan===game.pan&&game.town){
      const g=leading.find(x=>x.i===Number(record.dataset.history));
      if(g)showMemory(g);
      return;
    }
    const talk=e.target.closest('[data-talk]');
    if(talk&&pan===game.pan&&game.town){
      const g=leading.find(x=>x.i===Number(talk.dataset.talk));
      if(!g)return;
      const i=(Number(talk.dataset.topic)+1)%4;
      talk.dataset.topic=String(i);
      const line=answer(game.town,soul(g),['go','me','foe','mood'][i],null,g);
      talk.innerHTML='<small>'+['고 취향','내 기억','맞수','기분'][i]+' ›</small>“'+safe(line)+'”';
      talk.setAttribute('aria-label',g.i+1+'번 '+line+' · 다음 대답 듣기');
      audio.hover();return;
    }
    const node=e.target.closest('[data-look]');if(!node||pan!==game.pan)return;
    const g=leading.find(g=>g.i===Number(node.dataset.look));
    if(!g||g.state!=='alive')return;
    seeHands(g.i);
  });
  const compare=$('#tac-compare'),back=$('#tac-return'),duel=$('#tac-duel');
  const panel=$('.duel-options',duel), diff=$('#duel-diff');
  const number=n=>Math.abs(n)>=1e6?fmt(n):Number(n).toLocaleString('ko-KR');
  function scoreCells(sc){
    const extra=sc.base-sc.own, full=n=>Number(n).toLocaleString('ko-KR');
    const base=number(sc.own)+(extra?(extra>0?' + ':' − ')+number(Math.abs(extra)):'점');
    const exact='족보 '+full(sc.own)+'점과 추가 '+full(extra)+'점으로 기본 '+full(sc.base)+'점 × '+full(sc.mult)+'배'+(sc.final?' 후 '+full(sc.final)+'점 추가':'')+' · 판 점수 '+full(sc.total)+'점'+(sc.capped?' (상한)':'');
    const mult='×'+number(sc.mult);
    const cap=sc.capped?' · 상한':'';
    return `<div class="duel-score" title="${safe(exact)}" aria-label="${safe(exact)}">
      <span>${extra?'족보 + 가산':'족보 점수'}<b>${base}</b></span>
      <span>${sc.final?'배수 뒤 +'+number(sc.final)+'점':'배수'}<b>${mult}</b></span>
      <span>판 점수${cap}<b>${number(sc.total)}점</b></span></div>`;
  }
  const math=$('#duel-reason');
  function showSteps(on){
    duel.classList.toggle('explaining',on);
    math.textContent=on?'패 그림 보기':'계산 과정';
    math.setAttribute('aria-pressed',String(on));
    math.nextElementSibling.textContent=on?'배수는 1에서 시작해 단계마다 소수 둘째 자리까지 반올림합니다.':'뒤집기 전 점수로 스톱을 가정합니다. 뒷패에 따라 달라집니다.';
  }
  math.addEventListener('click',()=>{
    showSteps(!duel.classList.contains('explaining'));audio.ui();
  });
  // 실제 발동 순서를 사용한다. 배수에 더하기와 배수에 곱하기는 다른 연산이다.
  function stepsFor(sc,tag){
    const rows=sc.steps.map((s,i)=>{
      const plus=s.v<0?'−':'+', value=number(Math.abs(s.v));
      const change=s.kind==='x'?'×'+value:s.kind==='plus'?plus+value+'배':(s.kind==='final'?'끝 ':'')+plus+value+'점';
      const tag=s.kind==='pts'&&s.src==='jokbo'?'made':s.kind==='pts'?'added':s.kind;
      const prev=sc.steps[i-1]?.mult??1;
      const raw=s.kind==='x'?prev*s.v:s.kind==='plus'?prev+s.v:s.mult;
      const rounded=Math.abs(s.mult-raw)>.0000001;
      const where=s.kind==='plus'||s.kind==='x'?'배수 '+number(prev)+' '+change+' → '+number(s.mult)+'배':'기본 '+number(s.base)+'점 · 판 '+number(s.total)+'점';
      const step=change+(rounded?' → '+number(s.mult):'');
      return '<li title="'+safe(where)+'" class="step-'+tag+'"><i>'+(i+1)+'</i><span>'+safe(s.label)+'</span><b>'+step+'</b></li>';
    }).join('');
    return '<ol tabindex="0" class="duel-steps" aria-label="'+tag+' 계산 순서">'+(rows||'<li>아직 얻은 점수가 없습니다.</li>')+'</ol>';
  }
  let moves=[],index=[0,1];
  function swapView(on){
    dlg.classList.toggle('comparing',on);
    $('#tac-title').textContent=on?'두 수 비교':panelName();
    duel.hidden=!on;showSteps(false);
    if(!on){panel.replaceChildren();diff.textContent='';}
  }
  const tile=(card,hand)=>`<img class="${hand?'mine':'field'}" src="${safe(view.art(card))}" alt="${card.month}월 ${kind(card)}">`;
  const styleOf=(row)=>({bomb:'폭탄',single:'낱장',none:'깔기',sweep:'싹쓸이',pair:'짝 선택',match:'짝 맞추기'})[row.style]||'손패';
  const flip=(odds)=>{
    for(const [key,name] of [['ppuk','뻑'],['ttadak','따닥'],['jjok','쪽']]){
      if(odds[key]>0){
        const pct=odds[key]*100;
        return '뒤집으면 '+name+' '+(pct<0.1?'0.1% 미만':pct<100&&pct>99.9?'99.9% 초과':Number(pct.toFixed(1))+'%');
      }
    }
    return '쪽·뻑·따닥 없음';
  };
  function cashLine({sum,broke,cover,debt,pibak,gwangbak,goBak,left,lock,steals}) {
    const detail=['스톱 가정 수금 '+sum.toLocaleString('ko-KR')+'냥', '파산 '+broke+'명',
      '피박 '+pibak+'명', '광박 '+gwangbak+'명', '고박 '+goBak+'명',
      cover?'판돈 보전 +'+cover.toLocaleString('ko-KR')+'냥':'',
      debt?'차용증 −'+debt.toLocaleString('ko-KR')+'냥':''].filter(Boolean).join(' · ');
    const need=[left?'족보 '+number(left)+'점':'',steals?'강탈 '+steals+'회':'',lock?lock+'고':''].filter(Boolean);
    const note=need.length?need.join(' · ')+' 더':broke?'파산 '+broke+'명':'파산 없음';
    return `<div class="duel-cash" title="${detail}" aria-label="${detail} · ${note}"><span>스톱 가정 <b>${sum<1e10?sum.toLocaleString('ko-KR'):'약 '+number(sum)}냥</b></span><small>${note}</small></div>`;
  }
  function option(row,r,side){
    const c=row.c, foe=row.targets.map(f=>view.target(f)).find(Boolean);
    // 공개된 같은 달 두 장 중 내가 고르지 않은 한 장. 뒤집은 뒤의 결과는 확정하지 않는다.
    const left=row.style==='pair'?pan.floor.filter(f=>f.month===c.month&&!row.targets.includes(f)):[];
    const remains=left.length===1?left[0]:null;
    const watcher=remains&&view.target(remains);
    const leftText=remains?(watcher?(watcher.i+1)+'번이 노리는 ':'')+remains.month+'월 '+kind(remains)+' 남음':'';
    const h=r.hand.map(card=>tile(card,true)).join('');
    const xs=row.targets.map(card=>tile(card,false)).join('');
    const note=r.breaks.length?r.breaks.map(i=>i+1+'번').join(' · ')+' 족보 깨기':foe?(foe.i+1)+'번 '+safe(foe.name)+' 견제':row.targets.length?'바닥 '+row.targets.length+'장 획득':'바닥에 한 장 놓기';
    const tag=side?'오른쪽':'왼쪽';
    const field=row.targets.length===1?'바닥 '+row.targets[0].month+'월 '+kind(row.targets[0]):styleOf(row);
    return `<article class="duel-side" data-side="${side}">
      <div class="duel-nav"><button type="button" data-turn="-1" aria-label="${tag} 이전 수">◀</button>
       <h3>${isMobile ? `${c.month}월 ${kind(c)}` : `손패 [${safe(row.key)}]　${c.month}월 ${kind(c)}`} · ${(row.style==='pair'||row.style==='match')?field:styleOf(row)}</h3>
       <button type="button" data-turn="1" aria-label="${tag} 다음 수">▶</button></div>
      <div class="duel-cards"><div>${h}</div><b>${xs?'+':'→'}</b><div>${xs||'<span>바닥</span>'}</div></div>
      ${stepsFor(r.sc,tag)}
      <div class="duel-text"><strong>${note}</strong><span>${flip(r.odds)}</span></div>
      ${scoreCells(r.sc)}
      ${cashLine(r.cash)}
      <div class="duel-action"><span>${index[side]+1} / ${moves.length}　${r.estimate?'강탈 예상 '+number(r.stolen)+'장':leftText?'<b class="duel-left">'+safe(leftText)+'</b>':'피 강탈 없음'}</span>
        <button type="button" data-mark>판에 표시</button></div>
    </article>`;
  }
  function drawOptions(){
    const rows=index.map(i=>moves[i]), rs=rows.map(r=>measure(game,r));
    panel.innerHTML=rows.map((row,i)=>option(row,rs[i],i)).join('');
    const d=rs[0].sc.total-rs[1].sc.total;
    const [hi,lo]=d>0?rs:[rs[1],rs[0]];
    // 같은 부적이 거듭 발동할 수 있어 같은 이름의 점수를 모두 합쳐 뺀다.
    const byKey=new Map();
    for(const [sc,sign] of [[hi.sc,1],[lo.sc,-1]]){
      for(const l of sc.lines){
        const item=byKey.get(l.key)||{name:({pi:'피',yeol:'열끗',tti:'띠'})[l.key]||l.label,pts:0};
        item.pts+=l.pts*sign;byKey.set(l.key,item);
      }
    }
    const gaps=[...byKey.values()].filter(a=>a.pts).sort((a,b)=>b.pts-a.pts);
    const signed=n=>(n>0?'+':n<0?'−':'')+number(Math.abs(n));
    const gap=hi.sc.base-lo.sc.base;
    const main=gaps.map(x=>x.name+' '+signed(x.pts)).join(' · ');
    const via=(main&&main.length<24&&gaps.length<=2?' · '+main:gap?' · 기본 '+signed(gap):'')+
      (hi.sc.mult!==lo.sc.mult?(hi.sc.mult>lo.sc.mult?' · 배수 상승':' · 배수 하락'):'')+
      (hi.sc.final!==lo.sc.final?' · 끝점수 '+signed(hi.sc.final-lo.sc.final):'');
    const sameKey=rows[0].key===rows[1].key;
    const label=i=>(isMobile||sameKey)?(i?'오른쪽':'왼쪽'):'손패 '+rows[i].key;
    const more=d?label(d>0?0:1)+via+'　판 점수 +'+number(Math.abs(d))+'점':'두 수의 판 점수가 같습니다.';
    const money=rs[0].cash.sum-rs[1].cash.sum;
    const paid=money?label(money>0?0:1)+' 수금 +'+number(Math.abs(money))+'냥':'수금액 같음';
    for(const el of panel.querySelectorAll('.duel-score b,.duel-nav h3,.duel-text strong,.duel-cash small')){
      let size=Number.parseFloat(getComputedStyle(el).fontSize);
      while(el.scrollWidth>el.clientWidth+1&&size>14)el.style.fontSize=--size+'px';
    }
    diff.textContent=more+'　·　'+paid+'　표시만 하고 직접 냅니다.';
    if(diff.scrollHeight>30)diff.textContent=more+'　·　'+paid;
  }
  compare.addEventListener('click',()=>{
    if(!dlg.open||pan!==game.pan||moves.length<2||!meta.settings.hint||covered(pan))return;
    const which=moves.findIndex(m=>m.targets.includes(picks[0]?.c));
    const main=which<0?0:which;
    const buddy=moves.findIndex((m,i)=>i!==main&&m.c===moves[main].c);
    const other=moves.findIndex((m,i)=>i!==main&&m.targets.length);
    index=[main,buddy>=0?buddy:other>=0?other:(main+1)%moves.length];
    swapView(true);drawOptions();fit();
    back.focus({preventScroll:true});audio.ui();
  });
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button'), side=b?.closest('[data-side]');
    if(!side||pan!==game.pan||!meta.settings.hint||covered(pan))return;
    const i=Number(side.dataset.side), n=moves.length;
    if(b.hasAttribute('data-turn')){
      const step=Number(b.dataset.turn);
      index[i]=(index[i]+step+n)%n;
      if(index[i]===index[1-i])index[1-i]=(index[1-i]+step+n)%n;
      drawOptions();
      $('[data-side="'+i+'"] [data-turn="'+step+'"]',panel).focus({preventScroll:true});
      audio.flip?.();
    }else if(b.hasAttribute('data-mark')){
      const row=moves[index[i]];
      dlg.close();
      if(canRead()&&game.pan.hand.includes(row.c)&&row.targets.every(f=>game.pan.floor.includes(f)))view.mark(row);
      audio.hover();
    }
  });
  back.addEventListener('click',()=>{
    swapView(false);fit();compare.focus({preventScroll:true});audio.ui();
  });
  dlg.addEventListener('cancel',e=>{
    if(remembering){e.preventDefault();closeMemory();return;}
    if(!duel.hidden){e.preventDefault();back.click();}
  });
  // 한 장에 짝이 두 가지면 뒤집기 전에 어느 바닥패가 남는지 그림으로 보여 준다.
  function otherPair(){
    if(picks.length!==1||moves.length<2)return '';
    const {c,who}=picks[0];
    const first=moves.find(m=>m.targets.includes(c));
    if(first?.style!=='pair')return '';
    const other=moves.find(m=>m!==first&&m.c===first.c&&m.style==='pair');
    const f=other?.targets[0];
    if(!f||kind(c)===kind(f))return '';
    const face=x=>x.month+'월 '+kind(x);
    const art=x=>'<img src="'+safe(view.art(x))+'" alt="'+safe(face(x))+'">';
    return '<button type="button" class="tac-pair" data-other-pair>'+
      art(first.c)+'<i>+</i>'+art(f)+'<span><b>'+(isMobile ? safe(face(first.c))+'로 ' : '손패 ['+safe(first.key)+']로 ')+safe(josa(face(f),'을'))+' 고르면</b>'+
      '<em>뒤집기 전 · '+(who.i+1)+'번이 노린 '+safe(josa(face(c),'이'))+' 남습니다.</em>'+
      '<small>두 수의 점수 차이 보기 ›</small></span></button>';
  }
  function open(){
    if(!canRead()||$('dialog[open]'))return;
    view.clear();closeMemory(false);
    pan=game.pan;
    front=view.front();
    $('#tac-call').textContent=lastCall();
    picks=targets();
    opponents=[...new Set(picks.map(p=>p.who))];
    targetView.hidden=!opponents.length||covered(pan);
    targetView.setAttribute('aria-pressed','false');
    leading=front;
    display(false);describePicks();
    moves=movesFor(game,meta.settings,view.pairs,view.keyOf);
    compare.hidden=moves.length<2;
    swapView(false);
    $('#tac-picks').innerHTML=picks.length?picks.map(choice).join('')+otherPair():
      '<p>'+(meta.settings.hint&&covered(pan)?'가린 패가 있어 견제할 손패와 두 수 비교는 잠시 쉽니다.':meta.settings.hint?'백귀 얼굴이 붙은 바닥패 중 내 일반 손패와 짝이 맞는 패가 없습니다.':'설정에서 힌트를 켜면 짝이 맞는 손패를 찾을 수 있습니다.')+'</p>';
    dlg.showModal();fit();audio.ui();haptic(8);
    ($('button[data-pick]',dlg)||close).focus({preventScroll:true,focusVisible:true});
  }
  function fit(){
    if(!dlg.open)return;
    const vv=window.visualViewport, vw=vv?vv.width:innerWidth, vh=vv?vv.height:innerHeight;
    const cs=getComputedStyle(document.documentElement);
    const safeW=Math.max(240,vw-(parseFloat(cs.getPropertyValue('--sal'))||0)-(parseFloat(cs.getPropertyValue('--sar'))||0));
    const safeH=Math.max(180,vh-(parseFloat(cs.getPropertyValue('--sat'))||0)-(parseFloat(cs.getPropertyValue('--sab'))||0));
    dlg.style.setProperty('--dlg-scale',Math.min(1.25,safeW*.95/dlg.offsetWidth,safeH*.94/dlg.offsetHeight));
  }
  window.addEventListener('resize',fit);
  window.visualViewport?.addEventListener('resize',fit);
  // 설정에서 짝 선택이나 힌트를 바꾼 즉시 기존 안내도 새로 맞춘다.
  document.addEventListener('close',e=>{
    if(e.target!==dlg&&e.target.tagName==='DIALOG'&&canRead())paint();
  },true);
  btn.addEventListener('click',open);
  dlg.addEventListener('close',()=>{if(!dlg.open){closeMemory(false);dlg.classList.remove('one-target');picks=[];leading=[];opponents=[];front=[];link=null;moves=[];pan=null;swapView(false);}});
  $('#threat').addEventListener('click',e=>{if(e.target.closest('.rv'))open();});
  window.addEventListener('keydown',e=>{
    if(e.code!=='KeyI'||e.repeat||e.altKey||e.metaKey||e.ctrlKey||$('dialog[open]')||!canRead())return;
    e.preventDefault();open();
  });
  close.addEventListener('click',()=>dlg.close());
  $('#tac-picks').addEventListener('click',e=>{
    if(e.target.closest('[data-other-pair]')){compare.click();return;}
    const b=e.target.closest('[data-pick]');if(!b)return;
    const p=picks[+b.dataset.pick];
    dlg.close();
    if(p&&pan===game?.pan&&canRead()&&view.target(p.c)?.i===p.who.i){
      view.signal(p.c);
      audio.hover();
    }
  });
  return paint;
}
