// 폭탄 고르기 — 폭탄감을 낼 때 폭탄으로 낼지 한 장만 낼지 묻는 창, 할머니의 보자기를 쓸 바닥패를 고르는 창.
// 부르는 쪽은 둘만 안다: chooseBomb(card, targets, accept) · chooseBojagi(card, targets, accept)
// 묻기만 한다. 판은 읽기만 하고, 취소하면 accept 를 부르지 않는다. 창이 닫힌 뒤에 accept 가 한 번 불린다.
import { $, $$, el, stage, game, audio, art, scale, isMobile, isReducedMotion, meta, QA, haptic } from '../core.js?v=r351';
import { clearPreview } from '../battle/view.js?v=r351';
import { bombFactor, sameBombPi } from '../battle/compare.js?v=r351';
import { cardDef, MONTH_NAMES } from '../data/cards.js?v=r351';
import { captureOnly, splitOptions, openBomb } from '../bombStudy.js?v=r351';

const BACK = 'assets/cards/back.png', GUARD = 200; // 창을 연 그 손의 누름이 단추까지 이어지지 않게 하는 틈(ms)
let dlg = null, done = null, born = 0, committing = false;

/** 가려진 패와 얼굴 없는 패는 정체를 흘리지 않는다 */
const veiled = (c) => !!(c.hidden || c.faceless);
const nameOf = (c) => (veiled(c) ? '가려진 패' : c.name || cardDef(c.id)?.name || '패');
const monthOf = (c) => (c.month && !veiled(c) ? `${c.month}월` : '');
const face = (c) => `<i class="bm-card" style="background-image:url('${art(veiled(c) ? BACK : c.img || cardDef(c.id)?.img || BACK, BACK)}')"></i>`;
const tile = (c, me) => `<div class="bm-tile${me ? ' me' : ''}">${face(c)}<span>${me ? '누른 패' : nameOf(c)}</span></div>`;

/** 무대 배율을 따르되, 세로로 긴 화면에서는 글이 읽히게 화면 폭까지 키운다 */
function fitBomb() {
  if (!dlg?.open) return; const w = dlg.offsetWidth, h = dlg.offsetHeight; if (!w || !h) return;
  const vv = window.visualViewport, vw = vv ? vv.width : window.innerWidth, vh = vv ? vv.height : window.innerHeight;
  const cs = getComputedStyle(document.documentElement);
  const safeW = Math.max(240, vw - (parseFloat(cs.getPropertyValue('--sal')) || 0) - (parseFloat(cs.getPropertyValue('--sar')) || 0));
  const safeH = Math.max(180, vh - (parseFloat(cs.getPropertyValue('--sat')) || 0) - (parseFloat(cs.getPropertyValue('--sab')) || 0));
  dlg.style.setProperty('--dlg-scale', Math.min(Math.max(1, scale), (safeW * 0.95) / w, (safeH * 0.92) / h));
}
window.addEventListener('resize', fitBomb);
window.visualViewport?.addEventListener('resize', fitBomb);

/** 창은 처음 물을 때 한 번 만든다. app.js 가 묶는 닫기 단추와 바깥 누름은 이 창에 닿지 않으므로 여기서 받는다 */
function build() {
  const d = el('dialog', 'dlg frame bomb-dlg'); d.id = 'dlg-bomb'; d.tabIndex = -1; d.setAttribute('aria-labelledby', 'bomb-title');
  d.innerHTML = '<header><h2 id="bomb-title"></h2><button type="button" class="x" data-no aria-label="닫기">✕</button></header><div id="bomb-body"></div>';
  const outside = (ev) => { const r = d.getBoundingClientRect(); return ev.target === d && (ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom); }; let from = false, downReadingUid = null, ptrDownTs = 0;
  d.addEventListener('pointerdown', (ev) => {
    from = outside(ev);
    ptrDownTs = performance.now();
    const pickBtn = ev.target.closest?.('.bm-options .bm-pick');
    downReadingUid = pickBtn && pickBtn.classList.contains('reading') ? pickBtn.dataset.uid : null;
  }, true);
  d.addEventListener('click', (ev) => {
    const out = from && outside(ev), b = ev.target.closest('button'); from = false; if (ev.isTrusted && performance.now() - born < GUARD) return;
    if (out) { d.close(); return; } if (!b || !d.open) return;
    // KEI M1 + Dots H-A: 모바일에서는 1탭(마우스/터치 모두) = 상세 비교 미리보기, 같은 패 2탭 또는 하단 확정 버튼 = 실행
    if (isMobile && b.matches('.bm-options .bm-pick') && downReadingUid !== b.dataset.uid) {
      downReadingUid = null;
      audio.hover?.(); haptic(8);
      paintChoice(b);
      return;
    }
    downReadingUid = null;
    if (committing) return;
    audio.ui();
    const finishPick = (targetBtn, cb, arg, heavy) => {
      if (heavy) {
        audio.gong?.(0.7);
        haptic([24, 18, 42], 2);
      } else {
        haptic(arg != null ? 10 : 6, arg != null ? 1 : 0);
      }
      if (heavy && targetBtn && !QA && !window.__REPLAYING__ && !meta.settings.lowSpec && !isReducedMotion()) {
        committing = true;
        targetBtn.classList.add('bm-hit');
        setTimeout(() => {
          committing = false;
          if (!d.open) return;
          d.close();
          if (arg !== undefined) cb?.(arg);
        }, 90);
        return;
      }
      d.close();
      if (arg !== undefined) cb?.(arg);
    };
    if (b.dataset.commit) {
      const sel = $('.bm-options .bm-pick.reading', d) || $('.bm-options .bm-pick', d);
      const uid = sel?.dataset.uid;
      const f = done; done = null;
      finishPick(b, f, uid != null ? +uid : undefined, true);
      return;
    }
    const f = done, v = b.dataset.pick, uid = b.dataset.uid;
    done = null;
    if (v) finishPick(b, f, v, v === 'bomb');
    else if (uid != null) finishPick(b, f, +uid, true);
    else finishPick(b, f, undefined, false);
  });
  d.addEventListener('pointerover', (ev) => { if (isMobile) return; const b = ev.target.closest('.btn, .bm-pick'); if (b && !b.contains(ev.relatedTarget)) audio.hover(); });
  d.addEventListener('focusin', e => {
    if (isMobile && e.target?.matches?.('.bm-options .bm-pick') && performance.now() - ptrDownTs < 120) return;
    paintChoice(e.target);
  });
  d.addEventListener('pointerover', e => {
    if (isMobile) return;
    const node = e.target.closest('.bm-options .bm-pick');
    if (node && !node.contains(e.relatedTarget)) node.focus({ preventScroll: true });
  });
  d.addEventListener('keydown',readByKey);
  d.addEventListener('keydown', (ev) => { if (ev.repeat && ['Enter', 'NumpadEnter', 'Space'].includes(ev.code)) ev.preventDefault(); }); // 패를 내며 누르고 있던 엔터로는 고르지 않는다
  d.addEventListener('close', () => { committing = false; stage.classList.remove('bomb-modal-open'); if (!d.open) done = null; }); // 닫힘 알림은 늦게 온다. 그새 다시 열렸으면 새 물음을 지우지 않는다
  $('#dialogs').appendChild(d); return d;
}

function open(title, html, accept) {
  dlg ||= build(); if (dlg.open) return; committing = false; done = accept; born = performance.now();
  $('#bomb-title', dlg).textContent = title; $('#bomb-body', dlg).innerHTML = html;
  if (window.event?.type === 'keydown') window.event.preventDefault(); // 창을 연 엔터가 첫 단추까지 누르지 않게 한다
  audio.ui(); clearPreview(); stage.classList.add('bomb-modal-open'); dlg.showModal(); fitBomb(); ($('[data-first]', dlg) || $$('button', dlg).pop()).focus({ focusVisible: true });
}

/** 가려진 같은 달이 있어야만 가능한 폭탄은 별도 단추로 시도한다. */
export function chooseCoveredBomb(cards, accept) {
  if (!cards.length) return;
  const options=cards.map(c=>`<button type="button" class="bm-pick" data-uid="${c.uid}">${face(c)}<span><b>${monthOf(c)}</b>${nameOf(c)}</span></button>`).join('');
  open('가린 패로 폭탄 시도', `<div class="bm-table"><section><p>낼 패를 고르세요. 가린 패까지 합쳐 같은 달 손패 ${game._bombable(2,1)?2:3}장과 바닥패가 있으면 폭탄이 됩니다.<br>조건이 맞지 않으면 고른 패 한 장만 나갑니다.</p></section></div>
    <div class="bm-list">${options}</div>
    <div class="bm-foot"><button type="button" class="btn btn-dark" data-no data-first>취소<small><kbd>ESC</kbd></small></button></div>`,accept);
}

// 폭탄과 한 장 내기 모두 공개된 두 짝 중 하나를 선택한다. 가린 패의 월은 조회하지 않는다.
function chooseMate(mode, hand, floor, accept, covered) {
  const bomb = mode === 'bomb', card = hand[0];
  const options = floor.map((c, i) => {
    const view = covered ? null : captureOnly(game, [...hand, c]);
    const delta = view ? (view.gain ? '족보 ' + sign(view.gain) + '점' : '점수 그대로') : '선택';
    return '<button type="button" class="bm-pick" data-uid="' + c.uid + '"' + (i ? '' : ' data-first') + '>' +
      face(c) + '<b>' + nameOf(c) + '</b><span>' + delta + '</span>' +
      (view ? '<template>' + estimate(view) + '</template>' : '') + '</button>';
  }).join('');
  const hint = covered ? '가린 패에 따라 결과가 달라집니다.' : '손패 ' + hand.length + '장과 고른 바닥패 한 장을 먹습니다.';
  open(card.month + '월 ' + (bomb ? '폭탄' : '한 장 내기') + ' · 바닥패 선택',
    '<div class="bm-intro">' + face(card) + '<p><b>바닥패 한 장을 고르세요.</b><br>' + hint + '</p></div>' +
    '<div class="bm-study" aria-live="polite"></div><div class="bm-list bm-options">' + options +
    '</div><div class="bm-foot bm-decide"><span>' + (isMobile ? '1탭 비교 · 2탭 또는 아래 버튼 확정' : '패를 누르거나 ← → 로 이동 후 엔터') + '</span>' +
    (isMobile ? '<button type="button" class="btn btn-gold" data-commit="1">이 패로 내기</button>' : '') +
    '<button type="button" class="btn btn-dark" data-no>취소<small><kbd>ESC</kbd></small></button></div>',
    uid => accept(mode, uid));
  paintChoice($('[data-first]', dlg));
}

/** accept('bomb' 또는 'single', 선택한 바닥패 번호 또는 undefined) */
export function chooseBomb(card, targets, accept, offer) {
  const factor=bombFactor(game.pan,card.month);
  const pair = targets?.length === 2 && targets.every(c => !veiled(c) && c.month === card.month);
  const hand = [card, ...game.pan.hand.filter(h => h.uid !== card.uid && !veiled(h) && h.month === card.month)].slice(0, 3);
  const autoPi = sameBombPi(card, targets);
  const decide = mode => {
    if (!pair) return accept(mode);
    if (autoPi && mode === 'bomb') return accept(mode, targets[0].uid);
    chooseMate(mode, mode === 'bomb' ? hand : [card], targets, accept, offer?.extra || offer?.down);
  };
  if(offer&&(offer.extra||offer.down)){
    const {mine,extra,down,unsure}=offer;
    return open(`${card.month}월 · 가린 패가 있다`,`
      <div class="bm-table"><section><h3>${card.month}월 패 현황</h3>
      <div class="bm-row">${tile(card,true)}<p>공개한 ${card.month}월　손패 ${mine}장 · 바닥 ${targets.length}장<br>가려진 패　손패 ${extra}장 · 바닥 ${down}장</p></div>
      <p>${unsure?'가린 패에서 같은 달이 충분히 나와야 폭탄입니다. 아니면 한 장만 나갑니다.':'폭탄이 됩니다. 같은 달의 가린 패도 함께 낼 수 있습니다.'}<br>피 강탈 · ${factor} · 손에서 더 낸 만큼 헛패를 받습니다.</p></section></div>
      <div class="bm-foot"><button type="button" class="btn btn-gold" data-pick="bomb" data-first>${unsure?'폭탄 시도':'폭탄으로 내기'}<small>${autoPi?'같은 피 한 장 자동 획득':pair?'바닥 짝 직접 선택':'같은 달을 모아 낸다'}</small></button>
      <button type="button" class="btn btn-red" data-pick="single">한 장만 내기<small>${pair?'바닥 짝 직접 선택':'폭탄을 아낀다'}</small></button>
      <button type="button" class="btn btn-dark" data-no>취소<small><kbd>ESC</kbd></small></button></div>`,decide);
  }
  const mine = hand, blanks = mine.length - 1, floor = targets || [];
  const study=pair && !autoPi ? null : openBomb(game,card);
  open(`${card.month}월 폭탄`, `<div class="bm-table"><section><h3>손패 ${mine.length}장</h3><div class="bm-row">${mine.map((c) => tile(c, c.uid === card.uid)).join('')}</div></section><section><h3>${autoPi?'같은 피 한 장 자동 획득':pair?'바닥 두 장 중 한 장 선택':'바닥 '+floor.length+'장'} · 피 강탈</h3><div class="bm-row">${floor.map((c) => tile(c)).join('')}</div></section></div>
    ${study?estimate(study):''}
    <div class="bm-foot"><button type="button" class="btn btn-gold" data-pick="bomb" data-first>폭탄으로 내기<small>${factor}${blanks > 0 ? ` · 헛패 ${blanks}장` : ''}</small></button><button type="button" class="btn btn-red" data-pick="single">한 장만 내기<small>${pair?'바닥 짝 직접 선택':'누른 패만 낸다'}</small></button><button type="button" class="btn btn-dark" data-no>취소<small><kbd>ESC</kbd></small></button></div>`, decide);
}

// 바닥패 위를 옮겨 다니며 선택에 따라 바뀌는 족보를 비교한다.
const sign=n=>(n>0?'+':n<0?'−':'')+Math.abs(n);
const zoneName={gwang:'광',yeol:'열끗',tti:'띠',pi:'피'};
function marks(view) {
  const rows=view.changed.filter(x=>!x.key.startsWith('bk_'));
  const changes=rows.map(x=>x.label+' '+sign(x.pts)+'점');
  const books=view.changed.filter(x=>x.key.startsWith('bk_')).reduce((s,x)=>s+x.pts,0);
  if(books)changes.push('비법 '+sign(books)+'점');
  return changes.length?changes.join(' · '):Object.entries(view.counts).map(([k,x])=>zoneName[k]+' '+sign(x)+'장').join(' · ');
}
function estimate(view){
  return '<div class="bm-read"><strong>먹는 패만 족보 '+view.before+'점 → '+view.after+'점</strong><span>'+marks(view)+'</span><small>뒤집기·강탈·배수는 발동 시 별도 추가</small></div>';
}
function splitFace(c){
  const data=cardDef(c.id), txt=c.type==='pi'&&c.piValue===2?'쌍피':c.type==='tti'?data.name.split(' ').at(-1):zoneName[c.type];
  return '<div class="bm-face">'+face(data)+'<small>'+txt+'</small></div>';
}
function paintChoice(node) {
  if(!node?.matches('.bm-pick')||!dlg.open)return;
  for(const b of $$('.bm-pick',dlg)){
    const on=b===node;
    b.classList.toggle('reading',on);
    b.setAttribute('aria-pressed',String(on));
  }
  const panel=$('.bm-study',dlg), template=$('template',node);
  if(!panel||!template||panel.dataset.show===node.dataset.uid)return;
  panel.dataset.show=node.dataset.uid;
  panel.replaceChildren(template.content.cloneNode(true));
  fitBomb();
}
function readByKey(ev){
  const step={ArrowLeft:-1,ArrowRight:1}[ev.key];
  if(!step||ev.ctrlKey||ev.altKey||ev.metaKey)return;
  const buttons=$$('.bm-pick',dlg);
  if(!buttons.length)return;
  ev.preventDefault();ev.stopPropagation();
  const i=buttons.indexOf(document.activeElement);
  buttons[i<0?0:(i+step+buttons.length)%buttons.length].focus({focusVisible:true});
}
export function chooseBojagi(card,targets,accept){
  if(dlg?.open)return;
  const candidates=splitOptions(game,card);
  const byId=new Map(candidates.map(x=>[x.uid,x]));
  const l=(targets||[]).filter(c=>!veiled(c)&&byId.has(c.uid));
  const lead='<div class="bm-intro">'+face(card)+'<p>바닥패를 고르면 같은 달 세 장으로 갈라져 <b>네 장</b>을 먹는다.<br><b>피 강탈 · '+bombFactor(game.pan)+' · 헛패 없음</b></p></div>';
  const rows=l.map((c,k)=>{
    const {view,month}=byId.get(c.uid);
    const a=view.cards;
    const key=month+'월 '+MONTH_NAMES[month];
    const delta=view.gain?'족보 '+sign(view.gain)+'점':'점수 그대로';
    return '<button type="button" class="bm-pick" data-uid="'+c.uid+'"'+(k?'':' data-first')+' aria-label="'+key+' '+nameOf(c)+' 선택 · '+delta+'">'+face(c)+
      '<b>'+key+'</b><span class="'+(view.gain>0?'bm-plus':'')+'">'+delta+'</span>'+
      '<template><div class="bm-three"><b>'+key+' 분열</b><div>'+a.slice(0,3).map(splitFace).join('')+'</div></div>'+
      '<i>+</i><div class="bm-one"><b>바닥</b>'+splitFace(a[3])+'</div>'+estimate(view)+'</template></button>';
  }).join('');
  const body=l.length?'<div class="bm-study" aria-live="polite"></div><div class="bm-list bm-options">'+rows+'</div>':'<p class="bm-none">지금은 한 장만 깔린 달이 없다. 다른 패를 먼저 내자.</p>';
  const hint=l.length?(isMobile?'<span>1탭 비교 · 2탭 또는 아래 버튼 확정</span>':'<span>패에 마우스를 올리거나 ← → 로 비교<br>클릭하거나 엔터로 선택</span>'):'';
  const commitBtn=l.length&&isMobile?'<button type="button" class="btn btn-gold" data-commit="1">이 패로 분열</button>':'';
  open(nameOf(card),lead+body+'<div class="bm-foot bm-decide">'+hint+commitBtn+'<button type="button" class="btn btn-dark" data-no>'+(l.length?'취소':'닫기')+'<small><kbd>ESC</kbd></small></button></div>',accept);
  paintChoice($('[data-first]',dlg));
}
