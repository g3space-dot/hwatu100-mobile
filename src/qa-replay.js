// 결정론 초단위 액션 리플레이 레코더 (r260)
// - 런 시작 시 초기 Game.serialize() 스냅샷 1회 + 모든 유저 입력을 ms 타임스탬프로 기록
// - 턴마다 네트워크 전송하지 않고 라운드 전환·종료·20초 주기·이탈(sendBeacon)·피드백 시에만 묶어서 전송 (모바일 렉 0%)
import { game, onGameChanged, isDemoNoSave } from './core.js?v=r322';
import { MONTH_NAMES } from './data/cards.js?v=r322';
import { TALISMAN_BY_ID } from './data/relics.js?v=r322';
import { BONUS_BY_ID } from './data/bonus.js?v=r322';

const TYPE_KO = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
const DECK_OP_KO = { compress: '귀신 덱 압축', inscribe: '쌍피 각인', bless: '달 축복' };

let ctx = null;
let rec = null;
let installed = false;
let flushTimer = 0;

function cardLabel(c) {
  if (!c) return '패';
  if (c.bonus && BONUS_BY_ID[c.id]) return `보너스[${BONUS_BY_ID[c.id].name}]`;
  const m = c.month ? `${c.month}월 ` : '';
  const t = TYPE_KO[c.type] || '';
  const n = c.name ? `(${c.name})` : '';
  return `${m}${t}${n}`.trim() || c.id || '패';
}

function describePlay(card, floorCard, opt) {
  const base = cardLabel(card);
  if (opt?.splitTarget != null) return `${base} → 보자기 분할`;
  if (opt?.bomb === false) return `${base} 단장 냄 (폭탄 보류)`;
  if (floorCard) return `${base} 냄 → 바닥 ${cardLabel(floorCard)}`;
  return `${base} 냄`;
}

function describeBuy(it, arg) {
  if (!it) return '구매';
  if (it.kind === 'talisman' || it.kind === 'relic') {
    const nm = TALISMAN_BY_ID[it.id]?.name || it.id;
    return `부적 구매: ${nm}${arg != null ? ' (교체)' : ''}`;
  }
  if (it.kind === 'compress' || it.kind === 'inscribe' || it.kind === 'bless') {
    const mTxt = arg ? ` (${arg}월 ${MONTH_NAMES[arg] || ''})` : '';
    return `${DECK_OP_KO[it.kind] || it.kind}${mTxt}`;
  }
  if (it.kind === 'jar') return `항아리 구매: ${it.id || ''}`.trim();
  if (it.kind === 'book') return `비급 구매: ${it.id || ''}`.trim();
  if (it.kind === 'special') return `특수패 구매: ${it.id || ''}`.trim();
  return `구매: ${it.kind || ''} ${it.id || ''}`.trim();
}

function nowMs() {
  return rec ? Math.max(0, Math.round(performance.now() - rec.t0)) : 0;
}

function startRecording(g) {
  if (!g || window.__REPLAYING__ || isDemoNoSave()) return;
  if (rec && rec.game === g) return;
  // 이전 런이 아직 미전송 상태면 먼저 플러시
  if (rec && rec.dirty) flushReplay('switch');

  let initState = null;
  try {
    const raw = g.serialize();
    initState = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (initState && typeof initState === 'object') {
      // 리플레이 재현과 무관한 대용량 이력만 제거해 64KB sendBeacon/keepalive 여유 확보
      delete initState.recentHands;
      delete initState.lastPan;
    }
  } catch {}
  const runId = 'r_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  rec = {
    runId,
    game: g,
    t0: performance.now(),
    initState,
    initSent: false,
    actions: [],
    dirty: false,
    outcome: 'playing',
    inFlight: false,
  };
}

function pushAction(entry) {
  if (!rec || rec.game !== game || window.__REPLAYING__ || isDemoNoSave()) return;
  if (rec.actions.length >= 2000) return;
  rec.actions.push({
    t: nowMs(),
    r: game?.round ?? 1,
    ...(game?.pan?.turn != null ? { turn: game.pan.turn } : {}),
    ...entry,
  });
  rec.dirty = true;
}

function buildPayload({ forceInit = false } = {}) {
  if (!rec || !ctx) return null;
  const g = rec.game;
  const sc = g?.pan ? (() => { try { return g.score()?.total || 0; } catch { return 0; } })() : (g?.stats?.bestScore || 0);
  const outcome = g?.over
    ? (g.over.win ? 'win' : (g.over.reason === '판을 엎고 나갔다' ? 'giveup' : 'lose'))
    : rec.outcome;
  rec.outcome = outcome;
  const durationMs = rec.actions.length ? Math.max(nowMs(), rec.actions[rec.actions.length - 1].t || 0) : nowMs();
  return {
    runId: rec.runId,
    release: ctx.release,
    sessionId: ctx.sessionId,
    platform: ctx.detectPlatform(),
    viewport: ctx.viewportInfo(),
    device: navigator.userAgent || '',
    seed: String(g?.seed ?? ''),
    mode: g?.mode || 'normal',
    stake: g?.stake ?? 0,
    guardian: g?.guardian || 'halmi',
    round: g?.round ?? 1,
    outcome,
    score: Math.round(Number(sc) || 0),
    nyang: Math.round(Number(g?.nyang) || 0),
    actionCount: rec.actions.length,
    durationMs,
    ...((forceInit || !rec.initSent) && rec.initState ? { initState: rec.initState } : {}),
    actions: rec.actions,
  };
}

export async function flushReplay(reason = 'auto', { beacon = false } = {}) {
  if (!rec || !ctx || window.__REPLAYING__ || isDemoNoSave()) return false;
  if (!ctx.shouldSend()) return false;
  if (!rec.dirty && rec.initSent && reason !== 'feedback') return true;
  if (!rec.actions.length && reason !== 'feedback' && reason !== 'end') return false;

  const payload = buildPayload({ forceInit: !rec.initSent });
  if (!payload) return false;
  const targetRec = rec;
  const sentCount = targetRec.actions.length;
  let bodyStr = JSON.stringify(payload);
  const byteLen = (s) => (typeof Blob === 'function' ? new Blob([s]).size : s.length * 3);

  if (beacon && typeof navigator?.sendBeacon === 'function') {
    // 브라우저 sendBeacon 64KB(UTF-8 바이트) 한도 초과 방지: 초기 스냅샷 이미 전송 완료면 생략, 그래도 초과 시 일반 fetch 폴백
    if (byteLen(bodyStr) > 60000 && payload.initState && targetRec.initSent) {
      delete payload.initState;
      bodyStr = JSON.stringify(payload);
    }
    if (byteLen(bodyStr) <= 60000) {
      try {
        const ok = navigator.sendBeacon(`${ctx.endpoint}/api/replay`, new Blob([bodyStr], { type: 'text/plain;charset=UTF-8' }));
        if (ok) {
          if (targetRec.actions.length === sentCount) targetRec.dirty = false;
          if (payload.initState) targetRec.initSent = true;
        }
        return ok;
      } catch {
        return false;
      }
    }
  }

  if (targetRec.inFlight && reason === 'timer') return false;
  targetRec.inFlight = true;
  try {
    // fetch keepalive 역시 64KB UTF-8 초과 시 TypeError를 던지므로 60KB 이하일 때만 설정
    const useKeepalive = (reason === 'end' || reason === 'unload') && byteLen(bodyStr) <= 60000;
    const res = await fetch(`${ctx.endpoint}/api/replay`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
      ...(useKeepalive ? { keepalive: true } : {}),
    });
    if (res.ok) {
      if (targetRec.actions.length === sentCount) targetRec.dirty = false;
      if (payload.initState) targetRec.initSent = true;
      return true;
    }
  } catch {} finally {
    targetRec.inFlight = false;
  }
  return false;
}

export function getActiveRunId() {
  return rec && rec.game === game ? rec.runId : '';
}

export function getRecentActions(limit = 40) {
  if (!rec || rec.game !== game) return [];
  return rec.actions.slice(-limit);
}

export function attachReplayRecorder(Game, options) {
  ctx = options;
  if (installed) return;
  installed = true;

  onGameChanged((g) => {
    if (g) startRecording(g);
  });
  if (game) startRecording(game);

  const proto = Game.prototype;
  if (!proto.__qaReplayWrapped) {
    proto.__qaReplayWrapped = true;

    const wrap = (name, fn) => {
      const orig = proto[name];
      if (typeof orig !== 'function') return;
      Object.defineProperty(proto, name, {
        value: function (...args) {
          if (this !== game || window.__REPLAYING__) return orig.apply(this, args);
          return fn.call(this, orig, ...args);
        },
        writable: true,
        configurable: true,
      });
    };

    wrap('startRound', function (orig, ...args) {
      const res = orig.apply(this, args);
      if (!args[0]?.trueYeomraDirect) pushAction({ a: 'round_start', r: this.round, label: `${this.round}라운드 시작` });
      flushReplay('round');
      return res;
    });

    wrap('chooseFight', function (orig, ...args) {
      const was = this.pan?.phase;
      const res = orig.apply(this, args);
      if (was === 'choice') pushAction({ a: 'fight', label: '맞서 치기' });
      return res;
    });

    wrap('sellGwang', function (orig, ...args) {
      const res = orig.apply(this, args);
      if (Array.isArray(res) && res.length) {
        pushAction({ a: 'sell_gwang', label: '광 팔기' });
        flushReplay('sell_gwang');
      }
      return res;
    });

    wrap('playCard', function (orig, uid, opt = {}) {
      if (opt?.dry) return orig.call(this, uid, opt);
      const card = this.pan?.hand?.find((c) => c.uid === uid) || null;
      const floorCard = opt?.take != null ? (this.pan?.floor?.find((f) => f.uid === opt.take) || null) : null;
      const turnBefore = this.pan?.turn ?? 0;
      const res = orig.call(this, uid, opt);
      if (Array.isArray(res) && res.length) {
        pushAction({
          a: 'play',
          turn: turnBefore,
          uid,
          card: card?.id || '',
          m: card?.month || 0,
          ...(opt?.take != null ? { take: opt.take } : {}),
          ...(opt?.bomb === false ? { bomb: false } : {}),
          ...(opt?.splitTarget != null ? { split: opt.splitTarget } : {}),
          ...(opt?.auto ? { auto: 1 } : {}),
          label: describePlay(card, floorCard, opt),
        });
        if (this.pan?.phase === 'ended') flushReplay('pan_end');
      }
      return res;
    });

    wrap('go', function (orig, ...args) {
      const nextGo = (this.pan?.go || 0) + 1;
      const turnBefore = this.pan?.turn ?? 0;
      const sc = (() => { try { return this.score(); } catch { return null; } })();
      const res = orig.apply(this, args);
      if (Array.isArray(res) && res.length) {
        pushAction({
          a: 'go',
          turn: turnBefore,
          go: nextGo,
          pts: sc?.total || 0,
          label: `${nextGo}고! (${sc ? `${sc.base}점×${sc.mult}` : ''})`,
        });
      }
      return res;
    });

    wrap('stop', function (orig, ...args) {
      const turnBefore = this.pan?.turn ?? 0;
      const sc = (() => { try { return this.score(); } catch { return null; } })();
      const res = orig.apply(this, args);
      if (Array.isArray(res) && res.length) {
        pushAction({
          a: 'stop',
          turn: turnBefore,
          pts: sc?.total || 0,
          label: `스톱! (${sc ? Number(sc.total).toLocaleString('ko-KR') + '점' : ''})`,
        });
        flushReplay('stop');
      }
      return res;
    });

    wrap('buy', function (orig, idx, arg) {
      const it = this.shop?.items?.[idx] || null;
      const res = orig.call(this, idx, arg);
      if (res?.ok) {
        pushAction({
          a: 'buy',
          idx,
          ...(arg !== undefined ? { arg } : {}),
          item: it?.id || it?.kind || '',
          label: describeBuy(it, arg),
        });
      }
      return res;
    });

    wrap('togglePin', function (orig, idx) {
      const it = this.shop?.items?.[idx] || null;
      const res = orig.call(this, idx);
      if (res?.ok) {
        const nm = TALISMAN_BY_ID[it?.id]?.name || it?.id || `${idx + 1}번`;
        pushAction({ a: 'pin', idx, pinned: !!res.pinned, label: `굿당 고정 ${res.pinned ? '설정' : '해제'}: ${nm}` });
      }
      return res;
    });

    wrap('sellTalisman', function (orig, uid) {
      const t = this.talismans?.find((x) => x.uid === uid) || null;
      const res = orig.call(this, uid);
      if (res?.ok) {
        const nm = TALISMAN_BY_ID[t?.id]?.name || t?.id || '';
        pushAction({ a: 'sell_tali', uid, id: t?.id || '', label: `부적 판매: ${nm}` });
      }
      return res;
    });

    wrap('moveTalisman', function (orig, uid, to) {
      const t = this.talismans?.find((x) => x.uid === uid) || null;
      const res = orig.call(this, uid, to);
      if (res?.ok !== false) {
        const nm = TALISMAN_BY_ID[t?.id]?.name || t?.id || '';
        pushAction({ a: 'move_tali', uid, to, label: `부적 이동: ${nm} → ${(to | 0) + 1}번 칸` });
      }
      return res;
    });

    wrap('reroll', function (orig, ...args) {
      const res = orig.apply(this, args);
      if (res?.ok) pushAction({ a: 'reroll', label: '굿당 다시 뽑기' });
      return res;
    });

    wrap('pickJar', function (orig, k) {
      const res = orig.call(this, k);
      if (res?.ok) pushAction({ a: 'pick_jar', k, label: `항아리 선택 #${(k | 0) + 1}` });
      return res;
    });

    wrap('skipJar', function (orig) {
      const res = orig.call(this);
      if (res?.ok !== false) pushAction({ a: 'skip_jar', label: '항아리 건너뛰기' });
      return res;
    });

    wrap('fuse', function (orig, id) {
      const res = orig.call(this, id);
      if (res?.ok) {
        const nm = TALISMAN_BY_ID[res.talisman?.id || id]?.name || id || '';
        pushAction({ a: 'fuse', id, label: `합굿 신물 생성: ${nm}` });
      }
      return res;
    });

    wrap('_gameOver', function (orig, win, reason, ...rest) {
      const res = orig.call(this, win, reason, ...rest);
      if (reason === '판을 엎고 나갔다') pushAction({ a: 'giveup', label: '판 포기' });
      flushReplay('end');
      return res;
    });
  }

  // 주기적 묶음 플러시(20초) + 탭 닫힘/백그라운드 sendBeacon 보장
  clearInterval(flushTimer);
  flushTimer = setInterval(() => { if (rec?.dirty) flushReplay('timer'); }, 20000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && rec?.dirty) flushReplay('unload', { beacon: true });
  });
  window.addEventListener('pagehide', () => {
    if (rec?.dirty) flushReplay('unload', { beacon: true });
  });
}
