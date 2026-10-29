// Binary payloads contain the unchanged R76 quantized CAD/AO stream.
const count=7,expectedBytes=5228754;
function bounded(task,ms,label){return new Promise((resolve,reject)=>{let finished=false;const timer=setTimeout(()=>end(Error(label+' timeout')),ms);function end(err,value){if(finished)return;finished=true;clearTimeout(timer);err?reject(err):resolve(value)}try{task(v=>end(null,v),e=>end(Error(label+': '+(e&&e.errMsg||'failed'))))}catch(e){end(e)}})}
async function read(onProgress=()=>{}){
 if(typeof wx==='undefined'||!wx.getFileSystemManager)throw Error('Native model file access unavailable');
 const parts=new Array(count),progress=new Array(count).fill(0),fs=wx.getFileSystemManager();let next=0,active=true;
 function report(){if(!active)return;onProgress({stage:'download',progress:Math.round(progress.reduce((s,v)=>s+v,0)/count*.85)})}
 async function worker(){while(active&&next<count){const i=next++,name='cadEA'+i;
  if(i!==0)await bounded((ok,bad)=>{const task=wx.loadSubpackage({name,success:ok,fail:bad});if(task&&task.onProgressUpdate)task.onProgressUpdate(p=>{progress[i]=Math.max(progress[i],Math.min(95,p.progress||0));report()})},25000,'Model package '+(i+1));
  if(!active)return;progress[i]=95;report();const res=await bounded((ok,bad)=>fs.readFile({filePath:'cad-ea-'+i+'/mesh.bin',success:ok,fail:bad}),12000,'Model data '+(i+1));if(!active)return;const value=res&&res.data;if(!value||!value.byteLength)throw Error('Empty model data '+(i+1));parts[i]=new Uint8Array(value);progress[i]=100;report();
 }}
 try{await Promise.all([worker(),worker(),worker()])}catch(e){active=false;throw e}const size=parts.reduce((n,p)=>n+p.byteLength,0);if(size!==expectedBytes)throw Error('Incomplete model data');const result=new Uint8Array(size);let offset=0;for(let i=0;i<count;i++){result.set(parts[i],offset);offset+=parts[i].length;parts[i]=null}onProgress({stage:'decode',progress:87});return result;
}
module.exports={read};
