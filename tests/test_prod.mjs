import path from 'path';
const REF=path.join(import.meta.dirname,'ref');
import fs from 'fs'; import vm from 'vm';
const html=fs.readFileSync('/Users/sez/git/fib-o-matic/index.html','utf8');
vm.runInNewContext(html.match(/<script>\s*"use strict";([\s\S]*?)<\/script>/)[1], globalThis);
const C=globalThis.CORE;
let fails=0; const ok=(c,m)=>{console.log((c?'PASS':'FAIL')+'  '+m); if(!c)fails++;};
const s=C.makeSetup({mu:7.5e-6,I_B:9.4,ds:0.1,zoom:3500,tf:207200,bits:16,tr:100});
for(const [type,p,dz,ref] of [['circle',[5,1],0.05,'ref_circle'],['cone',[0,1,2,0.8],0.1,'ref_cone']]){
  const S=C.SHAPES[type];
  const scan=C.scanSpiral(s,0,0,S.extent(p),true);
  const ls=C.depthToSteps(s,dz);
  const pl=C.perLayerFromScan(s,scan,(x,y)=>S.q(p,x,y),ls);
  const gen=C.generateStream(s,null,scan,ls,pl.perLayer,pl.nLayers);
  const st=C.makeStream(type,s,gen);
  const expected=fs.readFileSync(`${REF}/${ref}.str`,'utf8')
    .replace(/^(\d+ \d+ )(\d+)/gm,(_,prefix,y)=>prefix+(65535-Number(y)));
  ok(C.streamTextPart(st,0)===expected,
     `${type}: production export matches the pyMPSG reference with Y mirrored`);
}
process.exit(fails?1:0);
