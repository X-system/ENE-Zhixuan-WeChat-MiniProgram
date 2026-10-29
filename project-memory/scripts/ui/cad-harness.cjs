const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../../..');
function runtime(overrides={}){
 const cache={},requested=[],packages=[],files=[];
 const wx={loadSubpackage(o){packages.push(o.name);queueMicrotask(()=>o.success({}));return {onProgressUpdate(fn){fn({progress:100})}}},getFileSystemManager(){return {readFile(o){files.push(o.filePath);fs.readFile(path.join(root,o.filePath),(error,buffer)=>{if(error)o.fail({errMsg:error.message});else o.success({data:buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength)})})}}}};
 function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;const req=p=>load(path.posix.normalize(path.posix.join(path.posix.dirname(id),p.endsWith('.js')?p:p+'.js')));req.async=async p=>{requested.push(p);return req(p)};
 vm.runInNewContext('(function(module,exports,require){'+(overrides[id]||fs.readFileSync(root+'/'+id,'utf8'))+'\n})',{Uint8Array,Uint16Array,Uint32Array,Int32Array,Float32Array,DataView,Math,Promise,setTimeout,clearTimeout,wx})(m,m.exports,req);return m.exports}
 return {load,requested,packages,files,wx};
}
module.exports=async function cadHarness(){const r=runtime();return {...r,model:await r.load('cad-ea-0/model.js').load()}};
module.exports.runtime=runtime;
