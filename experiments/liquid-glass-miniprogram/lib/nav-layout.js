// One coordinate system for icons, resting pill, lens and touch targets.
function navLayout(width) {
  const left = 23
  const item = (width - 46) / 4
  return {left, item, center: index => left + item * (index + .5)}
}
function recoverySquash(elapsed) {
  const t = Math.max(0, Math.min(1, elapsed / 180))
  if (t === 0 || t === 1) return 0
  return Math.sin(t * Math.PI * 2) * (1 - t) * (1 - t) * 1.6
}
module.exports = {navLayout, recoverySquash}
