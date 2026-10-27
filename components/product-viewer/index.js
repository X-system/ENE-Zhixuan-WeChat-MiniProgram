const {createMachineRenderer}=require('../../utils/machine-3d');
const {createViewState}=require('../../utils/product-view-state');
const point=p=>[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y];
function fingers(touches){const a=point(touches[0]),b=point(touches[1]);return {center:[(a[0]+b[0])/2,(a[1]+b[1])/2],distance:Math.hypot(b[0]-a[0],b[1]-a[1])}}
Component({
 options:{styleIsolation:'isolated'},
 properties:{series:{type:String,value:'EA'},active:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._state=createViewState()},ready(){this._mounted=true;if(this.properties.active)this.initialize()},detached(){this._alive=false;this.dispose()}},
 pageLifetimes:{hide(){this._hidden=true;this.stop();this._touch=null;this._state.release(Date.now())},show(){this._hidden=false;this.frame()},resize(){if(this.properties.active)this.initialize()}},
 observers:{active:function(active){if(!this._mounted)return;if(active)this.initialize();else this.dispose()},series:function(){if(this._mounted&&this.properties.active)this.initialize()},reducedMotion:function(){if(this._renderer){this.stop();this.draw();this.frame()}}},
 methods:{
  initialize(){if(!this._alive||!this.properties.active)return;this.dispose();const epoch=++this._epoch;this._state.reset();this.setData({ready:false,failed:false});
   this.createSelectorQuery().select('#productCanvas').fields({node:true,size:true}).exec(r=>{if(!this._alive||epoch!==this._epoch||!this.properties.active)return;try{const b=r&&r[0];if(!b||!b.node||!b.width||!b.height)throw Error('No canvas');this._canvas=b.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
    this._renderer=createMachineRenderer(b.node,{width:b.width,height:b.height,dpr,freeView:true,background:[245/255,247/255,250/255],onAssetReady:()=>this.draw(),onAssetError:()=>this.contextLost()});this.draw();if(!this._renderer||epoch!==this._epoch)return;this.setData({ready:true},()=>{if(this._alive&&epoch===this._epoch){this.draw();this.frame()}});}catch(_){this.contextLost()}})
  },
  draw(){if(!this._renderer||this._hidden||!this._alive)return;try{this._renderer.draw('showroom',0,this.properties.series)}catch(_){this.contextLost()}},
  // The clock starts after the native ready state commits, independent of touch
  // and Canvas RAF wakeup. A single timer is owned by the visible renderer.
  frame(){if(!this._alive||this._hidden||!this.properties.active||!this._renderer||this._timer!=null||this.properties.reducedMotion)return;const epoch=this._epoch;this._timer=setTimeout(()=>{this._timer=null;if(epoch!==this._epoch||!this._alive||this._hidden||!this.properties.active||!this._renderer)return;const now=Date.now(),dt=this._last?now-this._last:40;this._last=now;this._renderer.setView(this._state.tick(now,dt));this.draw();this.frame()},40)},
  stop(){if(this._timer!=null)clearTimeout(this._timer);this._timer=null;this._last=0},
  dispose(){this._epoch++;this.stop();if(this._renderer)this._renderer.dispose();this._renderer=null;this._touch=null;if(this._alive)this.setData({ready:false})},
  contextLost(){this.dispose();if(this._alive)this.setData({failed:true})},
  retry(){this.initialize()},
  resetView(){if(!this._renderer)return;this._touch=null;this._renderer.setView(this._state.reset());this.draw();this.frame()},
  touchStart(e){if(!this._renderer||!e.touches||!e.touches.length)return;this._touch=e.touches.length>1?fingers(e.touches):{point:point(e.touches[0])};this._state.input(this._renderer.getView(),Date.now())},
  touchMove(e){if(!this._renderer||!e.touches||!e.touches.length)return;const old=this._touch;if(e.touches.length>1){const next=fingers(e.touches);if(old&&old.center){const view=this._renderer.getView();this._renderer.setZoom(view.zoom*next.distance/(old.distance||next.distance));this._renderer.pan(next.center[0]-old.center[0],next.center[1]-old.center[1])}this._touch=next}else{const next=point(e.touches[0]);if(old&&old.point)this._renderer.orbit(next[0]-old.point[0],next[1]-old.point[1]);this._touch={point:next}}this._state.input(this._renderer.getView(),Date.now());this.draw()},
  touchEnd(e){if(e.touches&&e.touches.length){this.touchStart(e);return}this._touch=null;this._state.release(Date.now());this.frame()}
 }
});
