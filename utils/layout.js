function getLayout() {
  let windowInfo = { windowWidth: 375, statusBarHeight: 20 }
  let capsule = null
  try {
    windowInfo = wx.getWindowInfo()
    capsule = wx.getMenuButtonBoundingClientRect()
  } catch (error) {
    // Old base libraries fall back to conservative iPhone spacing.
  }

  const windowWidth = windowInfo.windowWidth || 375
  const statusBarHeight = windowInfo.statusBarHeight || 20
  const validCapsule = capsule && capsule.width > 0 && capsule.left > windowWidth * .45
  const capsuleTop = validCapsule ? capsule.top : statusBarHeight + 6
  const capsuleBottom = validCapsule ? capsule.bottom : capsuleTop + 34
  const headerLeft = Math.max(10, Math.round(windowWidth * .032))
  const headerRight = validCapsule ? Math.max(96, Math.round(windowWidth - capsule.left + 8)) : headerLeft
  const headerTop = capsuleTop
  const headerHeight = Math.max(34, validCapsule ? capsule.height : 36)
  const availableWidth = windowWidth - headerLeft - headerRight

  return {
    headerLeft,
    headerRight,
    headerTop,
    headerHeight,
    headerCompact: availableWidth < 255,
    contentTop: capsuleBottom + 18,
    windowWidth
  }
}

module.exports = { getLayout }
