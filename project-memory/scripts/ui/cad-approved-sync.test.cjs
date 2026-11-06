// Independent reference: signatures generated from the user-accepted R88 HTML.
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const reference=require('../cad/review-r89/accepted-r88.json');
const digest=x=>crypto.createHash('sha256').update(x).digest('hex');
function signature(o,kind,ctx={}){
 const meshes=Object.keys(o.meshes).sort().map(k=>[k,digest(Buffer.from(o.meshes[k].buffer,o.meshes[k].byteOffset,o.meshes[k].byteLength))]);
 const frames=[0,2,5].map(t=>o.sceneFactory(kind,t,'EA',ctx));
 return {meshCount:meshes.length,meshes:digest(JSON.stringify(meshes)),frames:digest(JSON.stringify(frames))};
}
(async()=>{
 const harness=require('./cad-harness.cjs'),{model}=await harness();
 let reviewed;
 for(const inspectShell of [false,true]){
  const o=model.createOptions({inspectShell});
  assert.deepEqual(signature(o,'review'),reference.cases[inspectShell?'whole-shell':'whole'],'whole machine must equal accepted R88 positions, normals, materials and motion');
  if(inspectShell)reviewed=o;
 }
 for(const kind of ['clamp','spacing','speed','stroke','clamp-stroke','mold','ejector','power','heat','dimension','weight','screw','material']){
  const o=model.createTechnicalOptions(kind,'EA',reference.ctx);
  const actual=signature(o,kind,reference.ctx),expected=reference.cases[kind];if(kind==='dimension'){assert.equal(actual.meshCount,expected.meshCount);assert.equal(actual.meshes,expected.meshes,'R91 changes only dimension framing, ground and annotations; accepted CAD mesh buffers stay exact');}else assert.deepEqual(actual,expected,kind+' must use the accepted shared CAD, with original teaching behavior');
 }
 const bounds=(nodes,id)=>{
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const n of nodes)for(const r of n.partRuns||[])if(r.id===id){const v=reviewed.meshes[n.mesh];for(let j=r.first*6;j<(r.first+r.count)*6;j+=6)for(let k=0;k<3;k++){const x=v[j+k]+n.pos[k];lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);}}
  assert.ok(lo.every(Number.isFinite),'part '+id+' exists');return {lo,hi};
 };
 const initial=reviewed.sceneFactory('review',0,'EA',{carriageTravel:0}),fixedIds=[826,827,829,830,859,860,862,863,852,1117,851,881,848,849,850,1097,1098,1099,896,897,898,899,900,901,902,903,1120,1121];
 const rest=Object.fromEntries(fixedIds.map(id=>[id,bounds(initial.nodes,id)]));
 for(const travel of [0,.09,.18,.27,.36]){
  const s=reviewed.sceneFactory('review',0,'EA',{carriageTravel:travel});
  for(const id of fixedIds)assert.deepEqual(bounds(s.nodes,id),rest[id],'stationary piston/extension/guard/rail '+id);
  for(const [headId,rodId,glandId,capId,seals]of [[826,827,828,820,[829,830]],[859,860,861,853,[862,863]]]){
   const head=bounds(s.nodes,headId),rod=bounds(s.nodes,rodId),gland=bounds(s.nodes,glandId),cap=bounds(s.nodes,capId);
   assert.ok(Math.abs(head.hi[0]-rod.hi[0])<2e-5,'piston head seats on its steel rod');
   assert.ok(gland.hi[0]<head.lo[0]&&head.hi[0]<cap.lo[0],'piston clears both ends of the moving cylinder');
   for(const id of seals){const seal=bounds(s.nodes,id);assert.ok(seal.lo[0]>=head.lo[0]-2e-5&&seal.hi[0]<=head.hi[0]+2e-5,'seal remains on head');}
  }
 }
 // Repeat the surface audit against identical geometry with only normal repair disabled.
 const old=await harness.runtime({'cad-ea-0/surface-normals.js':'module.exports={finish(){}}'}).load('cad-ea-0/model.js').load();
 const before=old.createOptions({inspectShell:true});
 let triangles=0,parts=new Set(),oldErr=0,newErr=0,capOld=0,capNew=0,maxAO=0;
 for(const n of initial.nodes){
  if(!n.partRuns)continue;
  const a=before.meshes[n.mesh],b=reviewed.meshes[n.mesh];assert.equal(a.length,b.length);
  for(let j=0;j<a.length;j+=6){for(let k=0;k<3;k++)assert.equal(a[j+k],b[j+k],'surface repair preserves CAD positions');maxAO=Math.max(maxAO,Math.abs(Math.hypot(a[j+3],a[j+4],a[j+5])-Math.hypot(b[j+3],b[j+4],b[j+5])));}
  for(const r of n.partRuns){parts.add(r.id);triangles+=r.count/3;
   for(let i=r.first*6;i<(r.first+r.count)*6;i+=18){
    const x=a[i+6]-a[i],y=a[i+7]-a[i+1],z=a[i+8]-a[i+2],u=a[i+12]-a[i],p=a[i+13]-a[i+1],q=a[i+14]-a[i+2],nx=y*q-z*p,ny=z*u-x*q,nz=x*p-y*u,size=Math.hypot(nx,ny,nz);
    if(size<1e-12)continue;
    const bad=v=>[i+3,i+9,i+15].some(j=>Math.abs(nx*v[j]+ny*v[j+1]+nz*v[j+2])<Math.SQRT1_2*size*Math.hypot(v[j],v[j+1],v[j+2]));
    if(bad(a)){oldErr++;if(r.id===1080)capOld++;}if(bad(b)){newErr++;if(r.id===1080)capNew++;}
   }
  }
 }
 assert.equal(parts.size,855);assert.equal(triangles,551012);assert.ok(oldErr>30000&&capOld>200);assert.equal(newErr,0);assert.equal(capNew,0);assert.ok(maxAO<1e-6);
 console.log('PASS accepted R88 parity: 2 whole-machine views + 13 parameter scenes; both seated piston heads through 5 poses; 855 parts / 551012 triangles unchanged; grazing normals '+oldErr+' → '+newErr+', cap '+capOld+' → '+capNew+', max AO delta '+maxAO);
})().catch(e=>{console.error(e);process.exitCode=1;});
