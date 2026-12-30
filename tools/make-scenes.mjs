#!/usr/bin/env node
/**
 * 진짜 장면 만들기 — 봇이 엔진으로 실제 판을 돌리다가 조건에 맞는 순간을 저장한다.
 *
 *   node tools/make-scenes.mjs                  장면 전부 다시 만들기 (장면마다 스레드 하나, 30초 안팎)
 *   node tools/make-scenes.mjs --only storm,shop  고른 장면만
 *   node tools/make-scenes.mjs --check          지금 있는 장면이 지금 엔진에서도 조건에 맞는지만 본다
 *   옵션  --budget 20   장면마다 찾는 시간(초)
 *
 * 결과: tools/scenes/<이름>.json = { v, name, title, how, engine, made, met, miss, play, want, save }
 *   save  엔진 serialize() 그대로. 화면은 Game.load(save) 로 불러 이어서 그린다.
 *   play  불러온 뒤 할 한 수 { act: 'card'|'lotto'|'stop', uid }. 없으면 그대로 보여 준다.
 *   next  직전에 멈춘 장면에서 이다음에 낼 한 수(play 와 같은 꼴). 화면은 스스로 두지 않는다. 보는 사람이 그 패를 누르면 정해진 연쇄가 이어진다.
 *   want  그 순간의 숫자. 엔진이 낸 값이며 화면에 써넣는 데 쓰지 않는다(대조와 보고서용).
 *   met   조건을 다 채웠는가. 못 채운 것은 miss 에 적고 가장 가까운 순간을 저장한다.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Game, botPickCard, piCount, gwangPoints, piPoints } from '../src/engine.js';
import { TALISMANS, RELICS } from '../src/data/relics.js';
import { BONUS } from '../src/data/bonus.js';
import { WIN, wrongGhosts } from './rules.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'tools', 'scenes');
const now = () => performance.now();

// ───────────────────────── 엔진 도우미 (옛 엔진과 새 엔진 모두) ─────────────────────────
const clone = (g) => Game.load(g.serialize());
const held = (g) => (g.talismans ? g.talismans.map((t) => t.id) : g.relics.slice());
const give = (g, id, ed = null) => { if (g.addTalisman) g.addTalisman(id, ed); else if (!g.relics.includes(id)) g.relics.push(id); };
const KNOWN = new Set((TALISMANS || RELICS).map((t) => t.id));
const isTali = (it) => it.kind === 'talisman' || it.kind === 'relic';
/** 보너스패를 다 모은 사람의 런 */
const full = (more = {}) => ({ wins: 9, runs: 9, bonus: BONUS.map((b) => b.id), ...more });
/** 엔진 파일들의 지문. 바뀌면 장면을 다시 확인해야 한다 */
export function engineStamp() {
  const h = crypto.createHash('sha1');
  for (const f of ['src/engine.js', 'src/talismans.js', 'src/bonus.js', 'src/data/bonus.js', 'src/data/relics.js', 'src/data/cards.js', 'src/data/ghosts.js']) { try { h.update(fs.readFileSync(path.join(ROOT, f))); } catch { /* 없는 파일은 건너뛴다 */ } }
  return h.digest('hex').slice(0, 12);
}

/** 굿당에서 사는 봇: 자릿세를 남기고 비싼 것부터 */
function shopBot(g, { reserve = 1.6 } = {}) {
  if (!g.shop) return; const keep = g.isFinal ? 0 : g.rentFor(g.round + 1) * reserve;
  const order = g.shop.items.map((it, i) => ({ it, i })).sort((a, b) => (isTali(b.it) - isTali(a.it)) || b.it.price - a.it.price);
  for (const { it, i } of order) {
    if (it.sold || (g.usesBok(it) ? g.bok < it.price : g.nyang - it.price < keep)) continue;
    if (it.kind === 'compress' || it.kind === 'inscribe') { for (let m = 12; m >= 1; m--) if (g.buy(i, m).ok) break; } else g.buy(i);
  }
}
/** 한 런을 돌리며 결정할 때마다 멈춘다. at: 'choice' | 'play' | 'gostop' | 'shop' | 'over'. 받는 쪽이 g 를 건드리지 않으면 봇이 이어서 둔다 */
function* drive(seed, { goLimit = 2, opts = {}, maxRound = 99, reserve } = {}) {
  const g = new Game({ seed, ...opts }); let guard = 0;
  while (!g.over && guard++ < 200 && g.round < maxRound) {
    g.startRound(); if (g.over) break;
    if (g.pan.phase === 'choice') { yield { g, at: 'choice' }; g.chooseFight(); }
    let t = 0;
    while (g.pan.phase !== 'ended' && !g.over && t++ < 80) {
      if (g.pan.phase === 'play') { yield { g, at: 'play' }; const c = botPickCard(g); if (!c) break; g.playCard(c.uid); }
      else if (g.pan.phase === 'gostop') {
        yield { g, at: 'gostop' }; const pv = g.stopPreview();
        const danger = g.alive.some((x) => x.score >= g.ghostNeed(x) - 1), all = pv.bankrupt >= g.aliveCount;
        if (!g.canStop() || (!all && g.pan.go < (typeof goLimit === 'function' ? goLimit(g.round) : goLimit) && !danger && g.pan.hand.length > 1)) g.go(); else g.stop();
      } else break;
    }
    if (g.over) break;
    yield { g, at: 'shop' }; shopBot(g, { reserve });
  }
  yield { g, at: 'over' };
}
/** 가장 좋은 후보 하나를 들고 있는 상자. 조건을 다 채운 후보가 늘 먼저다 */
class Best {
  constructor(name) { this.name = name; this.b = null; this.n = 0; }
  offer(g, play, how, rank = 0) {
    this.n++; const t = judge(this.name, g, play); const key = [t.miss.length ? 0 : 1, -t.miss.length, rank];
    if (!this.b || key[0] > this.b.key[0] || (key[0] === this.b.key[0] && (key[1] > this.b.key[1] || (key[1] === this.b.key[1] && key[2] > this.b.key[2])))) this.b = { save: g.serialize(), play, how, key, ...t };
    return !t.miss.length;
  }
}
/** 장면마다의 조건에, 어느 판에서나 지켜야 할 새 룰을 더한다: 백귀의 점수는 진짜 먹은 패의 점수다 */
function judge(name, g, play) {
  const t = SCENES[name].test(g, play), p = g.pan; if (!p || g.over || (p.phase !== 'play' && p.phase !== 'gostop')) return t; const wrong = wrongGhosts(g);
  return { ...t, miss: [...t.miss, ...need([[!wrong.length, `백귀의 점수가 먹은 패와 다르다 (${wrong.slice(0, 2).join(' / ')})`], [p.turn < 3 || g.alive.some((x) => (x.took || []).length), '백귀가 먹은 패가 없다 (옛 엔진의 저장본)'], [g.alive.every((x) => g.ghostNeed(x) >= WIN), `${WIN}점 아래에서 나는 백귀가 있다`]])] };
}
const need = (list) => list.filter(([ok]) => !ok).map(([, msg]) => msg);
const capN = (g) => Object.values(g.pan.cap).reduce((a, x) => a + x.length, 0);
const evOf = (evs, t) => evs.find((e) => e.t === t);
const seq = (evs) => evs.map((e) => e.t);

/** 이 한 수로 앞선 백귀의 족보가 깨지는가. 바닥에 있던 그 패를 먹어서 깨진 것만 친다 */
function cut(g, uid) {
  const c = clone(g), evs = c.playCard(uid), all = evs.filter((e) => e.t === 'rivalBroken'), e = all[0]; if (!e || !g.pan.floor.some((f) => f.uid === e.card.uid)) return null;
  const at = Math.max(evs.indexOf(e), evs.findIndex((x) => (x.t === 'capture' || x.t === 'autoTake') && x.cards && x.cards.some((k) => k.uid === e.card.uid))); // 화면은 그 패를 가져온 다음에 깨진 것을 보여 준다
  return { c, e, n: all.length, before: seq(evs.slice(0, at)), g0: g.ghosts[e.i] };
}
const cuts = (g) => g.pan.hand.map((h) => ({ uid: h.uid, x: cut(g, h.uid) })).filter((k) => k.x);

/** 이 패 한 장을 내면 몇 고리가 이어지는가. wipe 그 뒤의 스톱이 산 백귀를 다 쓰러뜨려야 한다 */
function chainTest(g, play, min, wipe = false) {
  const card = g.pan.phase === 'play' && play && g.pan.hand.find((c) => c.uid === play.uid); if (!card) return { want: {}, miss: ['낼 패가 없다'] };
  const c = clone(g), evs = c.playCard(play.uid), l = evs.filter((e) => e.t === 'link'), ask = c.pan.phase === 'gostop' && c.canStop(), pv = ask ? c.stopPreview() : null, by = (k) => l.filter((e) => e.kind === k).length;
  return { want: { round: g.round, alive: g.aliveCount, card: card.name, links: l.length, auto: by('auto'), flip: by('flip'), bonus: by('bonus'), steal: l.reduce((a, e) => a + (e.steal ? e.steal.total : 0), 0), before: g.score().total, already: g.stopPreview().bankrupt, after: c.score().total, bankrupt: pv && pv.bankrupt, left: c.aliveCount, talismans: held(g).length, own: (g.bonusDeck || []).length },
    miss: need([[l.length >= min && (wipe || l.length <= min + 10), `${l.length}고리 (${min}고리 이상${wipe ? '' : `, ${min + 10}까지`})`], [!!evOf(evs, 'linkEnd'), '이 한 장으로 연쇄가 끝나지 않는다'], [!c.over && ask, '연쇄가 끝나고 고·스톱을 묻지 않는다'], [!wipe || (pv && pv.bankrupt >= c.aliveCount && c.aliveCount >= 10), `스톱에 ${pv ? pv.bankrupt : 0}/${c.aliveCount}명 (열 명 넘게, 모두)`], [!wipe || g.stopPreview().bankrupt <= g.aliveCount / 3, `연쇄 앞의 점수로도 ${g.stopPreview().bankrupt}명이 쓰러진다`], [!(g.pan.chain > 0), '이미 연쇄가 이어지는 중이다'], [held(g).length <= 5, '부적이 다섯 장을 넘는다'], [!!card.month && !card.curse && !card.wild, '보통 화투가 아니다'], [c.score().total >= g.score().total * 5, '연쇄 앞뒤의 점수가 다섯 배도 벌어지지 않는다']]) };
}
/** 보너스패를 다 모은 런을 봇이 두고, 부적은 굿당에서 산 것 그대로다. 손패마다 내 보아 가장 긴 한 장을 찾는다 */
function findChain(until, best, ko, min) {
  const t0 = now(); for (let s = 0; now() < until; s++) {
    for (const { g, at } of drive(`${ko}-${s}`, { maxRound: 5, opts: full(), reserve: 1.1 })) {
      if (now() > until) return; if (at !== 'play' || g.round < 2 || g.pan.chain > 0 || g.pan.hand.length < 5) continue;
      for (const h of g.pan.hand) { if (h.bonus || h.curse || h.wild || !h.month) continue; const c = clone(g), n = c.playCard(h.uid).filter((e) => e.t === 'link').length; if (n >= min * 0.6) best.offer(g, { act: 'card', uid: h.uid }, `시드 ${ko}-${s} · ${g.round}라운드 ${g.pan.turn + 1}턴째 ${h.name}`, -Math.abs(n - min * 1.15) + Math.min(40, g.aliveCount) / 4 + Math.min(24, 4 * Math.log10(c.score().total / Math.max(1, g.score().total))) - 60 * g.stopPreview().bankrupt / Math.max(1, g.aliveCount) + (c.pan.phase === 'gostop' && c.canStop() ? 40 * c.stopPreview().bankrupt / Math.max(1, c.aliveCount) : 0)); }
    }
    if (best.b && !best.b.miss.length && now() - t0 > 60000) break;
  }
}

// ───────────────────────── 장면 ─────────────────────────
/** 엔진이 아직 내지 않는 장면은 건너뛴다. 엔진 글에 그 말이 들어오면 저절로 살아난다 */
export const inEngine = (name) => { const w = SCENES[name].words; if (!w) return true; const src = fs.readFileSync(path.join(ROOT, 'src/engine.js'), 'utf8'); return w.every((r) => r.test(src)); };
function saleScene(receipt) {
  return {
    title: receipt ? '광값 수령' : '광을 팔거나 직접 치기',
    test(g) {
      const c=clone(g), info=g.saleInfo(), ev=c.sellGwang();
      const money=ev.filter(x=>x.src==='gwangsale'&&x.t==='interest');
      const ok=info.own>0 && money.length===1 && money[0].amount===info.fee &&
        c.pan.phase==='ended' && !ev.some(x=>x.t==='lotto'||x.t==='lottoGift') && !c.sellGwang().length;
      return {want:{round:g.round,own:info.own,fee:info.fee,cards:info.cards.map(c=>c.id)},miss:need([[ok,'판매 전후 광값과 판 전환 불일치']])};
    },
    find(until,best) {
      for(let i=0;now()<until;i++) {
        for(const {g,at} of drive('광 판매 '+i,{maxRound:4}))if(at==='choice') {
          best.offer(g,{act:'lotto'},'광 판매 '+i,g.saleInfo().own);
          if(best.b&&!best.b.miss.length) return;
        }
      }
    }
  };
}
export const SCENES = {
  normal: {
    title: '평소',
    test(g) {
      const f = g.pan.floor.length, t = held(g).length;
      return { want: { round: g.round, alive: g.aliveCount, floor: f, talismans: t, hand: g.pan.hand.length, score: g.score().total },
        miss: need([[g.pan.phase === 'play', '패를 고르는 중이 아니다'], [f >= 8 && f <= 12, `바닥 ${f}장 (8~12장이어야 한다)`], [t === 5, `부적 ${t}장 (5장이어야 한다)`], [g.pan.hand.length >= 5, '손패가 적다'], [capN(g) >= 8, '먹은 패가 적다']]) };
    },
    find(until, best) {
      for (let s = 0; now() < until; s++) {
        let ok = 0;
        for (const { g, at } of drive(`평소-${s}`, { maxRound: 4, reserve: 1.05 })) {
          if (at !== 'play' || g.round < 2 || g.pan.turn < 3) continue;
          const near = -Math.abs(g.pan.floor.length - 10);
          if (best.offer(g, null, `시드 평소-${s} · ${g.round}라운드 ${g.pan.turn}턴 뒤`, near + Math.min(60, g.aliveCount) / 5 + (g.score().total > 0 ? 3 : 0) + g.pan.hand.length / 4)) ok++;
        }
        if (s > 600 && best.b && !best.b.miss.length) break;
      }
    },
  },

  storm: {
    title: '강탈 폭풍',
    test(g, play) {
      const c = clone(g); const evs = c.playCard(play.uid); const e = evOf(evs, 'steal');
      const n = e ? e.total : 0, al = g.aliveCount;
      return { want: { alive: al, steal: n, kind: e && e.kind, pi: e ? e.pi : piCount(g.pan), ghosts: e ? e.hits.length : 0 },
        miss: need([[al >= 80, `산 백귀 ${al}명 (80명 이상)`], [n >= 70 && n <= 95, `강탈 ${n}피 (80피 안팎)`], [c.pan.phase !== 'ended', '강탈하자마자 판이 끝난다'], [evs.filter((x) => x.t === 'steal').length === 1, '강탈이 겹쳤다']]) };
    },
    find(until, best) {
      for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`폭풍-${s}`, { maxRound: 1 })) {
          if (at !== 'play' || g.pan.turn < 4) continue;
          for (const c of g.pan.hand) {
            const k = clone(g); const evs = k.playCard(c.uid); const e = evOf(evs, 'steal'); if (!e || e.total < 60) continue;
            const after = seq(evs).slice(seq(evs).indexOf('steal') + 1);
            best.offer(g, { act: 'card', uid: c.uid }, `시드 폭풍-${s} · ${g.pan.turn + 1}턴째 ${c.name}`,
              (e.kind === 'bomb' ? 40 : 0) - Math.abs(e.total - 85) + capN(g) + Math.min(10, g.pan.floor.length) * 2 - (after.includes('attacked') ? 15 : 0) - (after.includes('ghostWarn') ? 10 : 0));
          }
        }
        if (s > 400 && best.b && !best.b.miss.length) break;
      }
    },
  },

  lotto: saleScene(false),
  lottobust: saleScene(true),

  yeomra: {
    // 전원 파산으로 조기 결승에 가는 옛 저장 호환 장면. 일반판은 누적 수금으로 진입한다.
    title: '이른 염라 결승', words: [/yeomra/, /\bearly\b/],
    test(g, play) {
      const c = clone(g), n = g.aliveCount; const evs = play.act === 'stop' ? c.stop() : c.playCard(play.uid); const e = evOf(evs, 'yeomra') || {};
      return { want: { round: g.round, alive: n, bankrupt: (evOf(evs, 'stop') || { bankrupt: [] }).bankrupt.length, early: !!e.early, next: c.isFinal, left: c.aliveCount }, miss: need([[!!e.early, '염라가 일찍 내려오지 않는다'], [!g.isFinal, '이미 결승이다'], [!c.over, '판이 끝나 버린다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let k = 0; now() < until; k++) {
        const s=k===0?289:k===289?0:k; // 이전 검수에서 조기 결승을 보였던 시드부터 시도
        for (const { g, at } of drive(`염라-${s}`, { goLimit: (r) => (r < 4 ? s % 3 : 5), opts: { ...(s % 2 ? full() : {}), hunt:false } })) { if (at === 'gostop' && g.round >= 4 && !g.isFinal && g.canStop() && g.stopPreview().bankrupt >= g.aliveCount) best.offer(g, { act: 'stop' }, `이전 방식 · 시드 염라-${s} · ${g.round}라운드`, g.aliveCount - g.round); }
        if (best.b && !best.b.miss.length && now() - t0 > 12000) break;
      }
    },
  },

  rival: {
    title: '앞선 셋 견제', words: [/rivalWants/, /rivalBroken/],
    test(g) {
      const play = g.pan.phase === 'play', w = play ? g.rivalWants() : {}, k = play ? cuts(g) : [], best = Math.max(0, ...k.map((x) => x.x.e.lost)), rv = g.rivals ? g.rivals() : [];
      return { want: { round: g.round, alive: g.aliveCount, rivals: rv.map((x) => `${x.name} ${x.plan ? `${x.plan.name} ${x.plan.got.length}/${x.plan.of}` : '없음'} ${x.score}점`), wanted: g.pan.floor.filter((f) => w[f.uid]).map((f) => f.name), cut: k.map((x) => `${g.pan.hand.find((h) => h.uid === x.uid).name} → ${x.x.e.name}`), lost: best },
        miss: need([[play, '패를 고르는 중이 아니다'], [rv.length === 3, `앞선 백귀 ${rv.length}마리`], [rv.every((x) => !(x.stun > 0)), '쉬는 백귀가 있다'], [Object.keys(w).length >= 1, '노리는 패가 바닥에 없다'], [k.length >= 1, '내가 끊을 수 없다'], [best >= 1, '한 장도 모으지 못한 족보뿐이다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`견제-${s}`, { maxRound: 4 })) {
          if (at !== 'play' || !Object.keys(g.rivalWants()).length || g.pan.hand.length < 4) continue; const k = cuts(g); if (!k.length) continue;
          best.offer(g, null, `시드 견제-${s} · ${g.round}라운드 ${g.pan.turn}턴 뒤`, Math.max(...k.map((x) => x.x.e.lost)) * 20 + Math.min(3, new Set(Object.values(g.rivalWants()).flat()).size) * 6 + Math.min(40, g.aliveCount) / 5 + (g.rivals().some((x) => x.warn > 0) ? 8 : 0) + Math.min(5, held(g).length) - Math.abs(g.pan.floor.length - 9));
        }
        if (best.b && !best.b.miss.length && now() - t0 > 10000) break;
      }
    },
  },

  rivalbreak: {
    title: '족보 깨짐', words: [/rivalWants/, /rivalBroken/],
    test(g, play) {
      const x = cut(g, play.uid), e = x ? x.e : {};
      return { want: { round: g.round, alive: g.aliveCount, by: g.pan.hand.find((h) => h.uid === play.uid).name, took: e.card && e.card.name, ghost: x && x.g0.name, plan: e.name, lost: e.lost, warned: !!e.warned, stun: x && x.c.ghosts[e.i].stun },
        miss: need([[!!x, '족보가 깨지지 않는다'], [x && x.n === 1, '한 번에 여럿이 깨진다'], [e.lost >= 1, '버린 패가 없다'], [x && x.c.pan.phase === 'play', '두고 나면 패를 고르는 중이 아니다'], [x && x.c.ghosts[e.i].state === 'alive' && x.c.ghosts[e.i].stun > 0, '두고 나서 쉬는 모습이 남지 않는다'], [x && !x.before.some((t) => ['steal', 'attacked', 'jokbo', 'ghostStop'].includes(t)), '깨지기 전에 다른 큰 연출이 끼어든다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`깨짐-${s}`, { maxRound: 4 })) {
          if (at !== 'play' || !Object.keys(g.rivalWants()).length || g.pan.hand.length < 4) continue;
          for (const { uid, x } of cuts(g)) best.offer(g, { act: 'card', uid }, `시드 깨짐-${s} · ${g.round}라운드 ${g.pan.turn + 1}턴째`, x.e.lost * 20 + (x.e.warned ? 30 : 0) - (x.e.kind === 'pi' ? 25 : 0) + Math.min(40, g.aliveCount) / 5 + Math.min(5, held(g).length) - Math.abs(g.pan.floor.length - 9));
        }
        if (best.b && !best.b.miss.length && now() - t0 > 10000) break;
      }
    },
  },

  gostop: {
    title: '고스톱',
    test(g) {
      const pv = g.stopPreview(), gw = g.pan.cap.gwang.length, sc = g.score();
      return { want: { round: g.round, alive: g.aliveCount, gwang: gw, go: g.pan.go, bankrupt: pv.bankrupt, chain: g.pan.chainTop, pibak: pv.pibakN, sum: pv.sum, base: sc.base, mult: sc.mult, total: sc.total, pi: sc.pi },
        miss: need([[g.pan.phase === 'gostop', '고·스톱 순간이 아니다'], [gw >= 10, `광 ${gw}장 (십광 이상)`], [g.pan.go === 5, `${g.pan.go}고 (5고)`], [pv.bankrupt >= 50, `파산 ${pv.bankrupt}명 (50명 이상)`], [g.canStop(), '스톱할 수 없다'], [sc.lines.slice().sort((a, b) => b.pts - a.pts)[0]?.key === 'gwang', '가장 큰 족보가 광이 아니다']]) };
    },
    /** 십광 + 5고는 아무 판에서나 나오지 않는다. 보너스패를 다 모은 런에서 광을 모으고 연쇄를 잇는 부적 다섯 장을 엔진 함수로 쥐여 주고, 패를 아는 봇이 여러 갈래를 동시에 둔다. 규칙·점수·파산은 전부 엔진 계산 */
    find(until, best) {
      const kits = [['redbrush', 'magnetgw', 'fullmoon', 'mirror', 'candle'], ['redbrush', 'magnetgw', 'fullmoon', 'mirror', 'ghostgate'], ['redbrush', 'magnetgw', 'fullmoon', 'candle', 'ghostgate']]; for (const id of kits.flat()) if (!KNOWN.has(id)) throw new Error(`부적 ${id} 이 지금 엔진에 없다`); /* 조용히 빠지면 네 장으로 찾게 된다 */
      // 연쇄가 길어지면 피가 광을 앞지른다. 광 점수가 피 점수보다 처진 만큼 뒤로 미룬다. 같은 판이 순서만 달리 여러 번 오르므로 하나만 남긴다
      const lag = (g) => Math.max(0, piPoints(piCount(g.pan)) - gwangPoints(g.pan.cap.gwang.length, 0)), same = (g) => JSON.stringify([g.pan.go, g.pan.phase, g.pan.deck.length, g.score().total, ...[g.pan.hand, g.pan.floor, ...Object.values(g.pan.cap)].map((l) => l.map((c) => c.uid).sort())]);
      const val = (g) => { const s = g.score(); return g.pan.cap.gwang.length * 26 + Math.min(200, s.base) * 0.5 - lag(g) * 1.2 + Math.log2(1 + s.total) * 12 + g.pan.go * 60 + capN(g) * 1.5 - (g.threat()?.score || 0) * 4 + g.aliveCount * 3 + g.pan.floor.filter((c) => c.type === 'gwang').length * 8 + g.pan.hand.filter((c) => c.type === 'gwang').length * 6; };
      for (let s = 0; now() < until; s++) {
        let g0 = null; for (const { g, at } of drive(`십광-${s}`, { maxRound: 1, goLimit: 0, opts: full() })) if (at === 'shop' && !g.over) { g0 = clone(g); break; }
        if (!g0 || g0.aliveCount < 60) continue; const kit = kits[s % kits.length]; // 쉰 명을 한꺼번에 파산시키려면 살아 있는 백귀가 넉넉해야 한다
        if (g0.relics && !g0.talismans) g0.relics = []; for (const id of kit) give(g0, id);
        g0.setTarget(['top', 'pibak', 'counter'][s % 3]); g0.startRound(); if (g0.over || !g0.pan) continue; g0.chooseFight();
        let beam = [g0];
        for (let turn = 0; turn < 40 && beam.length && now() < until; turn++) {
          const next = [];
          for (const b of beam) for (const c of b.pan.hand) {
            const k = clone(b); k.playCard(c.uid); if (k.over || k.pan.phase === 'ended') continue;
            if (k.pan.phase === 'gostop') {
              if (k.pan.go > 5) continue; if (k.pan.go === 5) { const pv = k.stopPreview(); best.offer(k, { act: 'stop' }, `시드 십광-${s} · 부적 ${kit.join('·')} · 패를 아는 봇이 둔 판`, -Math.abs(k.pan.cap.gwang.length - 10) * 6 + Math.min(61, pv.bankrupt) + Math.min(30, k.pan.chainTop) + Math.min(10, k.pan.floor.length) - k.score().pi / 60); continue; }
              k.go(); if (k.over || k.pan.phase === 'ended') continue;
            }
            next.push([val(k), k]);
          }
          next.sort((a, b) => b[0] - a[0]); beam = []; const seen = new Set(); for (const [, k] of next) { const id = same(k); if (seen.has(id)) continue; seen.add(id); beam.push(k); if (beam.length === 14) break; }
        }
        if (best.b && !best.b.miss.length && s > 8) break;
      }
    },
  },

  chain20: {
    title: '긴 연쇄 직전', words: [/_chainOpen/], hold: true,
    test(g, play) { return chainTest(g, play, 20); },
    find(until, best) { findChain(until, best, '긴 연쇄 직전', 20); },
  },

  chain40: {
    title: '싹쓸이 연쇄 직전', words: [/_chainOpen/], hold: true,
    test(g, play) { return chainTest(g, play, 40, true); },
    find(until, best) { findChain(until, best, '싹쓸이 연쇄 직전', 40); },
  },

  shop: {
    title: '굿당',
    items: ['bell7', 'sp_magnet', 'abacus', 'bloodtalisman', 'sp_dokkaebi', 'compress'],
    test(g) {
      const ids = (g.shop ? g.shop.items : []).map((x) => x.id);
      return { want: { round: g.round, nyang: g.nyang, reroll: g.rerollCost(), rent: g.isFinal ? 0 : g.rentFor(g.round + 1), items: (g.shop ? g.shop.items : []).map((x) => `${x.id} ${x.price}`), talismans: held(g).length },
        miss: need([[g.pan.phase === 'ended' && !g.over, '굿당이 열린 때가 아니다'], ...this.items.map((id) => [ids.includes(id), `${id} 없음`]), [ids.length === 6, `물건 ${ids.length}개 (6개)`], [g.shop && g.shop.items.every((x) => x.price <= g.balanceFor(x)), '살 수 없는 물건이 있다']]) };
    },
    /** 여섯 물건이 한꺼번에 뜨기를 기다릴 수는 없다. 같은 굿당에서 엔진이 진열을 여러 번 새로 짜게 하고, 나온 물건(값 포함)을 그대로 골라 모은다 */
    find(until, best) {
      for (let s = 0; now() < until; s++) for (const { g, at } of drive(`굿당-${s}`, { maxRound: 4, reserve: 2 })) {
        if (at !== 'shop' || g.over || g.round < 1 || g.nyang < 60000 || g.nyang > 160000 || now() > until) continue;
        const own = new Set([...held(g), ...g.specials]); if (this.items.some((id) => own.has(id))) continue;
        const got = {}; const k = clone(g); k.nyang = 1e12;
        for (let n = 0; n < 6000 && Object.keys(got).length < 6; n++) { k._makeShop(); for (const it of k.shop.items) if (this.items.includes(it.id) && !got[it.id] && !it.ed) got[it.id] = { ...it }; }
        const c = clone(g); c.shop = { ...c.shop, items: this.items.map((id) => got[id]).filter(Boolean) };
        best.offer(c, null, `시드 굿당-${s} · ${g.round}라운드 뒤 굿당, 엔진이 짠 진열에서 고름`, -Math.abs(g.nyang - 84200) / 1000 + Math.min(5, held(g).length) * 6);
        if (!best.b.miss.length && s > 400) return;
      }
    },
  },

  victory: {
    title: '승리',
    test(g) {
      const s = g.summary(), st = s.stats;
      return { want: { win: s.win, rank: s.rank, bestScore: st.bestScore, bestGo: st.bestGo, maxSteal: st.maxSteal, bankrupt: st.bankrupt, earned: st.earned, merit: s.merit },
        miss: need([[s.win, '이긴 판이 아니다'], [s.rank === 1, '1위가 아니다'], [g.aliveCount === 0, '살아남은 백귀가 있다']]) };
    },
    find(until, best) {
      for (let s = 0; now() < until && s < 1500; s++) for (const { g, at } of drive(`승리-${s}`, { goLimit: 1 + (s % 4) })) {
        if (at === 'over' && g.over && g.over.win) best.offer(g, null, `시드 승리-${s}`, Math.min(99, g.stats.bankrupt) + Math.min(7, g.stats.bestGo) * 4);
      }
    },
  },

  defeat: {
    title: '패배',
    test(g) {
      const s = g.summary(), st = s.stats;
      return { want: { win: s.win, rank: s.rank, round: s.round, reason: s.reason, bestScore: st.bestScore, bestGo: st.bestGo, maxSteal: st.maxSteal, bankrupt: st.bankrupt, earned: st.earned },
        miss: need([[!!g.over && !s.win, '진 판이 아니다'], [g.aliveCount >= 5, '살아남은 백귀가 적다'], [st.bankrupt > 0, '파산시킨 백귀가 없다']]) };
    },
    find(until, best) {
      for (let s = 0; now() < until && s < 600; s++) for (const { g, at } of drive(`패배-${s}`, { goLimit: 3 + (s % 4) })) {
        if (at === 'over' && g.over && !g.over.win && g.round >= 2) best.offer(g, null, `시드 패배-${s}`, (/독박/.test(g.over.reason) ? 40 : 0) + Math.min(40, g.stats.bankrupt) + g.stats.bestGo * 2 - Math.abs(g.round - 4) * 5);
      }
    },
  },

  death: {
    title: '독박 직전',
    test(g, play) {
      const c = clone(g); const e = evOf(c.playCard(play.uid), 'ghostStop') || {};
      return { want: { round: g.round, nyang: g.nyang, pay: e.pay, by: e.name, reason: c.over && c.over.reason }, miss: need([[!!c.over && !c.over.win, '죽지 않는다'], [!!e.dokbak, '독박이 아니다'], [g.dangers().some((d) => d.i === e.ghost && d.level === 2), '날 백귀에게 위험 표시가 없었다']]) };
    },
    find(until, best) {
      for (let s = 0; now() < until && s < 400; s++) for (const { g, at } of drive(`독박-${s}`, { goLimit: 5 })) {
        if (at !== 'play' || g.pan.go < 1 || g.round < 2) continue; const c = botPickCard(g); if (!c) continue;
        const k = clone(g); const e = evOf(k.playCard(c.uid), 'ghostStop'); if (e && k.over) best.offer(g, { act: 'card', uid: c.uid }, `시드 독박-${s} · ${g.round}라운드`, g.pan.go * 5 + Math.min(20, g.aliveCount));
      }
    },
  },

  ghostgo: {
    title: '백귀의 고', words: [/ghostGo/],
    test(g) {
      const l = g.alive.filter((x) => x.go > 0), d = g.pan.phase === 'play' ? g.dangers() : [];
      return { want: { round: g.round, alive: g.aliveCount, goers: l.map((x) => `${x.name} ${x.go}고 ${x.score}점`), outside: l.filter((x) => !g.pan.rivals.includes(x.i)).length },
        miss: need([[g.pan.phase === 'play', '패를 고르는 중이 아니다'], [l.length >= 1, '고를 부른 백귀가 없다'], [l.every((x) => x.score >= WIN), '날 점수가 아닌데 고를 불렀다'], [l.some((x) => d.some((y) => y.i === x.i && y.go > 0)), '고를 부른 백귀가 위험 목록에 없다'], [g.pan.hand.length >= 3, '손패가 적다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`백귀고-${s}`, { maxRound: 4 })) if (at === 'play' && g.pan.hand.length >= 3 && g.alive.some((x) => x.go > 0)) best.offer(g, null, `시드 백귀고-${s} · ${g.round}라운드 ${g.pan.turn}턴 뒤`, g.alive.filter((x) => x.go > 0 && !g.pan.rivals.includes(x.i)).length * 8 + Math.min(40, g.aliveCount) / 5 + Math.min(5, held(g).length) - Math.abs(g.pan.floor.length - 9));
        if (best.b && !best.b.miss.length && now() - t0 > 8000) break;
      }
    },
  },

  reask: {
    title: '고 뒤 1점', words: [/goStep/],
    test(g) {
      const own = g.score().own, up = own - g.pan.lastGoScore;
      return { want: { round: g.round, alive: g.aliveCount, go: g.pan.go, last: g.pan.lastGoScore, own }, miss: need([[g.pan.phase === 'gostop', '고·스톱 순간이 아니다'], [g.pan.go >= 1, '고를 부른 적이 없다'], [up === 1, `앞의 고보다 ${up}점 올랐다 (1점이어야 한다)`], [g.canStop(), '스톱할 수 없다'], [g.pan.hand.length >= 2, '손패가 적다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`한점-${s}`, { maxRound: 4, goLimit: 3 })) if (at === 'gostop' && g.pan.go >= 1) best.offer(g, { act: 'stop' }, `시드 한점-${s} · ${g.round}라운드`, g.pan.go * 3 + g.pan.hand.length + Math.min(40, g.aliveCount) / 5);
        if (best.b && !best.b.miss.length && now() - t0 > 6000) break;
      }
    },
  },

  outsider: {
    title: '셋 밖의 위험', words: [/ghostLines/],
    test(g) {
      const l = g.pan.phase === 'play' ? g.dangers().filter((d) => !d.front && d.level === 2) : [];
      return { want: { round: g.round, alive: g.aliveCount, who: l.slice(0, 4).map((d) => `${g.ghosts[d.i].name} ${g.ghosts[d.i].score}점 ${Math.round(d.p1 * 100)}%`) }, miss: need([[g.pan.phase === 'play', '패를 고르는 중이 아니다'], [l.length >= 1, '앞선 셋 밖에 다음 차례에 날 백귀가 없다'], [l.some((d) => d.p1 >= 0.1), '확률이 10%에 못 미친다'], [g.pan.hand.length >= 3, '손패가 적다']]) };
    },
    find(until, best) {
      const t0 = now(); for (let s = 0; now() < until; s++) {
        for (const { g, at } of drive(`셋밖-${s}`, { maxRound: 4 })) if (at === 'play' && g.pan.hand.length >= 3 && g.alive.some((x) => x.score >= WIN && !g.pan.rivals.includes(x.i))) best.offer(g, null, `시드 셋밖-${s} · ${g.round}라운드 ${g.pan.turn}턴 뒤`, Math.min(40, g.aliveCount) / 5 + Math.min(5, held(g).length) - Math.abs(g.pan.floor.length - 9));
        if (best.b && !best.b.miss.length && now() - t0 > 8000) break;
      }
    },
  },

  lend: {
    title: '할머니의 도움', words: [/helpLend|_helpCard/],
    test(g) {
      const l = g.pan.hand.filter((c) => c.lent); return { want: { round: g.round, help: !!g.help, lent: l.map((c) => c.name), hand: g.pan.hand.length }, miss: need([[g.pan.phase === 'play' && !g.pan.turn, '첫 차례가 아니다'], [g.round === 1, '첫 판이 아니다'], [!!g.help, '돕는 런이 아니다'], [l.length === 1, `빌린 패 ${l.length}장 (1장)`]]) };
    },
    find(until, best) { for (let s = 0; s < 40 && now() < until; s++) for (const { g, at } of drive(`도움-${s}`, { maxRound: 1, opts: { wins: 0, runs: 1 } })) if (at === 'play' && !g.pan.turn) best.offer(g, null, `시드 도움-${s}`, -Math.abs(g.pan.floor.length - 8)); },
  },

  lead: {
    title: '길잡이패', words: [/_pickLead/], hold: true, // 불러오면 첫 손에 길잡이패가 있다. next 의 패를 누르면 같은 묶음의 보너스를 불러온다
    test(g, next) {
      const l = g.pan.hand.filter((c) => c.first), c = clone(g), evs = l.length === 1 ? c.playCard(l[0].uid) : [], d = evs.filter((e) => e.t === 'bonusDraw' && e.call), called = evs.filter((e) => e.t === 'bonus' && e.called);
      return { want: { round: g.round, alive: g.aliveCount, lead: g.lead, name: l.map((x) => x.name).join(), hand: g.pan.hand.length, own: (g.bonusDeck || []).length, talismans: held(g).length, call: d.map((e) => e.call).join(), called: called.map((e) => e.card.name).join(), links: evs.filter((e) => e.t === 'link').length },
        miss: need([[g.pan.phase === 'play' && !g.pan.turn, '첫 차례가 아니다'], [g.round >= 2, '첫 라운드다'], [l.length === 1 && l[0].id === g.lead, `첫 손의 길잡이패 ${l.length}장 (1장)`], [!g.pan.hand.some((x) => x.lent), '빌린 패가 함께 있다'], [d.length === 1 && d[0].call === 'group' && called.length === 1, `같은 묶음을 부르지 않는다 (${d.map((e) => e.call).join() || '없음'})`], [c.pan.phase === 'play' && c.pan.turn === g.pan.turn && !c.over, '내고 나서 차례가 넘어간다'], [next && l[0] && next.uid === l[0].uid, '누를 패가 길잡이패가 아니다']]) };
    },
    find(until, best) {
      const LEADS = BONUS.filter((b) => b.first), PLAIN = BONUS.filter((b) => !b.first), t0 = now();
      for (let s = 0; now() < until; s++) {
        const lead = LEADS[s % LEADS.length], bonus = [...PLAIN.slice((s * 7) % 15, (s * 7) % 15 + 15).map((b) => b.id), lead.id];
        for (const { g, at } of drive(`길잡이-${s}`, { maxRound: 3, opts: { wins: 5, runs: 9, bonus } })) if (at === 'play' && !g.pan.turn && g.round >= 2) { const l = g.pan.hand.find((c) => c.first); if (l) best.offer(g, { uid: l.uid }, `시드 길잡이-${s} · ${g.round}라운드 첫 차례`, -Math.abs(g.pan.floor.length - 8) - Math.abs(held(g).length - 3) - Math.max(0, g.pan.hand.filter((c) => c.bonus).length - 2)); }
        if (best.b && !best.b.miss.length && now() - t0 > 5000) break;
      }
    },
  },

  settle9: {
    title: '부적 9장 정산',
    test(g) {
      const n = held(g).length, sc = g.score(), pv = g.stopPreview(); const fired = sc.steps ? new Set(sc.steps.filter((x) => x.tuid != null).map((x) => x.tuid)).size : null;
      return { want: { talismans: n, slots: g.slots, fired, steps: sc.steps && sc.steps.length, base: sc.base, mult: sc.mult, total: sc.total, sum: pv.sum, bankrupt: pv.bankrupt, go: g.pan.go },
        miss: need([[g.pan.phase === 'gostop' && g.canStop(), '스톱할 수 있는 순간이 아니다'], [n === 9, `부적 ${n}장 (9장)`], [g.slots === undefined || g.slots === 9, `부적 칸 ${g.slots} (9칸)`], [fired === null || fired >= 6, `발동한 부적 ${fired}장 (6장 이상)`]]) };
    },
    /** 아홉 칸은 혼 계약서(+2)와 영구 강화 두 번(+2)이 있어야 열린다. 그 상태를 엔진 함수로 만들고 판은 봇이 둔다 */
    find(until, best) {
      const pool = ['foxbead', 'hellabacus', 'fullmoon', 'loom', 'antler', 'bat', 'compound', 'gravekeeper', 'heartdrum', 'birdcage', 'raincoat', 'goldsamjae', 'incense', 'threads', 'janggu', 'knot', 'kingseal', 'abacus', 'jakdu', 'gorush', 'whiteskin', 'lonesurvivor', 'season', 'thindeck'].filter((id) => KNOWN.has(id));
      const order = (id) => ({ foxbead: 0, hellabacus: 0, fullmoon: 0, loom: 0, antler: 0, bat: 1, compound: 1, gravekeeper: 1, heartdrum: 1, birdcage: 1, raincoat: 1, season: 1 }[id] ?? 2);
      for (let s = 0; now() < until && s < 900; s++) {
        let g0 = null; for (const { g, at } of drive(`정산-${s}`, { maxRound: 1, opts: { perma: { p_slot: 2 } } })) if (at === 'shop' && !g.over) { g0 = clone(g); break; }
        if (!g0) continue;
        if (g0.talismans) g0.talismans = []; else g0.relics = [];
        const rest = pool.map((id, i) => [((s * 7919 + i * 104729) % 1009) / 1009, id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
        const first = KNOWN.has('soulbond') ? ['soulbond'] : []; const ids = [...first, ...rest.slice(0, 9 - first.length).sort((a, b) => order(a) - order(b))];
        ids.forEach((id, i) => give(g0, id, i === 2 ? 'foil' : i === 4 ? 'holo' : i === 7 ? 'jusa' : null));
        g0.startRound(); if (g0.over) continue; g0.chooseFight(); let t = 0;
        while (g0.pan.phase !== 'ended' && !g0.over && t++ < 60) {
          if (g0.pan.phase === 'play') g0.playCard(botPickCard(g0).uid);
          else { if (g0.canStop() && g0.pan.go >= 1) { const sc = g0.score(); best.offer(g0, { act: 'stop' }, `시드 정산-${s} · 부적 ${ids.join('·')}`, (sc.steps ? new Set(sc.steps.filter((x) => x.tuid != null).map((x) => x.tuid)).size * 10 + sc.steps.length : sc.lines.length + sc.mults.length) + g0.pan.go * 2 + Math.min(40, g0.stopPreview().bankrupt) - (g0.stopPreview().bankrupt >= g0.aliveCount ? 25 : 0)); } g0.go(); }
        }
      }
    },
  },
};

// ───────────────────────── 읽기 · 확인 · 쓰기 ─────────────────────────
export const sceneFile = (name) => path.join(DIR, `${name}.json`);
export function readScene(name) { try { return JSON.parse(fs.readFileSync(sceneFile(name), 'utf8')); } catch { return null; } }
/** 저장된 장면을 지금 엔진으로 다시 불러 조건을 확인한다 */
export function checkScene(name) {
  const s = readScene(name); if (!s) return { name, ok: false, miss: ['장면 파일이 없다'] };
  try {
    const g = Game.load(s.save); if (!g) return { name, ok: false, miss: ['지금 엔진이 이 저장본을 읽지 못한다'] };
    const t = judge(name, g, s.play || s.next); const drift = [];
    for (const [k, v] of Object.entries(s.want)) if (JSON.stringify(t.want[k]) !== JSON.stringify(v)) drift.push(`${k} ${JSON.stringify(v)} → ${JSON.stringify(t.want[k])}`);
    return { name, ok: !t.miss.length, stale: s.engine !== engineStamp(), miss: t.miss, drift, want: t.want };
  } catch (e) { return { name, ok: false, miss: ['엔진 오류: ' + e.message] }; }
}

function build(name, budget) {
  const t0 = now(); const best = new Best(name); SCENES[name].find(t0 + budget * 1000, best);
  if (!best.b) return { name, ok: false, sec: (now() - t0) / 1000, tried: best.n, miss: ['후보가 하나도 없다'] };
  // 못 채운 것으로 멀쩡한 옛 장면을 덮어쓰지 않는다
  if (best.b.miss.length && fs.existsSync(sceneFile(name))) { const old = checkScene(name); if (old.ok) return { name, ok: !old.stale, stale:old.stale, kept: true, sec: (now() - t0) / 1000, tried: best.n, miss: [], want: old.want, how: old.stale ? '이전 엔진의 장면을 보존했다. 생성 시간을 늘려 다시 찾아야 한다' : '새로 찾지 못해 조건이 맞는 현행 장면을 그대로 둔다' }; }
  const b = best.b; const out = { v: 1, name, title: SCENES[name].title, how: b.how, engine: engineStamp(), made: new Date().toISOString(), met: !b.miss.length, miss: b.miss, play: SCENES[name].hold ? null : b.play, ...(SCENES[name].hold ? { next: b.play } : {}), want: b.want, save: JSON.parse(b.save) };
  fs.mkdirSync(DIR, { recursive: true }); const tmp = sceneFile(name) + `.${process.pid}.tmp`; fs.writeFileSync(tmp, JSON.stringify(out)); fs.renameSync(tmp, sceneFile(name));
  return { name, ok: out.met, sec: (now() - t0) / 1000, tried: best.n, miss: out.miss, want: out.want, how: out.how };
}

if (!isMainThread && workerData && workerData.makeScene) {
  let r; try { r = build(workerData.makeScene, workerData.budget); } catch (e) { r = { name: workerData.makeScene, ok: false, miss: ['엔진 오류: ' + (e.stack || e.message)] }; }
  parentPort.postMessage(r);
} else if (isMainThread && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2); const opt = (k) => { const i = args.indexOf(k); return i < 0 ? null : args[i + 1]; };
  const names = (opt('--only') || Object.keys(SCENES).join(',')).split(',').filter((n) => SCENES[n] || (console.error('모르는 장면:', n), false));
  const print = (r) => console.log(`${r.ok ? '됨  ' : '모자람'} ${SCENES[r.name].title.padEnd(9, ' ')} ${r.sec != null ? r.sec.toFixed(1) + '초 · 후보 ' + r.tried : r.stale ? '엔진이 바뀜' : '최신'} ${r.miss.length ? '· ' + r.miss.join(', ') : ''}${r.drift && r.drift.length ? ' · 값이 달라짐: ' + r.drift.join(', ') : ''}\n       ${JSON.stringify(r.want || {})}${r.how ? '\n       ' + r.how : ''}`);
  for (const n of names.slice()) if (!inEngine(n)) { console.log(`건너뜀 ${SCENES[n].title} · 엔진에 아직 없다`); names.splice(names.indexOf(n), 1); }
  let bad = 0;
  if (args.includes('--check')) for (const n of names) { const r = checkScene(n); print(r); if (!r.ok || r.stale) bad++; }
  else await Promise.all(names.map((n) => new Promise((res) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: { makeScene: n, budget: +(opt('--budget') || 20) } }); w.on('message', (r) => { print(r); if (!r.ok) bad++; }); w.on('error', (e) => { bad++; console.log('오류', n, e.message); }); w.on('exit', res); })));
  process.exitCode = bad ? 1 : 0;
}
