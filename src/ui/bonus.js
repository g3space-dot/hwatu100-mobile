import { bonusHistoryPanel } from './bonusHistory.js?v=r336';
// 보너스패 가게(런 사이), 도감의 보너스패 칸, 새 런에 섞인 패 보여 주기
import { $, $$, el, fmt, art, mount, game, meta, saveMeta, audio, spd, sleep, pick, stage, shake, rollNumber, haptic, isReducedMotion, onGameChanged } from '../core.js?v=r336';
import { FACE } from '../granny.js?v=r336';
import { RARITY } from '../data/relics.js?v=r336';
import { BONUS, BONUS_BY_ID, WHEN } from '../data/bonus.js?v=r336';
import { BLANK, blankSay, storyOf } from '../data/stories.js?v=r336';
import { linksWith, linkOf, setLine, setLines, SETS, setRule } from './links.js?v=r336';
import { bonusCard, bonusBack, blankCard } from './bonuscard.js?v=r336';
import { attachGachaVfx } from './gachaFx.js?v=r336';
/** 이 패의 묶음을 모은 패로 센 진척. 묶음이 없으면 null. 아직 없는 패면 사고 난 뒤로 센다 */
const mySet = (id) => { const s = linkOf(id)?.set, l = owned(meta); return s ? setLine(s, l.includes(id) ? l : [...l, id], true) : null; };
import { bonusOpen, book, owned, hasBonus, freshShelf, shelf, onSale, buyBonus, matesOf, myMates, isLead } from './bonusbook.js?v=r336';
import { trialPlay, bonusStepNote } from './bonusTrial.js?v=r336';
import { cardDef } from '../data/cards.js?v=r336';
const LEAD_SAY = '뽑히면 매판 첫손', kindOf = (c) => (c.first ? '길잡이패' : RARITY[c.rarity].name), textOf = (c) => (c.first ? (owned(meta).some(id=>!isLead(id))?'보너스패를 불러 피와 연쇄만 얻는다. 같은 묶음이 먼저 온다.':'부를 보너스패가 없으면 손의 화투 한 장이 자동으로 나간다.') : c.text);

mount('#dialogs', `
<dialog id="dlg-bonus" tabindex="-1" aria-labelledby="bs-title"><div id="bs-room">
  <div id="bs-light"></div>
  <h2 id="bs-title">보너스패 선물</h2>
  <div id="bs-why"></div>
  <div id="bs-vault" class="plate"></div>
  <div id="bs-shelf"></div>
  <section id="bs-practice" class="frame" aria-label="보너스패 연습판" hidden></section>
  <p id="bs-sets"></p><p id="bs-note"></p>
  <div id="bs-say" class="frame"><img alt=""><span></span></div>
  <div id="bs-got" class="frame"><div id="bs-count"></div><div id="bs-minis"></div><button class="btn btn-iron" id="bs-all">모두 보기</button></div>
  <button class="btn btn-red" id="bs-out">돌아간다</button><button class="x" id="bs-x" aria-label="닫기">✕</button>
  <div id="bs-open" hidden></div>
</div></dialog>
`);
const dlg = $('#dlg-bonus'), run = (n, k, o) => n.animate(k, { ...o, duration: o.duration / spd(), delay: (o.delay || 0) / spd() });
const say = (text, face = 'calm') => { $('#bs-say img').src = FACE[face]; $('#bs-say span').textContent = `"${text}"`; };
let after = null, live = 0;

/** 모은 수를 한 줄로. 타이틀과 정산의 단추가 쓴다 */
export const bonusCount = () => [owned(meta).length, BONUS.length];
export const bonusBtn = () => {
  const [a, b] = bonusCount(), ready = freshShelf(meta) || onSale(meta).length > 0;
  return `보너스패<small>${ready ? '한 장 무료 선택' : '모은 패 ' + a + ' / ' + b}</small>${ready ? '<i class="codex-new">새</i>' : ''}`;
};
/** 첫 런을 마치고 아직 가게를 본 적이 없는가 */
export const bonusFirst = () => bonusOpen(meta) && !book(meta).met;

/** 가게를 연다. 닫으면 끝나는 약속을 준다. autoPick=true면 무료 보너스패를 즉시 자동 뽑기 연출로 획득한다 */
export function openBonus({ autoPick = false } = {}) {
  if (!bonusOpen(meta)) return Promise.resolve(); if (dlg.open) return new Promise((r) => { const f = after; after = () => { f?.(); r(); }; });
  const first = !book(meta).met, fresh = freshShelf(meta); shelf(meta); book(meta).met = 1; saveMeta();
  $('#bs-open').hidden = true; dlg.showModal(); dlg.focus({ focusVisible: false }); live++;
  const sale = onSale(meta);
  if (autoPick && sale.length) {
    bannerDue = false; draw(false); greet(false); $('#bs-why').replaceChildren(...why());
    const pickId = [...sale].sort((a, b) => (BONUS_BY_ID[b]?.rarity || 0) - (BONUS_BY_ID[a]?.rarity || 0) || myMates(meta, b).length - myMates(meta, a).length)[0];
    setTimeout(() => { if (dlg.open && !taking) take(pickId, { autoClose: true }); }, 140);
    return new Promise((r) => { after = r; });
  }
  bannerDue = first; if (first) bannerGate = new Promise((r) => { openGate = r; }); draw(fresh || first); bannerDue = false; greet(fresh);
  $('#bs-why').replaceChildren(...why()); if (first) banner(); return new Promise((r) => { after = r; });
}
dlg.addEventListener('close', () => { live++; audio.holdDuck?.(1); closePractice(); $('#bs-open').hidden = true; endBanner?.(); const f = after; after = null; f?.(); });
for (const id of ['#bs-out', '#bs-x']) $(id).addEventListener('click', () => { audio.ui(); haptic(8); dlg.close(); });
$('#bs-all').addEventListener('click', async () => { audio.ui(); haptic(8); const m = await import('./meta.js?v=r336'); m.openCodex('bonus'); });

function greet() {
  if (owned(meta).length >= BONUS.length) say('마지막 패까지 다 모았구나.', 'laugh');
  else if (!onSale(meta).length) say('다음 도전을 마치면 또 한 장 골라 가거라.');
  else say('그림을 눌러 미리 내 보렴. 무료 선택을 눌러야 네 것이 된다.', 'laugh');
}
/** 진열, 시주함, 모은 줄을 다시 그린다. deal: 엎어 깔았다가 하나씩 뒤집는다 */
// 무료 선택과 분리된 연습판. 실제 도전·보관함·진열은 읽기만 한다.
const practiceBox=$('#bs-practice');
let practice=null;
function closePractice(focus=false){
  const btn=practice?.button;
  practice=null;practiceBox.hidden=true;practiceBox.replaceChildren();
  $$('#bs-shelf .bs-try').forEach(b=>b.setAttribute('aria-expanded','false'));
  if(focus&&btn?.isConnected)btn.focus({preventScroll:true});
}
dlg.addEventListener('cancel',e=>{if(practice){e.preventDefault();closePractice(true);}});
function tryGift(id,button) {
  if(taking||endBanner||!onSale(meta).includes(id))return;
  haptic(8);
  const example=practice?.example||0;
  closePractice();
  practice={id,button,example,afterGo:false};
  button.setAttribute('aria-expanded','true');
  drawPractice();
}
function drawPractice(focus) {
  renderPractice(practiceBox,practice,()=>closePractice(true),focus);
}
function renderPractice(practiceBox,practice,close,focus) {
  const drawPractice=next=>renderPractice(practiceBox,practice,close,next);
  const {id,example,afterGo}=practice,c=BONUS_BY_ID[id],have=owned(meta),go=c.when.if==='go';
  const single=!!practice.single;
  const pair=go&&practice.owned;
  practiceBox.classList.toggle('bt-pair',!!pair);
  if(pair&&!practice.both)practice.both=[false,true].map(flag=>trialPlay(id,have,example,flag));
  const r=practice.result??=(pair?practice.both[Number(afterGo)]:trialPlay(id,have,example,afterGo));
  const leads=have.filter(isLead).length;
  const when=practice.owned?(c.first?'연습에서만 이 길잡이를 고정 · 실전은 '+leads+'장 중 한 장':'연습에서만 첫손에 고정 · 실전은 추첨'):c.first?(leads?'길잡이 '+(leads+1)+'장 중 뽑힌 한 장만 매판 첫손':'첫 길잡이라 매판 첫손에 고정'):'실전 첫손은 추첨 · 연습할 때만 고정';
  practiceBox.hidden=false;
  practiceBox.innerHTML='<div class="bt-head"><b>연습판</b><span>예시 '+(example+1)+'/6 · 부적 없음'+(!c.first&&r.lead?' · '+BONUS_BY_ID[r.lead].name+' 동행':'')+'</span><button type="button" class="bt-close" aria-label="연습판 닫기">×</button></div>'
    +'<h3>'+c.name+'</h3><div class="bt-when">'+when+'</div>'
    +'<div class="bt-hand" aria-label="패를 낸 순서"></div>'
    +'<div class="bt-tally" aria-live="polite"><b>피 +'+fmt(r.pi)+'장</b><i></i><strong>'+r.count+'연쇄</strong></div>'
    +'<div class="bt-parts">'+r.parts.join(' + ')+'</div>'
    +'<p>'+r.note+'</p>'
    +'<div class="bt-tools"><button type="button" class="btn btn-iron bt-mode" aria-pressed="'+single+'">'+(single?'전체 보기':'한 장씩')+'</button>'+(go?'<button class="btn btn-iron bt-go">'+(afterGo?'고 전과 비교':'1고 뒤와 비교')+'</button>':'')
    +'<button class="btn btn-iron bt-next">다른 예시</button></div>';
  const hand=$('.bt-hand',practiceBox), per=single?1:3, pages=Math.ceil(r.steps.length/per);
  const row=el('div','bt-row');
  row.setAttribute('aria-live','polite');
  let page=Math.floor((practice.index||0)/per);
  hand.classList.toggle('single',single);
  const prev=el('button','bt-skip','‹'), next=el('button','bt-skip','›');
  prev.setAttribute('aria-label','앞 과정');next.setAttribute('aria-label','다음 과정');
  const trail=el('div','bt-trail');
  if (pages>1) {
    hand.classList.add('long');
    hand.append(prev,row,next,trail);
  } else hand.append(row);
  // 한 장씩 볼 때도 이미 끝난 연습판을 읽기만 한다. 그 연쇄에 딸린 강탈은 따로 표시한다.
  function drawSingle(f){
    const type=id=>{
      const d=cardDef(id);
      return BONUS_BY_ID[id]?.name||({gwang:'광',yeol:'열끗',tti:'띠',pi:d.piValue>1?'쌍피':'피'})[d.type]||'보너스';
    };
    const group=(title,ids,amount)=>{
      const block=el('div','bt-group'),stack=el('div','bt-stack');
      for (const id of ids) {
        const d=cardDef(id),img=el('img','bt-face');
        img.src=art(d.img);img.alt=(d.month?d.month+'월 ':'')+type(id);
        stack.appendChild(img);
      }
      const stat=el('small','bt-pi'+(amount?' got':''),'피 +'+amount);
      block.append(stack,el('b','',title),stat);row.appendChild(block);
      if(meta.settings.shake)run(block,[{opacity:0,transform:'translateY(-9px)'},{opacity:1,transform:'none'}],{duration:160,easing:'ease-out'});
    };
    const m=cardDef(f.id).month, played=f.played;
    const name=({bomb:'폭탄',jjok:'쪽',ttadak:'따닥',ppukEat:'뻑 먹기'})[f.how];
    const source=f.kind==='bonus'?(f.from==='hand'?'손에서':f.from==='floor'?'바닥에서':'더미에서'):f.kind==='auto'?'자동으로 낸 패':f.kind==='draw'?'손에 받은 패':'뒤집은 패';
    const first=played.length>1?played.length+'장':type(f.id);
    group(f.kind==='bonus'?first:m+'월 '+first,played,f.playedPi);
    if(f.take.length){
      row.appendChild(el('span','bt-arrow','+'));
      group('바닥 '+(f.take.length>1?f.take.length+'장':type(f.take[0])),f.take,f.takenPi);
    }
    const result=f.take.length?(name?name+' · ':'')+(f.take.length+played.length)+'장 먹음'
      :f.how==='ppuk'?'뻑 · 세 장이 바닥에 묶임':f.how==='lay'?'짝이 없어 바닥에 놓임'
      :f.how==='draw'?'손패에 추가':f.kind==='bonus'?'보너스패':'';
    const cap=el('div','bt-impact');
    cap.append(el('b','',source),el('strong','',result));
    if(f.guk){
      const label=f.guk<0?'쌍피 → 열끗':'열끗 → 쌍피';
      cap.append(el('small','bt-guk',label+'<br>국진 피 '+(f.guk<0?'−':'+')+Math.abs(f.guk)));
    }
    row.appendChild(cap);
    const tally=$('.bt-tally',practiceBox);
    $('b',tally).textContent='이번 피 '+(f.pi<0?'−':'+')+fmt(Math.abs(f.pi))+'장';
    $('strong',tally).textContent='누적 '+fmt(f.total)+'장';
    const howUsed=({called:'부름만',plain:'기본만',met:'조건 충족'})[f.effect];
    const action=(f.chain?f.chain+'연쇄':'연쇄 추가 없음')+(howUsed?' · '+howUsed:'');
    const raw=f.pi-f.rob-f.guk;
    const how=f.guk||f.rob?' · 패 '+fmt(raw)+'장'+(f.rob?' + 강탈 '+fmt(f.rob)+'장':'')
      +(f.guk?(f.guk<0?' − ':' + ')+'국진 피 '+Math.abs(f.guk)+'장':''):'';
    $('.bt-parts',practiceBox).textContent=action+how;
    const kinds=[...played,...f.take].map(type);
    const set=[...new Set(kinds)].map(k=>k+' '+kinds.filter(x=>k===x).length+'장').join(' · ');
    const note=f.guk<0?'국진 '+(-f.guk/2)+'장을 쌍피에서 열끗으로 돌려 셌다. 열끗으로 센 점수가 같거나 더 높으면 이렇게 바뀐다.'
      :f.guk>0?'국진 '+(f.guk/2)+'장을 열끗 대신 쌍피로 세면 점수가 더 높아 피가 '+f.guk+'장 늘었다.'
      :f.how==='ppuk'?'같은 달 세 장이 바닥에 묶였다. 이 달의 패로 나중에 한꺼번에 먹을 수 있다.'
      :f.how==='lay'?m+'월 짝이 없어 이 패를 바닥에 뒀다. 다음에 같은 달 패가 나오면 먹을 수 있다.'
      :f.how==='draw'?'이 패는 손에 들어왔다. 아직 먹은 패가 아니어서 피가 늘지 않는다.'
      :f.take.length?m+'월끼리 맞아 '+set+'을 먹었다. '+(f.rob?'강탈로 피 '+fmt(f.rob)+'장을 더 받았다.':raw?'이번에 먹은 피는 '+raw+'장이다.':'광·열끗·띠는 피와 따로 센다.'):bonusStepNote(f);
    $('p',practiceBox).textContent=note;
  }
  function drawMoves(){
    row.replaceChildren();
    prev.disabled=page===0;next.disabled=page===pages-1;
    if (pages>1) {
      const start=page*per, end=Math.min(start+per,r.steps.length);
      const lo=Math.max(0,Math.min(start-4,r.steps.length-11));
      trail.replaceChildren();
      for(let i=lo;i<Math.min(r.steps.length,lo+11);i++){
        const step=r.steps[i], pic=el('img',i<start?'past':i<end?'current':'later');
        pic.src=art(cardDef(step.id).img);
        pic.alt=(i+1)+'번째 '+step.label;
        trail.appendChild(pic);
      }
      trail.appendChild(el('span','', (start+1)+(start+1===end?'':'~'+end)+' / '+r.steps.length));
    }
    if(single){drawSingle(r.steps[page]);return;}
    for(const [i,f] of r.steps.slice(page*3,page*3+3).entries()){
      const tile=el('button','bt-tile'),pic=BONUS_BY_ID[f.id]?bonusCard(f.id,{size:pages>1?51:65}):el('img','bt-face');
      tile.type='button';
      tile.setAttribute('aria-label',f.label+' 과정 보기');
      tile.onclick=()=>{practice.single=true;practice.index=page*per+i;drawPractice('.bt-mode');};
      if(pic.tagName==='IMG'){pic.src=art(cardDef(f.id).img);pic.alt=f.label;}
      if(i)row.appendChild(el('span','bt-arrow','›'));
      tile.append(pic,el('b','',f.label));
      if(f.chain)tile.appendChild(el('small','bt-number',f.chain+'연쇄'));
      row.appendChild(tile);
      if(meta.settings.shake)run(tile,[{opacity:0,transform:'translateY(10px) rotate(-7deg)'},{opacity:1,transform:'translateY(-4px) rotate(2deg)',offset:.68},{opacity:1,transform:'none'}],{duration:220,delay:i*85,easing:'ease-out',fill:'backwards'});
    }
  }
  function move(step){
    page=Math.max(0,Math.min(pages-1,page+step));drawMoves();audio.slap(.45);
    const btn=step>0?next:prev;
    if(btn.disabled)(step>0?prev:next).focus({preventScroll:true});
  }
  prev.onclick=()=>move(-1);next.onclick=()=>move(1);drawMoves();
  if(pair){
    const compare=el('div','bt-comparison');
    compare.setAttribute('role','group');
    compare.setAttribute('aria-label','같은 예시의 최종 피와 연쇄 비교');
    practice.both.forEach((end,i)=>{
      const cell=el('span','','<b>'+(i?'1고 뒤':'고 전')+'</b>최종 피 '+fmt(end.pi)+'장 · '+end.count+'연쇄');
      cell.setAttribute('aria-current',String(i===Number(afterGo)));
      compare.appendChild(cell);
    });
    practiceBox.appendChild(compare);
  }
  if(go)$('h3',practiceBox).appendChild(el('em','',afterGo?'1고 뒤':'고 전'));
  $('.bt-close',practiceBox).onclick=close;
  $('.bt-mode',practiceBox).onclick=()=>{
    practice.single=!single;
    practice.index=single?page:page*3;
    drawPractice('.bt-mode');
  };
  $('.bt-next',practiceBox).onclick=()=>{practice.index=0;practice.result=null;practice.both=null;practice.example=(example+1)%6;drawPractice('.bt-next');};
  if(go)$('.bt-go',practiceBox).onclick=()=>{practice.index=0;practice.result=null;practice.afterGo=!afterGo;drawPractice('.bt-go');};
  if(focus)$(focus,practiceBox).focus({preventScroll:true});
  audio.slap(.6);
  if(meta.settings.shake)run($('.bt-tally',practiceBox),[{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'none'}],{delay:r.frames.length*85,duration:185,fill:'backwards'});
}

function draw(deal = false) {
  const [n, all] = bonusCount(), ids = n < all || onSale(meta).length ? shelf(meta) : [], box = $('#bs-shelf'); box.innerHTML = ''; box.classList.toggle('none', !ids.length);
  $('#bs-vault').innerHTML = '<b>' + (!ids.length ? '모두 소장' : onSale(meta).length ? '한 장 무료' : '선택 완료') + '</b>';
  if (!ids.length) box.appendChild(el('p', '', `보너스패 ${all}장을 모두 모았다.`));
  const left = onSale(meta).length;
  $('#bs-note').innerHTML = !ids.length ? '' : left ? '<b>' + left + '장 중 1장</b>만 고를 수 있다 · 다음 도전을 마치면 바뀐다' : '선택 완료 · 다음 도전을 마치면 새로 고를 수 있다';
  ids.forEach((id, i) => {
    if (!left) { const s = el('div', 'bs-slot sold'), card = el('div', 'bs-card'); s.dataset.id = id; card.append(bonusCard(id), el('b', 'bs-mine', hasBonus(meta, id) ? '네 것' : '선택 마감')); s.append(card, el('div', 'bs-info frame', `<h3>${BONUS_BY_ID[id].name}</h3><p>${BONUS_BY_ID[id].text}</p>`)); box.appendChild(s); if (deal) flipIn(card, i, live); return; }
    const c = BONUS_BY_ID[id], s = el('div', 'bs-slot r' + c.rarity); s.dataset.id = id;
    const card = el('div', 'bs-card'); card.appendChild(bonusCard(id)); s.appendChild(card);
    const trial=el('button','btn btn-iron bs-try','미리 내기');
    trial.type='button';trial.setAttribute('aria-label',c.name+' 미리 내기');trial.setAttribute('aria-controls','bs-practice');trial.setAttribute('aria-expanded','false');
    trial.addEventListener('click',()=>tryGift(id,trial));
    card.addEventListener('click',()=>tryGift(id,trial));
    s.appendChild(el('div', 'bs-info frame', `<h3>${c.name}</h3><em class="q${c.rarity}">${kindOf(c)}</em>${mySet(id) ? `<em class="bs-set"> · ${mySet(id).name} ${mySet(id).n > 1 ? mySet(id).n + '장째' : '묶음'}</em>` : ''}${c.first ? `<strong class="bs-first">${LEAD_SAY}</strong>` : ''}<p>${textOf(c)}</p>${c.first ? '<small class="bs-one">도전마다 무작위 1장</small>' : ''}`)); if (c.first) s.classList.add('lead');
    const buy = el('button', 'btn bs-buy btn-gold', '<b>무료 선택</b>'); buy.setAttribute('aria-label', c.name + ' 무료 선택');
    const lk = linksWith(id, owned(meta)), mine = lk.map((l) => l.id); if (lk.length) { card.appendChild(el('b', 'bs-link', `내 패 ${lk.length}장과 맞음`)); $('.bs-info', s).appendChild(el('small', 'bs-mate', lk[0].why)); }
    const lit = (on) => { tellSet(on ? id : null); for (const m of $$('#bs-minis .bcard')) m.classList.toggle('kin', on && mine.includes(m.dataset.id)); }; s.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') lit(true); }); s.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') lit(false); }); buy.addEventListener('focus', () => lit(true)); buy.addEventListener('blur', () => lit(false));
    trial.addEventListener('focus',()=>lit(true));trial.addEventListener('blur',()=>lit(false));
    buy.addEventListener('click', () => take(id)); buy.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') audio.hover(); }); const actions=el('div','bs-actions');actions.append(trial,buy);s.appendChild(actions);
    box.appendChild(s); const inf = $('.bs-info', s); if (inf.scrollHeight > inf.clientHeight) inf.classList.add('tight'); if (inf.scrollHeight > inf.clientHeight) inf.classList.add('full'); /* 글이 아주 길면 까닭은 딱지에만 남긴다 */ if (deal) flipIn(card, i, live);
  });
  tellSet(); $('#bs-count').innerHTML = `모은 패<b>${n}<small> / ${all}</small></b>`; const minis = $('#bs-minis'); minis.innerHTML = ''; const got = owned(meta).slice(-9).reverse();
  for (const id of got) minis.appendChild(bonusCard(id, { size: 40 })); for (let i = got.length; i < Math.min(9, all); i++) minis.appendChild(el('i', 'bs-empty')); $('#bs-all').hidden = !n;
}
/** 모은 묶음의 진척 한 줄. 패에 손을 올리면 그 패를 골랐을 때로 바뀐다 */
function tellSet(id = null) { const l = id ? mySet(id) : setLines(owned(meta), true)[0]; const [a, b] = l ? l.text.split(' · ') : ['', '']; $('#bs-sets').innerHTML = l ? `<b>${id ? '고르면 ' : ''}${a}</b>${b ? `<small>${b}</small>` : ''}` : setRule() ? `<b>${setRule()}</b><small>보너스패와 부적을 함께 센다</small>` : ''; }
async function flipIn(card, i, my) {
  const back = bonusBack(), face = $('.bcard', card); card.appendChild(back); face.style.visibility = 'hidden'; const gate = bannerDue ? bannerGate : null; if (gate) { card.style.visibility = 'hidden'; await gate; if (my !== live || !card.isConnected) return; card.style.visibility = ''; } const wait = 120 + i * 150;
  run(card, [{ transform: 'translate(-420px, 190px) rotate(-24deg) scale(.5)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'none' }], { duration: 340, delay: wait, easing: 'cubic-bezier(.2,.9,.3,1.1)', fill: 'backwards' });
  await sleep(wait + 180); if (my === live) audio.slap(0.35); await sleep(260 + i * 60);
  if (my === live) { audio.flip?.(); if (BONUS_BY_ID[face.dataset.id].rarity === 3) audio.seal?.(); } run(card, [{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }], { duration: 110 });
  await sleep(110); back.remove(); face.style.visibility = ''; run(card, [{ rotate: 'y 90deg' }, { rotate: 'y 0deg' }], { duration: 150, easing: 'ease-out' });
}
let bannerDue = false;
let bannerGate = null, openGate = null, endBanner = null;
/** 보너스패가 무엇인지 보여 주는 짧은 보기. 석 장이 차례로 터지고 되풀이한다(bonus.css 의 why*). 처음 연 때는 크게, 그 뒤에는 제목 옆에 작게 */
const WHY = ['b_mungori', 'b_janbul', 'b_gutpan'];
const whyCards = (size, big) => { const row = el('div', 'why-row'); WHY.forEach((id, k) => { const b = BONUS_BY_ID[id], c = el('div', 'why-c'); c.style.setProperty('--k', k); c.append(el('i', 'why-hit'), bonusCard(id, { size, name: false })); if (big) c.appendChild(el('b', 'why-t', k === WHY.length - 1 ? '강탈!' : `피 +${b.pi}`)); row.appendChild(c); }); return row; };
const why = () => [whyCards(27, false), el('span', '', '<b>공짜로 한 장 더</b> 내는 패')];
/** 소개를 걷는 첫 누름으로 뒤의 무료 선택이 실행되지 않게 한다. */
function banner() {
  const n = el('div', 'bs-banner', '<b>한 장 골라 가져가렴</b><p><em>그림을 눌러</em> 먼저 써 보고, 마음에 드는 패를 골라라</p>'); n.appendChild(whyCards(150, true)); $('#bs-room').appendChild(n); audio.gong(1); audio.unlockFx?.(); let over = false; const my = live;
  const end = () => { if (over) return; over = true; endBanner = null; dlg.removeEventListener('click', end); dlg.removeEventListener('keydown', key, true); openGate?.(); run(n, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translate(150px, -250px) scale(.3)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }).onfinish = () => n.remove(); run($('#bs-why'), [{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: 180, fill: 'backwards' }); };
  const key = (ev) => { ev.preventDefault(); ev.stopPropagation(); end(); }; endBanner = end; dlg.addEventListener('click', end); dlg.addEventListener('keydown', key, true);
  run(n, [{ opacity: 0, transform: 'scale(1.5)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' }); (async () => { for (let k = 0; k < 3; k++) { await sleep(k ? 300 : 480); if (over || my !== live) return; audio.slap(0.35 + k * 0.2); audio.tack?.(k * 3); } })(); sleep(5600).then(() => { if (my === live) end(); });
}

let taking = false;
/** 선택한 패를 크게 펼친다 (60fps Canvas 진법·광선 VFX + 스튜디오 SFX). */
async function take(id, { autoClose = false } = {}) {
  if (endBanner || taking) return; closePractice(); const slot = $(`.bs-slot[data-id="${id}"]`), c = BONUS_BY_ID[id], r = buyBonus(meta, id);
  if (!r.ok) { audio.deny(); if (slot) run(slot, [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 200 }); return; }
  picked=id;unfilter();taking = true; saveMeta(); haptic(12, 1); const my = live, box = $('#bs-open'), on = () => my === live, big = r.first || c.rarity === 3;
  audio.flip?.(true); await sleep(100); if (!on()) { taking = false; return; }
  box.className = `r${c.rarity}${r.first ? ' first' : ''}`; box.innerHTML = ''; box.hidden = false; dlg.focus({ focusVisible: false }); audio.holdDuck?.(0.35);
  const gachaFx = meta.settings.lowSpec ? null : attachGachaVfx(box, { rarity: r.first ? 3 : c.rarity, cx: 640, cy: 226 });
  const card = el('div', 'bo-card'), face = bonusCard(id, { size: 216 }), back = bonusBack(); card.append(face, back); face.style.visibility = 'hidden'; card.style.zIndex = '2'; box.appendChild(card);
  try {
    const from = slot ? (slot.offsetLeft + slot.offsetWidth / 2 + $('#bs-shelf').offsetLeft - 640) : 0; run(card, [{ transform: `translate(${from}px, -90px) scale(.65)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1)' }); await sleep(320);
    const steps = r.first ? 4 : big ? 3 : 2;
    for (let k = 0; k < steps && on(); k++) { const a = 3 + k * 4; audio.tack?.(k * 4); audio.talisman?.(k * 3); gachaFx?.pulse((k + 1) / steps); run(card, [{ transform: 'none' }, { transform: `rotate(${-a}deg) scale(${1.03 + k * 0.03})` }, { transform: `rotate(${a}deg) scale(${1.05 + k * 0.04})` }, { transform: 'none' }], { duration: 230 }); await sleep(r.first ? 330 : 240); }
  } finally {
    audio.holdDuck?.(1);
  }
  if (on()) {
    run(card, [{ rotate: 'y 0deg' }, { rotate: 'y 90deg' }], { duration: 90 }); await sleep(90); back.remove(); face.style.visibility = ''; run(card, [{ rotate: 'y 90deg', scale: 1 }, { rotate: 'y -14deg', scale: 1.16, offset: 0.5 }, { rotate: 'y 0deg', scale: 1 }], { duration: 420, easing: 'ease-out' });
    box.classList.add('open'); gachaFx?.burst(); haptic(big ? [26, 22, 48] : 16, 2); (r.first ? audio.jackpot : audio.unlockFx || audio.jackpot).call(audio); audio.coin?.(big ? 18 : 6); if (big) { audio.gong(1); shake(true); } const [n, all] = bonusCount();
    const txt = el('div', 'bo-text', `<em>${r.first ? '네 첫 보너스패' : autoClose ? '보너스패 자동 획득!' : c.first ? '길잡이패' : `${RARITY[c.rarity].name} 보너스패`}</em><h3>${c.name}</h3><p>${textOf(c)}</p><span>${c.first ? '모은 길잡이패 중 <b>한 장</b>만 매판 첫손에 온다' : '도전마다 <b>너만 쓰는</b> 더미에 섞인다'} · 모은 패 <b>${n} / ${all}</b></span>`);
    txt.style.zIndex = '2'; box.appendChild(txt); link(box, id, on);
    const ok = el('button', 'btn btn-gold', '좋다'); ok.style.zIndex = '3'; box.appendChild(ok); await sleep(r.first ? 700 : 350); if (on()) { ok.focus({ focusVisible: false }); await new Promise((done) => { const end = () => { box.removeEventListener('click', end); dlg.removeEventListener('close', end); done(); }; box.addEventListener('click', end); dlg.addEventListener('close', end); }); }
  }
  gachaFx?.stop();
  const face0 = $('.bcard', card)?.getBoundingClientRect(); box.hidden = true; box.innerHTML = ''; taking = false; if (!dlg.open) return;
  if (autoClose) { dlg.close(); return; }
  draw(); if (my === live) keep(id, face0, big);
  greet(); $('#bs-out').focus({ focusVisible: false });
}
/** 새 패가 열리면 이어지는 내 패들이 양옆에서 걸어 나와 불빛으로 이어진다. 넷까지 */
async function link(box, id, on) {
  const l = myMates(meta, id), show = l.slice(0, 4); if (!show.length) return; await sleep(420);
  for (const [k, m] of show.entries()) {
    if (!on() || box.hidden) return; const side = k % 2 ? 1 : -1, x = side * (208 + (k >> 1) * 112), n = el('div', 'bo-mate'), t = el('i', 'bo-link'); n.appendChild(bonusCard(m, { size: 92 })); n.style.left = 594 + x + 'px'; t.style.cssText = `left:${side < 0 ? 640 + x + 40 : 742}px;width:${Math.abs(x) - 142}px`; box.append(t, n);
    run(n, [{ opacity: 0, transform: `translateX(${side * 90}px) scale(.7) rotate(${side * 14}deg)` }, { opacity: 1, transform: `translateX(${side * -8}px) scale(1.08)`, offset: 0.7 }, { opacity: 1, transform: `rotate(${side * 3}deg)` }], { duration: 260, easing: 'ease-out', fill: 'both' }); run(t, [{ opacity: 0, transform: `scaleX(.1)` }, { opacity: 1, transform: 'none' }], { duration: 200, delay: 170, fill: 'both' }); audio.tack?.(4 + k * 2); await sleep(120);
  }
  if (on() && !box.hidden) $('.bo-text', box)?.appendChild(el('div', 'bo-kin', `<b>내 패 ${l.length}장과 맞는다</b> ${linksWith(id, l)[0].why}`));
}
/** 가게 방 안의 좌표. 창은 화면 크기에 맞춰 줄어 있다 */
const spot = (n) => { const b = $('#bs-room').getBoundingClientRect(), k = b.width / $('#bs-room').offsetWidth || 1, r = n.getBoundingClientRect ? n.getBoundingClientRect() : n; return { x: (r.left - b.left) / k, y: (r.top - b.top) / k, w: r.width / k, h: r.height / k }; };
/** 붙는다: 드러난 패가 모은 패의 첫 자리로 날아가 박힌다 */
function keep(id, from, big) {
  const own = $('#bs-minis .bcard'); if (!own || own.dataset.id !== id || !from?.width) return; const a = spot(from), b = spot(own), g = el('div', 'bs-fly'), z = a.w / b.w, x = a.x + a.w / 2 - b.x - b.w / 2, y = a.y + a.h / 2 - b.y - b.h / 2;
  g.style.cssText = `left:${b.x + b.w / 2 - 108}px;top:${b.y + b.h / 2 - 162}px`; g.appendChild(bonusCard(id, { size: 216 })); $('#bs-room').appendChild(g); own.style.visibility = 'hidden'; const s = (k) => (k * b.w) / 216; audio.whoosh();
  run(g, [{ transform: `translate(${x}px, ${y}px) scale(${s(z)})`, easing: 'cubic-bezier(.4,0,.3,1)' }, { transform: `translate(0, -46px) scale(${s(big ? 3 : 2.2)}) rotate(-8deg)`, offset: 0.68 }, { transform: `translate(0, -52px) scale(${s(big ? 3.1 : 2.3)})`, offset: 0.82, easing: 'cubic-bezier(.7,0,1,.5)' }, { transform: `scale(${s(1)})` }], { duration: big ? 620 : 460, fill: 'forwards' }).onfinish = () => {
    g.remove(); own.style.visibility = ''; if (!dlg.open) return; (audio.seal || audio.stamp).call(audio); audio.slap(big ? 1 : 0.6); shake(big); run(own, [{ transform: 'scale(1.5)' }, { transform: 'scale(.86)' }, { transform: 'none' }], { duration: 240 });
    if (meta.settings.shake) $$('#bs-minis > *').forEach((m, k) => { if (k) run(m, [{ translate: '0 0' }, { translate: `0 ${-(big ? 12 : 6) / Math.max(1, k * 0.7)}px` }, { translate: '0 2px' }, { translate: '0 0' }], { duration: 230, delay: k * 26 }); });
  };
}
/** 창 안에서 튀는 엽전과 불티 */
function burst(box, n) {
  for (let k = 0; k < n; k++) {
    const s = el('i', 'bo-spark'), a = Math.random() * Math.PI * 2, d = 140 + Math.random() * 380, z = 14 + Math.random() * 24; s.style.cssText = `width:${z}px;height:${z}px;background-image:url('assets/icons/i0${k % 3 ? 1 : 2}.png')`; box.appendChild(s);
    run(s, [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d * 0.7 - 70}px) rotate(${a * 200}deg)`, opacity: 1, offset: 0.55, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * d * 1.15}px, ${Math.sin(a) * d * 0.7 + 260}px) scale(.7) rotate(${a * 420}deg)`, opacity: 0 }], { duration: 1000 + Math.random() * 700, easing: 'cubic-bezier(.1,.8,.4,1)', fill: 'forwards' }).onfinish = () => s.remove();
  }
}

// ───────────────────────── 도감의 보너스패 칸 ─────────────────────────
const filt = { r: 0, w: '', left: false }; let picked = null; const unfilter = () => Object.assign(filt, { r: 0, w: '', left: false }); setTimeout(() => { $('#dlg-codex')?.addEventListener('close', unfilter); $('#codex-tabs')?.addEventListener('click', unfilter, true); }); // 도감을 닫거나 갈래를 다시 누르면 거르개를 푼다. 다시 왔을 때 몇 장만 보이지 않게
/** redraw: 거르개를 바꾼 뒤 도감을 다시 그린다 */
export function drawBonus(body, isNew, redraw) {
  const has = (b) => hasBonus(meta, b.id), left = el('div', 'tx-filter'), grid = el('div', 'tx-grid bx-grid'), side = el('div', 'tx-side tex'); body.append(left, grid, side);
  const chip = (key, name, on, set, cls = '', of = null) => { const b = el('button', cls + (on ? ' on' : ''), `<span>${name}</span>${of ? `<em>${of.filter(has).length}/${of.length}</em>` : ''}`); b.dataset.f = key; b.addEventListener('click', () => { audio.ui(); set(); redraw(); }); return b; };
  left.appendChild(el('h4', '', '등급')); left.appendChild(chip('b0', '전부', !filt.r, () => { filt.r = 0; }, '', BONUS)); for (const r of [1, 2, 3]) left.appendChild(chip('b' + r, RARITY[r].name, filt.r === r, () => { filt.r = r; }, 'q' + r, BONUS.filter((b) => !b.first && b.rarity === r)));
  const LEADS = BONUS.filter((b) => b.first); if (LEADS.length) left.appendChild(chip('blead', '길잡이패', filt.r === 'lead', () => { filt.r = 'lead'; }, 'qlead', LEADS));
  const keyOf = (b) => linkOf(b.id)?.set || b.when?.if, keys = Object.keys(SETS).filter((k) => BONUS.some((b) => keyOf(b) === k)), bySet = keys.length > 0; // 묶음이 있는 데이터면 묶음으로, 없으면 언제 듣는지로 거른다
  left.appendChild(el('h4', '', bySet ? '묶음' : '언제 듣나')); const gs = el('div', 'tx-groups bx-when' + (bySet ? ' set' : '')); left.appendChild(gs); for (const w of ['', ...(bySet ? keys : new Set(BONUS.map(keyOf)))]) gs.appendChild(chip('w' + w, w ? SETS[w] || WHEN[w].name : '전부', filt.w === w, () => { filt.w = w; }));
  left.appendChild(chip('left', '못 모은 것만', filt.left, () => { filt.left = !filt.left; }, 'tx-lock')); left.appendChild(el('div', 'tx-vault', `도전마다<b>한 장 무료</b>`));
  const history=el('button','bh-open','연계 기록 ›');
  left.insertBefore(history,$('.tx-vault',left));
  history.addEventListener('click',()=>{
    audio.ui();
    const scroll=grid.scrollTop;
    bonusHistoryPanel(body,picked,id=>{
      const jump=id && id!==picked && hasBonus(meta,id);
      if(jump){
        picked=id;
        if(!list.some(b=>b.id===id))unfilter();
      }
      redraw();
      const next=$('.bx-grid',body);
      if(!jump)next.scrollTop=scroll;
      const target=jump?$('.tc.on',next):$('.bh-open',body);
      target?.focus({preventScroll:true});
      if(jump)target?.scrollIntoView({block:'nearest'});
    },(box,id,close)=>renderPractice(box,{id,owned:true,example:0,afterGo:false},close,'.bt-close'));
  });
  grid.dataset.q = 'bonus' + [filt.r, filt.w, filt.left].join(); const list = BONUS.filter((b) => (!filt.r || (b.first ? 'lead' : b.rarity) === filt.r) && (!filt.w || keyOf(b) === filt.w) && (!filt.left || !has(b))).sort((a, b) => !!b.first - !!a.first || has(b) - has(a) || a.rarity - b.rarity);
  if (!list.length) grid.appendChild(el('p', 'tx-none', filt.left ? '여기 것은 모두 모았다.' : '여기에는 패가 없다.'));
  const choose = (b) => { picked = b.id; const kin = matesOf(b.id); for (const n of grid.children) { const on = n.dataset.id === b.id; n.classList.toggle('on', on); if (n.tagName === 'BUTTON') n.setAttribute('aria-pressed', String(on)); n.classList.toggle('kin', kin.includes(n.dataset.id)); } detail(side, b, (id) => { const n = $(`[data-id="${id}"]`, grid); if (n) n.scrollIntoView({ block: 'nearest' }); choose(BONUS_BY_ID[id]); }); };
  const leads = list.filter((b) => b.first).length; // 길잡이패는 제목을 달아 맨 앞에 모은다
  if (leads) grid.appendChild(el('h4', 'bx-head', `길잡이패<small>도전마다 모은 길잡이패 중 한 장만 뽑아 매판 첫손에 준다</small>`));
  for (const [k, b] of list.entries()) {
    if (leads && k === leads) grid.appendChild(el('h4', 'bx-head', '섞이는 보너스패'));
    const got = has(b), sale = !got && onSale(meta).includes(b.id), n = el('button', `tc r${b.rarity}${got ? '' : ' shut'}${sale ? ' sale' : ''}`); n.dataset.id = b.id; n.append(bonusCard(b.id, { size: 78, locked: !got }), el('span', 'tn', b.name)); if (isNew(b.id)) n.appendChild(el('b', 'newmark', '새')); if (sale) n.appendChild(el('b', 'bx-sale', '가게에'));
    n.addEventListener('click', () => { audio.ui(); choose(b); }); n.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') audio.hover(); }); n.addEventListener('focus', () => { if (n.matches(':focus-visible')) choose(b); }); grid.appendChild(n);
  }
  // 맨 끝의 빈 패: 거르개를 쓰지 않을 때만 놓이고, 모은 수에는 들지 않는다
  if (!filt.r && !filt.w && !filt.left) { const n = el('button', 'tc bx-blank'); n.dataset.id = BLANK.id; n.append(blankCard({ size: 78 }), el('span', 'tn', BLANK.name)); const go = () => choose(BLANK); n.addEventListener('click', () => { audio.ui(); go(); }); n.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch') audio.hover(); }); n.addEventListener('focus', () => { if (n.matches(':focus-visible')) go(); }); grid.appendChild(n); if (picked === BLANK.id) { go(); return; } }
  // 인수 직후와 다시 켰을 때에는 마지막으로 산 패부터. 같은 도감에서 고른 다른 패도 존중한다.
  const last=owned(meta).at(-1);
  const first=list.find(b=>b.id===picked)||list.find(b=>b.id===last)||list[0];
  if(first){
    choose(first);
    if(first.id===last) requestAnimationFrame(()=>{
      const n=$('.tc.on',grid);
      if(!n||n.dataset.id!==last||!grid.isConnected)return;
      const rect=grid.getBoundingClientRect(),r=n.getBoundingClientRect();
      if(r.top<rect.top||r.bottom>rect.bottom)n.scrollIntoView({block:'nearest'});
    });
  }
}
/** 글이 길면 자리가 날 때까지 그림을 조금씩 줄이고, 그래도 모자라면 글 사이를 좁힌다 */
function detail(side, b, go) {
  side.classList.remove('snug'); paint(side, b, go); const c = $('.ts-card .bcard', side), f = $('.ts-foot', side), up = f?.previousElementSibling; if (!c || !up) return;
  const fits = () => side.scrollHeight <= side.clientHeight + 1 && f.offsetTop - up.offsetTop - up.offsetHeight >= 8, full = parseFloat(c.style.getPropertyValue('--bw')) || 98;
  for (const [snug, sizes] of [[false, [full, 90, 82, 74]], [true, [full, 90, 82, 74, 62, 52]]]) { side.classList.toggle('snug', snug); for (const w of sizes) { if (w > full) continue; c.style.setProperty('--bw', w + 'px'); if (fits()) return; } }
}
function paint(side, b, go) {
  if (b === BLANK) { side.innerHTML = ''; const box = el('div', 'ts-card'); box.appendChild(blankCard({ size: 150 })); side.append(box, el('div', 'ts-text', `<h3>${BLANK.name}</h3><p class="bx-say">${blankSay(...bonusCount()).replaceAll(". ", ".<br>")}</p>`)); return; }
  const got = hasBonus(meta, b.id), onShelf = !got && onSale(meta).includes(b.id); side.innerHTML = ''; const box = el('div', 'ts-card r' + b.rarity); box.appendChild(bonusCard(b.id, { size: matesOf(b.id).length ? 98 : 118, locked: !got })); side.appendChild(box); const st = storyOf(b.id);
  side.appendChild(el('div', 'ts-text', `<h3>${b.name}</h3><div class="ts-tag"><b class="${b.first ? 'qlead' : 'q' + b.rarity}">${kindOf(b)}</b><b>피 ${b.pi}장</b>${linkOf(b.id)?.set ? `<b class="bs-set">${SETS[linkOf(b.id).set]} 묶음</b>` : ''}</div><p>${b.text}</p>${linkOf(b.id)?.set ? `<div class="bx-set">${setLine(linkOf(b.id).set, owned(meta), true).text.replace(/ · (.*)/, '<small>$1</small>')}</div>` : ''}${!st ? '' : got ? `<div class="bx-story"><b>${st.who}</b><p>${st.text}</p></div>` : '<div class="bx-story shut"><p>이 패를 모으면 사연이 들린다</p></div>'}`));
  const kin = matesOf(b.id).sort((x, y) => hasBonus(meta, y) - hasBonus(meta, x)), mine = kin.filter((x) => hasBonus(meta, x)).length;
  if (kin.length) { const row = el('div', 'bx-kin', `<b>서로 맞는 패 <em>${mine}/${kin.length}</em></b>`), l = el('div'); for (const id of kin.slice(0, 6)) { const n = el('button', 'bx-k'); n.setAttribute('aria-label', BONUS_BY_ID[id].name); n.appendChild(bonusCard(id, { size: 32, locked: !hasBonus(meta, id) })); n.addEventListener('click', () => { audio.ui(); go?.(id); }); l.appendChild(n); } row.appendChild(l); side.appendChild(row); }
  const foot = el('div', 'ts-foot bx-foot', got ? '<span><i class="ic ic-seal"></i>네 것이다. ' + (b.first ? '도전마다 한 장만 뽑는다' : '도전마다 더미에 섞일 수 있다') + '</span>' : `<span>${onShelf ? '지금 무료로 고를 수 있다' : '도전을 마친 뒤 최대 세 장 중 한 장 무료'}</span>`);
  if (onShelf && !dlg.open) { const g = el('button', 'btn btn-gold', '선물 고르기'); g.addEventListener('click', () => { audio.ui(); $('#dlg-codex').close(); openBonus(); }); foot.appendChild(g); } side.appendChild(foot);
}

// ───────────────────────── 새 런에 섞인 패 ─────────────────────────
let mixEnd = null;
onGameChanged(() => mixEnd?.());
/** 이번 런에 섞인 패를 펼친다. 저절로 닫히지 않고, 누르거나 키를 치면 바로 넘어간다 */
export async function showMix(ids) {
  if (!ids.length || window.__HOLD__) return; const lead = ids.find(isLead); ids = ids.filter((id) => !isLead(id)); const n = ids.length, [size, cols] = n <= 6 ? [lead ? 112 : 132, 6] : n <= 14 ? [lead ? 88 : 104, 7] : n <= 24 ? [84, 8] : n <= 36 ? [70, 12] : [56, 15];
  const box = el('div', '', `${lead ? `<div class="bm-lead"><div><small>이번 도전의 길잡이패</small><strong>${BONUS_BY_ID[lead].name} · ${SETS[linkOf(lead)?.set] || ''} 덱</strong><span>이 한 장만 매판 첫손 고정${linkOf(lead)?.set ? ` · ${setLine(linkOf(lead).set, game?.setCards || [lead, ...ids]).count}` : ''}</span></div></div>` : ''}${n ? `<h2>${lead ? '함께' : '이번 도전에'} 섞인 네 보너스패 <b>${n}장</b></h2>` : ''}<div class="bm-row"></div>`); if (lead) { const c = bonusCard(lead, { size: 104 }); $('.bm-lead', box).prepend(c); box.classList.add('has-lead'); if (!isReducedMotion()) run(c, [{ transform: 'scale(2.2) rotate(-12deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1)' }); audio.gong?.(0.6); } box.id = 'bonus-mix'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '이번 도전에 섞인 보너스패'); const row = $('.bm-row', box); row.style.setProperty('--bw', size + 'px'); stage.appendChild(box);
  // 묶음끼리 모아 세우고 밑에 진척을 적는다. 처음부터 붙어 있는 부적도 함께 센다
  const have = game?.setCards || [...(lead ? [lead] : []), ...ids, ...(game?.talismans || []).map((t) => t.id)], setOf = (id) => linkOf(id)?.set || '', lines = setLines(have).sort((x, y) => y.n - x.n || (y.set === setOf(lead)) - (x.set === setOf(lead))) /* 장수가 같으면 길잡이의 묶음이 먼저 */, order = [...lines.map((l) => l.set), '']; ids = ids.slice().sort((a, b) => order.indexOf(setOf(a)) - order.indexOf(setOf(b))); const homes = {};
  for (const s of order) { if (!ids.some((id) => setOf(id) === s)) continue; const g = el('div', 'bm-set'), c = el('div', 'bm-cards'), l = lines.find((x) => x.set === s); c.style.setProperty('--cols', Math.min(cols, ids.filter((id) => setOf(id) === s).length)); g.appendChild(c); if (l) g.appendChild(el('b', l === lines[0] ? 'top' : '', l.count)); homes[s] = c; row.appendChild(g); }
  if (lines[0]) box.appendChild(el('p', 'bm-goal', `${lines[0].text}<small>‘할 때마다’ 조건을 채워야 발동 · 한 차례 기준</small>`)); box.appendChild(el('p', 'bm-go', '아무 데나 누르면 시작한다'));
  let over = false; const gate = new Promise((r) => { mixEnd = () => { over = true; r(); }; }), wait = (ms) => Promise.race([sleep(ms), gate]); box.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); haptic(10); mixEnd?.(); });
  if (lead) await wait(420); const step = Math.min(80, 720 / Math.max(1, n)); ids.forEach((id, i) => { const c = bonusCard(id, { size, name: size >= 84 }); homes[setOf(id)].appendChild(c); if (!isReducedMotion()) run(c, [{ transform: 'translateY(260px) rotate(18deg) scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, delay: i * step, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'backwards' }); });
  for (let i = 0; i < n && !over; i++) { audio.flip?.(); if (i < 3) haptic(8); await wait(step); }
  if (!over && !isReducedMotion()) { const lastC = $$('.bcard', box).at(-1); lastC?.classList.add('bm-glint'); }
  await gate; audio.whoosh?.(); // 저절로 닫히지 않는다. 누르거나 키를 치면 곧바로 넘어간다
  mixEnd = null; box.remove();
}
window.addEventListener('keydown', (ev) => { if (!mixEnd || ev.ctrlKey || ev.altKey || ev.metaKey || /^(F\d+|Shift|Control|Alt|Meta|CapsLock)/.test(ev.key)) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) mixEnd(); }, true); // 누르고 있던 키로는 넘어가지 않는다
