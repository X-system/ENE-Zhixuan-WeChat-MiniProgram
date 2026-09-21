/*
 * ENE bottom-navigation liquid material, ported from the seam-fixed LAB01 renderer.
 *
 * Refraction layering is inspired by dashersw/liquid-glass-js at
 * 78cb6ccb0b9987bb60a88b14ccbd13a9e6e8ab2a (MIT).  This is an independent,
 * small WebGL implementation: a supplied page bitmap is sampled into a base
 * target, the dock samples that target, then the selected lens samples the
 * dock. The navigation component drives a bounded spring and stops rendering
 * as soon as the lens settles.
 */

const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`

const FRAGMENT_SHADER = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_input;
uniform vec2 u_resolution;
uniform vec2 u_texel;
uniform float u_dpr;
uniform vec2 u_backgroundScale;
uniform vec2 u_backgroundOffset;
uniform vec4 u_rect;
uniform float u_radius;
uniform float u_refraction;
uniform float u_blur;
uniform float u_tint;
uniform float u_plain;
uniform float u_mode;
uniform float u_motion;
uniform float u_press;

vec2 safeNormalize(vec2 value) {
  float lengthSquared = dot(value, value);
  return lengthSquared > 0.000001 ? value * inversesqrt(lengthSquared) : vec2(0.0, -1.0);
}

float roundedBoxSdf(vec2 point, vec2 halfSize, float radius) {
  vec2 q = abs(point) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

vec2 roundedBoxNormal(vec2 point, vec2 halfSize, float radius) {
  vec2 inner = max(halfSize - vec2(radius), vec2(0.0));
  vec2 nearest = clamp(point, -inner, inner);
  vec2 delta = point - nearest;
  // A unit normal jumps at the medial axis. Keep its continuous magnitude:
  // zero in the center, reaching one at the rounded boundary.
  return delta / max(radius, 0.001);
}

vec4 blur9(vec2 uv, float radius) {
  vec2 stepSize = u_texel * radius;
  vec4 result = texture2D(u_input, uv) * 0.28;
  result += texture2D(u_input, uv + vec2( stepSize.x, 0.0)) * 0.10;
  result += texture2D(u_input, uv + vec2(-stepSize.x, 0.0)) * 0.10;
  result += texture2D(u_input, uv + vec2(0.0,  stepSize.y)) * 0.10;
  result += texture2D(u_input, uv + vec2(0.0, -stepSize.y)) * 0.10;
  result += texture2D(u_input, uv + vec2( stepSize.x,  stepSize.y)) * 0.08;
  result += texture2D(u_input, uv + vec2(-stepSize.x,  stepSize.y)) * 0.08;
  result += texture2D(u_input, uv + vec2( stepSize.x, -stepSize.y)) * 0.08;
  result += texture2D(u_input, uv + vec2(-stepSize.x, -stepSize.y)) * 0.08;
  return result;
}

void main() {
  // The background pass maps viewport pixels to the supplied, scrollable page texture.
  if (u_mode < 0.5) {
    vec2 backgroundUv = clamp(vec2(v_uv.x * u_backgroundScale.x + u_backgroundOffset.x, (1.0 - v_uv.y) * u_backgroundScale.y + u_backgroundOffset.y), vec2(0.001), vec2(0.999));
    gl_FragColor = vec4(texture2D(u_input, backgroundUv).rgb, 1.0);
    return;
  }
  // FBOs already use WebGL's bottom-up UV convention, so copies must not flip Y.
  if (u_mode < 1.5) {
    gl_FragColor = vec4(texture2D(u_input, v_uv).rgb, 1.0);
    return;
  }

  vec2 pixel = vec2(v_uv.x * u_resolution.x, (1.0 - v_uv.y) * u_resolution.y);
  vec2 center = u_rect.xy + u_rect.zw * 0.5;
  vec2 halfSize = u_rect.zw * 0.5;
  float radius = min(u_radius, min(halfSize.x, halfSize.y));
  float distance = roundedBoxSdf(pixel - center, halfSize, radius);
  vec4 original = texture2D(u_input, v_uv);
  float mask = 1.0 - smoothstep(0.0, 1.35, distance);
  if (mask <= 0.0) {
    gl_FragColor = vec4(original.rgb, 1.0);
    return;
  }
  if (u_plain > 0.5) {
    gl_FragColor = vec4(original.rgb, 1.0);
    return;
  }

  vec2 normal = roundedBoxNormal(pixel - center, halfSize, radius);
  float interiorDepth = max(-distance, 0.0);
  float edge = 1.0 - smoothstep(1.5, 14.0, interiorDepth);
  float nearEdge = 1.0 - smoothstep(0.0, 3.0, abs(distance));
  float pressWave = sin(interiorDepth * 0.19 - u_press * 6.28318) * edge * u_press;
  float refractPx = (1.5 + edge * 5.0 + pressWave * 2.4) * max(u_refraction, 0.0) * u_dpr;
  // Shape coordinates use a top-down screen Y axis; texture UV uses bottom-up Y.
  vec2 refractedUv = clamp(v_uv + vec2(normal.x, -normal.y) * u_texel * refractPx, vec2(0.001), vec2(0.999));
  vec4 sampled = blur9(refractedUv, (0.75 + max(u_blur, 0.0) * (0.75 + edge * 1.50)) * u_dpr);
  vec2 spectrumOffset = vec2(normal.x, -normal.y) * u_texel * u_motion * 4.2 * u_dpr;
  if (u_motion > 0.002) {
    float red = texture2D(u_input, clamp(refractedUv + spectrumOffset, vec2(0.001), vec2(0.999))).r;
    float blue = texture2D(u_input, clamp(refractedUv - spectrumOffset, vec2(0.001), vec2(0.999))).b;
    sampled.rgb = vec3(red, sampled.g, blue);
  }

  // Dark smoke comes from a small tint mixed with real sampled content, not an overlay.
  float shade = (0.060 + 0.055 * (1.0 - edge)) * (1.0 - u_plain);
  vec3 smoke = vec3(0.055, 0.105, 0.135);
  vec3 crystal = mix(sampled.rgb, smoke, shade + max(u_tint, 0.0) * 0.16);
  float topLight = 1.0 - smoothstep(center.y - halfSize.y, center.y + halfSize.y, pixel.y);
  crystal += vec3(0.035, 0.050, 0.055) * topLight * (1.0 - edge) * (1.0 - u_plain);
  crystal += vec3(0.13, 0.16, 0.17) * nearEdge * (0.38 + u_press * 0.17) * (1.0 - u_plain);
  vec3 result = mix(original.rgb, crystal, mask);
  gl_FragColor = vec4(result, 1.0);
}`

function clamp(value, minimum, maximum) {
  const number = Number(value)
  return Math.max(minimum, Math.min(maximum, Number.isFinite(number) ? number : minimum))
}

function finite(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function deleteTarget(gl, target) {
  if (!target) return
  if (target.framebuffer) gl.deleteFramebuffer(target.framebuffer)
  if (target.texture) gl.deleteTexture(target.texture)
}

function createRenderer(canvas, options) {
  options = options || {}
  let width = Math.max(1, finite(options.width, 1))
  let height = Math.max(1, finite(options.height, 1))
  let dpr = clamp(options.dpr === undefined ? 1.5 : options.dpr, 1, 3)
  let gl = null
  let disposed = false
  let contextLost = false
  let program = null
  let quad = null
  let backdrop = null
  let baseTarget = null
  let dockTarget = null
  let locations = null
  let lastBackdrop = null

  const onContextLost = event => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    contextLost = true
  }
  const onContextRestored = () => {
    contextLost = false
    initialize()
    if (lastBackdrop) setBackdrop(lastBackdrop)
  }

  function backingWidth() { return Math.max(1, Math.round(width * dpr)) }
  function backingHeight() { return Math.max(1, Math.round(height * dpr)) }

  function compile(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    gl.deleteShader(shader)
    return null
  }

  function buildProgram() {
    const vertex = compile(gl.VERTEX_SHADER, VERTEX_SHADER)
    if (!vertex) return null
    const precisionInfo = gl.getShaderPrecisionFormat && gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)
    const precisionOrder = precisionInfo && precisionInfo.precision > 0 ? ['highp', 'mediump'] : ['mediump']
    for (let index = 0; index < precisionOrder.length; index += 1) {
      const fragment = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER.replace('precision highp float;', `precision ${precisionOrder[index]} float;`))
      if (!fragment) continue
      const candidate = gl.createProgram()
      gl.attachShader(candidate, vertex)
      gl.attachShader(candidate, fragment)
      gl.linkProgram(candidate)
      gl.deleteShader(fragment)
      if (gl.getProgramParameter(candidate, gl.LINK_STATUS)) {
        gl.deleteShader(vertex)
        return candidate
      }
      gl.deleteProgram(candidate)
    }
    gl.deleteShader(vertex)
    return null
  }

  function createTarget() {
    const texture = gl.createTexture()
    const framebuffer = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, backingWidth(), backingHeight(), 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    const complete = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE
    gl.bindFramebuffer(gl.FRAMEBUFFER, null)
    if (complete) return { texture, framebuffer }
    gl.deleteFramebuffer(framebuffer)
    gl.deleteTexture(texture)
    return null
  }

  function destroyGpu() {
    if (!gl) return
    deleteTarget(gl, baseTarget)
    deleteTarget(gl, dockTarget)
    baseTarget = null
    dockTarget = null
    if (backdrop) gl.deleteTexture(backdrop.texture)
    backdrop = null
    if (quad) gl.deleteBuffer(quad)
    quad = null
    if (program) gl.deleteProgram(program)
    program = null
    locations = null
  }

  function initialize() {
    if (disposed || contextLost) return false
    if (!gl) {
      try { gl = canvas && canvas.getContext && canvas.getContext('webgl', { alpha: false, antialias: true, premultipliedAlpha: true }) } catch (error) { gl = null }
    }
    if (!gl || (gl.isContextLost && gl.isContextLost())) return false
    destroyGpu()
    const pixelWidth = backingWidth()
    const pixelHeight = backingHeight()
    canvas.width = pixelWidth
    canvas.height = pixelHeight
    program = buildProgram()
    if (!program) return false
    quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
    locations = {
      position: gl.getAttribLocation(program, 'a_position'),
      input: gl.getUniformLocation(program, 'u_input'),
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      texel: gl.getUniformLocation(program, 'u_texel'),
      dpr: gl.getUniformLocation(program, 'u_dpr'),
      backgroundScale: gl.getUniformLocation(program, 'u_backgroundScale'),
      backgroundOffset: gl.getUniformLocation(program, 'u_backgroundOffset'),
      rect: gl.getUniformLocation(program, 'u_rect'),
      radius: gl.getUniformLocation(program, 'u_radius'),
      refraction: gl.getUniformLocation(program, 'u_refraction'),
      blur: gl.getUniformLocation(program, 'u_blur'),
      tint: gl.getUniformLocation(program, 'u_tint'),
      plain: gl.getUniformLocation(program, 'u_plain'),
      mode: gl.getUniformLocation(program, 'u_mode'),
      motion: gl.getUniformLocation(program, 'u_motion'),
      press: gl.getUniformLocation(program, 'u_press')
    }
    baseTarget = createTarget()
    dockTarget = createTarget()
    if (!baseTarget || !dockTarget) {
      destroyGpu()
      return false
    }
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.enableVertexAttribArray(locations.position)
    gl.vertexAttribPointer(locations.position, 2, gl.FLOAT, false, 0, 0)
    gl.disable(gl.BLEND)
    gl.clearColor(0, 0, 0, 1)
    return true
  }

  function ensureTexture(source) {
    if (!source || !source.data || !source.width || !source.height || !gl) return false
    const textureWidth = Math.max(1, Math.floor(finite(source.width, 1)))
    const textureHeight = Math.max(1, Math.floor(finite(source.height, 1)))
    const expected = textureWidth * textureHeight * 4
    if (!(source.data instanceof Uint8Array) || source.data.length < expected) return false
    const maxTextureSize = gl.getParameter ? gl.getParameter(gl.MAX_TEXTURE_SIZE) : 0
    if (!maxTextureSize || textureWidth > maxTextureSize || textureHeight > maxTextureSize) return false
    const newBackdrop = !backdrop
    if (newBackdrop) backdrop = { texture: gl.createTexture(), width: 0, height: 0, logicalWidth: 0, logicalHeight: 0 }
    gl.bindTexture(gl.TEXTURE_2D, backdrop.texture)
    if (gl.getError) gl.getError()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, textureWidth, textureHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data)
    if (gl.getError && gl.getError() !== gl.NO_ERROR) {
      if (newBackdrop) { gl.deleteTexture(backdrop.texture); backdrop = null }
      return false
    }
    backdrop.width = textureWidth
    backdrop.height = textureHeight
    // Width/height describe supplied texels; logical dimensions describe the page they depict.
    backdrop.logicalWidth = Math.max(1, finite(source.logicalWidth, textureWidth))
    backdrop.logicalHeight = Math.max(1, finite(source.logicalHeight, textureHeight))
    return true
  }

  function draw(input, target, mode, rect, radius, state) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.framebuffer : null)
    gl.viewport(0, 0, backingWidth(), backingHeight())
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.enableVertexAttribArray(locations.position)
    gl.vertexAttribPointer(locations.position, 2, gl.FLOAT, false, 0, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, input)
    gl.uniform1i(locations.input, 0)
    gl.uniform2f(locations.resolution, backingWidth(), backingHeight())
    gl.uniform2f(locations.texel, 1 / backingWidth(), 1 / backingHeight())
    gl.uniform1f(locations.dpr, dpr)
    gl.uniform2f(locations.backgroundScale, state.backgroundScale || 1, state.backgroundScaleY || 1)
    gl.uniform2f(locations.backgroundOffset, state.backgroundOffsetX || 0, state.backgroundOffsetY || 0)
    gl.uniform4f(locations.rect, rect[0], rect[1], rect[2], rect[3])
    gl.uniform1f(locations.radius, radius)
    gl.uniform1f(locations.refraction, state.refraction)
    gl.uniform1f(locations.blur, state.blur)
    gl.uniform1f(locations.tint, state.tint)
    gl.uniform1f(locations.plain, state.plain ? 1 : 0)
    gl.uniform1f(locations.mode, mode)
    gl.uniform1f(locations.motion, clamp(state.motion || 0, 0, 1))
    gl.uniform1f(locations.press, clamp(state.press || 0, 0, 1))
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  function drawScissored(input, target, mode, rect, radius, state) {
    const scissorY = Math.max(0, Math.floor(backingHeight() - rect[1] - rect[3]))
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(Math.max(0, Math.floor(rect[0])), scissorY, Math.ceil(rect[2]), Math.ceil(rect[3]))
    draw(input, target, mode, rect, radius, state)
    gl.disable(gl.SCISSOR_TEST)
  }

  function setBackdrop(source) {
    if (disposed || contextLost || !gl || !program) throw new Error('Liquid glass renderer is unavailable')
    if (!ensureTexture(source)) throw new TypeError('setBackdrop requires width, height, and a complete Uint8Array RGBA buffer')
    lastBackdrop = source
    return true
  }

  function resize(nextWidth, nextHeight, nextDpr) {
    width = Math.max(1, finite(nextWidth, width))
    height = Math.max(1, finite(nextHeight, height))
    dpr = clamp(nextDpr === undefined ? dpr : nextDpr, 1, 3)
    if (disposed || contextLost) return false
    if (!gl || !program) return initialize() && (!lastBackdrop || ensureTexture(lastBackdrop))
    canvas.width = backingWidth(); canvas.height = backingHeight()
    deleteTarget(gl, baseTarget); deleteTarget(gl, dockTarget)
    baseTarget = createTarget(); dockTarget = createTarget()
    return !!(baseTarget && dockTarget)
  }

  function render(state) {
    state = state || {}
    if (disposed || contextLost || !gl || !program || !backdrop || !baseTarget || !dockTarget) return false
    if (gl.isContextLost && gl.isContextLost()) return false
    const scrollY = Math.max(0, finite(state.scrollY, 0))
    const active = clamp(state.active, 0, 3)
    const press = clamp(state.press, 0, 1)
    const navY = finite(state.navY, height - 92)
    const refraction = clamp(state.refraction === undefined ? 1 : state.refraction, 0, 2)
    const blur = clamp(state.blur === undefined ? 1 : state.blur, 0, 3)
    const tint = clamp(state.tint === undefined ? 0.14 : state.tint, 0, 0.35)
    const plain = !!state.plain

    // Pass 1: map the long logical page texture into the opaque viewport FBO.
    const scaleX = backdrop.width / backdrop.logicalWidth
    const scaleY = backdrop.height / backdrop.logicalHeight
    const viewportX = width * scaleX
    const viewportY = height * scaleY
    const originX = Math.max(0, (backdrop.width - viewportX) * 0.5)
    const originTopY = Math.min(Math.max(0, backdrop.height - viewportY), scrollY * scaleY)
    draw(backdrop.texture, baseTarget, 0, [0, 0, 1, 1], 0, {
      refraction: 0, blur: 0, tint: 0, plain: true,
      backgroundScale: viewportX / backdrop.width,
      backgroundScaleY: viewportY / backdrop.height,
      backgroundOffsetX: originX / backdrop.width,
      backgroundOffsetY: originTopY / backdrop.height
    })

    const p = finite(state.padding, 20)
    const rect = [p * dpr, p * dpr, (width - p * 2) * dpr, (height - p * 2) * dpr]
    const radius = Math.min(finite(state.radius, 24), rect[2] / dpr / 2, rect[3] / dpr / 2)
    draw(baseTarget.texture, dockTarget, 1, [0, 0, 1, 1], 0, { refraction: 0, blur: 0, tint: 0, plain: true, motion: 0, press: 0 })
    drawScissored(baseTarget.texture, dockTarget, 2, rect, radius * dpr, { refraction, blur, tint, plain, motion: 0, press: 0 })
    draw(dockTarget.texture, null, 1, [0, 0, 1, 1], 0, { refraction: 0, blur: 0, tint: 0, plain: true, motion: 0, press: 0 })
    if (state.count > 1) {
      const count = clamp(state.count, 2, 8), inset = 5 * dpr
      const slot = (rect[2] - inset * 2) / count
      const position = clamp(state.active, 0, count - 1)
      const moving = clamp(Math.abs(position - Math.round(position)) * 4, 0, 1)
      const lensWidth = (slot - 2 * dpr) * (1 + moving * .035 + press * .012)
      const lensHeight = (rect[3] - 10 * dpr) * (1 - moving * .018 - press * .020)
      const lensX = rect[0] + inset + slot * (position + .5) - lensWidth / 2
      const lensY = rect[1] + (rect[3] - lensHeight) / 2 + press * dpr
      drawScissored(dockTarget.texture, null, 2, [lensX, lensY, lensWidth, lensHeight], Math.min(radius, lensHeight / dpr / 2) * dpr,
        { refraction: refraction * 1.08, blur: blur * .75, tint: tint * .72, plain, motion: clamp(state.motion || 0, 0, 1), press })
    }
    return true
  }

  function dispose() {
    if (disposed) return
    disposed = true
    if (canvas && typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
    }
    if (gl) {
      destroyGpu()
    }
    lastBackdrop = null
    gl = null
  }

  if (canvas && typeof canvas.addEventListener === 'function') {
    canvas.addEventListener('webglcontextlost', onContextLost, false)
    canvas.addEventListener('webglcontextrestored', onContextRestored, false)
  }
  if (!initialize()) {
    if (gl) destroyGpu()
    if (canvas && typeof canvas.removeEventListener === 'function') {
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
    }
    gl = null
    throw new Error('WebGL liquid glass renderer could not initialize')
  }
  function readSurface(padding, radius) {
    const p = Math.round(padding * dpr), w = backingWidth() - p * 2, h = backingHeight() - p * 2
    const raw = new Uint8Array(w * h * 4), pixels = new Uint8ClampedArray(raw.length)
    gl.readPixels(p, p, w, h, gl.RGBA, gl.UNSIGNED_BYTE, raw)
    const r = Math.min(radius * dpr, w / 2, h / 2)
    for (let y = 0; y < h; y++) {
      pixels.set(raw.subarray((h - y - 1) * w * 4, (h - y) * w * 4), y * w * 4)
      if (y >= r && y < h - r) continue
      for (let x = 0; x < Math.ceil(r); x++) {
        const qx = Math.abs(x + .5 - w / 2) - w / 2 + r
        const qy = Math.abs(y + .5 - h / 2) - h / 2 + r
        const distance = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
        const alpha = Math.round(255 * Math.max(0, Math.min(1, .5 - distance)))
        pixels[(y * w + x) * 4 + 3] = alpha
        pixels[(y * w + w - x - 1) * 4 + 3] = alpha
      }
    }
    return { data: pixels, width: w, height: h }
  }
  return { setBackdrop, render, resize, dispose, readSurface }
}

module.exports = { createRenderer, VERTEX_SHADER, FRAGMENT_SHADER }
