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
uniform float u_velocity;
uniform float u_press;
uniform float u_time;
uniform float u_quality;

float roundedBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

void main() {
  vec2 pixel = vec2(v_uv.x, 1.0 - v_uv.y) * u_resolution;
  float padding = 5.0;
  float slot = (u_resolution.x - padding * 2.0) / max(u_count, 1.0);
  float speed = min(abs(u_velocity) * 1.55, 1.0);
  float direction = sign(u_velocity + 0.0001);
  vec2 center = vec2(padding + slot * (u_position + 0.5), u_resolution.y * 0.5);
  center.x += direction * speed * 2.2;

  float squeeze = speed * 0.075 + u_press * 0.075;
  vec2 halfSize = vec2((slot - 4.0) * 0.5 * (1.0 + speed * 0.18 + u_press * 0.035), (u_resolution.y - 10.0) * 0.5 * (1.0 - squeeze));
  float radius = min(halfSize.y, halfSize.x) * (0.82 + speed * 0.08);
  vec2 local = pixel - center;
  local.y += sin(local.x * 0.045 + u_time * 7.0) * speed * 1.2;
  float dist = roundedBox(local, halfSize, radius);
  float aa = mix(1.5, 1.0, u_quality);
  float body = 1.0 - smoothstep(-aa, aa, dist);
  float outer = (1.0 - smoothstep(0.0, 11.0, max(dist, 0.0))) * step(0.0, dist);
  float rim = 1.0 - smoothstep(0.0, 3.1, abs(dist + 0.25));
  float innerRim = (1.0 - smoothstep(0.0, 5.5, abs(dist + 5.2))) * body;

  vec2 n = local / max(halfSize, vec2(1.0));
  float topLight = pow(clamp(1.0 - (n.y + 1.0) * 0.5, 0.0, 1.0), 2.2);
  float sideLight = pow(clamp(1.0 - abs(n.x + 0.62), 0.0, 1.0), 4.0);
  float caustic = 0.5 + 0.5 * sin((n.x * 5.2 + n.y * 2.4) + u_time * 5.0);
  caustic *= 0.5 + 0.5 * sin((n.x - n.y) * 7.0 - u_time * 3.0);
  float glint = pow(clamp(1.0 - length(n - vec2(-0.42, -0.58)) * 1.15, 0.0, 1.0), 5.0);

  vec3 coolBlue = vec3(0.22, 0.62, 0.91);
  vec3 iceBlue = vec3(0.55, 0.84, 1.0);
  vec3 pearl = vec3(0.96, 0.99, 1.0);
  vec3 bodyColor = mix(coolBlue, iceBlue, 0.36 + caustic * 0.16);
  bodyColor = mix(bodyColor, pearl, topLight * 0.55 + glint * 0.75);
  bodyColor += vec3(0.02, 0.09, 0.14) * sideLight;

  vec3 rimColor = mix(vec3(0.18, 0.66, 0.98), pearl, topLight * 0.85 + glint);
  rimColor += vec3(0.11, 0.03, 0.12) * smoothstep(0.25, 1.0, n.x) * (1.0 - topLight) * 0.32;
  vec3 color = bodyColor;
  color = mix(color, rimColor, rim * 0.92);
  color = mix(color, pearl, innerRim * (0.13 + topLight * 0.2));

  float bodyAlpha = body * (0.24 + topLight * 0.13 + caustic * 0.055 + u_press * 0.035);
  float rimAlpha = rim * (0.62 + glint * 0.25);
  float shadowAlpha = outer * 0.12;
  vec3 shadowColor = vec3(0.08, 0.28, 0.46);
  float alpha = max(max(bodyAlpha, rimAlpha), shadowAlpha);
  color = mix(shadowColor, color, max(body, rim));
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
        const pull = (this._targetPosition - this._position) * .19 * elapsed
        this._velocity = (this._velocity + pull) * Math.pow(.72, elapsed)
        this._position += this._velocity * elapsed
        const pressEase = 1 - Math.pow(.56, elapsed)
        this._press += (this._targetPress - this._press) * pressEase
        this._time += elapsed / 60
        this._draw()
        const moving = Math.abs(this._targetPosition - this._position) > .001 || Math.abs(this._velocity) > .001 || Math.abs(this._targetPress - this._press) > .006
        if (moving && this._frameCount < 90) this._frame = this._canvas.requestAnimationFrame(animate)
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
