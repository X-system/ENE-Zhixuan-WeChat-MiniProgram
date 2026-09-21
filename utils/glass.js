// Conservative heuristic, not a frame-rate guarantee. Unknown devices use lite.
function getGlassTier(api) {
  try {
    const info = api && (api.getDeviceInfo ? api.getDeviceInfo() : api.getSystemInfoSync ? api.getSystemInfoSync() : null)
    const level = Number(info && info.benchmarkLevel)
    if (info && Number.isFinite(level) && level >= 0) return level >= 20 ? 'standard' : 'lite'
    // iOS commonly reports an unavailable benchmark. Use a narrow known-model
    // allowlist; old/unknown models still keep the cheaper glass treatment.
    const iphone = info && String(info.model || '').match(/iPhone\s*(\d+)/i)
    return iphone && Number(iphone[1]) >= 12 ? 'standard' : 'lite'
  } catch (error) {
    return 'lite'
  }
}

module.exports = { getGlassTier }

