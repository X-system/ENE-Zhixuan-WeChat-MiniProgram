// A short-lived private Qiniu URL; never print the URL or credentials.
const fs=require('fs'),crypto=require('crypto'),qiniu=require('qiniu');
const [src,metaPath,out]=process.argv.slice(2);const {QINIU_ACCESS_KEY:ak,QINIU_SECRET_KEY:sk,QINIU_BUCKET:bucket,QINIU_DOMAIN:domain}=process.env;
if(!ak||!sk||!bucket||!domain||!/^[a-z0-9.-]+\.clouddn\.com$/i.test(domain))throw Error('Qiniu private test configuration unavailable');
const meta=JSON.parse(fs.readFileSync(metaPath)),bytes=fs.readFileSync(src),key='ene/preview-qr/'+process.env.GITHUB_RUN_ID+'-'+crypto.randomBytes(8).toString('hex')+'.jpg';
const mac=new qiniu.auth.digest.Mac(ak,sk),cfg=new qiniu.conf.Config();cfg.zone=qiniu.zone.Zone_z2;
const policy=new qiniu.rs.PutPolicy({scope:bucket+':'+key});const uploader=new qiniu.form_up.FormUploader(cfg);
uploader.putFile(policy.uploadToken(mac),key,src,new qiniu.form_up.PutExtra(),(err,body,info)=>{if(err||!info||info.statusCode!==200){console.error('Qiniu upload failed');process.exitCode=1;return}const deadline=Math.floor(Date.parse(meta.createdAt)/1000)+1800;const url=new qiniu.rs.BucketManager(mac,cfg).privateDownloadUrl('http://'+domain,key,deadline);fs.writeFileSync(out,JSON.stringify({url,createdAt:meta.createdAt,deadline,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}));console.log('Private QR uploaded; byte count '+bytes.length)});
