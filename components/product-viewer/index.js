const {loadCAD,recordError}=require('../../utils/cad-loader');
const {loadingFields,failureFields}=require('../../utils/model-loading');
const {waitForCanvas}=require('../../utils/model-canvas');
const {createMachineRenderer}=require('../../utils/machine-3d');
const {createViewState}=require('../../utils/product-view-state');
const point=p=>[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y];
function fingers(touches){const a=point(touches[0]),b=point(touches[1]);return {center:[(a[0]+b[0])/2,(a[1]+b[1])/2],distance:Math.hypot(b[0]-a[0],b[1]-a[1])}}
Component({
 options:{styleIsolation:'isolated'},
 properties:{contained:{type:Boolean,value:false},series:{type:String,value:'EA'},prepare:{type:Boolean,value:false},active:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,loadProgress:0,loadDetail:''},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._state=createViewState()},ready(){this._mounted=true;this.sync()},detached(){this._alive=false;this.dispose()}},
 pageLifetimes:{hide(){this._hidden=true;this.dispose()},show(){this._hidden=false;this.sync()},resize(){if(this.wanted())this.initialize()}},
 observers:{prepare:function(){if(this._mounted)this.sync()},active:function(active){if(!this._mounted)return;if(active&&this._renderer){this._renderer.setView(this._state.reset());this.present(this._epoch);this.frame()}else this.sync()},series:function(){if(this._mounted)this.sync()},reducedMotion:function(){if(this._renderer){this.stop();this.draw();this.frame()}}},
 methods:{
  wanted(){return !!this.properties.active},
  sync(){if(!this._alive||this._hidden)return;const series=this.properties.series;if(this.wanted()){if((this._renderer||this._loading)&&this._series===series)return;this.initialize()}else{if(this._renderer||this._loading)this.dispose();if(this.properties.prepare&&series==='EA'&&this._prefetchSeries!==series){this._prefetchSeries=series;loadCAD().catch(()=>{this._prefetchSeries=null})}}},
  notify(ready,failed=false){if(this._notified===ready&&this._notifiedFailed===failed)return;this._notified=ready;this._notifiedFailed=failed;this.triggerEvent('modelready',{series:this.properties.series,ready,failed})},
  guard(epoch){if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=setTimeout(()=>{if(this._alive&&epoch===this._epoch&&!this.data.ready)this.contextLost(Error('Model preparation stalled'))},150000)},
  initialize(){if(!this._alive||this._hidden||!this.wanted())return;this.dispose();const epoch=++this._epoch;this._loading=true;this._series=this.properties.series;this.guard(epoch);this._state.reset();this.setData({ready:false,failed:false,loadProgress:0,loadDetail:''},()=>{
   const current=()=>this._alive&&!this._hidden&&epoch===this._epoch&&this.wanted();if(!current())return;
   const mount=cad=>{if(!current())return;this.setData({loadProgress:96,loadDetail:'正在准备画面'});this._canvasRequest=waitForCanvas(this,'#productCanvas',current);this._canvasRequest.promise.then(box=>{if(!box||!current())return;try{this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
    if(this.properties.contained){const cam=cad.photoCamera||{yaw:-.55,pitch:0,distance:19};cad={...cad,photoCamera:{...cam,center:[.36,.74,0]},stageProjection(w,h,series,zoom=1){const f=Math.min(w/12.5,h/4.8)*(cam.distance||19)*zoom,near=8,far=40;return new Float32Array([2*f/w,0,0,0,0,2*f/h,0,0,0,0,-(far+near)/(far-near),-1,0,0,-2*far*near/(far-near),0])}};}
    this._renderer=createMachineRenderer(box.node,{width:box.width,height:box.height,dpr,resolutionScale:1.25,freeView:true,photoStage:true,transparent:true,...cad,onAssetReady:()=>this.present(epoch),onAssetError:e=>{if(current())this.contextLost(e)}});this.present(epoch);
   }catch(error){if(current())this.contextLost(error)}}).catch(error=>{if(current())this.contextLost(error)})};
   if(this.properties.series==='EA')loadCAD(p=>{if(current()){this.guard(epoch);const fields=loadingFields(p);this.setData(fields);this.triggerEvent('modelprogress',{series:this.properties.series,progress:fields.loadProgress})}}).then(m=>{if(current())mount(m.createOptions())}).catch(e=>{if(current())this.contextLost(e)});else mount({});
  })},
  backdropLoaded(){this._backdropLoaded=true;this.present(this._epoch)},
  present(epoch){if(epoch!==this._epoch||!this._renderer||!this._alive||this._hidden)return;if(!this.data.ready)this.guard(epoch);this.draw();if(!this._renderer||!this._backdropLoaded||!this._renderer.getStats().texturesReady||this.data.ready)return;if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;this._loading=false;this.setData({ready:true,failed:false,loadProgress:100,loadDetail:''},()=>{if(epoch!==this._epoch||!this._renderer)return;this.draw();this.notify(true);this.frame()})},
  draw(){if(!this._renderer||this._hidden||!this._alive)return;try{this._renderer.draw('showroom',0,this.properties.series)}catch(error){this.contextLost(error)}},
  frame(){if(!this._alive||this._hidden||!this.properties.active||!this.data.ready||!this._renderer||this._timer!=null||this.properties.reducedMotion)return;const epoch=this._epoch;this._timer=setTimeout(()=>{this._timer=null;if(epoch!==this._epoch||!this._alive||this._hidden||!this.properties.active||!this._renderer)return;const now=Date.now(),dt=this._last?now-this._last:40;this._last=now;this._renderer.setView(this._state.tick(now,dt));this.draw();this.frame()},40)},
  stop(){if(this._timer!=null)clearTimeout(this._timer);this._timer=null;this._last=0},
  dispose(){if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;if(this._canvasRequest)this._canvasRequest.cancel();this._canvasRequest=null;this._loading=false;this._epoch++;this.stop();if(this._renderer)this._renderer.dispose();this._renderer=null;this._touch=null;if(this._alive){this.setData({ready:false});this.notify(false)}},
  contextLost(e){recordError('viewer',e||Error('Model frame unavailable'));this.dispose();if(this._alive){this.setData(failureFields(e));this.notify(false,true)}},
  retry(){this.initialize()},
  resetView(){if(!this._renderer)return;this._touch=null;this._renderer.setView(this._state.reset());this.draw();this.frame()},
  touchStart(e){if(!this.properties.active||!this.data.ready||!this._renderer||!e.touches||!e.touches.length)return;this._touch=e.touches.length>1?fingers(e.touches):{point:point(e.touches[0])};this._state.input(this._renderer.getView(),Date.now())},
  touchMove(e){if(!this.properties.active||!this.data.ready||!this._renderer||!e.touches||!e.touches.length)return;const old=this._touch;if(e.touches.length>1){const next=fingers(e.touches);if(old&&old.center){const view=this._renderer.getView();this._renderer.setZoom(view.zoom*next.distance/(old.distance||next.distance));this._renderer.pan(next.center[0]-old.center[0],next.center[1]-old.center[1])}this._touch=next}else{const next=point(e.touches[0]);if(old&&old.point)this._renderer.orbit(next[0]-old.point[0],next[1]-old.point[1]);this._touch={point:next}}this._state.input(this._renderer.getView(),Date.now());this.draw()},
  touchEnd(e){if(e.touches&&e.touches.length){this.touchStart(e);return}this._touch=null;this._state.release(Date.now());this.frame()}
 }
});
