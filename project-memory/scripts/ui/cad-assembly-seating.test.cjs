const assert=require('node:assert/strict');
(async()=>{
 const harness=require('./cad-harness.cjs'),{model}=await harness(),raw=await harness.runtime({'cad-ea-0/assembly.js':'module.exports={groups:g=>g,finishMesh(){},injectionOffset:0}'}).load('cad-ea-0/model.js').load();
 const bounds=(api,id)=>{const g=api.build([{key:'part',ids:[id]}]),lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const n of g.nodes)for(let i=0;i<g.meshes[n.mesh].length;i+=6)for(let k=0;k<3;k++){const v=g.meshes[n.mesh][i+k]+n.pos[k];lo[k]=Math.min(lo[k],v);hi[k]=Math.max(hi[k],v);}return {lo,hi};};
 const near=(a,b)=>assert.ok(Math.abs(a-b)<2e-6,`${a} != ${b}`),delta=bounds(model,1037).lo[0]-bounds(raw,1037).lo[0];
 near(bounds(model,1037).lo[0]-bounds(model,418).lo[0],.012);assert.ok(delta<.34&&delta>.3);
 for(const id of [848,849,850,1097,1098,1099,1120,1121])assert.deepEqual(bounds(model,id),bounds(raw,id),'mount/rail cannot move with the carriage');
 for(const id of [852,1117]){const a=bounds(raw,id),b=bounds(model,id);near(a.lo[0],b.lo[0]);near(a.hi[0]+delta,b.hi[0]);for(const k of [1,2]){near(a.lo[k],b.lo[k]);near(a.hi[k],b.hi[k]);}}
 for(const [anchor,shaft,cap]of [[850,852,851],[1099,1117,881]]){const a=bounds(model,anchor),b=bounds(model,shaft),c=bounds(model,cap);assert.ok(b.lo[0]<a.hi[0]&&b.hi[0]>=c.lo[0]-1e-6,'no open gap in the telescopic rod');}
 for(const id of [896,899])assert.ok(Math.abs(bounds(model,id).lo[1]-bounds(model,1115).hi[1])<2e-5,'clip seats within source quantization precision');
 // Measure the dominant central mounting plane, ignoring feet and peripheral bosses.
 function face(id){const g=raw.build([{key:'face',ids:[id]}]),areas=new Map();for(const n of g.nodes){const v=g.meshes[n.mesh];for(let i=0;i<v.length;i+=18){const x=[v[i],v[i+6],v[i+12]],y=(v[i+1]+v[i+7]+v[i+13])/3,z=(v[i+2]+v[i+8]+v[i+14])/3;if(Math.max(...x)-Math.min(...x)>1e-5||y<.75||y>1.5||Math.abs(z)>.55)continue;const area=Math.abs((v[i+7]-v[i+1])*(v[i+14]-v[i+2])-(v[i+8]-v[i+2])*(v[i+13]-v[i+1]))/2;areas.set(x[0],(areas.get(x[0])||0)+area);}}return [...areas].sort((a,b)=>b[1]-a[1])[0][0];}
 const movingFace=face(312),fixedFace=face(418);near(movingFace,-.8363683819770813);near(fixedFace,.2753983438014984);
 for(const values of ['180–560 mm','150–400 mm','300–850 mm']){const o=model.createTechnicalOptions('mold','EA',{specValue:values}),s=o.sceneFactory('mold',0),nums=values.match(/\d+/g).map(Number);for(let i=0;i<2;i++){const block=s.nodes.find(n=>n.tag==='installation-space'&&Math.abs(n.scale[0]-nums[i]/500)<1e-6),moving=s.nodes.find(n=>n.tag===(i?'movingB':'movingA'));near(block.pos[0]-block.scale[0]/2,movingFace+moving.pos[0]);near(block.pos[0]+block.scale[0]/2,fixedFace);}}
 const power=model.createTechnicalOptions('power','EA'),dimension=model.createTechnicalOptions('dimension','EA',{specValue:'4.9 × 1.3 × 1.8 m'});
 for(const [time,cover,active]of [[.5,'electricalCover','electrical'],[3,'driveCover','drive'],[6,'heatCover','heaters']]){const s=power.sceneFactory('power',time);for(const n of s.nodes.filter(n=>!n.effect)){if(n.tag===cover||n.tag==='window')assert.ok(n.opacity<.2);else assert.equal(n.opacity,1,'inactive exterior and structure stay opaque');if(n.tag===active)assert.ok(n.emission>.2);}}
 for(const [time,key]of [[.5,'L'],[3,'W'],[6,'H']]){const s=dimension.sceneFactory('dimension',time);assert.deepEqual(Array.from(s.rulers.filter(r=>r.active),r=>r.key),[key]);assert.equal(s.metrics.length,3);}
 console.log('PASS independent assembly seating: minimum nozzle clearance, fixed mounts/rails, connected silver shafts, seated hood clips, actual mold planes, selective power transparency and one active dimension');
})().catch(e=>{console.error(e);process.exitCode=1});
