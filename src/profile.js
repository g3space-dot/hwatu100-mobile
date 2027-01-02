// 설치별 영구 저장 — 기록을 localStorage 와 (serve.mjs --profile 일 때만) 이 PC 의 파일에 함께 적는다.
// 아래 BOOT 줄은 serve.mjs 가 --profile 모드에서만 파일의 내용으로 바꿔 내보낸다. 글자 그대로 찾으므로 고치지 않는다.
// 다른 서버나 외부 호스트에서는 null 그대로라 localStorage 만 쓰고 요청도 보내지 않는다.
const BOOT = null;

const API = '/__profile', sp = new URLSearchParams(location.search), qa = sp.get('qa') === '1';
const replayUrl = !!sp.get('replay');
const demoUrl = (qa && !!sp.get('yeomra')) || replayUrl;
const isDemoNoSave = () => demoUrl || (typeof window !== 'undefined' && (!!window.__DEMO_NO_SAVE__ || !!window.__REPLAYING__));
/** 파일 저장을 쓰는가. ?qa=1 화면은 qa 프로필에서만 쓴다 (진짜 기록을 건드리지 않게) */
const on = !!BOOT && location.hostname === '127.0.0.1' && (BOOT.name === 'qa' || !qa) && !demoUrl;
const me = Math.random().toString(36).slice(2) + Date.now().toString(36); // 이 창의 이름표
let gen = BOOT?.gen, rev = BOOT?.rev, seq = 0, prev = ''; // gen 은 전체 초기화마다, rev 는 파일에 적을 때마다 바뀐다
let KEY = '', last = null, queued = null, sending = false, timer = 0, fails = 0, resetting = false, stale = false, toldAt = -1e9;
let notice = () => {}; /** 저장이 막혔을 때 알릴 곳 */
export const onNotice = (fn) => { notice = fn; };
const tell = (msg) => { const now = performance.now(); if (now - toldAt < 20000) return; toldAt = now; notice(msg); };

const hash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) | 0; return h + ':' + s.length; };
const parse = (s) => { try { const m = JSON.parse(s); return m && typeof m === 'object' && !Array.isArray(m) ? m : null; } catch (e) { return null; } };
// 꼬리표: localStorage 의 기록이 파일의 어느 세대에서 나왔고, 파일에 다 적혔는지
const readTag = () => { try { return parse(localStorage.getItem(KEY + '_profile')); } catch (e) { return null; } };
const mark = (dirty) => { try { localStorage.setItem(KEY + '_profile', JSON.stringify({ name: BOOT.name, gen, rev, by: me, seq, dirty, h: last == null ? '' : hash(last) })); } catch (e) { /* 저장 불가 환경 */ } };

/** 시작할 때 쓸 기록(글자열)을 고른다. 파일이 우선이고, 파일에 미처 못 적은 것과 첫 이사만 localStorage 를 따른다 */
export function readMeta(key) {
  KEY = key; if (!on) { try { return localStorage.getItem(key); } catch { return null; } }
  let local = null; try { local = localStorage.getItem(key); } catch (e) { /* 파일만 쓴다 */ }
  const m = parse(local), tag = readTag(), mine = tag?.name === BOOT.name;
  const unsent = m && mine && tag.dirty && tag.gen === gen && tag.h === hash(local) && (tag.rev === rev || (tag.by === BOOT.by && tag.seq > BOOT.seq));
  const move = m && BOOT.first && (!tag || mine);
  const seed = m && BOOT.name === 'taste' && !m.settings && !parse(BOOT.raw)?.stats?.runs; // taste.html 이 방금 깔아 둔 맛보기 상태
  if (unsent || move || seed) { if (unsent) prev = tag.by; push(local); return local; }
  last = BOOT.raw; try { if (last == null) localStorage.removeItem(key); else localStorage.setItem(key, last); } catch (e) { /* 저장 불가 환경 */ }
  mark(false); return last;
}

/** 기록을 적는다. localStorage 는 바로, 파일은 뒤따라. 실패 시 false 반환 (Duet M-1) */
export function writeMeta(key, raw) {
  if (isDemoNoSave()) return;
  if (!on) { try { localStorage.setItem(key, raw); } catch (e) { tell('저장 공간이 부족해 기록이 저장되지 않을 수 있습니다.'); return false; } return true; }
  if (resetting || raw === last) return true;
  const tag = readTag(); if (tag?.name === BOOT.name && (tag.gen !== gen || tag.rev > rev)) stale = true;
  if (stale) { tellStale(); return false; }
  let ok = true;
  try { localStorage.setItem(key, raw); } catch (e) { ok = false; /* 파일에는 적는다 */ }
  push(raw);
  return ok;
}
const tellStale = () => tell('다른 창에서 기록이 바뀌었다. 이 창은 더 적지 않으니 새로 고쳐 다오');
function push(raw) { last = raw; seq++; queued = { raw, seq }; mark(true); if (!timer) pump(); }

const call = (body, opt) => fetch(API, { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Hwatu-Profile': BOOT.name }, body: JSON.stringify(body), ...opt });
const saveBody = (q) => ({ op: 'save', gen, rev, by: me, seq: q.seq, prev, raw: q.raw });
async function pump() {
  if (sending || resetting || stale || !queued) return;
  const q = queued, g = gen; queued = null; sending = true;
  try {
    const r = await call(saveBody(q), { signal: AbortSignal.timeout(8000) });
    if (r.status === 409) { if (!resetting && g === gen) { stale = true; tellStale(); } }
    else if (!r.ok) throw new Error('profile ' + r.status);
    else { const d = await r.json(); if (g === gen) { rev = d.rev; prev = ''; fails = 0; mark(!!queued); } }
  } catch (e) {
    if (g === gen) { queued ||= q; fails++; if (fails > 1) tell('기록 파일에 적지 못했다. 잠시 뒤 다시 적는다'); clearTimeout(timer); timer = setTimeout(() => { timer = 0; pump(); }, Math.min(30000, 1000 * 2 ** fails)); }
  }
  sending = false; if (queued && !timer) pump();
}
// 창을 닫을 때 남은 것을 마저 보낸다. 너무 커서 못 보내도 localStorage 에 남아 다음에 켤 때 이어 적는다
if (on) window.addEventListener('pagehide', () => { if (queued && !resetting && !stale && queued.raw.length < 18000) call(saveBody(queued), { keepalive: true }).catch(() => {}); });

/** 모든 기록을 지운다. 실패하면 던지고 아무것도 지우지 않는다. 다시 열 주소를 돌려준다 (빈 글자면 새로 고침) */
export async function resetMeta(key) {
  if (isDemoNoSave()) return '';
  if (!on) { try { localStorage.removeItem(key); } catch (e) { /* 저장 불가 환경 */ } return ''; }
  resetting = true;
  try {
    const r = await call({ op: 'reset', by: me }, { signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error('profile ' + r.status);
    const d = await r.json(); gen = d.gen; rev = d.rev; queued = null; last = null;
  } catch (e) { resetting = false; if (!timer) pump(); throw e; }
  try { localStorage.removeItem(key); } catch (e) { /* 파일의 세대가 바뀌어 옛 기록은 되살아나지 않는다 */ }
  mark(false); return BOOT.name === 'taste' ? '/taste.html' : '';
}
