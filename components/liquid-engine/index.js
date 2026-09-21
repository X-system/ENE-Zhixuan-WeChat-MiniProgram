const { createRenderer } = require('../../utils/liquid-renderer')
const { background, visible, mirror } = require('../../utils/liquid-scene')
const { attach, detach } = require('../../utils/liquid-page')
Component({
  properties: { scope: Number },
  lifetimes: {
    ready() {
      this._alive = true; this._hidden = false; this._images = {}; this._loading = {}; this._revision = 0
      // WeChat SelectorQuery accepts IDs/classes, not HTML tag selectors.
      const query = this.createSelectorQuery()
      query.select('#background').fields({ node: true, size: true })
      query.select('#processor').fields({ node: true, size: true })
      query.select('#paint').fields({ node: true, size: true })
      query.exec(nodes => {
        if (!this._alive) return
        if (!nodes || nodes.length !== 3 || nodes.some(item => !item || !item.node)) {
          attach(this.properties.scope, this); this.fail(Error('Canvas nodes missing'), 'G01'); return
        }
        this._background = nodes[0].node; this._gpu = nodes[1].node; this._paint = nodes[2].node
        attach(this.properties.scope, this)
        try { this._renderer = createRenderer(this._gpu, { width: 1, height: 1, dpr: 1 }); this.requestPaint(600) }
        catch (error) { this.fail(error, 'G02') }
      })
    },
    detached() { this._alive = false; this.pause(); detach(this.properties.scope, this); if (this._renderer) this._renderer.dispose(); this._images = {}; this._renderer = null }
  },
  methods: {
    fail(error, code = 'G03') {
      console.error('ENE NAV optical renderer [' + code + ']:', error)
      this.pause()
      if (this.page && !this._reported) {
        this._reported = true
        const stage = { G01: '画布节点未就绪', G02: '玻璃渲染器初始化未完成', G03: '玻璃材质绘制中断' }[code] || '玻璃材质绘制中断'
        this.page.setData({ liquidNotice: { title: '玻璃材质加载失败', content: stage + '（' + code + '）。请保留此提示以便定位问题。' } })
      }
    },
    pause() { this._hidden = true; this._epoch = (this._epoch || 0) + 1; if (this._frame && this._gpu) this._gpu.cancelAnimationFrame(this._frame); this._frame = null },
    resume() { this._hidden = false; this.requestPaint(600) },
    requestPaint(duration) {
      if (!this._alive || this._hidden || !this.page || !this._renderer) return
      this._until = Math.max(this._until || 0, Date.now() + (duration || 0))
      if (this._frame || this._busy) { this._again = true; return }
      this._frame = this._gpu.requestAnimationFrame(() => { this._frame = null; this.capture() })
    },
    capture() {
      if (!this._alive || this._hidden) return
      const epoch = this._epoch || 0
      this._busy = true; this._again = false
      const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
      const width = info.windowWidth, height = info.windowHeight, dpr = Math.min(3, Math.max(1, Number(info.pixelRatio) || 3))
      const sizeKey = [width, height, dpr].join('/')
      if (sizeKey !== this._sizeKey) {
        this._sizeKey = sizeKey; this._revision++
        this._background.width = Math.round(width * dpr); this._background.height = Math.round(height * dpr)
        const bg = this._background.getContext('2d'); bg.scale(dpr, dpr); background(bg, width, height)
      }
      const components = this.page.selectAllComponents('.liquid-material')
      const query = wx.createSelectorQuery().in(this.page)
      const sourceSelector = Number.isInteger(this.page.data.activeTab) ? '.pane-' + this.page.data.activeTab + ' .optical-source' : '.optical-source'
      query.selectAll(sourceSelector).fields({ rect: true, size: true, dataset: true, computedStyle: ['font-size', 'line-height', 'font-weight', 'text-align', 'color', 'opacity'] })
      query.exec(results => {
        if (!this._alive || this._hidden || epoch !== (this._epoch || 0)) {
          this._busy = false
          if (this._alive && !this._hidden) this.requestPaint(0)
          return
        }
        const sources = ((results && results[0]) || []).filter(r => visible(r, width, height) && r.opacity !== '0')
        for (const r of sources) {
          const src = r.dataset && r.dataset.opticalSrc
          if (!src || this._images[src] || this._loading[src]) continue
          this._loading[src] = true
          const image = this._paint.createImage()
          image.onload = () => { if (!this._alive) return; this._images[src] = image; this._revision++; this.requestPaint(0) }
          image.onerror = () => { delete this._loading[src] }
          image.src = src
        }
        let remaining = components.length
        const finish = () => {
          if (--remaining > 0) return
          this._busy = false
          if (this._again || Date.now() < this._until) this.requestPaint(0)
        }
        if (!remaining) { this._busy = false; return }
        for (const component of components) {
          component.measure(rect => {
            try {
              if (this._alive && !this._hidden && epoch === (this._epoch || 0) && visible(rect, width, height)) {
                this.renderSurface(component, rect, sources, width, height, dpr)
              }
            } catch (error) { this.fail(error) }
            finish()
          })
        }
      })
    },
    renderSurface(component, rect, sources, width, height, dpr) {
      const state = component.state(Date.now())
      const floating = state.count > 1 || state.kind === 'floating' || state.kind === 'sheet'
      const stamp = JSON.stringify([Math.round(rect.left), Math.round(rect.top), Math.round(rect.width), Math.round(rect.height), this._revision, this._sizeKey, state, floating ? sources.map(s => [s.left, s.top, s.dataset]) : null])
      if (component._stamp === stamp) return
      const pad = 20, w = rect.width + pad * 2, h = rect.height + pad * 2
      this._paint.width = Math.round(w * dpr); this._paint.height = Math.round(h * dpr)
      const ctx = this._paint.getContext('2d')
      ctx.fillStyle = '#d9edf9'; ctx.fillRect(0, 0, this._paint.width, this._paint.height)
      ctx.scale(dpr, dpr); ctx.translate(pad - rect.left, pad - rect.top)
      background(ctx, width, height)
      if (floating) mirror(ctx, sources, this._images, state.count > 1 || state.kind === 'sheet' ? null : rect, (this.page.data.layout || {}).contentTop || 0)
      if (state.kind === 'primary' || state.kind === 'selected') {
        ctx.fillStyle = state.kind === 'primary' ? 'rgba(42,150,225,.26)' : 'rgba(52,156,226,.16)'
        ctx.fillRect(rect.left - pad, rect.top - pad, w, h)
      }
      const raw = ctx.getImageData(0, 0, this._paint.width, this._paint.height)
      if (this._renderSize !== [w, h, dpr].join('/')) { this._renderer.resize(w, h, dpr); this._renderSize = [w, h, dpr].join('/') }
      this._renderer.setBackdrop({ width: raw.width, height: raw.height, logicalWidth: w, logicalHeight: h, data: new Uint8Array(raw.data.buffer, raw.data.byteOffset, raw.data.byteLength) })
      const radius = Math.min(state.radius, rect.width / 2, rect.height / 2)
      if (!this._renderer.render({ padding: pad, radius, active: state.active, press: state.press, count: state.count, refraction: 1.15, blur: state.kind === 'sheet' ? 2.1 : 1, tint: .14 })) throw Error('GL draw failed')
      component.paint(this._renderer.readSurface(pad, radius)); component._stamp = stamp
    }
  }
})
