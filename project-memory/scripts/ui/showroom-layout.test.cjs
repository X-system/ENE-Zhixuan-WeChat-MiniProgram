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
assert.match(markup,/class="series-masthead"[^>]*gap:{{seriesGap}}px;/,'three series codes need a responsive gap');
assert.match(markup,/class="series-code"[^>]*font-size:{{seriesFontSize}}px;[^>]*>{{item.signature}}/,'EA MA EV must be displayed as the primary series wordmarks');
assert.match(markup,/class="hero-media"[^>]*height:{{heroMediaHeight}}px;/,'photography ends at the responsive campaign image boundary');
assert.match(markup,/class="campaign-story"[^>]*top:{{heroStoryTop}}px;/,'campaign copy retains its position inside the photograph');
assert.match(markup,/class="campaign-controls"[^>]*top:{{heroControlsTop}}px;/,'CTA has an independent surface below the photograph');
assert.match(markup,/class="campaign-controls"[^>]*>\s*<view class="hero-actions campaign-actions"/,'CTA belongs to the separate controls block');
assert.match(markup,/wx:if="{{!compactHero}}" class="campaign-shortcuts"/,'compact phones omit the shortcut row to preserve dock clearance');
assert.match(markup,/class="hero-scene"[^>]*mode="aspectFit"/,'the studio artwork must preserve both complete machine ends');
assert.match(markup,/class="campaign-signature">EA 单缸系列/,'the product identity stays concise without a repeated brand lockup');
assert.match(markup,/class="campaign-description">精密高速单缸注塑机<\/text>\s*<text class="campaign-link"/,'description and parameters follow the same left reading axis on separate lines');
assert.equal((markup.match(/class="campaign-shortcut-image/g)||[]).length,3,'three entries need recognizable product, structure and application graphics');
assert.ok(!markup.includes('campaign-ene')&&!markup.includes('campaign-rule'),'retired decorative lockup must not return');
const css=read('pages/home/index.wxss');
assert.match(css,/\.series-code\s*\{[^}]*font-style:italic/,'series codes retain the reference wordmark treatment');
assert.match(css,/\.header-scene\s*\{[^}]*background:transparent/,'the confirmed campaign header stays over the photograph');
assert.match(css,/\.product-hero\.hero-EA\s*\{[^}]*background:#f5f6f6/,'the lower action area supplies the real neutral studio surface behind the dock');
assert.match(css,/\.hero-media\s*\{[^}]*top:0;[^}]*left:0;[^}]*right:0;[^}]*overflow:hidden/,'photography fills only its bounded upper stage');
assert.match(css,/\.hero-scene\s*\{[^}]*top:0;left:0;[^}]*width:100%;height:133\.333333vw/,'the 3:4 photograph starts at the top at its natural height without centered letterbox bands');
assert.match(css,/\.hero-media-fade\s*\{[^}]*linear-gradient\([^}]*#f5f6f6/,'the photograph fades into the action surface rather than ending at a hard seam');
assert.match(css,/\.hero-media-fade\s*\{[^}]*top:calc\(133\.333333vw - 88px\);bottom:0/,'the fade begins inside the photograph and continues through the remaining stage');
assert.match(css,/\.campaign-controls\s*\{[^}]*position:absolute/,'controls position is independent of the photo copy');

assert.ok(!css.includes('motion.wxss')&&!css.includes('catalog.wxss'),'new showroom must not inherit retired home/catalog scene layout');
assert.match(css,/\.page-bottom\s*\{[^}]*padding:[^}]*150px/,'last content needs clearance above the floating dock');
assert.ok(!/animation[^;}]*infinite/.test(css),'new homepage should not run perpetual decorative animation');
console.log('PASS rebuilt shell: balanced/native WXML, four persistent panes, one external dock, modal visibility, anchors and final-content clearance');
