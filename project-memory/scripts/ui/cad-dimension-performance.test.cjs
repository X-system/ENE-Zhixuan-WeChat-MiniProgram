// Reproduce the device report with real 862-region CAD projections, rather
// than synthetic three-line layouts. This is a CPU benchmark, not phone FPS.
const assert=require('node:assert/strict'),{performance}=require('node:perf_hooks');
const layout=require('../../../utils/machine-dimension-layout').layout;
const baseline=require('../cad/dimension-r92/layout-before-r92').layout;
(async()=>{
 const h=await require('./cad-harness.cjs')(),ctx={specValue:'4.9 × 1.3 × 1.8 m'},o=h.model.createTechnicalOptions('dimension','EA',ctx);
 const gl=new Proxy({getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getExtension:()=>null,createTexture:()=>({}),createShader:()=>({}),createBuffer:()=>({}),getUniformLocation:(_,k)=>k},{get:(t,k)=>k in t?t[k]:/^[A-Z0-9_]+$/.test(k)?1:()=>{}});
 const renderer=h.load('utils/machine-3d.js').createMachineRenderer({getContext:()=>gl},{...o,width:361,height:226,dpr:1,consumeMeshes:false,freeView:true,adaptivePan:true,antialias:false,createImage:()=>({width:4,height:4,set src(_){this.onload()}})});
 const frames=[];
 for(const width of [288,361,398]){const height=width===288?234:226;renderer.resize(width,height,1);
  for(let i=0;i<16;i++){
   renderer.setView({yaw:i*Math.PI/8,pitch:Math.sin(i*.63)*.8,zoom:i%4===3?2.5:1,panX:Math.sin(i*.5)*.4,panY:Math.cos(i*.3)*.15});
   const f=renderer.draw('dimension',0,'EA',ctx);assert.ok(f.modelBounds.obstacles.length>800);
   frames.push({f,width,height});
  }
 }
 renderer.dispose();
 // Warm both independent solvers and compare the user-visible result exactly.
 for(const {f,width,height}of frames){const args=[f.measurements,f.modelBounds,width,height];assert.equal(JSON.stringify(layout(...args)),JSON.stringify(baseline(...args)),'performance fix must preserve selected proposal 5 at every tested pose');}
 const times={before:[],after:[]};
 for(let pass=0;pass<2;pass++)for(const {f,width,height}of frames){const args=[f.measurements,f.modelBounds,width,height],order=pass?['after','before']:['before','after'];for(const key of order){const start=performance.now(),result=(key==='before'?baseline:layout)(...args);times[key].push(performance.now()-start);assert.equal(result.length,3);}}
 const stats=Object.fromEntries(Object.entries(times).map(([key,v])=>{v.sort((a,b)=>a-b);return[key,{mean_ms:v.reduce((a,b)=>a+b,0)/v.length,p50_ms:v[Math.floor(v.length*.5)],p95_ms:v[Math.floor(v.length*.95)]}]}));
 assert.ok(stats.after.mean_ms<stats.before.mean_ms*.55,'real-CAD moving-view annotation cost must be reduced by at least 45%: '+JSON.stringify(stats));
 console.log('PASS real CAD drag regression: 48 poses, all three mobile widths, identical footprint rulers/labels, '+JSON.stringify(stats));
})().catch(e=>{console.error(e);process.exitCode=1});
