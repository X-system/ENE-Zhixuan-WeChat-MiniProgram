// Source/behavior regression for the V0.5 showroom and fixed glass theme.
// This is not a WeChat renderer, GPU benchmark or real-device frame-rate test.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
// Home is now a new showroom with the independently tested NAV-test01 component.
// Keep all old glass constraints for the four pages the user asked us not to redesign.
const pageNames = ['products', 'configure', 'cart', 'settings']
const pageWxml = Object.fromEntries(pageNames.map(name => [name, read(`pages/${name}/index.wxml`)]))
const pageWxss = Object.fromEntries(pageNames.map(name => [name, read(`pages/${name}/index.wxss`)]))
const appWxss = read('app.wxss')
const glassWxss = read('styles/ice-glass.wxss')
const windowConfig = JSON.parse(read('app.json')).window
assert.equal(windowConfig.navigationBarTextStyle, 'black', 'the light header needs dark system status text')
assert.equal(windowConfig.backgroundTextStyle, 'dark', 'the light page needs dark pull-down indicators')
const supportedTags = new Set(['view', 'text', 'image', 'input', 'button', 'switch', 'scroll-view', 'swiper', 'swiper-item', 'block', 'direction-arrow'])
for (const [name, markup] of Object.entries(pageWxml)) {
  for (const match of markup.matchAll(/<([a-z][a-z0-9-]*)\b/g)) {
    assert.ok(supportedTags.has(match[1]), `${name} contains an unregistered WXML element: ${match[1]}`)
  }
}
const pageJs = Object.fromEntries(['products', 'cart', 'settings'].map(name => [name, read(`pages/${name}/index.js`)]))

function ruleBody(css, selector) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const match = [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(entry =>
    entry[1].split(',').map(value => value.trim()).includes(selector))
  assert.ok(match, `missing rule: ${selector}`)
  return match[2]
}

function ruleBodies(css, selector) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '')
  return [...clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(entry => entry[1].split(',').map(value => value.trim()).includes(selector))
    .map(entry => entry[2]).join(';')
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

// Unknown and low-score devices degrade conservatively. Recent known iPhones
// use the standard tier when WeChat reports benchmarkLevel as unavailable.
const { getGlassTier } = require(path.join(root, 'utils/glass.js'))
assert.equal(getGlassTier(), 'lite')
assert.equal(getGlassTier({}), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({}) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: 19 }) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: 20 }) }), 'standard')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: -1, model: 'iPhone 15 Pro' }) }), 'standard')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ model: 'iPhone 12' }) }), 'standard')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: -1, model: 'iPhone X' }) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo: () => ({ benchmarkLevel: -1, model: 'unknown' }) }), 'lite')
assert.equal(getGlassTier({ getDeviceInfo() { throw Error('unsupported') } }), 'lite')

for (const name of ['products', 'cart', 'settings']) {
  const source = pageJs[name]
  const file = `pages/${name}/index.js`
  const runtime = pageDefinition(source, file, 'standard')
  runtime.page.onLoad({})
  assert.equal(runtime.page.data.glassTier, 'standard', `${file} must expose the chosen tier at its root`)
  assert.equal(runtime.tierReads(), 1, `${file} must evaluate the tier once during onLoad`)
  runtime.page.onShow()
  runtime.page.onResize()
  assert.equal(runtime.tierReads(), 1, `${file} must not re-probe the device during show/resize`)
}

for (const name of pageNames) {
  const wxml = pageWxml[name], wxss = pageWxss[name]
  const rootClass = ((wxml.match(/^<view\b[^>]*class=["']([^"']*)["']/) || [])[1] || '').split(/\s+/)
  assert.ok(rootClass.includes('ice-theme') && rootClass.includes('perf-{{glassTier}}'),
    `${name} root must scope both theme and tier`)
  assert.equal((wxss.match(/@import\s+["']\.\.\/\.\.\/styles\/ice-glass\.wxss["'];/g) || []).length, 1,
    `${name} must import the glass theme exactly once`)
  assert.ok(!/bindtouch(?:start|move|end|cancel)=/.test(wxml), `${name} must not add JS touch-state handlers`)

  const pressedNodes = viewNodesWithClass(wxml, 'glass-press')
  assert.ok(pressedNodes.length > 0, `${name} must expose native pressed feedback`)
  for (const node of pressedNodes) {
    assert.ok(/hover-class=["'][^"']+["']/.test(node), `${name} glass-press node needs native hover feedback`)
    assert.ok(/hover-stay-time=["']80["']/.test(node), `${name} glass-press node needs the bounded release delay`)
  }
  assert.ok(!/<view\b[^>]*\b(?:product-card|machine-card|cart-card|cart-item)\b[^>]*\bglass-press\b/.test(wxml),
    `${name} catalog/list cards must keep their existing transform animation`)
  assert.ok(!/<view\b[^>]*class=["'][^"']*\bnav\b[^"']*\bglass-press\b/.test(wxml),
    `${name} fixed navigation container must never scale`)
  const fixedBlurSurfaces = ['nav', 'bottomaction'].reduce((count, className) => count +
    viewNodesWithClass(wxml, className).filter(node => /class=["'][^"']*\bglass\b/.test(node)).length, 0)
  assert.ok(fixedBlurSurfaces <= 1, `${name} may expose at most one shared blurred fixed-control surface`)
}

// New shell navigation delegates to the requested NAV-test01 component.
const showroomWxml = read('pages/home/index.wxml')
const showroomConfig = JSON.parse(read('pages/home/index.json'))
assert.equal(showroomConfig.usingComponents['liquid-dock'], '/components/liquid-dock/index')
assert.equal((showroomWxml.match(/<liquid-dock\b/g) || []).length, 1)
assert.match(showroomWxml, /<liquid-dock\b[^>]*active="{{activeTab}}"/)
assert.match(showroomWxml, /<liquid-dock\b[^>]*bind:?(?:change)="[A-Za-z_$][A-Za-z0-9_$]*"/)
assert.ok(!showroomWxml.includes('class="liquid-lens"'), 'home must not stack the retired CSS lens under NAV-test01')
assert.equal(viewNodesWithClass(pageWxml.products, 'navitem').length, 3)
assert.ok(pageWxml.products.includes('bindtap="home"'))
assert.ok(pageWxml.products.includes('bindtap="cart"'))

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
const importedCss = Object.fromEntries(pageNames.map(name => [name, fs.readdirSync(path.join(root, 'pages', name)).filter(file => file.endsWith('.wxss')).map(file => read(`pages/${name}/${file}`)).join('\n')]))
const localControlBlur = Object.entries(importedCss).filter(([, css]) =>
  /(?:-webkit-)?backdrop-filter\s*:\s*blur\(/.test(css))
assert.deepEqual(localControlBlur.map(([name]) => name), [],
  'page styles must not duplicate the shared fixed-control blur')
const standardNav = ruleBody(glassWxss, '.ice-theme.perf-standard .nav.glass')
assert.match(standardNav, /backdrop-filter:blur\(12px\)/)
assert.match(ruleBody(glassWxss, '.ice-theme.perf-standard .bottomaction.glass'), /backdrop-filter:blur\(12px\)/)
for (const selector of ['.ice-theme.perf-lite .nav.glass', '.ice-theme.perf-lite .glass']) {
  const body = ruleBody(glassWxss, selector)
  assert.match(body, /backdrop-filter:none/)
  assert.match(body, /-webkit-backdrop-filter:none/)
}
assert.match(ruleBody(appWxss, '.glass'), /background:/,
  'the shared non-blur glass fallback still needs an opaque-enough painted surface')
assert.match(ruleBody(appWxss, '.glass'), /border:/,
  'the shared non-blur glass fallback still needs an edge treatment')

// The larger dock must reserve enough space on every page and the active lens
// must be remounted on actual tab changes so its one-shot settle animation runs.
assert.match(ruleBody(appWxss, '.nav'), /height:150rpx/)
assert.match(ruleBody(appWxss, '.safe'), /218rpx/)
assert.match(ruleBodies(pageWxss.cart, '.cart-action'), /192rpx/)
assert.match(ruleBodies(pageWxss.configure, '.config-body'), /202rpx/)
for (const name of ['products', 'cart']) {
  assert.ok(pageWxml[name].includes('class="liquid-lens"'), `${name} navigation needs a separate liquid lens`)
}
assert.ok(pageWxml.products.includes('wx:for="{{[navIndex]}}"'))
assert.ok(pageWxml.cart.includes('wx:for="{{[navIndex]}}"'))
assert.match(glassWxss, /@keyframes liquidSettle/)
assert.match(ruleBody(glassWxss, '.ice-theme.perf-standard .liquid-lens'), /animation:liquidSettle \.58s/)
assert.ok(!/animation[^;}]*infinite/.test(glassWxss), 'glass motion must remain bounded, never perpetual')

// Representative foreground/background pairs remain readable on the brighter
// ice-blue surfaces. This is a source-level palette guard, not a renderer claim.
function contrast(foreground, background) {
  const channel = value => {
    value /= 255
    return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4
  }
  const rgb = hex => [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16))
  const luminance = hex => {
    const [r, g, b] = rgb(hex).map(channel)
    return .2126 * r + .7152 * g + .0722 * b
  }
  const [high, low] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (high + .05) / (low + .05)
}
assert.ok(contrast('#1b302f', '#f4f6f5') >= 4.5)
assert.ok(contrast('#526663', '#ffffff') >= 4.5)
assert.ok(contrast('#ffffff', '#087f77') >= 4.5)

console.log('PASS unchanged-page ice-glass tiering, native press feedback and blur budget, plus new showroom dock binding; no renderer or frame-rate claim')
