// 장면과 전투가 같은 문양을 사용한다. 전투 난수와 분리된 궤적, 1280×720 판 좌표.
const tau = Math.PI * 2, { sin, cos, pow, min, max, abs } = Math;
export const unit = v => min(1, max(0, v));
export const ease = v => 1 - pow(1 - unit(v), 3);
export const seed = n => { const a = sin((n + 2.1) * 73.26) * 17679; return a - Math.floor(a); };
const gold = '#ffb53c', white = '#fff3cd';
const styles = {
  hideFloor: ['#a456ff', 'eclipse', 7], swapHand: ['#ff872c','hammer',4],
  flipFloor: ['#3adfff','tails',9], burnPi: ['#489dff','scythe',3],
  mustGo: ['#ff3725','judge',8], sleepTalisman: ['#c7e5fb','claw',3],
  taxSteal: [gold,'cash',6], drown: ['#19deb7','pool',5],
  faceless: ['#e0ddff','eclipse',1], halfMult: ['#f5835f','crush',4],
  iron: ['#ffa540','bars',2], ferry: ['#4bffef','pool',2],
  anvil: ['#87bfff','blades',7], furnace: ['#ff5827','flame',12], abyss: ['#c683ff','gates',3]
};
export function signature(rule) { return styles[rule] || [gold,'judge',8]; }
const glowCache = new Map();
function glowSprite(hue) {
  if (typeof document === 'undefined') return null;
  let cv = glowCache.get(hue);
  if (cv) return cv;
  if (glowCache.size > 48) glowCache.clear();
  cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  if (!g) return null;
  const f = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  f.addColorStop(0, white); f.addColorStop(.12, hue); f.addColorStop(.4, hue + '68'); f.addColorStop(1, hue + '00');
  g.fillStyle = f; g.fillRect(0, 0, 128, 128);
  glowCache.set(hue, cv);
  return cv;
}
export function glow(c,x,y,r,hue,a,fy=1) {
  if (!(a > .001) || !(r > 0)) return;
  c.save(); c.translate(x,y); c.scale(1,fy); c.globalAlpha *= unit(a);
  const sp = glowSprite(hue);
  if (sp) c.drawImage(sp, -r, -r, 2*r, 2*r);
  else {
    const f = c.createRadialGradient(0,0,0,0,0,r);
    f.addColorStop(0,white); f.addColorStop(.12,hue); f.addColorStop(.4,hue+'68'); f.addColorStop(1,hue+'00');
    c.fillStyle = f; c.fillRect(-r,-r,2*r,2*r);
  }
  c.restore();
}
function ring(c,r,w,color,start=0,end=tau) {
  if (!(r > 0)) return;
  c.beginPath(); c.arc(0,0,r,start,end); c.lineWidth=w; c.strokeStyle=color; c.stroke();
}
// 열두 달 눈금과 괘, 부채살. 열린 문에서는 역회전한다.
export function wheel(c,x,y,r,hue,turn,a,months=12) {
  if(!(r>=2) || !(a>0)) return;
  c.save(); c.translate(x,y); c.rotate(turn); c.scale(r/200,r/200); c.globalAlpha *= unit(a);
  c.globalCompositeOperation='lighter';
  ring(c,184,8,hue+'42'); ring(c,184,1.7,hue); ring(c,142,1,hue); ring(c,137,2,hue+'aa');
  for(let i=0;i<months;i++) {
    c.rotate(tau/months); const span = Math.PI/months;
    ring(c,194,2,white,-span*.8,span*.8);
    c.fillStyle=hue; c.beginPath(); c.moveTo(152,0); c.lineTo(184,-6); c.lineTo(215,0); c.lineTo(184,6); c.fill();
    c.fillStyle=white; c.fillRect(181,-2,5,5);
    c.save(); c.rotate(span);
    for(let j=0;j<3;j++) {
      const z=154+j*7;
      if(i & (1<<j)) { c.fillRect(z,-13,3,10); c.fillRect(z,3,3,10); }
      else c.fillRect(z,-13,3,26);
    }
    c.restore();
  }
  c.rotate(-turn*2);
  c.beginPath();
  for(let i=0;i<8;i++) {
    c.rotate(tau/8); c.moveTo(125,0);
    c.quadraticCurveTo(93,-43,47,0); c.quadraticCurveTo(93,43,125,0);
  }
  c.strokeStyle=hue+'bc'; c.lineWidth=1.6; c.stroke(); c.restore();
}
export function rays(c,x,y,r,hue,t,a,count=32) {
  if(a<=0) return;
  c.save(); c.translate(x,y); c.rotate(.24*t); c.globalCompositeOperation='lighter';
  const base=c.globalAlpha;
  for(let i=0;i<count;i++) {
    c.rotate(tau/count); const len = r*(.52+.58*seed(i)), w = 1+seed(i+9)*r*.013;
    c.globalAlpha=base*unit(a*(.22+.78*seed(i+6))); c.fillStyle=i%3?hue:white;
    c.beginPath(); c.moveTo(len*.29,0); c.lineTo(len*.49,w); c.lineTo(len,0); c.lineTo(len*.55,-w); c.fill();
  }
  c.restore();
}
// 입체로 돌며 날아가는 빗장, 물결, 칼날, 귀화, 무간의 문. 공격과 파훼 때는 반대로 흩어진다.
export function seal(c,x,y,r,rule,t,a,split=0) {
  const [hue,kind,n]=signature(rule);
  if(!(r>=1)||!(a>0)) return;
  c.save(); c.translate(x,y); c.scale(r/100,r/100); c.globalAlpha*=unit(a);
  c.globalCompositeOperation='lighter'; c.lineCap='round';
  c.strokeStyle=hue; c.lineWidth=3; c.fillStyle=hue+'a0';
  if(kind==='bars'||kind==='crush'||kind==='claw') {
    c.rotate(kind==='claw'?-.58:kind==='bars'?-.15:0);
    for(let i=0;i<n;i++) {
      c.save(); c.translate(0,(i-(n-1)/2)*(32+split*108));
      if(kind==='claw') { c.beginPath(); c.moveTo(-99,-24); c.quadraticCurveTo(-46,20,101,-9); c.quadraticCurveTo(-42,40,-99,-24); c.fill(); c.stroke(); }
      else { c.fillRect(-109,-6,218,12); c.strokeRect(-110,-8,220,16); c.fillStyle=white; c.fillRect(-105,-2,210,2); }
      c.restore();
    }
  } else if(kind==='pool') {
    for(let i=0;i<n+1;i++){ const k=(i/(n+1)+t*.6)%1; c.save(); c.translate(0,58-k*110); c.scale(1,.27); ring(c,55+45*k+split*130,3+4*k,hue,.4*k,5.8+.4*k); c.restore(); }
  } else if(kind==='gates'||kind==='judge') {
    for(let i=0;i<(kind==='gates'?3:2);i++) {
      c.save(); c.rotate(kind==='judge'?t+i*.785:0);
      const w=35+i*27+split*31*(i+1);
      c.strokeRect(-w,-w,w*2,w*2); c.lineWidth=1;
      c.strokeRect(-w-4,-w-4,2*w+8,2*w+8);
      for(let k=0;k<4;k++){
        c.rotate(Math.PI*.5);c.fillRect(w-20,w-6,28,5);c.fillRect(w-6,w-20,5,28);
        c.strokeRect(w-15,w-15,8,8);
      }
      c.restore();
    }
  } else if(kind==='eclipse') {
    c.rotate(t); for(let i=0;i<n;i++) {c.rotate(tau/n);ring(c,79+split*88,5,hue,0,tau/n*.83);}
    c.globalCompositeOperation='source-over'; c.beginPath(); c.arc(0,0,66,0,tau); c.fillStyle=n===1?'#eadefc77':'#100322aa'; c.fill();
    ring(c,66,2,white);
  } else {
    c.rotate(t*(kind==='scythe'?-1.8:1));
    for(let i=0;i<n;i++) {
      c.rotate(tau/n); c.save(); c.translate(45+split*107,0);
      if(kind==='cash'||kind==='hammer'){
        c.translate(35,0); ring(c,21,7,hue); c.strokeRect(-7,-7,14,14);
        if(kind==='hammer')c.strokeRect(-28,-23,56,46);
      } else {
        const bend=kind==='blades'?2:kind==='scythe'?92:kind==='flame'?24:44;
        c.beginPath(); c.moveTo(-25,0); c.quadraticCurveTo(41,-25,76,bend);
        c.quadraticCurveTo(23,1,1,18); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle=white; c.lineWidth=2; c.beginPath(); c.moveTo(0,0); c.quadraticCurveTo(34,-4,76,bend); c.stroke();
      }
      c.restore();
    }
  }
  c.restore();
}
export function embers(c,x,y,r,hue,k,n) {
  if(k<=0||k>=1) return;
  c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha*=min(1,(1-k)*2);
  for(let i=0;i<n;i++) {
    const a=seed(i)*tau, v=(.25+.76*seed(i+90))*r, d=v*(1-(1-k)**2), fall=r*.42*k*k;
    const u=x+cos(a)*d, z=y+sin(a)*d+fall;
    c.strokeStyle=i%3?hue:white; c.lineWidth=1+seed(i+41)*2.8;
    c.beginPath(); c.moveTo(u,z); c.lineTo(u-cos(a)*v*.1*(1-k),z-sin(a)*v*.1*(1-k)-fall*.1); c.stroke();
  }
  c.restore();
}

// 돌진은 보스의 좌석에서 시작하고, 투사체 끝을 실제 패 중심에 고정한다.
function shoot(c,from,to,p,hue,bend,tail=.43) {
  if(!from||p<0||p>=1+tail) return;
  const dx=to.x-from.x, dy=to.y-from.y, len=max(1,Math.hypot(dx,dy));
  const at=u=>{const v=sin(u*Math.PI)*bend/len;return [from.x+dx*u-dy*v,from.y+dy*u+dx*v];};
  const start=unit(p-tail), end=unit(p), [x,y]=at(end);
  c.save(); c.lineCap='round';
  c.globalAlpha*=unit(1-(p-1)/tail);
  for(let j=0;j<3;j++){
    c.globalCompositeOperation=j?'lighter':'source-over';
    c.strokeStyle=['#16081daa',hue,white][j]; c.lineWidth=[15,8,2.5][j];
    c.beginPath(); c.moveTo(...at(start));
    for(let i=1;i<=10;i++) c.lineTo(...at(start+(end-start)*i/10));
    c.stroke();
  }
  glow(c,x,y,41,hue,.98); c.restore();
}
export function arrival(c,rule,x,y,t,still) {
  const [hue,,n]=signature(rule), p=ease((t-40)/365), time=still?.8:t*.001;
  c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha=1;
  wheel(c,x,y,302*p,hue,.28*time+1-p,.76*p,12);
  rays(c,x,y,440*p,hue,time,.26*p+.5*unit(1-abs(t-370)/230),48);
  seal(c,x,y,211*p,rule,time,.58*p,.52);
  if(!still) embers(c,x,y,407,hue,(t-364)/930,54+n);
  c.restore();
}
// 15종의 다른 난입 궤도. 명패 화면이 열린 뒤에는 초상과 문양이 판 위의 자기 자리로 내려앉는다.
const leap = {
  hideFloor:[0,80,.3], swapHand:[0,-510,1.15], flipFloor:[440,120,.75],
  burnPi:[-380,-200,.38], mustGo:[0,-155,2.3], sleepTalisman:[800,75,1.12],
  taxSteal:[-580,65,1], drown:[-70,460,.78], faceless:[-560,0,.85],
  halfMult:[0,-510,1.62], iron:[60,-390,1.34], ferry:[-540,176,.7],
  anvil:[340,-260,1.55], furnace:[0,480,1], abyss:[0,-40,.26]
};
export function invade(c,pic,rule,seat,p,quiet) {
  if(!seat||!pic||!pic.height) return;
  const [dx,dy,z]=leap[rule]||leap.mustGo, [hue]=signature(rule);
  const inAir=1-ease(p/.42), dive=unit((p-.52)/.4)**2;
  const X=640+dx*inAir+(seat.x-640)*dive, Y=335+dy*inAir+(seat.y-335)*dive-124*sin(Math.PI*dive);
  const size=(330+inAir*(z-1)*310)*(1-dive)+55*dive;
  c.save(); c.setTransform(1,0,0,1,0,0); c.globalAlpha=1;
  if(!quiet) {
    c.globalCompositeOperation='lighter';
    glow(c,X,Y,size,hue,.55); wheel(c,X,Y,size*.6,hue,-.72+p*1.36,.94);
    seal(c,X,Y,size*.58,rule,p,.88,.32);
    if(p>.29) embers(c,640,377,370,hue,(p-.29)/.65,43);
    if(p>.55) shoot(c,{x:640,y:335},seat,dive,hue,-65);
  }
  c.globalCompositeOperation='source-over';
  c.translate(X,Y); c.rotate((rule==='faceless'?tau:dx*.0004)*inAir);
  c.globalAlpha=1-unit((p-.89)/.11); const w=size*pic.width/pic.height;
  c.imageSmoothingEnabled=false; c.drawImage(pic,-w/2,-size/2,w,size); gaze(c,rule,w,size,sin(p*Math.PI));
  c.restore();
}
// 결승 초상 원본(128칸)에 맞춘 눈 위치. 동공을 먼저 점화하고 살의 꼬리가 따라간다.
const eyes = {iron:[56,55,76,54],ferry:[53,60,74,60],anvil:[52,57,78,56],furnace:[51,56,75,55],abyss:[55,56,76,56]};
export function gaze(c,rule,w,h,t,offset=0) {
  const points=eyes[rule]; if(!points||t<=0)return;
  const [hue]=signature(rule);
  c.save(); c.globalCompositeOperation='lighter';
  for(let j=0;j<4;j+=2){
    const x=(points[j]/128-.5)*w,y=(points[j+1]/128-.5)*h+offset;
    glow(c,x,y,w*.083,hue,t,.8);
    glow(c,x,y,w*.20,hue,t*.86,.054);
  }
  c.restore();
}
export function textShade(c,x,a) {
  c.save();c.setTransform(1,0,0,1,0,0);
  const shade=c.createLinearGradient(x-62,0,x+416,0);
  shade.addColorStop(0,'#09040f00'); shade.addColorStop(.24,'#09040fd6'); shade.addColorStop(1,'#09040f00');
  c.globalCompositeOperation='source-over'; c.globalAlpha=unit(a); c.fillStyle=shade;
  c.fillRect(x-62,0,480,720); c.restore();
}
const clans={ auto:'#ffbb46',flip:'#62c7ff',steal:'#67edca',bomb:'#ff623d',go:'#f491ff' };
// 능력이 실제로 발동한 보너스의 계열마다 다른 흔적을 남긴다.
function flourish(c,family,x,y,p,k,hue) {
  if(!family)return;
  c.save(); c.translate(x,y); c.globalAlpha*=1-k*k;
  const d=52+p*67; c.lineWidth=3; c.strokeStyle=hue; c.fillStyle=hue;
  for(let i=0;i<4;i++) {
    c.save(); c.rotate(i*Math.PI/2+(family==='flip'?-1:1)*p*.78);
    c.translate(d,0);
    if(family==='bomb') {
      glow(c,0,0,53,hue,1,.64); c.rotate(.62); c.fillRect(-36,-2,58,4);
    } else if(family==='steal') {
      c.scale(1,.25+.75*abs(sin(k*10))); ring(c,12,4,gold); c.strokeRect(-4,-4,8,8);
    } else if(family==='flip') {
      c.scale(.09+.91*abs(cos(k*7)),1); c.strokeRect(-11,-18,22,36); c.fillRect(-7,3,14,5);
    } else {
      c.rotate(family==='go'?-Math.PI*.5:0);
      for(let m=0;m<2;m++) {
        c.beginPath(); c.moveTo(m*12-14,-14); c.lineTo(m*12,0); c.lineTo(m*12-14,14); c.stroke();
      }
    }
    c.restore();
  }
  c.restore();
}
// 정산 글을 비우고 양쪽에 실제 패를 날려 세운다. 외부 장면이 없어지면 기존 큐와 함께 즉시 폐기된다.
function curtain(c,cards,t,hue) {
  for(let i=0;i<cards.length;i++) {
    const im=cards[i]; if(!im?.naturalWidth)continue;
    const side=i%2?1:-1, j=i>>1, f=unit(t*3.7-j*.27), p=ease(f);
    const a=unit((1-t)*4)*f;
    const x=640+side*(375+63*j+70*(1-p)),y=357+49*(j-1)-74*sin(Math.PI*f);
    c.save(); c.globalAlpha=a; c.translate(x,y); c.rotate(side*(.18+.13*j+.88*(1-p)));
    glow(c,0,0,130,hue,.63);
    c.globalCompositeOperation='source-over'; c.scale(.2+.8*p,1);
    c.drawImage(im,-42,-63,84,126); c.strokeStyle='#ffe6a0'; c.lineWidth=2; c.strokeRect(-42,-63,84,126);
    c.globalCompositeOperation='lighter'; glow(c,side*42,-56,41,hue,.83); c.restore();
  }
}
function detonate(c,x,y,p,k,r,hue,n) {
  c.save(); c.globalAlpha*=1-k*k; c.translate(x,y);
  for(let i=0;i<n;i++) {
    c.rotate(tau/n); c.save(); c.rotate(-p*1.54);
    // 충돌점에서 갈라지는 석 줄기 불길. 넓은 붉은 잔광 위에 금빛 심지를 얹는다.
    for(let j=0;j<13;j++){
      const u=unit(p-j*.034), d=r*(.1+1.13*u), a=u*1.82;
      glow(c,cos(a)*d,sin(a)*d,(1-j/15)*49,j<2?gold:hue,.72*(1-j/14),.82);
    }
    c.restore();
  }
  c.restore();
}

const valid = p => p && Number.isFinite(p.x) && Number.isFinite(p.y);
const duration={curse:660,bomb:760,fuse:292,link:350,bonus:525,peak:645,finish:950,set:790,guard:480,break:800};
const hues=['#ff5966','#62c7ff','#ffb837','#6ee6b2','#e990ff'];
export function enqueue(V,kind,at,opts={}) {
  if(!valid(at)||!duration[kind]||document.hidden) return;
  const {n=1,rule,from,card}=opts;
  const calm=V.calm||V.reduced;
  const hue=opts.bonus?.set ? clans[opts.bonus.set]||gold : rule?signature(rule)[0]:kind==='bomb'?'#ff5523':kind==='guard'?'#66efd8':
    kind==='link'||kind==='bonus'?hues[(card||'').split('').reduce((a,k)=>a+k.charCodeAt(0),n)%hues.length]:
    kind==='finish'&&n>=20?'#ed91ff':gold;
  const sources=(Array.isArray(from)?from:[from]).filter(valid).slice(0,5);
  const a=V.rites, limit=V.quality<.68||calm?3:6;
  if(a.length>=limit){let i=a.findIndex(e=>['link','guard','bonus'].includes(e.kind));a.splice(i<0?0:i,1);}
  const cards=[];
  if(!calm&&kind==='finish')for(const url of (opts.cards||[]).slice(0,6)) {
    const im=new Image(); im.src=url; cards.push(im);
  }
  a.push({age:0,cards,family:opts.bonus?.set,compact:!!opts.compact,ms:calm?min(330,duration[kind]):duration[kind],kind,n,rule,hue,sources,x:at.x,y:at.y,calm,
    pic:opts.boss&&opts.show!==false?V.castFace?.get(opts.boss.id):null});
}
function paint(c,e,q) {
  const {x,y,hue,kind,rule,n,sources,pic}=e, t=unit(e.age/e.ms);
  c.save(); c.globalAlpha=1; c.setTransform(1,0,0,1,0,0);
  if(e.calm) {
    c.translate(x,y); c.globalAlpha=.62*(1-t); c.globalCompositeOperation='source-over';
    ring(c,kind==='finish'?194:58,3,hue); c.restore(); return;
  }
  if(kind==='fuse'){
    shoot(c,sources[0],e,t*1.5,'#ff723a',-47,.45); c.restore(); return;
  }
  const curse=kind==='curse', set=kind==='set', bomb=kind==='bomb', final=kind==='finish',
    big=final||kind==='peak'||set||bomb||kind==='break', flight=curse?.32:set?.3:0;
  const k=unit((t-flight)/(1-flight)), p=ease(k*1.5), out=1-k*k;
  const size=final?min(367,212+n*5):bomb?198:set?177:kind==='break'?166:big?154:curse?(e.compact?38:89):min(108,58+n*3);
  const budget=Math.ceil((big?44:13)*q);
  if(curse && sources[0] && pic && pic.height > 0 && t<.68) {
    const a=sources[0], u=unit(t/.68), grow=sin(Math.PI*u)**.65;
    const X=min(1170,max(110,a.x+(x-a.x)*.22)),Y=min(535,max(116,a.y+(y-a.y)*.22));
    const h=54+grow*149,w=h*pic.width/pic.height;
    glow(c,X,Y,h,hue,grow*.66); wheel(c,X,Y,h*.62,hue,u,.75*grow);
    c.globalCompositeOperation='source-over'; c.globalAlpha=grow*.95;
    c.imageSmoothingEnabled=false;
    c.drawImage(pic,X-w*.5,Y-h*.5,w,h); c.translate(X,Y);gaze(c,rule,w,h,grow);c.translate(-X,-Y); c.globalAlpha=1;
  }
  if(curse||set||kind==='link'||kind==='bonus') for(const a of sources){
    const progress=t/(flight||.46);
    shoot(c,a,e,progress,hue,curse?74:-53);
    if(curse && q>.65) shoot(c,a,e,progress-.08,hue,-39,.27);
  }
  c.globalCompositeOperation='lighter';
  if(k>0) {
    const radius=size*(.39+.61*p);
    if(curse||kind==='break') seal(c,x,e.compact?min(y,614):y,radius,rule,t,out,kind==='break'?k*1.6:k*.44);
    if(kind==='bonus')flourish(c,e.family,x,y,p,k,hue);
    if(bomb&&q>.58)detonate(c,x,y,p,k,size,hue,min(4,max(2,n)));
    if(big||kind==='guard'||kind==='bonus') wheel(c,x,y,radius,hue,(final?-1:1)*p*.67,out*.83,final?12:8);
    if(big){
      const count=final?12:bomb?max(2,min(4,n)):6;
      c.save(); c.translate(x,y); c.rotate((1-p)*.6);
      for(let i=0;i<count;i++) {
        c.rotate(tau/count); c.globalAlpha=out;
        const r=radius*(1.2+sin(i*3.7)*.18);
        ring(c,r,8*(1-k)+1,hue+'b0',-.19,.15); ring(c,r+6,2,white,-.24,.06);
        glow(c,r,0,57,hue,.78*out,.53);
      }
      c.restore();
      rays(c,x,y,radius*1.81,hue,t,out*.72,budget);
      glow(c,x,y,radius*1.78,hue,.6*unit(1-k*2.5),.064);
    }
    if(!big&&!curse){ c.save(); c.translate(x,y); ring(c,radius,2,hue,t*4,t*4+4.6); c.restore(); }
    embers(c,x,y,size*1.66,hue,k,budget);
    if(final)curtain(c,e.cards,t,hue);
  }
  c.restore();
}
export function drawRites(V,c,dt) {
  const a=V.rites; if(!a.length) return;
  for(let i=0;i<a.length;){
    const e=a[i]; e.age+=dt;
    if(e.age>=e.ms){a.splice(i,1);continue;}
    if(V.reduced||V.calm)e.calm=true;
    paint(c,e,V.quality); i++;
  }
}
