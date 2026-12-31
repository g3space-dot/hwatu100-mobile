import { $, el, audio, meta, fmt, haptic } from '../core.js?v=r327';
import { SETS } from '../data/bonus.js?v=r327';
import { cardRecordRows } from '../bonusHistory.js?v=r327';
import { bonusCard } from './bonuscard.js?v=r327';
import { owned } from './bonusbook.js?v=r327';

const count=x=>x.toLocaleString('ko-KR');
const signed=r=>r.met>0;
function tip({c}) {
  if(c.first)return '같은 묶음부터 한 장을 부른다. 부른 패는 피와 연쇄만 보탠다.';
  if(c.when.if==='go')return '첫 고 전에는 기본 효과만 쓴다. 고를 부른 뒤 이 패를 쓰면 추가 조건을 채운다.';
  if(c.when.if==='robbed')return '먼저 피를 강탈하고 같은 차례에 홍실 타래를 내 보자.';
  if(c.when.if==='made'&&c.when.of==='godori')return '2·4·8월의 새 열끗으로 고도리를 완성한 뒤 새소리를 써 보자.';
  return '직접 쓰면 조건 충족. 부름만 받으면 피와 연쇄만 보탠다.';
}
export function bonusHistoryPanel(body,initial,back,tryCard) {
  const rows=cardRecordRows(meta,owned(meta));
  const done=rows.filter(signed).length;
  const panel=el('section','bh-main');
  body.replaceChildren(panel);
  body.closest('dialog').scrollTop=0;
  panel.innerHTML='<div class="bh-head"><h3>보너스패 연계 기록</h3><strong>조건 충족 '+done+' / '+rows.length+'종</strong>'+
    '<button type="button" class="bh-all">도감으로</button></div>'+
    '<div class="bh-layout"><div class="bh-ledger"><div class="bh-toolbar"><button data-scope="all">소장한 패</button><button data-scope="call">부름만 나온 적</button><button data-scope="retry" title="기본 효과만 쓰고 추가 조건은 한 번도 채우지 못한 패">다시 도전</button><button data-scope="new">조건 미달성</button></div>'+
    '<div class="bh-columns"><span>패 이름</span><span>편성</span><span>첫손</span><span>부름만</span><span>기본만</span><span>조건 충족</span></div><div class="bh-list"></div></div>'+
    '<section class="bh-side tex" aria-live="polite"></section></div>'+
    '<footer>편성은 내 덱에 든 판, 첫손은 처음에 받은 판입니다. 일반·무한에서 광팔이와 연습을 뺍니다.<br>같은 판에 여러 번 써도 조건 충족 → 기본만 → 부름만 중 가장 높은 하나만 셉니다.</footer>';
  const list=$('.bh-list',panel),side=$('.bh-side',panel);
  const all=[...panel.querySelectorAll('[data-scope]')];
  const footer=$('footer',panel),help=footer.innerHTML;
  let active=initial;
  function study(row,trigger){
    const box=el('section','frame bh-practice');
    box.setAttribute('aria-label',row.c.name+' 연습판');
    const layout=$('.bh-layout',panel),head=$('.bh-head',panel);
    // 35종을 다 모은 뒤에도 실제 판과 같은 계산으로 한 수씩 비교할 수 있다.
    const close=()=>{
      box.remove();layout.inert=false;head.inert=false;
      trigger.focus({preventScroll:true});
    };
    box.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();}
    });
    panel.appendChild(box);
    layout.inert=true;head.inert=true;
    tryCard(box,row.c.id,close);
  }
  function show(row,btn){
    active=row.c.id;
    list.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
    btn.setAttribute('aria-pressed','true');
    side.replaceChildren();side.scrollTop=0;
    const h=el('div','bh-top'), b=row.c;
    h.append(bonusCard(b.id,{size:72}),el('div','', '<small>'+SETS[b.set]+' 묶음</small><h3>'+b.name+'</h3><b>'+count(row.used)+'판 사용</b>'));
    const test=el('button','bh-try','이 패로 연습');
    test.type='button';
    test.addEventListener('click',()=>{audio.ui();haptic(8);study(row,test);});
    h.lastElementChild.appendChild(test);
    const context=!row.dealt?'아직 편성 기록이 없다. 기록을 시작한 뒤 마친 판부터 센다.':
      b.first?'편성한 '+count(row.dealt)+'판 모두 첫손':
      row.kin?'같은 묶음 길잡이 동행 '+count(row.kin)+'판 · 충족 '+count(row.kinMet)+'판':
      '같은 묶음 길잡이와 함께한 판이 없다.';
    side.append(h,el('p','bh-rule',b.first?'편성되면 매판 첫손에 온다. 더미가 비면 화투 한 장을 대신 낸다.':b.text),el('p','bh-bond',context),el('p','bh-next',tip(row)));
    if(row.dealt)side.appendChild(el('p','bh-note','미사용 '+count(row.dealt-row.used)+'판 · 조건을 채워도 효과가 없을 수 있다.'));
  }
  function paint(scope,focus=false) {
    const view=scope==='all'?rows:rows.filter(row=>scope==='call'?row.called>0:scope==='retry'?row.c.when.if!=='always'&&row.plain>0&&!signed(row):!signed(row));
    for(const n of all)n.setAttribute('aria-pressed',String(n.dataset.scope===scope));
    list.replaceChildren();side.replaceChildren();
    footer.innerHTML=scope==='retry'?'기본 효과는 썼지만 추가 조건은 아직 못 채운 패입니다.<br>패를 고르고 ‘이 패로 연습’을 눌러 보세요. 연습은 실전 기록에 남지 않습니다.':help;
    let picked;
    for(const row of view){
      const button=el('button','bh-row');
      button.type='button';button.setAttribute('aria-pressed','false');button.dataset.id=row.c.id;
      const title=el('span','');
      title.append(bonusCard(row.c.id,{size:29}),document.createTextNode(row.c.name));
      button.appendChild(title);
      for(const key of ['dealt','first','called','plain','met']){
        const value=row[key], cell=el('span',value?'':'bh-zero',value>=1e6?'약 '+fmt(value):count(value));
        cell.title=count(value)+'판';
        button.appendChild(cell);
      }
      button.setAttribute('aria-label',row.c.name+' 편성 '+row.dealt+'판, 첫손 '+row.first+'판, 부름만 '+row.called+'판, 기본만 '+row.plain+'판, 조건 충족 '+row.met+'판');
      list.appendChild(button);
      if(!picked||active===row.c.id)picked={row,button};
      button.addEventListener('click',()=>{audio.ui();haptic(8);show(row,button);});
      button.addEventListener('focus',()=>{if(active!==row.c.id)show(row,button);});
    }
    if(picked){
      const {button,row}=picked;show(row,button);
      if(focus)button.focus({preventScroll:true});
      const rect=button.getBoundingClientRect(), bounds=list.getBoundingClientRect();
      if(rect.top<bounds.top||rect.bottom>bounds.bottom)list.scrollTop+=
        (rect.top-bounds.top)*list.offsetHeight/bounds.height-(list.clientHeight-button.offsetHeight)/2;
    } else {
      const empty=!rows.length?'도전을 마치고 보너스패 한 장을 골라 보자.':scope==='retry'?'기본만 쓰고 추가 조건을 아직 못 채운 패가 없다.':scope==='call'?'길잡이의 부름으로만 쓰인 패가 없다.':'소장한 패의 조건을 모두 한 번 이상 채웠다.';
      list.appendChild(el('p','bh-empty',empty));
      side.appendChild(el('p','bh-empty','편성은 이번 도전에 뽑힌 패, 첫손은 판을 시작할 때 실제로 받은 패다. 길잡이가 부른 패는 피와 연쇄만 보탠다.'));
      if(focus)$('.bh-all',panel).focus({preventScroll:true});
    }
  }
  for(const n of all)n.addEventListener('click',()=>{audio.ui();haptic(8);paint(n.dataset.scope);});
  $('.bh-all',panel).addEventListener('click',()=>{audio.ui();haptic(8);dlg?.removeEventListener('cancel', onDlgCancel);back(active);});
  list.addEventListener('keydown',e=>{
    if(!e.target.matches('.bh-row')||!['ArrowUp','ArrowDown'].includes(e.key))return;
    e.preventDefault();e.stopPropagation();
    (e.key==='ArrowUp'?e.target.previousElementSibling:e.target.nextElementSibling)?.focus();
  });
  const dlg = body.closest('dialog');
  const onDlgCancel = (e) => {
    if (!panel.isConnected) { dlg?.removeEventListener('cancel', onDlgCancel); return; }
    const pracClose = $('.bh-practice .bt-close', panel);
    if (pracClose) { e.preventDefault(); pracClose.click(); return; }
    e.preventDefault();
    dlg?.removeEventListener('cancel', onDlgCancel);
    back(active);
  };
  dlg?.addEventListener('cancel', onDlgCancel);
  panel.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    e.preventDefault();e.stopPropagation();dlg?.removeEventListener('cancel', onDlgCancel);back(active);
  });
  paint('all',true);
}

