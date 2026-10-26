import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkRuntimeImages} from '../../../scripts/check-runtime-images.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..');
const result=checkRuntimeImages(root);
assert.equal(result.critical.length,4);
// An accidentally reintroduced WebP must fail even though it exists locally
// and a browser can decode it. This reproduces the reported packaging gap.
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ene-image-guard-'));
try{
 fs.mkdirSync(path.join(temp,'assets/technical-native'),{recursive:true});fs.mkdirSync(path.join(temp,'utils'));
 fs.copyFileSync(path.join(root,'project.config.json'),path.join(temp,'project.config.json'));
 fs.writeFileSync(path.join(temp,'utils/showroom.js'),"module.exports={series:[{count:1,hero:'/assets/r6/hero-ea-native.jpg'},{count:1,hero:'/assets/r6/hero-ma-native.jpg'}]}");
 fs.writeFileSync(path.join(temp,'assets/technical-native/old.webp'),Buffer.from('RIFFfixtureWEBP'));
 assert.throws(()=>checkRuntimeImages(temp),/Runtime WebP/);
 fs.unlinkSync(path.join(temp,'assets/technical-native/old.webp'));
 assert.throws(()=>checkRuntimeImages(temp),/Missing or excluded product photo/);
}finally{fs.rmSync(temp,{recursive:true,force:true})}
const ci=fs.readFileSync(path.join(root,'scripts/wechat-ci.mjs'),'utf8');
assert.ok(ci.includes('checkRuntimeImages();'),'Live CI must run the local asset guard');
console.log('PASS runtime image guard catches unsupported image format and missing product photographs before preview');
