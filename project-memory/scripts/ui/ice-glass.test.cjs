// V0.0.6 light interface and native controls. Visual/GPU verification is separate.
// Retires V0.0.5 CSS-lens rules: all pages now use the immutable NAV43 component.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const windowConfig=JSON.parse(read('app.json')).window;
assert.equal(windowConfig.navigationBarTextStyle,'black');
assert.equal(windowConfig.backgroundTextStyle,'dark');
const native=new Set(['view','text','image','input','button','switch','scroll-view','swiper','swiper-item','block','page-meta']);
for(const name of ['home','products','configure','cart','settings']){
 const markup=read('pages/'+name+'/index.wxml'),config=JSON.parse(read('pages/'+name+'/index.json'));
 const registered=new Set(Object.keys(config.usingComponents||{})),stack=[];
 const clean=markup.replace(/<!--[\s\S]*?-->/g,'').replace(/{{[\s\S]*?}}/g,'__EXPRESSION__');
 for(const match of clean.matchAll(/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>/g)){
  const[,close,tag,attrs]=match;
  if(close){assert.equal(stack.pop(),tag,name+': unbalanced '+tag);continue}
  assert.ok(native.has(tag)||registered.has(tag),name+': unsupported WXML element '+tag);
  if(tag==='page-meta'){
   assert.equal(stack.length,0,name+': page-meta must be at page root');
   assert.equal(match.index,0,name+': page-meta must be the first page node');
   assert.equal((clean.match(/<page-meta\b/g)||[]).length,1,name+': only one page-meta node');
  }
  if(tag==='liquid-dock')assert.ok(!stack.includes('scroll-view'),name+': fixed navigation cannot be inside scroll-view');
  if(!attrs.trim().endsWith('/'))stack.push(tag);
 }
 assert.equal(stack.length,0,name+': unclosed elements');
 assert.ok(/hover-class="[^"]+"/.test(markup)||/<button\b/.test(markup),name+': missing native press feedback');
 assert.ok(!markup.includes('class="liquid-lens"'),name+': retired fake lens must not duplicate NAV43');
 if(name!=='configure'){
  assert.equal(config.usingComponents?.['liquid-dock'],'/components/liquid-dock/index',name+': approved NAV43 registration');
  assert.equal((markup.match(/<liquid-dock\b/g)||[]).length,1,name+': one navigation instance');
  assert.match(markup,/<liquid-dock\b[^>]*bind:?change="onDockChange"/,name+': navigation must route');
 }else{assert.equal(config.usingComponents?.['liquid-dock'],undefined);assert.ok(!markup.includes('<liquid-dock'),'configuration has only step controls')} 
}
const {getGlassTier}=require(path.join(root,'utils/glass.js'));
assert.equal(getGlassTier(),'lite');
assert.equal(getGlassTier({getDeviceInfo:()=>({benchmarkLevel:19})}),'lite');
assert.equal(getGlassTier({getDeviceInfo:()=>({benchmarkLevel:20})}),'standard');
assert.equal(getGlassTier({getDeviceInfo:()=>({benchmarkLevel:-1,model:'iPhone 15 Pro'})}),'standard');
assert.equal(getGlassTier({getDeviceInfo:()=>({model:'unknown'})}),'lite');
assert.equal(getGlassTier({getDeviceInfo(){throw Error('unavailable')}}),'lite');
const css=read('app.wxss');
for(const file of ['app.wxss',...['home','configure','products','cart','settings'].map(name=>'pages/'+name+'/index.wxss')]){
 const source=read(file).replace(/\/\*[\s\S]*?\*\//g,'');
 for(const match of source.matchAll(/([^{}]+)\{/g))assert.ok(!match[1].includes('*'),'WeChat WXSS rejects universal selectors: '+file);
}
assert.match(css,/\.glass-pressed\s*{[^}]*transform:scale\(\.98\)/,'bounded shared press feedback');
assert.match(css,/\.reduced-motion[^}]*animation:none!important/,'manual reduced-motion override');
assert.match(css,/@media\s*\(prefers-reduced-motion:reduce\)/,'system reduced-motion fallback');
assert.ok(!/animation[^;}]*infinite/.test(css),'shared chrome must not animate forever');
console.log('PASS R6 native WXML, light chrome, bounded press/reduced motion, device fallback and original NAV43 integration');
