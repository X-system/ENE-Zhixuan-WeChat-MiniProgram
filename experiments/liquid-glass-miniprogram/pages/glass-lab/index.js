const {createRenderer} = require('../../lib/renderer')
const {buildScene, SCENE_HEIGHT} = require('../../lib/scene')
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

Page({
  data: {
    ready: false, error: '', mode: 'photo', plain: false, selected: 0,
    headerTop: 48, headerHeight: 32, headerRight: 110, controlTop: 98,
    stageTop: 180, stageHeight: 600, navY: 470, captionBottom: 8,
    modes: [{id: 'photo', label: '工厂实景'}, {id: 'grid', label: '文字网格'}, {id: 'ice', label: '冰蓝色面'}],
    tabs: [{id: 'home', label: '首页', icon: 'home'}, {id: 'catalog', label: '选品', icon: 'machines'},
      {id: 'cart', label: '购物车', icon: 'cart'}, {id: 'account', label: '我的', icon: 'profile'}]
  },
  onLoad() {
    this._generation = 0
    this._scrollY = 0
    this._active = 0
    this._press = 0
    this._hidden = false
    this._destroyed = false
    this.updateLayout()
  },
  updateLayout(done) {
    let info = {}
    let capsule = null
    try { info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync() } catch (_) {}
    try { capsule = wx.getMenuButtonBoundingClientRect() } catch (_) {}
    const width = Math.max(280, info.windowWidth || 375)
    const height = Math.max(400, info.windowHeight || 812)
    const headerTop = capsule && capsule.top > 0 ? capsule.top : (info.statusBarHeight || 24) + 6
    const headerHeight = capsule && capsule.height > 0 ? capsule.height : 32
    const headerRight = capsule && capsule.left > width / 2 ? width - capsule.left + 10 : 108
    const safe = info.safeArea
    const safeBottom = safe ? clamp((info.screenHeight || height) - safe.bottom, 0, 44) : 20
    const controlTop = headerTop + headerHeight + 20
    const stageTop = controlTop + 78
    const stageHeight = Math.max(200, height - stageTop)
    this._width = width
    this._height = stageHeight
    this._dpr = clamp(info.pixelRatio || 1, 1, 1.5)
    this._navY = stageHeight - safeBottom - 88
    this._scrollY = clamp(this._scrollY || 0, 0, Math.max(0, SCENE_HEIGHT - stageHeight))
    this.setData({headerTop, headerHeight, headerRight, controlTop, stageTop, stageHeight,
      navY: this._navY, captionBottom: safeBottom + 2}, done)
  },
  onReady() { this.startRenderer() },
  startRenderer() {
    const generation = ++this._generation
    this.stopFrame()
    clearTimeout(this._imageTimeout)
    if (this._image) { this._image.onload = null; this._image.onerror = null }
    this._motion = null
    if (this._renderer) { this._renderer.dispose(); this._renderer = null }
    this.setData({ready: false, error: ''})
    this.createSelectorQuery().select('#glassCanvas').fields({node: true, size: true})
      .select('#sceneCanvas').fields({node: true, size: true}).exec(results => {
        if (this._destroyed || generation !== this._generation) return
        try {
          const canvas = results && results[0] && results[0].node
          const scene = results && results[1] && results[1].node
          if (!canvas || !scene) throw new Error('此微信环境未提供 Canvas 节点，请更新微信后重试')
          this._canvas = canvas
          this._scene = scene
          this._renderer = createRenderer(canvas, {width: this._width, height: this._height, dpr: this._dpr})
          this._image = scene.createImage()
          this._image.onload = () => {
            if (this._destroyed || generation !== this._generation) return
            clearTimeout(this._imageTimeout)
            this.uploadScene()
          }
          this._image.onerror = () => {
            if (this._destroyed || generation !== this._generation) return
            clearTimeout(this._imageTimeout)
            this.fail('内置实景图未能读取，请重新打开小样')
          }
          this._imageTimeout = setTimeout(() => {
            if (!this._destroyed && generation === this._generation) this.fail('背景读取超时，请重试')
          }, 10000)
          this._image.src = '/assets/factory.jpg'
        } catch (error) { this.fail(error.message) }
      })
  },
  uploadScene() {
    try {
      if (!this._renderer || this._destroyed) return
      if (this._renderer.setBackdrop(buildScene(this._scene, this._width, this._image, this.data.mode)) === false) {
        throw new Error('背景纹理上传失败，请重试')
      }
      this.setData({ready: true, error: ''})
      this.requestFrame()
    } catch (error) { this.fail(error.message) }
  },
  requestFrame() {
    if (this._frame != null || this._hidden || this._destroyed || !this._renderer) return
    const callback = () => {
      this._frame = null
      if (this._destroyed || this._hidden || !this._renderer) return
      const now = Date.now()
      if (this._motion) {
        const t = clamp((now - this._motion.start) / 440, 0, 1)
        const q = t - 1
        const ease = 1 + 1.65 * q * q * q + .65 * q * q
        this._active = this._motion.from + (this._motion.to - this._motion.from) * ease
        // One bounded spring arrival; GPU rendering stops after 440ms.
        this._press = Math.sin(t * Math.PI) * .85
        if (t === 1) { this._active = this._motion.to; this._press = 0; this._motion = null }
      }
      try {
        if (this._renderer.render({scrollY: this._scrollY, active: this._active, press: this._press,
          navY: this._navY, refraction: 1, blur: 1, tint: .14, plain: this.data.plain}) === false) {
          throw new Error('图形上下文不可用，请点重新尝试')
        }
      } catch (error) { this.fail(error.message); return }
      if (this._motion) this.requestFrame()
    }
    this._frameIsTimeout = !this._canvas || typeof this._canvas.requestAnimationFrame !== 'function'
    this._frame = this._frameIsTimeout ? setTimeout(callback, 16) : this._canvas.requestAnimationFrame(callback)
  },
  stopFrame() {
    if (this._frame == null) return
    if (this._frameIsTimeout) clearTimeout(this._frame)
    else if (this._canvas && this._canvas.cancelAnimationFrame) this._canvas.cancelAnimationFrame(this._frame)
    this._frame = null
  },
  onSceneStart(event) {
    if (!this.data.ready) return
    const touch = event.touches && event.touches[0]
    if (touch) this._drag = {y: touch.clientY, scroll: this._scrollY}
  },
  onSceneMove(event) {
    const touch = event.touches && event.touches[0]
    if (!this._drag || !touch) return
    this._scrollY = clamp(this._drag.scroll + this._drag.y - touch.clientY, 0, Math.max(0, SCENE_HEIGHT - this._height))
    this.requestFrame()
  },
  onSceneEnd() { this._drag = null },
  ignoreMove() {},
  selectTab(event) {
    const selected = Number(event.currentTarget.dataset.index)
    if (!this.data.ready || !Number.isInteger(selected) || selected < 0 || selected > 3) return
    this._motion = {from: this._active, to: selected, start: Date.now()}
    this.setData({selected})
    this.requestFrame()
  },
  onNavPress() { if (!this._motion) { this._press = .25; this.requestFrame() } },
  onNavRelease() { if (!this._motion) { this._press = 0; this.requestFrame() } },
  changeMode(event) {
    const mode = event.currentTarget.dataset.mode
    if (!this.data.ready || !['photo', 'grid', 'ice'].includes(mode) || mode === this.data.mode) return
    this._scrollY = 0
    this._drag = null
    this.setData({mode}, () => this.uploadScene())
  },
  togglePlain() { if (this.data.ready) this.setData({plain: !this.data.plain}, () => this.requestFrame()) },
  onCanvasError() { this.fail('WebGL 画布异常，请重试；本实验不以渐变效果冒充降级成功') },
  fail(message) {
    if (this._destroyed) return
    this._generation++
    this.stopFrame()
    this._motion = null
    this._drag = null
    clearTimeout(this._imageTimeout)
    if (this._renderer) { this._renderer.dispose(); this._renderer = null }
    this.setData({ready: false, error: String(message || '未知渲染错误').slice(0, 180)})
  },
  retry() { this.startRenderer() },
  onHide() { this._hidden = true; this._motion = null; this._press = 0; this._active = this.data.selected; this._drag = null; this.stopFrame() },
  onShow() { this._hidden = false; if (this.data.ready) this.requestFrame() },
  onResize() { this.updateLayout(() => this.startRenderer()) },
  onUnload() {
    this._destroyed = true
    this._generation++
    this.stopFrame()
    clearTimeout(this._imageTimeout)
    if (this._image) { this._image.onload = null; this._image.onerror = null }
    if (this._renderer) this._renderer.dispose()
    this._renderer = null
    this._canvas = null
    this._scene = null
    this._image = null
  }
})
