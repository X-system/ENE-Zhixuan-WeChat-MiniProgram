const {createMachineRenderer,sceneInfo,applicationInfo}=require('../../utils/machine-3d');
const posters={clamp:'clamp','clamp-stroke':'clamp',mold:'mold',screw:'diameter',speed:'screw',stroke:'screw',heat:'heat',power:'power',material:'screw',dimension:'dimension',weight:'dimension',spacing:'spacing',ejector:'ejector'};
Component({
 options:{styleIsolation:'isolated'},
 properties:{kind:{type:String,value:'dimension'},series:{type:String,value:'EA'},diameter:{type:Number,value:0},industryIndex:{type:Number,value:0},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,phase:0,phaseLabel:'',parts:[],progress:0,posterKind:'dimension',labels:[],annotation:'',sceneNote:''},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._time=0;this._hidden=false},ready(){this.initialize()},detached(){this._alive=false;this._epoch++;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null}},
 pageLifetimes:{hide(){this._hidden=true;this.stopFrame()},show(){this._hidden=false;this.requestFrame()},resize(){if(this._alive)this.initialize()}},
 observers:{'kind,series,diameter,industryIndex':function(){const p=this.properties,info=sceneInfo[p.kind]||sceneInfo.dimension,app=applicationInfo[Math.max(0,Math.min(5,p.industryIndex||0))];this._time=0;this.setData({posterKind:p.kind==='application'?'application-'+Math.max(0,Math.min(5,p.industryIndex||0)):((p.series==='MA'&&['speed','stroke','material','power'].includes(p.kind))?(p.kind==='power'?'power-ma':'screw-ma'):posters[p.kind])||'dimension',parts:p.kind==='application'?app.parts:info.parts,annotation:p.kind==='screw'&&p.diameter>0?'Ø '+p.diameter+' mm':p.kind==='application'?app.name:p.kind==='heat'?'电能 → 加热圈 → 料筒':'',sceneNote:p.kind==='application'?app.note:p.kind==='heat'?'橙色与箭头只表示供热，不表示温度或实际耗电量':p.kind==='screw'?'标尺跨越螺纹外缘，不表示料筒外径':'',labels:[],phaseLabel:info.phases[0],phase:0,progress:0});if(this._renderer){this._renderer.resetView();this.draw(true);this.requestFrame()}},'paused,reducedMotion':function(){this.stopFrame();this.draw(true);this.requestFrame()}},
 methods:{
  initialize(){
   if(!this._alive)return;const epoch=++this._epoch;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;this.setData({ready:false,failed:false});
   this.createSelectorQuery().select('#machineCanvas').fields({node:true,size:true}).exec(results=>{
    if(!this._alive||epoch!==this._epoch)return;
    try{const box=results&&results[0];if(!box||!box.node||!box.width||!box.height)throw Error('Canvas not ready');this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
     this._renderer=createMachineRenderer(this._canvas,{width:box.width,height:box.height,dpr});this.setData({ready:true});this.draw(true);this.requestFrame();
    }catch(_){this.fail()}
   })
  },
  fail(){this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;if(this._alive)this.setData({ready:false,failed:true,labels:[]})},
  draw(force=false){if(!this._alive||this._hidden||!this._renderer)return;try{const result=this._renderer.draw(this.properties.kind,this._time||0,this.properties.series,{diameter:this.properties.diameter,industryIndex:this.properties.industryIndex});if(!result)return;const info=sceneInfo[this.properties.kind]||sceneInfo.dimension,progress=Math.round(result.progress*100);if(force||result.phase!==this.data.phase||Math.abs(progress-this.data.progress)>=4||!this.data.phaseLabel)this.setData({phase:result.phase,phaseLabel:result.phaseLabel||info.phases[result.phase],parts:result.parts||info.parts,progress,labels:result.labels||[],annotation:result.annotation||'',sceneNote:result.note||''})}catch(_){this.fail()}},
  requestFrame(){if(!this._alive||this._hidden||!this._renderer||this._raf||this.properties.paused||this.properties.reducedMotion)return;const epoch=this._epoch;
   const tick=()=>{this._raf=null;if(!this._alive||this._hidden||epoch!==this._epoch||!this._renderer)return;const now=Date.now(),dt=this._lastTime?Math.min(60,now-this._lastTime):0;this._lastTime=now;this._time+=(dt||16)/1000;if(now-(this._lastDraw||0)>=32){this._lastDraw=now;this.draw()}this.requestFrame()};
   this._raf=this._canvas.requestAnimationFrame(tick)
  },
  stopFrame(){if(this._raf&&this._canvas){try{this._canvas.cancelAnimationFrame(this._raf)}catch(_){}}this._raf=null;this._lastTime=0;this._lastDraw=0},
  replay(){this._time=0;this.draw(true);this.requestFrame()},
  resetView(){if(this._renderer){this._renderer.resetView();this.draw(true)}},
  touchStart(e){const p=e.touches&&e.touches[0];if(p)this._touch=[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y]},
  touchMove(e){const p=e.touches&&e.touches[0];if(!p||!this._touch||!this._renderer)return;const x=p.x===undefined?p.clientX:p.x,y=p.y===undefined?p.clientY:p.y;this._renderer.orbit(x-this._touch[0],y-this._touch[1]);this._touch=[x,y];this.draw(true)},
  touchEnd(){this._touch=null},
  contextLost(){this._epoch++;this.fail()},
  contextRestored(){if(this._alive&&!this._hidden)this.initialize()},
  retry(){this.initialize()}
 }
})
