const {navLayout} = require('./nav-layout')
// A damped trailing mass: fast movement stretches the lens, then momentum
// carries the tail past the head on a sudden stop. Fixed substeps avoid FPS dependence.
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x))
function createSpring(x) { return {x, target: x, v: 0} }
function stepSpring(s, target, elapsed, limit) {
  let dt = clamp(elapsed, 0, .05)
  const duration = dt, previous = s.target
  let time = 0
  while (dt > 0) {
    const h = Math.min(dt, 1 / 120)
    time += h
    const goal = previous + (target - previous) * time / duration
    s.v = clamp(s.v + (210 * (goal - s.x) - 18 * s.v) * h, -2200, 2200)
    s.x += s.v * h
    s.x = clamp(s.x, goal - limit, goal + limit)
    dt -= h
  }
  s.target = target
  const moving = Math.abs(target - s.x) > .08 || Math.abs(s.v) > .8
  if (!moving) { s.x = target; s.v = 0 }
  return {lag: clamp(target - s.x, -limit, limit), moving}
}
function lensGeometry(width, navY, active, lift, x, lag) {
  const item = navLayout(width).item + lift * 1.5
  const base = item + 6 + 6 * lift
  const tail = clamp(Number(lag) || 0, -base * .85, base * .85) * lift
  const stretch = Math.abs(tail)
  const w = Math.min(width - 20, base + stretch * .82)
  const h = (56 + 21 * lift) * (1 - Math.min(.13, stretch / base * .16))
  const head = Number.isFinite(x) ? x : navLayout(width).center(active)
  const cx = clamp(head - tail * .36, w / 2 + 20 - 10 * lift, width - w / 2 - 20 + 10 * lift)
  return {x: cx - w / 2, y: navY + 32 - h / 2, width: w, height: h}
}
module.exports = {createSpring, stepSpring, lensGeometry}


