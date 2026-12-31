// 손패 힌트에서만 쓰는 판. 실제 선택·폭탄 판정과 뒤집을 패에는 손을 대지 않는다.
import { botAim } from '../engine.js?v=r331';
export const covered = p => p.floor.some(c=>c.hidden) || p.hand.some(c=>c.faceless);
export function publicTable(g) {
  if(!covered(g.pan))return g;
  const sh=g._shadow(true);
  for(const c of [...sh.pan.floor,...sh.pan.hand]){
    if(!c.hidden&&!c.faceless)continue;
    for(const k of Object.keys(c))if(!['uid','hidden','faceless'].includes(k))delete c[k];
    c.month=0;
  }
  return sh;
}

// 일반 피는 같은 달에도 그림 번호가 다르다. 각인 쌍피는 백귀가 먹을 때의 값이 다르다.
export function sameBombPi(card,targets) {
  if(!card?.month || targets?.length!==2) return false;
  const [a,b]=targets;
  return targets.every(f=>!f.hidden && !f.faceless && f.month===card.month && f.type==='pi' &&
    !f.bonus && !f.wild && !f.curse && !f.ppuk && f.piValue>0) &&
    a.piValue===b.piValue && !!a.inscribed===!!b.inscribed;
}
// 가린 패가 있을 때 창이 뜨는지 여부와 장수만으로 정체를 맞힐 수 없게 한다.
export function bombOffer(g,card){
  if(!card.month||card.faceless||card.wild||card.bonus||card.curse)return null;
  const {floor,hand}=g.pan, m=card.month;
  const targets=floor.filter(f=>!f.hidden&&f.month===m);
  const mine=hand.filter(h=>!h.faceless&&h.month===m);
  const extra=hand.filter(h=>h.faceless).length, down=floor.filter(f=>f.hidden).length;
  if(!g._bombable(mine.length+extra,targets.length+down))return null;
  const unsure=!g._bombable(mine.length,targets.length);
  return {targets,mine:mine.length,extra,down,unsure};
}
// 가능성만 있는 패는 사용자가 직접 요청한 목록에만 넣는다. 숨은 월은 읽지 않는다.
export function coveredBombCards(g) {
  if (!g.pan || g.pan.phase !== 'play' || !covered(g.pan)) return [];
  return g.pan.hand.filter(c=>!c.faceless && !g.tied(c.uid) && bombOffer(g,c)?.unsure);
}
export function bombFactor(p,month){
  const used=p.bombs||0, shake=month&&p.shakeMonths?.includes(month);
  if(used>=3)return shake?'상한 8배 · 흔들기 해제':'폭탄 8배 상한';
  return shake?'흔들기 대체':'폭탄 2배';
}

// 판세에서 쓸 수 있는 선택지만 기록한다. 짝 선택을 끄면 기본 짝만 남긴다.
// 가려진 같은 달 때문에 선택 여부가 달라지는 판은 비교하지 않는다.
export function movesFor(g,{hint,askPair},pairs,keyOf){
  const p=g.pan, rows=[];
  if(!hint||!p||p.phase!=='play'||covered(p))return rows;
  for(const c of p.hand){
    if(g.tied(c.uid)||!c.month||c.curse||c.wild||c.bonus)continue;
    const key=keyOf(c);
    if(!key)continue;
    const pv=g.preview(c.uid,{odds:false});
    const opts=pv.kind==='match'&&askPair!==false?pairs(c.uid):null;
    const add=(targets,style)=>rows.push({c,key,style,targets:p.floor.filter(f=>targets.includes(f.uid))});
    if(opts?.length>1){
      for(const o of opts)add([o.uid],'pair');
    }else if(pv.kind==='bomb'){
      add(pv.targets,'bomb');
      add(g._preview(c,null,false).targets,'single');
    }else add(pv.targets,pv.kind);
  }
  return rows;
}

// 실제 패를 뒤집기 직전까지의 점수와 공개 확률만 비교한다.
// 두 수 모두 같은 판의 사본에서 시작하고, 낱장을 택할 때의 폭탄 해제도 반영한다.
// dry에서는 실전의 자동 조준을 건너뛴다. 패를 낼 때와 같은 방식을 사본에만 적용한다.
export function aimForPreview(g){
  const sh=g._shadow(true);
  if(!sh.aimPin)sh.target=botAim(sh);
  return sh;
}
export function measure(g,row){
  const {c,style,targets}=row, take=targets[0]?.uid, bomb=style!=='single';
  const sh=aimForPreview(g), pv=sh._preview(sh.pan.hand.find(h=>h.uid===c.uid),take,bomb), odds=sh._odds(c,pv);
  const ev=sh.playCard(c.uid,{take,dry:true,bomb});
  const sc=sh.score(), stolen=ev.filter(e=>e.t==='steal').reduce((n,e)=>n+e.total,0);
  const hand=g.pan.hand.filter(h=>(pv.handUids||[c.uid]).includes(h.uid));
  const breaks=ev.filter(e=>e.t==='set'&&e.group==='수비').flatMap(e=>e.ids);
  // 뒤집기 전 사본에서만 정산한다. 스톱 조건을 채우지 못한 수도 같은 기준으로 견준다.
  const bill=sh._settle(sc);
  const cash={
    sum:bill.sum, broke:bill.bankrupt.length, debt:bill.debt, cover:bill.supplement,
    pibak:bill.pibakN, gwangbak:bill.gwangbakN, goBak:bill.goBakN,
    left:Math.max(0,sh.askNeed()-sc.own), lock:Math.max(0,sh.needGo()-sh.pan.go),
    steals:sh.askBlock()?.left||0
  };
  return {sc,stolen,hand,odds,breaks,kind:pv.kind,estimate:ev.some(e=>e.t==='steal'),cash};
}
