'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')

const rendererPath = path.resolve(__dirname, '../../../utils/liquid-renderer.js')
const { createRenderer } = require(rendererPath)

function makeFakeGl() {
  let nextId = 1
  const live = {
    texture: new Set(),
    framebuffer: new Set(),
    buffer: new Set(),
    program: new Set(),
    shader: new Set()
  }
  const deleted = {
    texture: [], framebuffer: [], buffer: [], program: [], shader: []
  }
  const texImageEvents = []
  const drawEvents = []

  function create(kind) {
    const value = { kind, id: nextId++ }
    live[kind].add(value)
    return value
  }
  function remove(kind, value) {
    if (!value) return
    live[kind].delete(value)
    deleted[kind].push(value)
  }

  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    HIGH_FLOAT: 0x8df2,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    FLOAT: 0x1406,
    TEXTURE_2D: 0x0de1,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    LINEAR: 0x2601,
    CLAMP_TO_EDGE: 0x812f,
    RGBA: 0x1908,
    UNSIGNED_BYTE: 0x1401,
    FRAMEBUFFER: 0x8d40,
    COLOR_ATTACHMENT0: 0x8ce0,
    FRAMEBUFFER_COMPLETE: 0x8cd5,
    TEXTURE0: 0x84c0,
    TRIANGLES: 0x0004,
    BLEND: 0x0be2,
    SCISSOR_TEST: 0x0c11,
    COLOR_BUFFER_BIT: 0x4000,
    UNPACK_FLIP_Y_WEBGL: 0x9240,
    MAX_TEXTURE_SIZE: 0x0d33,
    NO_ERROR: 0,
    getParameter(parameter) { return parameter === 0x0d33 ? 4096 : 0 },
    getError: () => 0,
    createShader: () => create('shader'),
    shaderSource(shader, source) { shader.source = source },
    compileShader(shader) { shader.compiled = true },
    getShaderParameter: () => true,
    getShaderPrecisionFormat: () => ({ precision: 23 }),
    deleteShader: shader => remove('shader', shader),
    createProgram: () => create('program'),
    attachShader() {},
    linkProgram(program) { program.linked = true },
    getProgramParameter: () => true,
    deleteProgram: program => remove('program', program),
    createBuffer: () => create('buffer'),
    bindBuffer() {},
    bufferData() {},
    deleteBuffer: buffer => remove('buffer', buffer),
    getAttribLocation: () => 0,
    getUniformLocation: (_program, name) => name,
    createTexture: () => create('texture'),
    bindTexture() {},
    texParameteri() {},
    texImage2D(...args) {
      const data = args[8]
      texImageEvents.push({ width: args[3], height: args[4], data })
    },
    pixelStorei() {},
    deleteTexture: texture => remove('texture', texture),
    createFramebuffer: () => create('framebuffer'),
    bindFramebuffer() {},
    framebufferTexture2D() {},
    checkFramebufferStatus: () => 0x8cd5,
    deleteFramebuffer: framebuffer => remove('framebuffer', framebuffer),
    useProgram() {},
    enableVertexAttribArray() {},
    vertexAttribPointer() {},
    disable() {},
    enable() {},
    scissor() {},
    clearColor() {},
    clear() {},
    viewport() {},
    activeTexture() {},
    uniform1i() {},
    uniform1f() {},
    uniform2f() {},
    uniform4f() {},
    drawArrays(mode, first, count) { drawEvents.push({ mode, first, count }) },
    isContextLost: () => false,
    live,
    deleted,
    texImageEvents,
    drawEvents
  }
  return gl
}

function makeBackdrop(seed) {
  const width = 12
  const height = 40
  const data = new Uint8Array(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const offset = (y * width + x) * 4
      data[offset] = (x * 17 + seed) & 255
      data[offset + 1] = (y * 11 + seed * 3) & 255
      data[offset + 2] = ((x + y) * 7 + seed * 5) & 255
      data[offset + 3] = 255
    }
  }
  return { width, height, logicalWidth: 12, logicalHeight: 80, data }
}

function liveCount(gl) {
  return Object.fromEntries(Object.entries(gl.live).map(([kind, values]) => [kind, values.size]))
}

function run() {
  const gl = makeFakeGl()
  const listeners = new Map()
  const canvas = {
    width: 0,
    height: 0,
    getContext: name => name === 'webgl' ? gl : null,
    addEventListener(name, fn) { listeners.set(name, fn) },
    removeEventListener(name, fn) {
      if (listeners.get(name) === fn) listeners.delete(name)
    }
  }

  const renderer = createRenderer(canvas, { width: 12, height: 20, dpr: 1 })
  assert.deepEqual([canvas.width, canvas.height], [12, 20])
  assert.equal(listeners.size, 2, 'context lifecycle listeners must be installed')

  const first = makeBackdrop(7)
  assert.equal(renderer.setBackdrop(first), true)
  assert.equal(renderer.render({ scrollY: 6, active: 0, press: 0, padding: 2, radius: 4, count: 4 }), true)
  assert.equal(gl.drawEvents.length, 5, 'one render must issue background, dock copy/effect, screen copy and lens draws')

  const afterFirstRender = gl.texImageEvents.length
  assert.equal(renderer.render({ scrollY: 6, active: 3, press: 0.5, padding: 2, radius: 4, count: 4 }), true)
  assert.equal(gl.texImageEvents.length, afterFirstRender, 'render-only state changes must not upload textures')

  assert.equal(renderer.render({ scrollY: 7, active: 1.5, press: 0, padding: 2, radius: 4, count: 4 }), true)
  assert.equal(gl.texImageEvents.length, afterFirstRender, 'scroll must remain a GPU UV transform without texture uploads')

  const second = makeBackdrop(91)
  const beforeReplacement = gl.texImageEvents.length
  assert.equal(renderer.setBackdrop(second), true)
  assert.equal(renderer.render({ scrollY: 7, active: 2, press: 0, padding: 2, radius: 4, count: 4 }), true)
  assert.equal(gl.texImageEvents.length, beforeReplacement + 1, 'a new backdrop must upload exactly one source texture')

  assert.equal(renderer.resize(15, 24, 2), true)
  assert.deepEqual([canvas.width, canvas.height], [30, 48])
  renderer.dispose()
  assert.deepEqual(liveCount(gl), { texture: 0, framebuffer: 0, buffer: 0, program: 0, shader: 0 })
  assert.equal(listeners.size, 0, 'dispose must remove context lifecycle listeners')
  assert.equal(renderer.render({}), false)
  assert.equal(renderer.resize(10, 10, 1), false)
  assert.throws(() => renderer.setBackdrop(first), /renderer is unavailable/)
  renderer.dispose()

  console.log('PASS renderer lifecycle/cache/resource checks')
}

run()

// Regression for the actual NAV production port: shaders, lifecycle and shared page scope.
const fs = require('node:fs')
const vm = require('node:vm')
const { FRAGMENT_SHADER } = require(rendererPath)
assert.match(FRAGMENT_SHADER, /return delta \/ max\(radius, 0\.001\)/)
const root = path.resolve(__dirname, '../../..')
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
for (const page of ['home','products','cart','configure','settings']) {
 const json = JSON.parse(read('pages/'+page+'/index.json'))
 assert.equal(json.usingComponents['liquid-engine'], '/components/liquid-engine/index')
 assert.equal(json.usingComponents['liquid-surface'], '/components/liquid-surface/index')
 const wxml = read('pages/'+page+'/index.wxml')
 assert.equal((wxml.match(/<liquid-engine\b/g)||[]).length,1)
 if (['home','products','cart'].includes(page)) {
  assert.equal((wxml.match(/<liquid-nav-glass\b/g)||[]).length,1)
  assert.match(wxml,/bindtouchcancel="navTouchEnd"/)
 }
}
const {withLiquidPage,attach,detach,refresh} = require(path.join(root,'utils/liquid-page.js'))
let paints=0,paused=0,resumed=0,callback=0,original=0
const def=withLiquidPage({data:{value:0},onLoad(){original++}})
const page={...def,data:{...def.data},setData(patch,cb){Object.assign(this.data,patch);if(cb)cb()}}
page.onLoad();assert.equal(original,1)
const engine={requestPaint(){paints++},pause(){paused++},resume(){resumed++}}
attach(page.data.liquidPageId,engine)
page.setData({value:4},()=>callback++);assert.equal(callback,1);assert.equal(page.data.value,4)
const before=paints;page.onShellScroll();assert.equal(paints,before+1)
page.onHide();assert.equal(paused,1);page.onShow();assert.equal(resumed,1)
page.onUnload();const after=paints;refresh(page.data.liquidPageId,100);assert.equal(paints,after)
let surface
vm.runInNewContext(read('components/liquid-surface/index.js'),{
 require:()=>({refresh(){}}),Component:x=>surface=x,Number,Boolean,String,Math
})
const lens={...surface.methods,properties:{activeIndex:0,pressedIndex:-1,count:4,kind:'floating',radius:999,scope:0,enabled:true}}
surface.lifetimes.ready.call(lens)
lens.properties.activeIndex=3
const positions=Array.from({length:45},(_,i)=>lens.state(i*16+100).active)
assert.ok(positions[0]>0&&positions[0]<3)
assert.ok(positions.every((p,i)=>!i||p>=positions[i-1]))
assert.equal(positions.at(-1),3)
lens.properties.pressedIndex=3;assert.ok(lens.state(900).press>0)
lens.properties.enabled=false;lens.measure(r=>assert.equal(r,null))
surface.lifetimes.detached.call(lens);assert.equal(lens._alive,false)
assert.ok(!/setInterval/.test(read('components/liquid-engine/index.js')))
console.log('PASS seam continuity, page scope refresh/disposal, native routes, bounded lens movement and hidden-surface exclusion')

let engineDefinition, pendingQuery, queued=0
vm.runInNewContext(read('components/liquid-engine/index.js'),{
 Component:x=>engineDefinition=x,
 require:name=>name.includes('scene')?{visible:()=>true}:name.includes('page')?{attach(){},detach(){}}:{createRenderer(){}},
 wx:{getWindowInfo:()=>({windowWidth:375,windowHeight:812,pixelRatio:3}),createSelectorQuery:()=>({in(){return this},selectAll(){return this},fields(){return this},exec(cb){pendingQuery=cb}})},
 Date,Math,Number,console
})
const rendering={...engineDefinition.methods,_alive:true,_hidden:false,_sizeKey:'375/812/3',_renderer:{},
 _gpu:{requestAnimationFrame(){queued++;return queued},cancelAnimationFrame(){}},
 page:{data:{},selectAllComponents:()=>[]}}
rendering.capture();assert.equal(rendering._busy,true)
rendering.pause();rendering.resume();assert.equal(queued,0)
pendingQuery([[]]);assert.equal(rendering._busy,false);assert.equal(queued,1,'returning before an old measurement finishes must restart painting')
console.log('PASS hide/return while measurement is pending resumes the shared renderer')
