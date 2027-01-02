// 오디오 — 굿 음악(리리아 원곡에서 떼어 낸 가락 + 국악 장단) + 타격 샘플/합성 효과음
// 신호 길:  효과음 → sfxGain(음량) → sfxBus → limiter ┐
//           배경음 → 곡 필터 → duck(눌림) → breath(숨 멈춤) → tone·low(고 열기) → bgmGain(음량) ┴→ safety(마지막 누름단) → master → 스피커
// 연쇄음(tick·talisman·plus·xmult·pang)은 하나의 국악 음계 사다리를 같이 탄다. 아래 옥타브는 계면조(어둡다), 위 옥타브는 평조(밝다).

const DIR = 'assets/audio/';
/** 배경음 표. a→b 는 반복 구간(초). 파일 끝에 a 뒤 3초를 똑같이 구워 두었다(_work/audio/build-bgm.mjs) — b+1초에서 a+1초로 갈아타면 이음매가 없다.
 *  src: 다른 곡 파일을 빌려 쓸 때(rate·lp·low·start 로 변형). fresh: 부를 때마다 처음부터 */
const TRACKS = {   // 일곱 곡 모두 굿 음악으로 다시 엮은 곡(_work/audio/songs.py). a 는 첫 박 바로 앞의 여운이다
  title: { a: 0.7, b: 104.7 },
  battle: { a: 0.7, b: 86.9559 },
  tension: { a: 0.7, b: 53.8419, fresh: true },
  shop: { a: 0.7, b: 89.5889 },
  victory: { a: 0.7, b: 88.462, fresh: true },
  // Suno v6.1 일반 보스전 마스터 (V15 곡성 드럼 150 BPM): 0초부터 본편 150 BPM 폭발 + WebAudio 0ms 갭리스 무한 루프
  boss: { loop: 'bgm_boss.ogg', fallbackLoop: 'bgm_boss.mp3', fresh: true, gain: 1.48 },
  // Suno v6.1 진보스(염라대왕) 마스터 (V11): 0초 미궁 정적→"염라대왕 납신다!!"→144BPM 폭발 완주 후 68.94→184.06 메인 전투 리듬 루프 (-vn)
  boss_yeomra: { a: 68.94, b: 184.06, fresh: true, gain: 1.52 },
  // Suno v6.1 히든보스(메탈 염라) 마스터 (V8): 0초 도입→"잡귀야 물러가라!!"→7현 메탈 폭발 완주 후 48.12→183.22 루프 (-vn)
  boss_hidden: { a: 48.12, b: 183.22, fresh: true, gain: 1.62 },
  defeat: { a: 0.7, b: 60.7, fresh: true },
};
/** 곡의 장단표: 마디마다 길이(초). 보스 3종(V15/V11/V8)은 Suno 마스터 원곡 그대로 재생하므로 BARS/ROADS/CALLS에서 제외 */
const slide = (a, b, n) => Array.from({ length: n }, (_, i) => 240 / (a + (b - a) * i / (n - 1))), BARS = { battle: [...slide(74, 74, 8), ...slide(86, 96, 8), ...slide(98, 98, 16)], tension: [...slide(116, 124, 12), ...slide(124, 140, 16)] };
/** 구간: [첫 마디, 끝 마디, 이어질 수 있는 구간들]. 해금 가락이 걸치지 않는 경계만 골랐다. 이웃 구간은 파일을 그대로 흐르고, 아니면 첫 박 바로 앞에서 다른 재생기로 건너뛴다 */
const ROADS = { battle: [[0, 8, [1]], [8, 16, [2, 3]], [16, 24, [3, 1]], [24, 32, [2, 1]]], tension: [[0, 12, [1, 2]], [12, 20, [2, 0]], [20, 28, [1, 0]]] };
/** 곡마다 얹는 가락: 으뜸음(미디)과 해금이 부르는 구절 [칸, 음, 길이(칸)]. 네 마디에 한 번 */
const CALLS = { battle: { root: 48, say: [[[0, 67, 7], [8, 65, 3], [12, 63, 9]], [[0, 60, 5], [6, 63, 5], [12, 65, 4], [17, 60, 8]], [[3, 70, 6], [10, 67, 10]]] }, tension: { root: 40, say: [[[0, 71, 8], [9, 72, 3], [12, 71, 9]], [[0, 64, 6], [7, 65, 4], [12, 64, 10]], [[3, 68, 6], [10, 64, 10]]] } };
const LAY = { buk: ['B.....b..b..', 'B..b..B.....', 'B.....B..b.b', 'B....b..B..b', 'B.....b.....'], kk: ['..G..j..G..j', '..j..G..j.G.', '.....G..j..G', '..G..j.....G'], run: ['b.bb.bb.bb.b', 'b.b.bbb.b.bb', 'bb.b.bb.bbb.'] };
/** 밤이 깊어질수록 곡의 위쪽을 걷고 아래를 두껍게. 결승(6)은 다시 트고 아래만 무겁다 */
const NIGHT = [[20000, 0], [20000, 0], [6000, 0.5], [5000, 0.9], [4200, 1.3], [3500, 1.7], [3600, 2]], WARM = [20000, 5200, 3600, 2600];
const SEAM = 1; // 갈아타는 지점: b(또는 a) 뒤 몇 초
const CALM = new Set(['title', 'shop', 'victory', 'defeat']); // 이 곡으로 바뀌면 고 열기를 끈다
const CAN_OGG = (() => { try { return typeof document !== 'undefined' && !!document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"'); } catch { return false; } })();
const SILENT_WAV = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
const SAMPLES = { jing: DIR + 'sfx_jing.mp3', janggu: DIR + 'sfx_janggu.mp3', buk: DIR + 'sfx_buk.mp3', kkwaeng: DIR + 'sfx_kkwaeng.mp3', tok: DIR + 'sfx_tok.mp3',
  // 우리 리리아 곡에서 떼어 낸 악기 소리(_work/audio/kit12.py): 큰북, 장구 덩·덕·쿵, 가야금 솔(196Hz)·높은 솔(392Hz), 아쟁, 해금 울음·긴 가락
  daebuk: DIR + 'sfx_daebuk.mp3', deong: DIR + 'sfx_deong.mp3', deok: DIR + 'sfx_deok.mp3', kung: DIR + 'sfx_kung.mp3', gaya: DIR + 'sfx_gaya.mp3', gayahi: DIR + 'sfx_gayahi.mp3', ajaeng: DIR + 'sfx_ajaeng.mp3', haegeum: DIR + 'sfx_haegeum.mp3', haelong: DIR + 'sfx_haelong.mp3',
  // 스튜디오 실녹음 시네마·폴리 효과음 (뿅뿅 합성음 전면 교체)
  cineRumble: DIR + 'sfx_cine_rumble.mp3', cineWhoosh: DIR + 'sfx_cine_whoosh.mp3', cineSlam: DIR + 'sfx_cine_slam.mp3',
  cineQuake: DIR + 'sfx_cine_quake.mp3', cineCrack: DIR + 'sfx_cine_crack.mp3', cineFireErupt: DIR + 'sfx_cine_fire_erupt.mp3',
  cineExplosion: DIR + 'sfx_cine_explosion.mp3', cineDarkCast: DIR + 'sfx_cine_dark_cast.mp3', cineFireHit: DIR + 'sfx_cine_fire_hit.mp3',
  cineFireBlast: DIR + 'sfx_cine_fire_blast.mp3', cineHorrorSpell: DIR + 'sfx_cine_horror_spell.mp3', cineDeflect: DIR + 'sfx_cine_deflect.mp3',
  cineTear: DIR + 'sfx_cine_tear.mp3', cineWoodClick: DIR + 'sfx_cine_wood_click.mp3',
  trueWind: DIR + 'sfx_true_wind_loop.mp3', trueAbyss: DIR + 'sfx_true_abyss_crack.mp3',
  trueChain: DIR + 'sfx_true_chain_whip.mp3', trueTick: DIR + 'sfx_true_tick.mp3',
  trueClash: DIR + 'sfx_true_clash.mp3', trueThunder: DIR + 'sfx_true_thunder_shift.mp3',
  trueParry: DIR + 'sfx_true_parry_break.mp3',
  // r227 스튜디오 실녹음 폴리 효과음 (JS 백색잡음·오실레이터 합성 전면 교체)
  slap1: DIR + 'sfx_card_slap_1.mp3', slap2: DIR + 'sfx_card_slap_2.mp3', slap3: DIR + 'sfx_card_slap_3.mp3', slap4: DIR + 'sfx_card_slap_4.mp3',
  flip1: DIR + 'sfx_card_flip_1.mp3', flip2: DIR + 'sfx_card_flip_2.mp3', slide: DIR + 'sfx_card_slide.mp3', shuffle: DIR + 'sfx_card_shuffle.mp3',
  coin1: DIR + 'sfx_coin_1.mp3', coin2: DIR + 'sfx_coin_2.mp3', bell: DIR + 'sfx_bell.mp3', knock: DIR + 'sfx_knock.mp3',
  cloth: DIR + 'sfx_cloth.mp3', crowdGasp: DIR + 'sfx_crowd_gasp.mp3', breath: DIR + 'sfx_breath.mp3',
  heartbeat: DIR + 'sfx_heartbeat.mp3', stamp: DIR + 'sfx_stamp.mp3', boom: DIR + 'sfx_boom.mp3' };

// 연쇄 사다리: 0~9 계면조(0·3·5·7·10), 10~ 평조(0·2·5·7·9). 한 칸도 내려가지 않는다. 20칸 = 네 옥타브
const GYEMYEON = [0, 3, 5, 7, 10], PYEONG = [0, 2, 5, 7, 9];
export const LADDER_TOP = 20;
export const ladder = (k) => { const n = Math.max(0, Math.min(LADDER_TOP, k | 0)); return 196 * Math.pow(2, ((n / 5 | 0) * 12 + (n < 10 ? GYEMYEON : PYEONG)[n % 5]) / 12); };
/** 높은 음일수록 귀에 세게 들리므로 덜어 낸다 */
const ease = (f) => (f > 800 ? Math.pow(800 / f, 0.45) : 1);
const rnd = (a, b) => a + Math.random() * (b - a);
const HEAT = [{ lp: 20000, low: 0, bpm: 0, beat: 0, drone: 0 }, { lp: 2300, low: 1.5, bpm: 62, beat: 0.34, drone: 0.05 }, { lp: 1500, low: 3, bpm: 80, beat: 0.52, drone: 0.09 }, { lp: 1000, low: 4.5, bpm: 102, beat: 0.74, drone: 0.14 }];

/** 연쇄 고리의 빠르기(ms): 자진모리에서 휘모리로. 고비의 숨까지 더하면 5고리 3초, 10고리 6초, 20고리 10초, 40고리 15초쯤 된다 */
const LINK_MS = (n) => (n < 6 ? 520 - 14 * (n - 1) : n < 11 ? 430 - 20 * (n - 6) : n < 21 ? 320 - 9 * (n - 11) : n < 31 ? 205 - 5 * (n - 21) : 158);
/** 고비의 크기 0~1 과 숨을 멈추는 길이(ms) */
const PEAK = (n) => (n < 10 ? [0.25, 340] : n < 20 ? [0.5, 460] : n < 30 ? [0.75, 560] : n < 40 ? [0.88, 520] : [1, 620]);

// 굿 장단 한 마디(3칸×4박). 줄: 방울·북·장구·꽹과리, 숫자는 세기(0 쉼 ~ 9)
const GUT = [
  ['900000000000'],
  ['904605807658'],
  ['904604704605', '900004700500', '500603005604'],
  ['805604705615', '904605804705', '505604634705'],
  ['805605805605', '904705904756', '535635535646', '805604705645'],
];

export class AudioSys {
  constructor({ muted = false, silent = false } = {}) {
    // silent: 검증용 — 재생 경로는 전부 돌리되 최종 출력만 0
    this.muted = muted; this.silent = silent; this.ctx = null; this.offline = false; this.bgmVol = 0.55; this.sfxVol = 0.8; this.combo = 0;
    this._rawBytes = new Map(); this._failedBgmKey = null;
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', () => {
        if (!this.curKey && this._failedBgmKey && !this.muted && !this.asleep) {
          const fk = this._failedBgmKey; this._failedBgmKey = null;
          if (this._bgmRetries) this._bgmRetries[fk] = 0;
          this.bgm(fk);
        }
      });
    }
    this.cur = null; this.curKey = null; this.tracks = {}; this.buf = {}; this.heart = null; this.unlocked = false; this.played = 0;
    this.heatLv = 0; this.beatBpm = 0; this.chain = { k: -1, t: -9 }; this.last = {}; this.voices = 0; this.seat = {}; this.gut = null; this.gutHold = 0; this.seamLag = 0.02; this.asleep = false; this.lay = null; this.risk = 0; this.on = new Set(); this.vip = false; this.cards = []; this.bells = []; this.run = { n: 0, t: -1e9, gap: 500, beat: 0, till: 0 };
    if (typeof document !== 'undefined' && !muted) this._fetch(); // 첫 클릭에 문 두드리는 소리가 바로 나도록 샘플 파일은 미리 받아 둔다
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => (document.hidden ? this.sleep() : this.wake()));
  }
  /** 창이 완전히 가려지면 0.3초에 걸쳐 재운다. 시계째 멈추므로 효과음도 곡도 끊긴 자리에 그대로 있다. 설정 음량은 건드리지 않는다 */
  sleep() {
    if (this.asleep) return; this.asleep = true; this._wasSleeping = true; this._iosTagUnlocked = false; this._wdWall = 0; if (this.heart) { clearInterval(this.heart); this.heart = null; } if (!this.ctx || this.offline) return; this._ramp(this.master.gain, 0, 0.3); clearTimeout(this.napT);
    this.napT = setTimeout(() => { if (!this.asleep) return; const e = this.cur; if (e) { clearTimeout(e.swap); e.swap = null; e.going = 0; e.cued = false; } for (const x of Object.values(this.tracks)) for (const d of x.decks || []) d.el.pause(); this.ctx.suspend().catch(() => {}); }, 340);
  }
  _restore(keepStuck = false) {
    if (this.asleep || !this.ctx || this.offline || this.ctx.state !== 'running') return;
    this._wdWall = 0;
    if (!keepStuck) { this._clockStuck = 0; this.onAudioStuck?.(false); }
    if (this.master && !this.silent && (this._wasSleeping || this.master.gain.value < 0.88)) {
      this._wasSleeping = false;
      this._ramp(this.master.gain, 0.92, 0.22);
    }
    const e = this.cur;
    if (e && (e._needsRestart || !e.nodes || e.nodes.length === 0) && e.loopBuf) {
      e._needsRestart = false;
      const key = e.key;
      this.curKey = null;
      this.bgm(key);
    }
    if (!this.heart && (this.beatBpm || this.risk || this.heatLv)) this._pulse();
  }
  /** 핵심 타격 SFX 우선 순차 배치 디코딩(4개씩 분할) */
  _decodeSamples() {
    this._fetch();
    const prio = ['slap1', 'slap2', 'slap3', 'slap4', 'tok', 'flip1', 'flip2', 'buk', 'daebuk', 'coin1', 'coin2', 'cineWoodClick', 'jing', 'janggu'];
    const entries = Object.entries(this.raw).sort(([a], [b]) => {
      const ia = prio.indexOf(a), ib = prio.indexOf(b);
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
    });
    const myCtx = this.ctx;
    this.ready = (async () => {
      const BATCH = 4;
      for (let i = 0; i < entries.length; i += BATCH) {
        if (!this.ctx || this.ctx !== myCtx) break;
        await Promise.all(entries.slice(i, i + BATCH).map(([k, p]) =>
          p.then((ab) => ab && this.ctx === myCtx && this.ctx.decodeAudioData(ab.slice(0))).then((b) => { if (b && this.ctx === myCtx) this.buf[k] = b; }).catch(() => {})
        ));
        if (i + BATCH < entries.length) await new Promise((r) => setTimeout(r, 12));
      }
    })();
  }
  /** SUSU §3-2 Layer-6 최후 방어: iOS WebKit 오디오 스레드가 영구 정지(_clockStuck>=3)했을 때 AudioContext 재생성 */
  _rebuildCtx(fromGesture = false) {
    if (this.offline || this.muted || this._rebuilding) return;
    this._rebuilding = true;
    const prevKey = this.curKey;
    try { this._stopOtherTracks(null); } catch {}
    try { this.ctx?.close?.(); } catch {}
    this.ctx = null; this.buf = {}; this.tracks = {}; this.cur = null; this.curKey = null;
    this.held = false; this.airTo = null; this.voices = 0; this.on.clear(); this.seat = {};
    this.gut = null; this.gutHold = 0; this._resuming = false;
    this._trueWind = null; clearInterval(this.heart); this.heart = null; this.beatBpm = 0;
    this.heatLv = 0; this.risk = 0; clearTimeout(this._prefT); this._bgmGen = (this._bgmGen || 0) + 1;
    this._clockStuck = 0; this._iosKicked = false; this._iosTagUnlocked = false; this._wdWall = 0; this._rebuiltAt = performance.now();
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this._build(new AC());
      this._decodeSamples();
      if (fromGesture && this.ctx) {
        try {
          const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
          s.buffer = b; s.connect(this.ctx.destination); s.start(0);
          if (this.ctx.state === 'running') this._iosKicked = true;
        } catch {}
        if (typeof document !== 'undefined') {
          this._iosTagUnlocked = true;
          try {
            const a = this._iosTag || (this._iosTag = document.createElement('audio'));
            a.setAttribute('playsinline', ''); a.playsInline = true; a.preload = 'auto'; a.src = SILENT_WAV; a.volume = 0.001;
            const p = a.play();
            if (p && typeof p.catch === 'function') p.catch(() => { this._iosTagUnlocked = false; });
          } catch { this._iosTagUnlocked = false; }
        }
      }
      if (prevKey) this.pendingBgm = prevKey;
    } catch { this.ctx = null; } finally { this._rebuilding = false; }
  }
  _safeResume(fromGesture = false, forceBounce = false) {
    const c = this.ctx;
    if (!c || this.offline || c.state === 'closed' || this._resuming) return;
    this._resuming = true;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    (async () => {
      try {
        if (forceBounce && fromGesture) {
          try { await Promise.race([c.suspend().catch(() => {}), wait(280)]); } catch {}
        }
        try { await Promise.race([c.resume().catch(() => {}), wait(600)]); } catch {}
        if (!this.ctx || this.ctx !== c || this.asleep) return;
        if (c.state !== 'running' && fromGesture && !forceBounce) {
          // WebKit Bug 276016 / 276687: suspend 후 resume 2단 복구 핸드셰이크
          try { await Promise.race([c.suspend().catch(() => {}), wait(280)]); } catch {}
          try { await Promise.race([c.resume().catch(() => {}), wait(600)]); } catch {}
        }
        if (c.state === 'running') {
          this._iosKicked = true;
          this._wdWall = 0;
          if (forceBounce) {
            const t0 = c.currentTime;
            await wait(260);
            if (this.ctx === c && !this.asleep && c.state === 'running' && c.currentTime <= t0) {
              this._clockStuck = Math.max(3, (this._clockStuck || 0) + 1);
              if (!document.hidden && !this.muted && !this.silent) this.onAudioStuck?.(true);
              return;
            }
          }
          this._restore(false);
        } else if (!document.hidden && this.unlocked && !this.muted && !this.silent) {
          this.onAudioStuck?.(true);
        }
      } finally {
        this._resuming = false;
      }
    })();
  }
  wake() {
    this.asleep = false; this._wdWall = 0; clearTimeout(this.napT); if (!this.ctx || this.offline) return; const c = this.ctx;
    if (this.unlocked) {
      if (c.state === 'closed') {
        this._clockStuck = 3;
        if (!document.hidden && !this.muted && !this.silent) this.onAudioStuck?.(true);
      } else if (c.state !== 'running') {
        this._safeResume(false);
      } else if (c.state === 'running') {
        const t0 = c.currentTime;
        this._restore(true);
        setTimeout(() => {
          if (this.ctx === c && !this.asleep && !document.hidden && c.state === 'running' && c.currentTime <= t0) {
            this._clockStuck = (this._clockStuck || 0) + 1;
            if (this._clockStuck >= 2) this.onAudioStuck?.(true);
          } else {
            this._clockStuck = 0;
            this.onAudioStuck?.(false);
          }
        }, 420);
      }
    }
  }
  _fetch() { this.raw = this.raw || Object.fromEntries(Object.entries(SAMPLES).map(([k, u]) => [k, fetch(u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)])); }
  _ensure() {
    if (this.ctx && this.ctx.state === 'closed') { this._rebuildCtx(false); return !!this.ctx; }
    if (this.ctx || this.muted) return !!this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; this._build(new AC());
      this._decodeSamples();
    } catch (e) { this.ctx = null; }
    return !!this.ctx;
  }
  /** 신호 길을 만든다. 검사 스크립트는 OfflineAudioContext 를 넣어 실제 파형을 뽑는다 */
  _build(ctx) {
    this.ctx = ctx; const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    if ('onstatechange' in ctx) ctx.onstatechange = () => {
      if (ctx.state === 'interrupted') {
        this._iosTagUnlocked = false; this._iosKicked = false; this._wdWall = 0;
        if (this.cur) this.cur._needsRestart = true;
        if (typeof document !== 'undefined' && !document.hidden && !this.asleep && this.unlocked) {
          setTimeout(() => { if (this.ctx && this.ctx.state !== 'running' && !document.hidden && !this.asleep) this.ctx.resume().then(() => this._restore()).catch(() => {}); }, 160);
        }
      }
      else if (ctx.state === 'running' && !this.asleep && this.unlocked) { this._wdWall = 0; this._restore(); }
    };
    this.master = gain(this.silent ? 0 : 0.92, ctx.destination);
    // 마지막 누름단: 0.75까지는 그대로 두고 그 위만 둥글게 눌러 어떤 겹침에서도 0.97을 넘지 않는다
    this.safety = ctx.createWaveShaper(); const N = 8193, cv = new Float32Array(N); for (let i = 0; i < N; i++) { const x = (i / (N - 1) * 2 - 1) * 4, m = Math.abs(x); cv[i] = Math.sign(x) * (m <= 0.75 ? m : 0.75 + 0.22 * Math.tanh((m - 0.75) / 0.22)); }
    this.safety.curve = cv; this.safety.connect(this.master); this.sum = gain(0.25, this.safety);
    // 효과음 리미터: 여럿이 겹치면 여기서 먼저 부드럽게 누른다(배경음은 끌고 내려가지 않는다)
    const L = this.limiter = ctx.createDynamicsCompressor(); L.threshold.value = -5; L.knee.value = 4; L.ratio.value = 12; L.attack.value = 0.001; L.release.value = 0.09; L.connect(this.sum);
    this.sfxBus = gain(0.74, L); this.hush = gain(1, this.sfxBus); this.hitDuck = gain(1, this.hush); this.sfxGain = gain(this.sfxVol, this.hitDuck); this.gutGain = gain(this.sfxVol, this.sfxBus); // 굿 소리는 따로 나간다: 다른 효과음을 잠깐 끊어도 살아 있다
    // 좁은 온돌방 울림: 합성음이 마른 소리로 들리지 않게 옅게 깐다 (r304: 첫 탭 20만회 Math.pow 제거 → 다항식 감쇠로 8배 가속)
    const sr = ctx.sampleRate, rl = Math.round(sr * 0.6), rb = ctx.createBuffer(2, rl, sr); for (let c = 0; c < 2; c++) { const d = rb.getChannelData(c); let y = 0; for (let i = 0; i < rl; i++) { const inv = 1 - i / rl; y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = y * inv * inv * inv * Math.sqrt(Math.sqrt(inv)); } }
    this.room = ctx.createConvolver(); this.room.buffer = rb; this.hush.connect(this.room); this.gutGain.connect(this.room);
    // 굿 소리에만 붙는 넓고 어두운 울림. 밑소리는 빼서 북이 뭉치지 않는다
    const hl = Math.round(sr * 1.5), hb = ctx.createBuffer(2, hl, sr), hPre = sr * 0.012; for (let c = 0; c < 2; c++) { const d = hb.getChannelData(c); let y = 0; for (let i = 0; i < hl; i++) { const u = i / hl, inv = 1 - u; y += ((Math.random() * 2 - 1) - y) * (0.4 - 0.28 * u); d[i] = i < hPre ? 0 : y * inv * inv * inv * Math.sqrt(inv); } }
    this.hall = ctx.createConvolver(); this.hall.buffer = hb; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 190; this.gutGain.connect(hp); hp.connect(this.hall); this.roomOut = gain(1, this.sfxBus); this.room.connect(gain(0.16, this.roomOut)); this.hall.connect(gain(0.34, this.roomOut));
    this.deep = gain(this.sfxVol, this.hush); this.deep.connect(hp); this.linkOut = gain(1, this.deep); // 마당 울림이 붙는 효과음 길(연쇄·새 순간들)
    this.bgmBoost = gain(1.52, this.sum); this.still = gain(1, this.bgmBoost); this.bgmGain = gain(this.bgmVol, this.still);
    if (typeof ctx.createAnalyser === 'function') {
      this.bgmAnalyser = ctx.createAnalyser();
      this.bgmAnalyser.fftSize = 256;
      this.bgmAnalyser.smoothingTimeConstant = 0.56;
      this.bgmGain.connect(this.bgmAnalyser);
      this._fft = new Uint8Array(this.bgmAnalyser.frequencyBinCount);
      this._beatAvg = 0.14; this._beatKick = 0;
    }
    this.low = ctx.createBiquadFilter(); this.low.type = 'lowshelf'; this.low.frequency.value = 140; this.low.gain.value = 0; this.low.connect(this.bgmGain);
    this.tone = ctx.createBiquadFilter(); this.tone.type = 'lowpass'; this.tone.frequency.value = 20000; this.tone.Q.value = 0.4; this.tone.connect(this.low);
    this.veil = gain(1, this.tone); this.breath = gain(1, this.veil); this.duck = gain(1, this.breath); this.gap = gain(1, this.duck);
    this.layBreath = gain(1, this.bgmGain); this.layDuck = gain(1, this.layBreath); this.layer = gain(1, this.layDuck); // 얹는 겹은 곡의 필터를 지나지 않는다: 곡이 어두워져도 겹은 또렷하다
    const len = sr, nb = ctx.createBuffer(1, len, sr), d = nb.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; this.noise = nb;
    // 뜯는 현(가야금 결) 파형
    const H = 14, re = new Float32Array(H), im = new Float32Array(H); for (let n = 1; n < H; n++) im[n] = Math.pow(n, -1.15) * (n % 5 === 0 ? 0.3 : 1); this.string = ctx.createPeriodicWave(re, im);
  }
  /** 첫 손짓에서 소리 길을 연다(효과음 아님 · iOS Safari 매너모드/WKWebView/interrupted 복귀 3중 해제 포함). 부적 해금음은 unlockFx() */
  unlock() {
    if (this.muted) return;
    // 1) iOS 17+ Safari 공식 AudioSession API: 옆면 무음(매너모드) 스위치가 켜져 있어도 게임 소리 정상 출력
    if (typeof navigator !== 'undefined' && navigator.audioSession) {
      try { if (navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; } catch {}
    }
    if (this.ctx && this.ctx.state === 'closed') this._rebuildCtx(true);
    else this._ensure();
    this.unlocked = true;
    this._bakeAhead();
    // 2) iOS 14~16 · 카톡 인앱(WKWebView) 폴백: 무음 1샘플 <audio> 1회 재생으로 AVAudioSession Playback 승격
    if (!this._iosTagUnlocked && typeof document !== 'undefined' && !this.offline) {
      this._iosTagUnlocked = true;
      try {
        const a = this._iosTag || (this._iosTag = document.createElement('audio'));
        a.setAttribute('playsinline', '');
        a.playsInline = true;
        a.preload = 'auto';
        a.src = SILENT_WAV;
        a.volume = 0.001;
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => { this._iosTagUnlocked = false; });
      } catch { this._iosTagUnlocked = false; }
    }
    if (this.ctx && !this.asleep) {
      // 3) WebKit WebAudio 하드웨어 출력 파이프 동기 1샘플 무음 버퍼 킥 (touchend/click 제스처 즉시 해제)
      if (!this._iosKicked || this.ctx.state !== 'running') {
        try {
          const b = this.ctx.createBuffer(1, 1, 22050), s = this.ctx.createBufferSource();
          s.buffer = b; s.connect(this.ctx.destination); s.start(0);
          if (this.ctx.state === 'running') this._iosKicked = true;
        } catch {}
      }
      if (this.ctx.state !== 'running') {
        this._safeResume(true, false);
      } else if (this.ctx.state === 'running') {
        if ((this._clockStuck || 0) >= 2) {
          const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
          // Fresh QA #7 H1: 단일 물리 탭의 4중 캡처 이벤트(pointerdown+touchstart+touchend+click)가 Layer-5 바운스를 건너뛰고 즉시 _rebuildCtx 하지 않게 450ms 디바운스
          if (!this._resuming && (!this._lastRecoverAt || now - this._lastRecoverAt >= 450)) {
            this._lastRecoverAt = now;
            if ((this._clockStuck || 0) >= 3) {
              this._rebuildCtx(true);
              if (this.ctx) this._safeResume(true, false);
            } else {
              this._clockStuck = 3;
              this._safeResume(true, true);
            }
          }
        } else {
          this._restore();
        }
      }
    }
    if (this.pendingBgm) { const k = this.pendingBgm; this.pendingBgm = null; this.bgm(k); }
    else if (!this.curKey && this._failedBgmKey && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
      const now = performance.now();
      if (!this._lastFailRetry || now - this._lastFailRetry > 15000) {
        this._lastFailRetry = now;
        const fk = this._failedBgmKey; this._failedBgmKey = null;
        if (this._bgmRetries) this._bgmRetries[fk] = 0;
        this.bgm(fk);
      }
    }
  }
  setVolumes(bgm, sfx) {
    this.bgmVol = bgm; this.sfxVol = sfx;
    if (!this.ctx) return;
    const set = (g, v) => {
      if (!g) return;
      if (!this.offline && this.ctx.state === 'running') {
        const t = this.ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setTargetAtTime(v, t, 0.015);
      } else {
        g.gain.value = v;
      }
    };
    set(this.bgmGain, bgm); set(this.sfxGain, sfx); set(this.gutGain, sfx); set(this.deep, sfx);
  }
  /** 실시간 BGM 주파수 분석 (테두리 불길·보스 비트 연출용). 저음·중음·고음·타격(kick) 0~1 반환 */
  beatEnergy() {
    if (!this.bgmAnalyser || !this.ctx || this.asleep || this.muted || !this.curKey || this.ctx.state !== 'running') {
      this._beatKick = (this._beatKick || 0) * 0.85;
      return { bass: 0, mid: 0, high: 0, kick: this._beatKick, key: this.curKey || null };
    }
    this.bgmAnalyser.getByteFrequencyData(this._fft);
    const d = this._fft;
    let b = 0, m = 0, h = 0;
    for (let i = 0; i <= 3; i++) b += d[i];
    for (let i = 4; i <= 16; i++) m += d[i];
    for (let i = 17; i <= 42; i++) h += d[i];
    const bass = b / (4 * 255), mid = m / (13 * 255), high = h / (26 * 255);
    const punch = bass * 0.72 + mid * 0.28;
    this._beatAvg = (this._beatAvg || 0.14) * 0.90 + punch * 0.10;
    const onset = Math.max(0, (punch - this._beatAvg * 1.05) * 4.6);
    if (onset > (this._beatKick || 0)) this._beatKick = Math.min(1, onset);
    else this._beatKick = Math.max(0, (this._beatKick || 0) * 0.84 - 0.012);
    return { bass, mid, high, kick: this._beatKick, key: this.curKey };
  }
  _ms() { return this.offline ? this.ctx.currentTime * 1000 : performance.now(); }

  // ── 배경음 ──
  /** 압축 음원 바이트만 미리 받아둔다(PCM 디코드 0MB · 보스 첫 진입 무음 제거) */
  prefetchBgm(key) {
    if (this.muted || this.offline || !key || !TRACKS[key] || this.tracks[key]?.loopBuf) return;
    const T = TRACKS[key];
    const u = (T.loop && (CAN_OGG ? T.loop : (T.fallbackLoop || T.loop))) || `bgm_${T.src || key}.mp3`;
    if (this._rawBytes.has(u)) return;
    this._rawBytes.set(u, fetch(DIR + u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
  }
  _decodeUrl(u) {
    const pre = this._rawBytes?.get(u);
    if (pre) this._rawBytes.delete(u);
    const getAb = pre ? pre.then((ab) => ab || fetch(DIR + u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)) : fetch(DIR + u).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null);
    return getAb.then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab.slice(0)) : null)).catch(() => null);
  }
  _releaseIdleTrack(k, x) {
    if (!x || this.cur === x) return;
    if (k === 'boss' || k === 'boss_yeomra' || k === 'boss_hidden') {
      x.loopBuf = null;
      x.introBuf = null;
      if (this.tracks[k] === x) delete this.tracks[k];
      return;
    }
    // 비보스 BGM도 LRU 기준으로 비활성 캐시를 최대 1곡만 유지(저사양 모바일 RAM 보호)
    const idle = Object.entries(this.tracks)
      .filter(([tk, tx]) => tx !== this.cur && tx.loopBuf && tk !== 'boss' && tk !== 'boss_yeomra' && tk !== 'boss_hidden')
      .sort((a, b) => (a[1].lastUsed || 0) - (b[1].lastUsed || 0));
    while (idle.length > 1) {
      const [tk, tx] = idle.shift();
      if (tx === this.cur) continue;
      tx.loopBuf = null; tx.introBuf = null;
      if (this.tracks[tk] === tx) delete this.tracks[tk];
    }
  }
  _stopBufTrack(e, release = false) {
    if (!e) return;
    if (e.fadeTimer) { clearTimeout(e.fadeTimer); e.fadeTimer = null; }
    if (e.nodes) {
      for (const s of e.nodes) { try { s.stop(); } catch (_) {} try { s.disconnect(); } catch (_) {} }
      e.nodes = [];
    }
    for (const d of e.decks || []) { try { d.el.pause(); } catch (_) {} }
    if (release && this.cur !== e) this._releaseIdleTrack(e.key, e);
  }
  _stopOtherTracks(keepKey) {
    for (const [k, x] of Object.entries(this.tracks)) {
      if (k === keepKey) continue;
      if (x.fadeTimer) { clearTimeout(x.fadeTimer); x.fadeTimer = null; }
      clearTimeout(x.swap); x.swap = null; x.going = 0;
      if (this.ctx && x.g) this._ramp(x.g.gain, 0, 0.14);
      x.fadeTimer = setTimeout(() => {
        x.fadeTimer = null;
        if (this.cur !== x) this._stopBufTrack(x, true);
      }, 180);
    }
  }
  _track(key) {
    if (this.tracks[key]) return this.tracks[key];
    const T = TRACKS[key]; if (!T) return null; const c = this.ctx; const e = this.tracks[key] = { key, T, act: 0, decks: [], bufMode: true, nodes: [] };
    e.g = c.createGain(); e.g.gain.value = 0; let out = e.g; e.level = T.gain || 1;
    if (T.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = T.lp; f.Q.value = 0.5; f.connect(out); out = f; }
    if (T.low) { const f = c.createBiquadFilter(); f.type = 'lowshelf'; f.frequency.value = 130; f.gain.value = T.low; f.connect(out); out = f; }
    e.g.connect(this.gap);
    e.out = out;
    // 전 트랙 단일 WebAudio AudioBufferSourceNode 0ms 갭리스 루프 (듀얼 <audio> 덱 동시 재생·ROADS 점프 어긋남·_strata 2중 겹침 원천 차단)
    if (T.loop) {
      const pickLoop = CAN_OGG ? T.loop : (T.fallbackLoop || T.loop);
      const altLoop = CAN_OGG ? T.fallbackLoop : T.loop;
      const pickIntro = T.intro ? (CAN_OGG ? T.intro : (T.fallbackIntro || T.intro)) : null;
      const altIntro = T.intro ? (CAN_OGG ? T.fallbackIntro : T.intro) : null;
      const loadLoop = () => this._decodeUrl(pickLoop).then((b) => b || (altLoop && altLoop !== pickLoop ? this._decodeUrl(altLoop) : null));
      const loadIntro = () => (pickIntro ? this._decodeUrl(pickIntro).then((b) => b || (altIntro && altIntro !== pickIntro ? this._decodeUrl(altIntro) : null)) : Promise.resolve(null));
      e.ready = Promise.all([loadIntro(), loadLoop()]).then(([ib, lb]) => {
        e.introBuf = ib; e.loopBuf = lb;
        if (!lb && this.tracks[key] === e) delete this.tracks[key];
      });
      return e;
    }
    const mp3 = `bgm_${T.src || key}.mp3`;
    e.ready = this._decodeUrl(mp3).then((lb) => {
      e.introBuf = null; e.loopBuf = lb;
      if (!lb && this.tracks[key] === e) delete this.tracks[key];
    });
    return e;
  }
  _file(name) { const u = `${DIR}bgm_${name}.mp3`; this.files = this.files || {}; return this.files[name] || (this.files[name] = Promise.race([fetch(u).then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? URL.createObjectURL(b) : u)).catch(() => u), new Promise((r) => setTimeout(r, 2000, u))])); }
  bgm(key) {
    if (this.muted || this.curKey === key) return;
    if (!this.unlocked) { this.pendingBgm = key; return; }
    this._ensure(); if (!this.ctx) return;
    const gen = (this._bgmGen = (this._bgmGen || 0) + 1);
    if (key !== 'boss_yeomra' && key !== 'boss_hidden' && this._trueWind) this.trueWindLoop?.(false);
    if (!key || CALM.has(key)) { this.heat(0); if (this.beatBpm) this.heartbeat(0); if (this.lay) { this.lay.want = this.lay.now = 0; this._danger(0); } }
    clearInterval(this.loopIv); this.loopIv = null;
    this._stopOtherTracks(key);
    this.curKey = key;
    if (!key) { this.cur = null; return; }
    const e = this._track(key); if (!e) { this.cur = null; return; }
    e.lastUsed = performance.now();
    this.cur = e;
    this._stopBufTrack(e);
    const fadeSec = (key === 'boss_yeomra' || key === 'boss_hidden') ? 0.22 : (key === 'boss' || key === 'tension') ? 0.35 : key === 'title' ? 0.85 : 0.55;
    e.ready.then(() => {
      if (this._bgmGen !== gen || this.cur !== e || !this.ctx) { this._releaseIdleTrack(key, e); return; }
      if (!e.loopBuf) {
        // 일시적 네트워크 끊김으로 BGM 로드 실패 시 무음 고착을 막고 자동 재시도(최대 2회) + online/unlock 복구
        this.curKey = null;
        this.cur = null;
        this._bgmRetries = this._bgmRetries || {};
        const tries = (this._bgmRetries[key] = (this._bgmRetries[key] || 0) + 1);
        if (tries <= 2) {
          setTimeout(() => {
            if (!this.curKey && !this.asleep && !this.muted && this._bgmGen === gen) this.bgm(key);
          }, tries === 1 ? 1500 : 3500);
        } else {
          this._failedBgmKey = key;
        }
        return;
      }
      if (this._bgmRetries) this._bgmRetries[key] = 0;
      this._failedBgmKey = null;
      this._stopBufTrack(e);
      // 페이드 중이 아닌 잔여 트랙 정리 (페이드 중인 트랙은 140ms 부드러운 크로스페이드 후 180ms에 자동 해제)
      for (const [k, x] of Object.entries(this.tracks)) {
        if (k !== key && !x.fadeTimer) this._stopBufTrack(x, true);
      }
      const c = this.ctx, t0 = c.currentTime + 0.04;
      let loopAt = t0;
      if (e.introBuf && (e.T.fresh || !e.used)) {
        const introSrc = c.createBufferSource();
        introSrc.buffer = e.introBuf;
        introSrc.connect(e.out);
        introSrc.onended = () => { const i = e.nodes?.indexOf(introSrc); if (i >= 0) e.nodes.splice(i, 1); try { introSrc.disconnect(); } catch {} };
        introSrc.start(t0);
        e.nodes.push(introSrc);
        loopAt = t0 + e.introBuf.duration;
      }
      const loopSrc = c.createBufferSource();
      loopSrc.buffer = e.loopBuf;
      loopSrc.playbackRate.value = e.T.rate || 1;
      loopSrc.loop = true;
      const dur = e.loopBuf.duration;
      const hasLoopSpan = typeof e.T.a === 'number' && typeof e.T.b === 'number' && e.T.a >= 0 && e.T.b > e.T.a + 1 && e.T.b <= dur + 0.5;
      loopSrc.loopStart = hasLoopSpan ? e.T.a : 0;
      loopSrc.loopEnd = hasLoopSpan ? Math.min(dur, e.T.b) : dur;
      loopSrc.connect(e.out);
      loopSrc.onended = () => { const i = e.nodes?.indexOf(loopSrc); if (i >= 0) e.nodes.splice(i, 1); try { loopSrc.disconnect(); } catch {} };
      loopSrc.start(loopAt, e.T.start || 0);
      e.nodes.push(loopSrc);
      e._needsRestart = false;
      e.used = true;
      e.g.gain.cancelScheduledValues(c.currentTime);
      e.g.gain.setValueAtTime(0, c.currentTime);
      this._ramp(e.g.gain, e.level, fadeSec);
    });
    e.beat = null; e.cut = null; e.bar = -1; this._air();
    if (key === 'title') {
      const mob = typeof document !== 'undefined' && (document.documentElement?.classList.contains('is-mobile') || document.documentElement?.classList.contains('is-ios'));
      if (mob) this.prefetchBgm('battle'); else this._track('battle');
    }
    if (key === 'battle') {
      // 첫 판 진입 직후 battle BGM 디코딩과 경합하지 않도록 tension/shop 선페치를 1.8초 지연 (모바일/iOS는 RAM 보호를 위해 압축 바이트만 선페치)
      clearTimeout(this._prefT);
      this._prefT = setTimeout(() => {
        if (this.curKey === 'battle' && !this.asleep) {
          const mob = typeof document !== 'undefined' && (document.documentElement?.classList.contains('is-mobile') || document.documentElement?.classList.contains('is-ios'));
          if (mob) this.prefetchBgm('tension'); else this._track('tension');
          this.prefetchBgm('shop');
        }
      }, 1800);
    }
  }
  /** 반복: 두 번째 재생기를 a+1초에 대기시켰다가, 첫 재생기가 b+1초(같은 소리)에 닿을 때 짧게 겹쳐 넘긴다 */
  _loop(e) {
    if (this.cur !== e || this.asleep) return; const { rate = 1 } = e.T; const A = e.decks[e.act], B = e.decks[1 - e.act], cut = this._cut(e, A.el.currentTime), left = (cut.from - A.el.currentTime) / rate;
    if (!e.cued && left < 4) { e.cued = true; try { B.el.currentTime = cut.to; } catch (x) { /* 탐색 불가 */ } }
    if (e.swap || (e.going && performance.now() - e.going < 1500) || (left > 0.6 && !A.el.ended)) return; // 갈아타는 중이면 또 걸지 않는다
    e.swap = setTimeout(() => {
      e.swap = null; if (this.cur !== e) return; const my = e.going = performance.now();
      const go = () => {
        if (e.going !== my) return; e.going = 0; if (this.cur !== e) { B.el.pause(); return; }
        const t = this.ctx.currentTime, x = 0.07; this.seamOff = (A.el.currentTime - (cut.from - cut.to)) - B.el.currentTime + 0.018; // 두 재생기의 어긋남(초, 실측 출력 지연 18ms 포함) — 다음 이음매에서 덜어 낸다
        if (Math.abs(this.seamOff) < 0.15) this.seamLag = Math.max(0, Math.min(0.12, this.seamLag + (this.seamOff / rate) * 0.7));
        A.g.gain.cancelScheduledValues(t); A.g.gain.setValueAtTime(1, t); A.g.gain.linearRampToValueAtTime(0, t + x); B.g.gain.cancelScheduledValues(t); B.g.gain.setValueAtTime(0, t); B.g.gain.linearRampToValueAtTime(1, t + x);
        setTimeout(() => A.el.pause(), 160); e.act = 1 - e.act; e.cued = false; if (e.beat != null) e.beat -= cut.from - cut.to; e.cut = null; this.seams = (this.seams || 0) + 1;
      };
      B.el.addEventListener('playing', go, { once: true }); B.el.play().catch(() => { B.el.removeEventListener('playing', go); if (e.going === my) e.going = 0; });
    }, Math.max(0, (left - this.seamLag) * 1000));
  }
  _ramp(p, v, s) { const t = this.ctx.currentTime; const now = p.value; p.cancelScheduledValues(t); p.setValueAtTime(now, t); p.linearRampToValueAtTime(v, t + s); }
  duckBgm(depth = 0.65, hold = 0.45, hero = false) {
    // 액션 시 BGM이 뚝 끊겨 들리지 않도록 부드러운 덕킹 하한(0.62)과 완만한 어택(0.10s) 유지 (보스·잭팟 등 클라이맥스 hero 호출 시 0.32까지 허용)
    if (!this.ctx || this.held) return;
    const t = this.ctx.currentTime, floor = hero ? Math.max(0.32, Math.min(1, depth)) : Math.max(0.62, Math.min(1, depth)), keep = Math.min(0.75, Math.max(0.08, hold));
    for (const g of [this.duck.gain, this.layDuck.gain]) {
      const now = g.value;
      g.cancelScheduledValues(t); g.setValueAtTime(now, t);
      g.linearRampToValueAtTime(floor, t + 0.10);
      g.setValueAtTime(floor, t + 0.10 + keep);
      g.linearRampToValueAtTime(1, t + 0.10 + keep + 0.55);
    }
  }
  /** 결정의 순간: 배경음을 눌러 두었다가(일반 최소 0.58 · deep=true 시 대형 잭팟 진공 0.02까지 허용) 풀어 준다(1) */
  holdDuck(depth = 1, attack = 0.35, deep = false) {
    if (!this.ctx) return;
    const floor = depth < 1 ? Math.max(deep ? 0.02 : 0.58, depth) : 1;
    const seconds = floor < 1 ? Math.max(deep ? 0.015 : 0.22, attack) : Math.min(0.35, attack);
    this._ramp(this.duck.gain, floor, seconds); this._ramp(this.layDuck.gain, floor, seconds); this.held = floor < 1;
  }
  /** 화면이 부르는 한 가지 이름. go: 지금 부른 고(0이면 겹이 두 마디에 하나씩 빠진다), round: 1~6, danger: 질 확률(0~1, 0.5부터 음악이 비켜서고 심장 북만), final: 결승인가.
   *  같은 값으로 몇 번을 불러도 된다. 한 번도 부르지 않으면 곡은 원래대로 처음부터 끝까지 돈다 */
  bgmLayer(go = 0, round = 1, danger = 0, final = round >= 6) {
    const L = this.lay || (this.lay = { want: 0, now: 0, night: 1, final: false }); L.want = Math.max(0, Math.min(6, Math.round(go) || 0)); L.night = final ? 6 : Math.max(1, Math.min(5, Math.round(round) || 1)); L.final = !!final;
    if (!this.ctx) return; this._air(); this._danger(danger === true ? 0.7 : +danger || 0);
  }
  /** 곡의 음색: 밤의 깊이와 고 열기 가운데 더 어두운 쪽 */
  _air(sec = 1.2) {
    if (!this.lay || !this.ctx) return; const [lp, low] = this.cur && !BARS[this.cur.key] ? NIGHT[0] : NIGHT[this.lay.night], c = this.ctx, t = c.currentTime, f = this.tone.frequency, now = f.value, to = Math.min(lp, WARM[this.heatLv]); if (this.airTo === to + low + this.heatLv) return; this.airTo = to + low + this.heatLv;
    f.cancelScheduledValues(t); f.setValueAtTime(now, t); f.exponentialRampToValueAtTime(to, t + sec); this._ramp(this.low.gain, low + HEAT[this.heatLv].low * 0.5, sec);
  }
  /** 질 것 같은 자리: 음악과 겹이 물러나고 심장 북만 남는다 */
  _danger(p) {
    const on = p >= 0.5; if (on === this.risk > 0) { if (on) this.risk = p; return; } this.risk = on ? p : 0; this._ramp(this.veil.gain, on ? 0.45 : 1, on ? 0.45 : 1.1); this._ramp(this.layer.gain, on ? 0.25 : 1, on ? 0.3 : 1.1); this._pulse();
  }
  /** 다음에 갈아탈 자리. 구간표가 있으면 구간이 끝날 때마다 새로 고르고, 없으면 끝에서 처음으로 */
  _cut(e, x) {
    const R = this.lay && ROADS[e.key], { a, b } = e.T, home = { from: b + SEAM, to: a + SEAM }; if (!R) return home; const c = e.cut; if (c && x < c.end && x > c.start - 1.5) return c;
    const S = this._starts(e.key), n = R.length; let i = R.findIndex(([p, q]) => x + 0.3 >= S[p] && x + 0.3 < S[q]); if (i < 0) i = x < 1 ? 0 : n - 1; const [p, q, to] = R[i]; e.seen = e.seen || R.map(() => -9); e.seen[i] = e.step = (e.step || 0) + 1; e.took = e.took || {}; const age = (k) => e.step - Math.max(e.seen[k], -4) + 1.5 * (e.step - (e.took[i + '>' + k] ?? -6)) + Math.random() * 3, k = [...new Set(to)].map((v) => [age(v), v]).sort((p1, p2) => p2[0] - p1[0])[0][1]; e.took[i + '>' + k] = e.step; // 오래 안 간 구간, 오래 안 쓴 길부터
    if (k === i + 1) e.cut = { from: Infinity, to: 0, start: S[p], end: S[q] - 0.25 }; else if (k === 0 && i === n - 1 && R[0][0] === 0) e.cut = { ...home, start: S[p], end: b + 9 }; else e.cut = { from: S[q] - 0.09, to: S[R[k][0]] - 0.09, start: S[p], end: S[q] + 9 }; return e.cut;
  }
  /** 마디가 시작하는 때(파일의 초). 두 바퀴치 */
  _starts(key) { this.at = this.at || {}; if (this.at[key]) return this.at[key]; const B = BARS[key], o = [0.9]; for (let i = 0; i < B.length * 2; i++) o.push(o[i] + B[i % B.length]); return (this.at[key] = o); }
  /** 지금 곡의 자리에서 0.6초 앞까지 칠 것을 걸어 둔다. 건너뛸 자리가 그 안에 있으면 건너간 뒤의 박까지 이어서 건다 */
  _follow(e) {
    const A = e.decks[e.act].el; if (!this.lay || !BARS[e.key] || this.cur !== e || this.asleep || e.going || A.paused || !this.ctx || (!this.offline && this.ctx.state !== 'running')) return; const x = A.currentTime, c = this._cut(e, x), D = c.from - c.to, to = x + 0.6;
    if (e.beat == null || Math.abs(e.beat - x) > 1.2) e.beat = x + 0.02; if (to <= e.beat) return;
    if (e.beat < c.from) this._strata(e, e.beat, Math.min(to, c.from), x); if (to > c.from) this._strata(e, Math.max(e.beat, c.from) - D, to - D, x - D); e.beat = to;
  }
  /** 곡 시각 from~to 에 드는 겹을 낸다. x 는 지금 곡 시각 */
  _strata(e, from, to, x) {
    const S = this._starts(e.key), n = BARS[e.key].length, L = this.lay, d0 = this.dst; this.dst = this.layer;
    try { for (let j = 0; j < S.length - 1 && S[j] < to; j++) {
      if (S[j + 1] <= from) continue; const t = S[j], d = S[j + 1] - t, u = d / 12; if (e.bar !== j) { e.bar = j; this._bar(e, j % n, t - x, d); }
      const q = e.st, N = q.now, g = q.v; if (this.risk) continue;
      const hit = (c, name, o) => { const p = t + (c + (c % 3 === 2 ? 0.1 : 0)) * u + q.lag; if (p < from || p >= to || p < x) return; this._sample(name, { ...o, g: o.g * g * rnd(0.82, 1.12), rate: (o.rate || 1) * rnd(0.975, 1.025), when: p - x + rnd(0, 0.009) }); };
      const say = (c, m, len, o = {}) => { const p = t + c * u + q.lag; if (p < from || p >= to || p < x) return; const f = m - 65, sec = len * u; this._sample('haelong', { rate: Math.pow(2, f / 12) * (o.off || 1), g: (o.g || 0.3) * g, at: 0.07, cut: Math.min(3, sec) * 1.15, lp: 4200, when: p - x }); };
      if (q.fill) for (let k = 0; k < 6; k++) hit(8.6 + k * 0.56, 'buk', { rate: 0.86 + k * 0.015, g: (0.09 + 0.045 * k) * (0.7 + 0.12 * N) }); if (q.open) { hit(0, 'jing', { rate: 0.8, g: 0.24 + 0.03 * N, cut: 3 }); hit(0, 'daebuk', { rate: 0.85, g: 0.3 }); } // 여덟 마디의 채움, 비웠다 돌아오는 첫 박
      if (L.final) { if (!q.open && j % 4 === 0) hit(0, 'jing', { rate: 0.6, g: 0.26, lp: 1800, cut: 3.4 }); if (j % 2 === 0) hit(0, 'ajaeng', { rate: Math.pow(2, (CALLS[e.key].root - 60) / 12), g: 0.3, at: 0.2, lp: 900 }); hit(6, 'daebuk', { rate: 0.62, g: 0.24, lp: 500 }); } // 결승은 바닥이 따로 운다
      else if (L.night > 2) { const w = L.night - 2; if (j % 2 === 0) hit(0, 'ajaeng', { rate: Math.pow(2, (CALLS[e.key].root - 60) / 12), g: 0.09 * w, at: 0.25, lp: 700 }); hit(0, 'daebuk', { rate: 0.62, g: 0.09 * w, lp: 480 }); if (j % 4 === 2) hit(9, 'daebuk', { rate: 0.58, g: 0.07 * w, lp: 420 }); if (j % 8 === 4) hit(0, 'jing', { rate: 0.55, g: 0.055 * w, lp: 1400, at: 0.05, cut: 3.4 }); } // 깊은 밤: 먼 큰북과 아쟁이 바닥에 깔린다
      if (N < 1) continue; [...LAY.buk[q.p]].forEach((c, k) => { if (c === 'B') hit(k, 'daebuk', { rate: 0.92, g: 0.32 + 0.02 * N }); else if (c === 'b') hit(k, 'buk', { rate: 0.8, g: 0.2 + 0.02 * N }); });
      if (N < 2) continue; if (j % 4 === 0 && !q.open) hit(0, 'jing', { rate: 0.82, g: 0.24, cut: 2.8 }); [...LAY.kk[q.k]].forEach((c, k) => { if (c !== '.') hit(k, 'kkwaeng', { rate: 0.92, g: (c === 'G' ? 0.085 : 0.05) * (1 + 0.08 * N), cut: c === 'G' ? 0.26 : 0.07 }); });
      if (N < 3) continue; [...LAY.run[q.r]].forEach((c, k) => { if (c !== '.') hit(k, 'buk', { rate: 1.12, g: 0.09 + 0.011 * k + 0.015 * (N - 3) }); }); if (j % 2 === 0) hit(0, 'ajaeng', { rate: Math.pow(2, (CALLS[e.key].root - 48) / 12), g: 0.2, at: 0.12, lp: 2200 });
      for (const [c, m, len] of CALLS[e.key].say[q.s]) { const cell = c - 12 * (j % 4); if (cell >= 0 && cell < 12) { say(cell, m, len); if (N > 3) say(cell + 0.12, m, len, { off: 1.045, g: 0.14 }); } }
      if (N > 4) [3, 6, 9].forEach((k) => hit(k, 'daebuk', { rate: 1.05, g: 0.16 + 0.02 * (N - 5) }));
    } } finally { this.dst = d0; }
  }
  /** 새 마디: 겹을 하나 올리거나 내리고, 무늬·세기·때를 조금 바꾸고, 구간의 끝(여덟 마디쯤)은 채우고 두 구간에 한 번(열여섯 마디쯤)은 뒤 반을 비운다. in 은 이 마디까지 남은 초 */
  _bar(e, i, into, d) {
    const L = this.lay, o = e.st || { v: 1, lag: 0, p: 0, k: 0, r: 0, s: 0 }, N = (e.barN = (e.barN || 0) + 1), pick = (n, was) => (was + 1 + Math.floor(Math.random() * (n - 1))) % n; if (L.now < L.want) L.now++; else if (L.now > L.want && N % 2 === 0) L.now--;
    const last = ROADS[e.key].some(([, q]) => q === i + 1); if (last) e.ends = (e.ends || 0) + 1; const lull = last && e.ends % 2 === 0 && !this.risk; e.st = { now: L.now, v: Math.max(0.86, Math.min(1.14, o.v + rnd(-0.08, 0.08))), lag: Math.max(-0.008, Math.min(0.012, o.lag + rnd(-0.006, 0.006))), p: N % 2 ? pick(LAY.buk.length, o.p) : o.p, k: N % 2 ? o.k : pick(LAY.kk.length, o.k), r: pick(LAY.run.length, o.r), s: i % 4 === 0 ? pick(3, o.s) : o.s, fill: last, open: !!o.lull, lull };
    // 16마디마다 BGM을 0.16으로 뚝 끊는 lull 드롭 제거(음악 끊김 오인 방지)
  }
  /** 고 열기 0~3: 배경음이 점점 어둡고 낮아지고, 실녹음 심장 박동이 커진다 (톱니파 신스 드론 전면 제거) */
  heat(level = 0) {
    const lv = Math.max(0, Math.min(3, Math.round(level) || 0)); if (this.muted || (lv === this.heatLv)) return; this.heatLv = lv;
    if (!lv && !this.ctx) return; this._ensure(); if (!this.ctx) return; const H = HEAT[lv], c = this.ctx, t = c.currentTime;
    const f = this.tone.frequency, now = f.value; f.cancelScheduledValues(t); f.setValueAtTime(now, t); f.exponentialRampToValueAtTime(H.lp, t + 1.2); this._ramp(this.low.gain, H.low, 1.2); this.airTo = null; this._air();
    if (!this.beatBpm) this._pulse();
  }

  // ── 합성 재료 ──
  /** 소리가 가득 찼나: 자리(_seat) 밖의 소리는 130개까지만 */
  _full() { return !this.bag && !this.vip && this.voices >= 130; }
  _env(a, t, at, g, dur) { a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + at); a.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(dur, at + 0.01)); }
  _end(s, t = 0) { if (this.bag) this.bag.push([s, t]); this.voices++; if (!this.vip && !this.bag) this.on.add(s); s.onended = () => { this.voices = Math.max(0, this.voices - 1); this.on.delete(s); try { s.disconnect(); } catch {} }; }
  /** 자리를 비운다: 지금 울리는 잔소리를 모두 거두고(0.03초), build 의 소리는 목소리 수를 따지지 않고 낸다. 고비와 끝만 쓴다 */
  _alone(build, to = this.gutGain) {
    const t = this.ctx.currentTime + 0.03; for (const x of this.on) try { x.stop(t); } catch (e) { /* 이미 끝난 소리 */ } this.on.clear(); const v = this.vip; this.vip = true; try { this._via(build, to); } finally { this.vip = v; }
  }
  /** 가야금처럼 뜯는 음: 합성 뿅뿅음 대신 실제 녹음된 가야금(gaya/gayahi) 샘플을 우선 사용한다 */
  _pluck(f, { g = 0.4, dur = 0.4, when = 0 } = {}) {
    if (this._full()) return;
    if (this.buf.gaya || this.buf.gayahi) {
      this._gaya(f, { g: g * 1.15, dur: Math.max(0.22, dur * 1.15), when, lp: 4200 });
      return;
    }
    this._sample('tok', { rate: Math.max(0.6, Math.min(1.6, f / 440)), g: g * 0.7, when });
  }
  /** 놋쇠: 징 샘플을 따뜻한 사찰 동종 대역(<=1.45x, 2600Hz LPF)으로 겹쳐 고배속 금속 피로감 제거 */
  _metal(f, { g = 0.2, dur = 0.5, when = 0 } = {}) {
    const base = Math.max(0.65, Math.min(1.18, f / 180));
    [[1, 1], [1.22, 0.42], [1.44, 0.18]].forEach(([m, a]) => this._sample('jing', { rate: base * m * rnd(0.985, 1.015), g: g * a * 2.0, cut: dur, lp: 2600, when }));
  }
  /** 무당 방울 실녹음 흔들기 (합성 쇠울림 대체) */
  _jingle(n = 6, { g = 0.1, dur = 0.3, when = 0 } = {}) {
    if (this.buf.bell) {
      const hits = Math.min(3, Math.max(1, Math.round(n / 3)));
      for (let i = 0; i < hits; i++) this._sample('bell', { rate: rnd(0.95, 1.15), g: Math.min(0.65, g * 3.8) * rnd(0.85, 1.1), cut: Math.max(0.18, dur), when: when + (i * dur * 0.45) / hits });
      return;
    }
    for (let i = 0; i < n; i++) { const w = when + dur * (i + Math.random()) / n; this._sample('kkwaeng', { rate: rnd(2.3, 3.6), g: g * rnd(0.9, 2), cut: rnd(0.05, 0.12), when: w }); }
  }
  /** 화투 여러 장이 쓸리며 부딪는 실녹음 셔플 소리 (합성 노이즈 완전 제거) */
  _riffle(n, dur, { g = 0.5, when = 0, f = 1900 } = {}) {
    if (this.buf.shuffle) {
      this._sample('shuffle', { rate: Math.max(0.85, Math.min(1.5, 0.65 / Math.max(0.25, dur))) * rnd(0.96, 1.04), g: Math.min(0.9, g * 1.15), cut: Math.min(0.75, dur + 0.08), lp: Math.max(2400, f * 2.2), when });
      return;
    }
    this._sample('slide', { rate: rnd(0.95, 1.15), g: g * 0.6, cut: Math.min(0.4, dur), when });
  }
  _sample(key, { rate = 1, g = 1, when = 0, cut = 0, lp = 0, hp = 0, at = 0, from = 0, off = 0 } = {}) {
    if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return false;
    const b = this.buf[key]; if (!b) return false; if (this._full()) return true;
    const c = this.ctx, t = this._t() + when; const s = c.createBufferSource(); s.buffer = b; s.playbackRate.value = rate; if (from) { s.playbackRate.setValueAtTime(rate * Math.pow(2, from / 12), t); s.playbackRate.setTargetAtTime(rate, t + 0.012, 0.022); } /* 아래(또는 위)에서 꺾어 들어온다 */ const a = c.createGain(); if (at) { a.gain.setValueAtTime(0.0001, t); a.gain.linearRampToValueAtTime(g, t + at); } else a.gain.setValueAtTime(g, t); if (cut) a.gain.exponentialRampToValueAtTime(0.001, t + cut); let o = s; for (const [ty, f] of [['lowpass', lp], ['highpass', hp]]) if (f) { const q = c.createBiquadFilter(); q.type = ty; q.frequency.value = f; o.connect(q); o = q; } o.connect(a); a.connect(this.dst || this.sfxGain);
    try { s.start(t, off ? Math.min(off, Math.max(0, b.duration - 0.05)) : 0); if (cut) s.stop(t + cut); this._end(s, t); } catch (_) { try { s.disconnect(); a.disconnect(); } catch {} return false; }
    return true;
  }
  /** 연출 속도(설정의 1·1.6·2.4배). core.js 가 speed 를 넣어 주면 그것을, 아니면 굿판(#gut)에 적힌 값을 읽는다 */
  _spd() { let v = this.speed; if (!v && !this.offline && typeof document !== 'undefined') v = parseFloat(document.getElementById('gut')?.style.getPropertyValue('--spd')); return v >= 1 && v <= 4 ? v : 1; }
  /** build 안의 소리를 다른 길(기본은 마당 울림)로 보낸다 */
  _via(build, to = this.deep) { const d = this.dst; this.dst = to; try { build(); } finally { this.dst = d; } }
  /** 가야금 한 음(진짜 뜯은 소리). 고옥타브(720Hz 초과)는 자연스럽게 옥타브를 접어 칩멍크·삐용음 완전 방지 */
  _gaya(f, { g = 0.5, dur = 0.8, when = 0, lp = 3800 } = {}) {
    let freq = f;
    while (freq > 720) freq *= 0.5;
    while (freq < 140) freq *= 2;
    const hi = freq > 300;
    const rate = Math.max(0.68, Math.min(1.85, freq / (hi ? 392 : 196)));
    this._sample(hi ? 'gayahi' : 'gaya', { rate, g: g * ease(freq), cut: dur, when, lp: lp || 3800 });
  }
  _ok() {
    if (this.muted) return false;
    this._ensure();
    if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return false;
    // Cycle 6: 플레이 중 iOS 블루투스/알림 전환으로 visibilitychange 없이 오디오 시계만 멈춘 상태 감지 (≥4초 간격 · 유휴 타이머 0)
    if (!this.offline && !this.asleep && this.unlocked && typeof performance !== 'undefined') {
      const now = performance.now(), ct = this.ctx.currentTime;
      if (!this._wdWall) {
        this._wdWall = now; this._wdCtxT = ct;
      } else if (now - this._wdWall >= 4000) {
        if (ct <= (this._wdCtxT ?? 0) + 0.01) {
          this._clockStuck = Math.max(2, (this._clockStuck || 0) + 1);
          if (typeof document === 'undefined' || !document.hidden) this.onAudioStuck?.(true);
        } else if (this._clockStuck > 0 && ct > (this._wdCtxT ?? 0) + 0.05) {
          this._clockStuck = 0;
          this.onAudioStuck?.(false);
        }
        this._wdWall = now; this._wdCtxT = ct;
      }
    }
    this.played++;
    return true;
  }
  /** 같은 소리가 너무 촘촘히 겹치거나(ms) 소리가 이미 가득 찼으면 건너뛴다 */
  /** 소리를 세울 시각. _once 안에서는 처음 읽은 값 하나를 함께 쓴다: 부르는 사이 시계가 3ms쯤 나아가면 낮은 북끼리 어긋나 칠 때마다 크기가 달라진다 */
  _t() { return this.t0 ?? this.ctx.currentTime; }
  _once(build) { const p = this.t0; this.t0 = p ?? this.ctx.currentTime + 0.004; try { build(); } finally { this.t0 = p; } }
  _busy(name, ms) { const n = this._ms(); if (n - (this.last[name] ?? -1e9) < ms || (this.voices > 110 && !/^chain/.test(name))) return true; this.last[name] = n; return false; }
  /** 직전과 다른 변주 번호 */
  _alt(name, n) { const p = this.last['#' + name]; let v = Math.floor(Math.random() * (p == null ? n : n - 1)); if (p != null && v >= p) v++; this.last['#' + name] = v; return v; }
  /** 연쇄 칸: 부르는 쪽이 번호를 따로 세도 이어지는 동안에는 절대 내려가지 않는다. 같은 순간에 겹쳐 부르면 같은 칸 */
  _step(k) { const n = this._ms(), c = this.chain, dt = n - c.t; let v = Math.max(0, k | 0); if (dt < 1800) v = dt < 30 ? Math.max(v, c.k) : Math.max(v, c.k + 1); c.k = Math.min(v, 40); c.t = n; return Math.min(c.k, LADDER_TOP); }

  /** 첫 클릭에서는 소리 길이 아직 깨는 중이다. 버리지 않고 깨어나자마자 낸다(0.6초 넘게 늦으면 그만둔다) */
  _soon(fn) { if (this.muted || this.asleep) return; this._ensure(); if (!this.ctx) return; if (this.offline || (this.ctx.state === 'running' && this.buf.tok)) { if (this._ok()) fn(); return; } const t = performance.now(), got = Promise.race([this.ready, new Promise((r) => setTimeout(r, 180))]); Promise.all([this.ctx.resume(), got]).then(() => { if (performance.now() - t < 600 && this._ok()) fn(); }).catch(() => {}); }

  // ── 효과음: 문 ── (첫 클릭에 나므로 샘플 없이 합성만)
  /** 때리는 힘(hits: [초, 세기, 부드러움 초])과 긁는 잡음(rub: 초→세기)을 나무 몸통(modes: [Hz, 여운 초, 크기])에 넣어 울린 버퍼 */
  _wood(sec, modes, hits, rub, dry = 0.25) {
    const sr = this.ctx.sampleRate, n = Math.round(sec * sr), x = new Float32Array(n), b = this.ctx.createBuffer(1, n, sr), y = b.getChannelData(0);
    for (const [t, g, w] of hits) { const i0 = Math.round(t * sr), L = Math.max(2, Math.round(w * sr)); for (let i = 0; i < L && i0 + i < n; i++) x[i0 + i] += g * Math.sin(Math.PI * i / L) ** 2 * (1 + 0.5 * (Math.random() * 2 - 1)); }
    if (rub) { let lp = 0; for (let i = 0; i < n; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.22; x[i] += lp * rub(i / sr); } }
    for (const [f, d, a] of modes) { const r = Math.exp(-6.9 / (d * sr)), c = 2 * r * Math.cos(2 * Math.PI * f / sr), q = r * r, k = a * Math.sin(2 * Math.PI * f / sr); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const v = k * x[i] + c * y1 - q * y2; y2 = y1; y1 = v; y[i] += v; } }
    let pk = 1e-6; for (let i = 0; i < n; i++) { y[i] += dry * x[i]; pk = Math.max(pk, Math.abs(y[i])); } const fo = Math.round(sr * 0.03); for (let i = 0; i < n; i++) y[i] *= Math.min(1, (n - i) / fo) / pk; return b;
  }
  _play(b, g, when = 0, rate = 1) { if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return; const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = rate; a.gain.value = g; s.connect(a); a.connect(this.dst || this.sfxGain); try { s.start(this._t() + when); this._end(s, this._t() + when); } catch (_) { try { s.disconnect(); a.disconnect(); } catch {} } }
  /** 나무 문틀을 손마디로: 똑, 똑똑 (실녹음 나무 두드림 사용) */
  knock() {
    this._soon(() => [[0, 1], [0.24, 0.72], [0.375, 0.92]].forEach(([w, g]) => {
      if (this.buf.knock) {
        this._sample('knock', { rate: rnd(0.93, 1.06), g: 0.92 * g, when: w });
      } else {
        this._sample('tok', { rate: 0.65 * rnd(0.96, 1.04), g: 0.85 * g, when: w });
      }
    }));
  }
  /** 문이 열린다: 묵직한 나무 쿵 한 번, 그리고 아주 멀리서 징. 끌리는 소리는 넣지 않는다(합성으로는 싸구려가 된다) */
  door() {
    this._soon(() => {
      if (!this.buf.daebuk) { this._play(this._wood(0.4, [[68, 0.26, 0.8], [104, 0.2, 0.8], [172, 0.14, 0.9], [290, 0.09, 0.8], [510, 0.05, 0.6], [930, 0.03, 0.35]], [[0, 1, 0.005], [0.03, 0.22, 0.004]], null, 0.1), 1.25, 0.02); return; } // 샘플이 아직 없으면 문설주에 닿는 쿵만
      this._via(() => {
        this._sample('tok', { rate: 0.55, g: 0.9 }); this._sample('tok', { rate: 0.42, g: 0.7, when: 0.07 }); // 빗장이 풀린다
        [[0.55, 0.42, 0.08, 0.34], [0.74, 0.5, 0.3, 0.3], [0.6, 0.36, 0.46, 0.26]].forEach(([r, g, w, d]) => this._sample('ajaeng', { rate: r, g, when: w, at: 0.05, cut: d, hp: 420, lp: 3600 })); for (let i = 0; i < 9; i++) this._sample('tok', { rate: rnd(0.8, 1.5), g: rnd(0.05, 0.14), when: 0.1 + 0.05 * i + rnd(0, 0.02) }); // 돌쩌귀가 운다: 아쟁을 느리게 긁은 소리
        this._sample('daebuk', { rate: 0.6, g: 1, when: 0.62 }); this._sample('tok', { rate: 0.36, g: 1, when: 0.622 }); this._sample('janggu', { rate: 0.62, g: 0.5, when: 0.63 }); this._sample('tok', { rate: 0.6, g: 0.2, when: 0.78 }); // 문짝이 벽에 닿는 쿵
        this._sample('jing', { rate: 0.78, g: 0.5, when: 1.05, at: 0.06, lp: 2200 });
      });
    });
  }
  // ── 효과음: 패 ──
  /** Grok R22 TOP 3: 180ms 이내 연속 타격 시 귀 피로 방지 유한 덕킹(0.72 → 120ms 복귀, 저사양 시 생략) */
  _rapidDuck() {
    const now = this._ms(), gap = now - (this._lastHitAt || 0);
    this._lastHitAt = now;
    if (gap > 180 || gap <= 0 || !this.hitDuck || !this.ctx || this.offline) return;
    if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('low-spec')) return;
    try {
      const g = this.hitDuck.gain, t = this.ctx.currentTime;
      g.cancelScheduledValues(t);
      g.setValueAtTime(0.72, t);
      g.linearRampToValueAtTime(1, t + 0.12);
    } catch {}
  }
  /** Grok R22 TOP 3: 10연쇄+ 임계점 80ms 서브베이스 타격(저사양·무음 시 자동 생략) */
  chainSubHit() {
    if (!this._ok() || this.silent || this.muted || this.offline || !this.ctx) return;
    if (typeof document !== 'undefined' && document.documentElement?.classList?.contains('low-spec')) return;
    try {
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(64, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.08);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.36, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g); g.connect(this.sfxGain);
      o.start(t); o.stop(t + 0.085);
      o.onended = () => { try { o.disconnect(); g.disconnect(); } catch {} };
    } catch {}
  }
  /** 화투 패를 담요에 내려치는 "착!" — power 0~1 */
  slap(power = 0.6) {
    if (!this._ok()) return; this._rapidDuck(); const p = Math.max(0.15, Math.min(1, power)), run = this._running(), hot = run ? Math.min(1, Math.max(0, this.run.n - 8) / 14) : 0; /* 빨라지면 센 박만 앞에 세운다 */ this.lastSlap = this._ms(); this._card((0.42 + 0.62 * p) * (run ? Math.min(1, Math.max(0.3, (this._ms() - (this.run.t ?? -1e9)) * this._spd() / 420)) : 1) * (run ? (p < 0.45 ? 0.45 - 0.25 * hot : 1.15 * (1 - hot * [0, 0.5, 0.2, 0.42][this.run.beat % 4])) : 1), 0, 0.95 - 0.13 * p, 3000 + 6000 * p);
    if (p > 0.8 && !run) this._card(0.5, rnd(0.012, 0.02), 0.74, 1400); // 세게 치면 판이 한 번 더 눌린다
  }
  /** 두꺼운 화투 한 장 짝! 달라붙는 실녹음 타격(slap1~4 4개 테이크 순환) */
  _card(g = 0.7, when = 0, rate = 1, lp = 0) {
    if (this.buf.slap1) {
      const k = 'slap' + (1 + this._alt('card', 4));
      this._sample(k, { rate: rate * rnd(0.96, 1.05), g: g * rnd(0.92, 1.08) * 1.35, when, lp: lp && lp < 8500 ? lp : 0 });
      return;
    }
    if (!this.ctx || (!this.offline && this.ctx.state !== 'running')) return;
    while (this.cards.length < 6) this.cards.push(this._bakeCard(this.cards.length)); if (this._full()) return; const c = this.ctx, t = this._t() + when, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.cards[this._alt('card', 6)]; s.playbackRate.value = rate * rnd(0.965, 1.035); a.gain.value = g * rnd(0.88, 1.08) * 1.25; let o = s; if (lp && lp < 8500) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.3; o.connect(f); o = f; } o.connect(a); a.connect(this.dst || this.sfxGain); try { s.start(t); this._end(s, t); } catch (_) { try { s.disconnect(); a.disconnect(); } catch {} }
  }
  /** 화투 한 장이 나무판에 붙는 소리를 만들어 둔다. 뻣뻣한 종이가 끝에서 끝으로 차르르 눕고(몇 번의 잔 부딪힘), 판이 낮게 한 번 눌린다. 음이 있는 울림을 넣으면 빈 나무 상자처럼 들려서, 몸통도 음 없는 잡음으로 만든다 */
  _bakeCard(q) {
    const sr = this.ctx.sampleRate, n = Math.round(sr * 0.22), b = this.ctx.createBuffer(1, n, sr), y = b.getChannelData(0), v = [1, 0.95, 1.05, 0.98, 1.07, 0.92][q % 6], hits = [[0, 1]]; let t = 0; for (let k = 0; k < 4; k++) { t += rnd(0.0012, 0.0034); hits.push([t, rnd(0.4, 0.85) * (1 - k * 0.13)]); }
    const lp = (f) => 1 - Math.exp(-2 * Math.PI * f * v / sr), band = (lo, hi, env, g) => { const a = lp(hi), c = lp(lo); let l1 = 0, l2 = 0, h1 = 0, h2 = 0, e = 0; const x = new Float32Array(n); for (let i = 0; i < n; i++) { l1 += (Math.random() * 2 - 1 - l1) * a; l2 += (l1 - l2) * a; h1 += (l2 - h1) * c; h2 += (l2 - h1 - h2) * c; const z = l2 - h1 - h2; x[i] = z; e += z * z; } const k = g / Math.sqrt(e / n); for (let i = 0; i < n; i++) y[i] += x[i] * k * env(i / sr); };
    const snap = (t) => { let e = 0; for (const [w, a] of hits) if (t > w) e += a * Math.min(1, (t - w) / 0.0007) * Math.exp(-(t - w) / 0.0038); return e; };
    band(900, 3800, (t) => snap(t) + 0.3 * Math.exp(-t / 0.026), 0.4); band(3200, 9000, (t) => 0.3 * snap(t) + 0.07 * Math.exp(-t / 0.03), 0.4); band(260, 900, (t) => Math.min(1, t / 0.0008) * Math.exp(-t / 0.013), 0.62); band(70, 230, (t) => Math.min(1, t / 0.0015) * Math.exp(-t / 0.034), 0.8);
    let pk = 1e-6; for (let i = 0; i < n; i++) { y[i] = Math.tanh(y[i]); pk = Math.max(pk, Math.abs(y[i])); } for (let i = 0; i < n; i++) y[i] *= Math.min(1, (n - i) / (sr * 0.05)) / pk; return b;
  }
  /** 뒤집힌 패가 짝을 치는 짝! 달라붙는 실녹음 타격 */
  flip(match = false) {
    if (!this._ok()) return; const v = rnd(0.95, 1.06);
    if (this.buf.flip1) {
      this._sample(this._alt('flip', 2) ? 'flip2' : 'flip1', { rate: v, g: match ? 1.02 : 0.78 });
      if (match) this._card(1.05, 0.032, 1.02 * v);
      return;
    }
    this._card(match ? 0.75 : 0.45, 0.03, 1.08 * v);
  }
  whoosh() { if (!this._ok()) return; const v = rnd(0.92, 1.12); if (!this._sample('cineWhoosh', { off: 0.85, rate: 1.25 * v, g: 0.85, at: 0.02, cut: 0.48, hp: 200 })) this._sample('slide', { rate: 1.25 * v, g: 0.72 }); }
  tack(k = 0) { if (!this._ok() || this._busy('tack', 24)) return; this._rapidDuck(); if (this._running()) { if (this.run.n < 16) this._card(rnd(0.14, 0.2), 0, 1.25); return; } const PENT = [0, 2, 5, 7, 9, 12, 14, 17]; const semi = PENT[Math.min(Math.max(0, k | 0), 7)]; const r = Math.min(1.85, Math.pow(2, semi / 12)) * rnd(0.991, 1.009); this._card(0.32, 0, Math.min(1.42, 1.02 + semi * 0.022) * rnd(0.985, 1.015)); this._sample('tok', { rate: r, g: 0.46, cut: 0.09 }); }
  take() { if (!this._ok()) return; const v = rnd(0.92, 1.08); this._sample('slide', { rate: 1.05 * v, g: 0.72 }); this._card(0.55, 0.045, 0.96 * v); this._sample('deok', { rate: 1.08 * v, g: 0.42, when: 0.05 }); } // 실녹음으로 쓸어 담아 착 내려놓는다
  /** 족보 완성 — 장구·대북·꽹과리 + 따뜻한 가야금 5도 울림 (빠른 5음 뿅뿅 아르페지오 제거) */
  jokbo() { if (!this._ok()) return; this._sample('daebuk', { rate: 0.88, g: 0.62, cut: 0.4 }); this._sample('janggu', { rate: 1.02, g: 0.56, cut: 0.25 }); this._sample('kkwaeng', { rate: 0.88, g: 0.28, lp: 3400, cut: 0.28, when: 0.02 }); this._gaya(294, { g: 0.44, dur: 0.55, when: 0.01 }); this._gaya(440, { g: 0.42, dur: 0.65, when: 0.11 }); }
  /** 뻑: 묵직하게 엉겨 붙는 화투패 타격 + 낮은 북·아쟁 탄식 (100% 실녹음 폴리) */
  ppukFx() {
    if (!this._ok() || this._busy('ppukFx', 140)) return;
    this._card(0.95, 0, 0.78, 2800);
    this._sample('buk', { rate: 0.66, g: 0.82, cut: 0.36 });
    this._sample('daebuk', { rate: 0.6, g: 0.68, cut: 0.42, when: 0.02 });
    this._sample('tok', { rate: 0.62, g: 0.62, cut: 0.12, when: 0.03 });
    this._sample('ajaeng', { rate: 0.72, from: 2, g: 0.34, at: 0.02, cut: 0.48, lp: 1400, when: 0.05 });
  }
  /** 쪽: 짝! 하고 산뜻하게 달라붙는 2연타 화투 타격 + 무당 방울 + 장구 덕 + 가야금 5도 */
  jjokFx() {
    if (!this._ok() || this._busy('jjokFx', 120)) return;
    this._card(0.9, 0, 1.05);
    this._card(1.06, 0.06, 1.16);
    this._shake(0.28, 0.04);
    this._sample('deok', { rate: 1.12, g: 0.64, when: 0.05 });
    this._sample('janggu', { rate: 1.08, g: 0.52, cut: 0.24, when: 0.06 });
    this._gaya(392, { g: 0.38, dur: 0.45, when: 0.05 });
    this._gaya(588, { g: 0.36, dur: 0.52, when: 0.12 });
  }
  /** 따닥: 타-닥-쾅! 3박자 패 몰아치기 + 대북·장구·꽹과리 */
  ttadakFx() {
    if (!this._ok() || this._busy('ttadakFx', 140)) return;
    this._sample('tok', { rate: 1.08, g: 0.72, cut: 0.1 });
    this._card(0.92, 0.055, 1.06);
    this._card(1.12, 0.115, 0.94);
    this._sample('deok', { rate: 1.08, g: 0.6, when: 0.06 });
    this._sample('daebuk', { rate: 0.82, g: 0.82, cut: 0.48, when: 0.115 });
    this._sample('janggu', { rate: 1.04, g: 0.66, cut: 0.28, when: 0.12 });
    this._sample('kkwaeng', { rate: 0.84, g: 0.28, lp: 3200, cut: 0.26, when: 0.13 });
  }
  /** 뻑 먹기: 묶였던 석 장을 깨트리는 파열음 + 묵직한 화투 타격 + 대북·징 */
  ppukEatFx() {
    if (!this._ok() || this._busy('ppukEatFx', 140)) return;
    this._sample('cineCrack', { rate: 1.06, g: 0.78, cut: 0.42 });
    this._card(1.08, 0.03, 0.92);
    this._sample('daebuk', { rate: 0.76, g: 0.86, cut: 0.5, when: 0.03 });
    this._sample('jing', { rate: 0.96, g: 0.48, lp: 3000, cut: 1.2, when: 0.06 });
    this.coin(14);
  }
  /** 조합식 개방(2/4/6/8장): 묵직한 대북 + 무당 방울 + 사찰 징 + 상승 가야금 화음 */
  comboUnlock(tier = 1) {
    if (!this._ok() || this._busy('comboUnlock', 220)) return;
    const lv = Math.max(1, Math.min(3, tier | 0));
    this.duckBgm(0.64, 0.7);
    this._sample('daebuk', { rate: 0.82 - lv * 0.04, g: 0.78 + lv * 0.08, cut: 0.55 });
    this._shake(0.36 + lv * 0.08, 0.02);
    this._sample('jing', { rate: 0.96 + lv * 0.06, g: 0.52 + lv * 0.08, lp: 3000, cut: 1.8, when: 0.04 });
    if (lv >= 2) this._sample('cineFireHit', { rate: 0.94, g: 0.52, cut: 0.6, when: 0.04 });
    const notes = lv >= 3 ? [[294, 0.03], [392, 0.10], [440, 0.17], [588, 0.25]] : lv === 2 ? [[294, 0.03], [440, 0.11], [588, 0.20]] : [[294, 0.03], [440, 0.13]];
    notes.forEach(([f, w]) => this._gaya(f, { g: 0.44, dur: 0.85, when: w }));
  }
  /** 보스 특수능력별 전용 시네마틱 SFX (화염·철벽·저주·환술·수장·압류·심판) */
  bossCastFx(rule, broke = false) {
    if (!this._ok() || this._busy('bossCast_' + rule, 130)) return;
    if (rule === 'burnPi' || rule === 'furnace') {
      this._sample('cineFireErupt', { rate: 1.02, g: 0.88, cut: 0.95 });
      this._sample('cineFireHit', { rate: 0.96, g: 0.78, cut: 0.65, when: 0.06 });
      this._sample('daebuk', { rate: 0.64, g: 0.74, cut: 0.45, when: 0.04 });
    } else if (rule === 'iron') {
      if (broke) {
        this._sample('trueParry', { rate: 1.0, g: 0.88, cut: 0.75 });
        this._sample('jing', { rate: 1.08, g: 0.56, lp: 3000, cut: 1.3, when: 0.05 });
      } else {
        this._sample('cineDeflect', { rate: 0.92, g: 0.86, cut: 0.65 });
        this._sample('cineSlam', { rate: 0.84, g: 0.72, cut: 0.45, when: 0.03 });
      }
    } else if (rule === 'sleepTalisman' || rule === 'anvil' || rule === 'ferry') {
      this._sample('cineHorrorSpell', { rate: 0.96, g: 0.84, cut: 0.95 });
      this._sample('ajaeng', { rate: 0.74, from: 2, g: 0.44, at: 0.02, cut: 0.6, lp: 1500, when: 0.05 });
      this._sample('daebuk', { rate: 0.66, g: 0.62, cut: 0.4, when: 0.03 });
    } else if (rule === 'hideFloor' || rule === 'faceless') {
      this._sample('cineDarkCast', { rate: 1.04, g: 0.84, cut: 0.85 });
      this._sample('cineWhoosh', { rate: 1.12, g: 0.54, cut: 0.45, when: 0.03 });
    } else if (rule === 'drown') {
      this._sample('cineRumble', { rate: 0.86, g: 0.78, cut: 0.85 });
      this._sample('cineSlam', { rate: 0.72, g: 0.76, cut: 0.5, when: 0.08 });
    } else if (rule === 'taxSteal') {
      this._sample('trueChain', { rate: 1.04, g: 0.82, cut: 0.65 });
      this._sample('coin2', { rate: 0.86, g: 0.64, cut: 0.35, when: 0.08 });
    } else if (rule === 'swapHand' || rule === 'flipFloor') {
      this._sample('cineWhoosh', { rate: 1.16, g: 0.68, cut: 0.45 });
      this._sample('shuffle', { rate: 1.12, g: 0.66, cut: 0.38, when: 0.04 });
      this._sample('cineDarkCast', { rate: 1.12, g: 0.58, cut: 0.65, when: 0.07 });
    } else if (rule === 'mustGo' || rule === 'abyss' || rule === 'halfMult') {
      this._sample('trueAbyss', { rate: 0.94, g: 0.82, cut: 0.85 });
      this._sample('daebuk', { rate: 0.62, g: 0.8, cut: 0.5, when: 0.04 });
    } else {
      this.hurt();
    }
  }
  /** 결과 화면 승리 축포: 부드러운 원거리 대북 + 반짝이는 방울/엽전 */
  fireworkPop() {
    if (!this._ok() || this._busy('firework', 140)) return;
    this._wide(rnd(-0.6, 0.6), () => {
      this._sample('daebuk', { rate: rnd(0.84, 1.06), g: 0.42, lp: 900, cut: 0.38 });
      this._sample('bell', { rate: rnd(0.95, 1.18), g: 0.24, lp: 3400, cut: 0.34, when: 0.04 });
      if (this.buf.coin1) this._sample(this._alt('fwc', 2) ? 'coin2' : 'coin1', { rate: rnd(1.05, 1.28), g: 0.22, cut: 0.28, when: 0.06 });
    });
  }
  /** 판쓸: 바닥패를 싹 쓸어 담는 실녹음 셔플·스침 + 맑은 징·가야금 화음 */
  sweepFx() {
    if (!this._ok() || this._busy('sweepFx', 180)) return;
    this._sample('slide', { rate: 0.96, g: 0.82, cut: 0.28 });
    this._riffle(8, 0.34, { g: 0.52, when: 0.04, f: 2200 });
    this._sample('deong', { rate: 0.96, g: 0.76, when: 0.12 });
    this._sample('daebuk', { rate: 0.78, g: 0.82, cut: 0.55, when: 0.13 });
    this._sample('jing', { rate: 1.06, g: 0.52, lp: 3400, cut: 1.5, when: 0.14 });
    this._gaya(294, { g: 0.4, dur: 0.65, when: 0.14 });
    this._gaya(440, { g: 0.42, dur: 0.78, when: 0.22 });
  }
  /** 굿당 리롤: 패를 새로 섞어 펼치는 실녹음 셔플·나무 클릭 */
  rerollFx() {
    if (!this._ok() || this._busy('rerollFx', 140)) return;
    if (!this._sample('shuffle', { off: 0.08, rate: 1.08 * rnd(0.96, 1.04), g: 1.0, cut: 0.56 })) this._riffle(10, 0.42, { g: 0.9, f: 2400 });
    this._sample('slide', { rate: 1.15, g: 0.78, cut: 0.22, when: 0.06 });
    this._sample('cineWoodClick', { rate: 1.12, g: 0.72, cut: 0.12, when: 0.14 });
  }
  /** 달 축복: 신당 방울 + 맑은 징 + 따뜻한 가야금 3화음 */
  blessFx() {
    if (!this._ok()) return;
    this._shake(0.45, 0);
    this._sample('jing', { rate: 1.12, g: 0.54, lp: 3400, cut: 1.8, when: 0.04 });
    [[294, 0.03], [440, 0.11], [588, 0.19]].forEach(([f, w]) => this._gaya(f, { g: 0.42, dur: 0.85, when: w }));
  }
  /** 쌍피 각인: 붉은 인장 도장 + 나무 타격 + 맑은 방울 */
  inscribeFx() {
    if (!this._ok()) return;
    this.seal();
    this._sample('cineWoodClick', { rate: 1.24, g: 0.52, cut: 0.1, when: 0.04 });
    this._shake(0.28, 0.08);
    this._gaya(440, { g: 0.36, dur: 0.6, when: 0.09 });
  }
  /** 저주 소각: 불길 점화 + 화염 타격 + 종이 찢김 + 낮은 대북 */
  burnFx() {
    if (!this._ok()) return;
    this._sample('cineFireErupt', { rate: 1.05, g: 0.88, cut: 0.95 });
    this._sample('cineFireHit', { rate: 1.0, g: 0.82, cut: 0.7, when: 0.06 });
    this._sample('cineTear', { rate: 1.02, g: 0.62, cut: 0.38, when: 0.08 });
    this._sample('daebuk', { rate: 0.66, g: 0.78, cut: 0.55, when: 0.05 });
  }
  /** 길잡이·안내 등장: 한지 스침 + 담백한 목탁·가야금 한 음 */
  reveal() {
    if (!this._ok() || this._busy('reveal', 90)) return;
    this._sample('slide', { rate: 1.22, g: 0.32, cut: 0.12 });
    this._sample('cineWoodClick', { rate: 1.16, g: 0.36, cut: 0.09, when: 0.02 });
    this._gaya(392, { g: 0.24, dur: 0.38, when: 0.03 });
  }

  // ── 효과음: 연쇄 카운팅 (사다리를 같이 탄다. k 는 0부터 1씩) ──
  /** 족보 카운팅 "타닥" */
  tick(step = 0) { if (!this._ok()) return; if (this._running()) { this._via(() => this._card(rnd(0.3, 0.42), 0, 1.12)); return; } /* 연쇄 끝의 거두기: 패가 쌓이는 소리만 */ const k = this._step(step), f = ladder(k), w = k / LADDER_TOP, v = rnd(0.95, 1.05); this._via(() => { this._gaya(f / 2, { g: 0.42 + w * 0.2, dur: 0.3 }); this._gaya(f, { g: 0.36, dur: 0.3, when: 0.006 }); this._pluck(f, { g: 0.55, dur: 0.24, bright: 3.4, bend: 1 }); this._sample(k % 3 === 1 ? 'deok' : k % 3 ? 'kung' : 'deong', { rate: (1 + k * 0.02) * v, g: 0.55 + w * 0.25 }); this._sample('deok', { rate: 1.2 * v, g: 0.25 }); }); }
  /** 부적 발동: 종이 떨림 + 뜯는 현. 뒤로 갈수록 옥타브와 5도가 붙고 타격이 굵어진다 */
  talisman(k = 0) {
    if (this._running() || !this._ok()) return; const was = this.chain.t, n = this._step(k), f = ladder(n), w = n / LADDER_TOP, up = Math.pow(2, n / 9), dt = Math.max(0.09, Math.min(0.42, (this.chain.t - was) / 1000 || 0.26)), beat = n % 4, v = rnd(0.93, 1.07), g = 0.6 + 0.62 * Math.min(1, n / 9), hit = [1.15, 0.62, 0.95, 0.7][beat] * rnd(0.92, 1.06);
    this._via(() => {
      // 한지가 탁 붙고 끝이 파르르 떤다 (실녹음 패 스침 + 장구 덕)
      this._sample('deok', { rate: 1.3 * v, g: 0.4 * g, hp: 900 }); this._sample('slide', { rate: 1.35 * v, g: 0.34, cut: 0.08 });
      // 덩 — 덕 — 쿵 — 덕: 자리마다 치는 손과 세기가 다르다
      if (!beat) { this._sample('daebuk', { rate: 0.8 * Math.pow(up, 0.1), g: 0.6 * g, lp: 190 }); this._sample('deong', { rate: 0.95 * v, g: 0.34 * g }); } else if (beat === 2) { this._sample('kung', { rate: 0.92 * v, g: 0.95 * g }); this._sample('buk', { rate: 0.78, g: 0.5 * g }); } else { this._sample('janggu', { rate: 0.92 * v, g: 0.5 * g * hit, cut: 0.22 }); this._sample('deok', { rate: 0.95 * v, g: 0.55 * g * hit }); }
      this._sample('deok', { rate: 1.02 * v, g: (0.2 + 0.03 * n) * g, when: dt * 0.66 }); if (n > 3 && beat % 2) this._sample('kung', { rate: 1.1 * v, g: 0.3 * g, when: dt * 0.34 }); // 엇박: 부르는 빠르기가 곧 장단이 된다
      // 쇠가 차오른다: 방울 → 꽹과리 → 징
      if (n > 0) this._shake((0.07 + 0.024 * Math.min(n, 12)) * (beat % 2 ? 0.7 : 1), rnd(0, 0.012)); if (n > 2) { this._sample('kkwaeng', { rate: 0.74 * Math.pow(up, 0.12) * v, g: (0.07 + 0.022 * Math.min(n, 12)) * hit, cut: beat % 2 ? 0.1 : 0.32 }); if (n > 5) this._sample('kkwaeng', { rate: 0.78 * v, g: 0.05 + 0.01 * Math.min(n, 12), cut: 0.08, when: dt * 0.66 }); } if (n > 3 && !beat) this._sample('jing', { rate: 0.8 * Math.pow(up, 0.2), g: 0.22 + 0.25 * w, cut: 1.6, hp: 700 });
      this._gaya(f / 2, { g: (0.4 + 0.2 * w) * g, dur: 0.4 + w * 0.5 }); this._gaya(f, { g: (0.42 + 0.12 * w) * g, dur: 0.45 + w * 0.4, when: 0.008 }); this._pluck(f, { g: 0.5 * g, dur: 0.3 + w * 0.3, bright: 3.4, bend: 1.4 }); // 올라가는 음은 가야금이 안쪽에서 받친다
    });
  }
  /** +배: 같은 칸에서 한 음 위로 튕겨 오르는 두 음 */
  plus(k = 0) { if (!this._ok()) return; if (this._running()) { this._via(() => { this._card(0.32, 0, 1.18); this._shake(0.05, 0); }, this.linkOut); return; } const n = this._step(k), f = ladder(n) / 2, w = n / LADDER_TOP; this._via(() => { this._gaya(f, { g: 0.42 + w * 0.2, dur: 0.24, when: 0.03 }); this._gaya(f * 2, { g: 0.4, dur: 0.6, when: 0.1 }); this._pluck(f * 2, { g: 0.5, dur: 0.34, bright: 3.4, bend: 1, when: 0.03 }); this._gaya(f * 1.5, { g: 0.55 + w * 0.3, dur: 0.6, when: 0.095 }); this._sample('deok', { rate: 1.1, g: 0.3 + w * 0.15, when: 0.03 }); this._sample('kung', { rate: 1.05 + w * 0.3, g: 0.4 + w * 0.2, when: 0.095 }); }); }
  /** ×배: 북 + 꽹과리 + 겹친 현. big(누적 배수가 클 때)이면 징과 낮은 울림까지 */
  // 승리 정산. 톱니가 닿는 마른 나무 걸쇠 소리만 낸다 (삼각파 삐용음 제거).
  reelTick(left) {
    if (!this._ok()) return;
    const end = left === 0, slow = left < 4;
    this._sample('tok', { off: 0.026, rate: (end ? 0.68 : slow ? 0.98 : 1.28) * rnd(0.96, 1.04), g: end ? 0.9 : slow ? 0.72 : 0.6, cut: end ? 0.16 : 0.14 });
    if (end) { this._sample('cineWoodClick', { rate: 0.78, g: 0.52, cut: 0.14 }); this._sample('buk', { rate: 0.85, g: 0.36, cut: 0.18 }); }
  }
  xmult(k = 0, big = false) {
    if (!this._ok()) return; if (this._running()) { this._via(() => { this._sample('buk', { rate: 0.95, g: 0.5, cut: 0.3 }); this._sample('kkwaeng', { rate: 0.7, g: 0.12, cut: 0.25, lp: 4200 }); }, this.linkOut); return; } const n = this._step(k), f = ladder(n), w = n / LADDER_TOP, up = Math.pow(2, n / 14), p = big ? 1 : 0.55 + 0.35 * Math.min(1, n / 10); this.duckBgm(0.4 - 0.2 * p, 0.25 + 0.4 * p);
    const dim = this.ctx.createGain(); dim.gain.value = 0.62; dim.connect(this.deep); this._via(() => {
      this._sample('daebuk', { rate: 0.78 - 0.1 * p, g: 0.62 + 0.42 * p }); this._sample('deong', { rate: 0.8 + w * 0.2, g: 0.42 + 0.25 * p }); this._sample('deok', { rate: 0.9, g: 0.4 + 0.2 * p }); // 한꺼번에 내려친다
      this._sample('jing', { rate: 0.82 * Math.pow(up, 0.6), g: 0.34 + 0.36 * p, cut: 0.9 + 1.3 * p }); this._sample('kkwaeng', { rate: 0.7 + w * 0.2, g: 0.14 + 0.16 * p, cut: 0.2 + 0.2 * p, lp: 5200 });
      [[0.25, 0], [0.375, 0.014], [0.5, 0.03]].forEach(([m, d]) => this._gaya(f * m, { g: 0.34 + 0.16 * p, dur: 0.8 + 0.5 * p, when: d })); this._gaya(f, { g: 0.3, dur: 0.7, when: 0.04 }); this._pluck(f, { g: 0.55, dur: 0.5, bright: 3.4, bend: 1.2, when: 0.012 }); this._shake(0.06 + 0.12 * p, 0.01);
      const q = big ? [0.16, 0.27, 0.36, 0.43] : p > 0.7 ? [0.17, 0.3] : [0.18]; q.forEach((d, i) => { this._sample(i % 2 ? 'deong' : 'kung', { rate: 0.95 + i * 0.03, g: (0.26 + 0.07 * i) * p, when: d }); if (big) this._sample('buk', { rate: 0.9, g: 0.2 + 0.07 * i, when: d }); }); // 뒤를 굴려 넘긴다
    }, dim);
  }
  _blast(n, size, vol = 1) {
    const f = ladder(n), w = n / LADDER_TOP, p = size * (0.72 + 0.4 * w); this.duckBgm(0.42 - 0.24 * p, 0.25 + 0.35 * p);
    this._sample('boom', { rate: 1.08 - 0.14 * p, g: (0.62 + 0.35 * p) * vol, cut: 0.5 + 0.5 * p });
    [[0.25, 0.4 * Math.max(0.05, 1 - n / 8), 0], [0.5, 0.62, 0], [1, 0.46 + 0.06 * w, 0.012]].forEach(([m, g, d]) => this._pluck(f * m, { g: g * (0.95 + 0.55 * p) * Math.sqrt(vol), dur: 0.36 + 0.5 * p, when: d, bright: 3.4, bend: 1.2 }));
    this._metal(150 * Math.pow(2, n / 12), { g: (0.12 + 0.1 * p) * Math.sqrt(vol), dur: 0.7 + 0.7 * p }); this._jingle(3 + Math.round(4 * p), { g: 0.04 * Math.sqrt(vol), dur: 0.3 + 0.3 * p, when: 0.03 }); this._sample('jing', { rate: 1.1 * Math.pow(2, n / 14), g: 0.6 * Math.sqrt(vol), cut: 0.7 + 0.6 * p });
    this._sample('daebuk', { g: (0.55 + 0.45 * p) * vol, rate: 1.02 - 0.14 * p }); this._sample('kkwaeng', { rate: 0.62 + w * 0.2, g: (0.12 + 0.16 * p) * vol, cut: 0.16 + 0.12 * p }); if (size >= 1) this._sample('jing', { g: (0.35 + 0.35 * w) * vol, rate: 1.05 + w * 0.12, cut: 1.5 });
  }
  /** 배수 폭발 "팡!!" — big 2 는 최종 점수가 꽂히는 순간: 연쇄 전체에서 가장 크고 길고 밝다 */
  pang(big = 1, step = 0, size = 1) {
    if (!this._ok()) return; const L = this.reels; if (L && L.n === 3 && L.hit > 0 && L.hit < 3 && this._ms() - L.t < 700) { this.reels = null; this.jackpot(4 - L.hit); return; } /* 로또 2·3등 */ if (this._running()) { if (this._held()) return; this._via(() => { this._card(0.8, 0, 0.9); this._sample('buk', { rate: 0.8, g: 0.35 }); }); return; } /* 끝소리 바로 앞이다: 자리를 내준다 */ if (size === 1 && big > 1) size = 1.4; if (size !== 1) { const d = this.ctx.createGain(); d.gain.value = Math.max(0.1, size); d.connect(this.sfxGain); this._via(() => this._pang(big, step), d); } else this._pang(big, step);
  }
  _pang(big, step) {
    const n = this._step(step); this._blast(n, big > 1 ? 1 : 0.7, big > 1 ? 1.35 : 0.6); if (!(big > 1)) return;
    this.duckBgm(0.12, 0.8); const root = ladder(Math.max(10, n - (n % 5) - 5)); [0.125, 0.25, 0.5].forEach((m) => this._pluck(root * m, { g: 0.62, dur: 1.05, when: 0.03, bright: 3.6, bend: 1.4 }));
    [0.13, 0.22, 0.3, 0.37, 0.43].forEach((d, i) => this._sample('daebuk', { g: 0.5 + i * 0.1, rate: 0.94 + i * 0.03, when: d })); this._jingle(9, { g: 0.06, dur: 0.7, when: 0.1 }); this._metal(233, { g: 0.24, dur: 1.4 }); this._riffle(12, 0.65, { g: 0.45, when: 0.1, f: 1800 });
    this._sample('boom', { rate: 0.9, g: 0.95, cut: 1.4 }); this._sample('jing', { g: 1 }); this._sample('kkwaeng', { rate: 0.66, g: 0.24, when: 0.03, cut: 0.3 }); this.chain.t = -1e9;
  }
  /** 결과 화면 통계 숫자가 오를 때: 뿅뿅 음계 사다리 완전 제거 → 담백한 나무 주판/목탁 클릭 */
  countUp(k = 0) {
    if (!this._ok() || this._busy('countUp', 48)) return;
    const step = Math.min(10, k | 0);
    const rate = (0.94 + step * 0.016) * rnd(0.96, 1.04);
    if (!this._sample('cineWoodClick', { rate, g: 0.34, cut: 0.075 })) {
      this._sample('tok', { rate: rate * 1.06, g: 0.3, cut: 0.065 });
    }
  }

  // ── 효과음: 부적·굿당 ──
  relic() { if (!this._ok()) return; this._sample('cineWoodClick', { rate: 1.12, g: 0.42, cut: 0.1 }); this._shake(0.16, 0.02); }
  /** 인장: 붉은 먹 도장이 종이에 눌렸다 떨어진다 (실녹음 도장 사용) */
  seal() { if (!this._ok()) return; if (!this._sample('stamp', { rate: rnd(0.95, 1.05), g: 0.95 })) this._sample('buk', { rate: 0.82, g: 0.75 }); this._sample('daebuk', { rate: 0.76, g: 0.45, cut: 0.3 }); this._gaya(294, { g: 0.18, dur: 0.38, when: 0.02 }); }
  /** 부적 팔기: 종이가 뜯기고 실녹음 엽전 소리 */
  sell() { if (!this._ok()) return; this._sample('cineTear', { rate: 1.12, g: 0.48, cut: 0.24 }); this.coin(12); setTimeout(() => this.coin(28), 90); }
  /** 부적 자리 옮기기: 실녹음 나무 홈 스침 + 딸깍 */
  slotMove() { if (!this._ok()) return; const v = rnd(0.92, 1.08); this._sample('slide', { rate: 1.15 * v, g: 0.36, cut: 0.09 }); this._sample('cineWoodClick', { rate: 1.05 * v, g: 0.44, when: 0.055, cut: 0.12 }); this._sample('tok', { rate: 0.95 * v, g: 0.42, when: 0.055, cut: 0.09 }); }
  /** 부적·단계 해금: 놋쇠 빗장이 풀리고 묵직한 대북·징·가야금 2음 화음으로 열린다 (뿅뿅 연타 아르페지오 제거) */
  unlockFx() {
    if (!this._ok()) return;
    this.duckBgm(0.32, 0.95);
    this._sample('cineWoodClick', { rate: 1.04, g: 0.45, cut: 0.1 });
    this._brass(1.08, 0.24, { cut: 0.22, hp: 500, when: 0.06 });
    this._sample('daebuk', { rate: 0.78, g: 0.72, when: 0.14 });
    this._sample('jing', { rate: 1.06, g: 0.56, when: 0.16, cut: 2.0, lp: 3400 });
    this._gaya(294, { g: 0.42, dur: 0.85, when: 0.18 });
    this._gaya(440, { g: 0.4, dur: 0.95, when: 0.32 });
  }
  /** 순위 상승 (빠른 뿅뿅음 제거 → 바람 + 장구 + 맑은 징) */
  rankUp() {
    if (!this._ok()) return;
    this._sample('cineWhoosh', { off: 0.85, rate: 1.32, g: 0.55, at: 0.02, cut: 0.28, hp: 260 });
    this._sample('janggu', { rate: 1.08, g: 0.52, when: 0.08 });
    this._sample('jing', { rate: 1.18, g: 0.34, when: 0.12, cut: 0.9, lp: 3400 });
    this._gaya(392, { g: 0.36, dur: 0.52, when: 0.12 });
  }
  /** 금기 부적의 대가: 어둠 주술음 + 아쟁 긁힘 + 낮은 징 (톱니파 합성음 제거) */
  curse() {
    if (!this._ok()) return; this.duckBgm(0.15, 1.3);
    this._sample('cineHorrorSpell', { rate: 0.92, g: 0.78, cut: 1.6 });
    this._sample('cineDarkCast', { rate: 0.85, g: 0.62, when: 0.28, cut: 1.5 });
    this._sample('ajaeng', { rate: 0.48, g: 0.65, at: 0.08, when: 0.26, lp: 1200, cut: 1.4 });
    this._sample('daebuk', { rate: 0.56, g: 0.85, when: 0.34 });
    this._sample('jing', { rate: 0.54, g: 0.78, when: 0.36, cut: 2.2 });
  }

  // ── 효과음: 위기 ──
  /** 백귀 스톱 임박 경고 (아타리 삐용 사이렌 제거 → 징 + 어둠 주술 긴장음) */
  alarm() { if (!this._ok()) return; this._sample('jing', { rate: 1.28, g: 0.62, cut: 1.1 }); this._sample('cineHorrorSpell', { rate: 1.12, g: 0.48, cut: 0.7 }); this._sample('ajaeng', { rate: 0.92, g: 0.42, cut: 0.55, when: 0.06 }); }
  /** 스톱 경고 순간: 숨을 들이켜고 배경음이 뚝 멎는다 (2400Hz 사인 이명음 제거) */
  freeze(sec = 0.8) {
    if (!this._ok()) return; const c = this.ctx, t = c.currentTime; for (const g of [this.breath.gain, this.layBreath.gain]) { const now = g.value; g.cancelScheduledValues(t); g.setValueAtTime(now, t); g.linearRampToValueAtTime(0.55, t + 0.13); g.setValueAtTime(0.55, t + 0.13 + Math.min(0.8, sec)); g.linearRampToValueAtTime(1, t + 0.13 + Math.min(0.8, sec) + 0.6); }
    this._sample('cineRumble', { rate: 0.9, g: 0.65, cut: Math.min(1.8, sec + 0.4) });
    this._sample('daebuk', { rate: 0.58, g: 0.92, when: 0.12 });
    this._sample('jing', { rate: 0.62, g: 0.42, lp: 1400, cut: 1.2, when: 0.14 });
  }
  /** 백귀가 내 피를 노린다: 마른 목탁 두 번과 아쟁·해금 스침 (뿅뿅 삼각·톱니파 제거) */
  intent() { if (!this._ok() || this._busy('intent', 120)) return; [0, 0.085].forEach((w, i) => this._sample('tok', { rate: (0.92 - i * 0.14) * rnd(0.96, 1.04), g: 0.55, when: w, cut: 0.08 })); this._sample('ajaeng', { rate: 0.74, from: 2, g: 0.34, at: 0.02, cut: 0.34, lp: 1500, when: 0.14 }); }
  /** 다침: 몸통을 치는 북과 패가 찢기는 소리, 짧게 꺾이는 아쟁 */
  hurt() { if (!this._ok()) return; this._sample('daebuk', { rate: 1.12, g: 0.6, cut: 0.4 }); this._sample('buk', { rate: 0.68, g: 0.75 }); this._sample('cineTear', { rate: 1.05, g: 0.42, cut: 0.35 }); this._sample('tok', { rate: 0.6, g: 0.9 }); this._sample('jing', { rate: 0.72, g: 0.3, cut: 0.9, lp: 1400 }); this._sample('ajaeng', { rate: 0.92, from: 2, g: 0.3, at: 0.01, cut: 0.42, lp: 1500, when: 0.03 }); }
  fail() { if (!this._ok()) return; this.duckBgm(0.2, 1.8); this._sample('cineRumble', { rate: 0.85, g: 0.72, cut: 2.2 }); this._sample('daebuk', { rate: 0.52, g: 1.05 }); this._sample('haegeum', { rate: 0.86, g: 0.85, when: 0.25 }); this._sample('ajaeng', { rate: 0.46, g: 0.55, at: 0.18, lp: 1200, when: 0.18, cut: 2.2 }); this._sample('jing', { rate: 0.58, g: 0.95, when: 0.55 }); }

  // ── 효과음: 판의 절정 ──
  /** 폭발. size 1 이 제 크기, 0.5 쯤이면 잔 폭발(족보 깨짐) */
  /** 고비가 숨을 멈춘 사이인가. 이때 부른 소리는 꼬리가 고비 위로 새어 나온다 */
  _held() { return this._running() && this._ms() < this.run.t; }
  boom(size = 1) {
    if (!this._ok() || this._held() || this._busy('boom', 140)) return; if (size < 1) { const d = this.ctx.createGain(); d.gain.value = Math.max(0.1, size); d.connect(this.sfxGain); this._via(() => this._boom(), d); } else this._boom();
  }
  _boom() {
    this.duckBgm(0.22, 0.9);
    if (this.buf.boom) {
      this._sample('boom', { rate: rnd(0.92, 1.04), g: 1.05 });
    } else {
      this._sample('cineExplosion', { rate: 0.96, g: 1.0 });
    }
    this._riffle(9, 0.52, { g: 0.34, when: 0.12, f: 1600 }); this._sample('daebuk', { g: 0.95, rate: 0.78 }); this._sample('jing', { g: 0.52, rate: 0.72, cut: 1.9 });
  }
  /** 1차 염라대왕 2페이즈 전용 실녹음 시네마 SFX (합성 뿅뿅·톱니파 0%) */
  yeomraRumble() {
    if (!this._ok()) return;
    this._sample('cineRumble', { rate: 0.92, g: 1.1, cut: 2.2 });
    this._sample('ajaeng', { rate: 0.44, g: 0.62, at: 0.16, lp: 1050, cut: 1.8 });
    this._sample('jing', { rate: 0.46, g: 0.55, at: 0.08, lp: 1300, cut: 2.2 });
  }
  yeomraSkyFall() {
    if (!this._ok()) return;
    this._sample('cineWhoosh', { off: 0.72, rate: 1.08, g: 1.05, at: 0.03, cut: 0.95 });
  }
  yeomraQuake(dur = 2.0) {
    if (!this._ok()) return;
    this._sample('cineQuake', { rate: 0.94, g: 1.25, cut: Math.min(3.1, dur + 0.5) });
    this._sample('cineRumble', { rate: 0.88, g: 1.05, cut: Math.min(3.1, dur + 0.5) });
    const steps = Math.max(4, Math.round(dur * 2.5));
    for (let k = 0; k < steps; k++) {
      const w = k * (dur / steps);
      this._sample('daebuk', { rate: 0.46 + (k % 3) * 0.06, g: 0.72, when: w });
      if (k % 2 === 1) this._sample('cineCrack', { rate: 0.78 + (k % 3) * 0.1, g: 0.48, when: w + 0.08, cut: 0.55 });
    }
  }
  yeomraSlam() {
    if (!this._ok()) return;
    this._sample('cineSlam', { rate: 0.92, g: 1.35 });
    this._sample('cineExplosion', { rate: 0.95, g: 1.05, when: 0.02 });
    this._sample('daebuk', { rate: 0.46, g: 1.35 });
    this._sample('jing', { rate: 0.48, g: 0.88, cut: 2.5, lp: 1800, when: 0.02 });
  }
  tableCrack() {
    if (!this._ok()) return;
    this._sample('cineCrack', { rate: 0.88, g: 1.15 });
    this._sample('cineCrack', { rate: 1.12, g: 0.78, when: 0.14 });
    this._sample('cineTear', { rate: 0.85, g: 0.75, when: 0.08 });
    this._riffle(12, 0.46, { g: 0.62, when: 0.1, f: 2000 });
  }
  yeomraFireErupt() {
    if (!this._ok()) return;
    this._sample('cineFireErupt', { rate: 0.88, g: 1.35 });
    this._sample('cineFireErupt', { rate: 1.06, g: 0.95, when: 0.12 });
    this._sample('cineExplosion', { rate: 1.08, g: 0.92, cut: 1.6 });
    this._sample('daebuk', { rate: 0.52, g: 1.1 });
  }
  yeomraTableDrop(impactDelay = 0.36) {
    if (!this._ok()) return;
    this._sample('cineWhoosh', { rate: 0.92, g: 1.1, cut: impactDelay + 0.18 });
    const w = impactDelay;
    this._sample('cineSlam', { rate: 0.84, g: 1.45, when: w });
    this._sample('cineQuake', { rate: 0.92, g: 1.18, when: w + 0.02, cut: 1.8 });
    this._sample('daebuk', { rate: 0.42, g: 1.45, when: w });
    this._sample('jing', { rate: 0.5, g: 1.0, cut: 2.6, when: w + 0.01 });
    this._metal(280, { g: 0.32, dur: 0.75, when: w + 0.02 });
  }
  yeomraBossReveal() {
    if (!this._ok()) return;
    this._sample('cineRumble', { rate: 0.86, g: 0.95, cut: 2.0 });
    this._sample('jing', { rate: 0.44, g: 0.95, at: 0.04, lp: 1550, cut: 2.8 });
    this._sample('ajaeng', { rate: 0.48, g: 0.58, at: 0.12, lp: 1350, cut: 1.8 });
    this._sample('daebuk', { rate: 0.52, g: 0.88, when: 0.22 });
  }
  salCutIn() {
    if (!this._ok()) return;
    this._sample('cineHorrorSpell', { rate: 0.94, g: 0.95, cut: 1.4 });
    this._sample('cineDarkCast', { rate: 0.96, g: 1.05, when: 0.06, cut: 1.4 });
    this._sample('ajaeng', { rate: 0.58, g: 0.55, at: 0.04, lp: 1600, cut: 1.1 });
  }
  salBurn() {
    if (!this._ok()) return;
    this._sample('cineFireHit', { rate: 0.95, g: 1.3 });
    this._sample('cineExplosion', { rate: 1.15, g: 0.95, cut: 1.2 });
    this._sample('cineTear', { rate: 0.96, g: 1.05, when: 0.08 });
    this._sample('cineTear', { rate: 1.14, g: 0.82, when: 0.22 });
    this._sample('daebuk', { rate: 0.56, g: 1.15 });
  }
  threadSlice() {
    if (!this._ok()) return;
    this._sample('cineDeflect', { rate: 1.05, g: 1.15 });
    this._sample('cineWhoosh', { rate: 1.45, g: 0.72, cut: 0.4 });
    this._sample('jing', { rate: 1.42, g: 0.92, cut: 1.8 });
    [392, 588, 784, 1176].forEach((f, i) => this._gaya(f, { g: 0.44, dur: 0.9, when: i * 0.045 }));
    this._shake(0.32, 0.04);
  }
  halmaeBarrier() {
    if (!this._ok()) return;
    this._sample('cineDeflect', { rate: 0.98, g: 1.1 });
    this._sample('jing', { rate: 1.38, g: 0.82, cut: 1.5 });
    [392, 588, 784].forEach((f, i) => this._gaya(f, { g: 0.36, dur: 0.75, when: i * 0.04 }));
    this._shake(0.28, 0.03);
  }
  counterSal(step = 2) {
    if (!this._ok()) return;
    const r = 0.9 + Math.min(4, step) * 0.04;
    this._sample('cineDarkCast', { rate: r, g: 1.15, cut: 1.4 });
    this._sample('cineFireBlast', { rate: r, g: 1.2, when: 0.08 });
    this._sample('cineFireHit', { rate: r * 0.96, g: 1.25, when: 0.22 });
    this._sample('daebuk', { rate: 0.62 - step * 0.03, g: 1.25, when: 0.22 });
    this._sample('jing', { rate: 0.86 + step * 0.06, g: 0.82, cut: 2.0, when: 0.22 });
    this._sample('cineCrack', { rate: 0.85 + step * 0.07, g: 0.72, when: 0.28, cut: 0.7 });
  }
  yeomraShatter() {
    if (!this._ok()) return;
    // 폭죽/슬롯 효과음 0% — 묵직한 오방 업화 대폭발 + 지진 + 주술 소멸 + 징·대북·바라
    this._sample('cineExplosion', { rate: 0.80, g: 1.45 });
    this._sample('cineFireErupt', { rate: 0.82, g: 1.35, when: 0.03 });
    this._sample('cineFireBlast', { rate: 0.90, g: 1.25, when: 0.14 });
    this._sample('cineQuake', { rate: 0.86, g: 1.25, when: 0.05 });
    this._sample('cineHorrorSpell', { rate: 0.78, g: 0.95, when: 0.18, cut: 2.2 });
    this._sample('jing', { rate: 0.50, g: 1.30, cut: 3.4 });
    this._sample('daebuk', { rate: 0.46, g: 1.42 });
    this._sample('kkwaeng', { rate: 0.72, g: 0.34, lp: 3200, cut: 0.8, when: 0.06 });
  }
  // ── 2차 진(眞) 염라대왕 · 무간 불구덩이 추락전 전용 스튜디오 SFX ──
  trueAbyssPlunge() {
    if (!this._ok()) return;
    this.duckBgm(0.18, 2.8);
    this._sample('trueAbyss', { rate: 0.92, g: 1.45 });
    this._sample('cineQuake', { rate: 0.85, g: 1.15, cut: 2.6 });
    this._sample('daebuk', { rate: 0.40, g: 1.45 });
    this._sample('jing', { rate: 0.42, g: 0.95, cut: 3.0, lp: 1500, when: 0.04 });
  }
  trueChainSnap() {
    if (!this._ok()) return;
    this._sample('trueChain', { rate: rnd(0.92, 1.08), g: 1.25 });
    this._sample('cineWhoosh', { rate: 1.12, g: 0.72, when: 0.06 });
  }
  trueTimerTick(urgent = false) {
    if (!this._ok() || this._busy('trueTick', 140)) return;
    this._sample('trueTick', { rate: urgent ? 1.24 : 0.98, g: urgent ? 1.05 : 0.72 });
    if (urgent) this._sample('buk', { rate: 0.92, g: 0.42, cut: 0.12 });
  }
  trueComboClash(power = 1) {
    if (!this._ok()) return;
    const p = Math.min(3, Math.max(1, power));
    this._sample('trueClash', { rate: (0.94 + p * 0.06) * rnd(0.96, 1.04), g: 1.15 + p * 0.1 });
    this._sample('daebuk', { rate: 0.68 - p * 0.05, g: 0.85 + p * 0.1 });
    if (p >= 2) this._sample('cineFireHit', { rate: 1.06, g: 0.85, when: 0.03, cut: 0.65 });
  }
  trueRealmShift(realm = 2) {
    if (!this._ok()) return;
    this.duckBgm(0.16, 2.4);
    this._sample('trueThunder', { rate: realm >= 3 ? 0.86 : 0.96, g: 1.45 });
    this._sample('jing', { rate: realm >= 3 ? 0.56 : 0.46, g: 1.05, cut: 2.8, when: 0.04 });
    this._sample('daebuk', { rate: 0.42, g: 1.4 });
  }
  trueParryBreak(big = false) {
    if (!this._ok()) return;
    this._sample('trueParry', { rate: big ? 0.92 : 1.04, g: big ? 1.45 : 1.25 });
    this._sample('jing', { rate: big ? 0.92 : 1.08, g: 0.72, cut: 1.6, when: 0.02 });
    if (big) this._sample('daebuk', { rate: 0.52, g: 1.3 });
  }
  /** 지옥 추락 중 계속 흐르는 바람·화산 기류 앰비언스 루프 (속도/고에 따라 음정·음량 실시간 가변) */
  trueWindLoop(on, speed = 1) {
    if (!on || this.muted) {
      if (this._trueWind) {
        const w = this._trueWind;
        this._trueWind = null;
        const drop = () => { try { w.src.stop(); } catch (_) {} try { w.src.disconnect(); } catch (_) {} try { w.g.disconnect(); } catch (_) {} };
        if (this.ctx && this.ctx.state === 'running') {
          try {
            const t = this.ctx.currentTime;
            w.g.gain.cancelScheduledValues(t);
            w.g.gain.setValueAtTime(w.g.gain.value, t);
            w.g.gain.linearRampToValueAtTime(0, t + 0.45);
            setTimeout(drop, 520);
          } catch (_) { drop(); }
        } else {
          drop();
        }
      }
      return;
    }
    if (!this._ok() || !this.buf.trueWind) return;
    const rate = Math.max(0.88, Math.min(1.48, 0.94 + (speed - 1) * 0.24));
    const vol = Math.min(0.68, 0.38 + (speed - 1) * 0.14);
    if (this._trueWind) {
      try {
        const t = this.ctx.currentTime;
        this._trueWind.src.playbackRate.setTargetAtTime(rate, t, 0.25);
        this._trueWind.g.gain.setTargetAtTime(vol, t, 0.25);
      } catch (_) {}
      return;
    }
    try {
      const c = this.ctx, src = c.createBufferSource(), g = c.createGain();
      src.buffer = this.buf.trueWind;
      src.loop = true;
      src.loopStart = 0.4;
      src.loopEnd = Math.max(2.0, this.buf.trueWind.duration - 0.4);
      src.playbackRate.value = rate;
      g.gain.setValueAtTime(0.001, c.currentTime);
      g.gain.linearRampToValueAtTime(vol, c.currentTime + 0.55);
      src.connect(g);
      g.connect(this.sfxGain);
      src.start();
      this._trueWind = { src, g };
    } catch (_) {}
  }
  // ── 연쇄: 고리·고비·끝 ──
  /** 고리가 도는 중인가(마지막 고리에서 2.6초 안). 도는 동안 talisman·gutLayer·gutDescend·gutEnd 는 스스로 쉰다: 장단이 둘이 되지 않게 */
  _running() { return this._ms() < this.run.till; }
  /** 다음 고리까지 권하는 간격(ms, 배속으로 나눈 값) */
  chainGap(n = 1) { return Math.round(LINK_MS(Math.max(1, n | 0)) / this._spd()); }
  /** 고리 하나. kind: draw 가야금 / flip 목탁 / steal 해금 / charm 놋종과 방울. 음은 다섯 음계로 끝없이 오르되, 높은 옥타브는 사라지고 낮은 옥타브가 겹으로 들어와 귀 아프게 높아지지 않는다 */
  chainLink(n = 1, kind = 'draw') {
    n = Math.max(1, n | 0); const gap = this.chainGap(n); if (!this._ok()) return gap; const R = this.run, now = this._ms(), was = now - R.t, fresh = now >= R.till; if (fresh || n < R.n) R.beat = 0;
    R.t = now; R.n = n; R.till = now + 2600; if (fresh) { this._off('bar', 0, 0.08); this.gut = null; } const tight = was < 70 && !fresh; if (tight && was < 28) return gap; // 빨리 감을 때 한꺼번에 몰리면 솎는다
    const d = Math.min(gap, Math.max(60, fresh ? gap : was * 1.05)) / 1000, w = Math.min(1, (n - 1) / 30), b = R.beat++ % 4, g = (0.42 - 0.2 * w) * (b ? 0.7 : 1.25) * (tight ? 0.7 : 1), dur = Math.max(0.2, Math.min(0.7, d * 1.7)); this.duckBgm(0.6 - 0.32 * w, d + 0.35);
    this._via(() => {
      const v = this._octaves(n), sum = Math.sqrt(v.reduce((a, [, x]) => a + x * x, 0)); for (const [f, x] of v) this._link(kind, f, g * x / sum, dur);
      if (now - (this.lastSlap ?? -1e9) > 40) this._card(0.6 + 0.2 * w, 0.004, 0.95); // 화면이 철썩을 따로 부르지 않은 고리(부적)에도 패 소리는 난다
      // 장단: 센 박은 큰북과 장구, 나머지는 장구 채. 사이 두 칸은 고리가 쌓일수록 찬다
      if (!b) this._sample('daebuk', { rate: 0.92, g: 0.85 + 0.4 * w, cut: 0.6 }); this._sample('janggu', { rate: [0.8, 1.02, 0.88, 0.96][b] * rnd(0.97, 1.03), g: (0.55 + 0.35 * w) * (b % 2 ? 0.85 : 1.1), cut: 0.3 }); if (b === 2) this._sample('buk', { rate: 0.86, g: 0.5 + 0.35 * w, cut: 0.35 });
      if (!tight && n > 2) { const h = n > 20 ? 0.2 : 0.26 + 0.1 * w; this._sample('janggu', { rate: 1.02 * rnd(0.97, 1.03), g: h, when: d * 0.69, cut: 0.16, hp: 140 }); if (n > 5 && n < 18) this._sample('janggu', { rate: 1.32, g: h * 0.6, when: d * 0.36, cut: 0.12, hp: 200 }); } if (n > 10) this._sample('kkwaeng', { rate: 0.8 * rnd(0.98, 1.02), g: 0.1 + 0.15 * w, cut: b ? 0.09 : 0.3, lp: 5200 }); if (n > 20) { if (b === 3) { this._shake(0.34 + 0.12 * w, 0); this._sample('janggu', { rate: 1.34, g: 0.5, cut: 0.14, hp: 300 }); } else if (!b) this._shake(0.1, 0); } if (n >= 30 && !tight) { const m = Math.min(1, (n - 29) / 16); this._sample('kkwaeng', { rate: 0.76, g: (0.07 + 0.13 * m) * (b % 2 ? 0.7 : 1), when: d * 0.5, cut: 0.08, lp: 5200 }); }
    }, this.linkOut); return gap;
  }
  /** 이 고리의 음을 이루는 옥타브들 [Hz, 세기]. 한 고리에 다섯 음계 한 칸. 열 고리까지는 두 옥타브를 정말로 오르고, 그 뒤로는 같은 자리에서 맨 위 옥타브가 옅어지고 아래 옥타브가 짙어지며 끝없이 오른다. 폭이 넓어져 겹은 는다 */
  _octaves(n) {
    const i = n - 1, semi = (n > 20 ? PYEONG : GYEMYEON)[i % 5] / 12, mid = i < 5 ? 1 + semi : i < 10 ? 2 + semi * 0.55 : 2.42, wide = i < 5 ? 0.45 : 0.55 + 0.4 * Math.min(1, (i - 5) / 25), out = [];
    for (let o = 0; o < 6; o++) { const p = o + semi, x = Math.exp(-(((p - mid) / wide) ** 2)); if (x > 0.1) out.push([49 * Math.pow(2, p), x]); } return out;
  }
  /** 네 고리의 악기 (100% 실녹음 샘플 + 옥타브 접기 — 합성 노이즈·고배속 뿅뿅음 0%) */
  _link(kind, f, g, dur, when = 0) {
    let freq = f;
    while (freq > 680) freq *= 0.5;
    while (freq < 140) freq *= 2;
    const e = ease(freq), v = rnd(0.92, 1.06), bend = -rnd(0.8, 1.6);
    g *= ({ flip: 2.0, steal: 2.6, charm: 1.35 }[kind] || 1.1) * v;
    if (kind === 'flip') {
      this._sample('tok', { rate: Math.min(1.45, Math.max(0.62, freq / 320)) * v, g: 1.3 * g, when, cut: 0.22 });
      this._gaya(freq, { g: 0.45 * g * e, dur: 0.18, when, lp: 2400 });
    } else if (kind === 'steal') {
      const r = Math.max(0.65, Math.min(1.45, freq / 349.2));
      if (r < 0.78) this._sample('ajaeng', { rate: Math.max(0.55, Math.min(1.35, freq / 160)), from: bend, g: 0.85 * g, when, at: 0.008, cut: Math.max(0.26, dur), lp: 2800 });
      else this._sample('haelong', { rate: r, from: bend * 1.2, g: 0.95 * g * e, when, at: 0.01, cut: Math.max(0.26, dur), lp: 3400 });
      this._sample('slide', { rate: 1.15 * v, g: 0.22 * g, cut: 0.1, when });
    } else if (kind === 'charm') {
      this._sample('jing', { rate: Math.max(0.7, Math.min(1.42, freq / 220)), g: 0.45 * g, when, cut: Math.max(0.35, dur * 1.4), hp: 160, lp: 3200 });
      this._sample('kkwaeng', { rate: Math.max(0.62, Math.min(1.05, freq / 420)), g: 0.16 * g, when, cut: 0.24, lp: 3600 });
      this._shake(0.18 * g, when);
    } else {
      this._gaya(freq, { g: 1.15 * g * e, dur: Math.max(0.28, dur * 1.15), when, lp: 3400 });
    }
  }
  // 고비 직전의 정적과 실제 타격을 분리한다. 누르기·건너뛰기로 대기가 달라져도 타격을 미리 예약하지 않는다.
  chainHush(n = 10, fast = false) {
    const [u, ms] = PEAK(n), z = this._spd();
    const wait = fast ? 320 / (5*z) : Math.round(ms / Math.pow(z, 0.8));
    if (!this._ok()) return wait;
    const H = wait / 1000;
    if (H > 0.13) {
      this._gate(this.linkOut.gain, 0.03, H - 0.02, 0.4 / z);
      for (const p of [this.hush.gain, this.roomOut.gain]) this._gate(p, 0.05 / z, H - 0.015, 0.012);
    }
    this.duckBgm(0.16 - 0.1*u, H + 0.8 + 0.6*u);
    const t0 = this.ctx.currentTime + Math.min(0.05,H);
    for (const x of this.on) try { x.stop(t0); } catch (e) { /* 이미 끝난 소리 */ }
    this.on.clear();
    return wait;
  }
  // 음향 단독 재생에서는 예전처럼 예고와 타격을 함께 예약한다.
  chainPeak(n = 10, atHit = false) {
    const wait = atHit ? 0 : this.chainHush(n), H = wait / 1000;
    if (!this._ok() || this._busy('chainPeak', 120)) return wait;
    if (atHit) {
      // 예고 도중 빨리 감아도 잔여 예약 때문에 다음 손패의 소리가 묻히지 않는다.
      for (const p of [this.hush.gain, this.still.gain, this.roomOut.gain]) this._ramp(p, 1, .012);
      this._ramp(this.linkOut.gain, 1, .18 / this._spd());
    }
    const R = this.run;
    R.till = this._ms() + wait + 2600; R.n = n; R.beat = 0; R.t = this._ms() + wait;
    this._seat('peak', 0, 0.03, () => this._once(() => {
      // 고비마다 100% 실녹음 타악기 (합성 사인·삼각파 삐용음·합성 쇠·로봇 외침 완전 제거!)
      const lv = n < 10 ? 1 : n < 20 ? 2 : n < 30 ? 3 : n < 40 ? 4 : 5;
      const A = [0.46, 0.44, 0.62, 0.54, 0.82][lv - 1], B = [0.42, 0.68, 0.45, 0.84, 0.88][lv - 1];
      const S = (g, k, rate, a, w = 0, o = {}) => this._sample(k, { rate, g: a * g, when: H + w, ...o });
      if (lv === 1) {
        S(A, 'daebuk', 0.96, 1.0); S(A, 'buk', 0.84, 0.68); S(B, 'boom', 1.04, 0.48, 0, { cut: 0.4 });
        this._card(0.45 * A, H, 0.9);
        S(A, 'buk', 0.92, 0.65, 0.13); S(A, 'buk', 0.86, 0.82, 0.26);
      }
      if (lv === 2) {
        S(A, 'jing', 0.96, 2.2, 0, { hp: 200, lp: 3400 }); S(A, 'jing', 1.24, 1.0, 0.015, { hp: 220, lp: 3200 });
        S(B, 'daebuk', 0.9, 0.88); S(B, 'boom', 0.96, 0.58, 0, { cut: 0.55 });
        this._card(0.38 * B, H, 0.88);
      }
      if (lv === 3) {
        S(A, 'daebuk', 0.62, 1.1); S(A, 'buk', 0.64, 1.8); S(A, 'janggu', 0.68, 0.95, 0, { cut: 0.32 });
        S(A, 'jing', 0.64, 1.65, 0.02, { hp: 100, lp: 2600 }); S(B, 'boom', 0.86, 0.88, 0, { cut: 0.95 });
      }
      if (lv === 4) {
        S(A, 'jing', 0.78, 1.5, 0, { lp: 3400 }); S(A, 'kkwaeng', 0.72, 0.38, 0.015, { lp: 3400, cut: 0.45 });
        S(B, 'daebuk', 0.82, 1.15); S(B, 'boom', 0.84, 0.92, 0, { cut: 0.7 });
        let w = 0; for (let q = 0; q < 10; q++) { S(A, q % 3 ? 'deok' : 'kkwaeng', q % 3 ? 0.95 : 0.76, (q % 3 ? 0.55 : 0.28) * (1 - q * 0.03), w, { lp: 3400, cut: 0.16 }); w += Math.max(0.06, 0.12 - 0.008 * q); }
      }
      if (lv === 5) {
        S(B, 'daebuk', 0.68, 1.25); S(B, 'boom', 0.80, 1.0, 0, { cut: 0.9 }); S(A, 'cineExplosion', 0.92, 0.85, 0.02, { cut: 1.1 });
        let w = 0.09; for (let q = 0; q < 14; q++) {
          const a = (q % 3 ? 0.7 : 1.15) * (q < 7 ? 0.88 + 0.035 * q : 1.12 - 0.05 * (q - 7));
          this._wide(q % 2 ? 0.45 : -0.45, () => { S(A, 'janggu', 0.8 + 0.008 * q, 1.4 * a, w, { hp: 110, cut: 0.3 }); S(A, 'buk', 0.94, 1.05 * a, w, { hp: 130, cut: 0.2 }); if (!(q % 3)) S(B, 'daebuk', 0.82, 0.72 * a, w); });
          w += Math.max(0.055, 0.095 - 0.004 * q);
        }
        S(B, 'daebuk', 0.64, 0.9, w + 0.05); S(A, 'jing', 0.76, 1.2, w + 0.05, { hp: 100, lp: 3200 });
      }
    })); return wait;
  }
  /** 연쇄의 끝: 100% 실녹음 대북·징·폭발·가야금·패 타격 (합성 사인파·노이즈·부저 완전 제거) */
  chainEnd(n = 5) {
    if (!this._ok() || this._busy('chainEnd', 300)) return; const k = Math.min(1, Math.max(0, n - 3) / 11), x = Math.min(1, Math.max(0, n - 12) / 28), g = 0.8 + 1.05 * k + 0.25 * x; this.last.gutEnd = this._ms() + 900; this.run.till = 0; this.run.n = 0; this.chain.t = -1e9; this._off('peak', 0, 0.02); this._off('bar', 0, 0.02); this._off('jing', 0, 0.02); this.gut = null;
    for (const p of [this.still.gain, this.roomOut.gain]) if (p.value < 0.99) this._ramp(p, 1, 0.01); this._ramp(this.linkOut.gain, 1, 0.01); this.duckBgm(0.14 - 0.06 * x, 1.1 + k + 1.1 * x);
    { const h = this.hush.gain, t = this.ctx.currentTime, v = h.value; h.cancelScheduledValues(t); h.setValueAtTime(v, t); h.linearRampToValueAtTime(0, t + 0.025); h.setValueAtTime(0, t + 0.42 + 0.2 * k); h.linearRampToValueAtTime(1, t + 0.8 + 0.4 * k); }
    this._alone(() => this._once(() => {
      const p = this.t0, L = g;
      this._sample('daebuk', { rate: 0.74 - 0.1 * k - 0.08 * x, g: 1.15 * L });
      this._sample('daebuk', { rate: 1.0, g: 0.7 * g });
      this._sample('buk', { rate: 0.66, g: 0.85 * g });
      this._sample('boom', { rate: 0.92 - 0.1 * x, g: 0.95 * L, cut: 0.9 + 0.5 * x });
      this._card(1.05 * g, 0, 0.82);
      this._sample('jing', { rate: 0.8 - 0.12 * k - 0.08 * x, g: 1.0 * g, lp: 3400 });
      if (x > 0) this._sample('jing', { rate: 0.52, g: 0.55 * g * (0.5 + x), lp: 1800 });
      this._shake(0.22 * g, 0);
      const h = 0.4 * g;
      for (const f of n < 8 ? [196, 294, 392] : [196, 294, 392, 588]) this._gaya(f, { g: 1.15 * h, dur: 1.2 + x, lp: 3400 });
      if (x > 0.2) {
        this._sample('cineExplosion', { rate: 0.92, g: 0.75 * g, cut: 1.2 });
        this._sample('kkwaeng', { rate: 0.72, g: 0.28 * g, lp: 3400, cut: 0.55 });
      }
      this.t0 = p;
    }));
  }
  /** 피 강탈 휘몰아침. 60피부터는 쏟아지기 직전 0.2초쯤 모두 멎는다 */
  steal(n = 40, landMs = 0) {
    if (!this._ok()) return; const z = this._spd(), k = Math.min(1, n / 100) * (this._running() ? 0.45 : 1), big = n >= 60 && !this._running() && !this._busy('stealBig', 1500), d = landMs > 0 ? landMs / 1000 : (0.42 + Math.min(1, n / 100) * 0.4) / z, gap = big ? Math.min(0.22, d * 0.3) : 0, e = d - gap; this.duckBgm(big ? 0.12 : 0.4, d + 0.35);
    // 휩쓸려 온다: 실녹음 패 셔플 + 북 몰이 (백색잡음·사인파 제거)
    this._sample('cineWhoosh', { rate: 1.05, g: 0.48 + k * 0.22, cut: e + 0.1 }); this._riffle(9 + Math.round(k * 12), e, { g: 0.58 + k * 0.2 }); const m = 4 + Math.round(k * 5); for (let i = 0; i < m; i++) { const u = i / m; this._sample(i % 2 ? 'deong' : 'buk', { rate: 0.85 + u * 0.25, g: 0.1 + u * u * (0.3 + 0.3 * k), when: e * Math.pow(u, 0.75) }); }
    if (gap) this._gate(this.hush.gain, e, d, 0.02); // 쏟아지기 직전, 모두 숨을 멈춘다
    this._via(() => {
      const g = (0.42 + 1.05 * k * k + 0.1 * k) * (this._running() ? 0.5 : 1); this._sample('daebuk', { rate: 0.82 - 0.16 * k, g: 1.15 * g, when: d }); this._sample('daebuk', { rate: 1.05, g: 0.6 * g, when: d }); this._sample('deong', { rate: 0.8, g: 0.6 * g, when: d }); this._sample('deok', { rate: 0.8, g: 0.6 * g, when: d }); if (this.buf.boom) this._sample('boom', { rate: 1.15, g: 0.55 * g, cut: 0.45, when: d });
      if (k > 0.5) { this._sample('jing', { rate: 0.7, g: 0.75 * g, when: d + 0.004, cut: 2.2 }); this._sample('kkwaeng', { rate: 0.7, g: 0.28 * g, when: d, cut: 0.35 }); } this._riffle(6 + Math.round(k * 14), 0.5, { g: 0.32 * g, when: d + 0.1, f: 1600 });
    }, this.gutGain);
  }
  /** 빼앗은 피가 닿는다: 마른 나무가 톡톡 차오른다. 많이 쌓일수록 높고, 넷째마다 방울이 섞인다 */
  soulHit(n = 0) { if (!this._ok() || this._busy('soul', 18)) return; const u = Math.min(n, 99) / 99; this._wide(rnd(-0.5, 0.5), () => { this._sample('tok', { rate: (0.72 + 0.75 * u) * rnd(0.97, 1.03), g: 0.62, cut: 0.09 }); this._card(0.16, 0.004, 1.2); if (!(n & 3)) this._brass(1.5 + 0.5 * u, 0.05, { cut: 0.12 }); }); }
  /** 징 — 고! */
  gong(level = 1, duck = true) {
    if (!this._ok()) return; const L = Math.max(0, Math.min(9, Math.round(level) || 0)), u = Math.min(1, Math.max(0, L - 1) / 6), z = Math.sqrt(this._spd()); if (duck) this.duckBgm(0.3 - 0.22 * u, 1.1 + u * 0.7); if (!this.buf.jing) { this._sample('daebuk', { rate: 0.74 - 0.04 * L, g: 0.85 }) || this._sample('buk', { rate: 0.72, g: 0.85 }) || this._sample('cineSlam', { rate: 0.85, g: 0.75 }); return; }
    const all = this.ctx.createGain(); all.gain.value = [0.95, 1, 0.95, 0.84, 1.06, 1.03, 1.02, 1.1, 1.15, 1.2][L]; all.connect(this.sfxGain); this._via(() => this._gong(L, u, z), all);
  }
  _gong(L, u, z) {
    // 고를 거듭할수록 크기보다 악기가 는다: 징 → 큰북 → 아쟁의 으르렁 → 꽹과리 몰이 → 어긋난 두 해금의 비명 → 방울이 쏟아지다 뚝
    this._sample('jing', { rate: 1 - Math.min(L, 9) * 0.045, g: 0.78 + 0.3 * u }); this._sample('daebuk', { rate: 0.72, g: 0.42, cut: 0.45 }); if (L < 2) return;
    this._sample('daebuk', { rate: 0.9 - 0.26 * u, g: 0.45 + 0.75 * u }); this._sample('deong', { rate: 0.8, g: 0.3 + 0.4 * u }); if (L < 3) return;
    this._sample('ajaeng', { rate: 0.62 - 0.12 * u, g: 0.5 + 0.35 * u, at: 0.06, cut: (1.3 + 0.5 * u) / z, when: 0.06 }); this._sample('jing', { rate: (1 - L * 0.045) * 1.035, g: 0.2 + 0.5 * u, when: 0.012 }); if (L < 4) return;
    const m = 5 + L; for (let i = 0; i < m; i++) { const w = (0.3 + 0.85 * Math.pow(i / m, 0.72)) / z, q = 0.35 + 0.65 * i / m; this._sample('kkwaeng', { rate: 0.68 + 0.02 * (i % 2), g: 0.2 * q, cut: 0.09, when: w }); this._sample(i % 3 ? 'deok' : 'kung', { rate: 0.9, g: 0.42 * q, when: w }); if (L > 5) this._sample('daebuk', { rate: 0.85, g: 0.3 * q, when: w }); } if (L < 5) return;
    [[1.06, 0.6], [1.123, 0.5]].forEach(([r, g], i) => this._sample('haegeum', { rate: r + (L - 5) * 0.06, g: g * (0.8 + 0.1 * (L - 5)), at: 0.25 / z, cut: 1.25 / z, when: (0.2 + i * 0.03) / z })); if (L < 6) return;
    for (let i = 0; i < 4; i++) this._shake(0.16 + 0.05 * i, (0.35 + i * 0.22) / z); this._sample('daebuk', { rate: 0.55, g: 1.2, when: 1.22 / z }); this._sample('jing', { rate: 0.5, g: 0.8 + 0.1 * (L - 6), when: 1.22 / z }); // 끝에 한 번 더 내려앉는다
  }
  /** 스톱! — 꽹과리 + 징 + 대북 (합성 바라·사인파 0%). 연쇄 사다리도 바닥으로 되돌린다 */
  stopGong() { if (!this._ok()) return; this.chain.t = -1e9; this.duckBgm(0.25, 1.2); this._sample('kkwaeng', { rate: 0.84, g: 0.78, lp: 3600, cut: 0.58 }); this._sample('daebuk', { rate: 0.76, g: 0.88 }); this._sample('jing', { g: 0.92, lp: 3400, when: 0.06 }); }
  /** 엽전: 실녹음 금속 동전 부딪힘 (합성 쇠울림 제거) */
  coin(n = -1) {
    if (this._busy('coin', 45) || !this._ok()) return; const u = n < 0 ? 0.3 : Math.min(n, 100) / 100, r = (0.9 + 0.3 * u) * rnd(0.92, 1.08), a = n < 0 ? 0.9 : Math.pow(Math.random(), 1.3) * 0.8 + 0.25, w = n < 0 ? 0 : rnd(0, 0.06);
    this._wide(rnd(-0.55, 0.55), () => {
      if (this.buf.coin1) {
        this._sample(this._alt('coin', 2) ? 'coin2' : 'coin1', { rate: r, g: 0.72 * a, cut: 0.42, when: w });
      } else {
        this._brass(r, 0.65 * a, { cut: 0.35, hp: 300, lp: 5200, when: w });
      }
    });
  }
  /** 놋쇠 한 번(실녹음 coin/bell 우선 사용 · 고음 둥글게 마감) */
  _brass(rate, g, o = {}) {
    if (this.buf.coin1) { this._sample('coin1', { rate: Math.max(0.7, Math.min(1.45, rate)), g: g * 0.85, lp: o.lp || 3400, ...o }); return; }
    this.buf.soe = this.buf.soe || this._soe(); this._sample('soe', { rate: Math.min(1.45, rate), g, lp: o.lp || 3400, ...o });
  }
  /** 도장: 북 위에 나무 도장이 눌리고 종이가 먹는다. 잇달아 찍히면(0.6초 안) 수만큼 무거워지고, 마지막 도장 뒤에 큰북과 징이 한 번 닫는다 */
  stamp() {
    if (!this._ok() || this._busy('stamp', 34)) return; const w = this.ctx.currentTime, p = this.stamps, gap = p ? w - p.t : 9, m = gap < 0.6 ? p.m + 1 : 1, k = Math.min(1, Math.log2(m) / 5), run = this._running(); this.stamps = { t: w, m };
    const f = m > 1 && m % 3 !== 1; /* 세 번에 한 번 세게: 쾅 탁탁 */ this._thud((m > 1 ? (0.58 + 0.31 * k) * Math.min(1, Math.pow(gap / 0.16, 0.35)) * (f ? 0.66 : 1.12) : 0.68) * (run ? 0.6 : 1) * rnd(0.86, 1.14), (f ? 1.12 : 0.92) * rnd(0.9, 1.1) - 0.08 * k, m > 1 ? rnd(-0.45, 0.45) : 0, m > 1 ? rnd(0, Math.min(0.03, gap * 0.25)) : 0); if (m < 3 || run) return;
    const h = Math.min(0.34, Math.max(0.17, gap * 1.7)), g = 0.08 + 0.82 * k; this._seat('stampEnd', 0, 0.02, () => { this._sample('daebuk', { rate: 0.74, g: 1.05 * g, when: h }); this._sample('buk', { rate: 0.72, g: 0.8 * g, when: h }); this._sample('tok', { rate: 0.5, g: 0.8 * g, when: h }); this._sample('jing', { rate: 0.8, g: 0.75 * g, when: h + 0.004, cut: 3 }); this._sample('jing', { rate: 1.6, g: 0.4 * g, when: h, hp: 260, cut: 1.6 }); });
  }
  _thud(g = 1, v = 1, pan = 0, w = 0) { this._wide(pan, () => { if (this.buf.stamp) this._sample('stamp', { rate: 0.96 * v * rnd(0.94, 1.06), g: 0.92 * g, when: w }); else this._sample('buk', { rate: 0.8 * v, g: 1.05 * g, when: w }); this._sample('tok', { rate: 0.48 * v * rnd(0.9, 1.1), g: 0.55 * g, lp: 1900, when: w }); }); }
  /** 승리·당첨 팡파르: 16연타 88ms 오락기 뿅뿅 멜로디 완전 폐기 → 장엄한 대북·징·장구 몰이 + 묵직한 가야금 화음 + 엽전 폭포 */
  jackpot(rank = 1) {
    if (!this._ok()) return;
    const R = Math.max(1, Math.min(3, rank | 0));
    this.duckBgm(R === 1 ? 0.18 : 0.28, [2.4, 1.5, 0.95][R - 1]);
    this.last.pang = this._ms();
    if (R === 3) {
      this._sample('janggu', { rate: 0.92, g: 0.78 });
      this._sample('buk', { rate: 0.86, g: 0.7, when: 0.22 });
      this._sample('jing', { rate: 1.02, g: 0.58, cut: 1.4, lp: 3400, when: 0.22 });
      this._gaya(294, { g: 0.48, dur: 0.9, when: 0.22 });
      this._gaya(392, { g: 0.44, dur: 1.0, when: 0.36 });
      return;
    }
    const E = R === 1 ? 1.15 : 0.88;
    // 1) 힘찬 국악 타악 오프닝 (장구·북 짧은 롤 → 대북 + 큰징 절정!)
    const hits = R === 1
      ? [[0.00, 'daebuk', 0.82, 0.9], [0.14, 'janggu', 0.96, 0.65], [0.27, 'buk', 0.88, 0.7], [0.39, 'janggu', 1.04, 0.78], [0.50, 'deong', 0.92, 0.82]]
      : [[0.00, 'daebuk', 0.86, 0.78], [0.18, 'janggu', 1.0, 0.62], [0.34, 'buk', 0.88, 0.7]];
    for (const [w, k, rate, g] of hits) this._sample(k, { rate, g: g * E, when: w });
    const T = R === 1 ? 0.62 : 0.46;
    this._sample('daebuk', { rate: 0.70, g: 1.18 * E, when: T });
    this._sample('buk', { rate: 0.74, g: 0.76 * E, when: T });
    this._sample('boom', { rate: 0.88, g: 0.55 * E, cut: 0.75, when: T });
    this._sample('jing', { rate: 0.84, g: 0.92 * E, lp: 3400, cut: 2.8, when: T });
    this._sample('kkwaeng', { rate: 0.78, g: 0.26 * E, lp: 3200, cut: 0.45, when: T + 0.02 });
    // 2) 품격 있는 저·중음 가야금 개방 화음 (느긋한 간격, 뿅뿅 연타 0%)
    const chord = R === 1 ? [[196, 0], [294, 0.05], [392, 0.11], [440, 0.26]] : [[196, 0], [294, 0.06], [392, 0.14]];
    for (const [f, d] of chord) this._gaya(f, { g: 0.54 * E, dur: 1.55, when: T + d, lp: 3200 });
    if (R > 1) return;
    // 3) 실녹음 엽전 쏟아짐
    for (let i = 0; i < 8; i++) {
      this._wide(rnd(-0.65, 0.65), () => this._brass(rnd(0.88, 1.18), rnd(0.22, 0.42), { cut: 0.34, hp: 320, lp: 4400, when: T + 0.22 + i * 0.11 + rnd(0, 0.04) }));
    }
  }
  /** 릴이 한 칸 넘어간다: 나무 바퀴가 딱. 느려질수록 낮고 무겁다 */
  reel(f = 1200) { if (!this._ok()) return; const u = Math.max(0, Math.min(1, (f - 420) / 780)); this._sample('tok', { rate: (0.68 + 0.62 * u) * rnd(0.98, 1.02), g: 0.95 - 0.25 * u, cut: 0.1 + 0.06 * (1 - u) }); if (u < 0.45) this._sample('janggu', { rate: 0.7 + 0.4 * u, g: 0.5 * (1 - u), cut: 0.1, hp: 160 }); }
  /** 릴이 멎는다. 광이 서면 놋쇠와 평조 한 음(설 때마다 높아진다), 아니면 둔한 북과 처지는 아쟁 */
  reelStop(hit) {
    if (!this._ok()) return; const now = this._ms(), p = this.reels, r = this.reels = p && now - p.t < 6500 && p.n < 3 ? { t: now, n: p.n + 1, hit: p.hit + (hit ? 1 : 0) } : { t: now, n: 1, hit: hit ? 1 : 0 }; this._thud(0.72, 0.94);
    if (hit) { const f = [262, 392, 523][r.hit - 1] || 262; this._gaya(f, { g: 0.85, dur: 0.9, when: 0.01 }); this._gaya(f / 2, { g: 0.5, dur: 0.9, when: 0.016 }); this._brass(0.85 + 0.12 * r.hit, 0.26, { cut: 0.8 }); } else { this._sample('daebuk', { rate: 1, g: 0.5, cut: 0.35 }); this._sample('ajaeng', { rate: 0.7, from: 4, g: 0.35, at: 0.02, cut: 0.5, lp: 1200, when: 0.05 }); }
  }

  // ── 효과음: 굿 ── (연쇄·고·마지막 라운드. 자리마다 소리 하나만 산다: 새 소리가 서면 앞 소리는 걷힌다. 그래서 5배속으로 불러도 쌓이지 않는다)
  /** 자리(name)에 새 소리를 세운다. build 안에서 낸 소리는 모두 이 자리로 모인다 */
  _seat(name, when, fade, build) {
    this._off(name, when, fade); const g = this.ctx.createGain(), p = { g, src: [] }, d = this.dst, b = this.bag; g.connect(this.gutGain); this.dst = g; this.bag = p.src;
    try { build(); } finally { this.dst = d; this.bag = b; } this.seat[name] = p; return p;
  }
  /** 자리를 비운다: 울리던 것은 fade초에 걷고, 아직 안 난 것은 내지 않는다 */
  _off(name, when = 0, fade = 0.05) {
    const p = this.seat[name]; if (!p) return; delete this.seat[name]; const now = this.ctx.currentTime, t = now + when, g = p.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + fade);
    for (const [s, at] of p.src) try { s.stop(at >= t - 0.005 ? now : t + fade + 0.02); } catch (e) { /* 이미 끝난 소리 */ }
  }
  /** 문을 닫았다 연다: from초에 0으로, to초부터 back초에 걸쳐 1로 */
  _gate(p, from, to, back) { const t = this.ctx.currentTime, v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); p.setValueAtTime(v, t + from); p.linearRampToValueAtTime(0, t + from + 0.05); p.setValueAtTime(0, t + to); p.linearRampToValueAtTime(1, t + to + back); }
  /** build 안의 소리를 왼쪽(-1)~오른쪽(1)으로 보낸다 */
  _wide(p, build) { const x = this.ctx.createStereoPanner(); x.pan.value = p; x.connect(this.dst || this.sfxGain); this._via(build, x); }
  /** 울림 하나를 y 에 더한다: f Hz, 크기 a, d초에 사그라든다 */
  _ring(y, sr, f, a, d) { const w = 2 * Math.PI * f / sr, r = Math.exp(-1 / (d * sr)), c = 2 * r * Math.cos(w), q = r * r, ph = Math.random() * 6.28; let y1 = a * Math.sin(ph), y2 = a * Math.sin(ph - w) / r; const n = Math.min(y.length, Math.round(d * sr * 8)); for (let i = 0; i < n; i++) { y[i] += y1; const v = c * y1 - q * y2; y2 = y1; y1 = v; } }
  /** 바라: 얇은 놋쇠판 두 장이 맞부딪고 비벼져 챙 하고 퍼진다. 어긋난 울림 아흔 개와 쉰 소리로 한 번 만들어 둔다 */
  _bara() {
    if (this.bara) return this.bara; const sr = this.ctx.sampleRate, n = Math.round(sr * 1.9), b = this.ctx.createBuffer(1, n, sr), y = b.getChannelData(0);
    for (let k = 0; k < 90; k++) { const f = 700 * Math.pow(20, (k + Math.random()) / 90); this._ring(y, sr, f, rnd(0.3, 1) * Math.pow(f / 2500, f > 2500 ? -0.75 : 0.35), 1.3 * rnd(0.5, 1.2) / (1 + f / 6000)); }
    let pk = 0, l = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < n; i++) { const t = i / sr, x = Math.random() * 2 - 1; l += (x - l) * 0.3; y[i] = (y[i] + pk * (x - l) * (0.04 * Math.exp(-t / 0.25) + 0.1 * Math.exp(-t / 0.012))) * Math.min(1, t / 0.0012); }
    return this.bara = this._level(b, 0.9);
  }
  /** 쇠: 꽹과리처럼 작고 두꺼운 놋쇠판 한 번. 울림 예순 개가 1900Hz 둘레에 모인다 */
  _soe() {
    if (this.soe) return this.soe; const sr = this.ctx.sampleRate, n = Math.round(sr * 1.5), b = this.ctx.createBuffer(1, n, sr), y = b.getChannelData(0);
    for (let k = 0; k < 60; k++) { const f = 520 + 8480 * Math.pow((k + rnd(0, 0.9)) / 60, 1.5), z = Math.log2(f / 1900) / 1.1; this._ring(y, sr, f, Math.exp(-z * z / 2) * rnd(0.25, 1), 0.55 * rnd(0.6, 1.2) / (1 + f / 2500)); }
    let pk = 0; for (const v of y) pk = Math.max(pk, Math.abs(v)); let l = 0; for (let i = 0; i < sr * 0.08; i++) { const t = i / sr, x = Math.random() * 2 - 1; l += (x - l) * 0.35; y[i] = (y[i] + pk * 0.25 * (x - l) * Math.exp(-t / 0.01)) * Math.min(1, t / 0.0008); }
    return this.soe = this._level(b, 0.9);
  }
  /** 여럿이 배에서 끌어올린 외침 "어이!": 굵은 목청 열넷이 조금씩 어긋나 터지고 내려앉는다 */
  _shout() {
    if (this.shout) return this.shout; const sr = this.ctx.sampleRate, n = Math.round(sr * 1.5), b = this.ctx.createBuffer(2, n, sr);
    for (let ch = 0; ch < 2; ch++) {
      const x = new Float32Array(n), y = b.getChannelData(ch); for (let k = 0; k < 7; k++) { const f0 = [98, 110, 123, 131, 147, 165, 110][k] * rnd(0.97, 1.03), len = rnd(0.21, 0.3), vib = rnd(4.5, 6.5) * 6.28, ph = rnd(0, 6), i0 = Math.round(rnd(0, 0.045) * sr); let p = Math.random(), h = 1, e = 0;
        for (let i = i0; i < n; i += 64) { const t = (i - i0) / sr, dp = f0 * (1 + 0.16 * Math.exp(-t / 0.05) - 0.2 * Math.min(1, t / 1.1) + 0.012 * Math.sin(vib * t + ph)) / sr, e1 = Math.min(1, (t + 64 / sr) / 0.022) * (t < 0.34 ? 1 : Math.exp(-(t - 0.34) / len)), de = (e1 - e) / 64; for (let m = i; m < Math.min(n, i + 64); m++) { p += dp; if (p >= 1) { p -= 1; h = 1.86 - h; } e += de; x[m] += ((1 - p) * (1 - p) - 0.333) * h * e; } } } // 목청: 떨리고 내려앉는다
      let q = 0; for (let i = 0; i < sr * 0.7; i++) { const t = i / sr, z = Math.random() * 2 - 1; q += (z - q) * 0.3; x[i] += q * (0.7 * Math.exp(-t / 0.03) + 0.09 * Math.exp(-t / 0.35)); } // 앞에 터지는 숨
      for (let i = n - 1; i > 0; i--) x[i] -= 0.96 * x[i - 1]; // 입 밖으로 나온 소리: 밑이 걷히고 목청이 선다
      for (const [f, f1, bw, a, a1] of [[610, 340, 80, 1, 1], [980, 2050, 110, 0.9, 0.9], [2500, 2800, 200, 0.7, 0.8], [250, 230, 120, 0.3, 0.2]]) { const r = Math.exp(-Math.PI * bw / sr); let y1 = 0, y2 = 0, c = 0, q = 0; for (let i = 0; i < n; i++) { if (!(i & 63)) { const u = Math.min(1, Math.max(0, (i / sr - 0.2) / 0.16)), v = u * u * (3 - 2 * u), w = 2 * Math.PI * (f + (f1 - f) * v) / sr; c = 2 * r * Math.cos(w); q = (a + (a1 - a) * v) * (1 - r) * 2 * Math.sin(w); } const v = q * x[i] + c * y1 - r * r * y2; y2 = y1; y1 = v; y[i] += v; } }
    }
    return this.shout = this._level(b, 0.8);
  }
  /** 가장 큰 값을 1로 맞추고, 뾰족한 데를 둥글게 눌러 몸을 키우고, 끝을 여민다 */
  _level(b, drive) { let pk = 1e-6; const n = b.length, m = b.sampleRate * 0.12; for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) pk = Math.max(pk, Math.abs(v)); for (let c = 0; c < b.numberOfChannels; c++) { const y = b.getChannelData(c); for (let i = 0; i < n; i++) y[i] = Math.tanh(drive * y[i] / pk) * Math.min(1, (n - i) / m); } return b; }
  /** 무당 방울 실녹음 흔들기 (합성 모달 벨 제거) */
  _shake(g, when) {
    if (this.buf.bell) { this._sample('bell', { rate: rnd(0.94, 1.08), g: Math.min(0.95, g * 0.92), cut: 0.52, when }); return; }
    while (this.bells.length < 4) this.bells.push(this._bell()); this._play(this.bells[this._alt('shake', 4)], g, when, rnd(0.96, 1.04));
  }
  _bell() {
      const sr = this.ctx.sampleRate, n = Math.round(sr * 0.5), b = this.ctx.createBuffer(1, n, sr), y = b.getChannelData(0);
      [1980, 2240, 2530, 2790, 3160, 3620, 4150].forEach((f0, j) => {
        const f = f0 * rnd(0.985, 1.015), x = new Float32Array(n), hits = 2 + (Math.random() * 3 | 0); for (let h = 0; h < hits; h++) x[Math.round((h ? rnd(0.015, 0.15) : j * 0.0025) * sr)] += (h ? rnd(0.25, 0.6) : 1) * (1 - j * 0.07);
        for (const [m, d, a] of [[1, 0.24, 1], [1.37, 0.14, 0.5], [2.09, 0.07, 0.3]]) { const w = 2 * Math.PI * f * m / sr, r = Math.exp(-6.9 / (d * sr)), c = 2 * r * Math.cos(w), q = r * r, k = a * Math.sin(w); let y1 = 0, y2 = 0; for (let i = 0; i < n; i++) { const v = k * x[i] + c * y1 - q * y2; y2 = y1; y1 = v; y[i] += v; } }
      });
      let pk = 1e-6; for (const v of y) pk = Math.max(pk, Math.abs(v)); for (let i = 0; i < n; i++) y[i] *= Math.min(1, (n - i) / (sr * 0.05)) / pk; return b;
  }
  /** 연쇄 n번째: 굿 장단 한 마디. 1 방울 한 번 → 2 잦은 방울 → 3 북 → 4 빨라진 북·장구 → 5+ 징과 꽹과리로 몰아친다.
   *  앞 마디가 덜 끝났으면 그 장단의 바로 다음 칸에서 갈아탄다(기다림 0.2초 아래). 세 칸이 안 지났으면 첫 박을 다시 치지 않고 장단을 이어 간다 */
  gutLayer(n = 1) {
    if (this._running() || !this._ok()) return; const now = this.ctx.currentTime, G = this.gut, S = [0.17, 0.15, 0.135, 0.115, 0.1, 0.092, 0.086, 0.08]; let lv = Math.max(1, Math.min(8, Math.round(n) || 1)), start = Math.max(now, this.gutHold || 0), ph = 0, wait = false;
    if (G && now < G.end) { if (G.start > now) { start = G.start; ph = G.ph; lv = Math.max(lv, G.lv); wait = true; } else if (start === now) { const k = Math.ceil((now - G.start) / G.sub + 0.05), at = G.ph + k; start = G.start + k * G.sub; ph = at >= 3 ? 0 : at; } }
    const fast = now - (this.gutAt ?? -9) < 0.2; this.gutAt = now; if (wait && lv === G.lv) return; const sub = Math.max(S[lv - 1], fast ? 0.1 : 0), P = GUT[Math.min(lv, 5) - 1], w0 = start - now, v = 0.8 + 0.04 * Math.min(lv, 5) + 0.06 * Math.max(0, lv - 5); this.gut = { start, ph, sub, lv, end: start + (12 - ph) * sub }; this.duckBgm(0.62 - 0.04 * Math.min(lv, 6), w0 + (12 - ph) * sub * 0.8);
    if (wait) this._off('bar', 0, 0.005);
    this._seat('bar', w0, 0.09, () => { for (let i = ph; i < 12; i++) {
      const w = w0 + (i - ph) * sub + (i > ph ? rnd(0, 0.007) : 0), h = rnd(0.9, 1.08) * v, off = i % 3 > 0, [bell, buk, jang, kk] = P.map((r, q) => (r && !(fast && off && q !== 2) ? +r[i] / 9 : 0)); // 빠른 배속에서는 센 박만 남기고 사이는 장구가 잇는다
      if (bell) this._shake([1.15, 0.8, 0.42, 0.36, 0.33][Math.min(lv, 5) - 1] * bell * h, w);
      if (buk) { this._sample('buk', { rate: (off ? 0.84 : i % 6 ? 0.76 : 0.68) * rnd(0.97, 1.03), g: 0.85 * buk * buk ** 0.4 * h, lp: off ? 1500 : 0, when: w }); if (!off) this._sample('daebuk', { rate: i % 6 ? 0.82 : 0.72, g: 0.38 * buk * h, lp: 360, cut: 0.35, when: w }); }
      if (jang) this._sample('janggu', { rate: (off ? 1.16 : 0.94) * rnd(0.96, 1.05), g: 0.5 * jang * h * (fast && off ? 0.6 : 1), cut: 0.24, when: w, hp: 140 });
      if (kk) this._sample('kkwaeng', { rate: (off ? 0.84 : 0.76) * rnd(0.98, 1.02), g: 0.27 * kk * h, cut: off ? 0.1 : 0.26, lp: off ? 2800 : 3600, when: w });
    } });
    if (lv >= 5 && !ph && start - (this.jingAt ?? -9) > 0.85) { this.jingAt = start; this._seat('jing', w0, 0.3, () => this._sample('jing', { rate: 0.86, g: 0.42, cut: 2.2, when: w0 })); }
  }
  /** 신이 내린다: 0.5초 몰아치고 한 번 크게, 0.68초에 뚝. 0.3초 동안 아무 소리도 없다가 1초부터 배경음이 돌아온다. 연출 속도만큼 함께 빨라진다 */
  gutDescend() {
    if (this._running() || !this._ok() || this._busy('descend', 1200)) return; this._off('bar', 0, 0.05); this._off('jing', 0, 0.3); this.gut = null; const k = this._spd(), e = 0.52 / k; this.gutHold = this.ctx.currentTime + e + 0.5 / Math.sqrt(k); this.duckBgm(0.4, 0.6 / k);
    const p = this._seat('rush', 0, 0.05, () => {
      (k < 1.5 ? [0, 0.1, 0.19, 0.265, 0.33, 0.385, 0.43, 0.47] : [0, 0.17, 0.3, 0.41]).map((w) => w / k).forEach((w, j) => { const i = k < 1.5 ? j : j * 2 + 1; const g = 0.32 + i * 0.05; this._sample('buk', { rate: 0.8 + i * 0.015, g, when: w }); this._sample('janggu', { rate: 1 + i * 0.03, g: g * 0.5, cut: 0.2, hp: 140, when: w + 0.004 }); this._sample('kkwaeng', { rate: 0.8, g: g * 0.3, cut: 0.1, lp: 4200, when: w }); if (!(i % 2)) this._shake(g * 0.4, w); });
      this._sample('buk', { rate: 0.62, g: 0.85, when: e }); this._sample('daebuk', { rate: 0.68, g: 0.62, cut: 0.35, when: e }); this._sample('jing', { rate: 0.8, g: 0.6, when: e }); this._sample('kkwaeng', { rate: 0.74, g: 0.3, lp: 4200, cut: 0.3, when: e }); this._shake(0.4, e);
    }); const t = this.ctx.currentTime; const q = e + 0.11, r = q + 0.36 / Math.sqrt(k); p.g.gain.setValueAtTime(1, t + q); p.g.gain.linearRampToValueAtTime(0, t + q + 0.06); for (const [x] of p.src) x.stop(t + q + 0.08); // 손으로 쇠를 움켜쥐듯 끊는다
    // BGM(still) 완전 음소거 게이트 제거 — 효과음 잔향만 깔끔히 맺어 음악 끊김 방지
    this._gate(this.hush.gain, q - 0.01, r, 0.04); this._gate(this.roomOut.gain, q - 0.01, r, 0.04);
  }
  /** 연쇄를 닫는 징 한 번. 5초 남짓 남는다 */
  gutEnd() {
    if (this._running() || !this._ok() || this._busy('gutEnd', 400)) return; const w = Math.max(0, (this.gutHold || 0) - this.ctx.currentTime); this._off('bar', w, 0.12); this.gut = null; this.duckBgm(0.35, w + 1.5);
    this._seat('jing', w, 0.25, () => { this._sample('jing', { rate: 0.74, g: 0.85, when: w }); this._sample('jing', { rate: 0.445, g: 0.5, at: 0.05, lp: 1500, when: w }); this._sample('buk', { rate: 0.66, g: 0.5, when: w }); this._shake(0.12, w + 0.02); });
  }
  /** n고: 촛불이 훅 꺼지고 등 뒤에서 그림자가 다가온다 (실녹음 숨·대북·아쟁, 사인파·노이즈 합성 제거) */
  goShadow(n = 1) {
    if (!this._ok() || this._busy('shadow', 90)) return; const k = this._spd(), z = Math.sqrt(k), lv = Math.max(1, Math.min(7, Math.round(n) || 1)), near = (lv - 1) / 6; this.duckBgm(0.3 - near * 0.12, (1.1 + near * 0.6) / z);
    this._seat('shadow', 0, 0.25, () => {
      this._sample('cineWhoosh', { rate: 1.28, g: 0.52, cut: 0.28, lp: 1600 });
      this._sample('daebuk', { rate: 0.52 - near * 0.08, g: 0.55 + near * 0.28, lp: 320 + near * 320, when: 0.24 / k });
      this._sample('ajaeng', { rate: 0.46 - near * 0.05, g: 0.34 + near * 0.2, at: 0.12 / z, cut: 1.2 / z, lp: 1100, when: 0.12 / k });
      if (lv > 2 && this.buf.breath) this._sample('breath', { rate: 0.92 - near * 0.1, g: 0.26 + near * 0.28, when: 0.42 / k });
    });
  }
  /** 스톱: 그림자가 물러나고 숨이 트인다 (실녹음 숨·방울) */
  goRelease() {
    if (!this._ok() || this._busy('release', 300)) return; const k = this._spd(), z = Math.sqrt(k); this._off('shadow', 0, 0.45 / k); this.duckBgm(0.4, 0.6 / z);
    this._seat('air', 0, 0.1, () => {
      if (this.buf.breath) this._sample('breath', { rate: 1.06 * Math.min(1.2, z), g: 0.38, cut: 0.9 / z });
      this._shake(0.14, 0.42 / z);
    });
  }
  /** 미리 굽기 비활성(실녹음 샘플 사용으로 오프라인 대기 0ms) */
  _bakeAhead() { this.ahead = true; }
  /** 마지막 라운드: 모든 소리가 끊기고 실녹음 옷자락·군중 숨·염라 징/대북 (사인파·합성 노이즈 제거) */
  hundredTurn() {
    if (!this._ok() || this._busy('hundred', 2500)) return; const k = this._spd(), z = Math.sqrt(k), a = 0.4 / k; for (const key of Object.keys(this.seat)) this._off(key, 0, 0.05); this.gut = null; this.gutHold = 0;
    this.duckBgm(0.62, 1.2 / k); this._gate(this.hush.gain, 0, a, 0.05); this._gate(this.roomOut.gain, 0, a - 0.04, 0.04);
    this._seat('crowd', 0, 0.05, () => {
      if (this.buf.cloth) this._sample('cloth', { rate: 0.92 * Math.min(1.2, z), g: 0.78, when: a });
      this._sample('buk', { rate: 0.46, g: 0.5, lp: 320, when: 0.62 / k });
      if (this.buf.crowdGasp) this._sample('crowdGasp', { rate: Math.min(1.15, z), g: 0.78, when: 0.75 / k });
      this._sample('daebuk', { rate: 0.46, g: 0.72, when: 0.9 / k }); this._sample('jing', { rate: 0.42, g: 0.55, at: 0.03, lp: 1500, cut: 2.6 / z, when: 0.9 / k }); [0.5, 0.529].forEach((r, i) => this._sample('ajaeng', { rate: r, g: 0.42 - i * 0.1, at: 0.12 / z, lp: 1700, cut: 1.1 / z, when: 0.9 / k }));
    });
  }
  // ── 효과음: 새 순간 ──
  /** 백귀가 "고!"를 부른다: 상 건너에서 아쟁이 으르렁대며 일어서고 큰북이 받는다. 내 고(맑은 징)와 헷갈리지 않게 낮고 막힌 쇠다 */
  ghostGo(n = 1) {
    if (!this._ok() || this._busy('ghostGo', 200)) return; const lv = Math.max(1, Math.min(6, Math.round(n) || 1)), u = (lv - 1) / 5, z = Math.sqrt(this._spd()); this.duckBgm(0.28 - 0.1 * u, 1.1 / z);
    const dim = this.ctx.createGain(); dim.gain.value = 0.74; dim.connect(this.deep); this._via(() => {
      this._sample('daebuk', { rate: 0.7 - 0.1 * u, g: 0.85 + 0.25 * u }); this._sample('jing', { rate: 0.52 - 0.05 * u, g: 0.6 + 0.25 * u, cut: 2.4, lp: 1700 }); this._sample('kkwaeng', { rate: 0.62, g: 0.3 + 0.12 * u, cut: 0.6, lp: 5200 }); this._sample('deok', { rate: 0.72, g: 0.8 }); this._sample('jing', { rate: 0.555 - 0.05 * u, g: 0.35 + 0.15 * u, cut: 2, when: 0.012 }); // 패를 내려치고, 어긋난 쇠가 운다
      this._sample('ajaeng', { rate: 0.8 + 0.1 * u, g: 0.55 + 0.25 * u, at: 0.05, cut: 1.5 / z, when: 0.05 }); this._sample('ajaeng', { rate: 0.845 + 0.1 * u, g: 0.3 + 0.2 * u, at: 0.1, cut: 1.3 / z, when: 0.08 }); // 반음 어긋난 두 줄이 맞부딪는다
      for (let i = 0; i <= lv && i < 5; i++) this._sample('daebuk', { rate: 0.8, g: 0.32 + 0.08 * i, when: (0.42 + i * 0.13) / z });
    }, dim);
  }
  /** 백귀가 났다(내가 졌다): 큰북 한 방에 배경음이 꺼지고 해금이 아래로 무너진다 */
  ghostWin() {
    if (!this._ok() || this._busy('ghostWin', 600)) return; const z = Math.sqrt(this._spd()); this.duckBgm(0.05, 2.2 / z);
    const dim = this.ctx.createGain(); dim.gain.value = 0.56; dim.connect(this.deep); this._via(() => {
      this._sample('deok', { rate: 0.7, g: 0.9 }); this._sample('daebuk', { rate: 0.56, g: 1.15 }); this._sample('jing', { rate: 0.56, g: 1 }); this._sample('jing', { rate: 0.592, g: 0.5, when: 0.015 }); this._sample('kkwaeng', { rate: 0.45, g: 0.3, lp: 3000, cut: 0.5 }); // 어긋난 두 징이 울렁인다
      this._riffle(8, 0.34 / z, { g: 0.34, when: 0.16 / z, f: 1500 }); // 엽전과 패를 쓸어 간다
      this._sample('haegeum', { rate: 0.94, g: 1, when: 0.4 / z }); this._sample('ajaeng', { rate: 0.5, g: 0.5, at: 0.3, lp: 1300, when: 0.3 / z, cut: 2.6 });
      [0.7, 1.15, 1.75].forEach((w, i) => this._sample('daebuk', { rate: 0.55 - i * 0.04, g: 0.5 - i * 0.12, lp: 700, when: w / z })); // 심장이 가라앉는다
    }, dim);
  }
  /** 뒤집은 패가 내 보너스였다: 방울이 먼저 알고, 가야금이 튕겨 오른다 */
  bonusTurn() {
    if (!this._ok() || this._busy('bonusTurn', 150)) return; const v = this._alt('bonusTurn', 3), r = [1, 1.122, 0.891][v]; this.duckBgm(0.32, 0.8);
    this._via(() => {
      this._card(0.65, 0, 1.08); this._sample('deok', { rate: 0.85, g: 0.95 }); this._sample('kung', { rate: 0.95, g: 0.7 }); this._sample('daebuk', { rate: 0.9, g: 0.4 }); // 착
      this._shake(0.42, 0.05); this._shake(0.3, 0.2); this._shake(0.2, 0.36); this._sample('kkwaeng', { rate: 0.8 * r, g: 0.22, cut: 0.5, when: 0.1 }); // 방울이 먼저 안다
      [[98, 0.1], [147, 0.16], [196, 0.22], [294, 0.3]].forEach(([f, w], i) => this._gaya(f * r, { g: 0.55, dur: 0.6 + i * 0.25, when: w })); this._sample('jing', { rate: 0.95 * r, g: 0.34, at: 0.02, cut: 1.8, when: 0.3 });
    });
  }
  /** 할머니가 패를 밀어 준다: 실녹음 패 스침 + 가야금 */
  lend() {
    if (!this._ok()) return; const z = Math.sqrt(this._spd());
    this._via(() => {
      if (this.buf.slide) this._sample('slide', { rate: 0.86 * Math.min(1.2, z), g: 0.62 });
      if (this.buf.cloth) this._sample('cloth', { rate: 1.12, g: 0.34, cut: 0.38 });
      this._sample('tok', { rate: 0.55, g: 0.58, when: 0.36 / z }); this._gaya(110, { g: 0.36, dur: 1.5, when: 0.42 / z }); this._shake(0.14, 0.48 / z);
    });
  }
  /** 할머니가 떠난다: 실녹음 옷자락·발걸음·해금·문밖 징 */
  lendLeave() {
    if (!this._ok() || this._busy('leave', 1500)) return; const z = Math.sqrt(this._spd()); this.duckBgm(0.3, 3 / z);
    this._via(() => {
      if (this.buf.cloth) this._sample('cloth', { rate: 0.85, g: 0.42 });
      [0.3, 0.95, 1.6, 2.25, 2.9].forEach((w, i) => { const q = 1 - i * 0.18; this._sample('daebuk', { rate: 0.55, g: 0.42 * q, lp: 520 - i * 80, when: w / z }); this._sample('tok', { rate: 0.38, g: 0.2 * q, lp: 1100 - i * 160, when: w / z + 0.04 }); if (this.buf.cloth) this._sample('cloth', { rate: 1.05, g: 0.18 * q * q, when: (w + 0.12) / z }); });
      this._sample('haelong', { rate: 0.7, g: 0.5, at: 0.6, lp: 2200, when: 1.1 / z }); this._sample('tok', { rate: 0.36, g: 0.4, lp: 1400, when: 3.5 / z }); this._sample('jing', { rate: 0.6, g: 0.42, at: 0.05, lp: 1200, when: 3.9 / z });
    });
  }
  /** 세 번 제패하고 졸업: 큰징 셋과 북, 가야금이 평조로 오르고 해금이 길게 편다. 8초. 배경음은 비켜 선다 */
  graduate() {
    if (!this._ok() || this._busy('graduate', 4000)) return; this.duckBgm(0.08, 6.6);
    const dim = this.ctx.createGain(); dim.gain.value = 0.8; dim.connect(this.deep); this._via(() => {
      [[0, 0.85], [2.4, 0.6], [4.8, 1]].forEach(([w, g], i) => { this._sample('jing', { rate: 0.74, g: 0.8 * g, when: w }); this._sample('daebuk', { rate: 0.66, g: 0.9 * g, when: w }); if (i) this._shake(0.2 * g, w + 0.02); });
      [[0.8, 'kung', 0.5], [1.2, 'deok', 0.35], [1.6, 'deong', 0.6], [2, 'deok', 0.3], [2.2, 'deok', 0.4], [3.2, 'kung', 0.6], [3.6, 'deok', 0.45], [4, 'deong', 0.7], [4.2, 'deok', 0.4], [4.4, 'kung', 0.6], [4.6, 'deong', 0.7]].forEach(([w, n, g]) => { this._sample(n, { g, rate: rnd(0.93, 0.98), when: w + rnd(0, 0.008) }); if (n !== 'deok') this._sample('buk', { rate: 0.75, g: g * 0.55, when: w }); });
      [[0.4, 147], [0.8, 196], [1.6, 220], [2.4, 294], [2.8, 330], [3.2, 294], [3.6, 392], [4, 440], [4.8, 588], [4.83, 294], [4.86, 147]].forEach(([w, f]) => this._gaya(f, { g: 0.5, dur: w > 4.7 ? 2.4 : 1.3, when: w }));
      this._sample('haelong', { rate: 0.84, g: 0.6, at: 0.3, when: 2.4 }); this._sample('jing', { rate: 0.45, g: 0.5, at: 0.05, lp: 1500, when: 4.8 }); [5, 5.3, 5.7, 6.2].forEach((w, i) => this._shake(0.2 - i * 0.04, w));
    }, dim);
  }

  /** Wave 4 (Grok W3 H-1): 한계돌파 400%/750%/1200%+ 무음 진공 해제 직후 스튜디오 실녹음 폭발 멀티레이어 SFX */
  overkillDetonate(tier = 3, overflow = false) {
    if (!this._ok() || this._busy('okDet', 320)) return;
    const z = Math.sqrt(this._spd());
    this._via(() => {
      if (tier >= 4) {
        this._sample('cineExplosion', { rate: 0.94, g: 1.05 });
        this._sample('cineQuake', { rate: 0.88, g: 0.85, when: 0.03 });
        this._sample('daebuk', { rate: 0.62, g: 1.15 });
        this._sample('jing', { rate: 0.72, g: 1.05 });
        this._sample('jing', { rate: 0.76, g: 0.7, when: 0.045 });
        this._sample('kkwaeng', { rate: 0.88, g: 0.55, when: 0.07 });
        if (this.buf.crowdGasp) this._sample('crowdGasp', { rate: 0.95, g: 0.65, when: 0.14 / z });
        this._gaya(588, { g: 0.65, dur: 1.1, when: 0.06 });
        this._gaya(882, { g: 0.62, dur: 1.3, when: 0.12 });
        if (overflow) {
          this._sample('trueThunder', { rate: 0.95, g: 0.9, when: 0.18 / z });
          this._sample('jing', { rate: 0.58, g: 0.95, when: 0.28 / z });
        }
      } else {
        this._sample('daebuk', { rate: 0.76, g: 1.0 });
        this._sample('jing', { rate: 0.84, g: 0.92 });
        if (this.buf.cineFireBlast) this._sample('cineFireBlast', { rate: 1.04, g: 0.78, when: 0.02 });
        this._gaya(588, { g: 0.52, dur: 0.85, when: 0.05 });
      }
    });
  }

  // ── 효과음: 화면 (삼각파·사각파 뿅뿅음 완전 폐기 → 나무패·실녹음 폴리) ──
  ui() { if (!this._ok()) return; const v = rnd(0.96, 1.05); if (!this._sample('cineWoodClick', { rate: 1.18 * v, g: 0.42, cut: 0.1 })) this._sample('tok', { rate: 1.42 * v, g: 0.45, cut: 0.07 }); }
  /** 올려놓기: 실녹음 패 스침 소리 (고역 백색잡음 치익음 제거) */
  hover() { if (this._busy('hover', 45) || !this._ok()) return; const r = [1.14, 1.22, 1.3, 1.38][this._alt('hover', 4)] * rnd(0.96, 1.04); if (!this._sample('slide', { rate: r, g: 0.24, cut: 0.075, hp: 500 })) this._sample('tok', { rate: 1.6 * r, g: 0.16, cut: 0.04 }); }
  buy() { if (!this._ok()) return; this.coin(); this._gaya(588, { g: 0.42, dur: 0.35, when: 0.05 }); this._gaya(882, { g: 0.42, dur: 0.42, when: 0.12 }); }
  deny() { if (!this._ok()) return; this._sample('tok', { rate: 0.56, g: 0.72, cut: 0.09 }); this._sample('tok', { rate: 0.46, g: 0.62, when: 0.075, cut: 0.1 }); this._sample('buk', { rate: 0.68, g: 0.38, cut: 0.14 }); }

  // ── 심장 (실녹음 heartbeat 사용, 5중 사인파 합성 제거) ──
  /** 심장 박동 (고/스톱 긴장) — bpm 0이면 그치고, 고 열기가 남아 있으면 그 단계의 옅은 박동으로 돌아간다 */
  heartbeat(bpm) { this.beatBpm = bpm > 0 ? bpm : 0; this._pulse(); }
  _pulse() {
    if (this.heart) { clearInterval(this.heart); this.heart = null; }
    const H = HEAT[this.heatLv], bpm = this.beatBpm || (this.risk ? 58 + this.risk * 50 : H.bpm); if (!bpm || this.muted) return; this._ensure(); if (!this.ctx) return;
    const beat = () => this._beat(this.beatBpm || this.risk ? 1 + this.heatLv * 0.14 : H.beat); beat(); if (!this.offline) this.heart = setInterval(beat, 60000 / bpm);
  }
  _beat(v = 1) {
    if (!this._ok()) return;
    if (this.buf.heartbeat) {
      this._sample('heartbeat', { rate: 0.96 + Math.min(0.18, this.heatLv * 0.05), g: Math.min(0.95, 0.72 * v) });
      if (this.risk) this._sample('daebuk', { rate: 0.56, g: 0.34 * v, lp: 400, cut: 0.42 });
      return;
    }
    this._sample('daebuk', { rate: 0.58, g: 0.48 * v, lp: 380, cut: 0.38 });
    this._sample('daebuk', { rate: 0.52, g: 0.32 * v, lp: 340, cut: 0.34, when: 0.18 });
  }
}
