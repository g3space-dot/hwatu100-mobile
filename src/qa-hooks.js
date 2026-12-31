// 검증용 손잡이 (window.__HWATU__) — 게임 진행에는 쓰지 않는다
import { $, $$, QA, params, meta, vfx, audio, game, setGame, busy, setBusy, show, spd } from './core.js?v=r343';
import { hideOverlays, openGoStop } from './battle/overlays.js?v=r343';
import { H, onPlay, bgmBattle, bgmLayer } from './battle/events.js?v=r343';
import { buildGhostGrid, resetFloor, renderBattle } from './battle/view.js?v=r343';
import { syncYeomraP2 } from './battle/yeomraDuel.js?v=r343';
import { syncTrueYeomra, playTrueYeomraIntro, playTrueYeomraEnter, playTrueYeomraRealm, playTrueYeomraFinale, promptTrueYeomraResume } from './battle/trueYeomra.js?v=r343';
import { openResult } from './ui/result.js?v=r343';
import { openShop } from './ui/shop.js?v=r343';
import { openTitle, startRun } from './ui/title.js?v=r343';
import { Game, botPickCard } from './engine.js?v=r343';
import { recordStop } from './stopReview.js?v=r343';

/** 선로딩이 끝나면 app.js 가 켠다 */
export const boot = { ready: false };

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 8000) => { const t0 = performance.now(); while (!fn()) { if (performance.now() - t0 > ms) return false; await wait(16); } return true; };
const shown = (q) => { const e = $(q); return !!e && !e.hidden && !!e.getClientRects().length; };

// ───────────────────────── 장면 ─────────────────────────
// 장면은 tools/make-scenes.mjs 가 봇으로 실제 판을 돌리다 저장한 것이다 (tools/scenes/<이름>.json).
// 여기서는 저장본을 '이어하기' 와 같은 길로 불러 이어서 그리기만 한다. 화면에 숫자를 써넣지 않는다.
let release = null, unpin = null;
/** 스쳐 가는 판(염라 강림)을 가장 또렷한 순간에 붙들어 둔다. 사라지려 하면 그 모습으로 되돌린다 */
function pin(q, at) {
  const n = $(q); let held = null; const ob = new MutationObserver(() => { if (held == null) { if (n.classList.contains(at)) held = n.className; } else if (n.className !== held || n.hidden) { n.className = held; n.hidden = false; } });
  ob.observe(n, { attributes: true, attributeFilter: ['class', 'hidden'] }); unpin = () => { ob.disconnect(); n.hidden = true; };
}
/** 앞 장면이 남긴 연출을 끝까지 흘려보낸다 */
async function settle() {
  if (unpin) { unpin(); unpin = null; } if (release) { release(); release = null; }
  window.__HOLD__ = false; window.__HOLD_BANNER__ = false;
  for (let i = 0; i < 160 && busy; i++) {

    if (shown('#btn-panend-ok')) $('#btn-panend-ok').click();
    await wait(25);
  }
  if (busy) setBusy(false);
  $('#banner').hidden = true; hideOverlays(); vfx.clear();
  for (const d of $$('dialog[open]')) d.close();
}
/** kind 연출이 시작되면 그 뒤의 연출을 전부 멈춰 세운다. 그 순간의 화면이 그대로 남는다 */
function freezeAfter(kind) {
  let frozen = null, open = () => {}; const orig = {};
  for (const k of Object.keys(H)) {
    if (typeof H[k] !== 'function' || k.startsWith('_')) continue;
    orig[k] = H[k];
    H[k] = async (e) => {
      if (frozen) await frozen;
      if (e && e.t === kind) frozen = new Promise((r) => { open = r; });
      return orig[k].call(H, e);
    };
  }
  release = () => { Object.assign(H, orig); open(); };
}
async function readScene(name) {
  const r = await fetch(`tools/scenes/${name}.json`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`장면 파일이 없다: ${name} (node tools/make-scenes.mjs 로 만든다)`);
  return r.json();
}

// ───────────────────────── QA 디버그 훅 (QA 모드에서만 노출) ─────────────────────────
if (QA) window.__HWATU__ = {
  get game() { return game; }, get meta() { return meta; }, get busy() { return busy; }, vfx, audio,
  ready: () => boot.ready,
  state: () => ({ screen: ($$('.screen').find((s) => !s.hidden) || {}).id, round: game && game.round, phase: game && game.pan && game.pan.phase, nyang: game && game.nyang, alive: game && game.aliveCount, score: game && game.pan ? game.score().total : 0, fps: vfx.fps, minFps: vfx.minFps, over: game && game.over, sfxPlayed: audio.played, busy }),
  start: (seed, mode = 'normal') => { meta.tutorialDone = true; startRun(mode, seed); },
  play: (uid) => onPlay(uid),
  botStep: async () => { if (busy || !game || !game.pan) return 'busy'; const p = game.pan.phase; if (p === 'choice') { $('#btn-fight').click(); return 'fight'; } if (p === 'play') { const c = botPickCard(game); await onPlay(c.uid, {decided:true}); return 'play'; } if (p === 'gostop') { return 'gostop'; } return p; },
  /** 지금 떠 있는 장면의 설명 { name, title, how, met, miss, play, want } */
  info: null,
  /** 저장본을 '이어하기' 로 불러온다. 끝난 판이면 정산 화면을 연다 */
  resume(save) {
    const text = typeof save === 'string' ? save : JSON.stringify(save);
    const g = Game.load(text); if (!g) throw new Error('엔진이 저장본을 읽지 못했다');
    if (g.over) { setGame(g); openResult(); return; }
    meta.save = text; setGame(null); openTitle(); $('#btn-continue').click();
  },
  /** 1차/2차 염라대왕·일반보스 연출·전투 즉시 체험 (?yeomra=boss|p1|p2|halmae|true1|true2|true2late|true3|truefin|hidden) */
  bgmBattle,
  yeomraDemo(mode = 'p1') {
    window.__DEMO_NO_SAVE__ = true;
    meta.tutorialDone = true;
    if (mode === 'shopjar' || mode === 'shopswap' || mode === 'shopvary' || mode === 'shoplinks' || mode === 'shopworth') {
      const g = new Game({ seed: `qa-${mode}-demo`, wins: 1 });
      g.round = 2;
      g.nyang = 500000;
      g.bok = 25;
      g.startRound();
      g.pan.phase = 'ended';
      g.pan.result = { type: 'stop', score: 12, pay: 12000, lines: [] };
      g.samhapDone = {};
      g.talismans = [];
      if (mode === 'shopworth') {
        // Real lastPan captures + 5/5 relics so shop.js natively renders live "지난 판 xN" + linkChip combos (direct & swap)
        g.pan.go = 2;
        g.pan.cap.gwang = [g._inst('c01_1'), g._inst('c03_1'), g._inst('c08_1')];
        g.pan.cap.tti = [g._inst('c01_2'), g._inst('c02_2'), g._inst('c03_2')];
        g.pan.cap.pi = [g._inst('c01_3'), g._inst('c01_4'), g._inst('c02_3'), g._inst('c02_4'), g._inst('c03_3'), g._inst('c03_4'), g._inst('c04_3'), g._inst('c04_4'), g._inst('c05_3'), g._inst('c05_4')];
        for (const id of ['bell7', 'bloodtalisman', 'fan', 'janggu', 'bloodwind']) g.addTalisman(id, null, 4);
        g._makeShop();
        g.shop.items = [
          { kind: 'talisman', id: 'monomania', ed: null, price: 4, base: 4, sold: false },
          { kind: 'talisman', id: 'yeomdice', ed: null, price: 4, base: 4, sold: false },
          { kind: 'talisman', id: 'heartdrum', ed: null, price: 4, base: 4, sold: false },
          { kind: 'talisman', id: 'census', ed: null, price: 4, base: 4, sold: false },
        ];
      } else if (mode === 'shopvary') {
        // Dots r305 target-variability live fixture: 5/5 (plain abacus + plain jakdu + holo gorush + 2 jusa 광) + incoming holo heartdrum
        // Sell abacus -> 3장 고, awakens jakdu; sell jakdu/gorush -> 3장 고, awakens abacus; sell redbrush/obanggi -> 4장 고, awakens abacus
        g.addTalisman('abacus', null, 5);
        g.addTalisman('jakdu', null, 5);
        g.addTalisman('gorush', 'holo', 6);
        g.addTalisman('redbrush', 'jusa', 4);
        g.addTalisman('obanggi', 'jusa', 4);
        g._makeShop();
        g.shop.items = [
          { kind: 'talisman', id: 'heartdrum', ed: 'holo', price: 4, base: 4, sold: false },
          { kind: 'jar', id: 'jar_tali', ed: null, price: 3, base: 3, sold: false },
          { kind: 'talisman', id: 'lonelylight', ed: null, price: 4, base: 4, sold: false },
          { kind: 'special', id: 'sp_dokkaebi', ed: null, price: 1500, base: 1500, sold: false },
        ];
      } else if (mode === 'shoplinks') {
        // Dots r307 exact 5-linked mutually-exclusive partner counterexample:
        // All 5 owned relics link with heartdrum -> selling any 1 keeps 4 links (minL=4, maxL=4, candidate union=5)
        for (const id of ['bell7', 'bloodtalisman', 'fan', 'janggu', 'bloodwind']) g.addTalisman(id, null, 4);
        g._makeShop();
        g.shop.items = [
          { kind: 'talisman', id: 'heartdrum', ed: null, price: 4, base: 4, sold: false },
          { kind: 'jar', id: 'jar_tali', ed: null, price: 3, base: 3, sold: false },
          { kind: 'talisman', id: 'lonelylight', ed: null, price: 4, base: 4, sold: false },
          { kind: 'special', id: 'sp_dokkaebi', ed: null, price: 1500, base: 1500, sold: false },
        ];
      } else if (mode === 'shopswap') {
        // Dots r304 exact counterexample: 5/5 all-jusa 광 relics + plain lonelylight offer + gift jar
        for (const id of ['redbrush', 'obanggi', 'mask', 'fullmoon', 'raincoat']) g.addTalisman(id, 'jusa', 4);
        g._makeShop();
        g.shop.items = [
          { kind: 'talisman', id: 'lonelylight', ed: null, price: 4, base: 4, sold: false },
          { kind: 'jar', id: 'jar_tali', ed: null, price: 3, base: 3, sold: false },
          { kind: 'talisman', id: 'heartdrum', ed: null, price: 3, base: 3, sold: false },
          { kind: 'special', id: 'sp_dokkaebi', ed: null, price: 1500, base: 1500, sold: false },
        ];
      } else {
        // Isolated live QA Shop: 2 광 mates + 1 non-mate (3/5 slots), Gift Jar + direct Samhap buy + normal buy (0 localStorage writes)
        g.addTalisman('redbrush', null, 4);
        g.addTalisman('obanggi', null, 4);
        g.addTalisman('heartdrum', null, 3);
        g._makeShop();
        g.shop.items = [
          { kind: 'jar', id: 'jar_tali', ed: null, price: 3, base: 3, sold: false },
          { kind: 'talisman', id: 'lonelylight', ed: null, price: 4, base: 4, sold: false },
          { kind: 'talisman', id: 'loom', ed: null, price: 3, base: 3, sold: false },
          { kind: 'special', id: 'sp_dokkaebi', ed: null, price: 1500, base: 1500, sold: false },
        ];
      }
      setGame(g);
      openShop();
      return { mode, bok: g.bok, nyang: g.nyang, talismans: g.talismans.length, items: g.shop.items.map((x) => x.id) };
    }
    if (mode === 'defeat' || mode === 'defeatcmp') {
      if (mode === 'defeatcmp') {
        // Dots r318 P1: 100% real engine arithmetic & symmetric round label via recordStop -> stopBudget
        const g = new Game({ seed: 'defeat-compare-demo', wins: 1, stake: 1 });
        g.round = 1; // startRound increments to round 2
        g.nyang = 50000;
        g.startRound();
        g.nyang = 6000; // pre-decision wallet (6,000) -> 6,000 + 18,500 - 20,000 = 4,500
        g.addTalisman('redbrush', null, 4);
        g.addTalisman('obanggi', null, 4);
        g.addTalisman('heartdrum', null, 3);
        g.pan.cap.gwang = [g._inst('c01_1'), g._inst('c03_1'), g._inst('c08_1')];
        recordStop(g, { sum: 18500 });
        g.pan.go = 1;
        g.pan.result = { type: 'ghostStop', ghost: 0, name: g.ghosts[0]?.name || '구미호', score: 9, pay: 18000, had: 6000, dokbak: true, pibak: false, lines: [{ kind: 'gwang', name: '삼광', pts: 3 }] };
        g.nyang = 0;
        g.round = g.pan.stopEntry.round;
        g.pan.phase = 'ended';
        g.over = { win: false, round: g.round, rank: 46, reason: '자릿세 부족', cause: { type: 'rent', need: g.pan.stopEntry.rent, had: 0 } };
        setGame(g);
        openResult();
        return { mode, over: g.over, stopEntry: g.pan.stopEntry, hunt: g.hunt };
      }
      const g = new Game({ seed: 'defeat-teaser-demo', wins: 0 });
      g.round = 2;
      if (g.hunt) g.hunt.cash = 120000;
      g.nyang = 0;
      g.startRound();
      g.addTalisman('redbrush', null, 4);
      g.addTalisman('obanggi', null, 4);
      g.addTalisman('heartdrum', null, 3);
      g.pan.cap.gwang = [g._inst('c01_1'), g._inst('c03_1'), g._inst('c08_1')];
      g.pan.go = 1;
      g.pan.result = { type: 'ghostStop', ghost: 0, name: g.ghosts[0]?.name || '구미호', score: 9, pay: 18000, had: 6000, dokbak: true, pibak: false, lines: [{ kind: 'gwang', name: '삼광', pts: 3 }] };
      g.pan.phase = 'ended';
      g.over = { win: false, round: 2, rank: 42, reason: '파산', cause: { type: 'ghostStop', name: g.pan.result.name, score: 9, pay: 18000, had: 6000, dokbak: true, go: 1 } };
      setGame(g);
      openResult();
      return { mode, over: g.over, hunt: g.hunt };
    }
    if (mode === 'boss') {
      const g = new Game({ seed: 'normal-boss-bgm-demo', wins: 1 });
      g.round = 3;
      if (g.hunt) g.hunt.cash = g.hunt.mid;
      g.nyang = 200000;
      g.startRound();
      setGame(g); vfx.speed = spd(); show('scr-battle'); resetFloor(); buildGhostGrid();
      syncYeomraP2(); syncTrueYeomra(); renderBattle(); bgmBattle();
      return { mode, round: g.round, boss: g.boss?.id, bossActive: g.bossActive, bgm: audio.curKey || audio.pendingBgm };
    }
    if (['hidden', 'hiddenbgm', 'true1', 'true2', 'true2late', 'true3', 'truefin'].includes(mode)) {
      const isHidden = mode === 'hidden' || mode === 'hiddenbgm';
      const g = new Game({ seed: isHidden ? 'hidden-boss-demo' : 'true-yeomra-hellfall-demo', wins: isHidden ? 5 : 3, trueYeomra: true, hidden: isHidden });
      g.round = 5;
      if (g.hunt) g.hunt.cash = g.hunt.last;
      g.nyang = 500000000;
      g.startRound();
      if (mode === 'true1') {
        setGame(g); vfx.speed = spd(); show('scr-battle'); resetFloor(); buildGhostGrid();
        syncYeomraP2(); syncTrueYeomra(); renderBattle(); bgmBattle();
        playTrueYeomraIntro();
        return { mode, trueYeomraP2: g.trueYeomraP2, bgm: audio.curKey || audio.pendingBgm };
      }
      const ev = [];
      g._enterTrueYeomraP2(ev, { hidden: isHidden });
      if (mode === 'true2late' || mode === 'true3') {
        g.trueYeomraP2.intense = true; g.trueYeomraP2.bossHp = 40; g.trueYeomraP2.speed = 1.85; g.trueYeomraP2.limitSec = 2.5;
      }
      setGame(g); vfx.speed = spd(); show('scr-battle'); resetFloor(); buildGhostGrid();
      syncYeomraP2(); syncTrueYeomra(); renderBattle();
      if (mode === 'truefin') {
        bgmBattle();
        playTrueYeomraFinale({ score: g.score(), sum: 1e8, clashes: 16 });
      } else if (params.get('resume_gate') === '1' && mode === 'true2') {
        bgmBattle();
        promptTrueYeomraResume();
      } else if (mode === 'true2' || mode === 'hidden') {
        playTrueYeomraEnter(ev.find((x) => x.t === 'trueYeomraEnter') || { hidden: isHidden });
      } else {
        bgmBattle();
      }
      return { mode, trueYeomraP2: g.trueYeomraP2, isHiddenBoss: g.isHiddenBoss, bgm: audio.curKey || audio.pendingBgm };
    }
    const g = new Game({ seed: 'yeomra-stage1-demo', wins: 0 });
    g.round = 5;
    if (g.hunt) g.hunt.cash = g.hunt.last;
    g.nyang = 50000000;
    g.startRound();
    // 1페이즈 막판(2고 완료 → 스톱 버튼 누르면 바로 2페이즈 컷신!)
    g.pan.go = 2; g.pan.phase = 'gostop';
    g.pan.cap.gwang = [g._inst('c01_1'), g._inst('c03_1'), g._inst('c08_1'), g._inst('c11_1')];
    g.pan.cap.pi = [g._inst('c01_3'), g._inst('c01_4'), g._inst('c02_3'), g._inst('c02_4'), g._inst('c03_3'), g._inst('c03_4'), g._inst('c04_3'), g._inst('c04_4'), g._inst('c05_3'), g._inst('c05_4')];
    if (mode === 'p2' || mode === 'halmae') {
      g.stop();
      if (mode === 'halmae') {
        while (g.yeomraP2?.stage === 'sal') {
          if (g.pan.phase === 'gostop') g.go();
          else g.playCard(g.pan.hand[0].uid);
        }
      }
    }
    setGame(g);
    vfx.speed = spd();
    show('scr-battle');
    resetFloor();
    buildGhostGrid();
    syncYeomraP2();
    renderBattle();
    bgmBattle();
    bgmLayer(g.pan.go);
    if (g.pan.phase === 'gostop') openGoStop({ score: g.score(), preview: g.stopPreview(), canStop: g.canStop() });
    return { mode, round: g.round, yeomraP2: g.yeomraP2, phase: g.pan.phase };
  },
  /** 시안 대조용 장면 (QA 전용): title normal storm lotto gostop shop victory defeat settle9 yeomra lottobust rival rivalbreak */
  async scene(name) {
    await settle(); window.__HOLD__ = true; meta.tutorialDone = true;
    if (name === 'title') { setGame(null); meta.save = null; openTitle(); this.info = { name }; return this.info; }
    const { save, ...info } = await readScene(name); this.info = info; const p = info.play;
    this.resume(save); vfx.speed = 1;
    if (!p) return info;
    if (p.act === 'card') {
      const [kind, sign] = name === 'rivalbreak' ? ['rivalBroken', /깨졌다/] : ['steal', /강탈/]; window.__HOLD_BANNER__ = true; freezeAfter(kind); await until(() => !busy); onPlay(p.uid);
      if (!(await until(() => shown('#banner') && sign.test($('#banner').textContent), 12000)) && name === 'rivalbreak') throw new Error('족보가 깨졌다는 현판이 뜨지 않는다'); await wait(620);
    } else if (p.act === 'lotto') {
      if (!(await until(() => shown('#ov-choice') && shown('#btn-sell') && !busy))) throw new Error('광 판매 선택지가 뜨지 않는다');
      if (name === 'lottobust') { $('#btn-sell').click(); if (!(await until(() => shown('#ov-panend'), 16000))) throw new Error('광값 정산이 뜨지 않는다'); }
      await wait(500);
    } else if (p.act === 'stop') {
      if (!(await until(() => shown('#btn-stop') && !busy, 60000))) throw new Error('고스톱 창이 뜨지 않는다');
      if (name === 'yeomra') { pin('#ov-yeomra', 'say'); freezeAfter('yeomra'); $('#btn-stop').click(); if (!(await until(() => shown('#ov-yeomra') && $('#ov-yeomra').classList.contains('say'), 20000))) throw new Error('염라가 내려오지 않는다'); await wait(450); }
      else if (name === 'settle9') { await wait(120); $('#btn-stop').click(); if (!(await until(() => $('#ov-gostop').hidden, 20000))) throw new Error('스톱을 눌러도 고스톱 창이 닫히지 않는다'); } else await wait(400);
    }
    return info;
  },
};
