// Conservative heuristic, not a frame-rate guarantee. Unknown devices use lite.
function getGlassTier(api) {
  try {
    const info = api && (api.getDeviceInfo ? api.getDeviceInfo() : api.getSystemInfoSync ? api.getSystemInfoSync() : null)
    const level = Number(info && info.benchmarkLevel)
    return info && Number.isFinite(level) && level >= 20 ? 'standard' : 'lite'
  } catch (error) {
    return 'lite'
  }
}

module.exports = { getGlassTier }
