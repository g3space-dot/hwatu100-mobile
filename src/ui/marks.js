// 창과 판의 상태를 #stage·#scr-battle·손패·먹은 패 칸의 class(m-…)로 옮겨 적는다. 모양은 CSS 가 그 class 로 고른다.
// 전투 화면과 그 위의 창에 거는 모양에는 CSS 의 :has() 를 쓰지 않는다: 글자 하나만 바뀌어도 백귀 아흔아홉 칸까지
// 육백 개가 넘는 요소의 모양을 다시 셈하고 다시 옮겨, 한 번에 30ms 쯤 화면이 멎었다.
import { $, $$, stage } from '../core.js?v=r307';

const battle = $('#scr-battle'), hand = $('#hand'), up = (n) => !!n && !n.hidden, is = (n, c) => !!n && n.classList.contains(c);
const set = (n, c, on) => { if (n.classList.contains(c) !== on) n.classList.toggle(c, on); };
/** 이 요소의 class·hidden 이 바뀌면 그림을 그리기 전에 다시 적는다. 처음에 한 번 적는다 */
function on(q, f, opt = { attributes: true, attributeFilter: ['class', 'hidden'] }) { const n = typeof q === 'string' ? $(q) : q; if (!n) throw new Error(`표시할 자리가 없다: ${q}`); const go = () => f(n); new MutationObserver(go).observe(n, opt); go(); }

on(stage, (n) => { set($('#stage-wrap'), 'm-shake', is(n, 'shake') || is(n, 'shake-hard')); for (const x of $$('#night, #gut')) set(x, 'm-still', is(n, 'storming')); /* '#stage.storming … *' 로 고르면 화면의 모든 요소를 다시 셈한다 */ }, { attributes: true, attributeFilter: ['class'] });
const over = () => set(stage, 'm-over', !battle.hidden && [...battle.children].some((x) => is(x, 'overlay') && !x.hidden));
on(battle, (n) => { set(stage, 'm-battle', !n.hidden); over(); }, { attributes: true, attributeFilter: ['hidden'] });
for (const x of battle.children) if (is(x, 'overlay')) on(x, over, { attributes: true, attributeFilter: ['hidden'] });
on('#tut', (n) => set(stage, 'm-tut', up(n)));
on('#ov-gostop', (n) => set(stage, 'm-ask', up(n)));
on('#gostop-risk', (n) => set(stage, 'm-risk', is(n, 'open')));
on('#banner', (n) => { set(stage, 'm-ban', up(n) && !is(n, 'small')); set(stage, 'm-storm', up(n) && is(n, 'storm')); set(battle, 'm-rev', up(n) && is(n, 'rev')); });
on('#scr-shop', (n) => { set(stage, 'm-shop', !n.hidden); set(stage, 'm-skeys', is(n, 'keys')); });
on('#deed-pop', (n) => set(stage, 'm-deed', up(n) && is(n, 'at-title')));
on('#bonus-pile', (n) => set(battle, 'm-nopile', n.hidden));
on('#hint-tip', (n) => set(battle, 'm-tip', up(n)));
on(hand, (n) => set(battle, 'm-lock', is(n, 'locked')), { attributes: true, attributeFilter: ['class'] });
on(hand, (n) => { set(n, 'm-lit', !!$('.lit', n)); set(n, 'm-foc', !!$('.card.lit, .card.focus', n)); }, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
for (const [q, c] of [['#cap-pi', '.pi-pts'], ['#cap-yeol', '.guk-note']]) on(q, (n) => set(n, 'm-note', up($(c, n))), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });

// 그때그때 #stage 에 붙었다 사라지는 것
const born = { attributes: true, attributeFilter: ['class', 'hidden', 'data-heat', 'id'] }, eye = new MutationObserver(loose); const seen = new WeakSet(), LOOSE = /^(link-num|link-end|link-hush|gut-come|practice-back|tali-tip)$/;
function loose() {
  let num = false, end = false, hush = false, come = false, hot = false, prac = false, act = false;
  for (const n of stage.children) {
    const id = n.id, off = is(n, 'link-off'); if (!off && !LOOSE.test(id)) continue; if (!seen.has(n)) { seen.add(n); eye.observe(n, born); }
    if ((off || id === 'link-num') && !is(n, 'one')) num = true; if (id === 'link-num' && +n.dataset.heat >= 2) hot = true; if (id === 'link-end') end = true; if (id === 'link-hush' || id === 'gut-come') hush = true; if (id === 'gut-come' && !is(n, 'go')) come = true; if (id === 'practice-back') prac = true; if (id === 'tali-tip' && !n.hidden && is(n, 'has-act')) act = true;
  }
  set(stage, 'm-num', num); set(stage, 'm-heat', hot); set(stage, 'm-end', end); set(stage, 'm-hush', hush); set(stage, 'm-come', come); set(stage, 'm-prac', prac); set(stage, 'm-act', act);
}
new MutationObserver(loose).observe(stage, { childList: true }); loose();
