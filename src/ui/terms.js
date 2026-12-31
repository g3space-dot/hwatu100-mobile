// 용어 풀이 — 화투를 모르는 사람도 읽게, 설명 속 말에 점선을 긋고 한 줄 뜻을 붙인다.
//   termify(요소)      그 요소 안의 용어를 제자리에서 감싼다. 글자 폭은 그대로다
//   termify(글)        용어에 밑줄을 그은 HTML. 마우스를 올리면 뜻이 뜬다. { focus: true } 면 자판·패드로도 고를 수 있다
//   termList(글, n)    글에 나온 용어의 뜻을 n개까지 펼친 HTML. 마우스가 들어갈 수 없는 쪽지에 쓴다
//   explain(쪽지, n)   이미 띄운 쪽지의 설명(.tt-desc)에 밑줄을 긋고 아래에 뜻을 펼친다
//   noted(글, n)       밑줄과 풀이를 한 번에
//   termsIn(글)        글에 나온 용어의 이름
import { $, $$, el, stage, meta, saveMeta, game } from '../core.js?v=r313';
import { CFG } from '../engine.js?v=r313';
import { CHAIN } from '../data/bonus.js?v=r313';
import * as RD from '../data/relics.js?v=r313';
import { BOSSES } from '../data/ghosts.js?v=r313';

/** 지금 치는 판의 피박 기준. 판 밖이면 첫 판의 기준만 안다 */
const pibakNow = () => { const p = game?.pan; return p && p.phase !== 'ended' && !p.result && game.piBakLine ? game.piBakLine() : 0; };
/** [말, 뜻(그때그때 달라지면 함수), 같은 말, 갈래]. 수치는 엔진 설정을 따라간다 */
const LIST = [
  ['열끗', '새·짐승·물건이 그려진 패. 5장부터 점수(열끗 세트면 3장)', [], '패'],
  ['홑피', '피 한 장으로 세는 보통 피', [], '패'],
  ['쌍피', '한 장이 피 두 장 몫을 하는 패', [], '패'],
  ['국진', '9월 열끗. 열끗과 쌍피 가운데 나은 쪽으로 친다', [], '패'],
  ['비광', '12월 광. 삼광에 끼면 3점이 2점이 된다', [], '패'],
  ['비띠', '12월 띠. 홍단·청단·초단에 못 낀다', [], '패'],
  ['신줏단지', '굿당 마지막 칸. 부적 단지는 항상 후보, 비법 단지는 더 배울 수 있는 비법이 3종 이상, 요괴 단지는 주머니에 빈칸이 있을 때 후보다. 후보마다 확률이 같다', [], '돈'],
  ['요괴패', '주머니에 품어 판마다 손에 드는 패', [], '패'],
  ['보너스패', '내면 능력이 터지고 또 내는 피. 내가 모은 것은 첫 손이나 뒤집는 패에서 운으로 나온다', [], '패'],
  ['길잡이패', '도전마다 모은 길잡이패 중 한 장을 뽑아 매판 첫손에 준다. 내면 더미에서 같은 묶음 한 장의 피를 불러온다', [], '패'],
  ['연쇄', '보너스 한 번에 패가 저절로 나가고, 뽑히고, 뒤집히며 이어지는 것. 한 번 움직이면 1연쇄', [], '패'],
  ['묶음', () => {
    const steps=CHAIN.sets.map(([k,v])=>k+'장 '+v+'회').join(' · ');
    return '같은 갈래 보너스패와 부적을 함께 센다. 일반 연쇄 부적은 조합(같은 묶음 2장+ 또는 갈래 3세트) 성립 시 연쇄가 열리며, 단독 연쇄 부적(극희소)만 혼자서 1회 발동한다. 보너스패 기본 '+CHAIN.earMin+'회 · 조합 강화: '+steps+'.';
  }, [], '패'],
  ['저주패', '짝도 점수도 없이 손을 막는 패', [], '패'],
  ['나다', () => `점수를 채워 판을 끝낼 수 있게 되다. 나는 ${CFG.stopScore}점, 백귀는 ${CFG.ghostStopScore}점부터`, ['나려면', '날 자격', '먼저 나면', '먼저 났', '먼저 난', '먼저 날', '났을 때'], '족보'],
  ['족보', '모으면 점수가 나는 패 묶음', [], '족보'],
  ['단', '정해진 띠 석 장. 홍단·청단·초단', [], '족보'],
  ['삼광', '광 석 장에 3점. 비광이 끼면 비삼광, 2점', [], '족보'],
  ['사광', '광 넉 장에 4점', [], '족보'],
  ['오광', '광 다섯 장 모두. 15점', [], '족보'],
  ['고도리', '2·4·8월의 새 석 장에 5점', [], '족보'],
  ['홍단', '1·2·3월 붉은 띠 석 장에 3점', [], '족보'],
  ['청단', '6·9·10월 푸른 띠 석 장에 3점', [], '족보'],
  ['초단', '4·5·7월 띠 석 장에 3점', [], '족보'],
  ['멍따', '열끗을 7장 이상 모음. 배수 2배', [], '족보'],
  ['백피', '피를 100장 이상 모음', [], '족보'],
  ['강탈', `남이 먹은 피를 뜯어 온다. 그대로 내 점수다. 한 장도 못 뜯으면 이번 판에 +${CHAIN.dryPlus}배`, [], '강탈'],
  ['전원 강탈', `산 백귀 모두에게서 한꺼번에 피를 뜯기. 피·광·월 갈래를 모아 터지는 강탈은 한 장도 못 뜯어도 +${CHAIN.dryPlus}배가 없다`, [], '강탈'],
  ['쪽', '짝 없이 낸 패를, 뒤집은 패로 바로 먹기', [], '강탈'],
  ['따닥', '바닥에 같은 달 두 장이 있을 때 셋째를 내고 넷째까지 뒤집어 네 장을 먹고 상대마다 피 1장씩 받는다. 뻑이 아닌 바닥 석 장 이상을 한 장으로 먹어도 같다. 연속 가산은 없고 마지막 차례에는 패만 먹는다', [], '강탈'],
  ['뻑', '같은 달 석 장이 바닥에 묶여 버린 것. 첫 차례에 뻑이 나면 살아 있는 상대마다 3점 값의 냥을 즉시 받는다. 한 판에 세 번 싸면 7점', [], '강탈'],
  ['폭탄', '같은 달 석 장(폭탄 세트는 두 장)을 함께 낸다. 바닥 짝이 두 장이면 하나를 직접 고른다. 자동 연계는 그때 점수가 더 높은 한 장을 먹는다. 폭탄은 세 번까지 ×2씩, 최대 ×8이다. 같은 달 흔들기와 중복되지 않는다', [], '강탈'],
  ['헛패', '폭탄으로 한 장보다 더 낸 수만큼 받는 패. 내면 덱만 한 장 뒤집는다', [], '강탈'],
  ['판쓸', '바닥패를 남김없이 먹는 싹쓸이. 피가 있는 생존 상대 모두에게서 피를 뺏는다', ['싹쓸이'], '강탈'],
  ['흔들기', '같은 달 석 장을 쥐고 시작. 배수 2배', [], '강탈'],
  ['흔든 판', '흔들기가 걸린 판', [], '강탈'],
  ['탈락', '백귀가 이번 판에서 빠지는 것. 파산하거나 난투에서 지거나 부적 효과로 탈락한다.', [], '강탈'],
  ['원귀', '쓰러졌다가 빚을 내 돌아온 백귀. 새 밑천을 들고 와 다시 털 수 있다', [], '강탈'],
  ['피박', () => { const n = pibakNow(); return `피로 점수를 냈을 때만. 피가 ${n || CFG.pibakPi}장도 안 되는 백귀는 2배로 낸다. 백귀가 줄수록 기준도 오른다${n ? `. 지금 ${n}장` : ''}. 백귀가 피로 나면 나도 ${CFG.pibakPi}장부터 면한다`; }, [], '돈'],
  ['광박', '광으로 점수를 냈을 때, 광이 한 장도 없는 백귀는 2배로 낸다', [], '돈'],
  ['고박', `고 뒤 점수를 더 못 올리면 빈손이다. 이승 일반판에선 마지막 고를 부른 백귀가 지면 내 몫까지 낸다. 저승길·오늘의 도전에서 내가 나면 고를 부른 백귀 모두 고박이다`, [], '돈'],
  ['나가리', '아무도 나지 못하고 패가 떨어진 판. 다음 판이 두 배가 되고, 이어지면 더 분다', [], '족보'],
  ['총통', `첫 손에 같은 달 넉 장. ${CFG.instantPts}점을 받고 바로 고냐 스톱이냐를 고른다`, [], '족보'],
  ['반죽음', '스톱 한 번에 가진 냥의 절반 이상 털리고도 살아남은 백귀', [], '돈'],
  ['독박', `내 고 뒤 백귀가 먼저 나면 2배. 염라가 시킨 고는 제외한다. 이승 일반판은 백귀가 고를 부르면 내 독박이 풀린다. 부자면 가진 냥의 ${Math.round(1 / CFG.dokbakShare)}분의 1`, [], '돈'],
  ['빚쟁이', `${CFG.debtors?.findIndex((v) => v > 0) || 2}라운드부터 빚에 쪼들린 가난한 백귀. 지갑이 얇아 조금만 따도 파산한다`, [], '돈'],
  ['넘친 점수', CFG.spillMax ? `백귀들의 지갑보다 더 딴 점수. 2배, 4배로 넘칠 때마다 다음 굿당의 공짜 리롤과 변형 기운이 번갈아 붙는다. 크게 넘치면 공덕도 받는다` : `남은 백귀를 모두 파산시키고도 남은 점수. 필요한 점수의 10배, 100배로 뛸 때마다 공덕 +${CFG.overMerit}, 한 런에 ${CFG.overMax}까지`, [], '돈'],
  ['복전', '부적·비법·단지를 사는 돈. 매 판 5개, 이기면 3개 더. 요괴패·덱 손질·리롤·합굿·자릿세는 냥으로 낸다', [], '돈'],
  ['자릿세', '다음 판 1,000점 값. 점당 4냥이면 4,000냥이다. 첫판과 연장은 무료. 보유금과 무관하며 할인은 적용된다', [], '돈'],
  ['점당 냥', '점수 1점마다 백귀 한 명이 내는 냥', ['점당'], '돈'],
  ['시주함', '죽어도 남는 냥. 부적 뽑기와 굿당 등장 빈도 조절에 쓴다', [], '돈'],
  ['광팔이', '손에 든 광을 팔고 광값을 한 번 받아 다음 판으로 간다. 첫 판과 결승은 제외', [], '돈'],
  ['끝자리', '지난 판에 지거나 비기거나 광을 팔면 앉는 자리. 보통은 진 뒤에만 광을 판다. 금두꺼비·광팔이 승부부·광팔이 세트가 있으면 첫 판과 결승 외에는 팔 수 있다', [], '돈'],
  ['광값', '광 장수와 관계없이 한 번 받는 이번 판의 판매 금액', [], '돈'],

  ['공덕', '냥과 따로 쌓이는 점수. 무당 굿당에서 영구 강화를 올린다', [], '돈'],
  ['봉인', '그 달의 패를 덱에서 모두 뺀다. 굿당의 귀신 덱 압축으로 한다', [], '굿당'],
  ['갈래', `피·띠·광처럼 힘이 통하는 부적 무리.${RD.SETS ? ` ${RD.SV?.피?.n || 3}장을 모으면 판의 룰이 하나 바뀐다` : ''}`, [], '굿당'],
  ['2장째', '같은 갈래 부적을 모은 수. 한 갈래로 모으면 힘이 맞물린다', [], '굿당'],
  ['운수 월', '판마다 하나 뽑히는 달. 세시 부적이 쓴다', [], '굿당'],
  ['신물', '짝 부적 둘을 합쳐 만든 부적', [], '굿당'],
  ['합굿', '짝이 맞는 부적 둘을 신물 하나로 합치기. 두 힘이 남고 칸이 하나 빈다', [], '굿당'],
  ['금박', '금을 입힌 부적. 점수를 더 얹는다', [], '굿당'],
  ...(CFG.spillEd ? [['변형 기운', `금박·오방빛·주사가 더 잘 나오는 기운. 하나마다 확률 +${Math.round(CFG.spillEd * 100)}%. 다음 굿당에서만 듣는다`, [], '굿당']] : []),
  ['오방빛', '부적의 본래 효과와 별개로 배수에 4를 더한다. 3배라면 7배가 된다. 부적이 잠들면 오방빛도 쉰다', ['홀로그램'], '굿당'],
  ['주사', '붉은 주사를 바른 부적. 배수를 더 곱한다', [], '굿당'],
  ['몸주신', '판을 시작할 때 모시는 신. 덤과 대가가 있다', [], '굿당'],
  ['저승 단계', '백귀야행을 제패하면 하나씩 열리는 더 독한 판. 공덕을 더 준다', [], '굿당'],
  ['비법 단', '같은 비법을 배운 횟수. 오를수록 세다', [], '굿당'],
  ['연장', `결승에서 백귀가 남으면 더 치는 판. ${CFG.overtimeMax}번까지`, [], '굿당'],
  ...(CFG.aweMax > 0 ? [['기세', `결승에서 내 점수에 백귀들이 눌린 것. 모두 파산시킬 점수의 ${Array.from({ length: CFG.aweMax }, (_, k) => (CFG.aweFrom * CFG.aweStep ** k).toLocaleString('ko-KR')).join('배, ')}배에 이르면 한 단씩 오른다. 백귀 한 명당 스톱 확률이 각각 ${CFG.aweX.slice(1).map(x=>Math.round((1-x)*100)+'%').join('·')} 줄어든다. 그 판의 예상 패배율에 이미 반영된다`, [], '굿당']] : []),
  ['명부 소각', `저승사자의 룰. ${(BOSSES.find((b) => b && b.id === 'reaper')?.ruleDesc || '').replace('. (', '(')}`, [], '강탈'],
  ['견제', '백귀가 노리는 패를 먼저 먹어 족보 깨기', [], '강탈'],
  ['깨짐', '노리던 패를 내가 먼저 먹어, 백귀가 모으던 족보를 버린 것', [], '강탈'],
  ['고수', '비싼 패와 제 족보부터 챙기는 백귀. 서툰 놈이 먼저 떨어져, 뒤로 갈수록 고수가 남는다', [], '강탈'],
  ['스톱 예고', '날 점수를 채운 백귀에게 뜨는 붉은 표시. 내가 고를 외친 뒤에는 예고 없이 멈춘다', [], '강탈'],
  ['쉼', `족보가 깨진 백귀가 ${CFG.rivalStun}차례 쉬는 것. 내가 고를 외치면 바로 깨어난다`, [], '강탈'],
  ['시드', '판을 정하는 글자. 같으면 패도 같다', [], '굿당'],
];
const say = (t) => (typeof t === 'function' ? t() : t);
export const TERMS = Object.fromEntries(LIST.map(([k, text, alt, group]) => [k, { get text() { return say(text); }, alt, group }]));
const BY = {}; for (const [k, , alt] of LIST) for (const w of [k, ...alt]) BY[w] = k;
const of = (w) => BY[w] || (/^저승/.test(w) ? '저승 단계' : /단$/.test(w) ? '비법 단' : '2장째'); // '3장째'·'2단'처럼 숫자가 달라도 같은 말이다
const SIDE = '(?<=^\\s*|[^가-힣\\s]\\s*|뒤집어 )'; // '어느 쪽이'·'나은 쪽'의 쪽은 화투의 쪽이 아니다. 글머리나 가운뎃점 뒤에 홀로 선 것만 잡는다. 홀로 선 '나다'도 '나(이)다'라서 잡지 않는다
const PAT = { '저승 단계': '저승 (?:\\d)?단계', '2장째': '\\d+장째', '비법 단': '비법 단(?!지)|\\d+단(?!계)', 나다: '(?!)', 쪽: SIDE + '쪽(?![가-힣])|' + SIDE + '쪽(?=[이을은과]([^가-힣]|$))', 단: '(?<!한 |\\d)단(?=\\s*[×·,]| 한 벌|[은이을의](?![가-힣])|에는)' };
// 낱말 가운데 낀 글자(왼쪽·쪽빛)나 부적 이름(봉인 항아리 부적, 고도리 향로)은 건드리지 않는다
// 잠긴 부적의 봉인(봉인을 푼다)은 달을 봉인하는 것과 다른 말이다
// 차용증의 빚쟁이는 냥을 떼어 가는 쪽이라 다른 말이다
const TAIL = { 빚쟁이: '(?!가 먼저| 몫)', 봉인: '(?! 항아리|된 부적|을 [푼풀깨]|이 풀)', 고도리: '(?! 향로| 새)', 비띠: '', 주사: '(?!위)' };
const RX = new RegExp('(?<![가-힣])(?:' + Object.keys(BY).sort((a, b) => b.length - a.length).map((w) => PAT[w] || w + (TAIL[w] || '')).join('|') + ')', 'g');
const parts = (html) => String(html).split(/(<[^>]*>)/);

/** 글에 나온 용어. 나온 차례대로 한 번씩 */
export function termsIn(html) { const out = []; for (const p of parts(html)) if (p[0] !== '<') for (const m of p.matchAll(RX)) if (!out.includes(of(m[0]))) out.push(of(m[0])); return out; }
/** 용어마다 처음 나온 자리에만 밑줄을 긋는다 */
export function termify(html, { focus = false, skip = [] } = {}) {
  if (html == null) return ''; if (html instanceof Element) return termifyNode(html, { focus, skip });
  const seen = new Set(skip), tag = focus ? 'button' : 'span';
  // 이미 감싼 글을 다시 받아도 겹치지 않는다
  for (const m of String(html).matchAll(/data-term=.([^"]+)./g)) seen.add(m[1]);
  return parts(html).map((p, i, all) => (p[0] === '<' || (i && all[i - 1].includes('class="term"')) ? p : p.replace(RX, (w) => { const k = of(w); if (seen.has(k)) return w; seen.add(k); return `<${tag}${focus ? ' type="button" aria-expanded="false"' : ''} class="term" data-term="${k}">${w}</${tag}>`; }))).join('');
}
/** 요소를 받으면 그 안의 글자만 제자리에서 감싼다. 단추 같은 다른 요소와 그 처리기는 그대로 남고, 여러 번 불러도 겹치지 않는다 */
function termifyNode(box, { focus, skip }) {
  const seen = [...skip, ...[...box.querySelectorAll('.term')].map((n) => n.dataset.term)], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), list = []; while (w.nextNode()) if (!w.currentNode.parentElement.closest('.term')) list.push(w.currentNode);
  for (const n of list) { const ks = termsIn(n.data.replace(/</g, ' ')).filter((k) => !seen.includes(k)); if (!ks.length) continue; const t = document.createElement('template'); t.innerHTML = termify(n.data.replace(/&/g, '&amp;').replace(/</g, '&lt;'), { focus, skip: seen }); seen.push(...ks); n.replaceWith(t.content); }
  return box;
}
/** 풀이를 몇 번 보았는가(meta.termsMet). 세 번 볼 때까지는 처음 만난 말로 친다 */
const MET = 3, metAt = {}, fresh = (k) => ((meta.termsMet || {})[k] || 0) < MET;
function countMet() { const m = (meta.termsMet ||= {}), now = performance.now(); for (const n of $$('.term-list [data-t]')) { const k = n.dataset.t; if (now - (metAt[k] ?? -9e9) < 1500 || !n.offsetHeight) continue; metAt[k] = now; if (fresh(k)) m[k] = (m[k] || 0) + 1; } }
/** 글이 이미 제 입으로 풀어 준 말은 아래에 되풀이하지 않는다 */
const SAID = { 봉인: /통째로 봉인/ };
/** 글에 나온 용어의 뜻. 아직 낯선 말은 모두, 익은 말은 max 개까지만 */
export function termList(html, max = 9) { let old = 0; const all = termsIn(html).filter((k) => !(SAID[k]?.test(html))), news = all.filter(fresh).length, ks = all.filter((k) => fresh(k) || ++old + news <= max); if (!ks.length) return ''; setTimeout(countMet, 60); return `<div class="term-list">${ks.map((k) => `<div data-t="${k}"><b>${k}</b>${TERMS[k].text}</div>`).join('')}</div>`; }
/** 밑줄과 풀이를 한 번에. 작은 쪽지(손패·백귀)의 글을 그대로 넣으면 된다 */
export const noted = (html, max = 2) => termify(html) + termList(html, max);
/** 자리가 모자라면 풀이를 뒤에서부터 덜어 낸다. tall() 이 거짓이 될 때까지 */
export function trimTerms(box, tall) { const l = $('.term-list', box); while (l && l.isConnected && tall()) { l.lastElementChild?.remove(); if (!l.childElementCount) l.remove(); } }
export function explain(tip, max = 9) {
  const d = tip && $('.tt-desc', tip); if (!d || $('.term-list', tip)) return tip; const src = d.innerHTML, list = termList(src, max); if (!list) return tip;
  d.innerHTML = termify(src); d.insertAdjacentHTML('afterend', list); return tip;
}

/** 첫 굿당('shop')·첫 단지('jar')를 마쳤다고 적는다. 그 뒤로는 풀이를 짧게 보여 준다 */
export function termsDone(k) { const s = (meta.termsSeen ||= {}); if (s[k]) return; s[k] = 1; saveMeta(); }

// ── 뜻 쪽지 ── 떠 있는 창(dialog)은 맨 위층이라, 쪽지도 그 창 안에 띄운다
let tip = null, on = null;
function hide() { if (on) { on.setAttribute('aria-expanded', 'false'); on.removeAttribute('aria-describedby'); } on = null; if (tip) tip.hidden = true; }
function showTerm(n) {
  const T = TERMS[n.dataset.term]; if (!T) return; const host = n.closest('dialog') || stage; tip ||= el('div'); tip.id = 'term-tip'; tip.setAttribute('role', 'tooltip'); if (tip.parentNode !== host) host.appendChild(tip);
  if (on && on !== n) { on.setAttribute('aria-expanded', 'false'); on.removeAttribute('aria-describedby'); }
  on = n; n.setAttribute('aria-expanded', 'true'); n.setAttribute('aria-describedby', 'term-tip'); tip.innerHTML = `<b>${n.dataset.term}</b>${T.text}`; tip.hidden = false;
  const receipt = n.closest('.panend-panel');
  tip.classList.toggle('receipt-tip', !!receipt);
  const h = host.getBoundingClientRect(), r = n.getClientRects()[0] || n.getBoundingClientRect(), k = h.width / host.offsetWidth || 1, ox = host.clientLeft, oy = host.clientTop;
  const x = (r.left + r.width / 2 - h.left) / k - ox + host.scrollLeft, y = (r.top - h.top) / k - oy + host.scrollTop, w = tip.offsetWidth, t = tip.offsetHeight;
  // 수금 내역을 가리지 않게 창 옆의 빈 공간을 먼저 쓴다.
  if (receipt && host === stage) {
    const box = receipt.getBoundingClientRect();
    const left = (box.left-h.left)/k - ox - w - 12, right = (box.right-h.left)/k - ox + 12;
    if (left >= 4 || right+w+4 <= host.clientWidth) {
      tip.style.left = (host.scrollLeft + (left >= 4 ? left : right)) + 'px';
      tip.style.top = Math.max(host.scrollTop+4, Math.min(host.scrollTop+host.clientHeight-t-4, y+(r.height/k-t)/2)) + 'px';
      return;
    }
  }
  tip.style.left = Math.max(4, Math.min(host.clientWidth - w - 4, x - w / 2)) + 'px'; tip.style.top = (y - t - 6 > host.scrollTop ? y - t - 6 : y + r.height / k + 6) + 'px';
}
const at = (ev) => ev.target.closest?.('.term');
let held = null, sawPointer = false, openedBy = '';
document.addEventListener('pointerover', (ev) => { if (ev.pointerType === 'touch') return; const n = at(ev); if (n) { if (on !== n) { showTerm(n); openedBy = 'hover'; } } else if (on && document.activeElement !== on) hide(); });
document.addEventListener('focusin', (ev) => { const n = at(ev); if (n) { if (on !== n) { showTerm(n); openedBy = 'focus'; } } else hide(); });
document.addEventListener('focusout', (ev) => { if (at(ev)) hide(); });
document.addEventListener('close', hide, true);
document.addEventListener('pointerdown', () => { sawPointer = true; held = on; }, true);
document.addEventListener('pointercancel', () => { sawPointer = false; held = null; }, true);
// 누르거나 엔터를 쳐도 뜻이 뜬다. 뒤의 단추는 눌리지 않는다. 포인터·터치·키보드 모두 열림↔닫힘을 일관되게 토글한다.
document.addEventListener('click', (ev) => {
  const n = at(ev);
  const fromPointer = sawPointer;
  const prevHeld = held;
  sawPointer = false;
  held = null;
  if (n && n.tagName === 'BUTTON') {
    ev.stopPropagation();
    const shouldClose = fromPointer ? (on === n && prevHeld === n && openedBy !== 'hover') : (on === n);
    if (shouldClose) { hide(); openedBy = ''; }
    else { showTerm(n); openedBy = 'click'; }
    return;
  }
  if (on && !ev.target.closest?.('#term-tip')) { hide(); openedBy = ''; }
}, true);
// 화면이 다시 그려져 말이 사라지면 쪽지도 걷는다
new MutationObserver(() => { if (on && !on.isConnected) hide(); }).observe(stage, { childList: true, subtree: true });
/** 처음 치는 사람에게 꼭 필요한 열 마디 (놀이법에서 맨 먼저, 크게) */
export const FIRST = ['족보', '나다', '쌍피', '강탈', '쪽', '뻑', '폭탄', '흔들기', '피박', '자릿세'];
/** 갈래별로 모은 전체 풀이 (놀이법의 말 풀이 쪽) */
export const termGroups = () => [...new Set(LIST.map((x) => x[3]))].map((g) => [g, LIST.filter((x) => x[3] === g && !(RD.SETS && x[0] === '2장째')).map(([k, text]) => [k, say(text)])]);
