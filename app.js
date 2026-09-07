const { getLayout } = require('./utils/layout')

App({
  globalData: {
    version: '0.0.03',
    cart: [],
    selectedMachine: null,
    layout: getLayout()
  },
  onLaunch() { this.globalData.cart = wx.getStorageSync('ene-cart') || []; }
})
