const pages = new Map()
let sequence = 0
function refresh(id, duration) { const p = pages.get(id); if (p && p.engine) p.engine.requestPaint(duration || 0) }
function attach(id, engine) { const p = pages.get(id); if (p) { p.engine = engine; engine.page = p.page; engine.requestPaint(600) } }
function detach(id, engine) { const p = pages.get(id); if (p && p.engine === engine) p.engine = null }
function withLiquidPage(definition) {
  const original = { ...definition }
  definition.data = { ...definition.data, liquidPageId: 0, liquidNotice: null }
  definition.onLoad = function (...args) {
    this._liquidId = ++sequence; pages.set(this._liquidId, { page: this, engine: null })
    const setData = this.setData.bind(this)
    this.setData = (patch, callback) => setData(patch, () => { if (callback) callback.call(this); refresh(this._liquidId, 520) })
    this.setData({ liquidPageId: this._liquidId })
    if (original.onLoad) return original.onLoad.apply(this, args)
  }
  for (const name of ['onReady', 'onShow', 'onResize', 'onPageScroll', 'onShellScroll']) {
    definition[name] = function (...args) {
      const result = original[name] && original[name].apply(this, args)
      const p = pages.get(this._liquidId)
      if (name === 'onShow' && p && p.engine) p.engine.resume()
      refresh(this._liquidId, name.includes('Scroll') ? 0 : 600)
      return result
    }
  }
  definition.onHide = function (...args) {
    const result = original.onHide && original.onHide.apply(this, args)
    const p = pages.get(this._liquidId); if (p && p.engine) p.engine.pause()
    return result
  }
  definition.onUnload = function (...args) {
    const result = original.onUnload && original.onUnload.apply(this, args)
    const p = pages.get(this._liquidId); if (p && p.engine) p.engine.pause()
    pages.delete(this._liquidId); return result
  }
  return definition
}
module.exports = { withLiquidPage, attach, detach, refresh }
