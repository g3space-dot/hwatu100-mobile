// 할머니가 빌려주는 패 — 한 런의 첫 세 판에 센 보너스패를 한 장씩 쥐여 주고, 넷째 판에 물러난다. 세 번 제패하면 더는 돕지 않는다.
// 부르는 쪽(events.js)은 넷만 안다: await lendCard({ n, id, uid }) · await lendLeave() · await lendDone(need) · lendBadge(n)
// 움직임은 translate 와 opacity 뿐이다. 누르거나 글쇠를 치면 바로 끝난다. 시계로 끝나므로 어떤 때에도 판을 붙들지 않는다.
import { $, el, stage, meta, saveMeta, spd, audio, lrect, pick, onGameChanged } from '../core.js?v=r346';
import { FACE, hushGranny, sayText } from '../granny.js?v=r346';
import { BONUS_BY_ID } from '../data/bonus.js?v=r346';
import { bonusCard } from './bonuscard.js?v=r346';

/** 한 런에 도와주는 판의 수. 엔진이 다른 수를 알려 주면 of 로 넘긴다 */
export const LEND_PANS = 3;

/**
 * 말은 [글, 표정]. leave 와 done 은 [앞말, 뒷말, 표정]. new 는 처음 앉은 손님의 첫 판에만 쓴다.
 * w0 · w1 · w2 는 제패한 횟수다(셋째부터는 돕지 않는다). 초짜 취급에서 조금씩 인정하는 쪽으로 간다. 그 안에서 one 첫 판 · two 가운데 판 · last 마지막 판 · leave 물러날 때
 */
export const LEND_LINES = {
  new: [
    ['처음이니까 특별히 한 장 끼워 주마. 손에 익으면 더는 안 챙겨준다.', 'laugh'], ['처음 온 손님을 빈손으로 앉힐 수야 있나. 익숙해지면 이제 네 힘으로 쳐야 한다.', 'calm'],
    ['초짜니까 몸 풀릴 때까지만 빌려주마. 익숙해지면 더 이상 못 챙겨준다.', 'calm'], ['처음이니 특별히 쥐여 주마. 세 번 제패해 손에 익으면 그땐 네 실력뿐이다.', 'laugh'],
  ],
  w0: {
    one: [
      ['또 왔구나. 몸 풀릴 때까지만 빌려주마.', 'laugh'], ['받아라. 내 품에 있던 거라 아직 따뜻하다.', 'calm'], ['내 소매에서 나온 패다. 출처는 묻지 마라.', 'calm'],
      ['저놈들한테는 말하지 마라. 샘이 많다.', 'laugh'], ['초반만 봐주마. 정이 들면 곤란하니까.', 'calm'], ['밤이 길다. 첫술은 내가 떠먹여 주마.', 'laugh'], ['공짜는 아니다. 네 얼굴을 외워 두었다.', 'calm'],
      ['아직 초짜 냄새가 난다. 이거부터 쥐어라.', 'laugh'], ['그 손으로 어딜. 내 패를 써라.', 'calm'], ['졌다고 기죽지 마라. 자, 한 장.', 'calm'],
    ],
    two: [
      ['한 장 더 주마. 버릇 들면 안 된다.', 'calm'], ['밥은 먹었느냐? 이거라도 쥐고 쳐라.', 'laugh'], ['벽 보는 놈들이 돌아볼라. 얼른 집어넣어라.', 'shock'],
      ['손이 좀 데워졌구나. 이놈도 써 봐라.', 'laugh'], ['성질 급한 놈이다. 오래 쥐고 있지 마라.', 'calm'], ['네 뒤에 누가 섰구나. 보지 말고 받아라.', 'calm'], ['내가 젊어서 쓰던 패다. 아직 말을 잘 듣는다.', 'calm'],
      ['아직 살아 있구나. 상으로 한 장 주마.', 'laugh'], ['초짜치고는 버티는구나. 받아라.', 'calm'],
    ],
    last: [
      ['이게 마지막이다. 아끼다 썩히지 마라.', 'calm'], ['두 번은 정이고 세 번은 빚이다. 받아라.', 'laugh'], ['제일 아끼던 놈이다. 울리지 마라.', 'calm'],
      ['이 판까지만이다. 내 소매도 비었다.', 'calm'], ['잘 쥐어라. 다음 판엔 내 손이 없다.', 'calm'], ['마지막 한 장이다. 손에 익거든 놓아주어라.', 'calm'], ['초짜 대접은 여기까지다. 잘 써라.', 'calm'],
    ],
    leave: [
      ['이제부터는 너 혼자 해라.', '무섭거든 패를 봐라. 벽은 보지 말고.', 'calm'], ['내 패는 여기까지다. 너 혼자 해라.', '훈수는 들려주마. 대신 쳐 주지는 않는다.', 'calm'],
      ['그만큼 봐줬으면 됐다. 혼자 쳐라.', '여기 앉은 놈들도 다 혼자 왔다.', 'calm'], ['손을 놓으마. 이제부터는 네 판이다.', '돌아보지 마라. 내가 웃고 있을지도 모르니.', 'laugh'],
      ['더는 못 준다. 이제 너 혼자 해라.', '살아서 보자꾸나.', 'calm'], ['이제 너 혼자 해라. 나는 뒤에 앉으마.', '걱정 마라. 네 자리는 내가 맡아 두었다.', 'laugh'],
    ],
  },
  w1: {
    one: [
      ['한 번 이겼다고 어깨에 힘이 들어갔구나.', 'laugh'], ['그날은 운이었는지 솜씨였는지 보자.', 'calm'], ['초짜 티는 벗었다. 그래도 받아 둬라.', 'calm'], ['저놈들이 네 이름을 안다. 이거라도 쥐어라.', 'calm'],
      ['이긴 손이 더 떨리는 법이지. 받아라.', 'calm'], ['또 앉았느냐? 이긴 맛이 무섭지.', 'laugh'], ['이번엔 이 패를 제대로 쓰는지 보마.', 'calm'], ['반쯤은 믿는다. 나머지 반은 이 패다.', 'calm'],
    ],
    two: [
      ['패 쥐는 손이 달라졌구나. 자, 한 장 더.', 'laugh'], ['전보다 덜 허둥대는구나. 받아라.', 'calm'], ['이놈 쓰는 법은 이제 안 일러 준다.', 'calm'], ['저 구석 놈이 너를 피해 앉더라. 받아라.', 'laugh'],
      ['잘 친다고는 안 했다. 못 친다고도 안 했고.', 'calm'], ['한 장 더 주마. 이건 잔소리 값이다.', 'laugh'], ['어디서 배웠느냐? 나한테 배웠지. 받아라.', 'laugh'],
    ],
    last: [
      ['마지막이다. 이번엔 안 물어도 알겠지?', 'calm'], ['내 소매가 가벼워졌다. 네 손은 무거워졌고.', 'calm'], ['이놈이 너를 따르는구나. 섭섭하게.', 'laugh'], ['이걸로 끝이다. 나머지는 네 솜씨로 해라.', 'calm'],
      ['아끼던 놈을 또 내준다. 값은 하겠지.', 'calm'], ['마지막 패다. 언제 낼지는 네가 골라라.', 'calm'],
    ],
    leave: [
      ['여기부터는 혼자 해라. 할 줄 알지 않느냐.', '한 번 해 본 놈이 엄살은.', 'laugh'], ['내 손은 거둔다. 이제부터 네 판이다.', '지난번처럼만 해라. 지난번만큼은 말고.', 'calm'],
      ['혼자 쳐라. 나는 차나 한잔하마.', '식기 전에 끝내면 한 잔 주지.', 'laugh'], ['이제 혼자다. 저놈들도 그걸 기다렸다.', '너도 기다린 얼굴이구나.', 'calm'], ['더 봐주면 저놈들이 운다. 혼자 해라.', '울음소리는 나도 질렸다.', 'laugh'],
    ],
  },
  w2: {
    one: [
      ['또 이겼더구나. 우연이라고는 못 하겠다.', 'smile'], ['빌려주기가 민망하구나. 그래도 받아라.', 'laugh'], ['네가 오면 저놈들이 조용해진다. 받아라.', 'smile'], ['이제 내 패가 네 덕을 보겠구나.', 'laugh'],
      ['초짜라 부르기도 머쓱하다. 자, 받아라.', 'smile'], ['방석을 데워 두었다. 패도 한 장 두었고.', 'smile'], ['머지않아 빌려줄 일도 없겠구나.', 'smile'], ['네 손을 보면 옛날의 내가 생각난다.', 'laugh'],
    ],
    two: [
      ['말 안 해도 손을 내미는구나. 옜다.', 'laugh'], ['이 패도 네 손을 더 좋아하더라.', 'laugh'], ['훈수 둘 데가 줄었다. 심심하구나.', 'smile'], ['잘 치는구나. 이 말은 한 번만 한다.', 'smile'],
      ['저놈들이 묻더라. 누가 가르쳤느냐고.', 'laugh'], ['이만하면 내 앞에 앉혀도 되겠다.', 'smile'], ['주는 게 아니라 맡기는 거다. 받아라.', 'smile'],
    ],
    last: [
      ['마지막 패다. 이제 네가 더 잘 알지.', 'smile'], ['돌려줄 때 기름칠은 해 오너라.', 'laugh'], ['이놈하고도 곧 헤어지겠구나. 잘 써라.', 'smile'], ['없어도 이길 놈한테 주려니 아깝다.', 'laugh'],
      ['정들지 말랬더니 내가 들었구나. 받아라.', 'smile'], ['이걸 쥔 네 손이 제법 어울린다.', 'smile'],
    ],
    leave: [
      ['혼자 해라. 이제 이 말도 싱겁구나.', '뒤에서 구경이나 하마.', 'laugh'], ['내 손은 여기까지. 이제부터 네 판이다.', '걱정은 안 한다. 저놈들이 걱정이지.', 'laugh'],
      ['혼자 쳐도 되겠다. 진작 그랬어야 했나.', '늙으면 손을 늦게 놓는 법이다.', 'smile'], ['이제 혼자 해라. 나는 눈을 감고 있으마.', '패 놓는 소리만 들어도 안다.', 'smile'], ['물러나마. 이제부터는 네 판이다.', '오늘은 내가 배우겠구나.', 'smile'],
    ],
  },
  done: [['이제 초짜가 아니다. 빌려줄 패도 없다.', '섭섭해하지 마라. 섭섭한 건 나다.', 'laugh']],
};
/** 할머니가 돕는 제패 횟수의 결. 엔진이 돕는 횟수를 늘려도 마지막 결을 쓴다 */
const tier = () => `w${Math.min(2, Math.max(0, meta.stats.wins | 0))}`;
const known = () => (meta.stats.runs | 0) > 0; // 한 런이라도 끝낸 손님. 같은 장면을 짧게 본다
/** 요즘 한 말은 피해서 고른다. 런을 거듭해도 돌아가며 나오게 저장에 적어 둔다 */
function choose(key, w = tier()) {
  const all = LEND_LINES[w][key] || LEND_LINES[w], id = LEND_LINES[w][key] ? w + key : w, mem = (meta.lendSaid ||= {}), old = (Array.isArray(mem[id]) ? mem[id] : []).slice(-Math.floor(all.length / 2)), i = pick(all.map((x, k) => k).filter((k) => !old.includes(k))); mem[id] = [...old, i]; saveMeta(); return all[i];
}

let cut = null; // 지금 떠 있는 장면을 끝낸다
onGameChanged(() => cut?.());
/**
 * 장면 하나를 세운다. plan: [[ms, 할 일], …], total 이 되거나 누르면 끝난다. 끝나면 done 이 한 번 불린다.
 * 누름은 투명한 덮개(단추)가 받는다. 전투 화면은 단추 위의 누름을 손패로 치지 않으므로, 넘긴 그 손이 아래 패를 내지 않는다. 덮개는 손을 뗀 뒤에 걷는다
 */
function play(box, plan, total, done) {
  if (window.__HOLD__) { done?.(); return Promise.resolve(); }
  cut?.(); hushGranny(); const k = spd(), T = []; box.id = 'lend'; box.classList.toggle('still', !meta.settings.shake); box.classList.toggle('calm', !meta.settings.flash); box.style.setProperty('--spd', k);
  const cover = el('button', 'ld-cover'); cover.type = 'button'; cover.tabIndex = -1; cover.setAttribute('aria-label', '넘기기'); stage.append(box, cover);
  return new Promise((ok) => {
    let over = false, held = false; const lift = () => setTimeout(() => cover.remove(), 0);
    const key = (ev) => { if (ev.altKey || ev.ctrlKey || ev.metaKey || /^(F\d+|Shift|Control|Alt|Meta)$/.test(ev.key)) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) end(); };
    const end = () => {
      if (over) return; over = true; cut = null; T.forEach(clearTimeout); window.removeEventListener('keydown', key, true); if (!held) cover.remove();
      done?.(); box.id = ''; box.classList.add('lend-off'); setTimeout(() => box.remove(), 200 / k); ok();
    };
    cut = end; window.addEventListener('keydown', key, true); cover.addEventListener('mousedown', (ev) => ev.preventDefault());
    cover.addEventListener('pointerdown', (ev) => { held = true; try { cover.setPointerCapture(ev.pointerId); } catch (e) { /* 이미 뗀 손 */ } end(); setTimeout(lift, 900); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) cover.addEventListener(t, lift);
    for (const [ms, f] of plan) T.push(setTimeout(f, ms / k)); T.push(setTimeout(end, total / k));
  });
}
/** 몸까지 나온 자세: 패를 미는 손 · 돌아앉은 뒷모습 · 지긋이 보는 앉음새. 그림이 없으면 얼굴 그림(FACE)으로 돌아간다 */
const POSE = { push: 'assets/granny/push.png', away: 'assets/granny/away.png', nod: 'assets/granny/nod.png' }, have = {};
for (const k in POSE) { const im = new Image(); im.onload = () => { have[k] = 1; }; im.src = POSE[k]; }
const portrait = (face, pose) => (have[pose] ? `<i class="ld-gran ld-pose" style="background-image:url('${POSE[pose]}')"></i>` : `<i class="ld-gran" style="background-image:url('${FACE[face] || FACE.calm}')"></i>`);

/**
 * 1~3판을 시작할 때: 할머니가 패를 밀어 주고 그 패가 손으로 들어간다. 첫 런은 2초, 다음 런부터는 1초 안에 끝난다
 * (짧은 장면은 패와 효과만 보이고, 할머니의 말은 판을 막지 않는 전투 말풍선이 맡는다)
 * n 몇째 판인가(1부터) · id 보너스패 · uid 손에 들어온 그 패(손에 이미 그려져 있으면 닿을 때까지 감춘다) · of 도와주는 판의 수
 */
export async function lendCard({ n = 1, id, uid = null, of = LEND_PANS } = {}) {
  const b = BONUS_BY_ID[id]; if (!b) { lendBadge(n, of); return; }
  const quick = known(), [line, face] = n <= 1 && !quick && tier() === 'w0' ? choose('', 'new') : choose(n >= of ? 'last' : n > 1 ? 'two' : 'one');
  const noteText = tier() === 'w0'
    ? `초보자 대여패 (${n}/${of}판) · 처음이라 챙겨주는 패, 익숙해지면 제공 중단`
    : `초반 대여패 (${n}/${of}판) · 손에 익으면(3회 제패 후) 더 이상 제공 안 됨`;
  const what = `<span class="ld-pill">${noteText}</span><h3>${b.name}</h3><p class="ld-do">${b.text}</p>`;
  const box = el('div', quick ? 'ld-quick' : '', `<div class="ld-shade"></div><div class="ld-panel frame">${quick ? '' : portrait(face, 'push')}<div class="ld-text">${quick ? '' : `<p class="ld-line">“${line}”</p>`}${what}</div></div>`);
  const card = el('div', 'ld-card'); card.appendChild(bonusCard(id, { size: 104 })); box.appendChild(card);
  const own = uid == null ? null : $(`#hand .card[data-uid="${uid}"]`); if (own) own.style.visibility = 'hidden'; const show = () => { if (own) own.style.visibility = ''; lendBadge(n, of); };
  const go = () => { const to = lrect(own?.isConnected ? own : $('#hand')), at = lrect(card); card.style.setProperty('--tx', `${to.cx - at.cx}px`); card.style.setProperty('--ty', `${to.cy - at.cy}px`); card.classList.add('go'); audio.flip?.(); }, come = () => { card.classList.add('on'); audio.slap?.(0.45); }, land = () => { show(); audio.slap?.(0.3); };
  if (quick) { const end = play(box, [[0, () => audio.lend?.()], [40, come], [840, go], [1060, land]], 1120, show); if (!window.__HOLD__) sayText(line, face, 2800, 2); await end; return; }
  await play(box, [[0, () => (audio.lend ? audio.lend() : audio.whoosh?.())], [260, come], [2200, go], [2500, land]], 2650, show);
}

const away = (words, times, total, done, snd = 'lendLeave') => {
  const [first, second, face] = words, turn = have.nod && have.away, box = el('div', `ld-leave${turn ? ' ld-turn' : ''}`, `<div class="ld-shade"></div>${portrait(face, turn ? 'nod' : '')}${turn ? portrait(face, 'away') : ''}<div class="ld-panel frame"><p class="ld-line">“${first}”</p><p class="ld-line two">“${second}”</p></div>`);
  box.style.setProperty('--out', `${(total - times[0] - 100) / 1000}s`); return play(box, [[0, () => (audio[snd] ? audio[snd]() : audio.gong?.(1))], [times[0], () => box.classList.add('away')], [times[1], () => box.classList.add('second')]], total, done);
};
/** 4판을 시작할 때: 할머니가 자리에서 물러난다. 다음 런부터는 조금 짧다 */
export async function lendLeave() { const quick = known(); await away(choose('leave'), quick ? [900, 700] : [1500, 1800], quick ? 2800 : 4300, () => lendBadge(0)); }

/** 도움이 다 끝난 뒤 첫 런의 첫 판: "이제 초짜가 아니다". 평생 한 번만 나온다. need 는 도움이 끝나는 제패 횟수(엔진의 CFG.helpWins) */
export async function lendDone(need = 3) {
  if ((meta.stats.wins | 0) < need || meta.seen.lendDone || window.__HOLD__) return; meta.seen.lendDone = 1; saveMeta();
  await away(choose('', 'done'), [1500, 1300], 3400, () => lendBadge(0), 'graduate');
}

/** 판 위의 작은 표시. n: 지금 몇째 판인가(1~of). 그 밖의 수면 걷는다. 이어하기에서도 이것만 부르면 된다 */
export function lendBadge(n, of = LEND_PANS) {
  const old = $('#lend-badge'); if (!(n >= 1 && n <= of)) { if (old) { old.id = ''; old.classList.add('ld-gone'); setTimeout(() => old.remove(), 700 / spd()); } return; }
  const left = of - n, say = left ? `${left}판 남음` : '마지막 판'; let b = old; if (!b) { b = el('div'); b.id = 'lend-badge'; $('#scr-battle').appendChild(b); } if (b.dataset.n === `${n}/${of}`) return; b.dataset.n = `${n}/${of}`;
  b.setAttribute('aria-label', `초반 대여패 ${say} · 익숙해지면 제공 중단`); b.innerHTML = `<em>초반 대여패</em><div>${Array.from({ length: of }, (_, k) => `<i class="${k < n - 1 ? 'used' : k === n - 1 ? 'now' : ''}"></i>`).join('')}</div><b>${say}</b>`;
}
