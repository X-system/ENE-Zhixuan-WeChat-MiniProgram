// The original R76 geometry/AO bytes are retained exactly.
const {loadPackage}=require('./package-loader');
const count=7,expectedBytes=5228754;
const imports=[null,(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-1/ready.js').then(ok,bad):require('../cad-ea-1/ready.js',ok,bad),(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-2/ready.js').then(ok,bad):require('../cad-ea-2/ready.js',ok,bad),(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-3/ready.js').then(ok,bad):require('../cad-ea-3/ready.js',ok,bad),(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-4/ready.js').then(ok,bad):require('../cad-ea-4/ready.js',ok,bad),(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-5/ready.js').then(ok,bad):require('../cad-ea-5/ready.js',ok,bad),(ok,bad)=>typeof require.async==='function'?require.async('../cad-ea-6/ready.js').then(ok,bad):require('../cad-ea-6/ready.js',ok,bad)];
function bounded(task,ms,label){return new Promise((resolve,reject)=>{let finished=false;const timer=setTimeout(()=>end(Error(label+' timeout')),ms);function end(err,value){if(finished)return;finished=true;clearTimeout(timer);err?reject(err):resolve(value)}try{task(v=>end(null,v),e=>end(Error(label+': '+(e&&e.errMsg||e&&e.message||'failed'))))}catch(e){end(e)}})}
async function read(onProgress=()=>{}){
 if(typeof wx==='undefined'||!wx.getFileSystemManager)throw Error('Native model file access unavailable');
 const parts=new Array(count),progress=new Array(count).fill(0),bytes=new Array(count).fill(0),fs=wx.getFileSystemManager();let next=0,active=true;
 const report=()=>{if(active)onProgress({stage:'download',progress:Math.round(progress.reduce((s,v)=>s+v,0)/count*.85),downloadedBytes:bytes.reduce((s,v)=>s+v,0)})};
 async function readFile(i){let last;for(const filePath of ['/cad-ea-'+i+'/mesh.bin','cad-ea-'+i+'/mesh.bin']){try{const res=await bounded((ok,bad)=>fs.readFile({filePath,success:ok,fail:bad}),15000,'Model data '+(i+1));if(res&&res.data&&res.data.byteLength)return new Uint8Array(res.data);throw Error('Empty model data '+(i+1))}catch(e){last=e}}throw last}
 async function worker(){while(active&&next<count){const i=next++;
  if(i!==0)try{await loadPackage('cad-ea-'+i,p=>{if(!active)return;progress[i]=Math.max(progress[i],Math.min(95,p.progress||0));bytes[i]=Math.max(bytes[i],Number(p.totalBytesWritten)||0);report()})}catch(error){await bounded((ok,bad)=>imports[i](ok,bad),120000,'Model package module '+(i+1))}
  if(!active)return;progress[i]=95;report();const value=await readFile(i);if(!active)return;parts[i]=value;progress[i]=100;report();
 }}
 try{await Promise.all([worker(),worker(),worker()])}catch(e){active=false;throw e}const size=parts.reduce((n,p)=>n+p.byteLength,0);if(size!==expectedBytes)throw Error('Incomplete model data');const result=new Uint8Array(size);let offset=0;for(let i=0;i<count;i++){result.set(parts[i],offset);offset+=parts[i].length;parts[i]=null}onProgress({stage:'decode',progress:87,downloadedBytes:bytes.reduce((s,v)=>s+v,0)});return result;
}
module.exports={read};
