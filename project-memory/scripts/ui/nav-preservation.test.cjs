// R67 user exception: only the outer gray fringe and fallback body change to white.
// Reverse exactly those edits before verifying every original byte; icons/lens stay frozen.
// Git blob identities were recorded from base 2ca39485899e15c40ff7c337ed198087546f312f.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
const frozen={
 'assets/nav-icons/LUCIDE-LICENSE.txt':'eb10abb74849bdead333e9071743ead810fcce67',
 'assets/nav-icons/heart-active.png':'7d896cf651d20a9559a5d8d486e2a6feef5fd237',
 'assets/nav-icons/heart-idle.png':'c6f24bfd1c0fae81f4ab9f00014d5e03f16a2d9b',
 'assets/nav-icons/home-active.png':'0259adfc8c28e2e7271b6c92c00ae0d726777da7',
 'assets/nav-icons/home-idle.png':'28ce060c60a151fd38e0704ac3d6bcdf2d21c1e5',
 'assets/nav-icons/machines-active.png':'bbb463ba1fc776a4a74a053bf2e417bb8169c247',
 'assets/nav-icons/machines-idle.png':'4a19e838067b3c6f79445520080937f205889a52',
 'assets/nav-icons/profile-active.png':'45a3d97c6ce6cd0778e33dbd2a870fec00424bcb',
 'assets/nav-icons/profile-idle.png':'e783af1cd65385c3ff15d801a9167ebc6e7c2e96',
 'components/liquid-dock/THIRD_PARTY_NOTICES.md':'b3a5ba15e64a0336f9cdf9822409a182a5c08a56',
 'components/liquid-dock/backdrop-tone.js':'c47f839e414e7e0ab72099def648ff57dc81192a',
 'components/liquid-dock/index.js':'121178cb4ec489f54454a6f8a00c73a530df6b65',
 'components/liquid-dock/index.json':'d80dd20a6bff3a1e4094d2712d37b3f370dfc189',
 'components/liquid-dock/index.wxml':'9c93bcf655d9432eb69836dcb9ba873f9514a14f',
 'components/liquid-dock/index.wxss':'e395ee00e79b828fa7d01b40ebdce5916d6d08c9',
 'components/liquid-dock/lens-spring.js':'595aa3bc22fc17b6fe3fc91492052ea517a6771e',
 'components/liquid-dock/nav-content.js':'d2d88270fd527a0ed7837160245d5d572c26f3bb',
 'components/liquid-dock/nav-layout.js':'e03660babfe9344205ef35e5694f55e523beb50c',
 'components/liquid-dock/page-band.js':'1d687cbf305efb8d06db4d7ee6c4d475768bae14',
 'components/liquid-dock/renderer.js':'0a17aba8dab52ab3073b11828b96de10f9629b02'
};
for(const[file,sha]of Object.entries(frozen)){
 let bytes=fs.readFileSync(path.join(root,file));
 if(file==='components/liquid-dock/renderer.js'){
  const text=bytes.toString();assert.equal(text.split('mix(vec3(1.0), texture2D(u_input, v_uv).rgb, body)').length,2);
  bytes=Buffer.from(text.replace('gl_FragColor = vec4(mix(vec3(1.0), texture2D(u_input, v_uv).rgb, body), alpha);','gl_FragColor = vec4(texture2D(u_input, v_uv).rgb * body, alpha);'));
 }
 if(file==='components/liquid-dock/index.wxss')bytes=Buffer.from(bytes.toString().replace('rgba(255,255,255,.9),rgba(255,255,255,.86)','rgba(246,248,249,.86),rgba(228,233,235,.84)').replace('rgba(255,255,255,.12)','rgba(20,30,35,.12)'));
 const actual=crypto.createHash('sha1').update(Buffer.from('blob '+bytes.length+'\0')).update(bytes).digest('hex');
 assert.equal(actual,sha,'accepted V0.0.5 navigation changed: '+file);
}
console.log('PASS NAV43 baseline preserved with only user-authorized white outer fringe/fallback substitutions');
