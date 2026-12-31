// 승리한 판에만 붙는다. 정산과 보상은 기존 결과 화면 한 곳에서 처리한다.
import { ease, unit, seed, signature, seal, wheel, rays, glow, embers, textShade, gaze } from './rites.js?v=r315';
import { vfx, audio, haptic } from './core.js?v=r315';

const tales = [
  ['명부에서 사라진 이름', '염라가 붓을 놓자, 닭이 울었다.', '“거 봐라. 네 이름 쓸 자리는 없댔지.”'],
  ['두 겹 빗장이 풀린 밤', '문지기의 두 손이 스르르 펴졌다.', '“나갈 때는 문을 열어 두고 가거라.”'],
  ['강 건너 등불', '삿대를 놓은 사공이 빈 배를 띄웠다.', '“이제 양쪽 강가에 다 불을 켜도 되겠구나.”'],
  ['칼끝에 내린 서리', '마지막 쇳소리가 산 너머로 사라졌다.', '“그 칼 녹여서 밥숟갈이나 한 벌 뜨자.”'],
  ['불씨 하나', '불가마에 남은 불씨가 손바닥에 내려앉았다.', '“식지 않게 품어라. 집에 가서 밥 지어야지.”'],
  ['세 번째 문 너머', '무간의 마지막 문이 열렸다.', '“아가, 다들 돌아갔으니 우리도 집에 가자.”']
];
const sin=Math.sin, cos=Math.cos, tau=Math.PI*2;
function light(c,x,y,w,hue,a) {
  c.save(); c.globalCompositeOperation='lighter'; glow(c,x,y,w,hue,a,.08); c.restore();
}
function photo(c,im,x,y,w,h,a=1) {
  if(!im||a<=0) return;
  c.save(); c.globalAlpha*=unit(a); c.drawImage(im,x,y,w,h); c.restore();
}
// 쓰러질 때 초상이 여덟 조각으로 갈라지고 각 조각은 바깥으로 튕긴 후 떨어진다.
function shatter(c,pic,p,hue) {
  if(!pic||p>=1)return;
  c.save(); c.translate(350,346);
  const d=135+25*ease(p);
  for(let i=0;i<8;i++) {
    const b=i*tau/8+.12,a=b+tau/16;
    c.save(); c.translate(cos(a)*p*(150+seed(i)*180),sin(a)*p*228+172*p*p);
    c.rotate((seed(i+29)-.5)*p*2); c.beginPath();
    c.moveTo(0,0); c.arc(0,0,Math.max(0.5,d),b-.006,b+tau/8+.006); c.closePath();
    if(p>0){c.strokeStyle=hue; c.lineWidth=3*(1-p); c.stroke();}
    c.clip(); photo(c,pic,-1.13*d,-1.13*d,2.26*d,2.26*d,1-p*p);
    c.restore();
  }
  c.restore();
}
function procession(c,people,t) {
  for(let i=0;i<people.length;i++){
    const age=unit((t-i*290)/3800);
    if(age<=0||age>=1)continue;
    const depth=(1-age)**2, h=40+289*depth, im=people[i]; if(!im?.height)continue; const w=h*im.width/im.height;
    const x=640+(i%2?1:-1)*(11+141*depth)+sin(age*23+i)*h*.018;
    const y=424+360*depth+sin(age*46)*h*.013;
    const alpha=unit((1-age)*4)*unit(age*8);
    c.save();c.globalAlpha=.33*alpha; c.fillStyle='#352239'; c.beginPath();
    c.ellipse(x,y,w*.43,h*.041,0,0,tau); c.fill(); c.restore();
    photo(c,im,x-w/2,y-h,w,h,alpha);
  }
}
// 각 단계는 다른 물질과 중력으로 마무리된다. 꺼지는 횃불, 강, 쇳조각, 불씨, 별.
function weather(c,i,s,hue,amt) {
  c.save(); c.globalCompositeOperation='lighter';
  const count=i===5?99:55;
  let prev;
  for(let j=0;j<count;j++) {
    const z=seed(j+81), u=(seed(j)+s*(.06+.14*z))%1;
    const home=seed(j+17)*1290, x=home+sin(6*u+j)*(12+45*z);
    const y=(i===0||i===3?u:1-u)*780-35;
    const a=amt*(.26+.72*z)*sin(Math.PI*u);
    c.globalAlpha=a; c.fillStyle=j%3?hue:'#fff3c9';
    if(i===2) {
      const px=620+(home-620)*(.18+u*.87), py=424+u*u*327;
      c.strokeStyle=hue; c.lineWidth=1.5; c.beginPath(); c.ellipse(px,py,8+30*z,2+5*z,0,.15,5.1); c.stroke();
      c.fillRect(px,py-9,3,7+13*z); continue;
    }
    if(i===5){
      const r=90+z*660,b=j*2.4+.28*s*(.3+z);
      const x1=640+r*cos(b), y1=340+r*sin(b)*.65;
      if(prev&&j%3&&Math.abs(prev.x-x1)<160) {
        c.strokeStyle=hue+'62';c.beginPath();c.moveTo(prev.x,prev.y);c.lineTo(x1,y1);c.stroke();
      }
      prev={x:x1,y:y1}; c.fillRect(x1-5*z,y1,10*z+1,2); c.fillRect(x1,y1-6*z,2,12*z+1);
      if(j%6===0) glow(c,x1,y1,22,hue,.74);
    } else {
      c.save(); c.translate(x,y); c.rotate(i===3?.38:i===4?sin(s+j)*.5:s*1.6+j);
      if(i===1) { c.strokeStyle=hue; c.lineWidth=2; c.strokeRect(-4,-8,8,16); }
      else if(i===3) c.fillRect(0,0,1+z*2,9+z*32);
      else { c.fillRect(0,0,1+4*z,3+z*10); if(i===4&&j%4===0)glow(c,0,0,27,hue,.58); }
      c.restore();
    }
  }
  c.restore();
}
function paint(c,images,boss,i,t,reduced) {
  const [room,road,pic,blank,...people]=images, rule=boss.rule, [hue]=signature(rule);
  const open=ease((t-1950)/1750), crack=unit((t-1320)/920), sun=ease((t-1950)/3400);
  const s=t/1000;
  c.fillStyle='#100c16'; c.fillRect(0,0,1280,720);
  if(open>0){
    c.save(); c.translate(640,385); c.scale(1+sun*.36,1+sun*.36); c.translate(-640,-385);
    photo(c,road,0,0,1280,720);
    c.save(); c.globalCompositeOperation='lighter';
    glow(c,640,320,362,hue,.34); glow(c,640,317,128,'#ffcf82',.7);
    rays(c,640,321,345,hue,s,.22,44); c.restore();
    procession(c,people.filter(Boolean),t-2150);
    c.restore();
    const shade=c.createLinearGradient(0,0,1280,0);
    for(const [v,a] of [[0,.94],[.23,.8],[.44,0],[.58,0],[.77,.78],[1,.92]])shade.addColorStop(v,'rgba(9,5,14,'+a+')');
    c.fillStyle=shade; c.fillRect(0,0,1280,720);
    if(i===5)for(let j=0;j<3;j++) wheel(c,640,310,166+j*39,hue,-s*.08*(j+1),.27*(1-.7*sun));
  }
  if(open<1&&room) {
    for(let j=0;j<2;j++) {
      const x=j*640+(j?1:-1)*open*642;
      c.drawImage(room,640*j,0,640,720,x,0,640,720);
      c.fillStyle='rgba(9,3,12,.66)'; c.fillRect(x,0,640,720);
    }
  }
  if(crack<1) {
    const appear=ease(t/425), a=1-crack;
    glow(c,350,340,396,hue,.72*a);
    rays(c,350,345,367,hue,s,.43*a,55);
    wheel(c,350,346,231*appear,hue,-s*.27,.87*a);
    seal(c,350,346,169*appear,rule,s,.74*a,.51+crack);
    shatter(c,pic,crack,hue);
    if(pic&&crack===0) {c.save();c.translate(350,346);gaze(c,rule,305,305,1-unit((t-490)/510));c.restore();}
    textShade(c,610,a);
  }
  if(!reduced){
    embers(c,350,346,485,hue,(t-1000)/1080,88);
    if(open<1&&open>0) {glow(c,640,350,477,hue,.8*sin(open*Math.PI),2.4); light(c,640,350,800,'#ffe9a4',sin(open*Math.PI));}
    weather(c,i,s,hue,.4+open*.55);
  }
  const card=ease((t-4650)/1150);
  if(card>0){
    const y=304+62*(1-card)+3*sin(2*s); glow(c,1010,y,190,hue,.4*card);
    wheel(c,1010,y,134+42*card,hue,s*.17,card*.66);
    light(c,1010,y+83,213,hue,card);
    photo(c,blank,954,y-84,112,168,card);
  }
}

export async function playDawn({parent,stake,boss,leavers=[],line,fast=false,reduced=false,speed=1,live,onSound}) {
  if(!live()||document.hidden)return;
  const i=tales[stake]?Number(stake):0,[title,turn,quote]=tales[i], [hue]=signature(boss.rule);
  const load=path=>new Promise(done=>{
    if(!path){done(null);return;}
    const im=new Image(); im.onload=()=>done(im); im.onerror=()=>done(null); im.src=path;
  });
  const box=document.createElement('div');
  box.className='dawn'; box.dataset.stake=i;
  box.style.cssText='position:absolute;inset:0;z-index:100;isolation:isolate;background:#0b0710;overflow:hidden;cursor:pointer;text-align:left;color:#fff4d5';
  const rs=vfx?._rs||1;
  box.innerHTML=`<canvas width="${Math.round(1280*rs)}" height="${Math.round(720*rs)}" style="position:absolute;inset:0;width:1280px;height:720px"></canvas>`;
  const cv=box.firstChild, c=cv.getContext('2d');
  if(rs!==1){ const rawSetT=c.setTransform.bind(c); c.setTransform=(a,b,d,e,f,g)=>typeof a==='number'?rawSetT(a*rs,b*rs,d*rs,e*rs,f*rs,g*rs):rawSetT(a); c.setTransform(1,0,0,1,0,0); }
  const tag=(x,y,size,label,css='')=>{
    const el=document.createElement('div'); el.textContent=label;
    el.style.cssText='position:absolute;left:'+x+'px;top:'+y+'px;font:900 '+size+'px/1.34 var(--head);text-shadow:0 3px 4px #000,0 0 16px #150714;word-break:keep-all;opacity:0;'+css;
    box.append(el);return el;
  };
  const route=i?'저승길 '+i+'단계':'백귀야행';
  const top=tag(652,216,23,route+'　·　결승','letter-spacing:4px;color:'+hue);
  const name=tag(647,263,68,boss.name,'white-space:nowrap');
  const desc=tag(652,378,28,turn,'width:557px');
  const clear=tag(75,204,24,route+' 제패','letter-spacing:3px;color:#ffd883;border-bottom:2px solid '+hue+';padding-bottom:11px');
  const head=tag(71,275,45,title,'width:404px;text-wrap:balance');
  const last=tag(75,435,26,quote,'width:370px;line-height:1.56;text-wrap:balance');
  const word=tag(790,505,26,line,'width:440px;text-align:center');
  const skip=document.createElement('button');skip.type='button';skip.className='btn btn-dark';skip.textContent='정산으로  ›';
  skip.style.cssText='position:absolute;bottom:28px;right:38px;min-width:176px;min-height:76px;padding:12px 28px;font:900 24px var(--head);color:#ffedbf;cursor:pointer;z-index:2';
  box.append(skip); parent.append(box);
  let finish,timeout,raf,started=0,mounted=true;
  const ended=new Promise(r=>{finish=r;});
  const press=ev=>{ev.stopPropagation(); if(started&&performance.now()-started>=250){audio?.ui?.();haptic?.(10);finish();} else if(!started&&ev.target===skip){audio?.ui?.();haptic?.(10);finish();} };
  const key=ev=>{
    if(ev.altKey||ev.metaKey||ev.ctrlKey||ev.code.startsWith('F'))return;
    ev.stopImmediatePropagation();ev.preventDefault();
    if(['Enter','Escape','Space'].includes(ev.code)&&!ev.repeat)press(ev);
  };
  const hide=()=>{if(document.hidden)finish();};
  box.addEventListener('pointerdown',e=>e.stopPropagation()); box.addEventListener('click',press);
  window.addEventListener('keydown',key,true);document.addEventListener('visibilitychange',hide);
  const paths=['assets/bg/door.jpg','assets/gut/white_cloth.png',boss.portrait,'assets/bonus/blank.png',...leavers.slice(0,12).map(x=>x.p)];
  const images=paths.map(()=>null);
  let repaintReduced=null;
  const pending=Promise.all(paths.map(async (p,idx)=>{images[idx]=await load(p);})).then(()=>{if(mounted&&repaintReduced)repaintReduced();});
  try {
    await Promise.race([pending,ended,new Promise(r=>{timeout=setTimeout(r,720);})]);
    clearTimeout(timeout);
    if(!live()||document.hidden||!box.isConnected)return;
    // 승리 백귀 퇴장씬은 배속으로 순식간에 넘기지 않고 여유롭게 감상(언제든 '정산으로 ›' 스킵 가능)
    const rate=reduced?1:Math.min(1.05,Math.max(0.9,speed*0.75));
    const totalMs=10200;
    const length=reduced?2600:totalMs/rate;
    started=performance.now();box.dataset.started=String(started);
    let cue=0;
    const renderFrame=(t)=>{
      c.save(); c.setTransform(1,0,0,1,0,0);
      paint(c,images,boss,i,t,reduced);
      c.restore();
      const show=(el,start,duration,fade=1)=>{const k=ease((t-start)/duration); el.style.opacity=k*fade; el.style.transform='translateY('+((1-k)*19)+'px)';};
      const a=1-unit((t-1680)/480);
      show(top,0,300,a);show(name,140,420,a);show(desc,460,460,a);
      show(clear,2850,680);show(head,3250,680);show(last,3950,680);show(word,5200,720);
      box.style.opacity=reduced?1:unit((totalMs-t)/750);
    };
    if(reduced){
      renderFrame(6800);
      repaintReduced=()=>{if(live()&&box.isConnected&&!document.hidden)renderFrame(6800);};
      timeout=setTimeout(finish,length);
      await ended;
    } else {
      const draw=now=>{
        if(!live()||!box.isConnected||document.hidden){finish();return;}
        const age=Math.max(0,now-started), t=age*rate;
        if(age>=length){finish();return;}
        renderFrame(t);
        while(cue<4&&t>=[60,1320,2050,4850][cue]) {
          const id=cue++;onSound?.(['seal','break','door','soul'][id]);
        }
        raf=requestAnimationFrame(tick);
      };
      const tick=now=>{try{draw(now);}catch(err){console.error('결승 연출',err);finish();}};
      timeout=setTimeout(finish,length+240);tick(started);await ended;
    }
  } finally {
    mounted=false;repaintReduced=null;
    clearTimeout(timeout);cancelAnimationFrame(raf);window.removeEventListener('keydown',key,true);
    document.removeEventListener('visibilitychange',hide);box.remove();cv.width=cv.height=0;
  }
}
