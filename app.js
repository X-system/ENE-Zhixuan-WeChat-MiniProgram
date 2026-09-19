const { getLayout } = require('./utils/layout')

App({
  globalData: {
    version: '0.0.04-dev',
    cart: [],
    selectedMachine: null,
    layout: getLayout()
  },
  onLaunch() { this.globalData.cart = wx.getStorageSync('ene-cart') || []; }
})
