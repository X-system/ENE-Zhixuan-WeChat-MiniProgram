// Source-byte preflight for the project's previously failing 2 MiB main package.
// WeChat's transformed upload size is authoritative and still checked in CI.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),config=JSON.parse(fs.readFileSync(path.join(root,'project.config.json'),'utf8'));
const ignored=config.packOptions.ignore;
function excluded(relative){return relative.split('/').some(p=>p.startsWith('.'))||ignored.some(i=>i.type==='folder'?(relative===i.value||relative.startsWith(i.value+'/')):relative===i.value)}
let bytes=0,count=0;
function walk(dir,relative=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const p=relative?relative+'/'+entry.name:entry.name;if(excluded(p))continue;const full=path.join(dir,entry.name);if(entry.isDirectory())walk(full,p);else if(entry.isFile()){bytes+=fs.statSync(full).size;count++}}}
walk(root);
assert.ok(bytes<2*1024*1024-96*1024,`runtime source pack ${bytes} bytes leaves less than the measured compiler reserve (96 KiB) below 2 MiB; reduce actual bundled assets before preview`);
console.log(`PASS runtime package preflight: ${count} files / ${bytes} bytes, excludes docs and QA assets; actual WeChat upload still required`);
