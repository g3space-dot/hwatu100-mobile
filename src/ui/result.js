import { groupTitle } from '../data/relics.js?v=r351';
import { trialNumber } from '../trials.js?v=r351';
import { missedStop, actualPaid, stopReminder, entryLines } from '../stopReview.js?v=r351';
// 정산 화면 — 결과가 하나씩 터지고, 시주함이 차고, 다음에 풀 부적이 "한 판만 더"를 부른다
import { openJournal } from './journal.js?v=r351';
import { $, $$, el, fmt, mount, art, whenReady, meta, saveMeta, vfx, audio, game, show, spd, toast, lrect, flash, shake, stage, haptic, QA, isMobile, isReducedMotion } from '../core.js?v=r351';
import { ghostImg } from '../battle/view.js?v=r351';
import { playDawn } from '../dawn.js?v=r351';
import { portraitPath, BOSSES } from '../data/ghosts.js?v=r351';
import { FACE } from '../granny.js?v=r351';
import { talismanCard, showTalismanTip, hideTalismanTip } from './talisman.js?v=r351';
import { openCredits } from './credits.js?v=r351';
import { openTitle, startRun, startChallenge, startTaboo, enter, moveFocus, copyText } from './title.js?v=r351';
import { guardians, guardianOf, isOpen, guardianPic, dealHtml, picking } from './guardian.js?v=r351';
import { openPerma, canAffordPerma, openPermaAsync } from './meta.js?v=r351';
import { openBonus, bonusBtn, bonusFirst } from './bonus.js?v=r351';
import { bonusOpen, onSale, freshShelf } from './bonusbook.js?v=r351';
import { attachGachaVfx } from './gachaFx.js?v=r351';
import { blankCard } from './bonuscard.js?v=r351';
import { BLANK } from '../data/stories.js?v=r351';
import { dailySeed, CFG, PLANS, gwangPoints } from '../engine.js?v=r351';
import { H } from '../battle/events.js?v=r351';
import { TALISMANS, TALISMAN_BY_ID as TB } from '../data/relics.js?v=r351';
import { SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { DEED_BY_ID } from '../data/deeds.js?v=r351';
import { cardDef } from '../data/cards.js?v=r351';
import { newDeeds } from './deeds.js?v=r351';
import { isFixed, fixedWhy } from './fixed.js?v=r351';
import { setLines } from './links.js?v=r351';
import { buildPanRecap, buildNextAction } from '../grannyDual.js?v=r351';
import { RULE_VER, safePosInt, shamanTitle, buildScrollRecord, insertScrollAlbum, OVERKILL_TIERS } from '../overkill.js?v=r351';
import { openScrollCard } from './scrollCard.js?v=r351';
import { awardRunSeals, SEAL_DEFS, sealsOf, sealSummary } from '../seals.js?v=r351';
import { TABOOS, tabooClearedCount, isTabooOpen } from '../data/taboo.js?v=r351';

const TALISMAN_BY_ID = { ...SINMUL_BY_ID, ...TB }; // 신물도 부적 줄에 선다

import { collected, collectionCount, winPool, unopened, DRAW_COST } from '../shrine.js?v=r351';
import { openShrine, openShrineAsync } from './shrine.js?v=r351';
mount('#scr-result', `
<div id="result-grid" aria-hidden="true"></div>
<div id="result-crest"></div><div id="result-ribbon"></div>
<div id="result-ink"></div>
<div id="result-flag"><i class="fl-gold"></i><i class="fl-red"></i><span id="result-sub"></span></div>
<h1 id="result-title"></h1>
<div id="result-stamp"></div>
<div id="result-blank" hidden><div class="bl-card"></div><p></p></div>
<div id="result-stats" class="rscroll"><h3>최종 결과</h3><ul id="result-stat-list"></ul></div>
<div id="result-top" class="rscroll"><h3 id="result-top-head">생존 순위 (상위 5)</h3><ol id="result-top-list"></ol></div>
<div id="result-cause" class="frame" hidden><p class="rc-main"></p><div class="rc-choice"></div><p class="rc-more"></p><div class="rc-tip"><img alt=""><span></span><div class="rc-won"></div></div></div>
<div id="result-deeds" class="frame" hidden></div>
<div id="result-hot" class="frame" hidden></div>
<div id="result-record" hidden></div>
<div id="result-build"><div id="result-mvp"></div><div id="result-syn" hidden></div><div id="result-talis"></div></div>
<div id="result-shrine" class="frame">
  <div class="rs-box"><i class="ic ic-pouch"></i><div><em>시주함</em><b id="rs-vault">0냥</b></div><span id="rs-gain"></span></div>
  <button type="button" class="btn btn-iron" id="rs-card" hidden></button>
  <div class="rs-goal"><div id="rs-text"></div><div id="rs-why" hidden></div><div class="rs-bar"><i id="rs-fill"></i></div></div>
  <button class="btn btn-gold" id="btn-unlock">부적 뽑기</button>
  <button class="btn btn-iron" id="btn-wish">편성 · 빈도</button>
  <button type="button" class="btn btn-gold" id="btn-scroll-card">빌드 족자</button>
</div>
<nav id="result-menu">
  <button class="btn btn-gold big" id="btn-quick-again" hidden>바로 한 판 더<small>같은 몸주신 · 즉시 시작</small></button>
  <button class="btn btn-red big" id="btn-again">다시 100인전 도전</button>
  <button class="btn btn-gold big" id="btn-result-bonus" hidden></button>
  <button class="btn btn-red big" id="btn-result-perma">굿당 영구 강화<small>공덕으로 산다</small></button>
  <button class="btn btn-red big" id="btn-same-seed" hidden>같은 시드로 다시<small>공덕은 쌓이지 않는다</small></button>
  <button class="btn btn-red big" id="btn-to-title">타이틀로</button>
</nav>
<button class="btn btn-iron" id="btn-copy">결과 복사 <kbd>C</kbd></button>
<button type="button" class="btn btn-iron" id="btn-jr-end">승부첩</button>
`);

// 깃발 아랫단: 금빛 술이 톱니처럼 늘어진다
{
  const W = 236, side = 66, tip = 86, half = W / 2; const y = (x) => side + (tip - side) * (1 - Math.abs(x - half) / half);
  const teeth = []; for (let x = W, k = 0; x >= 0; x -= 4, k++) teeth.push(`${x}px ${(y(x) - (k % 2 ? 6 : 0)).toFixed(1)}px`);
  $('.fl-gold').style.clipPath = `polygon(0 0,${W}px 0,${teeth.join(',')})`;
  $('.fl-red').style.clipPath = `polygon(4px 0,${W - 4}px 0,${W - 4}px ${side - 13}px,${half}px ${tip - 14}px,4px ${side - 13}px)`;
}

// ───────────────────────── 진행 순서 ─────────────────────────
let seq = 0, fast = true, wake = [];
const wait = (ms) => (fast ? Promise.resolve() : new Promise((r) => { const t = setTimeout(r, ms / spd()); wake.push(() => { clearTimeout(t); r(); }); }));
export function skipResult() { if (fast) return false; fast = true; for (const f of wake.splice(0)) f(); return true; }
/** 숫자를 굴린다. 도중에 누르면 바로 끝값이 된다 */
function roll(to, ms, draw, from = 0, sound = true) {
  return new Promise((done) => {
    if (fast || meta.settings.lowSpec) { draw(to); done(); return; }
    let fin = false; const end = () => { if (fin) return; fin = true; draw(to); done(); };
    wake.push(end); const t0 = performance.now(), d = ms / spd(); let k = 0, last = 0;
    const step = (now) => { if (fin) return; const p = Math.max(0, Math.min(1, (now - t0) / d)); /* 화면 시각이 시작 시각보다 앞설 때가 있다. 그대로 셈하면 음수가 한 번 비친다 */ draw(from + (to - from) * (1 - Math.pow(1 - p, 3))); if (sound && now - last > 42) { last = now; audio.countUp?.(k++); } if (p < 1) requestAnimationFrame(step); else end(); };
    requestAnimationFrame(step); setTimeout(end, d + 400);
  });
}
/** 왕관·황룡 윤곽(result.css 의 clip-path) 안인지 묻는 함수를 만든다 */
function crestPath() {
  const p = new Path2D(), v = [...getComputedStyle($('#result-crest')).clipPath.matchAll(/(-?[\d.]+)px (-?[\d.]+)px/g)]; v.forEach((m, i) => p[i ? 'lineTo' : 'moveTo'](+m[1], +m[2])); p.closePath();
  const c = el('canvas').getContext('2d'); return (x, y) => c.isPointInPath(p, x, y);
}
const face = (x) => art(ghostImg(x), portraitPath(x.i));
const pop = (n) => { n.classList.add('on'); };
const josa = (w, a, b) => { const c = (w || '').charCodeAt((w || '').length - 1) - 0xac00; return w + (c >= 0 && c < 11172 && c % 28 ? a : b); };

/** 글자를 리본의 휜 정도에 맞춰 하나씩 놓는다 */
function arcText(node, text, { cx, y, r }) {
  node.innerHTML = ''; const ch = [...text].map((c) => { const s = el('span', c === ' ' ? 'sp' : '', c === ' ' ? '' : c); node.appendChild(s); return s; });
  const w = ch.map((s) => s.offsetWidth); let x = -w.reduce((a, b) => a + b, 0) / 2;
  ch.forEach((s, i) => { const a = r ? (x + w[i] / 2) / r : 0; const px = r ? cx + r * Math.sin(a) : cx + x + w[i] / 2; s.style.left = px - w[i] / 2 + 'px'; s.style.top = y + (r ? r * (1 - Math.cos(a)) : 0) + 'px'; s.style.rotate = a + 'rad'; s.style.setProperty('--d', i); x += w[i]; });
}

export const lockedList = () => unopened(meta);
export const unlockedCount = () => collectionCount(meta);
const drawVault = v => {
  const label = $('#rs-vault');
  label.textContent = fmt(Math.round(v)) + '냥';
  label.title = Math.round(v).toLocaleString('ko-KR') + '냥';
};
const wonThisRun = () => [...new Set(game?.winsFromPlay || [])].filter(id => TB[id] && !TB[id].unlock && collected(meta,TB[id]));
function renderShrine(v = meta.vault) {
  drawVault(v);
  const n = lockedList().length;
  const earned = wonThisRun();
  const cards = $('#rs-card');
  cards.hidden = !earned.length;
  cards.replaceChildren();
  if (earned.length) {
    const latest = TB[earned.at(-1)];
    cards.innerHTML = '<img src="' + latest.img + '" alt=""><span>이번 도전 +' + earned.length + '종<br><small>소장 부적 보기 ▶</small></span>';
    cards.title = '마지막으로 소장한 부적 · ' + latest.name;
  }
  const left = winPool(meta).length;
  $('#rs-text').textContent = `승리 ${73-left}/73 · 뽑기 ${27-n}/27`;
  $('.rs-bar').hidden = true;
  $('#rs-why').hidden = false;
  const why = $('#rs-why');
  why.textContent = n ? (v >= DRAW_COST ? '중복 없이 1종 뽑기 · 1,000만 냥' :
    '1종 뽑기까지 ' + (DRAW_COST-v).toLocaleString('ko-KR') + '냥 부족')
    : left ? '판마다 이기면 부적 1종 소장' : '부적 100종을 모두 모았다';
  $('#btn-unlock').hidden = !n;
  $('#result-shrine').classList.toggle('ready', !!n && v >= DRAW_COST);
}
$('#dlg-shrine').addEventListener('collectionchange', () => {
  if (!$('#scr-result').hidden) renderShrine();
});
for (const id of ['btn-unlock', 'btn-wish', 'rs-card']) {
  $('#' + id).addEventListener('click', () => {
    if (window.__REPLAYING__) { toast('리플레이 중에는 하단 종료 단추로 나가 주세요', 2000); return; }
    skipResult(); hideTalismanTip();
    openShrine({ manage: id !== 'btn-unlock', earned:wonThisRun(), showEarned:id==='rs-card', refresh: () => renderShrine() });
  });
}

let _lastScrollRec = null;
$('#btn-scroll-card').addEventListener('click', () => {
  if (window.__REPLAYING__) { toast('리플레이 중에는 하단 종료 단추로 나가 주세요', 2000); return; }
  audio.ui(); autoPopCancelled = true; skipResult(); hideTalismanTip();
  openScrollCard(_lastScrollRec, { tab: 'card' });
});
// ───────────────────────── 진 이유와 한마디 ─────────────────────────
/** 이 런에서 백귀에게 가장 크게 뜯긴 일 (엔진의 stats.losses). 무한은 이번 회차 것만 본다 */
const worstLoss = (s) => (s.stats.losses || []).filter((x) => (x.loop | 0) === (s.loop | 0) && x.lost > 0).sort((a, b) => b.lost - a.lost)[0] || null;
/** 지난 판의 기록은 실제 지출과 그때 보였던 수금만 인용한다. */
function lossTip(w) {
  const at = w.round >= CFG.finalRound ? '결승' : game.hunt ? (w.round === 4 ? '중간 보스전' : w.round === 5 ? '염라를 기다리던 판' : '중간 보스가 오기 전') : w.round+'라운드';
  const lost = w.lost.toLocaleString('ko-KR');
  if (w.type === 'gobak') return at+'에서 고박이 났어. 그 전에 스톱하면 '+lost+'냥을 받을 수 있었어.';
  if (w.dokbak) return at+'에서 '+w.go+'고 뒤 독박으로 '+lost+'냥을 냈어. 고를 부르기 전에 자릿세를 확인하렴.';
  if (w.pibak) return at+'에서 피박으로 '+lost+'냥을 냈어. 피가 부족하면 두 배를 물게 돼.';
  return `${at}에서 ${w.name}에게 ${lost}냥을 뜯긴 것이 컸다. ${WARN}`;
}
/** 마지막 판이 고·스톱을 물을 만큼 점수를 올리고도 백귀가 한발 빨랐던 판인가 */
function outpaced() { try { const p = game.pan, sc = game.score(); return p.result.type === 'ghostStop' && (sc.own ?? sc.jokbo) >= (game.askNeed ? game.askNeed() : Math.max(CFG.stopScore, (p.lastGoScore || 0) + 1)); } catch { return false; } }
/** 앞선 놈을 막는 길 */
const WARN = '붉은 예고가 뜨면 작게라도 먼저 스톱하거라.';
/** 난 놈이 화면이 따라가던 앞선 백귀였는가. 산 백귀는 누구나 나므로, 밖에서 난 놈을 두고 족보를 깨라고 하지 않는다 */
const tracked = () => { const p = game.pan || {}; return (p.rivals || []).includes((p.result || {}).ghost); };
const holdTip = () => (tracked() ? '앞선 놈이 노리는 패를 먼저 먹어 족보를 깨라.' : WARN);
const raceTip = () => (!tracked() ? `산 백귀는 누구나 ${CFG.ghostStopScore}점이면 난다. 쪽과 폭탄으로 피를 뜯어 네가 먼저 ${CFG.stopScore}점을 채워라.` : !(game.pan || {}).broke ? '앞선 놈이 노리는 패를 네가 먼저 먹으면 족보가 깨져 한동안 쉰다.' : '족보도 깼으나 한발 늦었다. 굿당에서 점수를 키울 부적부터 챙기거라.');
const PACED = '점수는 올렸으나 백귀가 한발 먼저 스톱했다.';
function rentChoice(pan, rn, had, need) {
  const q=missedStop(pan);
  if(!q)return null;
  const r=pan.result,b=q.entry,ny=n=>n.toLocaleString('ko-KR')+'냥';
  const why=r.type==='nagari'?'고박':r.charge?'백귀가 대신 냄':r.dokbak?'독박':r.pibak?'피박':'백귀 스톱';
  const got=r.type==='nagari'?'수금 0냥':'지출 '+ny(actualPaid(r));
  const alternative=b?entryLines(b):['이전 저장','입장 기록 없음'];
  return {
    main:rn+' 자릿세 <b>'+ny(need-had)+' 부족</b>',
    comparison:{
      played:[q.go+'고 뒤 '+why,got,'자릿세 '+ny(need),'보유 '+ny(had)],
      passed:['직전 스톱 후 바로 출발'+(b?.lottery?' (귀신 복권 제외)':''),'수금 +'+ny(q.sum),...alternative],
      enters:b?.after!=null
    }
  };
}
function renderChoice(cause, comparison) {
  const root=$('.rc-choice',cause);
  root.replaceChildren();
  root.classList.toggle('enters',comparison.enters);
  for(const lines of [comparison.played,comparison.passed]){
    const column=el('div');
    for(const line of lines){
      const row=el('span');
      row.textContent=line;
      column.append(row);
    }
    root.append(column);
  }
  const fields=$$('.rc-choice span',cause);
  const ratios=fields.map(n=>n.clientWidth/Math.max(1,n.scrollWidth));
  fields.forEach((n,i)=>{if(ratios[i]<1)n.style.fontSize=(ratios[i]*.99)+'em';});
}
/** 그 백귀가 먹은 패 가운데 가장 큰 족보를 이룬 석 장 */
function linePics(r, l) {
  if (!l || !r.cards) return []; const P = PLANS[l.kind], type = { gwang: 'gwang', yeol: 'yeol', tti: 'tti' }[l.kind];
  return [...new Set(r.cards.filter((id) => (type ? cardDef(id).type === type : P && P.ids.includes(id))))].slice(0, 3);
}
/** 내가 한 장만 먼저 먹었으면 못 났을 족보. 그 한 장을 빼면 날 점수에 못 미칠 때만 그렇게 말한다 */
function breakable(r, lines) {
  const sum = lines.reduce((a, l) => a + l.pts, 0), need = Math.max(CFG.ghostStopScore, game.ghosts?.[r.ghost] ? game.ghostNeed(game.ghosts[r.ghost]) : 0);
  const gw = (r.cards || []).map(cardDef).filter((c) => c.type === 'gwang'), rain = gw.filter((c) => c.month === 12).length;
  const drop = (l) => (['godori', 'hong', 'cheong', 'cho'].includes(l.kind) ? (l.pts === PLANS[l.kind].pts ? l.pts : 0) : l.kind === 'gwang' ? (gw.length > rain ? l.pts - gwangPoints(gw.length - 1, rain) : 0) : l.kind === 'tti' || l.kind === 'yeol' ? 1 : 0); // 그 갈래의 한 장이 없었다면 줄었을 점수
  return lines.find((l) => sum - drop(l) < need) || null;
}
const keyTip = (l) => `${{ gwang: '광', yeol: '열끗', tti: '띠', godori: '고도리 새' }[l.kind] || `${l.name} 띠`} 한 장만 네가 먼저 먹었으면 저놈은 못 났다.`;
function lossStory(s) {
  const c = s.cause || {}, r = (game.pan && game.pan.result) || {}, rn = game.round >= CFG.finalRound ? '결승' : game.hunt ? `${Math.max(1, game.handNo + (c.type === 'rent' ? 1 : 0))}번째 판` : `${game.round}라운드`;
  if (c.type === 'rent' || (!c.type && /자릿세/.test(s.reason))) {
    const need = c.need ?? game.rentFor(game.round), had = c.had ?? game.nyang;
    const entry=game.shop?.entry;
    const exact=n=>n.toLocaleString('ko-KR')+'냥';
    if(entry?.round===game.round && Number.isFinite(entry.left) && entry.left>=0) {
      const used=Math.max(0,(s.stats.spent||0)-entry.spent);
      const extra=entry.piggy>0 && !game._piggy()?'복돼지 '+exact(entry.piggy)+'을 놓쳤다. ':used>0?'이번 굿당에서 '+exact(used)+'을 썼다. ':'';
      return {
        main:`${rn} 자릿세까지 <b>${exact(need-had)}</b> 부족했다`,
        more:'남은 돈 '+exact(had)+' · 자릿세 '+exact(need),
        tip:extra+(entry.left?'그냥 나왔다면 '+exact(entry.left)+'이 남았다.':'그냥 나왔다면 자릿세가 딱 맞았다.'),
        face:'calm'
      };
    }
    const review=rentChoice(game.pan,rn,had,need);
    if(review)return review;
    return { main: `${rn} 자릿세까지 <b>${fmt(need - had)}냥</b> 모자랐다`, more: `자릿세 ${fmt(need)}냥 가운데 ${fmt(had)}냥, ${Math.floor(Math.max(0, had) / need * 100)}%까지 채웠다`, ...rentTip(s, need - had) };
  }
  if (c.type==='dawn' && game.finalGoal) {
    const goal=game.finalGoal;
    const tip = (game.talismans?.length || 0) < 3
      ? '초반 3판에 같은 갈래 부적 3장(삼합 무료 주사 ×1.5)을 모아 배수를 키우면 10판 안에 넉넉히 넘긴다.'
      : '부적 조합과 3고 신내림 피버로 후반 한 판 수금을 크게 터뜨려 보거라.';
    return {
      main:'10판 누적 목표까지 <b>'+trialNumber(goal.left)+'냥</b> 남았다',
      more:'10판 누적 수금 '+trialNumber(goal.cash)+'냥 · 목표 '+trialNumber(goal.target)+'냥',
      tip,
      face:'calm'
    };
  }
  if (c.type === 'dawn' && r.type === 'ghostStop') return { main: `마지막 연장에서 ${josa(r.name, '이', '가')} <b>${fmt(r.score)}점</b>으로 먼저 났다`, more: `첫닭이 울었다 · 남은 백귀 ${fmt(game.aliveCount)}명 · 주머니에 ${fmt(s.nyang)}냥`, pics: linePics(r, (r.lines || []).slice().sort((a, b) => b.pts - a.pts)[0]), tip: `연장은 ${game.overtimeMax ?? CFG.overtimeMax}차까지다. 결승은 첫 판부터 크게 모아 한 번에 털어라.`, face: 'calm' };
  if (c.type === 'dawn') return { main: `첫닭이 울었다. 백귀 <b>${fmt(game.aliveCount)}명</b>이 남았다`, more: `연장 ${game.overtimeMax ?? CFG.overtimeMax}차까지 결판을 내지 못했다 · 주머니에 ${fmt(s.nyang)}냥`, tip: '결승은 냥이 아니라 머릿수다. 남은 백귀를 모두 파산시켜야 이긴다. 큰 점수로 한 번에 털어라.', face: 'calm' };
  if (c.type === 'giveup' || /엎고/.test(s.reason)) return { main: `${rn}에서 판을 엎고 나갔다`, more: `주머니에 ${fmt(s.nyang)}냥이 남아 있었다`, tip: '일어선 자리는 아직 따뜻하다. 다시 앉거라.', face: 'calm' };
  if (c.type === 'ghostStop' || r.type === 'ghostStop') {
    const n = c.name || r.name, sc = c.score ?? r.score, pay = c.pay ?? r.pay, dok = c.dokbak ?? r.dokbak, pib = c.pibak ?? r.pibak, go = c.go ?? (game.pan ? game.pan.go : 0);
    const mine = c.myScore ?? (() => { try { return game.score().total; } catch { return null; } })();
    const lines = (r.lines || []).slice().sort((a, b) => b.pts - a.pts), my = (() => { try { return game.score().own; } catch { return null; } })(), gg = c.ghostGo ?? r.ghostGo ?? 0;
    const won = lines.slice(0, 2).map((l) => `<b>${l.name}</b> ${fmt(l.pts)}점`).join(', ') + (lines.length > 2 ? `, 그 밖에 ${fmt(lines.slice(2).reduce((a, l) => a + l.pts, 0))}점` : '');
    const more = [won, my != null ? `내 족보 ${fmt(my)}점` : mine > 0 ? `이번 판 점수 ${fmt(mine)}점` : ''].filter(Boolean).join(' · '), gx = c.goX ?? r.goX ?? 1, owe = [`물어낼 ${fmt(pay)}냥${gx > 1 ? ` (백귀 ${gg}고, ${gx}배)` : ''}`, c.had != null ? `가진 ${fmt(c.had)}냥` : ''].filter(Boolean).join(' · ');
    const why = (dok && pib ? ' <em>독박에 피박</em>' : dok ? ' <em>독박</em>' : pib ? ' <em>피박</em>' : '') + (game.pan?.dbl > 1 && !dok && !pib ? ` <em>나가리 ${game.pan.dbl}배 판</em>` : ''), key = breakable(r, lines);
    const had = c.had ?? r.had, w = worstLoss(s), past = !dok && w && had != null && w.lost > had && w.lost >= pay - had && w.round !== game.round;
    const q=missedStop(game.pan), end=game.isFinal && game.overtime >= (game.overtimeMax ?? CFG.overtimeMax);
    const late=!past && outpaced();
    const tip = end && game.finalGoal ? '10판 기한 안에 수금 목표를 채우거나 전원 파산시켜야 해.'
      : end ? '마지막 연장에서는 남은 백귀를 모두 파산시켜야 해.'
      : q ? (q.entry?q.go+'고 전 스톱 수금 '+q.sum.toLocaleString('ko-KR')+'냥. ':'')+stopReminder(q)
      : past ? lossTip(w)
      : late ? `${PACED} ${key ? keyTip(key) : holdTip()}` : key ? keyTip(key) : gg > 0 ? `고를 부른 놈이라 ${gx}배로 물었다. 고 부른 놈보다 네가 먼저 나면 고박으로 잡는다.` : pib && !game.isFinal ? '피가 모자라 곱절로 물었다. 광보다 피부터 챙겨라, 그래야 져도 산다.' : lines[0]?.kind === 'pi' ? '저놈은 피로 났다. 쪽과 따닥으로 피를 뜯으면 저 점수도 깎인다.' : (go | 0) === 0 && game.round <= 1 ? '첫 판엔 같은 달 짝부터 맞추고, 점수가 나면 미련 없이 스톱해 보거라.' : raceTip();
    return { main: `${josa(n, '이', '가')} <b>${fmt(sc)}점</b>으로 먼저 났다${why}`, more: owe ? `${more}|${owe}` : more, pics: linePics(r, lines[0]), tip, face: dok || (past && w.dokbak) ? 'laugh' : 'calm' };
  }
  return { main: s.reason || '판이 끝났다', more: `${rn}까지 버텼다`, tip: '혼은 두고 가도 손버릇은 남는다. 한 판 더 치거라.', face: 'calm' };
}
/** 자릿세를 못 낸 까닭. 뜯긴 냥만으로 모자란 몫이 메워지면 그 일이 까닭이다. 산 것이 없으면 물건 탓을 하지 않는다 */
function rentTip(s, short) {
  const entry=game.shop?.entry;
  const seen=entry?.round===game.round && Number.isFinite(entry.left);
  if(seen&&entry.left<0){
    const before=-entry.left, exact=before.toLocaleString('ko-KR')+'냥';
    if(short<before)return {tip:'굿당에 들어올 때는 '+exact+'이 부족했다. '+fmt(before-short)+'냥을 메웠어도 모자랐구나.',face:'calm'};
    if(short>before)return {tip:'처음부터 '+exact+'이 모자랐다. 굿당에서 부족한 돈이 '+fmt(short-before)+'냥 더 늘었다.',face:'calm'};
    if(game.pan?.result?.type==='ghostStop'&&game.pan.result.charge)return {tip:'다른 백귀가 대신 내서 네가 낸 돈은 0냥이야. 그래도 자릿세가 '+exact+' 모자랐구나.',face:'calm'};
    if(game.pan?.result?.type==='ghostStop')return {tip:'백귀가 먼저 나서 굿당에 올 때도 '+exact+'이 부족했다. 판세에서 막을 패를 찾아보렴.',face:'calm'};
    return {tip:'굿당에 들어올 때부터 '+exact+'이 모자랐다. 다음에는 판 왼쪽의 자릿세를 먼저 보렴.',face:'calm'};
  }
  const w = worstLoss(s), spent = s.stats.spent ?? null, bought = spent != null ? spent > 0 : (s.talismans || []).length > 0;
  if (w && (w.lost >= short || (!bought && w.lost * 2 >= short) || (spent > 0 && w.lost > spent))) return { tip: lossTip(w), face: w.dokbak || w.type === 'gobak' ? 'laugh' : 'calm' };
  if (bought && game.bok!=null) return {tip:'이번 도전에서 굿당에 총 '+fmt(spent)+'냥을 썼다. 다음에는 자릿세까지 남겨 두거라.',face:'calm'};
  if (bought) return { tip: spent ? `굿당에서 ${fmt(spent)}냥을 썼구나. 물건이 탐나도 자릿세부터 떼어 놓거라.` : '굿당 물건이 탐나도 자릿세부터 떼어 놓거라. 남은 냥이 진짜 네 냥이다.', face: 'calm' };
  const cheap = Math.min(...((game.shop && game.shop.items) || []).filter((x) => !x.sold && x.kind === 'talisman').map((x) => x.price));
  if ((game.pan?.result || {}).type === 'stop') return { tip: '멈춰서 받은 냥이 자릿세에 못 미쳤다. 모자란 판에서는 고를 한 번 더 이어야 크게 번다.', face: 'calm' };
  if (game.bok==null && Number.isFinite(cheap) && cheap > (s.cause?.had ?? s.nyang)) return { tip: '굿당에서 부적 한 장 살 냥도 없었구나. 판이 끝나기 전에 작게라도 스톱해서 냥부터 쥐거라.', face: 'calm' };
  return { tip: '번 냥이 자릿세를 못 따라갔다. 굿당에서 부적 한 장이라도 붙여야 점수가 불어난다.', face: 'calm' };
}
/** 부적 쪽지는 손이 움직였을 때만 연다. 가만히 둔 커서 밑에 부적이 떠올라 진 까닭을 가리는 일을 막는다 */
let px = -1, py = -1, real = false;
window.addEventListener('pointermove', (ev) => { real = ev.clientX !== px || ev.clientY !== py; px = ev.clientX; py = ev.clientY; }, true);
function hoverTip(c, t) {
  const open = () => showTalismanTip(c, t, { below: false });
  c.addEventListener('pointerenter', (ev) => { if (ev.pointerType !== 'touch' && (ev.clientX !== px || ev.clientY !== py)) open(); }); // 들어온 일이 움직임보다 먼저 온다. 자리가 그대로면 손이 아니라 부적이 움직인 것이다
  c.addEventListener('pointermove', (ev) => { if (ev.pointerType === 'touch') return; const tip = $('#tali-tip'); if (real && (!tip || tip.hidden)) open(); });
  c.addEventListener('pointerleave', (ev) => { if (ev.pointerType !== 'touch') hideTalismanTip(); });
  c.addEventListener('click', (ev) => {
    if (!isMobile || c.classList.contains('has-credit')) return;
    ev.stopPropagation();
    const tip = $('#tali-tip');
    if (tip && !tip.hidden && tip.dataset.resUid === String(t.uid ?? t.id)) { hideTalismanTip(); delete tip.dataset.resUid; }
    else { const elTip = open(); if (elTip) elTip.dataset.resUid = String(t.uid ?? t.id); }
  });
}
/** 진 이유 상자가 아래 부적 줄을 덮지 않게, 길면 글자를 조금 줄인다 (13px 까지) */
function fitCause() {
  const more = $('.rc-more'), tip = $('.rc-tip'), box = $('#result-cause'), room = $('#result-build').offsetTop - box.offsetTop - 1;
  const main = $('.rc-main'); main.style.fontSize = more.style.fontSize = tip.style.fontSize = '';
  for (let z = 21; z >= 16 && main.offsetHeight > 34; z -= 0.5) main.style.fontSize = z + 'px';
  for (let z = 14.5; z >= 13 && more.offsetHeight > ($('br', more) ? 42 : 24); z -= 0.5) more.style.fontSize = z + 'px';
  for (let z = 14.5; z >= 13 && box.offsetHeight > room; z -= 0.5) tip.style.fontSize = z + 'px';
}
/** 거둔 최고 점수와 그때의 고. 독박이나 고박으로 못 받은 점수는 자랑으로 쓰지 않고, 거둔 것보다 크면 lost 로 따로 준다. 엔진이 적지 않은 옛 저장본은 최고 점수만 안다 */
function topScore(st) {
  if (st.tookScore == null) return { v: st.bestScore, go: 0, lost: 0, lostGo: 0 };
  const lost = st.bestScore > st.tookScore ? st.bestScore : 0; return { v: st.tookScore, go: st.tookGo | 0, lost, lostGo: lost ? st.bestScoreGo | 0 : 0 };
}
const goText = (n) => (n ? ` (${n}고)` : '');
/** 아까운 한 끗. 가장 가까웠던 것 하나만 고른다. gap 은 모자란 비율 */
function closeCall(g, s, m, daily) {
  const st = s.stats, won = topScore(st).v, c = [], old = daily ? m.old.daily : m.old.score;
  if (won > 0 && won < old) { const p = Math.max(1, Math.round((1 - won / old) * 100)); c.push([1 - won / old, `${daily ? '오늘 ' : ''}최고 기록까지 <b>${p}%</b>, ${fmt(old - won)}점 모자랐다`]); }
  const nextGod = guardians()[g.stake + 1];
  if (!m.fixed && !daily && !s.win && !s.loop && nextGod && !isOpen(nextGod) && g.round >= CFG.finalRound)
    c.push([0.24, '이번 난이도 제패 시 <b>' + nextGod.name + '</b>이 함께한다']);
  if (!s.win && !g.isTrueYeomra && g.finalGoal && g.isFinal && !s.loop) c.push([0.12, '10판 목표까지 <b>' + trialNumber(g.finalGoal.left) + '냥</b> 남았다']);
  else if (!s.win && g.round >= CFG.finalRound && !s.loop) c.push([Math.min(0.5, (100 - s.out) / 100), `제패까지 백귀 <b>${99 - s.out}명</b> 남았다`]);
  if (st.maxSteal > 0 && st.maxSteal < m.old.steal) { const p = 1 - st.maxSteal / m.old.steal; if (p <= 0.25) c.push([p + 0.08, `최대 강탈 기록까지 <b>${fmt(m.old.steal - st.maxSteal)}피</b> 모자랐다`]); }
  if (!m.fixed && lockedList().length && meta.vault < DRAW_COST) {
    const p = (DRAW_COST - meta.vault) / DRAW_COST;
    if (p <= 0.35) c.push([p + 0.12, '부적 한 장 뽑기까지 <b>' + fmt(DRAW_COST - meta.vault) + '냥</b> 남았다']);
  }
  c.sort((a, b) => a[0] - b[0]); return c[0] && c[0][0] <= 0.5 ? c[0][1] : '';
}
/** 남아 있는 부적 가운데 스톱 때의 양수 차이가 가장 많이 쌓인 부적. 과거 저장은 마지막 판 기록으로만 구별한다. */
function bestTalisman(s) {
  const top = (s.talismans || []).map((t, at) => ({ ...t, at })).filter((t) => t.gain > 0 && TALISMAN_BY_ID[t.id]).sort((a, b) => b.gain - a.gain)[0]; if (top) return top; if ((s.talismans || []).some((t) => t.gain != null)) return null;
  try { let prev = 0, best = null; const gain = {}; for (const st of game.score().steps || []) { const t = st.kind === 'final' ? prev + st.v : st.base * st.mult; if (st.tuid != null && st.src !== 'jokbo') gain[st.tuid] = (gain[st.tuid] || 0) + (t - prev); prev = t; } for (const t of game.talismans || []) if (gain[t.uid] > 0 && (!best || gain[t.uid] > gain[best.uid])) best = t; return best && { id: best.id, ed: best.ed, at: game.talismans.indexOf(best), gain: gain[best.uid], last: true }; } catch { return null; }
}

// ───────────────────────── 이번 밤의 한순간 ─────────────────────────
const STEAL = { jjok: '쪽', ttadak: '따닥', bomb: '폭탄', ppukEat: '뻑 먹기', sseul: '판쓸', bonus: '보너스패' };
/** 짜릿한 순간을 판에 적어 둔다(game.stats.hot). 엔진은 이 값을 읽지 않고, 판과 함께 저장된다 */
function mark(k, n, o = {}) { if (!game?.stats || !(n > 0)) return; const hot = (game.stats.hot ||= {}); if (!(hot[k]?.n >= n)) hot[k] = { n, round: game.round, loop: game.loop | 0, ...(game.hunt ? { hand: game.handNo } : {}), ...o }; }
whenReady(() => {
  const spy = (k, f) => { const o = H[k]; if (typeof o !== 'function') return; H[k] = function (e) { try { f(e); } catch (err) { console.error('한순간', k, err); } return o.call(this, e); }; };
  spy('steal', (e) => mark('steal', e.total, { kind: e.kind }));
  spy('stop', (e) => { const l = (e.pays || []).filter((p) => p.goBak); mark('goBak', l.length, { name: game.ghosts[l[0]?.i]?.name }); });
  spy('panEnd', () => mark('chain', game.pan?.chainTop | 0));
  spy('gameOver', () => mark('chain', game.pan?.chainTop | 0));
});
/** 이번 런에서 가장 짜릿했던 하나. 셋을 흔한 런의 크기로 나눠 견준다. 밋밋한 런이면 null */
function hottest(g) {
  const st = g.stats, h = st.hot || {}, at = (x) => (x?.round ? `${x.loop ? `${x.loop + 1}회차 ` : ''}${x.round >= CFG.finalRound ? '결승' : x.hand ? `${x.hand}번째 판` : `${x.round}라운드`}` : ''), pick = (a, n) => (a?.n >= n ? a : { n }), c = pick(h.chain, st.bestChain | 0), s = pick(h.steal, st.maxSteal | 0), b = h.goBak;
  const L = [];
  if (c.n >= 3) L.push([c.n / 30 * 0.6 /* 최장 연쇄도 왼쪽 표에 있다 */, 'cards', `보너스 <b>${c.n}연쇄</b>`, at(c)]);
  if (s.n >= 20) L.push([s.n / 160 * 0.6 /* 최대 강탈은 왼쪽 표에도 있으니 다른 순간을 먼저 고른다 */, 'fire', `한 번에 피 <b>${fmt(s.n)}장</b> 강탈`, [at(s), STEAL[s.kind]].filter(Boolean).join(' · ')]);
  if (b) L.push([1.1 + 0.25 * (b.n - 1), 'skull', b.n > 1 ? `백귀 <b>${b.n}명</b> 고박!` : `<b>${b.name || '백귀'}</b> 고박!`, `${at(b)} · ${CFG.goBakX || 2}배로 받았다`]);
  if (!L.length && (st.bestBust | 0) >= 5) L.push([0, 'skull', `한 번에 <b>${fmt(st.bestBust)}명</b> 파산`, '']);
  const t = L.sort((x, y) => y[0] - x[0])[0]; return t ? { ic: t[1], text: t[2], sub: t[3] } : null;
}

// ───────────────────────── 메타 반영 (한 런에 딱 한 번) ─────────────────────────
const settled = new WeakMap();
let sessionRuns = 0;
function settle(g, s) {
  if (settled.has(g)) return settled.get(g);
  // 정한 판의 기록은 따로 적는다. 업적과 몸주신이 meta.stats 를 읽어 열리므로, 섞이면 나중에 타이틀에서라도 열린다
  const fixed = isFixed(g), st = s.stats, won = topScore(st).v, m = fixed ? (meta.fixedStats = { runs: 0, wins: 0, bestScore: 0, maxSteal: 0, bestGo: 0, bankrupt: 0, bestLoop: 0, ...meta.fixedStats }) : meta.stats, vault = fixed ? 0 : Math.max(0, Math.floor(s.vault || 0)); const daily = g.mode === 'daily', d = dailySeed(); const dOld = meta.stats.dailyBest && meta.stats.dailyBest.date === d ? meta.stats.dailyBest : null;
  const r = { fixed, merit: fixed ? 0 : s.merit, vault, before: meta.vault || 0, first: m.runs === 0, old: { score: m.bestTook ?? m.bestScore, steal: m.maxSteal, chain: m.bestChain | 0, loop: m.bestLoop, daily: dOld ? dOld.score : 0 }, dailyTry: dOld ? (dOld.tries || 1) + 1 : 1, stake: 0, mvp: bestTalisman(s), winStreak: meta.stats.winStreak | 0, bestWinStreak: meta.stats.bestWinStreak | 0, avenged: '', scrollRec: null };
  const shut = guardians().filter((x) => !isOpen(x)), pr = g.pan && g.pan.result; r.bust = Math.max(st.bestBust || 0, pr && pr.type === 'stop' ? pr.bankrupt | 0 : 0);
  if (!fixed) sessionRuns++;
  // 연속 승리 스트릭 & 백귀 원한 설욕전 (Duet M-3 최저 단계 추적 · Duet M-4 1판 자살 파밍 차단 · Duet L-5 무한 모드 분리 · 금기의 밤 분리)
  if (g.mode === 'normal' && !fixed && !g.taboo) {
    if (s.win) {
      const prevWs = meta.stats.winStreak | 0;
      meta.stats.winStreak = prevWs + 1;
      meta.stats.bestWinStreak = Math.max(meta.stats.bestWinStreak | 0, meta.stats.winStreak);
      meta.stats.winStreakMinStake = prevWs === 0 ? (g.stake | 0) : Math.min(meta.stats.winStreakMinStake | 0, g.stake | 0);
      if (g._nemesisTarget?.name) {
        g.stats.nemesisAvenged = g._nemesisTarget.name;
        r.avenged = g._nemesisTarget.name;
        r.merit += 80 + ((g.altarUsed | 0) > 0 ? 50 : 0);
        meta.nemesis = null;
      }
    } else {
      meta.stats.winStreak = 0;
      meta.stats.winStreakMinStake = 0;
      const c = s.cause || {}, panR = g.pan?.result || {};
      const deepEnough = (g.round | 0) >= 2 || (g.handNo | 0) >= 2;
      const foeName = deepEnough && !/엎고/.test(s.reason || '')
        ? (c.name || (panR.type === 'ghostStop' ? panR.name : '') || (g.boss?.name && g.isFinal ? g.boss.name : '') || (c.type === 'rent' ? '자릿세의 벽' : c.type === 'dawn' ? '첫닭의 새벽' : ''))
        : '';
      const foeBossId = foeName && g.boss?.name === foeName ? g.boss.id : null;
      // Muse M-3: 기존 원한 보스가 대기 중일 때 비-보스 패배로 덮어쓰지 않음
      if (foeName && (foeBossId || !meta.nemesis?.bossId)) {
        meta.nemesis = { name: foeName, bossId: foeBossId, round: g.round | 0, stake: g.stake | 0, seed: String(g.seed || '') };
      }
    }
  }
  r.winStreak = meta.stats.winStreak | 0;
  r.bestWinStreak = meta.stats.bestWinStreak | 0;
  r.streakTitle = shamanTitle(r.winStreak, r.bestWinStreak);
  // Wave 6 / 6d / 6f (KEI W6e L-1 + Duet W6e L-1, L-2): 시드·재도전 무관 실제 해금 검사, 고정 시드 공덕 0, 첫 제패 보상(120) paid 분리 보존
  if (g.taboo && s.win) {
    const fixedSeed = !!g._fixedTabooSeed;
    const canRecord = isTabooOpen(g.taboo, meta, false);
    if (canRecord) {
      meta.tabooWins = meta.tabooWins && typeof meta.tabooWins === 'object' ? meta.tabooWins : {};
      const prevT = meta.tabooWins[g.taboo.id];
      const firstClear = !(prevT?.wins > 0);
      const paidBefore = prevT?.paid ?? (prevT?.wins > 0); // 옛 기록은 받은 것으로 간주
      const firstPay = !fixedSeed && !paidBefore;
      const pans = g.stats?.pans | 0;
      meta.tabooWins[g.taboo.id] = {
        wins: (prevT?.wins | 0) + 1,
        bestScore: Math.max(prevT?.bestScore || 0, won || 0),
        bestPans: prevT?.bestPans ? Math.min(prevT.bestPans, pans || prevT.bestPans) : pans,
        paid: paidBefore || !fixedSeed,
        ts: Date.now(),
      };
      r.tabooClear = { id: g.taboo.id, name: g.taboo.name, firstClear, total: tabooClearedCount(meta) };
      if (!fixedSeed) r.merit += firstPay ? 120 : 40;
    }
  }
  // Grok W4 L-1: 서약별 로컬 승률·최고점수 누적 텔레메트리 (출시 후 밸런스 관측 근거, 일반 모드 전용)
  if (g.mode === 'normal' && !fixed && !g.taboo && g.pact?.id) {
    meta.pactStats = meta.pactStats && typeof meta.pactStats === 'object' ? meta.pactStats : {};
    const ps = (meta.pactStats[g.pact.id] ||= { runs: 0, wins: 0, bestScore: 0 });
    ps.runs = (ps.runs | 0) + 1;
    if (s.win) ps.wins = (ps.wins | 0) + 1;
    ps.bestScore = Math.max(ps.bestScore || 0, won || 0);
  }
  meta.vault = r.before + vault; meta.merit += r.merit; m.runs++; if (s.win) m.wins++;
  if (s.win && !fixed && !daily && g.stake >= (meta.stakeMax | 0) && (meta.stakeMax | 0) < 5) {
    meta.stakeMax = (meta.stakeMax | 0) + 1;
    meta.stake = meta.stakeMax; // ★ 제패 직후 다음 저승 난이도로 자동 승급!
    meta.stakeNewNotice = meta.stakeMax;
    r.stake = meta.stakeMax;
  }
  m.bestTook = Math.max(m.bestTook ?? m.bestScore, won); m.bestScore = Math.max(m.bestScore, st.bestScore); /* bestScore 는 업적이 읽는다. 자랑하는 기록은 거둔 점수(bestTook)로 견준다 */ m.maxSteal = Math.max(m.maxSteal, st.maxSteal); m.bestChain = Math.max(m.bestChain | 0, st.bestChain | 0); m.bestGo = Math.max(m.bestGo, st.bestGo); m.bankrupt += st.bankrupt; m.bestLoop = Math.max(m.bestLoop, s.loop);
  m.bestRound = Math.max(m.bestRound | 0, s.loop ? CFG.finalRound : g.round); m.bestBust = Math.max(m.bestBust | 0, r.bust); if (s.win || s.loop) m.bestStakeWin = Math.max(m.bestStakeWin ?? -1, g.stake | 0);
  const gid = g.guardian && (g.guardian.id || g.guardian); if (gid && !fixed) { const x = meta.guardians[gid] = { runs: 0, wins: 0, stake: -1, ...meta.guardians[gid] }; x.runs++; if (s.win) { x.wins++; x.stake = Math.max(x.stake, g.stake | 0); } }
  if (r.mvp && !fixed) { const x = SINMUL_BY_ID[r.mvp.id]; const id=x?x.from[0]:r.mvp.id; if(collected(meta,TB[id]))r.keep=meta.heirloom=id; } // 신물은 굿당에 나오지 않으므로 재료가 된 부적을 맡는다
  r.fresh = shut.filter((x) => isOpen(x));
  for (const [k, n] of Object.entries(st.kinds)) meta.seen.kinds[k] = (meta.seen.kinds[k] || 0) + n; for (const [k, n] of Object.entries(st.faces || {})) meta.seen.faces[k] = (meta.seen.faces[k] || 0) + n;
  if (daily) { const up = !dOld || dOld.score < won; meta.stats.dailyBest = { date: d, score: up ? won : dOld.score, win: s.win || !!(dOld && dOld.win), rank: Math.min(s.rank, dOld && dOld.rank ? dOld.rank : 100), tries: r.dailyTry }; }
  r.rec = daily ? won > r.old.daily : won > r.old.score; r.recSteal = st.maxSteal > r.old.steal; r.recChain = r.old.chain > 0 && (st.bestChain | 0) > r.old.chain; r.recLoop = g.mode === 'endless' && s.loop > r.old.loop;
  if(g.over)meta.lastNight=(g.recentHands||[]).slice(-40);
  r.newSeals = s.win && !fixed ? awardRunSeals(meta, g, s) : [];
  r.scrollRec = buildScrollRecord(g, s, meta, r);
  if (!window.__REPLAYING__) meta.scrollAlbum = insertScrollAlbum(meta.scrollAlbum, r.scrollRec, 12);
  meta.save = null; saveMeta(); settled.set(g, r);
  r.deeds = newDeeds().map((id) => DEED_BY_ID[id]).filter(Boolean); r.gained = meta.vault - r.before; return r; // 업적의 냥까지 더해진 뒤에 시주함을 읽는다
}

// ───────────────────────── 빈 패 이야기의 끝 ─────────────────────────
/** 처음 보는 끝인가. 본 것은 meta.ends 에 남아 다음부터 짧게 지나간다 */
function firstEnd(k) { const g = meta.ends || {}; if (g[k]) return false; meta.ends = { ...g, [k]: 1 }; saveMeta(); return true; }
/** 지면(첫 번째는 가운데에서 크게 새긴 뒤 날아간다. 진 까닭 상자보다 위라 가리지 않는다): 오른쪽 위 빈자리에 빈 패가 놓이고 '너'가 새겨진다. 현판·진 이유·단추와 나란히 돌아 아무것도 늦추거나 가리지 않는다 */
async function engrave() {
  const b = $('#result-blank'), slow = !fast && firstEnd('lose'), my = seq; b.className = slow ? 'slow' : ''; b.hidden = false;
  $('.bl-card', b).replaceChildren(blankCard({ size: 124 }), el('b', '', '너')); $('p', b).textContent = BLANK.lose;
  await wait(slow ? 120 : 80); if (my !== seq) return; b.classList.add('on');
  if (slow) { await wait(1050); if (my !== seq) return; b.classList.add('home'); }
  await wait(slow ? 340 : 480); if (my === seq) b.classList.add('still'); // 눌러서 넘기면 새겨진 채로 바로 선다
}
/** 등을 보이고 걷는 백귀 그림. 이긴 판의 정산이 열릴 때 부르고, 없는 것은 뺀다 */
const LEAVE = 12; let leavers = null;
const callLeavers = () => (leavers ||= Promise.all(Array.from({ length: LEAVE }, (_, i) => new Promise((ok) => { const im = new Image(), p = `assets/gut/leave${String(i + 1).padStart(2, '0')}.png`; im.onload = () => ok({ p, r: im.naturalWidth / im.naturalHeight }); im.onerror = () => ok(null); im.src = p; }))).then((l) => l.filter(Boolean)));
/** 결승에서 실제로 이긴 뒤에만 문을 연다. 첫 제패 기록은 난이도마다 따로 둔다. */
async function farewell(g,live) {
  const boss=(g.isTrueYeomra && g.boss) || g.trialBoss || (g.isFinal && g.boss) || BOSSES[6];
  const stake=g.stake||0, fastEnd=!firstEnd('door'+stake);
  if(!meta.ends?.win) firstEnd('win');
  const leavers=await Promise.race([callLeavers(),new Promise(r=>setTimeout(()=>r([]),670))]);
  if(!live()||fast)return;
  try {
    await playDawn({parent:$('#scr-result'),stake,boss,leavers,fast:fastEnd,speed:spd(),
      reduced:vfx.reduced||vfx.calm,line:BLANK.win,live:()=>live()&&!fast,
      onSound:id=>{
        if(id==='seal')audio.gong(1);
        else if(id==='break')audio.boom(.65);
        else if(id==='door')audio.door();
        else audio.seal?.();
      }
    });
  } catch(err) { console.error('문밖의 새벽',err); }
}

// ───────────────────────── 정산 ─────────────────────────
const RIB = { own: { cx: 640, y: 264, r: 1290 }, art: { cx: 640, y: 262, r: 1290 } };
let autoPopCancelled = false;
export function openResult() {
  const s = game.summary(), g = game, win = s.win, st = s.stats, m = settle(g, s), scr = $('#scr-result'), endless = g.mode === 'endless', daily = g.mode === 'daily';
  _lastScrollRec = m.scrollRec || buildScrollRecord(g, s, meta, m);
  autoPopCancelled = false;
  const my = ++seq; skipResult(); wake = []; show('scr-result'); hideTalismanTip(); $$('.rs-open, .rs-keep, .rs-cloth', scr).forEach((x) => x.remove()); $('#result-blank').hidden = true;
  $('#btn-jr-end').hidden=!g.recentHands?.length;
  scr.classList.toggle('lose', !win); scr.classList.remove('done'); $$('.on', scr).forEach((x) => x.classList.remove('on'));
  if (win) callLeavers(); audio.bgm(win ? 'victory' : 'defeat'); vfx.setEmbers(win ? 0.25 : 0.05);

  // 제목
  const giveup = /엎고/.test(s.reason);
  const title = () => {
    if (win) arcText($('#result-title'), '1위 / 100인 최후의 승자!!', RIB[scr.classList.contains('art') ? 'art' : 'own']);
    else arcText($('#result-title'), endless ? s.loop ? `무한 ${s.loop}회차` : `${s.rank}위 / 100인` : `${s.rank}위 / 100인`, { cx: 582, y: 206, r: 0 });
  }, brush = '900 42px HwatuBrush';
  title(); if (!document.fonts.check(brush, '승')) document.fonts.load(brush, '승').then(() => { if (my === seq) title(); }).catch(() => {}); // 글자 폭을 재서 휘므로 글꼴이 늦게 오면 다시 잰다
  $('#result-stamp').textContent = giveup ? '퇴장' : s.cause?.type === 'dawn' ? '탈락!' : '파산!'; // 첫닭이 울어 진 판은 냥이 남아 있으니 파산이 아니다
  const subEl = $('#result-sub');
  const earlyBonus = win && (st.earlyClear || 0) > 0 ? st.earlyClear : 0;
  subEl.textContent = daily ? '오늘의 도전 제패!' : g.trueYeomraP2?.stage === 'defeated' ? '진(眞) 염라대왕 격파 · 무간 지옥 최종 제패!' : g.yeomraP2?.stage === 'shatter' ? '염라대왕 격파 · 1차 백귀야행 제패!' : g.trial && earlyBonus > 0 ? `저승 ${g.stake}단계 · ${earlyBonus}판 조기 돌파!!` : g.trial && g.isFinal ? '저승 ' + g.stake + '단계 · ' + (g.finalGoal.won ? '수금 목표 달성' : '전원 파산') : g.stake ? `저승 ${g.stake}단계 제패!` : '백귀야행 제패!';
  const fitSub = () => {
    subEl.style.fontSize = '';
    const base = parseFloat(getComputedStyle(subEl).fontSize) || 32;
    for (let z = Math.round(base); z >= 16 && subEl.scrollWidth > subEl.clientWidth; z--) subEl.style.fontSize = z + 'px';
  };
  fitSub();
  if (!document.fonts.check(brush, '승')) document.fonts.load(brush, '승').then(() => { if (my === seq) fitSub(); }).catch(() => {});

  // 통계
  const top = topScore(st), won = top.v, none = !won && top.lost; // 한 번도 거두지 못했으면 못 거둔 점수를 그 이름으로 적는다
  const again = g.loop ? 0 : g.ghosts.filter((x) => x.bust && x.state === 'alive').length; // 파산했다가 되돌아와 끝까지 남은 놈은 파산 수와 내 앞 순위에 모두 든다. 밝히지 않으면 더해서 100을 넘어 틀려 보인다
  const long = st.bestChain | 0, lastChain = g.pan?.chainTop | 0; // 런에서 가장 긴 연쇄와 이 판의 가장 긴 연쇄
  const rows = [['cards', none ? '못 거둔 점수' : '최고 점수', none ? top.lost : won, (v) => `${fmt(v)}점`, '', none ? goText(top.lostGo) : goText(top.go) + (top.lost ? `<small class="lost">못 거둔 ${fmt(top.lost)}점${goText(top.lostGo)}</small>` : ''), m.rec && !m.first], ['fire', '최대 강탈', st.maxSteal, (v) => (v || !st.maxSteal ? `+${fmt(v)}피${st.maxSteal ? ' 폭주' : ''}` : ''), 'red', '', m.recSteal && !m.first], ...(long > 1 ? [['cards', '가장 긴 연쇄', long, (v) => `${fmt(v)}연쇄`, '', long > lastChain && lastChain > 1 ? `<small>끝판 ${fmt(lastChain)}연쇄</small>` : '', m.recChain && !m.first]] : []), ['skull', '파산시킨 백귀', st.bankrupt, (v) => `${fmt(v)}명`, 'red', again ? `<small>${fmt(again)}명 되돌아옴</small>` : ''], ['pouch', '획득 상금', st.earned, (v) => `+${fmt(v)}냥`, '', ''], ['seal', '쌓은 공덕', m.merit, (v) => (m.fixed ? '없음' : `+${fmt(v)}`), '', !m.fixed && earlyBonus > 0 ? `<small>조기 돌파 +${earlyBonus}판 (공덕 +${earlyBonus * 25}%)</small>` : !m.fixed && s.over > 0 ? `<small>초과 보상 ${fmt(s.over)} 포함</small>` : '']];
  const ul = $('#result-stat-list'); ul.innerHTML = '';
  const lis = rows.map(([ic, name, v, f, cls, tail, rec]) => { const li = el('li', v ? '' : 'zero', `<i class="ic ic-${ic}"></i><span>${name}: <b class="${cls}"></b>${tail}</span>${rec ? '<em class="newrec">새 기록</em>' : ''}`); ul.appendChild(li); return { li, b: $('b', li), v, f }; });

  // 백귀 99명
  const grid = $('#result-grid'), frag = document.createDocumentFragment(); grid.innerHTML = '';
  g.ghosts.forEach((x) => { const out = x.state !== 'alive', c = el('div', 'rcell' + (out ? ' out' : '')); const im = el('img'); im.decoding = 'async'; im.src = face(x); im.alt = ''; c.appendChild(im); if (out) c.appendChild(el('b', x.state === 'pasan' ? 'pasan' : '', x.state === 'pasan' ? '파산!' : '탈락')); frag.appendChild(c); });
  grid.appendChild(frag);

  // 순위
  const nm = (x, live) => `<img src="${face(x)}" alt=""><span class="nm">${x.name}</span><span class="${live ? 'live' : 'ko'}">${live ? '생존' : x.state === 'pasan' ? '파산' : '탈락'}</span>`;
  const me = (ok) => `<i class="ic ic-${ok ? 'crown' : 'skull'}"></i><span class="nm me">나</span><span class="${ok ? 'live' : 'ko'}">${ok ? '생존' : giveup ? '퇴장' : s.cause?.type === 'dawn' ? '탈락' : '파산'}</span>`;
  const list = [];
  if (win) { list.push([1, me(true), 'mine']); g.ghosts.filter((x) => x.state !== 'alive').sort(lateFall).slice(0, 4).forEach((x, k) => list.push([k + 2, nm(x, false)])); }
  else { g.ghosts.filter((x) => x.state === 'alive').sort((a, b) => b.nyang - a.nyang || b.tier - a.tier).slice(0, 4).forEach((x, k) => list.push([k + 1, nm(x, true)])); list.push([s.rank, me(false), 'mine']); }
  $('#result-top-head').textContent = win ? '생존 순위 (상위 5)' : '생존 순위';
  const ol = $('#result-top-list'); ol.innerHTML = ''; const lr = list.map(([n, h, c]) => { const li = el('li', c || '', `<span class="rk">${n}위</span>${h}`); ol.appendChild(li); return li; });

  // 진 이유
  const cause = $('#result-cause'); cause.hidden = win;
  $('.rc-recap', cause)?.remove();
  $('#rc-next-action', cause)?.remove();
  if (!win) {
    const L = lossStory(s);
    cause.classList.toggle('compare',!!L.comparison);
    $('.rc-main').innerHTML=L.main;
    if(L.comparison){
      $('.rc-main').style.fontSize='';
      renderChoice(cause,L.comparison);
    }else{
      $('.rc-more').innerHTML = (endless && s.loop ? s.loop+'회차까지 제패 · '+L.more : L.more).split('|').map(row=>row.split(' · ').map(x=>'<span>'+x+'</span>').join(' · ')).join('<br>');
      $('.rc-won').innerHTML=(L.pics||[]).map(id=>'<i style="background-image:url(\''+art(cardDef(id).img)+'\')"></i>').join('');
      $('.rc-tip img').src=FACE[L.face];
      $('.rc-tip span').innerHTML='"'+L.tip.replace(/[\d,]+냥/g,'<b>$&</b>')+'"';
      fitCause();
    }
    // Duet r303 L12 / KEI L-17 · L-19: 터치 태블릿 포함 모든 모바일/좁은 화면에서 단문 복기 적용.
    // 비교형 자릿세 패배(#result-cause.compare)는 좌우 비교표가 이미 판 복기 역할을 하므로 중복 .rc-recap을 생략해 10개 해상도 전량 겹침 0px 보장.
    const narrow = isMobile || (typeof window !== 'undefined' && window.innerWidth <= 1080);
    if (!L.comparison) {
      const recap = buildPanRecap(g.pan, g.pan?.result, g, narrow);
      if (recap) {
        const rEl = el('p', 'rc-recap', `복기 · ${recap}`);
        cause.appendChild(rEl);
      }
    }
    const nextAct = buildNextAction(g.pan, g.pan?.result, g, narrow);
    if (nextAct) {
      const aEl = el('p', 'rc-next-action', nextAct);
      aEl.id = 'rc-next-action';
      cause.appendChild(aEl);
    }
  }


  // 기록
  const rec = $('#result-record'), oldS = daily ? m.old.daily : m.old.score; let recHtml = '', near = false;
  if (m.recLoop && s.loop > 0) recHtml = `<b>${m.fixed ? '정한 판 무한 최고' : '무한 최고 기록!'}</b> ${m.old.loop ? m.old.loop + '회차 → ' : ''}${s.loop}회차`;
  else if (m.rec && won > 0 && (oldS || daily || win || won >= 20)) recHtml = oldS ? `<b>${daily ? '오늘 최고 기록!' : m.fixed ? '정한 판 최고 기록!' : '최고 기록 경신!'}</b> ${fmt(oldS)} → ${fmt(won)}점` : `<b>${daily ? '오늘 첫 기록' : m.fixed ? '정한 판 첫 기록' : '첫 기록'}</b> ${fmt(won)}점`;
  else { recHtml = closeCall(g, s, m, daily); near = !!recHtml; }
  if (m.stake) { near = false; recHtml = `<b>저승 ${m.stake}단계가 열렸다!</b>` + (m.rec ? ` ${fmt(won)}점 새 기록` : ''); }
  if (m.fresh.length) { near = false; const k = m.fresh.length, n = k > 2 ? `${k}명이` : josa(m.fresh.map((x) => x.name).join(', '), '이', '가'); recHtml = m.stake ? `<b>저승 ${m.stake}단계</b>와 새 몸주신 <b>${n}</b> 열렸다!` : `새 몸주신 <b>${n}</b> 찾아왔다!`; /* 이름은 뒤이어 뜨는 창이 하나씩 알린다 */ }
  if (!recHtml && win && m.avenged) { recHtml = `<b>원한 설욕!!</b> ${josa(m.avenged, '을', '를')} 꺾고 +${(g.altarUsed | 0) > 0 ? 130 : 80} 공덕 획득`; }
  else if (!recHtml && win && m.tabooClear) { recHtml = `<b>금기의 밤 「${m.tabooClear.name}」 ${m.tabooClear.firstClear ? '최초 제패!!' : '제패!'}</b> (${m.tabooClear.total}/${TABOOS.length})`; }
  else if (!recHtml && win && m.newSeals?.length) { recHtml = `<b>부적 각인 +${m.newSeals.length}개</b> 새겨짐! (도감 · 부적에서 확인)`; }
  else if (!recHtml && win && m.winStreak >= 2 && m.streakTitle?.title) { recHtml = `<b>${m.winStreak}연승 · 「${m.streakTitle.title}」</b> 연승 행진 중!`; }
  else if (!recHtml && (st.bestOverkillTier | 0) >= 3) { const okT = OVERKILL_TIERS[Math.min(4, st.bestOverkillTier | 0)]; recHtml = `<b>${st.bestOverkillPct}% ${okT.label}</b> 최고 달성!`; }
  else if (!recHtml && !m.fixed && (g.talismans || []).length) {
    // Muse M-4: 500칸 각인첩 다음 목표 1개 구체 제시
    const targetT = (g.talismans || []).find((t) => TB[t.id] && sealsOf(meta, t.id).length < SEAL_DEFS.length);
    if (targetT) {
      const ownedSet = new Set(sealsOf(meta, targetT.id));
      const nextS = SEAL_DEFS.find((s) => !ownedSet.has(s.id));
      const sSum = sealSummary(meta);
      if (nextS) {
        recHtml = `다음 각인 목표 · <b>${TB[targetT.id].name}</b> [${nextS.name}] 도장 (${sSum.earned}/${sSum.total})`;
        near = true;
      }
    }
  }
  if (!win && !daily && !m.fixed) {
    const teaserHtml = g.stake > 0
      ? `다음 목표 · <b>저승 ${g.stake}단계</b> 제패 도전`
      : (g.hunt && g.hunt.last > 0
          ? (() => {
              const leftGoal = Math.max(0, g.hunt.last - (g.hunt.cash || 0));
              return leftGoal > 0
                ? `다음 목표 · 염라 소환까지 <b>${fmt(leftGoal)}냥</b>`
                : '다음 목표 · <b>염라대왕</b> 격파 도전';
            })()
          : '');
    if (!recHtml && !win && !daily && !m.fixed && meta.nemesis?.name) {
      recHtml = meta.nemesis.bossId
        ? `원한 각인 · 다음 일반 판에 <b>${meta.nemesis.name}</b> 반드시 출현!`
        : `원한 각인 · 다음 일반 판에서 <b>${meta.nemesis.name}</b>의 빚을 갚아라!`;
      near = true;
    }
    if (!recHtml) {
      const canDrawMore = unopened(meta).length > 0;
      const vaultNow = Math.floor(meta.vault || 0);
      const needDraw = Math.max(0, DRAW_COST - vaultNow);
      if (canDrawMore && vaultNow >= DRAW_COST) {
        recHtml = teaserHtml
          ? `${teaserHtml} · 시주함 <b>${fmt(vaultNow)}냥</b> 부적 뽑기 가능`
          : `시주함 <b>${fmt(vaultNow)}냥</b> · 지금 바로 부적 뽑기 가능!`;
        near = true;
      } else if (canDrawMore && needDraw > 0 && needDraw <= DRAW_COST * 0.6) {
        recHtml = teaserHtml
          ? `${teaserHtml} · 부적 뽑기까지 <b>${fmt(needDraw)}냥</b>`
          : `다음 부적 뽑기까지 시주함 <b>${fmt(needDraw)}냥</b> 남음!`;
        near = true;
      } else if (teaserHtml) {
        recHtml = teaserHtml;
        near = true;
      }
    }
  }
  const scBtn = $('#btn-scroll-card');
  if (scBtn) {
    const hotScroll = !!(m.rec || (st.bestOverkillTier | 0) >= 3 || m.avenged || (win && m.winStreak >= 2) || m.newSeals?.length);
    scBtn.classList.toggle('scroll-hot', hotScroll);
    scBtn.innerHTML = hotScroll ? '빌드 족자<i class="sc-new">공유</i>' : '빌드 족자';
  }
  rec.innerHTML = recHtml; rec.hidden = !recHtml; rec.classList.toggle('near', near); scr.classList.toggle('has-rec', !!recHtml);

  // 이번 밤에 뒤집은 패
  const db = $('#result-deeds'), ds = m.deeds, up6 = ds.slice(0, 6); db.hidden = !ds.length && !m.fixed; db.classList.toggle('many', up6.length > 3);
  if (ds.length) db.innerHTML = `<h4>이번 밤에 뒤집은 패 <b>${ds.length}장</b></h4><div class="rd-row">${up6.map((d, i) => `<i style="background-image:url('${art(cardDef(d.card).img)}');--i:${i}"></i>`).join('')}</div>`;

  else if (m.fixed) db.innerHTML = `<h4>${fixedWhy(g.mode)}</h4><p>공덕이 쌓이지 않는다.<br>시주함과 업적도 그대로다.</p>`;

  // 이번 밤의 한순간
  const hotBox = $('#result-hot'), hot = hottest(g); hotBox.hidden = !hot; if (hot) hotBox.innerHTML = `<h4>이번 밤의 한순간</h4><p><i class="ic ic-${hot.ic}"></i>${hot.text}</p>${hot.sub ? `<em>${hot.sub}</em>` : ''}`; if (hot) { const p = $('p', hotBox); for (let z = 18; z > 14 && p.scrollWidth > p.clientWidth; z--) p.style.fontSize = z + 'px'; }

  // 이번 판 부적
  const tb = $('#result-talis'), mvp = m.mvp; tb.innerHTML = ''; const ts = (g.talismans && g.talismans.length ? g.talismans : s.talismans || (g.relics || []).map((id) => ({ id }))).filter((t) => TALISMAN_BY_ID[t.id]);
  const cards = ts.map((t, k) => { const c = talismanCard({ ...t, asleep: false }, { size: 's' }), n = $('.tali-n', c); if (n && /^[+×]?0(?![.\d])/.test(n.textContent)) n.remove(); /* 아직 아무것도 쌓지 못한 0 딱지는 자랑 화면에 걸지 않는다 */ if (mvp && k === mvp.at) { c.classList.add('mvp'); c.appendChild(el('b', 'kept', m.keep === mvp.id ? '맡김' : '주인공')); } hoverTip(c, t); tb.appendChild(c); return c; });
  $('#result-mvp').innerHTML = mvp ? `<img src="${FACE.calm}" alt="">${mvpName(mvp)}<em>· ${m.fixed ? noKeep(g) : !m.keep ? "미해금 부적 · 맡길 수 없음" : `${m.keep === mvp.id ? '' : TALISMAN_BY_ID[m.keep].name + ', '}다음 도전 첫 굿당 복전 반값`}</em>` : ts.length ? '도전을 마칠 때 남은 부적' : '남은 부적 없음';
  const row=$('#result-mvp');
  const history=g.pan?.result?.type==='stop'&&g.pan.result.credits?.length?g.pan.result:null;
  const tracked=history?.credits||ts.map((t,k)=>({...t,gain:g.feats?.[t.uid]?.gain??s.talismans?.[k]?.gain})).filter(t=>Number.isFinite(t.gain));
  const report=uid=>{
    hideTalismanTip();
    openCredits(tracked,history?.score,history?'마지막 스톱':'도전 누적',uid);
  };
  if(tracked.length){
    const b=el('button','result-credit','부적 점수');
    b.id='btn-result-credits';b.type='button';
    b.onclick=()=>report(ts[mvp?.at]?.uid);
    row.appendChild(b);
    cards.forEach((c,i)=>{
      if(!tracked.some(t=>t.uid===ts[i].uid))return;
      c.classList.add('has-credit');
      c.addEventListener('click',()=>report(ts[i].uid));
    });
  }
  const synBox = $('#result-syn'), gSets = (g.setInfo?.() || []).filter((x) => x.on).map((x) => `<b>${groupTitle(x.group)} 세트</b>`), kSets = setLines(g.setCards || [...ts.map((t) => t.id), ...(g.bonusDeck || []).map((b) => b?.id || b)]).filter((x) => x.times > 1 || x.n >= 3).slice(0, 2).map((x) => `<em>${x.name} ${x.n}장${x.times > 1 ? `(×${x.times}회)` : ''}</em>`), syns = [...gSets, ...kSets].slice(0, 3);
  synBox.hidden = !syns.length; if (syns.length) synBox.innerHTML = `<i class="ic ic-cards"></i>${syns.join(' · ')}`;

  // 왕관, 현판, 두루마리, 부적 줄에 절반 넘게 가리는 도장만 비운다. 조금 가린다고 비우면 살아남은 놈처럼 보인다
  const crest = win && crestPath(), over = $$('#result-ink, #result-stats, #result-top, #result-cause', scr).filter((e) => e.offsetWidth).map((e) => [e.offsetLeft, e.offsetTop, e.offsetLeft + e.offsetWidth, e.offsetTop + e.offsetHeight]);
  const bd = $('#result-build'); for (const e of [$('#result-mvp'), ...cards]) over.push([bd.offsetLeft + e.offsetLeft - 3, bd.offsetTop + e.offsetTop - 3, bd.offsetLeft + e.offsetLeft + e.offsetWidth + 3, bd.offsetTop + e.offsetTop + e.offsetHeight + 3]);
  const behind = (x, y) => (crest && crest(x, y)) || over.some(([l, t, r, b]) => x > l && x < r && y > t && y < b);
  for (const b of $$('b', grid)) { const c = b.parentElement, x = grid.offsetLeft + c.offsetLeft, y = grid.offsetTop + c.offsetTop + c.offsetHeight / 2; b.hidden = [2, 13, 24, 35, 46].filter((d) => behind(x + d, y)).length >= 3; }

  // 단추 — 0마찰 원탭 즉시 재도전(#btn-quick-again) + 몸주신 바꿔 도전(#btn-again)
  const canQuick = !daily && !m.stake && (meta.stats.runs | 0) >= 1 && !bonusFirst();
  const qaBtn = $('#btn-quick-again');
  if (qaBtn) {
    qaBtn.hidden = !canQuick;
    qaBtn.classList.toggle('marathon-on', canQuick && (meta.stats.runs | 0) >= 5);
    qaBtn.dataset.sessionRuns = String(sessionRuns);
    if (canQuick) {
      const gName = guardianOf(g.guardian).name;
      const sesTag = sessionRuns >= 2 ? ` · ${sessionRuns}연속` : '';
      qaBtn.innerHTML = g.taboo
        ? `바로 한 판 더 ▶<small>금기 · ${g.taboo.name}</small>`
        : `바로 한 판 더 ▶<small>${g.stake ? `${g.stake}단계 · ` : ''}${gName}${sesTag}</small>`;
      qaBtn.title = g.taboo
        ? `금기의 밤 「${g.taboo.name}」 즉시 재도전`
        : `같은 설정(${gName})으로 즉시 새 판 시작${sessionRuns >= 2 ? ` (이번 세션 ${sessionRuns}연속 도전)` : ''}`;
    }
  }
  $('#btn-again').innerHTML = m.stake
    ? `저승 ${m.stake}단계로 도전 ▶<small>저승 ${m.stake}단계 자동 전환</small>`
    : canQuick
      ? `몸주신 바꿔 도전<small>단계 · 몸주신 다시 고르기</small>`
      : `${daily ? '<kbd>R</kbd>오늘 판 바로 다시' : endless ? '바로 다시 무한 도전 ▶' : '바로 다시 도전 ▶'}<small>${daily ? '바로 다시, 공덕 없음' : '몸주신 고르기<span class="kb-only"> · <kbd>R</kbd> 바로</span>'}</small>`;
  scr.classList.toggle('night1', !daily && (meta.stats.runs | 0) <= 1); openedAt = performance.now(); menuShownAt = Infinity; $('#btn-same-seed').hidden = true; $('#result-menu').classList.toggle('three', !canQuick); drawBonusBtn();
  const nextStake = m.stake ? m.stake : g.stake;
  const retryMode=nextStake?'저승 '+nextStake+'단계':'기본';
  const retryPair=retryMode+' · '+guardianOf(g.guardian).name;
  $('#btn-again').title=daily?'오늘 판 다시 도전':'몸주신 고르기 · R을 누르면 '+retryPair+'로 바로 시작';
  $('#btn-same-seed').title='같은 시드로 다시 · '+retryPair;
  $('#btn-same-seed small').textContent=retryMode+' · 공덕 없음';
  const rawShare = Math.floor((s.stats.vault || 0) * CFG.vaultRate / 10) * 10;
  const vaultWhy = m.fixed ? '기록 전용' : m.vault > rawShare ? '최소 보상' : s.loop ? '무한 정산' : `수금 ${CFG.vaultRate * 100}%`;
  const extra = Math.max(0, m.gained - m.vault);
  $('.rs-box em').textContent = '시주함 잔액 · ' + vaultWhy;
  $('.rs-box').title = `${vaultWhy} ${m.vault.toLocaleString('ko-KR')}냥${extra ? ' + 업적 ' + extra.toLocaleString('ko-KR') + '냥' : (!m.fixed&&m.vault===rawShare?' · 10냥 미만 버림':'')} · 잔액 ${meta.vault.toLocaleString('ko-KR')}냥`;
  const gain=$('#rs-gain');
  gain.textContent = '+'+fmt(m.vault)+'냥';
  if(extra)gain.append(el('small','rs-extra','업적 +'+fmt(extra)+'냥'));
  else if(!m.fixed && m.vault>0)gain.append(el('small','rs-extra','이번 적립')); renderShrine(m.before);

  // 한 가지씩 터뜨린다
  window.__hwatuBootReady?.();
  if (window.__HOLD__ === true || document.hidden) fast = true; else fast = false;
  play().catch((e) => console.error(e));
  async function play() {
    const live = () => my === seq && !scr.hidden;
    if (win && !fast) { await farewell(g, live); if (!live()) return; }
    if (!win && !giveup) engrave(); // 기다리지 않는다. 제 발로 일어선 판은 앉은 자리가 아니니 새기지 않는다
    await wait($('#result-blank').classList.contains('slow') ? 1150 : 120); if (!live()) return; /* 첫 패배는 이름이 다 새겨진 뒤에 현판이 뜬다 */
    if (win) { audio.jackpot(1); flash(); shake(true); fireworks(live); } else { audio.fail(); shake(); }
    pop($('#result-crest')); pop($('#result-ribbon')); pop($('#result-ink')); await wait(win ? 420 : 260);
    pop($('#result-title')); await wait(win ? 820 : 320); if (!live()) return;
    if (win) { pop($('#result-flag')); if (!fast) { audio.seal?.(); if (!isReducedMotion()) haptic([24, 24, 42], 2); } } else { pop($('#result-stamp')); audio.stamp(); if (!fast && !isReducedMotion()) haptic(18, 2); shake(); pop(cause); }
    pop($('#result-menu')); menuShownAt = performance.now(); pop($('#btn-copy'));
    // KEI r350 M-1: 280ms 재도전 훅(.rematch-hook) 먼저 완전 재생 → 640ms 패배 초대(.invite) 순차 분리 (충돌 0%)
    setTimeout(() => {
      if (!live()) return;
      const primary = $('#btn-quick-again:not([hidden])') || $('#btn-again');
      if (!primary) return;
      const quiet = !!(meta.settings.lowSpec || isReducedMotion());
      if (!fast) { haptic(12, 1); if (!win) audio.gong?.(0.35); }
      if (!quiet) {
        primary.classList.remove('invite', 'rematch-hook');
        void primary.offsetWidth;
        primary.classList.add('rematch-hook');
        setTimeout(() => primary.classList.remove('rematch-hook'), 320);
      }
    }, 280);
    if (!win && !isReducedMotion()) {
      setTimeout(() => {
        if (!live()) return;
        const primary = $('#btn-quick-again:not([hidden])') || $('#btn-again');
        if (!primary) return;
        primary.classList.remove('invite');
        void primary.offsetWidth;
        primary.classList.add('invite');
        haptic(14);
        setTimeout(() => primary.classList.remove('invite'), 1200);
      }, 640);
    }
    await wait(win ? 420 : 420);
    pop($('#result-stats'));
    const rollMs = win ? 480 : 240;
    const rowGap = win ? 140 : 50;
    for (const x of lis) {
      if (!live()) return;
      pop(x.li);
      await roll(x.v, rollMs, (v) => { x.b.textContent = x.f(Math.round(v)); });
      if ($('.newrec', x.li)) {
        const nr = $('.newrec', x.li); nr.classList.add('on');
        if (!fast) { audio.unlockFx?.(); const r = lrect(nr); vfx.ring?.(r.cx, r.cy, 150, 'gold'); vfx.burst(r.cx, r.cy, 14, 'coin', 14); }
      }
      else if (win && x.v > 0 && !fast) audio.seal?.();
      await wait(rowGap);
    }
    if (hot) { pop(hotBox); if (!fast) audio.gong?.(1); await wait(win ? 340 : 200); if (!live()) return; }
    if (m.fixed) pop(db);
    if (ds.length) { pop(db); for (let i = 0; i < up6.length && !fast; i++) { audio.flip?.(); await wait(100); } if (!live()) return; }
    pop($('#result-top')); for (const li of lr.slice().reverse()) { if (!live()) return; pop(li); if (!fast && !li.classList.contains('mine')) audio.tack(2); await wait(win ? 110 : 80); }
    if (!fast) audio.rankUp?.();
    pop($('#result-build')); for (const c of cards) { if (!live()) return; pop(c); await wait(win ? 70 : 50); }
    if (mvp && !fast && (m.fixed||m.keep)) { const k = keepCard(mvp, m.keep); scr.appendChild(k); audio.seal?.(); vfx.ring?.(640, 360, 260, 'gold'); vfx.burst(640, 360, 16, 'coin', 16); await wait(1600); k.classList.add('bye'); setTimeout(() => k.remove(), 260); await wait(200); if (!live()) return; }
    $$('.mvp', tb).forEach((c) => { c.classList.add('fire'); const r = lrect(c); if (!fast) vfx.talismanFire?.(r.cx, r.cy, { rarity: 3 }); });
    if (recHtml) { pop(rec); if (!near && !fast) { audio.unlockFx?.(); audio.gong(2); if (!isReducedMotion()) haptic([14, 28, 22], 2); const r = lrect(rec); vfx.burst(r.cx, r.cy, 24, 'coin', 24); } await wait(win ? 480 : 220); }
    if (!live()) return; pop($('#result-shrine')); await wait(win ? 220 : 120);
    if (m.gained > 0) { if (!fast) pour(m.gained); pop($('#rs-gain')); await wait(320); if (!live()) return; await roll(m.before + m.gained, win ? 1150 : 850, drawVault, m.before); }
    if (!live()) return; renderShrine(); if (!$('#btn-unlock').hidden && !fast) audio.seal?.();
    if (!fast) haptic(win ? [18, 22, 34] : [18, 10, 26], 1);
    fast = true; wake = []; scr.classList.add('done'); focusMain();

    // 보스 격파/승리 해금 축하 카드 + 보너스패 자동 뽑기 + 부적 뽑기/굿당 영구강화 자동 안내 (초보 배려, 언제든 ✕/ESC 스킵 가능)
    if (window.__HOLD__ !== true && !document.hidden && !autoPopCancelled && live() && !picking() && !$('dialog[open]')) {
      if (win && (g.yeomraP2?.stage === 'shatter' || g.trueYeomraP2?.stage === 'defeated' || m.stake)) {
        await showVictoryBanner(g, m, won, live);
        if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
      }
      if (m.fresh.length) {
        await new Promise((r) => setTimeout(r, 420 / spd()));
        if (!autoPopCancelled && live() && !picking() && !$('dialog[open]') && !$('.rs-open', scr)) {
          await new Promise((done) => greet(m.fresh, true, done));
        }
        if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
      }
      if (win) {
        await autoOpenPostBossRewards(live);
      }
    }
  }
}

/** 보스 격파 후 스코어·해금 축하 오버레이 (확확 넘어가지 않고 뿌듯하게 확인 후 진행) */
function showVictoryBanner(g, m, won, live) {
  return new Promise((resolve) => {
    const scr = $('#scr-result');
    if (!live() || !scr) return resolve();
    const isTrue = g.trueYeomraP2?.stage === 'defeated';
    const isY1 = g.yeomraP2?.stage === 'shatter';
    const head = isTrue ? '진(眞) 염라대왕 격파!!' : isY1 ? '염라대왕 1차 격파!!' : '백귀야행 완전 제패!!';
    const items = [];
    if (won > 0) items.push(`<li><i class="ic ic-cards"></i>최고 점수 <b>${fmt(won)}점</b></li>`);
    if (m.gained > 0) items.push(`<li><i class="ic ic-pouch"></i>시주함 적립 <b>+${fmt(m.gained)}냥</b></li>`);
    if (m.merit > 0) items.push(`<li><i class="ic ic-seal"></i>획득 공덕 <b>+${fmt(m.merit)}</b></li>`);
    if (m.stake) items.push(`<li class="unlock"><i class="ic ic-crown"></i><b>저승 ${m.stake}단계</b> 해금!</li>`);
    if (m.fresh?.length) items.push(`<li class="unlock"><i class="ic ic-crown"></i>새 몸주신 <b>${m.fresh.map((x) => x.name).join(', ')}</b> 해금!</li>`);
    if (bonusOpen(meta) && (freshShelf(meta) || onSale(meta).length > 0)) items.push(`<li class="unlock"><i class="ic ic-cards"></i>무료 <b>보너스패 자동 뽑기</b> 대기 중!</li>`);
    if (lockedList().length > 0 && meta.vault >= DRAW_COST) items.push(`<li class="unlock"><i class="ic ic-pouch"></i><b>부적 뽑기</b> 가능!</li>`);
    if (canAffordPerma()) items.push(`<li class="unlock"><i class="ic ic-seal"></i><b>굿당 영구강화</b> 가능!</li>`);

    const ov = el('div', 'rs-open rs-boss-win');
    const fx = attachGachaVfx(ov, { rarity: 3, cx: 640, cy: 310 });
    fx.burst();
    const panel = el('div', 'frame rbw-card', `
      <em class="rbw-kicker">${isTrue ? '무간 지옥 최종 승리' : '보스 제패 보상'}</em>
      <h2>${head}</h2>
      <ul class="rbw-list">${items.join('')}</ul>
      <button type="button" class="btn btn-gold rbw-ok">보상 확인하고 계속 ▶</button>
    `);
    ov.appendChild(panel);
    scr.appendChild(ov);
    audio.unlockFx?.();
    audio.gong?.(2);
    const btn = $('.rbw-ok', ov);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      fx.stop();
      ov.remove();
      resolve();
    };
    btn.addEventListener('click', (ev) => { ev.stopPropagation(); audio.ui?.(); close(); });
    ov.addEventListener('pointerdown', (ev) => { if (ev.target === ov) { ev.stopPropagation(); close(); } });
    setTimeout(() => btn?.focus({ preventScroll: false }), 120);
  });
}

/** 보스 격파 후 무료 보너스패 자동 뽑기 → 부적 뽑기 → 굿당 영구강화 순차 자동 팝업 (✕/ESC로 언제든 스킵 가능) */
async function autoOpenPostBossRewards(live) {
  if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
  if (bonusOpen(meta) && (freshShelf(meta) || onSale(meta).length > 0)) {
    await openBonus({ autoPick: true });
    if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
    drawBonusBtn(); renderShrine();
  }
  if (lockedList().length > 0 && (meta.vault || 0) >= DRAW_COST) {
    await openShrineAsync({ manage: false, refresh: () => renderShrine() });
    if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
    renderShrine();
  }
  if (canAffordPerma()) {
    await openPermaAsync();
    if (autoPopCancelled || !live() || picking() || $('dialog[open]')) return;
    renderShrine();
  }
  focusMain();
}
/** 정한 판에서 부적을 맡지 않는 까닭. 외운 시드로 원하는 부적을 다음 판에 꼭 만나는 길을 막는다 */
const noKeep = (g) => (g.mode === 'daily' ? '오늘 다시 친 판에서는 맡길 수 없다' : '시드 판에서는 맡길 수 없다');
/** 늦게 쓰러진 백귀가 위. 같은 때 쓰러졌으면 보스, 그다음은 쓰러지기 전에 쥔 냥이 많은 놈. 차례 기록(fell)이 없는 옛 저장본은 파산과 보스를 앞세운다 */
const lateFall = (a, b) => (b.fell || 0) - (a.fell || 0) || (b.state === 'pasan') - (a.state === 'pasan') || !!b.bossId - !!a.bossId || (b.bossRound || 0) - (a.bossRound || 0) || (b.fellNyang || 0) - (a.fellNyang || 0) || b.tier - a.tier;
const mvpName = (t) => { const d = TALISMAN_BY_ID[t.id]; return `${t.last?'마지막 판':'보유 부적 누적 1위'} <b class="r${d.rarity}">${d.name}</b>`; };
/** 할머니가 주인공 부적을 맡아 두는 장면 */
function keepCard(t, keep) {
  const k = el('div', 'frame rs-keep'), v = Math.round(t.gain || 0); k.appendChild(el('img')).src = FACE.laugh; k.appendChild(talismanCard({ id: t.id, ed: t.ed }, { size: 'm' }));
  k.appendChild(el('div', '', `<h4>${mvpName(t)}</h4>${v ? `<p>${t.last ? '마지막 스톱' : '스톱 때 쌓인 차이'} <strong>+${fmt(v)}점</strong></p>` : ''}<q>${!keep ? '패를 알고 친 판이구나. 이건 맡아 줄 수 없다.' : keep === t.id ? '맡아 두마. 다음 도전 첫 굿당에서 반값이란다.' : `신물은 밤이 새면 흩어진다. ${josa(TALISMAN_BY_ID[keep].name, '은', '는')} 다음 도전 첫 굿당에서 반값이란다.`}</q>`)); return k;
}
/** 새로 열린 몸주신을 크게 알린다. 누르면 닫히고, 여럿이면 차례로 나온다. 단추 줄은 덮지 않아, 누르면 남은 알림까지 접고 그 단추가 듣는다 */
let godAt = 0; // 첫 알림이 뜬 때
$('#result-menu').addEventListener('click', () => $$('.rs-god').forEach((x) => (x._close ? x._close() : x.remove())), true);
function greet(list, first = true, onDone = null) {
  if (first) godAt = performance.now();
  const [g, ...rest] = list, scr = $('#scr-result'), big = el('div', 'rs-open rs-god'), c = el('div', 'gd-card frame sel'); c.appendChild(guardianPic(g)); c.appendChild(el('span', 'gd-name', g.name)); c.appendChild(el('span', 'gd-sub', '새 몸주신'));
  const fx = attachGachaVfx(big, { rarity: 3, cx: 460, cy: 360 }); fx.burst();
  big.appendChild(c);
  big.appendChild(el('div', 'frame rs-god-txt', `<h3>새 몸주신이 찾아왔다</h3><b class="nm">${g.name}</b>${dealHtml(g)}<em>해낸 일: ${g.unlockText}<br>다음 판부터 모실 수 있다.</em>`)); scr.appendChild(big);
  (audio.unlockFx || audio.jackpot).call(audio); flash(); vfx.ring?.(420, 360, 280, 'gold'); vfx.burst(420, 360, 28, 'coin', 26);
  let closed = false;
  const close = () => { if (closed) return; closed = true; fx.stop(); if (big.isConnected) big.remove(); if (rest.length) greet(rest, false, onDone); else { focusMain(); onDone?.(); } };
  big._close = close;
  const born = performance.now(); big.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); close(); /* 단추를 누르려던 순간에 덮였으면 그 누름을 삼키지 않고 아래 단추에 넘긴다 */ if (ev.isTrusted && performance.now() - born < 450 && !$('.rs-open', scr)) document.elementFromPoint(ev.clientX, ev.clientY)?.closest('#scr-result .btn')?.click(); }); setTimeout(close, 7000 / spd());
}
function pour(v) { const b = lrect($('.rs-box .ic')); const n = Math.min(26, 8 + Math.floor(Math.log10(v + 1) * 3)); for (let i = 0; i < n; i++) vfx.stream('coin', { x: 440 + (i * 97) % 400, y: 500 + (i * 41) % 46 }, { x: b.cx, y: b.cy }, { delay: i * 26, dur: 600, size: 22, tint: 'gold', bend: 0.12, clear: { rx: 40, ry: 26, dy: 0 }, onDone: () => audio.coin(i * 3) }); }
/** 두루마리 뒤에서 터지는 것처럼, 두루마리가 펼쳐진 자리의 이펙트를 잘라 낸다. 돌려주는 함수를 부르면 되돌린다 */
function behindScrolls() {
  const fx = $('#fx'), hole = ['#result-stats', '#result-top', '#result-hot', '#result-deeds'].map((q) => { const e = $(q); return `M${e.offsetLeft} ${e.offsetTop}h${e.offsetWidth}v${e.offsetHeight}H${e.offsetLeft}Z`; });
  fx.style.clipPath = `path(evenodd, 'M0 0H1280V720H0Z${hole.join('')}')`; return () => { fx.style.clipPath = ''; };
}
async function fireworks(live) {
  const back = behindScrolls(), end = performance.now() + 2700, t = setInterval(() => { if (live() && performance.now() < end) return; clearInterval(t); back(); }, 100); // 마지막 동전이 사라지거나 화면을 떠날 때까지
  const L = $('#result-hot').hidden && $('#result-deeds').hidden ? [[190, 96], [286, 150], [120, 128]] : [[352, 84], [306, 236], [400, 150]]; // 왼쪽 위에 칸이 있으면 그 옆에서 터진다
  for (const [x, y] of [L[0], [1090, 90], L[1], [994, 144], L[2], [1160, 134]]) { if (!live()) return; audio.fireworkPop?.(); vfx.explosion(x, y, 220); vfx.ring?.(x, y, 220, 'gold'); vfx.burst(x, y, 16, 'coin', 24); await new Promise((r) => setTimeout(r, 260 / spd())); }
}
function focusMain() { const q = $('#btn-quick-again'), b = bonusFirst() && !$('#btn-result-bonus').hidden ? $('#btn-result-bonus') : (q && !q.hidden ? q : $('#btn-again')); /* 돈을 쓰는 단추에는 먼저 서지 않는다 */ b.focus({ preventScroll: true }); }

// 리본 그림이 생기면 바탕의 리본 대신 쓴다
{ const im = new Image(); im.onload = () => { $('#result-ribbon').style.backgroundImage = `url('${im.src}')`; $('#scr-result').classList.add('art'); }; im.src = 'assets/ui/ribbon_win.png'; }

$('#scr-result').addEventListener('pointerdown', (ev) => { if (!ev.target.closest('.btn')) skipResult(); });
$('#scr-result').addEventListener('pointermove', () => $('#scr-result').classList.remove('keys'));
window.addEventListener('keydown', (ev) => {
  if (ev.code === 'Tab' && !$('#scr-result').hidden) $('#scr-result').classList.add('keys');
  if ($('#scr-result').hidden || picking() || $('dialog[open]')) return;
  if (ev.code === 'KeyR' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { if (window.__REPLAYING__) { toast('리플레이 중에는 하단 종료 단추로 나가 주세요', 2000); return; } if (performance.now() - openedAt > 350) quick(); return; }
  if (ev.code === 'KeyC' && !ev.repeat && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { if ($('#btn-copy').classList.contains('on')) copyResult(); return; }
  if (ev.code === 'Escape') { // 열린 창 → 부적 쪽지 → 아직 펼쳐지는 결과를 차례로 정리하고, 더 닫을 것이 없으면 타이틀로 간다
    ev.preventDefault(); ev.stopImmediatePropagation(); if (ev.repeat || performance.now() - openedAt < 350) return;
    const o = $('.rs-open, .rs-cloth', $('#scr-result')), tip = $('#tali-tip'); if (o) o.dispatchEvent(new Event('pointerdown')); else if (tip && !tip.hidden) hideTalismanTip(); else if (!skipResult() && !window.__REPLAYING__) $('#btn-to-title').click(); return;
  }
  if (ev.code === 'Space') { ev.preventDefault(); if (ev.repeat || performance.now() - openedAt < 800) return; const o = $('.rs-open, .rs-cloth'); if (o) o.dispatchEvent(new Event('pointerdown')); else skipResult(); return; } // 스페이스는 재촉만 한다. 단추는 엔터나 클릭으로 누른다
  if (ev.code === 'Enter' && ev.repeat) { ev.preventDefault(); return; }
  if (ev.code === 'Enter') { const o = $('.rs-open, .rs-cloth'); if (o?.matches('.rs-god') && performance.now() - godAt < 900 && document.activeElement?.closest('#result-menu')) return; /* 단추를 누르려던 엔터는 그 단추가 듣는다 */ if (o) { ev.preventDefault(); o.dispatchEvent(new Event('pointerdown')); return; } if (skipResult()) ev.preventDefault(); return; }
  moveFocus(ev, $('#scr-result'));
});
window.addEventListener('keyup', (ev) => { if (ev.code === 'Space' && !$('#scr-result').hidden && !$('dialog[open]') && document.activeElement?.closest('#scr-result')) ev.preventDefault(); }); // 떼는 순간에 단추를 누르는 브라우저도 있다
/** 친구와 견줄 글. 같은 판인지 알 수 있게 날짜나 시드를 앞에 둔다. 오늘의 도전은 패를 알고 다시 친 판인지도 밝힌다 */
export function resultText(g = game) {
  const s = g.summary(), st = s.stats, top = topScore(st), m = settle(g, s), daily = g.mode === 'daily', endless = g.mode === 'endless', where = g.round >= CFG.finalRound ? '결승' : g.hunt ? `${Math.max(1, g.handNo)}번째 판` : `${Math.max(1, g.round)}라운드`, [, y, mo, d] = g.seed.match(/(\d{4})(\d\d)(\d\d)$/) || [];
  const end = s.win ? '백귀야행 제패' : `${where}에서 ${/엎고/.test(s.reason) ? '퇴장' : s.cause?.type === 'dawn' ? '탈락' : '파산'}`;
  return ['할머니의 비밀 화투방', daily ? `오늘의 도전 ${d ? `${y}년 ${+mo}월 ${+d}일` : g.seed} · ${m.fixed ? '다시 친 판' : '첫 판'}` : `${endless ? '무한 백귀야행 · ' : ''}시드 ${g.seed} · ${guardianOf(s.guardian).name}${g.stake ? ` · 저승 ${g.stake}단계` : ''}`,
    `${endless && s.loop ? `${s.loop}회 제패` : `${s.rank}위 / 100인`} · ${end}`, `${top.v || !top.lost ? `최고 점수 ${fmt(top.v)}점${goText(top.go)}` : `못 거둔 점수 ${fmt(top.lost)}점${goText(top.lostGo)}`} · 파산시킨 백귀 ${fmt(st.bankrupt)}명`, m.mvp ? `주인공 부적 ${TALISMAN_BY_ID[m.mvp.id].name}` : ''].filter(Boolean).join('\n');
}
/** 클립보드에만 담는다. 바깥으로 보내지 않는다 */
async function copyResult() {
  const ok = await copyText(resultText());
  if (ok) audio.seal?.(); else audio.deny(); toast(ok ? '결과를 복사했다. 친구에게 붙여 넣어라' : '이 창에서는 복사할 수 없다', 2200);
}
$('#btn-jr-end').addEventListener('click',()=>openJournal());
$('#btn-copy').addEventListener('click', copyResult);
const leave = (fn) => () => { audio.ui(); seq++; skipResult(); hideTalismanTip(); fn(); };
/** 고르지 않고 곧바로. 같은 몸주신, 같은 저승 단계, 새 패 */
let openedAt = 0, menuShownAt = Infinity; const quick = leave(() => { if (window.__REPLAYING__) return; haptic(14); if (game?.taboo) { startTaboo(game.taboo); return; } startRun(game?.mode || 'normal',null,game); });
const replayBlocked = () => { if (!window.__REPLAYING__) return false; toast('리플레이 중에는 하단 종료 단추로 나가 주세요', 2000); return true; };
const resultGuarded = () => !QA && !window.__REPLAYING__ && performance.now() - menuShownAt < 280;
$('#btn-quick-again').addEventListener('click', () => { if (replayBlocked() || resultGuarded()) return; quick(); });
$('#btn-again').addEventListener('click', async () => { if (replayBlocked() || resultGuarded()) return; haptic(12); if (game?.taboo) { quick(); return; } if (game && game.mode === 'daily') { quick(); return; } audio.ui(); autoPopCancelled = true; skipResult(); hideTalismanTip(); if (!(await enter(game ? game.mode : 'normal'))) focusMain(); });
$('#btn-same-seed').addEventListener('click', () => {
  if (replayBlocked()) return;
  leave(() => {
    if (game?.taboo) {
      startTaboo(game.taboo, game.seed, game._fairChallenge ? { fair: true, goal: safePosInt(game._challengeGoal) } : null);
    } else if (game?._fairChallenge) {
      startChallenge({
        seed: game.seed,
        guardian: game.guardian,
        stake: game.stake,
        pact: game.pact?.id || 'none',
        goal: safePosInt(game._challengeGoal),
        ver: RULE_VER,
        fair: true,
      });
    } else {
      startRun(game.mode, game.seed, game);
    }
  })();
});
$('#btn-to-title').addEventListener('click', () => { if (replayBlocked() || resultGuarded()) return; leave(() => openTitle())(); });
/** 첫 런을 마친 정산에서 보너스패 가게가 처음 열린다 */
function drawBonusBtn() { const on = bonusOpen(meta), b = $('#btn-result-bonus'), c = $('#result-menu').classList; b.hidden = !on; c.toggle('has-bonus', on); c.toggle('first', on && bonusFirst()); if (on) b.innerHTML = bonusFirst() ? '보너스패 선물<small>한 장 무료 선택</small>' : bonusBtn(); }
$('#btn-result-bonus').addEventListener('click', async () => { if (replayBlocked()) return; audio.ui(); autoPopCancelled = true; skipResult(); hideTalismanTip(); await openBonus(); if ($('#scr-result').hidden) return; drawBonusBtn(); renderShrine(); focusMain(); });
$('#btn-result-perma').addEventListener('click', () => { if (replayBlocked()) return; audio.ui(); autoPopCancelled = true; skipResult(); openPerma(); });
