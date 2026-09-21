// Static and lifecycle contract for the bounded WebGL liquid navigation lens.
// Shader pixels and frame rate still require WeChat DevTools/real-device review.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '../../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const componentJs = read('components/liquid-nav-glass/index.js')
const componentWxml = read('components/liquid-nav-glass/index.wxml')
const componentWxss = read('components/liquid-nav-glass/index.wxss')
const componentJson = JSON.parse(read('components/liquid-nav-glass/index.json'))

assert.equal(componentJson.component, true)
assert.match(componentWxml, /<canvas[\s\S]*type="webgl"/)
assert.match(componentWxml, /liquid-nav-fallback/)
assert.match(componentWxss, /\.webgl-ready \.liquid-nav-fallback\{opacity:0\}/)
assert.match(componentJs, /roundedBox/)
assert.match(componentJs, /smoothUnion/)
assert.match(componentJs, /u_target/)
assert.match(componentJs, /u_velocity/)
assert.match(componentJs, /u_press/)
assert.match(componentJs, /spectrum/)
assert.match(componentJs, /float chroma = speed \* speed/)
assert.match(componentJs, /float edgeFade = smoothstep/)
assert.match(componentJs, /premultipliedAlpha: false/)
assert.match(componentJs, /this\._canvas\.requestAnimationFrame\(animate\)/)
assert.match(componentJs, /if \(moving && this\._frameCount < 70\)/)
assert.match(componentJs, /_dispose\(\)/)
assert.ok(!/setInterval\s*\(/.test(componentJs), 'the shader must not render continuously')
assert.ok(!/animation[^;}]*infinite/.test(componentWxss), 'the CSS fallback must also remain bounded')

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

console.log('PASS WebGL liquid navigation component, bounded rendering, fallback and page wiring')
