#!/usr/bin/env node
/**
 * 독립 AI 심사 — 이 PC의 안티그래비티 명령줄(agy.exe)로 제미나이에게 실기 캡처를 보인다. 브라우저·웹 로그인·유료 API 를 쓰지 않는다.
 * 사용: node tools/indep-qa.mjs --round r4 --tag <캡처 이름> [--model gemini-helium-xhigh]
 *         --dry                무엇을 보낼지만 본다 (사용량 0, 파일도 만들지 않는다)
 *         --only storm,final   고른 심사만
 * --tag 를 빼면 아홉 장이 다 있는 것 가운데 가장 최근 캡처를 쓴다.
 * - 캡처와 시안만 새 폴더에 복사해 그 안에서 부른다. 부를 때마다 새 대화라 늘 처음 보는 심사자다. 앞 심사의 답도 보여 주지 않는다.
 * - 화면별 심사를 셋씩 동시에 돌리고, 끝나면 아홉 장을 묶어 살 것인지 묻는다(질문 _work/r4/indep/q4.txt).
 * - 결과: qa/reports/<라운드>_indep_<모델>.md (이미 있으면 _2, _3). 하나라도 답이나 점수를 못 받으면 종료 코드 1.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const stop = (m) => { console.error(m); process.exit(2); };
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), QA = path.join(ROOT, 'qa'), REFS = path.join(ROOT, 'refs');
const AGY = 'C:/KAMZA/bin/agy.exe', WORK = 'Z:/_DEV/_GAMES/_TEMP/200_01B/indep', LIMIT = 240, LANES = 3;

const SHOTS = {
  title: ['01_title', '첫 화면(타이틀)'], normal: ['11_normal', '평소 판: 가운데가 바닥에 깔린 패, 아래가 내 손패, 둘레의 작은 얼굴이 귀신들, 위쪽 가운데가 내가 가진 부적'],
  storm: ['02_storm', '강탈 폭풍: 한 수로 모든 귀신에게서 피(점수가 되는 패)를 빼앗는 순간'], lotto: ['03_lotto', '로또 1등: 가진 광 패를 팔아 세 칸을 돌리는 복권이 맞은 순간'],
  gostop: ['04_gostop', '고·스톱을 고르는 순간: 멈추면 수십 마리가 한꺼번에 파산한다'], shop: ['05_shop', '굿당(상점): 판 사이에 부적과 특수한 패를 산다'],
  settle: ['12_settle9_2', '정산: 부적 아홉 장이 차례로 발동하며 점수를 세는 순간'], victory: ['06_victory', '이겼을 때 결과 화면'], defeat: ['07_defeat', '졌을 때 결과 화면'],
};
// 화면별 심사: 한 번에 두세 장. ref 는 그 화면이 닮아야 할 시안
const JOBS = [
  { id: 'title', ko: '타이틀', shots: ['title'], ref: '01B_R8_1_TitleLobby.png' },
  { id: 'storm', ko: '평소 판과 강탈 폭풍', shots: ['normal', 'storm'], ref: '01B_R7_1_100FFA_PiStorm.png' },
  { id: 'lotto', ko: '로또', shots: ['lotto'], ref: '01B_R8_3_GwangPaliLottery.png' },
  { id: 'gostop', ko: '고·스톱', shots: ['gostop'], ref: '01B_R8_4_GoOrStopCollect.png' },
  { id: 'shop', ko: '굿당', shots: ['shop'], ref: '01B_R8_5_ShamanShop.png' },
  { id: 'settle', ko: '정산과 패배', shots: ['settle', 'defeat'] },
  { id: 'victory', ko: '승리', shots: ['victory'], ref: '01B_R8_6_VictoryResult.png' },
  { id: 'final', ko: '전체: 살 것인가', shots: Object.keys(SHOTS) },
];

const all = fs.readdirSync(QA);
const latest = () => all.filter((f) => f.endsWith('_11_normal.png')).map((f) => f.slice(0, -'_11_normal.png'.length)).filter((t) => Object.values(SHOTS).every(([s]) => all.includes(`${t}_${s}.png`)))
  .map((t) => [Math.min(...Object.values(SHOTS).map(([s]) => fs.statSync(path.join(QA, `${t}_${s}.png`)).mtimeMs)), t]).sort((a, b) => b[0] - a[0])[0]?.[1];
const round = arg('--round', 'r4'), tag = arg('--tag') || latest(), model = arg('--model', 'gemini-helium-xhigh'), only = arg('--only')?.split(',');
for (const v of [round, model]) if (!/^[\w.-]+$/.test(v || '')) stop('이름에는 글자, 숫자, - _ . 만 쓴다: ' + v);
if (!tag) stop('아홉 장이 다 있는 캡처가 없다. 먼저 node tools/qa-shot.mjs scenes --tag <이름>');
const bad = only?.filter((x) => !JOBS.some((j) => j.id === x)); if (bad?.length) stop(`모르는 심사: ${bad.join(', ')} (${JOBS.map((j) => j.id).join(' ')})`);
const jobs = JOBS.filter((j) => !only || only.includes(j.id));
const shotOf = (k) => path.join(QA, `${tag}_${SHOTS[k][0]}.png`);
const files = new Map(); for (const j of jobs) { for (const k of j.shots) files.set(`game_${k}.png`, shotOf(k)); if (j.ref) files.set(`target_${j.id}.png`, path.join(REFS, j.ref)); }
const gone = [...files.values()].filter((f) => !fs.existsSync(f)); if (gone.length) stop('없는 그림:\n  ' + gone.join('\n  '));
if (!fs.existsSync(AGY)) stop('명령줄이 없다: ' + AGY);

// ── 질문 ──
const TAIL = `

[형식] 답의 맨 끝에 아래 모양을 그대로 지켜 쓰세요. 앞뒤에 다른 글을 붙이지 마세요.
### 반드시 고칠 것
1. (화면 이름, 위치) 무엇이 문제이고 어떻게 고칠지. 중요한 것부터, 많아야 다섯 개. 없으면 "없음"
### 총점
총점: N/10 (N은 0~10, 소수 한 자리까지) — 한 줄 근거`;
const OPEN = (names) => `Open these image files in the current folder with your file viewing tool: ${names.join(', ')}. Do NOT run any shell command. Do NOT open any other file and do NOT create or edit files. 열지 못한 그림이 있으면 추측하지 말고 "열지 못함: 파일 이름"이라고만 답하세요.\n\n`;
const listOf = (j) => j.shots.map((k) => `- game_${k}.png — ${SHOTS[k][1]}`).join('\n');
function ask(j) {
  const names = [...j.shots.map((k) => `game_${k}.png`), ...(j.ref ? [`target_${j.id}.png`] : [])];
  if (j.id === 'final') return OPEN(names) + fs.readFileSync(path.join(ROOT, '_work/r4/indep/q4.txt'), 'utf8').replace('{{FILES}}', () => listOf(j)).trim() + TAIL;
  return OPEN(names) + `당신은 이 게임을 오늘 처음 보는 까다로운 게임 화면 심사자입니다. 만든 사람과 관계가 없으니 듣기 좋은 말은 필요 없습니다. 무당 할머니의 화투방에서 귀신 99마리와 고스톱을 치는 PC 덱빌딩 로그라이크입니다. 도트 그림이고 화면은 1280×720 입니다.

[그림]
${listOf(j)}${j.ref ? `\n- target_${j.id}.png — 만드는 사람이 목표로 삼은 시안. 실제 게임 화면이 아니다. 심사할 것은 game_ 그림이다` : ''}

[답할 것] 실제로 보이는 것만 근거로, 한국어로, 번호를 지켜 답하세요. 문제마다 어디인지(왼쪽 위, 가운데 등)와 거기 적힌 글자를 함께 쓰세요. 없으면 "없음".
1. 처음 1초에 눈이 가는 곳과, 그것이 이 화면에서 가장 중요한 것인지.
2. 읽기 어렵거나, 잘렸거나, 겹쳤거나, 너무 작은 글자와 숫자 전부.
3. 싸구려로 보이거나 그림체가 서로 안 맞는 부분 전부.
4. ${j.ref ? '시안과 견주어 못한 점과 나은 점. 배치, 빛, 색, 밀도, 그림의 질로 나누어.' : '이 순간에 어울리는 감정(짜릿함이나 분함)이 화면에서 느껴지는지와 그 까닭.'}
5. 스팀에서 파는 비슷한 게임(발라트로 등)의 같은 화면과 나란히 놓으면 어디가 밀리는지.` + TAIL;
}

if (process.argv.includes('--dry')) {
  console.log(`라운드 ${round} · 캡처 ${tag} · 모델 ${model} · 심사 ${jobs.length}번 (셋씩 동시에, 전체 심사는 마지막)`);
  for (const j of jobs) console.log(`  ${j.id.padEnd(8)} ${j.ko} · 그림 ${j.shots.length + (j.ref ? 1 : 0)}장 · 질문 ${ask(j).length}자`);
  for (const [n, f] of files) console.log(`  ${n.padEnd(20)} ← ${path.relative(ROOT, f)} · ${fs.statSync(f).mtime.toLocaleString('ko-KR')}`);
  process.exit(0);
}

// ── 새 폴더에 그림만 ──
fs.mkdirSync(WORK, { recursive: true }); let dir; for (let n = 1; !dir; n++) { try { fs.mkdirSync(path.join(WORK, `${round}_${n}`)); dir = path.join(WORK, `${round}_${n}`); } catch (e) { if (e.code !== 'EEXIST') throw e; } }
for (const [n, f] of files) fs.copyFileSync(f, path.join(dir, n));

// ── 부르기 ──
const kids = new Set(); const killAll = () => { for (const k of kids) k.kill(); }; process.on('exit', killAll); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(130));
const call = (prompt) => new Promise((res) => {
  const k = spawn(AGY, ['--model', model, '--output-format', 'json', '--print-timeout', `${LIMIT}s`, '--print', prompt], { cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }); kids.add(k);
  let out = '', err = ''; k.stdout.setEncoding('utf8').on('data', (d) => (out += d)); k.stderr.setEncoding('utf8').on('data', (d) => (err += d));
  const t = setTimeout(() => k.kill(), (LIMIT + 20) * 1000); const end = (code, e) => { clearTimeout(t); kids.delete(k); let r = null; try { r = JSON.parse(out); } catch { /* 아래에서 다룬다 */ } const text = typeof r?.response === 'string' ? r.response.trim() : ''; res({ text, why: text ? '' : (e || r?.error?.message || r?.error || err.trim() || out.trim() || `종료 코드 ${code}, 빈 답`).toString().split(/\r?\n/)[0].slice(0, 200) }); };
  k.on('error', (e) => end(-1, e.message)); k.on('close', (c) => end(c));
});
const scoreOf = (t) => { const m = [...t.matchAll(/총점\**\s*[::]\s*\**\s*(\d+(?:\.\d+)?)\s*\**\s*\/\s*10(?!\d)/g)].at(-1); return m && +m[1] <= 10 ? +m[1] : null; };
const T0 = Date.now(), done = new Map();
async function judge(j) {
  const t = Date.now(); let r, n = 0; do { n++; r = await call(ask(j)); } while (!r.text && n < 2); // 빈 답이면 한 번만 다시
  const o = { ...r, tries: n, sec: Math.round((Date.now() - t) / 1000), score: scoreOf(r.text), ok: false }; if (r.text && /열지 못함\s*:/.test(r.text)) o.why = '그림을 열지 못했다'; else if (r.text && o.score == null) o.why = '총점을 적지 않았다'; o.ok = !o.why;
  done.set(j.id, o); console.log(`${o.ok ? '✓' : '✕'} ${j.ko} · ${o.sec}초${o.score != null ? ` · ${o.score}/10` : ''}${o.why ? ' · ' + o.why : ''}`);
}
const queue = jobs.filter((j) => j.id !== 'final'); await Promise.all(Array.from({ length: LANES }, async () => { while (queue.length) await judge(queue.shift()); }));
const last = jobs.find((j) => j.id === 'final'); if (last) await judge(last);

// ── 결과 ──
const fixes = (t) => (/###\s*반드시 고칠 것\s*\n([\s\S]*?)(?=\n###|$)/.exec(t) || [])[1]?.trim() || '(적지 않았다)'; const total = Math.round((Date.now() - T0) / 1000);
const md = [`# 독립 심사 ${round} — ${model}`, '', `- 심사자: ${model} (안티그래비티 명령줄, 심사마다 새 대화)`, `- 캡처: \`qa/${tag}_*.png\``, `- 끝난 때: ${new Date().toLocaleString('ko-KR')} · 걸린 시간: ${total}초`, `- 보낸 그림: \`${dir.replace(/\\/g, '/')}\``, '', '| 심사 | 총점 | 걸린 시간 | 상태 |', '|---|---|---|---|',
  ...jobs.map((j) => { const o = done.get(j.id); return `| ${j.ko} | ${o.score ?? '—'} | ${o.sec}초${o.tries > 1 ? ' (두 번 부름)' : ''} | ${o.ok ? '받음' : '실패: ' + o.why.replace(/[|\r\n]+/g, ' ')} |`; }), '', '## 반드시 고칠 것 모음', '', ...jobs.filter((j) => done.get(j.id).text).flatMap((j) => [`**${j.ko}**`, '', fixes(done.get(j.id).text), '']), '## 답 전문', '', ...jobs.flatMap((j) => [`### ▶ ${j.ko}`, '', done.get(j.id).text.replace(/^(#{1,4}) /gm, '#### ') || `(답 없음: ${done.get(j.id).why})`, ''])].join('\n');
const REP = path.join(QA, 'reports'); fs.mkdirSync(REP, { recursive: true }); let out; for (let n = 1; !out; n++) { const f = path.join(REP, `${round}_indep_${model}${n > 1 ? '_' + n : ''}.md`); try { fs.writeFileSync(f, md, { encoding: 'utf8', flag: 'wx' }); out = f; } catch (e) { if (e.code !== 'EEXIST') throw e; } }
const lost = jobs.filter((j) => !done.get(j.id).ok).length; console.log(`${lost ? `실패 ${lost}번 · ` : ''}${total}초 · ${path.relative(ROOT, out)}`); process.exit(lost ? 1 : 0);
