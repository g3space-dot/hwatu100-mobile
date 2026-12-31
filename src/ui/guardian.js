// 몸주신 고르기 — 런을 시작하기 전에 여섯 신 가운데 하나를 모신다. 저승 단계도 여기서 고른다
import { $, $$, el, mount, meta, saveMeta, audio, spd, art, isReducedMotion, haptic } from '../core.js?v=r347';
import { talismanCard } from './talisman.js?v=r347';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r347';
import { Game, dailySeed, CFG, stakeInfo, initialNyang } from '../engine.js?v=r347';
import { FINALISTS } from '../data/ghosts.js?v=r347';
import { GOALS, trialNumber } from '../trials.js?v=r347';
import { portraitPath } from '../data/ghosts.js?v=r347';
import { veil } from './veil.js?v=r347';

import { GUARDIANS as LIST, guardianOpen as openFn } from '../data/guardians.js?v=r347';
import { preference, collected } from '../shrine.js?v=r347';

const SAY = { halmi: '네 숨을 붙여 준 게 나다. 그냥 치거라.', sansin: '광 하나는 내가 밝혀 주마.', yongwang: '한 번 물살을 타면 피가 쏟아진다.', dokkaebi: '판이 바뀌면 또 한 발 장전이다!', bari: '저승에서 건진 복을 두 배로 돌려주마.', pangwan: '고를 부르거라. 저들의 스톱은 기각한다.' };
const STAND_IN = { halmi: 'assets/granny/g1.png', sansin: portraitPath(14), yongwang: portraitPath(7), dokkaebi: 'assets/ghosts/boss_dokkaebi.png', bari: portraitPath(13), pangwan: 'assets/ghosts/boss_reaper.png' };
/** 저승 k단계에서 무엇이 어려워지는가. 숫자는 엔진의 값에서 읽는다 */
export const stakeWhat = (k) => k > 0 ? stakeInfo(k).text : '가장 순한 밤';
export const STAKE_NAME = ['이승', '황천 어귀', '삼도천', '도산지옥', '화탕지옥', '무간지옥'];
const topStake = () => Math.min(5, meta.stakeMax | 0);

export const guardians = () => LIST;
export const guardianOf = (id) => LIST.find((g) => g.id === id) || LIST[0];
export const isOpen = (g, m = meta) => { try { return !!openFn(g, m); } catch { return g.id === 'halmi'; } };
/** 지난번에 모신 신. 잠겨 있으면 삼신할미 */
export const myGuardian = () => { const g = guardianOf(meta.guardian); return isOpen(g) ? g : LIST[0]; };
/** 할머니가 맡아 둔 부적도 해금된 것만 굿당에 올린다. */
export const myHeirloom = () => {
  const t = TALISMAN_BY_ID[meta.heirloom];
  return collected(meta,t) && !preference(meta, t).stored ? t : null;
};
/** 오늘의 도전이 정해 둔 신. 엔진이 아직 모르면 null */
let day = null, dayG = null;
export function dailyGuardian() {
  const d = dailySeed();
  if (day !== d) { day = d; dayG = null; try { const v = new Game({ seed: d, mode: 'daily' }).guardian; dayG = v && typeof v === 'object' ? v.id : v || null; } catch { /* 옛 엔진 */ } }
  return dayG ? guardianOf(dayG) : null;
}
/** 초상. 그림이 없으면 닮은 백귀로 대신한다 */
/** shut: 아직 모실 수 없는 신. 굵은 도트로 덩치만 보인다 */
export function guardianPic(g, shut = false) {
  if (shut) return veil(g.img, 16, 20, { alt: art(STAND_IN[g.id] || 'assets/granny/g1.png'), cls: 'gd-pic' });
  const im = el('img', 'gd-pic'), alt = art(STAND_IN[g.id] || 'assets/granny/g1.png'); im.alt = '';
  im.addEventListener('error', () => { if (im.classList.contains('stand')) return; im.classList.add('stand'); im.src = alt; }); im.src = g.img; return im;
}
/** 비용이 없는 신은 두 번째 칸에 능력의 적용 범위를 보여 준다. */
export const dealHtml = (g) => `<div class="gd-deal give"><i class="ic ic-seal"></i><div><em>받는 것</em><b>${g.perk}</b></div></div><div class="gd-deal ${g.detail ? 'how' : 'pay'}"><i class="ic ${g.detail ? 'ic-scroll' : 'ic-skull'}"></i><div><em>${g.detail ? '적용 방식' : '치르는 것'}</em><b>${g.detail || g.cost}</b></div></div>`;
const withJosa = (w) => { const c = w.charCodeAt(w.length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? '과' : '와'); };
const headHtml = (g) => `<div class="gd-head"><b>${g.name}</b><span>"${SAY[g.id] || '네 몸을 잠시 빌리마.'}"</span></div>`;

mount('#stage', `
<section id="guardian" hidden role="region" aria-labelledby="gd-title">
  <div id="gd-bg"></div><div id="gd-light"></div>
  <h2 id="gd-title"></h2>
  <div id="gd-cards"></div>
  <div id="gd-info" class="frame"></div>
  <div id="gd-row">
    <div id="gd-keep"></div>
    <div id="gd-stake"><button type="button" class="btn btn-iron" id="gd-less" aria-label="한 단계 낮춘다">◀</button><span id="gd-stake-text" class="plate"></span><button type="button" class="btn btn-iron" id="gd-more" aria-label="한 단계 높인다">▶</button></div>
  </div>
  <nav id="gd-menu"><button type="button" class="btn btn-iron" id="gd-back">돌아가기</button><button type="button" class="btn btn-red big" id="gd-go"></button><span id="gd-keys"><kbd>←</kbd><kbd>→</kbd> 몸주신<br><kbd>↑</kbd><kbd>↓</kbd> 저승 <kbd>엔터</kbd> 입장</span></nav>
</section>
`);

let sel = 0, done = null, timer = 0, solo = false;
export const picking = () => !$('#guardian').hidden;
const close = (v) => { clearTimeout(timer); $('#guardian').hidden = true; const f = done; done = null; if (f) f(v); };
const light = (x, on) => { const box = $('#guardian'); box.style.setProperty('--x', x + 'px'); const l = $('#gd-light'); l.classList.remove('lit'); void l.offsetWidth; l.classList.toggle('lit', on); };

/** 고르기를 연다. 고르면 신의 아이디, 돌아가면 null */
export function pickGuardian({ keep = true } = {}) {
  solo = false; sel = Math.max(0, LIST.indexOf(myGuardian())); const box = $('#guardian'); box.classList.remove('solo'); box.hidden = false;
  $('#gd-title').textContent = '오늘 밤, 누구를 몸에 모실 테냐';
  const cs = $('#gd-cards'); cs.innerHTML = ''; LIST.forEach((g, i) => cs.appendChild(card(g, i)));
  const h = keep && myHeirloom(), k = $('#gd-keep'); k.innerHTML = '';
  if (h) { k.appendChild(talismanCard(h.id, { size: 's' })); k.appendChild(el('span', '', `할머니가 맡아 둔 <b>${h.name}</b><small>첫 굿당 반값 · ${Game.keptPrice(Game.bokPrice(h.price,meta.perma))}복전</small>`)); }
  draw(); return new Promise((r) => { done = r; });
}
function card(g, i) {
  const open = isOpen(g), o = i - (LIST.length - 1) / 2, c = el('button', `gd-card frame${open ? '' : ' shut'}`); c.type = 'button'; c.dataset.id = g.id; c.style.setProperty('--o', o); c.style.setProperty('--a', Math.abs(o)); c.style.setProperty('--i', i);
  c.appendChild(guardianPic(g, !open)); c.appendChild(el('span', 'gd-name', open ? g.name : '잠겨 있다'));
  const rec = meta.guardians?.[g.id];
  c.appendChild(el('span', 'gd-sub', !open ? g.unlockText : rec?.wins ? `<i class="ic ic-crown"></i>제패 ${rec.wins}회${rec.stake > 0 ? ` · 저승 ${rec.stake}` : ''}` : rec?.runs ? `함께한 밤 ${rec.runs}번` : '아직 모신 적 없다'));
  c.tabIndex = -1; c.addEventListener('click', () => { if (i === sel) go(); else pickAt(i); }); return c;
}
const GD_HAPTIC = { halmi: [10, 26, 10], bari: [10, 26, 10], sansin: 16, pangwan: 16, yongwang: 24, dokkaebi: 24 };
function pickAt(i) {
  const n = LIST.length; sel = (i + n) % n; draw();
  const g = LIST[sel];
  if (isOpen(g)) {
    audio.slotMove?.(); audio.tack(2);
    const quiet = !!(meta.settings.lowSpec || isReducedMotion());
    haptic(quiet ? 8 : (GD_HAPTIC[g.id] || 10));
    const cardEl = $('.gd-card.sel');
    if (cardEl && !quiet) {
      cardEl.classList.remove('gd-activate');
      void cardEl.offsetWidth;
      cardEl.classList.add('gd-activate');
      setTimeout(() => cardEl.classList.remove('gd-activate'), 260);
    }
  } else audio.deny();
}
function draw() {
  const g = LIST[sel], open = isOpen(g); $$('.gd-card').forEach((c, i) => { const on = i === sel; c.classList.toggle('sel', on); c.setAttribute('aria-pressed', String(on)); if (on && isOpen(LIST[i])) c.setAttribute('aria-description', '한 번 더 누르면 입장'); else c.removeAttribute('aria-description'); }); light(640 + (sel - (LIST.length - 1) / 2) * 196, open);
  $('#gd-info').innerHTML = open ? `${headHtml(g)}<div class="gd-deals">${dealHtml(g)}</div>`
    : `<div class="gd-head"><b><i class="ic ic-lock"></i>아직 모실 수 없다</b><span>누구인지는 만나 봐야 안다.</span></div><div class="gd-deals"><div class="gd-deal how"><i class="ic ic-scroll"></i><div><em>모시려면</em><b>${g.unlockText}</b></div></div></div>`;
  $('#gd-go').disabled = !open; $('#gd-go').textContent = open ? `${withJosa(g.name)} 입장 ▶` : '잠겨 있다'; drawStake();
}
function drawStake() {
  const mx = topStake(), k = meta.stake = Math.min(meta.stake | 0, mx);
  const money = initialNyang(k, LIST[sel].id, meta.perma, meta.bonusNyang);
  const more = k ? '점당 ' + stakeInfo(k).range + ' · 10판 목표 <b>' + trialNumber(GOALS[k]) + '냥</b> (' + FINALISTS[k].name + ')' :
    mx ? '가장 순한 밤 · 저승길 ' + mx + '단계까지 열렸다' : '기본 난이도를 제패하면 산신령과 저승길 1단계가 열린다';
  const box = $('#gd-stake-text');
  box.innerHTML = '<span>' + (k ? '저승길 <b>' + k + '단계</b> ' + STAKE_NAME[k] : '기본 · 이승') + '　시작 <b>' + money.toLocaleString('ko-KR') + '냥</b><small>' + more + '</small></span>';
  box.title = stakeWhat(k);
  $('#gd-less').disabled = k <= 0; $('#gd-more').disabled = k >= mx;
}
function stake(d) { const n = (meta.stake | 0) + d; if (n < 0 || n > topStake()) { audio.deny(); return; } meta.stake = n; saveMeta(); audio.ui(); haptic(8); drawStake(); }
function go() {
  if (solo) { audio.ui(); haptic(14, 1); close(true); return; }
  const g = LIST[sel]; if (!isOpen(g)) { audio.deny(); return; }
  meta.guardian = g.id; saveMeta(); audio.seal?.(); audio.gong(1); haptic(18, 2); close(g.id);
}
/** 고를 수 없는 판(오늘의 도전)에서 누가 실렸는지 알린다. 누르거나 잠시 뒤 넘어간다. 돌아가면 null */
export function showGuardian(g, title) {
  solo = true; const box = $('#guardian'); box.classList.add('solo'); box.hidden = false; $('#gd-title').textContent = title;
  const cs = $('#gd-cards'), c = el('div', 'gd-card frame sel'); cs.innerHTML = ''; c.style.setProperty('--o', 0); c.style.setProperty('--a', 0); c.style.setProperty('--i', 0); c.appendChild(guardianPic(g)); c.appendChild(el('span', 'gd-name', g.name)); c.appendChild(el('span', 'gd-sub', '오늘은 모두가 함께')); cs.appendChild(c);
  $('#gd-info').innerHTML = `${headHtml(g)}<div class="gd-deals">${dealHtml(g)}</div>`; light(640, true); audio.seal?.(); $('#gd-go').disabled = false; $('#gd-go').textContent = `${withJosa(g.name)} 입장 ▶`;
  return new Promise((r) => { done = r; timer = setTimeout(() => close(true), 7000 / spd()); });
}
$('#gd-go').addEventListener('click', go); $('#gd-back').addEventListener('click', () => { audio.ui(); haptic(8); close(null); });
$('#gd-less').addEventListener('click', () => stake(-1)); $('#gd-more').addEventListener('click', () => stake(1));
window.addEventListener('keydown', (ev) => {
  if (!picking()) return; const k = ev.code; ev.stopImmediatePropagation(); if (!/^(Arrow\w+|Enter|NumpadEnter|Space|Escape)$/.test(k)) return;
  ev.preventDefault(); if (ev.repeat && !k.startsWith('Arrow')) return;
  if (k === 'Escape') { audio.ui(); close(null); } else if (k.endsWith('Enter')) go(); else if (k === 'Space') $('#gd-go').animate([{ transform: 'none' }, { transform: 'scale(1.07)' }, { transform: 'none' }], { duration: 260 }); // 치던 손으로 새 런이 시작되지 않게 한다
  else if (!solo) { if (k === 'ArrowLeft') pickAt(sel - 1); else if (k === 'ArrowRight') pickAt(sel + 1); else stake(k === 'ArrowUp' ? 1 : -1); }
}, true);
