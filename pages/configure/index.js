const {machines,industries,names,imgs}=require('../../utils/data');
const {tap,success}=require('../../utils/haptic');
const {getLayout}=require('../../utils/layout');
const {detailFor}=require('../../utils/spec-details');
const {guideStyle}=require('../../utils/screw-guide');
const colorMap=['#7fcceb','#b8def0','#8db6cf','#d7e2e8','#a8c9dc'];
Page({
 // R6 presentation state is separate from the preserved configuration model.
 onShow(){this._visible=true;this.setData({pageVisible:true,reducedMotion:!!wx.getStorageSync('ene-reduced-motion')});this.refreshMaterials();this.syncProgress();this.measureScrew()},
 refreshMaterials(){const query=(this.data.materialQuery||'').trim().toLowerCase(),all=this.data.materials||[];this.setData({visibleMaterials:query?all.filter(item=>(item.code+' '+item.name).toLowerCase().includes(query)):this.data.showAllMaterials?all:all.slice(0,6)})},
 searchMaterials(e){this.setData({materialQuery:e.detail.value});this.refreshMaterials()},
 clearMaterialSearch(){this.setData({materialQuery:''});this.refreshMaterials()},
 toggleAllMaterials(){tap();this.setData({showAllMaterials:!this.data.showAllMaterials});this.refreshMaterials();},
 openScrewHelp(){tap();this.setData({screwHelpOpen:true})},
 closeScrewHelp(){this.setData({screwHelpOpen:false})},
 syncProgress(){
  const step=this.data.step,done=this.data.completed||[];
  this.setData({progress:['螺杆','行业','材料'].map((label,index)=>({label,status:step===index+1?'active':done[index]?'done':'pending',state:step===index+1?'正在选配':done[index]?'选配完成':'待选配'}))})
 },
 confirmCurrent(){const index=this.data.step-1;if(index>=0&&index<3){const completed=this.data.completed.slice();completed[index]=true;this.setData({completed});this.syncProgress()}},
 openChoice(e){
  if(this._stepChanging||this.data.leaving)return;
  const kind=e.currentTarget.dataset.kind,m=this.data.machine;
  const details={
   screw:{id:'screw',title:'螺杆直径',value:this.data.screws[this.data.screwIndex]+' mm',meaning:'螺杆直径指螺纹棱外缘的名义直径，不是料筒外径。当前对应注射重量 '+this.data.shots[this.data.screwIndex]+' g（PS）。',selection:'结合制品单次注射量、材料及工艺核对，不能只凭直径判断适用性。',caution:'PS注射重量是参考口径，换用其他材料时需校核实际注射量。',diameter:Number(this.data.screws[this.data.screwIndex]),demoLabel:'蓝色标尺测量螺纹外缘之间的直径，显示当前所选规格',editStep:1},
   industry:{id:'application',title:'应用行业',value:industries[this.data.industryIndex][0],meaning:'已选择的应用方向用于整理制品需求，并关联本页可选材料。',selection:'设备与模具是否适配，仍需结合制品尺寸、模腔数量及材料确认。',caution:'重新选择其他行业后，将清空原材料勾选，避免沿用不匹配的清单。',industryIndex:this.data.industryIndex,demoLabel:'展示当前所选行业的典型制品外形与成型特征，具体制品仍需核对模具',editStep:2},
   material:{id:'material',title:'原材料',value:this.data.selectedLabels+(this.data.other?((this.data.selectedLabels?'、':'')+this.data.other):''),meaning:'本方案已选择的材料意向，可多选并填写其他材料。',selection:'结合具体牌号、含水率和加工窗口与技术人员核对工艺。',caution:'材料示意不是具体牌号认证；实际工艺以设备及材料技术文件为准。',demoLabel:'颗粒经料斗进入料筒，螺杆塑化输送',editStep:3}
  };
  const detail=details[kind];if(!detail)return;
  detail.series=m.series;detail.machineName=m.name;detail.configurable=true;tap();this.setData({specDetail:detail,demoPaused:!!this.data.reducedMotion})
 },
 reconfigure(e){const step=Number(e.detail&&e.detail.step);if(!this.data.specDetail||step!==this.data.specDetail.editStep)return;this.closeSpec();this.changeStep(step)},
 goStep(e){const target=Number(e.currentTarget.dataset.step);if(!Number.isInteger(target)||target<0||target>=this.data.step||this._stepChanging||this.data.leaving)return;tap();this.changeStep(target)},
 data:{specDetail:null,demoPaused:true,guideStyle:'',step:0,direction:'forward',stepMotion:false,stepLeaving:false,leaving:false,machine:null,screws:[],screwCardSize:100,shots:[],screwIndex:0,industryIndex:0,previousIndustryIndex:0,industryMotion:true,applicationPhotoHeight:180,applicationChoicesHeight:132,applicationWorkspaceHeight:576,applicationBottom:180,industries,materials:[],selected:{},selectedLabels:'',selectedCount:0,selectedCodes:[],other:'',gallery:[imgs.front,imgs.angle,imgs.side],screwPulse:false,editingKey:'',successOpen:false,layout:getApp().globalData.layout,bottomDense:false,fromCatalog:false},
 onLoad(query={}){
  this._timers={}
  this._unloaded=false
  this._visible=true
  this._cartAdded=false
  this._stepChanging=false
  this._pageScrollTop=0
  const editingKey=query.editKey?decodeURIComponent(query.editKey):''
  const cart=wx.getStorageSync('ene-cart')||[]
  const editingItem=editingKey?cart.find(item=>item.key===editingKey):null
  const storedMachine=editingItem?editingItem.machine:getApp().globalData.selectedMachine
  const m=storedMachine&&machines.find(item=>item.id===storedMachine.id)
  if(!m){wx.navigateBack();return}
  const screwPairs=m.screws||[]
  const screws=screwPairs.map(item=>item[0])
  const shots=screwPairs.map(item=>item[1])
  const savedDraft=!editingItem&&wx.getStorageSync('ene-config-draft')
  const draft=!query.fromCatalog&&savedDraft&&savedDraft.machineId===m.id?savedDraft:null
  const clamp=(value,max)=>Math.min(max,Math.max(0,Math.floor(Number(value)||0)))
  const industryIndex=editingItem?Math.max(0,industries.findIndex(item=>item[0]===editingItem.application)):clamp(draft&&draft.industryIndex,industries.length-1)
  let selected=editingItem?(editingItem.materials||[]).reduce((map,code)=>{map[code]=true;return map},{}):(draft&&draft.selected||{})
  const allowed=new Set(industries[industryIndex][2]);selected=Object.keys(selected&&typeof selected==='object'?selected:{}).reduce((map,code)=>{if(allowed.has(code)&&selected[code])map[code]=true;return map},{});
  const layout=getLayout()
  this.setData({
   steps:['设备参数','螺杆','行业','材料','确认'],progress:[],completed:[false,false,false],visibleMaterials:[],materialQuery:'',showAllMaterials:false,screwHelpOpen:false,pageVisible:true,reducedMotion:!!wx.getStorageSync('ene-reduced-motion'),
   machine:m,screwCardSize:this.screwCardSize(layout,screws.length),gallery:m.gallery||[imgs.front,imgs.angle,imgs.side],screws,shots,industryIndex,previousIndustryIndex:industryIndex,materials:this.materialsFor(industryIndex),
   screwIndex:editingItem?Math.max(0,screws.indexOf(editingItem.screw)):clamp(draft&&draft.screwIndex,screws.length-1),
   selected,selectedLabels:Object.keys(selected).join('、'),selectedCount:Object.keys(selected).length,selectedCodes:Object.keys(selected),
   other:editingItem?(editingItem.other||''):String(draft&&draft.other||'').slice(0,120),editingKey,fromCatalog:query.fromCatalog==='1',
   applicationPhotoHeight:Math.round(Math.min(220,Math.max(140,(layout.windowWidth-64)*.56))),step:editingItem?4:draft?(draft.flowVersion===2?clamp(draft.step,4):clamp(draft.step,3)+1):0,completed:editingItem?[true,true,true]:draft&&draft.flowVersion===2?([0,1,2].map(i=>!!(Array.isArray(draft.completed)&&draft.completed[i]))):draft?[Number(draft.step)>0,Number(draft.step)>1,Number(draft.step)>2]:[false,false,false],layout,guideStyle:this.initialScrewGuide(layout),flowVersion:2
  });this.refreshMaterials();this.syncProgress()
 },
 onReady(){this.measureScrew();this.focusScrew()},
 screwCardSize(layout,count){const width=Math.min(760,Number(layout&&layout.windowWidth)||375),columns=count>3?2:3,inset=width<=350?48:64;return Math.round((width-inset-8*(columns-1))/columns*100)/100},
 initialScrewGuide(layout){const width=Number(layout&&layout.windowWidth)||375;const stageWidth=width-24;return guideStyle(stageWidth,stageWidth*9/16)},
 measureScrew(){
  if(!wx.createSelectorQuery||this.data.step!==1||this._unloaded||this._visible===false)return
  const epoch=this._glassEpoch||0
  try{wx.createSelectorQuery().in(this).select('.screw-stage').boundingClientRect(rect=>{
   if(this._unloaded||this.data.step!==1||epoch!==(this._glassEpoch||0)||!rect)return
   this.setData({guideStyle:guideStyle(rect.width,rect.height)})
  }).exec()}catch(error){}
 },
 onTechnicalSpec(e){const id=e.detail&&e.detail.id;if(id)this.openSpec({currentTarget:{dataset:{spec:id}}})},
 openSpec(e){if(this._stepChanging||this.data.leaving)return;const spec=this.data.machine.specs.find(item=>item[2]===e.currentTarget.dataset.spec);const detail=detailFor(spec);if(detail){detail.series=this.data.machine.series;detail.machineName=this.data.machine.name}if(detail){tap();this.setData({specDetail:detail,demoPaused:!!this.data.reducedMotion})}},
 closeSpec(){this.setData({specDetail:null,demoPaused:true})},
 toggleDemo(){if(!this.data.reducedMotion)this.setData({demoPaused:!this.data.demoPaused})},
 onPageScroll(e){if(this.data.successOpen||this.data.specDetail||this.data.screwHelpOpen)return;this._pageScrollTop=Math.max(0,Number(e.scrollTop)||0);const dense=this._pageScrollTop>12;if(dense!==this.data.bottomDense)this.setData({bottomDense:dense});},
 onResize(){const layout=getLayout();getApp().globalData.layout=layout;this.setData({layout,screwCardSize:this.screwCardSize(layout,this.data.screws.length),applicationPhotoHeight:Math.round(Math.min(220,Math.max(140,(layout.windowWidth-64)*.56))),guideStyle:this.initialScrewGuide(layout)});this.later('measure',()=>this.measureScrew(),50)},
 onHide(){this.saveDraft();this.closeSpec();this._visible=false;this._glassEpoch=(this._glassEpoch||0)+1;clearTimeout(this._timers.screwStart);clearTimeout(this._timers.screwStop);clearTimeout(this._timers.industry);Object.keys(this._timers||{}).forEach(name=>clearTimeout(this._timers[name]));this._stepChanging=false;this.setData({stepLeaving:false,pageVisible:false,screwPulse:false,industryMotion:true})},
 onUnload(){this.saveDraft();this._unloaded=true;this._visible=false;this.setData({pageVisible:false});this._glassEpoch=(this._glassEpoch||0)+1;clearTimeout(this._glassTimer);Object.keys(this._timers||{}).forEach(name=>clearTimeout(this._timers[name]))},
 later(name,callback,delay){clearTimeout(this._timers[name]);this._timers[name]=setTimeout(()=>{delete this._timers[name];if(!this._unloaded&&this._visible!==false)callback()},delay)},
 materialsFor(i){return industries[i][2].map((code,n)=>({code,name:names[code]||code,color:colorMap[n%colorMap.length]}))},
 back(){if(this.data.specDetail){this.closeSpec();return}if(this._stepChanging||this.data.leaving||this.data.successOpen)return;tap();if(this.data.step>0)this.changeStep(this.data.step-1);else{this.setData({leaving:true});this.later('leave',()=>wx.navigateBack({fail:()=>this.setData({leaving:false})}),160)}},
 next(){if(this.data.specDetail)return;if(this._stepChanging||this.data.leaving||this.data.successOpen)return;if(this.data.step===3&&!Object.keys(this.data.selected).length&&!this.data.other.trim()){wx.showToast({title:'请选择至少一种原材料',icon:'none'});return}if(this.data.step<4){this.confirmCurrent();tap(true);this.changeStep(this.data.step+1)}else this.addCart()},
 changeStep(step){
  if(!Number.isInteger(step)||step<0||step>4||this._stepChanging||this._unloaded||this._visible===false)return;
  this._stepChanging=true
  const direction=step>this.data.step?'forward':'back'
  this.setData({stepLeaving:true,stepMotion:true})
  this.later('stepChange',()=>wx.pageScrollTo({scrollTop:0,duration:0,complete:()=>{
   if(this._unloaded||this._visible===false)return
   this._pageScrollTop=0
   this.setData({step,direction,stepLeaving:false,bottomDense:false,screwPulse:false});this.syncProgress();this.saveDraft();this.later('measure',()=>this.measureScrew(),30)
   this.later('stepUnlock',()=>{this._stepChanging=false;if(step===1)this.focusScrew()},320)
  }}),150)
 },
 chooseScrew(e){const screwIndex=Number(e.currentTarget.dataset.index);if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.step!==1||!Number.isInteger(screwIndex)||screwIndex===this.data.screwIndex||screwIndex<0||screwIndex>=this.data.screws.length)return;tap();this.setData({screwIndex,completed:[false,this.data.completed[1],this.data.completed[2]]});this.syncProgress();this.focusScrew()},
 focusScrew(){if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.step!==1)return;clearTimeout(this._timers.screwStart);clearTimeout(this._timers.screwStop);this.setData({screwPulse:false});if(this.data.reducedMotion)return;this.later('screwStart',()=>{if(this.data.step!==1||this.data.leaving)return;this.setData({screwPulse:true});this.later('screwStop',()=>this.setData({screwPulse:false}),560)},24)},
 chooseIndustry(e){const industryIndex=Number(e.currentTarget.dataset.index);if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.successOpen||this.data.step!==2||!Number.isInteger(industryIndex)||industryIndex===this.data.industryIndex||industryIndex<0||industryIndex>=industries.length)return;tap();this.setData({previousIndustryIndex:this.data.industryIndex,industryIndex,industryMotion:!!this.data.reducedMotion,materials:this.materialsFor(industryIndex),selected:{},selectedLabels:'',selectedCount:0,selectedCodes:[],completed:[this.data.completed[0],false,false],materialQuery:'',showAllMaterials:false});this.refreshMaterials();this.syncProgress();if(!this.data.reducedMotion)this.later('industry',()=>this.setData({industryMotion:true}),32)},
 toggle(e){if(this._visible===false||this._stepChanging||this.data.step!==3||this.data.successOpen)return;const code=e.currentTarget.dataset.code;if(!this.data.materials.some(m=>m.code===code))return;tap();const s={...this.data.selected};s[code]?delete s[code]:s[code]=true;const keys=Object.keys(s);this.setData({selected:s,selectedLabels:keys.join('、'),selectedCount:keys.length,selectedCodes:keys,completed:[this.data.completed[0],this.data.completed[1],false]});this.syncProgress()},
 other(e){if(this._visible===false||this._stepChanging||this.data.step!==3)return;this.setData({other:String(e.detail.value||'').slice(0,120),completed:[this.data.completed[0],this.data.completed[1],false]});this.syncProgress()},
 saveDraft(){if(this._cartAdded||this.data.editingKey||!this.data.machine)return;let d={flowVersion:2,completed:this.data.completed,step:this.data.step,screwIndex:this.data.screwIndex,industryIndex:this.data.industryIndex,selected:this.data.selected,other:this.data.other,machineId:this.data.machine.id};wx.setStorageSync('ene-config-draft',d)},
 addCart(){if(this._cartAdded||this.data.successOpen||!this.data.machine||this.data.step!==4)return;if(!Object.keys(this.data.selected).length&&!this.data.other.trim()){wx.showToast({title:'请选择至少一种原材料',icon:'none'});return;}const m=this.data.machine,app=industries[this.data.industryIndex][0],codes=Object.keys(this.data.selected),key=[m.id,this.data.screws[this.data.screwIndex],app,codes.sort().join(','),this.data.other].join('|');let cart=wx.getStorageSync('ene-cart')||[],editingAt=this.data.editingKey?cart.findIndex(x=>x.key===this.data.editingKey):-1,at=cart.findIndex(x=>x.key===key);const item={key,machine:m,screw:this.data.screws[this.data.screwIndex],shot:this.data.shots[this.data.screwIndex],application:app,materials:codes,other:this.data.other,quantity:editingAt>=0?cart[editingAt].quantity:1};if(editingAt>=0){cart.splice(editingAt,1);at=cart.findIndex(x=>x.key===key)}if(at>=0)cart[at].quantity+=item.quantity;else cart.push(item);wx.setStorageSync('ene-cart',cart);this._cartAdded=true;const draft=wx.getStorageSync('ene-config-draft');if(!this.data.editingKey&&draft&&draft.machineId===m.id)wx.removeStorageSync('ene-config-draft');success();this.setData({successOpen:true})},
 finishSuccess(){if(this.data.leaving)return;getApp().globalData.shellTab=2;this.setData({leaving:true});this.later('finish',()=>wx.reLaunch({url:'/pages/home/index?tab=2',fail:()=>{this.setData({leaving:false});wx.showToast({title:'配置已保存，请稍后打开心愿单',icon:'none'})}}),this.data.reducedMotion?0:160)},
 stop(){}
})
