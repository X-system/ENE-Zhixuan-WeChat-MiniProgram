const assert=require('node:assert/strict');
(async()=>{
 const {model}=await require('./cad-harness.cjs')(),options=model.createOptions(),scene=options.sceneFactory(),source=scene.nodes.filter(n=>!n.cosmetic),finish=scene.nodes.filter(n=>n.cosmetic),allIds=new Set(source.flatMap(n=>n.sourcePartIds));
 assert.equal(model.header.primitiveCount,1130);assert.equal(allIds.size,855);
 for(let i=520;i<=789;i++){assert.ok(model.header.primitives.some(p=>p.id===i));assert.ok(!allIds.has(i),'overlaid alternative assembly is retained but not displayed twice')}
 for(const i of [122,127,139,1128,1129])assert.ok(!allIds.has(i),'old cutout lettering does not clip full alpha artwork');
 const logos=finish.filter(n=>n.texture==='logo');assert.equal(logos.length,2);for(const n of logos){assert.equal(n.mesh,'panel');assert.ok(Math.abs(n.scale[0]/n.scale[1]-4493/1396)<1e-12);assert.deepEqual(Array.from(n.uv),[0,0,1,1]);assert.equal(n.unlit,1)}
 assert.ok(source.some(n=>n.surface===1&&n.sourcePartIds.includes(804)));assert.ok(source.some(n=>n.sourcePartIds.includes(1115)&&n.color[1]>.7));assert.equal(finish.filter(n=>n.texture==='finish').length,4);
 assert.ok(options.environmentTexture.endsWith('/studio-env.jpg'));assert.ok(options.fragmentSource.includes('uHasEnv'));assert.ok(options.meshes['photo-tread'].every(Number.isFinite));
 for(const kind of ['power','dimension','weight']){const o=model.createTechnicalOptions(kind,'EA'),s=o.sceneFactory(kind,1,'EA',{});assert.ok(s.nodes.some(n=>n.cosmetic&&n.texture==='logo'));assert.equal(o.textureSources.logo,options.textureSources.logo);}
 assert.ok(source.filter(n=>n.texture==='details').every(n=>n.detailWarp===1));assert.ok(finish.filter(n=>n.tag==='rectified-warning').every(n=>n.detailWarp===2&&n.uvTop.length===4&&n.uvBottom.length===4));
 const disc=finish.find(n=>n.tag==='isolator-disc'),handle=finish.find(n=>n.tag==='isolator-handle');assert.equal(disc.pos[0],handle.pos[0]);assert.equal(disc.pos[1],handle.pos[1]);assert.ok(handle.pos[2]>disc.pos[2]);const isolatorFace=finish.find(n=>n.tag==='isolator-face'),cabinet=model.build([{key:'cabinet-seat',ids:[133]}]);let outer=-Infinity;for(const v of Object.values(cabinet.meshes))for(let i=0;i<v.length;i+=6)outer=Math.max(outer,v[i+2]);assert.ok(Math.abs(isolatorFace.pos[2]-isolatorFace.scale[2]/2-outer)<.0001,'yellow base seats on the actual cabinet door, without floating');assert.ok(Math.abs(disc.pos[2]-disc.scale[0]/2-(isolatorFace.pos[2]+isolatorFace.scale[2]/2))<.0001,'rotary handle assembly seats on the face');
 for(const n of source.filter(n=>n.cleanOuterPanel)){const v=options.meshes[n.mesh];for(let i=0;i<v.length;i+=18){const a=[v[i+6]-v[i],v[i+7]-v[i+1],v[i+8]-v[i+2]],b=[v[i+12]-v[i],v[i+13]-v[i+1],v[i+14]-v[i+2]],normal=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];if(Math.abs(normal[2])>=Math.hypot(...normal)*.9)for(let j=i;j<i+18;j+=6)assert.ok(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<1e-5)}}
 // The nozzle seats inside the fixed-platen bore, behind its mold-side face.
 const single=id=>{const raw=model.build([{key:'measured',ids:[id]}]);let lo=Infinity,hi=-Infinity;for(const n of raw.nodes)for(let i=0;i<raw.meshes[n.mesh].length;i+=6){const x=raw.meshes[n.mesh][i]+n.pos[0];lo=Math.min(lo,x);hi=Math.max(hi,x)}return {lo,hi}};
 const nozzle=single(1037),platen=single(418);assert.ok(nozzle.lo>platen.lo&&nozzle.lo<platen.lo+.02,'tip stays out of the mold cavity without retracting behind the entire casting');
 const originalNozzle=-.028537875041365623,shift=nozzle.lo-originalNozzle;assert.ok(shift>.30&&shift<.34);
 const mounts=[848,849,850,1097,1098,1099],rails=[1120,1121],shafts=[852,1117],clips=[896,897,898,899,900,901,902,903];
 for(const n of source.filter(n=>!n.effect&&n.sourcePartIds.some(id=>id>=816&&id<=1121))){
  const role=n.mechanicalRole,ids=n.sourcePartIds;
  const head=role==='piston-head',mount=role==='platen-mount-seated';
  const fixed=ids.every(id=>id<816||id>1121||mounts.includes(id)||rails.includes(id)||clips.includes(id)||shafts.includes(id)||[851,881,827,860].includes(id));
  const expected=mount?(.7154569625854492-.8754233717918396):head?.18:fixed?0:shift;
  assert.ok(Math.abs(n.pos[0]-expected)<1e-6,'approved rigid assembly installation offset '+role);
  if(role?.startsWith('fixed-extension')||role==='travel-cylinder-body'||head){assert.equal(n.material,'paint');assert.ok(n.color[0]>.4&&n.color[0]<.55);}
  if(role==='steel-piston'){assert.equal(n.material,'steel');assert.ok(n.color[0]>.8);assert.equal(n.carriageTravel,false);}
  if(role==='review-motor'){assert.equal(n.material,'paint');assert.ok(n.color[0]>=.5);}
  if(ids.every(id=>clips.includes(id)))assert.equal(n.pos[1],0);
 }
 assert.ok(single(1120).hi<single(133).hi,'rail remains within the cabinet');
 console.log('PASS full ENE front/rear decals without clipping/mirroring, original CAD retained, coherent assembly, actual body finish and shared whole-machine appearance');
})().catch(e=>{console.error(e);process.exitCode=1});
