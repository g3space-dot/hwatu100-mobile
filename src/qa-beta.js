// 베타 전용 실시간 웹 QA 로그 수집기 + 상시 플로팅 피드백 버튼 & 자동 스크린샷 캡처 (r255)
// 정식 출시 시 아래 BETA_QA 를 false 로 바꾸면 플로팅 버튼·피드백 UI가 즉시 완전히 꺼집니다.
import { game, meta, isMobile, activeCardSkin, QA, isDemoNoSave, params, toast } from './core.js?v=r345';
import { Game } from './engine.js?v=r345';
import { attachReplayRecorder, flushReplay, getActiveRunId } from './qa-replay.js?v=r345';

export const BETA_QA = true;
export const RELEASE_TAG = 'r345-beta';
if (typeof window !== 'undefined') window.__HWATU_RELEASE_TAG__ = RELEASE_TAG;
export const QA_ENDPOINT = 'https://hwatu100-qa.rizogames.workers.dev';

const QUEUE_KEY = 'hwatu100_qa_queue_v1';
const AUTHOR_KEY = 'hwatu100_qa_author_v1';
const POS_KEY = 'hwatu100_qa_btnpos_v1';
const SESSION_ID = (() => {
  try {
    let id = sessionStorage.getItem('hwatu100_qa_sid');
    if (!id) {
      id = 's_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
      sessionStorage.setItem('hwatu100_qa_sid', id);
    }
    return id;
  } catch {
    return 's_' + Date.now().toString(36);
  }
})();

const recentErrors = [];
const recentEvents = [];
const dedupeMap = new Map();
let lastScreen = '';
let lastRoundSig = '';
let h2cPromise = null;

function detectPlatform() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iOS';
  if (/Android/i.test(ua)) return 'Android';
  return isMobile ? 'MobileWeb' : 'Desktop';
}

function viewportInfo() {
  const vv = window.visualViewport;
  const w = Math.round(vv ? vv.width : window.innerWidth);
  const h = Math.round(vv ? vv.height : window.innerHeight);
  return `${w}x${h}@${Math.round((window.devicePixelRatio || 1) * 10) / 10}x`;
}

function currentScreen() {
  const openDlg = [...document.querySelectorAll('dialog[open]')].filter((d) => d.id !== 'beta-fb-dlg').pop();
  const scr = [...document.querySelectorAll('.screen')].find((s) => !s.hidden)?.id || 'door';
  return openDlg ? `${scr}/${openDlg.id}` : scr;
}

export function snapshotState() {
  const g = game;
  return {
    release: RELEASE_TAG,
    runId: getActiveRunId(),
    screen: currentScreen(),
    skin: activeCardSkin?.() || 'hwatu',
    round: g?.round ?? null,
    panNo: g ? (g.handNo || g.stats?.pans || g.round || null) : null,
    hunt: !!g?.hunt,
    stake: g?.stake ?? null,
    mode: g?.mode || null,
    loop: g?.loop ?? null,
    phase: g?.pan?.phase || null,
    turn: g?.pan?.turn ?? null,
    go: g?.pan?.go ?? null,
    nyang: g?.nyang ?? null,
    bok: g?.bok ?? null,
    alive: g?.aliveCount ?? null,
    yeomraP2: g?.yeomraP2?.stage || null,
    trueYeomraP2: g?.trueYeomraP2?.stage || null,
    talismans: (g?.talismans || []).map((t) => t.id),
    runs: meta?.stats?.runs ?? 0,
    wins: meta?.stats?.wins ?? 0,
    merit: meta?.merit ?? 0,
    vault: meta?.vault ?? 0,
    standalone: !!window.matchMedia?.('(display-mode: standalone)').matches,
    online: navigator.onLine !== false,
  };
}

function pushRing(arr, item, max) {
  arr.push(item);
  if (arr.length > max) arr.splice(0, arr.length - max);
}

function shouldSendAuto() {
  if (!BETA_QA || params.get('nobeta') === '1' || params.get('replay') || window.__REPLAYING__ || isDemoNoSave()) return false;
  if (QA && params.get('qatest') !== '1') return false;
  return true;
}

function enqueue(path, payload) {
  if (isDemoNoSave()) return;
  try {
    const q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]');
    q.push({ path, payload, ts: Date.now() });
    if (q.length > 10) q.splice(0, q.length - 10);
    localStorage.setItem(QUEUE_KEY, JSON.stringify(q));
  } catch {}
}

async function postJson(path, payload, { queueOnFail = true } = {}) {
  try {
    const res = await fetch(`${QA_ENDPOINT}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: path === '/api/event',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if (queueOnFail && path === '/api/event') enqueue(path, payload);
    return { ok: false, error: String(e?.message || e) };
  }
}

async function flushQueue() {
  if (isDemoNoSave() || !shouldSendAuto() || navigator.onLine === false) return;
  let q;
  try { q = JSON.parse(localStorage.getItem(QUEUE_KEY) || '[]'); } catch { return; }
  if (!Array.isArray(q) || !q.length) return;
  try { localStorage.removeItem(QUEUE_KEY); } catch {}
  const rest = [];
  for (const item of q) {
    const r = await postJson(item.path, item.payload, { queueOnFail: false });
    if (!r.ok) rest.push(item);
  }
  if (rest.length) {
    try { localStorage.setItem(QUEUE_KEY, JSON.stringify(rest.slice(-10))); } catch {}
  }
}

export function logQaEvent(kind, message = '', stack = '') {
  const now = Date.now();
  const sig = `${kind}|${String(message).slice(0, 120)}`;
  const prev = dedupeMap.get(sig) || 0;
  if (now - prev < 12000 && (kind === 'error' || kind === 'rejection' || kind === 'console_error')) return;
  dedupeMap.set(sig, now);

  const entry = {
    ts: new Date(now).toISOString(),
    kind,
    message: String(message || '').slice(0, 1200),
    stack: String(stack || '').slice(0, 3000),
  };
  if (kind === 'error' || kind === 'rejection' || kind === 'console_error') {
    pushRing(recentErrors, entry, 25);
  } else {
    pushRing(recentEvents, entry, 40);
  }
  if (!shouldSendAuto()) return;
  postJson('/api/event', {
    release: RELEASE_TAG,
    sessionId: SESSION_ID,
    kind,
    message: entry.message,
    stack: entry.stack,
    device: navigator.userAgent || '',
    platform: detectPlatform(),
    viewport: viewportInfo(),
    url: location.href,
    state: snapshotState(),
  });
}

function loadHtml2Canvas() {
  if (typeof window.html2canvas === 'function') return Promise.resolve(window.html2canvas);
  if (h2cPromise) return h2cPromise;
  h2cPromise = new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'src/vendor/html2canvas.min.js';
    s.async = true;
    s.onload = () => resolve(typeof window.html2canvas === 'function' ? window.html2canvas : null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
  return h2cPromise;
}

export async function captureScreenshot(btn) {
  if (btn) btn.classList.add('capturing');
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  try {
    const h2c = await loadHtml2Canvas();
    if (!h2c) return '';
    const stageEl = document.getElementById('stage') || document.body;
    const isStage = stageEl.id === 'stage';
    const canvas = await h2c(stageEl, {
      backgroundColor: '#0b0709',
      width: isStage ? 1280 : window.innerWidth,
      height: isStage ? 720 : window.innerHeight,
      scale: isStage ? 0.625 : Math.min(1, 800 / Math.max(window.innerWidth, 1)),
      useCORS: true,
      allowTaint: false,
      logging: false,
      ignoreElements: (el) => el?.id === 'beta-fb-btn' || el?.id === 'beta-fb-dlg',
      onclone: (doc) => {
        const st = doc.getElementById('stage');
        if (st) {
          st.style.position = 'relative';
          st.style.left = '0px';
          st.style.top = '0px';
          st.style.transform = 'none';
          st.style.margin = '0';
          // 열려 있는 게임 다이얼로그(도감·설정·복권 등)도 1280x720 무대 중앙에 정확히 포함
          for (const d of doc.querySelectorAll('dialog[open]')) {
            if (d.id === 'beta-fb-dlg') continue;
            d.style.position = 'absolute';
            d.style.left = '50%';
            d.style.top = '50%';
            d.style.transform = 'translate(-50%, -50%)';
            d.style.zIndex = '9999';
            d.style.display = 'block';
            st.appendChild(d);
          }
        }
      },
    });
    let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
    if (dataUrl.length > 380000) dataUrl = canvas.toDataURL('image/jpeg', 0.58);
    return dataUrl;
  } catch (e) {
    logQaEvent('console_error', 'screenshot_capture_failed: ' + String(e?.message || e));
    return '';
  } finally {
    if (btn) btn.classList.remove('capturing');
  }
}

function promoteTopLayer(btn) {
  if (!btn || typeof btn.showPopover !== 'function') return;
  try {
    if (btn.matches(':popover-open')) btn.hidePopover();
    btn.showPopover();
  } catch {}
}

function installFloatingFeedback() {
  if (!BETA_QA || params.get('nobeta') === '1' || params.get('replay')) return;
  if (document.getElementById('beta-fb-btn')) return;

  const btn = document.createElement('button');
  btn.id = 'beta-fb-btn';
  btn.type = 'button';
  btn.setAttribute('aria-label', '베타 피드백 보내기');
  btn.innerHTML = `<span class="bfb-tag">베타</span><span>피드백 보내기</span>`;
  if ('popover' in HTMLElement.prototype) btn.setAttribute('popover', 'manual');
  document.body.appendChild(btn);
  promoteTopLayer(btn);

  // 저장된 드래그 위치 복원 및 화면 회전/리사이즈 시 재클램프
  const clampBtnPos = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        const bw = btn.offsetWidth || 56, bh = btn.offsetHeight || 40;
        btn.style.right = 'auto';
        btn.style.bottom = 'auto';
        btn.style.left = Math.max(6, Math.min(window.innerWidth - bw - 6, saved.x)) + 'px';
        btn.style.top = Math.max(6, Math.min(window.innerHeight - bh - 6, saved.y)) + 'px';
      }
    } catch {}
  };
  clampBtnPos();
  window.addEventListener('resize', clampBtnPos);
  window.addEventListener('orientationchange', () => setTimeout(clampBtnPos, 150));

  const dlg = document.createElement('dialog');
  dlg.id = 'beta-fb-dlg';
  dlg.setAttribute('aria-labelledby', 'beta-fb-title');
  dlg.innerHTML = `
    <div class="bfb-head">
      <h3 id="beta-fb-title">베타 피드백 보내기 <small id="bfb-sub">현재 화면 스크린샷 자동 첨부</small></h3>
      <button type="button" class="bfb-x" id="bfb-close" aria-label="닫기">✕</button>
    </div>
    <div class="bfb-body">
      <div class="bfb-left">
        <div class="bfb-shot-box" id="bfb-shot-box">스크린샷 찍는 중...</div>
        <div class="bfb-meta" id="bfb-meta"></div>
      </div>
      <div class="bfb-right">
        <div class="bfb-cats" id="bfb-cats">
          <button type="button" data-cat="bug" class="on">버그</button>
          <button type="button" data-cat="ui">화면·터치</button>
          <button type="button" data-cat="audio">소리</button>
          <button type="button" data-cat="balance">의견</button>
        </div>
        <textarea class="bfb-note" id="bfb-note" placeholder="어떤 문제가 있었는지 편하게 적어 주세요. 스크린샷과 게임 상태는 자동으로 함께 전송됩니다."></textarea>
        <div class="bfb-row">
          <input class="bfb-author" id="bfb-author" type="text" maxlength="30" placeholder="닉네임 (선택)">
          <button type="button" class="bfb-send" id="bfb-send">보내기</button>
        </div>
        <div class="bfb-status" id="bfb-status" role="status"></div>
      </div>
    </div>
  `;
  document.body.appendChild(dlg);

  const shotBox = dlg.querySelector('#bfb-shot-box');
  const metaBox = dlg.querySelector('#bfb-meta');
  const noteEl = dlg.querySelector('#bfb-note');
  const authorEl = dlg.querySelector('#bfb-author');
  const sendBtn = dlg.querySelector('#bfb-send');
  const statusEl = dlg.querySelector('#bfb-status');
  const cats = [...dlg.querySelectorAll('#bfb-cats button')];
  let category = 'bug';
  let frozen = null;

  try { authorEl.value = localStorage.getItem(AUTHOR_KEY) || ''; } catch {}

  cats.forEach((b) =>
    b.addEventListener('click', () => {
      category = b.dataset.cat || 'bug';
      cats.forEach((x) => x.classList.toggle('on', x === b));
    })
  );

  dlg.querySelector('#bfb-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('close', () => promoteTopLayer(btn));

  async function openFeedback() {
    if (dlg.open) return;
    flushReplay('feedback');
    const state = snapshotState();
    const errs = recentErrors.slice(-15);
    const evs = recentEvents.slice(-25);
    const shot = await captureScreenshot(btn);
    frozen = { state, errs, evs, shot };

    shotBox.innerHTML = shot ? `<img src="${shot}" alt="자동 캡처 화면">` : '화면 캡처를 건너뛰고 로그만 첨부합니다';
    const plat = detectPlatform();
    const vp = viewportInfo();
    const roundTxt = !state.round ? '타이틀' : (state.hunt && state.round < 6 && state.panNo && state.panNo !== state.round) ? `${state.panNo}판 (${state.round}단계)` : `${state.round}라운드`;
    metaBox.textContent = `${RELEASE_TAG} · ${plat} ${vp} · ${roundTxt} · 스킨 ${state.skin} · 최근 에러 ${errs.length}건 자동 첨부`;
    statusEl.textContent = '';
    statusEl.classList.remove('err');
    sendBtn.disabled = false;
    sendBtn.textContent = '보내기';
    dlg.showModal();
  }

  sendBtn.addEventListener('click', async () => {
    if (!frozen || sendBtn.disabled) return;
    const note = noteEl.value.trim();
    const author = authorEl.value.trim() || '익명 테스터';
    try { if (!isDemoNoSave() && authorEl.value.trim()) localStorage.setItem(AUTHOR_KEY, authorEl.value.trim()); } catch {}
    sendBtn.disabled = true;
    sendBtn.textContent = '전송 중...';
    statusEl.textContent = '';
    statusEl.classList.remove('err');

    const res = await postJson(
      '/api/feedback',
      {
        release: RELEASE_TAG,
        sessionId: SESSION_ID,
        category,
        author,
        note: note || '(메모 없이 스크린샷만 전송)',
        device: navigator.userAgent || '',
        platform: detectPlatform(),
        viewport: viewportInfo(),
        url: location.href,
        state: frozen.state,
        errors: frozen.errs,
        events: frozen.evs,
        screenshot: frozen.shot,
      },
      { queueOnFail: false }
    );

    if (res.ok) {
      noteEl.value = '';
      statusEl.textContent = `전송 완료 (#${res.id})! 소중한 제보 감사합니다.`;
      toast?.('베타 피드백이 전송되었습니다!', 2200);
      setTimeout(() => { if (dlg.open) dlg.close(); }, 900);
    } else {
      sendBtn.disabled = false;
      sendBtn.textContent = '다시 보내기';
      statusEl.classList.add('err');
      statusEl.textContent = '전송에 실패했습니다. 네트워크를 확인하고 다시 눌러 주세요.';
    }
  });

  // 드래그 이동 + 짧은 탭 시 즉시 스크린샷 캡처 후 열기
  let drag = null;
  btn.addEventListener('pointerdown', (ev) => {
    if (ev.button || drag) return;
    const r = btn.getBoundingClientRect();
    drag = { id: ev.pointerId, sx: ev.clientX, sy: ev.clientY, ox: r.left, oy: r.top, moved: false };
    try { btn.setPointerCapture(ev.pointerId); } catch {}
  });
  btn.addEventListener('pointermove', (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    const dx = ev.clientX - drag.sx, dy = ev.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 10) return;
    drag.moved = true;
    const x = Math.max(6, Math.min(window.innerWidth - btn.offsetWidth - 6, drag.ox + dx));
    const y = Math.max(6, Math.min(window.innerHeight - btn.offsetHeight - 6, drag.oy + dy));
    btn.style.right = 'auto';
    btn.style.bottom = 'auto';
    btn.style.left = x + 'px';
    btn.style.top = y + 'px';
  });
  btn.addEventListener('pointerup', (ev) => {
    if (!drag || drag.id !== ev.pointerId) return;
    const wasMoved = drag.moved;
    drag = null;
    if (wasMoved) {
      const r = btn.getBoundingClientRect();
      try { if (!isDemoNoSave()) localStorage.setItem(POS_KEY, JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top) })); } catch {}
      return;
    }
    openFeedback();
  });
  btn.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      openFeedback();
    }
  });
  const cancelBtnDrag = (ev) => { if (drag && (!ev || ev.pointerId == null || drag.id === ev.pointerId)) drag = null; };
  btn.addEventListener('pointercancel', cancelBtnDrag);
  btn.addEventListener('lostpointercapture', cancelBtnDrag);
  window.addEventListener('blur', () => { drag = null; });
  // 키보드 접근성 / 프로그래매틱 click() 지원
  btn.addEventListener('click', (ev) => {
    if (ev.detail === 0) openFeedback();
  });

  // 다른 어떤 <dialog> 가 열리더라도 베타 피드백 버튼을 최상단 Top-Layer 로 재승격 + inert 모달 위에서도 클릭 가로채기
  const dialogsHost = document.getElementById('dialogs');
  if (dialogsHost) {
    new MutationObserver(() => {
      if (!dlg.open) promoteTopLayer(btn);
    }).observe(dialogsHost, { subtree: true, attributes: true, attributeFilter: ['open'] });
  }
  document.addEventListener('pointerdown', (ev) => {
    if (dlg.open || ev.target === btn || btn.contains(ev.target)) return;
    if (!document.querySelector('dialog[open]')) return;
    const r = btn.getBoundingClientRect();
    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      ev.preventDefault();
      ev.stopImmediatePropagation();
      openFeedback();
    }
  }, true);
}

export function initBetaQa() {
  if (!BETA_QA) return;

  // 1) 전역 JS 오류 · 미처리 Promise 거부 · console.error 자동 수집
  window.addEventListener('error', (ev) => {
    const msg = ev?.message || String(ev?.error || 'unknown_error');
    const stack = ev?.error?.stack || `${ev?.filename || ''}:${ev?.lineno || 0}:${ev?.colno || 0}`;
    logQaEvent('error', msg, stack);
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev?.reason;
    const msg = r?.message || String(r || 'unhandled_rejection');
    const stack = r?.stack || '';
    logQaEvent('rejection', msg, stack);
  });
  const origErr = console.error.bind(console);
  console.error = (...args) => {
    origErr(...args);
    try {
      const msg = args.map((a) => (a instanceof Error ? a.message : typeof a === 'object' ? JSON.stringify(a) : String(a))).join(' ');
      const stack = args.find((a) => a instanceof Error)?.stack || '';
      logQaEvent('console_error', msg, stack);
    } catch {}
  };

  // 2) 화면 전환 · 라운드 진행 마일스톤 자동 수집
  const stageEl = document.getElementById('stage');
  if (stageEl) {
    new MutationObserver(() => {
      const cur = currentScreen();
      if (cur !== lastScreen) {
        lastScreen = cur;
        logQaEvent('screen', cur);
      }
      const rSig = game ? `${game.seed}:${game.round}:${game.stake}:${game.over ? (game.over.win ? 'W' : 'L') : 'P'}` : '';
      if (rSig && rSig !== lastRoundSig) {
        lastRoundSig = rSig;
        logQaEvent(game.over ? 'run_end' : 'round', rSig);
      }
    }).observe(stageEl, { subtree: true, attributes: true, attributeFilter: ['hidden', 'open'] });
  }

  window.addEventListener('online', flushQueue);
  flushQueue();
  attachReplayRecorder(Game, {
    endpoint: QA_ENDPOINT,
    release: RELEASE_TAG,
    sessionId: SESSION_ID,
    detectPlatform,
    viewportInfo,
    shouldSend: shouldSendAuto,
  });
  logQaEvent('boot', `${detectPlatform()} ${viewportInfo()}`);
  installFloatingFeedback();
}
