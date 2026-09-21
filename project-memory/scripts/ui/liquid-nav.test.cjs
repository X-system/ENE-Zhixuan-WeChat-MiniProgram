// Static contract for the nav-only high-quality liquid glass renderer.
// Pixel appearance and frame pacing still require WeChat real-device review.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const componentJs = read('components/liquid-nav-glass/index.js')
const componentWxml = read('components/liquid-nav-glass/index.wxml')
const componentWxss = read('components/liquid-nav-glass/index.wxss')
const componentJson = JSON.parse(read('components/liquid-nav-glass/index.json'))
const renderer = read('utils/liquid-renderer.js')
const hybrid = read('styles/hybrid-glass.wxss')

assert.equal(componentJson.component, true)
assert.equal((componentWxml.match(/type="webgl"/g) || []).length, 1)
assert.equal((componentWxml.match(/type="2d"/g) || []).length, 1)
assert.match(componentWxml, /liquid-nav-fallback/)
assert.match(componentWxss, /\.webgl-ready \.liquid-nav-fallback\{opacity:0\}/)
assert.match(componentJs, /createRenderer/)
assert.match(componentJs, /pixelRatio/)
assert.match(componentJs, /clamp\(system\.pixelRatio \|\| 2, 1, 3\)/)
assert.match(componentJs, /this\._velocity = \(this\._velocity \+ displacement \* \.19\) \* \.73/)
assert.match(componentJs, /this\._pressVelocity = \(this\._pressVelocity \+ pressDisplacement \* \.27\) \* \.66/)
assert.match(componentJs, /requestAnimationFrame\(animate\)/)
assert.match(componentJs, /this\._frameCount < 76/)
assert.match(componentJs, /_cancelFrame\(\)/)
assert.match(componentJs, /pageLifetimes/)
assert.ok(!/setInterval\s*\(/.test(componentJs), 'the nav must not render continuously')
assert.ok(!/animation[^;}]*infinite/.test(componentWxss), 'the fallback must remain bounded')

assert.match(renderer, /roundedBoxNormal/)
assert.match(renderer, /return delta \/ max\(radius, 0\.001\)/)
assert.match(renderer, /u_motion/)
assert.match(renderer, /u_press/)
assert.match(renderer, /spectrumOffset/)
assert.match(renderer, /pressWave/)
assert.match(renderer, /baseTarget/)
assert.match(renderer, /dockTarget/)
assert.match(renderer, /dpr[\s\S]*1, 3/)

for (const page of ['home', 'products', 'cart']) {
  const config = JSON.parse(read(`pages/${page}/index.json`))
  assert.equal(config.usingComponents['liquid-nav-glass'], '/components/liquid-nav-glass/index')
  const wxml = read(`pages/${page}/index.wxml`)
  assert.equal((wxml.match(/<liquid-nav-glass\b/g) || []).length, 1)
  for (const node of wxml.match(/<view\b[^>]*class="[^"]*\bnavitem\b[^"]*"[^>]*>/g) || []) {
    assert.match(node, /bindtouchstart="navTouchStart"/)
    assert.match(node, /bindtouchend="navTouchEnd"/)
    assert.match(node, /bindtouchcancel="navTouchEnd"/)
  }
}

for (const forbidden of ['liquid-engine', 'liquid-surface']) {
  assert.ok(!fs.existsSync(path.join(root, 'components', forbidden)), `${forbidden} must be removed from the hybrid runtime`)
}
assert.ok(!fs.existsSync(path.join(root, 'utils/liquid-page.js')))
assert.ok(!fs.existsSync(path.join(root, 'utils/liquid-scene.js')))
assert.doesNotMatch(hybrid, /backdrop-filter\s*:\s*blur/)
assert.match(hybrid, /\.ice-theme \.nav \.navitem\.glass-pressed/)
assert.match(hybrid, /\.ice-theme \.primary/)

console.log('PASS nav-only double-FBO glass, spring/press dynamics, seam fix and lightweight page material')

