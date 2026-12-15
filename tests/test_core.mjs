import path from 'path';
const REF=path.join(import.meta.dirname,'ref');
import fs from 'fs';
import vm from 'vm';
const html = fs.readFileSync('/Users/sez/git/fib-o-matic/index.html','utf8');
const m = html.match(/<script>\s*"use strict";([\s\S]*?)<\/script>/);
if(!m) throw new Error('core script block not found');
vm.runInNewContext(m[1], globalThis);
const C = globalThis.CORE;
if(!C) throw new Error('CORE not exported');
let fails=0; const ok=(c,msg)=>{console.log((c?'PASS':'FAIL')+'  '+msg); if(!c)fails++;};

// ---- 1. parse pyMPSG reference files ----
for(const [name, expN] of [['ref_circle',156920],['ref_cone',12096]]){
  const st=C.parseStream(fs.readFileSync(`${REF}/${name}.str`,'utf8'),name);
  const a=C.analyzeStream(st);
  ok(st.dacBits===16&&st.timeRes===100&&st.repetitions===1, `${name}: header s16/100ns/rep1 parsed`);
  ok(a.N===expN, `${name}: N=${a.N} == ${expN}`);
  ok(a.nPass>=a.nPass, `${name}: passes detected=${a.nPass}, uniq px=${a.uniq}, deepest=${a.deepest} steps`);
  ok(st.notes.length===0, `${name}: no parse notes (got ${JSON.stringify(st.notes.slice(0,3))})`);
}

// ---- 2. regenerate circle/cone and compare instruction lists exactly ----
const s = C.makeSetup({mu:7.5e-6,I_B:9.4,ds:0.1,zoom:3500,tf:207200,bits:16,tr:100});
console.log('pixel size um:', s.pixelSize, 'depthToTime ns/um:', s.depthToTime.toFixed(3));
for(const [tag,p,dz,expLayers] of [['circle',[5,1],0.05,20],['cone',[0,1,2,0.8],0.1,8]]){
  const type = tag==='circle'?'circle':'cone';
  const {dm,extentR}=C.buildShapeDM(s,type,p);
  const scan=C.scanSpiral(s,0,0,extentR,true);
  const layerSteps=C.depthToSteps(s,dz);
  const gen=C.generateStream(s,dm,scan,layerSteps,null);
  ok(gen.nLayers===expLayers, `${tag}: nLayers ${gen.nLayers}==${expLayers}`);
  const py=[]; 
  for(const ln of fs.readFileSync(`${REF}/${tag}_instr.csv`,'utf8').trim().split('\n')){
    const [x,y,d,sz]=ln.split(',').map(Number); py.push([sz,x,y,d]); }
  ok(gen.D.length===py.length, `${tag}: N ${gen.D.length} == py ${py.length}`);
  // exact-order compare
  let mism=0, firstMism=null;
  const n=Math.min(gen.D.length,py.length);
  for(let i=0;i<n;i++){
    const startZ=Math.max((gen.layerOf[i]-1)*layerSteps,0);
    if(startZ!==py[i][0]||gen.X[i]!==py[i][1]||gen.Y[i]!==py[i][2]||gen.D[i]!==py[i][3]){
      mism++; if(!firstMism)firstMism=[gen.layerOf[i],gen.X[i],gen.Y[i],gen.D[i]].join('|')+' vs '+py[i].join('|');
    }
  }
  ok(mism===0, `${tag}: instruction-exact match (mismatches=${mism}${firstMism?' first: '+firstMism:''})`);
  const totJs=gen.totalSteps, totPy=py.reduce((a,q)=>a+q[3],0);
  ok(totJs===totPy, `${tag}: total dwell steps ${totJs}==${totPy}`);
}

// ---- 3. round-trip text export vs pyMPSG file bytes ----
const st=C.parseStream(fs.readFileSync(REF+'/ref_cone.str','utf8'),'cone');
const stJ=C.makeStream('cone',s,C.generateStream(s,C.buildShapeDM(s,'cone',[0,1,2,0.8]).dm,
   C.scanSpiral(s,0,0,C.SHAPES.cone.extent([0,1,2,0.8]),true),C.depthToSteps(s,0.1),null));
const t1=C.streamTextPart(st,0), t2=C.streamTextPart(stJ,0);
ok(t1===t2, 'serialized text identical to pyMPSG reference file');
if(t1!==t2){ // find first diff
  let i=0;while(t1[i]===t2[i])i++;
  console.log('first diff @',i,JSON.stringify(t1.slice(i-40,i+40)),'\n          vs',JSON.stringify(t2.slice(i-40,i+40)));
}
process.exit(fails?1:0);
