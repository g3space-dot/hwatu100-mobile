// 보너스패 능력의 연출. 패마다 만들지 않고 행동 부품(data/bonus.js 의 DO)마다 하나씩 둔다. 패가 100종이 되어도 이 표만으로 돈다.
// events.js 가 엔진 이벤트(bonusDraw · bonusMult · toss …)를 부품 이름으로 바꿔 부른다. e.by 는 그 일을 부른 보너스나 부적이다. 새 행동은 PARTS 에 한 줄, events.js 에 한 줄이면 된다
import { $, $$, el, fmt, stage, art, vfx, audio, game, meta, spd, lrect, shake, flash } from '../core.js?v=r351';
import { DO, BONUS_BY_ID } from '../data/bonus.js?v=r351';
import { stealReview } from '../stealReview.js?v=r351';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r351';
import { gEls, view, heldPi, talismanPt, renderCaps, renderScore, updateGhosts, setLiveScore } from './view.js?v=r351';
import { pop, roll, kick, still } from './overlays.js?v=r351';
import { bonusCard } from '../ui/bonuscard.js?v=r351';
import { tierOf, drain } from './gut.js?v=r351';

const TYPE = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
/** 내 보너스 더미의 자리. 아직 없으면 손패의 오른쪽 곁 */
export function pilePt() { const n = $('#bonus-pile'), r = n && lrect(n); return r && r.w ? { x: r.cx, y: r.cy, node: n } : { x: 968, y: 648, node: null }; }
/** 이번 연쇄로 거둔 것. 도중부터 본 연쇄(이어하기)는 합을 모르므로 whole 이 꺼진다 */
export const newTally = (pan, n) => ({ pan, n, whole: n <= 1, pi: 0, steal: 0, plus: 0, x: 1, nyang: 0, bound: 0 });

/** K: events.js 가 빌려주는 도구 { S, H, nap, later, piPt, nyPt, ghostPt, cellFlash, popAt } */
/** 강탈 소리(audio.steal)가 떨어지는 때(ms). 피가 많을수록 늦고 무겁다 */
export const landAt = (n) => 420 + 4 * Math.min(100, n);
export function bonusFx(K) {
  const { S, H, nap, durationMs, later, piPt, nyPt, ghostPt, cellFlash, popAt } = K, gold = (a, b, o = {}) => vfx.stream('soul', a, b, { dur: 200, size: 20, tint: 'gold', clear: false, ...o });
  const sum = (k, v) => { if (S.tally) S.tally[k] += v; };
  /** 더미가 한 번 튀며 빛난다 */
  const wake = () => { const p = pilePt(); vfx.ring?.(p.x, p.y, 120, 'gold'); p.node?.animate([{ filter: 'brightness(2)', scale: 1.14 }, { filter: 'none', scale: 1 }], { duration: 240 / spd(), easing: 'ease-out' }); return p; };
  const pull = async (d, c, word) => { c.say(`${word} +${d.n || d.cards?.length || 1}`, 'jokbo'); if (word === '보너스') gold(c.at, wake(), { dur: 150 }); await nap(60 * c.q); for (const x of d.cards || []) await H._draw(x, c.q * 0.85); };
  /** 배수 칸으로 기운이 꽂히고 칸이 튄다 */
  const mult = async (d, c, text, next) => {
    const r = still('#score-live .chip-mult'), to = { x: r.cx, y: r.cy }, big = d.act === 'x'; c.say(text, big ? 'jokbo big' : 'jokbo'); for (let k = 0; k < (big ? 7 : 4); k++) gold({ x: c.at.x + (k - 3) * 12, y: c.at.y }, to, { delay: k * 14, dur: 190 * c.q + 60, size: 20 + (big ? 8 : 0) }); await nap(190 * c.q + 50);
    if (S.track) H._land(); else if (S.sc) { S.sc = { ...S.sc, mult: d.mult ?? next(S.sc.mult || 1) }; setLiveScore(S.sc.base, S.sc.mult); } if (big) audio.xmult(c.L, true); else audio.plus(c.L); vfx.ring?.(to.x, to.y, big ? 210 : 140, 'gold'); if (big) { vfx.explosion(to.x, to.y, 150); shake(); } await nap(70 * c.q);
  };
  const PARTS = {
    draw: (d, c) => pull(d, c, '보너스'), card: (d, c) => pull(d, c, '화투'),
    /** 더미를 뒤적이다 한 장이 뽑혀 나온다 */
    async seek(d, c) { const p = pilePt(); for (let k = 0; k < 3; k++) later(k * 45 * c.q, () => { audio.flip(false); vfx.ring?.(p.x, p.y, 70 + k * 30, 'gold'); }); await nap(130 * c.q); await pull(d, c, '보너스'); },
    /** 쓴 패가 뒷면으로 돌아누워 더미로 간다 */
    async back(d, c) {
      const p = pilePt(), n = d.n || 1; c.say(`더미 +${n}`, 'guard'); audio.whoosh();
      for (let k = 0; k < Math.min(n, 5); k++) { const f = el('div', 'flycard'); Object.assign(f.style, { left: c.at.x - 37 + 'px', top: c.at.y - 55 + 'px', width: '74px', height: '111px', backgroundImage: `url('${art('assets/cards/back.png')}')` }); stage.appendChild(f); const x = p.x - c.at.x, y = p.y - c.at.y; f.animate([{ transform: 'scale(.1, 1)' }, { transform: `translate(${x * 0.3}px, ${y * 0.3 - 70}px) scale(1)`, offset: 0.35 }, { transform: `translate(${x}px, ${y}px) rotate(200deg) scale(.45)` }], { duration: (300 * c.q) / spd(), delay: (k * 60 * c.q) / spd(), easing: 'ease-in', fill: 'both' }); setTimeout(() => f.remove(), ((300 + k * 60) * c.q) / spd() + 20); }
      await nap((250 + Math.min(n, 5) * 60) * c.q); wake(); audio.tack(c.L);
    },
    /** 앞 보너스가 다시 듣는다: 거울이 그 패를 비추고, 그 패가 바닥에 없으면 허상이 거울에서 갈라져 나온다. 뒤따르는 일에는 "한 번 더"가 붙는다 */
    async again(d, c) {
      const b = BONUS_BY_ID[d.id], s = S.src.get(d.id), n = s && $(`#floor .card[data-uid="${s.uid}"]`); S.echo = { id: d.id, by: d.by }; c.say(`${b ? b.name : '앞 보너스'}, 한 번 더!`, 'jokbo big'); audio.gong(1); vfx.ring?.(c.at.x, c.at.y, 260, 'purple');
      if (n) { const r = lrect(n), p = { x: r.cx, y: r.cy }; for (let k = 0; k < 5; k++) vfx.stream('soul', c.at, p, { delay: k * 20, dur: 180, size: 22, clear: false }); await nap(200 * c.q); n.style.zIndex = 30; n.animate([{ filter: 'none', scale: 1 }, { filter: 'brightness(2.2) hue-rotate(200deg)', scale: 1.28, offset: 0.4 }, { filter: 'none', scale: 1 }], { duration: (380 * c.q) / spd() }); vfx.ring?.(p.x, p.y, 210, 'gold'); await nap(150 * c.q); return; }
      if (b) for (const v of [-1, 1]) { const f = el('div', 'flycard bonus-echo'); f.style.cssText = `left:${c.at.x - 37}px;top:${c.at.y - 55}px;width:74px;height:111px`; f.appendChild(bonusCard(b.id, { size: 74 })); stage.appendChild(f); f.animate([{ transform: 'scale(1)', opacity: 0.9 }, { transform: `translate(${v * 96}px, -34px) scale(1.25)`, opacity: 0.85, offset: 0.5 }, { transform: 'scale(1.1)', opacity: 0 }], { duration: (380 * c.q) / spd(), easing: 'ease-in-out', fill: 'both' }); setTimeout(() => f.remove(), (380 * c.q) / spd() + 20); }
      await nap(330 * c.q); vfx.ring?.(c.at.x, c.at.y, 200, 'gold');
    },
    /** 손패가 저 혼자 들썩인다. 나가는 모습은 뒤따르는 그 패의 이벤트가 보인다 */
    async toss(d, c) {
      const us = (d.cards || d.uids || []).map((x) => x?.uid ?? x); c.say('저절로!', 'jokbo'); audio.whoosh();
      for (const u of us) { const n = $(`#hand .card[data-uid="${u}"]`); if (!n) continue; const t = n.style.transform, r = lrect(n); gold(c.at, { x: r.cx, y: r.cy }, { dur: 130 }); n.style.zIndex = 40; n.animate([{ transform: t }, { transform: `translateY(-34px) ${t} rotate(-7deg)`, filter: 'brightness(1.6)', offset: 0.4 }, { transform: `translateY(-46px) ${t} rotate(6deg) scale(1.1)`, filter: 'brightness(1.9)' }], { duration: (230 * c.q) / spd(), easing: 'ease-out' }); }
      await nap(210 * c.q);
    },
    /** 연쇄 속의 강탈: 현판 없이 피만 연달아 쏟아진다. 여러 번이면 겹쳐서 몰아친다 */
    async steal(d, c) {
      const l = d.steals || [], box = $('#cap-pi'), t = piPt(); if (!l.length) { c.say('강탈!', 'jokbo big'); await nap(120 * c.q); return; }
      $('#storm-score').textContent='보너스패로 피 강탈 중';
      stage.classList.add('storming'); box.classList.add('hot'); let got = 0, arrives = 0; const pan = game?.pan;
      try {
        for (let j = 0; j < l.length; j++) {
          if (game?.pan !== pan) return;
          const e = l[j], from = view.pi, n = Math.max(0, e.total || 0); c.say(l.length > 1 ? `강탈 ${j + 1}번!` : '강탈!', 'jokbo big'); if (!n) { pop('뜯을 피가 없다', t.x, t.y - 74, 'red'); await nap(120 * c.q); continue; }
          const h=stealReview([e]);
          $('#storm-score').textContent=h?'피 '+fmt(h.pi)+'장 → '+(h.base?fmt(h.base)+'점':'1점까지 '+(10-h.pi)+'장'):'보너스패로 피 강탈 중';
          got += n; sum('steal', n); const landMs=durationMs(landAt(n)); arrives=performance.now()+landMs; audio.steal(Math.min(100, n),landMs); vfx.ring?.(c.at.x, c.at.y, 260 + j * 60, 'red'); const step = Math.max(1, Math.ceil(e.hits.length / 60)), w = 170 * c.q, T = tierOf(S.chain || 1); let land = 0;
          const sources=e.hits.map(h=>ghostPt(h.i));
          const stride=Math.max(1,Math.ceil(e.hits.length/28)), low = !!meta.settings.lowSpec;
          e.hits.forEach((h, k) => { const p=sources[k], accent=(k+j)%stride===0;
            if(!low && accent&&meta.settings.flash)cellFlash(h.i);
            if(!low && accent)drain(h.i); /* 깊은 연쇄일수록 줄기가 굵고 겹겹이며, 백귀가 피 칸 쪽으로 끌려온다 */ if (!low && accent && T >= 2 && meta.settings.shake) { const D = Math.hypot(t.x - p.x, t.y - p.y) || 1, f = 3 + T * 3; gEls[h.i]?.animate([{ translate: '0 0' }, { translate: `${((t.x - p.x) / D) * f}px ${((t.y - p.y) / D) * f}px`, offset: 0.35 }, { translate: '0 0' }], { duration: 320 / spd(), easing: 'ease-out' }); } if (T >= 3 && j === 0 && k % (T > 3 ? 3 : 5) === 0) vfx.stream('pi', p, t, { delay: 90 + Math.random() * w, dur: 190 + 190 * c.q, size: 30, bend: 0.34 }); if (k % step === 0) vfx.stream('pi', p, t, { delay: Math.random() * w, dur: 170 + 190 * c.q, size: 18 + T + Math.min(14, h.n * 2), onDone: () => { if (++land % 4 === 0) audio.soulHit(land + j * 12); } }); });
          shake(n >= 60); const pi = e.pi == null ? from + n : e.pi - heldPi(); await nap(130 + 130 * c.q); if (game?.pan !== pan) return;
          roll($('.cap-head b', box), from, pi, 150 + 130 * c.q); view.pi = pi; S.stolen += Math.max(0, pi - from) / (game.pan?.piX || 1); H._sum(got, 10 + l.length, 9 + j); H._chainPi(); await nap(90 * c.q); if (game?.pan !== pan) return;
          if (e.score) { S.sc = e.score; renderScore(e.score); }
          if (from < 100 && pi >= 100) { audio.jokbo(); pop('피 백 장!', 640, 430, 'jokbo big'); }
        }
        if (got) later(Math.max(0, arrives-performance.now())*spd(), () => { if (game?.pan!==pan) return; audio.slap(0.9); vfx.explosion(t.x, t.y, 150 + Math.min(200, got)); vfx.ring?.(t.x, t.y, 230 + Math.min(200, got), 'gold'); vfx.burst(t.x, t.y, 12, 'soul', 18); }); /* 연쇄는 기다리지 않는다 */ await nap(110 * c.q);
      } finally {
        box.classList.remove('hot'); stage.classList.remove('storming');
        if (game?.pan === pan) { renderCaps(); updateGhosts(); }
        later(520, () => $('#bonus-sum')?.remove());
      }
    },
    /** 연쇄 숫자 밑에 불씨가 붙어 다음 패를 기다린다 */
    async nextPi(d, c) { S.next = { pan: game.pan, x: d.x || 2 }; c.say(`다음 피 ×${fmt(S.next.x)}`, 'red'); audio.talisman?.(c.L + 2); const b = $('#chain-num'); if (b) { const r = lrect(b); b.dataset.next = `다음 피 ×${fmt(S.next.x)}`; for (let k = 0; k < 4; k++) vfx.stream('pi', c.at, { x: r.cx, y: r.cy + 30 }, { delay: k * 25, dur: 170, size: 24, clear: false }); } await nap(150 * c.q); },
    plus: (d, c) => { const v = d.n || 0; sum('plus', v); return mult(d, c, `+${fmt(v)}배`, (m) => m + v); },
    x: (d, c) => { if (S.tally) S.tally.x *= d.x || 1; return mult(d, c, `×${fmt(d.x || 1)}`, (m) => m * (d.x || 1)); },
    async nyang(d, c) {
      const p = nyPt(), h = $('#hud-nyang'), pan = game.pan;
      const { walletBefore: from, walletAfter: to } = d;
      const known = Number.isSafeInteger(from) && Number.isSafeInteger(to) && to >= from;
      const v = known ? to - from : d.got ?? d.n ?? 0;
      sum('nyang', v);
      c.say(`+${v.toLocaleString('ko-KR')}냥`, 'jokbo');
      for (let k = 0; k < 9; k++) vfx.stream('coin', c.at, p, { delay: k * 16, dur: 230, size: 17, clear: false });
      audio.coin(c.L);
      await nap(200 * c.q);
      if (known && from !== to && game?.pan === pan) roll(h, from, to, 240);
      vfx.ring?.(p.x, p.y, 90, 'gold');
      await nap(50 * c.q);
    },
    /** 그 갈래의 칸에 한 장으로 꽂힌다 */
    /** 노리던 백귀가 잠든다 */
    async calm(d, c) { const l = d.ids || (d.i != null ? [d.i] : []); c.say('쉬어라!', 'guard big'); audio.freeze?.(0.35); for (const i of l.slice(0, 8)) for (let k = 0; k < 4; k++) gold(c.at, ghostPt(i), { delay: k * 22, size: 22 }); await nap(210 * c.q); for (const i of l) { const p = ghostPt(i), n = gEls[i]; vfx.ring?.(p.x, p.y, 150, 'purple'); cellFlash(i, 'brightness(.35)'); if (n) { n.classList.remove('warn', 'warn2'); kick(n, 'snapped'); later(700, () => n.classList.remove('snapped')); } } if (l.length) popAt('잠들었다', ghostPt(l[0]), 46, 'guard ink'); await nap(90 * c.q); },
  };
  /** 부른 것이 어디 있나: 바닥에 깔린 보너스, 부적 줄의 부적, 둘 다 아니면 마지막 자리 */
  function src(by) {
    const s = S.src.get(by), n = s && $(`#floor .card[data-uid="${s.uid}"]`); if (n) { const r = lrect(n); return { at: { x: r.cx, y: r.cy }, node: n, uid: s.uid, name: s.name }; }
    const t = (game.talismans || []).find((x) => x.id === by); if (t) return { at: talismanPt(t.uid), tali: true, name: TALISMAN_BY_ID[by]?.name };
    if (S.echo && S.echo.id === by && S.echo.by !== by) return { ...src(S.echo.by), name: BONUS_BY_ID[by]?.name }; return { at: S.at, name: BONUS_BY_ID[by]?.name };
  }
  /** 한 가지 일을 보인다. 방금 낸 패가 한 일이면 글만, 앞서 낸 패나 부적이 불렀으면 그 이름을 앞에 붙이고 그것이 빛난다 */
  async function play(act, e, more = {}) {
    const d = { ...e, ...more, act }, a = src(e.by), top = [...S.src.values()].at(-1), echo = S.echo && S.echo.id === e.by && act !== 'again', far = a.tali || (a.uid != null && top && a.uid !== top.uid), k = S.say++, n = Math.max(1, S.chain || 1);
    const x = Math.max(340, Math.min(940, a.at.x - (k % 2 ? 235 : 0))), y = a.tali ? 236 : Math.min(566, a.at.y + 92), tag = echo ? '한 번 더 · ' : far && a.name ? `${a.name} · ` : '';
    if (far && a.node) { a.node.animate([{ filter: 'brightness(2.2)', scale: 1.2 }, { filter: 'none', scale: 1 }], { duration: 360 / spd() }); vfx.ring?.(a.at.x, a.at.y, 170, 'gold'); }
    const c = { at: a.at, q: S.rush || 1, L: Math.min(n, 12), say: (t, cls = '') => pop(tag + t, x, y, cls) }, f = PARTS[act]; if (f) await f(d, c); else { c.say(DO[act]?.name || '', 'jokbo'); vfx.ring?.(c.at.x, c.at.y, 180, 'gold'); await nap(120 * c.q); }
  }
  /** 연쇄가 끝났다: 거둔 것을 한 번 크게. 수는 화면이 정말 보여 준 것만 더한다 */
  const reap = (t) => { const pi = t.pi + t.steal; return { pi, sub: [t.steal && t.pi ? `강탈 ${fmt(t.steal)}피` : '', t.plus ? `+${fmt(t.plus)}배` : '', t.x > 1 ? `×${fmt(Math.round(t.x * 100) / 100)}` : '', t.nyang ? `+${fmt(t.nyang)}냥` : '', t.bound ? `피 ${fmt(t.bound)}장은 묶였다` : ''].filter(Boolean).join(' · ') }; };
  return { play, reap, src };
}
