const { withLiquidPage } = require('../../utils/liquid-page')
const {machines,industries,names,imgs}=require('../../utils/data');
const {tap,success}=require('../../utils/haptic');
const {getLayout}=require('../../utils/layout');
const {detailFor}=require('../../utils/spec-details');
const {getGlassTier}=require('../../utils/glass');
const {compactGuideStyle}=require('../../utils/configure-guide');
const colorMap=['#7fcceb','#b8def0','#8db6cf','#d7e2e8','#a8c9dc'];
Page(withLiquidPage({
 showLiquidNotice(options) { this.setData({ liquidNotice: { title: options.title, content: options.content } }) },
 closeLiquidNotice() { this.setData({ liquidNotice: null }) },
 keepLiquidNotice() {},
 onShellScroll() {},
 data:{glassTier:'lite',specDetail:null,demoPaused:true,guideStyle:'',step:0,direction:'forward',stepMotion:false,stepLeaving:false,leaving:false,machine:null,screws:[],shots:[],screwIndex:0,industryIndex:0,previousIndustryIndex:0,industryMotion:true,industries,materials:[],selected:{},selectedLabels:'',selectedCount:0,other:'',gallery:[imgs.front,imgs.angle,imgs.side],screwPulse:false,editingKey:'',successOpen:false,layout:getApp().globalData.layout,bottomDense:false,fromCatalog:false},
 onLoad(query={}){
  this._timers={}
  this._unloaded=false
  this._cartAdded=false
  this._stepChanging=false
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
  this.setData({
   machine:m,gallery:m.gallery||[imgs.front,imgs.angle,imgs.side],screws,shots,industryIndex,previousIndustryIndex:industryIndex,materials:this.materialsFor(industryIndex),
   screwIndex:editingItem?Math.max(0,screws.indexOf(editingItem.screw)):clamp(draft&&draft.screwIndex,screws.length-1),
   selected,selectedLabels:Object.keys(selected).join('、'),selectedCount:Object.keys(selected).length,
   other:editingItem?(editingItem.other||''):(draft&&draft.other||''),editingKey,fromCatalog:query.fromCatalog==='1',
   step:clamp(draft&&draft.step,3),layout:getLayout(),glassTier:getGlassTier(wx)
  })
 },
 onReady(){this.measureScrew()},
 measureScrew(){if(!wx.createSelectorQuery||this.data.step!==0)return;wx.createSelectorQuery().in(this).select('.screw-stage').boundingClientRect(rect=>{if(this._unloaded||!rect)return;const info=wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync();const unit=info.windowWidth/750;this.setData({guideStyle:compactGuideStyle(rect.width-2*unit,rect.height-2*unit,unit)})}).exec()},
 openSpec(e){if(this._stepChanging||this.data.leaving)return;const spec=this.data.machine.specs.find(item=>item[2]===e.currentTarget.dataset.spec);const detail=detailFor(spec);if(detail){tap();this.setData({specDetail:detail,demoPaused:false})}},
 closeSpec(){this.setData({specDetail:null,demoPaused:true})},
 toggleDemo(){this.setData({demoPaused:!this.data.demoPaused})},
 onPageScroll(e){const dense=(e.scrollTop||0)>12;if(dense!==this.data.bottomDense)this.setData({bottomDense:dense})},
 onResize(){const layout=getLayout();getApp().globalData.layout=layout;this.setData({layout});this.later('measure',()=>this.measureScrew(),50)},
 onHide(){this.saveDraft();this.closeSpec()},
 onUnload(){this.saveDraft();this._unloaded=true;Object.keys(this._timers||{}).forEach(name=>clearTimeout(this._timers[name]))},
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
   this.setData({step,direction,stepLeaving:false,bottomDense:false});this.later('measure',()=>this.measureScrew(),30)
   this.later('stepUnlock',()=>{this._stepChanging=false},320)
  }}),150)
 },
 chooseScrew(e){const screwIndex=+e.currentTarget.dataset.index;if(this._stepChanging||screwIndex===this.data.screwIndex||screwIndex<0||screwIndex>=this.data.screws.length)return;tap();clearTimeout(this._timers.screwStop);this.setData({screwIndex,screwPulse:false});this.later('screwStart',()=>{this.setData({screwPulse:true});this.later('screwStop',()=>this.setData({screwPulse:false}),560)},24)},
 chooseIndustry(e){const industryIndex=+e.currentTarget.dataset.index;if(this._stepChanging||industryIndex===this.data.industryIndex||industryIndex<0||industryIndex>=industries.length)return;tap();this.setData({previousIndustryIndex:this.data.industryIndex,industryIndex,industryMotion:false,materials:this.materialsFor(industryIndex),selected:{},selectedLabels:'',selectedCount:0});this.later('industry',()=>this.setData({industryMotion:true}),32)},
 toggle(e){tap();const code=e.currentTarget.dataset.code,s={...this.data.selected};s[code]?delete s[code]:s[code]=true;const keys=Object.keys(s);this.setData({selected:s,selectedLabels:keys.join('、'),selectedCount:keys.length})},
 other(e){this.setData({other:e.detail.value})},
 saveDraft(){if(this._cartAdded||this.data.editingKey||!this.data.machine)return;let d={step:this.data.step,screwIndex:this.data.screwIndex,industryIndex:this.data.industryIndex,selected:this.data.selected,other:this.data.other,machineId:this.data.machine.id};wx.setStorageSync('ene-config-draft',d)},
 addCart(){if(this._cartAdded||this.data.successOpen||!this.data.machine)return;const m=this.data.machine,app=industries[this.data.industryIndex][0],codes=Object.keys(this.data.selected),key=[m.id,this.data.screws[this.data.screwIndex],app,codes.sort().join(','),this.data.other].join('|');let cart=wx.getStorageSync('ene-cart')||[],editingAt=this.data.editingKey?cart.findIndex(x=>x.key===this.data.editingKey):-1,at=cart.findIndex(x=>x.key===key);const item={key,machine:m,screw:this.data.screws[this.data.screwIndex],shot:this.data.shots[this.data.screwIndex],application:app,materials:codes,other:this.data.other,quantity:editingAt>=0?cart[editingAt].quantity:1};if(editingAt>=0){cart.splice(editingAt,1);at=cart.findIndex(x=>x.key===key)}if(at>=0)cart[at].quantity+=item.quantity;else cart.push(item);wx.setStorageSync('ene-cart',cart);this._cartAdded=true;const draft=wx.getStorageSync('ene-config-draft');if(!this.data.editingKey&&draft&&draft.machineId===m.id)wx.removeStorageSync('ene-config-draft');success();this.setData({successOpen:true})},
 finishSuccess(){if(this.data.leaving)return;getApp().globalData.shellTab=2;this.setData({successOpen:false,leaving:true});this.later('finish',()=>wx.navigateBack({delta:1,fail:()=>wx.reLaunch({url:'/pages/home/index?tab=2'})}),160)},
 stop(){}
}))
