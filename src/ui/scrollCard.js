// 런 종료 「빌드 족자」 공유 카드 Canvas PNG 생성기 + 플레이어 1줄 소감 + 빌드 별명 + 명예 족자첩(12장) + 시드 대결
import { $, $$, el, fmt, mount, art, meta, saveMeta, audio, toast, haptic, isReducedMotion } from '../core.js?v=r351';
import { TALISMAN_BY_ID, groupTitle } from '../data/relics.js?v=r351';
import { SINMUL_BY_ID } from '../data/growth.js?v=r351';
import { GUARDIANS } from '../data/guardians.js?v=r351';
import { scrollShareText, scrollChallengeUrl, buildNickname, nicknameChoices, defaultScrollEpitaph, safePosInt, OVERKILL_TIERS } from '../overkill.js?v=r351';
import { encodeQR } from '../qr.js?v=r351';

const ALL_TALI = { ...SINMUL_BY_ID, ...TALISMAN_BY_ID };
const W = 720, H = 1120;
const imgCache = new Map();
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function loadImg(src) {
  if (!src) return Promise.resolve(null);
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((res) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
  imgCache.set(src, p);
  return p;
}

mount('#dialogs', `
<dialog id="dlg-scroll-card" class="dlg frame" aria-labelledby="sc-title">
  <header>
    <h2 id="sc-title">백귀야행 빌드 족자</h2>
    <div class="sc-tabs" role="tablist">
      <button type="button" class="btn btn-dark sc-tab on" id="sc-tab-card" role="tab" aria-selected="true">현재 족자</button>
      <button type="button" class="btn btn-dark sc-tab" id="sc-tab-album" role="tab" aria-selected="false">명예 족자첩 <b id="sc-album-cnt">0/12</b></button>
    </div>
    <button type="button" class="x" data-close aria-label="닫기">✕</button>
  </header>
  <div id="sc-view-card" class="sc-body">
    <div class="sc-canvas-wrap" id="sc-canvas-wrap" title="눌러서 도전장 QR 크게 보기">
      <canvas id="sc-canvas" width="${W}" height="${H}" aria-label="런 결과 빌드 족자 카드"></canvas>
      <span class="sc-qr-hint" aria-hidden="true">QR 크게</span>
    </div>
    <div class="sc-side">
      <div id="sc-summary" class="sc-summary"></div>
      <label class="sc-memo-wrap">
        <span>족자 한 줄 소감 <small>(이미지에 즉시 각인)</small></span>
        <input id="sc-memo-input" type="text" maxlength="26" placeholder="예: 삼고 끝에 염라 목을 쳤다" autocomplete="off">
      </label>
      <div class="sc-actions">
        <button type="button" class="btn btn-gold" id="btn-sc-save">족자 이미지 저장</button>
        <button type="button" class="btn btn-dark" id="btn-sc-copy">시드 · 전적 복사</button>
        <button type="button" class="btn btn-red" id="btn-sc-seed">이 시드로 도전 ▶</button>
      </div>
      <p class="sc-note">저장 시 도전 시드·QR 링크도 함께 복사되어 바로 친구와 겨룰 수 있다.</p>
      <div id="sc-manual-wrap" class="sc-manual-wrap" hidden>
        <span>자동 복사가 막혔다 — 아래 글을 길게 눌러 직접 복사하세요</span>
        <textarea id="sc-manual-text" rows="3" readonly></textarea>
      </div>
    </div>
  </div>
  <div id="sc-view-album" class="sc-album" hidden>
    <div id="sc-album-grid" class="sc-album-grid"></div>
  </div>
  <div id="sc-qr-zoom" class="sc-qr-zoom" hidden role="region" aria-label="도전장 QR 확대 보기">
    <div class="sc-qr-box frame">
      <h3>공정 도전장 QR 스캔</h3>
      <canvas id="sc-qr-canvas" width="420" height="420" aria-label="확대된 공정 도전장 QR 코드"></canvas>
      <div id="sc-qr-seed" class="sc-qr-seed"></div>
      <button type="button" class="btn btn-gold" id="btn-sc-qr-close">확대 닫기</button>
    </div>
  </div>
</dialog>
`);

let activeRec = null;
let onChallengeSeed = null;

export function setScrollChallengeHandler(fn) {
  onChallengeSeed = fn;
}

function drawBrassFrame(ctx, x, y, w, h, accent = '#d4af37', fill = 'rgba(20, 8, 11, 0.92)') {
  ctx.save();
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.strokeStyle = 'rgba(255, 226, 152, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 7, y + 7, w - 14, h - 14);
  const c = 14;
  ctx.fillStyle = accent;
  for (const [cx, cy] of [[x, y], [x + w - c, y], [x, y + h - c], [x + w - c, y + h - c]]) {
    ctx.fillRect(cx, cy, c, 3);
    ctx.fillRect(cx, cy, 3, c);
  }
  ctx.restore();
}

function drawTextFit(ctx, text, x, y, maxW, baseSize, fontFamily, color, align = 'center') {
  ctx.save();
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  let sz = baseSize;
  while (sz > 14) {
    ctx.font = `900 ${sz}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxW) break;
    sz -= 2;
  }
  ctx.fillStyle = '#090304';
  ctx.fillText(text, x + 2, y + 2);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}

async function copySilent(txt) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(txt); return true; }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.cssText = 'position:fixed;opacity:0';
    ($('#dlg-scroll-card') || document.body).appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

/** 720×1120 옻칠·황동 세로 빌드 족자를 Canvas에 렌더링 */
export async function renderScrollCanvas(canvas, rec) {
  if (!canvas || !rec) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // 1. 옻칠 비단 바탕 + 은은한 등불 광원
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, rec.win ? '#260b0e' : '#140b13');
  bg.addColorStop(0.45, '#14070a');
  bg.addColorStop(1, '#0b0406');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glow = ctx.createRadialGradient(W / 2, 230, 30, W / 2, 230, 390);
  glow.addColorStop(0, rec.bestOverkillTier >= 3 ? 'rgba(244, 152, 36, 0.30)' : rec.win ? 'rgba(218, 152, 46, 0.24)' : 'rgba(182, 34, 28, 0.22)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // 바깥 족자 축봉 (상/하 황동 봉)
  const rodG = ctx.createLinearGradient(0, 0, W, 0);
  rodG.addColorStop(0, '#5a3a18');
  rodG.addColorStop(0.5, '#e8c468');
  rodG.addColorStop(1, '#5a3a18');
  ctx.fillStyle = rodG;
  ctx.fillRect(16, 14, W - 32, 14);
  ctx.fillRect(16, H - 28, W - 32, 14);

  drawBrassFrame(ctx, 28, 34, W - 56, H - 68, rec.win ? '#d4af37' : '#b84238', 'rgba(16, 6, 9, 0.78)');

  // 2. 상단 현판 + 빌드 별명 (Duet L-4: 게임 공식 글꼴 Hwatu/HwatuBrush 통일)
  const brush = 'HwatuBrush, "Malgun Gothic", sans-serif';
  const sans = 'Hwatu, "Malgun Gothic", sans-serif';
  const nick = rec.hideNick ? '' : (rec.nickname || buildNickname(rec));
  drawTextFit(ctx, nick ? `할머니의 비밀 화투방 · 「${nick}」` : '할머니의 비밀 화투방 · 빌드 족자', W / 2, 68, W - 110, 20, sans, '#f5d282');

  const headline = rec.win
    ? (rec.stake ? `저승 ${rec.stake}단계 제패!!` : '100인 백귀야행 제패!!')
    : (rec.mode === 'endless' && rec.loop ? `무한 ${rec.loop}회차` : `${rec.rank || 100}위 / 100인 · ${rec.reason}`);
  drawTextFit(ctx, headline, W / 2, 118, W - 140, 42, brush, rec.win ? '#ffe496' : '#ff9884');

  // 도장 (우측 상단 붉은/금빛 낙관)
  ctx.save();
  ctx.translate(W - 94, 116);
  ctx.rotate(rec.win ? -0.14 : 0.12);
  ctx.strokeStyle = rec.win ? '#f2c14e' : '#e03628';
  ctx.fillStyle = rec.win ? 'rgba(148, 28, 20, 0.94)' : 'rgba(42, 8, 12, 0.94)';
  ctx.lineWidth = 3;
  ctx.fillRect(-33, -33, 66, 66);
  ctx.strokeRect(-33, -33, 66, 66);
  drawTextFit(ctx, rec.bestOverkillTier >= 4 ? '염라' : rec.win ? '제패' : '패배', 0, 2, 54, 25, brush, rec.win ? '#ffe9a8' : '#ff6a58');
  ctx.restore();

  // 3. 몸주신 & 칭호·서약·귀기 바
  drawBrassFrame(ctx, 50, 154, W - 100, 108, '#a88440', 'rgba(26, 10, 13, 0.88)');
  const gDef = GUARDIANS.find((g) => g.id === rec.guardian) || GUARDIANS[0];
  const gImg = await loadImg(art(gDef?.img || 'assets/granny/g1.png', 'assets/granny/g1.png'));
  if (gImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(66, 164, 86, 88);
    ctx.clip();
    ctx.drawImage(gImg, 66, 164, 86, 88);
    ctx.restore();
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(66, 164, 86, 88);
  }
  const modeTag = rec.tabooName ? `금기의 밤 · ${rec.tabooName}` : rec.mode === 'daily' ? '오늘의 도전' : rec.mode === 'endless' ? '무한 백귀야행' : (rec.stake ? `저승 ${rec.stake}단계` : '이승 기본');
  drawTextFit(ctx, `${rec.guardianName || gDef?.name || '삼신할미'} · ${modeTag}`, 168, 184, 476, 23, sans, '#ffe8b2', 'left');
  const titleLine = [
    rec.title ? `칭호 「${rec.title}」` : '',
    rec.tabooTitle ? `금기 「${rec.tabooTitle}」` : '',
    rec.winStreak >= 2 ? `${rec.winStreak}연승` : '',
    rec.pactName && rec.pact !== 'none' ? `서약 · ${rec.pactName}` : '',
  ].filter(Boolean).join(' · ') || '100인 백귀야행 고스톱 로그라이크';
  drawTextFit(ctx, titleLine, 168, 215, 476, 17, sans, '#f5c76e', 'left');
  const extraParts = [
    rec.altarUsed ? `소지 제단 ${rec.altarUsed}회` : '',
    rec.ghostAura ? `귀기 ${rec.ghostAura}단` : '',
    rec.avenged ? `원한 설욕 · ${rec.avenged}` : (!rec.win && rec.nemesis ? `쓰러진 자리 · ${rec.nemesis}` : rec.reason),
  ].filter(Boolean).join(' · ');
  drawTextFit(ctx, extraParts, 168, 242, 476, 15, sans, rec.avenged ? '#9dffb4' : '#d6c2a0', 'left');

  // 4. 2x2 핵심 지표 블록
  const okTier = OVERKILL_TIERS[Math.min(4, Math.max(0, rec.bestOverkillTier | 0))];
  const metrics = [
    ['최고 1판 점수', `${fmt(rec.bestScore || 0)}점${rec.bestGo ? ` (${rec.bestGo}고)` : ''}`, '#ffe388'],
    ['한계돌파 최고', rec.bestOverkillPct >= 150 ? `${rec.bestOverkillPct}% ${okTier.short}` : '기준 달성', rec.bestOverkillTier >= 3 ? '#ff7c58' : '#ffd57a'],
    ['파산시킨 백귀', `${fmt(rec.bankrupt || 0)}명`, '#ff9c88'],
    [rec.win ? '연승 · 부적 각인' : '최종 순위', rec.win ? `${rec.winStreak || 1}연승${rec.sealCount ? ` · 각인 ${rec.sealCount}/500` : ''}` : `${rec.rank || 100}위 / 100인`, '#bfe8b8'],
  ];
  metrics.forEach(([lbl, val, col], idx) => {
    const colIdx = idx % 2, rowIdx = Math.floor(idx / 2);
    const bx = 50 + colIdx * 316, by = 274 + rowIdx * 84, bw = 304, bh = 74;
    drawBrassFrame(ctx, bx, by, bw, bh, '#8c6930', 'rgba(22, 8, 11, 0.9)');
    drawTextFit(ctx, lbl, bx + bw / 2, by + 22, bw - 24, 15, sans, '#cbb590');
    drawTextFit(ctx, val, bx + bw / 2, by + 51, bw - 24, 24, sans, col);
  });

  // 5. 핵심 부적 6장 + 세트 시너지
  drawBrassFrame(ctx, 50, 452, W - 100, 326, '#a88440', 'rgba(18, 7, 10, 0.9)');
  drawTextFit(ctx, '핵심 부적 편성', W / 2, 479, W - 120, 21, sans, '#ffe09a');
  if (rec.sets?.length) {
    drawTextFit(ctx, `발동 세트 · ${rec.sets.join(' · ')}`, W / 2, 505, W - 140, 15, sans, '#9ef0b2');
  }

  const talis = (rec.talismans || []).slice(0, 6);
  const cols = 3, cardW = 178, cardH = 104, gapX = 18, gapY = 14;
  const startX = (W - (cols * cardW + (cols - 1) * gapX)) / 2;
  const startY = 526;
  const rarCol = { 1: '#8c7a5c', 2: '#d95842', 3: '#f2c14e', 4: '#c888ff', 5: '#ffe696' };
  const loadedTalis = await Promise.all(talis.map((id) => {
    const t = ALL_TALI[id];
    return t ? loadImg(art(t.img, 'assets/icons/i04.png')) : Promise.resolve(null);
  }));

  for (let i = 0; i < 6; i++) {
    const cx = startX + (i % cols) * (cardW + gapX);
    const cy = startY + Math.floor(i / cols) * (cardH + gapY);
    const id = talis[i], t = id && ALL_TALI[id];
    if (!t) {
      drawBrassFrame(ctx, cx, cy, cardW, cardH, 'rgba(120, 90, 50, 0.35)', 'rgba(12, 5, 7, 0.5)');
      drawTextFit(ctx, '빈 자리', cx + cardW / 2, cy + cardH / 2, cardW - 16, 15, sans, 'rgba(180,156,120,0.45)');
      continue;
    }
    const isMvp = id === rec.mvpId;
    drawBrassFrame(ctx, cx, cy, cardW, cardH, isMvp ? '#ffd85e' : (rarCol[t.rarity] || '#a88440'), 'rgba(28, 11, 14, 0.94)');
    const im = loadedTalis[i];
    if (im) ctx.drawImage(im, cx + 12, cy + 14, 58, 58);
    drawTextFit(ctx, t.name, cx + 122, cy + 41, 92, 16, sans, isMvp ? '#fff0a6' : '#f6e7c8');
    drawTextFit(ctx, isMvp ? '★ 주인공' : (t.group ? `${groupTitle(t.group)}` : '신물'), cx + 122, cy + 68, 92, 13, sans, isMvp ? '#ffcf58' : '#c7b08a');
  }

  // 6. 플레이어 1줄 소감 / 자동 서사 + 대형 도전 시드 & 정수 픽셀 ECC-M QR 현판 (Duet/KEI M-1 · Grok L-2 · Muse H-3)
  const story = (rec.memo && rec.memo.trim()) ? rec.memo.trim() : defaultScrollEpitaph(rec);
  drawBrassFrame(ctx, 50, 784, W - 100, 60, '#a6382e', 'rgba(34, 9, 12, 0.92)');
  drawTextFit(ctx, `“${story}”`, W / 2, 814, W - 126, 19, brush, '#ffe9c4');

  drawBrassFrame(ctx, 50, 852, W - 100, 236, '#f2c14e', 'rgba(26, 9, 10, 0.96)');
  const qrUrl = scrollChallengeUrl(rec, (typeof location !== 'undefined' && /^https?:/.test(location.href) && !/127\.0\.0\.1|localhost/.test(location.href)) ? location.href : 'https://g3space-dot.github.io/hwatu100-mobile/');
  const qr = qrUrl ? encodeQR(qrUrl) : null;
  // KEI/Duet M-1: 정수 칸(V1~V8 최소 4px, V9~V10 3px) + ISO 표준 4칸 Quiet Zone 보장 (390px 축소·JPEG 재압축에서도 해독)
  const qCell = qr ? Math.max(3, Math.floor(232 / (qr.size + 8))) : 0;
  const qDraw = qr ? qr.size * qCell : 0;
  const qPad = qr ? qCell * 4 : 0;
  const qBox = qr ? qDraw + qPad * 2 : 0;
  const textCx = qr ? Math.round((64 + (W - 64 - qBox - 14)) / 2) : W / 2;
  const textMaxW = qr ? (W - 142 - qBox) : W - 120;
  const chGoal = safePosInt(rec.challengeGoal);
  const bestSc = safePosInt(rec.bestScore);
  const delta = chGoal > 0 ? bestSc - chGoal : 0;
  const challengeHead = chGoal > 0
    ? (rec.counterWin ? `응전 성공!! +${fmt(Math.max(1, delta))}점 격파!` : `응전 기록 · ${fmt(Math.max(1, -delta))}점 차 재도전!`)
    : (rec.fair && bestSc > 0
        ? `공정 도전장 · ${fmt(bestSc)}점 넘겨봐!`
        : '시드 도전 · 공정 무강화 대결 시작!');
  drawTextFit(ctx, challengeHead, textCx, 896, textMaxW, 19, sans, rec.counterWin ? '#9ef0b2' : '#ffda84');
  drawTextFit(ctx, `시드  ${rec.seed || '무작위'}`, textCx, 946, textMaxW, 38, 'Consolas, Hwatu, monospace', '#fff0a6');
  const isRank1 = meta?.scrollAlbum?.[0] && meta.scrollAlbum[0].seed === rec.seed && meta.scrollAlbum[0].ts === rec.ts;
  const subMid = chGoal > 0
    ? `목표 ${fmt(chGoal)}점 → 내 기록 ${fmt(bestSc)}점`
    : (rec.fair ? '강화·명부 제외 · 동일 패 · 동일 서약' : '수락 시 강화·명부 제외 공정 조건 적용');
  drawTextFit(ctx, subMid, textCx, 992, textMaxW, 15, sans, '#e9d2a2');
  const subFoot = !qr
    ? (isRank1 && rec.fair ? '★ 명예 족자첩 1위 · 위 시드를 [시드 판]에 입력' : '위 시드를 [시드 판]에 입력해 도전')
    : (isRank1 && rec.fair
        ? '★ 명예 족자첩 1위 · QR 스캔 또는 [시드 판]'
        : 'QR 스캔 · 실패 시 위 시드를 [시드 판] 입력');
  drawTextFit(ctx, subFoot, textCx, 1024, textMaxW, 13.5, sans, isRank1 && rec.fair ? '#9ef0b2' : '#bba480');
  if (rec.ver) drawTextFit(ctx, `판본 ${rec.ver}`, textCx, 1058, textMaxW, 14, sans, 'rgba(218, 194, 150, 0.78)');
  if (qr) {
    const qx = W - 64 - qDraw - qPad;
    const qy = 852 + Math.floor((236 - qDraw) / 2);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(qx - qPad, qy - qPad, qBox, qBox);
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 2;
    ctx.strokeRect(qx - qPad, qy - qPad, qBox, qBox);
    ctx.fillStyle = '#000000';
    for (let r = 0; r < qr.size; r++) {
      for (let c = 0; c < qr.size; c++) {
        if (qr.modules[r * qr.size + c]) {
          ctx.fillRect(qx + c * qCell, qy + r * qCell, qCell, qCell);
        }
      }
    }
    ctx.restore();
  }
}

function renderSummaryPanel(rec) {
  const box = $('#sc-summary');
  if (!box || !rec) return;
  const talNames = (rec.talismans || []).map((id) => ALL_TALI[id]?.name).filter(Boolean);
  const nick = rec.hideNick ? '' : (rec.nickname || buildNickname(rec));
  const stN = safePosInt(rec.stake);
  const goN = safePosInt(rec.bestGo);
  const okPct = safePosInt(rec.bestOverkillPct);
  const wsN = safePosInt(rec.winStreak);
  box.innerHTML = `
    <div class="scs-head"><b>${rec.win ? '제패 족자' : '패배 족자'}</b><span>${stN ? `저승 ${stN}단계` : '이승 기본'} · ${escHtml(rec.guardianName || '')}</span></div>
    <div class="scs-nick-row">
      <div class="scs-nick">${nick ? `「${escHtml(nick)}」` : '<small>별명 숨김</small>'}</div>
      <div class="scs-nick-ctl">
        <button type="button" class="sc-nick-btn" id="btn-sc-nick-next" title="다른 별명으로 교체">별명 교체</button>
        <button type="button" class="sc-nick-btn" id="btn-sc-nick-hide" title="별명 숨김/표시">${rec.hideNick ? '표시' : '숨김'}</button>
      </div>
    </div>
    <ul>
      <li><span>최고 점수</span><b>${fmt(safePosInt(rec.bestScore))}점${goN ? ` (${goN}고)` : ''}</b></li>
      ${okPct >= 150 ? `<li><span>한계돌파</span><b class="hot">${okPct}%</b></li>` : ''}
      ${rec.pactName && rec.pact !== 'none' ? `<li><span>첫 서약</span><b>${escHtml(rec.pactName)}</b></li>` : ''}
      <li><span>파산 백귀</span><b>${fmt(safePosInt(rec.bankrupt))}명</b></li>
      ${rec.title ? `<li><span>무속 칭호</span><b>${escHtml(rec.title)}${wsN >= 2 ? ` (${wsN}연승)` : ''}</b></li>` : ''}
      <li><span>시드 코드</span><code>${escHtml(rec.seed)}</code></li>
    </ul>
    ${talNames.length ? `<div class="scs-talis">${talNames.map((n) => `<em>${escHtml(n)}</em>`).join('')}</div>` : ''}
  `;
  const inp = $('#sc-memo-input');
  if (inp) inp.value = rec.memo || '';
  $('#btn-sc-nick-next')?.addEventListener('click', () => {
    audio.ui?.();
    const pool = nicknameChoices(rec);
    const cur = rec.nickname || buildNickname(rec);
    const idx = pool.indexOf(cur);
    rec.hideNick = false;
    rec.nickname = pool[(idx + 1) % pool.length] || pool[0];
    saveMeta();
    renderSummaryPanel(rec);
    renderScrollCanvas($('#sc-canvas'), rec);
  });
  $('#btn-sc-nick-hide')?.addEventListener('click', () => {
    audio.ui?.();
    rec.hideNick = !rec.hideNick;
    saveMeta();
    renderSummaryPanel(rec);
    renderScrollCanvas($('#sc-canvas'), rec);
  });
}

function renderAlbumGrid() {
  const grid = $('#sc-album-grid');
  const album = Array.isArray(meta.scrollAlbum) ? meta.scrollAlbum : [];
  $('#sc-album-cnt').textContent = `${album.length}/12`;
  if (!grid) return;
  if (!album.length) {
    grid.innerHTML = '<p class="sc-empty">아직 보관된 빌드 족자가 없다. 첫 도전을 마치면 자동으로 새겨진다.</p>';
    return;
  }
  grid.replaceChildren(...album.map((rec, idx) => {
    const b = el('button', `sc-item frame${rec.win ? ' win' : ' lose'}${activeRec === rec ? ' on' : ''}`);
    b.type = 'button';
    const stN = safePosInt(rec.stake);
    const rankN = safePosInt(rec.rank) || 100;
    const okPct = safePosInt(rec.bestOverkillPct);
    b.innerHTML = `
      <div class="sci-top"><em>#${idx + 1}</em><b>${rec.win ? '제패' : `${rankN}위`}</b><span>${stN ? `저승 ${stN}` : '기본'}</span></div>
      <div class="sci-score">${fmt(safePosInt(rec.bestScore))}점${okPct >= 150 ? ` <small>${okPct}%</small>` : ''}</div>
      <div class="sci-meta">${escHtml(rec.nickname || buildNickname(rec))}</div>
      <div class="sci-seed">시드 ${escHtml(rec.seed)}</div>
    `;
    b.addEventListener('click', () => {
      audio.ui?.();
      activeRec = rec;
      switchTab('card');
      renderSummaryPanel(rec);
      renderScrollCanvas($('#sc-canvas'), rec);
    });
    return b;
  }));
}

function switchTab(which) {
  const isCard = which === 'card';
  $('#sc-view-card').hidden = !isCard;
  $('#sc-view-album').hidden = isCard;
  $('#sc-tab-card').classList.toggle('on', isCard);
  $('#sc-tab-album').classList.toggle('on', !isCard);
  $('#sc-tab-card').setAttribute('aria-selected', String(isCard));
  $('#sc-tab-album').setAttribute('aria-selected', String(!isCard));
  if (!isCard) renderAlbumGrid();
}

export async function openScrollCard(rec = null, { tab = 'card' } = {}) {
  const dlg = $('#dlg-scroll-card');
  if (!dlg) return;
  const album = Array.isArray(meta.scrollAlbum) ? meta.scrollAlbum : [];
  activeRec = rec || album[0] || null;
  $('#sc-album-cnt').textContent = `${album.length}/12`;
  if (!activeRec) {
    switchTab('album');
  } else {
    switchTab(tab);
    renderSummaryPanel(activeRec);
  }
  if (!dlg.open) dlg.showModal();
  if (!isReducedMotion()) haptic(10, 0);
  if (activeRec) await renderScrollCanvas($('#sc-canvas'), activeRec);
}

let memoTimer = 0;
$('#sc-memo-input')?.addEventListener('input', (ev) => {
  if (!activeRec) return;
  activeRec.memo = ev.target.value.slice(0, 26);
  clearTimeout(memoTimer);
  memoTimer = setTimeout(() => {
    renderScrollCanvas($('#sc-canvas'), activeRec);
    saveMeta();
  }, 120);
});

$('#sc-tab-card').addEventListener('click', () => { audio.ui?.(); if (activeRec) switchTab('card'); });
$('#sc-tab-album').addEventListener('click', () => { audio.ui?.(); switchTab('album'); });
$('#dlg-scroll-card .x').addEventListener('click', () => { audio.ui?.(); $('#dlg-scroll-card').close(); });

function trackViral(key) {
  meta.viralStats = { saves: 0, copies: 0, challengesAccepted: 0, ...meta.viralStats };
  meta.viralStats[key] = (meta.viralStats[key] | 0) + 1;
  saveMeta();
}

let seedArmedAt = 0;
function disarmSeedBtn() {
  seedArmedAt = 0;
  const b = $('#btn-sc-seed');
  if (b) { b.classList.remove('armed'); b.textContent = '이 시드로 도전 ▶'; }
}

function showManualCopy(txt) {
  const wrap = $('#sc-manual-wrap'), ta = $('#sc-manual-text');
  if (!wrap || !ta) return;
  ta.value = txt;
  wrap.hidden = false;
  ta.focus();
  ta.select();
}

function hideManualCopy() {
  const wrap = $('#sc-manual-wrap');
  if (wrap) wrap.hidden = true;
}

function getQrUrlFor(rec) {
  const base = (typeof location !== 'undefined' && /^https?:/.test(location.href) && !/127\.0\.0\.1|localhost/.test(location.href))
    ? location.href
    : 'https://g3space-dot.github.io/hwatu100-mobile/';
  return scrollChallengeUrl(rec, base);
}

function openQrZoom() {
  if (!activeRec) return;
  const url = getQrUrlFor(activeRec);
  const qr = url ? encodeQR(url) : null;
  if (!qr) {
    audio.deny?.();
    toast('이 시드는 QR 용량을 넘어 위 시드 코드로 입력해 도전하세요.', 2400);
    return;
  }
  const cv = $('#sc-qr-canvas');
  const ctx = cv?.getContext('2d');
  if (!cv || !ctx) return;
  const cell = Math.max(4, Math.floor(420 / (qr.size + 8)));
  const draw = qr.size * cell;
  const pad = cell * 4;
  const box = draw + pad * 2;
  cv.width = box;
  cv.height = box;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, box, box);
  ctx.fillStyle = '#000000';
  for (let r = 0; r < qr.size; r++) {
    for (let c = 0; c < qr.size; c++) {
      if (qr.modules[r * qr.size + c]) ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
    }
  }
  const seedEl = $('#sc-qr-seed');
  if (seedEl) seedEl.textContent = `시드 ${activeRec.seed || ''}`;
  const z = $('#sc-qr-zoom');
  if (z) z.hidden = false;
  audio.ui?.();
}

function closeQrZoom() {
  const z = $('#sc-qr-zoom');
  if (z) z.hidden = true;
}

$('#sc-canvas-wrap')?.addEventListener('click', openQrZoom);
$('#btn-sc-qr-close')?.addEventListener('click', () => { audio.ui?.(); closeQrZoom(); });
$('#sc-qr-zoom')?.addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) { audio.ui?.(); closeQrZoom(); } });
$('#dlg-scroll-card')?.addEventListener('cancel', (ev) => {
  if (!$('#sc-qr-zoom')?.hidden) { ev.preventDefault(); closeQrZoom(); }
});

$('#btn-sc-save').addEventListener('click', async () => {
  if (!activeRec) return;
  hideManualCopy();
  const canvas = $('#sc-canvas');
  try {
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    const filename = `hwatu100_scroll_${activeRec.seed || 'run'}.png`;
    const shareTxt = scrollShareText(activeRec, fmt);
    if (blob && navigator.canShare && navigator.share) {
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ title: '할머니의 비밀 화투방 빌드 족자', text: shareTxt, files: [file] });
        trackViral('saves');
        audio.seal?.();
        toast('빌드 족자를 공유했다!', 2200);
        return;
      }
    }
    const url = blob ? URL.createObjectURL(blob) : canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    if (blob) setTimeout(() => URL.revokeObjectURL(url), 4000);
    const copied = await copySilent(shareTxt);
    trackViral('saves');
    if (copied) trackViral('copies');
    else showManualCopy(shareTxt);
    audio.seal?.();
    toast(copied ? '빌드 족자 저장 + 도전장 링크 자동 복사 완료!' : '족자 저장 완료! 아래 상자에서 링크를 직접 복사하세요.', 2600);
  } catch (e) {
    if (e?.name !== 'AbortError') toast('족자 저장에 실패했다', 2000);
  }
});

$('#btn-sc-copy').addEventListener('click', async () => {
  if (!activeRec) return;
  const shareTxt = scrollShareText(activeRec, fmt);
  const ok = await copySilent(shareTxt);
  if (ok) { hideManualCopy(); trackViral('copies'); audio.seal?.(); }
  else { showManualCopy(shareTxt); audio.deny?.(); }
  toast(ok ? '빌드 족자 전적과 도전장 링크를 복사했다!' : '자동 복사가 막혀 아래 수동 복사 상자를 열었다', 2400);
});

$('#dlg-scroll-card').addEventListener('close', () => { disarmSeedBtn(); hideManualCopy(); closeQrZoom(); });
$('#btn-sc-seed').addEventListener('click', () => {
  if (!activeRec?.seed) return;
  const b = $('#btn-sc-seed');
  if (meta.save && (!seedArmedAt || performance.now() - seedArmedAt > 4000)) {
    seedArmedAt = performance.now();
    b.classList.add('armed');
    b.textContent = '두고 온 판 덮고 도전 ▶';
    audio.deny?.();
    toast('진행 중인 판이 있다. 한 번 더 누르면 덮어쓰고 공정 도전을 시작한다.', 2600);
    return;
  }
  const spec = { ...activeRec };
  disarmSeedBtn();
  audio.ui?.();
  $('#dlg-scroll-card').close();
  if (typeof onChallengeSeed === 'function') onChallengeSeed(spec);
  else toast(`시드 ${spec.seed} — 타이틀 [시드 판]에서 입력해 도전하세요`, 2800);
});
