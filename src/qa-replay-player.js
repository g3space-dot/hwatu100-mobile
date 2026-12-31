// 원클릭 인게임 비주얼 리플레이 플레이어 (r260/r261)
// URL ?replay=<runId>&rkey=<adminKey> 로 진입하면 내 저장본을 건드리지 않고 테스터의 플레이를 그대로 재현한다.
import { $, $$, el, game, setGame, meta, setSpeedBoost, applySettings, toast, show, QA, SANDBOX_SESSION, restoreDemoMeta } from './core.js?v=r332';
import { Game } from './engine.js?v=r332';
import { resetFloor, buildGhostGrid, renderBattle } from './battle/view.js?v=r332';
import { run, snap, afterTurn, nextRound, bgmBattle, bgmLayer } from './battle/events.js?v=r332';
import { hideOverlays, openChoice, openGoStop, hurryUp } from './battle/overlays.js?v=r332';
import { syncYeomraP2 } from './battle/yeomraDuel.js?v=r332';
import { syncTrueYeomra } from './battle/trueYeomra.js?v=r332';
import { openShop, renderShop } from './ui/shop.js?v=r332';
import { closeGrow } from './ui/jar.js?v=r332';
import { openResult } from './ui/result.js?v=r332';
import { openTitle } from './ui/title.js?v=r332';
import { setTutStep } from './ui/tutorial.js?v=r332';

function fmtDur(ms) {
  const s = Math.max(0, Number(ms) || 0) / 1000;
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

const rawWait = (ms) => new Promise((r) => setTimeout(r, ms));

let activeCtrl = null;
let replayMetaSnapshot = null;

function restoreReplayMeta() {
  if (!replayMetaSnapshot) return;
  try {
    const clean = JSON.parse(replayMetaSnapshot);
    const keepSettings = { ...(clean.settings || {}), ...(meta.settings || {}) };
    for (const k of Object.keys(meta)) { if (!(k in clean)) delete meta[k]; }
    Object.assign(meta, clean);
    meta.settings = keepSettings;
  } catch {}
  replayMetaSnapshot = null;
}

function mountHud(replay, onCtrl) {
  $('#replay-hud')?.remove();
  const hud = el('div', 'replay-hud', `
    <div class="rp-left">
      <span class="rp-badge">리플레이</span>
      <span class="rp-info" id="rp-info"></span>
      <span class="rp-clock" id="rp-clock">00:00.0</span>
      <span class="rp-step" id="rp-step">0 / ${(replay.actions || []).length}</span>
      <span class="rp-act" id="rp-act">준비 중...</span>
    </div>
    <div class="rp-ctrls">
      <button type="button" id="rp-toggle">⏸ 일시정지</button>
      <button type="button" id="rp-next" title="일시정지 상태에서 한 수 진행">⏭ 한 수</button>
      <button type="button" data-sp="1" class="rp-sp">1×</button>
      <button type="button" data-sp="2" class="rp-sp on">2×</button>
      <button type="button" data-sp="4" class="rp-sp">4×</button>
      <button type="button" data-sp="0" class="rp-sp" title="실제 테스터의 고민 시간까지 1:1 재현">실시간</button>
      <button type="button" id="rp-restart">↺ 처음</button>
      <button type="button" id="rp-exit">✕ 종료</button>
    </div>
  `);
  hud.id = 'replay-hud';
  // XSS 차단: 자유 입력 시드 등은 반드시 textContent로 주입
  $('#rp-info', hud).textContent = `${replay.platform || ''} · 시드 ${replay.seed || ''}`;
  document.body.appendChild(hud);
  $('#rp-toggle', hud).addEventListener('click', () => onCtrl('toggle'));
  $('#rp-next', hud).addEventListener('click', () => onCtrl('step'));
  $('#rp-restart', hud).addEventListener('click', () => onCtrl('restart'));
  $('#rp-exit', hud).addEventListener('click', () => onCtrl('exit'));
  for (const b of $$('.rp-sp', hud)) {
    b.addEventListener('click', () => onCtrl('speed', Number(b.dataset.sp)));
  }
  return hud;
}

function updateHud({ idx, total, t, label, paused, speed }) {
  const hud = $('#replay-hud');
  if (!hud) return;
  if (t != null) $('#rp-clock', hud).textContent = fmtDur(t);
  if (idx != null) $('#rp-step', hud).textContent = `${idx} / ${total}`;
  if (label != null) $('#rp-act', hud).textContent = label;
  if (paused != null) $('#rp-toggle', hud).textContent = paused ? '▶ 재생' : '⏸ 일시정지';
  if (speed != null) {
    for (const b of $$('.rp-sp', hud)) b.classList.toggle('on', Number(b.dataset.sp) === speed);
  }
}

let restartTimer = 0;
async function dismissPanEndIfOpen(speed, ctrl, g) {
  const ov = $('#ov-panend');
  if (!ov || ov.hidden) return;
  await rawWait(speed >= 4 ? 140 : speed >= 2 ? 320 : 650);
  if (ctrl?.abort || game !== g) return;
  hurryUp();
  const ok = $('#btn-panend-ok');
  if (ok && !ov.hidden) {
    ok.click();
    await rawWait(speed >= 4 ? 100 : 220);
  }
}

async function highlightCard(uid, speed, ctrl, g) {
  const node = $(`#hand .card[data-uid="${uid}"]`);
  if (!node) return;
  node.classList.add('replay-pick');
  await rawWait(speed >= 4 ? 80 : speed >= 2 ? 170 : 320);
  node.classList.remove('replay-pick');
  if (ctrl?.abort || game !== g) return;
}

const inShopPhase = () => !!(game && game.shop && (!game.pan || game.pan.phase === 'ended'));

async function executeAction(a, speed, ctrl, g) {
  if (!game || ctrl?.abort || game !== g) return;

  await dismissPanEndIfOpen(speed, ctrl, g);
  if (ctrl?.abort || game !== g) return;
  for (const d of $$('dialog[open]')) {
    if (d.id !== 'beta-fb-dlg') d.close();
  }

  switch (a.a) {
    case 'round_start': {
      closeGrow();
      if (game.pan && game.pan.phase !== 'ended' && game.round === a.r) {
        show('scr-battle'); resetFloor(); buildGhostGrid(); syncYeomraP2(); syncTrueYeomra(); renderBattle();
        return;
      }
      if (!$('#scr-shop').hidden) $('#scr-shop').hidden = true;
      await nextRound();
      return;
    }
    case 'fight': {
      $('#ov-choice').hidden = true;
      const evs = game.chooseFight() || [];
      renderBattle();
      if (evs.length) await run(evs);
      return;
    }
    case 'sell_gwang': {
      $('#ov-choice').hidden = true;
      const evs = game.sellGwang() || [];
      if (evs.length) await run(evs);
      return;
    }
    case 'play': {
      if (game.pan?.phase === 'choice') {
        $('#ov-choice').hidden = true;
        const fe = game.chooseFight() || [];
        if (fe.length) await run(fe);
        if (ctrl?.abort || game !== g) return;
      }
      if ($('#scr-battle').hidden) { show('scr-battle'); resetFloor(); buildGhostGrid(); renderBattle(); }
      await highlightCard(a.uid, speed, ctrl, g);
      if (ctrl?.abort || game !== g) return;
      const opt = {
        ...(a.take != null ? { take: a.take } : {}),
        ...(a.bomb === false ? { bomb: false } : {}),
        ...(a.split != null ? { splitTarget: a.split } : {}),
        ...(a.auto ? { auto: true } : {}),
      };
      snap();
      const evs = game.playCard(a.uid, opt);
      if (evs.length) {
        await run(evs);
        if (ctrl?.abort || game !== g) return;
        afterTurn(evs);
      }
      return;
    }
    case 'go': {
      const b = $('#btn-go');
      if (b && !$('#ov-gostop').hidden) {
        b.classList.add('replay-pick');
        await rawWait(speed >= 4 ? 80 : 200);
        b.classList.remove('replay-pick');
        if (ctrl?.abort || game !== g) return;
      }
      hideOverlays();
      snap();
      const evs = game.go();
      if (evs.length) {
        await run(evs);
        if (ctrl?.abort || game !== g) return;
        afterTurn(evs);
      }
      return;
    }
    case 'stop': {
      const b = $('#btn-stop');
      if (b && !$('#ov-gostop').hidden) {
        b.classList.add('replay-pick');
        await rawWait(speed >= 4 ? 80 : 200);
        b.classList.remove('replay-pick');
        if (ctrl?.abort || game !== g) return;
      }
      hideOverlays();
      snap();
      const evs = game.stop();
      if (evs.length) await run(evs);
      return;
    }
    case 'buy': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.buy(a.idx, a.arg);
      if (!$('#scr-shop').hidden) renderShop();
      toast(`리플레이 · ${a.label || '굿당 구매'}`, 1000);
      return;
    }
    case 'sell_tali': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.sellTalisman(a.uid);
      if (!$('#scr-shop').hidden) renderShop();
      else if (!$('#scr-battle').hidden) renderBattle();
      toast(`리플레이 · ${a.label || '부적 판매'}`, 900);
      return;
    }
    case 'move_tali': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.moveTalisman(a.uid, a.to);
      if (!$('#scr-shop').hidden) renderShop();
      else if (!$('#scr-battle').hidden) renderBattle();
      return;
    }
    case 'reroll': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.reroll();
      if (!$('#scr-shop').hidden) renderShop();
      toast('리플레이 · 굿당 다시 뽑기', 800);
      return;
    }
    case 'pick_jar': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.pickJar(a.k);
      closeGrow();
      if (!$('#scr-shop').hidden) renderShop();
      return;
    }
    case 'skip_jar': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.skipJar();
      closeGrow();
      if (!$('#scr-shop').hidden) renderShop();
      return;
    }
    case 'pin': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.togglePin?.(a.idx);
      if (!$('#scr-shop').hidden) renderShop();
      toast(`리플레이 · ${a.label || '굿당 고정'}`, 900);
      return;
    }
    case 'fuse': {
      if (inShopPhase() && $('#scr-shop').hidden) openShop();
      game.fuse?.(a.id);
      closeGrow();
      if (!$('#scr-shop').hidden) renderShop();
      toast(`리플레이 · ${a.label || '합굿 신물 생성'}`, 1000);
      return;
    }
    case 'giveup': {
      game._gameOver(false, '판을 엎고 나갔다', []);
      hideOverlays();
      openResult();
      return;
    }
  }
}

export async function startReplayData(replay) {
  if (!replay || !replay.initState) {
    toast('리플레이 초기 스냅샷이 없어 재생할 수 없습니다.', 3000);
    openTitle();
    return false;
  }

  if (activeCtrl) { activeCtrl.abort = true; activeCtrl.wake?.(); }
  hideOverlays();
  closeGrow();

  if (!replayMetaSnapshot) {
    try { replayMetaSnapshot = JSON.stringify(meta); } catch {}
  }
  window.__DEMO_NO_SAVE__ = true;
  window.__REPLAYING__ = true;
  $('#beta-fb-btn')?.setAttribute('hidden', '');

  const actions = Array.isArray(replay.actions) ? replay.actions : [];
  const ctrl = {
    abort: false,
    paused: false,
    stepOne: false,
    speed: 2,
    waiter: null,
    sleepTimer: 0,
    wake: null,
  };
  activeCtrl = ctrl;

  const wake = () => {
    if (ctrl.sleepTimer) { clearTimeout(ctrl.sleepTimer); ctrl.sleepTimer = 0; }
    if (ctrl.waiter) { const w = ctrl.waiter; ctrl.waiter = null; w(); }
  };
  ctrl.wake = wake;
  const waitInterruptible = (ms) => new Promise((r) => {
    if (ctrl.abort) { r(); return; }
    ctrl.waiter = r;
    ctrl.sleepTimer = setTimeout(() => { ctrl.sleepTimer = 0; if (ctrl.waiter === r) ctrl.waiter = null; r(); }, ms);
  });
  const cleanupAndExit = (goTitle = true) => {
    ctrl.abort = true;
    wake();
    hideOverlays();
    closeGrow();
    $('#replay-hud')?.remove();
    restoreReplayMeta(); // r321: 리플레이 중 오염된 인메모리 meta(도감/업적/통계)도 원복 후 저장 잠금 해제
    restoreDemoMeta(); // r322 Dots P0: URL ?replay= 세션의 원본 메타 스냅샷도 이중 보강 복원
    setGame(null); // C1: 반드시 플래그 해제 전에 테스터 Game을 제거해 로컬 프로필/저장 오염 차단
    window.__REPLAYING__ = false;
    window.__DEMO_NO_SAVE__ = SANDBOX_SESSION;
    setSpeedBoost(1);
    applySettings();
    $('#beta-fb-btn')?.removeAttribute('hidden');
    if (goTitle) openTitle();
  };
  const waitIfPaused = async () => {
    let stepped = false;
    while (ctrl.paused && !ctrl.stepOne && !ctrl.abort) {
      await new Promise((r) => { ctrl.waiter = r; });
    }
    if (ctrl.stepOne) { ctrl.stepOne = false; stepped = true; }
    return stepped;
  };

  mountHud(replay, (cmd, val) => {
    if (cmd === 'toggle') {
      ctrl.paused = !ctrl.paused;
      updateHud({ paused: ctrl.paused });
      wake();
    } else if (cmd === 'step') {
      ctrl.paused = true;
      ctrl.stepOne = true;
      updateHud({ paused: true });
      wake();
    } else if (cmd === 'speed') {
      ctrl.speed = val;
      setSpeedBoost(val === 0 ? 1 : val);
      applySettings();
      updateHud({ speed: val });
      wake();
    } else if (cmd === 'restart') {
      clearTimeout(restartTimer);
      ctrl.abort = true;
      wake();
      hideOverlays();
      closeGrow();
      setGame(null);
      restartTimer = setTimeout(() => { restartTimer = 0; startReplayData(replay); }, 60);
    } else if (cmd === 'exit') {
      clearTimeout(restartTimer); restartTimer = 0;
      cleanupAndExit(true);
    }
  });

  const g = Game.load(replay.initState);
  if (!g) {
    toast('리플레이 상태 복원에 실패했습니다.', 3000);
    cleanupAndExit(true);
    return false;
  }

  setGame(g);
  setTutStep(99);
  setSpeedBoost(ctrl.speed);
  applySettings();

  try {
    if (g.pan && g.pan.phase !== 'ended') {
      show('scr-battle'); resetFloor(); buildGhostGrid(); syncYeomraP2(); syncTrueYeomra(); renderBattle(); bgmBattle(); bgmLayer(g.pan.go);
      if (g.pan.phase === 'choice') openChoice();
      else if (g.pan.phase === 'gostop') openGoStop({ score: g.score(), preview: g.stopPreview(), canStop: g.canStop() });
    } else if (g.shop) {
      openShop();
    }

    let prevT = 0;
    for (let i = 0; i < actions.length; i++) {
      if (ctrl.abort) return false;
      const a = actions[i];
      const stepped = await waitIfPaused();
      if (ctrl.abort) return false;

      const rawGap = Math.max(0, (a.t || 0) - prevT);
      prevT = a.t || prevT;
      const delayMs = stepped
        ? 0
        : ctrl.speed === 0
          ? Math.min(rawGap, 8000)
          : Math.min(rawGap / ctrl.speed, ctrl.speed >= 4 ? 140 : ctrl.speed >= 2 ? 360 : 900);

      updateHud({ idx: i + 1, total: actions.length, t: a.t || 0, label: a.label || a.a, paused: ctrl.paused, speed: ctrl.speed });
      if (delayMs > 30 && i > 0) await waitInterruptible(delayMs);
      if (ctrl.abort) return false;

      await executeAction(a, ctrl.speed, ctrl, g);
    }

    if (!ctrl.abort) {
      updateHud({ idx: actions.length, total: actions.length, t: replay.durationMs || prevT, label: `리플레이 완료 (${actions.length}수)`, paused: true });
      toast(`리플레이 재생 완료 (${actions.length}수 · ${fmtDur(replay.durationMs || prevT)})`, 3500);
    }
    return true;
  } catch (err) {
    if (ctrl.abort || activeCtrl !== ctrl) return false;
    console.error('리플레이 재생 오류', err);
    toast('리플레이 재생 중 오류가 발생해 타이틀로 돌아갑니다.', 2600);
    cleanupAndExit(true);
    return false;
  }
}

export async function startReplayFromUrl({ runId, rkey, endpoint }) {
  if (!replayMetaSnapshot) {
    try { replayMetaSnapshot = JSON.stringify(meta); } catch {}
  }
  window.__DEMO_NO_SAVE__ = true;
  window.__REPLAYING__ = true;
  if (window.__TEST_REPLAY_DATA__) {
    return startReplayData(window.__TEST_REPLAY_DATA__);
  }
  if (QA && runId === 'synth') {
    const g0 = new Game({ seed: 'qa-replay-synth', wins: 1 });
    g0.startRound();
    if (g0.pan.phase === 'choice') g0.chooseFight();
    const initState = JSON.parse(g0.serialize());
    const c0 = g0.pan.hand.find((h) => h.month && !h.bonus && !h.wild);
    return startReplayData({
      runId: 'synth',
      platform: 'QA-Synth',
      seed: 'qa-replay-synth',
      durationMs: 900,
      initState,
      actions: [
        ...(c0 ? [{ t: 150, r: 1, a: 'play', uid: c0.uid, label: '합성 첫 수' }] : []),
        { t: 450, r: 1, a: 'giveup', label: '합성 판 엎기' },
      ],
    });
  }
  toast('리플레이 데이터를 불러오는 중...', 2000);
  try {
    const res = await fetch(`${endpoint}/api/replay/${encodeURIComponent(runId)}?key=${encodeURIComponent(rkey || '')}`);
    const j = await res.json();
    if (!res.ok || !j?.ok || !j?.replay) throw new Error(j?.error || `HTTP ${res.status}`);
    return await startReplayData(j.replay);
  } catch (e) {
    toast(`리플레이 불러오기 실패: ${e?.message || e}`, 3500);
    restoreReplayMeta();
    restoreDemoMeta();
    window.__REPLAYING__ = false;
    window.__DEMO_NO_SAVE__ = SANDBOX_SESSION;
    openTitle();
    return false;
  }
}
