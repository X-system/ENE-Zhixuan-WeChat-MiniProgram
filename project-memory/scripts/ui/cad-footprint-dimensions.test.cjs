const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=v=>crypto.createHash('sha256').update(Buffer.from(v.buffer,v.byteOffset,v.byteLength)).digest('hex');
(async()=>{
 const harness=require('./cad-harness.cjs'),{model}=await harness();
 const previous=await harness.runtime({'cad-ea-0/technical.js':fs.readFileSync(path.join(__dirname,'../cad/dimension-r91/technical-before-r91.js'),'utf8')}).load('cad-ea-0/model.js').load();
 const ctx={specValue:'4.9 × 1.3 × 1.8 m'},o=model.createTechnicalOptions('dimension','EA',ctx),old=previous.createTechnicalOptions('dimension','EA',ctx);
 assert.deepEqual(Object.keys(o.meshes),Object.keys(old.meshes));for(const k of Object.keys(o.meshes))assert.equal(sha(o.meshes[k]),sha(old.meshes[k]),'dimension styling cannot alter CAD '+k);
 for(const t of [0,2,5]){
  const s=o.sceneFactory('dimension',t),before=old.sceneFactory('dimension',t);
  assert.equal(JSON.stringify(s.nodes.filter(n=>!n.effect)),JSON.stringify(before.nodes.filter(n=>!n.effect)),'all accepted model parts and cosmetic details retained verbatim');
  const floor=s.nodes.find(n=>n.tag==='dimension-footprint');assert.ok(floor&&floor.effect&&floor.unlit===1);assert.equal(s.nodes.filter(n=>n.tag==='dimension-footprint-edge').length,4);assert.equal(s.nodes.filter(n=>n.tag==='dimension-footprint-corner').length,4);assert.ok(floor.color[0]>.85&&floor.color[1]>.95,'subtle mint reference surface');
  const hull=s.dimensionHull,lo=[0,1,2].map(k=>Math.min(...hull.map(p=>p[k]))),hi=[0,1,2].map(k=>Math.max(...hull.map(p=>p[k])));
  assert.equal(floor.scale[0],hi[0]-lo[0]);assert.equal(floor.scale[2],hi[2]-lo[2]);assert.ok(Math.abs(floor.pos[1]+floor.scale[1]/2-lo[1])<.002,'reference surface immediately below real feet');
  for(const r of s.rulers){assert.ok(r.footprint);assert.equal(r.alternatives.length,({H:1,W:2,L:4})[r.key]);const allowed=r.alternatives.filter(a=>a.groundEdge);assert.equal(allowed.length,r.key==='L'?2:1);for(const a of allowed)if(r.key!=='H'){assert.ok(a.a[1]===lo[1]&&a.b[1]===lo[1],'L/W candidates are ground edges, never the top enclosure');if(r.key==='W')assert.equal(a.a[0],hi[0],'W stays at the front injection end');}else{assert.equal(a.a[0],lo[0],'H must stay at the rear clamping end');assert.equal(a.b[0],lo[0]);assert.equal(a.a[2],hi[2],'H uses the visible rear corner');assert.equal(a.a[1],lo[1]);assert.equal(a.b[1],hi[1],'H retains the entire true vertical span');}}
  assert.equal(s.info.camera.yaw,.62);assert.equal(s.info.camera.pitch,.39);assert.deepEqual(Array.from(s.metrics,m=>m.value),['4.9 m','1.3 m','1.8 m']);
 }
 const {layoutMeasurements}=require('../../../utils/technical-labels'),s=o.sceneFactory('dimension',0),cam=s.info.camera;
 let cases=0,defaults=0;const widths=[288,361,398];
 for(const width of widths){const height=width===288?234:226;
  for(const yaw of [cam.yaw,0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*1.8])for(const pitch of [cam.pitch,-1.4,0,1.4])for(const zoom of [1,2.5]){
   const span=Math.max(s.info.view,s.info.minHeight*width/height)/zoom,project=p=>{const x=(p[0]-cam.center[0])*Math.cos(yaw)-p[2]*Math.sin(yaw),z=(p[0]-cam.center[0])*Math.sin(yaw)+p[2]*Math.cos(yaw),y=(p[1]-cam.center[1])*Math.cos(pitch)-z*Math.sin(pitch);return {x:50+x/span*100,y:50-y/span*width/height*100};};
   const outline=s.dimensionHull.map(project),rulers=s.rulers.map(r=>({...r,alternatives:r.alternatives.map(a=>{const pa=project(a.a),pb=project(a.b);return {...a,a:pa,b:pb,anchors:[pa,pb],foreshortening:Math.hypot((pa.x-pb.x)*width/100,(pa.y-pb.y)*height/100)/(Math.hypot(...a.a.map((v,i)=>v-a.b[i]))*width/span)};})}));
   const out=layoutMeasurements(rulers,{outline},width,height);assert.deepEqual(Array.from(out,r=>r.key),['L','W','H']);
   for(const r of out){assert.ok(r.text.includes(({L:'4.9',W:'1.3',H:'1.8'})[r.key]));assert.equal(r.fontSize,13);assert.ok(r.textBox.l>=0&&r.textBox.r<=width&&r.textBox.t>=0&&r.textBox.b<=height);if(!r.depth){const main=r.segments[0],a=r.arrowheads;assert.equal(a.length,2);assert.ok(Math.abs(Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)-main.length)<1e-6,'arrow tips retain the physical projected span');}}
   if(yaw===cam.yaw&&pitch===cam.pitch&&zoom===1){assert.ok(out.every(r=>!r.depth),'selected default must show three actual rulers, not a fallback legend');assert.ok(Math.abs(out.find(r=>r.key==='H').angle)===90);defaults++;}cases++;
  }
 }
 // Exercise the actual renderer's projection, responsive margin and region cache.
 const gl=new Proxy({getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getExtension:()=>null,
  createTexture:()=>({}),createShader:()=>({}),createBuffer:()=>({}),getUniformLocation:(_,k)=>k},{get:(t,k)=>k in t?t[k]:/^[A-Z0-9_]+$/.test(k)?1:()=>{}});
 const runtime=harness.runtime(),render=runtime.load('utils/machine-3d.js').createMachineRenderer({getContext:()=>gl},{...o,width:361,height:226,dpr:1,consumeMeshes:false,freeView:true,adaptivePan:true,antialias:false,
  createImage:()=>({width:4,height:4,set src(_){this.onload();}})});
 const a=render.draw('dimension',0,'EA',ctx),b=render.draw('dimension',1,'EA',ctx);assert.strictEqual(a.modelBounds.obstacles,b.modelBounds.obstacles,'static dimension frames reuse projected part regions');
 assert.ok(a.modelBounds.obstacles.length>800);
 let catalogDefaults=0;for(const width of widths){const height=width===288?234:226;render.resize(width,height,1);render.resetView();for(const machine of require('../../../utils/data').machines){const value=machine.specs.find(s=>s[2]==='dimension')[1],frame=render.draw('dimension',0,machine.series,{specValue:value}),shown=layoutMeasurements(frame.measurements,frame.modelBounds,width,height);assert.ok(shown.every(r=>!r.depth),'production default must retain all three real rulers at width '+width+' / '+machine.name);assert.ok(shown.find(r=>r.key==='H').x<width/2,'H must appear at the left rear');const W=shown.find(r=>r.key==='W'),main=W.segments[0];assert.ok(W.x>width/2,'W must stay at the right front, away from H');assert.ok(W.y>main.y+Math.sin(main.angle*Math.PI/180)*main.length/2,'W text stays below its ruler, clear of the machine');catalogDefaults++;}}
 render.orbit(20,0);assert.notStrictEqual(render.draw('dimension',0,'EA',ctx).modelBounds.obstacles,a.modelBounds.obstacles,'view changes refresh projection');render.dispose();
 const wxml=fs.readFileSync(path.join(__dirname,'../../../components/machine-demo/index.wxml'),'utf8');assert.match(wxml,/measure\.arrowheads/);
 console.log('PASS selected footprint: unchanged accepted CAD buffers/parts; actual ground footprint and four corners; L/W ground-only edges and rear upright H; '+cases+' helper projections and '+catalogDefaults+' fixed catalog defaults across three mobile widths');
})().catch(e=>{console.error(e);process.exitCode=1});
