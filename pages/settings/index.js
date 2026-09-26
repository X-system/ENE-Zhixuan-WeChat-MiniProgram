const {getLayout}=require('../../utils/layout');
const {getGlassTier}=require('../../utils/glass');
Page({
 data:{vibrate:true,leaving:false,layout:getApp().globalData.layout,glassTier:'lite'},
 onLoad(){this.setData({vibrate:wx.getStorageSync('ene-vibrate')!==false,glassTier:getGlassTier(wx)})},
 onShow(){this.setData({layout:getLayout(),leaving:false})},
 onResize(){this.setData({layout:getLayout()})},
 onUnload(){clearTimeout(this._backTimer)},
 back(){if(this.data.leaving)return;this.setData({leaving:true});this._backTimer=setTimeout(()=>wx.navigateBack({fail:()=>this.setData({leaving:false})}),280)},
 toggle(e){let v=e.detail.value;wx.setStorageSync('ene-vibrate',v);this.setData({vibrate:v})},
 notice(e){let d=e.currentTarget.dataset.type,copy={version:['当前版本','微信小程序版 V0.5-dev'],about:['关于','广东一恩一 · 免烘干注塑机。免烘干，注塑才简单。'],record:['更新记录','V0.5-dev：全新设备展台、品牌篇章、机型目录与选配操作面板；保留首页、购物和原四步选配。'],update:['检查更新','正式发布后将使用微信更新机制检查新版本；开发者工具预览环境无法模拟线上更新。']}[d];wx.showModal({title:copy[0],content:copy[1],showCancel:false})}
})
