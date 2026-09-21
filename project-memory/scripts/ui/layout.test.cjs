const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const code = fs.readFileSync(path.resolve(__dirname, '../../../utils/layout.js'), 'utf8')
function layout(wx) {
  const context = { wx, module: { exports: {} } }
  vm.runInNewContext(code, context)
  return context.module.exports.getLayout()
}
let passed = 0
for (const width of [320, 375, 393, 768]) {
  const capsule = { left: width - 101, top: 54, width: 87, height: 32 }
  const actual = layout({ getWindowInfo: () => ({ windowWidth: width, statusBarHeight: 44 }), getMenuButtonBoundingClientRect: () => capsule })
  assert.equal(width - actual.headerRight, capsule.left - 10)
  assert.equal(actual.headerTop, 54)
  assert.equal(actual.contentTop, 100)
  assert.ok(width - actual.headerRight - actual.headerLeft > 180)
  passed++
}
const fallback = layout({ getSystemInfoSync: () => ({ windowWidth: 375, statusBarHeight: 0 }), getMenuButtonBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) })
assert.equal(fallback.statusBarHeight, 0)
assert.equal(fallback.headerTop, 6)
assert.ok(fallback.headerRight >= 100)
passed++
const throws = () => { throw Error('API unavailable') }
const independent = layout({ getWindowInfo: throws, getMenuButtonBoundingClientRect: () => ({ left: 275, top: 52, width: 87, height: 32 }) })
assert.equal(independent.headerTop, 52)
assert.equal(independent.headerRight, 110)
passed++
const missing = layout({ getWindowInfo: () => null, getMenuButtonBoundingClientRect: throws })
assert.ok(Object.values(missing).every(value => typeof value === 'boolean' || Number.isFinite(value)))
passed++
console.log(`${passed} header layout boundary scenarios passed; no real-device rendering is claimed.`)

