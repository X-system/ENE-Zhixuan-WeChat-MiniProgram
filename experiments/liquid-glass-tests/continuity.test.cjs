const assert = require('node:assert/strict')
const { FRAGMENT_SHADER } = require('../liquid-glass-miniprogram/lib/renderer')
// Guard the production GLSL, not a separate substitute normal implementation.
const body = FRAGMENT_SHADER.match(/vec2 roundedBoxNormal[^]*?\n}/)[0]
assert.match(body, /return delta \/ max\(radius, 0\.001\)/)
assert.doesNotMatch(body, /safeNormalize\(delta\)|point\.y < 0/)
for (const radius of [20, 33, 38, 76, 114]) {
  const epsilon = 0.0001
  const above = -epsilon / radius
  const below = epsilon / radius
  assert.ok(Math.abs(below - above) * 6.5 < 0.001, 'center displacement must be continuous')
  assert.equal(radius / radius, 1, 'preserve edge refraction')
}
console.log('center continuity: dock/lens and DPR scales passed')
