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
  assert.equal(subject._dpr, 1.5, 'page must cap DPR to protect the WebGL memory budget')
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
  animation._motion = { from: 0, to: 2, x: 60, targetX: 230, y: 12, lift: .5, start: Date.now() - 500 }
  animation.requestFrame()
  assert.equal(animation._frame, 77)
  callback()
  assert.equal(animation._active, 2)
  assert.equal(animation._press, 0)
  assert.equal(animation._motion, null)
  assert.equal(animation._renderer.renderCalls.length, 1)
  assert.equal(animation._renderer.renderCalls[0].active, 2)

  // A tap must blend back into the resting pill while travelling, not linger
  // as a raised lens after reaching the destination. Exercise the real RAF.
  const clock = Date.now
  let time = 10000
  Date.now = () => time
  try {
    animation._active = 0
    animation._lensX = 60
    animation._lift = 0
    animation.settleTab(3)
    const target = animation._motion.targetX
    time += 140
    callback()
    assert.ok(animation._lift < .6 && animation._lift > .3, 'glass must already be recovering halfway through a tap')
    time += 110
    callback()
    assert.ok(Math.abs(animation._lensX - target) < 9, 'tap must nearly arrive by 250ms')
    assert.ok(animation._lift < .05, 'no glass hover when the tap arrives')
    time += 30
    callback()
    assert.equal(animation._motion, null)
    assert.equal(animation._lift, 0)
    assert.equal(animation._frame, null, 'resting navigation must stop rendering')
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
  drag.onNavMove({touches: [{clientX: 270, clientY: 680}]})
  assert.equal(drag._lensX, 270)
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
