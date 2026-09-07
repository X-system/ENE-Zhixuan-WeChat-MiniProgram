const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')

Page({
  data: { series: 'ALL', list: machines, layout: getApp().globalData.layout, navIndex: 1, arrivalKey: 0, handoff: '' },
  onLoad(q) {
    const series = q.series || 'ALL'
    this.setData({
      series,
      list: series === 'ALL' ? machines : machines.filter(x => x.series === series),
      handoff: q.fromSeries ? series : ''
    })
    if (q.fromSeries) setTimeout(() => this.setData({ handoff: '' }), 420)
  },
  onShow() { this._leaving = false; this.setData({ navIndex: 1 }) },
  back() { tap(); wx.navigateBack() },
  settings() { tap(); wx.navigateTo({ url: '/pages/settings/index' }) },
  select(e) {
    tap()
    const series = e.currentTarget.dataset.value
    this.setData({ series, list: series === 'ALL' ? machines : machines.filter(x => x.series === series), arrivalKey: this.data.arrivalKey + 1 })
    wx.pageScrollTo({ scrollTop: 0, duration: 0 })
  },
  open(e) {
    tap(true)
    getApp().globalData.selectedMachine = machines.find(x => x.id === e.currentTarget.dataset.id)
    wx.navigateTo({ url: '/pages/configure/index' })
  },
  switchTab(index, url, reLaunch) {
    if (this._leaving || index === this.data.navIndex) return
    this._leaving = true; tap(); this.setData({ navIndex: index })
    setTimeout(() => (reLaunch ? wx.reLaunch : wx.navigateTo)({ url }), 360)
  },
  cart() { this.switchTab(2, '/pages/cart/index') },
  home() { this.switchTab(0, '/pages/home/index', true) }
})
