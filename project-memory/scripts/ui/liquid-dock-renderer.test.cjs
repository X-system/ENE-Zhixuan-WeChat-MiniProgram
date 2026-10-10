'use strict'

const assert = require('node:assert/strict')
const path = require('node:path')

const rendererPath = path.resolve(__dirname, '../../../components/liquid-dock/renderer.js')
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
  const uniformEvents = []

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
    uniform1f(name,value) { uniformEvents.push({name,value}) },
    uniform2f() {},
    uniform3f() {},
    uniform4f() {},
    drawArrays(mode, first, count) { drawEvents.push({ mode, first, count }) },
    isContextLost: () => false,
    live,
    deleted,
    texImageEvents,
    drawEvents,
    uniformEvents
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
  assert.equal(renderer.render({ scrollY: 6, active: 0, press: 0, navY: 2 }), true)
  assert.equal(gl.drawEvents.length, 6, 'background plus five local navigation passes')

  renderer.setNavContent({width:1,height:2,data:new Uint8Array([32,32,32,255,44,111,165,255])})
  const beforeRest = gl.uniformEvents.length
  renderer.render({navY:2,backgroundLuminance:1,lift:0})
  const restingOptics = gl.uniformEvents.slice(beforeRest)
  assert.ok(restingOptics.some(e=>e.name==='u_refraction'&&e.value>.4&&e.value<.7),'resting selection must retain real optical displacement')
  assert.ok(restingOptics.some(e=>e.name==='u_blur'&&e.value>=2&&e.value<=3),'foundation uses bounded, uniform CSS-pixel softening')
  renderer.render({navY:2,backgroundLuminance:.04,lift:1})
  assert.ok(gl.uniformEvents.filter(e=>e.name==='u_backgroundLuminance'&&e.value===.04).length>=3,'continuous brightness reaches the three material/content passes without new textures')
  const afterFirstRender = gl.texImageEvents.length
  assert.equal(renderer.render({ scrollY: 6, active: 3, press: 0.5, navY: 2 }), true)
  assert.equal(gl.texImageEvents.length, afterFirstRender, 'render-only state changes must not upload textures')

  assert.equal(renderer.render({ scrollY: 7, active: 1.5, press: 0, navY: 2 }), true)
  assert.equal(gl.texImageEvents.length, afterFirstRender, 'scroll must remain a GPU UV transform without texture uploads')

  const second = makeBackdrop(91)
  const beforeReplacement = gl.texImageEvents.length
  assert.equal(renderer.setBackdrop(second), true)
  assert.equal(renderer.render({ scrollY: 7, active: 2, press: 0, navY: 2 }), true)
  assert.equal(gl.texImageEvents.length, beforeReplacement + 1, 'a new backdrop must upload exactly one source texture')

  assert.equal(renderer.resize(15, 24, 2), true)
  assert.deepEqual([canvas.width, canvas.height], [30, 48])
  assert.equal(renderer.resize(375, 650, 3), true)
  const allocations = gl.texImageEvents.filter(e => e.data === null).slice(-2)
  assert.ok(allocations.every(e => e.width === 1125 && e.height === 384), 'optical buffers must stay in 128px band at native DPR')
  let prevented=false
  listeners.get('webglcontextlost')({preventDefault(){prevented=true}})
  assert.equal(prevented,true);assert.equal(renderer.render({backgroundLuminance:.04}),false)
  listeners.get('webglcontextrestored')()
  assert.equal(renderer.render({navY:2,backgroundLuminance:.04,lift:1}),true,'restored context renders the retained background with current tone')
  renderer.dispose()
  assert.deepEqual(liveCount(gl), { texture: 0, framebuffer: 0, buffer: 0, program: 0, shader: 0 })
  assert.equal(listeners.size, 0, 'dispose must remove context lifecycle listeners')
  assert.equal(renderer.render({}), false)
  assert.equal(renderer.resize(10, 10, 1), false)
  assert.throws(() => renderer.setBackdrop(first), /renderer is unavailable/)
  renderer.dispose()

  const liveGl=makeFakeGl()
  let contextOptions
  const live=createRenderer({getContext(name,options){contextOptions=options;return liveGl}},{width:375,height:128,dpr:3,transparent:true})
  assert.equal(contextOptions.alpha,true,'native page requires an alpha-enabled WebGL canvas')
  live.setBackdrop({width:1,height:1,data:new Uint8Array([255,255,255,255])})
  live.setNavContent({width:1,height:2,data:new Uint8Array([32,32,32,255,44,111,165,255])})
  live.render({navY:32,liveBackground:true,controlledBackground:true,backgroundRect:{width:0,height:0},backgroundColor:[237/255,241/255,241/255]})
  assert.equal(liveGl.uniformEvents.filter(e=>e.name==='u_live'&&e.value===1).length,3,'content, final dock and lens all use native translucent composition')
  const beforeBitmap=liveGl.uniformEvents.length
  live.render({navY:32,liveBackground:false})
  assert(liveGl.uniformEvents.slice(beforeBitmap).filter(e=>e.name==='u_live').every(e=>e.value===0),'supplied image mode remains separate from native-page composition')
  live.dispose()
  assert.deepEqual(liveCount(liveGl),{texture:0,framebuffer:0,buffer:0,program:0,shader:0})

  console.log('PASS renderer lifecycle/cache/resource checks')
}

if (require.main === module) run()
module.exports = {makeFakeGl}


