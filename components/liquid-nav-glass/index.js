const VERTEX_SHADER = `
attribute vec2 a_position;
varying vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}`

const FRAGMENT_SHADER = `
precision mediump float;
varying vec2 v_uv;
uniform vec2 u_resolution;
uniform float u_count;
uniform float u_position;
uniform float u_target;
uniform float u_velocity;
uniform float u_press;
uniform float u_time;
uniform float u_quality;

float roundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

float smoothUnion(float a, float b, float softness) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(softness, 0.001), 0.0, 1.0);
  return mix(b, a, h) - softness * h * (1.0 - h);
}

void main() {
  vec2 pixel = vec2(v_uv.x, 1.0 - v_uv.y) * u_resolution;
  float padding = 5.0;
  float slot = (u_resolution.x - padding * 2.0) / max(u_count, 1.0);
  float travel = min(abs(u_target - u_position), 1.25);
  float speed = min(abs(u_velocity) * 3.2 + travel * 0.22, 1.0);
  float direction = sign((u_target - u_position) + u_velocity * 1.8 + 0.0001);
  vec2 center = vec2(padding + slot * (u_position + 0.5), u_resolution.y * 0.5);
  center.x += direction * speed * slot * 0.028;

  float baseHalfWidth = (slot - 7.0) * 0.5;
  float expandedHalfWidth = baseHalfWidth * (1.0 + speed * 0.27 + u_press * 0.015);
  float leftEdge = 1.0 - smoothstep(0.08, 0.82, u_position);
  float rightEdge = smoothstep(u_count - 1.82, u_count - 1.08, u_position);
  center.x += (leftEdge - rightEdge) * (expandedHalfWidth - baseHalfWidth) * 0.92;
  float squeeze = speed * 0.052 + u_press * 0.035;
  vec2 halfSize = vec2(expandedHalfWidth, (u_resolution.y - 13.0) * 0.5 * (1.0 - squeeze));
  float radius = min(halfSize.y, halfSize.x) * (0.9 + speed * 0.05);
  vec2 local = pixel - center;
  local.y += sin(local.x * 0.055 + u_time * 8.0) * speed * 0.62;
  float core = roundedBox(local, halfSize, radius);
  float tailAmount = speed * (1.0 - max(leftEdge, rightEdge) * 0.72);
  vec2 tailLocal = local + vec2(direction * halfSize.x * 0.36 * tailAmount, -sin(u_time * 7.0) * tailAmount * 0.35);
  vec2 tailSize = vec2(halfSize.x * mix(0.5, 0.62, tailAmount), halfSize.y * 0.92);
  float tail = roundedBox(tailLocal, tailSize, radius * 0.78);
  float dist = smoothUnion(core, tail, mix(0.25, 5.2, tailAmount));
  float aa = mix(1.5, 1.0, u_quality);
  float body = 1.0 - smoothstep(-aa, aa, dist);
  float outer = (1.0 - smoothstep(0.0, 12.0, max(dist, 0.0))) * step(0.0, dist);
  float rim = 1.0 - smoothstep(0.0, 2.2, abs(dist + 0.15));
  float prismRim = 1.0 - smoothstep(0.0, 1.35, abs(dist + 2.1));
  float innerRim = (1.0 - smoothstep(0.0, 4.4, abs(dist + 5.6))) * body;

  vec2 n = local / max(halfSize, vec2(1.0));
  float topLight = pow(clamp(1.0 - (n.y + 1.0) * 0.5, 0.0, 1.0), 2.5);
  float bottomShade = pow(clamp((n.y + 1.0) * 0.5, 0.0, 1.0), 3.0);
  float caustic = 0.5 + 0.5 * sin(n.x * 8.5 + n.y * 3.2 + u_time * 5.5);
  caustic *= 0.5 + 0.5 * sin((n.x - n.y) * 10.0 - u_time * 3.5);
  float glint = pow(clamp(1.0 - length(n - vec2(-0.38, -0.68)) * 1.1, 0.0, 1.0), 6.0);
  float reflectionBand = pow(0.5 + 0.5 * sin(n.x * 12.0 + n.y * 2.4 - u_time * speed * 4.0), 7.0);
  float angle = atan(n.y, n.x);
  vec3 spectrum = 0.58 + 0.42 * cos(angle * 2.7 + vec3(0.0, 2.1, 4.2) + u_time * speed * 1.7);

  vec3 smoke = vec3(0.22, 0.39, 0.52);
  vec3 ice = vec3(0.54, 0.82, 0.96);
  vec3 pearl = vec3(0.98, 1.0, 1.0);
  vec3 bodyColor = mix(smoke, ice, 0.44 + caustic * 0.13);
  bodyColor = mix(bodyColor, pearl, topLight * 0.34 + glint * 0.68 + reflectionBand * 0.2);
  bodyColor = mix(bodyColor, vec3(0.10, 0.28, 0.43), bottomShade * 0.22);

  float chroma = speed * speed;
  vec3 rimColor = mix(mix(ice, pearl, topLight * 0.72 + glint * 0.8), spectrum, chroma * 0.72);
  vec3 color = bodyColor;
  color = mix(color, spectrum, prismRim * chroma * 0.58);
  color = mix(color, rimColor, rim * 0.95);
  color = mix(color, pearl, innerRim * (0.2 + topLight * 0.22));

  float bodyAlpha = body * (0.16 + topLight * 0.1 + caustic * 0.045 + reflectionBand * 0.06 + u_press * 0.015);
  float prismAlpha = prismRim * chroma * 0.38;
  float rimAlpha = rim * (0.72 + glint * 0.22);
  float shadowAlpha = outer * 0.18;
  vec3 shadowColor = vec3(0.05, 0.16, 0.25);
  float alpha = max(max(max(bodyAlpha, prismAlpha), rimAlpha), shadowAlpha);
  float edgeFade = smoothstep(0.0, 7.0, pixel.x) * smoothstep(0.0, 7.0, u_resolution.x - pixel.x);
  alpha *= edgeFade;
  color = mix(shadowColor, color, max(max(body, rim), prismRim));
  gl_FragColor = vec4(color, alpha);
}`

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value) || 0))
}

Component({
  options: { pureDataPattern: /^_/ },
  properties: {
    activeIndex: { type: Number, value: 0, observer: '_onActiveIndex' },
    pressedIndex: { type: Number, value: -1, observer: '_onPressedIndex' },
    count: { type: Number, value: 4 },
    tier: { type: String, value: 'lite' }
  },
  data: { ready: false },
  lifetimes: {
    ready() { this._detached = false; this._initCanvas() },
    detached() { this._detached = true; this._dispose() }
  },
  methods: {
    onCanvasError() { this._dispose() },
    _onActiveIndex(value) {
      const next = clamp(value, 0, Math.max(0, this.properties.count - 1))
      this._targetPosition = next
      if (!this._initialized) this._position = next
      else this._ensureFrame()
    },
    _onPressedIndex(value) {
      const pressed = Number(value)
      this._targetPress = pressed >= 0 && pressed === Number(this.properties.activeIndex) ? 1 : 0
      if (this._initialized) this._ensureFrame()
    },
    _initCanvas() {
      this.createSelectorQuery().select('#liquidNavCanvas').fields({ node: true, size: true }).exec(result => {
        const field = result && result[0]
        if (this._detached || !field || !field.node || !field.width || !field.height) return
        const canvas = field.node
        if (typeof canvas.requestAnimationFrame !== 'function') return
        let gl
        try {
          gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false })
        } catch (error) {
          return
        }
        if (!gl) return
        let ratio = 1
        try {
          const info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
          ratio = Math.min(Number(info.pixelRatio) || 1, this.properties.tier === 'standard' ? 2 : 1.35)
        } catch (error) {
          ratio = 1
        }
        canvas.width = Math.max(1, Math.round(field.width * ratio))
        canvas.height = Math.max(1, Math.round(field.height * ratio))
        const program = this._createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
        if (!program) return
        const buffer = gl.createBuffer()
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW)
        gl.useProgram(program)
        const position = gl.getAttribLocation(program, 'a_position')
        gl.enableVertexAttribArray(position)
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
        this._canvas = canvas
        this._gl = gl
        this._program = program
        this._buffer = buffer
        this._size = { width: field.width, height: field.height, ratio }
        this._uniforms = {
          resolution: gl.getUniformLocation(program, 'u_resolution'),
          count: gl.getUniformLocation(program, 'u_count'),
          position: gl.getUniformLocation(program, 'u_position'),
          target: gl.getUniformLocation(program, 'u_target'),
          velocity: gl.getUniformLocation(program, 'u_velocity'),
          press: gl.getUniformLocation(program, 'u_press'),
          time: gl.getUniformLocation(program, 'u_time'),
          quality: gl.getUniformLocation(program, 'u_quality')
        }
        this._position = clamp(this.properties.activeIndex, 0, Math.max(0, this.properties.count - 1))
        this._targetPosition = this._position
        this._velocity = 0
        this._press = 0
        this._targetPress = 0
        this._time = 0
        this._initialized = true
        this._draw()
        this.setData({ ready: true })
      })
    },
    _createProgram(gl, vertexSource, fragmentSource) {
      const compile = (type, source) => {
        const shader = gl.createShader(type)
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader)
          return null
        }
        return shader
      }
      const vertex = compile(gl.VERTEX_SHADER, vertexSource)
      const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
      if (!vertex || !fragment) return null
      const program = gl.createProgram()
      gl.attachShader(program, vertex)
      gl.attachShader(program, fragment)
      gl.linkProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program)
        return null
      }
      return program
    },
    _ensureFrame() {
      if (!this._initialized || this._frame) return
      this._lastFrame = 0
      this._frameCount = 0
      const animate = timestamp => {
        if (!this._initialized) return
        const now = Number(timestamp) || Date.now()
        const elapsed = this._lastFrame ? Math.min(2, Math.max(.35, (now - this._lastFrame) / 16.667)) : 1
        this._lastFrame = now
        this._frameCount += 1
        const pull = (this._targetPosition - this._position) * .12 * elapsed
        this._velocity = (this._velocity + pull) * Math.pow(.56, elapsed)
        this._position += this._velocity * elapsed
        const pressEase = 1 - Math.pow(.56, elapsed)
        this._press += (this._targetPress - this._press) * pressEase
        this._time += elapsed / 60
        this._draw()
        const moving = Math.abs(this._targetPosition - this._position) > .001 || Math.abs(this._velocity) > .001 || Math.abs(this._targetPress - this._press) > .006
        if (moving && this._frameCount < 70) this._frame = this._canvas.requestAnimationFrame(animate)
        else {
          this._position = this._targetPosition
          this._velocity = 0
          this._press = this._targetPress
          this._frame = null
          this._draw()
        }
      }
      this._frame = this._canvas.requestAnimationFrame(animate)
    },
    _draw() {
      const gl = this._gl
      if (!gl || !this._size) return
      const { width, height, ratio } = this._size
      gl.viewport(0, 0, Math.round(width * ratio), Math.round(height * ratio))
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.useProgram(this._program)
      gl.uniform2f(this._uniforms.resolution, width, height)
      gl.uniform1f(this._uniforms.count, Math.max(1, Number(this.properties.count) || 4))
      gl.uniform1f(this._uniforms.position, this._position)
      gl.uniform1f(this._uniforms.target, this._targetPosition)
      gl.uniform1f(this._uniforms.velocity, this._velocity)
      gl.uniform1f(this._uniforms.press, this._press)
      gl.uniform1f(this._uniforms.time, this._time)
      gl.uniform1f(this._uniforms.quality, this.properties.tier === 'standard' ? 1 : 0)
      gl.drawArrays(gl.TRIANGLES, 0, 6)
    },
    _dispose() {
      if (this._frame && this._canvas && typeof this._canvas.cancelAnimationFrame === 'function') this._canvas.cancelAnimationFrame(this._frame)
      this._frame = null
      if (this._gl) {
        if (this._buffer) this._gl.deleteBuffer(this._buffer)
        if (this._program) this._gl.deleteProgram(this._program)
      }
      this._initialized = false
      this._canvas = null
      this._gl = null
      this._buffer = null
      this._program = null
      if (!this._detached && this.data.ready) this.setData({ ready: false })
    }
  }
})
