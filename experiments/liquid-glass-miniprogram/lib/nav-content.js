// Only regenerate/upload this small transparent surface when selection changes.
// Lucide PNGs retain the original square viewBox; no independent X/Y scaling.
function buildNavContent(canvas, width, tabs, selected, images) {
  const height = 64, scale = 2
  canvas.width = Math.round(width * scale)
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, scale)
  ctx.clearRect(0, 0, width, height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  tabs.forEach((tab, index) => {
    const x = (index + .5) * width / tabs.length
    const state = index === selected ? 'active' : 'idle'
    ctx.drawImage(images[tab.icon + '-' + state], x - 12, 9, 24, 24)
    ctx.fillStyle = index === selected ? '#176eb1' : '#25313d'
    ctx.font = (index === selected ? '600' : '500') + ' 12px sans-serif'
    ctx.fillText(tab.label, x, 51)
  })
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return {width: canvas.width, height: canvas.height, data: new Uint8Array(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength)}
}
module.exports = {buildNavContent}
