const { withLiquidPage } = require('../../utils/liquid-page')
const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')
const { getLayout } = require('../../utils/layout')
const { getGlassTier } = require('../../utils/glass')

Page(withLiquidPage({
 showLiquidNotice(options) { this.setData({ liquidNotice: { title: options.title, content: options.content } }) },
 closeLiquidNotice() { this.setData({ liquidNotice: null }) },
 keepLiquidNotice() {},
  data: { glassTier: 'lite', series: 'ALL', list: machines, layout: getApp().globalData.layout, navIndex: 1, navPressed: -1, arrivalKey: 0, catalogAnimated: false },
  onLoad(q = {}) {
    this._visible = true
    this._routeToken = 0
    const series = ['EA', 'MA'].includes(q.series) ? q.series : 'ALL'
    this.setData({
      glassTier: getGlassTier(wx),
      series,
      list: series === 'ALL' ? machines : machines.filter(x => x.series === series)
    })
  },
  onShow() { this._visible = true; this._cancelNavigation(); this._refreshLayout(); this.setData({ navIndex: 1, navPressed: -1 }) },
  onHide() { this._visible = false; this._cancelNavigation() },
  onUnload() { this._visible = false; this._cancelNavigation() },
  onResize() { this._refreshLayout() },
  _refreshLayout() {
    const layout = getLayout()
    getApp().globalData.layout = layout
    this.setData({ layout })
  },
  _cancelNavigation() {
    if (this._navigationTimer !== undefined) clearTimeout(this._navigationTimer)
    this._navigationTimer = undefined
    this._routeToken = (this._routeToken || 0) + 1
    this._leaving = false
  },
  back() { this._navigate({ back: true }) },
  settings() { this._navigate({ url: '/pages/settings/index' }) },
  select(e) {
    const series = e.currentTarget.dataset.value
    if (this._leaving || !['ALL', 'EA', 'MA'].includes(series) || series === this.data.series) return
    tap()
    this.setData({ series, list: series === 'ALL' ? machines : machines.filter(x => x.series === series), arrivalKey: this.data.arrivalKey + 1, catalogAnimated: true })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
  },
  open(e) {
    const machine = machines.find(x => x.id === e.currentTarget.dataset.id)
    if (machine) this._navigate({ url: '/pages/configure/index?fromCatalog=1', machine })
  },
  switchTab(index, url, reLaunch) {
    if (index === this.data.navIndex) return
    this._navigate({ url, reLaunch, index, delay: 120 })
  },
  _navigate({ url, reLaunch = false, back = false, machine, index = 1, delay = 0 }) {
    if (!this._visible || this._leaving) return
    this._leaving = true
    const token = ++this._routeToken
    const previousMachine = getApp().globalData.selectedMachine
    if (machine) getApp().globalData.selectedMachine = machine
    tap(!!machine)
    this.setData({ navIndex: index })
    const fail = () => {
      if (!this._visible || token !== this._routeToken || !this._leaving) return
      this._cancelNavigation()
      if (machine && getApp().globalData.selectedMachine === machine) getApp().globalData.selectedMachine = previousMachine
      this.setData({ navIndex: 1 })
      wx.showToast({ title: '未能打开，请重试', icon: 'none' })
    }
    const navigate = () => {
      this._navigationTimer = undefined
      if (!this._visible || token !== this._routeToken) return
      try {
        if (back) wx.navigateBack({ fail })
        else if (reLaunch) wx.reLaunch({ url, fail })
        else wx.navigateTo({ url, fail })
      } catch (error) {
        fail()
      }
    }
    if (delay) this._navigationTimer = setTimeout(navigate, delay)
    else navigate()
  },
  cart() { this.switchTab(2, '/pages/cart/index') },
  home() { this.switchTab(0, '/pages/home/index', true) },
  navTouchStart(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (Number.isInteger(index)) this.setData({ navPressed: index })
  },
  navTouchEnd() {
    if (this.data.navPressed !== -1) this.setData({ navPressed: -1 })
  }
}))
