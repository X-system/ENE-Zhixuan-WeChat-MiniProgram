const {lensGeometry} = require('./lens-spring')
/*
 * Liquid-glass navigation renderer for the isolated lab sample.
 *
 * Refraction layering is inspired by dashersw/liquid-glass-js at
 * 78cb6ccb0b9987bb60a88b14ccbd13a9e6e8ab2a (MIT).  This is an independent,
 * small WebGL implementation: a supplied page bitmap is sampled into a base
 * target, the dock samples that target, then the selected lens samples the
 * dock.  Unlike the source project, it never snapshots a page or runs RAF.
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
uniform sampler2D u_navContent;
uniform sampler2D u_dock;
uniform sampler2D u_pageText;
uniform float u_hasPageText;
uniform vec4 u_navRect;
uniform float u_active;
uniform float u_lift;
uniform float u_backgroundLuminance;
uniform float u_squash;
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
uniform float u_overlay;
uniform vec4 u_outputRect;
uniform float u_controlled;
uniform vec4 u_backgroundClip;
uniform vec3 u_backgroundColor;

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
  vec4 result = texture2D(u_input, uv) * 0.25;
  result += texture2D(u_input, uv + vec2( stepSize.x, 0.0)) * 0.125;
  result += texture2D(u_input, uv + vec2(-stepSize.x, 0.0)) * 0.125;
  result += texture2D(u_input, uv + vec2(0.0,  stepSize.y)) * 0.125;
  result += texture2D(u_input, uv + vec2(0.0, -stepSize.y)) * 0.125;
  result += texture2D(u_input, uv + vec2( stepSize.x,  stepSize.y)) * 0.0625;
  result += texture2D(u_input, uv + vec2(-stepSize.x,  stepSize.y)) * 0.0625;
  result += texture2D(u_input, uv + vec2( stepSize.x, -stepSize.y)) * 0.0625;
  result += texture2D(u_input, uv + vec2(-stepSize.x, -stepSize.y)) * 0.0625;
  return result;
}

// Ink stays legible while the single lens surface changes material.
vec4 navInk(vec2 pixel) {
  vec2 uv = (pixel - u_navRect.xy) / u_navRect.zw;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.0);
  float item = (u_navRect.z - 14.0 * u_dpr) * 0.25;
  float centerX = u_navRect.x + 7.0 * u_dpr + item * (u_active + 0.5);
  vec4 idleInk = texture2D(u_navContent, vec2(uv.x, uv.y * 0.5));
  vec4 activeInk = texture2D(u_navContent, vec2(uv.x, 0.5 + uv.y * 0.5));
  float selectedInk = 1.0 - smoothstep(item * 0.40, item * 0.52, abs(pixel.x - centerX));
  return mix(idleInk, activeInk, selectedInk);
}

float adaptiveGray() {
  float item = (u_navRect.z - 14.0 * u_dpr) * 0.25;
  vec2 center = u_navRect.xy + vec2(7.0 * u_dpr + item * (u_active + 0.5), u_navRect.w * 0.5);
  vec2 uv = vec2(center.x / u_resolution.x, 1.0 - center.y / u_resolution.y);
  vec2 dx = vec2(item * 0.22 / u_resolution.x, 0.0);
  vec2 dy = vec2(0.0, 13.0 * u_dpr / u_resolution.y);
  vec3 surface = texture2D(u_dock, uv).rgb * 0.4;
  surface += (texture2D(u_dock, uv + dx).rgb + texture2D(u_dock, uv - dx).rgb
    + texture2D(u_dock, uv + dy).rgb + texture2D(u_dock, uv - dy).rgb) * 0.15;
  return mix(0.855, 0.69, 1.0 - smoothstep(0.09, 0.17, length(surface - vec3(0.855))));
}

float outputMask(vec2 pixel) {
  vec2 halfSize = u_outputRect.zw * 0.5;
  float distance = roundedBoxSdf(pixel - u_outputRect.xy - halfSize, halfSize, 32.0 * u_dpr);
  return 1.0 - smoothstep(-0.65, 0.65, distance);
}

// A faint, bounded shadow; transparent pixels contain no copied page bitmap.
float dockShadow(vec2 pixel) {
  vec2 halfSize = u_outputRect.zw * 0.5;
  float distance = roundedBoxSdf(pixel - u_outputRect.xy - halfSize - vec2(0.0, 3.0 * u_dpr), halfSize, 32.0 * u_dpr);
  return exp(-max(distance, 0.0) / (4.5 * u_dpr)) * .095
    * (1.0 - smoothstep(8.0 * u_dpr, 12.0 * u_dpr, distance));
}

void main() {
  // Final composition only: expose native WXML around the supplied glass surface.
  if (u_mode > 4.5) {
    vec2 pixel = vec2(v_uv.x * u_resolution.x, (1.0 - v_uv.y) * u_resolution.y);
    float body = outputMask(pixel);
    float alpha = body + (1.0 - body) * dockShadow(pixel);
    gl_FragColor = vec4(texture2D(u_input, v_uv).rgb * body, alpha);
    return;
  }
  // The background pass maps viewport pixels to the supplied, scrollable page texture.
  if (u_mode < 0.5) {
    vec2 point = vec2(v_uv.x, 1.0 - v_uv.y);
    if (u_controlled > 0.5 && (point.x < u_backgroundClip.x || point.y < u_backgroundClip.y || point.x > u_backgroundClip.x + u_backgroundClip.z || point.y > u_backgroundClip.y + u_backgroundClip.w)) {
      gl_FragColor = vec4(u_backgroundColor, 1.0);
      return;
    }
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
  // Dock input contains ink only: never place a gray pill beneath clear glass.
  if (u_mode > 3.5) {
    vec3 base = texture2D(u_input, v_uv).rgb;
    vec4 ink = navInk(pixel);
    gl_FragColor = vec4(mix(base, ink.rgb, ink.a), 1.0);
    return;
  }
  vec2 center = u_rect.xy + u_rect.zw * 0.5;
  vec2 halfSize = u_rect.zw * 0.5;
  float radius = min(u_radius, min(halfSize.x, halfSize.y));
  float distance = roundedBoxSdf(pixel - center, halfSize, radius);
  vec4 original = texture2D(u_input, v_uv);
  float mask = 1.0 - smoothstep(-0.65, 0.65, distance);
  if (mask <= 0.0) {
    float shadow = u_mode > 2.5 ? exp(-max(distance, 0.0) / (4.0 * u_dpr)) * 0.10 * u_lift * (1.0 - u_plain) : 0.0;
    if (u_overlay > 0.5) {
      float dockAlpha = outputMask(pixel);
      float alpha = dockAlpha + (1.0 - dockAlpha) * max(shadow, dockShadow(pixel));
      gl_FragColor = vec4(original.rgb * (1.0 - shadow) * dockAlpha, alpha);
    } else gl_FragColor = vec4(original.rgb * (1.0 - shadow), 1.0);
    return;
  }
  if (u_plain > 0.5) {
    gl_FragColor = vec4(original.rgb, 1.0);
    return;
  }

  vec2 normal = roundedBoxNormal(pixel - center, halfSize, radius);
  float interiorDepth = max(-distance, 0.0);
  float edge = 1.0 - smoothstep(1.5 * u_dpr, 14.0 * u_dpr, interiorDepth);
  float nearEdge = 1.0 - smoothstep(0.0, 1.2 * u_dpr, abs(distance));
  float refractPx = (1.5 + edge * 5.0) * max(u_refraction, 0.0) * u_dpr;
  // Shape coordinates use a top-down screen Y axis; texture UV uses bottom-up Y.
  // Only the foundation bends the whole background. The lifted lens keeps
  // one stationary ink field; its RGB offsets are confined to the thin rim.
  vec2 opticalUv = v_uv;
  if (u_mode < 2.5) opticalUv += vec2(normal.x, -normal.y) * u_texel * refractPx;
  vec2 refractedUv = clamp(opticalUv, vec2(0.001), vec2(0.999));
  // Fixed spacing across the foundation; separable 1:2:1 Gaussian weights.
  float blurRadius = u_mode < 2.5 ? max(u_blur, 0.0) * u_dpr
    : (0.75 + max(u_blur, 0.0) * (0.75 + edge * 1.50)) * u_dpr;
  vec4 sampled = blur9(refractedUv, blurRadius);

  vec3 crystal;
  if (u_mode < 2.5) {
    // Lightly frosted foundation: retain separation while revealing more backdrop.
    float backdropLight = clamp(u_backgroundLuminance, 0.0, 1.0);
    // Moderate neutral frost: soften a supplied scene without losing its color.
    float frost = .44 + .09 * (1.0 - smoothstep(.12, .85, backdropLight));
    crystal = mix(sampled.rgb, vec3(.965, .972, .975), frost);
    // Wide, quiet curvature lives inside the glass, with no added outline.
    float curvature = smoothstep(0.0, 3.0 * u_dpr, interiorDepth)
      * (1.0 - smoothstep(4.0 * u_dpr, 16.0 * u_dpr, interiorDepth));
    float shade = .45 + .55 * (.5 + .5 * dot(normal, vec2(.45, .89)));
    crystal -= vec3(.09, .087, .084) * curvature * shade * smoothstep(.45, .95, backdropLight);
    crystal += vec3(.06) * nearEdge;
  } else {
    // mode4 already added the icons/labels exactly once. Never stamp another
    // transformed glyph over that image: that creates two visible silhouettes.
    float lensShoulder = (1.0 - smoothstep(.8 * u_dpr, 8.0 * u_dpr, interiorDepth)) * u_lift;
    vec2 lensUv = clamp(v_uv + vec2(normal.x, -normal.y) * u_texel * 4.0 * u_dpr * lensShoulder, vec2(.001), vec2(.999));
    vec3 clearSample = texture2D(u_input, lensUv).rgb;
    float opticalRim = (1.0 - smoothstep(.65 * u_dpr, 3.0 * u_dpr, interiorDepth)) * u_lift;
    vec2 spectrumStep = vec2(normal.x, -normal.y) * u_texel * 1.35 * u_dpr;
    vec3 outward = texture2D(u_input, clamp(lensUv + spectrumStep, vec2(.001), vec2(.999))).rgb;
    vec3 inward = texture2D(u_input, clamp(lensUv - spectrumStep, vec2(.001), vec2(.999))).rgb;
    float sceneContrast = smoothstep(.035, .27, length(outward - inward));
    clearSample = mix(clearSample, vec3(outward.r, clearSample.g, inward.b), opticalRim * sceneContrast * .96);
    // Native page text is NOT redrawn into the backdrop. Its optional alpha
    // mask contributes only chromatic differences where it intersects the rim.
    vec2 pageUv = vec2(v_uv.x, 1.0 - v_uv.y);
    vec2 pageStep = vec2(spectrumStep.x, -spectrumStep.y);
    float pageOut = texture2D(u_pageText, clamp(pageUv + pageStep, vec2(.001), vec2(.999))).a;
    float pageIn = texture2D(u_pageText, clamp(pageUv - pageStep, vec2(.001), vec2(.999))).a;
    float pageGradient = (pageOut - pageIn) * u_hasPageText;
    clearSample = clamp(clearSample + vec3(-pageGradient, 0.0, pageGradient) * .52 * opticalRim, 0.0, 1.0);
    vec3 glass = mix(clearSample, vec3(0.98, 0.99, 1.0), 0.035);
    // The resting gray state transmits the same backdrop instead of hiding it under a solid pill.
    vec3 gray = mix(texture2D(u_dock, lensUv).rgb, vec3(adaptiveGray()), .42);
    vec2 bentPixel = vec2(lensUv.x * u_resolution.x, (1.0 - lensUv.y) * u_resolution.y);
    vec4 ink = navInk(bentPixel);
    gray = mix(gray, ink.rgb, ink.a);
    // One surface, one material blend. Optical edges fade faster than the
    // body changes gray, so no bright glass shell encloses an emerging pill.
    crystal = mix(gray, glass, u_lift);
    float light = 0.5 + 0.5 * dot(normal, vec2(-0.45, -0.89));
    float shoulder = smoothstep(0.0, 2.0 * u_dpr, interiorDepth)
      * (1.0 - smoothstep(3.0 * u_dpr, 13.0 * u_dpr, interiorDepth));
    crystal += vec3(.10) * shoulder * light * u_lift * u_lift;
    crystal += vec3(.16) * nearEdge * light * u_lift * u_lift;
  }
  vec3 result = mix(original.rgb, crystal, mask);
  // Beyond the dock, only the narrow optical edge is drawn. The center of
  // the protruding lens exposes native WXML instead of covering it with a copy.
  float rimCoverage = (1.0 - smoothstep(.65 * u_dpr, 3.0 * u_dpr, interiorDepth)) * u_lift;
  float alpha = u_overlay > 0.5 ? max(mask * rimCoverage, outputMask(pixel)) : 1.0;
  if (u_overlay > 0.5) result = mix(crystal, result, outputMask(pixel));
  gl_FragColor = vec4(result * alpha, alpha);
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
  let dpr = clamp(options.dpr === undefined ? 1.5 : options.dpr, 1, 4)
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
  let navContent = null
  let lastNavContent = null
  let pageText = null
  let lastPageText = null
  // Full-size output, but both multi-pass targets are only a 128 CSS-pixel band.
  let bandTop = 0
  function bandHeight() { return Math.min(backingHeight(), Math.round(128 * dpr)) }
  function bandBottom() { return backingHeight() - bandTop - bandHeight() }

  const onContextLost = event => {
    if (event && typeof event.preventDefault === 'function') event.preventDefault()
    contextLost = true
  }
  const onContextRestored = () => {
    contextLost = false
    initialize()
    if (lastBackdrop) setBackdrop(lastBackdrop)
    if (lastNavContent) setNavContent(lastNavContent)
    if (lastPageText) setPageTextMask(lastPageText)
    if (options.onRestore) options.onRestore()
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
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, backingWidth(), bandHeight(), 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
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
    if (navContent) gl.deleteTexture(navContent)
    navContent = null
    if (pageText) gl.deleteTexture(pageText)
    pageText = null
    if (quad) gl.deleteBuffer(quad)
    quad = null
    if (program) gl.deleteProgram(program)
    program = null
    locations = null
  }

  function initialize() {
    if (disposed || contextLost) return false
    if (!gl) {
      try { gl = canvas && canvas.getContext && canvas.getContext('webgl', { alpha: !!options.transparent, antialias: true, premultipliedAlpha: true }) } catch (error) { gl = null }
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
      dock: gl.getUniformLocation(program, 'u_dock'),
      navContent: gl.getUniformLocation(program, 'u_navContent'),
      pageText: gl.getUniformLocation(program, 'u_pageText'),
      hasPageText: gl.getUniformLocation(program, 'u_hasPageText'),
      navRect: gl.getUniformLocation(program, 'u_navRect'),
      active: gl.getUniformLocation(program, 'u_active'),
      lift: gl.getUniformLocation(program, 'u_lift'),
      backgroundLuminance: gl.getUniformLocation(program, 'u_backgroundLuminance'),
      squash: gl.getUniformLocation(program, 'u_squash'),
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
      overlay: gl.getUniformLocation(program, 'u_overlay'),
      outputRect: gl.getUniformLocation(program, 'u_outputRect'),
      controlled: gl.getUniformLocation(program, 'u_controlled'),
      backgroundClip: gl.getUniformLocation(program, 'u_backgroundClip'),
      backgroundColor: gl.getUniformLocation(program, 'u_backgroundColor')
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
    gl.clearColor(0, 0, 0, options.transparent ? 0 : 1)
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
    const full = !!state.fullViewport
    const viewportHeight = full ? backingHeight() : bandHeight()
    gl.viewport(0, target || full ? 0 : bandBottom(), backingWidth(), viewportHeight)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.enableVertexAttribArray(locations.position)
    gl.vertexAttribPointer(locations.position, 2, gl.FLOAT, false, 0, 0)
    gl.activeTexture(gl.TEXTURE0)
    gl.bindTexture(gl.TEXTURE_2D, input)
    gl.uniform1i(locations.input, 0)
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, navContent || input)
    gl.uniform1i(locations.navContent, 1)
    gl.activeTexture(gl.TEXTURE0 + 2)
    gl.bindTexture(gl.TEXTURE_2D, state.dockTexture || input)
    gl.uniform1i(locations.dock, 2)
    gl.activeTexture(gl.TEXTURE0 + 3)
    gl.bindTexture(gl.TEXTURE_2D, pageText || input)
    gl.uniform1i(locations.pageText, 3)
    gl.uniform1f(locations.hasPageText, pageText ? 1 : 0)
    const nr = state.navRect || [0, 0, 1, 1]
    gl.uniform4f(locations.navRect, nr[0], nr[1], nr[2], nr[3])
    gl.uniform1f(locations.active, state.active || 0)
    gl.uniform1f(locations.lift, state.lift || 0)
    gl.uniform1f(locations.backgroundLuminance, finite(state.backgroundLuminance, 1))
    gl.uniform1f(locations.squash, clamp(state.squash || 0, -.25, 1))
    gl.activeTexture(gl.TEXTURE0)
    gl.uniform2f(locations.resolution, backingWidth(), viewportHeight)
    gl.uniform2f(locations.texel, 1 / backingWidth(), 1 / viewportHeight)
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
    gl.uniform1f(locations.overlay, state.overlay ? 1 : 0)
    const out = state.outputRect || [0, 0, 1, 1]
    gl.uniform4f(locations.outputRect, out[0], out[1], out[2], out[3])
    gl.uniform1f(locations.controlled, state.controlled ? 1 : 0)
    const clip = state.backgroundClip || [0, 0, 1, 1]
    gl.uniform4f(locations.backgroundClip, clip[0], clip[1], clip[2], clip[3])
    const color = state.backgroundColor || [1, 1, 1]
    gl.uniform3f(locations.backgroundColor, color[0], color[1], color[2])
    gl.drawArrays(gl.TRIANGLES, 0, 6)
  }

  function drawScissored(input, target, mode, rect, radius, state) {
    const scissorY = Math.max(0, Math.floor(bandHeight() - rect[1] - rect[3] - 2))
    gl.enable(gl.SCISSOR_TEST)
    gl.scissor(Math.max(0, Math.floor(rect[0] - 2)), scissorY, Math.ceil(rect[2] + 4), Math.ceil(rect[3] + 4))
    draw(input, target, mode, rect, radius, state)
    gl.disable(gl.SCISSOR_TEST)
  }

  function setBackdrop(source) {
    if (disposed || contextLost || !gl || !program) throw new Error('Liquid glass renderer is unavailable')
    if (!ensureTexture(source)) throw new TypeError('setBackdrop requires width, height, and a complete Uint8Array RGBA buffer')
    lastBackdrop = source
    return true
  }

  function setNavContent(source) {
    if (disposed || contextLost || !gl || !program) throw new Error('Navigation texture unavailable')
    if (!source || !(source.data instanceof Uint8Array) || source.data.length !== source.width * source.height * 4) throw new Error('Invalid navigation pixels')
    if (!navContent) navContent = gl.createTexture()
    gl.activeTexture(gl.TEXTURE1)
    gl.bindTexture(gl.TEXTURE_2D, navContent)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, source.width, source.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data)
    gl.activeTexture(gl.TEXTURE0)
    lastNavContent = source
    return true
  }

  function setPageTextMask(source) {
    if (disposed || contextLost || !gl || !program) throw new Error('Page text texture unavailable')
    if (!source) {
      if (pageText) gl.deleteTexture(pageText)
      pageText = null; lastPageText = null
      return true
    }
    const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE)
    if (!(source.data instanceof Uint8Array) || !Number.isInteger(source.width) || !Number.isInteger(source.height)
      || source.width < 1 || source.height < 1 || source.width > maxSize || source.height > maxSize
      || source.data.length !== source.width * source.height * 4) throw new TypeError('Invalid page text mask')
    const created = !pageText
    if (created) pageText = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + 3)
    gl.bindTexture(gl.TEXTURE_2D, pageText)
    if (gl.getError) gl.getError()
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, source.width, source.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.data)
    gl.activeTexture(gl.TEXTURE0)
    if (gl.getError && gl.getError() !== gl.NO_ERROR) {
      if (created) {gl.deleteTexture(pageText);pageText=null}
      throw new Error('Page text mask upload failed')
    }
    lastPageText = source
    return true
  }

  function resize(nextWidth, nextHeight, nextDpr) {
    width = Math.max(1, finite(nextWidth, width))
    height = Math.max(1, finite(nextHeight, height))
    dpr = clamp(nextDpr === undefined ? dpr : nextDpr, 1, 4)
    if (disposed || contextLost) return false
    return initialize() && (!lastBackdrop || ensureTexture(lastBackdrop)) && (!lastNavContent || setNavContent(lastNavContent)) && (!lastPageText || setPageTextMask(lastPageText))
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
    const background = {
      refraction: 0, blur: 0, tint: 0, plain: true,
      backgroundScale: viewportX / backdrop.width,
      backgroundScaleY: viewportY / backdrop.height,
      backgroundOffsetX: originX / backdrop.width,
      backgroundOffsetY: originTopY / backdrop.height,
      fullViewport: true
    }
    if (state.controlledBackground) {
      const r = state.backgroundRect || {x: 0, y: 0, width: 0, height: 0}
      const scale = Math.max(Math.max(0, finite(r.width, 0)) / backdrop.logicalWidth, Math.max(0, finite(r.height, 0)) / backdrop.logicalHeight, 0.0001)
      const imageW = backdrop.logicalWidth * scale, imageH = backdrop.logicalHeight * scale
      const left = finite(r.x, 0) + (finite(r.width, 0) - imageW) / 2
      const top = finite(r.y, 0) + (finite(r.height, 0) - imageH) / 2
      Object.assign(background, {controlled: true,
        backgroundClip: [finite(r.x, 0) / width, finite(r.y, 0) / height, Math.max(0, finite(r.width, 0)) / width, Math.max(0, finite(r.height, 0)) / height],
        backgroundColor: state.backgroundColor || [1, 1, 1],
        backgroundScale: width / imageW, backgroundScaleY: height / imageH,
        backgroundOffsetX: -left / imageW, backgroundOffsetY: -top / imageH})
    }
    // One cheap full-screen background pass; optical passes stay in the band.
    if (!options.transparent) draw(backdrop.texture, null, 0, [0, 0, 1, 1], 0, background)
    else {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.viewport(0, 0, backingWidth(), backingHeight())
      gl.clear(gl.COLOR_BUFFER_BIT)
    }
    bandTop = Math.round(clamp((navY - 32) * dpr, 0, backingHeight() - bandHeight()))
    const localNavY = navY - bandTop / dpr
    draw(backdrop.texture, baseTarget, 0, [0, 0, 1, 1], 0, Object.assign({}, background, {
      fullViewport: false,
      backgroundScaleY: state.controlledBackground ? background.backgroundScaleY * bandHeight() / backingHeight() : bandHeight() / dpr / backdrop.logicalHeight,
      backgroundOffsetY: state.controlledBackground ? background.backgroundOffsetY + background.backgroundScaleY * bandTop / backingHeight() : background.backgroundOffsetY + bandTop / dpr / backdrop.logicalHeight
    }))

    const lift = clamp(state.lift || 0, 0, 1)
    const grow = lift * 3 * dpr
    const navRect = [16 * dpr - grow, localNavY * dpr - grow * .5, Math.max(1, width - 32) * dpr + grow * 2, 64 * dpr + grow]
    draw(baseTarget.texture, dockTarget, 1, [0, 0, 1, 1], 0, { refraction: 0, blur: 0, tint: 0, plain: true })
    drawScissored(baseTarget.texture, dockTarget, 2, navRect, 32 * dpr, { refraction: .9, blur: 2.8, tint, plain, lift, backgroundLuminance: state.backgroundLuminance })
    const shape = lensGeometry(width, localNavY, active, lift, finite(state.lensX, NaN), finite(state.tailLag, 0))
    const squash = clamp(state.squash || 0, 0, 1) * (1 - lift)
    shape.x -= 3.5 * squash
    shape.width += 7 * squash
    const compressedHeight = shape.height * (1 - .12 * squash)
    shape.y += (shape.height - compressedHeight) * .5
    shape.height = compressedHeight
    const lensHeight = shape.height * dpr
    const rect = [shape.x * dpr, shape.y * dpr, shape.width * dpr, lensHeight]
    // Reuse the first target: complete dock + crisp text becomes the lens input.
    draw(dockTarget.texture, baseTarget, navContent ? 4 : 1, rect, lensHeight * .5, { refraction: 0, blur: 0, tint: 0, plain, lift, active, backgroundLuminance: state.backgroundLuminance, squash: state.squash, navRect: [16 * dpr, localNavY * dpr, (width - 32) * dpr, 64 * dpr] })
    draw(baseTarget.texture, null, options.transparent ? 5 : 1, [0, 0, 1, 1], 0, { refraction: 0, blur: 0, tint: 0, plain: true, outputRect: navRect })
    if ((lift > 0 || navContent) && !plain) {
      // Leave space for the shadow outside the protruding ellipse.
      gl.enable(gl.SCISSOR_TEST)
      const x = Math.max(0, Math.floor(rect[0] - 12 * dpr))
      const y = Math.max(0, Math.floor(bandHeight() - rect[1] - rect[3] - 12 * dpr))
      gl.scissor(x, y + bandBottom(), Math.min(backingWidth() - x, Math.ceil(rect[2] + 24 * dpr)), Math.min(bandHeight() - y, Math.ceil(rect[3] + 24 * dpr)))
      draw(baseTarget.texture, null, 3, rect, lensHeight * .5, {refraction: .55 + 1.85 * lift * lift, blur: 0, tint: 0, plain, lift, active, backgroundLuminance: state.backgroundLuminance, overlay: !!options.transparent, outputRect: navRect, dockTexture: dockTarget.texture, navRect: [16 * dpr, localNavY * dpr, (width - 32) * dpr, 64 * dpr]})
      gl.disable(gl.SCISSOR_TEST)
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
    lastNavContent = null
    lastPageText = null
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
  return { setBackdrop, setNavContent, setPageTextMask, render, resize, dispose }
}

module.exports = { createRenderer, VERTEX_SHADER, FRAGMENT_SHADER }

