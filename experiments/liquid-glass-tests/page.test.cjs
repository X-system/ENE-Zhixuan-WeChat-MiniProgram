'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')

let definition = null
global.Page = value => { definition = value }
global.wx = {
  getWindowInfo: () => ({
    windowWidth: 375,
    windowHeight: 844,
    screenHeight: 844,
    statusBarHeight: 47,
    pixelRatio: 3,
    safeArea: { bottom: 810 }
  }),
  getMenuButtonBoundingClientRect: () => ({ top: 54, height: 32, left: 281 })
}

require(path.resolve(__dirname, '../liquid-glass-miniprogram/pages/glass-lab/index.js'))
assert.ok(definition, 'Page definition was not registered')

function page() {
  const instance = Object.assign({}, definition)
  instance.data = JSON.parse(JSON.stringify(definition.data))
  instance.setData = function setData(patch, done) {
    Object.assign(this.data, patch)
    if (done) done()
  }
  return instance
}

function run() {
  const subject = page()
  subject.onLoad()
  assert.equal(subject._width, 375)
  assert.equal(subject._dpr, 3, 'navigation must use native device DPR')
  assert.equal(subject._navY, subject.data.stageHeight - 34 - 76)
  assert.equal(subject._scrollY, 0)

  let requested = 0
  subject.requestFrame = () => { requested += 1 }
  subject.data.ready = true
  subject._height = 600
  subject.onSceneStart({ touches: [{ clientY: 300 }] })
  subject.onSceneMove({ touches: [{ clientY: -1000 }] })
  assert.equal(subject._scrollY, 1000, 'drag must clamp to sceneHeight-stageHeight')
  subject.onSceneMove({ touches: [{ clientY: 2000 }] })
  assert.equal(subject._scrollY, 0, 'drag must not scroll above the scene')
  assert.equal(requested, 2)
  subject.onSceneEnd()
  assert.equal(subject._drag, null)

  subject._active = 0.4
  subject.selectTab({ currentTarget: { dataset: { index: '3' } } })
  assert.equal(subject.data.selected, 3)
  assert.deepEqual({ from: subject._motion.from, to: subject._motion.to }, { from: 0.4, to: 3 })
  const validMotion = subject._motion
  subject.selectTab({ currentTarget: { dataset: { index: '9' } } })
  assert.equal(subject._motion, validMotion, 'invalid tab selection must be ignored')

  let uploaded = 0
  subject.uploadScene = () => { uploaded += 1 }
  subject._scrollY = 41
  subject.changeMode({ currentTarget: { dataset: { mode: 'grid' } } })
  assert.equal(subject.data.mode, 'grid')
  assert.equal(subject._scrollY, 0)
  assert.equal(uploaded, 1)
  subject.changeMode({ currentTarget: { dataset: { mode: 'bogus' } } })
  assert.equal(uploaded, 1)

  const animation = page()
  animation.onLoad()
  animation.data.ready = true
  animation._hidden = false
  animation._renderer = { renderCalls: [], render(state) { this.renderCalls.push(state); return true } }
  let callback = null
  let cancelled = null
  animation._canvas = {
    requestAnimationFrame(fn) { callback = fn; return 77 },
    cancelAnimationFrame(id) { cancelled = id }
  }
  animation._motion = { from: 0, to: 2, x: 60, targetX: 228.625, y: 12, lift: .5, travel: 220, releaseAt: Date.now() - 400, start: Date.now() - 500 }
  animation.requestFrame()
  assert.equal(animation._frame, 77)
  callback()
  assert.equal(animation._active, 2)
  assert.equal(animation._press, 0)
  assert.equal(animation._motion, null)
  assert.equal(animation._renderer.renderCalls.length, 1)
  assert.equal(animation._renderer.renderCalls[0].active, 2)

  // Real RAF: touch-down moves on first frame, touch-up does not restart,
  // arrival retains glass briefly, then rests without a perpetual render loop.
  const clock = Date.now
  let time = 10000
  Date.now = () => time
  try {
    animation._active = 0; animation.data.selected = 0
    animation._lensX = 64.125; animation._lift = 0
    const from = animation._lensX
    animation.onNavStart({touches:[{clientX:316,clientY:700}]})
    const started = animation._motion.start
    time += 16; callback()
    assert.ok(animation._lensX > from + 30, 'first frame must move before finger release')
    assert.equal(animation.data.selected, 0, 'touch-down previews, release commits')
    time += 34; callback(); animation.onNavEnd()
    assert.equal(animation._motion.start, started, 'release must not restart travel')
    assert.equal(animation.data.selected, 3)
    time = started + 200; callback()
    assert.equal(animation._lensX, animation._motion.targetX)
    assert.equal(animation._lift, 1, 'glass must arrive before shrinking')
    time += 20; callback(); assert.equal(animation._lift, 1)
    time += 160; callback(); assert.ok(animation._lift > .4 && animation._lift < .6)
    time += 150; callback()
    assert.equal(animation._motion, null); assert.equal(animation._lift, 0)
    assert.ok(animation._rebound, 'recovery must start a short resting-shape rebound')
    time += 80; callback()
    assert.equal(animation._lift, 0, 'squash must not re-lift the glass')
    assert.equal(animation._squash, .55, 'compression must be smaller and slower')
    time += 130; callback()
    assert.ok(animation._squash > .25 && animation._squash < .3, 'recovery must be slow and not overshoot')
    time += 130; callback()
    assert.equal(animation._squash, 0)
    assert.equal(animation._rebound, null)
    assert.equal(animation._frame, null, 'rest must stop RAF')

    animation.onNavStart({touches:[{clientX:58,clientY:700}]})
    time += 500; callback()
    assert.equal(animation._lift, 1, 'holding keeps glass lifted')
    animation.onNavCancel(); time += 750; callback()
    assert.equal(animation.data.selected, 3, 'cancel restores original selection')
    assert.equal(animation._motion, null)
  } finally { Date.now = clock }

  animation.requestFrame()
  assert.equal(animation._frame, 77)
  animation.onHide()
  assert.equal(cancelled, 77)
  assert.equal(animation._frame, null)
  assert.equal(animation._hidden, true)
  assert.equal(animation._active, animation.data.selected)
  let showRequested = 0
  animation.requestFrame = () => { showRequested += 1 }
  animation.onShow()
  assert.equal(showRequested, 1)

  const failed = page()
  failed.onLoad()
  let disposed = 0
  failed._renderer = { dispose() { disposed += 1 } }
  failed._frame = null
  failed._motion = { from: 0, to: 1, start: 0 }
  failed._drag = { y: 2, scroll: 0 }
  const oldGeneration = failed._generation
  failed.fail('x'.repeat(300))
  assert.equal(disposed, 1)
  assert.equal(failed._renderer, null)
  assert.equal(failed.data.ready, false)
  assert.equal(failed.data.error.length, 180)
  assert.equal(failed._generation, oldGeneration + 1)
  assert.equal(failed._motion, null)
  assert.equal(failed._drag, null)

  const unloaded = page()
  unloaded.onLoad()
  let unloadDisposed = 0
  unloaded._renderer = { dispose() { unloadDisposed += 1 } }
  unloaded._canvas = {}
  unloaded._scene = {}
  unloaded._image = { onload() {}, onerror() {} }
  const unloadGeneration = unloaded._generation
  unloaded.onUnload()
  assert.equal(unloadDisposed, 1)
  assert.equal(unloaded._destroyed, true)
  assert.equal(unloaded._generation, unloadGeneration + 1)
  assert.equal(unloaded._renderer, null)
  assert.equal(unloaded._canvas, null)
  assert.equal(unloaded._scene, null)
  assert.equal(unloaded._image, null)

  // A held lens follows touch continuously; release commits once, cancel restores.
  const drag = page()
  drag.onLoad()
  drag.data.ready = true
  drag.requestFrame = () => {}
  drag.onNavStart({touches: [{clientX: drag._lensX, clientY: 700}]})
  drag.onNavMove({touches: [{clientX: 260, clientY: 680}]})
  assert.equal(drag._lensX, 260)
  assert.equal(drag._lensDY, 0)
  assert.equal(drag.data.selected, 0, 'dragging must not repeatedly commit tabs')
  drag.onNavEnd()
  assert.equal(drag.data.selected, 2)
  assert.equal(drag._navGesture, null)
  const releaseMotion = drag._motion
  drag.selectTab({currentTarget: {dataset: {index: 0}}})
  assert.equal(drag._motion, releaseMotion, 'synthetic tap following touchend must not double switch')
  drag.onNavStart({touches: [{clientX: 230, clientY: 700}]})
  drag.onNavMove({touches: [{clientX: 35, clientY: 800}]})
  assert.equal(drag._lensDY, 0, 'vertical displacement must stay locked')
  drag.onNavCancel()
  assert.equal(drag.data.selected, 2)
  drag.onNavStart({touches: [{clientX: 230, clientY: 700}]})
  drag.onHide()
  assert.equal(drag._navGesture, null)
  assert.equal(drag._lift, 0)

  console.log('PASS page layout/gesture/motion/error/unload lifecycle checks')
}

run()

