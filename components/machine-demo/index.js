const {createMachineRenderer,sceneAt,sceneInfo,applicationInfo}=require('../../utils/machine-3d');
const posters={clamp:'clamp',spacing:'spacing',speed:'speed',stroke:'stroke','clamp-stroke':'clamp-stroke',mold:'mold',ejector:'ejector',power:'power',heat:'heat',dimension:'dimension',weight:'weight',screw:'diameter',material:'material'};
Component({
 options:{styleIsolation:'isolated'},
 properties:{kind:{type:String,value:'dimension'},series:{type:String,value:'EA'},diameter:{type:Number,value:0},industryIndex:{type:Number,value:0},specValue:{type:String,value:''},machineName:{type:String,value:''},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,phase:0,phaseLabel:'',parts:[],progress:0,posterKind:'dimension',labels:[],annotation:'',sceneNote:'',metrics:[]},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._time=0;this._hidden=false},ready(){this.initialize()},detached(){this._alive=false;this._epoch++;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null}},
 pageLifetimes:{hide(){this._hidden=true;this.stopFrame()},show(){this._hidden=false;this.requestFrame()},resize(){if(this._alive)this.initialize()}},
 observers:{'kind,series,diameter,industryIndex,specValue,machineName':function(){const p=this.properties,context={diameter:p.diameter,industryIndex:p.industryIndex,specValue:p.specValue,machineName:p.machineName},scene=sceneAt(p.kind,0,p.series,context),info=scene.info;this._time=0;this._zoom=1;this.setData({posterKind:p.kind==='application'?'application-'+Math.max(0,Math.min(5,p.industryIndex||0)):(p.series==='MA'&&['speed','power','dimension','weight'].includes(p.kind))?posters[p.kind]+'-ma':posters[p.kind]||'dimension',parts:info.parts,annotation:scene.annotation||'',sceneNote:scene.note||'',metrics:scene.metrics||[],labels:[],phaseLabel:scene.phaseLabel||info.phases[0],phase:0,progress:0});if(this._renderer){this._renderer.resetView();this.draw(true);this.requestFrame()}},'paused,reducedMotion':function(){this.stopFrame();this.draw(true);this.requestFrame()}},
 methods:{
  initialize(){
   if(!this._alive)return;const epoch=++this._epoch;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;this.setData({ready:false,failed:false});
   this.createSelectorQuery().select('#machineCanvas').fields({node:true,size:true}).exec(results=>{
    if(!this._alive||epoch!==this._epoch)return;
    try{const box=results&&results[0];if(!box||!box.node||!box.width||!box.height)throw Error('Canvas not ready');this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
     this._renderer=createMachineRenderer(this._canvas,{width:box.width,height:box.height,dpr,onAssetReady:()=>{if(this._alive&&!this._hidden)this.draw(true)},onAssetError:()=>this.fail()});this.setData({ready:true});this.draw(true);this.requestFrame();
    }catch(_){this.fail()}
   })
  },
  fail(){this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;if(this._alive)this.setData({ready:false,failed:true,labels:[]})},
  draw(force=false){if(!this._alive||this._hidden||!this._renderer)return;try{const result=this._renderer.draw(this.properties.kind,this._time||0,this.properties.series,{diameter:this.properties.diameter,industryIndex:this.properties.industryIndex,specValue:this.properties.specValue,machineName:this.properties.machineName});if(!result)return;const info=sceneInfo[this.properties.kind]||sceneInfo.dimension,progress=Math.round(result.progress*100);if(force||result.phase!==this.data.phase||Math.abs(progress-this.data.progress)>=4||!this.data.phaseLabel)this.setData({phase:result.phase,phaseLabel:result.phaseLabel||info.phases[result.phase],parts:result.parts||info.parts,progress,labels:result.labels||[],annotation:result.annotation||'',sceneNote:result.note||'',metrics:result.metrics||[]})}catch(_){this.fail()}},
  requestFrame(){if(!this._alive||this._hidden||!this._renderer||this._raf||this.properties.paused||this.properties.reducedMotion)return;const epoch=this._epoch;
   const tick=()=>{this._raf=null;if(!this._alive||this._hidden||epoch!==this._epoch||!this._renderer)return;const now=Date.now(),dt=this._lastTime?Math.min(60,now-this._lastTime):0;this._lastTime=now;this._time+=(dt||16)/1000;if(now-(this._lastDraw||0)>=32){this._lastDraw=now;this.draw()}this.requestFrame()};
   this._raf=this._canvas.requestAnimationFrame(tick)
  },
  stopFrame(){if(this._raf&&this._canvas){try{this._canvas.cancelAnimationFrame(this._raf)}catch(_){}}this._raf=null;this._lastTime=0;this._lastDraw=0},
  replay(){this._time=0;this.draw(true);this.requestFrame()},
  resetView(){this._zoom=1;if(this._renderer){this._renderer.resetView();this.draw(true)}},
  touchDistance(t){const x=p=>p.x===undefined?p.clientX:p.x,y=p=>p.y===undefined?p.clientY:p.y;return Math.hypot(x(t[1])-x(t[0]),y(t[1])-y(t[0]))},
  touchStart(e){if(e.touches&&e.touches.length>1){this._pinch={distance:this.touchDistance(e.touches),zoom:this._zoom||1};return}const p=e.touches&&e.touches[0];if(p)this._touch=[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y]},
  touchMove(e){if(e.touches&&e.touches.length>1&&this._pinch&&this._renderer){const d=this.touchDistance(e.touches);this._zoom=Math.max(.75,Math.min(2.4,this._pinch.zoom*d/(this._pinch.distance||1)));this._renderer.setZoom(this._zoom);this.draw(true);return}const p=e.touches&&e.touches[0];if(!p||!this._touch||!this._renderer)return;const x=p.x===undefined?p.clientX:p.x,y=p.y===undefined?p.clientY:p.y;this._renderer.orbit(x-this._touch[0],y-this._touch[1]);this._touch=[x,y];this.draw(true)},
  touchEnd(){this._touch=null;this._pinch=null},
  contextLost(){this._epoch++;this.fail()},
  contextRestored(){if(this._alive&&!this._hidden)this.initialize()},
  retry(){this.initialize()}
 }
})
