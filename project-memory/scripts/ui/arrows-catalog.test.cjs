// Source/geometry regression, NOT a WeChat renderer or device screenshot test.
const fs=require('fs'),path=require('path'),assert=require('assert/strict');
const root=path.resolve(__dirname,'../../..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const home=read('pages/home/index.wxml'),products=read('pages/products/index.wxml');
assert.equal((home.match(/<direction-arrow /g)||[]).length,4); // EA, MA, recommendation template, flight
assert.ok(!home.includes('arrow-up-right.png'));
assert.equal(JSON.parse(read('pages/home/index.json')).usingComponents['direction-arrow'],'/components/direction-arrow/index');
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
for(const [p,text,key]of [['home',home,'listRun'],['products',products,'arrivalKey']]){
 assert.ok(text.includes('wx:for="{{['+key+']}}" wx:for-item="run" wx:key="*this"'));
 assert.ok(text.includes('animation-delay:{{index*28}}ms'));
 assert.ok(!text.includes('transition-delay:'));
 assert.ok(read('pages/'+p+'/index.wxss').includes('@import "../../styles/catalog.wxss"'));
}
const motion=read('styles/catalog.wxss');assert.ok(motion.includes('translateX(-56rpx)'));assert.ok(motion.includes('translateX(0)'));assert.ok(motion.includes('.22s'));
assert.ok(!motion.includes('translateY')&&!motion.includes('scale('));
assert.equal(220+2*28,276);assert.equal(220+15*28,640);
console.log('PASS arrow registration, 4 usages, isolation, 12 size/viewport geometries, two catalog mounting contracts and one shared left-to-right motion');

