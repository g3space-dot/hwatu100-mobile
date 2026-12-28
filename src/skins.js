// 패 스킨(화투 · 트럼프 · 타로) 단일 원천 모듈 — 브라우저/Node 공용
export const CARD_SKINS = [
  { id: 'hwatu', name: '화투', dir: 'assets/cards' },
  { id: 'poker', name: '트럼프', dir: 'assets/cards_poker' },
  { id: 'tarot', name: '타로', dir: 'assets/cards_tarot' },
];

export const CARD_SKIN_BY_ID = Object.fromEntries(CARD_SKINS.map((s) => [s.id, s]));

export function normalizeSkin(id) {
  return id && CARD_SKIN_BY_ID[id] ? id : null;
}

/** 영미권·비한국어 로케일은 기본값을 트럼프(포커) 스킨으로, 한국어는 화투로 잡는다 */
export function defaultCardSkin(lang = typeof navigator !== 'undefined' ? (navigator.language || '') : 'ko-KR') {
  const s = String(lang || '').trim().toLowerCase();
  if (!s || s.startsWith('ko')) return 'hwatu';
  return 'poker';
}

export function skinCardPath(path, skin = 'hwatu') {
  const s = CARD_SKIN_BY_ID[skin] || CARD_SKIN_BY_ID.hwatu;
  if (typeof path !== 'string' || !path.startsWith('assets/cards/')) return path;
  if (s.id === 'hwatu') return path;
  return `${s.dir}/${path.slice('assets/cards/'.length)}`;
}

export function cardBackPath(skin = 'hwatu') {
  return skinCardPath('assets/cards/back.png', skin);
}

export function skinLabel(skin = 'hwatu') {
  return (CARD_SKIN_BY_ID[skin] || CARD_SKIN_BY_ID.hwatu).name;
}

export function nextCardSkin(skin = 'hwatu') {
  const idx = CARD_SKINS.findIndex((s) => s.id === skin);
  return CARD_SKINS[(idx + 1 + CARD_SKINS.length) % CARD_SKINS.length].id;
}
