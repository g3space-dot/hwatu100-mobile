// 연습판 물러 주기 — 첫 런의 맨 첫 판에서 고를 부르다 졌을 때 한 번만. 왜 졌는지 짚고, 돈을 돌려주고, 진짜 1라운드로 보낸다
import { $, el, stage, game, onGameChanged, audio, haptic, vfx, sleep as nap, spd, lrect, QA, params, isMobile } from '../core.js?v=r335';
import { gEls, ghostAt as ghostPt } from './view.js?v=r335';
import { roll } from './overlays.js?v=r335';
import { FACE, josa } from '../granny.js?v=r335';
import { CFG } from '../engine.js?v=r335';

let activePracticeAbort = null;
onGameChanged(() => { activePracticeAbort?.(); });

/** 왜 졌는가 한 줄. 누가 무엇으로 먼저 났는지는 진 판에 남은 것에서 읽는다 */
function whyLost(e) {
  if (e.why === 'gobak') return '고를 부르고 <b>점수를 더 못 올렸다</b>. 이게 고박이다';
  if (e.why === 'nagari' || e.by == null) return `패가 다 떨어지도록 아무도 <b>${CFG.stopScore}점</b>을 못 모았다`;
  const g = game.ghosts[e.by] || {}, r = (game.pan && game.pan.result) || {}, l = (g.sets || []).slice().sort((a, b) => (b.pts || 0) - (a.pts || 0))[0], /* 가장 큰 족보 */ n = r.score || g.score;
  return `${e.go > 0 ? "네가 고를 부른 사이 " : ""}<b>${josa(g.name, '이')}</b> ${l && l.name ? `<b>${josa(l.name, '을')}</b> 맞춰 ` : ''}${n ? `<b>${n}점</b>으로 ` : ''}먼저 났다${e.why === 'dokbak' ? '. 이게 독박이다' : ''}`;
}
/** from: 잃은 뒤 화면에 적힌 냥. 엔진은 이미 돈을 돌려놓았다 */
export async function practiceBack(e, from) {
  const g0 = game;
  $('#practice-back')?.remove();
  const box = el('div', '', `<div class="tut-dark"></div><div class="pb-box frame"><img class="say-face" src="${FACE.angry}" alt=""><div class="pb-text"><p>${whyLost(e)}</p><p class="pb-back">이번은 <b>연습</b>이니 물러 주마. <b class="bad">다음부터는 진짜다</b></p><div class="pb-row"><span class="pb-ny" hidden>돌려받은 냥 <b>0</b></span><button type="button" class="btn btn-gold">진짜 판 시작${isMobile ? '' : '<kbd>엔터</kbd>'}</button></div></div></div>`); box.id = 'practice-back'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', '연습판 물러 주기');
  const holes = [e.by != null && gEls[e.by], $('#hud-nyang')].filter((n) => n && n.offsetWidth).map((n) => lrect(n));
  $('.tut-dark', box).style.clipPath = `path(evenodd, "M0 0H1280V720H0Z ${holes.map((r) => `M${r.x - 6} ${r.y - 6}h${r.w + 12}v${r.h + 12}h${-r.w - 12}Z`).join(' ')}")`;
  stage.appendChild(box); audio.reveal?.(); const b = $('.btn', box), back = $('.pb-back', box); await nap(1500);
  if (game !== g0 || !box.isConnected) { box.remove(); return; }
  $('.say-face', box).src = FACE.laugh; back.classList.add('on'); audio.gong(0);
  const hud = $('#hud-nyang'), d = game.nyang - from, src = e.by != null ? ghostPt(e.by) : { x: 640, y: 380 };
  if (d > 0) {
    const own = $('.pb-ny', box), num = $('b', own); own.hidden = false; const h = lrect(num), to = { x: h.cx, y: h.cy };
    for (let k = 0; k < 22; k++) vfx.stream('coin', src, to, { delay: k * 26, dur: 520, size: 21, clear: false });
    audio.coin(); await nap(420); if (game !== g0 || !box.isConnected) { box.remove(); return; }
    roll(hud, from, game.nyang, 800); roll(num, 0, d, 800, '냥'); vfx.ring?.(to.x, to.y, 150, 'gold'); await nap(900);
    if (game !== g0 || !box.isConnected) { box.remove(); return; }
    num.classList.add('done');
  }
  b.classList.add('on');
  b.focus?.();
  await new Promise((ok) => {
    let done = false;
    const key = (ev) => { if (!['Enter', 'NumpadEnter', 'Space', 'Escape'].includes(ev.code)) return; ev.preventDefault(); ev.stopImmediatePropagation(); if (!ev.repeat) end(true); };
    const end = (sfx = true) => { if (done) return; done = true; if (activePracticeAbort === abortFn) activePracticeAbort = null; window.removeEventListener('keydown', key, true); if (sfx) { audio.ui(); haptic(10); } ok(); };
    const abortFn = () => end(false);
    activePracticeAbort = abortFn;
    window.addEventListener('keydown', key, true); b.addEventListener('click', () => end(true), { once: true }); if (QA && !params.has('tut')) setTimeout(() => end(false), 700 / spd());
  });
  box.remove();
}
