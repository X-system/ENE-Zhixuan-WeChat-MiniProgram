const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')

Page({
  data: {
    layout: getApp().globalData.layout,
    activeTab: 0,
    previousTab: 0,
    pageMotion: 'settled',
    series: 'ALL',
    filterIndex: 0,
    list: machines,
    listVisible: true,
    featured: [],
    cart: [],
    seriesFlight: null,
    user: null,
    loginOpen: false,
    phone: '',
    code: '',
    navDense: false,
    configTransition: false
  },

  onLoad(query = {}) {
    const pool = [...machines]
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[pool[i], pool[j]] = [pool[j], pool[i]]
    }
    const tab = Math.max(0, Math.min(3, Number(query.tab) || 0))
    this.setData({ featured: pool.slice(0, 3), activeTab: tab, previousTab: tab })
  },

  onShow() {
    const requested = getApp().globalData.shellTab
    getApp().globalData.shellTab = null
    this.setData({ cart: this.decorateCart(wx.getStorageSync('ene-cart') || []), user: wx.getStorageSync('ene-user') || null })
    if (requested !== null && requested !== undefined) this.setTab(Number(requested), false)
  },

  decorateCart(cart) {
    return cart.map(x => ({ ...x, materialsText: [...(x.materials || []), x.other].filter(Boolean).join('、') }))
  },

  setTab(index, haptic = true) {
    if (this._transitioning || index === this.data.activeTab) return
    if (haptic) tap()
    const previousTab = this.data.activeTab
    const next = { previousTab, activeTab: index, pageMotion: 'switching' }
    if (index === 1) Object.assign(next, { series: 'ALL', filterIndex: 0, list: machines, listVisible: true })
    this.setData(next)
    setTimeout(() => this.setData({ pageMotion: 'settled' }), 460)
  },

  navTap(e) { this.setTab(Number(e.currentTarget.dataset.index)) },
  onShellScroll(e) {
    const dense = (e.detail.scrollTop || 0) > 18
    if (dense !== this.data.navDense) this.setData({ navDense: dense })
  },
  backHome() { this.setTab(0) },
  openSettings() { tap(); wx.navigateTo({ url: '/pages/settings/index', animationType: 'fade-in', animationDuration: 360 }) },

  selectSeries(e) {
    const series = e.currentTarget.dataset.value
    if (series === this.data.series) return
    tap()
    const filterIndex = { ALL: 0, EA: 1, MA: 2 }[series]
    this.setData({ series, filterIndex, listVisible: false })
    setTimeout(() => this.setData({
      list: series === 'ALL' ? machines : machines.filter(x => x.series === series),
      listVisible: true
    }), 24)
  },

  goSeries(e) {
    if (this._transitioning) return
    const series = e.currentTarget.dataset.series
    const image = series === 'EA' ? '/assets/images/ene-machine-front.jpg' : '/assets/images/ene-machine-angle.jpg'
    tap(true)
    wx.createSelectorQuery().select('#series-' + series).boundingClientRect(rect => {
      if (!rect) return
      this._transitioning = true
      this.setData({
        seriesFlight: {
          series,
          count: series === 'EA' ? '5 款机型' : '11 款机型',
          image,
          phase: 'start',
          style: `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`
        }
      })
      setTimeout(() => this.setData({ 'seriesFlight.phase': 'image-blur' }), 16)
      setTimeout(() => this.setData({ 'seriesFlight.phase': 'expand' }), 120)
      setTimeout(() => {
        const filterIndex = series === 'EA' ? 1 : 2
        this.setData({
          previousTab: 0,
          activeTab: 1,
          pageMotion: 'settled',
          series,
          filterIndex,
          list: machines.filter(x => x.series === series),
          listVisible: true,
          'seriesFlight.phase': 'handoff'
        })
      }, 500)
      setTimeout(() => {
        this._transitioning = false
        this.setData({ seriesFlight: null })
      }, 760)
    }).exec()
  },

  openMachine(e) {
    if (this.data.configTransition) return
    tap(true)
    getApp().globalData.selectedMachine = machines.find(x => x.id === e.currentTarget.dataset.id)
    this.setData({ configTransition: true, navDense: true })
    setTimeout(() => navigateSmooth('/pages/configure/index'), 390)
    setTimeout(() => this.setData({ configTransition: false }), 900)
  },

  openCartItem(e) {
    const key = e.currentTarget.dataset.key
    const item = this.data.cart.find(x => x.key === key)
    if (!item) return
    tap(true)
    getApp().globalData.selectedMachine = item.machine
    navigateSmooth('/pages/configure/index?editKey=' + encodeURIComponent(key))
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
    wx.showModal({ title: '敬请期待', content: '在线下单与订单同步服务正在准备中。当前选配方案已保存在本机。', showCancel: false })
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
    wx.showModal({title:isOrders?'我的订单':'申请售后',content:isOrders?'订单后台正在接入，当前选配方案可在购物车中查看。':'售后服务系统正在接入，正式上线后可在这里提交申请。',showCancel:false})
  }
})

function navigateSmooth(url) {
  wx.navigateTo({ url: url + (url.includes('?') ? '&' : '?') + 'fromCatalog=1', animationType: 'fade-in', animationDuration: 620 })
}
