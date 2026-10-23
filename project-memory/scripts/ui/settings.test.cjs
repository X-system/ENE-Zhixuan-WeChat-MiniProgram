const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const source = fs.readFileSync(path.join(root, 'pages/settings/index.js'), 'utf8')

function setup(vibrate, reducedMotion = false) {
  let definition, timerId = 0
  const timers = new Map(), backs = [], modals = [], routes = []
  const storage = { 'ene-vibrate': vibrate, 'ene-reduced-motion': reducedMotion }
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value },
    navigateBack: options => backs.push(options),
    reLaunch: options => routes.push(options),
    showModal: options => modals.push(options)
  }
  vm.runInNewContext(source, {
    require: name => name.endsWith('/layout') ? { getLayout: () => ({ contentTop: 100 }) } : { getGlassTier: api => { assert.equal(api, wx); return 'standard' } },
    getApp: () => ({ globalData: { layout: {} } }),
    Page: value => { definition = value },
    wx,
    setTimeout: fn => { timers.set(++timerId, fn); return timerId },
    clearTimeout: id => timers.delete(id)
  })
  const page = { ...definition, data: structuredClone(definition.data), setData(patch) { Object.assign(this.data, patch) } }
  page.onLoad(); page.onShow()
  return { page, storage, backs, modals, routes, runTimers() { for (const [id, fn] of [...timers]) { timers.delete(id); fn() } } }
}

{
  const t = setup(false)
  assert.equal(t.page.data.vibrate, false)
  assert.equal(t.page.data.glassTier, 'standard')
  t.page.toggle({ detail: { value: true } })
  assert.equal(t.storage['ene-vibrate'], true)
  assert.equal(t.page.data.vibrate, true)
}

{
  const t = setup(undefined)
  assert.equal(t.page.data.vibrate, true)
  for (const type of ['version', 'about', 'record', 'update']) t.page.notice({ currentTarget: { dataset: { type } } })
  assert.deepEqual(t.modals.map(modal => modal.title), ['当前版本', '关于', '更新记录', '检查更新'])
  assert.ok(t.modals.every(modal => modal.showCancel === false && modal.content.length > 10))
}

{
  const t = setup(true)
  t.page.back(); t.page.back(); t.runTimers()
  assert.equal(t.backs.length, 1)
  assert.equal(t.page.data.leaving, true)
  t.backs[0].fail()
  assert.equal(t.page.data.leaving, false)
  t.page.back(); t.runTimers()
  assert.equal(t.backs.length, 2)
}

{
  const t = setup(false, true)
  assert.equal(t.page.data.reducedMotion, true)
  t.page.toggleMotion({detail:{value:false}})
  assert.equal(t.storage['ene-reduced-motion'], false)
  assert.equal(t.page.data.vibrate, false, 'motion preference must not alter touch preference')
  t.page.toggle({detail:{value:true}})
  assert.equal(t.storage['ene-reduced-motion'], false, 'touch preference must not alter motion preference')
  t.page.onDockChange({detail:{index:2}})
  t.page.onDockChange({detail:{index:1}})
  assert.equal(t.routes.length, 1, 'rapid dock taps must not open multiple routes')
  assert.equal(t.routes[0].url, '/pages/home/index?tab=2')
  t.routes[0].fail()
  assert.equal(t.page.data.leaving, false, 'failed route must remain usable')
  t.page.onHide()
  t.page.onDockChange({detail:{index:0}})
  assert.equal(t.routes.length, 1, 'hidden page cannot route')
}

console.log('PASS settings independent touch/motion storage, information dialogs, guarded back/dock routing and failure recovery')
