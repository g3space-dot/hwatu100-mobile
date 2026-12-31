import { TALISMAN_BY_ID, TALISMANS, EDITIONS } from './data/relics.js?v=r348';

const victoryCount = TALISMANS.filter(t => !t.unlock).length;
const money = (n, unit) => n.toLocaleString('ko-KR') + unit;

// 정산과 굿당이 같은 진열을 읽는다. 새로 뽑거나 기본가로 결제액을 추측하지 않는다.
export function victoryOffer(game) {
  const result = game?.pan?.result, card = TALISMAN_BY_ID[result?.winTalisman];
  if (!card || card.unlock || result.type !== 'stop' || result.gobak) return null;
  const pool = game.victoryPool;
  const progress = pool ? (victoryCount - pool.length) + '/' + victoryCount : '';
  const base = { card, progress, index: -1, message: '굿당에서 사면 이번 도전에 장착' };
  if (game.owns(card.id)) return { ...base, message: '이미 장착한 부적', label: '이번 도전에 사용 중' };
  if (game.locked.includes(card.id)) {
    const need = card.bonus === 'pile' ? '보너스패를 편성한 도전에서 등장' : '첫 도전을 마치면 굿당 후보에 추가';
    return { ...base, label: '이번 도전에는 미등장', message: need };
  }
  const shelf = !game.over && game.shop?.items;
  const index = shelf ? shelf.findIndex(it => !it.sold && it.id === card.id && ['talisman', 'relic'].includes(it.kind)) : -1;
  if (index < 0) return { ...base, label: '이번 진열에는 없음', message: '굿당에 나올 때 사면 장착' };
  const item = shelf[index], edition = EDITIONS[item.ed];
  const price = item.free ? 0 : item.price, balance = game.balanceFor(item), unit = game.unitFor(item);
  const missing = Math.max(0, price - balance), swap = game.talismans.length >= game.slots && item.id !== 'soulbond';
  const cost = item.free ? '선물' : money(price, unit);
  const label = cost + ' · ' + (missing ? money(missing, unit) + ' 부족' : swap ? '교체 필요' : '선택하면 장착');
  const pig = game._piggy();
  const message = swap ? '부적 칸 가득 · 교체할 때 판매액 반영'
    : missing && unit === '복전' ? '남은 복전은 다음 판에 이월' : missing ? '다시 진열될 때 살 수 있어요'
    : pig ? '받으면 복돼지 수입 ' + money(pig,'냥') + ' 포기'
    : game.shop.jar ? '열린 단지부터 고른 뒤 굿당에서 선택'
    : '굿당에서 고르면 이번 도전에 장착';
  return { ...base, index, edition, price, balance, unit, missing, swap, label, message };
}

const pointsText=n=>n.toLocaleString('ko-KR',{maximumFractionDigits:2});
const signed=n=>(n<0?'−':n>0?'+':'')+pointsText(Math.abs(n));

// 실제로 남은 계산 단계를 적용 순서대로 읽는다. 본래 효과와 오방빛을 따로 적는다.
function effectStep(s) {
  if(!Number.isFinite(s.v))return '';
  const before=s.src==='edition'?(EDITIONS[s.key?.slice(2)]?.name||'변형')+' ':'';
  const value=s.kind==='x'?'배수 ×'+pointsText(s.v)
    :s.kind==='plus'?'배수 '+signed(s.v)
    :s.kind==='pts'?'기본점 '+signed(s.v)
    :s.kind==='final'?'마지막 '+signed(s.v)+'점':'';
  return value?before+value:'';
}

function tableEffect(p,t,credit) {
  const acts=new Set(t.effects);
  if(t.id==='ragpicker'&&acts.has('steal')&&p.ragReceipt?.uids?.includes(t.uid)&&p.ragReceipt.total>0)
    return '탈락한 백귀에게서 피 '+pointsText(p.ragReceipt.total)+'장 회수';
  if(t.id==='rebirth'&&acts.has('card'))return '환생으로 일반 손패 교체';
  if(t.id==='obanggi'&&acts.has('card'))return '첫 손에 앞서 광을 받음';
  if(t.id==='mask'&&acts.has('nyang')&&p.result.gwangbakN>0)return '광박 '+pointsText(p.result.gwangbakN)+'명에게 적용';
  if(t.id==='ghostgate'&&acts.has('guard'))return '귀문으로 백귀의 승리를 뒤집음';
  if(t.id==='thread'&&acts.has('guard'))return '실타래로 위기를 막음';
  if(t.id==='gourd'&&acts.has('guard'))return '호리병으로 뻑을 막음';
  if(acts.size)return '이번 판 발동 확인';
  if(t.gone==='used')return '이번 판 발동 후 소멸';
  if(credit?.asleep)return '정산할 때 봉인됨';
  if(t.id==='mirror')return '다음 패를 미리 보는 효과';
  if(t.id==='nojat')return '자릿세를 깎는 효과';
  return '';
}

const goneLabelOf=why=>why==='used'?'발동 후 소멸':why==='eaten'?'판 끝 맷돌에 소멸':why==='spoiled'?'판 끝 곶감 소멸':'';

// 방금 해금해 실제로 장착한 부적 한 장만. 팔아 버린 뒤 이름이 같은 부적을 얻어도 넘겨받지 않는다.
export function firstCharmReceipt(p) {
  const t=p?.firstCharm,r=p?.result;
  if(!r||!t||!Number.isSafeInteger(t.uid)||!Object.hasOwn(TALISMAN_BY_ID,t.id)||!Array.isArray(t.effects))return null;
  const credit=r.type==='stop'&&!r.gobak&&r.credits?.find(x=>x.uid===t.uid&&x.id===t.id);
  const comparable=credit&&[r.score?.total,credit.without,credit.gain].every(Number.isFinite);
  const gone=t.gone||credit?.gone||'';
  const table=tableEffect(p,t,credit);
  if(!comparable&&!gone&&(!table||!t.effects.length))return null;
  const steps=comparable?(r.score.steps||[]).filter(x=>x.tuid===t.uid).map(effectStep).filter(Boolean):[];
  const delta=comparable?r.score.total-credit.without:null;
  const statusTag=goneLabelOf(gone)||(credit?.asleep?'정산 시 봉인':'');
  const fusedFromName=t.fusedFrom&&Object.hasOwn(TALISMAN_BY_ID,t.fusedFrom)?TALISMAN_BY_ID[t.fusedFrom].name:'';
  const hint=!comparable?(gone==='used'?'이번 판에 발동해 소멸했으므로 스톱 점수 비교에서 제외됩니다.':'스톱 점수 비교 기록이 없습니다.')
    :delta<0?'이 부적을 뺀 쪽이 더 높습니다. 장착 순서와 발동 조건을 살펴보세요.'
    :gone==='eaten'?'스톱 정산에 반영된 뒤 판 끝에 맷돌에 갈려 소멸했습니다.'
    :gone==='spoiled'?'스톱 정산에 반영된 뒤 곶감이 다해 소멸했습니다.'
    :delta>0?'부적 조합과 발동 순서까지 반영한 차이입니다.'
    :credit.asleep?'정산 시점에 봉인되어 점수에 반영되지 않았습니다.'
    :'이미 얻은 패와 냥은 그대로 두고 점수만 비교합니다.';
  return {uid:t.uid,card:TALISMAN_BY_ID[t.id],edition:EDITIONS[t.ed]?.name||'',
    fusedFromName,gone,asleep:!!credit?.asleep,statusTag,
    table,steps,delta,hint,change:comparable?signed(delta)+'점':'',
    actual:comparable?pointsText(r.score.total)+'점':'',without:comparable?pointsText(credit.without)+'점':''};
}
