// The backdrop is a controlled scene, NOT a screenshot of native WXML.
// Drawing once/uploading once lets the shader scroll/refraction run without readback each frame.
const SCENE_HEIGHT = 1600

function rounded(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function label(ctx, text, x, y, size, color, weight) {
  ctx.font = (weight || '400') + ' ' + size + 'px sans-serif'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

function cover(ctx, image, x, y, w, h) {
  const scale = Math.max(w / image.width, h / image.height)
  const sw = w / scale
  const sh = h / scale
  ctx.drawImage(image, (image.width - sw) / 2, (image.height - sh) / 2, sw, sh, x, y, w, h)
}

function drawGrid(ctx, width, top, height, dark) {
  ctx.fillStyle = dark ? '#203d53' : '#dfeaf0'
  ctx.fillRect(0, top, width, height)
  ctx.strokeStyle = dark ? 'rgba(219,244,255,.28)' : 'rgba(39,99,132,.25)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (let x = 0; x <= width; x += 24) { ctx.moveTo(x, top); ctx.lineTo(x, top + height) }
  for (let y = top; y <= top + height; y += 24) { ctx.moveTo(0, y); ctx.lineTo(width, y) }
  ctx.stroke()
  for (let y = top + 58; y < top + height; y += 96) {
    const row = Math.floor((y - top) / 96)
    label(ctx, row % 2 ? 'PRECISION  /  ENE' : '精密制造 · 智能选型', 24, y, 22, dark ? '#f5faff' : '#214a62', '600')
    label(ctx, '01    02    03    04    05    06', 24, y + 24, 12, dark ? '#b2cbd8' : '#527384')
  }
}

function drawIce(ctx, width, top, height) {
  const gradient = ctx.createLinearGradient(0, top, width, top + height)
  gradient.addColorStop(0, '#f5f9fc')
  gradient.addColorStop(.45, '#b5d9eb')
  gradient.addColorStop(1, '#e8f1f7')
  ctx.fillStyle = gradient
  ctx.fillRect(0, top, width, height)
  for (let j = 0; j < 5; j++) {
    ctx.strokeStyle = j % 2 ? 'rgba(255,255,255,.7)' : 'rgba(39,122,166,.14)'
    ctx.lineWidth = j % 2 ? 2 : 44
    ctx.beginPath()
    ctx.moveTo(-90, top + 100 + j * 120)
    ctx.bezierCurveTo(width * 1.2, top + j * 75, -width * .2, top + j * 140 + 340, width + 80, top + j * 160 + 430)
    ctx.stroke()
  }
  for (let y = top + 60; y < top + height; y += 170) {
    rounded(ctx, 22, y, width - 44, 108, 22)
    ctx.fillStyle = 'rgba(255,255,255,.36)'
    ctx.fill()
    label(ctx, 'ENE / ENGINEERED TO FLOW', 40, y + 32, 11, '#3c6b80', '600')
    label(ctx, '清透，有迹可循。', 40, y + 67, 24, '#234c62', '600')
    label(ctx, '背景文字也会参与边缘折射', 40, y + 90, 12, '#4b7287')
  }
}

function buildScene(canvas, width, image, mode) {
  const scale = Math.min(1.5, 2048 / SCENE_HEIGHT, 1024 / width)
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(SCENE_HEIGHT * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D 背景纹理不可用')
  ctx.scale(canvas.width / width, canvas.height / SCENE_HEIGHT)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#e7f0f5'
  ctx.fillRect(0, 0, width, SCENE_HEIGHT)
  if (mode === 'photo') {
    if (!image) throw new Error('实景图片尚未加载')
    cover(ctx, image, 0, 0, width, 690)
    const shade = ctx.createLinearGradient(0, 0, 0, 240)
    shade.addColorStop(0, 'rgba(7,26,36,.82)')
    shade.addColorStop(1, 'rgba(7,26,36,0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, width, 240)
    label(ctx, 'ENE / PRECISION IN MOTION', 25, 34, 11, '#d0ebf7', '600')
    label(ctx, '透过玻璃，看见制造。', 25, 76, Math.min(27, width / 14), '#ffffff', '600')
    label(ctx, '拖动这张实景，观察导航内的变化', 25, 105, 13, '#e3eef3')
    drawGrid(ctx, width, 690, 450, false)
    drawIce(ctx, width, 1140, SCENE_HEIGHT - 1140)
  } else if (mode === 'grid') {
    drawGrid(ctx, width, 0, 800, false)
    drawGrid(ctx, width, 800, 800, true)
  } else {
    drawIce(ctx, width, 0, SCENE_HEIGHT)
  }
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return {width: canvas.width, height: canvas.height, logicalWidth: width, logicalHeight: SCENE_HEIGHT,
    data: new Uint8Array(pixels.data.buffer, pixels.data.byteOffset, pixels.data.byteLength)}
}

module.exports = {buildScene, SCENE_HEIGHT}
