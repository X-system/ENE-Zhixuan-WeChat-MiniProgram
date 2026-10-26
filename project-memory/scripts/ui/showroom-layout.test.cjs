// Structural guards for the rebuilt R6 shell; screenshots remain a separate gate.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const markup=read('pages/home/index.wxml'),config=JSON.parse(read('pages/home/index.json'));
const native=new Set(['view','text','image','button','scroll-view','swiper','swiper-item','block','input']),registered=new Set(Object.keys(config.usingComponents||{})),stack=[];
let dock=0;
const token=/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
const clean=markup.replace(/<!--[\s\S]*?-->/g,'').replace(/{{[\s\S]*?}}/g,'__EXPRESSION__');
for(const match of clean.matchAll(token)){
 const[,,name,attrs]=match;
 if(match[1]){assert.equal(stack.pop(),name,'WXML tags must balance');continue}
 assert.ok(native.has(name)||registered.has(name),'unregistered WXML tag '+name);
 if(name==='liquid-dock'){
  dock++;assert.ok(!stack.includes('scroll-view'),'NAV43 must be outside scrolling panes');
  assert.match(attrs,/bindchange="onDockChange"/);
 }
 if(!attrs.trim().endsWith('/'))stack.push(name);
}
assert.equal(stack.length,0);assert.equal(dock,1);
assert.equal(config.usingComponents['liquid-dock'],'/components/liquid-dock/index');
const dockNode=markup.match(/<liquid-dock\b[^>]*\/>/)[0];
for(const key of ['activeTab','pageVisible','configTransition','loginOpen','partDetail','catalogOpen','modelDetail','dockRect'])assert.ok(dockNode.includes(key),'dock must track '+key);
assert.equal((markup.match(/class="r6-scroll(?: [^"]*)?"/g)||[]).length,4,'the series scroll template and three other tabs keep independent scroll panes');
for(let index=0;index<4;index++)assert.match(markup,new RegExp('data-tab="'+index+'"'));
for(const anchor of ['models','engineering','applications'])assert.ok(markup.includes('id="{{scene.id}}-'+anchor+'"'),'missing independent accessible section '+anchor);
assert.match(markup,/class="r6-header-inner"[^>]*top:{{layout\.headerTop}}px;[^>]*height:{{layout\.headerHeight}}px;[^>]*left:{{layout\.headerLeft}}px;[^>]*right:{{layout\.headerRight}}px/,'series must share capsule band and reserve its width');
assert.match(markup,/class="r6-series"/);
assert.match(markup,/<text class="series-signature"[^>]*>{{item.signature}}<\/text>/,'normal English letters are text rather than abstract image glyphs');
assert.ok(!markup.includes('wordmark-')&&!markup.includes('item.wordmark'),'series marks cannot depend on the rejected abstract assets');
assert.match(markup,/{{item.label}}/,'complete Chinese series labels remain');
assert.match(markup,/class="r6-hero-image glass-refract-source"[^>]*data-glass-image="{{scene.hero}}"[^>]*data-glass-mode="aspectFill"[^>]*src="{{scene.hero}}"/,'both available series share the scene visual rather than a separate small product image');
assert.equal((markup.match(/class="r6-hero-image /g)||[]).length,1,'EA and MA use one product scene composition');
assert.ok(!markup.includes('r6-ma-image'),'MA must not retain the small aspectFit hero branch');
assert.match(markup,/bindtap="openCatalog"[^>]*>选择机型/);
assert.match(markup,/bindtap="openMachine"[^>]*>开始选配/);
assert.match(markup,/bindtap="openCartItem"/);
assert.match(markup,/bindtap="resumeDraft"/);
const css=read('pages/home/index.wxss');
assert.match(css,/\.series-signature\s*{[^}]*height:26px[^}]*font-style:normal/,'ordinary upright series letters share a readable optical height');
assert.match(css,/\.series-caption\s*{[^}]*color:#36536b/,'inactive Chinese captions retain readable contrast');
assert.match(css,/\.series-entry\.chosen:after\s*{[^}]*animation:series-light-pass \.6s/,'selection gives one bounded light pass');
assert.match(css,/@media\(prefers-reduced-motion:reduce\)[^{]*{[^]*?\.series-entry:after\s*{animation:none}/,'system reduced motion cancels the light pass');
assert.match(css,/\.reduced-motion \.series-entry:after\s*{animation:none}/,'manual reduced motion cancels the light pass');
assert.match(css,/\.series-cursor\s*{[^}]*transition:transform \.48s/,'one shared selected marker glides between entries');
assert.match(markup,/<swiper class="r6-series-pager" current="{{seriesIndex}}" duration="{{reducedMotion \? 0 : 480}}" easing-function="easeOutCubic" bindchange="onSeriesSwipe" bindanimationfinish="onSeriesAnimationFinish"/,'series use a genuine native two-page slide with reduced-motion duration');
assert.match(markup,/<swiper-item[^>]*wx:for="{{seriesPages}}"[^>]*wx:key="id"/);
assert.match(markup,/data-series="{{scene.id}}" bindscroll="onShellScroll"/,'outgoing scroll events identify their original series');
assert.match(css,/\.r6-series\s*{[^}]*justify-content:flex-start;[^}]*width:auto;/,'series wordmarks form a compact left-aligned group');
assert.match(markup,/class="r6-series"[^>]*gap:{{seriesGap}}px/,'computed native-safe spacing reaches the actual group');
assert.match(markup,/class="series-entry [^"]*"[^>]*width:{{seriesWidths\[index\]}}px/,'each complete caption has a bounded touch slot');
assert.match(css,/\.series-entry\s*{[^}]*height:50px/,'series choices retain a comfortable hit height');
assert.ok(!css.includes('motion.wxss')&&!css.includes('catalog.wxss'),'rebuilt home cannot inherit retired catalog/page layout');
assert.match(css,/\.r6-bottom-space\s*{[^}]*padding:[^}]*125px/,'last content must scroll above the floating navigation');
assert.ok(!/animation[^;}]*infinite/.test(css),'no perpetual decorative animation');
console.log('PASS R6 shell: balanced native WXML, four persistent panes, one unchanged external NAV43, same-band series, distinct content/actions and final clearance');
