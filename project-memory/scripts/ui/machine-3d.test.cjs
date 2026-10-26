const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..'),{sceneAt,sceneInfo,ids,meshFactories}=require(path.join(root,'utils/machine-3d'));
for(const make of Object.values(meshFactories)){const a=make();assert.ok(a.length>0&&a.length%18===0);assert.ok(a.every(Number.isFinite));for(let i=3;i<a.length;i+=6)assert.ok(Math.hypot(a[i],a[i+1],a[i+2])>.98,'mesh normal cannot be missing')}
for(const id of ids){const before=sceneAt(id,0),after=sceneAt(id,3);assert.ok(before.nodes.length>10);assert.equal(before.info.parts.length,3);assert.notEqual(before.phase,after.phase);assert.notEqual(JSON.stringify(before.nodes),JSON.stringify(after.nodes),id+' must have visible motion or measurement highlight');for(const n of after.nodes){assert.ok(meshFactories[n.mesh]);assert.ok(n.pos.every(Number.isFinite));assert.ok(n.scale.every(v=>v>0));assert.ok(n.color.every(v=>v>=0&&v<=1))}}
assert.ok(sceneAt('power',0,'MA').nodes.length>sceneAt('power',0,'EA').nodes.length,'dual injection references must change the actual mesh assembly');
const injection0=sceneAt('speed',0).nodes.find(n=>n.mesh==='helix'),injection1=sceneAt('speed',3).nodes.find(n=>n.mesh==='helix');assert.ok(injection1.pos[0]<injection0.pos[0],'screw advances toward the nozzle, not away');
function component({fail=false,paused=false,reducedMotion=false}={}){
 let def,calls=0,disposed=0,frame=0,queryDone;
 const raf=new Map(),canvas={requestAnimationFrame(fn){raf.set(++frame,fn);return frame},cancelAnimationFrame(id){raf.delete(id)}};
 const stub={draw(){calls++;return {phase:0,progress:.3}},resetView(){},orbit(){},dispose(){disposed++}};
 vm.runInNewContext(fs.readFileSync(path.join(root,'components/machine-demo/index.js'),'utf8'),{Component:d=>def=d,Date,wx:{getWindowInfo:()=>({pixelRatio:2})},require:()=>({sceneInfo,createMachineRenderer(){if(fail)throw Error('GPU unavailable');return stub}})});
 const c={...def.methods,properties:{kind:'screw',series:'EA',paused,reducedMotion},data:structuredClone(def.data),setData(d){Object.assign(this.data,d)},createSelectorQuery:()=>({select(){return this},fields(){return this},exec(cb){queryDone=()=>cb([{node:canvas,width:320,height:250}]);}})};
 def.lifetimes.attached.call(c);def.lifetimes.ready.call(c);
 return {c,def,raf,ready(){queryDone()},get calls(){return calls},get disposed(){return disposed}};
}
const t=component();t.ready();assert.equal(t.c.data.ready,true);assert.equal(t.raf.size,1);const calls=t.calls;t.def.pageLifetimes.hide.call(t.c);assert.equal(t.raf.size,0);t.c.draw();assert.equal(t.calls,calls);t.def.pageLifetimes.show.call(t.c);assert.equal(t.raf.size,1);t.c.properties.paused=true;t.def.observers['paused,reducedMotion'].call(t.c);assert.equal(t.raf.size,0);t.c.replay();assert.equal(t.raf.size,0);t.def.lifetimes.detached.call(t.c);assert.equal(t.disposed,1);const count=t.calls;t.c.draw();assert.equal(t.calls,count);
const late=component();late.def.lifetimes.detached.call(late.c);late.ready();assert.equal(late.c.data.ready,false);assert.equal(late.raf.size,0);
for(const options of [{paused:true},{reducedMotion:true}]){const reduced=component(options);reduced.ready();assert.equal(reduced.raf.size,0);assert.equal(reduced.c.data.ready,true)}
const bad=component({fail:true});bad.ready();assert.equal(bad.c.data.failed,true);assert.equal(bad.raf.size,0);
const files=fs.readdirSync(path.join(root,'assets/technical-3d'));assert.ok(files.includes('screw.jpg')&&files.includes('clamp.jpg'));assert.ok(!fs.readFileSync(path.join(root,'utils/machine-3d.js'),'utf8').match(/https?:|fetch\(|wx\.request/));
console.log('PASS 14 real-mesh scenes; finite geometry, correct screw direction, EA/MA distinction, pause, replay, hide, detach, late initialization, GPU fallback, reduced motion');
