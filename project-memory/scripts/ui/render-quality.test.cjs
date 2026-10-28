const assert=require('node:assert/strict');
const {drawingSize,createAntialias}=require('../../../utils/render-quality');
assert.deepEqual(drawingSize(393,280,3),{width:1179,height:840,ratio:3});
assert.deepEqual(drawingSize(393,280,4),{width:1572,height:1120,ratio:4});
for(const [w,h,dpr,limit]of [[600,400,3,4096],[2000,1800,4,4096],[900,600,3,1024]]){
 const s=drawingSize(w,h,dpr,limit);assert.ok(s.width<=limit&&s.height<=limit);assert.ok(s.width*s.height<=4003000);assert.ok(Math.abs(s.width/s.height-w/h)<.003);
}
function context(failure){let serial=0,live=new Set(),calls=[];const gl=new Proxy({calls,live,getParameter:()=>4096,getShaderParameter:()=>failure!=='shader',getProgramParameter:()=>failure!=='link',checkFramebufferStatus:()=>failure==='target'?'bad':'FRAMEBUFFER_COMPLETE',getAttribLocation:()=>0,getUniformLocation:()=>({})},{get(target,key){if(key in target)return target[key];if(/^[A-Z_0-9]+$/.test(key))return key;if(key.startsWith('create'))return ()=>{const v={type:key,id:++serial};live.add(v);return v};if(key.startsWith('delete'))return v=>{assert.ok(live.delete(v),'resource freed once')};return (...args)=>calls.push([key,...args]);}});return gl;}
for(const failure of ['shader','link']){const gl=context(failure);assert.equal(createAntialias(gl),null);assert.equal(gl.live.size,0,'compile failure releases partial objects');}
for(const failure of [null,'target']){const gl=context(failure),aa=createAntialias(gl);aa.resize(1179,840);aa.begin();aa.end();const stats=aa.stats();assert.equal(stats.edgeResolve,!failure);assert.equal(gl.calls.filter(c=>c[0]==='drawArrays').length,failure?0:1);assert.ok(stats.renderWidth>=1179);aa.resize(600,400);assert.ok(gl.live.size<=7,'resizing does not accumulate targets');aa.dispose();aa.dispose();assert.equal(gl.live.size,0,'all GPU objects released');}
console.log('PASS native DPR, bounded render allocation, edge resolve, failure fallback and GPU cleanup');
