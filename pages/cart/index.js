const { withLiquidPage } = require('../../utils/liquid-page')
const {tap}=require('../../utils/haptic');
const {getLayout}=require('../../utils/layout');
const {getGlassTier}=require('../../utils/glass');
Page(withLiquidPage({
 showLiquidNotice(options) { this.setData({ liquidNotice: { title: options.title, content: options.content } }) },
 closeLiquidNotice() { this.setData({ liquidNotice: null }) },
 keepLiquidNotice() {},
 data:{cart:[],layout:getApp().globalData.layout,navIndex:2,navPressed:-1,glassTier:'lite'},
 decorate(cart){return cart.map(x=>({...x,materialsText:[...(x.materials||[]),x.other].filter(Boolean).join('、')}))},
 onLoad(){this.setData({glassTier:getGlassTier(wx)})},
 onShow(){this._visible=true;this._routeToken=(this._routeToken||0)+1;this._leaving=false;this.setData({cart:this.decorate(wx.getStorageSync('ene-cart')||[]),navIndex:2,navPressed:-1,layout:getLayout()})},
 onHide(){this._visible=false;this._routeToken++;this._leaving=false},
 onUnload(){this.onHide()},
 onResize(){this.setData({layout:getLayout()})},
 save(cart){const raw=cart.map(({materialsText,...x})=>x);wx.setStorageSync('ene-cart',raw);this.setData({cart:this.decorate(raw)})},
 openItem(e){const key=e.currentTarget.dataset.key,item=this.data.cart.find(x=>x.key===key);if(item)this.navigate(2,'/pages/configure/index?editKey='+encodeURIComponent(key),false,item.machine)},
 changeQuantity(e,delta){const c=this.data.cart.map(x=>({...x})),item=c.find(x=>x.key===e.currentTarget.dataset.key);if(!item)return;tap();item.quantity=Math.max(1,item.quantity+delta);this.save(c)},
 minus(e){this.changeQuantity(e,-1)},
 plus(e){this.changeQuantity(e,1)},
 del(e){tap();this.save(this.data.cart.filter(x=>x.key!==e.currentTarget.dataset.key))},
 switchTab(index,url,reLaunch){if(index!==this.data.navIndex)this.navigate(index,url,reLaunch)},
 navigate(index,url,reLaunch=false,machine){
  if(!this._visible||this._leaving)return
  this._leaving=true;const token=++this._routeToken,app=getApp(),previous=app.globalData.selectedMachine
  if(machine)app.globalData.selectedMachine=machine
  tap(!!machine);this.setData({navIndex:index})
  const fail=()=>{if(!this._visible||token!==this._routeToken)return;this._leaving=false;this._routeToken++;if(machine&&app.globalData.selectedMachine===machine)app.globalData.selectedMachine=previous;this.setData({navIndex:2});wx.showToast({title:'未能打开，请重试',icon:'none'})}
  try{(reLaunch?wx.reLaunch:wx.navigateTo)({url,fail})}catch(error){fail()}
 },
 products(){this.switchTab(1,'/pages/products/index')},
 home(){this.switchTab(0,'/pages/home/index',true)},
 navTouchStart(e){const index=Number(e.currentTarget.dataset.index);if(Number.isInteger(index))this.setData({navPressed:index})},
 navTouchEnd(){if(this.data.navPressed!==-1)this.setData({navPressed:-1})},
 checkout(){tap(true);this.showLiquidNotice({title:'敬请期待',content:'在线下单与订单同步服务正在准备中。当前选配方案已保存在本机。',showCancel:false})}
}))
