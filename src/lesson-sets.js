// 모은 패와 화투 정본으로만 진행도를 구한다. 바닥의 가린 패나 덱 순서는 필요 없다.
import { PLANS } from './engine.js?v=r344';
import { TV, TALISMAN_BY_ID } from './data/relics.js?v=r344';
import { cardDef } from './data/cards.js?v=r344';

const groups={godori:'incense',hong:'knot',cheong:'indigo',cho:'mourning'};
export function setNeed(game,key) {
  const charm=groups[key];
  return game.cnt(charm)>0 ? (key==='godori'?2:TV[charm].need) : PLANS[key].of;
}
export function setProgress(game,key){
  const bird=key==='godori',group=PLANS[key],cap=game.pan.cap,pile=bird?cap.yeol:cap.tti;
  const charm=groups[key],need=setNeed(game,key),reduced=need<group.of;
  const cards=group.ids.map(id=>{
    const def=cardDef(id);
    const got=pile.some(c=>c.month===def.month&&(bird?c.bird:c.ribbon===key));
    return {id,def,got};
  });
  const count=cards.filter(c=>c.got).length;
  const pts=game._env().half?Math.ceil(group.pts/2):group.pts;
  return {key,name:group.name,need,count,cards,pts,reduced:reduced?charm:null};
}
export function firstSet(game,score){
  const cap=game.pan.cap;
  let best=null;
  for(const key of Object.keys(groups)){
    if(key==='godori'&&game.cnt('shears'))continue;
    // 청실홍실에 따른 비띠 대체는 완성된 족보에서만 표시한다.
    if(key!=='godori'&&game.cnt('threads')&&cap.tti.some(c=>c.ribbon==='bi'))continue;
    const plan=setProgress(game,key),{cards,need,count}=plan;
    if(!count||count>=need||score.lines.some(l=>l.key===key))continue;
    if(cards.some(c=>!c.got&&game.banished?.includes(c.def.month)))continue;
    if(best&&best.need-best.count<=need-count)continue;
    best=plan;
  }
  return best;
}

// 공개된 한 쌍이 처음 만드는 족보만 설명한다. 점수는 실제 미리보기의 해당 줄을 쓴다.
// 같은 달 두 장 중 한쪽만 족보가 될 때는 선택한 바닥패가 있는 쪽에서만 표시한다.
export function setFinish(g,before,q) {
  if (!q?.sc || q.unknown || q.pv.kind!=='match' || q.c.faceless || q.c.wild ||
      q.c.bonus || q.c.curse || !q.c.month || q.pv.odds?.ppuk>=1 ||
      q.tg?.length!==1 || q.tg[0].hidden || q.tg[0].faceless ||
      q.tg[0].month!==q.c.month || g.pan.phase!=='play') return null;
  const found=q.sc.lines.find(l=>Object.hasOwn(groups,l.key) && l.pts>0 &&
    !before.lines.some(prev=>prev.key===l.key));
  if (!found || g.tied(q.c.uid) || g.pan.floor.some(c=>c.hidden||c.faceless) ||
      g.pan.hand.some(c=>c.faceless))return null;
  const {key}=found;
  if(key!=='godori'&&g.cnt('threads')&&g.pan.cap.tti.some(c=>c.ribbon==='bi'))return null;
  const plan=setProgress(g,key);
  if(plan.count+1!==plan.need||!plan.cards.some(c=>!c.got&&
      (q.c.id===c.id||q.tg[0].id===c.id)))return null;
  return {name:plan.name,need:plan.need,pts:found.pts,
    charm:plan.reduced?TALISMAN_BY_ID[plan.reduced].name:'',
    choice:g.pan.floor.some(c=>c.month===q.c.month&&c.uid!==q.tg[0].uid)};
}

// 장착 부적이 공개된 패 선택의 유불리를 직접 바꾸는 순간만 짚는다.
// 가린 바닥패나 덱 순서는 읽지 않고 현재 점수와 공개 미리보기 단계 차이만 비교한다.
const CHARM_CUES = new Set([
  'candle', 'crane', 'karmamirror', 'emptyhand',
  'season', 'monomania', 'twelvegates', 's_cheonbu',
  'fullmoon', 'raincoat', 'chrysanwine', 'birdcage', 'goldsamjae', 's_ilwol', 'yeomdice', 'census'
]);
const CHARM_BREAKERS = new Set(['candle', 'crane', 'karmamirror', 'emptyhand']);
const BADGE_MILESTONES = new Set(['season', 'monomania', 'twelvegates', 's_cheonbu']);
const stepVal = s => s.kind === 'x' ? '×' + s.v : s.kind === 'plus' ? '+' + s.v + '배' : s.kind === 'pts' ? '+' + s.v + '점' : '';

export function charmMoveCue(g, before, q) {
  if (!g?.pan || !before?.steps || !q?.sc?.steps || q.unknown ||
      q.c?.faceless || q.c?.bonus || q.c?.curse ||
      g.pan.phase !== 'play' || g.pan.floor.some(c => c.hidden || c.faceless) ||
      g.pan.hand.some(c => c.faceless)) return null;
  if (q.pv?.kind === 'match' && q.pv?.odds?.ppuk >= 1) return null;
  const keyOf = s => `${s.kind}|${s.key}|${s.tuid ?? ''}`;
  const prev = new Map(before.steps.filter(s => s.src === 'talisman').map(s => [keyOf(s), s]));
  const next = new Map(q.sc.steps.filter(s => s.src === 'talisman').map(s => [keyOf(s), s]));
  // 1) 장착 부적이 꺼지거나 약해지는 주의 (초반 0점·소점수여도 영구 배수 상실은 즉시 경고)
  let worst = null, drop = 0;
  for (const [k, a] of prev) {
    if (!CHARM_BREAKERS.has(a.key) && q.sc.total >= before.total) continue;
    if (!CHARM_CUES.has(a.key)) continue;
    const b = next.get(k);
    const loss = a.kind === 'x' ? a.v / (b ? b.v : 1) - 1 : (a.v - (b ? b.v : 0)) / Math.max(1, a.kind === 'plus' ? before.mult : before.base);
    if (loss > drop + 1e-6) { drop = loss; worst = { a, b }; }
  }
  if (worst) {
    const name = TALISMAN_BY_ID[worst.a.key]?.name || worst.a.label;
    const state = worst.b ? '약화' : '꺼짐';
    return {
      tone: 'warn', key: worst.a.key,
      badge: name + ' ' + state + '!',
      detail: name + ' ' + state + ' (' + stepVal(worst.a) + (worst.b ? '→' + stepVal(worst.b) : ' 상실') + ')'
    };
  }
  // 0점 상태에서도 혼불 초(12월 비 금지)를 깨는 첫 12월 획득을 미리 경고
  const taken = q.pv?.kind === 'none' ? [] : [q.c, ...(q.tg || [])];
  if (g.has('candle') && taken.some(c => c?.month === 12)) {
    const cap = g.pan.cap;
    const had12 = [...cap.gwang, ...cap.yeol, ...cap.tti, ...cap.pi].some(c => c.month === 12);
    if (!had12) {
      const name = TALISMAN_BY_ID.candle.name;
      return { tone: 'warn', key: 'candle', badge: name + ' 꺼짐!', detail: name + ' 꺼짐 (×' + TV.candle.x + ' 상실)' };
    }
  }
  // 2) 장착 부적이 새로 켜지거나 단계가 오르는 경우
  let best = null, gain = 0;
  for (const [k, b] of next) {
    if (!CHARM_CUES.has(b.key)) continue;
    const a = prev.get(k);
    const up = b.kind === 'x' ? b.v / (a ? a.v : 1) - 1 : (b.v - (a ? a.v : 0)) / Math.max(1, b.kind === 'plus' ? before.mult : before.base);
    if (up > gain + 1e-6) { gain = up; best = { a, b }; }
  }
  if (!best) return null;
  const name = TALISMAN_BY_ID[best.b.key]?.name || best.b.label;
  const val = stepVal(best.b);
  const milestone = BADGE_MILESTONES.has(best.b.key) && (!best.a || best.b.v > best.a.v);
  const shortName = best.b.key === 'season' && g.pan.luckyMonth ? '운수 ' + g.pan.luckyMonth + '월' : name.replace(/ 부적$/, '');
  return {
    tone: 'good', key: best.b.key,
    badge: milestone ? shortName + ' ' + val : '',
    detail: name + ' ' + (best.a ? stepVal(best.a) + '→' + val : val)
  };
}
