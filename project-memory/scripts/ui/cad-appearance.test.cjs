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
 const disc=finish.find(n=>n.tag==='isolator-disc'),handle=finish.find(n=>n.tag==='isolator-handle');assert.equal(disc.pos[0],handle.pos[0]);assert.equal(disc.pos[1],handle.pos[1]);assert.ok(handle.pos[2]>disc.pos[2]);
 for(const n of source.filter(n=>n.cleanOuterPanel)){const v=options.meshes[n.mesh];for(let i=0;i<v.length;i+=18){const z=[v[i+2],v[i+8],v[i+14]];if(Math.max(...z)-Math.min(...z)<.0001&&Math.abs(z[0])>.44)for(let j=i;j<i+18;j+=6)assert.ok(Math.abs(Math.hypot(v[j+3],v[j+4],v[j+5])-1)<1e-5)}}
 console.log('PASS full ENE front/rear decals without clipping/mirroring, original CAD retained, coherent assembly, actual body finish and shared whole-machine appearance');
})().catch(e=>{console.error(e);process.exitCode=1});
