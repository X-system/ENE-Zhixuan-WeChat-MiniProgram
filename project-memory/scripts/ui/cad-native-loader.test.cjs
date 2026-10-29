// Protocol tests use real native-file API shapes; independent CAD tests cover geometry.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../..'),flush=async()=>{for(let i=0;i<50;i++)await Promise.resolve()};
function clock(){let id=0;const jobs=new Map();return {setTimeout(fn,ms){jobs.set(++id,{fn,ms});return id},clearTimeout(id){jobs.delete(id)},fire(ms){for(const [id,j]of [...jobs])if(j.ms===ms){jobs.delete(id);j.fn()}},jobs}}
function moduleAt(file,wx,require,t){const m={exports:{}};vm.runInNewContext('(function(module,exports,require){'+fs.readFileSync(root+'/'+file,'utf8')+'\n})',{wx,Promise,Uint8Array,Math,Error,...t})(m,m.exports,require);return m.exports}
async function dataCases(){
 for(const mode of ['ok','missing','stalled','short']){
  const c=clock(),progress=[],seen=[],files=[];let active=0,max=0;
  const wx={loadSubpackage(o){seen.push(o.name);max=Math.max(max,++active);if(mode==='stalled')return;queueMicrotask(()=>{active--;o.success({})});return {onProgressUpdate(fn){fn({progress:50})}}},getFileSystemManager(){return {readFile(o){files.push(o.filePath);queueMicrotask(()=>{if(mode==='missing'&&o.filePath.includes('cad-ea-2'))return o.fail({errMsg:'file missing'});let b=fs.readFileSync(root+'/'+o.filePath);if(mode==='short'&&o.filePath.includes('cad-ea-2'))b=b.subarray(1);o.success({data:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)})})}}}};
  const native=moduleAt('cad-ea-0/native-data.js',wx,()=>{},c),promise=native.read(p=>progress.push(p.progress));let error;
  const observed=promise.catch(e=>{error=e;return null});await flush();if(mode==='stalled'){c.fire(25000);await flush()}
  const bytes=await observed;
  assert.ok(max<=3,'at most three package transfers in flight');assert.equal(c.jobs.size,0,'all watchdogs cleared');
  if(mode==='ok'){assert.equal(bytes.length,5228754);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5');assert.equal(files.length,7);assert.equal(new Set(seen).size,6);assert.ok(progress.every((n,i)=>!i||n>=progress[i-1]));}
  else {assert.ok(error);assert.match(error.message,mode==='missing'?/missing/:mode==='stalled'?/timeout/:/Incomplete/);const before=progress.length;await flush();assert.equal(progress.length,before,'failed generation stops progress');}
 }
}
async function importCases(){
 for(const callbackOnly of [false,true]){
  const c=clock(),events=[],marks=[];let fail=false,requests=0,loads=0;const model={header:{primitiveCount:1130}};
  const module={load:async cb=>{loads++;cb({stage:'decode',progress:90});return model}};
  const wx={loadSubpackage(o){requests++;queueMicrotask(()=>fail?o.fail({errMsg:'offline'}):o.success({}));return {onProgressUpdate(fn){fn({progress:100})}}}};
  function req(id,ok,bad){if(id==='./startup-diagnostics')return {mark:s=>marks.push(s),error:s=>marks.push(s)};assert.equal(id,'../cad-ea-0/model.js');queueMicrotask(()=>ok(module))}
  if(!callbackOnly)req.async=async id=>{assert.equal(id,'../cad-ea-0/model.js');return module};
  const api=moduleAt('utils/cad-loader.js',wx,req,c);fail=true;await assert.rejects(api.loadCAD(p=>events.push(p)),/offline/);assert.equal(c.jobs.size,0);fail=false;
  const a=[],b=[],p=api.loadCAD(x=>a.push(x)),q=api.loadCAD(x=>b.push(x));assert.equal(p,q,'one shared in-flight load');assert.equal(await p,model);assert.equal(await q,model);assert.equal(loads,1);assert.equal(requests,2);assert.equal(await api.loadCAD(),model);assert.equal(requests,2,'warm cache has no network/code repeat');assert.equal(a.at(-1).progress,100);assert.ok(a.every((x,i)=>!i||x.progress>=a[i-1].progress));assert.ok(a.some(x=>x.progress===0),'retry resets progress');assert.equal(c.jobs.size,0);
 }
 const c=clock();const req=id=>({mark(){},error(){}}),wx={loadSubpackage(){}};req.async=async()=>({});const api=moduleAt('utils/cad-loader.js',wx,req,c),p=api.loadCAD();const rejection=assert.rejects(p,/timeout/);c.fire(25000);await rejection;assert.equal(c.jobs.size,0);
}
(async()=>{await dataCases();await importCases();console.log('PASS binary order/SHA, three-transfer bound, monotonic progress, missing/truncated/stalled files, timeout cleanup, retry, shared cold/warm cache, Promise and callback-only code import');})().catch(e=>{console.error(e);process.exitCode=1});
