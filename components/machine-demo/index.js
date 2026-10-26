const {createMachineRenderer,sceneInfo}=require('../../utils/machine-3d');
Component({
 options:{styleIsolation:'isolated'},
 properties:{kind:{type:String,value:'dimension'},series:{type:String,value:'EA'},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,phase:0,phaseLabel:'',parts:[],progress:0,posterKind:'dimension'},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._time=0;this._hidden=false},ready(){this.initialize()},detached(){this._alive=false;this._epoch++;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null}},
 pageLifetimes:{hide(){this._hidden=true;this.stopFrame()},show(){this._hidden=false;this.requestFrame()},resize(){if(this._alive)this.initialize()}},
 observers:{'kind,series':function(){const info=sceneInfo[this.properties.kind]||sceneInfo.dimension;this._time=0;this.setData({posterKind:{"clamp": "clamp", "clamp-stroke": "clamp", "mold": "clamp", "application": "clamp", "screw": "screw", "speed": "screw", "stroke": "screw", "heat": "screw", "power": "power", "material": "screw", "dimension": "dimension", "weight": "dimension", "spacing": "spacing", "ejector": "ejector"}[this.properties.kind]||'dimension',parts:info.parts,phaseLabel:info.phases[0],phase:0,progress:0});if(this._renderer){this._renderer.resetView();this.draw();this.requestFrame()}},'paused,reducedMotion':function(){this.stopFrame();this.draw();this.requestFrame()}},
 methods:{
  initialize(){
   if(!this._alive)return;const epoch=++this._epoch;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;this.setData({ready:false,failed:false});
   this.createSelectorQuery().select('#machineCanvas').fields({node:true,size:true}).exec(results=>{
    if(!this._alive||epoch!==this._epoch)return;
    try{const box=results&&results[0];if(!box||!box.node||!box.width||!box.height)throw Error('Canvas not ready');this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
     this._renderer=createMachineRenderer(this._canvas,{width:box.width,height:box.height,dpr});this.setData({ready:true});this.draw();this.requestFrame();
    }catch(_){this.fail()}
   })
  },
  fail(){this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;if(this._alive)this.setData({ready:false,failed:true})},
  draw(){if(!this._alive||this._hidden||!this._renderer)return;try{const result=this._renderer.draw(this.properties.kind,this._time||0,this.properties.series);if(!result)return;const info=sceneInfo[this.properties.kind]||sceneInfo.dimension;const progress=Math.round(result.progress*100);if(result.phase!==this.data.phase||Math.abs(progress-this.data.progress)>=4||!this.data.phaseLabel)this.setData({phase:result.phase,phaseLabel:info.phases[result.phase],parts:info.parts,progress})}catch(_){this.fail()}},
  requestFrame(){if(!this._alive||this._hidden||!this._renderer||this._raf||this.properties.paused||this.properties.reducedMotion)return;const epoch=this._epoch;
   const tick=()=>{this._raf=null;if(!this._alive||this._hidden||epoch!==this._epoch||!this._renderer)return;const now=Date.now();const dt=this._lastTime?Math.min(60,now-this._lastTime):0;this._lastTime=now;this._time+=(dt||16)/1000;if(now-(this._lastDraw||0)>=32){this._lastDraw=now;this.draw()}this.requestFrame()};
   this._raf=this._canvas.requestAnimationFrame(tick)
  },
  stopFrame(){if(this._raf&&this._canvas){try{this._canvas.cancelAnimationFrame(this._raf)}catch(_){}}this._raf=null;this._lastTime=0;this._lastDraw=0},
  replay(){this._time=0;this.draw();this.requestFrame()},
  resetView(){if(this._renderer){this._renderer.resetView();this.draw()}},
  touchStart(e){const p=e.touches&&e.touches[0];if(p)this._touch=[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y]},
  touchMove(e){const p=e.touches&&e.touches[0];if(!p||!this._touch||!this._renderer)return;const x=p.x===undefined?p.clientX:p.x,y=p.y===undefined?p.clientY:p.y;this._renderer.orbit(x-this._touch[0],y-this._touch[1]);this._touch=[x,y];this.draw()},
  touchEnd(){this._touch=null},
  contextLost(){this._epoch++;this.fail()},
  contextRestored(){if(this._alive&&!this._hidden)this.initialize()},
  retry(){this.initialize()}
 }
})
