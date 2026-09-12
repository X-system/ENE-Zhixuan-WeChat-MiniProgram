const {tap}=require('../../utils/haptic');
const {getLayout}=require('../../utils/layout');
Page({
 data:{cart:[],layout:getApp().globalData.layout,navIndex:2},
 decorate(cart){return cart.map(x=>({...x,materialsText:[...(x.materials||[]),x.other].filter(Boolean).join('、')}))},
 onShow(){this._leaving=false;this.setData({cart:this.decorate(wx.getStorageSync('ene-cart')||[]),navIndex:2,layout:getLayout()})},
 onResize(){this.setData({layout:getLayout()})},
 save(cart){const raw=cart.map(({materialsText,...x})=>x);wx.setStorageSync('ene-cart',raw);this.setData({cart:this.decorate(raw)})},
 openItem(e){tap(true);const key=e.currentTarget.dataset.key,item=this.data.cart.find(x=>x.key===key);if(!item)return;getApp().globalData.selectedMachine=item.machine;wx.navigateTo({url:'/pages/configure/index?editKey='+encodeURIComponent(key)})},
 minus(e){tap();let i=e.currentTarget.dataset.i,c=[...this.data.cart];if(c[i].quantity>1){c[i].quantity--;this.save(c)}},
 plus(e){tap();let i=e.currentTarget.dataset.i,c=[...this.data.cart];c[i].quantity++;this.save(c)},
 del(e){tap();let i=e.currentTarget.dataset.i,c=[...this.data.cart];c.splice(i,1);this.save(c)},
 switchTab(index,url,reLaunch){if(this._leaving||index===this.data.navIndex)return;this._leaving=true;tap();this.setData({navIndex:index});setTimeout(()=>(reLaunch?wx.reLaunch:wx.navigateTo)({url}),360)},
 products(){this.switchTab(1,'/pages/products/index')},
 home(){this.switchTab(0,'/pages/home/index',true)},
 checkout(){tap(true);wx.showModal({title:'敬请期待',content:'在线下单与订单同步服务正在准备中。当前选配方案已保存在本机。',showCancel:false})}
})
