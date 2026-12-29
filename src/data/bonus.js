// 보너스패: 나만 쓰는 패. 한 장은 "늘 하는 일(base) + 언제(when) + 무엇을(do)" 한 줄이다. 조건이 안 맞아도 피와 늘 하는 일은 듣는다.
// 연쇄의 알맹이는 패가 움직이는 것이다: 손의 화투가 저절로 나가고, 새로 뽑히고, 뒤집혀 짝을 먹는다. 뼈대는 ../bonus.js 에 있다.
// 귀(ear)는 "이번 차례 무엇이 일어날 때마다 무엇을" 이다. 보너스와 부적이 같은 모양을 쓴다. 묶음(set)이 맞으면 서로 부르고 불린다.
// 글(text)과 이어짐(link)은 부품에서 저절로 만들어진다. (순수 데이터 · 브라우저/Node 공용)

/** 연쇄의 셈. 고리 = 패가 한 번 움직인 것(저절로 나감 · 뽑혀 터짐 · 뒤집혀 짝을 먹음). 강탈·배수·냥은 고리가 아니라 그 결과다.
 *  step 고리마다 이어지는 보너스의 피가 tierPi 씩 는다 · marks 그 고리에 닿으면 저절로 터지는 고비, from 부터는 every 마다 last
 *  run 한 런에 섞이는 장수 · lean 그 가운데 길잡이패와 같은 묶음으로 먼저 채우는 몫 · odds 한 자리에서 내 보너스가 나올 확률: (a + 섞인 수 × b), 라운드마다 up 씩 는다
 *  sets 같은 묶음을 [장수] 모으면 귀 하나가 한 차례에 [번]까지 듣는다 · earMin 보너스의 귀는 묶음이 없어도 이만큼은 듣는다(부적의 귀는 한 번)
 *  keep 더미를 다시 섞을 때마다 뽑힐 확률에 곱하는 값 · tire 고리가 이만큼 길어질 때마다 모든 이어짐이 tired 배로 준다 · max 한 차례의 천장
 *  deckMin 덱이 이보다 적으면 더 뒤집거나 저절로 내지 않는다(판이 일찍 끝나지 않게) · dryPlus 다 털린 백귀를 강탈하면 대신 붙는 배 */
export const CHAIN = {
  step: 5, tierPi: 1, marks: { 5: ['draw'], 10: ['steal'], 20: ['x'] }, from: 30, every: 10, last: ['steal', 'x'], markX: 2,
  run: [2, 0.39], lean: 0.25, odds: { a: 0.055, b: 0.005, cap: 9, up: 0.14, top: 0.55 },
  sets: [[2, 2], [4, 5], [6, 9], [8, 12]], comboMin: 2, soloWeight: 0.15, keep: 0.3, tire: 40, tired: 0.35, max: 120, quickMax: 12, dryPlus: 1, flipMax: 24, deckMin: 150, earMin: 1,
};
/** 그 고리에 걸린 고비. 없으면 null. 화면도 이것을 읽는다 */
export const chainMark = (n) => CHAIN.marks[n] || (n >= CHAIN.from && (n - CHAIN.from) % CHAIN.every === 0 ? CHAIN.last : null);
/** 묶음 다섯. 부적의 묶음도 이 이름을 쓴다 */
export const SETS = { auto: '저절로 내기', flip: '뒤집기와 쪽', steal: '강탈', bomb: '폭탄', go: '고' };

const JOKBO_NAME = { godori: '고도리가', hong: '홍단이', cheong: '청단이', cho: '초단이', gwang: '삼광이' }, TYPE_NAME = { gwang: '광', yeol: '열끗', tti: '띠', pi: '피' };
/** 언제. t(w) = 화면에 적을 말. 듣는지는 ../bonus.js 의 _bonusOn 이 본다 */
export const WHEN = {
  always: { name: '언제나', t: () => '' },
  made: { name: '족보', t: (w) => `${JOKBO_NAME[w.of]} 완성되어 있으면` },
  chain: { name: '연쇄', t: (w) => `${w.n}연쇄부터` }, // 이 패까지 넣은 이번 차례의 고리 수
  count: { name: '모은 패', t: (w) => `먹은 ${TYPE_NAME[w.of]}${w.of === 'yeol' || w.of === 'gwang' ? '이' : '가'} ${w.n}장 이상이면` },
  bombed: { name: '폭탄', t: () => '이번 판에 폭탄을 터뜨렸으면' },
  robbed: { name: '강탈', t: () => '이번 차례에 강탈이 터졌으면' },
  jjok: { name: '쪽', t: () => '이번 차례에 쪽이 났으면' },
  go: { name: '고', t: (w) => (w.n > 1 ? `${w.n}고부터` : '고를 외친 뒤면') },
  danger: { name: '위험', t: () => '스톱을 예고한 백귀가 있으면' },
  hand: { name: '손패', t: (w) => `손패가 ${w.n}장 이하면` },
};
/** 귀가 듣는 일. [한 번마다, n번마다] */
export const EAR = {
  auto: ['화투가 저절로 나갈 때마다', (n) => `화투가 저절로 ${n}장 나갈 때마다`], draw: ['보너스를 뽑을 때마다', (n) => `보너스를 ${n}장 뽑을 때마다`],
  flip: ['덱을 뒤집을 때마다', (n) => `덱을 ${n}장 뒤집을 때마다`], match: ['뒤집은 패가 짝을 먹을 때마다', (n) => `뒤집은 패가 짝을 ${n}번 먹을 때마다`],
  jjok: ['쪽이 날 때마다', (n) => `쪽이 ${n}번 날 때마다`], steal: ['강탈이 터질 때마다', (n) => `강탈이 ${n}번 터질 때마다`], bomb: ['폭탄이 터질 때마다', (n) => `폭탄이 ${n}번 터질 때마다`],
  pi: ['피가 늘 때마다', (n) => `피가 ${n}장 늘 때마다`], chain: ['연쇄가 늘 때마다', (n) => `${n}연쇄마다`], start: ['차례의 첫 패가 나가면', () => '차례의 첫 패가 나가면'],
  gwang: ['광을 먹을 때마다', (n) => `광을 ${n}장 먹을 때마다`], yeol: ['열끗을 먹을 때마다', (n) => `열끗을 ${n}장 먹을 때마다`], tti: ['띠를 먹을 때마다', (n) => `띠를 ${n}장 먹을 때마다`],
};
export const earWhen = (d) => (d.every > 1 ? EAR[d.on][1](d.every) : EAR[d.on][0]);
const won = (n) => n.toLocaleString('ko-KR'), two = (s, a, b) => [s + a, s + b];
/** 무엇을. t(d) = [맺는 말, 잇는 말] */
export const DO = {
  auto: { name: '저절로', t: (d) => two(`손의 화투 ${d.n}장이 저절로 `, '나간다', '나가고') }, // 짝이 있는 패부터 나가고, 나간 만큼 덱에서 뽑는다. 뽑은 패가 짝이 맞으면 또 나간다
  draw: { name: '뽑기', t: (d) => two(`보너스 ${d.n}장을 `, '뽑는다', '뽑고') }, // 뽑힌 보너스는 그 자리에서 터진다
  seek: { name: '찾기', t: (d) => (d.set ? two(`더미에서 ${SETS[d.set]} 보너스를 찾아 피와 연쇄만 `, '보탠다', '보태고') : two('더미에서 뽑기 패를 찾아 ', '뽑는다', '뽑고')) }, // set 이 있으면 그 묶음을 찾는다. 없으면 아무 보너스, 더미가 비었으면 손의 화투가 나간다
  flip: { name: '뒤집기', t: (d) => two(`덱에서 ${d.n}장 더 `, '뒤집는다', '뒤집고') }, // 같은 달만 먹는다. 짝이 없으면 바닥에 깔린다
  split: { name: '분열 폭탄', t: () => two('바닥에 한 장만 있는 달을 고르면 같은 달 세 장으로 갈라져 폭탄이 ', '된다. 피 강탈 · 세 번까지 ×2 · 헛패 없음', '되고') },
  until: { name: '뒤집기', t: (d) => two(`짝이 ${d.n}번 맞을 때까지 덱을 더 `, '뒤집는다', '뒤집고') },
  flipDraw: { name: '뒤집기', t: (d) => two(`덱에서 ${d.n}장 더 뒤집어 짝이 맞${d.n > 1 ? '을 때마다' : '으면'} 보너스 1장을 `, '뽑는다', '뽑고') },
  gather: { name: '모으기', t: (d) => two(`손에 많은 달의 화투 ${d.n}장을 덱에서 `, '찾아온다', '찾아오고') }, // 석 장이 되고 바닥에 짝이 있으면 폭탄으로 나간다
  card: { name: '화투', t: (d) => two(`화투 ${d.n}장을 더 `, '받는다', '받고') },
  steal: { name: '강탈', t: (d) => (d.n > 1 ? two(`강탈이 ${d.n}번 `, '터진다', '터지고') : two('강탈이 ', '터진다', '터지고')) },
  strip: { name: '뜯기', t: () => two('모든 백귀에게서 연쇄 수만큼 피를 ', '뺏는다', '뺏고') },
  back: { name: '되돌리기', t: (d) => two(`쓴 보너스 ${d.n}장을 `, '되돌린다', '되돌리고') }, // 패마다 한 차례에 한 번
  twin: { name: '두 번', t: () => two('다음 보너스가 두 번 ', '듣는다', '듣고') },
  ear: { name: '이어짐', t: (d) => { const [a, b] = DO[d.do.act].t(d.do), w = `이번 차례 ${earWhen(d)}(${CHAIN.earMin}번까지)`; return [`${w} ${a}`, `${w} ${b}`]; } }, // 같은 묶음이 2장 이상 모이면 CHAIN.sets 만큼 는다. 그 말은 화면의 묶음 줄이 한다
  chainPlus: { name: '연쇄 배', t: (d) => [`이번 차례 연쇄마다 배수 +${d.n}`, `이번 차례 연쇄마다 배수에 ${d.n}을 더하고`] },
  plus: { name: '배', t: (d) => [`이번 판 배수 +${d.n}`, `이번 판 배수에 ${d.n}을 더하고`] },
  x: { name: '곱', t: (d) => [`이번 판 배수 x${d.x}`, `이번 판 배수에 ${d.x}를 곱하고`] },
  nextPi: { name: '피 키우기', t: (d) => two(`다음 보너스의 피가 ${d.x}배가 `, '된다', '되고') },
  nyang: { name: '냥', t: (d) => two(`${won(d.n)}냥을 `, '받는다', '받고') }, // 라운드마다 4할씩 오른다
  toss: { name: '저절로', t: (d) => two(`손에서 아무거나 ${d.n}장이 저절로 `, '나간다', '나가고') },
  calm: { name: '재우기', t: () => two('스톱을 예고한 백귀를 ', '재운다', '재우고') },
};
const say = (l, end) => l.map((d, i) => DO[d.act].t(d)[end && i === l.length - 1 ? 0 : 1]).join(' ');
export const LEAD_RULE = '도전마다 길잡이패 한 장만 뽑아 매판 첫손에 준다. ';
export const bonusText = (b) => { const w = WHEN[b.when.if].t(b.when), tail = [w, say(b.do, true)].filter(Boolean).join(' '); return (b.first ? LEAD_RULE : '') + [say(b.base, !b.do.length), tail].filter(Boolean).join(', '); };
/** 이어짐: set 묶음 · take 이것이 일어나면 듣는다 · give 들으면 이것을 일으킨다. 부품에서 뽑으므로 엔진이 하는 일과 어긋나지 않는다 */
const GIVE = { auto: ['auto', 'flip'], draw: ['draw'], seek: ['draw'], flip: ['flip', 'match', 'jjok'], until: ['flip', 'match', 'jjok'], flipDraw: ['flip', 'match', 'draw'], gather: ['bomb'], card: ['card'], steal: ['steal', 'pi'], strip: ['steal', 'pi'], back: ['draw'], toss: ['auto'] }, TAKE = { robbed: 'steal', bombed: 'bomb', jjok: 'jjok', go: 'go', chain: 'chain' };
export const linkOf = (acts, when, set) => { const take = new Set(), give = new Set(); if (when && TAKE[when.if]) take.add(TAKE[when.if]); const see = (d) => { if (d.act === 'ear') { take.add(d.on); see(d.do); } else for (const x of GIVE[d.act] || []) give.add(x); }; acts.forEach(see); return { set, take: [...take], give: [...give] }; };

/** 등급: 1 일반 · 2 희귀 · 3 전설 (부적과 같은 이름). 값은 시주함 냥이고, 모은 수가 늘수록 오른다 */
export const BONUS_COST = { first: 2000, grow: 300, stall: 3, by: { 1: 1, 2: 1.5, 3: 2.5 }, lead: 4 }; // lead 길잡이패
/** 지금까지 owned 장을 모은 사람이 이 패를 사는 값 */
export const bonusPrice = (id, owned = 0) => Math.round((BONUS_COST.first + BONUS_COST.grow * owned * owned) * (BONUS_BY_ID[id].first ? BONUS_COST.lead : BONUS_COST.by[BONUS_BY_ID[id].rarity]) / 100) * 100;
/** base 늘 하는 일 · when 언제 · acts 그때 하는 일 */
const b = (set, id, name, rarity, pi, base, when, ...acts) => { const c = { id: `b_${id}`, name, rarity, pi, set, base, when: typeof when === 'string' ? { if: when } : when, do: acts, img: `assets/bonus/b_${id}.png` }; c.text = bonusText(c); c.link = linkOf([...base, ...acts], c.when, set); return c; };
const A = (act) => (n) => ({ act, n }), draw = A('draw'), steal = A('steal'), flip = A('flip'), auto = A('auto'), gather = A('gather'), ear = (on, every, x) => ({ act: 'ear', on, every, do: x }), go = { if: 'go', n: 1 };
/** 길잡이패: 모은 것 가운데 런마다 한 장이 정해져(game.lead) 모든 판의 첫 손에 온다. 혼자서는 약하고, 같은 묶음을 모아 두어야 산다 */
const lead = (set, id, name) => { const c = { ...b(set, id, name, 3, 1, [], 'always', { act: 'seek', set }), first: true }; c.text = bonusText(c); return c; };

const solo = (c) => ({ ...c, soloChain: true });

export const BONUS = [
  // 저절로 내기: 초반 일반 패는 약하고, 조합이 갖춰지거나 극희소 단독 시동패를 얻어야 줄줄이 이어진다
  b('auto', 'gonggi', '공깃돌', 1, 1, [], 'always', auto(1)),
  b('auto', 'binsang', '텅 빈 상', 1, 1, [], 'always', { act: 'card', n: 1 }),
  solo(b('auto', 'mungori', '문고리', 3, 2, [], 'always', draw(1), auto(1))),
  solo(b('auto', 'deungbul', '길잡이 등불', 3, 2, [], 'always', { act: 'seek' }, auto(1))),
  solo(b('auto', 'sulzan', '마지막 술잔', 2, 2, [], 'always', auto(1), ear('auto', 3, draw(1)))),
  solo(b('auto', 'doraebi', '되돌이 방울', 3, 3, [], 'always', { act: 'back', n: 3 }, ear('draw', 1, auto(1)))),
  // 뒤집기와 쪽: 조합이 모여야 덱이 줄줄이 뒤집힌다
  b('flip', 'janbul', '잔불', 1, 1, [], 'always', flip(1)),
  b('flip', 'galkwi', '갈퀴', 2, 2, [], 'always', flip(2)),
  b('flip', 'saekki', '새끼 새', 2, 2, [], 'always', flip(1), ear('jjok', 1, draw(1))),
  b('flip', 'saesori', '새소리', 2, 2, [flip(1)], { if: 'made', of: 'godori' }, draw(2)),
  solo(b('flip', 'haebit', '햇살 거울', 2, 2, [], 'always', flip(1), ear('match', 1, flip(1)))),
  solo(b('flip', 'ssanggeoul', '쌍거울', 3, 3, [], 'always', { act: 'twin' }, ear('match', 2, draw(1)))),
  // 강탈: 뺏을수록 패가 돈다
  b('steal', 'chosil', '풀잎 타래', 1, 1, [], 'always', steal(1)),
  b('steal', 'hongsil', '홍실 타래', 1, 1, [], 'robbed', auto(1)),
  b('steal', 'yeopjeon', '엽전 꿰미', 1, 1, [], 'always', { act: 'nyang', n: 600 }),
  b('steal', 'pibottari', '피 보따리', 1, 3, [], 'always', ear('pi', 35, flip(1))),
  solo(b('steal', 'dokkaebibul', '도깨비불', 3, 3, [], 'always', steal(1), ear('steal', 1, draw(1)))),
  solo(b('steal', 'geumgwan', '금관 조각', 3, 2, [], 'always', { act: 'strip' }, ear('steal', 1, auto(1)))),
  // 폭탄: 같은 달을 모아 터뜨린다
  b('bomb', 'sotbul', '솥불', 1, 1, [], 'always', gather(1)),
  b('bomb', 'jeolgu', '절구', 1, 1, [], 'always', { act: 'nextPi', x: 2 }),
  b('bomb', 'noru', '노루발', 1, 1, [], 'always', flip(1)),
  b('bomb', 'bulssi', '불씨', 2, 2, [], 'always', gather(1), ear('bomb', 1, draw(1))),
  b('bomb', 'gotgam', '곶감 꼬치', 2, 2, [], 'always', { act: 'calm' }, gather(1)),
  solo(b('bomb', 'gutpan', '굿판', 3, 3, [], 'always', gather(1), ear('bomb', 1, auto(2)))),
  // 고: 고를 외친 뒤에 풀린다
  b('go', 'daenggi', '꽃댕기', 1, 1, [], go, auto(1)),
  b('go', 'cheongsil', '청실 타래', 2, 2, [], go, draw(1)),
  b('go', 'bukso', '북소리', 2, 2, [], go, draw(1)),
  b('go', 'jingsori', '징소리', 2, 2, [steal(1)], go, { act: 'x', x: 1.3 }, auto(1)),
  solo(b('go', 'bangul', '세 방울', 3, 3, [ear('chain', 2, draw(1))], go, draw(3))),
  solo(b('go', 'talchum', '탈춤', 3, 3, [ear('auto', 2, draw(1))], go, { act: 'chainPlus', n: 0.5 }, auto(2))),
  // 길잡이패
  lead('auto', 'majungmul', '마중물'),
  lead('flip', 'kkachi', '새벽 까치'),
  lead('steal', 'gilap', '길앞잡이'),
  lead('bomb', 'busit', '부싯돌'),
  lead('go', 'nabal', '첫 나발'),
];
/** 할머니가 첫 세 판에 빌려주는 패. 판이 끝나면 돌아가고, 모은 수·도감·가게에는 들지 않는다. 모은 보너스가 없어도 혼자 길게 이어진다 */
export const HELP = [
  b(null, 'bojagi', '할머니의 보자기', 3, 0, [], 'always', { act: 'split', n: 1 }),
  b(null, 'buchae', '할머니의 부채', 3, 0, [], 'always', { act: 'split', n: 1 }),
  b(null, 'binyeo', '할머니의 금비녀', 3, 0, [], 'always', { act: 'split', n: 1 }),
  // 제패할수록 천이 작아진다. 그림은 셋 다 보자기와 같다
  b(null, 'bojagi2', '할머니의 작은 보자기', 3, 4, [], 'always', { act: 'until', n: 2 }), // 한 번 제패한 사람의 세 판
  b(null, 'bojagi3', '할머니의 손수건', 3, 1, [], 'always', { act: 'until', n: 1 }), // 두 번 제패한 사람의 세 판
].map((c) => ({ ...c, id: 'h' + c.id.slice(1), lent: true, img: `assets/bonus/h${c.id.slice(1).replace(/^(_bojagi)\d$/, '$1')}.png` }));
export const BONUS_BY_ID = Object.fromEntries([...BONUS, ...HELP].map((x) => [x.id, x]));
// 저장한 손패도 현재 패 정의에 따라 같은 분열 폭탄 동작을 쓴다.
export const isSplitBonus = id => BONUS_BY_ID[id]?.do[0]?.act === 'split';
