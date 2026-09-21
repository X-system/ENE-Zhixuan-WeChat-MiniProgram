const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

const root = path.resolve(__dirname, '../../..')
const machines = require(path.join(root, 'utils/data.js')).machines
const source = fs.readFileSync(path.join(root, 'pages/home/index.js'), 'utf8')
const event = dataset => ({ currentTarget: { dataset } })

function setup(seed = {}) {
  let definition, time = 0, nextTimer = 0
  const timers = new Map(), routes = [], toasts = [], modals = []
  const storage = { ...seed }
  const app = { globalData: { layout: {}, selectedMachine: null, shellTab: null } }
  const layout = { headerLeft: 12, headerRight: 108, headerTop: 50, contentTop: 100 }
  const wx = {
    getStorageSync: key => storage[key],
    setStorageSync: (key, value) => { storage[key] = value },
    getWindowInfo: () => ({ windowWidth: 375, windowHeight: 812 }),
    getMenuButtonBoundingClientRect: () => ({ top: 50, bottom: 82, left: 270, width: 90, height: 32 }),
    navigateTo: options => routes.push(options),
    showToast: options => toasts.push(options),
    showModal: options => modals.push(options),
    createSelectorQuery: () => ({ select() { return this }, boundingClientRect() { return this }, exec() {} })
  }
  vm.runInNewContext(source, {
    require: name => name.endsWith('/liquid-page') ? require(path.join(root, 'utils/liquid-page.js')) : name.endsWith('/data') ? { machines } :
      name.endsWith('/haptic') ? { tap() {} } :
      name.endsWith('/glass') ? { getGlassTier: () => 'lite' } : { getLayout: () => layout },
    getApp: () => app,
    Page: value => { definition = value },
    wx,
    setTimeout: (fn, delay) => { const id = ++nextTimer; timers.set(id, { at: time + delay, fn }); return id },
    clearTimeout: id => timers.delete(id),
    Math
  }, { filename: 'pages/home/index.js' })
  const page = { ...definition, data: structuredClone(definition.data), setData(patch, callback) {
    if (patch.liquidNotice) modals.push(patch.liquidNotice)
    Object.entries(patch).forEach(([key, value]) => {
      const parts = key.split('.')
      let target = this.data
      while (parts.length > 1) target = target[parts.shift()]
      target[parts[0]] = value
    })
    if (callback) callback()
  } }
  function advance(ms) {
    const end = time + ms
    while (true) {
      const due = [...timers].filter(([, timer]) => timer.at <= end).sort((a, b) => a[1].at - b[1].at)[0]
      if (!due) break
      timers.delete(due[0]); time = due[1].at; due[1].fn()
    }
    time = end
  }
  page.onLoad({}); page.onShow()
  return { page, app, storage, routes, toasts, modals, advance }
}

let passed = 0
function test(name, run) { run(); passed++; process.stdout.write(`PASS ${name}\n`) }

test('every WXML event resolves to a page method and required data keys remain attached', () => {
  for (const name of ['home', 'products', 'configure', 'cart', 'settings']) {
    const wxml = fs.readFileSync(path.join(root, `pages/${name}/index.wxml`), 'utf8')
    const js = fs.readFileSync(path.join(root, `pages/${name}/index.js`), 'utf8')
    const handlers = [...wxml.matchAll(/(?:bind|catch)[a-z]+=["']([A-Za-z_$][A-Za-z0-9_$]*)["']/g)].map(match => match[1])
    for (const handler of new Set(handlers)) {
      assert.match(js, new RegExp(`(?:^|[,\\n]\\s*)${handler}\\s*\\(`, 'm'), `${name}.${handler} is bound but missing`)
    }
  }
  const wxml = fs.readFileSync(path.join(root, 'pages/home/index.wxml'), 'utf8')
  for (const contract of [
    /data-index="[0-3]"\s+bindtap="navTap"/,
    /data-value="EA"\s+bindtap="selectSeries"/,
    /data-series="EA"\s+bindtap="goSeries"/,
    /data-id="\{\{item\.id\}\}"\s+bindtap="openMachine"/,
    /data-key="\{\{item\.key\}\}"\s+bindtap="openCartItem"/,
    /data-key="\{\{item\.key\}\}"\s+data-delta="-1"\s+catchtap="changeQuantity"/,
    /data-type="orders"\s+bindtap="mineAction"/,
    /data-type="service"\s+bindtap="mineAction"/
  ]) assert.match(wxml, contract)
})

test('home cart reloads, decorates, updates, clamps and deletes by stable key', () => {
  const cart = [
    { key: 'first', machine: machines[0], materials: ['PP', 'PE'], other: '试样', quantity: 2 },
    { key: 'second', machine: machines[1], materials: [], other: '', quantity: 1 }
  ]
  const t = setup({ 'ene-cart': cart })
  assert.equal(t.page.data.cart.length, 2)
  assert.equal(t.page.data.cart[0].materialsText, 'PP、PE、试样')
  t.page.changeQuantity(event({ key: 'first', delta: -1 }))
  t.page.changeQuantity(event({ key: 'first', delta: -1 }))
  assert.equal(t.storage['ene-cart'][0].quantity, 1)
  t.page.deleteCartItem(event({ key: 'first' }))
  assert.equal(t.storage['ene-cart'].length, 1)
  assert.equal(t.storage['ene-cart'][0].key, 'second')
  assert.equal(t.page.data.cart[0].key, 'second')
})

test('home cart edit keeps the key and machine through the guarded configure route', () => {
  const key = 'EA 68|25|日用品|PP|'
  const t = setup({ 'ene-cart': [{ key, machine: machines[0], materials: ['PP'], quantity: 1 }] })
  t.page.openCartItem(event({ key })); t.page.openCartItem(event({ key }))
  assert.equal(t.routes.length, 0)
  t.advance(120)
  assert.equal(t.routes.length, 1)
  assert.equal(t.routes[0].url, '/pages/configure/index?fromCatalog=1&editKey=' + encodeURIComponent(key))
  assert.equal(t.app.globalData.selectedMachine.id, machines[0].id)
  t.routes[0].fail()
  assert.equal(t.app.globalData.selectedMachine, null)
  assert.equal(t.page.data.configTransition, false)
})

test('local login validates phone, persists ene-user and restores it on show', () => {
  const t = setup()
  t.page.openLogin(); assert.equal(t.page.data.loginOpen, true)
  t.page.login(); assert.equal(t.toasts.at(-1).title, '请输入手机号')
  t.page.inputPhone({ detail: { value: '13800138000' } })
  t.page.inputCode({ detail: { value: '2468' } })
  t.page.login()
  assert.equal(t.storage['ene-user'].phone, '13800138000')
  assert.equal(t.storage['ene-user'].local, true)
  assert.equal(t.page.data.loginOpen, false)
  assert.equal(t.toasts.at(-1).title, '已登录')
  t.page.setData({ user: null }); t.page.onShow()
  assert.equal(t.page.data.user.phone, '13800138000')
})

test('mine actions and checkout keep the established no-backend dialogs', () => {
  const t = setup()
  t.page.mineAction(event({ type: 'orders' }))
  t.page.mineAction(event({ type: 'service' }))
  t.page.checkout()
  assert.deepEqual(t.modals.map(modal => modal.title), ['我的订单', '申请售后', '敬请期待'])
  assert.match(t.modals[0].content, /订单后台正在接入/)
  assert.match(t.modals[1].content, /售后服务系统正在接入/)
  assert.match(t.modals[2].content, /当前选配方案已保存在本机/)
  t.page.closeLiquidNotice(); assert.equal(t.page.data.liquidNotice, null)
})

process.stdout.write(`${passed} home shell function scenarios passed.\n`)
