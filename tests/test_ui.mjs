import path from 'path';
const REF=path.join(import.meta.dirname,'ref');
/* headless DOM smoke test: run the UI script with stubs, pick an image, generate */
import fs from 'fs'; import vm from 'vm';
const html=fs.readFileSync('/Users/sez/git/fib-o-matic/index.html','utf8');
const blocks=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];

const mkCtx=cv=>({canvas:cv,drawImage(){},
  getImageData:(x,y,w,h)=>{const d=new Uint8Array(w*h*4);d.fill(200);for(let i=3;d.length>i;i+=4)d[i]=255;return{data:d};},
  createImageData:(w,h)=>({data:new Uint8Array(w*h*4)}),putImageData(){},fillRect(){},fillText(){},
  beginPath(){},stroke(){},moveTo(){},lineTo(){},arc(){},fill(){},save(){},restore(){},translate(){},
  scale(){},setLineDash(){},strokeRect(){},closePath(){},clearRect(){},
  measureText:()=>({width:30,actualBoundingBoxAscent:70,actualBoundingBoxDescent:20}),
  font:'',fillStyle:'',strokeStyle:'',lineWidth:1,globalAlpha:1,shadowBlur:0,shadowColor:'',lineJoin:'',lineCap:'',imageSmoothingEnabled:true});
function mkEl(tag='div'){
  const el={tag,style:{},dataset:{},listeners:{},
    classList:{_s:new Set(),add(c){this._s.add(c)},remove(c){this._s.delete(c)},
      toggle(c,v){v?this._s.add(c):this._s.delete(c)}},
    addEventListener(t,fn){(el.listeners[t]||(el.listeners[t]=[])).push(fn)},
    dispatch(t,ev){(el.listeners[t]||[]).forEach(f=>f(Object.assign({target:el,preventDefault(){}},ev)))},
    click(){if(el.onclick)el.onclick({});el.dispatch('click')},
    appendChild(c){return c},getContext(){return mkCtx(el)},
    getBoundingClientRect(){return{width:900,height:700,left:0,top:0}},
    querySelector(){return mkEl()},
    textContent:'',innerHTML:'',value:'',files:[],checked:false,src:'',width:0,height:0,
    toDataURL(){return 'data:,'}};
  Object.defineProperty(el,'parentElement',{value:null,writable:true});
  return el;}

const els={};
const tabsBtns=['gen','view'].map(t=>{const b=mkEl('button');b.dataset.tab=t;return b});
const genBtns=['shape','text','image','stl'].map(g=>{const b=mkEl('button');b.dataset.g=g;return b});
genBtns[0].classList.add('on');            // 'shape' active initially
tabsBtns[0].classList.add('on');
const document={
  getElementById:id=>els[id]||(els[id]=mkEl()),
  createElement:t=>mkEl(t),
  querySelectorAll:sel=>sel==='#maintabs button'?tabsBtns:sel==='#gentabs button'?genBtns:[],
  querySelector:sel=>{
    if(sel==='#gentabs button.on')return genBtns.find(b=>b.classList._s.has('on'))||genBtns[0];
    if(sel==='#maintabs button[data-tab=gen]')return tabsBtns[0];
    if(sel==='#maintabs button[data-tab=view]')return tabsBtns[1];
    if(sel==='#gentabs button[data-g=image]')return genBtns[2];
    if(sel==='#gentabs button[data-g=stl]')return genBtns[3];
    return mkEl();},
  addEventListener(){},body:mkEl()};

// machine input defaults (as in the real page)
Object.assign(els,{m_mu:(()=>{const e=mkEl();e.value='7.5e-6';return e})()});
for(const [id,v] of Object.entries({m_IB:'9.4',m_ds:'0.1',m_zoom:'3500',m_tf:'207200',m_bits:'16',m_tr:'100',
  g_dz:'0.05',i_res:'256',i_lo:'0',i_hi:'255',i_gamma:'50',i_size:'20',i_d1:'0.5',i_d2:'2',
  o_scale:'1',g_scan:'serp',t_px:'0.05',t_h:'10',t_mode:'2d',t_d1:'0.5',t_d2:'0.5',t_thr:'128',t_style:'',
  s_type:'circle',s_v1:'5',s_v2:'1',s_v3:'0',s_v4:'0',v_mode:'total',v_slice:'0',a_speed:'60',a_trail:'67',a_scrub:'0'}))
  {els[id]||(els[id]=mkEl());els[id].value=v;}
els['cv']=els['cv']||mkEl();els['cv'].parentElement=mkEl();
els['g_scan'].value='serp';els['i_mode']=els['i_mode']||mkEl();els['i_mode'].value='2d';

class Image_{constructor(){this.naturalWidth=0;this.naturalHeight=0;}
  set src(v){this._src=v;setTimeout(()=>{this.naturalWidth=300;this.naturalHeight=100;this.onload&&this.onload();},5);}}
const winListeners={};
let downloadedBlob;
const ctxObj={document,Image:Image_,console,Math,Date,Promise,Set,Map,Object,Array,JSON,Number,String,
  Uint8Array,Uint16Array,Uint32Array,Int32Array,Float32Array,Float64Array,ArrayBuffer,DataView,TextDecoder,
  URL:{createObjectURL:blob=>{downloadedBlob=blob;return 'blob:x';},revokeObjectURL(){}},Blob,
  performance:{now:()=>Date.now()},requestAnimationFrame:()=>0,cancelAnimationFrame(){},
  ResizeObserver:class{observe(){}},getComputedStyle:()=>({fontFamily:'sans-serif'}),
  setTimeout,clearTimeout,parseInt,parseFloat,isNaN,isFinite,RegExp,Error,TypeError,
  addEventListener:(t,f)=>{(winListeners[t]||(winListeners[t]=[])).push(f)},
};
ctxObj.window=ctxObj;
vm.createContext(ctxObj);
vm.runInContext(blocks[0][1],ctxObj);   // core
vm.runInContext(blocks[1][1],ctxObj);   // UI

let fails=0;const ok=(c,m)=>{console.log((c?'PASS':'FAIL')+'  '+m);if(!c)fails++;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

(async()=>{
  // 1. pick an image via the file input change event
  els['i_file'].files=[{name:'x.png',type:'image/png'}];
  els['i_file'].dispatch('change');
  await sleep(60);
  ok(/300×100/.test(els['i_info'].textContent||''),
     `image load completes: i_info="${els['i_info'].textContent||'(empty)'}"`);

  // 2. switch to Image subtab and generate
  genBtns[2].click();
  els['g_go'].dispatch('click');
  await sleep(30);
  const err=els['g_err'].textContent||'';
  ok(err==='', `generate succeeds (g_err="${err}")`);
  ok(els['v_dl'].style.display==='' , 'download button shown after generate');
  const nmImg=vm.runInContext('stream.name',ctxObj);
  ok(nmImg==='x',`image stream name from file (got "${nmImg}", want "x")`);

  // 3. drop an image file onto the window
  els['i_info'].textContent='';
  if(winListeners.drop)
    winListeners.drop[0]({preventDefault(){},dataTransfer:{files:[{name:'y.png',type:'image/png'}]}});
  await sleep(60);
  ok(/y\.png/.test(els['i_info'].textContent||''),
     `drag&drop routes image: i_info="${els['i_info'].textContent||'(empty)'}"`);

  // 4. generate with default shape tab (regression: no OOM path)
  genBtns[0].click();
  els['g_go'].dispatch('click');
  await sleep(50);
  ok((els['g_err'].textContent||'')==='','shape generate works');
  const nmShape=vm.runInContext('stream.name',ctxObj);
  ok(nmShape==='circle_5_1',`shape stream name from type+params (got "${nmShape}", want "circle_5_1")`);

  // 5. download the shape and reopen it through the viewer
  const previewY=vm.runInContext('stream.Y.slice()',ctxObj);
  await els['v_dl'].onclick();
  ctxObj.exportedFile={name:'circle_5_1.str',text:()=>downloadedBlob.text()};
  await vm.runInContext('openFile(exportedFile)',ctxObj);
  const reopened=vm.runInContext('stream',ctxObj);
  ok(reopened.name==='circle_5_1.str'&&previewY.length>0&&reopened.Y.length===previewY.length&&
    reopened.Y.every((y,i)=>y===previewY[i]), 'reopening the download restores the original preview coordinates');
  process.exit(fails?1:0);
})();
