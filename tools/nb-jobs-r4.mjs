#!/usr/bin/env node
// 4라운드 나노바나나 작업표 → _work/r4/art/jobs-r4.json   (화풍 문구는 nb-jobs-build.mjs 와 글자 그대로 같다)
// 사용: node tools/nb-jobs-r4.mjs                    전체 작업표
//       node tools/nb-jobs-r4.mjs --phase3          교체 부적·일본풍 다시·몸주신·첫 화면 → jobs-redo2.json
//       node tools/nb-jobs-r4.mjs --redo r45,r50     마음에 안 드는 아이콘만 2×2 시트로 다시 → jobs-r4-redo.json
import fs from 'node:fs';
const S = 'Dark Korean folk gothic 32-bit pixel art, bold dark outlines, crisp hard pixels, rich limited palette of crimson, charcoal black, aged gold and cream, moody candlelight.';
const bgOf = (c) => `Plain flat solid ${c === 'green' ? 'bright green' : 'magenta'} background, no shadows, no extra text.`;
const NOTEXT = 'No letters, no numbers, no writing of any language anywhere; paper surfaces show only wavy ink scribble lines.';
const BLACK = 'Pure solid black background. No text. Crisp hard pixels.';
const RAW = '_work/raw/r4/';
const KB = 1024;
const PX2 = 'Fine crisp pixel art with small square pixels exactly as small as in the reference image, richly detailed, hard edges, no smooth brush shading, no blur.';
const REF = '_work/r4/art/refs/';
const PX = 'True low resolution pixel art like a 96 by 96 sprite enlarged with hard square pixels: visible chunky stair-step edges and flat color clusters with selective dithering, no smooth brush shading, no blur, no soft glow spreading onto the background.';

// 모든 주문 끝에 붙인다: 일본풍 금지(총괄 지시)
const KR = 'Korean Joseon-era folk shamanism, not Japanese: no torii, no rising sun, no kimono, no samurai, no katana, no Japanese paper lantern.';

// 부적 그림 소재: talismans.json 의 art 가 기본. 장면 설명이라 투명 아이콘으로 못 떼는 것, 글자가 섞이기 쉬운 것만 바꿔 쓴다.
const T = JSON.parse(fs.readFileSync('_work/r4/talismans.json', 'utf8'));
const art = Object.fromEntries(T.filter((t) => t.art).map((t) => [t.img.match(/r\d+/)[0], t.art]));
const over = {
  r90: 'four Korean yut sticks tossed in the air and scattered at different angles, short half-round wooden sticks, two showing the flat pale side with small dark X notches, two showing the round dark bark side',
  r86: 'one huge glaring wide open eye with a thick black angry eyebrow and red veins, and inside the single eyeball two separate golden irises with black pupils side by side',
  r57: 'two burning wooden torches crossed in an X shape and facing each other, big orange flames roaring at both tops and clashing in the middle',
  r18: 'a wide open Korean shaman ritual folding fan with dark lacquered ribs and pale gold paper, painted with one big deep red peony flower and dark leaves, and long silk streamers in blue, red, yellow, white and black hanging from both end ribs; no circle, no sun',
  r35: 'a huge pale full moon resting behind a small dark round hill with silver pampas grass',
  r36: 'a traditional Korean straw raincoat with a wide straw hat on top, a few raindrops on it',
  r37: 'one lonely Korean Joseon hexagonal hanging lantern with a dark carved wooden lattice frame, a small tiled roof top, glowing golden paper panes and one short red tassel below',
  r38: 'a solid black eclipsed moon disc with a thin burning red ring of fire',
  r42: 'a Korean Joseon mourning outfit made of coarse pale hemp: a short jeogori jacket with two long hanging ribbon ties and wide sleeves spread out, a tall pointed hemp mourning cap above the collar, a straw rope around the waist',
  r44: 'a round bamboo birdcage holding five small yellow birds',
  r51: 'one fat slimy blood-red leech, smooth glossy soft body thick in the middle and curved like a comma, with a round open sucker mouth full of tiny teeth facing the viewer and a drop of blood',
  r52: 'a vampire bat with wide spread pale ash grey leathery wings with dark bone ribs, dark brown furry body, big ears, white fangs and glowing yellow eyes',
  r71: 'a huge executioner broadsword standing upright, an enormous wide heavy square-tipped steel blade much wider than its short handle, stained with blood, with a torn red cloth wrapped around the handle',
  r53: 'an old yellowed paper sheet with one large bright red handprint stamped in the middle',
  r54: 'two empty open human palms side by side, facing the viewer',
  r61: 'a straight rough Korean log bridge standing on thick timber posts, seen from the front side, broken in the middle and burning with big orange flames, a little black water under it',
  r62: 'four plump orange dried persimmons hanging one below another on a single twisted straw rope, wrinkled and dusted with white sugar bloom, with small brown calyx leaves',
  r68: 'a slab of cracked black rock split open with red glowing lava light inside the crack',
  r72: 'an open old hanji family register book seen from above, with neat vertical columns of tiny grey dots, three whole columns covered by thick straight vertical red ink bars',
  r73: 'a thick old Korean thread-bound book with a dark indigo cover soaked with big dripping blood stains, tied crosswise with a bright red cord with a knot; the cover has no title',
  r74: 'a pair of Korean jangseung village guardian totem poles standing side by side, carved logs with bulging round eyes, big teeth and fierce funny faces, the left one with a black official hat, the right one with red painted cheeks',
  r76: 'a worn paper ticket with a round red stamp mark and two brass coins with square holes',
  r77: 'a torn official paper scroll with a red seal mark, burning at the edges with orange fire',
  r78: 'a cute baby dokkaebi goblin with reddish brown skin, one tiny horn and sleepy eyes, wrapped in a white and red quilted swaddling blanket and lying in a round woven bamboo basket',
  r80: 'a rolled-out paper note with one red thumbprint, wrapped in a thin iron chain',
  r82: 'a tall Korean soteuldaemun gate with a raised curved grey tiled roof, thick wooden pillars and open double wooden doors with round iron rings, and through the open doors another identical tiled roof gate, and inside it another smaller one, nested deeper and deeper into darkness',
  r94: 'a heavy round Korean stone hand mill made of two stacked grey millstones with a wooden handle on top, thick dark red blood water pouring out between the stones and down its spout',
  r95: 'a paper prize ticket with notched edges showing one big cute white ghost holding a gold coin, surrounded only by small red stars',
  r84: 'a sealed brown clay jar tied with straw rope, with one plain yellow paper strip pasted across its lid showing only a single thick red spiral',
  r89: 'a black iron-bound gate with a snarling red demon face knocker in its center, the entire gate and the demon face turned upside down, red light leaking from the cracks',
  r85: 'a sly orange fox face looking straight ahead with narrow golden eyes, half hidden behind a pale smiling human face wooden Korean hahoe mask that is slipping off to one side',
  r93: 'an ornate golden prize machine frame with three round windows in a row showing a red sun, a pink blossom and a yellow moon',
  r97: 'one tall thin wooden pole with a simple carved wooden duck sitting on its top, seen from the side, straw rope and a blue, red and white cloth strip tied just below the duck, planted in a small heap of stones',
  r96: 'a large bronze Korean temple bell hanging from a short wooden beam, with three thick golden concentric sound wave arcs bursting out on its left side and three on its right side',
  r99: 'thick black iron chains with a heavy padlock wrapped crosswise around a glowing purple card that shows only a single staring demon eye',
  r98: 'an empty small wooden altar table with a single lit candle on it',
};
const subj = (r) => over[r] || art[r];
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => 'r' + (a + i));
// 보라·분홍·푸른 빛이 많은 그림은 자홍 배경과 섞이므로 초록 배경 시트 e 에 모은다
const E = ['r57', 'r87', 'r90', 'r91', 'r92', 'r93', 'r94', 'r95', 'r96', 'r98', 'r99', 'r100', 'r101'];
const rest = [...range(33, 101)].filter((r) => !E.includes(r));
const sheets = { a: rest.slice(0, 14), b: rest.slice(14, 28), c: rest.slice(28, 42), d: rest.slice(42, 56), e: E };

const words = { 1: 'one cell', 2: 'two cells', 3: 'three cells' };
const iconSheet = (name, ids, bg, n = 4) => {
  const blank = n * n - ids.length; const cells = [...ids, ...Array(blank).fill(null)];
  return {
    out: `${RAW}${name}.png`, ratio: '1:1', bg, refs: [REF + 'relics_a.png', REF + 'relics_b.png'],
    prompt: `Pixel art sprite sheet: a strict ${n} by ${n} grid of ${n * n} equal square cells with ${ids.length} game item icons of identical size, each centered in its cell, no frames, no grid lines. ` +
      `Every icon is one single bold object with a clear silhouette that fills about three quarters of its cell, stays completely inside its own cell with a wide empty gap on all sides, and never touches a neighbor. ` +
      `Korean shaman talisman emblems, in reading order: ${ids.map((r, i) => `${i + 1}) ${subj(r)}`).join('; ')}. ` +
      (blank ? `The last ${words[blank]} at the end of the bottom row ${blank > 1 ? 'are' : 'is'} completely empty background. ` : '') +
      `${NOTEXT} ${KR} ${PX} ${S} ${bgOf(bg)}`,
    process: { kind: 'grid', cols: n, rows: n, size: [128, 128], limit: 40 * KB, files: cells.map((r) => r && `relics/${r}.png`) },
  };
};
const job = (name, ratio, bg, prompt, process, extra = {}) => ({ out: `${RAW}${name}.png`, ratio, bg, prompt: `${prompt} ${KR}`, process, ...extra });

const redo = process.argv.indexOf('--redo');
if (redo > 0) {
  const ids = process.argv[redo + 1].split(','); const jobs = []; const tag = Date.now().toString(36).slice(-4);
  for (const bg of ['magenta', 'green']) {
    const g = ids.filter((r) => E.includes(r) === (bg === 'green'));
    for (let i = 0; i < g.length; i += 4) jobs.push(iconSheet(`redo_${tag}_${bg[0]}${i / 4}`, g.slice(i, i + 4), bg, 2));
  }
  fs.writeFileSync('_work/r4/art/jobs-r4-redo.json', JSON.stringify(jobs, null, 1)); console.log('다시 뽑기', jobs.length, '장'); process.exit(0);
}

const card = 200 * KB;
// 4차 주문(DESIGN4): 비법 책 6 · 신줏단지 3 · 신물 8 · 신물 종이 · 전투 배경 → jobs-redo3.json. 책·단지·신물은 3×3 시트 두 장
const phase4 = () => {
  const nine = (name, list, lead) => { const ids = Object.keys(list); Object.assign(over, list); const s = iconSheet(name, ids, 'magenta', 3); s.prompt = s.prompt.replace('Korean shaman talisman emblems, in reading order', lead + ', in reading order'); s.process.files = ids.map((k) => `icons/${k}.png`); while (s.process.files.length < 9) s.process.files.push(null); return s; };
  const book = (cover, color) => `a worn old Korean thread-bound book with a ${color} cover, frayed stained corners and red binding thread on the right side, slightly tilted, one single big picture painted on the cover: ${cover}`;
  const jar = (belly, color) => `a round old Korean ${color} onggi clay jar, its mouth covered with cloth and tightly sealed with a thick red rope and a big knot, ${belly}`;
  return [
    nine('p4_books', {
      bk_gwang: book('a glowing golden full moon', 'black'), bk_godori: book('three small yellow birds flying', 'dark green'), bk_dan: book('three hanging ribbon strips in red, blue and dark red', 'cream'),
      bk_yeol: book('a brown deer head with antlers', 'brown'), bk_tti: book('one long waving red ribbon', 'indigo blue'), bk_pi: book('one big red blood drop', 'dark grey'),
      jar_tali: jar('with one yellow paper talisman with abstract red strokes pasted on its belly', 'dark brown'), jar_book: jar('with a small old rolled book scroll tucked under the rope on its belly', 'pale grey white'), jar_yogoe: jar('with two glowing yellow demon eyes and a jagged fanged grin peering out through a crack in its belly', 'black'),
    }, 'Korean shaman shop goods; the six books share exactly the same shape and angle, the three jars share exactly the same shape'),
    nine('p4_sinmul', {
      s_ilwol: 'a small Korean royal folding screen with gold frame showing a red sun disc and a white moon disc above five green blue mountain peaks and waves',
      s_samjok: 'a majestic black three-legged crow with spread wings and exactly three golden legs, standing in front of a golden flaming disc',
      s_hongsal: 'a Korean hongsalmun spirit gate: two slim round red posts on stone bases joined near the top by two thin straight bars that do not stick out past the posts, a row of many thin upright arrow-shaped spikes standing on the bars, and a golden trident with a red and blue taegeuk swirl in the middle; no roof, no curved beam',
      s_chiu: 'a tattered war banner on a tall spear pole, dark red cloth with a snarling golden bronze-horned bull demon face, black horse hair tassel under the spear head',
      s_daechu: 'a gnarled thick jujube tree trunk split and charred by lightning, a bright yellow lightning bolt running through the crack, a few red jujube fruits on one branch, red cord tied around it',
      s_hwasu: 'a round golden treasure pot overflowing with square-holed brass coins pouring out on all sides',
      s_saengsa: 'an open black book of the dead with gold edges, blank grey pages stained with blood, a black ink brush lying across it with a red dripping tip, thin black smoke rising',
      s_cheonbu: 'three sacred bronze treasures bound together with a red cord: a round bronze mirror in the middle with a bronze dagger and a bronze bell crossed in front of it',
    }, 'legendary sacred Korean shaman treasures, more ornate than ordinary items and each with rich gold trim'),
    job('p4_paper_5', '2:3', 'green',
      `32-bit pixel art game asset: one blank tall upright rectangular sacred Korean shaman talisman made of black silk brocade with a faint woven cloud pattern, edged with a rich bright gold leaf border, large gold lotus and phoenix ornaments in the four corners, a small round gold medallion at the top center and gold fringe at the bottom edge. It is exactly two parts wide and three parts tall, straight not tilted, and fills most of the image. More precious than the four papers of ordinary rank. All decoration stays inside a narrow outer border; the whole large center is plain, dark, empty and evenly colored so an icon can be placed there. No letters, no writing, no icon. ${PX} ${S} ${bgOf('green')}`,
      { kind: 'row', size: [240, 360], limit: card, border_only: true, files: ['talismans/paper_5.png'] }, { refs: [REF + 'special.png'] }),
    job('p4_battle', '16:9', 'full',
      `Pixel art game background. Keep the wooden gambling table, its outline, the red felt area, the candle at the lower left, the paper talismans and the dark stone floor exactly where they are in the first image, same perspective, same size. Change only this: the red surface becomes deep crimson woven felt cloth with a fine visible fabric grain, without scratches and cracks; a thin antique gold vine scroll border line is embroidered on the felt a little inside its edge all the way around, with a gold vine flourish in each corner; and each of the four corners of the wooden frame carries a heavy dark iron corner plate with rivets and short spikes, like in the second image. The center of the felt stays plain and empty. No cards, no text, no characters. ${PX2} ${S}`,
      { kind: 'full', size: [1920, 1080], limit: 900 * KB, files: ['bg/battle.jpg'] }, { refs: [REF + 'bg_battle.png', REF + 'mock_battle.png'], refMode: 'edit' }),
    bossJob('p4_boss_dueoksini', 'dueoksini', 'a giant brutal Korean ogre with ash grey skin, wild black hair, one great broken horn, burning orange eyes, bare muscular shoulders with rope scars, wearing only a torn sleeveless rough hemp Korean vest and a thick straw rope across the chest, no armor at all, with an enormous clenched fist pressing down toward the viewer'),
  ];
};
const bossJob = (name, id, d) => job(name, '1:1', 'green',
  `Pixel art game boss portrait icon: one large square portrait in an ornate aged gold Korean lattice frame with a thin dark red outer edge, filling almost the whole image. Inside, on a dark crimson backdrop with drifting embers, a menacing bust portrait of ${d}. The frame design, thickness, crimson backdrop and lighting are identical to the five portraits in the reference image. The figure stays inside the frame. No text. ${PX2} ${S} ${bgOf('green')}`,
  { kind: 'row', size: [160, 160], limit: 70 * KB, border_only: true, files: [`ghosts/boss_${id}.png`] }, { refs: [REF + 'bosses.png'] });

if (process.argv.includes('--phase4')) { const l = phase4(); fs.writeFileSync('_work/r4/art/jobs-redo3.json', JSON.stringify(l, null, 1)); console.log('4차 주문', l.length, '장'); process.exit(0); }

// 5차: 총괄 검수 뒤 다시 뽑는 것 → jobs-redo4.json. 도깨비패(오니 → 귀면와), 다리 둘인 삼족오, 번개에 분홍이 번진 대추나무
if (process.argv.includes('--phase5')) {
  Object.assign(over, {
    s_samjok: 'a black Korean samjogo sun crow seen straight from the front with both wings raised, standing on exactly THREE separate thick golden legs side by side: one left leg, one middle leg, one right leg, three clearly visible feet with claws, in front of a round golden sun disc with a plain dark gold rim, no flames',
    s_daechu: 'a gnarled thick dead tree trunk without leaves, split down the middle and charred by lightning, one thick solid golden yellow zigzag lightning bolt with a dark outline standing in the crack, three red jujube fruits hanging from one branch, a red cord tied around the trunk, no grass, no glow around the bolt',
  });
  const fix = iconSheet('p5_fix', ['s_samjok', 's_daechu'], 'green', 2); fix.process.files = ['icons/s_samjok.png', 'icons/s_daechu.png', null, null];
  const l = [
    job('p5_sp_dokkaebi', '2:3', 'green',
      `32-bit pixel art game asset: one single cursed fantasy hwatu playing card, a tall upright rectangle exactly two parts wide and three parts tall, straight, filling most of the image, with an ornate verdigris bronze and dark iron frame with small cloud scroll corners. In the center one big symmetrical front view relief face of a Korean dokkaebi, exactly like an ancient Silla dynasty gwimyeonwa roof end tile: huge perfectly round bulging eyes, a broad flat wide nose, thick eyebrows and beard and mane curling in rolled cloud spirals all around the face, a wide friendly yet fearsome mouth with a row of blunt square teeth. The face is aged green bronze and charcoal grey with faint blue ghost fire glowing in the eyes, on a dark charcoal backdrop with a few drifting blue will-o-wisps. It is not a Japanese oni and not a hannya mask: no red skin, no long horns, no long fangs. Same card frame weight and pixel size as the four cards in the reference image, but do not copy the red face card. No letters, no numbers. ${PX2} ${S} ${bgOf('green')}`,
      { kind: 'row', size: [240, 360], limit: card, border_only: true, files: ['cards/sp_dokkaebi.png'] }, { refs: [REF + 'special.png'] }),
    fix,
  ];
  fs.writeFileSync('_work/r4/art/jobs-redo4.json', JSON.stringify(l, null, 1)); console.log('5차 주문', l.length, '장'); process.exit(0);
}

// 6차: 7라운드 시각 심사(r7_visual 8·9·11번) → jobs-redo5.json. 결과는 총괄이 "놓아라" 할 때까지 out/ 에만 둔다
if (process.argv.includes('--phase6')) {
  Object.assign(over, {
    hs1: 'a Korean hongsalmun shrine gate: two thick round red posts and only ONE single horizontal red bar between their upper parts, ending exactly at the posts; from that one bar a dense comb of nine very thick tall bright red pointed spear spikes stands straight up high above the posts, and in the middle one very large round taegeuk disc, half red and half blue swirl with a gold rim, as wide as a third of the gate. Absolutely no second bar, no bar sticking out past the posts, no roof',
    hs2: 'the upper part of a Korean hongsalmun gate seen close: two short thick round red posts on grey stone bases, ONE single red bar joining them, a tight row of eleven thick tall red arrow-headed spikes standing on the bar like a crown, the middle three taller, and a huge red and blue taegeuk swirl disc with a gold rim hanging in the center in front of the spikes. No second bar, no bar sticking out past the posts, no roof',
  });
  const hs = iconSheet('p6_hongsal', ['hs1', 'hs2'], 'green', 2); hs.process.files = [null, 'icons/s_hongsal.png', null, null];
  const R = 'Z:/_DEV/_GAMES/200_PROD_01B_ShamanHwatuDarkRitual2D/_work/raw/r4/';
  const l = [
    job('p6_door', '16:9', 'full',
      `Redraw the first image as true low resolution pixel art, as if it was drawn by hand on a 480 by 270 pixel canvas and enlarged with hard square pixels. Keep the exact same composition: the closed pair of Korean hanok doors, the straight vertical seam between the two leaves exactly in the center, the lattice, the two iron rings, the four shadows on the glowing paper (a man in a wide gat hat, an old woman with a hair pin, a horned goblin, a fox), the dark beams on top and the dark wooden floor below, everything in the same place and the same size. Change only the rendering: every edge becomes visible chunky stair-step pixels, wood grain made of short pixel strokes, the paper glow made of a few flat color bands with dithering, limited palette. The chunky square pixel size, wood texture and dithering match the second image. The two paper slips on the side posts show only wavy red scribbles. No smooth gradients, no blur, no thin smooth lines, no text. ${S}`,
      { kind: 'full', size: [1280, 720], limit: 400 * KB, files: ['bg/door.jpg'] }, { refs: [R + 'p3_door_a.png', REF + 'bg_shop.png'], refMode: 'edit' }),
    hs,
    job('p6_dokkaebi3', '1:1', 'full',
      `Pixel art sprite sheet: a strict 2 by 2 grid of four equal square portrait cells that fill the whole image edge to edge, separated only by thin black lines. Every cell has the same plain flat dark crimson red background and one head and shoulders portrait of a Korean dokkaebi goblin, front view, centered, the same size, the whole head inside the cell with a little space above. Same pixel size, outline weight, shading and mood as the ghost portraits in the reference image. They are mischievous Korean folk tale goblins, wild, hairy, human-like and playful but eerie at night: tan brown skin, thick messy black hair, bushy eyebrows, broad flat nose, blunt square teeth, old hemp Korean jeogori clothes. ` +
      `1) a shaggy bearded one laughing with a wide open mouth, one single short blunt horn in the middle of the forehead, a knobby wooden club over his shoulder; 2) a round-faced one wearing a black horsehair Korean gamtu cap, one eye winking, sly grin, chin stubble, no horn; 3) an old one with a huge tangled grey-black mane covering one eye and a long beard, tongue stuck out, a string of square-holed coins around his neck, no horn; 4) a young one with a messy topknot and freckles, puffed cheeks, a small straw cape, no horn. ` +
      `They are not Japanese oni: no red skin, no blue skin, no pair of horns, no fangs, no tusks, no pointed long ears. No text. ${PX2} ${S}`,
      { kind: 'cells', cols: 2, rows: 2, size: [128, 128], limit: 60 * KB, files: ['ghosts/g01.png', null, 'ghosts/g17.png', 'ghosts/g33.png'] }, { refs: [REF + 'ghosts_a.png'] }),
    job('p6_g_bari', '4:5', 'full',
      `Repaint the woman's face in the first image so that she no longer looks like a cartoon or anime girl. She becomes a real weathered Korean woman about thirty five years old who has walked the road of the dead for years: smaller natural narrow single-lidded eyes with dark tired circles below, visible cheekbones, a firm straight mouth with dry lips, faint lines beside the nose and mouth and between the brows, uneven tanned skin with strong candle light and deep shadow on one side, a few loose strands of hair. Weary, steady and unbreakable expression, looking at the viewer. The face is painted with the same pixel clusters, wrinkle strokes, shading contrast and realism as the face in the second image. Keep her hair parting, silver hair pin, small black coronet, rainbow sleeve hanbok, white flower, brass bells and the dark river with lights exactly as they are. No text. ${PX2} ${S}`,
      { kind: 'full', size: [300, 380], limit: 200 * KB, files: ['guardians/g_bari.png'] }, { refs: [R + 'p3_g_bari.png', R + 'p3_g_pangwan.png'], refMode: 'edit' }),
  ];
  fs.writeFileSync('_work/r4/art/jobs-redo5.json', JSON.stringify(l, null, 1)); console.log('6차 주문', l.length, '장'); process.exit(0);
}

// 3차 주문: 부적 10종 교체 · 일본풍 다시 · 몸주신 · 첫 화면 → jobs-redo2.json (이름이 jobs-redo* 라 가공 때 늘 이긴다)
if (process.argv.includes('--phase3')) {
  const ids = ['r57', 'r62', 'r73', 'r74', 'r78', 'r85', 'r86', 'r90', 'r94', 'r97', 'r82', 'r18', 'r37', 'r42', 'r61'];
  const pick = JSON.parse(fs.existsSync('_work/r4/art/pick3.json') ? fs.readFileSync('_work/r4/art/pick3.json', 'utf8') : '{}');   // 두 벌 중 어느 시트의 그림을 쓸지 {"r57":"b"}
  const sheet = (k) => { const s = iconSheet('p3_sheet_' + k, ids, 'magenta'); s.process.files = s.process.files.map((f, i) => (f && (pick[ids[i]] || 'a') === k ? f : null)); return s; };
  const guard = {
    halmi: 'Samsin Halmi, the birth grandmother goddess: a very old kind yet chilling woman with a round soft face, snow white hair and pale glowing eyes, wearing a tall white pointed Korean gokkal hood and a plain white hanbok jeogori with ribbon ties, holding a skein of white thread between both hands, threads drifting around her, dim blue-black birth room with one candle. She is clearly a different person from the grandmother in the reference: no hair pin, no red clothes',
    sansin: 'Sansin, the Korean mountain god: a stern dignified old man with a very long flowing white beard and white eyebrows, a small topknot crown and a red robe with gold trim, holding a gnarled wooden staff, and right behind his shoulder a huge Korean folk painting tiger face with round yellow eyes staring at the viewer, dark pine mountains with a pale moon behind',
    yongwang: 'Yongwang, the Korean dragon king of the sea: a cold proud king with a dark blue-green beard, small dragon horns and scale patches on his cheeks, wearing a tall branching red coral crown and dark teal fish scale armor under a Korean royal robe, holding a glowing pearl, deep dark underwater gloom with faint light rays and bubbles',
    dokkaebi: 'the Dokkaebi King, a huge burly Korean goblin with exactly one thick horn in the middle of his forehead, reddish brown skin, wild black hair and beard, laughing out loud with a wide open toothy mouth, carrying a big knobby wooden club over his shoulder, wearing a patched torn white and indigo hemp Korean jeogori jacket tied with a cloth goreum ribbon, with old Korean brass coins on a red cord around his neck, absolutely no animal fur, no tiger skin, no fangs, blue ghost fires in a dark night forest behind',
    bari: 'Princess Bari, the Korean goddess who guides the dead: a calm sorrowful young woman with hair parted in the middle and a braided low bun with a long silver binyeo pin and a small black jokduri coronet, wearing a Korean hanbok jeogori with rainbow striped saekdong sleeves and long ribbon ties, holding a white and red flower in one hand and a cluster of brass shaman bells in the other, the dark river of the underworld with floating lights behind her',
    pangwan: 'Choe Pangwan, the Korean underworld judge: a cold emotionless middle-aged man with a pale thin face and a thin black beard, wearing a black Joseon official samo hat with two flat side wings and a dark official robe with a round collar, holding an ink brush in one hand and an open ledger with blank pages in the other, dark court hall with candles and smoke behind',
  };
  const list = [
    sheet('a'), sheet('b'),
    job('p3_i10', '1:1', 'magenta',
      `Pixel art game icon, one single object centered and filling about three quarters of the image: two heavy Korean dokkaebi goblin clubs crossed in an X shape, thick wooden clubs that are fat and round at the top and narrow at the grip, covered with big knobby iron studs, the grips wrapped in red cloth with short loose ends. Extra thick black outline, very simple bold shapes, readable when tiny. Same icon style, outline weight and pixel size as the icons in the reference image. Not swords, no blades. No text. ${PX} ${S} ${bgOf('magenta')}`,
      { kind: 'one', size: [96, 96], limit: 30 * KB, hard: 0.7, files: ['icons/i10.png'] }, { refs: [REF + 'icons.png'] }),
    bossJob('p3_boss_gumiho', 'gumiho', 'a beautiful and dangerous Korean gumiho nine-tailed fox woman with glowing golden eyes, small white fox ears, black hair parted in the middle and tied in a low chignon with one long silver binyeo hair pin, a tiny black jokduri coronet on top of her head, wearing a deep red Korean hanbok jeogori jacket with a white collar strip and one long hanging goreum ribbon tie, and nine big snow white fox tails fanned out behind her like a wheel'),
    ...Object.entries(guard).map(([id, d]) => job('p3_g_' + id, '4:5', 'full',
      `Pixel art game character portrait, vertical, painted edge to edge with a full dark background, no frame, no border. Upper body portrait of ${d}. Nearly front view, head and shoulders large, the face in the upper middle, eyes looking at the viewer, the top of the headwear fully inside the image, dramatic candle-like rim light. Same pixel size, outline weight, shading and mood as the character portraits in the reference images. No text, no name plate, no letters. ${PX2} ${S}`,
      { kind: 'full', size: [300, 380], limit: 200 * KB, files: [`guardians/g_${id}.png`] }, { refs: [REF + 'bosses.png', REF + 'grandma.png'] })),
    ...['a', 'b'].map((k) => job('p3_door_' + k, '16:9', 'full',
      `Pixel art game background, 16:9, perfectly straight symmetrical front view, late at night: a closed pair of old Korean hanok changho doors seen from outside, filling the middle of the image. Two equal wide door leaves meet at one single straight vertical seam exactly in the center of the image. ` +
      `Each leaf has a soot-black wooden frame, thin Korean ttisal lattice made of many slender vertical bars crossed by only three narrow bands of horizontal bars at the top, middle and bottom, behind it aged yellowish hanji paper, and a solid dark wooden panel at the bottom of each leaf. One round black iron ring handle on each leaf, left and right of the seam and clearly away from it. One small yellow paper talisman with abstract red strokes hangs on the outer dark wooden post at the far left and one at the far right. ` +
      `Warm orange candlelight glows from inside the room, brightest in the middle, and throws soft dark shadow silhouettes of seated gamblers onto the paper: a grandmother with a low bun and a long hair pin near the center, but on the left leaf beside the seam, a person with a wide brimmed Korean gat hat on the left, a goblin with one horn on the right leaf, and a figure with two pointed fox ears at the far right. ` +
      `Everything outside the doors is almost black. The top quarter is only dark plain eaves and beams, the bottom fifth is only a dark plain wooden porch floor, both simple and empty. Nothing crosses the center seam: no lock, no talisman, no rope, no handle on it. Not Japanese shoji: no square grid. No text, no letters, no people outside. Same pixel art style, pixel size and darkness as the reference backgrounds. ${PX2} ${S}`,
      { kind: 'full', size: [1280, 720], limit: 400 * KB, files: [k === 'a' ? 'bg/door.jpg' : null], ...(k === 'a' && { seam: 672, pixel: 2, colors: 128 }) }, { refs: [REF + 'bg_title.png', REF + 'bg_battle.png'] })),
    job('p3_ed_foil', '2:3', 'black',
      `Pixel art texture overlay for a game card, filling the entire image edge to edge: large torn patches and thick broken flakes of shining gold leaf clustered along all four edges and corners, with some broad diagonal gold glints and bright star sparkles, the gold is strong and bright, the center third stays mostly empty black. No objects, no frame. ${BLACK}`,
      { kind: 'texture', size: [240, 360], limit: card, alpha: 0.9, mask: true, files: ['talismans/ed_foil.png'] }),
  ];
  fs.writeFileSync('_work/r4/art/jobs-redo2.json', JSON.stringify(list, null, 1)); console.log('3차 주문', list.length, '장'); process.exit(0);
}
const jobs = [
  ...Object.entries(sheets).map(([k, ids]) => iconSheet('r4_sheet_' + k, ids, k === 'e' ? 'green' : 'magenta')),
  ...[
    'common talisman paper: aged yellow hanji with worn fibers and a simple double border line in faded red ink with small knot ornaments in the corners',
    'rare talisman paper: deep crimson red paper with a dark red outer edge and a thin gold inner border with small cloud ornaments in the corners',
    'legendary talisman paper: glossy black lacquered paper with a rich gleaming gold leaf border and large ornate gold dragon-scroll corner ornaments',
    'forbidden cursed talisman paper: very dark violet-black scorched paper with a glowing purple border, and heavy black iron chains crossing over its four corners',
  ].map((d, i) => job(`r4_paper_${i + 1}`, '2:3', 'green',
    `32-bit pixel art game asset: one blank tall upright rectangular Korean shaman ${d}. The paper is exactly two parts wide and three parts tall, straight not tilted, with slightly torn edges, and fills most of the image. All decoration stays inside a narrow outer border; the whole large center is plain, empty and evenly colored so an icon can be placed there. No letters, no writing, no symbols, no icon. ${PX} ${S} ${bgOf('green')}`,
    { kind: 'row', size: [240, 360], limit: card, border_only: true, files: [`talismans/paper_${i + 1}.png`], ...(i === 0 ? { tone: [[130, 255], [0.86, 0.79, 0.68]] } : i === 1 ? { tone: [[0, 85], [0.6, 0.5, 0.62]] } : {}) }, { refs: [REF + 'special.png'] })),
  job('r4_slot', '2:3', 'green',
    `32-bit pixel art game UI asset: one empty talisman slot, a tall upright wooden frame exactly two parts wide and three parts tall, straight, filling most of the image. Old dark weathered wood planks, an iron nail in each corner and one bent iron nail at the top center; the recessed inside is plain near-black wood, completely empty. No text, no paper. ${PX} ${S} ${bgOf('green')}`,
    { kind: 'row', size: [240, 360], limit: card, border_only: true, files: ['talismans/slot.png'] }, { refs: [REF + 'ui_itemcard.png'] }),
  job('r4_ed_foil', '3:4', 'black',
    `Pixel art texture overlay for a game card, filling the entire image edge to edge: thin diagonal streaks and scattered flakes of gleaming gold leaf with a few bright sparkles, denser at the corners and very sparse in the center. No objects, no frame. ${BLACK}`,
    { kind: 'texture', size: [240, 360], limit: card, alpha: 0.75, mask: true, files: ['talismans/ed_foil.png'] }),
  job('r4_ed_holo', '3:4', 'black',
    `Pixel art texture overlay for a game card, filling the entire image edge to edge: soft diagonal bands of iridescent rainbow light, teal, violet, rose and pale gold, like a holographic foil, with dark gaps between the bands and tiny star glints. No objects, no frame. ${BLACK}`,
    { kind: 'texture', size: [240, 360], limit: card, alpha: 0.4, mask: true, files: ['talismans/ed_holo.png'] }),
  job('r4_ed_jusa', '3:4', 'black',
    `Pixel art overlay for a game card: one square vermilion red ink seal stamp impression with rough worn edges in the lower right corner, made of an abstract geometric maze pattern that is not a letter, plus a few vermilion ink splashes and one dry brush stroke along the edges. The center is empty. ${BLACK}`,
    { kind: 'texture', size: [240, 360], limit: card, alpha: 0.9, inset: 0.86, mask: true, files: ['talismans/ed_jusa.png'] }),
  ...Object.entries({
    jangsan: 'a huge white long-haired tiger beast, shaggy white mane covering its body, with an eerie almost human grin full of teeth and pale glowing eyes',
    taxman: 'a cruel ghost tax official with grey corpse skin and a greedy smirk, black Joseon official winged hat and dark blue official robe, holding up a brass hand scale with a string of square-holed coins',
    mulgwi: 'a drowned water ghost mother with long dripping wet black hair, pale blue-green skin, hollow glowing eyes and reaching webbed hand, dark water rising around her',
    dalgyal: 'a faceless egg ghost with a perfectly smooth blank white egg head without eyes, nose or mouth, long straight black hair and a white mourning robe',
    dueoksini: 'a giant brutal ogre with ash grey skin, wild black hair, one great broken horn, burning orange eyes and an enormous clenched fist pressing down toward the viewer',
  }).map(([id, d]) => job('r4_boss_' + id, '1:1', 'green',
    `Pixel art game boss portrait icon: one large square portrait in an ornate aged gold Korean lattice frame with a thin dark red outer edge, filling almost the whole image. Inside, on a dark crimson backdrop with drifting embers, a menacing bust portrait of ${d}. The frame design, thickness, crimson backdrop and lighting are identical to the five portraits in the reference image. The figure stays inside the frame. No text. ${PX2} ${S} ${bgOf('green')}`,
    { kind: 'row', size: [160, 160], limit: 70 * KB, border_only: true, files: [`ghosts/boss_${id}.png`] }, { refs: [REF + 'bosses.png'] })),
  ...Object.entries({
    sp_curse: 'a frame of cracked black stone wrapped in thorny black vines; in the center one huge weeping demon eye with a slit pupil, crying black tears, in swirling dark crimson and violet smoke',
    sp_timebomb: 'a dark iron frame with gold corners; in the center a blazing golden sun that is also a round time bomb with a burning rope fuse, wrapped by a brass clock dial ring with two hands and no numerals',
  }).map(([id, d]) => job('r4_' + id, '2:3', 'green',
    `32-bit pixel art game asset: one single cursed fantasy hwatu playing card, a tall upright rectangle exactly two parts wide and three parts tall, straight, filling most of the image, with ${d}. Same card frame weight and pixel size as the four cards in the reference image. No letters, no numbers. ${PX2} ${S} ${bgOf('green')}`,
    { kind: 'row', size: [240, 360], limit: card, border_only: id !== 'sp_curse', files: [`cards/${id}.png`] }, { refs: [REF + 'special.png'] })),
  job('r4_banner_gold', '16:9', 'green',
    `Pixel art game UI asset: recreate only the burning golden scroll banner from the reference image, seen straight from the front, as an isolated asset with every word removed. One wide horizontal glowing golden yellow paper banner about six times as wide as tall, rich amber gold and brightest in the middle, thin dark outline, gently torn lower edge, fierce orange and red flames burning along its entire top edge, tallest in the middle, and one cream paper talisman with abstract dark red ink ornament attached at each end, slightly tilted. The whole middle of the banner is completely empty and smooth. No readable text, no table, no cards. ${PX2} ${S} ${bgOf('green')}`,
    { kind: 'one', width: 1240, limit: 520 * KB, flame: 0.52, files: ['ui/banner_gold.png'] }, { refs: [REF + 'ref_banner.png'], refMode: 'design' }),
  job('r4_ribbon_win', '16:9', 'green',
    `Pixel art game UI asset: recreate only the victory title ribbon from the reference image as an isolated asset with every word removed, perfectly symmetrical. A wide crimson silk ribbon with thin gold trim arching upward in the middle, rolled ends with gold rings and folded swallowtail tips; a smaller crimson pennant with gold border and gold tassel fringe hanging below its center; one golden dragon rising behind each end of the ribbon and facing outward; thick straw rope garlands and red knot tassels hanging from both sides. The ribbon and the pennant are completely blank. No text, no crown, no roof, no portraits behind. ${PX2} ${S} ${bgOf('green')}`,
    { kind: 'one', width: 1240, limit: 520 * KB, files: ['ui/ribbon_win.png'] }, { refs: [REF + 'ref_ribbon.png'], refMode: 'design' }),
  job('r4_comets', '16:9', 'black',
    `Pixel art sprite sheet for a game: two long horizontal comets stacked one above the other with a very wide black gap between them, identical size, each about four times as wide as tall. Each comet has a bright round blazing head at the far right end and one long tapering tail of fire and sparks streaming to the left. The upper comet is crimson red with a white hot core, the lower comet is golden yellow with a white hot core. ${BLACK}`,
    { kind: 'fxrow', size: [512, 128], limit: card, files: ['fx/comet_red.png', 'fx/comet_gold.png'] }, { refs: [REF + 'ref_comet.png', REF + 'fx_soul.png'] }),
  job('r4_ring', '1:1', 'black',
    `Pixel art game effect sprite: one perfectly round shockwave ring seen straight from the front, a bright white and pale gold thin circle with small jagged sparks around its outer edge, hollow and pure black inside, centered. ${BLACK}`,
    { kind: 'fx', size: [256, 256], limit: card, files: ['fx/ring.png'] }),
  job('r4_glyph', '16:9', 'black',
    `Pixel art sprite sheet for a game: four separate fragments of glowing red and gold talisman brush strokes in a single row, identical size, evenly spaced with wide black gaps. Each fragment is an abstract swirling ornamental ink stroke, like a broken piece of a shaman charm, not a real letter. ${BLACK}`,
    { kind: 'fxcells', cells: 4, size: [512, 128], limit: card, files: ['fx/glyph.png'] }),
];
fs.mkdirSync(RAW, { recursive: true });
fs.writeFileSync('_work/r4/art/jobs-r4.json', JSON.stringify(jobs, null, 1));

// 점검: 계약서 §3 의 파일이 빠짐없이, 한 번씩만 들어 있는가
const files = jobs.flatMap((j) => j.process.files).filter(Boolean);
const need = [...range(33, 101).map((r) => `relics/${r}.png`), ...[1, 2, 3, 4].map((n) => `talismans/paper_${n}.png`), 'talismans/slot.png', 'talismans/ed_foil.png', 'talismans/ed_holo.png', 'talismans/ed_jusa.png',
  ...['jangsan', 'taxman', 'mulgwi', 'dalgyal', 'dueoksini'].map((n) => `ghosts/boss_${n}.png`), 'cards/sp_curse.png', 'cards/sp_timebomb.png', 'ui/banner_gold.png', 'ui/ribbon_win.png', 'fx/comet_red.png', 'fx/comet_gold.png', 'fx/ring.png', 'fx/glyph.png'];
console.log(`시트 ${jobs.length}장 · 결과 파일 ${files.length}개 · 필요 ${need.length}개 · 빠짐 ${JSON.stringify(need.filter((f) => !files.includes(f)))} · 겹침 ${files.length - new Set(files).size} · 소재 없음 ${range(33, 101).filter((r) => !subj(r)).length}`);
