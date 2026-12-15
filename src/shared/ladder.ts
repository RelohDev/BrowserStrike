import { clamp, mix, type Level } from './level.ts'
import { HZ, keys, type Control, type Body } from './rules.ts'

export type Ride = {
  index: number
  progress: number
  direction: number
  x: number
  z: number
  entry: number
  held: number
}
const over = 1.18
const reach = 0.55

export function ladderAt(level: Level, p: Body) {
  if (!level.ladders || !p.ground || p.slide || p.climb) return
  const index = level.ladders.findIndex((l) => {
    if (Math.abs(l.x - p.x) > 0.82) return false
    const depth = (p.z - l.z) * l.dir
    return (
      (Math.abs(p.y) < 0.06 && depth >= -1.42 && depth <= 0.22) ||
      (Math.abs(p.y - l.top) < 0.06 && depth >= -0.22 && depth <= 1.42)
    )
  })
  if (index < 0) return
  const up = p.y < 0.1
  return {
    index,
    progress: up ? 0 : level.ladders[index].top + over,
    direction: up ? 1 : -1,
    x: p.x,
    z: p.z,
    entry: 0,
    held: 0,
  }
}

// Each route follows a vertical line outside the deck and crosses the lip only
// once the feet clear it. The entry blend is replayable after reconciliation.
export function ride(level: Level, p: Body, i: Control) {
  const use = !!(i.bits & keys.use)
  const attach = use && !p.useHeld
  p.useHeld = use
  if (!p.ladder && attach) p.ladder = ladderAt(level, p) ?? 0
  if (!p.ladder) return false
  const r = { ...p.ladder }
  const l = level.ladders![r.index]
  const jump = !!(i.bits & keys.jump)
  const release = jump && !p.jump
  p.jump = jump
  p.jumpBuffer = p.edgeGrace = p.impact = p.land = p.takeoff = p.crouch = p.slideBuffer = 0
  if (release) {
    p.ladder = 0
    p.ground = false
    p.vx = 0
    p.vz = -l.dir * 2.35
    p.vy = 2.45
    return true
  }
  const end = l.top + over
  if (!r.entry) r.held = Math.sign(i.z)
  if (r.entry < 7) r.entry++
  else {
    if (r.entry < 8) r.entry++
    if (Math.sign(i.z) !== r.held) {
      r.held = Math.sign(i.z)
      if (r.held) r.direction = r.held
    }
    r.progress = clamp(r.progress + (r.direction * 3.6) / HZ, 0, end)
  }
  const blend = r.entry / 8
  const x = mix(r.x, l.x, blend),
    z = mix(r.z, l.z + l.dir * (Math.max(0, r.progress - l.top) - reach), blend)
  p.vx = (x - p.x) * HZ
  p.vz = (z - p.z) * HZ
  const y = Math.min(l.top, r.progress) + 0.012
  p.vy = (y - p.y) * HZ
  p.x = x
  p.y = y
  p.z = z
  p.ground = r.entry === 8 && (r.progress === 0 || r.progress === end)
  p.ladder = p.ground ? 0 : r
  if (p.ground) p.vx = p.vy = p.vz = 0
  return true
}
