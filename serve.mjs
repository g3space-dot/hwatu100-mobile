#!/usr/bin/env node
/**
 * 01-B 할머니의 비밀 화투방: 100인 백귀야행 고스톱 · 광팔이 로또
 * 로컬 즉시 실행 HTTP 서버
 * 사용법: node serve.mjs [--port 4701] [--profile main|taste|qa]
 *   --profile main|taste : 기록을 %LOCALAPPDATA%/KAMZA/ShamanHwatu01B/<이름>.json 에도 적는다
 *   --profile qa         : 검사용. %TEMP%/hwatu01b-qa-<포트>.json 에 따로 적는다
 *   없으면 브라우저의 localStorage 만 쓴다
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
let port = 4701;
let profile = null;
for (let i = 0; i < args.length; i++) {
  if ((args[i] === '--port' || args[i] === '-p') && args[i + 1]) {
    port = Number(args[++i]) || 4701;
  } else if (args[i] === '--profile') {
    profile = args[++i] || '';
  }
}
if (profile !== null && !['main', 'taste', 'qa'].includes(profile)) {
  console.error('--profile 은 main, taste, qa 가운데 하나여야 한다');
  process.exit(2);
}
if (profile && profile !== 'qa' && !process.env.LOCALAPPDATA) {
  console.error('LOCALAPPDATA 를 찾지 못해 기록 파일을 둘 곳이 없다');
  process.exit(2);
}

// ───────────────────────── 설치별 기록 파일 (--profile 일 때만) ─────────────────────────
const PROFILE_FILE = !profile ? null : profile === 'qa' ? path.join(os.tmpdir(), `hwatu01b-qa-${port}.json`) : path.join(process.env.LOCALAPPDATA, 'KAMZA', 'ShamanHwatu01B', `${profile}.json`);
const PROFILE_MAX = 4 * 1024 * 1024;
const HOST = `127.0.0.1:${port}`;
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** 파일을 읽는다. 다른 포트의 서버가 같은 파일을 쓸 수 있어 기억해 두지 않고 매번 읽는다. 읽지 못하면 던진다 */
function readProfile() {
  let text;
  try { text = fs.readFileSync(PROFILE_FILE, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') return { gen: 'first', rev: 0, by: '', seq: 0, raw: null, first: true };
    throw e;
  }
  const d = JSON.parse(text);
  if (!isObj(d) || typeof d.gen !== 'string' || !Number.isInteger(d.rev) || !(d.meta === null || isObj(d.meta))) throw new Error('기록 파일이 깨졌다');
  return { gen: d.gen, rev: d.rev, by: d.by || '', seq: d.seq || 0, raw: d.meta === null ? null : JSON.stringify(d.meta), first: false };
}

/** 임시 파일에 다 적은 뒤 이름을 바꿔 끼운다. 도중에 꺼져도 옛 파일이 온전하다 */
function writeProfile(s) {
  const tmp = `${PROFILE_FILE}.${process.pid}.tmp`;
  const fd = fs.openSync(tmp, 'w');
  try {
    fs.writeFileSync(fd, `{"v":1,"gen":${JSON.stringify(s.gen)},"rev":${s.rev},"by":${JSON.stringify(s.by)},"seq":${s.seq},"meta":${s.raw ?? 'null'}}`);
    fs.fsyncSync(fd);
  } finally { fs.closeSync(fd); }
  fs.renameSync(tmp, PROFILE_FILE);
}

/** 읽고 고쳐 쓰는 동안 다른 서버가 끼어들지 못하게 잠근다. 잠겨 있으면 던지고, 화면이 잠시 뒤 다시 보낸다 */
function withLock(fn) {
  const lock = `${PROFILE_FILE}.lock`;
  fs.mkdirSync(path.dirname(PROFILE_FILE), { recursive: true });
  try { if (Date.now() - fs.statSync(lock).mtimeMs > 5000) fs.unlinkSync(lock); } catch (e) { /* 잠금 없음 */ }
  fs.closeSync(fs.openSync(lock, 'wx'));
  try { return fn(); } finally { try { fs.unlinkSync(lock); } catch (e) { /* 5초 뒤 풀린다 */ } }
}

/** 요청 하나를 처리해 [상태, 답] 을 돌려준다 */
function applyProfile(b) {
  const by = typeof b.by === 'string' ? b.by.slice(0, 64) : '';
  if (b.op === 'reset') {
    return withLock(() => {
      const next = { gen: randomUUID(), rev: readProfile().rev + 1, by, seq: 0, raw: null };
      writeProfile(next);
      return [200, { gen: next.gen, rev: next.rev }];
    });
  }
  let meta = null;
  try { meta = JSON.parse(b.raw); } catch (e) { /* 아래에서 거른다 */ }
  if (b.op !== 'save' || !by || !isObj(meta) || !Number.isInteger(b.rev) || !Number.isInteger(b.seq)) return [400, { error: 'bad request' }];
  const raw = JSON.stringify(meta);
  return withLock(() => {
    const cur = readProfile();
    if (b.gen !== cur.gen) return [409, { gen: cur.gen, rev: cur.rev }]; // 초기화 전의 창이 보낸 옛 기록
    if (raw === cur.raw) return [200, { gen: cur.gen, rev: cur.rev }];
    const follows = b.rev === cur.rev || (by === cur.by && b.seq > cur.seq) || (!!b.prev && b.prev === cur.by);
    if (!follows) return [409, { gen: cur.gen, rev: cur.rev }]; // 그사이 다른 창이 적었다
    writeProfile({ gen: cur.gen, rev: cur.rev + 1, by, seq: b.seq, raw });
    return [200, { gen: cur.gen, rev: cur.rev + 1 }];
  });
}

function profileApi(req, res) {
  const send = (code, body) => {
    if (res.headersSent || res.destroyed) return;
    res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  const refuse = (code, error) => { res.setHeader('Connection', 'close'); send(code, { error }); req.resume(); };
  if (req.method !== 'POST') return refuse(405, 'method');
  if (req.headers.origin !== `http://${HOST}` || req.headers['x-hwatu-profile'] !== profile || !/^application\/json\b/.test(req.headers['content-type'] || '')) return refuse(403, 'forbidden');
  if (Number(req.headers['content-length']) > PROFILE_MAX) return refuse(413, 'too large');
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > PROFILE_MAX) { chunks.length = 0; refuse(413, 'too large'); } else chunks.push(c);
  });
  req.on('error', () => {});
  req.on('end', () => {
    if (size > PROFILE_MAX) return;
    let b = null;
    try { b = JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch (e) { /* 아래에서 거른다 */ }
    if (!isObj(b)) { send(400, { error: 'bad request' }); return; }
    try { send(...applyProfile(b)); } catch (e) { console.error('[기록 파일]', e.message); send(503, { error: 'busy' }); }
  });
}

/** src/profile.js 의 BOOT 줄에 지금 기록을 끼워 보낸다. 읽지 못하면 게임을 열지 않는다 (빈 기록으로 덮지 않게) */
function profileModule(req, res) {
  const head = { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store', 'Cross-Origin-Resource-Policy': 'same-origin' };
  try {
    const src = fs.readFileSync(path.join(__dirname, 'src', 'profile.js'), 'utf8'), mark = 'const BOOT = null;';
    if (!src.includes(mark)) throw new Error('src/profile.js 에 BOOT 줄이 없다');
    const body = Buffer.from(src.replace(mark, () => `const BOOT = ${JSON.stringify({ name: profile, ...readProfile() })};`));
    res.writeHead(200, { ...head, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    console.error(`[기록 파일] ${PROFILE_FILE}: ${e.message}`);
    res.writeHead(503, head);
    res.end();
  }
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.md': 'text/markdown; charset=utf-8',
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
  const fullPath = path.resolve(__dirname, rel);

  if (profile) {
    if (req.headers.host !== HOST) {
      // localhost 로 열면 저장이 갈리므로 한 주소로 모은다. 그 밖의 이름은 받지 않는다
      if (req.headers.host === `localhost:${port}` && (req.method === 'GET' || req.method === 'HEAD')) res.writeHead(307, { Location: `http://${HOST}/${(req.url || '/').replace(/^\/+/, '')}` });
      else res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end();
      return;
    }
    if (urlPath === '/__profile') { profileApi(req, res); return; }
    if (fullPath === path.join(__dirname, 'src', 'profile.js')) { profileModule(req, res); return; }
  }

  if (!fullPath.startsWith(__dirname)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.stat(fullPath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
    if (m && (m[1] || m[2])) {
      const start = m[1] ? parseInt(m[1], 10) : Math.max(0, stat.size - parseInt(m[2], 10));
      const end = m[1] && m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
      if (start > end || start >= stat.size) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); res.end(); return; }
      res.writeHead(206, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Content-Length': end - start + 1 });
      fs.createReadStream(fullPath, { start, end }).on('error', () => res.destroy()).pipe(res);
      return;
    }
    res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'Accept-Ranges': 'bytes', 'Content-Length': stat.size });
    fs.createReadStream(fullPath).on('error', () => res.destroy()).pipe(res);
  });
});

server.listen(port, '127.0.0.1', () => {
  console.log(`[01-B 할머니의 비밀 화투방] http://127.0.0.1:${port}/`);
  if (profile) console.log(`[기록 파일] ${PROFILE_FILE}`);
});
