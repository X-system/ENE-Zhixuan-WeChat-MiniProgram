'use strict';
const fs=require('fs'),validator=require('gltf-validator');
(async()=>{const p=process.argv[2],b=fs.readFileSync(p),r=await validator.validateBytes(new Uint8Array(b),{uri:p.split('/').pop(),maxIssues:100});fs.writeFileSync(p+'.validation.json',JSON.stringify(r,null,2));console.log(JSON.stringify({file:p,bytes:b.length,errors:r.issues.numErrors,warnings:r.issues.numWarnings,infos:r.issues.numInfos,issues:r.issues.messages.slice(0,12)},null,2));if(r.issues.numErrors)process.exitCode=1;})();
