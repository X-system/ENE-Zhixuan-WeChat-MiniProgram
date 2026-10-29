// Native Canvas image decode is asynchronous; no texture is considered ready early.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
function setup(){
 let serial=0,failUpload=false;const jobs=new Map(),images=[],paths=[],timers={setTimeout(fn){jobs.set(++serial,fn);return serial},clearTimeout(id){jobs.delete(id)}},gl=new Proxy({MAX_RENDERBUFFER_SIZE:4096,getParameter:()=>4096,getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,getUniformLocation:()=>({}),getExtension:()=>null,texImage2D(...args){if(failUpload&&args.length===6)throw Error('native texture rejected')}},{get(t,k){if(k in t)return t[k];if(/^[A-Z_0-9]+$/.test(k))return k;if(k.startsWith('create'))return ()=>({});return ()=>{}}});
 const wx={getImageInfo(o){paths.push(o.src);o.success({path:'wxfile://resolved-logo.png'})}},canvas={getContext:()=>gl,createImage(){const image={width:512,height:256};images.push(image);return image}};
 const module={exports:{}},req=id=>require(path.resolve(root,'utils',id+'.js'));
 vm.runInNewContext('(function(module,exports,require){'+fs.readFileSync(root+'/utils/machine-3d.js','utf8')+'\n})',{wx,...timers,Uint8Array,Float32Array,Math})(module,module.exports,req);
 const errors=[],renderer=module.exports.createMachineRenderer(canvas,{antialias:false,sceneFactory:()=>({nodes:[{mesh:'panel',pos:[0,0,0],scale:[1,1,1],color:[1,1,1],rot:[0,0,0],texture:'logo'}],pins:[],phase:0,info:{view:3,phases:['static'],parts:[]}}),onAssetError:e=>errors.push(e)});
 return {renderer,images,jobs,errors,paths,failUpload(v){failUpload=v},timeout(){for(const [id,fn]of [...jobs]){jobs.delete(id);fn()}}};
}
for(const mode of ['loaded','decode-error','timeout','gpu-error','dispose']){
 const t=setup();t.renderer.draw('showroom');assert.equal(t.renderer.getStats().texturesReady,false);assert.equal(t.jobs.size,1);
 if(mode==='loaded')t.images[0].onload();
 if(mode==='decode-error')t.images[0].onerror(Error('bad path'));
 if(mode==='timeout')t.timeout();
 if(mode==='gpu-error'){t.failUpload(true);t.images[0].onload()}
 if(mode==='dispose'){t.renderer.dispose();assert.equal(t.jobs.size,0);t.images[0].onload();assert.equal(t.paths.length,0);continue}
 if(mode!=='loaded'){assert.equal(t.paths.length,1);assert.equal(t.images.length,2);assert.equal(t.images[1].src,'wxfile://resolved-logo.png');t.failUpload(false);t.images[1].onload();t.images[0].onerror(Error('stale'))}
 assert.equal(t.renderer.getStats().texturesReady,true);assert.equal(t.errors.length,0);assert.equal(t.jobs.size,0);t.renderer.dispose();
}
const t=setup();t.renderer.draw('showroom');t.timeout();t.timeout();assert.equal(t.errors.length,1);assert.equal(t.renderer.getStats().texturesReady,false);assert.equal(t.jobs.size,0);t.renderer.dispose();
console.log('PASS native texture ready gate, path-resolution recovery, decode/upload exceptions, stalled decode timeout, stale callbacks and disposal cleanup');
