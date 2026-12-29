// 원클릭 인게임 비주얼 리플레이 플레이어 (r260)
// URL ?replay=<runId>&rkey=<adminKey> 로 진입하면 내 저장본을 건드리지 않고 테스터의 플레이를 그대로 재현한다.
import { $, $$, el, stage, game, setGame, setSpeedBoost, applySettings, toast, show } from './core.js';
import { Game } from './engine.js';
import { resetFloor, buildGhostGrid, renderBattle } from './battle/view.js';
import { run, snap, afterTurn, nextRound, bgmBattle, bgmLayer, runYeomraAutoPlay } from './battle/events.js';
import { hideOverlays, openChoice, openGoStop, hurryUp } from './battle/overlays.js';
import { syncYeomraP2 } from './battle/yeomraDuel.js';
import { syncTrueYeomra } from './battle/trueYeomra.js';
import { openShop, renderShop } from './ui/shop.js';
import { openResult } from './ui/result.js';
import { openTitle } from './ui/title.js';
import { setTutStep } from './ui/tutorial.js';

function fmtDur(ms) {
  const s = Math.max(0, Number(ms) || 0) / 1000;
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${(s % 60).toFixed(1).padStart(4, '0')}`;
}

const rawWait = (ms) => new Promise((r) => setTimeout(r, ms));

let activeCtrl = null;

function mountHud(replay, onCtrl) {
  $('#replay-hud')?.remove();
  const hud = el('div', 'replay-hud', `
    <div class="rp-left">
      <span class="rp-badge">🎬 리플레이</span>
      <span class="rp-info">${replay.platform || ''} · 시드 ${replay.seed || ''}</span>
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
  stage.appendChild(hud);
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

async function dismissPanEndIfOpen(speed) {
  const ov = $('#ov-panend');
  if (!ov || ov.hidden) return;
  // 리플레이 도중 판 결과 요약을 잠깐 보여주고 다음 화면으로 자동 진행
  await rawWait(speed >= 4 ? 180 : speed >= 2 ? 420 : 850);
  hurryUp();
  const ok = $('#btn-panend-ok');
  if (ok && !ov.hidden) {
    ok.click();
    await rawWait(speed >= 4 ? 120 : 280);
  }
}

async function highlightCard(uid, speed) {
  const node = $(`#hand .card[data-uid="${uid}"]`);
  if (!node) return;
  node.classList.add('replay-pick');
  await rawWait(speed >= 4 ? 90 : speed >= 2 ? 190 : 360);
  node.classList.remove('replay-pick');
}

async function executeAction(a, speed) {
  if (!game) return;

  // 판 요약 오버레이가 떠 있으면 먼저 넘긴다
  await dismissPanEndIfOpen(speed);
  for (const d of $$('dialog[open]')) {
    if (d.id !== 'beta-fb-dlg') d.close();
  }

  switch (a.a) {
    case 'round_start': {
      // 이미 동일 라운드 전투가 진행 중이면(이어하기 스냅샷 등) 중복 시작하지 않음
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
      }
      if ($('#scr-battle').hidden) { show('scr-battle'); resetFloor(); buildGhostGrid(); renderBattle(); }
      await highlightCard(a.uid, speed);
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
        afterTurn(evs);
      }
      return;
    }
    case 'go': {
      const b = $('#btn-go');
      if (b && !$('#ov-gostop').hidden) {
        b.classList.add('replay-pick');
        await rawWait(speed >= 4 ? 90 : 220);
        b.classList.remove('replay-pick');
      }
      hideOverlays();
      snap();
      const evs = game.go();
      if (evs.length) {
        await run(evs);
        afterTurn(evs);
      }
      return;
    }
    case 'stop': {
      const b = $('#btn-stop');
      if (b && !$('#ov-gostop').hidden) {
        b.classList.add('replay-pick');
        await rawWait(speed >= 4 ? 90 : 220);
        b.classList.remove('replay-pick');
      }
      hideOverlays();
      snap();
      const evs = game.stop();
      if (evs.length) await run(evs);
      return;
    }
    case 'buy': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.buy(a.idx, a.arg);
      if (!$('#scr-shop').hidden) renderShop();
      toast(`🎬 ${a.label || '굿당 구매'}`, 1000);
      return;
    }
    case 'sell_tali': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.sellTalisman(a.uid);
      if (!$('#scr-shop').hidden) renderShop();
      toast(`🎬 ${a.label || '부적 판매'}`, 900);
      return;
    }
    case 'move_tali': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.moveTalisman(a.uid, a.to);
      if (!$('#scr-shop').hidden) renderShop();
      return;
    }
    case 'reroll': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.reroll();
      if (!$('#scr-shop').hidden) renderShop();
      toast('🎬 굿당 다시 뽑기', 800);
      return;
    }
    case 'pick_jar': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.pickJar(a.k);
      if (!$('#scr-shop').hidden) renderShop();
      return;
    }
    case 'skip_jar': {
      if (game.shop && $('#scr-shop').hidden) openShop();
      game.skipJar();
      if (!$('#scr-shop').hidden) renderShop();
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

  // 기존 리플레이가 돌고 있으면 중단
  if (activeCtrl) activeCtrl.abort = true;

  window.__DEMO_NO_SAVE__ = true;
  window.__REPLAYING__ = true;
  $('#beta-fb-btn')?.setAttribute('hidden', '');

  const actions = Array.isArray(replay.actions) ? replay.actions : [];
  const ctrl = {
    abort: false,
    paused: false,
    stepOne: false,
    speed: 2, // 기본 2배속 (실시간=0, 1x/2x/4x 선택 가능)
    waiter: null,
  };
  activeCtrl = ctrl;

  const wake = () => { if (ctrl.waiter) { const w = ctrl.waiter; ctrl.waiter = null; w(); } };
  const waitIfPaused = async () => {
    while (ctrl.paused && !ctrl.stepOne && !ctrl.abort) {
      await new Promise((r) => { ctrl.waiter = r; });
    }
    if (ctrl.stepOne) ctrl.stepOne = false;
  };

  mountHud(replay, (cmd, val) => {
    if (cmd === 'toggle') {
      ctrl.paused = !ctrl.paused;
      updateHud({ paused: ctrl.paused });
      if (!ctrl.paused) wake();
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
    } else if (cmd === 'restart') {
      ctrl.abort = true;
      wake();
      setTimeout(() => startReplayData(replay), 60);
    } else if (cmd === 'exit') {
      ctrl.abort = true;
      wake();
      $('#replay-hud')?.remove();
      window.__REPLAYING__ = false;
      window.__DEMO_NO_SAVE__ = false;
      setSpeedBoost(1);
      applySettings();
      $('#beta-fb-btn')?.removeAttribute('hidden');
      openTitle();
    }
  });

  // 초기 상태 정확 복원
  const g = Game.load(replay.initState);
  if (!g) {
    toast('리플레이 상태 복원에 실패했습니다.', 3000);
    $('#replay-hud')?.remove();
    window.__REPLAYING__ = false;
    window.__DEMO_NO_SAVE__ = false;
    openTitle();
    return false;
  }

  setGame(g);
  setTutStep(99);
  setSpeedBoost(ctrl.speed);
  applySettings();

  // 이어하기에서 시작된 리플레이면 현재 화면 바로 세팅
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
    await waitIfPaused();
    if (ctrl.abort) return false;

    const rawGap = Math.max(0, (a.t || 0) - prevT);
    prevT = a.t || prevT;
    const delayMs = ctrl.speed === 0
      ? Math.min(rawGap, 8000)
      : Math.min(rawGap / ctrl.speed, ctrl.speed >= 4 ? 140 : ctrl.speed >= 2 ? 360 : 900);

    updateHud({ idx: i + 1, total: actions.length, t: a.t || 0, label: a.label || a.a, paused: ctrl.paused, speed: ctrl.speed });
    if (delayMs > 30 && i > 0) await rawWait(delayMs);
    if (ctrl.abort) return false;

    // 1차 염라 2P 자동 폭주 중이면 끝날 때까지 잠깐 대기
    if (game?.yeomraP2?.stage === 'halmae' && game.yeomraP2.auto) {
      await runYeomraAutoPlay();
    }

    await executeAction(a, ctrl.speed);
  }

  if (!ctrl.abort) {
    updateHud({ idx: actions.length, total: actions.length, t: replay.durationMs || prevT, label: `리플레이 완료 (${actions.length}수)`, paused: true });
    toast(`🎬 리플레이 재생 완료 (${actions.length}수 · ${fmtDur(replay.durationMs || prevT)})`, 3500);
  }
  return true;
}

export async function startReplayFromUrl({ runId, rkey, endpoint }) {
  window.__DEMO_NO_SAVE__ = true;
  window.__REPLAYING__ = true;
  if (window.__TEST_REPLAY_DATA__) {
    return startReplayData(window.__TEST_REPLAY_DATA__);
  }
  toast('리플레이 데이터를 불러오는 중...', 2000);
  try {
    const res = await fetch(`${endpoint}/api/replay/${encodeURIComponent(runId)}?key=${encodeURIComponent(rkey || '')}`);
    const j = await res.json();
    if (!res.ok || !j?.ok || !j?.replay) throw new Error(j?.error || `HTTP ${res.status}`);
    return await startReplayData(j.replay);
  } catch (e) {
    toast(`리플레이 불러오기 실패: ${e?.message || e}`, 3500);
    window.__REPLAYING__ = false;
    window.__DEMO_NO_SAVE__ = false;
    openTitle();
    return false;
  }
}
