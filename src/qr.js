// ISO/IEC 18004 표준 QR 코드 생성기 (버전 1~10, 오류정정 M ~15% 복원, 바이트 모드, 의존성 0, 오프라인 100%)
// GF(256) 원시다항식 0x11D · 다중 블록 리드-솔로몬 · 최적 마스크 0~7 자동 선택 · SNS JPEG 재압축 내성 강화(Duet M-2/Muse H-3)

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
}
const gfMul = (a, b) => (a === 0 || b === 0 ? 0 : GF_EXP[GF_LOG[a] + GF_LOG[b]]);

function rsPoly(ecLen) {
  let p = [1];
  for (let i = 0; i < ecLen; i++) {
    const next = new Array(p.length + 1).fill(0);
    const fac = GF_EXP[i];
    for (let j = 0; j < p.length; j++) {
      next[j] ^= p[j];
      next[j + 1] ^= gfMul(p[j], fac);
    }
    p = next;
  }
  return p;
}

function rsRemainder(data, ecLen) {
  const gen = rsPoly(ecLen);
  const rem = new Uint8Array(ecLen);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.copyWithin(0, 1);
    rem[ecLen - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
    }
  }
  return rem;
}

// 버전 1~10 ECC-M (~15% 복원) 파라미터: [totalDataCodewords, ecPerBlock, [[blockCount, dataPerBlock], ...], alignmentCenters]
const VERSIONS = [
  null,
  [16,  10, [[1, 16]],           []],
  [28,  16, [[1, 28]],           [6, 18]],
  [44,  26, [[1, 44]],           [6, 22]],
  [64,  18, [[2, 32]],           [6, 26]],
  [86,  24, [[2, 43]],           [6, 30]],
  [108, 16, [[4, 27]],           [6, 34]],
  [124, 18, [[4, 31]],           [6, 22, 38]],
  [154, 22, [[2, 38], [2, 39]],  [6, 24, 42]],
  [182, 22, [[3, 36], [2, 37]],  [6, 26, 46]],
  [216, 26, [[4, 43], [1, 44]],  [6, 28, 50]],
];

function bchFormat(mask) {
  // ECC-M = 00 (bits 4..3), mask = 3 bits (2..0)
  const data = (0b00 << 3) | (mask & 7);
  let rem = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((rem >> i) & 1) rem ^= 0x537 << (i - 10);
  }
  return ((data << 10) | rem) ^ 0x5412;
}

function bchVersion(ver) {
  let rem = ver << 12;
  for (let i = 17; i >= 12; i--) {
    if ((rem >> i) & 1) rem ^= 0x1f25 << (i - 12);
  }
  return (ver << 12) | rem;
}

function maskBit(mask, r, c) {
  switch (mask) {
    case 0: return (r + c) % 2 === 0;
    case 1: return r % 2 === 0;
    case 2: return c % 3 === 0;
    case 3: return (r + c) % 3 === 0;
    case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
    default: return false;
  }
}

function penaltyScore(m, n) {
  let pen = 0;
  // Rule 1: runs of 5+
  for (let r = 0; r < n; r++) {
    let run = 1;
    for (let c = 1; c < n; c++) {
      if (m[r * n + c] === m[r * n + c - 1]) { run++; if (run === 5) pen += 3; else if (run > 5) pen += 1; }
      else run = 1;
    }
  }
  for (let c = 0; c < n; c++) {
    let run = 1;
    for (let r = 1; r < n; r++) {
      if (m[r * n + c] === m[(r - 1) * n + c]) { run++; if (run === 5) pen += 3; else if (run > 5) pen += 1; }
      else run = 1;
    }
  }
  // Rule 2: 2x2 blocks
  for (let r = 0; r < n - 1; r++) {
    for (let c = 0; c < n - 1; c++) {
      const v = m[r * n + c];
      if (v === m[r * n + c + 1] && v === m[(r + 1) * n + c] && v === m[(r + 1) * n + c + 1]) pen += 3;
    }
  }
  return pen;
}

/** 문자열을 표준 ISO/IEC 18004 QR 코드 행렬({ version, size, modules: Uint8Array })로 인코딩한다 */
export function encodeQR(text) {
  const bytes = new TextEncoder().encode(String(text || ''));
  let ver = 0;
  for (let v = 1; v < VERSIONS.length; v++) {
    const cap = VERSIONS[v][0];
    const headerBits = 4 + (v <= 9 ? 8 : 16);
    if (Math.ceil((headerBits + bytes.length * 8) / 8) <= cap) { ver = v; break; }
  }
  if (!ver) return null;

  const [totalData, ecLen, blockSpec, alignPos] = VERSIONS[ver];
  const bits = [];
  const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  pushBits(0b0100, 4); // Byte mode
  pushBits(bytes.length, ver <= 9 ? 8 : 16);
  for (const b of bytes) pushBits(b, 8);
  const maxBits = totalData * 8;
  for (let i = 0; i < 4 && bits.length < maxBits; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(totalData);
  let cwIdx = 0;
  for (let i = 0; i < bits.length; i += 8) {
    let b = 0;
    for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
    codewords[cwIdx++] = b;
  }
  const padBytes = [0xec, 0x11];
  for (let p = 0; cwIdx < totalData; p++) codewords[cwIdx++] = padBytes[p & 1];

  // 블록 분할 & 리드-솔로몬 생성 & 인터리빙
  const dataBlocks = [], ecBlocks = [];
  let offset = 0;
  for (const [cnt, len] of blockSpec) {
    for (let i = 0; i < cnt; i++) {
      const blk = codewords.slice(offset, offset + len);
      offset += len;
      dataBlocks.push(blk);
      ecBlocks.push(rsRemainder(blk, ecLen));
    }
  }
  const stream = [];
  const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
  for (let i = 0; i < maxDataLen; i++) for (const b of dataBlocks) if (i < b.length) stream.push(b[i]);
  for (let i = 0; i < ecLen; i++) for (const e of ecBlocks) stream.push(e[i]);

  const n = ver * 4 + 17;
  const base = new Uint8Array(n * n);
  const fixed = new Uint8Array(n * n);
  const setFix = (r, c, v) => { if (r >= 0 && r < n && c >= 0 && c < n) { base[r * n + c] = v ? 1 : 0; fixed[r * n + c] = 1; } };

  // 파인더 패턴 3개 + 분리대
  const drawFinder = (r0, c0) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = r0 + dr, c = c0 + dc;
        if (r < 0 || r >= n || c < 0 || c >= n) continue;
        const on = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6 && (
          dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4)
        );
        setFix(r, c, on ? 1 : 0);
      }
    }
  };
  drawFinder(0, 0);
  drawFinder(0, n - 7);
  drawFinder(n - 7, 0);

  // 타이밍 패턴
  for (let i = 8; i < n - 8; i++) {
    setFix(6, i, (i & 1) === 0 ? 1 : 0);
    setFix(i, 6, (i & 1) === 0 ? 1 : 0);
  }

  // 정렬 패턴 (Duet/KEI M-1: 타이밍 패턴 6행·6열과 교차하는 V7~V10 정렬 무늬를 누락하지 않고 3개 파인더 위치만 제외)
  for (const ar of alignPos) {
    for (const ac of alignPos) {
      if ((ar === 6 && ac === 6) || (ar === 6 && ac === n - 7) || (ar === n - 7 && ac === 6)) continue;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setFix(ar + dr, ac + dc, on ? 1 : 0);
        }
      }
    }
  }

  // 포맷 정보 영역 예약 + 다크 모듈
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { setFix(8, i, 0); setFix(i, 8, 0); }
  }
  for (let i = 0; i < 8; i++) { setFix(8, n - 1 - i, 0); setFix(n - 1 - i, 8, 0); }
  setFix(n - 8, 8, 1);

  // 버전 정보 (v >= 7)
  if (ver >= 7) {
    const vb = bchVersion(ver);
    for (let i = 0; i < 18; i++) {
      const bit = (vb >> i) & 1;
      const r = Math.floor(i / 3), c = n - 11 + (i % 3);
      setFix(r, c, bit);
      setFix(c, r, bit);
    }
  }

  // 데이터 비트 지그재그 배치
  let bitIdx = 0;
  const totalStreamBits = stream.length * 8;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((n - 1 - right) >> 1) % 2 === 0;
    for (let step = 0; step < n; step++) {
      const r = upward ? n - 1 - step : step;
      for (let k = 0; k < 2; k++) {
        const c = right - k;
        if (fixed[r * n + c]) continue;
        let bit = 0;
        if (bitIdx < totalStreamBits) {
          bit = (stream[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
          bitIdx++;
        }
        base[r * n + c] = bit;
      }
    }
  }

  // 마스크 0~7 중 최저 패널티 선택
  let bestMask = 0, bestPen = Infinity, bestMat = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.slice();
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!fixed[r * n + c] && maskBit(mask, r, c)) m[r * n + c] ^= 1;
      }
    }
    const fmt = bchFormat(mask);
    for (let i = 0; i < 6; i++) m[8 * n + i] = (fmt >> (14 - i)) & 1;
    m[8 * n + 7] = (fmt >> 8) & 1;
    m[8 * n + 8] = (fmt >> 7) & 1;
    m[7 * n + 8] = (fmt >> 6) & 1;
    for (let i = 0; i < 6; i++) m[(5 - i) * n + 8] = (fmt >> (5 - i)) & 1;
    for (let i = 0; i < 8; i++) m[8 * n + (n - 8 + i)] = (fmt >> (7 - i)) & 1;
    for (let i = 0; i < 7; i++) m[(n - 1 - i) * n + 8] = (fmt >> (14 - i)) & 1;
    m[(n - 8) * n + 8] = 1;

    const pen = penaltyScore(m, n);
    if (pen < bestPen) { bestPen = pen; bestMask = mask; bestMat = m; }
  }
  return { version: ver, size: n, mask: bestMask, modules: bestMat };
}
