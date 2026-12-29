// Lyria(구독 포함) OST 일괄 생성 — node tools/gen-ost.mjs <outDir>
// 이미 있는 트랙은 건너뛰고, 실패하면 2회까지 재시도한다.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = process.argv[2] || 'Z:/_DEV/_GAMES/200_PROD_01B_ShamanHwatuDarkRitual2D/_work/audio';
fs.mkdirSync(outDir, { recursive: true });
const BASE = 'Instrumental game soundtrack, no vocals, traditional Korean instruments fused with dark occult analog synth. ';
const TRACKS = [
  ['bgm_battle', BASE + 'Haegeum fiddle lead melody, gayageum plucks, driving janggu and buk drums, deep jing gong hits, eerie low synth bass and pads. Tense, hypnotic, addictive card-battle groove, 110 BPM, minor key.'],
  ['bgm_title', BASE + 'Slow mysterious intro theme for a haunted grandmother card parlor at midnight. Lonely haegeum melody, sparse gayageum, distant jing gong, breathing dark synth drone, candlelit and ominous but inviting, 70 BPM, minor key.'],
  ['bgm_tension', BASE + 'Frantic high-stakes climax. Fast samulnori percussion (kkwaenggwari, janggu, buk, jing) accelerating, shrieking haegeum, pulsing aggressive synth arpeggio and heavy sub bass, panic and greed, 150 BPM.'],
  ['bgm_shop', BASE + 'Laid-back sly shop theme in a shaman shrine. Playful gayageum riff, soft janggu shuffle, daegeum flute, warm vintage synth keys, mischievous and cozy, 90 BPM.'],
  ['bgm_victory', BASE + 'Triumphant festive victory theme. Bright taepyeongso horn fanfare, roaring samulnori drums and big jing gong, soaring haegeum, golden synth brass, celebratory jackpot energy, 128 BPM, major key.'],
  ['bgm_boss', BASE + 'Boss battle in a midnight shaman gut ritual. Huge jing gong strikes and thunderous buk and daebuk drums relentlessly driving, frenzied kkwaenggwari, guttural distorted synth bass, menacing low taepyeongso and haegeum stabs, no long breakdown, constant pounding intensity from the first bar to the last, 130 BPM, minor key.'],
  ['bgm_defeat', BASE + 'Defeat and ruin theme. Solo haegeum lament, sorrowful and slow with long bent notes, over a very low dark synth drone and faint distant jing gong, empty gambling room after the candles went out, sparse, no drums, steady quiet level without a big climax, 60 BPM, minor key.'],
  ['perc_kit', 'Solo Korean traditional percussion demonstration, completely dry, no melody, no synth: single jing gong strikes ringing out, then janggu drum hits, then buk barrel drum hits, then kkwaenggwari small gong hits, each separated by silence, slow tempo.'],
];
for (const [name, prompt] of TRACKS) {
  const out = path.join(outDir, name + '.mp3');
  if (fs.existsSync(out) && fs.statSync(out).size > 100000) { console.log('[SKIP]', name); continue; }
  let ok = false;
  for (let i = 0; i < 3 && !ok; i++) {
    const r = spawnSync('node', ['C:/KAMZA/tools/lyria-cdp.mjs', 'music', '--slot', '1', '--vocals', 'instrumental', '--timeout', '480', '--prompt', prompt, '--out', out], { encoding: 'utf8', timeout: 620000 });
    ok = fs.existsSync(out) && fs.statSync(out).size > 100000;
    const m = /"mode":\s*"([^"]+)"/.exec(r.stdout || '');
    console.log(ok ? '[OK]' : '[RETRY]', name, i + 1, m ? m[1] : (r.stdout || '').replace(/[\w.+-]+@[\w.-]+/g, '[email]').slice(-200).replace(/\s+/g, ' '));
  }
  if (!ok) console.log('[FAIL]', name);
}
