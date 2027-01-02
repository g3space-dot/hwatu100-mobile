import { collected } from '../shrine.js?v=r351';
import { groupTitle } from '../data/relics.js?v=r351';
// 부적 카드 한 장 — 전투의 부적 줄, 굿당, 도감, 정산이 함께 쓰는 부품. 총괄만 고친다.
// 부적 = 등급 종이 + 그림 + 변형 겹침. 그림이 아직 없으면 대신 그림으로 바꾼다.
import { $, el, fmt, stage, lrect, art, missing, meta, game } from '../core.js?v=r351';
import { TALISMANS, TALISMAN_BY_ID as TB, RARITY, EDITIONS } from '../data/relics.js?v=r351';
import { SINMUL, SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { explain, trimTerms } from './terms.js?v=r351';
import { millFood } from '../talismans.js?v=r351';
import { echoState, echoMove } from '../echoGuide.js?v=r351';
import { TV, equippedDesc } from '../data/relics.js?v=r351';
import { masteryTier, sealsOf } from '../seals.js?v=r351';

const TALISMAN_BY_ID = { ...SINMUL_BY_ID, ...TB };

const paper = (r) => art(`assets/talismans/paper_${r}.png`, r === 5 ? 'assets/talismans/paper_3.png' : 'assets/ui/itemcard.png');
const SLOT = 'assets/talismans/slot.png';

/** 아직 해금하지 않은 부적 아이디. new Game({ locked }) 에 넣는다 */
export const lockedTalismans = () => TALISMANS.filter((t) => !collected(meta,t)).map((t) => t.id);
/** 런 내내 자란 값 문구. 장착한 부적이면 엔진에 묻는다. 예: '지금 +7.2배 · 다음 먹이: 베틀 부적' */
export function talismanGrowth(o) {
  if (o.growth != null) return o.growth;
  if (o.uid == null || !game?.talismanInfo) return '';
  try { return game.talismanInfo(o.uid)?.growth || ''; } catch (e) { return ''; }
}
/** 선로딩할 부적 그림 */
export const talismanArt = () => [...TALISMANS.map((t) => t.img), ...SINMUL.map((t) => t.img), ...[1, 2, 3, 4, 5].map((r) => `assets/talismans/paper_${r}.png`), SLOT, ...['foil', 'holo', 'jusa'].map((e) => `assets/talismans/ed_${e}.png`)];

/**
 * 부적 카드 요소를 만든다.
 * t: 장착한 부적 { uid, id, ed, n, asleep } 또는 아이디 문자열
 * size: 's'(전투 줄 50×75) | 'm'(굿당 보따리 64×96) | 'l'(진열·도감 112×168)
 */
export function talismanCard(t, { size = 's', name = size === 'l', locked = false, equipped = null } = {}) {
  const o = typeof t === 'string' ? { id: t } : t; const d = TALISMAN_BY_ID[o.id];
  const mt = !locked ? masteryTier(meta, o.id) : 0;
  const e = el('div', `tali tali-${size} r${d.rarity}${o.ed ? ' ed-' + o.ed : ''}${o.asleep ? ' asleep' : ''}${locked ? ' locked' : ''}${mt >= 5 ? ' tali-master5' : mt >= 3 ? ' tali-master3' : ''}`);
  if (o.uid != null) e.dataset.uid = o.uid; e.dataset.id = o.id;
  e.style.backgroundImage = `url('${paper(d.rarity)}')`;
  const pic = el('i', 'tali-pic'); pic.style.backgroundImage = `url('${art(d.img)}')`; e.appendChild(pic);
  if (name) e.appendChild(el('span', 'tali-name', locked ? '???' : d.name));
  if (o.ed) {
    if (EDITIONS[o.ed]?.altar) {
      e.appendChild(el('span', `tali-ed-tag ed-${o.ed}`, o.ed === 'geum' ? `금간·${o.left ?? 3}` : '피칠'));
    } else {
      const ov = el('i', 'tali-ed'); const p = `assets/talismans/ed_${o.ed}.png`; if (!missing.has(p)) ov.style.backgroundImage = `url('${p}')`; e.appendChild(ov);
    }
  }
  const grow = talismanGrowth(o).replace(/^(지금|배수)\s*/, '').split(' · ')[0]; if (grow && !/^(\+0(?![.\d])|[×x]1(?![.\d]))/.test(grow)) e.appendChild(el('b', 'tali-n', grow));
  if (mt >= 3) e.appendChild(el('i', `tali-seal-pip m${mt}`));
  if (o.asleep) e.appendChild(el('b', 'tali-zz', '잠듦'));
  if (equipped && o.id==='echo' && !o.asleep && !locked) {
    const state=echoState(equipped,equipped.indexOf(o));
    if (state) {
      e.appendChild(el('span','echo-mark'+(state.target<0?' idle':''),state.badge));
      e.setAttribute('aria-label',d.name+' · '+state.text);
      if(state.target>=0)e.dataset.echoSlot=state.target+1;
    }
  }
  return e;
}
/** 빈 부적 칸 */
export function talismanSlot(size = 's') { const e = el('div', `tali tali-${size} empty`); if (!missing.has(SLOT)) e.style.backgroundImage = `url('${SLOT}')`; return e; }

/** 규칙이 셋을 넘는 설명은 한 줄에 하나씩 세운다. 첫 줄이 으뜸이다. 괄호로 덧붙인 말은 앞 줄을 따라간다 */
export const ruleLines = (t) => { const l = t.split(/(?<=\.)\s+(?!\()/); return l.length < 3 ? t : l.map((x) => `<span class="rl">${x}</span>`).join(' '); };

/** 실제 배열과 무료 시험 양쪽에서 같은 대상과 소모 예고를 쓴다. */
export function positionGuide(list,i) {
  const t=list[i], left=list[i-1], right=list[i+1], info=c=>TALISMAN_BY_ID[c?.id];
  if (!t) return '';
  if (left?.id==='millstone' && millFood(list,i-1)===t) return '주의 · 판 끝에 왼쪽 맷돌이 이 부적을 없앤다';
  if (t.asleep) return '잠들어 있어 이번 판에는 발동하지 않는다';
  if (t.id==='totem') return [!left?'맨 왼쪽 · 점수 +'+TV.totem.pts:'', !right?'맨 오른쪽 · 배수 x'+TV.totem.x:''].filter(Boolean).join(' / ')||'가운데라 양끝 효과 없음';
  if (t.id==='sotdae') {
    if (!left||!right) return '한쪽이 비어 배수 효과 없음';
    const a=info(left).group, b=info(right).group;
    return groupTitle(a)+' · '+groupTitle(b)+(a===b?' 같은 갈래 → 배수 x'+TV.sotdae.x:' 다른 갈래 → 배수 효과 없음');
  }
  if (t.id==='echo') return echoState(list,i).text;
  if (t.id==='millstone') {
    const f=millFood(list,i), now=(t.n||0)*TV.millstone.plus;
    return '배수 +'+now+(f?' · 판 끝에 '+info(f).name+' 소멸 → 배수 +'+(now+Math.floor(info(f).price/TV.millstone.per)*TV.millstone.plus):' · 소모할 부적 없음');
  }
  return '';
}
/** 부적 설명 문구 HTML (이름 · 등급 · 효과 · 변형 · 쌓인 값) */
export function talismanText(t, { sell = null } = {}) {
  const o = typeof t === 'string' ? { id: t } : t; const d = TALISMAN_BY_ID[o.id]; const ed = o.ed && EDITIONS[o.ed];
  const sellLine = sell == null ? '' : `<div class="tt-sell">${sell<0?'떼려면':'팔면'} <b>${fmt(Math.abs(sell))}${game?.bok!=null && sell>=0?'복전':'냥'}</b></div>`;

  const k=o.uid==null?-1:(game?.talismans?.findIndex(x=>x.uid===o.uid&&x.id===o.id)??-1);
  const active=k>=0;
  const echo=active&&o.id==='echo'&&!o.asleep?echoState(game.talismans,k):null;
  const pos=active?positionGuide(game.talismans,k):'';
  const p = game?.pan, last = p?.ragReceipt;
  let receipt = '';
  if(echo) {
    const blocked=echo.target<0;
    const move=blocked&&meta.settings.hint&&!pos.startsWith('주의')?echoMove(game.talismans,k):'';
    receipt='<div class="tt-calc tt-echo'+(blocked?' bad':'')+'">'+echo.text+
      (move?'<small class="echo-move">'+move+'</small>':'')+'</div>';
  } else if (active && o.id === 'ragpicker' && p && !o.asleep) {
    if (last?.uids.includes(o.uid)) {
      const x = last.piX > 1 ? ' × ' + last.piX : '';
      const pct = Math.round(100 * TV.ragpicker.r * last.copies);
      receipt = '<div class="tt-calc tt-take"><small>직전 탈락 ' + last.count + '명 · 남은 피 ' + fmt(last.pool) + '장</small>' +
        pct + '% → ' + fmt(last.picked) + '장' + x + (x ? ' = ' + fmt(last.gained) + '장' : '') +
        '<small>' + (p.phase === 'ended' ? '지난 판' : '이번 판') + ' 수확 합계 +' + fmt(last.total) + '피</small></div>';
    } else if (p.phase !== 'ended' && !p.fallen) {
      receipt = '<div class="tt-calc">이번 판에 아직 탈락한 백귀가 없다.</div>';
    }
  } else if (active && o.id === 'piggy' && game.shop && !o.asleep) {
    const gain = game.leavePreview().piggy;
    receipt = '<div class="tt-calc' + (gain ? '' : ' bad') + '">' +
      (gain ? '지금 나가면 자릿세 전 +' + fmt(gain) + '냥' : game.bought ? '이번 굿당은 이미 거래해 발동하지 않는다.' : '지금 나가면 지급액은 0냥이다.') + '</div>';
  }
  const steps = active && game.pan?.cap && !o.asleep ? game.score().steps : [];
  const ix = steps.findIndex(x=>x.tuid===o.uid && x.src==='talisman' && ['plus','x','pts','final'].includes(x.kind));
  const s = steps[ix], pts = s?.kind==='pts', final = s?.kind==='final';
  const initial = s && (final ? (steps[ix-1]?.total ?? 0) : pts ? s.base - s.v : (steps[ix-1]?.mult ?? 1));
  const calc = s ? '<div class="tt-calc">' + (echo?'메아리 단계':p.phase==='ended'?'지난 패 기준':'현재 패 기준') + ' · ' +
    (final?'최종 점수 ':pts?'점수 ':'배수 ') + fmt(initial) + (s.kind==='x'?' x': ' +') + fmt(s.v) + ' → ' + fmt(final?s.total:pts?s.base:s.mult) + '</div>' : '';
  const desc=echo?(echo.target<0?'복제할 때만 메아리 배수 ×'+TV.echo.x+'가 붙는다.':'오른쪽 부적의 효과를 한 번 더 낸다. 발동 조건은 그대로다.'):
    active&&!o.asleep&&d.chain?equippedDesc(d,game.talismanChainLimit(d.id)):d.desc;
  const sealN = sealsOf(meta, o.id).length;
  return `<div class="tt-head r${d.rarity}"><b>${d.name}</b><em>${RARITY[d.rarity]?.name || '신물'}</em></div><div class="tt-desc">${ruleLines(desc)}</div>`
    + receipt + calc + (pos && (!echo || pos.startsWith('주의')) && (o.id!=='millstone' || pos.startsWith('주의')) ? '<div class="tt-calc'+(pos.startsWith('주의')?' bad':'')+'">'+pos+'</div>' : '') + (ed ? `<div class="tt-ed ed-${o.ed}"><b>${ed.name}</b> ${ed.desc}${o.ed === 'geum' ? ` (남은 ${o.left ?? 3}판)` : ''}</div>` : '') + (talismanGrowth(o) ? `<div class="tt-n">${talismanGrowth(o)}</div>` : '')
    + (sealN > 0 ? `<div class="tt-seal">명예 각인 <b>${sealN}/5</b>${sealN >= 5 ? ' · 완전 각인' : ''}</div>` : '')
    + (o.asleep ? '<div class="tt-zz">홀려서 잠들었다. 지금은 발동하지 않는다.</div>' : '') + sellLine;
}

/** 설명 쪽지. node 옆에 띄우고, actions 를 주면 단추를 단다 [{ label, cls, on }] */
export function showTalismanTip(node, t, { sell = null, actions = [], below = true } = {}) {
  let tip = $('#tali-tip'); if (!tip) { tip = el('div'); tip.id = 'tali-tip'; tip.setAttribute('role', 'status'); tip.setAttribute('aria-live', 'polite'); stage.appendChild(tip); }
  tip.style.maxHeight = ''; tip.style.overflowY = '';
  tip.className = actions.length ? 'has-act' : ''; tip.innerHTML = talismanText(t, { sell });
  if (actions.length) { const row = el('div', 'tt-act'); for (const a of actions) { const b = el('button', 'btn ' + (a.cls || 'btn-iron'), a.label); b.addEventListener('click', (ev) => { ev.stopPropagation(); a.on(); }); row.appendChild(b); } tip.appendChild(row); }
  tip.hidden = false; const r = lrect(node);
  if ($('#scr-shop')?.hidden !== false) { explain(tip, 2); trimTerms(tip, () => tip.offsetHeight > Math.max(708 - (r.y + r.h + 8), r.y - 14)); }   // 굿당은 shop.js 가 첫 방문에 맞춰 따로 붙인다
  const w = tip.offsetWidth, h = tip.offsetHeight;
  const plate=node.closest('#talisman-bar')&&$('#round-plate .rp-kill');
  const guard=plate?lrect(plate):null;
  const edge=guard?.w?Math.max(6,Math.min(guard.x+guard.w+12,(1280-w)/2)):6;
  tip.style.left = Math.max(edge, Math.min(1280-edge-w, r.cx - w / 2)) + 'px';
  const top=below && r.y+r.h+8+h<714?r.y+r.h+8:Math.max(6,r.y-h-8);
  tip.style.top = top+'px';
  if(plate)stage.style.setProperty('--tali-toast-top',(top+h<=668?top+h+5:Math.max(6,top-42))+'px');
  return tip;
}
export function hideTalismanTip() { const tip = $('#tali-tip'); if (tip) tip.hidden = true; }
