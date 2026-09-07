function getLayout() {
  let windowInfo = { windowWidth: 375, statusBarHeight: 20 }
  let capsule = null
  try {
    windowInfo = wx.getWindowInfo()
    capsule = wx.getMenuButtonBoundingClientRect()
  } catch (error) {
    // Old base libraries fall back to conservative iPhone spacing.
  }

  const statusBarHeight = windowInfo.statusBarHeight || 20
  const capsuleBottom = capsule && capsule.bottom
    ? capsule.bottom
    : statusBarHeight + 36
  const headerTop = capsuleBottom + 10
  const headerHeight = 60

  return {
    headerTop,
    headerHeight,
    contentTop: headerTop + headerHeight + 18,
    windowWidth: windowInfo.windowWidth || 375
  }
}

module.exports = { getLayout }
