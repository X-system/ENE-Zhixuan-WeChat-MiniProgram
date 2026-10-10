const {navLayout} = require('./nav-layout')
// Cache both ink states in one native-resolution atlas at initialization/resize.
// Lucide PNGs retain the original square viewBox; no independent X/Y scaling.
function buildNavContent(canvas, width, tabs, selected, images, dpr = 2) {
  const height = 64, scale = Math.max(1, Math.min(4, dpr))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale) * 2
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, canvas.height / (height * 2))
  ctx.clearRect(0, 0, width, height * 2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ;['idle', 'active'].forEach((state, row) => tabs.forEach((tab, index) => {
    const x = navLayout(width + 32).center(index) - 16
    ctx.drawImage(images[tab.icon + '-' + state], x - 12, 9 + row * height, 24, 24)
    ctx.fillStyle = state === 'active' ? '#2c6fa5' : '#202020'
    ctx.font = '600 12px sans-serif'
    ctx.fillText(tab.label, x, 51 + row * height)
  }))
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return {width: canvas.width, height: canvas.height, data: new Uint8Array(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength)}
}
module.exports = {buildNavContent}

