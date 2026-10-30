// Exercise the upload/sign/probe boundary with private-service fixtures only.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const src=fs.readFileSync(path.resolve(__dirname,'../../../scripts/qiniu-qr-image.cjs'),'utf8'),now=Date.parse('2026-10-30T02:00:00Z');
async function probe(age=0,match=true){
 let callback,written=null,expiresIn=null;const bytes=Buffer.from('test-QR-original-bytes'),logs=[];
 const fakeFS={readFileSync:p=>p==='meta'?JSON.stringify({createdAt:new Date(now-age).toISOString()}):bytes,writeFileSync:(_p,s)=>written=JSON.parse(s)};
 const qiniu={auth:{digest:{Mac:class{}}},conf:{Config:class{}},zone:{Zone_z2:{}},rs:{PutPolicy:class{uploadToken(){return 'test-token'}}},form_up:{FormUploader:class{putFile(_t,_k,_s,_e,cb){callback=cb}},PutExtra:class{}}};
 const req=p=>p==='fs'?fakeFS:p==='crypto'?crypto:p==='qiniu'?qiniu:p==='@aws-sdk/client-s3'?{S3Client:class{},GetObjectCommand:class{}}:{getSignedUrl:async(_c,_o,v)=>{expiresIn=v.expiresIn;return 'https://fixture.invalid/private-test-image'}};
 vm.runInNewContext(src,{require:req,Buffer,Date:{now:()=>now,parse:Date.parse},process:{argv:['node','script','QR','meta','out'],env:{QINIU_ACCESS_KEY:'fixture-ak',QINIU_SECRET_KEY:'fixture-sk',QINIU_BUCKET:'fixture-bucket',QINIU_DOMAIN:'fixture.clouddn.com',GITHUB_RUN_ID:'test'}},console:{log:s=>logs.push(s),error:s=>logs.push(s)},AbortSignal,fetch:async()=>({ok:true,arrayBuffer:async()=>match?bytes:Buffer.from('corrupt')})});
 await callback(null,{}, {statusCode:200});return {written,expiresIn,logs};
}
(async()=>{const a=await probe();assert.equal(a.expiresIn,1200);assert.equal(a.written.deadline,now/1000+1200);assert.equal(a.written.probe,'matched');assert.equal(a.written.sha256,crypto.createHash('sha256').update(Buffer.from('test-QR-original-bytes')).digest('hex'));assert.ok(!a.logs.join(' ').includes('fixture.invalid'));const b=await probe(5*60*1000);assert.equal(b.expiresIn,900,'the signature expires at original QR deadline, not push time plus twenty minutes');await assert.rejects(probe(1200001),/expired/);await assert.rejects(probe(0,false),/hash_mismatch/);console.log('PASS 20-minute QR deadline, remaining signed lifetime, exact-byte image probe, expired/corrupt rejection and no URL logging');})().catch(e=>{console.error(e);process.exitCode=1});
