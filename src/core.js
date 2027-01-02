import { displayPath, setArtSkin } from './load-art.js?v=r351';
import { normalizeSkin, defaultCardSkin, cardBackPath } from './skins.js?v=r351';
import { legacyWins, keepWins } from './shrine.js?v=r351';
import { previousGuardians } from './data/guardians.js?v=r351';
// 공용 바탕 — 상태, 도우미, 소리, 이펙트. 총괄만 고친다.
// game·busy 는 읽기 전용으로 가져다 쓰고, 바꿀 때는 setGame / setBusy 를 부른다.
import { Vfx } from './vfx.js?v=r351';
import { AudioSys } from './audio.js?v=r351';
import { facesFromKinds } from './data/ghosts.js?v=r351';
import { readMeta, writeMeta, onNotice } from './profile.js?v=r351';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (tag === 'button') e.type = 'button'; if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
/** 큰 수는 만·억·조·경·해로 줄여 쓴다 (무한 백귀야행에서도 화면이 넘치지 않게) */
const big = (v) => (Math.abs(v) >= 1e6 ? v.toExponential(1).replace('e+', '×10^') : Math.abs(v) >= 10 ? Math.round(v).toLocaleString('ko-KR') : v.toFixed(1));
export const fmt = (n) => { n = Math.round(n * 100) / 100; const a = Math.abs(n); if (a >= 1e20) return big(n / 1e20) + '해'; if (a >= 1e16) return big(n / 1e16) + '경'; if (a >= 1e12) return big(n / 1e12) + '조'; if (a >= 1e8) return (a >= 1e9 ? Math.round(n / 1e8).toLocaleString('ko-KR') : (n / 1e8).toFixed(1)) + '억'; if (a >= 1e6) return Math.round(n / 1e4).toLocaleString('ko-KR') + '만'; return n.toLocaleString('ko-KR'); };
// 지갑에 줄여 쓴 값이 실제 보유금과 달라질 때만 표시한다. 계산과 연출의 입력은 항상 냥 단위의 수다.
export function walletText(n) {
  const a = Math.abs(n);
  const step = a >= 1e13 ? 1e12 : a >= 1e12 ? 1e11 : a >= 1e9 ? 1e8 : a >= 1e8 ? 1e7 : a >= 1e6 ? 1e4 : 1;
  return (a % step ? '약 ' : '') + fmt(n);
}
export const params = new URLSearchParams(location.search);
export const QA = params.get('qa') === '1';
export const REPLAY_SESSION = !!params.get('replay');
export const DEMO_SESSION = !!(QA && params.get('yeomra'));
export const SANDBOX_SESSION = DEMO_SESSION || REPLAY_SESSION;
if (SANDBOX_SESSION) window.__DEMO_NO_SAVE__ = true;
export const isDemoNoSave = () => SANDBOX_SESSION || !!window.__DEMO_NO_SAVE__ || !!window.__REPLAYING__;
export const isMobile = params.get('mobile') === '1' || (!!window.matchMedia?.('(pointer: coarse)').matches && (navigator.maxTouchPoints > 0 || window.innerWidth <= 1024));
export const isIOS = params.get('ios') === '1' || /iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
document.documentElement.classList.toggle('is-mobile', isMobile);
document.documentElement.classList.toggle('is-ios', isIOS);
export const stage = $('#stage');
/** 화면 모듈이 자기 HTML을 index.html 빈 껍데기에 넣는다 */
export const mount = (sel, html, where = 'beforeend') => $(sel).insertAdjacentHTML(where, html);
/** 다른 모듈이 그린 요소에 손을 댈 때 쓴다. 모든 모듈이 실린 뒤 app.js 가 한 번에 실행한다 (모듈이 실리는 순서에 기대지 않기 위해) */
const readyQ = [];
export const whenReady = (fn) => { readyQ.push(fn); };
export const runReady = () => { for (const f of readyQ.splice(0)) f(); };

// ───────────────────────── 메타 저장 ─────────────────────────
export const META_KEY = 'hwatu100_meta_v1';
const META_BAK_KEY = 'hwatu100_meta_v1_bak';
/** 윈도우/모바일 OS에서 '동작 줄이기'를 켠 사람은 번쩍임·흔들림·무한 연출을 줄인다 */
const _rmMQ = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;
const calmOS = !!_rmMQ?.matches;
export const isReducedMotion = () => !!meta.settings?.lowSpec || !!_rmMQ?.matches;
export const defMeta = () => ({ merit: 0, perma: {}, stats: { runs: 0, wins: 0, winStreak: 0, winStreakMinStake: 0, bestWinStreak: 0, bestScore: 0, maxSteal: 0, bestGo: 0, bankrupt: 0, bestLoop: 0, bestRound: 0, bestBust: 0, bestStakeWin: -1, dailyBest: null }, seen: { cards: {}, relics: {}, jokbo: {}, kinds: {}, bosses: {}, specials: {} },
  settings: { bgm: 55, sfx: 80, speed: 1, shake: true, flash: !calmOS, hint: true, bigText: false, rumble: true, monthTags: true, lowSpec: false, cardSkin: defaultCardSkin() }, vault: 0, unlocked: {}, wonTalismans:{}, talismanPrefs: {}, talismanSeals: {}, tabooWins: {}, recentPacts: [], pactStats: {}, viralStats: { saves: 0, copies: 0, challengesAccepted: 0 }, pendingChallenge: null, guardianLegacy: {}, stakeMax: 0, guardian: 'halmi', guardians: {}, heirloom: null, nemesis: null, scrollAlbum: [], deeds: {}, deedSets: {}, deedStat: {}, seenNew: {}, tutSeen: {}, tutorialDone: false, dailyLotto: '', bonusNyang: 0, save: null });
export let meta = defMeta();
let bootRecoverMsg = '';
{
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const clampNum = (v, def, min, max) => { const n = Number(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def; };
  // Duet W4 H-1: 끝난 판(d.over)도 유효 저장본으로 유지해 연출 중 새로고침 시 app.js가 정산·보상·연승을 정상 1회 복구하도록 보장 (타이틀 이어하기는 peekSave()가 d.over를 별도 제외)
  const validSave = (sv) => {
    if (!sv) return null;
    try {
      const d = typeof sv === 'string' ? JSON.parse(sv) : sv;
      if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
      if (!Array.isArray(d.ghosts) || d.ghosts.length === 0) return null;
      if (!Number.isFinite(Number(d.nyang))) return null;
      if (d.pan && (!Array.isArray(d.pan.hand) || !Array.isArray(d.pan.floor))) return null;
      return typeof sv === 'string' ? sv : JSON.stringify(d);
    } catch { return null; }
  };
  const parseMeta = (raw) => {
    if (!raw) return null;
    const rawParsed = JSON.parse(raw);
    if (!rawParsed || typeof rawParsed !== 'object' || Array.isArray(rawParsed)) {
      throw new Error('corrupt meta: non-object root');
    }
    const m = rawParsed, d = defMeta(), sn = obj(m.seen);
    const out = { ...d, ...m, perma: obj(m.perma), guardians: obj(m.guardians), deeds: obj(m.deeds), deedSets: obj(m.deedSets), deedStat: obj(m.deedStat), seenNew: obj(m.seenNew), tutSeen: obj(m.tutSeen), stats: { ...d.stats, ...obj(m.stats) }, seen: { ...d.seen, ...sn, cards: obj(sn.cards), relics: obj(sn.relics), jokbo: obj(sn.jokbo), kinds: obj(sn.kinds), bosses: obj(sn.bosses), specials: obj(sn.specials) }, settings: { ...d.settings, ...obj(m.settings) }, unlocked: obj(m.unlocked) };
    out.merit = Math.floor(clampNum(out.merit, 0, 0, 1e12));
    out.vault = Math.floor(clampNum(out.vault, 0, 0, 1e15));
    out.bonusNyang = Math.floor(clampNum(out.bonusNyang, 0, 0, 1e15));
    out.stakeMax = Math.floor(clampNum(out.stakeMax, 0, 0, 5));
    out.stake = Math.floor(clampNum(out.stake, 0, 0, out.stakeMax));
    out.settings.bgm = clampNum(out.settings.bgm, 55, 0, 100);
    out.settings.sfx = clampNum(out.settings.sfx, 80, 0, 100);
    out.settings.speed = clampNum(out.settings.speed, 1, 1, 2.4);
    out.settings.cardSkin = normalizeSkin(out.settings.cardSkin) || defaultCardSkin();
    out.save = validSave(m.save);
    if (m.town !== undefined) out.town = obj(m.town);
    if (m.fixedStats !== undefined) out.fixedStats = obj(m.fixedStats);
    out.wonTalismans = m.wonTalismans==null ? legacyWins() : obj(m.wonTalismans);
    out.talismanPrefs = obj(m.talismanPrefs);
    out.talismanSeals = obj(m.talismanSeals);
    out.tabooWins = obj(m.tabooWins);
    out.recentPacts = Array.isArray(m.recentPacts) ? m.recentPacts.filter((x) => typeof x === 'string').slice(0, 6) : [];
    out.pactStats = obj(m.pactStats);
    const vs = obj(m.viralStats);
    out.viralStats = { saves: Math.floor(clampNum(vs.saves, 0, 0, 1e9)), copies: Math.floor(clampNum(vs.copies, 0, 0, 1e9)), challengesAccepted: Math.floor(clampNum(vs.challengesAccepted, 0, 0, 1e9)) };
    out.pendingChallenge = m.pendingChallenge && typeof m.pendingChallenge === 'object' && m.pendingChallenge.seed ? m.pendingChallenge : null;
    out.scrollAlbum = Array.isArray(m.scrollAlbum) ? m.scrollAlbum.filter((x) => x && typeof x === 'object' && x.seed).slice(0, 12) : [];
    out.nemesis = m.nemesis && typeof m.nemesis === 'object' && m.nemesis.name ? m.nemesis : null;
    out.stats.winStreak = Math.floor(clampNum(out.stats.winStreak, 0, 0, 1e6));
    out.stats.winStreakMinStake = Math.floor(clampNum(out.stats.winStreakMinStake, 0, 0, 5));
    out.stats.bestWinStreak = Math.floor(clampNum(out.stats.bestWinStreak, 0, 0, 1e6));
    out.guardianLegacy = m.guardianLegacy == null ? previousGuardians(out) : obj(m.guardianLegacy);
    return out;
  };
  const raw = readMeta(META_KEY);
  try {
    const parsed = parseMeta(raw);
    if (parsed) meta = parsed;
    else {
      // 메인 키가 비어 있거나 삭제된 경우에도 건강한 백업(_bak)이 남아 있으면 자동 복구한다
      const bak = localStorage.getItem(META_BAK_KEY);
      const recovered = parseMeta(bak);
      const hasProg = recovered && ((recovered.stats?.runs | 0) > 0 || (recovered.merit | 0) > 0 || (recovered.vault | 0) > 0 || Object.keys(recovered.perma || {}).length > 0 || !!recovered.save);
      if (hasProg) { meta = recovered; bootRecoverMsg = '저장본을 백업에서 복구했습니다.'; }
    }
  } catch (e) {
    // 손상 원본 보관 (단일 _corrupt_latest 키로 용량 누적 차단 · Duet M-1) 후 직전 정상 백업(_bak)으로 자동 복구 시도
    try { if (raw && !isDemoNoSave()) localStorage.setItem(`${META_KEY}_corrupt_latest`, raw); } catch {}
    try {
      const bak = localStorage.getItem(META_BAK_KEY);
      const recovered = parseMeta(bak);
      if (recovered) { meta = recovered; bootRecoverMsg = '손상된 저장본을 직전 백업으로 복구했습니다.'; }
      else bootRecoverMsg = '저장본이 손상되어 원본을 보관하고 새 기록으로 시작합니다.';
    } catch { bootRecoverMsg = '저장본이 손상되어 새 기록으로 시작합니다.'; }
  }
}
// 백귀 도감이 16종에서 99명으로 바뀌었다. 옛 종 k 는 새 번호 k+1 이다. 기본값에 faces 를 넣으면 옛 기록이 옮겨지지 않는다
if (!meta.seen.faces) { meta.seen.faces = facesFromKinds(meta.seen.kinds); const o = meta.seenNew?.ghosts; if (o && typeof o === 'object') meta.seenNew.ghosts = Object.fromEntries(Object.keys(o).map((k) => [+k + 1, 1])); }
const _demoCleanMeta = SANDBOX_SESSION ? JSON.stringify(meta) : null;
export function restoreDemoMeta() {
  if (!SANDBOX_SESSION || !_demoCleanMeta) return false;
  try {
    const clean = JSON.parse(_demoCleanMeta);
    const keepSettings = { ...(clean.settings || {}), ...(meta.settings || {}) };
    for (const k of Object.keys(meta)) { if (!(k in clean)) delete meta[k]; }
    Object.assign(meta, clean);
    meta.settings = keepSettings;
    if (DEMO_SESSION) meta.tutorialDone = true;
    window.__DEMO_NO_SAVE__ = true;
    return true;
  } catch { return false; }
}
const savers = []; /** 저장할 때마다 부른다 (업적 판정이 쓴다) */
export const onSaved = (fn) => { savers.push(fn); };
let saveWarned = false;
export const saveMeta = () => {
  if (window.__HOLD__ || isDemoNoSave()) return true;
  keepWins(meta, game);
  let ok = false;
  try {
    const payload = JSON.stringify(meta);
    const wrote = writeMeta(META_KEY, payload);
    if (wrote === false) throw new Error('storage write failed');
    // 빈 초기 기록으로 건강한 직전 백업(_bak)을 덮어쓰지 않도록 보호
    const hasProgress = (meta.stats?.runs | 0) > 0 || (meta.merit | 0) > 0 || (meta.vault | 0) > 0 || Object.keys(meta.perma || {}).length > 0 || !!meta.save;
    try {
      if (hasProgress || !localStorage.getItem(META_BAK_KEY)) localStorage.setItem(META_BAK_KEY, payload);
    } catch {}
    ok = true;
  } catch (e) {
    if (!saveWarned) {
      saveWarned = true;
      setTimeout(() => toast('저장 공간이 부족해 기록이 저장되지 않을 수 있습니다.', 4000), 0);
    }
  }
  for (const f of savers) f();
  return ok;
};
export const saveRun = () => { if (isDemoNoSave()) return; meta.save = game && !game.over ? game.serialize() : null; saveMeta(); };
export function flushBootRecover() {
  if (!bootRecoverMsg) return;
  const msg = bootRecoverMsg;
  bootRecoverMsg = '';
  setTimeout(() => toast(msg, 5000), 250);
}

// ───────────────────────── 시스템 ─────────────────────────
export const vfx = new Vfx($('#fx'));
export const audio = new AudioSys({ muted: params.get('mute') === '1', silent: params.get('silent') === '1' });
export let game = null;
const gameListeners = [];
export const onGameChanged = (fn) => { gameListeners.push(fn); };
export function setGame(g) { game = g; for (const fn of gameListeners) { try { fn(g); } catch {} } return g; }
export let busy = false; export function setBusy(v) { busy = v; }
export let scale = 1;
let speedBoost = 1;
export function setSpeedBoost(v) { speedBoost = v > 0 ? v : 1; vfx.speed = spd(); }
export const spd = () => (QA ? 5 : (+meta.settings.speed || 1) * speedBoost);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms / spd()));
let urlSkinParam = normalizeSkin(params.get('skin'));
export function activeCardSkin() {
  return urlSkinParam || normalizeSkin(meta.settings.cardSkin) || defaultCardSkin();
}
export function setCardSkin(skin) {
  const valid = normalizeSkin(skin);
  if (!valid) return;
  urlSkinParam = null;
  meta.settings.cardSkin = valid;
  applySettings();
  saveMeta();
}
export function cardBackUrl() { return cardBackPath(activeCardSkin()); }
const skinListeners = [];
export const onSkinChanged = (fn) => { skinListeners.push(fn); };
const lowSpecListeners = [];
export const onLowSpecChanged = (fn) => { lowSpecListeners.push(fn); };
const bigTextListeners = [];
export const onBigTextChanged = (fn) => { bigTextListeners.push(fn); };
const LOWSPEC_DISMISS_KEY = 'hwatu100_lowspec_dismiss';
let _lowspecAutoUntil = 0;
/** 프레임 저하 지속 감지 시 비차단 저사양 모드 자동 제안 바 (r259) */
export function suggestLowSpec(fps = 0, { force = false } = {}) {
  if (!force) {
    if (meta.settings.lowSpec || QA || window.__HOLD__ || window.__REPLAYING__) return false;
    if (Date.now() < _lowspecAutoUntil) return false;
    try { if (sessionStorage.getItem(LOWSPEC_DISMISS_KEY) === '1') return false; } catch {}
    const door = $('#door');
    if (door && !door.hidden && door.classList.contains('load')) return false;
  }
  if ($('#lowspec-bar')) return true;
  const bar = el('div', 'lowspec-bar frame',
    `<span class="ls-msg">화면이 버벅이나요? <b>저사양 모드</b>를 켜면 훨씬 부드러워집니다.</span>` +
    `<span class="ls-btns">` +
      `<button type="button" id="btn-lowspec-on" class="btn btn-gold">저사양 모드 켜기</button>` +
      `<button type="button" id="btn-lowspec-no" class="btn btn-iron">괜찮음</button>` +
    `</span>`
  );
  bar.id = 'lowspec-bar';
  bar.dataset.fps = String(Math.round(fps || 0));
  stage.appendChild(bar);
  $('#btn-lowspec-on', bar)?.addEventListener('click', () => {
    meta.settings.lowSpec = true;
    applySettings();
    saveMeta();
    audio.ui?.();
    bar.remove();
    toast('저사양 모드를 켰습니다 (설정에서 언제든 변경 가능)', 2600);
  });
  $('#btn-lowspec-no', bar)?.addEventListener('click', () => {
    try { sessionStorage.setItem(LOWSPEC_DISMISS_KEY, '1'); } catch {}
    audio.ui?.();
    bar.remove();
  });
  // Muse r293/r294 LOW: 일반 플레이에서 수동 닫기 없이 화면을 옮겨 다녀도 12초 뒤 자동 퇴장 (세션 영구 억제는 수동 '괜찮음' 클릭 시만 기록, 자동 퇴장은 90초 뒤 프레임 저하 시 재제안 허용)
  if (!force) {
    setTimeout(() => {
      if (!bar.isConnected) return;
      _lowspecAutoUntil = Date.now() + 90000;
      bar.remove();
    }, 12000);
  }
  return true;
}
vfx.onLowFps = (fps) => suggestLowSpec(fps);
if (QA) window.__QA_SUGGEST_LOWSPEC__ = (fps = 18) => suggestLowSpec(fps, { force: true });
let _lastSkin = null, _lastLow = null, _lastBig = null;
/** 설정값을 실제 장치에 반영한다. 설정 화면이 값을 바꾼 뒤 부른다 */
export function applySettings() {
  const s = meta.settings;
  const skin = activeCardSkin();
  setArtSkin(skin);
  stage.dataset.cardSkin = skin;
  const backPath = cardBackPath(skin);
  const backHref = new URL(backPath, document.baseURI).href;
  document.documentElement.style.setProperty('--card-back', `url("${backHref}")`);
  vfx.setPiBack?.(backPath);
  const low = !!s.lowSpec;
  const big = !!s.bigText;
  document.documentElement.classList.toggle('low-spec', low);
  vfx.setLowSpec?.(low, isMobile, isIOS);
  if (low) { vfx.setEmbers?.(0); $('#lowspec-bar')?.remove(); }
  audio.setVolumes(s.bgm / 100, s.sfx / 100); vfx.speed = spd(); vfx.reduced = !!_rmMQ?.matches; vfx.calm = !s.flash || low || vfx.reduced; stage.classList.toggle('no-flash', !s.flash || vfx.reduced); stage.classList.toggle('big-text', big); document.documentElement.classList.toggle('big-text', big);
  const spBtn = $('#btn-battle-speed');
  if (spBtn) {
    const v = +s.speed || 1;
    const lbl = v >= 2.2 ? '2.4×' : v >= 1.4 ? '1.6×' : '1×';
    spBtn.textContent = lbl;
    spBtn.setAttribute('aria-label', `연출 속도 ${lbl}`);
    spBtn.classList.toggle('fast', v > 1.1);
  }
  if (low !== _lastLow) { _lastLow = low; for (const fn of lowSpecListeners) fn(low); }
  if (big !== _lastBig) { _lastBig = big; for (const fn of bigTextListeners) fn(big); }
  if (skin !== _lastSkin) { _lastSkin = skin; for (const fn of skinListeners) fn(skin); }
}
applySettings();
_rmMQ?.addEventListener?.('change', () => applySettings());

// Cycle 62 WCAG 2.1 AA: 전 <dialog> 닫힘 시 데스크톱·키보드 트리거 포커스 자동 복구 (모바일 터치 무간섭)
if (typeof HTMLDialogElement !== 'undefined' && HTMLDialogElement.prototype?.showModal && !HTMLDialogElement.prototype.__hwatuFocusPatched) {
  const _origShowModal = HTMLDialogElement.prototype.showModal;
  const _dlgReturnFocus = new WeakMap();
  HTMLDialogElement.prototype.showModal = function hwatuShowModal(...args) {
    if (!this.open) {
      const ae = document.activeElement;
      if (ae && ae !== document.body && ae !== document.documentElement && typeof ae.focus === 'function' && !this.contains(ae)) {
        _dlgReturnFocus.set(this, ae);
      }
      if (!this.__hwatuFocusCloseBound) {
        this.__hwatuFocusCloseBound = true;
        this.addEventListener('close', () => {
          const opener = _dlgReturnFocus.get(this);
          _dlgReturnFocus.delete(this);
          const topOpen = [...document.querySelectorAll('dialog[open]')].pop();
          if (!isMobile && opener && opener.isConnected && !opener.hidden && opener.offsetParent !== null && (!topOpen || topOpen.contains(opener))) {
            try { opener.focus({ preventScroll: true }); } catch {}
          }
        });
      }
    }
    return _origShowModal.apply(this, args);
  };
  HTMLDialogElement.prototype.__hwatuFocusPatched = true;
}

let _stageRect = null;
export function resetStageScroll() {
  const wrap = $('#stage-wrap');
  if (wrap && (wrap.scrollTop || wrap.scrollLeft)) { wrap.scrollTop = 0; wrap.scrollLeft = 0; }
  const st = $('#stage');
  if (st && (st.scrollTop || st.scrollLeft)) { st.scrollTop = 0; st.scrollLeft = 0; }
  if (document.documentElement.scrollTop || document.documentElement.scrollLeft) {
    document.documentElement.scrollTop = 0; document.documentElement.scrollLeft = 0;
  }
  if (document.body && (document.body.scrollTop || document.body.scrollLeft)) {
    document.body.scrollTop = 0; document.body.scrollLeft = 0;
  }
  _stageRect = null;
}
$('#stage-wrap')?.addEventListener('scroll', () => {
  const wrap = $('#stage-wrap');
  if (wrap && (wrap.scrollTop || wrap.scrollLeft)) { wrap.scrollTop = 0; wrap.scrollLeft = 0; }
  _stageRect = null;
}, { passive: true });
/** 안전한 모바일 진동 햅틱 (iOS Safari 등 미지원 기기 무오류 가드 · 우선순위 선점 & 48ms 쿨다운) */
let _hapticEnd = 0, _hapticPrio = -1;
export function haptic(pattern, prio = 0) {
  try {
    if (QA || window.__REPLAYING__ || document.hidden || meta.settings?.rumble === false) return;
    if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
    const now = performance.now();
    if (now < _hapticEnd && prio <= _hapticPrio) return;
    const dur = Array.isArray(pattern) ? pattern.reduce((a, b) => a + (+b || 0), 0) : (+pattern || 0);
    _hapticEnd = now + Math.max(48, dur);
    _hapticPrio = prio;
    navigator.vibrate(pattern);
  } catch {}
}

export function fit() {
  // 가상 키보드가 올라온 동안(input/textarea 포커스) 뷰포트 높이 급감으로 스테이지가 극소 축소되지 않게 잠근다
  const ae = document.activeElement;
  if (isMobile && ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
  resetStageScroll();
  const vv = window.visualViewport;
  const vw = vv ? vv.width : window.innerWidth;
  const vh = vv ? vv.height : window.innerHeight;
  const cs = getComputedStyle(document.documentElement);
  const sat = parseFloat(cs.getPropertyValue('--sat')) || 0;
  const sab = parseFloat(cs.getPropertyValue('--sab')) || 0;
  const sal = parseFloat(cs.getPropertyValue('--sal')) || 0;
  const sar = parseFloat(cs.getPropertyValue('--sar')) || 0;
  const safeW = Math.max(240, vw - sal - sar);
  const safeH = Math.max(180, vh - sat - sab);
  scale = Math.min(safeW / 1280, safeH / 720);
  const offX = (sal - sar) * 0.5;
  const offY = (sat - sab) * 0.5;
  stage.style.transform = `translate(calc(-50% + ${offX}px), calc(-50% + ${offY}px)) scale(${scale})`;
  document.documentElement.style.setProperty('--dlg-scale', String(scale));
  document.documentElement.classList.toggle('portrait-warn', isMobile && vh > vw);
  _stageRect = null;
}
window.addEventListener('resize', fit);
window.visualViewport?.addEventListener('resize', fit);
window.visualViewport?.addEventListener('scroll', () => { _stageRect = null; }, { passive: true });
stage.addEventListener('animationend', () => {
  if (stage.classList.contains('shake') || stage.classList.contains('shake-hard')) {
    stage.classList.remove('shake', 'shake-hard');
    _stageRect = null;
  }
});
const onOrient = () => { fit(); setTimeout(fit, 80); setTimeout(fit, 280); };
window.addEventListener('orientationchange', onOrient);
try { screen.orientation?.addEventListener?.('change', onOrient); } catch {}
fit();
$('#btn-rot-full')?.addEventListener('click', async () => {
  audio.unlock();
  let locked = false;
  try { await document.documentElement.requestFullscreen?.(); } catch {}
  try { if (typeof screen.orientation?.lock === 'function') { await screen.orientation.lock('landscape'); locked = true; } } catch {}
  if (!locked) {
    const p = $('#rotate-gate p');
    if (p) p.textContent = isIOS
      ? '아이폰은 제어센터에서 화면 회전 잠금을 풀고 폰을 옆으로 돌려 주세요. 또는 아래 "세로로 계속 보기"로 바로 시작할 수 있습니다.'
      : '기기를 옆으로 돌리거나, 아래 "세로로 계속 보기"를 눌러 바로 시작해 주세요.';
  }
  setTimeout(fit, 180);
});
$('#btn-rot-skip')?.addEventListener('click', () => {
  audio.unlock();
  document.documentElement.classList.add('portrait-bypass');
  fit();
});
let _iosAudioTaps = 0, _iosAudioWarned = false, _iosWarnT = 0;
const onUserUnlock = () => {
  audio.unlock();
  if (!isIOS || _iosAudioWarned || QA || audio.muted || audio.silent || document.hidden || audio.asleep) return;
  if (audio.ctx?.state === 'running') { _iosAudioWarned = true; clearTimeout(_iosWarnT); return; }
  if (((meta.settings?.bgm | 0) > 0 || (meta.settings?.sfx | 0) > 0) && ++_iosAudioTaps >= 3) {
    clearTimeout(_iosWarnT);
    _iosWarnT = setTimeout(() => {
      if (!_iosAudioWarned && !document.hidden && !audio.asleep && audio.ctx && audio.ctx.state !== 'running') {
        _iosAudioWarned = true;
        toast('소리가 안 들리면 아이폰 무음(매너모드) 스위치를 확인해 주세요', 3600);
      }
    }, 280);
  }
};
window.addEventListener('pointerdown', onUserUnlock, { once: false, capture: true });
window.addEventListener('touchstart', () => audio.unlock(), { passive: true, capture: true });
window.addEventListener('touchend', () => audio.unlock(), { passive: true, capture: true });
window.addEventListener('click', () => audio.unlock(), { passive: true, capture: true });
// Grok R20 TOP 2: 잠금화면·앱전환 시 부유 툴팁·드래그·오라클 즉시 정리 + 복귀 1.2s 정합성 가드
const cleanupTransientUi = () => {
  const op = $('#oracle-pop'); if (op && !op.hidden) { op.hidden = true; op.classList.remove('out'); }
  $('#shop-tip')?.remove();
  for (const id of ['tali-tip', 'card-tip', 'term-tip']) {
    const n = document.getElementById(id);
    if (n && !n.hidden) n.hidden = true;
  }
  window.dispatchEvent(new CustomEvent('hwatu:lifecycle-hide'));
};
let _hiddenAt = 0;
const markAppResume = () => {
  window.__hwatuResumeAt = performance.now();
  resetStageScroll();
  if (audio.unlocked) audio.wake();
};
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    _hiddenAt = performance.now();
    cleanupTransientUi();
  } else {
    const hiddenMs = _hiddenAt ? Math.max(0, performance.now() - _hiddenAt) : 0;
    _hiddenAt = 0;
    markAppResume();
    if (hiddenMs >= 3000) window.dispatchEvent(new CustomEvent('hwatu:app-resume', { detail: { hiddenMs } }));
  }
});
window.addEventListener('blur', cleanupTransientUi);
window.addEventListener('pageshow', markAppResume);
window.addEventListener('focus', () => { if (!document.hidden) markAppResume(); });
try {
  navigator.mediaDevices?.addEventListener?.('devicechange', () => {
    if (!document.hidden && audio.unlocked) audio.wake();
  });
} catch {}
// Grok R25 TOP 3: 회전/리사이즈 디바운스(120ms · 저사양 180ms) 1회 레이아웃 재스냅 + 오프라인 복구 동기화
let _layoutSnapT = 0;
const scheduleLayoutSnap = () => {
  clearTimeout(_layoutSnapT);
  const delay = meta.settings.lowSpec || isReducedMotion() ? 180 : 120;
  _layoutSnapT = setTimeout(() => {
    _layoutSnapT = 0;
    resetStageScroll();
    window.dispatchEvent(new CustomEvent('hwatu:layout-snap'));
  }, delay);
};
window.addEventListener('orientationchange', scheduleLayoutSnap);
window.addEventListener('resize', scheduleLayoutSnap);
window.addEventListener('online', () => {
  resetStageScroll();
  if (!document.hidden && audio.unlocked) audio.wake();
  if (!QA && !document.hidden) toast('연결이 복구되었습니다', 1800);
});
/** Grok R20 TOP 3: 긴 스크롤 다이얼로그(도감·놀이법·승부첩) 끝단 황동 인장 1회 피드백 + 닫기 ✕ 안내 */
export function wireScrollEnd(dlg, root) {
  if (!dlg || !root || dlg._scrollEndWired) return;
  dlg._scrollEndWired = true;
  let seal = null, hideT = 0, pingT = 0;
  const armed = new WeakMap();
  const clearSeal = () => {
    clearTimeout(hideT); hideT = 0;
    clearTimeout(pingT); pingT = 0;
    if (seal) { seal.classList.remove('on', 'pop'); seal.hidden = true; }
    dlg.querySelector('header .x')?.classList.remove('x-end-ping');
  };
  root.addEventListener('scroll', (ev) => {
    const sc = ev.target;
    if (!sc || sc.nodeType !== 1 || !dlg.open) return;
    if (sc.scrollHeight <= sc.clientHeight + 24) return;
    const dist = sc.scrollHeight - (sc.scrollTop + sc.clientHeight);
    if (dist > 44) { armed.set(sc, true); return; }
    if (dist <= 6 && armed.get(sc) !== false) {
      armed.set(sc, false);
      const quiet = !!(meta.settings.lowSpec || isReducedMotion());
      if (!seal) {
        seal = el('div', 'scroll-end-seal', '끝까지 살폈습니다');
        seal.setAttribute('aria-live', 'polite');
        seal.hidden = true;
        dlg.appendChild(seal);
      }
      seal.hidden = false;
      seal.classList.add('on');
      if (!quiet) {
        seal.classList.remove('pop');
        void seal.offsetWidth;
        seal.classList.add('pop');
        haptic(6, 0);
        const xBtn = dlg.querySelector('header .x');
        if (xBtn) {
          xBtn.classList.remove('x-end-ping');
          void xBtn.offsetWidth;
          xBtn.classList.add('x-end-ping');
          clearTimeout(pingT);
          pingT = setTimeout(() => xBtn.classList.remove('x-end-ping'), 260);
        }
      }
      clearTimeout(hideT);
      hideT = setTimeout(() => { if (seal) { seal.classList.remove('on', 'pop'); seal.hidden = true; } }, 1500);
    }
  }, { capture: true, passive: true });
  dlg.addEventListener('close', clearSeal);
}
window.addEventListener('keydown', () => audio.unlock(), { capture: true });
whenReady(() => {
  const spBtn = $('#btn-battle-speed');
  if (spBtn) {
    const SPEEDS = [1, 1.6, 2.4];
    const syncSp = () => {
      const v = +meta.settings.speed || 1;
      const lbl = v >= 2.2 ? '2.4×' : v >= 1.4 ? '1.6×' : '1×';
      spBtn.textContent = lbl;
      spBtn.setAttribute('aria-label', `연출 속도 ${lbl}`);
      spBtn.classList.toggle('fast', v > 1.1);
    };
    syncSp();
    spBtn.addEventListener('click', () => {
      const cur = +meta.settings.speed || 1;
      const idx = SPEEDS.findIndex((x) => Math.abs(x - cur) < 0.15);
      meta.settings.speed = SPEEDS[(idx + 1) % SPEEDS.length];
      applySettings(); saveMeta(); audio.ui?.(); haptic(8);
      spBtn.blur();
    });
  }
});
// SUSU §3-2 + Grok R20 TOP 2: iOS 통화/앱 전환 뒤 WebAudio 멈춤 시 1탭 황동 인장 복구 칩
audio.onAudioStuck = (stuck) => {
  if (QA || audio.muted || audio.silent || !isMobile) return;
  let chip = $('#btn-audio-wake');
  if (!stuck) { chip?.remove(); return; }
  if ((meta.settings?.bgm | 0) === 0 && (meta.settings?.sfx | 0) === 0) return;
  if (!chip) {
    const quiet = !!(meta.settings.lowSpec || isReducedMotion());
    chip = el('button', 'btn btn-red' + (quiet ? '' : ' wake-in'), '탭해 소리 켜기');
    chip.id = 'btn-audio-wake';
    chip.type = 'button';
    chip.setAttribute('aria-label', '탭해 소리 켜기');
    chip.addEventListener('click', () => {
      const t0 = audio.ctx?.currentTime ?? -1, tapAt = performance.now();
      chip.disabled = true;
      chip.textContent = '복구 중…';
      audio.unlock();
      setTimeout(() => {
        if (!chip.isConnected) return;
        const alive = audio.ctx?.state === 'running' && (audio.ctx.currentTime > t0 || (audio._rebuiltAt || 0) >= tapAt - 500);
        if (alive) chip.remove();
        else { chip.disabled = false; chip.textContent = '탭해 소리 켜기'; }
      }, 750);
    });
    stage.appendChild(chip);
  }
};
const CH_DISMISS_KEY = 'hwatu100_ch_dismissed';
/** Wave 6d/6e (Duet L-6, W6e L-3 / KEI L-4): 확인한 공정 도전장 링크 키 목록(최근 10건, g|st|p 포함)을 sessionStorage에 단일 진실원천으로 보관 */
export function challengeDismissKey(sp) {
  if (!sp) return '';
  const raw = sp.get('cb') || sp.get('challenge') || '';
  if (!raw) return '';
  return `${raw}|${sp.get('goal') || ''}|${sp.get('v') || ''}|${sp.get('tb') || ''}|${sp.get('g') || ''}|${sp.get('st') || ''}|${sp.get('p') || ''}`;
}
function readDismissedChallenges() {
  try {
    const raw = sessionStorage.getItem(CH_DISMISS_KEY);
    if (!raw) return [];
    if (raw.startsWith('[')) {
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === 'string' && x) : [];
    }
    return [raw];
  } catch { return []; }
}
export function markChallengeDismissed(key) {
  if (!key) return;
  try {
    const list = [key, ...readDismissedChallenges().filter((k) => k !== key)].slice(0, 10);
    sessionStorage.setItem(CH_DISMISS_KEY, JSON.stringify(list));
  } catch {}
}
export function isChallengeDismissed(key) {
  if (!key) return false;
  return readDismissedChallenges().includes(key);
}

// 모바일 뒤로가기 버튼 오조작 이탈 방지: 열린 창 닫기 또는 이탈 전 1회 확인 (Chrome Android 사용자 제스처 후 pushState 보강)
if (isMobile && typeof history?.pushState === 'function') {
  let backArmed = -1e9, guardPushed = false;
  const armBackGuard = () => {
    if (guardPushed && history.state?.hwatuGuard === 1) return;
    guardPushed = true;
    try {
      if (history.state?.hwatuRoot !== 1 && history.state?.hwatuGuard !== 1) history.replaceState({ hwatuRoot: 1 }, '');
      if (history.state?.hwatuGuard !== 1) history.pushState({ hwatuGuard: 1 }, '');
    } catch {}
  };
  const cleanDismissedChallengeUrl = () => {
    try {
      const cur = new URL(location.href);
      const key = challengeDismissKey(cur.searchParams);
      if (!key || !isChallengeDismissed(key)) return;
      for (const k of ['challenge', 'cb', 'goal', 'g', 'st', 'p', 'v', 'tb']) {
        cur.searchParams.delete(k);
        params.delete(k);
      }
      history.replaceState(history.state, '', cur.pathname + (cur.searchParams.toString() ? '?' + cur.searchParams.toString() : ''));
    } catch {}
  };
  armBackGuard();
  window.addEventListener('pointerdown', armBackGuard, { once: true, capture: true });
  window.addEventListener('popstate', () => {
    cleanDismissedChallengeUrl();
    const openDlg = $$('dialog[open]').pop();
    if (openDlg) {
      if (openDlg.id === 'dlg-codex') {
        const bhClose = $('.bh-practice .bt-close', openDlg);
        if (bhClose) { bhClose.click(); try { history.pushState({ hwatuGuard: 1 }, ''); } catch {} return; }
        const bhBack = $('.bh-all', openDlg);
        if (bhBack) { bhBack.click(); try { history.pushState({ hwatuGuard: 1 }, ''); } catch {} return; }
      }
      openDlg.close();
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
      return;
    }
    const gd = $('#guardian');
    if (gd && !gd.hidden) {
      $('#gd-back')?.click();
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
      return;
    }
    const fuseEl = $('#fuse');
    if (fuseEl && !fuseEl.hidden) {
      const fb = $('#fuse-foot .btn:last-child');
      if (fb) fb.click(); else fuseEl.click();
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
      return;
    }
    const jarEl = $('#jar');
    if (jarEl && !jarEl.hidden && jarEl.classList.contains('selling')) {
      $('#jar-foot .btn')?.click();
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
      return;
    }
    const tutEl = $('#tut'), tutOk = $('#btn-tut-ok');
    if (tutEl && !tutEl.hidden && tutOk && !tutOk.hidden && tutOk.offsetParent) {
      tutOk.click();
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
      return;
    }
    const onTitle = !$('#scr-title')?.hidden;
    const now = performance.now();
    if (now - backArmed > 2400) {
      backArmed = now;
      if (!onTitle && game && !game.over) saveRun();
      toast(onTitle ? '한 번 더 뒤로 가면 게임을 나갑니다' : '뒤로 가기를 한 번 더 누르면 나갑니다 (판은 자동 저장됩니다)', 2200);
      try { history.pushState({ hwatuGuard: 1 }, ''); } catch {}
    } else {
      if (!onTitle && game && !game.over) saveRun();
      // 2회째 뒤로가기에서 hwatuRoot까지 한 번에 빠져나가도록 즉시 history.back()
      try { history.back(); } catch {}
    }
  });
}
/** 전체 화면. 윈도우 게임처럼 알트+엔터로도 바뀐다 */
export const isFull = () => !!document.fullscreenElement;
export const toggleFull = () => { const p = isFull() ? document.exitFullscreen?.() : document.documentElement.requestFullscreen?.(); p?.catch?.(() => {}); };
window.addEventListener('keydown', (ev) => { if (ev.altKey && ev.code === 'Enter' && !ev.repeat) { ev.preventDefault(); ev.stopImmediatePropagation(); toggleFull(); } }, { capture: true });

/** 흔들림 중에는 캐시를 오염시키지 않고 실시간 사각형을 읽는다 */
export function stageRect() {
  if (stage.classList.contains('shake') || stage.classList.contains('shake-hard')) return stage.getBoundingClientRect();
  return _stageRect || (_stageRect = stage.getBoundingClientRect());
}
/** 스테이지 좌표계 기준 사각형 */
export function lrect(node) {
  const s = stageRect(), r = node.getBoundingClientRect();
  return { x: (r.left - s.left) / scale, y: (r.top - s.top) / scale, w: r.width / scale, h: r.height / scale, cx: (r.left - s.left + r.width / 2) / scale, cy: (r.top - s.top + r.height / 2) / scale };
}
let rumble = null; /** 게임패드 진동을 잇는다 (src/ui/pad.js) */
export const setRumble = (f) => { rumble = f; };
export function shake(hard = false) {
  rumble?.(hard); if (!meta.settings.shake || isReducedMotion()) return;
  _stageRect = null;
  stage.classList.remove('shake', 'shake-hard'); void getComputedStyle(stage).animationName; stage.classList.add(hard ? 'shake-hard' : 'shake');
}
export const flashAt = { r: 0, w: 0 };
export function flash(red = false) { const now = performance.now(); const key = red ? 'r' : 'w'; if (now - flashAt[key] < (red ? 420 : 150) || !meta.settings.flash || isReducedMotion()) return; flashAt[key] = now; const f = $('#flash'); f.className = red ? 'red' : ''; void getComputedStyle(f).animationName; f.classList.add('on'); }
/** 히트스톱: 타격 순간 화면과 입자를 잠깐 얼린다 */
export async function hitstop(ms) { if (window.__HOLD__) return; const s = vfx.speed; vfx.speed = 0; stage.classList.add('hitstop'); await new Promise((r) => setTimeout(r, ms)); vfx.speed = s || spd(); stage.classList.remove('hitstop'); }
export function toast(msg, ms = 1600) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, ms); }
onNotice((msg) => toast(msg, 5000));
export function floatNum(text, x, y, cls = '') { const f = el('div', 'float-num ' + cls, text); f.style.left = x + 'px'; f.style.top = y + 'px'; stage.appendChild(f); setTimeout(() => f.remove(), 950); }
export function show(id) {
  resetStageScroll();
  const cur = $$('.screen').find((s) => !s.hidden);
  if (!QA && !isReducedMotion() && cur && cur.id !== id) { const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); }
  $('#tut').hidden = true;
  const op = $('#oracle-pop'); if (op && !op.hidden) { op.hidden = true; op.classList.remove('out'); }
  for (const s of $$('.screen')) s.hidden = s.id !== id;
  vfx.clear(); $('#toast').hidden = true;
  for (const f of $$('.float-num, .flycard')) f.remove();
}
export function rollNumber(node, from, to, ms = 600, suffix = '') {
  if (isReducedMotion()) { node.textContent = fmt(Math.round(to)) + suffix; return; }
  const t0 = performance.now(); const d = ms / spd();
  const step = (now) => { const k = Math.max(0, Math.min(1, (now - t0) / d)); const e = 1 - Math.pow(1 - k, 3); node.textContent = fmt(Math.round(from + (to - from) * e)) + suffix; if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
/** 선로딩에서 못 찾은 그림. app.js 의 preload 가 채운다 */
export const missing = new Set();
/** 아직 없는 그림이면 대신 그림을 돌려준다 */
export const art = (p, fallback = 'assets/icons/i12.png') => displayPath(missing.has(p) ? fallback : p);
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
