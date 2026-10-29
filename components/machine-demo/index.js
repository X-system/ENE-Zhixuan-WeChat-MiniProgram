const {createMachineRenderer,sceneAt}=require('../../utils/machine-3d');
const posters={clamp:'clamp',spacing:'spacing',speed:'speed',stroke:'stroke','clamp-stroke':'clamp-stroke',mold:'mold',ejector:'ejector',power:'power',heat:'heat',dimension:'dimension',weight:'weight',screw:'diameter',material:'material'};
Component({
 options:{styleIsolation:'isolated'},
 properties:{kind:{type:String,value:'dimension'},series:{type:String,value:'EA'},diameter:{type:Number,value:0},industryIndex:{type:Number,value:0},specValue:{type:String,value:''},machineName:{type:String,value:''},paused:{type:Boolean,value:false},reducedMotion:{type:Boolean,value:false}},
 data:{ready:false,failed:false,phase:0,phaseLabel:'',parts:[],progress:0,posterKind:'dimension',labels:[],annotation:'',sceneNote:'',metrics:[]},
 lifetimes:{attached(){this._alive=true;this._epoch=0;this._time=0;this._hidden=false},ready(){this._mounted=true;this.initialize()},detached(){this._alive=false;this.dispose()}},
 pageLifetimes:{hide(){this._hidden=true;this.dispose()},show(){this._hidden=false;if(this._mounted)this.initialize()},resize(){if(this._alive&&this._mounted)this.initialize()}},
 observers:{'kind,series,diameter,industryIndex,specValue,machineName':function(){const p=this.properties,scene=sceneAt(p.kind,0,p.series,this.context()),info=scene.info;this._time=0;this.setData({posterKind:p.kind==='application'?'application-'+Math.max(0,Math.min(5,p.industryIndex||0)):(p.series==='MA'&&['speed','power','dimension','weight'].includes(p.kind))?posters[p.kind]+'-ma':posters[p.kind]||'dimension',parts:info.parts,annotation:scene.annotation||'',sceneNote:scene.note||'',metrics:scene.metrics||[],labels:[],phaseLabel:scene.phaseLabel||info.phases[0],phase:0,progress:0});if(this._mounted&&!this._hidden)this.initialize()},'paused,reducedMotion':function(){this.stopFrame();this.draw(true);this.requestFrame()}},
 methods:{
  context(){const p=this.properties;return {diameter:p.diameter,industryIndex:p.industryIndex,specValue:p.specValue,machineName:p.machineName}},
  initialize(){if(!this._alive||this._hidden)return;this.dispose();const epoch=++this._epoch;this._time=0;this.setData({ready:false,failed:false});const mount=options=>{if(!this._alive||this._hidden||epoch!==this._epoch)return;this.createSelectorQuery().select('#machineCanvas').fields({node:true,size:true}).exec(results=>{if(!this._alive||this._hidden||epoch!==this._epoch)return;try{const box=results&&results[0];if(!box||!box.node||!box.width||!box.height)throw Error('Canvas not ready');this._canvas=box.node;let dpr=1;try{dpr=(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync()).pixelRatio||1}catch(_){}
    this._renderer=createMachineRenderer(this._canvas,{width:box.width,height:box.height,dpr,...options,onAssetReady:()=>this.present(epoch),onAssetError:()=>{if(epoch===this._epoch)this.fail()}});this.present(epoch);
   }catch(_){if(epoch===this._epoch)this.fail()}})};
   if(this.properties.kind==='application')mount({});else if(typeof require.async!=='function')this.fail();else require.async('../../cad-ea-0/model.js').then(m=>m.load()).then(m=>{if(this._alive&&!this._hidden&&epoch===this._epoch)mount(m.createTechnicalOptions(this.properties.kind,this.properties.series,this.context()))}).catch(()=>{if(epoch===this._epoch)this.fail()});
  },
  present(epoch){if(epoch!==this._epoch||!this._renderer||!this._alive||this._hidden)return;this.draw(true);if(!this._renderer||!this._renderer.getStats().texturesReady||this.data.ready)return;this.setData({ready:true},()=>{if(epoch!==this._epoch||!this._renderer)return;this.draw(true);this.requestFrame()})},
  dispose(){this._epoch++;this.stopFrame();if(this._renderer)this._renderer.dispose();this._renderer=null;this._touch=null;if(this._alive)this.setData({ready:false})},
  fail(){this.dispose();if(this._alive)this.setData({ready:false,failed:true,labels:[]})},
  draw(force=false){if(!this._alive||this._hidden||!this._renderer)return;try{const result=this._renderer.draw(this.properties.kind,this._time||0,this.properties.series,this.context());if(!result)return;const progress=Math.round(result.progress*100);if(force||this.properties.kind==='clamp'||result.phase!==this.data.phase||Math.abs(progress-this.data.progress)>=4||!this.data.phaseLabel)this.setData({phase:result.phase,phaseLabel:result.phaseLabel,parts:result.parts,progress,labels:result.labels||[],annotation:result.annotation||'',sceneNote:result.note||'',metrics:result.metrics||[]})}catch(_){this.fail()}},
  requestFrame(){if(!this._alive||this._hidden||!this._renderer||!this.data.ready||this._raf!=null||this.properties.paused||this.properties.reducedMotion)return;const epoch=this._epoch;this._raf=setTimeout(()=>{this._raf=null;if(!this._alive||this._hidden||epoch!==this._epoch||!this._renderer)return;const now=Date.now(),dt=this._lastTime?Math.min(100,now-this._lastTime):40;this._lastTime=now;this._time+=dt/1000;this.draw();this.requestFrame()},40)},
  stopFrame(){if(this._raf!=null)clearTimeout(this._raf);this._raf=null;this._lastTime=0},
  replay(){this._time=0;this.draw(true);this.requestFrame()},
  resetView(){if(this._renderer){this._renderer.resetView();this.draw(true)}},
  touchStart(e){this._touch=null;this._multiTouch=!!(e.touches&&e.touches.length>1);const p=e.touches&&e.touches[0];if(p&&!this._multiTouch)this._touch=[p.x===undefined?p.clientX:p.x,p.y===undefined?p.clientY:p.y]},
  touchMove(e){if(!e.touches||e.touches.length!==1){this._touch=null;this._multiTouch=true;return}if(this._multiTouch)return;const p=e.touches[0];if(!p||!this._touch||!this._renderer)return;const x=p.x===undefined?p.clientX:p.x,y=p.y===undefined?p.clientY:p.y;this._renderer.orbit(x-this._touch[0],y-this._touch[1]);this._touch=[x,y];this.draw(true)},
  touchEnd(e={}){this._touch=null;if(!e.touches||!e.touches.length)this._multiTouch=false},
  contextLost(){this.fail()},contextRestored(){if(this._alive&&!this._hidden)this.initialize()},retry(){this.initialize()}
 }
});
