// Real decoded CAD parts and independently transformed source-joint checks.
const assert=require('node:assert/strict');
(async()=>{
 const {model}=await require('./cad-harness.cjs')(),kinds=['clamp','spacing','speed','stroke','clamp-stroke','mold','ejector','power','heat','dimension','weight','screw','material'];
 const ctx={specValue:'1680 kN',diameter:38},options={},graphs=[];
 const copy=v=>structuredClone(v),node=(s,t)=>s.nodes.find(n=>n.tag===t),near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`),pose=(k,t,c=ctx)=>copy(options[k].sceneFactory(k,t,'EA',c));
 for(const k of kinds){const o=options[k]=model.createTechnicalOptions(k,'EA',ctx),s=pose(k,2);
  assert.equal(o.cadStats.geometryOrigin,'original_CAD002');assert.equal(o.cadStats.sourceModel,'EA');assert.equal(o.consumeMeshes,true);assert.ok(o.cadStats.sourcePartIds.length>0);
  assert.equal(s.info.parts.length,3);for(const n of s.nodes){assert.ok(n.pos.every(Number.isFinite));assert.ok(n.rot.every(Number.isFinite));assert.ok(n.scale.every(x=>x>0&&Number.isFinite(x)));assert.ok(n.color.every(x=>x>=0&&x<=1));
   if(!n.effect){assert.ok(n.sourcePartIds.length>0);assert.ok(o.meshes[n.mesh] instanceof Float32Array);assert.ok(n.sourcePartIds.every(id=>model.header.primitives.some(p=>p.id===id)),'real source primitive identity');}}
  graphs.push(JSON.stringify({ids:Array.from(o.cadStats.sourcePartIds),rulers:s.rulers,effects:s.nodes.filter(n=>n.effect)}));
  const ma=o.sceneFactory(k,2,'MA',ctx);assert.match(ma.note,/EA.*MA/,'MA reference geometry is disclosed');
 }
 assert.equal(new Set(graphs).size,kinds.length,'independent instructional composition for each parameter');
 for(const target of [1180,1680,11800]){let old=0;for(const t of [0,.5,1.4,1.551,1.7,1.9,2.2,2.5,2.81,5]){const s=pose('clamp',t,{specValue:target+' kN'}),a=node(s,'moving'),b=node(s,'fixed'),force=s.pins.find(p=>p.kind==='force');
   assert.deepEqual(a.color,b.color);if(t<1.55){assert.equal(force,undefined);assert.ok(node(s,'moving').pos[0]<-.001)}else{const f=parseInt(force.text);assert.ok(f>=old&&f<=target);old=f;near(a.pos[0],0);if(t>2.8){assert.equal(f,target);assert.ok(a.color[0]>.9&&a.color[1]<.1)}}
   assert.ok(node(s,'movingSupport').color[1]>.1,'support hardware is not the red force face');
   const planes=s.nodes.filter(n=>n.tag==='contact-reference-plane');if(t>=1.55)near(planes[0].pos[0],planes[1].pos[0]);
 }}
 // Independent rigid transformations of the measured source CAD pivot centres.
 const cv=([y,z])=>[-2*(z-2.41271966991411),(y+.08)*2-1.2,-.005],P={a:cv([.7575,3.816]),m:cv([.805,3.2009]),k:cv([.7826,3.5502]),b:cv([.8261,3.6427]),h:cv([.91,3.6435])},mirror=p=>[p[0],2*1.13-p[1],p[2]];
 function tx(n,p){const a=n.rot[2],x=p[0]-n.initial.pos[0],y=p[1]-n.initial.pos[1];return [x*Math.cos(a)-y*Math.sin(a)+n.pos[0],x*Math.sin(a)+y*Math.cos(a)+n.pos[1],p[2]-n.initial.pos[2]+n.pos[2]]}
 const joined=(a,b)=>a.forEach((x,i)=>near(x,b[i]));
 for(const kind of ['clamp','clamp-stroke'])for(let t=0;t<9.5;t+=.1){const s=pose(kind,t);assert.ok(s.rig.feasible);for(const side of ['Lower','Upper']){const p=side==='Upper'?Object.fromEntries(Object.entries(P).map(([k,v])=>[k,mirror(v)])):P,front=node(s,'front'+side),rear=node(s,'rear'+side),cross=node(s,'cross'+side),knee=node(s,'knee'+side);
  joined(tx(front,p.k),tx(rear,p.k));joined(tx(front,p.k),knee.pos);joined(tx(rear,p.b),tx(cross,p.b));joined(tx(front,p.m),tx(node(s,'moving'),p.m));joined(tx(rear,p.a),tx(node(s,'rear'),p.a));joined(tx(cross,p.h),tx(node(s,'head'),p.h));
  for(const n of [front,rear,cross])assert.deepEqual(n.scale,[1,1,1],'no stretching CAD links');}}
 const early=pose('clamp-stroke',0),opened=pose('clamp-stroke',3.8),adjusted=pose('clamp-stroke',8.6);near(node(early,'rear').pos[0],node(opened,'rear').pos[0]);assert.ok(node(early,'moving').pos[0]-node(opened,'moving').pos[0]>.55);assert.ok(node(opened,'rear').pos[0]-node(adjusted,'rear').pos[0]>.23);near(node(early,'fixed').pos[0],node(adjusted,'fixed').pos[0]);
 const sp=pose('spacing',2,{specValue:'470 × 470 mm'}),W=sp.rulers.find(r=>r.key==='W'),H=sp.rulers.find(r=>r.key==='H');near(W.b[2]-W.a[2],.94);near(H.b[1]-H.a[1],.94);
 // Tangent coordinates from the four original D80 rods (CAD X=-.21/.34,Y=.81/1.36).
 near(W.a[2],(-.21+.04-.0675)*2);near(W.b[2],(.34-.04-.0675)*2);near(H.a[1],(.81+.04+.08)*2-1.2);near(H.b[1],(1.36-.04+.08)*2-1.2);
 near(node(pose('speed',1.05),'screw').pos[0]-node(pose('speed',1.21),'screw').pos[0],.24);assert.equal(pose('speed',.4).nodes.filter(n=>n.tag==='molten-plastic').length,0);assert.ok(pose('speed',1.22).nodes.some(n=>n.tag==='melt-jet'));
 const st0=pose('stroke',0,{specValue:'225 mm'}),st1=pose('stroke',5.3,{specValue:'225 mm'});assert.deepEqual(st0.rulers,st1.rulers);near(node(st0,'screw').pos[0]-node(st1,'screw').pos[0],.45);assert.equal(st1.metrics.find(m=>m.label==='当前位移').value,'225 mm');assert.ok(st1.nodes.every(n=>n.tag!=='molten-plastic'));
 for(const k of ['stroke','speed'])for(let t=0;t<7.2;t+=.2){const s=pose(k,t),n=node(s,'screw'),mesh=options[k].meshes[n.mesh];let tip=Infinity;for(let i=0;i<mesh.length;i+=6)tip=Math.min(tip,mesh[i]+n.pos[0]);assert.ok(tip>-(2.468-2.41271966991411)*2,'actual screw remains behind the nozzle exit');}
 const drop=pose('ejector',2.7),plate=node(drop,'demonstrationPlate');assert.ok(plate.pos[1]<node(pose('ejector',1.12),'demonstrationPlate').pos[1]-.8);near(plate.rot[2],-Math.PI/2);let bottom=Infinity;const pm=options.ejector.meshes[plate.mesh];for(let i=0;i<pm.length;i+=6)bottom=Math.min(bottom,pm[i]*plate.scale[0]*Math.sin(plate.rot[2])+pm[i+1]*plate.scale[1]*Math.cos(plate.rot[2])+plate.pos[1]);near(bottom,-1.235,.002);assert.match(drop.note,/未含客户模具及制品/);
 const heat=pose('heat',2);assert.deepEqual([...new Set(heat.nodes.filter(n=>n.tag==='heaters').flatMap(n=>n.sourcePartIds))].sort((a,b)=>a-b),Array.from({length:13},(_,i)=>1056+i));assert.ok(heat.nodes.some(n=>n.tag==='heat-haze'));assert.ok(heat.nodes.some(n=>n.fx==='glow'));assert.ok(heat.nodes.filter(n=>!n.effect).every(n=>n.sourcePartIds.length));
 const size=pose('dimension',2,{specValue:'4.9 × 1.3 × 1.8 m'}),weight=pose('weight',2,{specValue:'5.5 t'});assert.deepEqual(size.metrics.map(x=>x.value),['4.9 m','1.3 m','1.8 m']);assert.equal(weight.metrics[0].value,'5.5 t');assert.equal(weight.rulers.length,0);assert.ok(weight.nodes.some(n=>n.tag==='support-pressure'));
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];for(const mesh of Object.values(options.dimension.meshes))for(let i=0;i<mesh.length;i+=6)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],mesh[i+k]);hi[k]=Math.max(hi[k],mesh[i+k])}for(const [key,k]of [['L',0],['W',2],['H',1]]){const r=size.rulers.find(r=>r.key===key);near(r.a[k],lo[k],.001);near(r.b[k],hi[k],.001)}
 const power=pose('power',3);for(const tag of ['electrical','drive','heaters','case'])assert.ok(power.nodes.some(n=>n.tag===tag));assert.equal(options.power.cadStats.partCount,858);assert.ok(!options.power.cadStats.sourcePartIds.some(i=>i>=520&&i<=789));assert.equal(model.header.primitiveCount,1130,'complete source CAD retained');
 for(const d of [22,38,120])assert.equal(pose('screw',0,{diameter:d}).annotation,'Ø '+d+' mm');assert.ok(pose('material',2).nodes.some(n=>n.tag==='material-flow'));
 console.log('PASS 13 authentic CAD scenes; 190 rigid-joint poses; force after contact, inner rod tangents,160ms injection/no nozzle crossing,fixed A/B,rear adjustment,actual ejector/drop-floor,13 real heaters,whole power/LWH/gravity,MA reference disclosure');
})().catch(e=>{console.error(e);process.exitCode=1});
