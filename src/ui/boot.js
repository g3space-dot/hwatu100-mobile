// 첫 화면: 닫힌 창호지 문. 그림을 싣는 동안 촛불이 하나씩 켜지고, 두드리면 문이 열리며 타이틀이 나온다.
// 브라우저는 손이 닿기 전에는 소리를 내주지 않는다. 그래서 이 문이 소리를 깨우는 일도 맡는다.
import { $, el, meta, audio, vfx, params, isMobile, haptic, isReducedMotion } from '../core.js?v=r345';

const root = $('#door');
/** 검사 도구로 열면 문을 건너뛴다. 주소에 door=1 을 붙이면 검사할 때도 문부터 본다 */
const skip = !root || (!params.has('door') && ['qa', 'mute', 'silent', 'replay'].some((k) => params.has(k)));
const CANDLES = 9, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const s = meta.stats, first = !s.runs && !meta.save && !meta.tutorialDone;
const VOICE = first ? ['게 누구냐. 들어올 테면 두드려라.']
  : meta.save ? ['두고 간 판이 아직 식지 않았다. 두드려라.', '네 패에는 아무도 손대지 않았다. 두드려라.']
    : ['또 왔느냐. 두드리면 열어 주마.', '발소리만 듣고도 알겠다. 두드려라.', '백귀들이 벌써 자리를 잡았다. 두드려라.', '오늘 밤은 패가 붉구나. 두드려라.'];

let lit = 0, state = 'load', enter = null;
if (skip) root?.remove();
else { for (let i = 0; i < CANDLES; i++) $('#door-candles').appendChild(el('i')); root.classList.toggle('calm', !!(vfx.calm || isReducedMotion())); }

/** 문이 닫혀 있는 동안 뒤 화면이 자판을 받지 못하게 막고, 아무 키나 두드림으로 친다 */
function onKey(ev) {
  if (window.__hwatuBootFatalState || window.__hwatuBootRecoverShown || ev.target?.closest?.('#boot-fallback, #btn-door-reload')) return;
  if (/^F\d+$/.test(ev.key) || ev.ctrlKey || ev.metaKey || ev.altKey) return;
  ev.stopImmediatePropagation(); if (ev.key !== 'Tab') ev.preventDefault();
  if (ev.type === 'keydown' && !ev.repeat && !['Shift', 'Escape', 'Tab', 'CapsLock', 'HangulMode', 'HanjaMode'].includes(ev.key)) knock();
}
async function knock() {
  if (state !== 'wait' || window.__hwatuBootFatalState || window.__hwatuBootRecoverShown) return; state = 'open';
  try {
    audio.unlock(); audio.knock?.(); if (!isReducedMotion()) haptic([22, 55, 22, 55, 28], 1); root.classList.remove('wait'); root.classList.add('knock');
    await wait(root.classList.contains('calm') ? 120 : 420); enter?.();
    if (window.__hwatuBootFatalState) return;
    await wait(140);
    if (window.__hwatuBootFatalState) return;
    audio.door?.(); root.classList.add('open'); await wait(1300);
  } finally {
    for (const t of ['keydown', 'keyup', 'keypress']) window.removeEventListener(t, onKey, true);
    root.remove();
    if (window.__hwatuBootFatalState) window.__hwatuBootRecover?.();
  }
}
if (!skip) { for (const t of ['keydown', 'keyup', 'keypress']) window.addEventListener(t, onKey, true); root.addEventListener('pointerdown', knock); }

export const door = {
  /** 문이 아직 닫혀 있거나 열리는 중인가 */
  get shut() { return !skip && root.isConnected; },
  /** 그림을 실은 만큼 촛불을 켠다 (0~1) */
  tick(k) { if (skip) return; const row = $('#door-candles').children; while (lit < Math.floor(k * CANDLES) && lit < CANDLES) row[lit++].classList.add('on'); },
  /** 다 실었다. 두드리면 fn 으로 다음 화면을 연다 */
  ready(fn) {
    if (skip) { fn(); return; } enter = fn; this.tick(1); state = 'wait';
    $('#door-say').textContent = VOICE[Math.floor(Math.random() * VOICE.length)]; $('#door-key').textContent = isMobile ? '화면을 눌러 문을 두드려라' : '아무 키나 누르거나 화면을 눌러라'; root.classList.remove('load'); root.classList.add('wait');
  },
  /** 게임패드처럼 자판이 아닌 손길 */
  knock,
};


// 문을 열자마자 들어오는 경우도 패를 모두 받은 뒤 한 번만 판을 만든다.
// 돌아가면 아직 도전·공덕·기존 저장을 건드리지 않은 상태다.
let tableDone=false, loading=null, fraction=0;
export const tableArt={
  get ready(){return tableDone;},
  watch(promise){
    const fin = () => {
      tableDone=true;
      if(loading)loading.done(loading.node.open);
    };
    Promise.resolve(promise).then(fin, fin);
  },
  tick(value){
    fraction=value;
    if(loading)loading.paint();
  },
  wait(){
    if(tableDone)return Promise.resolve(true);
    if(loading)return Promise.resolve(false);
    const node=el('dialog','dlg frame table-deal',
      '<h2 autofocus tabindex="-1">화투패와 부적을 준비하고 있다</h2><progress max="1"></progress><p role="status">준비되면 바로 시작한다</p><button type="button" class="btn btn-dark">돌아가기</button>');
    node.setAttribute('aria-label','판 준비');
    $('#dialogs').appendChild(node);
    return new Promise(resolve=>{
      const paint=()=>{$('progress',node).value=fraction;};
      const deadline=setTimeout(()=>{ tableDone=true; done(node.open); }, 15000);
      const done=ok=>{
        if(loading?.node!==node)return;
        clearTimeout(deadline);
        loading=null;
        if(node.open)node.close();
        node.remove();
        resolve(ok);
      };
      loading={node,paint,done};
      $('button',node).onclick=()=>done(false);
      node.oncancel=()=>done(false);
      node.onclose=()=>done(false);
      node.onkeydown=e=>{if(e.repeat)e.preventDefault();};
      paint();node.showModal();
    });
  }
};
