#!/usr/bin/env node
/**
 * 이름 검사: node --check 가 못 잡는 "없는 이름"을 찾는다. 1~2초.
 *   node tools/name-check.mjs [--root <폴더>] [폴더나 파일 ...]     기본은 src 전체와 index.html 안의 코드
 *   ① 가져오지도 선언하지도 않은 이름을 쓰는 곳  ② 가져왔는데 상대 파일이 내보내지 않는 이름(V.이름, await import() 로 꺼낸 이름도)  ③ 없는 파일을 가져오는 곳  ④ 문법 오류
 *   하나라도 있으면 종료 코드 1. 글(문자열) 속의 코드와 obj['이름'] 은 보지 못한다.
 * 새 패키지를 쓰지 않는다: 노드에 들어 있는 문법 분석기(acorn)를 빌린다.
 */
import fs from 'node:fs'; import path from 'node:path'; import { spawnSync } from 'node:child_process'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
if (!process.execArgv.includes('--expose-internals')) { process.exit(spawnSync(process.execPath, ['--expose-internals', '--no-warnings', fileURLToPath(import.meta.url), ...process.argv.slice(2)], { stdio: 'inherit', windowsHide: true }).status ?? 1); }
const acorn = createRequire(import.meta.url)('internal/deps/acorn/acorn/dist/acorn');
const args = process.argv.slice(2), ri = args.indexOf('--root'), ROOT = path.resolve(ri < 0 ? path.join(path.dirname(fileURLToPath(import.meta.url)), '..') : args.splice(ri, 2)[1]);
/** 브라우저가 주는 이름. 여기 없는 이름은 알린다 */
const NODE = /[\\/](tools|tests|_work)[\\/]|serve\.mjs$/;
const WEB = new Set([...Object.getOwnPropertyNames(globalThis).filter((k) => !/^(process|global|Buffer|require|module|exports|setImmediate|clearImmediate)$/.test(k)), ...'undefined arguments window CanvasRenderingContext2D document self location history screen navigator localStorage sessionStorage indexedDB innerWidth innerHeight devicePixelRatio requestAnimationFrame cancelAnimationFrame requestIdleCallback cancelIdleCallback getComputedStyle matchMedia getSelection scrollTo alert confirm prompt addEventListener removeEventListener dispatchEvent postMessage close onmessage importScripts caches CSS Node Element HTMLElement HTMLButtonElement HTMLInputElement HTMLDialogElement HTMLAudioElement HTMLImageElement HTMLCanvasElement SVGElement DocumentFragment NodeFilter Image Audio AudioContext webkitAudioContext OfflineAudioContext AudioBuffer GainNode AudioWorkletNode Animation KeyframeEffect DocumentTimeline MutationObserver ResizeObserver IntersectionObserver PerformanceObserver DOMParser DOMRect DOMPoint DOMMatrix Path2D OffscreenCanvas ImageData createImageBitmap FileReader File FileList XMLHttpRequest MouseEvent PointerEvent KeyboardEvent TouchEvent WheelEvent FocusEvent InputEvent UIEvent ClipboardItem FontFace Worker SharedWorker Notification visualViewport reportError isSecureContext origin CSSTransition CSSAnimation DOMMatrixReadOnly DOMRectReadOnly DOMException Selection Range Text Comment ShadowRoot SVGPathElement HTMLSelectElement HTMLTextAreaElement HTMLVideoElement MediaRecorder MediaStream AnalyserNode AudioParam AudioNode AnimationEvent TransitionEvent'.split(' ')]);
const mods = new Map();
function load(file) { if (mods.has(file)) return mods.get(file); const m = { file, exp: new Set(), star: [], ast: null, err: null }; mods.set(file, m); let src; try { src = fs.readFileSync(file, 'utf8'); } catch { m.err = '파일이 없다'; return m; } parse(m, src); return m; }
function parse(m, src) {
  try { m.ast = acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }); } catch (e) { m.err = '문법 오류 ' + e.message; return; }
  for (const n of m.ast.body) { if (n.type === 'ExportDefaultDeclaration') m.exp.add('default'); else if (n.type === 'ExportAllDeclaration') { if (n.exported) m.exp.add(n.exported.name ?? n.exported.value); else m.star.push(n.source.value); } else if (n.type === 'ExportNamedDeclaration') { for (const s of n.specifiers) m.exp.add(s.exported.name ?? s.exported.value); if (n.declaration) for (const x of n.declaration.declarations ? n.declaration.declarations.flatMap((d) => names(d.id)) : [n.declaration.id.name]) m.exp.add(x); } }
}
/** 받는 자리(구조 분해 포함)에서 새로 생기는 이름 */
function names(p) { if (!p) return []; switch (p.type) { case 'Identifier': return [p.name]; case 'ObjectPattern': return p.properties.flatMap((x) => names(x.type === 'RestElement' ? x.argument : x.value)); case 'ArrayPattern': return p.elements.flatMap(names); case 'AssignmentPattern': return names(p.left); case 'RestElement': return names(p.argument); default: return []; } }
const resolve = (from, s) => (s.startsWith('/') ? path.join(ROOT, s) : /^\.\.?\//.test(s) ? path.resolve(path.dirname(from), s) : null);
const cut = (s) => s.split(/[?#]/)[0];
function gives(file, name, seen = new Set()) { if (seen.has(file)) return false; seen.add(file); const m = load(file); if (m.err) return true; /* 그 파일의 탈은 따로 알린다 */ return m.exp.has(name) || (name !== 'default' && m.star.some((s) => { const f = resolve(file, cut(s)); return !f || gives(f, name, seen); })); }
const bad = []; const rel = (f) => path.relative(ROOT, f).replace(/\\/g, '/');
function lint(m) {
  if (m.err) { bad.push({ at: rel(m.file), why: m.err }); return; }
  const say = (n, why) => bad.push({ at: `${rel(m.file)}:${n.loc.start.line + (m.shift || 0)}:${n.loc.start.column + 1}`, why }), spaces = new Map(), uses = [], guarded = new Set();
  const target = (n, s) => { const f = resolve(m.file, cut(s)); if (!f) return null; if (!fs.existsSync(f)) { say(n, `가져오는 파일이 없다: ${s}`); return null; } return /\.m?js$/.test(f) ? f : null; };
  const want = (n, f, s, name) => { if (f && !gives(f, name)) say(n, `${s} 는 '${name}' 을(를) 내보내지 않는다`); };
  const scope = (up) => ({ up, has: new Set() }), top = scope(null);
  /** 이 블록에서 let·const·class·function 으로 생기는 이름을 먼저 적는다 */
  const hoist = (body, sc) => { for (let n of body) { if (/^Export(Named|Default)Declaration$/.test(n.type) && n.declaration) n = n.declaration; if (n.type === 'VariableDeclaration' && n.kind !== 'var') for (const d of n.declarations) names(d.id).forEach((x) => sc.has.add(x)); else if (/^(Function|Class)Declaration$/.test(n.type) && n.id) sc.has.add(n.id.name); else if (n.type === 'ImportDeclaration') for (const s of n.specifiers) sc.has.add(s.local.name); } };
  const vars = (n, sc) => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { n.forEach((x) => vars(x, sc)); return; } if (/^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type || '')) return; if (n.type === 'VariableDeclaration' && n.kind === 'var') for (const d of n.declarations) names(d.id).forEach((x) => sc.has.add(x)); for (const k in n) if (k !== 'loc' && n[k] && typeof n[k] === 'object') vars(n[k], sc); };
  const pat = (p, sc) => { if (!p) return; switch (p.type) { case 'Identifier': uses.push([p, sc]); break; case 'ObjectPattern': for (const x of p.properties) { if (x.type === 'RestElement') pat(x.argument, sc); else { if (x.computed) go(x.key, sc); pat(x.value, sc); } } break; case 'ArrayPattern': p.elements.forEach((x) => pat(x, sc)); break; case 'AssignmentPattern': pat(p.left, sc); go(p.right, sc); break; case 'RestElement': pat(p.argument, sc); break; default: go(p, sc); } };
  const fun = (n, sc) => { const s = scope(sc); if (n.type === 'FunctionExpression' && n.id) s.has.add(n.id.name); n.params.forEach((p) => names(p).forEach((x) => s.has.add(x))); if (n.body.type === 'BlockStatement') vars(n.body.body, s); n.params.forEach((p) => pat(p, s)); if (n.body.type === 'BlockStatement') { hoist(n.body.body, s); go(n.body.body, s); } else go(n.body, s); };
  const dyn = (n) => { const a = n?.type === 'AwaitExpression' ? n.argument : n; return a?.type === 'ImportExpression' && typeof a.source.value === 'string' ? a : null; };
  /** import('...') 가 가리키는 파일. 없는 파일은 ImportExpression 에서 따로 알린다 */
  const dynFile = (i) => { const f = resolve(m.file, cut(i.source.value)); return f && fs.existsSync(f) && /\.m?js$/.test(f) ? f : null; };
  const take = (p, i) => { const f = dynFile(i); if (f && p.type === 'ObjectPattern') for (const x of p.properties) if (x.type === 'Property' && !x.computed) want(x, f, i.source.value, x.key.name ?? x.key.value); };
  const go = (n, sc) => {
    if (!n) return; if (Array.isArray(n)) { n.forEach((x) => go(x, sc)); return; }
    switch (n.type) {
      case 'Identifier': uses.push([n, sc]); return;
      case 'ImportDeclaration': { const s = n.source.value, f = target(n, s); for (const x of n.specifiers) { if (x.type === 'ImportNamespaceSpecifier') { if (f) spaces.set(x.local.name, [f, s]); } else want(x, f, s, x.type === 'ImportDefaultSpecifier' ? 'default' : x.imported.name ?? x.imported.value); } return; }
      case 'ExportNamedDeclaration': if (n.source) { const f = target(n, n.source.value); for (const x of n.specifiers) want(x, f, n.source.value, x.local.name ?? x.local.value); } else { go(n.declaration, sc); for (const x of n.specifiers) uses.push([x.local, sc]); } return;
      case 'ExportAllDeclaration': target(n, n.source.value); return;
      case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': fun(n, sc); return;
      case 'ClassDeclaration': case 'ClassExpression': { const s = scope(sc); if (n.id) s.has.add(n.id.name); go(n.superClass, s); for (const x of n.body.body) { if (x.type === 'StaticBlock') { const b = scope(s); vars(x.body, b); hoist(x.body, b); go(x.body, b); } else { if (x.computed) go(x.key, s); go(x.value, s); } } return; }
      case 'BlockStatement': { const s = scope(sc); hoist(n.body, s); go(n.body, s); return; }
      case 'SwitchStatement': { go(n.discriminant, sc); const s = scope(sc); hoist(n.cases.flatMap((c) => c.consequent), s); for (const c of n.cases) { go(c.test, s); go(c.consequent, s); } return; }
      case 'ForStatement': case 'ForInStatement': case 'ForOfStatement': { const s = scope(sc), h = n.init || n.left; if (h?.type === 'VariableDeclaration') { hoist([h], s); go(h, s); } else if (n.left) pat(n.left, s); else go(h, s); for (const k of ['test', 'update', 'right', 'body']) go(n[k], s); return; }
      case 'CatchClause': { const s = scope(sc); names(n.param).forEach((x) => s.has.add(x)); pat(n.param, s); go(n.body, s); return; }
      case 'VariableDeclaration': for (const d of n.declarations) { pat(d.id, sc); go(d.init, sc); const i = dyn(d.init); if (i && d.init.type === 'AwaitExpression') take(d.id, i); } return;
      case 'AssignmentExpression': pat(n.left, sc); go(n.right, sc); return;
      case 'ImportExpression': if (typeof n.source.value === 'string') target(n, n.source.value); else go(n.source, sc); return;
      case 'CallExpression': { const c = n.callee, i = c.type === 'MemberExpression' && c.property.name === 'then' && dyn(c.object), p = n.arguments[0]?.params?.[0], b = n.arguments[0]?.body?.callee; if (i && p) { take(p, i); const f = dynFile(i); if (f && p.type === 'Identifier' && b?.type === 'MemberExpression' && b.object.name === p.name && !b.computed) want(b, f, i.source.value, b.property.name); } if (n.optional && c.type === 'MemberExpression') c.maybe = true; /* V.이름?.() 는 없어도 되는 것 */ go(c, sc); go(n.arguments, sc); return; }
      case 'MemberExpression': { const o = n.object, i = o.type === 'AwaitExpression' && dyn(o); if (i && !n.computed && !n.maybe) { const f = dynFile(i); if (f) want(n, f, i.source.value, n.property.name); } go(o, sc); if (n.computed) go(n.property, sc); else if (o.type === 'Identifier' && spaces.has(o.name) && !n.maybe) { let s = sc; while (s && !s.has.has(o.name)) s = s.up; if (s === top) { const [f, q] = spaces.get(o.name); want(n, f, q, n.property.name); } } return; }
      case 'UnaryExpression': if (n.operator === 'typeof' && n.argument.type === 'Identifier') { guarded.add(n.argument.name); return; } go(n.argument, sc); return;
      case 'Property': if (n.computed) go(n.key, sc); go(n.value, sc); return;
      case 'LabeledStatement': go(n.body, sc); return; case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': return;
      default: for (const k in n) { const v = n[k]; if (k === 'loc' || !v || typeof v !== 'object') continue; if (Array.isArray(v)) v.forEach((x) => x?.type && go(x, sc)); else if (v.type) go(v, sc); }
    }
  };
  vars(m.ast.body, top); hoist(m.ast.body, top); go(m.ast.body, top); const env = NODE.test(m.file) ? new Set([...WEB, 'process', 'global', 'Buffer', 'setImmediate', 'clearImmediate', '__HWATU__', '__Q', '__CG']) : WEB;
  const told = new Set(); for (const [n, sc] of uses) { let s = sc; while (s && !s.has.has(n.name)) s = s.up; if (s || env.has(n.name) || guarded.has(n.name) || told.has(n.name)) continue; told.add(n.name); const more = uses.filter(([x]) => x.name === n.name).length; say(n, `'${n.name}' 을(를) 가져오지도 선언하지도 않았다${more > 1 ? ` (이 이름은 이 파일에 ${more}곳)` : ''}`); }
}
const walk = (p) => (fs.statSync(p).isDirectory() ? fs.readdirSync(p).flatMap((n) => walk(path.join(p, n))) : /\.m?js$/.test(p) ? [p] : []);
const files = (args.length ? args.map((a) => path.resolve(ROOT, a)) : [path.join(ROOT, 'src')]).flatMap(walk); for (const f of files) lint(load(f));
let inline = 0; const html = path.join(ROOT, 'index.html'); if (!args.length && fs.existsSync(html)) { const t = fs.readFileSync(html, 'utf8'); for (const x of t.matchAll(/<script(?![^>]*\ssrc=)([^>]*)>([\s\S]*?)<\/script>/g)) { if (/type="(?!module|text\/javascript)/.test(x[1])) continue; const m = { file: html, exp: new Set(), star: [], err: null, shift: t.slice(0, x.index + x[0].indexOf('>') + 1).split('\n').length - 1 }; parse(m, x[2]); inline++; lint(m); } }
for (const b of bad) console.log(`✕ ${b.at}  ${b.why}`); console.log(`파일 ${files.length}개${inline ? ` + index.html 의 코드 ${inline}토막` : ''} · 없는 이름 ${bad.length}건`); process.exitCode = files.length && !bad.length ? 0 : 1;
