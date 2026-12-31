import { $, $$, el, art, mount, audio, haptic } from '../core.js?v=r348';
import { TALISMAN_BY_ID, EDITIONS } from '../data/relics.js?v=r348';
import { SINMUL_BY_ID } from '../data/growth.js?v=r348';

const defs={...TALISMAN_BY_ID,...SINMUL_BY_ID};
const points=v=>v.toLocaleString('ko-KR')+'점';
const difference=v=>(v>0?'+':v<0?'−':'')+points(Math.abs(v));
// 전체 점수와 한 장을 뺀 점수는 각각 저장된 셈을 그대로 보여 준다. 이전 판에 없는 값은 보충하지 않는다.
function breakdown(score,t) {
  const a=[t.withoutBase,t.withoutMult,t.withoutFinal],b=[score.base,score.mult,score.final];
  if(![...a,...b].every(Number.isFinite))return null;
  const changes=b.map((v,i)=>v!==a[i]);
  const text=v=>v.toLocaleString('ko-KR',{maximumFractionDigits:2});
  const unit=(value,k)=>k===0?text(value)+'점':k===1?'× '+text(value)+'배':(value<0?'− ':'+ ')+text(Math.abs(value))+'점';
  const formula=(row,capped)=>{
    const parts=row.map((v,i)=>{
      if(i===2&&!v&&!changes[i])return '';
      const value=unit(v,i);
      return changes[i]?'<mark>'+value+'</mark>':'<span>'+value+'</span>';
    });
    const raw=Math.round(row[0]*row[1]*100)/100;
    const limit=capped?'점수 상한':!Number.isInteger(raw)?'소수점 버림':'';
    return '<div class="credit-formula">'+parts.join('')+(limit?'<small>'+limit+'</small>':'')+'</div>';
  };
  const names=['기본점','배수','마지막 더하기'].filter((_,i)=>changes[i]);
  return {left:formula(a,t.withoutCapped),right:formula(b,score.capped),stage:names.join(' · ')};
}
mount('#dialogs',`<dialog class="dlg frame" id="dlg-credits" aria-labelledby="credit-title">
  <header><h2 id="credit-title">부적별 점수</h2><span></span>
    <button class="x" data-close aria-label="부적별 점수 닫기">✕</button></header>
  <div class="credit-grid">
    <div><h3>붙인 순서 <small>한 장씩 선택</small></h3><div id="credit-list"></div></div>
    <section class="frame" id="credit-paper" aria-live="polite"></section>
  </div>
  <footer>같은 패로 부적 한 장만 빼고 다시 셉니다. 각 판에서 점수가 오른 만큼만 도전 누적에 더합니다.<br>
    두 부적이 함께 올린 점수는 양쪽에 잡힙니다. 부적별 차이를 모두 더하면 실제 점수와 다를 수 있습니다.</footer>
</dialog>`);
const dlg=$('#dlg-credits'),list=$('#credit-list'),paper=$('#credit-paper');
function size(){
  if(!dlg.open)return;
  const vv=window.visualViewport, vw=vv?vv.width:innerWidth, vh=vv?vv.height:innerHeight;
  const cs=getComputedStyle(document.documentElement);
  const safeW=Math.max(240,vw-(parseFloat(cs.getPropertyValue('--sal'))||0)-(parseFloat(cs.getPropertyValue('--sar'))||0));
  const safeH=Math.max(180,vh-(parseFloat(cs.getPropertyValue('--sat'))||0)-(parseFloat(cs.getPropertyValue('--sab'))||0));
  dlg.style.setProperty('--dlg-scale',Math.min(1.22,safeW*.95/dlg.offsetWidth,safeH*.94/dlg.offsetHeight));
}
window.addEventListener('resize',size);
window.visualViewport?.addEventListener('resize',size);
dlg.addEventListener('close',()=>{if(dlg.open)return;list.replaceChildren();paper.replaceChildren();});
dlg.addEventListener('keydown',ev=>{
  if(ev.altKey||ev.ctrlKey||ev.metaKey)return;
  const buttons=$$('button',list);
  const i=buttons.indexOf(document.activeElement);
  const next=({ArrowUp:i-1,ArrowLeft:i-1,ArrowRight:i+1,ArrowDown:i+1,Home:0,End:buttons.length-1})[ev.code];
  if(!Number.isInteger(next))return;
  ev.preventDefault();ev.stopPropagation();
  const b=buttons[Math.max(0,Math.min(buttons.length-1,next))];
  b?.focus({preventScroll:true});b?.scrollIntoView({block:'nearest'});b?.click();
});

// 스톱 때 남긴 값만 읽는다. 부적 순서와 점수는 지금 상태에서 재계산하지 않는다.
export function openCredits(records,score,context,selected){
  const total=score?.total;
  if(dlg.open||!Array.isArray(records))return;
  const rows=records.map((t,i)=>({...t,pos:i+1})).filter(t=>Object.hasOwn(defs,t.id)&&Number.isFinite(t.gain));
  if(!rows.length)return;
  const hasRound=Number.isFinite(total)&&rows.every(t=>Number.isFinite(t.without));
  const delta=t=>hasRound?total-t.without:t.gain;
  const preferred=rows.find(t=>selected!=null&&t.uid===selected)||rows.reduce((x,y)=>delta(y)>delta(x)?y:x);
  $('header span',dlg).textContent=context;
  list.replaceChildren();
  const select=t=>{
    for(const b of $$('button',list))b.setAttribute('aria-pressed',String(+b.dataset.slot===t.pos));
    const d=defs[t.id],diff=delta(t),ed=EDITIONS[t.ed]?.name;
    const pair=hasRound?breakdown(score,t):null;
    const bar=(label,value,style,formula)=>{
      const width=Math.max(total,t.without)?value/Math.max(total,t.without)*100:0;
      return '<div class="credit-meter '+style+'"><span>'+label+'</span><b>'+points(value)+'</b>'+(formula||'')+'<i><u style="width:'+width+'%"></u></i></div>';
    };
    const compare=hasRound?bar('이 부적을 빼면',t.without,'',pair?.left)+bar('실제 스톱 점수',total,'real',pair?.right)
      +'<div class="credit-diff '+(diff<0?'down':'')+'"><span>이번 차이</span><strong>'+difference(diff)+'</strong></div>':'';
    const hint=!hasRound?'이번 판의 스톱 기록이 없어 누적 점수만 보입니다.'
      :t.asleep?'정산 때 봉인된 부적입니다.'
      :t.gone==='eaten'?'스톱 정산에 반영된 뒤 판 끝에 맷돌에 갈려 소멸했습니다.'
      :t.gone==='spoiled'?'스톱 정산에 반영된 뒤 곶감이 다해 소멸했습니다.'
      :pair?.stage&&diff===0?'강조된 항이 바뀌었지만 최종 점수는 같습니다.'
      :diff===0?'이미 받은 패나 냥은 그대로 두고 점수만 비교합니다.'
      :diff<0?'이 부적을 빼면 점수가 더 높습니다. 순서와 조건을 확인해 보세요.'
      :pair?.stage?'바뀐 항목　'+pair.stage+'　·　조합 효과 포함'
      :'이 부적이 있을 때 '+points(diff)+' 더 높았습니다.';
    const goneTag=t.gone==='eaten'?' · 맷돌 소멸':t.gone==='spoiled'?' · 판 끝 소멸':'';
    paper.innerHTML='<div class="credit-lead"><img alt=""><div><small></small><h3></h3></div></div>'+compare
      +'<div class="credit-diff sum"><span>도전 누적</span><strong>'+difference(t.gain)+'</strong></div><p>'+hint+'</p>';
    $('img',paper).src=art(d.img);
    $('h3',paper).textContent=d.name;
    $('small',paper).textContent=t.pos+'번 칸'+(ed?' · '+ed:'')+(t.asleep?' · 봉인':'')+goneTag;
    if(dlg.open)size();
  };
  for(const t of rows){
    const d=defs[t.id],b=el('button','credit-pick');
    b.type='button';b.dataset.slot=t.pos;
    const pic=el('img');pic.src=art(d.img);pic.alt='';
    const name=el('span');name.textContent=d.name;
    const v=el('b',delta(t)<0?'down':'');v.textContent=difference(delta(t));
    b.append(el('small','',t.pos),pic,name,v);
    b.onclick=()=>{audio.ui();haptic(7);select(t);};
    list.appendChild(b);
  }
  select(preferred);audio.ui();dlg.showModal();size();
  const active=$('[aria-pressed="true"]',list);
  active?.scrollIntoView({block:'nearest'});
  active?.focus({preventScroll:true});
}
