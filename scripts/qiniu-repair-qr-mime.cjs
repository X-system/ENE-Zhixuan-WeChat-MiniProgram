// Repair metadata on the current preview object only, without changing its bytes or URL.
const fs=require('fs'),qiniu=require('qiniu');
const link=JSON.parse(fs.readFileSync(process.argv[2])),u=new URL(link.url),bucket=process.env.QINIU_BUCKET;
if(u.hostname!=='s3.cn-south-1.qiniucs.com'||!u.pathname.startsWith('/'+bucket+'/ene/preview-qr/')||Date.now()-Date.parse(link.createdAt)>1200000)throw Error('Not the current private QR object');
const key=decodeURIComponent(u.pathname.slice(bucket.length+2));
const mac=new qiniu.auth.digest.Mac(process.env.QINIU_ACCESS_KEY,process.env.QINIU_SECRET_KEY),cfg=new qiniu.conf.Config();cfg.zone=qiniu.zone.Zone_z2;
new qiniu.rs.BucketManager(mac,cfg).changeMime(bucket,key,'image/jpeg',(err,_body,info)=>{if(err||info?.statusCode!==200){console.error('QR MIME repair failed');process.exitCode=1}else console.log('Existing QR MIME corrected; bytes and deadline retained')});
