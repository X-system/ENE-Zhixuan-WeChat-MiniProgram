const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')

Page({
  data: {
    featured: [],
    layout: getApp().globalData.layout,
    navIndex: 0,
    seriesFlight: null
  },

  onLoad() {
    const pool = [...machines]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]
    }
    this.setData({ featured: pool.slice(0, 3) })
  },

  onShow() {
    this._leaving = false
    this.setData({ navIndex: 0, seriesFlight: null })
  },

  openSettings() { tap(); wx.navigateTo({ url: '/pages/settings/index' }) },

  switchTab(index, url) {
    if (this._leaving || index === this.data.navIndex) return
    this._leaving = true
    tap()
    this.setData({ navIndex: index })
    setTimeout(() => wx.navigateTo({ url }), 360)
  },

  goProducts() { this.switchTab(1, '/pages/products/index') },
  goCart() { this.switchTab(2, '/pages/cart/index') },

  goSeries(e) {
    if (this._leaving) return
    const series = e.currentTarget.dataset.series
    tap(true)
    wx.createSelectorQuery().select('#series-' + series).boundingClientRect(rect => {
      if (!rect) return wx.navigateTo({ url: '/pages/products/index?series=' + series })
      this._leaving = true
      this.setData({
        seriesFlight: {
          series,
          phase: 'start',
          style: `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`
        }
      })
      setTimeout(() => this.setData({ 'seriesFlight.phase': 'expand' }), 24)
      setTimeout(() => this.setData({ 'seriesFlight.phase': 'reveal' }), 100)
      setTimeout(() => this.setData({ 'seriesFlight.phase': 'handoff', navIndex: 1 }), 1340)
      setTimeout(() => wx.navigateTo({ url: `/pages/products/index?series=${series}&fromSeries=1` }), 1390)
    }).exec()
  },

  openMachine(e) {
    tap(true)
    getApp().globalData.selectedMachine = machines.find(x => x.id === e.currentTarget.dataset.id)
    wx.navigateTo({ url: '/pages/configure/index' })
  }
})
