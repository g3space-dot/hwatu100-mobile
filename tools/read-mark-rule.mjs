import fs from 'node:fs';
import path from 'node:path';
import { markRule } from './rules.mjs';

/** 이 판의 실제 경고 기준을 읽는다. 옛 판은 view.js 한 곳에 모두 들어 있다. */
export function readMarkRule(root) {
  const read = (name) => fs.readFileSync(path.join(root, 'src/battle', name), 'utf8');
  const view = read('view.js');
  const shared = /import\s*\{[^}]*\bDG_FAINT\b[^}]*\}\s*from\s*['"]\.\/odds\.js['"]/.test(view);
  const rule = markRule(shared ? view + '\n' + read('odds.js') : view);
  if (!rule || (view.includes('DG_FEW') && rule.few == null)) {
    throw Error('백귀 경고 기준을 읽지 못했다. view.js와 odds.js를 확인한다.');
  }
  return rule;
}
