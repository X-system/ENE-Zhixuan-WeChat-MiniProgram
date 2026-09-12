function getLayout() {
  let info = {}
  let capsule = null
  try { info = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync() } catch (error) {}
  // A window-info failure must not discard a valid native capsule rectangle.
  try { capsule = wx.getMenuButtonBoundingClientRect() } catch (error) {}
  info = info || {}
  const windowWidth = Number(info.windowWidth) > 0 ? Number(info.windowWidth) : 375
  const statusBarHeight = Number.isFinite(info.statusBarHeight) ? Math.max(0, info.statusBarHeight) : 20
  const validCapsule = capsule && Number.isFinite(capsule.left) && Number.isFinite(capsule.top) &&
    capsule.width > 0 && capsule.height > 0 && capsule.left > windowWidth * .45 &&
    capsule.left + capsule.width <= windowWidth + 1 && capsule.top >= 0
  const headerLeft = Math.max(12, Math.min(24, Math.round(windowWidth * .032)))
  // Reserve the native menu area even when its API is temporarily unavailable.
  const headerRight = validCapsule ? Math.ceil(windowWidth - capsule.left + 10) : 106
  const headerTop = validCapsule ? capsule.top : statusBarHeight + 6
  const headerHeight = validCapsule ? capsule.height : 32
  const availableWidth = windowWidth - headerLeft - headerRight
  return {
    headerLeft, headerRight, headerTop, headerHeight,
    headerCompact: availableWidth < 230,
    contentTop: headerTop + headerHeight + 14,
    windowWidth,
    statusBarHeight
  }
}

module.exports = { getLayout }
