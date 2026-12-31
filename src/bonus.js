// 보너스패가 하는 일. Game 에 붙는 함수들이다. 패의 글과 숫자는 data/bonus.js 에 있다. (DOM 없음 · 브라우저/Node 공용)
import { BONUS, BONUS_BY_ID, isSplitBonus, BONUS_COST, CHAIN, SETS, chainMark } from './data/bonus.js?v=r345';
import { PUBLIC_BONUS, cardDef } from './data/cards.js?v=r345';
import { partsOf } from './data/growth.js?v=r345';
import { TV, TALISMAN_BY_ID } from './data/relics.js?v=r345';

/** 런 사이에 내놓는 보너스패 세 장. 등급별 가중치(일반 10 · 희귀 3.5 · 전설 1)와 단독 연쇄 극희소 가중치(soloWeight)를 적용한다. 맨 앞은 남은 것 중 가장 싼 보통 패, 맨 뒤 한 장은 길잡이패다 */
export function bonusStall(Rng, hashSeed, seed, owned = []) {
  const rng = new Rng(hashSeed(`보너스진열/${seed}`));
  const rw = { 1: 10, 2: 3.5, 3: 1 };
  const l = BONUS.filter((b) => !b.first && !owned.includes(b.id))
    .map((b) => ({ b, k: -Math.log(1 - rng.next() * 0.999999) / ((rw[b.rarity] || 1) * (b.soloChain ? CHAIN.soloWeight : 1)) }))
    .sort((a, b) => a.k - b.k).map((o) => o.b);
  if (l.length) {
    const low = Math.min(...l.map((b) => b.rarity));
    let k = l.findIndex((b) => b.rarity === low && !b.soloChain);
    if (k < 0) k = l.findIndex((b) => b.rarity === low);
    if (k > 0) l.unshift(...l.splice(k, 1));
  }
  const f = new Rng(hashSeed(`길잡이진열/${seed}`)).shuffle(BONUS.filter((b) => b.first && !owned.includes(b.id))), n = BONUS_COST.stall, few = Math.max(Math.min(1, f.length), n - l.length); return [...l.slice(0, n - Math.min(few, f.length)), ...f.slice(0, few)].map((b) => b.id);
}
export const BOT_CHAIN = { keep: 3, late: 4 };
/** engine.js 가 자기 도구를 넘겨주며 한 번 부른다 */
export function installBonus(Game, { CFG, Rng, hashSeed, piCount, cardValue, byMonth, calcScore }) {
  const DRAWS = new Set(['draw', 'seek', 'back']), isPub = (id) => id === PUBLIC_BONUS.id, TRICK = { jjok: '쪽!', ttadak: '따닥!', ppukEat: '뻑 먹기!', sseul: '판쓸!' };
  const actsOf = (b) => [...b.base, ...b.do];
  const M = {
    /** 모은 수가 n 이면 한 런에 몇 장이 섞이는가 */
    bonusRunOf(n) { return Math.min(n, CHAIN.run[0] + Math.floor(n * CHAIN.run[1])); },
    /** 이번 런의 길잡이패 하나. 모은 것 가운데 시드로 정한다. 첫 런에는 없고, 오늘의 도전은 모두가 같다 */
    _pickLead(owned) { const l = this.novice ? [] : BONUS.filter((b) => b.first && (this.mode === 'daily' || (owned || []).includes(b.id))); return l.length ? new Rng(hashSeed(`길잡이/${this.seed}`)).pick(l).id : null; },
    /** 이번 런에 섞을 보너스패를 고른다. 첫 런에는 없다. 오늘의 도전은 모은 것과 상관없이 모두가 같은 더미다 */
    _pickBonus(owned) {
      if (this.novice) return []; const pool = BONUS.filter((b) => !b.first && (this.mode === 'daily' || (owned || []).includes(b.id))).map((b) => b.id);
      const l = new Rng(hashSeed(`보너스더미/${this.seed}`)).shuffle(pool), n = this.bonusRunOf(pool.length), set = this.lead && BONUS_BY_ID[this.lead].set; if (!set) return l.slice(0, n);
      const kin = l.filter((id) => BONUS_BY_ID[id].set === set).slice(0, Math.ceil(n * CHAIN.lean)); return [...kin, ...l.filter((id) => !kin.includes(id))].slice(0, n); // 길잡이패가 있으면 자리의 절반쯤은 같은 묶음에서 먼저 채운다
    },
    /** 판을 열 때: 내 더미를 섞는다. 난수를 따로 굴려 화투 덱은 그대로다 */
    _bonusPile() { return new Rng(hashSeed(`보너스판/${this.seed}/${this.loop}/${this.round}/${this.overtime}/${this.stats.pans}`)).shuffle((this.bonusDeck || []).slice()); },
    /** 내 보너스가 한 자리에서 나올 확률. 이번 런에 많이 섞을수록 오른다. 화면은 이 값을 읽는다 */
    bonusOdds() { const n = (this.bonusDeck || []).length, o = CHAIN.odds; return n ? Math.min(o.top, (o.a + o.b * Math.min(n, o.cap)) * (1 + o.up * ((this.round || 1) - 1))) : 0; },
    /** 판을 열 때 손에 든 내 보너스의 수: 자리마다 한 번씩 굴린다. 요령 부적은 그 위에 더 얹는다 */
    _bonusOpenN(pile, seats, opening) {
      const r = new Rng(hashSeed(`보너스첫손/${this.seed}/${this.loop}/${this.round}/${this.overtime}/${this.stats.pans}`)), p = this.bonusOdds();
      let n = 0;
      for (let k = 0; k < seats; k++) if (r.next() < p) n++;
      const cap = Math.min(pile, Math.max(0, seats - 3)), extra = TV.handbell.hand * this.cnt('handbell');
      const count = Math.min(cap, n + extra);
      // 판을 연 그 순간 실제로 더 받은 장수만 남긴다. 도중에 요령을 얻거나 잃어도 이 기록은 그대로다.
      if (opening) Object.assign(opening, { drawn: Math.min(cap, n), bell: count - Math.min(cap, n), hasBell: extra > 0,
        drawRule: {pile,seats:Math.max(0,seats),p,cap,extra} });
      return count;
    },
    /** 이번 판에 할머니가 빌려주는 패의 아이디. 첫 세 라운드 + 아직 서툰 초보라면 익숙해질 때까지 보자기 계속 대여 (저승길 제외) */
    _helpCard() {
      const n = this.hunt ? this.stats.pans + 1 : this.round;
      if (this.loop || this.overtime) return null;
      if (n <= this._helpN()) return this._helpIds()[n - 1] || null;
      if (this.isStrugglingNovice?.() && !this.isFinal) return CFG.help[0];
      return null;
    },
    /** 이 런에서 차례로 빌려주는 패 */
    _helpIds() { const n = this._helpN(); return this.helpSoft ? Array(n).fill(CFG.helpLater[Math.min((+this.helpSoft || 1), CFG.helpLater.length) - 1]) : CFG.help.slice(0, n); },
    /** 첫 런의 맨 첫 판인가: 빌려줄 패를 처음부터 쥐여 주지 않고 helpLate 번째 차례에 건넨다 */
    _helpLate() { return !!this.novice && this.round === 1 && !this.loop && !this.overtime; },
    /** 판 도중에 건넨다. 이벤트는 처음에 쥐여 줄 때와 같은 helpLend 에 late 가 붙는다 */
    _helpGive(ev) { const p = this.pan, c = this._inst(p.lend); p.lend = null; p.hand = [...p.hand, c]; // 보너스는 손의 맨 끝에 놓인다
      ev.push({ t: 'helpLend', round: this.round, id: c.id, uid: c.uid, left: this._helpN() - this.round, late: true, turn: p.turn + 1, card: c }); },
    _helpN() { return this.help === true ? CFG.help.length : this.help || 0; },
    /** 할머니의 도움을 알린다: 빌려줬다(helpLend) · 도움이 끝났다(helpEnd, 마지막 도움 다음 라운드에 한 번) */
    _helpTell(ev, id, hand) {
      const n = this._helpN(), r = this.handNo; if (id) ev.push({ t: 'helpLend', round: r, id, uid: hand.find((c) => c.lent).uid, left: Math.max(0, n - r) });
      else if (this.help && !this.isStrugglingNovice?.() && !this.loop && !this.overtime && r === n + 1) ev.push({ t: 'helpEnd', round: r, id: this._helpIds()[n - 1], ids: this._helpIds(), left: 0 });
    },
    /** 그 차례의 뒤집기에서 내 보너스가 나오는가. 난수를 따로 굴려 화투는 그대로고, 거울은 같은 답을 미리 본다. 질 확률을 세는 베낀 판은 앞일을 엿보지 않고 새로 굴린다 */
    _bonusRoll(turn) { if (!this.pan.bonus.length) return false; if (this.yeomraP2?.stage === 'halmae') return true; const x = this._quick ? this.rng.next() : new Rng(hashSeed(`보너스뒤집기/${this.seed}/${this.loop}/${this.round}/${this.overtime}/${this.stats.pans}/${turn}`)).next(); return x < this.bonusOdds(); },
    /** 화투가 나올 때까지 덱을 뒤집는다. 그 사이에 나온 공용 보너스는 free 에 담긴다. 화투가 없으면 null */
    _popFlip(free) { const d = this.pan.deck; while (d.length) { const c = this._inst(d.pop()); if (!c.bonus) return c; free.push(c); } return null; },
    /** 덱에서 화투 한 장의 아이디. 공용 보너스는 맨 밑으로 돌린다 */
    _popId() { const d = this.pan.deck; for (let k = d.length; k > 0; k--) { const id = d.pop(); if (!isPub(id)) return id; d.unshift(id); } return null; },

    /** 그 조건이 지금 맞는가. ahead: 아직 내지 않은 패를 내면 맞는가 */
    _bonusOn(w, ahead = false) {
      const p = this.pan, k = ahead ? 1 : 0;
      switch (w.if) {
        case 'always': return true;
        case 'made': return calcScore(p, this.relics).ownKeys.includes(w.of);
        case 'chain': return p.chain + k >= w.n;
        case 'jjok': return !!p.jjokT;
        case 'count': return (w.of === 'pi' ? piCount(p) : p.cap[w.of].length) >= w.n;
        case 'bombed': return p.bombs > 0;
        case 'robbed': return p.steals > (p.steal0 || 0);
        case 'go': return p.go >= w.n;
        case 'danger': return this.alive.some((g) => g.warn > 0);
        case 'hand': return p.hand.filter((c) => !c.blank).length - k <= w.n;
        default: return false;
      }
    },
    /** 화면이 쓸 한 장의 상태: { ready 지금 내면 하는 일이 있는가, full 조건까지 다 맞는가, pi 지금 내면 들어올 피, text } */
    bonusInfo(uid) { const p = this.pan, c = p && p.hand.find((x) => x.uid === uid); if (!c || !c.bonus) return null; const b = BONUS_BY_ID[c.id], full = b ? this._bonusOn(b.when, true) : true; return { ready: full || b.base.length > 0, full, pi: this._bonusPi(c, 1), text: b ? b.text : '', own: !!c.own }; },
    /** 지금 터지면 들어올 피. 다섯 고리마다 한 단씩 는다. ahead 아직 세지 않은 그 패의 고리 */
    _bonusPi(card, ahead = 0) { const p = this.pan; return (card.piValue + CHAIN.tierPi * Math.floor((p.chain + ahead) / CHAIN.step)) * p.nextPi; },

    // ── 연쇄의 뼈대 ──
    // 고리는 패가 한 번 움직인 것이다: 화투가 저절로 나감(auto) · 보너스가 터짐(bonus) · 뒤집힌 패가 짝을 먹음(flip) · 내가 낸 패의 쪽·따닥·뻑 먹기·폭탄(play).
    // 강탈·배수·냥은 고리가 아니라 그 고리에 딸린 결과다. 할 일은 줄(q)을 서고, 방금 움직인 패가 부른 일을 먼저 한다.
    // 할 일 하나 = { act, n, by 부른 고리의 번호(0 내가 낸 패), src { src: bonus|talisman|card|mark, id, uid } }.
    // 판에 적는 배열은 언제나 새로 만들어 갈아 끼운다: 미리보기의 그림자가 진짜 판을 건드리지 않는다.
    /** 내 차례의 연쇄를 연다. 이미 열려 있으면 줄과 귀만 새것으로 간다(그림자가 진짜 것에 손대지 않게) */
    _chainOpen() {
      const p = this.pan; p.q = []; if (this._quick) this._chainMax(); if (p.chainOn) { p.ears = p.ears.map((e) => ({ ...e })); return; }
      Object.assign(p, { chainOn: 1, chain: 0, cur: null, heat: 0, burst: 0, jjokT: 0, twin: 0, perLink: 0, lay: [], log: [], piSeen: piCount(p), pi0: piCount(p), piLast: null, nyLast: null, rob0: p.stolenPi, ny0: this.nyang, bOnce: {}, ears: [] });
      for (const id of new Set(this.talismans.flatMap((t) => [t.id, ...partsOf(t.id)]))) {
        const left = this.talismanChainLimit(id);
        if (left <= 0) continue; // 조합 미성립 시 일반 연쇄 부적은 잠긴다
        for (const d of [].concat(TALISMAN_BY_ID[id]?.chain || [])) for (let k = this.cnt(id); k > 0; k--) p.ears.push({ on: d.on, every: d.every || 1, do: d.do, go: d.go || 0, cnt: 0, left, src: { src: 'talisman', id, uid: null } }); // 부적의 귀(relics.js 의 chain)
      }
      this._ring(null, 'start', 1, 0);
    },
    /** 그 묶음을 내가 몇 장 가졌는가: 이번 런에 섞인 보너스와 붙인 부적. 화면도 이것을 읽는다 */
    setCount(set) { const n = set ? [this.lead, ...(this.bonusDeck || [])].filter((id) => BONUS_BY_ID[id]?.set === set).length + this.talismans.filter((t) => TALISMAN_BY_ID[t.id]?.link?.set === set).length : 0; return n; },
    /** 귀 하나가 한 차례에 몇 번까지 듣는가. 같은 묶음이 2장 이상 조합되어야 연쇄가 열리고 모일수록 는다 */
    setTimes(set) { const n = this.setCount(set); return CHAIN.sets.reduce((a, [k, v]) => (n >= k ? v : a), 0); },
    /** 부적 id의 연쇄 발동 한도. 일반 연쇄 부적도 1장부터 1회 맛보기 연쇄 개방, 조합 성립 시 3→6→10→14회 폭증 · 극희소 단독 연쇄 부적(soloChain)은 1장부터 2회 발동 */
    talismanChainLimit(id) {
      const t = TALISMAN_BY_ID[id]; if (!t?.chain) return 0;
      const st = this.setTimes(t.link?.set), grpOn = !!(t.group && this.hasSet?.(t.group));
      if (t.soloChain) return Math.max(2, st ? st + 1 : 0, grpOn ? 3 : 0);
      return Math.max(1, st, grpOn ? 2 : 0);
    },
    /** 현재 연쇄 조합식(같은 묶음 2장 이상, 갈래 3세트, 또는 극희소 단독 연쇄 부적)이 성립했는가 */
    hasComboChain() {
      const need = CHAIN.comboMin || 2;
      if (Object.keys(SETS).some((s) => this.setCount(s) >= need)) return true;
      if (this.talismans.some((t) => !t.asleep && TALISMAN_BY_ID[t.id]?.soloChain)) return true;
      return this.talismans.some((t) => !t.asleep && t.id && TALISMAN_BY_ID[t.id]?.group && this.hasSet?.(TALISMAN_BY_ID[t.id].group));
    },
    /** 아직 기운이 남았는가. 고리가 tire 개 늘 때마다 모든 이어짐이 tired 배로 준다 */
    _lively() { const t = Math.floor(this.pan.chain / CHAIN.tire); return !t || this.rng.next() < Math.pow(CHAIN.tired, t); },
    /** 일이 k번 일어났다: 듣고 있던 귀가 할 일을 줄에 세운다 */
    _ring(ev, on, k = 1, by = this.pan.chain) {
      const p = this.pan; if (!p.chainOn || !k) return;
      for (const e of p.ears) if (e.on === on && p.go >= e.go) { e.cnt += k; while (e.cnt >= e.every) { e.cnt -= e.every; if (e.left <= 0 || !this._lively()) continue; e.left--; if (ev && e.src.src === 'talisman') this._fire(ev, e.src.id, 'card'); for (const d of [].concat(e.do)) p.q.push({ ...d, by, src: e.src }); } }
    },
    /** 한 차례의 천장. 질 확률을 세는 빠른 판은 짧게 끊고, 세 번째 차례부터는 연쇄 없이 돌린다(한 물음에 수천 수를 돌린다) */
    _chainMax() { if (!this._quick) return CHAIN.max; this._quickT ??= this.pan.turn; return this.pan.turn - this._quickT < 2 ? CHAIN.quickMax : 0; },
    /** 고리를 하나 잇는다. 돌려주는 값은 고리의 번호. 화면은 link 이벤트의 숫자를 그대로 읽는다(고리에 딸린 강탈·피·점수까지 이 하나에 담긴다) */
    _link(ev, kind, { by = 0, src = null, card, cards = null, from, takes = [], how, dry = false }) {
      const p = this.pan; if (!p.chainOn) return 0; if (p.chain >= this._chainMax()) return p.chain; this._linkClose(); const n = ++p.chain; if (n > p.chainTop) p.chainTop = n; if (n > (this.stats.bestChain || 0)) this.stats.bestChain = n;
      if (p.perLink) p.bPlus = Math.round((p.bPlus + p.perLink) * 100) / 100;
      let mark = dry ? null : chainMark(n); if (mark && !p.bonus.length && !p.bonusUsed.length) mark = mark.map((a) => (a === 'draw' ? 'steal' : a)); // 뽑을 보너스가 하나도 없으면 고비의 뽑기는 강탈이 된다
      if (mark) for (const act of mark) p.q.push({ act, n: 1, by: n, src: { src: 'mark', id: null, uid: null } });
      if (!this._quick) {
        const who = by || src ? { n: by, src: src?.src || 'play', id: src?.id || null, uid: src?.uid ?? null } : null;
        const e = { t: 'link', n, kind, by: who, card, cards: cards || [card], from, takes, how, draws: [], steal: null, pi: 0, nyang: 0, out: [], score: null, mark, tier: Math.floor(n / CHAIN.step), sum: null }; ev.push(e);
        p.cur = { e, pi: p.piLast ?? p.pi0, ny: p.nyLast ?? p.ny0, alive: this.alive.map((g) => g.i) }; p.log = [...p.log, { n, kind, how, by: who, id: card.id, from, ...(mark ? { mark } : {}) }];
      }
      if (!dry) this._ring(ev, 'chain', 1, n); return n;
    },
    /** 앞 고리의 숫자를 마저 적는다: 그 고리로 는 피와 냥, 쓰러진 백귀, 점수, 그때까지의 합 */
    _linkClose() {
      const p = this.pan, c = p.cur; if (!c) return; p.cur = null; const e = c.e, pi = piCount(p), sc = this.score(), on = new Set(this.alive.map((g) => g.i));
      e.pi = pi - c.pi; e.nyang = this.nyang - c.ny; e.out = c.alive.filter((i) => !on.has(i)); e.score = { base: sc.base, mult: sc.mult, total: sc.total, own: sc.own, mults: sc.mults }; /* mults 는 연출이 "폭탄 ×2" 처럼 배수가 뛴 까닭을 적을 때 읽는다 */ e.sum = this._chainSum(); p.piLast = pi; p.nyLast = this.nyang;
    },
    /** 이번 차례의 연쇄가 그때까지 번 것: pi 는 늘어난 피 · stolen 뺏은 피 · nyang 받은 냥 · plus, x 이번 판에 붙은 보너스 배수 */
    _chainSum() { const p = this.pan; return { pi: piCount(p) - p.pi0, stolen: (p.stolenPi - p.rob0) * p.piX, nyang: this.nyang - p.ny0, plus: p.bPlus, x: p.bX }; },
    /** 부적이 연쇄에 일을 보탠다: 줄에 세운다. 줄은 차례 끝(_bonusWake)이나 _chainRun 에서 돈다. 고리는 그 일로 패가 움직일 때 는다 */
    chainAdd(ev, id, acts, by = this.pan.chain) { const p = this.pan; if (!p.chainOn || this.over || p.phase !== 'play') return 0; for (const a of [].concat(acts)) p.q.push({ ...a, by, src: { src: 'talisman', id, uid: null } }); return 1; },

    /** 내가 낸 패의 일(engine.js 의 playCard 가 부른다): 쪽·따닥·뻑 먹기·폭탄이면 고리 하나 */
    _linkPlay(ev, kind, card, dry = false) {
      const p = this.pan; if (!p.chainOn || !['jjok', 'ttadak', 'ppukEat', 'bomb'].includes(kind)) return p.chain; const n = this._link(ev, 'play', { card, from: 'hand', how: kind, dry });
      if (kind === 'jjok') p.jjokT = 1; if (!dry && (kind === 'jjok' || kind === 'bomb')) this._ring(ev, kind, 1, n); return n;
    },
    /** 내가 낸 패로 먹은 것(engine.js 가 먹은 뒤 부른다. 못 먹었으면 cards 가 빈다): 갈래를 듣는 귀, 뒤집은 패를 듣는 귀 */
    _linkTook(ev, cards, flipKind, dry = false) { if (dry || !this.pan.chainOn) return; this._took(ev, cards); if (flipKind) this._ring(ev, 'flip'); if (['match', 'jjok', 'ttadak', 'sweep'].includes(flipKind)) this._ring(ev, 'match'); },
    _took(ev, cards) { for (const t of ['gwang', 'yeol', 'tti']) this._ring(ev, t, cards.filter((c) => c.type === t && c.month).length); },
    /** 강탈은 지금 고리에 딸린다. 다 털려 뺏을 피가 없으면 대신 이번 판에 +배가 붙는다. 부적 세트의 강탈에는 붙지 않는다(화면 글에 없는 덤이다). at 은 _steal 을 부르기 전의 ev.length */
    _linkSteal(ev, at, dry = false) {
      const p = this.pan, s = ev.slice(at).find((x) => x.t === 'steal'); if (!s || !p.chainOn) return; s.chain = p.chain;
      if (!s.total && s.kind !== 'set') { p.bPlus += CHAIN.dryPlus; ev.push({ t: 'bonusMult', by: null, dry: true, chain: p.chain, plus: CHAIN.dryPlus, total: { plus: p.bPlus, x: p.bX } }); }
      if (p.cur) { const L = p.cur.e, m = new Map((L.steal?.hits || []).map((h) => [h.i, h.n])); for (const h of s.hits) m.set(h.i, (m.get(h.i) || 0) + h.n); L.steal = { n: (L.steal?.n || 0) + 1, total: (L.steal?.total || 0) + s.total, hits: [...m].map(([i, n]) => ({ i, n })) }; }
      if (!dry) this._ring(ev, 'steal');
    },
    _rob(ev, kind, times = 1, dry = false) { for (let k = 0; k < times; k++) { const at = ev.length; this._steal(ev, kind, k > 0); this._linkSteal(ev, at, dry); } },

    /** 앞서 잰 뒤로 는 피를 귀에 알린다. 잰 자리(piSeen)를 옮기므로 같은 피를 두 번 세지 않는다 */
    _piRing(ev, dry) { if (dry) return; const p = this.pan, pi = piCount(p); if (pi > p.piSeen && !this.over && p.phase === 'play') this._ring(ev, 'pi', pi - p.piSeen); p.piSeen = pi; },
    /** 줄이 빌 때까지 돈다. 천장에 닿으면 남은 줄을 버린다 */
    _chainRun(ev, dry = false) {
      const p = this.pan; if (!p.chainOn || p.running) return; p.running = 1; this._piRing(ev, dry); // 내가 낸 패로 는 피는 줄이 비어 있어도 듣는다
      while (p.q.length) {
        if (this.over || p.phase !== 'play' || p.chain >= this._chainMax()) { p.q = []; break; }
        // 다른 연계부터 처리한 뒤, 실제로 내는 시점의 손패와 바닥을 다시 확인한다.
        const rank = job => {
          if (job.act === 'toss') return this._autoRank(this._tossChoices()[0]);
          if (job.act !== 'auto') return 0;
          const c = job.uid ? p.hand.find(x => x.uid === job.uid) : this._autoPick();
          return this._autoRank(c);
        };
        let at = 0, priority = p.q.length > 1 ? rank(p.q[0]) : 0;
        for (let k=1; priority && k < p.q.length; k++) {
          const next = rank(p.q[k]); if (next < priority) { at=k; priority=next; }
        }
        const [j] = p.q.splice(at,1), rest = p.q; p.q = []; this._chainDo(ev, j, dry);
        this._piRing(ev, dry);
        p.q.push(...rest);
      }
      p.running = 0; this._linkClose();
    },
    /** 할 일 하나. n 이 남으면 다시 세운다: 한 장이 부른 것까지 다 움직인 다음 둘째 장이 움직인다 */
    _chainDo(ev, j, dry) {
      const p = this.pan, { act, by, src } = j, id = src?.id || null, o = { by, src }, r = j.r || {}, more = () => { if (j.n > 1) p.q.push({ ...j, n: j.n - 1 }); }, mult = (e) => ev.push({ t: 'bonusMult', by: id, chain: by, ...e, total: { plus: p.bPlus, x: p.bX } });
      if (act === 'auto') {
        if (dry) return;
        // 새로 받은 패가 손의 셋째 장이어도 연계 한 번만 쓴다. 짝이 사라진 예약은 그대로 무효다.
        // 솥불 등 모으기 전용 효과는 지정한 달을 유지하고 줄에서만 뒤로 미룬다.
        const drawn = j.uid && src?.src === 'card' && p.hand.find(c => c.uid === j.uid);
        const spare = drawn && this._autoRank(drawn) === 3 && this._loose().some(c => this._autoRank(c) < 3);
        if (this._autoPlay(ev, spare ? { ...j, uid: null, src: { ...src, src: 'reserve' } } : j)) { r.n = (r.n || 0) + 1; if (!j.uid) more(); }
      }
      else if (act === 'draw' || act === 'seek') { if (dry) return; const c = this._chainDraw(ev, o, act !== 'seek' ? null : j.set ? (x) => BONUS_BY_ID[x].set === j.set : (x) => x !== id && actsOf(BONUS_BY_ID[x]).some((d) => DRAWS.has(d.act))); if (!c) { if (j.set && this._autoPlay(ev, { by, src })) r.n = 1; return; } if (j.set) ev.findLast((e) => e.t === 'bonusDraw').call = BONUS_BY_ID[c.id].set === j.set ? 'group' : 'any'; r.n = (r.n || 0) + 1; this._burst(ev, c, 'pile', j.set ? { ...o, called: true } : o); this._ring(ev, 'draw'); more(); }
      else if (act === 'flip' || act === 'until' || act === 'flipDraw') {
        if (dry) return; const got = this._chainFlip(ev, o); if (got < 0) return; r.flips = (r.flips || 0) + 1; r.n = (r.n || 0) + (got ? 1 : 0);
        if (act === 'until') { if (r.n < j.n && r.flips < CHAIN.flipMax) p.q.push({ ...j, r }); } else { if (act === 'flipDraw' && got) p.q.push({ act: 'draw', n: 1, by: got, src }); more(); }
      }
      else if (act === 'gather') { if (dry) return; this._gather(ev, o, r); more(); }
      else if (act === 'steal') { ev.push({ t: 'event', kind: 'bonus', label: '강탈!', by: id, chain: p.chain }); this._rob(ev, 'bonus', j.n || 1, dry); r.n = j.n || 1; }
      else if (act === 'strip') { const per = p.per; p.per = per * Math.max(1, p.chain); ev.push({ t: 'event', kind: 'bonus', label: '뜯기!', by: id, chain: p.chain }); this._rob(ev, 'bonus', 1, dry); p.per = per; this._rescore(); r.n = 1; }
      else if (act === 'ear') { p.ears = [...p.ears, { on: j.on, every: j.every, do: j.do, go: 0, cnt: 0, left: Math.max(CHAIN.earMin || 1, this.setTimes(BONUS_BY_ID[id]?.set)), src }]; r.n = 1; }
      else if (act === 'twin') { p.twin++; r.n = 1; }
      else if (act === 'chainPlus') { const n = Math.round(p.chain * j.n * 100) / 100; p.perLink += j.n; p.bPlus += n; r.n = n; mult({ plus: n }); }
      else if (act === 'plus') { p.bPlus += j.n; r.n = j.n; mult({ plus: j.n }); }
      else if (act === 'x') { const x = j.x || CHAIN.markX; p.bX = Math.round(p.bX * x * 100) / 100; r.n = x; mult({ x, mark: src?.src === 'mark' }); }
      else if (act === 'nextPi') { p.nextPi = Math.min(27, p.nextPi * j.x); r.n = 1; ev.push({ t: 'bonusNext', by: id, x: p.nextPi }); }
      else if (act === 'nyang') { const was = this.nyang; this._gain(ev, this._money(j.n), BONUS_BY_ID[id]?.name || '연쇄', id); r.n = this.nyang - was; }
      else if (act === 'back') { if (dry || p.bOnce[id]) return; p.bOnce = { ...p.bOnce, [id]: 1 }; const l = p.bonusUsed.slice(), ids = []; for (let k = l.length - 1; k >= 0 && ids.length < j.n; k--) if (l[k] !== id) ids.push(...l.splice(k, 1)); if (!ids.length) return; p.bonusUsed = l; p.bonus = p.bonus.slice(); for (const x of ids) p.bonus.splice(this.rng.int(p.bonus.length + 1), 0, x); r.n = ids.length; ev.push({ t: 'bonusBack', by: id, ids, left: p.bonus.length }); }
      else if (act === 'toss') { if (dry) return; this._bonusToss(ev, o); more(); }
      else if (act === 'card') { if (dry) return; const got = this._refill(j.n); r.n = got.length; if (got.length) ev.push({ t: 'bonusCard', by: id, uids: got.map((c) => c.uid), cards: got, hand: p.hand.slice() }); }
      else if (act === 'calm') { const l = this.alive.filter((g) => g.warn > 0); for (const g of l) { g.warn = 0; g.stun = 1; } r.n = l.length; if (l.length) ev.push({ t: 'bonusCalm', by: id, ids: l.map((g) => g.i) }); }
    },
    /** 덱에서 화투 n장을 손으로 */
    _refill(n) { const p = this.pan, got = []; while (got.length < n && p.hand.length < CFG.bonusHandMax && p.deck.length > 1) { const x = this._popId(); if (!x) break; const c = this._inst(x); got.push(c); p.hand.push(c); } if (got.length) p.hand.sort(byMonth); return got; },
    /** 더미의 맨 위(pick 이 있으면 맞는 것)를 뽑는다. 더미가 비면 쓴 것을 다시 섞고, 섞을 때마다 이어질 확률이 준다. 못 뽑으면 null */
    _chainDraw(ev, { by, src }, pick = null) {
      const p = this.pan; if (!p.bonus.length) { if (!p.bonusUsed.length) return null; p.bonus = this.rng.shuffle(p.bonusUsed.slice()); p.bonusUsed = []; p.heat++; ev.push({ t: 'bonusShuffle', n: p.bonus.length, times: p.heat, odds: Math.pow(CHAIN.keep, p.heat) }); }
      if ((p.heat && this.rng.next() >= Math.pow(CHAIN.keep, p.heat)) || !this._lively()) { ev.push({ t: 'chainMiss', by, src }); return null; }
      let k = p.bonus.length - 1; if (pick) { const x = p.bonus.findLastIndex(pick); if (x >= 0) k = x; } const l = p.bonus.slice(), c = this._inst(l.splice(k, 1)[0]); p.bonus = l; p.drawnT++;
      ev.push({ t: 'bonusDraw', by: src?.id || null, link: by, uids: [c.uid], cards: [c], hand: p.hand.slice(), left: l.length, burst: true }); this._bonusDrew(ev); return c;
    },

    // ── 손의 화투가 저절로 나간다 ──
    /** 저절로 나갈 수 있는 손의 화투 */
    _loose() { return this.pan.hand.filter((c) => c.month && !this.tied(c.uid) && !c.bonus && !c.wild && !c.curse && !c.faceless); },
    _sameHand(c) { return this._loose().filter((h) => h.month === c.month); },
    // 실제로 낼 때와 같이 뒤집힌 바닥패도 묶음 수에 넣는다. 패의 값은 보이는 것만 따진다.
    _autoRank(c) {
      if (!c || c.bonus) return 0;
      const count = this.pan.floor.filter(x => x.month === c.month).length;
      // 바닥 짝이 아직 없어도 손의 석 장은 깨지 않는다. 완성된 폭탄은 그보다도 뒤다.
      return this._sameHand(c).length >= 3 ? (count ? 3 : 2) : count >= 3 ? 1 : 0;
    },
    _tossChoices() {
      const l = [...this.pan.hand.filter(c => c.bonus), ...this._loose()];
      if (l.length < 2) return [];
      const pool = l.filter(c => !isSplitBonus(c.id));
      const ranks = pool.map(c => this._autoRank(c)), first = Math.min(...ranks);
      return pool.filter((_, k) => ranks[k] === first);
    },
    /** 손에서 저절로 내는 순서. 일반 짝 → 외톨이 → 바닥 묶음 → 손의 석 장 → 폭탄 */
    _autoPick() {
      const p = this.pan, l = this._loose(); if (!l.length) return null;
      const v = (c) => { const f = p.floor.filter((x) => x.month === c.month && !x.hidden), h = this._sameHand(c).length; const rank = this._autoRank(c); return rank ? -1000 * rank : f.length ? 100 + cardValue(c) + Math.max(...f.map(cardValue)) : -cardValue(c) - 30 * (h - 1); };
      return l.map((c) => [v(c), c]).sort((a, b) => b[0] - a[0] || a[1].uid - b[1].uid)[0][1];
    },
    /** 화투 한 장이 저절로 나간다. 진짜 한 수다: 내고, 덱을 뒤집고, 쪽·따닥·뻑·폭탄이 난다. 나간 만큼 뽑고, 뽑은 패가 짝이 맞으면 또 나간다 */
    _autoPlay(ev, { by, src, uid = null }) {
      const p = this.pan, c = uid ? p.hand.find((x) => x.uid === uid) : this._autoPick(); if (!c || p.deck.length < CHAIN.deckMin) return 0;
      const m = c.month, same = p.floor.filter((f) => f.month === m); if (uid && !same.length) return 0; // 짝이 맞아 따라 나가려던 패인데 그 사이에 짝이 없어졌다
      const mine = this._sameHand(c), bomb = same.length >= 1 && mine.length >= 3, out = bomb ? [c, ...mine.filter((x) => x !== c).slice(0, 2)] : [c]; p.hand = p.hand.filter((x) => !out.includes(x)); p.ownAte = p.turn + 1;
      const free = [], f = this._popFlip(free), at = ev.length, o = { by, src, card: c, cards: out, from: 'hand' }, eat = (l) => { p.floor = p.floor.filter((x) => !l.includes(x)); }; let n, took = true, jjok = false, more = null;
      if (bomb || same.length >= 3) {
        const mates=bomb&&same.length===2?[this._bombMate(out,same)]:same;
        const how = bomb ? 'bomb' : same.some((x) => x.ppuk) ? 'ppukEat' : this._lastTtadak() ? 'match' : 'ttadak'; eat(mates); n = this._link(ev, 'auto', { ...o, takes: mates.map((x) => x.uid), how }); this._keep(ev, [...mates, ...out]); this._took(ev, [...mates, ...out]);
        if (bomb) { p.bombs++; const k = p.shakeMonths.indexOf(m); if (k >= 0) { p.shakeMonths = p.shakeMonths.filter((x) => x !== m); p.shakes = Math.max(0, p.shakes - 1); } ev.push({ t: 'event', kind: 'bomb', label: `${m}월 폭탄!`, chain: n }); const b = this.cnt('bloodtalisman') * TV.bloodtalisman.n; if (b) this._fire(ev, 'bloodtalisman', 'steal'); this._rob(ev, 'bomb', 1 + b); this._ring(ev, 'bomb', 1, n); }
        else if (how !== 'match') this._trick(ev, how, n);
      } else if (!same.length) { p.floor = [...p.floor, c]; took = false; jjok = f && f.month === m; n = this._link(ev, 'auto', { ...o, how: 'lay' }); }
      else {
        const best = same.slice().sort((a, b) => cardValue(b) - cardValue(a))[0], hit = f && f.month === m;
        if (same.length === 1 && hit && !this.cnt('gourd')) { // 뻑: 셋이 바닥에 묶인다
          for (const x of [best, c, f]) x.ppuk = true; p.floor = [...p.floor, c, f]; n = this._link(ev, 'auto', { ...o, how: 'ppuk' }); p.ppuks = (p.ppuks || 0) + 1; ev.push({ t: 'chainFlip', card: f, how: 'ppuk', by: n }, { t: 'event', kind: 'ppuk', label: '뻑...!', chain: n, n: p.ppuks }, ...(p.ppuks === 3 ? [{ t: 'sampuk', n: 3, pts: CFG.instantPts }] : [])); this._firstPpuk(ev); this._ring(ev, 'flip', 1, n); this._bonusFlip(ev, ev.length, free, false, f); this._ring(ev, 'auto', 1, n); this._after(ev, n, out.length); return n;
        }
        eat([best]); n = this._link(ev, 'auto', { ...o, takes: [best.uid], how: 'match' }); this._keep(ev, [best, c]); this._took(ev, [best, c]);
        if (hit && same.length === 1) { this._fire(ev, 'gourd', 'guard'); more = 'gourd'; } else if (hit) more = 'ttadak';
      }
      this._ring(ev, 'auto', 1, n); if (f) this._flipLand(ev, f, free, { by: n, src: { src: 'card', id: c.id, uid: c.uid } }, { took, jjok, more }); if (!p.floor.length) this._trick(ev, 'sseul', n); this._after(ev, n, out.length); return n;
    },
    /** 나간 만큼 뽑는다. 연쇄 조합식이 성립했을 때만 뽑은 패가 바닥과 짝이 맞으면 따라 나간다 */
    _after(ev, n, k) {
      const p = this.pan, got = this._refill(k); if (!got.length) return; const e = ev.findLast((x) => x.t === 'link' && x.n === n); if (e) e.draws = got.map((card) => ({ card, from: 'deck' }));
      if (!this.hasComboChain()) return;
      for (const c of got) if (p.floor.some((f) => f.month === c.month) && this._lively()) p.q.push({ act: 'auto', n: 1, uid: c.uid, by: n, src: { src: 'card', id: c.id, uid: c.uid } });
    },
    /** 뒤집힌 패가 떨어진다. 같은 달만 먹고, 없으면 바닥에 깔린다. took 함께 나간 패가 먹었는가 · jjok 방금 깔린 패와 같은 달인가. 돌려주는 값: 이은 고리의 번호 · 0 짝이 없다 */
    _flipLand(ev, f, free, { by, src }, { took = false, jjok = false, more = null } = {}) {
      const p = this.pan, same = p.floor.filter((x) => x.month === f.month); this._ring(ev, 'flip', 1, by); const joined = more === 'gourd';
      if (!same.length && !joined) { p.floor = [...p.floor, f]; p.lay = [f.uid]; ev.push({ t: 'chainFlip', card: f, how: 'lay', by, src }); this._bonusFlip(ev, ev.length, free, took, f); return 0; }
      let how = joined ? 'match' : more || (same.length >= 3 ? (same.some((x) => x.ppuk) ? 'ppukEat' : 'ttadak') : same.length === 1 && (jjok || p.lay.includes(same[0].uid)) ? 'jjok' : 'match'); p.lay = [];
      const got = joined ? [] : same.length >= 3 || how === 'ttadak' ? same : same.sort((a, b) => cardValue(b) - cardValue(a)).slice(0, 1); p.floor = p.floor.filter((x) => !got.includes(x)); p.ownAte = p.turn + 1;
      if (how === 'ttadak' && this._lastTtadak()) how = 'match';
      const n = this._link(ev, 'flip', { by, src, card: f, from: 'deck', takes: got.map((x) => x.uid), how }); this._keep(ev, [...got, f]); this._took(ev, [...got, f]); this._ring(ev, 'match', 1, n); if (how !== 'match') this._trick(ev, how, n);
      for (const x of free) this._bonusIn(ev, x, 'deck', { by: n, src: { src: 'card', id: f.id, uid: f.uid } }); return n;
    },
    /** 덱에서 한 장 더 뒤집는다. -1 덱이 모자란다 */
    _chainFlip(ev, o) { const p = this.pan, free = [], f = p.deck.length >= CHAIN.deckMin ? this._popFlip(free) : null; if (!f) return -1; const n = this._flipLand(ev, f, free, o); if (n && !p.floor.length) this._trick(ev, 'sseul', n); return n; },
    /** 쪽·따닥·뻑 먹기·판쓸은 강탈을 부른다 */
    _trick(ev, how, n) {
      if (how === 'ttadak' && this._lastTtadak()) return;
      const p = this.pan; p.tricks++; if (how === 'jjok') { p.jjok++; p.jjokT = 1; } ev.push({ t: 'event', kind: how, label: TRICK[how], chain: n, ...(how==='sseul' ? {table:[p.floor.length,p.hand.length]} : {}) }); const f = how === 'ttadak' ? 0 : this.cnt('feather') * TV.feather.n; if (f) this._fire(ev, 'feather', 'steal'); this._rob(ev, how, 1 + f); if (how === 'jjok') this._ring(ev, 'jjok', 1, n);
    },
    /** 폭탄감을 모은다: 손에 가장 많은 달(석 장 밑)의 화투를 덱에서 찾아온다. 바닥에 짝이 있는 달이 먼저다. 석 장이 되고 짝이 있으면 폭탄으로 나간다 */
    _gather(ev, { by, src }, r) {
      const p = this.pan, cnt = {}, go = (m) => { const c = this._loose().find((x) => x.month === m); if (c) p.q.push({ act: 'auto', n: 1, uid: c.uid, by, src }); }, on = (m) => p.floor.some((f) => f.month === m); for (const c of this._loose()) cnt[c.month] = (cnt[c.month] || 0) + 1;
      const ms = Object.keys(cnt).map(Number), m = ms.filter((x) => cnt[x] < 3 && p.deck.some((d) => cardDef(d).month === x)).sort((a, b) => cnt[b] + (on(b) ? 0.5 : 0) - cnt[a] - (on(a) ? 0.5 : 0) || a - b)[0]; const ready = ms.find((x) => cnt[x] >= 3 && on(x)); if (ready) go(ready);
      if (!m || p.hand.length >= CFG.bonusHandMax || p.deck.length < CHAIN.deckMin) return; const at = p.deck.findLastIndex((d) => cardDef(d).month === m), c = this._inst(p.deck.splice(at, 1)[0]); p.hand = [...p.hand, c].sort(byMonth); r.n = (r.n || 0) + 1;
      ev.push({ t: 'bonusCard', by: src?.id || null, gather: true, month: m, have: cnt[m] + 1, uids: [c.uid], cards: [c], hand: p.hand.slice() }); if (cnt[m] + 1 >= 3 && on(m)) go(m);
    },

    /** 손에서 보너스를 낸다. 차례는 넘어가지 않는다. 여기서부터는 저절로 이어진다 */
    _playBonus(ev, card, { dry = false } = {}) {
      const pan = this.pan; this._chainOpen(); const start = pan.q; pan.q = []; pan.hand.splice(pan.hand.indexOf(card), 1); pan.ownAte = pan.turn + 1;
      const e = this._burst(ev, card, 'hand', { dry }); if (!dry && pan.phase === 'play' && !this.over) { e.draw = card.first ? null : this._bonusRefill(); if (pan.cur && e.draw) pan.cur.e.draws = [{ card: e.draw, from: 'deck' }]; } pan.q.push(...start); // 길잡이패는 더미에서 부르는 것이 곧 채우기다
      this._chainRun(ev, dry); return ev;
    },
    /** 보너스 한 장이 터진다: 피가 되고, 고리를 잇고, 하는 일을 줄에 세운다. 조건은 터진 그 순간에 본다 */
    _burst(ev, card, from, o = {}) {
      const pan = this.pan, e = this._bonusIn(ev, card, from, o), b = card.own && BONUS_BY_ID[card.id]; if (!b) { e.hit = true; this._bonusPlayed(ev); return e; }
      if (o.called) { e.called = true; pan.bonusUsed = [...pan.bonusUsed, b.id]; this._bonusPlayed(ev); return e; } // 길잡이패가 부른 패는 피와 고리만 보탠다. 능력까지 쓰면 제패율이 스무 점 뛴다
      let k = 1 + pan.twin; pan.twin = 0; if (this.cnt('doubleeye') && !pan.eyeT) { pan.eyeT = 1; k += (TV.doubleeye.times - 1) * this.cnt('doubleeye'); this._fire(ev, 'doubleeye', 'card'); } e.times = k;
      const on = e.hit = this._bonusOn(b.when), src = { src: 'bonus', id: b.id, uid: card.uid }; const q = []; for (; k > 0; k--) for (const d of on ? actsOf(b) : b.base) { const r = { act: d.act, n: 0 }; e.did.push(r); q.push({ ...d, by: pan.chain, src, r }); }
      pan.q.push(...q.filter((d) => d.act === 'ear'), ...q.filter((d) => d.act !== 'ear')); // 귀부터 붙인다: 제가 일으킨 강탈·뒤집기도 제 귀가 듣는다
      if (!b.lent && !b.first) pan.bonusUsed = [...pan.bonusUsed, b.id]; // 빌린 패와 길잡이패는 내 더미로 돌아가지 않는다
      this._bonusPlayed(ev); return e;
    },
    /** 뒤집어 먹은 내 보너스(from deck)와 묶였다가 내가 먹은 내 보너스(from tied)가 터진다. 짝을 다 먹고 강탈까지 끝난 뒤다. 줄에 남은 일도 여기서 돈다 */
    _bonusWake(ev, dry = false) {
      const pan = this.pan; do {
        while (pan.wake && pan.wake.length) {
          const [{ card, from }, ...rest] = pan.wake; pan.wake = rest;
          if (this.over || pan.phase !== 'play' || pan.chain >= this._chainMax()) {
            if (!this.over && pan.phase === 'play' && card?.own && !card.lent && !card.first && BONUS_BY_ID[card.id]) pan.bonusUsed = [...pan.bonusUsed, card.id];
            continue;
          }
          this._burst(ev, card, from === 'flip' ? 'deck' : from, { dry });
        }
        this._chainRun(ev, dry);
      } while (pan.wake && pan.wake.length);
    },
    /** 보너스가 터질 때마다 듣는 부적: 엄나무(자란다) · 전당표(냥·배) · 거머리(셋째 장부터 강탈) */
    _bonusPlayed(ev) {
      const pan = this.pan, pw = this.cnt('pawn'), le = this.cnt('leech'); this._grow(ev, 'thorn'); if (this.over || pan.phase !== 'play') return;
      if (pw) { this._fire(ev, 'pawn', 'nyang'); this._gain(ev, this._money(TV.pawn.ny) * pw, '전당표', 'pawn'); pan.bPlus += TV.pawn.plus * pw; ev.push({ t: 'bonusMult', by: 'pawn', plus: TV.pawn.plus * pw, total: { plus: pan.bPlus, x: pan.bX } }); }
      if (le && pan.burst >= TV.leech.from) { this._fire(ev, 'leech', 'steal'); this.chainAdd(ev, 'leech', { act: 'steal', n: TV.leech.n * le }); }
    },
    /** 보너스를 뽑았을 때 듣는 부적: 요령(한 차례에 두 장 뽑을 때마다 손에서 아무거나 한 장이 나가고 한 장 더 뽑는다) */
    _bonusDrew(ev) {
      const pan = this.pan, n = this.cnt('handbell'); if (!n || TALISMAN_BY_ID.handbell.chain || Math.floor(pan.drawnT / TV.handbell.need) <= (pan.bonusT || 0)) return; pan.bonusT = (pan.bonusT || 0) + 1; this._fire(ev, 'handbell', 'card');
      this.chainAdd(ev, 'handbell', [{ act: 'toss', n: TV.handbell.toss * n }, { act: 'draw', n: TV.handbell.draw * n }]);
    },
    /** 보너스 한 장이 내 피가 된다. 묶였다 풀린 것의 피는 bonusTake 로 이미 들어왔다 */
    _bonusIn(ev, card, from, o = {}) {
      const pan = this.pan, tied = from === 'tied', pi = tied ? card.piValue : (card.piValue = this._bonusPi(card, 1)); if (!tied) { pan.nextPi = 1; pan.laid = [...pan.laid, card.uid]; }
      const e = tied ? { t: 'bonusWake', card, hit: false, did: [] } : { t: 'bonus', who: 'me', card, pi, from: { pile: 'draw', deck: 'flip' }[from] || from, draw: null, own: !!card.own, hit: false, did: [] }; ev.push(e);
      pan.burst++; e.chain = this._link(ev, 'bonus', { ...o, card, from: tied ? 'floor' : from, how: 'bonus' }); if (!tied) this._keep(ev, [card]); if (pan.burst % TV.fireback.need === 0) this._grow(ev, 'fireback'); return e; // 맞불 부적
    },
    /** 낸 자리를 화투로 채운다 */
    _bonusRefill() { return this._refill(1)[0] || null; },
    /** 부적이 보너스를 뽑게 한다: 줄에 세운다. 뽑힌 것은 그 자리에서 터진다 */
    _bonusDraw(ev, n, by) { return this.chainAdd(ev, by, { act: 'draw', n }); },
    /** 손에서 아무거나 한 장이 저절로 나간다(요령 부적). 보너스면 터지고, 화투면 저절로 내기와 같다. 저주패와 요괴패는 남는다 */
    _bonusToss(ev, o) {
      const pan = this.pan, l = this._tossChoices(); if (!l.length) return; const c = this.rng.pick(l); if (!c.bonus) { this._autoPlay(ev, { ...o, uid: pan.floor.some((f) => f.month === c.month) ? c.uid : null }); return; }
      pan.hand = pan.hand.filter((x) => x !== c); const e = this._burst(ev, c, 'hand', o); e.auto = true; e.draw = this._bonusRefill(); if (pan.cur && e.draw) pan.cur.e.draws = [{ card: e.draw, from: 'deck' }];
    },
    /** 더미에서 뒤집힌 공용 보너스: 먹은 것이 있으면 함께 가져오고, 없으면 바닥패에 묶인다 */
    _bonusFlip(ev, at, free, took, card, own = null) {
      if (own && took) (this.pan.wake ||= []).push({ card: own, from: 'flip' }); if (own && !took) free = [...free, own]; // 내 것도 같은 길을 간다. 먹었으면 능력까지 듣는다
      if (!free.length) return; const out = []; if (took) for (const c of free) this._bonusIn(out, c, 'deck'); else { card.tied = [...(card.tied || []), ...free]; for (const c of free) out.push({ t: 'bonusBound', uid: c.uid, card: c, with: [card.uid] }); } ev.splice(at, 0, ...out);
    },
    /** 내 차례가 끝났다: 깔아 둔 보너스를 한꺼번에 거두고 연쇄를 끊는다 */
    _bonusClose(ev) {
      const p = this.pan; if (p.laid.length) ev.push({ t: 'bonusTake', who: 'me', uids: p.laid, chain: p.chain }); p.laid = [];
      if (p.chainOn && p.chain && !this._quick) { this._linkClose(); const best = p.chain > (p.chainBest || 0); if (best) p.chainBest = p.chain; ev.push({ t: 'linkEnd', n: p.chain, best, top: p.chain >= CHAIN.max, ...this._chainSum(), links: p.log }); }
      Object.assign(p, { chainOn: 0, chain: 0, q: [], ears: [], cur: null, piLast: null, nyLast: null, lay: [], log: [], heat: 0, twin: 0, perLink: 0, jjokT: 0, burst: 0, drawnT: 0, bonusT: 0, eyeT: 0, nextPi: 1 });
      if (!p.bonus.length && p.bonusUsed.length) {
        p.bonus = this.rng.shuffle(p.bonusUsed.slice()); p.bonusUsed = [];
        // 차례 끝의 재충전은 연계 도중의 섞기와 달리 다음 차례의 연계 확률을 낮추지 않는다.
        ev.push({ t: 'bonusShuffle', n: p.bonus.length, times: 0, odds: 1, turnEnd: true });
      }
    },
    /** 봇이 지금 낼 보너스. 없거나 더 모을 때면 null. 불씨를 모았다가 한 차례에 몰아 터뜨린다:
     *  손에 BOT_CHAIN.keep 장이 모이거나, 이미 불이 붙었거나, 판이 저물거나, 급할 때(예고·고) 낸다. 차례는 키우는 것 → 잇는 것 → 조건을 받는 것 → 뜯는 것 */
    botBonus() {
      const p = this.pan, l = p.hand.filter((c) => c.bonus && (!isSplitBonus(c.id) || this.bojagiTargets().length)); if (!l.length) return null; const left = p.hand.length - l.length;
      if (!(p.chainOn && p.chain) && l.length < BOT_CHAIN.keep && left > BOT_CHAIN.late && !p.go && !l.some((c) => c.lent) && !this.alive.some((g) => g.warn > 0)) return null;
      const val = (c) => { const b = BONUS_BY_ID[c.id]; if (!b) return 5; const has = (a) => actsOf(b).some((d) => d.act === a), on = this._bonusOn(b.when, true); if (!on && !b.base.length) return 1; return has('twin') ? 13 : has('ear') || has('chainPlus') ? 12 : has('nextPi') ? 10 : has('strip') ? 2 : has('gather') ? 9 : has('steal') ? 8 : 7; };
      return l.map((c) => [val(c), c]).sort((a, b) => b[0] - a[0] || b[1].piValue - a[1].piValue || a[1].uid - b[1].uid)[0][1];
    },
    /** 처음 바닥에 깔린 공용 보너스는 선이 가져간다. 내 자리가 1번이면 내가 선이다 */
    _bonusOpen(ev, l) {
      for (const card of l) { if (this.pan.seat === 1) { this.pan.cap.pi.push(card); ev.push({ t: 'bonus', who: 'me', card, pi: card.piValue, from: 'floor', draw: null, chain: 0, own: false, hit: false, did: [] }); }
        else { const g = this.rivals()[0]; if (!g) return; g.pi += card.piValue * this.pan.per; g.cp += card.piValue; g.score = this._ghostScore(g); ev.push({ t: 'bonus', who: g.i, card, pi: card.piValue, from: 'floor', draw: null, chain: 0, own: false, hit: false, did: [] }); } }
    },
  };
  for (const [k, f] of Object.entries(M)) Object.defineProperty(Game.prototype, k, { value: f, writable: true, configurable: true });
}
export { BONUS, BONUS_BY_ID, cardDef };
