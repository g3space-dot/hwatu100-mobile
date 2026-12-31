import { skinCardPath, normalizeSkin } from './skins.js?v=r304';
// 저장판과 도감은 원래 파일명을 쓴다. 화면에서만 이번 문서에 속한 주소를 재사용한다.
// 서버에 묶음이 없거나 읽지 못하면 각 원본을 그대로 요청한다.
const portraits = new Map();
let activeSkin = 'hwatu';
export function setArtSkin(skin) { activeSkin = normalizeSkin(skin) || 'hwatu'; }
export function getArtSkin() { return activeSkin; }
export const displayPath = path => portraits.get(path) || skinCardPath(path, activeSkin);
export async function preparePortraits(people) {
  let data;
  try {
    const response=await fetch('assets/ghosts99.json',{signal:AbortSignal.timeout(6000)});
    if(!response.ok)return;
    data=await response.json();
  }catch{return;}
  if(!data||typeof data!=='object')return;
  const hasNativeB64 = typeof Uint8Array.fromBase64 === 'function';
  let done = 0;
  for(const {img} of people){
    if(portraits.has(img)||typeof data[img]!=='string')continue;
    try{
      let bytes;
      if (hasNativeB64) {
        bytes = Uint8Array.fromBase64(data[img]);
      } else {
        const s=atob(data[img]);
        bytes=new Uint8Array(s.length);
        for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i);
      }
      if(bytes.length<8||bytes[0]!==0x89||bytes[1]!==0x50||bytes[2]!==0x4e||bytes[3]!==0x47||bytes[4]!==0x0d||bytes[5]!==0x0a||bytes[6]!==0x1a||bytes[7]!==0x0a)continue;
      portraits.set(img,URL.createObjectURL(new Blob([bytes],{type:'image/png'})));
    }catch{ /* 다른 얼굴은 그대로 쓴다. */ }
    // r304: 2.45MB 99장 동기 디코딩 롱태스크(600~1000ms) 방지를 위해 12장마다 메인 스레드 양보
    if (++done % 12 === 0 && typeof window !== 'undefined') await new Promise((r) => setTimeout(r, 0));
  }
}

// 시동 그림을 한꺼번에 브라우저로 넘기지 않는다. 같은 경로는 한 번만 센다.
export async function loadArt(paths, missing, tick, portraitReady, maxConc = 6) {
  const urls=new Set(paths);
  let n = 0; const all = [...urls];
  // 이미지 수백 장을 동시에 요청하면 일부 PC/iOS의 네트워크·메모리 버퍼가 바닥난다.
  // 재시도도 같은 수로 제한하며 진행률은 이미지당 한 번만 올린다.
  const retry=[];
  const decode = u => new Promise(done => {
    const im = new Image();
    let settled = false;
    const fin = (ok) => { if (settled) return; settled = true; clearTimeout(t); im.onload = im.onerror = null; if (!ok && typeof im.removeAttribute === 'function') try { im.removeAttribute('src'); } catch {} done(ok); };
    const t = setTimeout(() => fin(false), 8000);
    im.onload = () => fin(true);
    im.onerror = () => fin(false);
    im.src = u;
  });
  async function load(path) {
    if(!portraitReady||!path.startsWith('assets/ghosts99/'))return decode(path);
    await portraitReady;
    const blob=portraits.get(path);
    if(blob){
      if(await decode(blob))return true;
      portraits.delete(path);
      URL.revokeObjectURL(blob);
    }
    return decode(path);
  }
  async function batch(list, final) {
    let next = 0;
    async function worker() {
      while (next < list.length) {
        const u = list[next++];
        if (!(await load(u))) {
          if (!final) { retry.push(u); continue; }
          missing.add(u);
        }
        tick(++n / all.length);
      }
    }
    await Promise.all(Array.from({length:Math.min(maxConc,list.length)}, worker));
  }
  await batch(all, false);
  if (retry.length) await batch(retry, true);
}

/** 같은 경로를 두 번 싣지 않는다. 다음 묶음은 실패 재시도까지 끝난 뒤 시작한다. */
export function prepareArt(groups, missing, tick, portraitReady, maxConc = 6) {
  const seen=new Set();
  const queue=groups.map(paths=>{
    const list=[];
    for(const path of paths)if(!seen.has(path)){seen.add(path);list.push(path);}
    return list;
  });
  let tail=Promise.resolve();
  return queue.map((list,i)=>{
    tail=tail.then(()=>list.length?loadArt(list,missing,value=>tick(i,value),portraitReady,maxConc):tick(i,1));
    return tail;
  });
}
