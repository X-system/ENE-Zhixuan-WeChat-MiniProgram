// One coordinate system for icons, resting pill, lens and touch targets.
function navLayout(width) {
  const left = 23
  const item = (width - 46) / 4
  return {left, item, center: index => left + item * (index + .5)}
}
function recoverySquash(elapsed) {
  // Gentle compression, then a longer monotonic recovery without an overshoot.
  if (elapsed <= 0 || elapsed >= 260) return 0
  if (elapsed < 60) return .55 * (.5 - .5 * Math.cos(Math.PI * elapsed / 60))
  return .55 * (.5 + .5 * Math.cos(Math.PI * (elapsed - 60) / 200))
}
module.exports = {navLayout, recoverySquash}

