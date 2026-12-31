// 위험한 백귀 셈을 화면과 따로 돌린다. 손이 멈칫하지 않게 하려고 판을 글로 받아 같은 엔진으로 셈해 돌려준다
import { Game, CFG } from '../engine.js?v=r326';
// pick: 손패 하나를 냈을 때 위험이 어떻게 바뀌나(dangersIf). run: 고 물음 창이 쓸 셈(엔진의 _riskNow)을 통째로. 아니면 dangers()
onmessage = ({ data: { key, json, run, pick, cfg } }) => {
  try {
    if (cfg) Object.assign(CFG, cfg);
    const g = Game.load(json);
    if (!g || !g.pan) { postMessage({ key, pick, run: !!run, bad: 'null-pan' }); return; }
    postMessage(pick ? { key, pick, l: g.dangersIf(pick.uid, pick.take) } : run ? { key, run: g._riskNow() } : { key, l: g.dangers() });
  } catch (e) {
    postMessage({ key, pick, run: !!run, bad: String(e) });
  }
};
