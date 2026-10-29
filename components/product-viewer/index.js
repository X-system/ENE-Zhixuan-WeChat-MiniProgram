const {loadCAD,recordError}=require('../../utils/cad-loader');
const {createMachineRenderer}=require('../../utils/machine-3d');
const {createViewState}=require('../../utils/product-view-state');
const point=p=>[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y];
function fingers(touches){const a=point(touches[0]),b=point(touches[1]);return {center:[(a[0]+b[0])/2,(a[1]+b[1])/2],distance:Math.hypot(b[0]-a[0],b[1]-a[1])}}
Component({
 options:{styleIsolation:'isolated'},
 properties:{series:{type:String,value:'EA'},prepare:{type:Boolean,value:false},active:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,loadProgress:0},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._state=createViewState()},ready(){this._mounted=true;if(this.wanted())this.initialize()},detached(){this._alive=false;this.dispose()}},
 pageLifetimes:{hide(){this._hidden=true;this.dispose()},show(){this._hidden=false;if(this.wanted()&&!this._renderer)this.initialize();else this.frame()},resize(){if(this.wanted())this.initialize()}},
 observers:{prepare:function(){if(!this._mounted)return;if(this.wanted()){if(!this._renderer)this.initialize()}else this.dispose()},active:function(active){if(!this._mounted)return;if(active){if(this._renderer){this._renderer.setView(this._state.reset());this.present(this._epoch);this.frame()}else this.initialize()}else{this.stop();this._touch=null;if(this._renderer)this._renderer.setView(this._state.reset());if(!this.properties.prepare)this.dispose()}},series:function(){if(this._mounted&&this.wanted())this.initialize()},reducedMotion:function(){if(this._renderer){this.stop();this.draw();this.frame()}}},
 methods:{
  wanted(){return !!(this.properties.prepare||this.properties.active)},
  notify(ready,failed=false){if(this._notified===ready&&!failed)return;this._notified=ready;this.triggerEvent('modelready',{series:this.properties.series,ready,failed})},
  initialize(){if(!this._alive||this._hidden||!this.wanted())return;this.dispose();const epoch=++this._epoch;this._loadGuard=setTimeout(()=>{if(this._alive&&epoch===this._epoch&&!this.data.ready)this.contextLost(Error('Model preparation timeout'))},70000);this._state.reset();this.setData({ready:false,failed:false,loadProgress:0},()=>{
   if(!this._alive||epoch!==this._epoch||!this.wanted())return;
   const mount=cad=>{if(!this._alive||epoch!==this._epoch||!this.wanted())return;this.createSelectorQuery().select('#productCanvas').fields({node:true,size:true}).exec(r=>{if(!this._alive||epoch!==this._epoch||!this.wanted())return;try{const b=r&&r[0];if(!b||!b.node||!b.width||!b.height)throw Error('No canvas');this._canvas=b.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
    this._renderer=createMachineRenderer(b.node,{width:b.width,height:b.height,dpr,resolutionScale:1.25,freeView:true,photoStage:true,transparent:true,...cad,onAssetReady:()=>this.present(epoch),onAssetError:()=>{if(epoch===this._epoch)this.contextLost()}});this.present(epoch);
   }catch(_){this.contextLost()}})};
   if(this.properties.series==='EA'){loadCAD(p=>{if(this._alive&&epoch===this._epoch){this.setData({loadProgress:Math.min(94,p.progress)});this.triggerEvent('modelprogress',{series:this.properties.series,progress:Math.min(94,p.progress)})}}).then(m=>{if(this._alive&&epoch===this._epoch&&this.wanted())mount(m.createOptions())}).catch(e=>{if(epoch===this._epoch)this.contextLost(e)})}else mount({});
  })},
  backdropLoaded(){this._backdropLoaded=true;this.present(this._epoch)},
  present(epoch){if(epoch!==this._epoch||!this._renderer||!this._alive||this._hidden)return;this.draw();if(this._renderer&&!this.data.ready&&this.data.loadProgress<97){this.setData({loadProgress:97});this.triggerEvent('modelprogress',{series:this.properties.series,progress:97})}if(!this._renderer||!this._backdropLoaded||!this._renderer.getStats().texturesReady||this.data.ready)return;if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;this.setData({ready:true,loadProgress:100},()=>{if(epoch!==this._epoch||!this._renderer)return;this.draw();this.notify(true);this.frame()})},
  draw(){if(!this._renderer||this._hidden||!this._alive)return;try{this._renderer.draw('showroom',0,this.properties.series)}catch(_){this.contextLost()}},
  // Prepare one complete frame behind the existing photo; orbit only when visible.
  frame(){if(!this._alive||this._hidden||!this.properties.active||!this.data.ready||!this._renderer||this._timer!=null||this.properties.reducedMotion)return;const epoch=this._epoch;this._timer=setTimeout(()=>{this._timer=null;if(epoch!==this._epoch||!this._alive||this._hidden||!this.properties.active||!this._renderer)return;const now=Date.now(),dt=this._last?now-this._last:40;this._last=now;this._renderer.setView(this._state.tick(now,dt));this.draw();this.frame()},40)},
  stop(){if(this._timer!=null)clearTimeout(this._timer);this._timer=null;this._last=0},
  dispose(){if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;this._epoch++;this.stop();if(this._renderer)this._renderer.dispose();this._renderer=null;this._touch=null;if(this._alive){this.setData({ready:false});this.notify(false)}},
  contextLost(e){recordError('viewer',e||Error('Model frame unavailable'));this.dispose();if(this._alive){this.setData({failed:true});this.notify(false,true)}},
  retry(){this.initialize()},
  resetView(){if(!this._renderer)return;this._touch=null;this._renderer.setView(this._state.reset());this.draw();this.frame()},
  touchStart(e){if(!this.properties.active||!this.data.ready||!this._renderer||!e.touches||!e.touches.length)return;this._touch=e.touches.length>1?fingers(e.touches):{point:point(e.touches[0])};this._state.input(this._renderer.getView(),Date.now())},
  touchMove(e){if(!this.properties.active||!this.data.ready||!this._renderer||!e.touches||!e.touches.length)return;const old=this._touch;if(e.touches.length>1){const next=fingers(e.touches);if(old&&old.center){const view=this._renderer.getView();this._renderer.setZoom(view.zoom*next.distance/(old.distance||next.distance));this._renderer.pan(next.center[0]-old.center[0],next.center[1]-old.center[1])}this._touch=next}else{const next=point(e.touches[0]);if(old&&old.point)this._renderer.orbit(next[0]-old.point[0],next[1]-old.point[1]);this._touch={point:next}}this._state.input(this._renderer.getView(),Date.now());this.draw()},
  touchEnd(e){if(e.touches&&e.touches.length){this.touchStart(e);return}this._touch=null;this._state.release(Date.now());this.frame()}
 }
});
