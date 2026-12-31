// 실시간과 승부첩에서 같은 사건을 같은 말로 설명한다. 공개된 정보만 받는다.
import { cardDef } from './data/cards.js?v=r313';
import { TALISMAN_BY_ID } from './data/relics.js?v=r313';
import { BONUS_BY_ID } from './data/bonus.js?v=r313';
export const HOW = { jjok: '쪽!', ttadak: '따닥!', ppuk: '뻑!', ppukEat: '뻑 먹기!', sweep: '판쓸!', sseul: '판쓸!', bomb: '폭탄!' };
export function linkWords(e) {
    const b=e.by, own=BONUS_BY_ID[e.card?.id];
    const m = e.card?.month ? `${e.card.month}월` : '', ate = e.takes?.length > 0; // 까닭은 패의 달로, 결과는 정말 일어난 일로 말한다
    const source = b?.src === 'mark' ? '연쇄 보상' : b?.src === 'talisman' ? `부적 ${TALISMAN_BY_ID[b.id]?.name || '효과'}`
      : b?.src === 'bonus' ? BONUS_BY_ID[b.id]?.name || '보너스패'
      : b?.src === 'reserve' ? `${cardDef(b.id)?.month || ''}월 폭탄을 아꼈다`
      : b?.src === 'card' ? (e.action === 'auto' ? (m ? `새로 받은 ${m} = 바닥 ${m}` : '새로 받은 패가 바닥과 짝') : e.action === 'bonus' ? '새로 나온 보너스패' : '패가 나갔으니')
      : e.action === 'bonus' ? own?.name || e.card?.name || '보너스패' : HOW[e.how] || '화투 한 수';
    const action = e.action === 'flip' ? (HOW[e.how] ? `덱을 뒤집어 ${HOW[e.how]}` : ate && m ? `덱을 뒤집어 ${m} 짝` : '덱 한 장 뒤집기')
      : e.action === 'auto' && b?.src === 'reserve' ? (HOW[e.how] ? `${m} ${HOW[e.how]}` : ate ? `${m} 짝을 먼저 먹었다` : `${m} 한 장을 먼저 냈다`)
      : e.action === 'auto' ? (HOW[e.how] ? `저절로 나가 ${HOW[e.how]}` : ate ? '저절로 나가 짝을 먹는다' : '손패가 저절로 나간다')
      : e.action === 'bonus' ? (e.from === 'cap' || e.from === 'floor' ? '묶인 패 풀림' : e.draws?.length ? (e.from === 'hand' && !b ? '한 장 받고 또 낸다' : '한 장 더 받기') : '보너스패 획득')
      : e.steal?.total ? '백귀에게서 피 강탈' : e.draws?.length ? '한 장 더 받기' : '';
    return {source,action};
}
