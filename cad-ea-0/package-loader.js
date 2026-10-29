// A live slow download must not be aborted by a short wall-clock deadline.
function loadPackage(name,onProgress=()=>{}){
 return new Promise((resolve,reject)=>{
  let done=false,timer=null,last=-1;const stop=(error,value)=>{if(done)return;done=true;if(timer!==null)clearTimeout(timer);error?reject(error):resolve(value)};
  const arm=()=>{if(timer!==null)clearTimeout(timer);timer=setTimeout(()=>stop(Error('Model package transfer stalled')),90000)};
  try{if(typeof wx==='undefined'||typeof wx.loadSubpackage!=='function')throw Error('Native package loader unavailable');arm();const task=wx.loadSubpackage({name,success:v=>{try{onProgress({progress:100})}catch(_){}stop(null,v)},fail:e=>stop(Error(e&&e.errMsg||'Model package download failed'))});
   if(task&&task.onProgressUpdate)task.onProgressUpdate(p=>{if(done)return;const marker=Number(p.totalBytesWritten)||Number(p.progress)||0;if(marker>last){last=marker;arm()}try{onProgress(p)}catch(_){}});
  }catch(e){stop(e)}
 });
}
module.exports={loadPackage};
