const { refresh } = require('../../utils/liquid-page')
Component({
  properties: { scope: Number, enabled: { type: Boolean, value: true }, kind: { type: String, value: 'card' }, radius: { type: Number, value: 24 }, count: Number, activeIndex: Number, pressedIndex: { type: Number, value: -1 } },
  observers: { 'activeIndex,pressedIndex,kind,enabled'() { this._stamp = ''; refresh(this.properties.scope, 340) } },
  lifetimes: { ready() { this._alive = true; this._position = this.properties.activeIndex || 0; this._press = 0; refresh(this.properties.scope, 600) }, detached() { this._alive = false; this._node = null; this._ctx = null } },
  methods: {
    measure(done) {
      if (!this._alive || !this.properties.enabled) { done(null); return }
      this.createSelectorQuery().select('#surface').fields({ node: true, size: true, rect: true }).exec(result => {
        const r = result && result[0]
        if (!this._alive || !r || !r.node) { done(null); return }
        this._node = r.node; this._ctx = this._node.getContext('2d'); done(r)
      })
    },
    state(now) {
      const target = Math.max(0, Math.min((this.properties.count || 1) - 1, this.properties.activeIndex || 0))
      const dt = Math.min(40, Math.max(1, now - (this._lastTime || now - 16)))
      this._lastTime = now
      this._position += (target - this._position) * (1 - Math.exp(-dt / 65))
      const pressed = this.properties.pressedIndex === target && this.properties.pressedIndex >= 0 ? 1 : 0
      this._press += (pressed - this._press) * (1 - Math.exp(-dt / 45))
      if (Math.abs(target - this._position) < .0005) this._position = target
      if (Math.abs(pressed - this._press) < .001) this._press = pressed
      return { active: this._position, press: this._press, count: this.properties.count, radius: this.properties.radius, kind: this.properties.kind }
    },
    paint(pixels) {
      if (!this._alive || !this._ctx) return
      if (this._node.width !== pixels.width) this._node.width = pixels.width
      if (this._node.height !== pixels.height) this._node.height = pixels.height
      const output = this._ctx.createImageData(pixels.width, pixels.height)
      output.data.set(pixels.data); this._ctx.putImageData(output, 0, 0)
    }
  }
})
