const diagnostics=require('./startup-diagnostics');
const {loadPackage}=require('./cad-package');
let pending,ready,phase={stage:'idle',progress:0,downloadedBytes:0,speedBps:0},listeners=[];
function emit(stage,progress,transfer={}){progress=Math.max(phase.progress,Math.min(100,progress));const changed=stage!==phase.stage;phase={...phase,...transfer,stage,progress};for(const fn of listeners.slice())try{fn(phase)}catch(_){}if(changed)diagnostics.mark('cad:'+stage)}
function timed(task,ms,label){return new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>finish(Error(label+' timeout')),ms);function finish(error,value){if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(value)}try{task(v=>finish(null,v),e=>finish(Error(label+': '+(e&&e.errMsg||e&&e.message||'failed'))))}catch(e){finish(e)}})}
function loadCAD(onProgress){
 if(ready){if(onProgress)try{onProgress({stage:'ready',progress:100,downloadedBytes:phase.downloadedBytes,speedBps:0})}catch(_){};return Promise.resolve(ready)}
 if(!pending)phase={stage:'idle',progress:0,downloadedBytes:0,speedBps:0};
 if(onProgress){listeners.push(onProgress);try{onProgress(phase)}catch(_){}}
 if(!pending){let firstBytes=0,otherBytes=0,lastBytes=0,lastSample=Date.now(),speed=0;
  const transfer=()=>{const bytes=firstBytes+otherBytes,now=Date.now(),elapsed=now-lastSample;if(elapsed>=250&&bytes>lastBytes){const next=(bytes-lastBytes)*1000/elapsed;speed=speed?speed*.35+next*.65:next;lastBytes=bytes;lastSample=now}return {downloadedBytes:bytes,speedBps:Math.round(speed)}};
  emit('download',0);pending=loadPackage('cad-ea-0',p=>{firstBytes=Math.max(firstBytes,Number(p.totalBytesWritten)||0);emit('download',Math.max(0,Math.min(100,p.progress||0))*.10,transfer())}).catch(error=>{diagnostics.error('cad:package',error);/* The module loader also supports downloading its own package. */}).then(()=>{
   emit('module',10,transfer());return timed((ok,bad)=>{if(typeof require.async==='function')require.async('../cad-ea-0/model.js').then(ok,bad);else require('../cad-ea-0/model.js',ok,bad)},120000,'Model code')
  }).then(m=>{if(!m||typeof m.load!=='function')throw Error('Invalid model code');return m.load(p=>{otherBytes=Math.max(otherBytes,Number(p.downloadedBytes)||0);emit(p.stage,10+Math.round(p.progress*.9),transfer())})}).then(m=>{ready=m;emit('ready',100,{...transfer(),speedBps:0});listeners=[];return m}).catch(e=>{pending=null;emit('failed',phase.progress,{speedBps:0});listeners=[];diagnostics.error('cad:failed',e);throw e});
 }
 return pending;
}
module.exports={loadCAD,recordError:(stage,error)=>diagnostics.error('cad:'+stage,error)};
