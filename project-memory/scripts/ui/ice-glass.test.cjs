// Source/behavior regression for the V0.0.04 ice-glass sample.
// This is not a WeChat renderer, GPU benchmark or real-device frame-rate test.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const homeWxml = read('pages/home/index.wxml')
const productsWxml = read('pages/products/index.wxml')
const homeWxss = read('pages/home/index.wxss')
const productsWxss = read('pages/products/index.wxss')
const glassWxss = read('styles/ice-glass.wxss')
const homeJs = read('pages/home/index.js')
const productsJs = read('pages/products/index.js')

function ruleBody(css, selector) {
  const match = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(entry =>
    entry[1].split(',').map(value => value.trim()).includes(selector))
  assert.ok(match, `missing rule: ${selector}`)
  return match[2]
}

function viewNodesWithClass(wxml, className) {
  return (wxml.match(/<view\b[^>]*>/g) || []).filter(node => {
    const classes = (node.match(/class=["']([^"']*)["']/) || [])[1] || ''
    return classes.split(/\s+/).includes(className)
  })
}

function pageDefinition(source, file, tier) {
  let definition
  let tierReads = 0
  const layout = {}
  const app = { globalData: { layout } }
  const wx = {
    getStorageSync: () => null,
    getWindowInfo: () => ({ windowWidth: 375, windowHeight: 812 }),
    getMenuButtonBoundingClientRect: () => ({ left: 270, top: 50, width: 90, height: 32 })
  }
  vm.runInNewContext(source, {
    require(name) {
      if (name.endsWith('/data')) return { machines: [] }
      if (name.endsWith('/haptic')) return { tap() {} }
      if (name.endsWith('/layout')) return { getLayout: () => layout }
      if (name.endsWith('/glass')) return { getGlassTier(api) { assert.equal(api, wx); tierReads++; return tier } }
      throw Error(`unexpected require: ${name}`)
    },
    getApp: () => app,
    Page(value) { definition = value },
    wx,
    setTimeout,
    clearTimeout
  }, { filename: file })
  const page = {
    ...definition,
    data: structuredClone(definition.data),
    setData(patch) { Object.assign(this.data, patch) }
  }
  return { page, tierReads: () => tierReads }
}

// Unknown and low-score devices degrade conservatively; only the explicit
// high benchmark threshold enables the single blurred navigation layer.
const { getGlassTier } = require(path.join(root, 'utils/glass.js'))
assert.equal(getGlassTier(), 'lite')
assert.equal(getGlassTier({}), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({}) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: 19 }) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: 20 }) }), 'standard')
assert.equal(getGlassTier({ getDeviceInfo() { throw Error('unsupported') } }), 'lite')

for (const [source, file, query] of [
  [homeJs, 'pages/home/index.js', {}],
  [productsJs, 'pages/products/index.js', {}]
]) {
  const runtime = pageDefinition(source, file, 'standard')
  runtime.page.onLoad(query)
  assert.equal(runtime.page.data.glassTier, 'standard', `${file} must expose the chosen tier at its root`)
  assert.equal(runtime.tierReads(), 1, `${file} must evaluate the tier once during onLoad`)
  runtime.page.onShow()
  runtime.page.onResize()
  assert.equal(runtime.tierReads(), 1, `${file} must not re-probe the device during show/resize`)
}

for (const [name, wxml, wxss] of [
  ['home', homeWxml, homeWxss],
  ['products', productsWxml, productsWxss]
]) {
  const rootClass = ((wxml.match(/^<view\b[^>]*class=["']([^"']*)["']/) || [])[1] || '').split(/\s+/)
  assert.ok(rootClass.includes('ice-theme') && rootClass.includes('perf-{{glassTier}}'),
    `${name} root must scope both theme and tier`)
  assert.equal((wxss.match(/@import\s+["']\.\.\/\.\.\/styles\/ice-glass\.wxss["'];/g) || []).length, 1,
    `${name} must import the glass theme exactly once`)
  assert.ok(!/bindtouch(?:start|move|end|cancel)=/.test(wxml), `${name} must not add JS touch-state handlers`)

  const pressedNodes = viewNodesWithClass(wxml, 'glass-press')
  assert.ok(pressedNodes.length > 0, `${name} must expose native pressed feedback`)
  for (const node of pressedNodes) {
    assert.ok(/hover-class=["']glass-pressed["']/.test(node), `${name} glass-press node needs hover-class`)
    assert.ok(/hover-stay-time=["']80["']/.test(node), `${name} glass-press node needs the bounded release delay`)
  }
  assert.ok(!/<view\b[^>]*\b(?:product-card|machine-card)\b[^>]*\bglass-press\b/.test(wxml),
    `${name} catalog/list cards must keep their existing transform animation`)
  assert.ok(!/<view\b[^>]*class=["'][^"']*\bnav\b[^"']*\bglass-press\b/.test(wxml),
    `${name} fixed navigation container must never scale`)
}

// Preserve the established shell/compatibility navigation structure and events.
const homeNavItems = viewNodesWithClass(homeWxml, 'navitem')
assert.equal(homeNavItems.length, 4)
assert.deepEqual(homeNavItems.map(node => (node.match(/data-index="([0-3])"/) || [])[1]), ['0', '1', '2', '3'])
assert.ok(homeNavItems.every(node => node.includes('bindtap="navTap"')))
assert.equal(viewNodesWithClass(productsWxml, 'navitem').length, 3)
assert.ok(productsWxml.includes('bindtap="home"'))
assert.ok(productsWxml.includes('bindtap="cart"'))

// Press feedback may animate only compositor-friendly transform. It must not
// introduce geometry, blur or opacity work that competes with catalog motion.
for (const selector of ['.ice-theme .glass-press', '.ice-theme .glass-press.glass-pressed']) {
  const body = ruleBody(glassWxss, selector)
  assert.match(body, /transform(?:-origin)?:/)
  assert.ok(!/(?:^|;)\s*(?:left|right|top|bottom|width|height|filter|backdrop-filter|opacity)\s*:/.test(body),
    `${selector} must not animate layout, filters or opacity`)
}

const blurUses = [...glassWxss.matchAll(/(?:-webkit-)?backdrop-filter\s*:\s*blur\(([^)]+)\)/g)]
assert.equal(blurUses.length, 2, 'only the prefixed/unprefixed standard navigation blur is allowed')
assert.ok(blurUses.every(match => match[1] === '12px'))
assert.ok(!/(?:-webkit-)?backdrop-filter\s*:\s*blur\(/.test(homeWxss + productsWxss),
  'page-specific theme rules must not add a second live backdrop blur layer')
const standardNav = ruleBody(glassWxss, '.ice-theme.perf-standard .nav.glass')
assert.match(standardNav, /backdrop-filter:blur\(12px\)/)
for (const selector of ['.ice-theme.perf-lite .nav.glass', '.ice-theme.perf-lite .glass']) {
  const body = ruleBody(glassWxss, selector)
  assert.match(body, /backdrop-filter:none/)
  assert.match(body, /-webkit-backdrop-filter:none/)
}
assert.match(ruleBody(glassWxss, '.ice-theme .glass'), /background:/,
  'the non-blur glass fallback still needs an opaque-enough painted surface')
assert.match(ruleBody(glassWxss, '.ice-theme .glass'), /border:/,
  'the non-blur glass fallback still needs an edge treatment')

console.log('PASS ice-glass tiering, native press feedback, blur budget and navigation contracts; no renderer or frame-rate claim')
