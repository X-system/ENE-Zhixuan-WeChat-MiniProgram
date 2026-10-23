const startup = require('./utils/startup-diagnostics')
startup.mark('app:module')
const { getLayout } = require('./utils/layout')
const initialLayout = getLayout()
startup.mark('app:layout-ready')

App({
  globalData: {
    version: '0.0.6-dev',
    cart: [],
    selectedMachine: null,
    layout: initialLayout
  },
  onLaunch() { startup.mark('app:launch'); startup.watchdog(); this.globalData.cart = wx.getStorageSync('ene-cart') || []; startup.mark('app:launch-ready') },
  onShow() { startup.mark('app:show') },
  onError(message) { startup.error('app:error', message) },
  onUnhandledRejection(event) { startup.error('app:rejection', event) },
  getStartupDiagnostics() { return startup.snapshot() }
})
