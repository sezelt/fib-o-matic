import path from 'path';
const REF=path.join(import.meta.dirname,'ref');
import fs from 'fs'; import vm from 'vm';
const html=fs.readFileSync('/Users/sez/git/fib-o-matic/index.html','utf8');
vm.runInNewContext(html.match(/<script>\s*"use strict";([\s\S]*?)<\/script>/)[1], globalThis);
const C=globalThis.CORE;
let fails=0; const ok=(c,m)=>{console.log((c?'PASS':'FAIL')+'  '+m); if(!c)fails++;};

/* binary STL: 2x2x2 µm cube centered at origin (12 tris) */
function cubeSTL(x0,x1,y0,y1,z0,z1){
  const V=[[x0,y0,z0],[x1,y0,z0],[x1,y1,z0],[x0,y1,z0],[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]];
  const F=[[0,3,2],[0,2,1],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[1,2,6],[1,6,5],[2,3,7],[2,7,6],[3,0,4],[3,4,7]];
  const buf=new ArrayBuffer(84+50*F.length), dv=new DataView(buf);
  dv.setUint32(80,F.length,true); let o=84;
  for(const f of F){
    dv.setFloat32(o,0,true);dv.setFloat32(o+4,0,true);dv.setFloat32(o+8,1,true);
    let p=o+12;
    for(const i of f){dv.setFloat32(p,V[i][0],true);dv.setFloat32(p+4,V[i][1],true);dv.setFloat32(p+8,V[i][2],true);p+=12;}
    dv.setUint16(p,0,true); o+=50;
  }
  return buf;
}
const s=C.makeSetup({mu:7.5e-6,I_B:9.4,ds:0.1,zoom:3500,tf:207200,bits:16,tr:100});
const mesh=C.parseSTL(cubeSTL(-1,1,-1,1,0,2));
ok(mesh.n===12, `STL parsed: ${mesh.n} tris, z ${mesh.zmin}..${mesh.zmax}`);
const dz=0.05;
const r=C.buildSTLDM(s,mesh,dz);
const gen=C.generateStream(s,r.dm,C.scanCells(s,r.dm),C.depthToSteps(s,dz),r.perLayer,r.nLayers);
const expectedSteps=C.depthToSteps(s,2);           // 2 µm tall column
ok(r.nLayers===40, `slice count ${r.nLayers}==40`);
// middle columns: total dwell ≈ 2µm (half-slabs at top/bottom ends sum to ~1 full)
const st=C.makeStream('cube',s,gen);
const a=C.analyzeStream(st);
const ratio=a.deepest/expectedSteps;
ok(ratio>0.97&&ratio<=1.02, `cube column depth ≈ 2µm: deepest=${a.deepest} vs ${expectedSteps} (${ratio.toFixed(3)})`);
ok(a.uniq===400, `covered pixels ${a.uniq} ≈ (2µm/0.1µm)²=400 scaled… `);
console.log('  cube: instr',a.N,'totalSteps',a.total,'passes',a.nPass);

/* write direction: asymmetric tower (tall box + short box) — bottom-up per-layer
   arrays must be the exact mirror of top-down for every column */
const mA=C.parseSTL(cubeSTL(-1,0,-1,1,0,2));   // full-height column
const mB=C.parseSTL(cubeSTL(0,1,-1,1,0,1));    // half-height column
const tower={tris:[...mA.tris,...mB.tris],n:mA.n+mB.n,zmin:0,zmax:2,xmin:-1,xmax:1,ymin:-1,ymax:1};
const rD=C.buildSTLDM(s,tower,0.1,false), rU=C.buildSTLDM(s,tower,0.1,true);
let mirrored=rD.perLayer.size===rU.perLayer.size&&rD.nLayers===rU.nLayers, nCol=0, tall=0, shortc=0;
for(const [key,arrD] of rD.perLayer){
  const arrU=rU.perLayer.get(key); nCol++;
  if(!arrU){mirrored=false;break;}
  for(let k=0;k<rD.nLayers;k++) if(arrD[k]!==arrU[rD.nLayers-1-k]){mirrored=false;break;}
  let zD=0,zU=0;for(let k=0;k<rD.nLayers;k++){if(!arrD[k])zD++;if(!arrU[k])zU++;}
  if(zD===0&&zU===0)tall++; else if(zD>0)shortc++;
}
ok(mirrored&&nCol>0,`bottom-up mirrors top-down per-layer dwells (${nCol} columns)`);
ok(tall>0&&shortc>0,`asymmetric tower exercised: ${tall} full-height, ${shortc} half-height columns`);

/* ASCII STL parse check (tetrahedron) */
const ascii=`solid t
 facet normal 0 0 1
  outer loop
   vertex 0 0 0
   vertex 1 0 0
   vertex 0 1 0
  endloop
 endfacet
endsolid t`;
const buf2=new Uint8Array(Buffer.from(ascii)).buffer;
const m2=C.parseSTL(buf2);
ok(m2.n===1, `ASCII STL parsed (${m2.n} tri)`);

/* chamferDT: 11x11 square → center dist ≈ 5px */
const W=11,mask=new Uint8Array(W*W).fill(0);
for(let j=1;j<W-1;j++)for(let i=1;i<W-1;i++)mask[j*W+i]=1; // 9x9 block
const d=C.chamferDT(mask,W,W);
ok(Math.abs(d[5*W+5]-4.5)<0.6, `chamferDT center ${(d[5*W+5])} ≈ 4.5`);
process.exit(fails?1:0);
