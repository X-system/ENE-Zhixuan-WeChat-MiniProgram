Page({
 data:{vibrate:true,leaving:false,layout:getApp().globalData.layout},
 onLoad(){this.setData({vibrate:wx.getStorageSync('ene-vibrate')!==false})},
 back(){this.setData({leaving:true});setTimeout(()=>wx.navigateBack(),280)},
 toggle(e){let v=e.detail.value;wx.setStorageSync('ene-vibrate',v);this.setData({vibrate:v})},
 notice(e){let d=e.currentTarget.dataset.type,copy={version:['当前版本','微信小程序版 V0.0.03'],about:['关于','广东一恩一 · 免烘干注塑机。免烘干，注塑才简单。'],record:['更新记录','V0.0.03：重建图片兼容、胶囊安全区、登录输入和购物车配置编辑基础。'],update:['检查更新','正式发布后将使用微信更新机制检查新版本；开发者工具预览环境无法模拟线上更新。']}[d];wx.showModal({title:copy[0],content:copy[1],showCancel:false})}
})
