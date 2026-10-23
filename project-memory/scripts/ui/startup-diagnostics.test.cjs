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
  return { trace: context.module.exports, timers, saved, advance(ms) { time += ms },
    run(delay) { const timer = timers.find(t => t.delay === delay); assert.ok(timer, 'scheduled timer ' + delay); timer.fn() } }
}
{
  const t = setup(undefined, undefined)
  assert.doesNotThrow(() => { t.trace.mark('app:module'); t.trace.error('app:error', 'failure'); t.trace.watchdog() })
  assert.equal(t.trace.snapshot().entries.length, 2)
  t.run(0); t.run(6000)
  assert.equal(t.trace.snapshot().entries.at(-1).stage, 'startup:watchdog')
}
{
  const t = setup({ setStorageSync() { throw Error('storage unavailable') }, getDeviceInfo() { throw Error('unsupported') }, getAppBaseInfo() { throw Error('unsupported') } }, { log() { throw Error('console unavailable') } })
  assert.doesNotThrow(() => { for (let i = 0; i < 100; i++) t.trace.mark('stage:' + i); t.trace.watchdog(); t.trace.watchdog(); t.run(0); t.run(6000) })
  const s = t.trace.snapshot()
  assert.equal(s.build, 'PC-DIAG-02')
  assert.equal(s.entries.length, 40)
  assert.equal(s.entries[0].stage, 'stage:0')
  assert.equal(t.timers.filter(t => t.delay === 6000).length, 1)
  assert.equal(s.remote.state, 'unavailable')
  assert.equal(s.remote.delivery, 'unverified')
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
  t.run(0); t.run(6000)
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
  const writes = [], filters = []
  let managerCalls = 0
  const t = setup({ getRealtimeLogManager() { managerCalls++; return {
    setFilterMsg(filter) { filters.push(filter) }, info(label, value) { writes.push({ label, value }) }
  } } })
  t.trace.mark('app:module', { phone: '13800138000', cart: ['PRIVATE CART'] })
  t.trace.error('app:error', 'TypeError: test@example.com https://example.com/private?token=abcdef 13800138000\nPRIVATE SECOND LINE')
  assert.equal(managerCalls, 0, 'native logger acquisition must be deferred out of the startup stack')
  assert.equal(writes.length, 0)
  t.run(0)
  assert.equal(managerCalls, 1)
  assert.deepEqual(filters, ['ENE-PC-DIAG-02'])
  assert.equal(writes.length, 2)
  assert.equal(writes[0].label, 'ENE_STARTUP')
  assert.equal(writes[0].value.checkpoint.stage, 'app:module')
  assert.ok(writes[0].value.traceId)
  const s = t.trace.snapshot()
  assert.equal(s.remote.state, 'ready')
  assert.equal(s.remote.nativeWrites, 2)
  assert.equal(s.remote.delivery, 'unverified', 'native SDK acceptance never certifies server delivery')
  for (const row of writes) assert.ok(Buffer.byteLength(JSON.stringify(row)) < 5 * 1024)
  for (const secret of ['test@example.com', 'https://example.com', '13800138000', 'PRIVATE CART', 'PRIVATE SECOND LINE', 'abcdef']) assert.ok(!JSON.stringify(writes).includes(secret), secret)
  writes[0].value.checkpoint.stage = 'mutated by SDK'
  assert.equal(t.trace.snapshot().entries[0].stage, 'app:module')
}
{
  let count = 0
  const t = setup({ getRealtimeLogManager() { return { info() { count++ }, setFilterMsg() { throw Error('optional filter unavailable') } } } })
  for (let i = 0; i < 100; i++) t.trace.mark('stage:' + i)
  assert.equal(t.timers.length, 1, 'one pending flush coalesces early marks')
  t.run(0)
  assert.equal(count, 40, 'native writes remain bounded for the whole boot')
  t.trace.mark('stage:later')
  assert.equal(count, 40)
  assert.equal(t.trace.snapshot().remote.state, 'ready')
}
for (const api of [
  { getRealtimeLogManager() { throw Error('native unavailable') } },
  { getRealtimeLogManager() { return { info() { throw Error('bridge failure') } } } },
  { getRealtimeLogManager() { return null } }
]) {
  const t = setup(api)
  t.trace.mark('app:module')
  assert.doesNotThrow(() => t.run(0))
  assert.ok(['unavailable', 'write-failed'].includes(t.trace.snapshot().remote.state))
  const timerCount = t.timers.length
  for (let i = 0; i < 10; i++) assert.doesNotThrow(() => t.trace.mark('home:ready'))
  assert.equal(t.timers.length, timerCount, 'failed native logger does not loop or retry')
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
console.log('PASS local/native startup diagnostics: bounded redacted events, deferred bridge calls, no failure loops, unverified delivery and preserved business state')
