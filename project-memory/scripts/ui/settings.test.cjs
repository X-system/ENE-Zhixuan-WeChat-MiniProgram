const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const source = fs.readFileSync(path.join(root, 'pages/settings/index.js'), 'utf8')

function setup(vibrate) {
  let definition, timerId = 0
  const timers = new Map(), backs = [], modals = []
  const storage = { 'ene-vibrate': vibrate }
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value },
    navigateBack: options => backs.push(options),
    showModal: options => modals.push(options)
  }
  vm.runInNewContext(source, {
    require: name => name.endsWith('/liquid-page') ? require(path.join(root, 'utils/liquid-page.js')) : name.endsWith('/layout') ? { getLayout: () => ({ contentTop: 100 }) } : { getGlassTier: api => { assert.equal(api, wx); return 'standard' } },
    getApp: () => ({ globalData: { layout: {} } }),
    Page: value => { definition = value },
    wx,
    setTimeout: fn => { timers.set(++timerId, fn); return timerId },
    clearTimeout: id => timers.delete(id)
  })
  const page = { ...definition, data: structuredClone(definition.data), setData(patch) { Object.assign(this.data, patch); if (patch.liquidNotice) modals.push(patch.liquidNotice) } }
  page.onLoad(); page.onShow()
  return { page, storage, backs, modals, runTimers() { for (const [id, fn] of [...timers]) { timers.delete(id); fn() } } }
}

{
  const t = setup(false)
  assert.equal(t.page.data.vibrate, false)
  assert.equal(t.page.data.glassTier, 'standard')
  t.page.toggle({ detail: { value: true } })
  assert.equal(t.storage['ene-vibrate'], true)
  assert.equal(t.page.data.vibrate, true)
  t.page.toggle({ detail: {} }); assert.equal(t.storage['ene-vibrate'], false)
}

{
  const t = setup(undefined)
  assert.equal(t.page.data.vibrate, true)
  for (const type of ['version', 'about', 'record', 'update']) t.page.notice({ currentTarget: { dataset: { type } } })
  assert.deepEqual(t.modals.map(modal => modal.title), ['当前版本', '关于', '更新记录', '检查更新'])
  assert.ok(t.modals.every(modal => modal.content.length > 10))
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

console.log('PASS settings preference storage, information dialogs and guarded back navigation')
