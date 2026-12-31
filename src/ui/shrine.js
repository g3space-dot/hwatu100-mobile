import { $, el, mount, audio, meta, saveMeta, spd, haptic } from '../core.js?v=r342';
import { TALISMANS, TALISMAN_BY_ID as BY, RARITY } from '../data/relics.js?v=r342';
import { collectionCount, winPool, LABELS, collected, drawPlan, drawTalismans, preference, setPreference, tuneCost, unopened } from '../shrine.js?v=r342';
import { talismanCard } from './talisman.js?v=r342';
import { attachGachaVfx } from './gachaFx.js?v=r342';

mount('#dialogs', `<dialog class="dlg wide frame" id="dlg-shrine" aria-labelledby="sr-title">
  <header><h2 id="sr-title">부적</h2><span id="sr-count"></span><b id="sr-money" aria-live="polite"></b><button class="x" aria-label="닫기">✕</button></header>
  <div id="sr-main"></div><div id="sr-foot"></div></dialog>`);
const d = $('#dlg-shrine'), main = $('#sr-main'), foot = $('#sr-foot');
const money = n => n.toLocaleString('ko-KR') + '냥';
const short = n => n === 100000000 ? '1억 냥' : (n / 10000).toLocaleString('ko-KR') + '만 냥';
const button = (root, text, fn, cls = 'btn btn-iron') => {
  const node = el('button', cls, text);
  node.type = 'button';
  node.onclick = () => { if (d.open && node.isConnected) { audio.ui(); haptic(8); fn(); } };
  root.appendChild(node); return node;
};
const card = t => talismanCard(t.id, { size: 'l', name: false });
let timers = [], refresh, gachaFx = null, closeResolve = null;
function commit() {
  saveMeta();
  d.dispatchEvent(new Event('collectionchange'));
}
function finish() {
  timers.forEach(clearTimeout); timers = [];
  main.classList.remove('unfold');
  if (gachaFx) { gachaFx.stop(); gachaFx = null; }
}
function update() {
  const got = collectionCount(meta);
  const rest = TALISMANS.filter(t => preference(meta, t).stored).length;
  $('#sr-count').textContent = '소장 ' + got + ' / ' + TALISMANS.length + '  ·  굿당 후보 ' + (got - rest) + '종';
  $('#sr-money').textContent = '시주함  ' + money(meta.vault);
}
function page(name, kind) {
  finish(); update();
  $('#sr-title').textContent = name; main.className = kind;
  main.replaceChildren(); foot.replaceChildren();
  $('button.x', d).focus({ focusVisible: false });
}
function confirmCost(label, note, cost, cancel, accept) {
  page('시주함 사용', 'sr-confirm');
  const box = el('div', 'sr-summary', '<h3>' + label + '</h3><p>' + note + '</p>');
  const balance = el('p', 'sr-balance', '남는 금액  ' + money(meta.vault - cost));
  balance.dataset.cost = cost;
  box.append(el('strong', '', short(cost)), balance);
  main.append(box);
  button(foot, '돌아가기', cancel).focus({ focusVisible: false });
  button(foot, short(cost) + ' 사용', accept, 'btn btn-gold sr-accept');
}
function home() {
  page('부적 뽑기', 'sr-home');
  const remaining = unopened(meta);
  const fan = el('div', 'sr-fan');
  const list = remaining.length ? remaining : TALISMANS;
  const indices = new Set([0, Math.floor(list.length / 2), list.length - 1]);
  for (const index of indices) fan.append(card(list[index]));
  main.append(fan);
  const panel = el('div', 'sr-offer', '<h3>' + (remaining.length ? '뽑기 전용 · 남은 부적 <b>' + remaining.length + '종</b>' : '뽑기 전용 27종을 모두 모았다') + '</h3>');
  panel.append(el('p', '', `승리로 여는 부적 <b>${73-winPool(meta).length}/73</b> · ${winPool(meta).length?'한 판 이기면 무작위 1종':'승리 부적 모두 소장'}<br>${remaining.length?'중복 없이 뽑기(단독 연쇄 부적은 극희소 확률) · 굿당에서 사면 장착':'해금한 부적만 굿당에 나온다.'}`));
  for (const n of [1, 10]) {
    const { count, cost, ok } = drawPlan(meta, n);
    if (!count || (count === 1 && n === 10)) continue;
    const name = (count < n ? '남은 ' : '') + count + '장 뽑기';
    const b = button(panel, name + '　' + short(cost), () => {
      confirmCost(name, '중복 없이 ' + count + '종을 뽑아 영구 소장한다.', cost, home, () => {
        if (drawPlan(meta, n).cost !== cost) return home();
        const ids = drawTalismans(meta, n);
        if (!ids) return home();
        commit(); reveal(true);
      });
    }, 'btn ' + (ok ? 'btn-gold' : 'btn-iron') + ' sr-buy');
    b.dataset.size = n; b.disabled = !ok;
    if (!ok) panel.append(el('small', 'sr-gap', money(cost - meta.vault) + ' 부족'));
  }
  main.append(panel);
  if (meta.lastDraw?.some?.(id => BY[id])) button(foot, '최근 뽑기', () => reveal(false));
  button(foot, '부적 편성 · 빈도 조절', () => manage(), 'btn btn-red');
}
function reveal(play) {
  page(play ? '새로 얻은 부적' : '최근 뽑기', 'sr-cards');
  const ids = (meta.lastDraw || []).filter(id => BY[id]).slice(0, 10);
  if (!ids.length) return home();
  const animate = play && !meta.settings.lowSpec && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const maxRarity = ids.reduce((m, id) => Math.max(m, BY[id]?.rarity || 1), 1);
  if (ids.length <= 5) main.classList.add('sr-one');
  if (animate) {
    main.classList.add('unfold');
    main.style.position = 'relative';
    gachaFx = attachGachaVfx(main, { rarity: maxRarity, cx: 640, cy: 360 });
    gachaFx.burst();
  }
  if (play) { audio.unlockFx?.(); if (maxRarity >= 3) audio.gong?.(1); haptic(maxRarity >= 3 ? [28, 24, 48] : 16, 2); }
  ids.forEach((id, i) => {
    const t = BY[id], b = button(main, '', () => manage(id), 'sr-card q' + t.rarity);
    b.style.position = 'relative'; b.style.zIndex = '2';
    b.dataset.id = id; b.style.setProperty('--delay', (i * 125 / spd()) + 'ms');
    b.append(card(t), el('small', '', RARITY[t.rarity].name), el('b', '', t.name));
    if (animate) timers.push(setTimeout(() => { audio.tack?.(i + 1); if (i < 3) haptic(8); b.classList.add('sr-glint'); if (t.rarity >= 3) audio.seal?.(); else audio.coin?.(i * 4); }, i * 125 / spd()));
  });
  if (animate) {
    const skip = button(foot, '한 번에 보기', () => { timers.forEach(clearTimeout); timers = []; main.classList.remove('unfold'); skip.remove(); });
    timers.push(setTimeout(() => { main.classList.remove('unfold'); skip.remove(); }, ids.length * 125 / spd() + 450));
  }
  button(foot, '효과 보기 · 편성', () => manage(ids[0]));
  button(foot, unopened(meta).length ? '다시 뽑기' : '뽑기 전용 모두 소장', home, 'btn btn-red');
}
let earned = [];
function manage(id, filter = '소장', top = null) {
  page('부적 편성', 'sr-manage');
  const left = el('div', 'sr-left'), filters = el('div', 'sr-filters'), list = el('div', 'sr-list');
  const side = el('div', 'sr-detail');
  left.append(filters, list); main.append(left, side);
  const available = TALISMANS.filter(t => collected(meta, t));
  const groups = { 소장: available, ...(earned.length ? {이번:earned} : {}), 승리: available.filter(t => !t.unlock), 뽑은부적: available.filter(t => t.unlock), 보관: available.filter(t => preference(meta,t).stored) };
  const items = groups[filter];
  for (const [key, rows] of Object.entries(groups)) {
    const b = button(filters, (key === '뽑은부적' ? '뽑은 부적' : key) + ' ' + rows.length, () => manage(null, key), 'sr-filter');
    b.setAttribute('aria-pressed', key === filter);
  }
  const selected = items.find(t => t.id === id) || items[0];
  if (!selected) list.append(el('p', '', filter === '보관' ? '보관한 부적이 없습니다.' : '한 판을 이기거나 전용 뽑기로 부적을 열어 보세요.'));
  const choose = (t, row) => {
    for (const node of list.children) node.setAttribute('aria-pressed', node === row);
    side.replaceChildren();
    const p = preference(meta, t);
    let last = 0;
    const render = () => manage(t.id, filter, list.isConnected ? list.scrollTop : last);
    const save = changes => {
      if (setPreference(meta, t.id, changes)) { commit(); audio.seal?.(); haptic(12); }
      render();
    };
    const summary = el('div', 'sr-info');
    const status = !t.unlock ? '승리 부적 · 굿당 후보' : p.stored ? '보관 중 · 굿당에서 제외' : '뽑기 부적 · 굿당 후보';
    summary.append(card(t), el('div', '', '<em class="q' + t.rarity + '">' + RARITY[t.rarity].name + ' · ' + status + '</em><h3>' + t.name + '</h3><p>' + t.desc + '</p>'));
    side.append(summary);
    const current = el('div', 'sr-current', '굿당 등장 빈도　<b>' + LABELS[p.level + 2] + '</b>');
    if (t.unlock) button(current, p.stored ? '굿당에 넣기' : '보관하기', () => save({ stored: !p.stored }), 'btn btn-iron sr-rest');
    side.append(current);
    const levels = el('div', 'sr-levels');
    const lackText = gap => gap >= 10000 ? Math.ceil(gap / 10000).toLocaleString('ko-KR') + '만 부족' : money(gap) + ' 부족';
    LABELS.forEach((name, i) => {
      const level = i - 2, cost = tuneCost(meta, t, level), poor = cost > meta.vault;
      const label = name + '<small>' + (cost ? short(cost) : level === p.level ? '선택 중' : '무료') + '</small>' + (poor ? '<em class="sr-lack">' + lackText(cost - meta.vault) + '</em>' : '');
      const b = button(levels, label, () => {
        if (!cost) return save({ level });
        last = list.scrollTop;
        const info = Math.abs(level) === 2 ? '이 부적의 다섯 단계가 모두 열린다.' : '이 부적의 가운데 세 단계가 열린다.';
        confirmCost(t.name + ' · ' + name, info + '<br>한번 열면 양쪽 모두 무료로 바꿀 수 있다.', cost, render, () => save({ level }));
      }, 'sr-level');
      b.dataset.level = level; b.dataset.cost = cost; b.disabled = poor || level === p.level;
      b.setAttribute('aria-pressed', level === p.level);
      if (poor) b.title = money(cost - meta.vault) + ' 부족';
    });
    side.append(levels, el('p', 'sr-hint', '부적마다 양쪽 한 칸씩 영구 개방 · 안쪽 500만 냥, 양끝 추가 1,500만 냥<br>' + (p.stored ? '보관을 풀면 이전에 정한 빈도로 굿당에 등장한다.' : '굿당에서 사면 이번 도전에 장착된다. 뽑기 전용만 보관할 수 있다.')));
  };
  let selectedBtn = null;
  for (const t of items) {
    const p = preference(meta, t), b = button(list, '', () => choose(t, b), 'sr-item');
    b.type = 'button';
    b.dataset.id = t.id;
    b.setAttribute('aria-pressed', 'false');
    b.append(card(t), el('span', '', t.name + '<small>' + (filter === '이번' ? '이번 도전 ' + (items.length - items.indexOf(t)) + '번째' : p.stored ? '보관' : LABELS[p.level + 2]) + '</small>'));
    if (t === selected) selectedBtn = b;
  }
  if (selected && selectedBtn) choose(selected, selectedBtn);
  if (top != null) list.scrollTop = top;
  else if (selected) list.scrollTop = Math.max(0, Math.floor(items.indexOf(selected) / 2) - 2) * 65;
  foot.append(el('span', '', '다음 도전의 굿당부터 적용 · 오늘의 도전, 부적 뽑기와 요괴단지는 그대로'));
  button(foot, '부적 뽑기', home);
  button(foot, '완료', () => d.close(), 'btn btn-gold');
}
// 업적 판정은 저장 직후 한 박자 늦게 온다. 진행 중인 뽑기 공개와 키보드 초점은 유지한다.
document.addEventListener('hwatu-deed-award', () => {
  if (!d.open) return;
  update();
  for (const b of main.querySelectorAll('.sr-buy')) {
    const {ok, cost} = drawPlan(meta, Number(b.dataset.size));
    b.disabled = !ok;
    b.classList.toggle('btn-gold', ok);
    b.classList.toggle('btn-iron', !ok);
    const gap = b.nextElementSibling;
    if (gap?.classList.contains('sr-gap')) {
      if (ok) gap.remove();
      else gap.textContent = money(cost - meta.vault) + ' 부족';
    }
  }
  const confirm = $('.sr-balance', main);
  if (confirm) confirm.textContent = '남는 금액  ' + money(meta.vault - Number(confirm.dataset.cost));
  for (const b of main.querySelectorAll('.sr-level')) {
    const cost = Number(b.dataset.cost);
    if (!cost || b.getAttribute('aria-pressed') === 'true') continue;
    b.disabled = cost > meta.vault;
    const gap = cost - meta.vault;
    b.title = b.disabled ? money(gap) + ' 부족' : '';
    const lack = b.querySelector('.sr-lack');
    if (!b.disabled) lack?.remove();
    else if (lack) lack.textContent = gap >= 10000 ? Math.ceil(gap / 10000).toLocaleString('ko-KR') + '만 부족' : money(gap) + ' 부족';
  }
});
$('button.x', d).onclick = () => d.close();
d.addEventListener('close', () => {
  finish(); const done = refresh; refresh = null;
  const r = closeResolve; closeResolve = null;
  earned = []; main.replaceChildren(); foot.replaceChildren(); done?.(); r?.();
});
d.addEventListener('keydown', e => { e.stopPropagation(); if (e.repeat && e.key === 'Enter') e.preventDefault(); });
export function openShrine(options = {}) {
  if (d.open) return;
  earned = (options.earned || []).map(id => BY[id]).filter(t => t && collected(meta,t)).reverse();
  refresh = options.refresh; d.showModal();
  if (options.id || options.manage) manage(options.id, options.showEarned && earned.length ? '이번' : '소장'); else home();
}
export function openShrineAsync(options = {}) {
  if (d.open) return Promise.resolve();
  return new Promise((resolve) => { closeResolve = resolve; openShrine(options); });
}
