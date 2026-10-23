const {getLayout}=require('../../utils/layout');
const {getGlassTier}=require('../../utils/glass');
Page({
 data:{vibrate:true,reducedMotion:false,pageVisible:true,leaving:false,layout:getApp().globalData.layout,glassTier:'lite'},
 onLoad(){this.setData({vibrate:wx.getStorageSync('ene-vibrate')!==false,reducedMotion:!!wx.getStorageSync('ene-reduced-motion'),glassTier:getGlassTier(wx)})},
 onShow(){this._visible=true;this.setData({layout:getLayout(),leaving:false,pageVisible:true})},
 onHide(){this._visible=false;clearTimeout(this._backTimer);this.setData({pageVisible:false})},
 onResize(){this.setData({layout:getLayout()})},
 onUnload(){clearTimeout(this._backTimer)},
 back(){if(this.data.leaving)return;this.setData({leaving:true});this._backTimer=setTimeout(()=>wx.navigateBack({fail:()=>this.setData({leaving:false})}),this.data.reducedMotion?0:280)},
 toggle(e){let v=e.detail.value;wx.setStorageSync('ene-vibrate',v);this.setData({vibrate:v})},
 toggleMotion(e){const value=!!e.detail.value;wx.setStorageSync('ene-reduced-motion',value);this.setData({reducedMotion:value})},
 onDockChange(e){const index=Number(e.detail.index);if(!Number.isInteger(index)||index<0||index>3||this.data.leaving||!this._visible)return;clearTimeout(this._backTimer);this.setData({leaving:true});wx.reLaunch({url:'/pages/home/index?tab='+index,fail:()=>{if(this._visible)this.setData({leaving:false})}})},
 notice(e){let d=e.currentTarget.dataset.type,copy={version:['当前版本','微信小程序版 V0.0.6 · UI 重构预览'],about:['关于','广东一恩一 · 免烘干注塑机。免烘干，注塑才简单。'],record:['更新记录','V0.0.6：重新构建购机、配件、心愿单、我的与四步选配页面；沿用 V0.0.5 已定稿的液态玻璃导航，保留设备参数与本机方案。'],update:['检查更新','正式发布后将使用微信更新机制检查新版本；开发者工具预览环境无法模拟线上更新。']}[d];if(copy)wx.showModal({title:copy[0],content:copy[1],showCancel:false})}
})
