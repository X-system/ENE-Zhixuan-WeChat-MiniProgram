const {loadCAD,recordError}=require('../../utils/cad-loader');
const {loadingFields,failureFields}=require('../../utils/model-loading');
const {waitForCanvas}=require('../../utils/model-canvas');
const {createMachineRenderer,sceneAt}=require('../../utils/machine-3d');
const {createViewState}=require('../../utils/product-view-state');
const {layoutLabels,layoutMeasurements,loadChevrons}=require('../../utils/technical-labels');
const point=p=>[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y];
const gesture=touches=>{const a=point(touches[0]),b=touches[1]?point(touches[1]):a;return {count:touches.length,x:(a[0]+b[0])/2,y:(a[1]+b[1])/2,distance:Math.hypot(a[0]-b[0],a[1]-b[1])}};
Component({
 options:{styleIsolation:'isolated'},
 properties:{kind:{type:String,value:'dimension'},series:{type:String,value:'EA'},diameter:{type:Number,value:0},industryIndex:{type:Number,value:0},specValue:{type:String,value:''},machineName:{type:String,value:''},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,loadProgress:0,loadDetail:'',phase:0,phaseLabel:'',parts:[],progress:0,labels:[],measurements:[],loadCues:[],annotation:'',sceneNote:'',metrics:[]},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._time=0;this._hidden=false;this._viewState=createViewState({autoRotate:false,autoRestore:false})},ready(){this._mounted=true;this.initialize()},detached(){this._alive=false;this.dispose()}},
 pageLifetimes:{hide(){this._hidden=true;this.dispose()},show(){this._hidden=false;if(this._mounted)this.initialize()},resize(){if(this._alive&&this._mounted)this.initialize()}},
 observers:{'kind,series,diameter,industryIndex,specValue,machineName':function(){const p=this.properties,scene=sceneAt(p.kind,0,p.series,this.context()),info=scene.info;this._time=0;this.setData({parts:info.parts,annotation:scene.annotation||'',sceneNote:scene.note||'',metrics:scene.metrics||[],labels:[],measurements:[],loadCues:[],phaseLabel:scene.phaseLabel||info.phases[0],phase:0,progress:0});if(this._mounted&&!this._hidden)this.initialize()},'paused,reducedMotion':function(){this.stopFrame();this.draw(true);this.requestFrame()}},
 methods:{
  context(){const p=this.properties;return {diameter:p.diameter,industryIndex:p.industryIndex,specValue:p.specValue,machineName:p.machineName}},
  guard(epoch){if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=setTimeout(()=>{if(this._alive&&epoch===this._epoch&&!this.data.ready)this.fail(Error('Model preparation stalled'))},150000)},
  initialize(){if(!this._alive||this._hidden)return;this.dispose();const epoch=++this._epoch;this.guard(epoch);this._time=0;this.setData({ready:false,failed:false,loadProgress:0,loadDetail:''});
   const current=()=>this._alive&&!this._hidden&&epoch===this._epoch;
   const mount=options=>{if(!current())return;this.setData({loadProgress:96,loadDetail:'正在准备画面'});this._canvasRequest=waitForCanvas(this,'#machineCanvas',current);this._canvasRequest.promise.then(box=>{if(!box||!current())return;try{this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
    this._stageSize=box;this._viewState.reset();this._renderer=createMachineRenderer(this._canvas,{width:box.width,height:box.height,dpr,...options,background:[1,1,1],freeView:true,adaptivePan:true,onAssetReady:()=>this.present(epoch),onAssetError:e=>{if(current())this.fail(e)}});this.present(epoch);
   }catch(error){if(current())this.fail(error)}}).catch(error=>{if(current())this.fail(error)})};
   if(this.properties.kind==='application')mount({});else loadCAD(p=>{if(current()){this.guard(epoch);this.setData(loadingFields(p))}}).then(m=>{if(current())mount(m.createTechnicalOptions(this.properties.kind,this.properties.series,this.context()))}).catch(e=>{if(current())this.fail(e)});
  },
  present(epoch){if(epoch!==this._epoch||!this._renderer||!this._alive||this._hidden)return;if(!this.data.ready)this.guard(epoch);this.draw(true);if(!this._renderer||!this._renderer.getStats().texturesReady||this.data.ready)return;if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;this.setData({ready:true,failed:false,loadProgress:100,loadDetail:''},()=>{if(epoch!==this._epoch||!this._renderer)return;this.draw(true);this.requestFrame()})},
  dispose(){if(this._loadGuard!=null)clearTimeout(this._loadGuard);this._loadGuard=null;if(this._canvasRequest)this._canvasRequest.cancel();this._canvasRequest=null;this._epoch++;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;this._touch=null;if(this._alive)this.setData({ready:false})},
  fail(e){recordError('parameter',e||Error('Model frame unavailable'));this.dispose();if(this._alive)this.setData({ready:false,labels:[],measurements:[],loadCues:[],...failureFields(e)})},
  draw(force=false){if(!this._alive||this._hidden||!this._renderer)return;try{const result=this._renderer.draw(this.properties.kind,this._time||0,this.properties.series,this.context());if(!result)return;const progress=Math.round(result.progress*100),box=this._stageSize||{};this.setData({phase:result.phase,phaseLabel:result.phaseLabel,parts:result.parts,progress,labels:layoutLabels(result.labels||[],result.modelBounds,box.width,box.height),measurements:layoutMeasurements(result.measurements||[],result.modelBounds,box.width,box.height),loadCues:loadChevrons(result.loadEffect,result.modelBounds),annotation:result.annotation||'',sceneNote:result.note||'',metrics:result.metrics||[]})}catch(_){this.fail()}},
  requestFrame(){if(!this._alive||this._hidden||!this._renderer||!this.data.ready||this._raf!=null||this.properties.kind==='dimension'||this.properties.paused||this.properties.reducedMotion)return;const epoch=this._epoch;this._raf=setTimeout(()=>{this._raf=null;if(!this._alive||this._hidden||epoch!==this._epoch||!this._renderer)return;const now=Date.now(),dt=this._lastTime?Math.min(100,now-this._lastTime):40;this._lastTime=now;this._time+=dt/1000;this._renderer.setView(this._viewState.tick(now,dt));this.draw();this.requestFrame()},40)},
  // A dimensions view has no animated mechanism or automatic camera. Merge
  // touch bursts into one frame, rather than draw per event AND on the clock.
  requestGestureFrame(){if(this._gestureFrame!=null)return;const epoch=this._epoch;this._gestureFrame=setTimeout(()=>{this._gestureFrame=null;if(epoch===this._epoch&&this._alive&&!this._hidden)this.draw(true)},16)},
  stopGestureFrame(){if(this._gestureFrame!=null)clearTimeout(this._gestureFrame);this._gestureFrame=null},
  stopFrame(){if(this._raf!=null)clearTimeout(this._raf);this._raf=null;this._lastTime=0;this.stopGestureFrame()},
  replay(){this._time=0;this.draw(true);this.requestFrame()},
  resetView(){if(this._renderer){this.stopGestureFrame();this._renderer.setView(this._viewState.reset());this.draw(true);this.requestFrame()}},
  touchStart(e){if(!this._renderer||!e.touches||!e.touches.length)return;this._touch=gesture(e.touches);this._viewState.input(this._renderer.getView(),Date.now())},
  touchMove(e){if(!this._renderer||!e.touches||!e.touches.length)return;const g=gesture(e.touches),old=this._touch;if(!old||old.count!==g.count){this.touchStart(e);return}if(g.count===1)this._renderer.orbit(g.x-old.x,g.y-old.y);else{const v=this._renderer.getView();if(old.distance>1)this._renderer.setZoom(v.zoom*g.distance/old.distance);this._renderer.pan(g.x-old.x,g.y-old.y)}this._touch=g;this._viewState.input(this._renderer.getView(),Date.now());if(this.properties.kind==='dimension')this.requestGestureFrame();else this.draw(true)},
  touchEnd(e={}){if(this._gestureFrame!=null){this.stopGestureFrame();this.draw(true)}this._touch=null;if(e.touches&&e.touches.length)this.touchStart(e);else this._viewState.release(Date.now())},
  contextLost(){this.fail()},contextRestored(){if(this._alive&&!this._hidden)this.initialize()},retry(){this.initialize()}
 }
});
