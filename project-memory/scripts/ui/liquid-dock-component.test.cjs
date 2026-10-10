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
 assert.equal(s._renderer.state.liveBackground,true,'empty source must expose native page content through GL')
 assert.equal(s.data.ready,true,'live-background GL rendering is not fallback')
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
 callback();assert.equal(s._renderer.state.backgroundRect.y,-882);assert.equal(s._renderer.state.liveBackground,false);assert.equal(uploads,0,'scroll positions must not upload image textures')
 def.pageLifetimes.hide.call(s);assert.equal(s._frame,null);assert.equal(s._hidden,true);assert.equal(s._lift,0)
 def.properties.visible.observer.call(s,true);assert.equal(s._hidden,true,'prop true must not resume a hidden page')
 def.pageLifetimes.show.call(s);assert.equal(s._hidden,false)
 def.lifetimes.detached.call(s);assert.equal(s._renderer,null);assert.equal(s._canvas,null)
 const f=subject();f.fail('missing WebGL');assert.equal(f.data.ready,false);assert.equal(f._renderer,null);f.selectTab({currentTarget:{dataset:{index:1}}});assert.equal(f.data.selected,1);assert.equal(f.events.at(-1).name,'change','fallback is navigable')
 const a=subject();a.properties.active=2;def.properties.active.observer.call(a,2);assert.equal(a.data.selected,2);assert.equal(a._lift,0)
 const {lensGeometry}=require('../../../components/liquid-dock/lens-spring')
 for(const index of [0,3])for(const lag of [-70,70]){
  const shape=lensGeometry(375,32,index,1,23+(375-46)/4*(index+.5),lag)
  assert(shape.x>=9.9&&shape.x+shape.width<=365.1,'stronger liquid drag remains in the transparent optical stage')
  assert(shape.y>=0&&shape.y+shape.height<=128,'drag curvature remains inside the bounded 128px band')
 }
 const {cacheLuminance,dockLuminance}=require('../../../components/liquid-dock/backdrop-tone')
 const split={width:4,height:8,data:new Uint8Array(4*8*4)}
 for(let y=0;y<8;y++)for(let x=0;x<4;x++){const i=(y*4+x)*4;const c=y<4?255:16;split.data.set([c,c,c,255],i)}
 const cache=cacheLuminance(split,375,1000)
 assert(dockLuminance(cache,{x:0,y:0,width:375,height:1000},[1,1,1],375,702)<.22,'dock samples the dark floor, not the whole image average')
 assert(dockLuminance(cache,{x:0,y:600,width:375,height:1000},[1,1,1],375,702)>.9,'aspectFill projects the light upper region')
 assert(dockLuminance(cache,{x:0,y:-400,width:375,height:1000},[1,1,1],375,702)>.9,'outside-image pixels use actual page color')
 const b=subject();let reads=0,backdrops=0;let image
 b._scene={createImage(){image={width:375,height:1000};return image},getContext(){return {drawImage(){},getImageData(){reads++;return split}}}}
 b._canvas={requestAnimationFrame(){return 1},cancelAnimationFrame(){}}
 b._renderer={setBackdrop(){backdrops++},dispose(){}}
 b.setBackgroundRect({x:0,y:0,width:375,height:1000});b.loadBackdrop('/floor.png');image.onload()
 assert.equal(b.data.liveBackground,false,'loaded bitmap retains its existing refraction renderer')
 assert(b._backdropBrightness<.22);assert.equal(reads,1);assert.equal(backdrops,2)
 for(let i=0;i<40;i++)b.setBackgroundRect({x:0,y:-i*10,width:375,height:1000})
 assert(b._backdropBrightness>.9);assert.equal(reads,1,'scroll must never read canvas pixels');assert.equal(backdrops,2,'scroll must never upload textures')
 b.setBackgroundRect({x:0,y:0,width:375,height:1000});b.fail('WebGL unavailable')
 assert(b._backdropBrightness<.22,'fallback keeps the measured dark backdrop');assert.equal(b._renderer,null)
 b.setBackgroundRect(null);def.properties.backgroundColor.observer.call(b,'#111827')
 assert(b._backdropBrightness<.22,'dynamic pure background color remains automatic without GL')
 assert(b.data.backdropAlpha>.5,'known dark background gets a light translucent substrate for dark ink')
 def.properties.backgroundColor.observer.call(b,'#ffffff');assert(b._backdropBrightness>.9)
 assert.equal(b.data.backdropAlpha,.32)
 def.properties.backgroundColor.observer.call(b,'#edf1f1')
 assert(b._backdropBrightness>.85&&b._backdropBrightness<.9,'real operation-area gray drives cached material brightness with no hidden hero source')
 b.loadBackdrop('');assert.equal(b.data.liveBackground,true,'empty source restores the native translucent background layer')
 b.dispose()
 const c=subject();let fallbackImage
 c._scene={createImage(){fallbackImage={width:375,height:1000};return fallbackImage},getContext(){return {drawImage(){},getImageData(){return split}}}}
 c.properties.backgroundSrc='/floor.png';c.setBackgroundRect({x:0,y:0,width:375,height:1000});c.fail('initial GL creation failed');fallbackImage.onload()
 assert(c._backdropBrightness<.22,'initial non-WebGL fallback still samples source imagery');c.dispose()
 console.log('PASS component: native DPR, safe inset, press/drag/cancel, event once, no texture upload on scroll, hide/resume/dispose, functional fallback, cached auto tone, image-region clipping, dynamic color')
} finally {Date.now=nativeNow}
