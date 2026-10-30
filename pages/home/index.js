const startup = require('../../utils/startup-diagnostics')
const { machines } = require('../../utils/data')
const { series, parts, modelsFor, applications } = require('../../utils/showroom')
const { tap } = require('../../utils/haptic')
const { getLayout } = require('../../utils/layout')
const { detailFor } = require('../../utils/spec-details')

Page({
  data: {
    layout: getApp().globalData.layout || {}, activeTab: 0, seriesId: 'EA',
    seriesList: series,
    seriesPages: series.map(item => Object.assign({}, item, { models: modelsFor(item.id), scrollTop: 0, scrollAnchor: '' })),
    seriesIndex: 0, seriesInputLocked: false, currentSeries: series[0], models: modelsFor('EA'), parts,
    partFilters: ['全部', '注射系统', '塑化部件', '锁模机构'], partFilter: '全部', visibleParts: parts,
    applications, heroHeight: 780, heroMediaHeight: 330, showroomContentTop: 96, seriesGap: 12, seriesWidths: [78,78,62,72], seriesOffsets: [0,84,168,236], seriesTextInset: 6, seriesLabelFontSize: 12, seriesSignatureFontSize: 22, compactHero: false, dockColor: '#ffffff', scrollTop: 0, scrollAnchor: '', headerDense: false,
    cart: [], user: null, draft: null, loginOpen: false, phone: '', code: '',
    partDetail: null, catalogOpen: false, modelDetail: null, specDetail: null, demoPaused: true, configTransition: false,
    dockImage: '', dockRect: { x: 0, y: 0, width: 375, height: 780 }, pageVisible: true, heroInView: true, modelMode: {EA:false, MA:false}, modelReady: {EA:false, MA:false}, modelProgress:{EA:0,MA:0}, modelFailed:{EA:false,MA:false}
  },
  onLoad(query = {}) {
    startup.mark('home:load')
    this._visible = true
    this._epoch = 0
    this._routePending = false
    this._seriesScroll = { EA: 0, MA: 0, FE: 0, INDUSTRY: 0 }
    this._seriesIntentIndex = null
    this._tabScroll = [0, 0, 0, 0]
    const tab = Number(query.tab)
    this.setData({ activeTab: Number.isInteger(tab) && tab >= 0 && tab <= 3 ? tab : 0 })
    this.refreshLayout()
  },
  onShow() {
    startup.mark('home:show')
    this._visible = true
    this._epoch = (this._epoch || 0) + 1
    this._routePending = false
    const draft = wx.getStorageSync('ene-config-draft')
    this.setData({ pageVisible: true, configTransition: false, reducedMotion: !!wx.getStorageSync('ene-reduced-motion'), user: wx.getStorageSync('ene-user') || null,
      cart: this.decorateCart(this.readCart()), draft: draft && machines.some(m => m.id === draft.machineId) ? draft : null })
    const tab = getApp().globalData.shellTab
    if (Number.isInteger(tab) && tab >= 0 && tab < 4) this.setTab(tab)
    getApp().globalData.shellTab = null
    this.refreshLayout()
  },
  onHide() { this._visible = false; this._epoch++; clearTimeout(this._glassTimer);clearTimeout(this._configRouteTimer); this._glassTimer=null; this.cancelSeriesMotion(); this.setData({ pageVisible: false, specDetail:null, demoPaused:true }) },
  onUnload() { clearTimeout(this._configRouteTimer);this._visible = false; this._epoch++; clearTimeout(this._glassTimer); this._glassTimer=null; this.cancelSeriesMotion() },
  onResize() { this.cancelSeriesMotion(); this.refreshLayout() },
  onReady() { startup.mark('home:ready') },
  refreshLayout() {
    let info = {}
    try { info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync() } catch (e) {}
    const layout = getLayout()
    const windowHeight = Number(info.windowHeight) || 780
    const available = Math.max(0, layout.windowWidth - layout.headerLeft - layout.headerRight)
    // Complete Chinese captions need inner space; EV has a shorter label.
    const large = available >= 246, medium = available >= 212
    const seriesWidths = [78,78,62,72]
    const seriesGap = 6
    const seriesOffsets = seriesWidths.map((_,i)=>seriesWidths.slice(0,i).reduce((a,b)=>a+b,0)+i*seriesGap)
    const seriesTextInset = 6
    const seriesLabelFontSize = 13
    const seriesSignatureFontSize = large ? 22 : 20
    const safeBottom = info.safeArea ? Math.max(0, Math.min(44, (info.screenHeight || info.windowHeight) - info.safeArea.bottom)) : 0
    this._dockNavTop = windowHeight - safeBottom - 76
    // The image occupies about three fifths of the viewport; the next chapter
    // begins on the first screen. Keep both actions above the approved dock.
    const heroMediaHeight = Math.max(280, Math.floor(Math.min(windowHeight * (windowHeight < 720 ? .665 : .615), layout.windowWidth * 4 / 3, this._dockNavTop - 88)))
    const heroHeight = heroMediaHeight + 92
    const heroVisualTop = layout.contentTop + (windowHeight < 800 || layout.windowWidth < 350 ? 74 : 92)
    const heroVisualHeight = Math.max(155, heroMediaHeight - heroVisualTop - 88)
    const heroHeadingCompact = windowHeight < 800 || layout.windowWidth < 350
    const heroPhotoHeight = layout.windowWidth * 4 / 3
    const heroPhotoOffset = -(heroPhotoHeight - heroVisualHeight) * .63
    this.setData({ layout, heroHeight, heroMediaHeight, heroVisualTop, heroVisualHeight, heroPhotoHeight, heroPhotoOffset,
      heroHeadingTop: layout.contentTop + (heroHeadingCompact ? 0 : 8), heroHeadingCompact,
      showroomContentTop: layout.contentTop, compactHero: windowHeight < 720,
      seriesWidths, seriesOffsets, seriesTextInset, seriesGap, seriesLabelFontSize, seriesSignatureFontSize }, () => this.scheduleGlassBand())
    this.updateDock()
    startup.mark('home:layout-ready')
  },
  readCart() { const cart = wx.getStorageSync('ene-cart'); return Array.isArray(cart) ? cart : [] },
  decorateCart(cart) {
    return cart.filter(item => item && item.machine).map(item => Object.assign({}, item, {
      quantity: Math.max(1, Number(item.quantity) || 1),
      materialSummary: Array.isArray(item.materials) ? item.materials.map(label=>String(label).split('·')[0].trim()).join(' · ') : item.materials || '未选择材料',
      materialsText: Array.isArray(item.materials) ? item.materials.join(' · ') : item.materials || '未选择材料'
    }))
  },
  onDockReady() { startup.mark('dock:ready'); this.updateDock(); this.scheduleGlassBand() },
  onDockRenderError(e) { startup.error('dock:error', e && e.detail) },
  onDockChange(e) { this.setTab(Number(e.detail.index)) },
  setTab(index) {
    if (this._routePending || !Number.isInteger(index) || index < 0 || index > 3) return
    if (index !== this.data.activeTab) tap()
    this.cancelSeriesMotion()
    const top = index === 0 ? (this._seriesScroll || {})[this.data.seriesId] || 0 : (this._tabScroll || [])[index] || 0
    this.setData({ activeTab: index, headerDense: top > 28, loginOpen: false, partDetail: null, catalogOpen: false, modelDetail: null, specDetail:null, demoPaused:true }, () => this.scheduleGlassBand())
    this.updateDock(top)
    this.scheduleGlassBand()
  },
  onShellScroll(e) {
    const tab = Number(e.currentTarget.dataset.tab)
    const top = Math.max(0, Number(e.detail.scrollTop) || 0)
    if (!this._tabScroll) this._tabScroll = [0, 0, 0, 0]
    // Each native scroll-view identifies its own series. A late event from the
    // outgoing page must never overwrite the newly selected series' offset.
    if (tab === 0) {
      const id = e.currentTarget.dataset.series || this.data.seriesId
      if (!series.some(item => item.id === id)) return
      this._seriesScroll[id] = top
      if (id !== this.data.seriesId) return
    }
    this._tabScroll[tab] = top
    if (tab !== this.data.activeTab) return
    if (this.data.headerDense !== (top > 28)) this.setData({ headerDense: top > 28 })
    if(tab===0&&this.data.heroInView!==(top<this.data.heroMediaHeight))this.setData({heroInView:top<this.data.heroMediaHeight})
    this.updateDock(top)
    this.scheduleGlassBand()
  },
  updateDock(offset) {
    const top = offset === undefined ? (this._seriesScroll || {})[this.data.seriesId] || 0 : offset
    // The independent photo panel does not extend invisibly beneath navigation.
    const src = ''
    const rect = { x: 0, y: -top, width: this.data.layout.windowWidth || 375, height: this.data.heroHeight }
    if (this.data.dockImage !== src) this.setData({ dockImage: src })
    let dockColor = '#f5f7fa'
    if (this.data.dockColor !== dockColor) this.setData({ dockColor })
    if (!this._lightChrome && typeof wx.setNavigationBarColor === 'function') {
      this._lightChrome = true
      wx.setNavigationBarColor({ frontColor: '#000000', backgroundColor: '#ffffff' })
    }
    const dock = this.selectComponent && this.selectComponent('#homeDock')
    if (dock && dock.setBackgroundRect) dock.setBackgroundRect(rect)
    else this.setData({ dockRect: rect })
  },
  scheduleGlassBand() {
    if (!this._visible || this._glassTimer) return
    this._glassTimer = setTimeout(() => {this._glassTimer=null;this.syncGlassBand()}, 65)
  },
  syncGlassBand() {
    if (!this._visible || !wx.createSelectorQuery) return
    const epoch=this._epoch, tab=this.data.activeTab
    const selector = tab === 0 ? '.pane-active .series-page-current .glass-refract-source' : '.pane-active .glass-refract-source'
    wx.createSelectorQuery().in(this).selectAll(selector)
      .fields({rect:true,dataset:true,computedStyle:['color','font-size','font-weight','text-align']})
      .exec(results => {
        if(!this._visible||epoch!==this._epoch||tab!==this.data.activeTab)return
        const items=(results && results[0] || []).map(node=>({
          left:node.left,top:node.top,width:node.width,height:node.height,
          text:node.dataset&&node.dataset.glassText,
          image:node.dataset&&node.dataset.glassImage,
          mode:node.dataset&&node.dataset.glassMode,
          surface:node.dataset&&node.dataset.glassSurface,
          color:node.color||node['color'],fontSize:node.fontSize||node['font-size'],
          fontWeight:node.fontWeight||node['font-weight'],align:node.textAlign||node['text-align']
        }))
        const dock=this.selectComponent&&this.selectComponent('#homeDock')
        if(dock&&dock.setPageBand)dock.setPageBand(items,'#f5f7fa')
      })
  },
  onHero3DProgress(e){const d=e.detail||{};if(['EA','MA'].includes(d.series))this.setData({['modelProgress.'+d.series]:Math.max(0,Math.min(100,Number(d.progress)||0))})},
  onHero3DReady(e) {
    const d=e.detail||{}
    if(['EA','MA'].includes(d.series))this.setData({['modelReady.'+d.series]:!!d.ready,['modelFailed.'+d.series]:!!d.failed})
  },
  toggleHero3D(e) {
    const id=e.currentTarget.dataset.value
    if(!this._visible||this._routePending||this.data.activeTab!==0||id!==this.data.seriesId||!['EA','MA'].includes(id))return
    tap()
    this.setData({['modelMode.'+id]:!this.data.modelMode[id]})
  },
  selectSeries(e) {
    const id = e.currentTarget.dataset.value
    const index = series.findIndex(item => item.id === id)
    if (index < 0 || id === this.data.seriesId || this._routePending || !this._visible) return
    tap()
    this.cancelSeriesMotion(false)
    this._seriesIntentIndex = this.data.reducedMotion ? null : index
    this.applySeries(index, !this.data.reducedMotion)
    // Native animationfinish normally releases the gesture guard. The fallback
    // also releases it if the app shell drops that event during a resize.
    if (!this.data.reducedMotion) this._seriesMotionTimer = setTimeout(() => this.finishSeriesMotion(index), 640)
  },
  applySeries(index, lockInput) {
    const current = series[index]
    if (!current) return
    const top = this._seriesScroll[current.id] || 0
    this._epoch++
    this.setData({ seriesIndex: index, seriesId: current.id, currentSeries: current,
      models: modelsFor(current.id), scrollTop: top, scrollAnchor: '',
      ['seriesPages[' + index + '].scrollTop']: top,
      ['seriesPages[' + index + '].scrollAnchor']: '',
      heroInView:top<this.data.heroMediaHeight, seriesInputLocked: !!lockInput, headerDense: top > 28, catalogOpen: false, modelDetail: null },
    () => { this.updateDock(top); this.scheduleGlassBand() })
  },
  onSeriesSwipe(e) {
    if (!this._visible || this._routePending || this.data.activeTab !== 0) return
    const index = Number(e.detail.current)
    if (!Number.isInteger(index) || index < 0 || index >= series.length) return
    // Empty source acknowledges a bound current change and can arrive late.
    // A real gesture may already have started before a header tap: its final
    // native page wins, so header, models and the visible page cannot diverge.
    if (e.detail.source !== 'touch') return
    this.cancelSeriesMotion()
    if (index === this.data.seriesIndex) return
    tap()
    this.applySeries(index, false)
  },
  onSeriesAnimationFinish(e) {
    if (!this._visible || Number(e.detail.current) !== this.data.seriesIndex) return
    this.finishSeriesMotion(this.data.seriesIndex)
  },
  finishSeriesMotion(index) {
    if (index !== this.data.seriesIndex) return
    this.cancelSeriesMotion()
    this._epoch++
    this.scheduleGlassBand()
  },
  cancelSeriesMotion(releaseInput = true) {
    clearTimeout(this._seriesMotionTimer)
    this._seriesMotionTimer = null
    this._seriesIntentIndex = null
    if (releaseInput && this.data.seriesInputLocked) this.setData({ seriesInputLocked: false })
  },
  scrollToModels() { this.scrollTo('models') },
  exploreDetails() { this.scrollTo('engineering') },
  exploreApplications() { this.scrollTo('applications') },
  scrollTo(id) {
    tap()
    const key = 'seriesPages[' + this.data.seriesIndex + '].scrollAnchor'
    this.setData({ scrollAnchor: '', [key]: '' }, () => this.setData({ scrollAnchor: id, [key]: this.data.seriesId + '-' + id }))
  },
  openCatalog() { tap(); this.setData({ catalogOpen: true }) },
  closeCatalog() { this.setData({ catalogOpen: false }) },
  openModelDetail(e) {
    const model = modelsFor(this.data.seriesId).find(m => m.id === e.currentTarget.dataset.id)
    if (model) { tap(); this.setData({ modelDetail: model, catalogOpen: false }) }
  },
  closeModelDetail() { this.setData({ modelDetail: null, specDetail: null, demoPaused: true }) },
  openTechnicalSpec(e) {
    if (!this._visible || !this.data.modelDetail) return
    const detail=detailFor(this.data.modelDetail.specs.find(spec=>spec[2]===e.detail.id))
    if(detail){detail.series=this.data.modelDetail.series;detail.machineName=this.data.modelDetail.name;tap();this.setData({specDetail:detail,demoPaused:!!this.data.reducedMotion})}
  },
  closeTechnicalSpec() { this.setData({specDetail:null,demoPaused:true}) },
  toggleTechnicalDemo() { this.setData({demoPaused:this.data.reducedMotion?true:!this.data.demoPaused}) },
  openMachine(e) {
    const model = machines.find(m => m.id === e.currentTarget.dataset.id)
    if (model) { tap(); this.openRoute('/pages/configure/index?fromCatalog=1', model) }
  },
  resumeDraft() {
    const draft = wx.getStorageSync('ene-config-draft')
    const model = draft && machines.find(m => m.id === draft.machineId)
    if (model) this.openRoute('/pages/configure/index', model)
  },
  openCartItem(e) {
    const key = e.currentTarget.dataset.key
    const item = this.readCart().find(row => String(row.key) === String(key))
    if (item && item.machine) this.openRoute('/pages/configure/index?editKey=' + encodeURIComponent(item.key), item.machine)
  },
  openSettings() { tap(); this.openRoute('/pages/settings/index') },
  openRoute(url, model) {
    if (this._routePending || !this._visible) return
    this._routePending = true
    const epoch = ++this._epoch
    const previous = getApp().globalData.selectedMachine
    if (model) getApp().globalData.selectedMachine = model
    this.setData({ configTransition: true })
    const navigate=()=>{
      if(epoch!==this._epoch||!this._visible)return;
      wx.navigateTo({ url, fail: () => {
        if (epoch !== this._epoch || !this._visible) return
        if (model) getApp().globalData.selectedMachine = previous
        this._routePending = false
        this.setData({ configTransition: false })
        wx.showToast({ title: '暂时无法打开，请重试', icon: 'none' })
      } })
    };
    if(model&&!this.data.reducedMotion)this._configRouteTimer=setTimeout(navigate,220);else navigate()
  },
  changeQuantity(e) {
    const key = String(e.currentTarget.dataset.key), delta = Number(e.currentTarget.dataset.delta)
    if (delta !== 1 && delta !== -1) return
    const cart = this.readCart(), item = cart.find(row => String(row.key) === key)
    if (!item) return
    item.quantity = Math.max(1, (Number(item.quantity) || 1) + delta)
    wx.setStorageSync('ene-cart', cart); this.setData({ cart: this.decorateCart(cart) }); tap()
  },
  deleteCartItem(e) {
    const key = String(e.currentTarget.dataset.key)
    wx.showModal({ title: '移除这份配置？', content: '移除后可重新选配并加入心愿单。', confirmText: '移除', success: res => {
      if (!res.confirm || !this._visible) return
      const cart = this.readCart().filter(row => String(row.key) !== key)
      wx.setStorageSync('ene-cart', cart); this.setData({ cart: this.decorateCart(cart) })
    } })
  },
  goShopping() { this.setTab(0) },
  showWishlist() { this.setTab(2) },
  resumeOrExplore() { if (this.data.draft) this.resumeDraft(); else this.setTab(0) },
  checkout() { tap(); wx.showModal({ title: '敬请期待', content: '在线询价功能筹备中。您的选配方案已保存在本机心愿单，可用于线下沟通。', showCancel: false }) },
  filterParts(e) {
    const value = e.currentTarget.dataset.value
    if (!this.data.partFilters.includes(value)) return
    tap(); this.setData({ partFilter: value, visibleParts: value === '全部' ? parts : parts.filter(p => p.category === value) })
  },
  openPart(e) { const part = parts.find(p => p.id === e.currentTarget.dataset.id); if (part) { tap(); this.setData({ partDetail: part }) } },
  closePart() { this.setData({ partDetail: null }) },
  consultPart() { wx.showModal({ title: '配件适配说明', content: '请准备设备型号、出厂编号与部件照片，与 ENE 线下服务人员确认适配。在线咨询入口尚在筹备中。', showCancel: false }) },
  applicationInfo(e) {
    const item = applications.find(a => a.id === e.currentTarget.dataset.id)
    if (!item) return
    wx.showModal({ title: item.name, content: '进入选配后，可选择应用领域、材料及螺杆规格。最终工艺与设备适配需结合实际制品确认。', confirmText: '去选机', success: res => { if (res.confirm && this._visible) this.scrollToModels() } })
  },
  openLogin() { tap(); this.setData({ loginOpen: true }) },
  closeLogin() { this.setData({ loginOpen: false, code: '' }) },
  inputPhone(e) { this.setData({ phone: e.detail.value }) },
  inputCode(e) { this.setData({ code: e.detail.value }) },
  login() {
    if (!/^1\d{10}$/.test(this.data.phone)) return wx.showToast({ title: '请输入正确手机号', icon: 'none' })
    if (!/^\d{4,6}$/.test(this.data.code)) return wx.showToast({ title: '请输入 4–6 位体验码', icon: 'none' })
    const user = { phone: this.data.phone, name: 'ENE 用户', local: true }
    wx.setStorageSync('ene-user', user); this.setData({ user, loginOpen: false, code: '' }); tap()
  },
  logout() { wx.removeStorageSync('ene-user'); this.setData({ user: null, phone: '', code: '' }) },
  mineAction(e) {
    const title = e.currentTarget.dataset.action === 'orders' ? '我的订单' : '服务与支持'
    wx.showModal({ title, content: '敬请期待，相关服务正在筹备中。', showCancel: false })
  },
  aboutBrand() { wx.showModal({ title: 'ENE 智选', content: '免烘干，注塑才简单。\n探索单缸与双缸系列，按机型、应用及材料需求，建立自己的设备配置方案。', showCancel: false }) },
  stop() {}
})
