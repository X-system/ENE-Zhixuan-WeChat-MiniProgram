const { machines } = require('../../utils/data')
const { tap } = require('../../utils/haptic')
const { getLayout } = require('../../utils/layout')
const { getGlassTier } = require('../../utils/glass')
const { detailFor } = require('../../utils/spec-details')
const { compactValue } = require('../../utils/parameter-type')
const displayMetrics = machines.reduce((all,machine)=>{all[machine.id]={force:compactValue(machine.force),space:compactValue(machine.space)};return all},{})

Page({
  data: { glassTier: 'lite', series: 'ALL', list: machines, displayMetrics, layout: getApp().globalData.layout, navIndex: 1, arrivalKey: 0, catalogAnimated: false, pageVisible: true, reducedMotion: false, specDetail:null, demoPaused:true },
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
  onShow() { this._visible = true; this._cancelNavigation(); this._refreshLayout(); this.setData({ navIndex: 1, pageVisible: true, reducedMotion: !!(wx.getStorageSync && wx.getStorageSync('ene-reduced-motion')) }) },
  onHide() { this._visible = false; this._cancelNavigation(); clearTimeout(this._dockTimer); this.setData({pageVisible:false,specDetail:null,demoPaused:true}) },
  onUnload() { this._visible = false; this._cancelNavigation(); clearTimeout(this._dockTimer) },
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
  back() { if(this.data.specDetail){this.closeSpec();return}this._navigate({ back: true }) },
  openParameter(e){
    if(!this._visible||this._leaving)return
    const machine=machines.find(m=>m.id===e.currentTarget.dataset.id)
    const detail=machine&&detailFor(machine.specs.find(s=>s[2]===e.currentTarget.dataset.spec))
    if(detail){detail.series=machine.series;detail.machineName=machine.name;tap();this.setData({specDetail:detail,demoPaused:!!this.data.reducedMotion})}
  },
  closeSpec(){this.setData({specDetail:null,demoPaused:true})},
  toggleDemo(){this.setData({demoPaused:this.data.reducedMotion?true:!this.data.demoPaused})},
  settings() { this._navigate({ url: '/pages/settings/index' }) },
  onDockChange(e) {
    const index = Number(e.detail.index)
    if (Number.isInteger(index) && index >= 0 && index < 4) this._navigate({url:'/pages/home/index?tab='+index,reLaunch:true,index})
  },
  onPageScroll() { if(!this._dockTimer) this._dockTimer=setTimeout(()=>{this._dockTimer=null;this.syncDock()},65) },
  syncDock() {
    if(!this._visible || !wx.createSelectorQuery) return
    const token=this._routeToken
    wx.createSelectorQuery().in(this).selectAll('.glass-refract-source').fields({rect:true,dataset:true,computedStyle:['color','font-size','font-weight']}).exec(results=>{
      if(!this._visible || token!==this._routeToken)return
      const dock=this.selectComponent && this.selectComponent('#pageDock')
      if(dock && dock.setPageBand)dock.setPageBand((results[0]||[]).map(n=>({left:n.left,top:n.top,width:n.width,height:n.height,text:n.dataset.glassText,image:n.dataset.glassImage,mode:n.dataset.glassMode,color:n.color,fontSize:n.fontSize||n['font-size'],fontWeight:n.fontWeight||n['font-weight']})),'#f2f5f8')
    })
  },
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
  home() { this.switchTab(0, '/pages/home/index', true) }
})
