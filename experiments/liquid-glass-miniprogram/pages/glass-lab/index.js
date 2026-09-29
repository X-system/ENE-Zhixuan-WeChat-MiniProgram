const {navLayout, recoverySquash} = require('../../lib/nav-layout')
const {createRenderer} = require('../../lib/renderer')
const {buildScene, SCENE_HEIGHT} = require('../../lib/scene')
const {buildNavContent} = require('../../lib/nav-content')
const {createSpring, stepSpring} = require('../../lib/lens-spring')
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
    this._lift = 0
    this._rebound = null
    this._squash = 0
    this._lensDY = 0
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
    this._dpr = clamp(info.pixelRatio || 1, 1, 4)
    this._navY = stageHeight - safeBottom - 76
    this._lensX = navLayout(width).center(this.data.selected)
    this._tailSpring = createSpring(this._lensX)
    this._springTime = 0
    this._tailLag = 0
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
    this._navGesture = null
    this._lift = 0
    this._rebound = null
    this._squash = 0
    this._lensDY = 0
    this.clearNavImages()
    if (this._renderer) { this._renderer.dispose(); this._renderer = null }
    this.setData({ready: false, error: ''})
    this.createSelectorQuery().select('#glassCanvas').fields({node: true, size: true})
      .select('#sceneCanvas').fields({node: true, size: true})
      .select('#navCanvas').fields({node: true, size: true}).exec(results => {
        if (this._destroyed || generation !== this._generation) return
        try {
          const canvas = results && results[0] && results[0].node
          const scene = results && results[1] && results[1].node
          const navCanvas = results && results[2] && results[2].node
          if (!canvas || !scene || !navCanvas) throw new Error('此微信环境未提供 Canvas 节点，请更新微信后重试')
          this._canvas = canvas
          this._scene = scene
          this._navCanvas = navCanvas
          this._renderer = createRenderer(canvas, {width: this._width, height: this._height, dpr: this._dpr})
          this._image = scene.createImage()
          this._image.onload = () => {
            if (this._destroyed || generation !== this._generation) return
            clearTimeout(this._imageTimeout)
            this.loadNavImages(generation)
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
  clearNavImages() {
    Object.values(this._navImages || {}).forEach(image => { image.onload = null; image.onerror = null })
    this._navImages = {}
  },
  loadNavImages(generation) {
    let remaining = this.data.tabs.length * 2
    this._imageTimeout = setTimeout(() => {
      if (!this._destroyed && generation === this._generation) this.fail('导航图标加载超时，请重试')
    }, 10000)
    this.data.tabs.forEach(tab => ['idle', 'active'].forEach(state => {
      const name = tab.icon + '-' + state
      const image = this._navCanvas.createImage()
      this._navImages[name] = image
      image.onload = () => {
        if (this._destroyed || generation !== this._generation) return
        if (--remaining === 0) {
          clearTimeout(this._imageTimeout)
          try { this.updateNavContent(); this.uploadScene() } catch (error) { this.fail(error.message) }
        }
      }
      image.onerror = () => {
        if (!this._destroyed && generation === this._generation) this.fail('导航图标读取失败，请重试')
      }
      image.src = '/assets/' + name + '.png'
    }))
  },
  updateNavContent() {
    if (!this._navCanvas || !this._renderer) return
    this._renderer.setNavContent(buildNavContent(this._navCanvas, this._width - 32, this.data.tabs, this.data.selected, this._navImages, this._dpr))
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
      let animate = false
      if (this._motion) {
        const motion = this._motion
        const elapsed = now - motion.start
        const t = clamp(elapsed / motion.travel, 0, 1)
        // Immediate velocity: no ease-in dead period after touchstart.
        const ease = 1 - Math.pow(1 - t, 3)
        this._active = motion.from + (motion.to - motion.from) * ease
        this._lensX = motion.x + (motion.targetX - motion.x) * ease
        this._lensDY = 0
        const rise = 1 - Math.pow(1 - clamp(elapsed / 110, 0, 1), 3)
        this._lift = motion.lift + (1 - motion.lift) * rise
        // Arrival -> brief visible glass -> smooth recovery; never shrink in transit.
        const recovering = motion.releaseAt != null
        const fallT = recovering ? clamp((now - motion.releaseAt) / 180, 0, 1) : 0
        this._lift *= 1 - fallT * fallT * (3 - 2 * fallT)
        this._stretch = 0
        animate = t < 1 || rise < 1 || recovering
        if (fallT === 1) {
          this._active = motion.to; this._lensX = motion.targetX
          this._lift = 0; this._motion = null; animate = false
          this._rebound = {start: motion.releaseAt + 180}
        }
      } else if (this._navGesture) {
        const t = clamp((now - this._navGesture.start) / 110, 0, 1)
        this._lift = this._navGesture.lift + (1 - this._navGesture.lift) * (1 - Math.pow(1 - t, 3))
        this._stretch = 0
        animate = t < 1
      }

      if (this._rebound) {
        const elapsed = now - this._rebound.start
        this._squash = recoverySquash(elapsed)
        if (elapsed >= 260) { this._rebound = null; this._squash = 0 }
        else animate = true
      }

      const fluid = (this._navGesture && this._navGesture.moved) || (this._motion && this._motion.fluid)
      if (fluid && this._lift > .001) {
        if (!this._tailSpring) this._tailSpring = createSpring(this._lensX)
        const elapsed = this._springTime ? (now - this._springTime) / 1000 : 1 / 60
        const tail = stepSpring(this._tailSpring, this._lensX, elapsed, navLayout(this._width).item * .85)
        this._tailLag = tail.lag
        animate = animate || tail.moving
      } else {
        this._tailSpring = createSpring(this._lensX)
        this._tailLag = 0
      }
      this._springTime = now
      try {
        if (this._renderer.render({scrollY: this._scrollY, active: (this._lensX - navLayout(this._width).left) / navLayout(this._width).item - .5, press: this._press,
          navY: this._navY, lensX: this._lensX, lensDY: 0, tailLag: this._tailLag, lift: this._lift, squash: this._squash, stretch: this._stretch, refraction: 1, blur: 1, tint: .14, plain: this.data.plain}) === false) {
          throw new Error('图形上下文不可用，请点重新尝试')
        }
      } catch (error) { this.fail(error.message); return }
      if (animate) this.requestFrame()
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
  beginMotion(selected, fluid = false, held = false) {
    const now = Date.now()
    const targetX = navLayout(this._width).center(selected)
    const travel = fluid ? 140 : 170
    this._rebound = null
    this._squash = 0
    this._motion = {from: this._active, to: selected, x: this._lensX,
      targetX, fluid, lift: this._lift || 0, start: now, travel,
      releaseAt: held ? null : now + travel + 15}
    this.requestFrame()
  },
  settleTab(selected, fluid = false) {
    const now = Date.now()
    if (!fluid && this._motion && this._motion.to === selected) {
      // Finish the travel already started on touch-down; do not restart it on lift.
      this._motion.releaseAt = Math.max(now, this._motion.start + this._motion.travel + 15)
    } else this.beginMotion(selected, fluid)
    this.setData({selected})
    this.requestFrame()
  },
  selectTab(event) {
    // touchend handles normal taps; this remains available to accessibility activation.
    if (Date.now() - (this._lastNavTouch || 0) < 450) return
    const selected = Number(event.currentTarget.dataset.index)
    if (!this.data.ready || !Number.isInteger(selected) || selected < 0 || selected > 3) return
    this.settleTab(selected)
  },
  onNavStart(event) {
    if (!this.data.ready) return
    const touch = event.touches && event.touches[0]
    if (!touch) return
    const index = clamp(Math.floor((touch.clientX - navLayout(this._width).left) / navLayout(this._width).item), 0, 3)
    this._motion = null
    this._tailSpring = createSpring(this._lensX)
    this._springTime = Date.now()
    this._tailLag = 0
    this._navGesture = {start: Date.now(), lift: this._lift || 0, x: touch.clientX, y: touch.clientY,
      previousX: touch.clientX, index, original: this.data.selected, moved: false,
      offset: index === this.data.selected ? this._lensX - touch.clientX : 0}
    this.beginMotion(index, false, true)
  },
  onNavMove(event) {
    const touch = event.touches && event.touches[0], g = this._navGesture
    if (!g || !touch) return
    if (Math.abs(touch.clientX - g.x) > 3) g.moved = true
    if (g.moved) {
      this._motion = null
      g.dx = touch.clientX - g.previousX
      g.previousX = touch.clientX
      const layout = navLayout(this._width)
      this._lensX = clamp(touch.clientX + g.offset, layout.center(0), layout.center(3))
      this._lensDY = 0
    }
    this.requestFrame()
  },
  onNavEnd() {
    const g = this._navGesture
    if (!g) return
    const selected = g.moved ? clamp(Math.round((this._lensX - navLayout(this._width).left) / navLayout(this._width).item - .5), 0, 3) : g.index
    this._navGesture = null
    this._lastNavTouch = Date.now()
    this.settleTab(selected, g.moved)
  },
  onNavCancel() {
    const g = this._navGesture
    this._navGesture = null
    this._lastNavTouch = Date.now()
    if (g) { this._motion = null; this.settleTab(g.original, g.moved) }
  },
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
    this._rebound = null; this._squash = 0
    this.stopFrame()
    this._motion = null
    this._drag = null
    this._navGesture = null
    this.clearNavImages()
    clearTimeout(this._imageTimeout)
    if (this._renderer) { this._renderer.dispose(); this._renderer = null }
    this.setData({ready: false, error: String(message || '未知渲染错误').slice(0, 180)})
  },
  retry() { this.startRenderer() },
  onHide() { this._rebound = null; this._squash = 0; this._tailSpring = null; this._tailLag = 0; this._springTime = 0; this._navGesture = null; this._lift = 0; this._lensDY = 0; this._lensX = navLayout(this._width).center(this.data.selected); this._hidden = true; this._motion = null; this._press = 0; this._active = this.data.selected; this._drag = null; this.stopFrame() },
  onShow() { this._hidden = false; if (this.data.ready) this.requestFrame() },
  onResize() { this.updateLayout(() => this.startRenderer()) },
  onUnload() {
    this._rebound = null; this._squash = 0
    this._destroyed = true
    this._navGesture = null
    this.clearNavImages()
    this._navCanvas = null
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
