const assert=require('node:assert/strict')
let def
global.Component=x=>def=x
global.wx={getWindowInfo:()=>({windowWidth:375,windowHeight:844,screenHeight:844,pixelRatio:3,safeArea:{bottom:810}})}
require('../../../components/liquid-dock/index')
function subject(){
 const s={...def.methods,data:JSON.parse(JSON.stringify(def.data)),properties:Object.fromEntries(Object.entries(def.properties).map(([k,v])=>[k,v.value])),events:[],setData(p,done){Object.assign(this.data,p);if(done)done()},triggerEvent(name,detail){this.events.push({name,detail})}}
 def.lifetimes.attached.call(s);return s
}
const s=subject()
assert.equal(s._dpr,3);assert.equal(s._navY,32);assert.equal(s.data.canvasBottom,14);assert.equal(s._stageTop,702)
let time=10000,callback,raf=0,cancel=0
const nativeNow=Date.now;Date.now=()=>time
s._canvas={requestAnimationFrame(fn){callback=fn;raf++;return raf},cancelAnimationFrame(){cancel++}}
s._renderer={render(state){this.state=state;return true},dispose(){}}
s.data.ready=true
try {
 const start=s._lensX
 s.onNavStart({touches:[{clientX:316,clientY:780}]})
 time+=16;callback();assert(s._lensX>start+30);assert.equal(s.data.selected,0)
 const began=s._motion.start
 time+=34;callback();s.onNavEnd()
 assert.equal(s._motion.start,began);assert.equal(s.data.selected,3);assert.equal(s.events.filter(e=>e.name==='change').length,1)
 time=began+170;callback();assert.equal(s._lift,1)
 time+=10;callback();assert.equal(s._lift,1)
 time+=95;callback();assert(s._lift>.4&&s._lift<.6)
 time+=90;callback();assert.equal(s._lift,0)
 time+=60;callback();assert.equal(s._squash,.55)
 time+=100;callback();assert(s._squash>.25&&s._squash<.3)
 time+=100;callback();assert.equal(s._squash,0);assert.equal(s._frame,null)
 s.onNavStart({touches:[{clientX:58,clientY:780}]});time+=500;callback();assert.equal(s._lift,1)
 s.onNavCancel();time+=750;callback();assert.equal(s.data.selected,3);assert.equal(s.events.filter(e=>e.name==='change').length,1)
 s.onNavStart({touches:[{clientX:s._lensX,clientY:780}]})
 s.onNavMove({touches:[{clientX:190,clientY:650}]});assert.equal(s._lensDY,0);assert.equal(s.data.selected,3)
 s.onNavEnd();assert.equal(s.data.selected,2)
 s.selectTab({currentTarget:{dataset:{index:0}}});assert.equal(s.data.selected,2)
 let uploads=0;s._renderer.setBackdrop=()=>uploads++
 s._backdropLoaded=true;s.setBackgroundRect({x:0,y:-180,width:375,height:844})
 callback();assert.equal(s._renderer.state.backgroundRect.y,-882);assert.equal(uploads,0,'scroll positions must not upload image textures')
 def.pageLifetimes.hide.call(s);assert.equal(s._frame,null);assert.equal(s._hidden,true);assert.equal(s._lift,0)
 def.properties.visible.observer.call(s,true);assert.equal(s._hidden,true,'prop true must not resume a hidden page')
 def.pageLifetimes.show.call(s);assert.equal(s._hidden,false)
 def.lifetimes.detached.call(s);assert.equal(s._renderer,null);assert.equal(s._canvas,null)
 const f=subject();f.fail('missing WebGL');f.selectTab({currentTarget:{dataset:{index:1}}});assert.equal(f.data.selected,1);assert.equal(f.events.at(-1).name,'change','fallback is navigable')
 const a=subject();a.properties.active=2;def.properties.active.observer.call(a,2);assert.equal(a.data.selected,2);assert.equal(a._lift,0)
 console.log('PASS component: native DPR, safe inset, press/drag/cancel, event once, no texture upload on scroll, hide/resume/dispose, functional fallback')
} finally {Date.now=nativeNow}
