const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
module.exports=async function cadHarness(){
 const root=path.resolve(__dirname,'../../..'),cache={},requested=[];
 function load(id){if(cache[id])return cache[id].exports;const m={exports:{}};cache[id]=m;const req=p=>load(path.posix.normalize(path.posix.join(path.posix.dirname(id),p.endsWith('.js')?p:p+'.js')));req.async=async p=>{requested.push(p);return req(p)};
 vm.runInNewContext('(function(module,exports,require){'+fs.readFileSync(root+'/'+id,'utf8')+'\n})',{Uint8Array,Uint16Array,Uint32Array,Int32Array,Float32Array,DataView,Math,Promise})(m,m.exports,req);return m.exports}
 return {model:await load('cad-ea-0/model.js').load(),load,requested};
};
