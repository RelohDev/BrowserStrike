import { angle, clamp, distance, type Vec } from '../shared/level.ts'
import { HZ, type Body, type EscortPose, type Hostage } from '../shared/rules.ts'

// Leave room for a second person following around the same obstacle. Only
// yield to a walker ahead moving in a similar direction. Never wait for a
// stationary person who may be stuck at another approach to the same corner.
export function followRate(f: Body, dest: Vec, leader: Vec, peers: Hostage[], index: number, clear: boolean) {
  const d = distance(dest, f)
  let rate = Math.min(0.84, Math.max(0.36, d * 3.2))
  if (clear) rate = Math.min(rate, Math.max(0.16, (distance(f, leader) - 1.15) * 1.23))
  for (let k = 0; k < peers.length; k++) {
    const other = peers[k]
    if (
      k === index ||
      other.saved ||
      other.leader !== peers[index].leader ||
      Math.abs(f.y - other.pos.y) > 0.62
    )
      continue
    const gap = distance(f, other.pos)
    if (gap > 1.35 || d < 0.001) continue
    const ahead = ((other.pos.x - f.x) * (dest.x - f.x) + (other.pos.z - f.z) * (dest.z - f.z)) / d
    if (gap - ahead > 0.23 || (ahead < 0.04 && k > index)) continue
    const along = other.gait ? (other.gait.vx * (dest.x - f.x) + other.gait.vz * (dest.z - f.z)) / d : 0
    if (along < 0.4 && !clear) continue
    rate = Math.min(rate, clamp(along / 5 + (gap - 0.91) * 1.12, clear ? 0 : 0.15, 0.84))
  }
  return rate
}

// Rapier can deflect the velocity on a riser. Match the feet to measured
// ground travel and let the shoulders follow through a turn over several ticks.
export function escortPose(h: Hostage, f: Body, focus?: Vec): EscortPose {
  const vx = (f.x - h.pos.x) * HZ,
    vz = (f.z - h.pos.z) * HZ
  const previous = h.gait?.yaw ?? Math.PI
  const gaze = focus && distance(focus, f) > 0.3 ? Math.atan2(focus.x - f.x, focus.z - f.z) : undefined
  const moving = Math.hypot(vx, vz) > 0.21
  const heading = moving ? Math.atan2(vx, vz) : (gaze ?? previous)
  const limit = (moving ? 7.3 : 3.9) / HZ
  const yaw = angle(previous + clamp(angle(heading - previous), -limit, limit))
  const old = h.gait?.look ?? 0
  const target = clamp(angle((gaze ?? heading) - yaw), -0.71, 0.71)
  return {
    vx,
    vz,
    yaw,
    look: old + clamp(target - old, -5 / HZ, 5 / HZ),
    vy: f.vy,
    ground: f.ground,
    land: f.land,
    impact: f.impact,
    pace: f.pace,
  }
}
