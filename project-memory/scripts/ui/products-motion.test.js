const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const root = path.resolve(__dirname, '../../..')
const machines = require(root + '/utils/data.js').machines
const source = fs.readFileSync(root + '/pages/products/index.js', 'utf8')
function setup(query = {}) {
  let definition, timerId = 0
  const timers = new Map(), routes = [], messages = []
  const app = { globalData: { layout: {}, selectedMachine: null } }
  const layout = { headerTop: 52, contentTop: 100 }
  const wx = { navigateTo: args => routes.push(args), navigateBack: args => routes.push(args), reLaunch: args => routes.push(args), showToast: args => messages.push(args), pageScrollTo() {} }
  vm.runInNewContext(source, {
    require: name => name.endsWith('/data') ? { machines } : name.endsWith('/layout') ? { getLayout: () => layout } : { tap() {} },
    Page: obj => { definition = obj }, getApp: () => app, wx,
    setTimeout: fn => { timers.set(++timerId, fn); return timerId }, clearTimeout: id => timers.delete(id)
  })
  const page = { ...definition, data: structuredClone(definition.data), setData(value) { Object.assign(this.data, value) } }
  page.onLoad(query); page.onShow()
  return { page, routes, messages, timers, app, layout, tick() { for (const [id, fn] of [...timers]) { timers.delete(id); fn() } } }
}
const event = dataset => ({ currentTarget: { dataset } })
let passed = 0
function test(name, run) { run(); passed++; process.stdout.write('PASS ' + name + '\n') }
test('all filter directions create fresh arrival keys without navigation timers',()=>{
 for(const from of ['ALL','EA','MA'])for(const to of ['ALL','EA','MA']){if(from===to)continue;const t=setup({series:from});const key=t.page.data.arrivalKey;t.page.select(event({value:to}));assert.equal(t.page.data.arrivalKey,key+1);assert.equal(t.page.data.catalogAnimated,true);assert.equal(t.page.data.list.length,to==='ALL'?16:to==='EA'?5:11);assert.equal(t.timers.size,0);t.page.select(event({value:to}));assert.equal(t.page.data.arrivalKey,key+1)}
})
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
process.stdout.write(`${passed} standalone product route scenarios passed.\n`)
