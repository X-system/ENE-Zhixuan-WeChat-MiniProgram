const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const root = path.resolve(__dirname, '../../..')
const machines = require(root + '/utils/data.js').machines
const glass = require(root + '/utils/glass.js')
const specDetails = require(root + '/utils/spec-details.js')
const parameterType = require(root + '/utils/parameter-type.js')
const source = fs.readFileSync(root + '/pages/products/index.js', 'utf8')
function setup(query = {}, seed = {}) {
  let definition, timerId = 0
  const timers = new Map(), routes = [], messages = []
  const app = { globalData: { layout: {}, selectedMachine: null } }
  const layout = { headerTop: 52, contentTop: 100 }
  const storage = structuredClone(seed)
  const wx = { getStorageSync: key => storage[key], navigateTo: args => routes.push(args), navigateBack: args => routes.push(args), reLaunch: args => routes.push(args), showToast: args => messages.push(args), pageScrollTo() {} }
  vm.runInNewContext(source, {
    require: name => name.endsWith('/data') ? { machines } : name.endsWith('/layout') ? { getLayout: () => layout } : name.endsWith('/glass') ? glass : name.endsWith('/spec-details') ? specDetails : name.endsWith('/parameter-type') ? parameterType : { tap() {} },
    Page: obj => { definition = obj }, getApp: () => app, wx,
    setTimeout: fn => { timers.set(++timerId, fn); return timerId }, clearTimeout: id => timers.delete(id)
  })
  const page = { ...definition, data: structuredClone(definition.data), setData(value) { Object.assign(this.data, value) } }
  page.onLoad(query); page.onShow()
  return { page, routes, messages, timers, app, layout, storage, tick() { for (const [id, fn] of [...timers]) { timers.delete(id); fn() } } }
}
const event = dataset => ({ currentTarget: { dataset } })
let passed = 0
function test(name, run) { run(); passed++; process.stdout.write('PASS ' + name + '\n') }
test('fromSeries opens the filtered list without intermediate overlay or timer', () => {
  const t = setup({ fromSeries: '1', series: 'EA' })
  assert.equal(t.page.data.list.length, 5); assert.equal(t.timers.size, 0); assert.ok(!('handoff' in t.page.data))
  for (const ext of ['wxml', 'wxss']) assert.ok(!fs.readFileSync(root + '/pages/products/index.' + ext, 'utf8').includes('handoff'))
})
test('machine double tap routes once; failure restores selection and retry', () => {
  const t = setup(); t.page.open(event({ id: machines[0].id })); t.page.open(event({ id: machines[1].id }))
  assert.equal(t.routes.length, 1); assert.equal(t.routes[0].url, '/pages/configure/index?fromCatalog=1')
  const oldFail = t.routes[0].fail; oldFail(); assert.equal(t.app.globalData.selectedMachine, null)
  t.page.open(event({ id: machines[1].id })); oldFail(); assert.equal(t.page._leaving, true); assert.equal(t.routes.length, 2)
})
test('hide or unload cancels queued bottom navigation', () => {
  for (const method of ['onHide', 'onUnload']) {
    const t = setup(); t.page.cart(); assert.equal(t.timers.size, 1); t.page[method](); t.tick()
    assert.equal(t.routes.length, 0); assert.equal(t.timers.size, 0)
  }
})
test('return preserves filters and refreshes responsive header', () => {
  const t = setup({ series: 'MA' }); t.page.open(event({ id: machines[0].id })); t.page.onHide(); t.page.onShow()
  assert.equal(t.page.data.series, 'MA'); assert.equal(t.page.data.list.length, 11); assert.equal(t.page.data.navIndex, 1)
  t.layout.headerTop = 24; t.page.onResize(); assert.equal(t.page.data.layout.headerTop, 24); assert.equal(t.app.globalData.layout.headerTop, 24)
})
test('invalid machine or series cannot break the catalog', () => {
  const t = setup({ series: 'invalid' }); assert.equal(t.page.data.list.length, 16)
  t.page.open(event({ id: 'unknown' })); t.page.select(event({ value: 'invalid' })); assert.equal(t.routes.length, 0); assert.equal(t.page.data.list.length, 16)
  t.page.select(event({ value: 'EA' })); assert.equal(t.page.data.list.length, 5)
})
test('tab failure restores selected nav and late failure after hide is ignored', () => {
  const t = setup(); t.page.home(); t.tick(); assert.equal(t.routes[0].url, '/pages/home/index')
  t.routes[0].fail(); assert.equal(t.page.data.navIndex, 1); assert.equal(t.page._leaving, false)
  t.page.settings(); t.page.onHide(); const count = t.messages.length; t.routes[1].fail(); assert.equal(t.messages.length, count)
})
test('every model parameter opens the exact current value without routing or choosing a machine', () => {
  const t = setup()
  const dataBefore = JSON.stringify(machines)
  for (const machine of machines) for (const spec of machine.specs) {
    t.page.openParameter(event({ id: machine.id, spec: spec[2] }))
    assert.equal(t.page.data.specDetail.id, spec[2]); assert.equal(t.page.data.specDetail.value, spec[1])
    assert.equal(t.page.data.specDetail.meaning, specDetails.detailFor(spec).meaning)
    assert.equal(t.page.data.demoPaused, false); assert.equal(t.routes.length, 0)
    assert.equal(t.app.globalData.selectedMachine, null)
    t.page.closeSpec(); assert.equal(t.page.data.specDetail, null); assert.equal(t.page.data.demoPaused, true)
  }
  assert.equal(JSON.stringify(machines), dataBefore)
  assert.equal(t.page.data.list.length, 16)
})
test('invalid, hidden and leaving parameter entries remain inert', () => {
  const t = setup()
  for (const dataset of [{ id: 'missing', spec: 'clamp' }, { id: machines[0].id, spec: 'missing' }, {}, { id: machines[0].id, spec: '__proto__' }]) {
    t.page.openParameter(event(dataset)); assert.equal(t.page.data.specDetail, null)
  }
  t.page.onHide(); t.page.openParameter(event({ id: machines[0].id, spec: 'clamp' })); assert.equal(t.page.data.specDetail, null)
  t.page.onShow(); t.page.open(event({ id: machines[0].id })); t.page.openParameter(event({ id: machines[0].id, spec: 'clamp' }))
  assert.equal(t.page.data.specDetail, null); assert.equal(t.routes.length, 1)
})
test('parameter back closes detail before navigation and hide clears paused state', () => {
  const t = setup({ series: 'MA' })
  t.page.openParameter(event({ id: machines[5].id, spec: 'spacing' })); t.page.toggleDemo(); assert.equal(t.page.data.demoPaused, true)
  t.page.toggleDemo(); assert.equal(t.page.data.demoPaused, false)
  t.page.back(); assert.equal(t.page.data.specDetail, null); assert.equal(t.page.data.demoPaused, true); assert.equal(t.routes.length, 0)
  assert.equal(t.page.data.series, 'MA'); assert.equal(t.page.data.list.length, 11)
  t.page.openParameter(event({ id: machines[5].id, spec: 'clamp' })); t.page.onHide(); assert.equal(t.page.data.specDetail, null); assert.equal(t.page.data.demoPaused, true)
  t.page.onShow(); t.page.back(); assert.equal(t.routes.length, 1)
})
test('manual reduced motion keeps catalog parameter animation paused and locks the native background', () => {
  const t = setup({}, { 'ene-reduced-motion': true })
  t.page.openParameter(event({ id: machines[0].id, spec: 'clamp' })); assert.equal(t.page.data.demoPaused, true)
  t.page.toggleDemo(); assert.equal(t.page.data.demoPaused, true)
  const markup = fs.readFileSync(root + '/pages/products/index.wxml', 'utf8')
  assert.match(markup, /^<page-meta page-style="{{pageVisible && specDetail\?'overflow:hidden;':''}}"\/>/)
  assert.match(markup, /visible="{{pageVisible && !specDetail}}"/)
  assert.match(markup, /<spec-detail[^>]*bind:close="closeSpec"[^>]*bind:toggle="toggleDemo"/)
  for (const id of ['clamp', 'spacing']) assert.match(markup, new RegExp('data-spec="' + id + '" bindtap="openParameter"'))
  const css = fs.readFileSync(root + '/pages/products/index.wxss', 'utf8')
  assert.match(css, /\.product-specs \.product-parameter>text\{[^}]*font-size:14px/)
})
process.stdout.write(`${passed} standalone product route scenarios passed.\n`)
