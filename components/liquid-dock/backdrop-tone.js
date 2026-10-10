// Only built when the source bitmap changes; scrolling reads this small CPU grid.
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const linear = value => value <= .04045 ? value / 12.92 : Math.pow((value + .055) / 1.055, 2.4)
const luminance = rgb => .2126 * linear(rgb[0]) + .7152 * linear(rgb[1]) + .0722 * linear(rgb[2])
function cacheLuminance(pixels, logicalWidth, logicalHeight) {
  const width = Math.min(32, pixels.width), height = Math.min(64, pixels.height)
  const values = new Float32Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    let value = 0
    for (const dy of [.25, .75]) for (const dx of [.25, .75]) {
      const px = Math.min(pixels.width - 1, Math.floor((x + dx) * pixels.width / width))
      const py = Math.min(pixels.height - 1, Math.floor((y + dy) * pixels.height / height))
      const i = (py * pixels.width + px) * 4
      value += luminance([pixels.data[i] / 255, pixels.data[i + 1] / 255, pixels.data[i + 2] / 255]) * .25
    }
    values[y * width + x] = value
  }
  return {width, height, logicalWidth, logicalHeight, values}
}
function dockLuminance(cache, rect, color, width, stageTop) {
  const outside = luminance(color || [1, 1, 1])
  const valid = cache && rect && rect.width > 0 && rect.height > 0
  let left, top, imageWidth, imageHeight
  if (valid) {
    const scale = Math.max(rect.width / cache.logicalWidth, rect.height / cache.logicalHeight)
    imageWidth = cache.logicalWidth * scale; imageHeight = cache.logicalHeight * scale
    left = (Number(rect.x) || 0) + (rect.width - imageWidth) / 2
    top = (Number(rect.y) || 0) + (rect.height - imageHeight) / 2
  }
  let sum = 0
  // CSS coordinates, independent of DPR. Include the real pure color outside the image.
  for (let y = 0; y < 5; y++) for (let x = 0; x < 24; x++) {
    const px = 16 + (width - 32) * (x + .5) / 24
    const py = stageTop + 32 + 64 * (y + .5) / 5
    let value = outside
    if (valid && px >= (Number(rect.x) || 0) && px < (Number(rect.x) || 0) + rect.width && py >= (Number(rect.y) || 0) && py < (Number(rect.y) || 0) + rect.height) {
      const cx = clamp(Math.floor((px - left) / imageWidth * cache.width), 0, cache.width - 1)
      const cy = clamp(Math.floor((py - top) / imageHeight * cache.height), 0, cache.height - 1)
      value = cache.values[cy * cache.width + cx]
    }
    sum += value
  }
  return sum / 120
}
function darkTone(value, previous) {
  // Hysteresis keeps the ink stable as a photograph edge crosses the dock.
  return previous ? value < .30 : value < .22
}
module.exports = {cacheLuminance, dockLuminance, darkTone}
