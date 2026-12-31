// 이어짐: 무엇이 일어나면(take) 무엇을 일으키는가(give)를 견주어 보너스패와 부적이 서로 부르는지 가린다. 화면을 모르는 순수한 규칙이라 시험이 바로 부른다.
// 정본은 데이터의 link 칸이다: { set: 묶음, take: [낱말], give: [낱말] }. 그 칸이 없는 보너스패만 when 과 do 에서 읽는다. 칸이 없는 부적은 지어내지 않고 말하지 않는다
import * as D from '../data/bonus.js?v=r334';
import { TALISMAN_BY_ID } from '../data/relics.js?v=r334';

const { BONUS_BY_ID } = D;
const ga = (s) => { const c = s.charCodeAt(s.length - 1) - 0xac00; return s + (c >= 0 && c < 11172 && c % 28 ? '이' : '가'); }; // granny.js 의 josa 는 화면을 부르므로 여기서 따로 붙인다
/** 묶음 다섯 */
export const SETS = D.SETS || { auto: '저절로 내기', flip: '뒤집기와 쪽', steal: '강탈', bomb: '폭탄', go: '고' };
/** 낱말마다 [일으키면, 일으킨다]. 앞에는 언제나 '문고리가'처럼 임자가 온다 */
const WORD = {
  draw: ['보너스를 뽑으면', '보너스를 뽑는다'], auto: ['손패를 저절로 내면', '손패를 저절로 낸다'], card: ['화투를 더 받으면', '화투를 더 받는다'], flip: ['더 뒤집으면', '더 뒤집는다'], match: ['짝을 맞추면', '짝을 맞춘다'], jjok: ['쪽을 내면', '쪽을 낸다'],
  steal: ['강탈하면', '강탈한다'], bomb: ['폭탄을 터뜨리면', '폭탄감을 모은다'], go: ['고를 부르면', '고를 키운다'], pi: ['피를 쌓으면', '피를 더 쌓는다'], chain: ['연쇄를 늘리면', '연쇄를 더 잇는다'], take: ['바닥패를 먹으면', '바닥패를 먹는다'],
  big: ['다음 피를 불리면', '피를 크게 쏟는다'], yeol: ['열끗을 먹으면', '열끗을 먹는다'], tti: ['띠를 먹으면', '띠를 먹는다'], gwang: ['광을 먹으면', '광을 먹는다'], // start(차례의 첫 패)는 사람이 하는 일이라 다른 패가 불러 주지 못한다
};
const ACT = { draw: 'draw', seek: 'draw', back: 'draw', toss: 'auto', card: 'card', sweep: 'take', steal: 'steal', nextPi: 'big' }, WHEN = { chain: 'draw', robbed: 'steal', bombed: 'bomb', go: 'go' }, MADE = { godori: 'yeol', gwang: 'gwang', hong: 'tti', cheong: 'tti', cho: 'tti' };
/** 데이터에 link 칸이 생기기 전까지 보너스패의 when 과 do 에서 읽는 길 */
function read(b) {
  const take = [], give = [], w = b.when; if (WHEN[w.if]) take.push(WHEN[w.if]); if (w.if === 'count' || w.if === 'made') take.push(MADE[w.of] || w.of); if (b.pi >= 4) take.push('big');
  for (const d of b.do) { if (d.act === 'as') give.push(d.of); else if (ACT[d.act]) give.push(ACT[d.act]); if (d.act === 'chainPlus') take.push('draw', 'auto'); if (d.act === 'again') take.push('draw', 'steal'); }
  return { take: [...new Set(take)], give: [...new Set(give)] };
}
export const cardOf = (id) => BONUS_BY_ID[id] || TALISMAN_BY_ID[id] || null;
export const linkOf = (id) => { const c = cardOf(id); if (!c) return null; const l = c.link || (BONUS_BY_ID[id] ? read(c) : null); return l && { set: SETS[l.set] ? l.set : null, take: l.take || [], give: l.give || [] }; };
/** 길잡이패 a 가 더미에서 b 를 찾아 피를 보태는가: 같은 묶음의 섞이는 보너스. 불려 온 패는 능력을 쓰지 않는다 */
const calls = (a, b) => !!BONUS_BY_ID[a]?.first && !!BONUS_BY_ID[b] && !BONUS_BY_ID[b].first && linkOf(b)?.set === linkOf(a)?.set;
/** from 이 일으키는 것 가운데 to 가 듣는 첫 낱말 */
const word = (from, to) => from.give.find((w) => WORD[w] && to.take.includes(w));
/** 엔진의 할 일(act)을 낱말로. 까닭은 부품(base·do·chain)에서 읽는다: link.give 에는 딸려 오는 일(저절로 나가면 덱도 뒤집힌다)까지 들어 있어 "하는 일"로 말하면 틀린다 */
const DOES = { auto: 'auto', toss: 'auto', draw: 'draw', seek: 'draw', back: 'back', flip: 'flip', until: 'flip', flipDraw: 'flip', gather: 'bomb', card: 'card', steal: 'steal', strip: 'steal', nextPi: 'big', x: 'mult', plus: 'mult', chainPlus: 'mult', nyang: 'nyang' };
const TELL = { back: '쓴 보너스를 되돌린다', mult: '배수를 키운다', nyang: '냥을 받는다' }, HEAR = { robbed: 'steal', bombed: 'bomb', jjok: 'jjok', go: 'go', chain: 'chain' };
const partsOf = (c) => [...(c.base || []), ...(c.do || [])], earsOf = (c) => [...partsOf(c).filter((d) => d.act === 'ear'), ...[].concat(c.chain || [])];
/** 그 일(w)이 일어나면 이 카드가 하는 일 { act, go 고 뒤에만 듣는가 }. 부품에 없으면 null */
export function replyOf(id, w) {
  const c = cardOf(id); if (!c) return null; const e = earsOf(c).find((d) => d.on === w); if (e) return { act: [].concat(e.do)[0].act, go: !!e.go };
  const d = c.when && HEAR[c.when.if] === w && (c.do || []).find((x) => x.act !== 'ear' && DOES[x.act]); return d ? { act: d.act, go: false } : null;
}
const RANK = ['draw', 'auto', 'flip', 'steal', 'bomb', 'card', 'take', 'chain', 'big', 'match', 'jjok', 'pi', 'yeol', 'tti', 'gwang', 'go'];
/** 뒤에 오는 쪽이 하는 일. 부품으로 알 수 없을 때만 link.give 에서 짐작한다 */
const does = (id, l, w) => { const r = replyOf(id, w), g = r ? DOES[r.act] : RANK.find((x) => x !== w && l.give.includes(x)) || l.give.find((x) => WORD[x]); return g ? `${r?.go ? '고 뒤에 ' : ''}${g === w ? '또 ' : ''}${TELL[g] || WORD[g][1]}`.replace('또 더 ', '더 ') : '세진다'; };
/** 앞에 오는 쪽이 한 일. 저절로 내는 패가 덱을 뒤집는 것은 "더 뒤집으면"이 아니라 "손패를 저절로 내면"이다 */
const cause = (id, w) => { const c = cardOf(id), acts = [...partsOf(c).filter((d) => d.act !== 'ear'), ...earsOf(c).flatMap((d) => d.do)].map((d) => DOES[d.act]); return WORD[w === 'flip' && acts.includes('auto') && !acts.includes('flip') ? 'auto' : w][0]; };
/**
 * id 가 지금 가진 것(have) 가운데 무엇과 이어지는가. [{ id, name, word, why }], 저를 부르는 것이 먼저다. why 는 한 줄 까닭
 */
export function linksWith(id, have) {
  const a = linkOf(id); if (!a) return []; const me = BONUS_BY_ID[id] ? '이 패' : '이 부적', into = [], out = [];
  for (const o of new Set(have)) {
    const b = o === id ? null : linkOf(o); if (!b) continue; const name = cardOf(o).name, i = word(b, a), u = word(a, b);
    if (calls(o, id)) { into.push({ id: o, name, word: 'lead', why: `${ga(name)} 첫 손에서 ${me}의 피를 불러온다` }); continue; } if (calls(id, o)) { out.push({ id: o, name, word: 'lead', why: `${ga(me)} 첫 손에서 ${name}의 피를 불러온다` }); continue; }
    if (i) into.push({ id: o, name, word: i, why: `${ga(name)} ${cause(o, i)} ${ga(me)} ${does(id, a, i)}` }); else if (u) out.push({ id: o, name, word: u, why: `${ga(me)} ${cause(id, u)} ${ga(name)} ${does(o, b, u)}` });
  }
  return [...into, ...out];
}
const STEP = D.CHAIN?.sets || [];
/** 묶음을 n장 모으면 "할 때마다"가 한 차례에 몇 번 듣는가. 숫자의 정본은 data/bonus.js 의 CHAIN.sets (2장 미만 조합 시 0) */
export const setTimes = (n) => STEP.reduce((a, [k, v]) => (n >= k ? v : a), 0);
/** 이것까지 치면 그 묶음을 몇 장째 모으는가(have 에 이미 있으면 그대로 센다). times 듣는 횟수 · up 이 한 장으로 횟수가 뛰는가 · next 다음 고비 [장수, 횟수]. 묶음이 없으면 null */
export function setWith(id, have) {
  const s = linkOf(id)?.set; if (!s) return null; const mine = have.includes(id), n = have.filter((o) => linkOf(o)?.set === s).length + (mine ? 0 : 1);
  return { set: s, name: SETS[s], n, times: setTimes(n), up: !mine && setTimes(n) > setTimes(n - 1), next: STEP.find(([k]) => k > n) || null };
}
/** 묶음의 고비를 말하는 단 하나의 말. 가게·도감·섞인 패·쪽지가 모두 이것을 쓴다 */
export const setSay = ([k, n]) => `${k}장 모으면 반복 효과 최대 ${n}회`;
export const setRule = () => (STEP[0] ? `같은 묶음 ${setSay(STEP[0])}` : '');
// 묶음은 각 반복 효과의 차례당 한도만 바꾼다. 첫 패에만 반응하는 부적은 예시로 쓰지 않는다.
export function repeatExample(lines, have) {
  const choices=lines.filter(x=>x.next).sort((a,b)=>(a.next[0]-a.n)-(b.next[0]-b.n));
  for(const s of choices){
    for(const id of have){
      if(linkOf(id)?.set!==s.set)continue;
      const card=BONUS_BY_ID[id],t=TALISMAN_BY_ID[id];
      const sources=card?[...card.base,...(card.when.if==='always'?card.do:[])].filter(d=>d.act==='ear'):[].concat(t?.chain||[]);
      const rule=sources.find(d=>d.on!=='start'&&!d.go&&D.EAR[d.on]&&D.DO[d.do?.act]);
      if(!rule)continue;
      const [goal,limit]=s.next,now=card?Math.max(D.CHAIN.earMin,s.times):(t?.soloChain?Math.max(1,s.times):s.times);
      if(limit<=now)continue;
      const effect=D.earWhen(rule)+' '+D.DO[rule.do.act].t(rule.do)[0];
      return {id,name:(card||t).name,effect,now,limit,goal,missing:goal-s.n,set:s.set};
    }
  }
  return null;
}
export function repeatHint(example) {
  if(!example)return '';
  const {id,name,effect,now,limit,missing}=example;
  const type=BONUS_BY_ID[id]?'보너스패':'부적';
  return '['+type+'] '+name+' · '+effect+' · 같은 묶음 '+missing+'장 더 모으면 한 차례 최대 '+now+'회 → '+limit+'회';
}
/**
 * 묶음 하나의 진척. have 는 센 카드의 아이디(런 안: 섞인 보너스 + 붙인 부적, 엔진의 game.setCount 와 같다). own 이면 런 밖에서 모은 것을 말한다
 * { set, name, n, times 지금 듣는 횟수, next 다음 고비 [장수, 횟수] | null, count "강탈 4/6", text "강탈 4/6 → 6장 모으면 반복 효과 최대 3회" }
 */
export function setLine(set, have, own = false) {
  const n = have.filter((id) => linkOf(id)?.set === set).length, name = SETS[set], times = setTimes(n), next = STEP.find(([k]) => k > n) || null, now = times > 1 ? ` · 반복 최대 ${times}회` : '';
  if (own) return { set, name, n, times, next, count: `${name} ${n}장`, text: `${name} ${n}장 모음${STEP[0] ? ` · 한 도전에 ${setSay(STEP[0])}` : ''}` }; // 모은 것이 다 섞이지는 않으므로 4/6 이라고 하지 않는다
  const count = next ? `${name} ${n}/${next[0]}` : `${name} ${n}장`; return { set, name, n, times, next, count, text: count + now + (next ? ` → ${setSay(next)}` : '') };
}
/** 가진 묶음을 많은 것부터. 한 장도 없는 묶음은 뺀다 */
export const setLines = (have, own = false) => Object.keys(SETS).map((s) => setLine(s, have, own)).filter((l) => l.n).sort((a, b) => b.n - a.n);
