Component({
  properties: { scope: Number, activeIndex: Number, pressedIndex: { type: Number, value: -1 }, count: { type: Number, value: 4 }, tier: String },
  methods: {
    measure(done) { const surface = this.selectComponent('#navSurface'); if (surface) surface.measure(done); else done(null) },
    state(now) { return this.selectComponent('#navSurface').state(now) },
    paint(pixels) { this.selectComponent('#navSurface').paint(pixels) }
  }
})
