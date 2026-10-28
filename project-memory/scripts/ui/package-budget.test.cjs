// Main and every subpackage retain the project's measured 96 KiB compiler reserve.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),config=JSON.parse(fs.readFileSync(path.join(root,'project.config.json'),'utf8')),app=JSON.parse(fs.readFileSync(path.join(root,'app.json'),'utf8'));
const ignored=config.packOptions.ignore,packages=(app.subPackages||[]).map(x=>x.root);
assert.equal(new Set(packages).size,packages.length);for(const r of packages){assert.ok(/^cad-ea-[0-9]+$/.test(r));assert.ok(fs.statSync(path.join(root,r)).isDirectory())}
function excluded(relative){return relative.split('/').some(p=>p.startsWith('.'))||ignored.some(i=>i.type==='folder'?(relative===i.value||relative.startsWith(i.value+'/')):relative===i.value)}
const totals=Object.fromEntries(['main',...packages].map(k=>[k,{bytes:0,count:0}]));
function walk(dir,relative=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=relative?relative+'/'+entry.name:entry.name;if(excluded(p))continue;const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full,p);else if(entry.isFile()){const pkg=packages.find(r=>p.startsWith(r+'/'))||'main';totals[pkg].bytes+=fs.statSync(full).size;totals[pkg].count++}}}
walk(root);for(const [k,v]of Object.entries(totals))assert.ok(v.bytes<2*1024*1024-96*1024,`${k}: ${v.bytes} bytes leaves less than 96 KiB below 2 MiB`);
assert.ok(Object.values(totals).reduce((n,v)=>n+v.bytes,0)<20*1024*1024,'Total runtime source exceeds conservative 20 MiB limit');console.log('PASS package budgets',JSON.stringify(totals),'actual WeChat compilation still required');
