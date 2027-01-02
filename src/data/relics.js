// 부적 100종 + 변형(금박·오방빛·주사) + 덱 손질 + 영구 강화(공덕) 정의
// 수치는 전부 TV 한 곳에 있고, 화면 문구는 그 수치로 만들어진다. 엔진(src/engine.js, src/talismans.js)도 같은 TV 를 읽는다.
// → 수치를 고치면 설명과 실제 동작이 함께 바뀐다. 고친 뒤에는 `node _work/sim_export.mjs` 로 설계표(JSON)를 맞춘다.
// 아이콘: assets/relics/r01.png ~ r101.png (4번은 덱 압축)

import { SINMUL } from './growth.js?v=r351';
import { DO, linkOf } from './bonus.js?v=r351';

const f = (n) => Number(n).toLocaleString('ko-KR');
const pc = (r) => `${Math.round(r * 1000) / 10}%`;

/** 부적 수치표 — 균형은 여기서만 만진다 */
export const TV = {
  // 광
  goldsamjae: { x: 1.25 }, magnetgw: {}, redbrush: { n: 40 }, obanggi: { n: 1 }, mask: { x: 2.5 }, fullmoon: { pts: 1, n: 1 }, raincoat: { plus: 1.2 },
  lonelylight: { need: 4 }, darkmoon: { x: 6 },
  // 띠
  threads: { x: 3 }, knot: { need: 2, x: 2.5 }, hongchain: { n: 2 }, loom: { pts: 1, rest: 1 }, indigo: { need: 2, x: 2.5 }, mourning: { need: 2, x: 2.5 }, shears: { min: 4, x: 4 },
  // 열끗
  incense: { x: 5 }, janggu: { plus: 0.3 }, birdcage: { plus: 1.2 }, antler: { pts: 2 }, boar: { n: 2, fast: 4, x: 6 }, crane: { max: 2, x: 4 }, chrysanwine: { pi: 2, plus: 1.5 },
  // 피
  bell7: { every: 3, need: 3, win: 1.2 }, skullbeads: { thr: 12 }, sinkal: { x: 2, cut: 1.2 }, feather: { n: 1, plus: 1.5 }, bloodwind: { n: 20, per: 20, plus: 1 }, doubleskin: { x: 2 }, leech: { from: 3, n: 1 },
  bat: { per: 80, plus: 1 }, bloodpact: { x: 3, xm: 3, rage: 1 }, emptyhand: { max: 10, x: 1.7, pts: 10 }, whiteskin: { min: 100, x: 3 }, overflow: { from: 20, max: 80 }, ragpicker: { r: 0.4 },
  // 고
  abacus: { x: 2 }, jakdu: { x: 1.5, min: 1 }, gorush: { x: 3 }, heartdrum: { plus: 1.5 }, backwater: { lo: 0.5, min: 2, x: 4 }, foxtail: { n: 2 }, lastcandle: { max: 4, x: 2.5 },
  // 폭탄
  bloodtalisman: { n: 1, x: 1.2 }, bangmangi: { x: 3 }, fuse: { n: 2 }, handbell: { need: 3, toss: 1, draw: 1, hand: 1 }, powder: { n: 1, hand: 3 }, aftershock: { n: 1, hand: 2 },
  // 파산
  ledger: { n: 2, r: 0.5 }, hellabacus: { pts: 2 }, gravekeeper: { plus: 0.08 }, axeman: { r: 0.25, n: 2, yeol: 1 },
  // 냥
  gong: { r: 0.8 }, nojat: { x: 0.4 }, coinstring: { r: 0.1, max: 3000 }, piggy: { r: 0.3, max: 20000 }, pawn: { ny: 300, plus: 0.5 }, taxfree: { x: 1.2, m: 1.25 },
  compound: { per: 4000, plus: 1, max: 12 }, iou: { ny: 50000, r: 0.1 }, bloodbook: { x: 0.15 },
  // 월
  season: { x: 1.5 }, twelvegates: { min: 6, x: 3 }, monomania: { a: 4, xa: 2, b: 6, xb: 4 }, sealjar: { x: 1.6 }, shiftfox: { n: 1 }, candle: { x: 1.35 }, yeomdice: { plus: 0.35 }, census: { n: 4, plus: 3 },
  // 수비
  samjae: { plus: 2.5 }, mirror: {}, bugeo: { x: 0.5, plus: 1.5 }, moonjar: { n: 1 }, thread: { ny: 5000, plus: 4 }, gourd: { plus: 1.5 }, karmamirror: { max: 1, x: 3.5 }, thorn: { plus: 0.06 }, ghostgate: {}, fireback: { need: 2, plus: 0.5 },
  bribe: { r: 0.1, n: 1, pi: 15 }, strawdoll: { n: 2, x: 2 },
  // 로또
  goldtoad: { x: 4, plus: 5, fee: 2 }, gambler: { x: 2, fee: 3, plus: 4 }, yut: { pts: 60, gae: 2.5, geol: 3, x4: 5, x5: 7 }, ghostlotto: { p: [0.08, 0.2, 0.32], ny: [100000, 30000, 12000] },
  // 주술
  foxbead: { pts: 5 }, fan: { n: 1 }, kingseal: { x: 2 }, echo: { x: 1.6 }, persimmon: { plus: 4, step: 2, calm: 2 }, totem: { pts: 20, x: 2.5 }, foundling: { n: 1 }, doubleeye: { times: 2 }, millstone: { per: 1000, plus: 3 }, sotdae: { x: 3 }, emptyaltar: { x: 1.5 }, curselock: { x: 3.5, n: 2 }, soulbond: { n: 2, r: 0.05 }, rebirth: { n: 2, max: 2, more: 1 },
};
Object.defineProperty(TV.bell7, 'x', { value: 1 }); // 옛 화면 셈(view.js 의 previewPlay)이 읽던 이름. 화면이 game.playPreview 로 옮기면 지운다
const V = TV;

function t(n, id, name, rarity, price, group, unlock, short, desc, extra = {}) {
  return { n, id, name, short, desc, rarity, price, group, img: `assets/relics/r${String(n).padStart(2, '0')}.png`, legacy: n <= 32, unlock, easy: EASY.includes(id), ...extra };
}

const grow = '(라운드마다 4할씩 오른다)';

/** 단독으로 연쇄 콤보를 시동할 수 있는 극희소 부적들: 굿당·뽑기에서 매우 낮은 확률로만 등장한다 */
export const SOLO_CHAIN_TALISMANS = new Set(['fan', 'mirror', 'abacus', 'bangmangi', 'monomania', 'sinkal', 'bell7', 'gorush', 'foxtail', 'hongchain', 'handbell', 'doubleeye']);

/** 연쇄에 끼는 부적: 일반 부적은 같은 묶음 2장(또는 갈래 세트) 조합이 성립해야 발동하며 모일수록 한도가 는다(data/bonus.js 의 CHAIN.sets). 극희소 단독 연쇄 부적(SOLO_CHAIN_TALISMANS)만 단독 1회 발동 가능 */
const K = (set, on, every, act, n, go = 0) => ({ set, on, every, do: { act, n }, go });
export const KIN = {
  // 저절로 내기
  fan: K('auto', 'start', 1, 'auto', 1), totem: K('auto', 'chain', 4, 'auto', 1), sotdae: K('auto', 'match', 2, 'auto', 1), janggu: K('auto', 'yeol', 1, 'auto', 1), yeomdice: K('auto', 'auto', 1, 'flip', 1), twelvegates: K('auto', 'auto', 2, 'auto', 1), census: K('auto', 'auto', 3, 'auto', 1),
  // 뒤집기와 쪽
  mirror: K('flip', 'start', 1, 'flip', 2), hongchain: K('flip', 'tti', 1, 'flip', 2), fullmoon: K('flip', 'gwang', 1, 'flip', 1), candle: K('flip', 'match', 1, 'flip', 1), feather: K('flip', 'jjok', 1, 'flip', 1), magnetgw: K('flip', 'flip', 3, 'flip', 2), season: K('flip', 'match', 2, 'auto', 1),
  // 강탈
  sinkal: K('steal', 'start', 1, 'steal', 1), bell7: K('steal', 'steal', 1, 'auto', 1), foxbead: K('steal', 'steal', 1, 'flip', 1), bloodwind: K('steal', 'steal', 1, 'auto', 1), skullbeads: K('steal', 'steal', 1, 'flip', 1), bat: K('steal', 'pi', 20, 'auto', 1), doubleskin: K('steal', 'pi', 20, 'flip', 1),
  // 폭탄
  bangmangi: K('bomb', 'start', 1, 'gather', 1), monomania: K('bomb', 'start', 1, 'gather', 1), fuse: K('bomb', 'bomb', 1, 'flip', 2), bloodtalisman: K('bomb', 'bomb', 1, 'auto', 1), aftershock: K('bomb', 'bomb', 1, 'gather', 1), powder: K('bomb', 'bomb', 1, 'auto', 1),
  // 고
  abacus: K('go', 'start', 1, 'auto', 1), gorush: K('go', 'start', 1, 'flip', 2, 1), foxtail: K('go', 'start', 1, 'auto', 2, 1), heartdrum: K('go', 'auto', 1, 'flip', 1), jakdu: K('go', 'chain', 2, 'flip', 2), backwater: K('go', 'match', 1, 'auto', 1, 1),
};
const EARS = { start: () => '첫 패를 내면', auto: (n) => (n > 1 ? `화투가 저절로 ${n}장 나가면` : '화투가 저절로 나가면'), flip: (n) => (n > 1 ? `덱을 ${n}장 뒤집으면` : '덱을 뒤집으면'), match: (n) => (n > 1 ? `뒤집은 패가 짝을 ${n}번 먹으면` : '뒤집은 패가 짝을 먹으면'), jjok: () => '쪽이 나면', steal: (n) => (n > 1 ? `강탈이 ${n}번 터지면` : '강탈이 터지면'), bomb: () => '폭탄이 터지면', pi: (n) => `피가 ${n}장 늘면`, chain: (n) => `${n}연쇄에 닿으면`, gwang: () => '광을 먹으면', yeol: () => '열끗을 먹으면', tti: () => '띠를 먹으면' };
export function kinText(k, limit = null, solo = false) {
  const effect = (k.go ? '고를 외친 뒤 ' : '') + EARS[k.on](k.every) + ' ' + DO[k.do.act].t(k.do)[0] + '.';
  if (solo) {
    if (k.on === 'start') return '차례마다 한 번, ' + effect + ' (단독 연쇄 · 극희소)';
    return effect + ' ' + (limit == null ? '단독 1회 발동(극희소) · 같은 묶음 조합 시 증폭.' : '한 차례 최대 ' + limit + '회.');
  }
  if (limit === 0) return effect + ' 조합 미성립(같은 묶음 2장 또는 갈래 세트 필요).';
  if (limit != null && limit > 0) return effect + ' 조합 발동 · 한 차례 최대 ' + limit + '회.';
  return effect + ' 같은 묶음 2장 또는 갈래 세트 조합 시 발동.';
}
// 도감과 진열품에는 기본 조건을, 장착한 부적에는 현재 조합 기준을 쓴다.
export function equippedDesc(card, limit) {
  const k = KIN[card.id];
  return k && Number.isSafeInteger(limit) && limit >= 0 ? card.desc.replace(kinText(k, null, !!card.soloChain), kinText(k, limit, !!card.soloChain)) : card.desc;
}

/** 처음 하는 사람의 첫 굿당에 놓는 부적: 첫 판에서 이미 겪은 말만 쓰며 단독 연쇄 부적은 제외한다 */
const EASY = ['nojat', 'kingseal', 'coinstring', 'obanggi', 'fullmoon', 'candle', 'yeomdice', 'antler', 'loom', 'lonelylight', 'shears', 'gravekeeper', 'bloodbook', 'persimmon', 'piggy'];
const NTH = ['', '첫', '둘째', '셋째', '넷째', '다섯째', '여섯째'];
export const TALISMANS = [
  t(1, 'bell7', '칠성방울', 3, 24000, '피', 0, `${V.bell7.need}번째 강탈부터 ×${V.bell7.win}`, `패를 ${V.bell7.every}장 낼 때마다 강탈이 저절로 한 번 터진다. 강탈이 ${V.bell7.need}번 터지기 전에는 날 수 없고, 터진 뒤에는 배수가 ${V.bell7.win}배가 된다.`),
  t(2, 'abacus', '고집통 주판', 3, 18000, '고', 0, `고 외친 판 ×${V.abacus.x}`, `고를 한 번이라도 외친 판은 배수가 ${V.abacus.x}배가 된다.`),
  t(3, 'bloodtalisman', '피바람 부적', 2, 5500, '폭탄', 0, `폭탄 연쇄, ×${V.bloodtalisman.x}`, `폭탄이 터지면 전원 피 강탈이 ${V.bloodtalisman.n}번 더 연쇄 폭발한다. 폭탄을 터뜨린 판은 배수가 ${V.bloodtalisman.x}배가 된다.`),
  t(5, 'redbrush', '붉은 붓', 2, 14000, '광', 0, `덱에 8월 광 +${V.redbrush.n}장`, `덱에 8월 공산 광이 ${V.redbrush.n}장 더 섞인다. 8월을 봉인했다면 남은 월의 광이 대신 섞인다.`),
  t(6, 'gong', '놋쇠 징', 2, 10000, '냥', 0, `고 없이 스톱, 남은 패당 +${pc(V.gong.r)}`, `고를 한 번도 외치지 않고 스톱하면, 손에 남은 패 한 장마다 백귀에게 받을 돈이 ${pc(V.gong.r)}씩 늘어난다.`),
  t(7, 'skullbeads', '해골 염주', 2, 9000, '피', 0, `백귀 피 ${V.skullbeads.thr}장 미만이면 피박`, `백귀는 피가 ${V.skullbeads.thr}장 미만이면 피박이 된다. (기본 7장)`),
  t(8, 'samjae', '삼재 부적', 2, 13000, '수비', 0, `내가 피박을 안 쓴다, +${V.samjae.plus}배`, `백귀가 먼저 나도 나는 피박을 쓰지 않는다. 내 피가 모자라도 벌금이 2배가 되지 않는다. 언제나 +${V.samjae.plus}배.`),
  t(9, 'nojat', '저승 노잣돈', 1, 7500, '냥', 0, `자릿세 -${pc(1 - V.nojat.x)}`, `매 라운드 자릿세가 ${pc(1 - V.nojat.x)} 줄어든다.`),
  t(10, 'foxbead', '여우 구슬', 2, 6000, '주술', 0, `강탈 1회마다 점수 +${V.foxbead.pts}`, `한 번에 몇 명에게서 뺏어도 강탈 1회로 센다. 강탈마다 기본 점수에 ${V.foxbead.pts}점씩 더한다. 다음 판에도 유지되고 이번 게임이 끝나면 사라진다.`, { grow: true }),
  t(11, 'bangmangi', '도깨비 방망이', 2, 4500, '폭탄', 0, `흔들기 ×${V.bangmangi.x}`, `흔들기 배수가 2배가 아니라 ${V.bangmangi.x}배가 된다. 흔든 달을 폭탄으로 내면 그 폭탄도 ${V.bangmangi.x}배가 된다.`),
  t(12, 'mirror', '명두 거울', 3, 9000, '수비', 0, '뒤집을 패를 미리 본다', '다음에 뒤집힐 패가 보인다. 바닥에 짝이 없고 다음 패와 달이 같으면 손패에 쪽!이 뜬다.'),
  t(13, 'obanggi', '오방기', 2, 16000, '광', 0, `광 ${V.obanggi.n}장 먹고 시작`, `판이 시작될 때 무작위 광 ${V.obanggi.n}장을 먹고 시작한다.`),
  t(14, 'jakdu', '작두', 3, 14000, '고', 0, `첫 고부터 고마다 ×${V.jakdu.x}`, `${V.jakdu.min}고부터 고를 외칠 때마다 배수가 ${V.jakdu.x}배씩 더 곱해진다.`),
  t(15, 'bugeo', '액막이 북어', 2, 3000, '수비', 0, `+${V.bugeo.plus}배, 백귀 스톱 피해 절반`, `언제나 +${V.bugeo.plus}배. 백귀가 먼저 스톱했을 때 내는 돈이 절반이 된다. (마지막 연장에서 지면 날이 새므로 소용없다)`),
  t(16, 'coinstring', '엽전 꾸러미', 1, 7000, '냥', 0, `판마다 가진 냥 +${pc(V.coinstring.r)}`, `판이 끝날 때 가진 냥의 ${pc(V.coinstring.r)}가 이자로 붙는다. 최대 ${f(V.coinstring.max)}냥. ${grow}`),
  t(17, 'sinkal', '신칼', 2, 9000, '수비', 0, `백귀 족보를 깰 때마다 ×${V.sinkal.cut}`, `앞선 백귀가 노리는 패를 내가 먹어 족보를 깰 때마다 그 판의 배수가 ${V.sinkal.cut}배씩 곱해진다. 차례마다 저절로 백귀를 늦추고 피를 뜯는 힘도 ${V.sinkal.x}배가 된다.`),
  t(18, 'fan', '무당 부채', 3, 11000, '주술', 0, `판 시작 손패 +${V.fan.n}장`, `매 판 처음에 손패를 ${V.fan.n}장 더 받는다. 아래 자동 내기는 매 차례 따로 발동한다.`),
  t(19, 'incense', '고도리 향로', 2, 10000, '열끗', 0, `새 두 마리면 고도리, ×${V.incense.x}`, `고도리 새가 두 가지만 모여도 고도리로 친다. 고도리를 이루면 배수가 ${V.incense.x}배가 된다.`),
  t(20, 'threads', '청실홍실', 2, 4000, '띠', 0, `비띠가 만능, 단 ×${V.threads.x}`, `12월 비띠가 홍단·청단·초단의 빠진 띠 노릇을 한다. 단을 하나라도 이루면 배수가 ${V.threads.x}배가 된다.`),
  t(21, 'moonjar', '달항아리', 1, 11000, '수비', 0, `백귀 스톱에 ${V.moonjar.n}점 더 필요`, `백귀들이 스톱하려면 ${V.moonjar.n}점이 더 필요하다.`),
  t(22, 'ledger', '저승 명부', 1, 12000, '파산', 0, `판 시작에 백귀 ${V.ledger.n}명 탈락`, `결승을 제외한 매판 시작에 보스 외에 가장 가난한 백귀 ${V.ledger.n}명을 그 판에서 탈락시킨다. 두 백귀가 가진 냥의 ${pc(V.ledger.r)}를 받는다.`),
  t(23, 'goldtoad', '금두꺼비', 2, 6000, '로또', 0, `광값 ×${V.goldtoad.fee}`, `광값을 ${V.goldtoad.fee}배로 받는다. 이긴 판 뒤에도 광을 팔 수 있다. 이전 판에서 이미 쌓은 배수는 유지된다.`),
  t(24, 'thread', '삼신 실타래', 3, 15000, '수비', 0, `파산 1회 부활, +${V.thread.plus}배`, `언제나 +${V.thread.plus}배. 파산할 때 한 번, ${f(V.thread.ny)}냥을 쥐고 되살아난다. 자릿세로 죽었다면 그 자릿세는 면제되고, 마지막 연장에서 백귀가 먼저 났다면 냥이 남았어도 그 연장을 다시 친다. 고박으로 날이 새면 듣지 않는다. 쓰면 사라진다.`),
  t(25, 'mask', '광대 탈', 1, 6000, '광', 0, `광박 ×${V.mask.x}`, `광박 배수가 ${V.mask.x}배가 된다. (기본 2배)`),
  t(26, 'feather', '까치 깃털', 2, 5000, '피', 0, `쪽 등 강탈 ${V.feather.n}번 더, +${V.feather.plus}배`, `쪽·뻑 먹기·판쓸마다 ${V.feather.n}번 더 강탈한다. 따닥은 추가 강탈이 없다. 네 종류 모두 한 번마다 이번 판 배수 +${V.feather.plus}.`),
  t(27, 'janggu', '굿판 장구', 3, 7000, '열끗', 0, `열끗마다 영원히 +${V.janggu.plus}배`, `열끗을 한 장 먹을 때마다 이 부적에 +${V.janggu.plus}배가 쌓여 런이 끝날 때까지 남는다.`, { grow: true }),
  t(28, 'knot', '붉은 매듭', 2, 6000, '띠', 0, `홍단 띠 두 가지면 홍단, ×${V.knot.x}`, `홍단 띠가 ${V.knot.need}가지만 모여도 홍단으로 친다. 홍단을 이루면 배수가 ${V.knot.x}배가 된다.`),
  t(29, 'candle', '혼불 초', 1, 4000, '월', 0, `비를 피하면 ×${V.candle.x}`, `12월 비 패를 한 장도 먹지 않고 나면 배수가 ${V.candle.x}배가 된다. 비를 맞으면 혼불이 꺼진다.`),
  t(30, 'yeomdice', '염라 주사위', 1, 4000, '월', 0, `1~6월 한 가지마다 +${V.yeomdice.plus}배`, `주사위 눈은 여섯. 1월부터 6월까지, 먹은 월이 한 가지 늘 때마다 +${V.yeomdice.plus}배.`),
  t(31, 'gourd', '도깨비 호리병', 2, 5000, '수비', 0, `뻑 방지, +${V.gourd.plus}배`, `뻑이 나도 패가 묶이지 않고 그대로 먹는다. 강탈도 터진다. 언제나 +${V.gourd.plus}배.`),
  t(32, 'kingseal', '염라 옥새', 3, 20000, '주술', 0, `배수 x${V.kingseal.x} · 곱연산`, `왼쪽부터 계산해 이 칸에 도달한 배수를 ${V.kingseal.x}배로 만든다. 배수 4 → 8. 배수를 더하는 부적 뒤에 두면 유리하다.`),
  // ── 광 ──
  t(33, 'goldsamjae', '황금 삼재부', 3, 25000, '광', 120000, `광 1장당 ×${V.goldsamjae.x}`, `먹은 광 한 장마다 배수가 ${V.goldsamjae.x}배씩 곱해진다.`),
  t(34, 'magnetgw', '자석 광패부', 3, 12000, '광', 90000, '바닥 광의 짝을 덱에서 끌어온다', '차례가 끝날 때 바닥에 깔린 광마다 덱에서 같은 달의 패를 끌어와 짝으로 먹는다.'),
  t(35, 'fullmoon', '보름달 부적', 2, 6000, '광', 0, `광을 먹으면 손패 +${V.fullmoon.n}장`, `광을 먹은 차례마다 손패를 ${V.fullmoon.n}장 더 받는다. 8월 공산 패를 한 장 먹을 때마다 +${V.fullmoon.pts}점.`),
  t(36, 'raincoat', '도롱이 부적', 1, 4000, '광', 0, '비광도 온전한 광', `비광을 온전한 광으로 친다. 12월 패를 한 장 먹을 때마다 +${V.raincoat.plus}배.`),
  t(37, 'lonelylight', '외광 부적', 1, 7000, '광', 0, `광 ${V.lonelylight.need}장이면 오광`, `광을 ${V.lonelylight.need}장만 모아도 오광으로 쳐서 15점을 받는다.`),
  t(38, 'darkmoon', '그믐 부적', 4, 4000, '광', 60000, `광 포기, 배수 ×${V.darkmoon.x}`, `광으로는 점수도 광박도 얻지 못한다. 대신 배수가 ${V.darkmoon.x}배가 된다.`),
  // ── 띠 ──
  t(39, 'hongchain', '홍단 연쇄부', 3, 16000, '띠', 90000, `띠를 먹으면 덱 ${V.hongchain.n}장 더 뒤집기`, '뒤집힌 패가 바닥과 같은 달이면 먹는다.'),
  t(40, 'loom', '베틀 부적', 2, 7000, '띠', 0, `띠를 먹으면 백귀가 쉰다`, `띠를 먹은 차례에는 백귀들이 베 짜는 소리에 홀려 움직이지 못한다(판마다 ${V.loom.rest}번까지). 먹은 띠 한 장마다 +${V.loom.pts}점.`),
  t(41, 'indigo', '쪽빛 천 부적', 2, 9000, '띠', 0, `청단 띠 두 가지면 청단, ×${V.indigo.x}`, `청단 띠가 ${V.indigo.need}가지만 모여도 청단으로 친다. 청단을 이루면 배수가 ${V.indigo.x}배가 된다.`),
  t(42, 'mourning', '상복 부적', 2, 7000, '띠', 40000, `초단 띠 두 가지면 초단, ×${V.mourning.x}`, `초단 띠가 ${V.mourning.need}가지만 모여도 초단으로 친다. 초단을 이루면 배수가 ${V.mourning.x}배가 된다.`),
  t(43, 'shears', '비단 가위 부적', 2, 7000, '띠', 0, `띠 ${V.shears.min}장 ×${V.shears.x}, 열끗 무효`, `띠를 ${V.shears.min}장 이상 모으면 배수가 ${V.shears.x}배가 된다. 대신 열끗과 고도리로는 점수를 얻지 못한다. (열끗을 세는 부적은 그대로 듣는다)`),
  // ── 열끗 ──
  t(44, 'birdcage', '새장 부적', 1, 9000, '열끗', 0, `새 한 마리마다 +${V.birdcage.plus}배`, `고도리 새(2월·4월·8월 열끗)를 한 장 먹을 때마다 +${V.birdcage.plus}배.`),
  t(45, 'antler', '사슴뿔 부적', 1, 7000, '열끗', 0, `열끗 1장당 +${V.antler.pts}점`, `먹은 열끗 한 장마다 +${V.antler.pts}점이 붙는다.`),
  t(46, 'boar', '멧돼지 부적', 2, 6000, '열끗', 0, `${V.boar.fast}차례 안에 나면 ×${V.boar.x}`, `판이 시작되고 ${V.boar.fast}차례 안에 나면 배수가 ${V.boar.x}배가 된다. 7월로 짝을 맞추면 덱에서 ${V.boar.n}장을 더 뒤집는다. 뒤집힌 패가 바닥과 같은 달이면 먹는다.`),
  t(47, 'crane', '천년학 부적', 3, 11000, '열끗', 80000, `열끗 ${V.crane.max}장 이하 ×${V.crane.x}`, `열끗을 ${V.crane.max}장까지만 먹고 나면 배수가 ${V.crane.x}배가 된다.`),
  t(48, 'chrysanwine', '국화주 부적', 1, 4000, '열끗', 0, `9월 열끗은 쌍피, +${V.chrysanwine.plus}배`, `9월 열끗이 쌍피 노릇까지 한다. 한 장 먹을 때마다 +${V.chrysanwine.plus}배.`),
  // ── 피 ──
  t(49, 'bloodwind', '피바람 강탈부', 3, 9000, '피', 90000, `피박 싹쓸이 · ${V.bloodwind.per}피당 배수 +${V.bloodwind.plus}`, `강탈 시 피박인 백귀의 피를 모두 뺏는다. 따닥은 1피씩만 뺏는다. 이번 판에 강탈한 피 ${V.bloodwind.per}장마다 +${V.bloodwind.plus}배.`),
  t(50, 'doubleskin', '도깨비 쌍피부', 3, 9000, '피', 90000, '모든 피가 쌍피', `먹은 홑피도 빼앗은 피도 전부 ${V.doubleskin.x}장으로 친다.`),
  t(51, 'leech', '거머리 부적', 1, 5000, '피', 0, `보너스 ${V.leech.from}장째부터 낼 때마다 강탈`, `한 차례에 보너스패를 ${V.leech.from}장째 낼 때부터, 낼 때마다 강탈이 ${V.leech.n}번 터진다.`, { bonus: 'any' }),
  t(52, 'bat', '흡혈 박쥐부', 2, 11000, '피', 0, `뜯은 피 ${V.bat.per}장마다 영원히 +${V.bat.plus}배`, `강탈한 피 ${V.bat.per}장마다 이 부적에 +${V.bat.plus}배가 쌓여 런이 끝날 때까지 남는다.`, { grow: true }),
  t(53, 'bloodpact', '혈서 부적', 4, 9000, '피', 60000, `강탈 ${V.bloodpact.x}배, 백귀는 독이 오른다`, `강탈로 뜯는 피가 ${V.bloodpact.x}배가 되고, 강탈이 터진 판은 배수도 ${V.bloodpact.xm}배가 된다. 대신 강탈이 터질 때마다 백귀들이 독이 올라 실수가 준다. 처음 터지면 절반이 된다.`),
  t(54, 'emptyhand', '빈손 부적', 2, 4000, '피', 0, `직접 먹은 피 ${V.emptyhand.max}장 미만 +${V.emptyhand.pts}점`, `직접 먹은 피가 ${V.emptyhand.max}장 미만일 때만 두 효과가 적용된다. 점수 +${V.emptyhand.pts}, 피를 직접 먹지 않은 차례마다 배수 x${V.emptyhand.x}. 뺏은 피는 직접 먹은 피에서 제외한다.`),
  t(55, 'whiteskin', '백피 부적', 2, 11000, '피', 0, `피 ${V.whiteskin.min}장 모으면 ×${V.whiteskin.x}`, `피를 ${V.whiteskin.min}장 채우면 배수가 ${V.whiteskin.x}배가 된다.`),
  t(56, 'overflow', '넘치는 잔 부적', 2, 8000, '피', 40000, `${V.overflow.from}장 넘긴 피는 1장에 2점`, `피가 ${V.overflow.from}장을 넘으면 넘친 피는 한 장에 2점씩 친다. ${V.overflow.max}장까지 듣는다.`),
  t(57, 'fireback', '맞불 부적', 2, 6000, '수비', 0, `보너스 ${V.fireback.need}장마다 영원히 +${V.fireback.plus}배`, `한 차례에 보너스패가 ${V.fireback.need}장 이어질 때마다 이 부적에 +${V.fireback.plus}배가 쌓여 런이 끝날 때까지 남는다.`, { grow: true, bonus: 'pile' }),
  t(58, 'ragpicker', '넝마주이 부적', 1, 6000, '피', 0, `판 중 탈락한 백귀의 피 ${pc(V.ragpicker.r)}`, `판 도중 한 번에 탈락한 백귀들의 남은 피를 합쳐 ${pc(V.ragpicker.r)}를 내 피로 가져온다. 10장이면 4장, 2장이면 0장. 소수점은 버리고 판 끝 정산은 제외한다.`),
  // ── 고 ──
  t(59, 'gorush', '고 폭주부', 3, 19000, '고', 120000, `고마다 ×${V.gorush.x}`, `고 배수가 고를 외칠 때마다 ${V.gorush.x}배씩 커진다. (기본은 2배씩)`),
  t(60, 'heartdrum', '심장 북 부적', 2, 12000, '고', 0, `고마다 +${V.heartdrum.plus}배`, `이번 판에 외친 고 한 번마다 +${V.heartdrum.plus}배.`),
  t(61, 'backwater', '배수진 부적', 4, 15000, '고', 60000, `${V.backwater.min}고부터 ×${V.backwater.x}, 고 없으면 절반`, `고를 한 번도 안 외치면 배수가 절반이 된다. ${V.backwater.min}고부터는 배수가 ${V.backwater.x}배가 된다.`),
  t(62, 'persimmon', '곶감 부적', 2, 6000, '주술', 0, `첫 ${V.persimmon.calm}차례 백귀 멈춤, +${V.persimmon.plus}배`, `판의 첫 ${V.persimmon.calm}차례 동안 백귀들이 곶감이 무서워 꼼짝 못 한다. +${V.persimmon.plus}배. 판이 끝날 때마다 ${V.persimmon.step}배씩 줄고, 다 먹으면 사라진다.`, { grow: true }),
  t(63, 'foxtail', '여우 꼬리부', 3, 9000, '고', 40000, `고를 외치면 손패 +${V.foxtail.n}장, 짝 보장`, `고를 외칠 때마다 손패를 ${V.foxtail.n}장 더 받고, 다음에 뒤집는 패가 반드시 바닥과 짝이 맞는다.`),
  t(64, 'lastcandle', '마지막 초 부적', 2, 8000, '고', 0, `손패 ${V.lastcandle.max}장 이하 ×${V.lastcandle.x}`, `손패가 ${V.lastcandle.max}장 이하로 남았을 때 나면 배수가 ${V.lastcandle.x}배가 된다.`),
  // ── 폭탄 ──
  t(65, 'fuse', '도화선 부적', 2, 14000, '폭탄', 0, `폭탄 뒤 덱에서 ${V.fuse.n}장 더 뒤집기`, '뒤집힌 패가 바닥과 같은 달이면 먹는다.'),
  t(66, 'handbell', '요령 부적', 1, 5000, '폭탄', 0, `보너스 ${V.handbell.need}장마다 한 번 더 · 단독 연쇄`, `판을 열 때 보너스패를 ${V.handbell.hand}장 더 든다. 한 차례에 보너스패를 ${V.handbell.need}장 뽑을 때마다, 손에서 ${V.handbell.toss}장이 저절로 나가고 보너스패를 ${V.handbell.draw}장 더 뽑는다. (단독 연쇄 · 극희소: 조합 없이도 자동 연쇄 발동)`, { bonus: 'pile' }),
  t(67, 'powder', '화약고 부적', 3, 24000, '폭탄', 120000, `판마다 폭탄패 ${V.powder.n}장, 손패 -${V.powder.hand}장`, `판이 시작될 때마다 저승 폭탄패 ${V.powder.n}장이 손에 들어온다. 대신 손패를 ${V.powder.hand}장 덜 받는다.`),
  t(68, 'aftershock', '여진 부적', 2, 14000, '폭탄', 40000, `폭탄 뒤 손패 +${V.aftershock.hand}장, 강탈 +${V.aftershock.n}번`, `폭탄이 터지면 손패를 ${V.aftershock.hand}장 새로 받고, 다음 패를 낼 때 강탈이 한 번 더 이어진다.`),
  // ── 파산 ──
  t(69, 'hellabacus', '저승 주판부', 2, 16000, '파산', 150000, `이번 판 탈락 1명당 +${V.hellabacus.pts}점`, `족보가 3점 이상이면 배수 계산을 마친 뒤 이번 판 탈락자 한 명당 ${V.hellabacus.pts}점을 더한다. 백귀 10명이 탈락했으면 최종 점수 +20점.`),
  t(70, 'gravekeeper', '묘지기 부적', 2, 8000, '파산', 0, `탈락 1명당 배수 +${V.gravekeeper.plus}`, `판 도중이나 정산 때 백귀가 탈락하면 한 명당 배수 +${V.gravekeeper.plus}. 10명이면 배수 +0.8. 다음 판에 백귀가 돌아와도 이번 도전이 끝날 때까지 쌓인 값은 남는다.`, { grow: true }),
  t(71, 'axeman', '망나니 칼 부적', 3, 9000, '파산', 0, `고마다 ${V.axeman.n}명·열끗마다 ${V.axeman.yeol}명 탈락`, `고를 외칠 때마다 가장 가난한 백귀 ${V.axeman.n}명, 열끗을 한 장 먹을 때마다 ${V.axeman.yeol}명이 그 판에서 탈락하고 가진 냥을 내가 받는다. 스톱 때 판돈의 ${pc(V.axeman.r)} 이상 털린 백귀는 남은 냥까지 털려 파산한다.`),
  t(72, 'census', '호적부', 2, 6000, '월', 40000, `한 월 ${V.census.n}장마다 +${V.census.plus}배`, `같은 월의 패를 ${V.census.n}장 먹어 한 집안을 채울 때마다 +${V.census.plus}배.`),
  t(73, 'bloodbook', '피 묻은 족보', 3, 12000, '냥', 0, `구매마다 x1 → x${1+V.bloodbook.x} → …`, `이 부적을 얻은 뒤 굿당에서 살 때마다 곱하는 수가 ${V.bloodbook.x}씩 커진다. 한 번 사면 배수 x${1+V.bloodbook.x}, 두 번 사면 배수 x${1+2*V.bloodbook.x}. 다음 판에도 유지된다.`, { grow: true }),
  t(74, 'totem', '장승 부적', 2, 12000, '주술', 0, `왼쪽 끝 +${V.totem.pts}점, 오른쪽 ×${V.totem.x}`, `맨 왼쪽 부적이면 +${V.totem.pts}점, 맨 오른쪽 부적이면 배수가 ${V.totem.x}배가 된다. 혼자 붙어 있으면 둘 다 듣는다.`),
  // ── 냥 ──
  t(75, 'piggy', '복돼지 부적', 1, 4000, '냥', 0, `빈손으로 나가면 냥 +${pc(V.piggy.r)}`, `굿당을 그냥 나가면 보유 냥의 ${pc(V.piggy.r)}를 받고 자릿세를 낸다. 이 부적을 산 굿당은 제외. 복전·냥 구매, 진열 선물 수령, 합굿은 발동을 막고 리롤은 허용된다. 기본 한도 ${f(V.piggy.max)}냥. ${grow}`),
  t(76, 'pawn', '전당표', 1, 4000, '냥', 0, `보너스마다 ${f(V.pawn.ny)}냥, +${V.pawn.plus}배`, `보너스패를 한 장 낼 때마다 그 자리에서 ${f(V.pawn.ny)}냥을 받고 ${grow}, 그 판에 +${V.pawn.plus}배가 붙는다.`, { bonus: 'any' }),
  t(77, 'taxfree', '탈세 부적', 4, 20000, '냥', 60000, `자릿세 0 ·×${V.taxfree.m}· 백귀 실수↑`, `자릿세 면제. 배수 x${V.taxfree.m}. 백귀가 실수할 확률이 ${V.taxfree.x}배가 된다. 원래 10%면 12%, 최대 100%.`),
  t(78, 'foundling', '업둥이 부적', 2, 7000, '주술', 0, '빈 칸에 일반 부적이 굴러든다', `판이 시작될 때 빈 칸이 있으면 아직 없는 일반 부적 ${V.foundling.n}장이 무작위로 굴러든다.`),
  t(79, 'compound', '복리 장부', 3, 14000, '냥', 90000, `가진 냥 ${f(V.compound.per)}마다 +${V.compound.plus}배`, `보유한 냥 ${f(V.compound.per)}마다 +${V.compound.plus}배. 최대 +${V.compound.max}배까지.`),
  t(80, 'iou', '차용증', 4, 1000, '냥', 60000, `${f(V.iou.ny)}냥 빌리고 수금 -${pc(V.iou.r)}`, `붙이는 즉시 ${f(V.iou.ny)}냥을 빌린다. 대신 붙어 있는 동안 스톱으로 받을 돈의 ${pc(V.iou.r)}를 돈놀이꾼이 먼저 떼어 간다. 떼어 내려면 빌린 돈을 갚아야 한다.`),
  // ── 월 ──
  t(81, 'season', '세시 부적', 2, 10000, '월', 0, `운수 월을 먹을 때마다 ×${V.season.x}`, `판마다 손에 쥔 달 하나가 운수 월이 된다. 그 달의 패를 먹으면 배수가 ${V.season.x}배씩 곱해지고, 운수는 다음 달로 넘어간다.`),
  t(82, 'twelvegates', '열두 대문 부적', 3, 12000, '월', 80000, `${V.twelvegates.min}가지 월이면 ×${V.twelvegates.x}`, `한 판에 서로 다른 월을 ${V.twelvegates.min}가지 이상 먹으면 배수가 ${V.twelvegates.x}배가 된다.`),
  t(83, 'monomania', '외골수 부적', 2, 13000, '월', 0, `한 월 ${V.monomania.a}장이면 ×${V.monomania.xa}`, `한 월의 패를 ${V.monomania.a}장 이상 먹으면 배수가 ${V.monomania.xa}배, ${V.monomania.b}장 이상이면 ${V.monomania.xb}배가 된다.`),
  t(84, 'sealjar', '봉인 항아리 부적', 2, 8000, '월', 40000, `손질 월마다 ×${V.sealjar.x}`, `달 축복·쌍피 각인·봉인으로 손질한 월 하나마다 배수가 ${V.sealjar.x}배씩 곱해진다.`),
  t(85, 'shiftfox', '둔갑 여우 부적', 2, 15000, '월', 0, `짝 없이 내면 ${V.shiftfox.n}장 더 뒤집기`, `짝이 없는 패를 내면 덱에서 ${V.shiftfox.n}장을 더 뒤집는다. 뒤집힌 패가 바닥과 같은 달이면 먹는다.`),
  t(86, 'doubleeye', '겹눈 부적', 2, 7000, '주술', 0, '차례마다 첫 보너스 2회 · 단독 연쇄', `차례마다 처음으로 들은 내 보너스패의 능력이 ${V.doubleeye.times}번 듣는다. (단독 연쇄 · 극희소: 조합 없이도 자동 연쇄 발동)`, { bonus: 'pile' }),
  // ── 수비 ──
  t(87, 'karmamirror', '업경대 부적', 2, 5000, '피', 0, `쌍피 ${V.karmamirror.max}장 이하 ×${V.karmamirror.x}`, `쌍피를 ${V.karmamirror.max}장까지만 먹고 나면 배수가 ${V.karmamirror.x}배가 된다. 욕심은 거울에 비친다. 빼앗은 피는 세지 않는다.`),
  t(88, 'thorn', '엄나무 부적', 1, 6000, '수비', 0, `보너스 낼 때마다 영원히 +${V.thorn.plus}배`, `보너스패를 한 장 낼 때마다 이 부적에 +${V.thorn.plus}배가 쌓여 런이 끝날 때까지 남는다.`, { grow: true, bonus: 'pile' }),
  t(89, 'ghostgate', '귀문 반전부', 2, 8000, '수비', 0, '고 뒤 패배 1회 뒤집기', '고를 외친 뒤 백귀가 먼저 나면 한 번, 벌금을 없애고 거꾸로 그 백귀를 파산시켜 판돈을 빼앗는다. 판은 계속된다. 쓰면 타서 사라진다.'),
  t(90, 'yut', '윷가락 부적', 2, 11000, '로또', 0, `판마다 윷 던져 최대 ×${Math.max(V.yut.gae, V.yut.geol, V.yut.x4, V.yut.x5)}`, `판마다 윷을 던져 그 판 내내 듣는다. 도 +${V.yut.pts}점 · 개 ×${V.yut.gae} · 걸 ×${V.yut.geol} · 윷 ×${V.yut.x4} · 모 ×${V.yut.x5}.`),
  t(91, 'bribe', '뇌물 봉투', 1, 8000, '수비', 0, `고 전 백귀 스톱 ${V.bribe.n}번 막기`, `내가 고를 외치기 전에 백귀가 스톱을 외치려 하면 판마다 ${V.bribe.n}번, 보유 냥의 ${pc(V.bribe.r)}를 내고 막는다. 그 백귀의 점수는 0이 되고, 피 ${V.bribe.pi}장을 내게 내놓는다. 고를 외친 뒤에는 듣지 않는다.`),
  t(92, 'strawdoll', '제웅 부적', 2, 5500, '수비', 0, `보스 공격 ${V.strawdoll.n}회 방어 · 배수 ×${V.strawdoll.x}`, `보스가 살아 있는 동안 배수가 ${V.strawdoll.x}배가 된다. 저승길 결승의 전용 규칙은 막지 못한다. 그 밖의 보스 공격은 한 판에 ${V.strawdoll.n}번까지 대신 맞아 준다. 기본 결승에선 염라가 요구하는 고 ${V.strawdoll.n}번을 대신한다.`),
  // ── 로또 ──
  t(93, 'gambler', '광팔이 승부부', 3, 15000, '로또', 90000, `광값 ×${V.gambler.fee}, +${V.gambler.plus}배`, `광값을 ${V.gambler.fee}배로 받는다. 이긴 판 뒤에도 광을 팔 수 있다. 직접 치는 판에는 언제나 +${V.gambler.plus}배.`),
  t(94, 'millstone', '삼도천 맷돌', 2, 6000, '주술', 0, '배수 합연산 · 오른쪽 소멸', '판 끝에 바로 오른쪽 부적이 사라진다. 원래 정가 1,000냥마다 다음 판부터 배수 +3. 맨 오른쪽에 두면 소모 없이 누적값을 유지한다. 소모성 부적과 차용증은 제외.', { grow: true }),
  t(95, 'ghostlotto', '귀신 복권', 2, 10000, '로또', 0, '판이 끝나면 자동 추첨', `판이 끝나면 자동 추첨한다. 당첨금은 보유금에 더한다. ${pc(V.ghostlotto.p[0] + V.ghostlotto.p[1] + V.ghostlotto.p[2])}로 당첨되고, 상금은 ${f(V.ghostlotto.ny[2])}냥·${f(V.ghostlotto.ny[1])}냥·${f(V.ghostlotto.ny[0])}냥. ${grow}`),
  // ── 주술 ──
  t(96, 'echo', '메아리 부적', 3, 10000, '주술', 150000, '오른쪽 부적 복제', `바로 오른쪽 부적의 효과를 똑같이 한 번 더 내고, 베끼는 동안 배수도 ${V.echo.x}배가 된다. (금기 부적과 쓰면 사라지는 부적은 베끼지 못한다)`),
  t(97, 'sotdae', '솟대 부적', 2, 9000, '주술', 0, `양옆 부적이 같은 갈래면 ×${V.sotdae.x}`, `바로 왼쪽과 오른쪽 부적이 같은 갈래면 배수가 ${V.sotdae.x}배가 된다.`),
  t(98, 'emptyaltar', '빈 제단부', 3, 11000, '주술', 80000, `빈 부적 칸마다 ×${V.emptyaltar.x}`, `비어 있는 부적 칸 하나마다 배수가 ${V.emptyaltar.x}배씩 곱해진다.`),
  t(99, 'curselock', '저주 사슬부', 4, 18000, '주술', 60000, `×${V.curselock.x}, 판마다 저주패 ${V.curselock.n}장`, `배수가 ${V.curselock.x}배가 된다. 대신 판마다 손패 ${V.curselock.n}장이 짝 없는 저주패로 바뀐다.`),
  t(100, 'soulbond', '혼 계약서', 4, 2000, '주술', 60000, `부적 칸 +${V.soulbond.n}, 판마다 냥 -${pc(V.soulbond.r)}`, `부적 칸이 ${V.soulbond.n}개 늘어난다. (모두 아홉 칸까지) 대신 판이 끝날 때마다 보유 냥의 ${pc(V.soulbond.r)}를 바친다.`),
  t(101, 'rebirth', '환생 부적', 2, 3000, '주술', 0, '고정패 유지 · 일반패 교체', `내 차례에 손패가 3장 이상이고 짝 맞는 패가 ${V.rebirth.max}장 이하면 일반 화투만 바꾸고 ${V.rebirth.more}장을 더 받는다. 시작 요괴패와 보너스패, 헛패는 그대로 둔다. 판마다 ${V.rebirth.n}번까지.`),
];
for (const x of TALISMANS) {
  if (SOLO_CHAIN_TALISMANS.has(x.id)) x.soloChain = true;
  const k = KIN[x.id]; if (!k) continue;
  x.chain = { on: k.on, every: k.every, do: k.do, go: k.go };
  x.link = linkOf([{ act: 'ear', on: k.on, every: k.every, do: k.do }], k.go ? { if: 'go', n: 1 } : null, k.set);
  const kt = kinText(k, null, !!x.soloChain);
  x.desc = (x.desc.startsWith('뒤집힌 패가') ? `${kt} ${x.desc}` : `${x.desc} ${kt}`).trim();
}
// 한 장을 읽는 동안 덧셈과 곱셈의 단위가 바뀌지 않게 한다.
export const effectText = text => text.replace(/영원히/g, '이번 게임 동안').replace(/런이 끝날 때까지/g, '이번 게임이 끝날 때까지')
  .replace(/(?:배수\s*)?\+([\d,.]+)배/g, '배수 +$1').replace(/×(?=\d)/g, 'x');
for (const card of [...TALISMANS, ...SINMUL]) {
  card.short = effectText(card.short.replace(/영원히 /g, ''));
  card.desc = effectText(card.desc);
}
export const TALISMAN_BY_ID = Object.fromEntries([...TALISMANS, ...SINMUL].map((x) => [x.id, x])) /* 신물 8종까지 */;

export const RARITY = { 1: { name: '일반' }, 2: { name: '희귀' }, 3: { name: '전설' }, 4: { name: '금기' }, 5: { name: '신물' } };

/** 변형: 부적이 발동한 바로 뒤에 한 번 더 얹힌다. p = 진열될 확률 (금간·피칠은 p: 0으로 소지의 제단 전용 각인) */
export const EDITIONS = {
  foil: { id: 'foil', name: '금박', pts: 15, p: 0.08, price: 3000, desc: '점수를 셀 때 +15점을 더 얹는다.' },
  holo: { id: 'holo', name: '오방빛', plus: 4, p: 0.05, price: 6000, desc: '본래 효과를 계산한 뒤 배수 +4 · 3배 → 7배.' },
  jusa: { id: 'jusa', name: '주사', x: 1.5, p: 0.03, price: 8000, desc: '점수를 셀 때 배수를 1.5배 더 곱한다.' },
  geum: { id: 'geum', name: '금간', x: 2.2, p: 0, price: 0, altar: true, desc: '점수를 셀 때 배수를 2.2배 더 곱한다. 3판 뒤 금이 가 부서진다. (제단 각인)' },
  pichil: { id: 'pichil', name: '피칠', x: 1.8, p: 0, price: 0, altar: true, desc: '점수를 셀 때 배수를 1.8배 더 곱한다. 판이 끝날 때마다 복전 2를 바친다. (부족하면 냥 최대 5% · 제단 각인)' },
};

/** 덱 손질 — 부적이 아니라 굿당에서 그 자리에 치르는 의식 */
export const DECK_OPS = {
  bless: { id: 'bless', kind: 'bless', name: '달 축복', short: '고른 달 먹을 때마다 피 +2장', desc: '고른 월의 패를 짝지어 먹을 때마다 신령의 복으로 피 +2장을 추가로 얻는다. 최대 세 달.', price: 12000, rarity: 2, group: '덱', img: 'assets/relics/r04.png' },
  compress: { id: 'compress', kind: 'compress', name: '귀신 덱 압축', short: '양쪽 덱 한 달 봉인', desc: '다음 판부터 내 패와 백귀가 낼 패, 공용 덱에서 고른 달을 뺀다. 양쪽 모두 짝이 더 잘 맞는다. 최대 두 달.', price: 14000, rarity: 2, group: '덱', img: 'assets/relics/r04.png' },
  inscribe: { id: 'inscribe', kind: 'inscribe', name: '쌍피 각인', short: '월 하나 피 → 쌍피', desc: '고른 월의 피가 전부 쌍피(2장짜리)가 된다.', price: 6000, rarity: 1, group: '덱', img: 'assets/icons/i16.png' },
  burn: { id: 'burn', kind: 'burn', name: '부정풀이', short: '저주패 모두 소각', desc: '주머니에 든 저주패를 모두 불태워 없앤다.', price: 5000, rarity: 1, group: '덱', img: 'assets/cards/sp_curse.png' },
};

// ── 옛 이름 호환 ──
export const RELICS = TALISMANS;
export const RELIC_BY_ID = { ...TALISMAN_BY_ID, ...DECK_OPS };

// 영구 강화 — 공덕(판을 끝낼 때마다 쌓이는 메타 재화)으로 구매
export const PERMA = [
  { id: 'p_purse', name: '두둑한 노잣돈', desc: '시작 냥 +2,500', max: 5, cost: [30, 60, 120, 200, 320] },
  { id: 'p_hand', name: '넓은 손바닥', desc: '손패 +1장', max: 1, cost: [400] },
  { id: 'p_steal', name: '손버릇', desc: '강탈마다 피 +3장', max: 5, cost: [40, 80, 140, 220, 340] },
  { id: 'p_lotto', name: '점괘 눈썰미', desc: '오늘의 점괘 한 장 적중 확률 +2%p', max: 5, cost: [40, 80, 140, 220, 340] },
  { id: 'p_rent', name: '저승 연줄', desc: '자릿세 -5%', max: 4, cost: [60, 120, 200, 320] },
  { id: 'p_shop', name: '단골 굿당', desc: '상점 값 -5%', max: 4, cost: [60, 120, 200, 320] },
  { id: 'p_slot', name: '부적 고리', desc: '부적 칸 +1', max: 2, cost: [300, 700] },
];
export const PERMA_BY_ID = Object.fromEntries(PERMA.map((x) => [x.id, x]));
export const PERMA_MAX = Object.fromEntries(PERMA.map((x) => [x.id, x.max]));

/** 갈래마다 손이 무엇을 다르게 하는가 (굿당 카드의 쪽지 · 도감). 열쇠는 부적의 group. id 그 일을 하는 부적 · short 굵은 줄 · desc 한 문장. 피에는 길이 둘이라 alt 가 하나 더 있다 */
export const WAYS = {
  피: { id: 'bell7', short: '강탈부터 터뜨린다', desc: `먼저 강탈을 ${V.bell7.need}번 터뜨려야 날 수 있으니 판을 길게 끌며 피를 쓸어 담는다.`, alt: { id: 'emptyhand', short: '피를 피해 간다', desc: `피 짝은 두고 광·열끗·띠만 골라 먹는다. 피를 거른 차례마다 배수가 ${V.emptyhand.x}배가 된다.` } },
  고: { id: 'foxtail', short: '손패로 고를 민다', desc: `고를 외칠 때마다 손패가 ${V.foxtail.n}장 늘어 남들보다 더 오래 고를 부른다.` },
  폭탄: { id: 'aftershock', short: '폭탄 뒤 새 손패', desc: `같은 달 석 장을 아끼지 않고 터뜨려 손패 ${V.aftershock.hand}장과 강탈을 이어 받는다.` },
  광: { id: 'fullmoon', short: '광으로 손을 불린다', desc: `광을 먹은 차례마다 손패 ${V.fullmoon.n}장을 더 받으니 점수보다 광부터 먹는다.` },
  냥: { id: 'gong', short: '고 없이 멈춘다', desc: '점수가 나면 고를 외치지 않고 손패가 많이 남았을 때 바로 멈춘다.' },
  수비: { id: 'sinkal', short: '백귀 족보를 깬다', desc: '내 짝보다 앞선 백귀가 노리는 패를 먼저 먹어 배수를 곱한다.' },
  주술: { id: 'persimmon', short: '첫머리에 몰아친다', desc: `백귀가 떠는 첫 ${V.persimmon.calm}차례 동안 위험 없이 큰 패를 노린다.` },
  열끗: { id: 'boar', short: '빠르게 난다', desc: `${V.boar.fast}차례 안에 나려고 짝이 맞는 패부터 서둘러 낸다.` },
  띠: { id: 'loom', short: '띠로 백귀를 재운다', desc: '백귀가 스톱하려는 차례에 띠를 먹어 그 차례를 통째로 쉬게 한다.' },
  파산: { id: 'axeman', short: '고와 열끗으로 목을 친다', desc: `고마다 ${V.axeman.n}명, 열끗마다 ${V.axeman.yeol}명이 쓰러지니 점수보다 머릿수를 줄인다.` },
  로또: { id: 'goldtoad', short: '광을 팔아 냥을 받는다', desc: '보통은 지난 판에 졌을 때만 광을 판다. 금두꺼비·광팔이 승부부·광팔이 세트가 있으면 첫 판과 결승 외에는 언제든 판다.' },
  월: { id: 'season', short: '달을 차례로 쫓는다', desc: '운수 월을 먹으면 다음 달로 넘어가니 이어질 달을 손에 남겨 둔다.' },
};

/** 갈래 세트: 같은 갈래의 부적이 n장 모이면 판의 룰이 하나 바뀐다. 수치는 여기서만 만진다 */
export const SV = {
  광: { n: 3, max: 1 }, 띠: { n: 3, min: 3 }, 열끗: { n: 3, min: 3 }, 피: { n: 3, k: 1, max: 1 }, 고: { n: 3, calm: 0.5 }, 폭탄: { n: 3, hand: 2 }, 냥: { n: 3, hand: 4, x: 2.5 },
  수비: { n: 3 }, 주술: { n: 3, call: 3 }, 파산: { n: 3, k: 3 }, 로또: { n: 3, back: 0.5 }, 월: { n: 3, cards: 4, k: 2 },
};
const S = SV;
/** short 스물두 자 안 · desc 한두 문장. 화면은 game.setInfo() 로 지금 몇 장인지까지 받는다 */
// 저장·세트 판정에 쓰는 기존 갈래 키는 유지하고, 화면에는 실제 효과 이름을 쓴다.
export const groupTitle = key => key === '로또' ? '광팔이' : key;
export const SETS = {
  광: { short: `광을 먹으면 강탈, 판마다 ${S.광.max}번`, desc: `광을 먹은 차례에 강탈이 한 번 터진다. 판마다 ${S.광.max}번까지.` },
  띠: { short: `띠 ${S.띠.min}장부터 점수`, desc: `띠가 5장이 아니라 ${S.띠.min}장부터 1점씩 족보가 된다.` },
  열끗: { short: `열끗 ${S.열끗.min}장부터 점수`, desc: `열끗이 5장이 아니라 ${S.열끗.min}장부터 1점씩 족보가 된다.` },
  피: { short: `쌍피를 먹으면 강탈, 판마다 ${S.피.k * S.피.max}번`, desc: `쌍피를 먹은 차례에 강탈이 ${S.피.k}번 터진다. 판마다 ${S.피.max}번까지.` },
  고: { short: '고를 외쳐도 백귀가 덜 날카롭다', desc: `고를 외칠 때 백귀들이 독이 올라 실수가 주는 폭이 ${pc(1 - S.고.calm)} 작아진다.` },
  폭탄: { short: `손에 ${S.폭탄.hand}장이면 폭탄`, desc: `같은 달을 손에 ${S.폭탄.hand}장만 쥐어도 바닥에 짝이 있으면 폭탄이 된다.` },
  냥: { short: `손패 ${S.냥.hand}장 남기면 수금 ×${S.냥.x}`, desc: `손패를 ${S.냥.hand}장 이상 남기고 스톱하면 백귀에게 받을 돈이 ${S.냥.x}배가 된다.` },
  수비: { short: '앞선 백귀의 족보를 깨면 파산', desc: '앞선 백귀의 족보를 깨면 그 백귀가 그 자리에서 파산한다. 다만 판돈은 내게 오지 않는다. 보스는 버틴다.' },
  주술: { short: `짝 없이 내면 덱이 쪽을 준다`, desc: `짝이 없는 패를 내면 덱에서 그 달의 패가 뒤집혀 쪽이 된다. 판마다 ${S.주술.call}번까지.` },
  파산: { short: `족보 하나마다 백귀 ${S.파산.k}명 파산`, desc: `판에서 새 족보를 이룰 때마다 가장 가난한 백귀 ${S.파산.k}명을 털어 파산시킨다. 보스는 버틴다.` },
  로또: { short: '이겨도 광을 판다', desc: '첫 판과 결승을 제외하면 지난 판 결과와 관계없이 광을 팔 수 있다.' },
  월: { short: `같은 달 ${S.월.cards}장마다 강탈 ${S.월.k}번`, desc: `같은 달을 ${S.월.cards}장 먹을 때마다 강탈이 ${S.월.k}번 터진다.` },
};
