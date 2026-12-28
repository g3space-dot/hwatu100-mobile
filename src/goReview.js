// 고를 고른 순간의 예고와 판이 끝났을 때의 납부 기록을 비교한다.
// 당시 장부의 숫자만 사용한다. 뒷패나 백귀가 나중에 낼 패는 읽지 않는다.
const integer = n => Number.isSafeInteger(n) && n>=0;
const valid = x => !!x && [x.sum,x.total,x.count,x.pi,x.light,x.both,x.rate,x.cover,x.debt].every(integer) &&
  x.rate>0 && x.count<=99 && x.pi+x.light+x.both<=x.count;

// 피박·광박은 겹치는 백귀를 별도 행으로 분리한다. 두 박을 합쳐 한 명을 두 번 세지 않는다.
function summarize(sum,total,rate,rows,cover,debt) {
  if(!Array.isArray(rows)||rows.length>99||![sum,total,rate,cover,debt].every(integer))return null;
  const result={sum,total,rate,count:rows.length,pi:0,light:0,both:0,cover,debt};
  const unit=total*rate;
  let ordinary=rows.length>0&&integer(unit)&&unit>0&&!debt,paid=0,added=0;
  for(const row of rows){
    if(!row)return null;
    const packed=Array.isArray(row);
    const bits=packed?row[3]:(row.pibak?1:0)|(row.gwangbak?2:0)|(row.goBak?4:0)|(row.axe?8:0);
    const cash=packed?row[1]:row.paid, top=packed?row[2]:(row.cover??0);
    if(!integer(cash)||!integer(top)||!integer(bits)||bits>15)return null;
    const mark=bits&3;
    if(mark===3)result.both++;
    else if(mark===2)result.light++;
    else if(mark===1)result.pi++;
    paid+=cash; added+=top;
    if(bits>3 || cash+top!==unit*(mark===3?4:mark?2:1))ordinary=false;
  }
  if(!valid(result)||!integer(paid+added)||paid+added-debt!==sum||added!==cover)return null;
  // 실제 한 자리씩 모두 검산되는 경우에만 기본액의 몇 배인지 설명한다.
  if(ordinary)result.units=rows.length+result.pi+result.light+3*result.both;
  return result;
}

export function snapshotGo(sc,st,rate) {
  return summarize(st.sum,sc.total,rate,st.pays,st.supplement??0,st.debt??0);
}

export function goComparison(book) {
  const a=book?.estimate;
  if(!book || book.type!=='stop'||!valid(a)||!integer(a.go)||!a.go||a.go!==book.go||!integer(a.stop))return null;
  const b=summarize(book.amount,book.score,book.rate,book.receipts,book.cover,book.debt);
  if(!b || b.count!==book.count)return null;
  return {go:a.go,stop:a.stop,expected:a,actual:b,profit:b.sum-a.stop,difference:b.sum-a.sum};
}

