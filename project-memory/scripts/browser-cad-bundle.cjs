// Browser QA runs the exact production native-file loader, decoder and CAD modules.
// File bytes and package callbacks are supplied by a browser fixture, not a model mock.
const fs=require('node:fs'),path=require('node:path');
module.exports=function bundle(root){
 const source={},binary={};
 for(const name of ['model','assembly','native-data','inflate','cad-shader','decal-uv','teaching-mold','technical','rig-map','appearance','package-loader'])source['cad-ea-0/'+name+'.js']=fs.readFileSync(path.join(root,'cad-ea-0',name+'.js'),'utf8');
 for(let i=1;i<7;i++)source['cad-ea-'+i+'/ready.js']=fs.readFileSync(path.join(root,'cad-ea-'+i,'ready.js'),'utf8');
 for(let i=0;i<7;i++)binary['cad-ea-'+i+'/mesh.bin']=fs.readFileSync(path.join(root,'cad-ea-'+i,'mesh.bin')).toString('base64');
 return 'window.ENECAD=(()=>{const sources='+JSON.stringify(source)+',binary='+JSON.stringify(binary)+`,cache={};
 const wx={loadSubpackage(o){setTimeout(()=>o.success({}),0);return {onProgressUpdate(fn){fn({progress:100})}}},getFileSystemManager(){return {readFile(o){setTimeout(()=>{try{const b=atob(binary[o.filePath.replace(/^\\/+/,'')]);const data=new Uint8Array(b.length);for(let i=0;i<b.length;i++)data[i]=b.charCodeAt(i);o.success({data:data.buffer})}catch(e){o.fail({errMsg:e.message})}},0)}}}};
 function resolve(parent,id){const parts=(parent.split('/').slice(0,-1).join('/')+'/'+id).split('/'),out=[];for(const p of parts){if(p==='..')out.pop();else if(p&&p!=='.')out.push(p)}let result=out.join('/');return result.endsWith('.js')?result:result+'.js'}
 function load(id){if(cache[id])return cache[id].exports;if(!sources[id])throw Error('Unknown CAD module '+id);const module={exports:{}};cache[id]=module;const req=p=>load(resolve(id,p));req.async=p=>Promise.resolve().then(()=>req(p));new Function('module','exports','require','wx',sources[id])(module,module.exports,req,wx);return module.exports}
 return load('cad-ea-0/model.js')})();`;
};
