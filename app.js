App({
  globalData: { cart: [], selectedMachine: null },
  onLaunch() { this.globalData.cart = wx.getStorageSync('ene-cart') || []; }
})
