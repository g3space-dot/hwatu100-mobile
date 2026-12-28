// 런 안에서 키우는 것들의 정의: 할머니 비법(족보 단) · 신줏단지(셋 중 하나 뽑기) · 해골(파산시킬수록 강탈이 세진다) · 신물(부적 둘을 합굿)
// 수치는 GV 한 곳에만 있고 문구는 그 수치로 만들어진다. relics.js 가 이 파일을 읽으므로 여기서 relics.js 를 import 하지 않는다.
export const GV = {
  book: { gwang: { pts: 3, plus: 0.5 }, godori: { pts: 4, plus: 0.5 }, dan: { pts: 3, plus: 0.5 }, yeol: { pts: 3, plus: 0.4 }, tti: { pts: 3, plus: 0.4 }, pi: { pts: 3, plus: 0.25 } },
  bookPrice: 3000, bookGrow: 1.25, bookMax: 9, bookP: 0.55,
  jar: { jar_tali: 7000, jar_book: 4000, jar_yogoe: 4500 }, jarEd: 2,
  skull: [8, 24, 48], skullX: [1, 1.15, 1.3, 1.5],
  fuse: 5000,
  s_ilwol: { plus: 3 }, s_samjok: { x: 2 }, s_hongsal: { min: 7, x: 2 }, s_chiu: { per: 60, plus: 1 }, s_daechu: { x: 1.5, max: 4 }, s_hwasu: { per: 10000, plus: 1, max: 15 }, s_saengsa: { pts: 2 }, s_cheonbu: { min: 5, x: 2 },
};
const V = GV;

/** 비법: 그 족보가 났을 때 단마다 +점과 +배. keys = 이 족보로 치는 점수 줄 */
const bk = (id, name, when, keys, zone) => ({ id, name: `${name} 비법`, fam: name, when, keys, zone, img: `assets/icons/bk_${id}.png`, short: id === 'dan' ? '홍·청·초단 배수 오름' : `${name} 점수·배수 오름`, desc: `${when} 한 단 올릴 때마다 +${V.book[id].pts}점, 배수 +${V.book[id].plus}.` });
export const BOOKS = [
  bk('gwang', '광', '광으로 나면', ['gwang'], 'gwang'), bk('godori', '고도리', '고도리를 이루면', ['godori'], 'yeol'), bk('dan', '단', '홍단·청단·초단 가운데 하나라도 이루면', ['hong', 'cheong', 'cho'], 'tti'),
  bk('yeol', '열끗', '열끗 5장으로 나면', ['yeol'], 'yeol'), bk('tti', '띠', '띠 5장으로 나면', ['tti'], 'tti'), bk('pi', '피', '피 10장으로 나면', ['pi'], 'pi'),
];
export const BOOK_BY_ID = Object.fromEntries(BOOKS.map((b) => [b.id, b]));

export const JARS = {
  jar_tali: { id: 'jar_tali', kind: 'jar', name: '부적 단지', short: '부적 셋 중 하나', desc: '무작위 부적 3장 중 1장을 고른다. 변형 부적이 두 배로 잘 나온다.', img: 'assets/icons/jar_tali.png' },
  jar_book: { id: 'jar_book', kind: 'jar', name: '비법 단지', short: '비법 셋 중 하나', desc: '할머니의 비법 세 권이 나온다. 한 권을 배운다.', img: 'assets/icons/jar_book.png' },
  jar_lotto: { id: 'jar_lotto', kind: 'jar', name: '광팔이의 횡재', short: '전설 셋 중 하나', desc: '이전 판에서 받은 선물. 전설 부적 셋 가운데 하나를 고른다. 값은 받지 않는다.', img: 'assets/icons/jar_tali.png' },
  jar_yeomra: { id: 'jar_yeomra', kind: 'jar', name: '염라의 하사품', short: '전설 셋 중 하나', desc: '결승이 오기도 전에 백귀를 다 쓸어버린 상. 전설 부적 셋 가운데 하나를 고른다. 값은 받지 않는다.', img: 'assets/icons/jar_tali.png' },
  jar_yogoe: { id: 'jar_yogoe', kind: 'jar', name: '요괴 단지', short: '요괴패 중 1장', desc: '보유 가능한 요괴패를 무작위로 최대 3장 보여 준다. 1장을 골라 주머니에 넣는다.', img: 'assets/icons/jar_yogoe.png' },
};

/** 신물: 두 부적의 힘을 한 칸에 모두 담고, 거기에 제 힘 하나를 더 얹는다. 굿당 진열에는 나오지 않는다. */
const s = (id, name, group, from, short, bonus) => ({ id, name, group, from, short, bonus, rarity: 5, price: 20000, unlock: 0, sinmul: true, img: `assets/icons/${id}.png`, desc: `${gwa(from.names[0])} ${from.names[1]}의 힘을 모두 지닌다. ${bonus}` });
const gwa = (w) => w + ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '과' : '와');
const of = (a, an, b, bn) => Object.assign([a, b], { names: [an, bn] });
export const SINMUL = [
  s('s_ilwol', '일월오봉도', '광', of('fullmoon', '보름달 부적', 'obanggi', '오방기'), `광마다 +${V.s_ilwol.plus}배`, `먹은 광 한 장마다 +${V.s_ilwol.plus}배.`),
  s('s_samjok', '삼족오', '열끗', of('birdcage', '새장 부적', 'incense', '고도리 향로'), `고도리면 ×${V.s_samjok.x}`, `고도리를 이루면 배수가 ${V.s_samjok.x}배가 된다.`),
  s('s_hongsal', '홍살문', '띠', of('loom', '베틀 부적', 'knot', '붉은 매듭'), `띠 ${V.s_hongsal.min}장이면 ×${V.s_hongsal.x}`, `띠를 ${V.s_hongsal.min}장 이상 모으면 배수가 ${V.s_hongsal.x}배가 된다.`),
  s('s_chiu', '치우 깃발', '피', of('sinkal', '신칼', 'skullbeads', '해골 염주'), `강탈 ${V.s_chiu.per}장마다 +${V.s_chiu.plus}배`, `이번 판에 강탈한 피 ${V.s_chiu.per}장마다 +${V.s_chiu.plus}배.`),
  s('s_daechu', '벼락 맞은 대추나무', '폭탄', of('bangmangi', '도깨비 방망이', 'handbell', '요령 부적'), `폭탄·흔들기마다 ×${V.s_daechu.x}`, `폭탄과 흔들기 한 번마다 배수가 ${V.s_daechu.x}배씩 곱해진다. (${V.s_daechu.max}번까지)`),
  s('s_hwasu', '화수분', '냥', of('coinstring', '엽전 꾸러미', 'piggy', '복돼지 부적'), '가진 냥이 배수가 된다', `보유한 냥 ${V.s_hwasu.per.toLocaleString('ko-KR')}마다 +${V.s_hwasu.plus}배. 최대 +${V.s_hwasu.max}배까지.`),
  s('s_saengsa', '생사부', '파산', of('ledger', '저승 명부', 'gravekeeper', '묘지기 부적'), `쓰러진 백귀마다 +${V.s_saengsa.pts}점`, `지금까지 쓰러진 백귀 한 명마다 +${V.s_saengsa.pts}점. (족보 3점을 넘긴 뒤부터)`),
  s('s_cheonbu', '천부인', '월', of('sealjar', '봉인 항아리 부적', 'season', '세시 부적'), `${V.s_cheonbu.min}가지 월이면 ×${V.s_cheonbu.x}`, `한 판에 서로 다른 월을 ${V.s_cheonbu.min}가지 이상 먹으면 배수가 ${V.s_cheonbu.x}배가 된다.`),
];
export const SINMUL_BY_ID = Object.fromEntries(SINMUL.map((x) => [x.id, x]));
/** 신물이 품은 부적 아이디 (신물이 아니면 빈 배열) */
export const partsOf = (id) => SINMUL_BY_ID[id]?.from || NONE;
const NONE = Object.freeze([]);
