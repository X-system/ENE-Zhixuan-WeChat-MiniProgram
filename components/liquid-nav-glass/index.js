const { createRenderer } = require('../../utils/liquid-renderer')

const clamp = (value, min, max) => Math.max(min, Math.min(max, Number(value) || 0))

Component({
  properties: {
    activeIndex: {
      type: Number,
      value: 0,
      observer(value) {
        this._target = clamp(value, 0, Math.max(0, (this.data.count || 4) - 1))
        this._kick(0.16)
      }
    },
    pressedIndex: {
      type: Number,
      value: -1,
      observer(value) {
        const pressedIndex = Number(value)
        const pressed = pressedIndex >= 0
        this._target = pressed
          ? clamp(pressedIndex, 0, Math.max(0, (this.data.count || 4) - 1))
          : clamp(this.data.activeIndex, 0, Math.max(0, (this.data.count || 4) - 1))
        this._pressTarget = pressed ? 1 : 0
        if (pressed) this._pressVelocity = Math.max(this._pressVelocity || 0, 0.24)
        else this._pressVelocity = Math.min(this._pressVelocity || 0, -0.12)
        this._kick(0.08)
      }
    },
    count: {
      type: Number,
      value: 4,
      observer(value) {
        this._target = clamp(this.data.activeIndex, 0, Math.max(0, Number(value) - 1))
        this._kick(0)
      }
    },
    tier: String
  },

  data: { ready: false },

  lifetimes: {
    attached() {
      this._position = Number(this.data.activeIndex) || 0
      this._target = this._position
      this._velocity = 0
      this._press = 0
      this._pressTarget = Number(this.data.pressedIndex) >= 0 ? 1 : 0
      this._pressVelocity = 0
      this._frame = null
      this._frameCount = 0
      this._visible = true
    },
    ready() { this._init() },
    detached() { this._dispose() }
  },

  pageLifetimes: {
    show() {
      this._visible = true
      this._kick(0)
    },
    hide() {
      this._visible = false
      this._cancelFrame()
    },
    resize() {
      this._disposeRenderer()
      this.setData({ ready: false })
      setTimeout(() => this._init(), 0)
    }
  },

  methods: {
    _init() {
      const query = this.createSelectorQuery()
      query.select('#liquidNavCanvas').fields({ node: true, size: true })
      query.select('#liquidNavScene').fields({ node: true, size: true })
      query.exec(results => {
        const output = results && results[0]
        const scene = results && results[1]
        if (!output || !scene || !output.node || !scene.node || !output.width || !output.height) return
        this._disposeRenderer()
        this._canvas = output.node
        this._sceneCanvas = scene.node
        const system = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
        const dpr = clamp(system.pixelRatio || 2, 1, 3)
        const width = Math.max(1, output.width)
        const height = Math.max(1, output.height)
        try {
          const source = this._paintBackdrop(scene.node, width, height, dpr)
          this._renderer = createRenderer(output.node, { width, height, dpr })
          this._renderer.setBackdrop(source)
          this._width = width
          this._height = height
          this._dpr = dpr
          this._draw()
          this.setData({ ready: true })
        } catch (error) {
          this._disposeRenderer()
          this.setData({ ready: false })
        }
      })
    },

    _paintBackdrop(canvas, width, height, dpr) {
      const pixelWidth = Math.max(1, Math.round(width * dpr))
      const pixelHeight = Math.max(1, Math.round(height * dpr))
      canvas.width = pixelWidth
      canvas.height = pixelHeight
      const ctx = canvas.getContext('2d')
      const background = ctx.createLinearGradient(0, 0, pixelWidth, pixelHeight)
      background.addColorStop(0, '#dff1fb')
      background.addColorStop(.42, '#9ccce5')
      background.addColorStop(.72, '#d9eef8')
      background.addColorStop(1, '#78b3d4')
      ctx.fillStyle = background
      ctx.fillRect(0, 0, pixelWidth, pixelHeight)

      const glow = ctx.createRadialGradient(pixelWidth * .24, -pixelHeight * .12, 0, pixelWidth * .24, 0, pixelWidth * .58)
      glow.addColorStop(0, 'rgba(255,255,255,.96)')
      glow.addColorStop(.46, 'rgba(255,255,255,.32)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, pixelWidth, pixelHeight)

      const slots = Math.max(2, Number(this.data.count) || 4)
      const slot = pixelWidth / slots
      for (let index = 0; index < slots; index += 1) {
        const x = slot * (index + .5)
        const band = ctx.createLinearGradient(x - slot * .36, 0, x + slot * .36, pixelHeight)
        band.addColorStop(0, 'rgba(22,82,118,.07)')
        band.addColorStop(.48, 'rgba(255,255,255,.26)')
        band.addColorStop(1, 'rgba(19,70,105,.10)')
        ctx.fillStyle = band
        ctx.fillRect(x - slot * .38, pixelHeight * .16, slot * .76, pixelHeight * .68)
        ctx.strokeStyle = 'rgba(255,255,255,.38)'
        ctx.lineWidth = Math.max(1, dpr)
        ctx.beginPath()
        ctx.moveTo(x - slot * .24, pixelHeight * .24)
        ctx.lineTo(x + slot * .22, pixelHeight * .76)
        ctx.stroke()
      }

      ctx.strokeStyle = 'rgba(255,255,255,.48)'
      ctx.lineWidth = Math.max(1, dpr * 1.2)
      ctx.beginPath()
      ctx.moveTo(pixelWidth * .05, pixelHeight * .34)
      ctx.bezierCurveTo(pixelWidth * .28, pixelHeight * .13, pixelWidth * .63, pixelHeight * .55, pixelWidth * .95, pixelHeight * .27)
      ctx.stroke()

      const image = ctx.getImageData(0, 0, pixelWidth, pixelHeight)
      return {
        data: new Uint8Array(image.data),
        width: pixelWidth,
        height: pixelHeight,
        logicalWidth: width,
        logicalHeight: height
      }
    },

    _kick(impulse) {
      if (Number.isFinite(impulse) && impulse) {
        const direction = Math.sign((this._target || 0) - (this._position || 0)) || 1
        this._velocity = (this._velocity || 0) + direction * impulse
      }
      if (!this._renderer || !this._canvas || !this._visible || this._frame) return
      this._frameCount = 0
      const animate = () => {
        this._frame = null
        if (!this._renderer || !this._visible) return

        const displacement = this._target - this._position
        this._velocity = (this._velocity + displacement * .19) * .73
        this._position += this._velocity

        const pressDisplacement = this._pressTarget - this._press
        this._pressVelocity = (this._pressVelocity + pressDisplacement * .27) * .66
        this._press += this._pressVelocity
        this._press = clamp(this._press, -.16, 1.18)

        this._draw()
        this._frameCount += 1
        const moving = Math.abs(displacement) > .0015 || Math.abs(this._velocity) > .0015 ||
          Math.abs(pressDisplacement) > .002 || Math.abs(this._pressVelocity) > .002
        if (moving && this._frameCount < 76) this._frame = this._canvas.requestAnimationFrame(animate)
        else {
          this._position = this._target
          this._velocity = 0
          this._press = this._pressTarget
          this._pressVelocity = 0
          this._draw()
        }
      }
      this._frame = this._canvas.requestAnimationFrame(animate)
    },

    _draw() {
      if (!this._renderer) return
      const speed = clamp(Math.abs(this._velocity || 0) * 4.6, 0, 1)
      const press = clamp(this._press || 0, 0, 1)
      this._renderer.render({
        count: Math.max(2, Number(this.data.count) || 4),
        active: this._position,
        press,
        motion: speed,
        padding: 5,
        radius: 68,
        refraction: 1.18 + speed * .42 + press * .34,
        blur: 1.02 + speed * .32,
        tint: .12 + press * .035
      })
    },

    _cancelFrame() {
      if (this._frame && this._canvas && this._canvas.cancelAnimationFrame) this._canvas.cancelAnimationFrame(this._frame)
      this._frame = null
    },

    _disposeRenderer() {
      this._cancelFrame()
      if (this._renderer) this._renderer.dispose()
      this._renderer = null
    },

    _dispose() {
      this._visible = false
      this._disposeRenderer()
      this._canvas = null
      this._sceneCanvas = null
    }
  }
})
