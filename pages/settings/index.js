const { withLiquidPage } = require('../../utils/liquid-page')
const {getLayout}=require('../../utils/layout');
const {getGlassTier}=require('../../utils/glass');
Page(withLiquidPage({
 showLiquidNotice(options) { this.setData({ liquidNotice: { title: options.title, content: options.content } }) },
 closeLiquidNotice() { this.setData({ liquidNotice: null }) },
 keepLiquidNotice() {},
 data:{vibrate:true,leaving:false,layout:getApp().globalData.layout,glassTier:'lite'},
 onLoad(){this.setData({vibrate:wx.getStorageSync('ene-vibrate')!==false,glassTier:getGlassTier(wx)})},
 onShow(){this.setData({layout:getLayout(),leaving:false})},
 onResize(){this.setData({layout:getLayout()})},
 onUnload(){clearTimeout(this._backTimer)},
 back(){if(this.data.leaving)return;this.setData({leaving:true});this._backTimer=setTimeout(()=>wx.navigateBack({fail:()=>this.setData({leaving:false})}),280)},
 toggle(e){let v=e.detail&&typeof e.detail.value==='boolean'?e.detail.value:!this.data.vibrate;wx.setStorageSync('ene-vibrate',v);this.setData({vibrate:v})},
 notice(e){let d=e.currentTarget.dataset.type,copy={version:['当前版本','微信小程序版 V0.0.04-dev'],about:['关于','广东一恩一 · 免烘干注塑机。免烘干，注塑才简单。'],record:['更新记录','V0.0.04-dev：基于已保存的V0.0.03继续下一轮功能与体验开发。'],update:['检查更新','正式发布后将使用微信更新机制检查新版本；开发者工具预览环境无法模拟线上更新。']}[d];this.showLiquidNotice({title:copy[0],content:copy[1],showCancel:false})}
}))
