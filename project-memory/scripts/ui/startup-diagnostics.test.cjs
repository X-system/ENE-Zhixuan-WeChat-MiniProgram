const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.resolve(__dirname, '../../..')
const source = fs.readFileSync(path.join(root, 'utils/startup-diagnostics.js'), 'utf8')
function setup(api, output = { log() {} }) {
  const timers = [], saved = []
  let time = 1000
  const context = { module: { exports: {} }, Date: { now: () => time }, console: output,
    setTimeout(fn, delay) { timers.push({ fn, delay }); return timers.length } }
  if (api !== undefined) context.wx = api
  vm.runInNewContext(source, context)
  return { trace: context.module.exports, timers, saved, advance(ms) { time += ms } }
}
{
  const t = setup(undefined, undefined)
  assert.doesNotThrow(() => { t.trace.mark('app:module'); t.trace.error('app:error', 'failure'); t.trace.watchdog() })
  assert.equal(t.trace.snapshot().entries.length, 2)
  t.timers[0].fn()
  assert.equal(t.trace.snapshot().entries.at(-1).stage, 'startup:watchdog')
}
{
  const t = setup({ setStorageSync() { throw Error('storage unavailable') }, getDeviceInfo() { throw Error('unsupported') }, getAppBaseInfo() { throw Error('unsupported') } }, { log() { throw Error('console unavailable') } })
  assert.doesNotThrow(() => { for (let i = 0; i < 100; i++) t.trace.mark('stage:' + i); t.trace.watchdog(); t.trace.watchdog(); t.timers[0].fn() })
  const s = t.trace.snapshot()
  assert.equal(s.build, 'PC-DIAG-01')
  assert.equal(s.entries.length, 40)
  assert.equal(s.entries[0].stage, 'stage:0')
  assert.equal(t.timers.length, 1)
  assert.equal(t.timers[0].delay, 6000)
  assert.equal(s.entries.at(-1).stage, 'app:environment')
  s.entries[0].stage = 'changed'
  assert.equal(t.trace.snapshot().entries[0].stage, 'stage:0')
}
{
  const writes = [], reads = []
  const api = { setStorageSync(key, value) { writes.push({ key, value }) },
    getDeviceInfo() { reads.push('device'); return { platform: 'windows', model: 'PRIVATE MODEL' } },
    getAppBaseInfo() { reads.push('base'); return { version: '4.1.2', SDKVersion: '3.8.0', user: 'PRIVATE USER' } } }
  const t = setup(api)
  t.trace.mark('home:load', { phone: '13800138000', cart: [{ customer: 'PRIVATE CUSTOMER' }], material: 'PRIVATE MATERIAL' })
  t.advance(25)
  t.trace.error('app:error', 'TypeError at https://example.com/?phone=13800138000\nPRIVATE SECOND LINE')
  assert.equal(t.trace.snapshot().entries.at(-1).ms, 25)
  assert.equal(writes.length, 0, 'early checkpoints remain in-memory and console only')
  t.trace.watchdog()
  assert.equal(reads.length, 0, 'extra platform API reads must not precede first paint')
  t.timers[0].fn()
  assert.equal(writes.length, 1, 'one deferred bounded snapshot is persisted after the watchdog')
  const serialized = JSON.stringify(writes)
  for (const privateValue of ['13800138000', 'PRIVATE CUSTOMER', 'PRIVATE MATERIAL', 'PRIVATE SECOND LINE', 'PRIVATE USER', 'PRIVATE MODEL']) assert.ok(!serialized.includes(privateValue))
  assert.ok(writes.every(w => w.key === 'ene-startup-diagnostics-v1'))
  assert.equal(t.trace.snapshot().entries.at(-1).platform, 'windows')
  assert.equal(t.trace.snapshot().entries.at(-1).version, '4.1.2')
  assert.equal(t.trace.snapshot().entries.at(-1).SDKVersion, '3.8.0')
  assert.doesNotThrow(() => t.trace.mark('bad-details', Object.defineProperty({}, 'platform', { get() { throw Error('getter') } })))
}
{
  const t = setup({ setStorageSync() {} }), cart = [{ key: 'keep-business-data' }], layout = { windowWidth: 393 }
  let app
  vm.runInNewContext(fs.readFileSync(path.join(root, 'app.js'), 'utf8'), {
    require(name) { return name.endsWith('/startup-diagnostics') ? t.trace : { getLayout: () => layout } },
    App(value) { app = value }, wx: { getStorageSync: () => cart }
  })
  assert.equal(app.globalData.layout, layout)
  assert.equal(app.globalData.version, '0.0.6-dev')
  app.onLaunch(); app.onShow(); app.onError('TypeError: unsupported API'); app.onUnhandledRejection({ reason: 'Error: test' })
  assert.equal(app.globalData.cart, cart)
  assert.equal(app.globalData.selectedMachine, null)
  const stages = app.getStartupDiagnostics().entries.map(x => x.stage)
  assert.deepEqual(Array.from(stages.slice(0, 4)), ['app:module', 'app:layout-ready', 'app:launch', 'app:launch-ready'])
  assert.ok(stages.includes('app:error') && stages.includes('app:rejection'))
  assert.ok(!JSON.stringify(app.getStartupDiagnostics()).includes('keep-business-data'))
}
console.log('PASS startup diagnostics tolerate missing/throwing APIs, bound/redact local traces, defer device reads and preserve app business state')
