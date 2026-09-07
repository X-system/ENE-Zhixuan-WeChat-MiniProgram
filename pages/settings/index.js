Page({
 data:{vibrate:true,user:null,loginOpen:false,phone:'',code:'',leaving:false,layout:getApp().globalData.layout},
 onLoad(){this.setData({vibrate:wx.getStorageSync('ene-vibrate')!==false,user:wx.getStorageSync('ene-user')||null})},
 back(){this.setData({leaving:true});setTimeout(()=>wx.navigateBack(),280)},
 toggle(e){let v=e.detail.value;wx.setStorageSync('ene-vibrate',v);this.setData({vibrate:v})},
 openLogin(){this.setData({loginOpen:true})},
 closeLogin(){this.setData({loginOpen:false})},
 stop(){},
 inputPhone(e){this.setData({phone:e.detail.value})},
 inputCode(e){this.setData({code:e.detail.value})},
 login(){if(!this.data.phone.trim()){wx.showToast({title:'请输入手机号',icon:'none'});return}let user={name:'ENE 用户',phone:this.data.phone,local:true};wx.setStorageSync('ene-user',user);this.setData({user,loginOpen:false});wx.showToast({title:'已在本地登录',icon:'success'})},
 notice(e){let d=e.currentTarget.dataset.type,copy={version:['当前版本','微信小程序版 V0.0.03'],about:['关于','广东一恩一 · 免烘干注塑机。免烘干，注塑才简单。'],record:['更新记录','V0.0.03：重建图片兼容、胶囊安全区、登录输入和购物车配置编辑基础。'],update:['检查更新','正式发布后将使用微信更新机制检查新版本；开发者工具预览环境无法模拟线上更新。']}[d];wx.showModal({title:copy[0],content:copy[1],showCancel:false})}
})
