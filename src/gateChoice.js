// 보유금, 마을 지원, 입장료와 분리한다. 엔진이 산출한 실제 스톱 수금과
// 같은 패를 유지한 고의 가정액만 사용한다. 보전금은 sum에 이미 들어 있다.
const cash = n => Number.isSafeInteger(n) && n >= 0;

export function gateChoice(gate, preview) {
  if (!gate || !preview) return null;
  const {total, target, left, mid} = gate;
  if (![total,target,left,preview.sum,preview.goSum].every(cash) ||
      !target || left !== Math.max(0,target-total)) return null;
  const option = amount => {
    const added = Math.min(left,amount);
    return {
      added,
      remaining:left-added,
      reaches:added===left,
      pans:left>0&&amount>0?Math.ceil(left/amount):0,
      base:Math.min(100,100*total/target),
      gain:100*added/target
    };
  };
  return {
    name:mid?'중간 보스':'염라',
    total, target, left, go:option(preview.goSum), stop:option(preview.sum)
  };
}

const won = n => n.toLocaleString('ko-KR')+'냥';
export function gateWords(path, projected) {
  const step = projected ? path.go : path.stop;
  if (step.reaches) return projected ? '목표 도달 예상' : '목표 달성';
  return (projected ? '약 ' : '')+won(step.remaining)+' 남음';
}
export function gatePace(path, projected) {
  if (!path) return '';
  const step = projected ? path.go : path.stop;
  if (step.reaches || !(step.pans >= 2)) return '';
  if (step.pans > 99) return projected ? '고·부적 강화 필요 (99판+)' : '부적 강화 필요 (99판+)';
  const unit = step.pans + '판';
  if (projected && path.stop.pans > step.pans) {
    const saved = Math.min(99, path.stop.pans) - step.pans;
    return saved > 0 ? '이 규모면 약 ' + unit + ' · ' + saved + '판 단축' : '이 규모면 약 ' + unit;
  }
  return '이 속도면 약 ' + unit;
}
