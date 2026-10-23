// Source/geometry regression, NOT a WeChat renderer or device screenshot test.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const products=read('pages/products/index.wxml');
// The new showroom has no flying series-card arrows. The unchanged standalone
// catalog still owns this component and its horizontal arrival animation.
if (products.includes('<direction-arrow')) assert.equal(JSON.parse(read('pages/products/index.json')).usingComponents?.['direction-arrow'],'/components/direction-arrow/index');
assert.equal(JSON.parse(read('components/direction-arrow/index.json')).component,true);
assert.ok(read('components/direction-arrow/index.js').includes("styleIsolation:'isolated'"));
const css=read('components/direction-arrow/index.wxss');
assert.ok(!css.includes('clip-path:'));assert.ok(!css.includes('overflow:hidden'));
const shaft=css.match(/\.arrow-shaft\{([^}]+)\}/)[1];
const prop=name=>parseFloat(shaft.match(new RegExp(name+':([\\d.]+)%'))[1]);
const x=prop('left'),y=prop('top'),w=prop('width'),h=prop('height');
const head=css.match(/\.arrow-head\{([^}]+)\}/)[1];
const hp=name=>parseFloat(head.match(new RegExp(name+':([\\d.]+)%'))[1]);
const hx=100-hp('right')-hp('width'),hy=hp('top'),right=100-hp('right'),bottom=hy+hp('height');
// Shaft corners stay within the box and its end overlaps the head's filled L.
for(const size of [32,38]){for(const viewport of [320,375,393,430,768,1024]){
 const scale=size*viewport/750/100;
 for(const [sx,sy] of [[0,-h/2],[w,-h/2],[w,h/2],[0,h/2]]){const px=x+(sx+sy)/Math.SQRT2,py=y+h/2+(-sx+sy)/Math.SQRT2;assert.ok(px>0&&px<100&&py>0&&py<100);assert.ok(px*scale<size*viewport/750)}
 const ex=x+w/Math.SQRT2,ey=y+h/2-w/Math.SQRT2;
 assert.ok(ex>=hx&&ex<=right&&ey>=hy&&ey<=hy+16,'shaft/head must overlap');
 assert.ok(bottom<100&&right<100);
}}
// The rebuilt catalog uses a short bounded arrival, not the old left-flight layout.
assert.match(products,/wx:for="{{list}}" wx:key="id"/);
assert.match(products,/data-id="{{item.id}}" bindtap="open"/,'each visible machine can enter configuration');
const catalog=read('pages/products/index.wxss');
assert.ok(!catalog.includes('@import "../../styles/catalog.wxss"'),'new catalog must not import old page geometry');
assert.match(catalog,/\.reduce-motion[^}]*animation:none/,'manual motion preference disables arrivals');
assert.ok(!/animation[^;}]*infinite/.test(catalog),'catalog has no perpetual decoration');
console.log('PASS preserved arrow geometry and rebuilt native catalog identity, action and reduced-motion guards');
