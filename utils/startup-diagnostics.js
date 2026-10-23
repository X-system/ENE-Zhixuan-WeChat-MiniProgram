// Local, bounded startup checkpoints. No network requests or business data.
const BUILD = 'PC-DIAG-01'
const STORAGE_KEY = 'ene-startup-diagnostics-v1'
const LIMIT = 40
let startedAt = 0
let entries = []
let watchdogStarted = false
function now() { try { return Date.now() } catch (_) { return 0 } }
startedAt = now()
function text(value, max = 160) {
  try {
    return String(value == null ? '' : value).split(/[\r\n]/)[0]
      .replace(/https?:\/\/\S+/gi, '[url]').replace(/\b\d{6,}\b/g, '[number]').slice(0, max)
  } catch (_) { return '' }
}
function snapshot() {
  try { return { build: BUILD, startedAt, entries: entries.map(row => Object.assign({}, row)) } }
  catch (_) { return { build: BUILD, startedAt: 0, entries: [] } }
}
function mark(stage, details) {
  try {
    const row = { stage: text(stage, 64), ms: Math.max(0, now() - startedAt) }
    // Explicit metadata allowlist: never serialize query, storage, user or cart objects.
    if (details) for (const key of ['lastStage', 'platform', 'version', 'SDKVersion', 'error']) {
      if (details[key] != null) row[key] = text(details[key], key === 'error' ? 160 : 64)
    }
    entries.push(row)
    if (entries.length > LIMIT) entries.splice(8, entries.length - LIMIT)
    try { if (typeof console !== 'undefined' && typeof console.log === 'function') console.log('[ENE_STARTUP] ' + JSON.stringify(row)) } catch (_) {}
    return true
  } catch (_) { return false }
}
function error(stage, value) {
  try { return mark(stage, { error: value && (value.message || value.errMsg || value.reason) || value }) }
  catch (_) { return mark(stage, { error: 'Error details unavailable' }) }
}
function environment() {
  try {
    const api = typeof wx !== 'undefined' ? wx : null
    if (!api) return
    let device = {}, base = {}
    try { device = typeof api.getDeviceInfo === 'function' ? api.getDeviceInfo() || {} : typeof api.getSystemInfoSync === 'function' ? api.getSystemInfoSync() || {} : {} } catch (_) {}
    try { base = typeof api.getAppBaseInfo === 'function' ? api.getAppBaseInfo() || {} : device } catch (_) {}
    const platform = text(device.platform).toLowerCase()
    mark('app:environment', {
      platform: ['windows', 'mac', 'devtools', 'ios', 'android', 'ohos'].indexOf(platform) >= 0 ? platform : 'unknown',
      version: text(base.version, 24).replace(/[^0-9.a-z-]/gi, ''),
      SDKVersion: text(base.SDKVersion, 24).replace(/[^0-9.a-z-]/gi, '')
    })
  } catch (_) {}
}
function watchdog() {
  try {
    if (watchdogStarted || typeof setTimeout !== 'function') return
    watchdogStarted = true
    setTimeout(() => {
      try {
        const previous = entries.length ? entries[entries.length - 1].stage : 'none'
        mark('startup:watchdog', { lastStage: previous })
        // Extra platform reads happen after the startup checkpoint, not before first paint.
        environment()
        // Avoid adding synchronous native storage I/O to the original first-paint path.
        try { if (typeof wx !== 'undefined' && typeof wx.setStorageSync === 'function') wx.setStorageSync(STORAGE_KEY, snapshot()) } catch (_) {}
      } catch (_) {}
    }, 6000)
  } catch (_) {}
}
module.exports = { mark, error, snapshot, watchdog, BUILD, STORAGE_KEY }
