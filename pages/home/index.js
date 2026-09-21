const { withLiquidPage } = require('../../utils/liquid-page')
const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')
const { getLayout } = require('../../utils/layout')
const { getGlassTier } = require('../../utils/glass')

const SERIES = { EA: { image: '/assets/images/company-ea-overview.jpg', count: '5 款机型' }, MA: { image: '/assets/images/company-ma-overview.jpg', count: '11 款机型' } }

Page(withLiquidPage({
 showLiquidNotice(options) { this.setData({ liquidNotice: { title: options.title, content: options.content } }) },
 closeLiquidNotice() { this.setData({ liquidNotice: null }) },
 keepLiquidNotice() {},
  data: {
    glassTier: 'lite',
    layout: getApp().globalData.layout,
    activeTab: 0,
    previousTab: 0,
    pageMotion: 'settled',
    series: 'ALL',
    filterIndex: 0,
    list: machines,
    listVisible: true,
    listRun: 0,
    catalogAnimated: false,
    featured: [],
    cart: [],
    seriesFlight: null,
    user: null,
    loginOpen: false,
    phone: '',
    code: '',
    navDense: false,
    navPressed: -1,
    configTransition: false
  },

  onLoad(query = {}) {
    this._visible = true
    this._motionEpoch = 0
    this._motionTimers = {}
    this._scrollOffsets = {}
    const pool = [...machines]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    const tab = Math.max(0, Math.min(3, Number(query.tab) || 0))
    this.setData({ featured: pool.slice(0, 3), activeTab: tab, previousTab: tab, glassTier: getGlassTier(wx) })
  },

  onShow() {
    this._visible = true
    this._clearMotion()
    const layout = getLayout()
    getApp().globalData.layout = layout
    const requested = getApp().globalData.shellTab
    getApp().globalData.shellTab = null
    this.setData({
      layout,
      cart: this.decorateCart(wx.getStorageSync('ene-cart') || []),
      user: wx.getStorageSync('ene-user') || null,
      seriesFlight: null,
      configTransition: false,
      pageMotion: 'settled',
      listVisible: true,
      catalogAnimated: false,
      list: this._listForSeries(this.data.series),
      navDense: (this._scrollOffsets[this.data.activeTab] || 0) > 18
    })
    if (requested !== null && requested !== undefined) this.setTab(Number(requested), false)
  },

  onHide() {
    this._visible = false
    this._clearMotion()
  },

  onUnload() {
    this._visible = false
    this._clearMotion()
  },

  onResize() {
    const layout = getLayout()
    getApp().globalData.layout = layout
    this.setData({ layout })
    if (this.data.seriesFlight) this._finishSeries(this.data.seriesFlight.series)
  },

  _listForSeries(series) {
    return series === 'ALL' ? machines : machines.filter(x => x.series === series)
  },

  _seriesRectVisible(rect) {
    let viewport = {}
    try {
      viewport = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
    } catch (error) {
      // Layout remains a usable fallback on older base libraries.
    }
    const layout = this.data.layout || {}
    const height = Number(viewport.windowHeight || layout.windowHeight)
    const width = Number(viewport.windowWidth || layout.windowWidth)
    if (!height) return true
    const overlap = Math.min(rect.top + rect.height, height) - Math.max(rect.top, layout.contentTop || 0)
    return overlap >= Math.min(64, rect.height * .35) && (!width || (rect.left < width && rect.left + rect.width > 0))
  },

  // Every delayed view update belongs to this visible page instance.
  _scheduleMotion(name, callback, delay) {
    this._cancelTimer(name)
    const epoch = this._motionEpoch
    this._motionTimers[name] = setTimeout(() => {
      delete this._motionTimers[name]
      if (this._visible && epoch === this._motionEpoch) callback()
    }, delay)
  },

  _cancelTimer(name) {
    if (!this._motionTimers) this._motionTimers = {}
    if (this._motionTimers[name] !== undefined) {
      clearTimeout(this._motionTimers[name])
      delete this._motionTimers[name]
    }
  },

  _clearMotion() {
    Object.keys(this._motionTimers || {}).forEach(name => this._cancelTimer(name))
    if (this._routePending && !this._routeIssued && this._routeSelection) {
      const selection = this._routeSelection
      if (getApp().globalData.selectedMachine === selection.next) getApp().globalData.selectedMachine = selection.previous
    }
    this._motionEpoch = (this._motionEpoch || 0) + 1
    this._transitioning = false
    this._routePending = false
    this._routeIssued = false
    this._routeSelection = null
  },

  decorateCart(cart) {
    return cart.map(x => ({ ...x, materialsText: [...(x.materials || []), x.other].filter(Boolean).join('、') }))
  },

  setTab(index, haptic = true) {
    if (this._transitioning || this._routePending || !Number.isInteger(index) || index < 0 || index > 3 || index === this.data.activeTab) return
    this._cancelTimer('filter')
    if (haptic) tap()
    const previousTab = this.data.activeTab
    const next = { previousTab, activeTab: index, pageMotion: 'switching', navDense: (this._scrollOffsets[index] || 0) > 18 }
    if (index === 1) Object.assign(next, { series: 'ALL', filterIndex: 0, list: machines, listVisible: true, listRun: this.data.listRun + 1, catalogAnimated: true })
    this.setData(next)
    this._scheduleMotion('tab', () => this.setData({ pageMotion: 'settled' }), 460)
  },

  navTap(e) { this.setTab(Number(e.currentTarget.dataset.index)) },
  navTouchStart(e) {
    const index = Number(e.currentTarget.dataset.index)
    if (Number.isInteger(index)) this.setData({ navPressed: index })
  },
  navTouchEnd() {
    if (this.data.navPressed !== -1) this.setData({ navPressed: -1 })
  },
  onShellScroll(e) {
    const dense = (e.detail.scrollTop || 0) > 18
    this._scrollOffsets[this.data.activeTab] = e.detail.scrollTop || 0
    if (dense !== this.data.navDense) this.setData({ navDense: dense })
  },
  backHome() { this.setTab(0) },
  openSettings() {
    if (this._transitioning || this._routePending) return
    tap()
    this._openRoute('/pages/settings/index')
  },

  selectSeries(e) {
    const series = e.currentTarget.dataset.value
    if (this._transitioning || this._routePending || !['ALL', 'EA', 'MA'].includes(series) || series === this.data.series) return
    tap()
    const filterIndex = { ALL: 0, EA: 1, MA: 2 }[series]
    this._cancelTimer('filter')
    this.setData({ series, filterIndex,
      list: this._listForSeries(series),
      listVisible: true,
      listRun: this.data.listRun + 1,
      catalogAnimated: true
    })
  },

  goSeries(e) {
    if (this._transitioning || this._routePending) return
    const series = e.currentTarget.dataset.series
    const source = SERIES[series]
    if (!source) return
    // Lock before the asynchronous selector query so rapid taps cannot queue flights.
    this._transitioning = true
    const epoch = this._motionEpoch
    tap(true)
    this._scheduleMotion('series-query', () => this._finishSeries(series), 600)
    try {
      wx.createSelectorQuery().select('#series-' + series).boundingClientRect(rect => {
        if (!this._visible || epoch !== this._motionEpoch || !this._transitioning) return
        this._cancelTimer('series-query')
        if (!rect || ![rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) || rect.width <= 0 || rect.height <= 0 || !this._seriesRectVisible(rect)) {
          this._finishSeries(series)
          return
        }
        this.setData({
          seriesFlight: {
            series,
            count: source.count,
            image: source.image,
            phase: 'start',
            style: `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`,
            contentStyle: `width:${rect.width}px;height:${rect.height}px`
          }
        })
        this._scheduleMotion('series-image', () => this._finishSeries(series), 450)
      }).exec()
    } catch (error) {
      this._finishSeries(series)
    }
  },

  onFlightImageReady() {
    const flight = this.data.seriesFlight
    const epoch = this._motionEpoch
    if (!this._visible || !this._transitioning || !flight || flight.phase !== 'start') return
    this._cancelTimer('series-image')
    this.setData({ 'seriesFlight.phase': 'ready' }, () => {
      if (!this._visible || !this._transitioning || epoch !== this._motionEpoch || !this.data.seriesFlight || this.data.seriesFlight.phase !== 'ready') return
      this._scheduleMotion('series-blur', () => this.setData({ 'seriesFlight.phase': 'image-blur' }), 32)
      this._scheduleMotion('series-expand', () => this.setData({ 'seriesFlight.phase': 'expand' }), 120)
      this._scheduleMotion('series-handoff', () => this.setData({
        previousTab: this.data.activeTab,
        activeTab: 1,
        pageMotion: 'settled',
        series: flight.series,
        filterIndex: flight.series === 'EA' ? 1 : 2,
        list: this._listForSeries(flight.series),
        listVisible: true,
        listRun: this.data.listRun + 1,
        catalogAnimated: true,
        navDense: (this._scrollOffsets[1] || 0) > 18,
        'seriesFlight.phase': 'handoff'
      }), 500)
      this._scheduleMotion('series-finish', () => this._finishSeries(flight.series), 760)
    })
  },

  onFlightImageError() {
    if (this._visible && this.data.seriesFlight) this._finishSeries(this.data.seriesFlight.series)
  },

  _finishSeries(series) {
    this._clearMotion()
    if (!this._visible) return
    const alreadyEntered = this.data.activeTab === 1 && this.data.series === series
    this.setData({
      activeTab: 1,
      previousTab: this.data.activeTab,
      pageMotion: 'settled',
      series,
      filterIndex: series === 'EA' ? 1 : 2,
      list: this._listForSeries(series),
      listVisible: true,
      listRun: this.data.listRun + (alreadyEntered ? 0 : 1),
      catalogAnimated: true,
      seriesFlight: null,
      navDense: (this._scrollOffsets[1] || 0) > 18
    })
  },

  openMachine(e) {
    if (this._transitioning || this._routePending || (this.data.activeTab === 1 && !this.data.listVisible)) return
    const machine = machines.find(x => x.id === e.currentTarget.dataset.id)
    if (!machine) return
    tap(true)
    this._openRoute('/pages/configure/index?fromCatalog=1', machine)
  },

  openCartItem(e) {
    if (this._transitioning || this._routePending) return
    const key = e.currentTarget.dataset.key
    const item = this.data.cart.find(x => x.key === key)
    if (!item) return
    tap(true)
    this._openRoute('/pages/configure/index?fromCatalog=1&editKey=' + encodeURIComponent(key), item.machine)
  },

  _openRoute(url, machine) {
    this._clearMotion()
    this._routePending = true
    const epoch = this._motionEpoch
    const previousMachine = getApp().globalData.selectedMachine
    if (machine) {
      this._routeSelection = { previous: previousMachine, next: machine }
      getApp().globalData.selectedMachine = machine
    }
    const restore = () => {
      if (!this._visible || !this._routePending || epoch !== this._motionEpoch) return
      this._cancelTimer('route-timeout')
      this._routePending = false
      this._routeSelection = null
      if (machine && getApp().globalData.selectedMachine === machine) getApp().globalData.selectedMachine = previousMachine
      this.setData({ configTransition: false })
      wx.showToast({ title: '未能打开，请重试', icon: 'none' })
    }
    this.setData({ configTransition: true })
    this._scheduleMotion('route', () => {
      this._routeIssued = true
      this._scheduleMotion('route-timeout', restore, 2200)
      try {
        wx.navigateTo({ url, fail: restore })
      } catch (error) {
        restore()
      }
    }, 120)
  },

  changeQuantity(e) {
    tap()
    const key = e.currentTarget.dataset.key
    const delta = Number(e.currentTarget.dataset.delta)
    const raw = wx.getStorageSync('ene-cart') || []
    const index = raw.findIndex(x => x.key === key)
    if (index < 0) return
    raw[index].quantity = Math.max(1, raw[index].quantity + delta)
    wx.setStorageSync('ene-cart', raw)
    this.setData({ cart: this.decorateCart(raw) })
  },

  deleteCartItem(e) {
    tap()
    const key = e.currentTarget.dataset.key
    const raw = (wx.getStorageSync('ene-cart') || []).filter(x => x.key !== key)
    wx.setStorageSync('ene-cart', raw)
    this.setData({ cart: this.decorateCart(raw) })
  },

  checkout() {
    tap(true)
    this.showLiquidNotice({ title: '敬请期待', content: '在线下单与订单同步服务正在准备中。当前选配方案已保存在本机。', showCancel: false })
  },

  openLogin(){ tap(); this.setData({loginOpen:true}) },
  closeLogin(){ this.setData({loginOpen:false}) },
  stop(){},
  inputPhone(e){ this.setData({phone:e.detail.value}) },
  inputCode(e){ this.setData({code:e.detail.value}) },
  login(){
    if(!this.data.phone.trim()){wx.showToast({title:'请输入手机号',icon:'none'});return}
    const user={name:'ENE 用户',phone:this.data.phone,local:true}
    wx.setStorageSync('ene-user',user)
    this.setData({user,loginOpen:false})
    wx.showToast({title:'已登录',icon:'success'})
  },
  mineAction(e){
    tap()
    const isOrders=e.currentTarget.dataset.type==='orders'
    this.showLiquidNotice({title:isOrders?'我的订单':'申请售后',content:isOrders?'订单后台正在接入，当前选配方案可在购物车中查看。':'售后服务系统正在接入，正式上线后可在这里提交申请。',showCancel:false})
  }
}))
