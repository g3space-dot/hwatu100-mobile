// 할머니 무당 — 표정과 말풍선. 같은 상황에서 같은 말을 연달아 하지 않는다.
import { $, fmt, el, meta, saveMeta, isReducedMotion, haptic } from './core.js?v=r344';
import { LINES } from './data/lines.js?v=r344';
import { TALISMAN_BY_ID } from './data/relics.js?v=r344';

export const FACE = { calm: 'assets/granny/g1.png', laugh: 'assets/granny/g2.png', angry: 'assets/granny/g3.png', shock: 'assets/granny/g4.png', smile: 'assets/granny/g5.png' };
/** 받침에 맞춰 조사를 붙인다. josa('구미호', '이') → '구미호가' */
const JOSA = { 이: '가', 은: '는', 을: '를', 과: '와', 이라: '라', 으로: '로' };
export function josa(word, j) { const w = String(word), c = w.charCodeAt(w.length - 1) - 0xac00; const has = c >= 0 && c < 11172 && c % 28 > 0; return w + (has && !(j === '으로' && c % 28 === 8) ? j : JOSA[j] || j); }
const fill = (line, vars) => line.replace(/\{(\w+)\}(이라|이|은|을|과)?/g, (_, k, j) => { const v = vars[k]; return typeof v === 'number' ? fmt(v) + (j || '') : j ? josa(v, j) : v; });
const said = {}; // 상황마다 최근에 한 말의 번호
/** 상황에 맞는 말 한 줄. vars 의 숫자는 쉼표를 찍어 넣고, 값이 없는 빈자리가 있는 줄은 고르지 않는다. 다른 화면(굿당 등)도 쓴다 */
export function sayLine(key, vars = {}) {
  const all = LINES[key]; if (!all) return key;
  const ok = all.map((s, i) => i).filter((i) => (all[i].match(/\{(\w+)\}/g) || []).every((t) => vars[t.slice(1, -1)] != null));
  const mem = (said[key] = said[key] || []); const keep = Math.min(3, ok.length - 1); const fresh = ok.filter((i) => !mem.slice(-keep).includes(i) || keep <= 0);
  const pool = fresh.length ? fresh : ok; const i = pool[Math.floor(Math.random() * pool.length)]; mem.push(i); if (mem.length > 8) mem.shift();
  return fill(all[i] || all[0], vars);
}
// ── 할머니는 지난 판을 기억한다 ──
/** 런이 끝나는 순간에 한 번 적는다. 저장은 부른 쪽이 한다. 같은 런을 두 번 적지 않는다 */
export function remember(g) {
  const key = `${g.seed}:${g.stats.pans}:${g.round}:${g.overtime}`, old = meta.past || {}; if (old.key === key) return; const o = g.over, r = (g.pan && g.pan.result) || {}, win = !!o.win, L = g.stats.losses || [], last = L[L.length - 1];
  const hurt = r.type === 'ghostStop' ? r : last && last.round >= o.round - 1 ? last : null, type = win ? 'Win' : r.why === 'gobak' ? 'Gobak' : r.type === 'ghostStop' ? 'Ghost' : o.cause && o.cause.type === 'dawn' ? 'Dawn' : 'Rent';
  const top = Object.values(g.feats || {}).filter((x) => x && x.fires > 0).sort((a, b) => b.fires - a.fires)[0], use = { ...old.use }; if (top) use[top.id] = (use[top.id] || 0) + 1;
  meta.past = { key, type, name: hurt ? hurt.name : null, lost: hurt ? hurt.pay || hurt.lost || 0 : 0, round: o.round, use, wins: win ? (old.wins || 0) + 1 : 0, fails: win ? 0 : (old.fails || 0) + 1 };
}
/** 지난 판을 떠올리는 한 줄. where: 'deal'(첫 판) · 'shop'(첫 굿당). 처음 온 손님이면 null */
export function pastLine(where) {
  const p = meta.past; if (!p || !p.type) return null; const fav = Object.entries(p.use || {}).sort((a, b) => b[1] - a[1])[0], tali = fav && fav[1] >= 2 && TALISMAN_BY_ID[fav[0]] ? TALISMAN_BY_ID[fav[0]].name : null;
  const pool = [where + p.type]; if (p.wins >= 2) pool.push(where + 'Streak', where + 'Streak'); if (p.fails >= 3) pool.push(where + 'Slump', where + 'Slump'); if (tali) pool.push(where + 'Tali');
  const ok = pool.filter((k) => LINES[k]), key = ok[Math.floor(Math.random() * ok.length)]; if (!key) return null; const n = p.wins >= 2 ? p.wins : p.fails;
  return { text: sayLine(key, { name: key.endsWith('Tali') ? tali : p.name, m: p.lost || null, n, r: p.round }), face: p.type === 'Win' ? 'laugh' : p.fails >= 3 ? 'shock' : 'calm' };
}
export let grannyT = 0; let lastAt = 0, lastRank = 0, typeT = 0;
/**
 * 말풍선을 띄운다. rank 가 낮은 말(0 혼잣말)은 먼저 한 말이 끝나기 전에 끼어들지 못한다.
 * hold: 떠 있는 시간. vars: { n, m, name }
 */
export function granny(key, face = 'calm', hold = 2600, vars = {}, rank = 1) {
  const b = $('#granny-bubble'); if (!b) return; const now = performance.now();
  if (rank < lastRank && now - lastAt < 1500) return; lastAt = now; lastRank = rank;
  sayText(sayLine(key, vars), face, hold, rank);
}
/** 이미 고른 글을 말풍선에 띄운다 */
export function sayText(line, face = 'calm', hold = 2600, rank = 1, dual = false) {
  const b = $('#granny-bubble'); if (!b) return; lastAt = performance.now(); lastRank = rank; const t = $('#granny-text'); const faceEl = $('.say-face', b); const nextSrc = FACE[face] || FACE.calm; const faceChanged = faceEl && !faceEl.src.endsWith(nextSrc); if (faceEl) faceEl.src = nextSrc; b.classList.add('on');
  const quiet = !!(meta.settings?.lowSpec || isReducedMotion());
  b.classList.remove('talk', 'dual-in'); void getComputedStyle(b).animationName; if (!quiet) b.classList.add('talk');
  if (faceEl && faceChanged && !quiet) { faceEl.classList.remove('face-pop'); void faceEl.offsetWidth; faceEl.classList.add('face-pop'); }
  if (dual && meta.settings?.flash !== false && !quiet) { b.classList.add('dual-in'); haptic(6); }
  // 글자가 또박또박 나온다. 자리는 처음부터 잡아 두어 말풍선이 출렁이지 않는다
  clearInterval(typeT); t.textContent = ''; const on = el('span'), off = el('span', 'unsaid', line); t.append(on, off); let k = 0;
  const step = () => { k = Math.min(line.length, k + 2); on.textContent = line.slice(0, k); off.textContent = line.slice(k); if (k >= line.length) clearInterval(typeT); };
  step(); typeT = setInterval(step, 26);
  clearTimeout(grannyT); grannyT = setTimeout(() => { b.classList.remove('on'); lastRank = 0; }, Math.max(hold, 1200 + line.length * 70));
}
/** 처음 만났을 때 한 번만 하는 말. 했으면 true. 굿당처럼 말풍선이 따로 있는 화면은 onceLine 으로 글만 받아 간다 */
export function onceLine(key, vars = {}) { const s = (meta.grannySaid ||= {}); if (s[key]) return ''; s[key] = 1; saveMeta(); return sayLine(key, vars); }
export function grannyOnce(key, face = 'calm', hold = 3400, vars = {}) { const s = (meta.grannySaid ||= {}); if (s[key]) return false; s[key] = 1; saveMeta(); granny(key, face, hold, vars, 4); return true; }
/** 다음 패를 냈다. 앞 차례에 한 말은 읽을 만큼 떠 있었으면 거두고, 아직이면 그만큼만 더 두고 거둔다 */
export function nextTurn() {
  const b = $('#granny-bubble'); if (!b || !b.classList.contains('on')) return; const left = 600 + $('#granny-text').textContent.length * 45 - (performance.now() - lastAt);
  if (left <= 0) { hushGranny(); return; } clearTimeout(grannyT); grannyT = setTimeout(() => { b.classList.remove('on'); lastRank = 0; }, left);
}
/** 마지막으로 말한 때 (performance.now) */
export const spokeAt = () => lastAt;
export function hushGranny() { clearTimeout(grannyT); clearInterval(typeT); $('#granny-bubble')?.classList.remove('on'); lastRank = 0; }
