import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';

// Local file checks only. Does not instantiate the compiler or send source.
// miniprogram-ci@2.1.31's packaged MiniProgramWhiteList omits .webp.
export function checkRuntimeImages(root=process.cwd()) {
 const config=JSON.parse(fs.readFileSync(path.join(root,'project.config.json'),'utf8'));
 const {ignore=[],include=[]}=config.packOptions||{};
 const matches=(p,r)=>r.type==='folder'?(p===r.value||p.startsWith(r.value+'/')):p===r.value;
 const ignored=p=>ignore.some(r=>matches(p,r));
 const forced=p=>include.some(r=>matches(p,r));
 const require=createRequire(path.join(root,'scripts/check-runtime-images.mjs'));
 const {series}=require(path.join(root,'utils/showroom.js'));
 const heroes=series.filter(s=>s.count).map(s=>s.hero.slice(1));
 const critical=[...heroes,'assets/technical-native/machine-ea.jpg','assets/technical-native/machine-ma.jpg'];
 const all=[];
 function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,e.name),rel=path.relative(root,full).split(path.sep).join('/');if(ignored(rel))continue;if(e.isDirectory())walk(full);else all.push(rel)}}
 walk(path.join(root,'assets'));
 assert.ok(!all.some(p=>p.endsWith('.webp')),'Runtime WebP is not in the pinned compiler default packaging whitelist');
 const images=all.filter(p=>/\.(png|jpe?g|gif|svg)$/i.test(p));
 for(const rel of images){const b=fs.readFileSync(path.join(root,rel));assert.ok(b.length>0,'Empty image '+rel);if(/\.jpe?g$/i.test(rel))assert.ok(b[0]===255&&b[1]===216&&b.at(-2)===255&&b.at(-1)===217,'JPEG extension does not match image bytes '+rel);if(rel.endsWith('.png'))assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a','PNG extension does not match image bytes '+rel)}
 for(const rel of critical){assert.ok(images.includes(rel),'Missing or excluded product photo '+rel);assert.ok(forced(rel),'Dynamic product photo is not explicitly included '+rel)}
 const room='assets/r6/scene-empty-native.jpg';assert.ok(images.includes(room)&&forced(room),'Fixed 3D showroom plate must be packaged');
 const native=images.filter(p=>p.startsWith('assets/technical-native/'));
 assert.equal(native.length,4,'Only the two configuration photos and shared detail atlas/logo remain; loading areas have no machine posters');
 for(const rel of native)assert.ok(forced(rel),'Dynamic technical image not explicitly included '+rel);
 console.log(`Runtime image preflight: ${images.length} valid JPEG/PNG/GIF/SVG files;4 product photos and4 technical resources explicitly included`);
 return {images,critical,native};
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname)checkRuntimeImages();
