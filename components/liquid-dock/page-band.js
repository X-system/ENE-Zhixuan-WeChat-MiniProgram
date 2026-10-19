const BAND_HEIGHT = 128
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

function visibleRect(item, stageTop, width) {
  const x = Number(item.left)
  const y = Number(item.top) - stageTop
  const w = Number(item.width)
  const h = Number(item.height)
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0 || x + w < 0 || x > width || y + h < 0 || y > BAND_HEIGHT) return null
  return {x, y, w, h}
}

// The host supplies positions and content explicitly. Native WXML cannot be
// read back as a bitmap; this small synchronized band covers marked elements.
function paintPageBand(canvas, width, scale, stageTop, backgroundColor, items, getImage) {
  const resolution = clamp(Number(scale) || 1, 1, 2)
  canvas.width = Math.round(width * resolution)
  canvas.height = Math.round(BAND_HEIGHT * resolution)
  const ctx = canvas.getContext('2d')
  ctx.scale(canvas.width / width, canvas.height / BAND_HEIGHT)
  ctx.fillStyle = backgroundColor || '#ffffff'
  ctx.fillRect(0, 0, width, BAND_HEIGHT)
  const layers = Array.isArray(items) ? items : []
  for (const item of layers) {
    const rect = visibleRect(item, stageTop, width)
    if (!rect || !item.surface) continue
    ctx.fillStyle = item.surface
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  }
  for (const item of layers) {
    const rect = visibleRect(item, stageTop, width)
    if (!rect || !item.image) continue
    const image = getImage(item.image)
    if (!image || !image.width || !image.height) continue
    const cover = item.mode !== 'aspectFit'
    const ratio = cover ? Math.max(rect.w / image.width, rect.h / image.height) : Math.min(rect.w / image.width, rect.h / image.height)
    const drawW = image.width * ratio, drawH = image.height * ratio
    ctx.save()
    ctx.beginPath();ctx.rect(rect.x, rect.y, rect.w, rect.h);ctx.clip()
    ctx.drawImage(image, rect.x + (rect.w - drawW) / 2, rect.y + (rect.h - drawH) / 2, drawW, drawH)
    ctx.restore()
  }
  // Freeze the actual surface/image field before drawing any approximate text.
  // A separate transparent mask supplies edge color only, never a text copy.
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  ctx.clearRect(0, 0, width, BAND_HEIGHT)
  for (const item of layers) {
    const rect = visibleRect(item, stageTop, width)
    if (!rect || !item.text) continue
    const size = clamp(parseFloat(item.fontSize) || 14, 10, 32)
    const weight = parseInt(item.fontWeight, 10) || 500
    ctx.fillStyle = item.color || '#232a28'
    ctx.font = `${weight} ${size}px sans-serif`
    ctx.textAlign = item.align === 'center' ? 'center' : 'left'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(item.text).slice(0, 80), item.align === 'center' ? rect.x + rect.w / 2 : rect.x, rect.y + rect.h / 2, rect.w)
  }
  const textPixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return {width:canvas.width,height:canvas.height,logicalWidth:width,logicalHeight:BAND_HEIGHT,
    data:new Uint8Array(pixels.data.buffer,pixels.data.byteOffset,pixels.data.byteLength),
    textMask:{width:canvas.width,height:canvas.height,
      data:new Uint8Array(textPixels.data.buffer,textPixels.data.byteOffset,textPixels.data.byteLength)}}
}

module.exports = {BAND_HEIGHT, paintPageBand, visibleRect}
