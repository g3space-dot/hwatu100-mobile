// 배포 묶음에 99장의 원본을 바이트 그대로 넣는다. 다음 개발 사본에서만 다시 생성한다.
import fs from 'node:fs';
import os from 'node:os';
import {GHOSTS} from '../src/data/ghosts.js';
const root=new URL('../',import.meta.url);
const out=new URL('assets/ghosts99.json',root);
const data={};
for(const {img} of GHOSTS){
  if(os.freemem()<3*2**30)throw Error('메모리 부족');
  const b=fs.readFileSync(new URL(img,root));
  if(b.readUInt32BE(0)!==0x89504e47)throw Error(img);
  data[img]=b.toString('base64');
}
if(Object.keys(data).length!==99)throw Error('백귀 수 확인');
const packed=JSON.stringify(data);
if(process.argv.includes('--check')){
  if(fs.readFileSync(out,'utf8')!==packed)throw Error('초상 묶음 갱신 필요');
}else{
  const name=decodeURIComponent(root.pathname.split('/').at(-2));
  if(!/^r\d+work$/.test(name)||fs.existsSync(new URL('../lead/r25-susu/'+name+'-sources.tsv',root)))throw Error('기록을 마친 사본 또는 개발 위치 확인');
  fs.writeFileSync(out,packed);
}
console.log('백귀 99명 · 묶음',packed.length);
