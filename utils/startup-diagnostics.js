// Bounded startup checkpoints, mirrored best-effort to WeChat's native log service.
// A successful native write is not an acknowledgement of cloud delivery.
const BUILD = 'PC-DIAG-02'
const STORAGE_KEY = 'ene-startup-diagnostics-v1'
const LIMIT = 40
let startedAt = 0
let entries = []
let watchdogStarted = false
let logger = null
let loggerState = 'pending'
let flushQueued = false
let reportQueue = []
let queuedCount = 0
let nativeWrites = 0
function now() { try { return Date.now() } catch (_) { return 0 } }
startedAt = now()
let traceId = String(startedAt)
try { traceId += '-' + Math.random().toString(36).slice(2, 10) } catch (_) {}
function text(value, max = 160) {
  try {
    return String(value == null ? '' : value).split(/[\r\n]/)[0]
      .replace(/https?:\/\/\S+/gi, '[url]').replace(/\S+@\S+\.[^\s]+/g, '[email]').replace(/\b\d{6,}\b/g, '[number]').slice(0, max)
  } catch (_) { return '' }
}
function snapshot() {
  try { return { build: BUILD, startedAt, traceId,
    remote: { transport: 'wechat-native', state: loggerState, nativeWrites, delivery: 'unverified' },
    entries: entries.map(row => Object.assign({}, row)) } }
  catch (_) { return { build: BUILD, startedAt: 0, entries: [] } }
}
function flush() {
  flushQueued = false
  try {
    if (loggerState === 'pending') {
      loggerState = 'unavailable'
      if (typeof wx !== 'undefined' && typeof wx.getRealtimeLogManager === 'function') {
        logger = wx.getRealtimeLogManager()
        if (logger && typeof logger.info === 'function') {
          loggerState = 'ready'
          // The filter identifies this diagnostic build, never a user/account.
          try { if (typeof logger.setFilterMsg === 'function') logger.setFilterMsg('ENE-' + BUILD) } catch (_) {}
        }
      }
    }
    const batch = reportQueue
    reportQueue = []
    if (loggerState !== 'ready') return
    for (const row of batch) {
      // Each bounded row stays well below the platform's 5KB per-call limit.
      logger.info('ENE_STARTUP', { build: BUILD, traceId, checkpoint: row })
      nativeWrites++
    }
  } catch (_) {
    loggerState = 'write-failed'
    reportQueue = []
  }
}
function queueReport(row) {
  try {
    if (queuedCount >= LIMIT || (loggerState !== 'pending' && loggerState !== 'ready')) return
    if (typeof setTimeout !== 'function') { loggerState = 'unavailable'; return }
    reportQueue.push(Object.assign({}, row))
    queuedCount++
    if (!flushQueued) { flushQueued = true; setTimeout(flush, 0) }
  } catch (_) { loggerState = 'unavailable'; reportQueue = [] }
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
    queueReport(row)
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
