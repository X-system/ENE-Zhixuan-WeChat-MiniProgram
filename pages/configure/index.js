const {machines,industries,names,imgs}=require('../../utils/data');
const {tap,success}=require('../../utils/haptic');
const {getLayout}=require('../../utils/layout');
const {detailFor}=require('../../utils/spec-details');
const {getGlassTier}=require('../../utils/glass');
const {guideStyle}=require('../../utils/screw-guide');
const colorMap=['#7fcceb','#b8def0','#8db6cf','#d7e2e8','#a8c9dc'];
Page({
 // R6 presentation state is separate from the preserved configuration model.
 onShow(){this._visible=true;this.setData({pageVisible:true,reducedMotion:!!wx.getStorageSync('ene-reduced-motion'),...this.applicationViewport(this.data.layout)});this.refreshMaterials();this.scheduleGlassBand();this.measureScrew()},
 refreshMaterials(){const query=(this.data.materialQuery||'').trim().toLowerCase(),all=this.data.materials||[];this.setData({visibleMaterials:query?all.filter(item=>(item.code+' '+item.name).toLowerCase().includes(query)):this.data.showAllMaterials?all:all.slice(0,6)})},
 searchMaterials(e){this.setData({materialQuery:e.detail.value});this.refreshMaterials()},
 clearMaterialSearch(){this.setData({materialQuery:''});this.refreshMaterials()},
 toggleAllMaterials(){tap();this.setData({showAllMaterials:!this.data.showAllMaterials});this.refreshMaterials();this.scheduleGlassBand()},
 openScrewHelp(){tap();this.setData({screwHelpOpen:true})},
 closeScrewHelp(){this.setData({screwHelpOpen:false})},
 goStep(e){const target=Number(e.currentTarget.dataset.step);if(!Number.isInteger(target)||target<0||target>=this.data.step||this._stepChanging||this.data.leaving)return;tap();this.changeStep(target)},
 onDockChange(e){const index=Number(e.detail.index);if(!Number.isInteger(index)||index<0||index>3||this.data.leaving)return;this.saveDraft();getApp().globalData.shellTab=index;this.setData({leaving:true});wx.reLaunch({url:'/pages/home/index?tab='+index,fail:()=>{this.setData({leaving:false});wx.showToast({title:'暂时无法返回，请重试',icon:'none'})}})},
 scheduleGlassBand(){if(!this._visible||this._glassTimer)return;this._glassTimer=setTimeout(()=>{this._glassTimer=null;this.syncGlassBand()},65)},
 syncGlassBand(){if(!this._visible||!wx.createSelectorQuery)return;const epoch=this._glassEpoch||0;wx.createSelectorQuery().in(this).selectAll('.r6-glass-source').fields({rect:true,dataset:true,computedStyle:['color','font-size','font-weight']}).exec(results=>{if(!this._visible||epoch!==(this._glassEpoch||0))return;const items=(results&&results[0]||[]).map(node=>({left:node.left,top:node.top,width:node.width,height:node.height,text:node.dataset&&node.dataset.glassText,color:node.color||node['color'],fontSize:node.fontSize||node['font-size'],fontWeight:node.fontWeight||node['font-weight']}));const dock=this.selectComponent&&this.selectComponent('#configDock');if(dock&&dock.setPageBand)dock.setPageBand(items,'#eaf0f5')})},
 data:{glassTier:'lite',specDetail:null,demoPaused:true,guideStyle:'',step:0,direction:'forward',stepMotion:false,stepLeaving:false,leaving:false,machine:null,screws:[],shots:[],screwIndex:0,industryIndex:0,previousIndustryIndex:0,industryMotion:true,industryScrollTop:0,applicationPhotoHeight:180,applicationChoicesHeight:200,applicationWorkspaceHeight:576,applicationBottom:180,industries,materials:[],selected:{},selectedLabels:'',selectedCount:0,other:'',gallery:[imgs.front,imgs.angle,imgs.side],screwPulse:false,editingKey:'',successOpen:false,layout:getApp().globalData.layout,bottomDense:false,fromCatalog:false},
 onLoad(query={}){
  this._timers={}
  this._unloaded=false
  this._cartAdded=false
  this._stepChanging=false
  this._pageScrollTop=0
  this._industryScrollTop=0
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
  const draft=savedDraft&&savedDraft.machineId===m.id?savedDraft:null
  const clamp=(value,max)=>Math.min(max,Math.max(0,Math.floor(Number(value)||0)))
  const industryIndex=editingItem?Math.max(0,industries.findIndex(item=>item[0]===editingItem.application)):clamp(draft&&draft.industryIndex,industries.length-1)
  const selected=editingItem?(editingItem.materials||[]).reduce((map,code)=>{map[code]=true;return map},{}):(draft&&draft.selected||{})
  const layout=getLayout()
  this.setData({
   steps:['螺杆','应用','材料','确认'],visibleMaterials:[],materialQuery:'',showAllMaterials:false,screwHelpOpen:false,pageVisible:true,reducedMotion:!!wx.getStorageSync('ene-reduced-motion'),
   machine:m,gallery:m.gallery||[imgs.front,imgs.angle,imgs.side],screws,shots,industryIndex,previousIndustryIndex:industryIndex,materials:this.materialsFor(industryIndex),
   screwIndex:editingItem?Math.max(0,screws.indexOf(editingItem.screw)):clamp(draft&&draft.screwIndex,screws.length-1),
   selected,selectedLabels:Object.keys(selected).join('、'),selectedCount:Object.keys(selected).length,
   other:editingItem?(editingItem.other||''):(draft&&draft.other||''),editingKey,fromCatalog:query.fromCatalog==='1',
   step:clamp(draft&&draft.step,3),layout,...this.applicationViewport(layout),guideStyle:this.initialScrewGuide(layout),glassTier:getGlassTier(wx)
  });this.refreshMaterials()
 },
 onReady(){this.measureScrew();this.focusScrew()},
 applicationViewport(layout){
  let info={};try{info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync?wx.getSystemInfoSync():{}}catch(error){}
  const width=Number(info.windowWidth)||Number(layout&&layout.windowWidth)||375,height=Number(info.windowHeight)||Number(layout&&layout.windowHeight)||780
  const safeBottom=info.safeArea?Math.max(0,Math.min(44,(Number(info.screenHeight)||height)-Number(info.safeArea.bottom))):22
  // Industry selection owns this viewport-sized chapter. The complete image
  // stays above a large-card local scroller; all parameters live below it on
  // the normal page, so reading specifications never competes for this space.
  const applicationBottom=158+safeBottom
  const applicationWorkspaceHeight=Math.max(334,Math.floor(height-(Number(layout&&layout.contentTop)||96)-applicationBottom))
  const applicationPhotoHeight=Math.floor(Math.max(92,Math.min((width-28)*9/16,applicationWorkspaceHeight-242)))
  const applicationChoicesHeight=applicationWorkspaceHeight-142-applicationPhotoHeight
  return {applicationBottom,applicationWorkspaceHeight,applicationPhotoHeight,applicationChoicesHeight}
 },
 initialScrewGuide(layout){const width=Number(layout&&layout.windowWidth)||375;const stageWidth=width-24;return guideStyle(stageWidth,stageWidth*9/16)},
 measureScrew(){
  if(!wx.createSelectorQuery||this.data.step!==0||this._unloaded||this._visible===false)return
  const epoch=this._glassEpoch||0
  try{wx.createSelectorQuery().in(this).select('.screw-stage').boundingClientRect(rect=>{
   if(this._unloaded||this.data.step!==0||epoch!==(this._glassEpoch||0)||!rect)return
   this.setData({guideStyle:guideStyle(rect.width,rect.height)})
  }).exec()}catch(error){}
 },
 onTechnicalSpec(e){const id=e.detail&&e.detail.id;if(id)this.openSpec({currentTarget:{dataset:{spec:id}}})},
 openSpec(e){if(this._stepChanging||this.data.leaving)return;const spec=this.data.machine.specs.find(item=>item[2]===e.currentTarget.dataset.spec);const detail=detailFor(spec);if(detail){tap();this.setData({specDetail:detail,demoPaused:!!this.data.reducedMotion})}},
 closeSpec(){this.setData({specDetail:null,demoPaused:true})},
 toggleDemo(){this.setData({demoPaused:!this.data.demoPaused})},
 onPageScroll(e){if(this.data.successOpen||this.data.specDetail||this.data.screwHelpOpen)return;this._pageScrollTop=Math.max(0,Number(e.scrollTop)||0);const dense=this._pageScrollTop>12;if(dense!==this.data.bottomDense)this.setData({bottomDense:dense});this.scheduleGlassBand()},
 onIndustryScroll(e){this._industryScrollTop=Math.max(0,Number(e.detail&&e.detail.scrollTop)||0);this.scheduleGlassBand()},
 onResize(){const layout=getLayout();getApp().globalData.layout=layout;this.setData({layout,...this.applicationViewport(layout),guideStyle:this.initialScrewGuide(layout)});this.later('measure',()=>this.measureScrew(),50)},
 onHide(){this.saveDraft();this.closeSpec();this._visible=false;this._glassEpoch=(this._glassEpoch||0)+1;clearTimeout(this._glassTimer);this._glassTimer=null;clearTimeout(this._timers.screwStart);clearTimeout(this._timers.screwStop);clearTimeout(this._timers.industry);this.setData({pageVisible:false,screwPulse:false,industryMotion:true})},
 onUnload(){this.saveDraft();this._unloaded=true;this._visible=false;this.setData({pageVisible:false});this._glassEpoch=(this._glassEpoch||0)+1;clearTimeout(this._glassTimer);Object.keys(this._timers||{}).forEach(name=>clearTimeout(this._timers[name]))},
 later(name,callback,delay){clearTimeout(this._timers[name]);this._timers[name]=setTimeout(()=>{delete this._timers[name];if(!this._unloaded)callback()},delay)},
 materialsFor(i){return industries[i][2].map((code,n)=>({code,name:names[code]||code,color:colorMap[n%colorMap.length]}))},
 back(){if(this.data.specDetail){this.closeSpec();return}if(this._stepChanging||this.data.leaving||this.data.successOpen)return;tap();if(this.data.step>0)this.changeStep(this.data.step-1);else{this.setData({leaving:true});this.later('leave',()=>wx.navigateBack({fail:()=>this.setData({leaving:false})}),160)}},
 next(){if(this.data.specDetail)return;if(this._stepChanging||this.data.leaving||this.data.successOpen)return;if(this.data.step===2&&!Object.keys(this.data.selected).length&&!this.data.other.trim()){wx.showToast({title:'请选择至少一种原材料',icon:'none'});return}if(this.data.step<3){tap(true);this.changeStep(this.data.step+1)}else this.addCart()},
 changeStep(step){
  this._stepChanging=true
  const direction=step>this.data.step?'forward':'back'
  this.setData({stepLeaving:true,stepMotion:true})
  this.later('stepChange',()=>wx.pageScrollTo({scrollTop:0,duration:0,complete:()=>{
   if(this._unloaded)return
   this._pageScrollTop=0
   this.setData({step,direction,stepLeaving:false,bottomDense:false,screwPulse:false,industryScrollTop:step===1?(this._industryScrollTop||0):0});this.saveDraft();this.scheduleGlassBand();this.later('measure',()=>this.measureScrew(),30)
   this.later('stepUnlock',()=>{this._stepChanging=false;if(step===0)this.focusScrew()},320)
  }}),150)
 },
 chooseScrew(e){const screwIndex=Number(e.currentTarget.dataset.index);if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.step!==0||!Number.isInteger(screwIndex)||screwIndex===this.data.screwIndex||screwIndex<0||screwIndex>=this.data.screws.length)return;tap();this.setData({screwIndex});this.focusScrew()},
 focusScrew(){if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.step!==0)return;clearTimeout(this._timers.screwStart);clearTimeout(this._timers.screwStop);this.setData({screwPulse:false});if(this.data.reducedMotion)return;this.later('screwStart',()=>{if(this.data.step!==0||this.data.leaving)return;this.setData({screwPulse:true});this.later('screwStop',()=>this.setData({screwPulse:false}),560)},24)},
 chooseIndustry(e){const industryIndex=Number(e.currentTarget.dataset.index);if(this._unloaded||this._visible===false||this._stepChanging||this.data.leaving||this.data.successOpen||!Number.isInteger(industryIndex)||industryIndex===this.data.industryIndex||industryIndex<0||industryIndex>=industries.length)return;tap();this.setData({previousIndustryIndex:this.data.industryIndex,industryIndex,industryMotion:!!this.data.reducedMotion,materials:this.materialsFor(industryIndex),selected:{},selectedLabels:'',selectedCount:0,materialQuery:'',showAllMaterials:false});this.refreshMaterials();if(!this.data.reducedMotion)this.later('industry',()=>this.setData({industryMotion:true}),32)},
 toggle(e){tap();const code=e.currentTarget.dataset.code,s={...this.data.selected};s[code]?delete s[code]:s[code]=true;const keys=Object.keys(s);this.setData({selected:s,selectedLabels:keys.join('、'),selectedCount:keys.length})},
 other(e){this.setData({other:e.detail.value})},
 saveDraft(){if(this._cartAdded||this.data.editingKey||!this.data.machine)return;let d={step:this.data.step,screwIndex:this.data.screwIndex,industryIndex:this.data.industryIndex,selected:this.data.selected,other:this.data.other,machineId:this.data.machine.id};wx.setStorageSync('ene-config-draft',d)},
 addCart(){if(this._cartAdded||this.data.successOpen||!this.data.machine)return;const m=this.data.machine,app=industries[this.data.industryIndex][0],codes=Object.keys(this.data.selected),key=[m.id,this.data.screws[this.data.screwIndex],app,codes.sort().join(','),this.data.other].join('|');let cart=wx.getStorageSync('ene-cart')||[],editingAt=this.data.editingKey?cart.findIndex(x=>x.key===this.data.editingKey):-1,at=cart.findIndex(x=>x.key===key);const item={key,machine:m,screw:this.data.screws[this.data.screwIndex],shot:this.data.shots[this.data.screwIndex],application:app,materials:codes,other:this.data.other,quantity:editingAt>=0?cart[editingAt].quantity:1};if(editingAt>=0){cart.splice(editingAt,1);at=cart.findIndex(x=>x.key===key)}if(at>=0)cart[at].quantity+=item.quantity;else cart.push(item);wx.setStorageSync('ene-cart',cart);this._cartAdded=true;const draft=wx.getStorageSync('ene-config-draft');if(!this.data.editingKey&&draft&&draft.machineId===m.id)wx.removeStorageSync('ene-config-draft');success();this.setData({successOpen:true})},
 finishSuccess(){if(this.data.leaving)return;getApp().globalData.shellTab=2;this.setData({leaving:true});this.later('finish',()=>wx.reLaunch({url:'/pages/home/index?tab=2',fail:()=>{this.setData({leaving:false});wx.showToast({title:'配置已保存，请稍后打开心愿单',icon:'none'})}}),this.data.reducedMotion?0:160)},
 stop(){}
})
