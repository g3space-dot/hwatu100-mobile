import { openJournal } from './journal.js?v=r351';
import { $, $$, mount, whenReady, game, busy, meta, audio, fmt, haptic, isReducedMotion } from '../core.js?v=r351';
import { answer, soul, nature, mind, moodText, historyOf, nameOf, portraitOf, tieText, describe } from '../people.js?v=r351';
import { VOICES } from '../data/voices.js?v=r351';

mount('#dialogs', `
<dialog class="dlg wide frame" id="dlg-souls" aria-labelledby="souls-title">
  <header><h2 id="souls-title">백귀 명부</h2><span id="souls-count"></span>
    <button type="button" id="btn-jr-souls">승부첩</button>
    <div id="souls-sort" aria-label="명부 정렬"><button data-sort="seat">자리순</button><button data-sort="known">인연순</button><button data-sort="rich">재산순</button><button data-sort="rival">앙숙순</button></div>
    <button class="x" data-close aria-label="명부 닫기">✕</button>
  </header>
  <div class="souls-book">
    <div class="souls-roll"><div id="souls-grid"></div><div id="souls-foot"></div></div>
    <section class="souls-page">
      <div class="souls-id"><img id="souls-face" alt=""><div><h3 id="souls-name"></h3><div id="souls-trait"></div><div id="souls-habit"></div><div id="souls-aim"></div></div></div>
      <div id="souls-quote"></div><div id="souls-why"></div>
      <div class="souls-stats"><div title="판돈을 포함한 전 재산입니다. 판돈을 잃어도 남은 재산은 다음 판으로 이어집니다.">총재산<b id="souls-cash"></b></div><div>이번 판돈<b id="souls-stake"></b></div><div>승리 / 참가<b id="souls-record"></b></div><div>고 / 고박<b id="souls-go"></b></div></div>
      <div id="souls-money"></div>
      <nav id="souls-nav"><button data-what="me">내 기억</button><button data-what="rivals">맞수와 앙숙</button><button data-what="chat">말소리</button><button data-what="news">판 소식</button></nav>
      <div id="souls-notes" tabindex="0"></div>
    </section>
  </div>
</dialog>`);

const dlg=$('#dlg-souls'), text=(sel,s)=>{ $(sel).textContent=s; };
const money=x=>x==null?'—':fmt(x)+'냥';
let returnTo=null,visitorFocus=0;
$('#btn-jr-souls').addEventListener('click',()=>openJournal({returnTo}));
dlg.addEventListener('close',()=>{returnTo=null;visitorFocus=0;$('#btn-jr-souls').textContent='승부첩';$('#souls-grid')?.replaceChildren();$('#souls-notes')?.replaceChildren();});
let town, live, roster, focus, sort, category;
const row=n=>historyOf(town,n);
const seatName=n=>{const i=roster.indexOf(n);return i<0 ? '' : (i+1)+'번 · ';};
const seat=n=>live?.ghosts.find(g=>soul(g)===n);
const label=n=>seat(n)?.name||nameOf(n);
const face=n=>seat(n)?.portrait||portraitOf(n);
function sortValue(n) {
  const a=row(n);
  return sort==='known'?(a.player?.hand||0)*1000+a.caught*5+a.won:sort==='rich'?a.wealth??-1:sort==='rival'?a.bonds[0]?.heat||0:0;
}
function portrait(n){
  const b=document.createElement('button'), a=row(n), img=new Image();
  b.type='button'; b.dataset.soul=n; img.src=face(n); img.alt=label(n);
  b.title=seatName(n)+label(n)+' · '+(a.visits? a.visits+'판 · '+moodText(a):nature(n).style);
  const number=document.createElement('span');number.className='souls-seat';const index=roster.indexOf(n);number.textContent=index<0?'':String(index+1);number.hidden=index<0;
  b.setAttribute('aria-label',b.title);b.append(img,number);
  if (a.bonds.some(b=>b.heat>=5)) b.classList.add('enmity');
  if (a.player?.kind==='took') b.classList.add('ahead');
  return b;
}
function grid(){
  for(const b of $$('[data-sort]',dlg)) b.setAttribute('aria-pressed',b.dataset.sort===sort);
  const keys=roster.slice().sort((a,b)=>sortValue(b)-sortValue(a));
  $('#souls-grid').replaceChildren(...keys.map(portrait));
  const foot=$('#souls-foot'); foot.replaceChildren();
  const extra=Object.keys(town?.people||{}).map(Number).filter(n=>!keys.includes(n)&&VOICES[n]);
  if(extra.length) foot.append('지난 인연　',...extra.map(portrait));
  else foot.append('얼굴을 골라 기억을 펼치세요');
  const mark=document.createElement('span'); mark.innerHTML='<b style="color:#ff8473">◆</b> 앙숙 있음　<b style="color:#ffd474">●</b> 나를 이겨 수금'; foot.append(mark);
}
function notes(){
  const list=$('#souls-notes'); list.replaceChildren();
  for(const b of $$('[data-what]',dlg)) b.setAttribute('aria-pressed',b.dataset.what===category);
  const a=row(focus);
  function line(head, body, n, title) {
    const click=n && VOICES[n], item=document.createElement(click?'button':'div');
    if(click) item.dataset.goTo=n;
    const tag=document.createElement('b'), copy=document.createElement('span');
    tag.textContent=head; copy.textContent=body;
    item.append(tag,copy);
    if(title) item.title=title;
    list.append(item);
  }
  if (category==='me') {
    if(returnTo?.id===focus){
      const {hand,seat,paid,cover}=returnTo;
      line('승부첩 '+hand+'번째 판', '당시 '+seat+'번 자리'+(paid!=null?' · 내게 낸 돈 '+money(paid):'')+(cover?' · 판에서 보탠 돈 '+money(cover):''));
    }
    const events=a.log.filter(e=>['paid','took','out'].includes(e.kind));
    if (a.player && !events.some(e=>e.hand===a.player.hand)) events.push(a.player);
    if(a.pot?.value)events.push({...a.pot,kind:'pot'});
    events.sort((x,y)=>y.hand-x.hand);
    for(const e of events) line(e.hand+'판째', e.kind==='pot'?(e.value<0?'탈락해 남은 백귀에게 준 돈 ':'탈락자에게서 받은 몫 ')+money(Math.abs(e.value)):describe(e,focus));
    if(!events.length && !a.pot?.value) line('첫 인연','서로 돈을 주고받으면 여기에 기억이 남습니다.');
  } else if (category==='rivals') {
    for (const b of a.bonds) {
      const last=a.log.find(e=>e.who===b.id);
      line(tieText(b)+'　'+seatName(b.id)+label(b.id),last?describe(last,focus)+'  ›':b.wins+'승 '+b.losses+'패  ›',b.id,
        b.wins+'승 '+b.losses+'패 · 받은 돈 '+money(b.taken)+' · 준 돈 '+money(b.paid));
    }
    if(!a.bonds.length) line('아직 없음','고를 끊거나 판돈을 빼앗은 상대가 여기에 남습니다.');
  } else if(category==='chat'){
    for (const e of town?.chat||[]) line(e.hand+'판 · '+label(e.id),e.text,e.id,e.why);
    if(!list.childElementCount) line('개장 전','백귀들이 말을 걸면 대화가 남습니다.');
  } else {
    for (const e of town?.news||[]) line(e.hand+'판째',describe(e),e.who);
    if(!list.childElementCount) line('개장 전','백귀들 사이에 벌어진 일을 모아 봅니다.');
  }
  list.scrollTop=0;
}
function page(){
  for(const b of $$('[data-soul]',dlg)) b.setAttribute('aria-pressed',+b.dataset.soul===focus);
  const n=focus, a=row(n), k=nature(n), g=seat(n), thought=mind(town,n), fromDoor=visitorFocus===n, s=fromDoor?thought:a.said||thought;
  const faceEl = $('#souls-face');
  faceEl.src=face(n);
  if (!meta.settings.lowSpec && !isReducedMotion() && meta.settings.shake) {
    faceEl.classList.remove('gaze'); void faceEl.offsetWidth; faceEl.classList.add('gaze');
    setTimeout(() => faceEl.classList.remove('gaze'), 240);
    const activeCell = $(`#souls-grid button[data-soul="${n}"]`);
    if (activeCell) {
      activeCell.classList.remove('badge-pulse'); void activeCell.offsetWidth; activeCell.classList.add('badge-pulse');
      setTimeout(() => activeCell.classList.remove('badge-pulse'), 160);
    }
  }
  const filed=returnTo?.id===n && category==='me'?returnTo:null;
  text('#souls-name',seatName(n)+label(n));
  text('#souls-trait',k.style+'　·　'+moodText(a));
  text('#souls-habit','버릇　'+k.habit);
  const delta=g&&live.inclination(g), motive=g && delta!==g.resolve ? '앙숙의 마지막 고를 노림' : g?.motive;
  text('#souls-aim','속내　'+(delta ? motive+' · '+(delta>0?'스톱 쪽':'고 쪽') : thought.aim));
  const directLine = answer(town, n, a.lost || a.took ? 'me' : 'mood', null, g);
  text('#souls-quote','“'+(fromDoor ? s.text : (directLine || s.text))+'”');
  text('#souls-why',fromDoor?('문 앞에서 건넨 말 · '+(s.other?seatName(s.other)+label(s.other)+' 상대':(a.player?.hand??town?.hands)+'판째 기억')):'내게 하는 한마디 · '+(a.said?s.hand+'판째 기억':thought.why));
  if(filed){
    const position=roster.indexOf(n);
    text('#souls-quote','승부첩 '+filed.hand+'판째　당시 '+filed.seat+'번'+(position>=0?' → 지금 '+(position+1)+'번':''));
    text('#souls-why',filed.paid!=null?'내게 낸 돈 '+money(filed.paid)+(filed.cover?'　·　판에서 보탠 돈 '+money(filed.cover):''):'이 판의 상대 · 자세한 내역은 승부첩에 있습니다');
  }
  const total=g && !live.pan?.remembered ? Math.max(0,(a.wealth ?? 0)+(g.nyang || 0)-(g.inHandCash || 0)) : a.wealth;
  text('#souls-cash',money(total));
  $('#souls-stake').title=g?'판돈 한도 '+money(g.stakeLimit)+(a.restarts?' · 재기 '+a.restarts+'회':''):''; text('#souls-stake',money(g?.nyang));
  text('#souls-record',a.won+' / '+a.visits); text('#souls-go',a.gos+' / '+a.caught);
  text('#souls-money','내게 준 돈 '+money(a.lost)+'　·　내게서 딴 돈 '+money(a.took)+'　·　파산 '+a.broke+'회');
  notes();
}
// 자리 순서는 밤마다 바뀌므로 승부첩에서 기억으로 넘어갈 때는 백귀 자체를 찾는다.
$('#dlg-journal').addEventListener('journal-soul',ev=>{
  const {id}=ev.detail;
  if(!VOICES[id])return;
  if(!dlg.open)showSouls(id);
  if(!dlg.open)return;
  returnTo=ev.detail;
  $('#btn-jr-souls').textContent=returnTo.bill?'수금표로':'승부첩';
  focus=id;category='me';page();audio.ui();
  $('#souls-nav [data-what="me"]').focus({preventScroll:true});
});
export function showSouls(id){
  if (busy || dlg.open) return;
  live=$('#scr-title').hidden && game?.town ? game : null;
  town=live?.town||meta.town;
  const waiting=$$('.lobby-cell[data-soul]').map(b=>Number(b.dataset.soul));
  roster=live?live.ghosts.map(soul):waiting.length===99?waiting:Array.from({length:99},(_,i)=>i+1);
  focus=+id||town?.chat?.[0]?.id||roster[0]; sort='seat'; category='me';
  text('#souls-count',(live?'이번 판 ':'대기실 ')+roster.length+'명　·　모든 밤 누적 '+(town?.hands||0)+'판');
  $('#btn-jr-souls').hidden=!(live?live.recentHands:meta.lastNight)?.length;
  grid();page();dlg.showModal();
  if (!dlg._firstOpened) {
    dlg._firstOpened = true;
    if (!meta.settings.lowSpec && !isReducedMotion()) {
      dlg.classList.add('first-open-sheen');
      setTimeout(() => dlg.classList.remove('first-open-sheen'), 280);
      haptic([8, 40, 8], 0);
      audio.tack?.(2);
    }
  }
}
dlg.addEventListener('click',ev=>{
  const b=ev.target.closest('button'); if(!b || b.hasAttribute('data-close')) return;
  audio.ui(); haptic(8);
  if (b.dataset.sort) {sort=b.dataset.sort;grid();page();}
  if (b.dataset.what) {category=b.dataset.what;page();}
  const n=Number(b.dataset.goTo||b.dataset.soul);
  if (n && VOICES[n]) {
    focus=n;if(category!=='rivals' || !b.dataset.goTo) category='me';page();
    if (!meta.settings.lowSpec && !isReducedMotion()) {
      const picked = $(`#souls-grid button[data-soul="${n}"]`);
      if (picked) { picked.classList.remove('soul-glance'); void picked.offsetWidth; picked.classList.add('soul-glance'); setTimeout(() => picked.classList.remove('soul-glance'), 200); }
    }
  }
});
dlg.addEventListener('close', () => dlg.classList.remove('first-open-sheen'));
whenReady(()=>{
  $('#lobby-visitor').addEventListener('click',ev=>{
    const b=ev.currentTarget;showSouls(+b.dataset.visitor);
    if(!dlg.open)return;
    visitorFocus=focus;category=(b.dataset.topic==='ask'||!b.dataset.topic)?'me':b.dataset.topic;page();audio.ui();
    $('#souls-nav [data-what="'+category+'"]')?.focus({preventScroll:true});
  });
  $('#lobby-plate').addEventListener('click',()=>showSouls());
  $('#scr-title').addEventListener('click',ev=>{
    const cell=ev.target.closest('.lobby-cell'); if(cell) showSouls(cell.dataset.soul);
  });
  $('#btn-memory').addEventListener('click',()=>showSouls(game?.pan?.talk?.id));
});
export function renderTalk(){
  const b=$('#btn-memory'), s=game?.pan?.talk;
  b.hidden=!game?.town;
  if (b.hidden || (busy && s)) return;
  const g=s && game.ghosts.find(g=>soul(g)===s.id);
  const who=g?.name||'백귀 명부', words=s?.text||'기억 보기';
  const seatNo=g?g.i+1:null;
  if (b.title===who+'　'+words && b.dataset.seat===String(seatNo)) return;
  b.dataset.seat=String(seatNo);
  b.title=who+'　'+words;
  const img=$('img',b); img.hidden=!s;
  if(s) img.src=g?.portrait||portraitOf(s.id);
  $('b',b).textContent=g?seatNo+'번 '+who:who; $('span',b).textContent=words;
}
