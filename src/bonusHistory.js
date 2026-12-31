// 정산된 판만 집계한다. 진행 중에는 승부첩에 편성표와 패별 최고 단계만 저장한다.
import { BONUS, BONUS_BY_ID } from './data/bonus.js?v=r335';

const ids=new Set(BONUS.map(c=>c.id));
const intact=x=>x && typeof x==='object' && !Array.isArray(x);
const fields=['dealt','first','called','plain','met','kin','kinMet'];
const levels=['','called','plain','met'];

export function startLedger(g){
  if(!g.pan?.firstBonus || g.novice || g.practice || !['normal','endless'].includes(g.mode) || !Array.isArray(g.bonusDeck))return;
  const lead=g.lead||null;
  if(lead && !(ids.has(lead)&&BONUS_BY_ID[lead].first))return;
  if(g.bonusDeck.some(id=>!ids.has(id)||BONUS_BY_ID[id].first))return;
  const deck=lead?[lead,...g.bonusDeck]:[...g.bonusDeck];
  if(deck.length && new Set(deck).size===deck.length)return {ids:deck,lead,seen:{}};
}

export function watchBonus(log,events){
  if(!Array.isArray(log?.ids)||!intact(log.seen))return;
  for(const e of events){
    if(!(e.t==='bonus'&&e.who==='me'||e.t==='bonusWake')||!e.card?.own)continue;
    const id=e.card.id;
    if(!ids.has(id)||!log.ids.includes(id))continue;
    // 길잡이가 부를 때는 피와 연쇄만 보탠다. 나중에 되돌아오면 조건을 새로 판단한다.
    const rank=e.called?1:e.hit?3:2;
    if(!Number.isInteger(log.seen[id])||log.seen[id]<rank||log.seen[id]>3)log.seen[id]=rank;
  }
}

export function historyOfBonus(meta,id){
  const data=ids.has(id)?meta?.bonusHistory?.[id]:null;
  const row=Object.fromEntries(fields.map(k=>[k,data?.[k]??0]));
  row.used=[row.met,row.plain,row.called].every(Number.isSafeInteger)
    ?row.met+row.plain+row.called:0;
  if(!Object.values(row).every(v=>Number.isSafeInteger(v)&&v>=0) ||
     row.used>row.dealt || row.first>row.dealt || row.kin>row.dealt ||
     row.kinMet>Math.min(row.met,row.kin)){
    for(const k in row)row[k]=0;
  }
  return row;
}

export function finishLedger(meta,book){
  const log=book.bonusLedger;
  delete book.bonusLedger;
  const o=book.dealt;
  if(!intact(meta)||!book.done||book.partial||book.type==='lotto'||!Array.isArray(log?.ids)||
     !intact(log.seen)||!Array.isArray(o?.draw)||!Array.isArray(o.bell))return;
  const deck=new Set(log.ids),lead=log.lead;
  if(!deck.size||deck.size!==log.ids.length||deck.size!==o.size||lead!==o.fixed||
     (lead!==null&&!deck.has(lead))||log.ids.some(id=>!ids.has(id)||!!BONUS_BY_ID[id].first!==(id===lead)))return;
  const opening=lead?[lead,...o.draw,...o.bell]:[...o.draw,...o.bell];
  const first=new Set(opening);
  if(first.size!==opening.length||opening.some(id=>!deck.has(id)))return;
  const group=BONUS_BY_ID[lead]?.set;
  const history=intact(meta.bonusHistory)?meta.bonusHistory:{};
  const use={met:[],plain:[],called:[]};
  for(const id of deck){
    const row=historyOfBonus(meta,id);
    const kin=!!group && id!==lead && BONUS_BY_ID[id].set===group;
    const rank=log.seen[id];
    if(row.dealt===Number.MAX_SAFE_INTEGER)continue;
    row.dealt++;
    if(first.has(id))row.first++;
    if(kin)row.kin++;
    if(Number.isInteger(rank)&&rank>=1&&rank<=3){
      const key=levels[rank];
      row[key]++;
      use[key].push(id);
      if(kin&&key==='met')row.kinMet++;
    }
    history[id]=Object.fromEntries(fields.map(k=>[k,row[k]]));
  }
  meta.bonusHistory=history;
  book.bonusUse=use;
}

export const cardRecordRows=(meta,owned)=>BONUS.filter(c=>owned.includes(c.id)).map(c=>({c,...historyOfBonus(meta,c.id)}));
