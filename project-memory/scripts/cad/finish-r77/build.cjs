const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(process.argv[2]||'r71-project'),source=__dirname;
const encoded=Array.from({length:7},(_,i)=>require(path.join(root,'cad-ea-'+i,'data.js'))).join(''),bytes=Buffer.from(encoded,'base64');
if(crypto.createHash('sha256').update(bytes).digest('hex')!=='76cdb08a2d96364d7c13bb2033e7c77e37112854896cd14e9de6d922ed1346c5')throw Error('Unexpected R76 packet');
const length=Math.ceil(bytes.length/7);for(let i=0;i<7;i++)fs.writeFileSync(path.join(root,'cad-ea-'+i,'mesh.bin'),bytes.subarray(i*length,Math.min(bytes.length,(i+1)*length)));
for(const [from,to]of [['model-template.js','model.js'],['technical.js','technical.js'],['native-data.js','native-data.js'],['appearance.js','appearance.js']])fs.copyFileSync(path.join(source,from),path.join(root,'cad-ea-0',to));
console.log('Seven native binary files: unchanged R76 CAD/AO bytes',bytes.length);
