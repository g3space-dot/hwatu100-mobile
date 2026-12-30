// 고를 부르기 전 보였던 스톱 금액과 미구매 입장 결과다. 이후 판돈이나 지갑으로 거꾸로 계산하지 않는다.
export function recordStop(game, offer) {
  const pan = game.pan;
  pan.stopSum = offer?.sum ?? null;
  delete pan.stopEntry;
  if (!offer || game.isFinal || offer.finalGoal?.won || game._quick || game._imagined) return;
  const b = game.stopBudget(offer);
  pan.stopEntry = {
    go: pan.go + 1, sum: offer.sum, round: b.round, rent: b.rent,
    after: b.after, short: b.after === null ? Math.max(0, -b.left) : 0,
    lottery: !!b.lottery, help: b.help || 0, revived: b.revived === 'rent',
    boss: !!game.hunt && b.round === 4,
    panNo: game.hunt ? (game.handNo + 1) : null
  };
}

const cash = n => Number.isSafeInteger(n) && n >= 0;
export function matchesEntry(b, go, sum) {
  return !!b && b.go === go && b.sum === sum && cash(sum) && cash(go) && go > 0 &&
    cash(b.round) && b.round > 0 && cash(b.rent) && (cash(b.after) || b.after === null && cash(b.short) && b.short > 0);
}
export function missedStop(pan) {
  const r = pan?.result;
  if (!(r?.type === 'ghostStop' || r?.type === 'nagari' && r.why === 'gobak')) return null;
  const {stopEntry: b, stopSum: sum, go} = pan;
  if (!cash(sum) || !cash(go) || !go) return null;
  return { go, sum, entry: matchesEntry(b, go, sum) ? b : null };
}
export function actualPaid(r) {
  if (r?.type !== 'ghostStop' || r.charge || !cash(r.pay)) return 0;
  return cash(r.had) ? Math.min(r.had, r.pay) : r.pay;
}
const money = n => n.toLocaleString('ko-KR') + '냥';
export function entryLines(b) {
  const place = b.boss ? '중간 보스' : b.round === 6 ? '결승' : (b.panNo && b.panNo !== b.round) ? `${b.panNo}번째 판 (${b.round}단계)` : b.round + '라운드';
  const effect = b.after === null ? money(b.short) + ' 부족' :
    (b.revived ? '실타래 부활 후 ' : b.help ? '할머니 지원 후 ' : '입장 후 ') + money(b.after);
  return [place + ' 자릿세 ' + money(b.rent),effect];
}
export const entrySummary = b => entryLines(b).join(' · ');
export function stopReminder(quote) {
  if (!quote.entry) return quote.go+'고 전에 멈췄다면 '+money(quote.sum)+'을 받을 수 있었어.';
  const b = quote.entry;
  return '스톱 후 바로 출발'+(b.lottery?' (귀신 복권 제외)':'')+' · '+entrySummary(b);
}

