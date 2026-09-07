App({
  globalData: { version: '0.0.01', cart: [], selectedMachine: null },
  onLaunch() { this.globalData.cart = wx.getStorageSync('ene-cart') || []; }
})
