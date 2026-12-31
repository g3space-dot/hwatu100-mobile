import { BONUS_BY_ID } from './bonus.js?v=r312';
// 화투 48장 정본 + 요괴 특수패 정의 (순수 데이터 · 브라우저/Node 공용)
// type: gwang(광) / yeol(열끗) / tti(띠) / pi(피)

export const MONTH_NAMES = ['', '송학', '매조', '벚꽃', '흑싸리', '난초', '모란', '홍싸리', '공산', '국화', '단풍', '오동', '비'];

function c(month, idx, type, name, extra = {}) {
  return {
    id: `c${String(month).padStart(2, '0')}_${idx}`,
    month, idx, type, name,
    piValue: type === 'pi' ? (extra.ssang ? 2 : 1) : 0,
    ...extra,
    img: `assets/cards/c${String(month).padStart(2, '0')}_${idx}.png`,
  };
}

export const CARDS = [
  c(1, 1, 'gwang', '송학 광'), c(1, 2, 'tti', '송학 홍단', { ribbon: 'hong' }), c(1, 3, 'pi', '송학 피'), c(1, 4, 'pi', '송학 피'),
  c(2, 1, 'yeol', '매조 열끗', { bird: true }), c(2, 2, 'tti', '매조 홍단', { ribbon: 'hong' }), c(2, 3, 'pi', '매조 피'), c(2, 4, 'pi', '매조 피'),
  c(3, 1, 'gwang', '벚꽃 광'), c(3, 2, 'tti', '벚꽃 홍단', { ribbon: 'hong' }), c(3, 3, 'pi', '벚꽃 피'), c(3, 4, 'pi', '벚꽃 피'),
  c(4, 1, 'yeol', '흑싸리 열끗', { bird: true }), c(4, 2, 'tti', '흑싸리 초단', { ribbon: 'cho' }), c(4, 3, 'pi', '흑싸리 피'), c(4, 4, 'pi', '흑싸리 피'),
  c(5, 1, 'yeol', '난초 열끗'), c(5, 2, 'tti', '난초 초단', { ribbon: 'cho' }), c(5, 3, 'pi', '난초 피'), c(5, 4, 'pi', '난초 피'),
  c(6, 1, 'yeol', '모란 열끗'), c(6, 2, 'tti', '모란 청단', { ribbon: 'cheong' }), c(6, 3, 'pi', '모란 피'), c(6, 4, 'pi', '모란 피'),
  c(7, 1, 'yeol', '홍싸리 열끗'), c(7, 2, 'tti', '홍싸리 초단', { ribbon: 'cho' }), c(7, 3, 'pi', '홍싸리 피'), c(7, 4, 'pi', '홍싸리 피'),
  c(8, 1, 'gwang', '공산 광'), c(8, 2, 'yeol', '공산 열끗', { bird: true }), c(8, 3, 'pi', '공산 피'), c(8, 4, 'pi', '공산 피'),
  c(9, 1, 'yeol', '국화 열끗'), c(9, 2, 'tti', '국화 청단', { ribbon: 'cheong' }), c(9, 3, 'pi', '국화 피'), c(9, 4, 'pi', '국화 피'),
  c(10, 1, 'yeol', '단풍 열끗'), c(10, 2, 'tti', '단풍 청단', { ribbon: 'cheong' }), c(10, 3, 'pi', '단풍 피'), c(10, 4, 'pi', '단풍 피'),
  c(11, 1, 'gwang', '오동 광'), c(11, 2, 'pi', '오동 쌍피', { ssang: true }), c(11, 3, 'pi', '오동 피'), c(11, 4, 'pi', '오동 피'),
  c(12, 1, 'gwang', '비 광', { rain: true }), c(12, 2, 'yeol', '비 열끗'), c(12, 3, 'tti', '비 띠', { ribbon: 'bi' }), c(12, 4, 'pi', '비 쌍피', { ssang: true }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((x) => [x.id, x]));

// 요괴 특수패 — 굿당 상점에서 내 주머니(개인 덱)에 추가. month 0 = 월이 없는 패. wild = 아무 바닥패와 짝이 맞는다.
export const SPECIAL_CARDS = [
  { id: 'sp_magnet', month: 0, type: 'gwang', name: '자석 광패', wild: true, piValue: 0,
    desc: '달이 없는 광. 내면 짝이 없어도 그대로 내 광이 된다.', short: '내면 바로 내 광', price: 24000, img: 'assets/cards/sp_magnet.png' },
  { id: 'sp_dokkaebi', month: 0, type: 'pi', name: '도깨비 쌍피', bonus: true, piValue: 3,
    desc: '나만 쓰는 보너스패. 내면 피 3장이 되고, 새 패를 받아 한 장을 더 낸다.', short: '보너스 · 피 3장', price: 7000, img: 'assets/cards/sp_dokkaebi.png' },
  { id: 'sp_bomb', month: 0, type: 'pi', name: '저승 폭탄패', wild: true, piValue: 1, bomb: true,
    desc: '짝 없이 혼자 터지는 폭탄. 백귀의 피를 뺏고 폭탄 세 번까지 매번 ×2, 최대 ×8이다. 한 번 쓰면 사라진다.', short: '일회용 폭탄', price: 15000, img: 'assets/cards/sp_bomb.png' },
  { id: 'sp_goldpi', month: 0, type: 'pi', name: '황금 피', bonus: true, piValue: 5,
    desc: '나만 쓰는 보너스패. 내면 피 5장이 되고, 새 패를 받아 한 장을 더 낸다.', short: '보너스 · 피 5장', price: 13000, img: 'assets/cards/sp_goldpi.png' },
  { id: 'sp_timebomb', month: 0, type: 'gwang', name: '만능 광', wild: true, piValue: 0, wildGwang: true,
    desc: '원하는 바닥패와 짝짓는 광 1장. 같은 달이 두 장이면 고른 한 장, 세 장이면 모두 가져간다. 뒤집기는 일반 짝처럼 뻑·따닥이 적용된다.', short: '바닥 자유 선택 · 광 1장', price: 18000, img: 'assets/cards/sp_timebomb.png' },
  { id: 'sp_curse', month: 0, type: 'pi', name: '저주패', curse: true, piValue: 0, noShop: true,
    desc: '짝도 점수도 없이 손을 막는 패. 내면 그 차례를 버린다. 독박을 쓰면 부정을 타 주머니에 들어온다. 굿당의 부정풀이로 태울 수 있다.', short: '짝 없음', price: 0, img: 'assets/cards/sp_curse.png' },
];
export const SPECIAL_BY_ID = Object.fromEntries(SPECIAL_CARDS.map((x) => [x.id, x]));

/** 모두의 덱에 섞이는 공용 보너스. 백귀도 먹는다 */
export const PUBLIC_BONUS = { id: 'pb_dokkaebi', month: 0, type: 'pi', name: '도깨비 쌍피', bonus: true, pub: true, piValue: 3, img: 'assets/cards/sp_dokkaebi.png' };
/** 폭탄으로 한꺼번에 나간 만큼 손에 들어오는 헛패. 내면 덱만 한 장 뒤집는다. 점수도 짝도 없고 바닥에 깔리지도 않는다 */
export const BLANK_CARD = { id: 'pb_blank', month: 0, type: 'pi', name: '헛패', curse: true, blank: true, piValue: 0, img: 'assets/cards/pb_blank.png' };
const EXTRA = { [PUBLIC_BONUS.id]: PUBLIC_BONUS, [BLANK_CARD.id]: BLANK_CARD }; for (const b of Object.values(BONUS_BY_ID)) EXTRA[b.id] = { id: b.id, month: 0, type: 'pi', name: b.name, bonus: true, piValue: b.pi, img: b.img, ...(b.lent ? { lent: true } : {}), ...(b.first ? { first: true } : {}) };
export function cardDef(id) { return CARD_BY_ID[id] || SPECIAL_BY_ID[id] || EXTRA[id]; }

export const TYPE_LABEL = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
