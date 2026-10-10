// Structural guards for the new WXML shell; screenshot review remains separate.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const markup=read('pages/home/index.wxml'),config=JSON.parse(read('pages/home/index.json'));
const native=new Set(['view','text','image','button','scroll-view','block','input']),registered=new Set(Object.keys(config.usingComponents||{})),stack=[];
let dock=0;
const token=/<(\/?)([\w:-]+)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
for(const match of markup.replace(/<!--[\s\S]*?-->/g,'').matchAll(token)){
 const[,,name,attrs]=match;
 if(match[1]){assert.equal(stack.pop(),name,'WXML tags must balance');continue}
 assert.ok(native.has(name)||registered.has(name),'unregistered WXML tag '+name);
 if(name==='liquid-dock'){dock++;assert.ok(!stack.includes('scroll-view'),'fixed NAV-test01 must live outside every scrolling pane');
  assert.match(attrs,/active="{{activeTab}}"/);assert.match(attrs,/bindchange="onDockChange"/);
  for(const key of ['pageVisible','loginOpen','partDetail','catalogOpen','modelDetail'])assert.ok(attrs.includes(key),'dock visibility must account for '+key);
  assert.match(attrs,/background-rect="{{dockRect}}"/);
 }
 if(!attrs.trim().endsWith('/'))stack.push(name);
}
assert.equal(stack.length,0);assert.equal(dock,1);
assert.equal((markup.match(/class="showroom-scroll"/g)||[]).length,4);
for(let index=0;index<4;index++)assert.match(markup,new RegExp('data-tab="'+index+'"'));
for(const anchor of ['models','engineering','applications'])assert.ok(markup.includes('id="'+anchor+'"'));
for(const anchor of ['models','engineering','applications'])assert.match(markup,new RegExp('id="'+anchor+'"[^>]*top:-{{showroomContentTop}}px;'),'section anchor must clear the native header: '+anchor);
assert.match(markup,/class="header-brand-row"[^>]*top:{{layout\.headerTop}}px;[^>]*height:{{layout\.headerHeight}}px;[^>]*left:{{layout\.headerLeft}}px;[^>]*right:{{layout\.headerRight}}px;/,'series row must share the native capsule vertical band and reserve its width');
assert.match(markup,/class="header-brand-row"[^>]*>\s*<view[^>]*class="series-masthead"/,'product categories must live inside the native row');
assert.match(markup,/class="series-masthead"[^>]*font-size:{{seriesFontSize}}px;gap:{{seriesGap}}px;/,'three complete labels need responsive font and gap');
assert.ok(!markup.includes('class="series-signature"'),'no extra signature row above the product labels');
const css=read('pages/home/index.wxss');
assert.match(css,/\.series-label\s*\{[^}]*letter-spacing:0/,'compact native row must not gain hidden tracking width');
assert.match(css,/\.showroom-header\s*\{[^}]*background:(?:#fff|rgba?\(255,\s*255,\s*255)/,'header remains light independently of the photograph');

assert.ok(!css.includes('motion.wxss')&&!css.includes('catalog.wxss'),'new showroom must not inherit retired home/catalog scene layout');
assert.match(css,/\.page-bottom\s*\{[^}]*padding:[^}]*150px/,'last content needs clearance above the floating dock');
assert.ok(!/animation[^;}]*infinite/.test(css),'new homepage should not run perpetual decorative animation');
console.log('PASS rebuilt shell: balanced/native WXML, four persistent panes, one external dock, modal visibility, anchors and final-content clearance');
