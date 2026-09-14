const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const machines = require(path.join(root, 'utils/data.js')).machines
const source = fs.readFileSync(path.join(root, 'pages/home/index.js'), 'utf8')
function setup() {
  let time = 0, nextId = 1, definition
  const timers = new Map(), queries = [], routes = [], messages = [], updates = []
  const app = { globalData: { layout: {}, selectedMachine: null } }
  const wx = {
    getStorageSync: () => null,
    getWindowInfo: () => ({ windowWidth: 375, windowHeight: 812, statusBarHeight: 44 }),
    getMenuButtonBoundingClientRect: () => ({ top: 50, bottom: 82, left: 270, width: 90, height: 32 }),
    createSelectorQuery: () => ({ select() { return this }, boundingClientRect(cb) { queries.push(cb); return this }, exec() {} }),
    navigateTo: args => routes.push(args),
    showToast: args => messages.push(args)
  }
  const layout = { headerLeft: 12, headerRight: 108, headerTop: 50, contentTop: 100 }
  const context = {
    require: name => name.endsWith('/data') ? { machines } : name.endsWith('/haptic') ? { tap() {} } : { getLayout: () => layout },
    getApp: () => app,
    wx,
    Page: value => { definition = value },
    setTimeout: (fn, ms) => { const id = nextId++; timers.set(id, { at: time + ms, fn }); return id },
    clearTimeout: id => timers.delete(id)
  }
  vm.runInNewContext(source, context, { filename: 'home/index.js' })
  const page = { ...definition, data: structuredClone(definition.data), setData(patch, cb) {
    updates.push(patch)
    Object.entries(patch).forEach(([key, value]) => {
      const keys = key.split('.')
      let target = this.data
      while (keys.length > 1) {
        const part = keys.shift()
        if (!target[part]) target[part] = {}
        target = target[part]
      }
      target[keys[0]] = value
    })
    if (cb) cb()
  } }
  function advance(ms) {
    const end = time + ms
    let safety = 100
    while (true) {
      const ordered = [...timers.entries()].filter(([, value]) => value.at <= end).sort((a,b) => a[1].at - b[1].at)
      if (!ordered.length) break
      if (!safety--) throw Error('Timer loop')
      const [id, entry] = ordered[0]
      timers.delete(id); time = entry.at; entry.fn()
    }
    time = end
  }
  page.onLoad(); page.onShow()
  return { page, app, queries, routes, messages, updates, advance, timers }
}
const evt = data => ({ currentTarget: { dataset: data } })
const rect = { left: 15, top: 360, width: 170, height: 220 }
let passes = 0
function test(name, fn) { fn(); passes++; process.stdout.write('PASS ' + name + '\n') }

test('series locks before query and keeps source coordinates throughout blur', () => {
  const t = setup()
  t.page.goSeries(evt({ series: 'EA' })); t.page.goSeries(evt({ series: 'MA' }))
  assert.equal(t.queries.length, 1)
  t.queries[0](rect)
  assert.equal(t.page.data.seriesFlight.phase, 'start')
  assert.equal(t.page.data.seriesFlight.contentStyle, 'width:170px;height:220px')
  t.page.onFlightImageReady()
  assert.equal(t.page.data.seriesFlight.phase, 'ready')
  t.advance(32); assert.equal(t.page.data.seriesFlight.phase, 'image-blur')
  t.advance(178); assert.equal(t.page.data.seriesFlight.phase, 'expand')
  assert.equal(t.page.data.seriesFlight.contentStyle, 'width:170px;height:220px')
  t.advance(310); assert.equal(t.page.data.seriesFlight.phase, 'handoff')
  assert.equal(t.page.data.activeTab, 1); assert.equal(t.page.data.list.length, 5)
  t.advance(300); assert.equal(t.page.data.seriesFlight, null); assert.equal(t.timers.size, 0)
})
test('missing rectangle falls back to requested series', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'MA' })); t.queries[0](null)
  assert.equal(t.page.data.list.length, 11); assert.equal(t.page._transitioning, false); assert.equal(t.timers.size, 0)
})
test('all six filter directions remount a fresh generation immediately, with no competing timer',()=>{
 for(const from of ['ALL','EA','MA'])for(const to of ['ALL','EA','MA']){if(from===to)continue;
 const t=setup();t.page.setData({activeTab:1,series:from,list:t.page._listForSeries(from)});const previous=t.page.data.listRun;
 t.page.selectSeries(evt({value:to}));assert.equal(t.page.data.listRun,previous+1);assert.equal(t.page.data.catalogAnimated,true);assert.equal(t.page.data.listVisible,true);assert.equal(t.page.data.list.length,to==='ALL'?16:to==='EA'?5:11);assert.equal(t.timers.size,0);
 t.page.selectSeries(evt({value:to}));assert.equal(t.page.data.listRun,previous+1);
 }
})
test('Hero series link never launches flight from an offscreen source card', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'EA' })); t.queries[0]({ ...rect, top: 1000 })
  assert.equal(t.page.data.activeTab, 1); assert.equal(t.page.data.seriesFlight, null)
  const q = setup(); q.page.goSeries(evt({ series: 'MA' })); q.queries[0]({ ...rect, top: -200 })
  assert.equal(q.page.data.activeTab, 1); assert.equal(q.page.data.seriesFlight, null)
})
test('late selector result after hide never revives overlay', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'EA' })); t.page.onHide()
  const count = t.updates.length
  t.queries[0](rect); t.advance(5000)
  assert.equal(t.updates.length, count); assert.equal(t.timers.size, 0)
  t.page.onShow(); assert.equal(t.page.data.seriesFlight, null)
})
test('rapid filter changes use only latest requested series', () => {
  const t = setup(); t.page.setTab(1, false)
  t.page.selectSeries(evt({ value: 'EA' })); t.advance(80)
  t.page.selectSeries(evt({ value: 'MA' })); t.advance(150)
  assert.equal(t.page.data.series, 'MA'); assert.equal(t.page.data.list.length, 11)
  assert.ok(t.page.data.list.every(x => x.series === 'MA'))
})
test('opening a machine sends exactly one real route with no intermediate CTA', () => {
  const t = setup()
  t.page.openMachine(evt({ id: machines[0].id })); t.page.openMachine(evt({ id: machines[1].id }))
  assert.equal(t.routes.length, 0); t.advance(120); assert.equal(t.routes.length, 1)
  assert.equal(t.routes[0].url, '/pages/configure/index?fromCatalog=1')
  assert.equal(t.app.globalData.selectedMachine.id, machines[0].id)
  t.routes[0].fail(); assert.equal(t.page.data.configTransition, false)
  assert.equal(t.page._routePending, false); assert.equal(t.app.globalData.selectedMachine, null)
  assert.equal(t.timers.size, 0)
})
test('late failure from earlier route cannot cancel a retry', () => {
  const t = setup(); t.page.openMachine(evt({ id: machines[0].id })); t.advance(120)
  const oldFail = t.routes[0].fail; oldFail()
  t.page.openMachine(evt({ id: machines[1].id })); oldFail()
  assert.equal(t.page.data.configTransition, true)
  t.advance(120); assert.equal(t.routes.length, 2)
  assert.equal(t.app.globalData.selectedMachine.id, machines[1].id)
})
test('hide before delayed route cancels navigation', () => {
  const t = setup(); t.page.openMachine(evt({ id: machines[0].id })); t.page.onHide(); t.advance(5000)
  assert.equal(t.routes.length, 0); assert.equal(t.timers.size, 0)
  assert.equal(t.app.globalData.selectedMachine, null)
  t.page.onShow(); assert.equal(t.page.data.configTransition, false)
})
test('hide during filtering settles correct list when shown', () => {
  const t = setup(); t.page.setTab(1, false); t.page.selectSeries(evt({ value: 'MA' })); t.page.onHide(); t.advance(5000)
  t.page.onShow(); assert.equal(t.page.data.series, 'MA'); assert.equal(t.page.data.listVisible, true); assert.equal(t.page.data.list.length, 11)
})
test('resize cancels a measured flight and settles chosen series', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'EA' })); t.queries[0](rect); t.page.onFlightImageReady(); t.advance(250)
  t.page.onResize(); assert.equal(t.page.data.seriesFlight, null); assert.equal(t.page.data.series, 'EA'); assert.equal(t.timers.size, 0)
})
test('tab animation never updates hidden or unloaded page', () => {
  const t = setup(); t.page.setTab(2, false); t.page.onUnload(); const count = t.updates.length; t.advance(2000)
  assert.equal(t.updates.length, count); assert.equal(t.timers.size, 0)
})
test('settings route does not change selected machine', () => {
  const t = setup(); t.app.globalData.selectedMachine = machines[3]; t.page.openSettings(); t.advance(120)
  assert.equal(t.routes[0].url, '/pages/settings/index'); assert.equal(t.app.globalData.selectedMachine.id, machines[3].id)
})
test('returning from config keeps selected series and scroll density', () => {
  const t = setup(); t.page.setTab(1, false); t.page.selectSeries(evt({ value: 'MA' })); t.advance(150)
  t.page.onShellScroll({ detail: { scrollTop: 240 } }); t.page.openMachine(evt({ id: t.page.data.list[0].id })); t.advance(120)
  t.page.onHide(); t.page.onShow()
  assert.equal(t.page.data.activeTab, 1); assert.equal(t.page.data.series, 'MA'); assert.equal(t.page.data.navDense, true)
  assert.equal(t.page.data.configTransition, false); assert.equal(t.timers.size, 0)
})
test('missing flight image fails open without blocking interaction', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'EA' })); t.queries[0](rect); t.page.onFlightImageError()
  assert.equal(t.page.data.series, 'EA'); assert.equal(t.page._transitioning, false); assert.equal(t.timers.size, 0)
})
test('image and query watchdogs settle rather than trapping user', () => {
  const t = setup(); t.page.goSeries(evt({ series: 'EA' })); t.queries[0](rect); t.advance(451)
  assert.equal(t.page.data.activeTab, 1); assert.equal(t.page.data.seriesFlight, null)
  const q = setup(); q.page.goSeries(evt({ series: 'MA' })); q.advance(601)
  assert.equal(q.page.data.series, 'MA'); assert.equal(q.timers.size, 0)
})

process.stdout.write(`${passes} catalog motion scenarios passed.\n`)
