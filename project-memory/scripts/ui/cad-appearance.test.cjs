const assert=require('node:assert/strict');
(async()=>{
 const {model}=await require('./cad-harness.cjs')(),options=model.createOptions(),scene=options.sceneFactory(),source=scene.nodes.filter(n=>!n.cosmetic),finish=scene.nodes.filter(n=>n.cosmetic),allIds=new Set(source.flatMap(n=>n.sourcePartIds));
 assert.equal(model.header.primitiveCount,1130);assert.equal(allIds.size,858);
 for(let i=520;i<=789;i++){assert.ok(model.header.primitives.some(p=>p.id===i));assert.ok(!allIds.has(i),'overlaid alternative assembly is retained but not displayed twice')}
 for(const i of [1128,1129])assert.ok(!allIds.has(i),'old cutout lettering does not clip full alpha artwork');
 const logos=finish.filter(n=>n.texture==='logo');assert.equal(logos.length,2);for(const n of logos){assert.equal(n.mesh,'panel');assert.ok(Math.abs(n.scale[0]/n.scale[1]-4493/1396)<1e-12);assert.deepEqual(Array.from(n.uv),[0,0,1,1]);assert.equal(n.unlit,1)}
 assert.ok(source.some(n=>n.surface===1&&n.sourcePartIds.includes(804)));assert.ok(source.some(n=>n.sourcePartIds.includes(1115)&&n.color[1]>.7));assert.equal(finish.filter(n=>n.texture==='finish').length,4);
 assert.ok(options.environmentTexture.endsWith('/studio-env.jpg'));assert.ok(options.fragmentSource.includes('uHasEnv'));assert.ok(options.meshes['photo-tread'].every(Number.isFinite));
 for(const kind of ['power','dimension','weight']){const o=model.createTechnicalOptions(kind,'EA'),s=o.sceneFactory(kind,1,'EA',{});assert.ok(s.nodes.some(n=>n.cosmetic&&n.texture==='logo'));assert.equal(o.textureSources.logo,options.textureSources.logo);}
 console.log('PASS full ENE front/rear decals without clipping/mirroring, original CAD retained, coherent assembly, actual body finish and shared whole-machine appearance');
})().catch(e=>{console.error(e);process.exitCode=1});
