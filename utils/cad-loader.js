// Native package download before importing the small decoder; data stays binary.
const diagnostics=require('./startup-diagnostics');
let pending,ready,phase={stage:'idle',progress:0},listeners=[];
function emit(stage,progress){progress=Math.max(phase.progress,Math.min(100,progress));if(stage===phase.stage&&progress-phase.progress<2)return;const changed=stage!==phase.stage;phase={stage,progress};for(const fn of listeners.slice())try{fn(phase)}catch(_){}if(changed)diagnostics.mark('cad:'+stage)}
function timed(task,ms,label){return new Promise((resolve,reject)=>{let done=false;const timer=setTimeout(()=>finish(Error(label+' timeout')),ms);function finish(error,value){if(done)return;done=true;clearTimeout(timer);error?reject(error):resolve(value)}try{task(v=>finish(null,v),e=>finish(Error(label+': '+(e&&e.errMsg||e&&e.message||'failed'))))}catch(e){finish(e)}})}
function loadCAD(onProgress){
 if(ready){if(onProgress)onProgress({stage:'ready',progress:100});return Promise.resolve(ready)}
 if(!pending)phase={stage:'idle',progress:0};
 if(onProgress){listeners.push(onProgress);try{onProgress(phase)}catch(_){}}
 if(!pending){phase={stage:'idle',progress:0};emit('download',0);pending=timed((ok,bad)=>{if(typeof wx==='undefined'||typeof wx.loadSubpackage!=='function')throw Error('Native package loader unavailable');const task=wx.loadSubpackage({name:'cadEA0',success:ok,fail:bad});if(task&&task.onProgressUpdate)task.onProgressUpdate(p=>emit('download',Math.round(Math.max(0,Math.min(100,p.progress||0))*.1)))},25000,'Model package').then(()=>{emit('module',10);return timed((ok,bad)=>{if(typeof require.async==='function')require.async('../cad-ea-0/model.js').then(ok,bad);else require('../cad-ea-0/model.js',ok,bad)},12000,'Model code')}).then(m=>{if(!m||typeof m.load!=='function')throw Error('Invalid model code');return m.load(p=>emit(p.stage,10+Math.round(p.progress*.9)))}).then(m=>{ready=m;emit('ready',100);listeners=[];return m}).catch(e=>{pending=null;emit('failed',phase.progress);listeners=[];diagnostics.error('cad:failed',e);throw e})}
 return pending;
}
module.exports={loadCAD,recordError:(stage,error)=>diagnostics.error('cad:'+stage,error)};
