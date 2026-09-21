// The same authored blue scene is used by the page and every optical surface.
// WXML text/images are mirrored from measured bounds for floating controls.
// This is a controlled scene, not a screenshot API for arbitrary native views.
function background(ctx, w, h) {
  const base = ctx.createLinearGradient(0, 0, w, h)
  base.addColorStop(0, '#f1f8fd'); base.addColorStop(.48, '#d9edf9'); base.addColorStop(1, '#b8d6ed')
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h)
  const light = ctx.createRadialGradient(w * .18, h * .12, 0, w * .18, h * .12, w * .88)
  light.addColorStop(0, 'rgba(255,255,255,.95)'); light.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = light; ctx.fillRect(0, 0, w, h)
  ctx.save(); ctx.translate(w * .92, h * .52); ctx.rotate(-.48)
  for (let i = 0; i < 5; i++) {
    ctx.beginPath(); ctx.ellipse(0, 0, w * (.52 + i * .09), h * .72, 0, 0, Math.PI * 2)
    ctx.lineWidth = 9 - i; ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.58)' : 'rgba(77,143,192,.13)'; ctx.stroke()
  }
  ctx.restore()
}

function visible(rect, width, height) {
  return rect && [rect.left, rect.top, rect.width, rect.height].every(Number.isFinite) &&
    rect.width > 0 && rect.height > 0 && rect.left < width && rect.left + rect.width > 0 && rect.top < height && rect.top + rect.height > 0
}

function drawImage(ctx, image, r, mode) {
  const iw = image.width || r.width, ih = image.height || r.height
  const ratio = mode === 'aspectFit' ? Math.min(r.width / iw, r.height / ih) : Math.max(r.width / iw, r.height / ih)
  ctx.save(); ctx.beginPath(); ctx.rect(r.left, r.top, r.width, r.height); ctx.clip()
  ctx.drawImage(image, r.left + (r.width - iw * ratio) / 2, r.top + (r.height - ih * ratio) / 2, iw * ratio, ih * ratio)
  ctx.restore()
}

function mirror(ctx, sources, images, exclude, clipTop) {
  ctx.save(); ctx.beginPath(); ctx.rect(0, clipTop || 0, 10000, 10000); ctx.clip()
  for (const r of sources) {
    if (exclude && r.left >= exclude.left - 1 && r.top >= exclude.top - 1 && r.left + r.width <= exclude.left + exclude.width + 1 && r.top + r.height <= exclude.top + exclude.height + 1) continue
    const d = r.dataset || {}, image = images[d.opticalSrc]
    if (image) { drawImage(ctx, image, r, d.opticalMode); continue }
    if (d.opticalText === undefined) continue
    const text = String(d.opticalText), size = parseFloat(r['font-size']) || 14
    const line = parseFloat(r['line-height']) || size * 1.35
    ctx.save(); ctx.beginPath(); ctx.rect(r.left, r.top, r.width, r.height); ctx.clip()
    ctx.font = (r['font-weight'] || '400') + ' ' + size + 'px sans-serif'; ctx.fillStyle = r.color || '#16384f'; ctx.textBaseline = 'top'
    let buffer = '', y = r.top + Math.max(0, (Math.min(r.height, line) - size) / 2)
    function flush() { const width = ctx.measureText(buffer).width; const x = r['text-align'] === 'center' ? r.left + (r.width - width) / 2 : r['text-align'] === 'right' ? r.left + r.width - width : r.left; ctx.fillText(buffer, x, y); y += line; buffer = '' }
    for (const char of text) { if (char === '\n') { flush(); continue } if (buffer && ctx.measureText(buffer + char).width > r.width) flush(); buffer += char }
    if (buffer) flush()
    ctx.restore()
  }
  ctx.restore()
}
module.exports = { background, visible, mirror }
