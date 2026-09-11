const {machines,industries,names,imgs}=require('../../utils/data');
const {tap,success}=require('../../utils/haptic');
const colorMap=['#62e5cc','#a9f0e0','#7dc7ba','#e3d3a2','#6daeb1'];
Page({
 data:{step:0,direction:'forward',leaving:false,machine:null,screws:[],shots:[],screwIndex:0,industryIndex:0,previousIndustryIndex:0,industryMotion:true,industries,materials:[],selected:{},selectedLabels:'',selectedCount:0,other:'',gallery:[imgs.front,imgs.angle,imgs.side],screwPulse:false,editingKey:'',successOpen:false,layout:getApp().globalData.layout,bottomDense:false,fromCatalog:false},
 onLoad(query={}){
  const editingKey=query.editKey?decodeURIComponent(query.editKey):''
  const cart=wx.getStorageSync('ene-cart')||[]
  const editingItem=editingKey?cart.find(item=>item.key===editingKey):null
  const storedMachine=editingItem?editingItem.machine:getApp().globalData.selectedMachine
  const m=storedMachine&&machines.find(item=>item.id===storedMachine.id)
  if(!m){wx.navigateBack();return}
  const screwPairs=m.screws||[]
  const screws=screwPairs.map(item=>item[0])
  const shots=screwPairs.map(item=>item[1])
  const industryIndex=editingItem?Math.max(0,industries.findIndex(item=>item[0]===editingItem.application)):0
  const selected=editingItem?(editingItem.materials||[]).reduce((map,code)=>{map[code]=true;return map},{}):{}
  const draft=!editingItem&&wx.getStorageSync('ene-config-draft')
  this.setData({
   machine:m,screws,shots,industryIndex,materials:this.materialsFor(industryIndex),
   screwIndex:editingItem?Math.max(0,screws.indexOf(editingItem.screw)):0,
   selected,selectedLabels:Object.keys(selected).join('、'),selectedCount:Object.keys(selected).length,
   other:editingItem?(editingItem.other||''):'',editingKey,fromCatalog:query.fromCatalog==='1',
   ...(draft&&draft.machineId===m.id?draft:{})
  })
 },
 onPageScroll(e){const dense=(e.scrollTop||0)>12;if(dense!==this.data.bottomDense)this.setData({bottomDense:dense})},
 onUnload(){this.saveDraft()},
 materialsFor(i){return industries[i][2].map((code,n)=>({code,name:names[code]||code,color:colorMap[n%colorMap.length]}))},
 back(){tap();if(this.data.step>0){this.setData({direction:'back',step:this.data.step-1});wx.pageScrollTo({scrollTop:0,duration:260})}else{this.setData({leaving:true});setTimeout(()=>wx.navigateBack(),280)}},
 next(){if(this.data.step===2&&!Object.keys(this.data.selected).length&&!this.data.other.trim()){wx.showToast({title:'请选择至少一种原材料',icon:'none'});return}if(this.data.step<3){tap(true);this.setData({direction:'forward',step:this.data.step+1});wx.pageScrollTo({scrollTop:0,duration:260})}else this.addCart()},
 chooseScrew(e){const screwIndex=+e.currentTarget.dataset.index;if(screwIndex===this.data.screwIndex)return;tap();this.setData({screwIndex,screwPulse:false});setTimeout(()=>this.setData({screwPulse:true}),20);setTimeout(()=>this.setData({screwPulse:false}),560)},
 chooseIndustry(e){const industryIndex=+e.currentTarget.dataset.index;if(industryIndex===this.data.industryIndex)return;tap();this.setData({previousIndustryIndex:this.data.industryIndex,industryIndex,industryMotion:false,materials:this.materialsFor(industryIndex),selected:{},selectedLabels:'',selectedCount:0});setTimeout(()=>this.setData({industryMotion:true}),48)},
 toggle(e){tap();const code=e.currentTarget.dataset.code,s={...this.data.selected};s[code]?delete s[code]:s[code]=true;const keys=Object.keys(s);this.setData({selected:s,selectedLabels:keys.join('、'),selectedCount:keys.length})},
 other(e){this.setData({other:e.detail.value})},
 saveDraft(){let d={step:this.data.step,screwIndex:this.data.screwIndex,industryIndex:this.data.industryIndex,materials:this.data.materials,selected:this.data.selected,other:this.data.other,machineId:this.data.machine&&this.data.machine.id};wx.setStorageSync('ene-config-draft',d)},
 addCart(){const m=this.data.machine,app=industries[this.data.industryIndex][0],codes=Object.keys(this.data.selected),key=[m.id,this.data.screws[this.data.screwIndex],app,codes.sort().join(','),this.data.other].join('|');let cart=wx.getStorageSync('ene-cart')||[],editingAt=this.data.editingKey?cart.findIndex(x=>x.key===this.data.editingKey):-1,at=cart.findIndex(x=>x.key===key);const item={key,machine:m,screw:this.data.screws[this.data.screwIndex],shot:this.data.shots[this.data.screwIndex],application:app,materials:codes,other:this.data.other,quantity:editingAt>=0?cart[editingAt].quantity:1};if(editingAt>=0){cart.splice(editingAt,1);at=cart.findIndex(x=>x.key===key)}if(at>=0)cart[at].quantity+=item.quantity;else cart.push(item);wx.setStorageSync('ene-cart',cart);wx.removeStorageSync('ene-config-draft');success();this.setData({successOpen:true})},
 finishSuccess(){getApp().globalData.shellTab=2;this.setData({successOpen:false,leaving:true});setTimeout(()=>wx.navigateBack({delta:1,fail:()=>wx.reLaunch({url:'/pages/home/index?tab=2'})}),300)},
 stop(){}
})
