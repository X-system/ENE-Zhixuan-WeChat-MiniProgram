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
const firstScreen=markup.slice(markup.indexOf('<block wx:if="{{seriesId === \'EA\'}}">'),markup.indexOf('<block wx:else>'));
assert.match(firstScreen,/class="campaign-heading"[^>]*padding-top:{{showroomContentTop \+ 18}}px;/,'heading must flow above the independent photograph');
assert.match(firstScreen,/class="campaign-kicker glass-refract-source"[^>]*>EA 单缸注塑机/);
assert.match(firstScreen,/class="campaign-product-photo"[^>]*height:{{heroMediaHeight}}px;/);
assert.match(firstScreen,/class="campaign-photo glass-refract-source"[^>]*mode="aspectFill"/,'only vertical empty space is cropped by the tested wide frame');
assert.equal((firstScreen.match(/<button /g)||[]).length,1,'EA first screen has exactly one primary action');
assert.match(firstScreen,/bindtap="openCatalog"[^>]*>开始选配/);
for(const retired of ['campaign-story','campaign-link','campaign-description','campaign-shortcuts','series-specs','brand-statement'])assert.ok(!markup.includes(retired),'removed duplicate/decorative home region: '+retired);
const homeBody=markup.slice(markup.indexOf('class="showroom-pane showroom-home-pane'),markup.indexOf('data-tab="1"'));
for(const title of ['选择机型','核心结构','应用领域'])assert.equal((homeBody.match(new RegExp('class="section-title glass-refract-source"[^>]*>'+title,'g'))||[]).length,1,'one clear heading for '+title);
for(const retired of ['FIND YOUR ENE','ENGINEERED BY ENE','MADE FOR YOUR IDEAS','model-card-top','image-index','mechanical-kicker'])assert.ok(!homeBody.includes(retired),'home sections must omit repeated eyebrows and decorative numbers');
assert.match(homeBody,/class="home-about glass-refract-source"[^>]*bindtap="aboutBrand"/,'about ENE remains an accessible simple entry');
const css=read('pages/home/index.wxss');
assert.match(css,/\.series-code\s*\{[^}]*font-style:italic/,'frozen series wordmark treatment remains');
assert.match(css,/\.showroom-home-pane \.campaign-heading\s*\{[^}]*text-align:center/);
assert.match(css,/\.showroom-home-pane \.campaign-photo\s*\{[^}]*width:100%;height:100%/);
assert.match(css,/\.showroom-home-pane \.campaign-product-photo\s*\{[^}]*overflow:hidden;[^}]*border-radius:8px/,'photography has a visible independent boundary');
assert.match(css,/\.showroom-home-pane \.collection-section,\.showroom-home-pane \.engineering-section,\.showroom-home-pane \.applications-section\s*\{[^}]*margin-top:12px;[^}]*background:#fff/,'three white home regions are separated by twelve pixels without restyling other tabs');

assert.ok(!css.includes('motion.wxss')&&!css.includes('catalog.wxss'),'new showroom must not inherit retired home/catalog scene layout');
assert.match(css,/\.page-bottom\s*\{[^}]*padding:[^}]*150px/,'last content needs clearance above the floating dock');
assert.ok(!/animation[^;}]*infinite/.test(css),'new homepage should not run perpetual decorative animation');
console.log('PASS rebuilt shell: balanced/native WXML, four persistent panes, one external dock, modal visibility, anchors and final-content clearance');
