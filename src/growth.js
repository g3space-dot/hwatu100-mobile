// 런 안에서 키우는 것들의 규칙. Game 을 받아 움직이는 순수 함수만 둔다. engine.js 가 갈고리를 걸어 쓴다. (DOM 없음)
import { GV as V, BOOKS, BOOK_BY_ID, JARS, SINMUL, SINMUL_BY_ID } from './data/growth.js?v=r351';
import { EDITIONS } from './data/relics.js?v=r351';

// ── 할머니 비법 ──
export const newBooks = () => Object.fromEntries(BOOKS.map((b) => [b.id, 0]));
/** 화면에 적는 단: 아무것도 안 배웠으면 1단 */
export const bookLevel = (game, id) => 1 + (game.books?.[id] || 0);
export const bookTag = (books, key) => { const b = BOOKS.find((x) => x.keys.includes(key)); const n = b && books?.[b.id]; return n ? ` ${n + 1}단` : ''; };
/** 난 족보에 붙는 비법: [{ id, zone, label, pts, plus }]. keys = calcScore 의 족보 줄 key 들 */
export function bookBonus(books, keys) {
  const out = []; if (!books) return out;
  for (const b of BOOKS) { const n = books[b.id] || 0; if (n && b.keys.some((k) => keys.includes(k))) out.push({ id: b.id, zone: b.zone, label: `${b.fam} 비법 ${n + 1}단`, pts: V.book[b.id].pts * n, plus: Math.round(V.book[b.id].plus * n * 100) / 100 }); }
  return out;
}
export const bookPrice = (game, id) => game.bok!=null ? game.charmPrice(V.bookPrice) : game.priceOf(V.bookPrice * Math.pow(V.bookGrow, game.books[id] || 0));
export const bookItem = (game, id) => ({ kind: 'book', id, ed: null, price: bookPrice(game, id), sold: false });
export const openBooks = (game) => BOOKS.filter((b) => (game.books[b.id] || 0) < V.bookMax).map((b) => b.id);
export function learnBook(game, id) { if (!BOOK_BY_ID[id] || (game.books[id] || 0) >= V.bookMax) return false; game.books[id] = (game.books[id] || 0) + 1; return true; }

// ── 신줏단지 ──
export function jarPool(game) {
  const can = (game.availableTalismans?.()??3)>=3?['jar_tali']:[];
  if (openBooks(game).length >= 3) can.push('jar_book');
  if (game.specials.length < game.pouchMax) can.push('jar_yogoe');
  return can;
}
export function jarItem(game) {
  const can=jarPool(game);
  if(!can.length)return null;
  const id = game.rng.pick(can); return { kind: 'jar', id, ed: null, price: game.charmPrice(V.jar[id]), sold: false };
}
/** 값을 치른 단지를 연다. choices 는 저장본에 남아 이어하기를 해도 같은 셋이 나온다. */
export function openJar(game, id, paid = V.jar[id]) {
  let choices;
  if (id === 'jar_book') choices = game.rng.shuffle(openBooks(game)).slice(0, 3).map((b) => bookItem(game, b));
  else if (id === 'jar_yogoe') choices = game.rng.shuffle(game.shopSpecials()).slice(0, 3).map((x) => ({ kind: 'special', id: x.id, ed: null, price: 0, sold: false }));
  else choices = game._drawTalismans(3).map((x) => game._talismanItem(x, V.jarEd));
  for (const c of choices) c.price = 0;
  game.shop.jar = { id, paid, choices }; return game.shop.jar;
}
export function pickJar(game, k) {
  const jar = game.shop?.jar, c = jar?.choices[k]; if (!c) return { ok: false, reason: '고를 것이 없다' };
  let samhap = null;
  if (c.kind === 'talisman') {
    if (game.owns(c.id)) return { ok: false, reason: '이미 붙인 부적이다' };
    if (game.talismans.length >= game.slots && c.id !== 'soulbond') return { ok: false, needSlot: true, reason: '부적 칸이 꽉 찼다. 하나를 팔아라' };
    const added = game.addTalisman(c.id, c.ed || null, jar.paid ?? V.jar.jar_tali); // 되파는 값은 실제로 치른 단지 값의 절반
    samhap = game._checkSamhap?.(added) || null;
  }
  else if (c.kind === 'book') learnBook(game, c.id);
  else { if (game.specials.length >= game.pouchMax) return { ok: false, reason: '요괴패 주머니가 꽉 찼다' }; game.specials.push(c.id); }
  game.shop.jar = null; return { ok: true, item: c, ...(samhap ? { samhap } : {}) };
}
export function skipJar(game) { if (!game.shop?.jar) return { ok: false, reason: '열린 단지가 없다' }; game.shop.jar = null; return { ok: true }; }

// ── 해골 셋: 스스로 파산시킨 백귀 수에 따라 눈을 뜬다 ──
export const skullCount = (bankrupt) => V.skull.filter((n) => bankrupt >= n).length;
export const skullX = (game) => V.skullX[skullCount(game.stats.bankrupt || 0)];
export function skullInfo(game) { const have = game.stats.bankrupt || 0, n = skullCount(have); return { n, have, need: V.skull[n] ?? null, pct: Math.round((V.skullX[n] - 1) * 100), nextPct: n < 3 ? Math.round((V.skullX[n + 1] - 1) * 100) : null }; }

// ── 합굿 ──
export const fusePrice = (game) => game.priceOf(V.fuse);
/** 지금 바로 할 수 있는 합굿: [{ id, a, b, price }] (a, b 는 부적 uid) */
export function fusions(game) {
  if (game?.taboo?.fx?.commonOnly) return [];
  const at = (id) => game.talismans.find((t) => t.id === id && !EDITIONS[t.ed]?.altar); const out = [];
  for (const x of SINMUL) { const a = at(x.from[0]), b = at(x.from[1]); if (a && b && !game.talismans.some((t) => t.id === x.id)) out.push({ id: x.id, a: a.uid, b: b.uid, price: fusePrice(game) }); }
  return out;
}
/** 진열된 부적 id 를 사면 되는 합굿. 짝을 이미 붙이고 있을 때만 { id, with } */
export function fuseHint(game, id) {
  if (game?.taboo?.fx?.commonOnly) return null;
  for (const x of SINMUL) { const i = x.from.indexOf(id); if (i >= 0 && !game.talismans.some((t) => t.id === x.id) && game.talismans.some((t) => t.id === x.from[1 - i] && !EDITIONS[t.ed]?.altar)) return { id: x.id, with: x.from[1 - i] }; }
  return null;
}
const ED = { foil: 1, holo: 2, jusa: 3 };
export function fuse(game, id) {
  if (game?.taboo?.fx?.commonOnly) return { ok: false, reason: '평민 부적의 밤에는 합굿할 수 없다' };
  const f = fusions(game).find((x) => x.id === id); if (!f) return { ok: false, reason: '두 부적이 다 있어야 한다' };
  if (game.nyang < f.price) return { ok: false, reason: '냥이 모자라다' };
  const list = game.talismans, i = list.findIndex((t) => t.uid === f.a), j = list.findIndex((t) => t.uid === f.b), A = list[i], B = list[j];
  if (EDITIONS[A.ed]?.altar || EDITIONS[B.ed]?.altar) return { ok: false, reason: '제단 각인 부적은 합굿할 수 없다' };
  game.nyang -= f.price;
  const ed = (ED[A.ed] || 0) >= (ED[B.ed] || 0) ? A.ed : B.ed; // 더 귀한 변형을 물려받는다
  const age = Math.max(A.age | 0, B.age | 0);
  const t = { uid: game.uidN++, id, ed: ed || null, paid: (A.paid || 0) + (B.paid || 0) + (game.bok==null ? f.price : 0), n: Math.max(A.n || 0, B.n || 0), boughtPan: Math.max(A.boughtPan | 0, B.boughtPan | 0), ...(age > 0 ? { age } : {}) };
  const rest = list.filter((x) => x !== A && x !== B); rest.splice(Math.min(i, j), 0, t); game.talismans = rest;
  return { ok: true, talisman: t, used: [f.a, f.b] };
}

/** 신물의 제 힘. talismans.js 의 SCORE 에 펼쳐 넣는다. c 에 bombs, godori 를 더 넘겨야 한다. */
export const SINMUL_SCORE = {
  s_ilwol: (c) => (c.g > 0 && !c.noGwang ? ['plus', V.s_ilwol.plus * c.g, 'gwang'] : null),
  s_samjok: (c) => (c.godori > 0 ? ['x', V.s_samjok.x, 'yeol'] : null),
  s_hongsal: (c) => (c.tt >= V.s_hongsal.min ? ['x', V.s_hongsal.x, 'tti'] : null),
  s_chiu: (c) => { const k = Math.floor(c.robbed / V.s_chiu.per); return k ? ['plus', k * V.s_chiu.plus, 'pi'] : null; },
  s_daechu: (c) => { const k = Math.min(V.s_daechu.max, (c.bombs || 0) + c.shakes); return k ? ['x', Math.pow(V.s_daechu.x, k), null] : null; },
  s_hwasu: (c) => { const k = Math.min(V.s_hwasu.max, V.s_hwasu.plus * Math.floor(c.nyang / V.s_hwasu.per)); return k > 0 ? ['plus', k, null] : null; },
  s_saengsa: (c) => (c.out > 0 && c.jokbo >= 3 ? ['pts', V.s_saengsa.pts * c.out, null] : null),
  s_cheonbu: (c) => (c.kinds >= V.s_cheonbu.min ? ['x', V.s_cheonbu.x, null] : null),
};
export { SINMUL_BY_ID };
