import type { Body } from '../shared/rules.ts'
import { gradient } from '../shared/stairs.ts'
import { clamp, wallDistance, floorHeight, type Level } from '../shared/level.ts'

// Distances between joint centres in bind pose (metres).
export const thighLength = 0.394,
  shinLength = 0.412,
  ankleHeight = 0.117
const angle = (cos: number) => Math.acos(clamp(cos, -1, 1))

// Solve in a bend plane rotated towards the outside of each hip.
// A fixed pelvis-relative plane makes the knees cross in a deep squat.
export function bend(x: number, down: number, z: number, sign: number, pelvisYaw: number, squat: number) {
  const yaw = sign * (0.135 + 0.184 * squat) - 0.93 * pelvisYaw
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const lateral = x * c - z * s,
    forward = x * s + z * c
  const vertical = Math.hypot(down, lateral)
  const d = clamp(
    Math.hypot(vertical, forward),
    Math.abs(thighLength - shinLength) + 0.01,
    thighLength + shinLength - 0.001,
  )
  const a = thighLength,
    b = shinLength
  const thigh = -Math.atan2(forward, vertical) - angle((a * a + d * d - b * b) / (2 * a * d))
  const knee = angle((d * d - a * a - b * b) / (2 * a * b))
  return { yaw, roll: Math.atan2(lateral, down), thigh, knee }
}

// Sweep the sole in the ground plane. A foot can land on the next step
// even when only the front of the boot projects over the riser. Higher
// obstacles shorten a stride. This never changes the collision capsule.
export function sole(level: Level, p: Body, x: number, z: number, sign: number) {
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const toe = p.yaw + 0.055 * sign,
    ac = Math.abs(Math.cos(toe)),
    as = Math.abs(Math.sin(toe))
  const halfX = 0.079 * ac + 0.124 * as,
    halfZ = 0.079 * as + 0.124 * ac
  const forwardX = 0.047 * Math.sin(toe),
    forwardZ = 0.047 * Math.cos(toe)
  const dx = x * c + z * s + forwardX,
    dz = z * c - x * s + forwardZ
  let fraction = 1
  for (const b of level.blocks) {
    const high = b.y + 0.5 * b.h
    if (high <= p.y + 0.225 || high - b.h > p.y + 0.245) continue
    const w = halfX + b.w * 0.5,
      depth = halfZ + b.d * 0.5
    const u = b.x - p.x,
      v = b.z - p.z
    if (Math.abs(u) > w + Math.abs(dx) || Math.abs(v) > depth + Math.abs(dz)) continue
    let start = 0,
      end = fraction
    if (dx) {
      const extent = Math.sign(dx) * w
      start = Math.max(start, (u - extent) / dx)
      end = Math.min(end, (u + extent) / dx)
    }
    if (dz) {
      const extent = Math.sign(dz) * depth
      start = Math.max(start, (v - extent) / dz)
      end = Math.min(end, (v + extent) / dz)
    }
    if (start < end) fraction = start
  }
  const centerX = p.x + fraction * dx,
    centerZ = p.z + fraction * dz
  let height = -Infinity
  for (const b of level.blocks) {
    const top = b.y + 0.5 * b.h
    if (
      top <= height ||
      top > p.y + 0.225 ||
      Math.abs(centerX - b.x) > 0.5 * b.w + halfX - 0.017 ||
      Math.abs(centerZ - b.z) > 0.5 * b.d + halfZ - 0.017
    )
      continue
    height = top
  }
  return { x: centerX - forwardX, z: centerZ - forwardZ, y: Math.abs(height - p.y) < 0.24 ? height : p.y }
}

// The forward boot usually leaves the support surface on descent. Keep
// its heel on the ramp envelope, limit reach at taller obstacles, and
// place its contact patch only on a real tread within reach of the sole.
export function slideBoot(level: Level | undefined, p: Body, sign: number, extended: boolean) {
  const x = sign * 0.16,
    c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  const grade = level ? gradient(level, p) : 0
  const clear = level
    ? wallDistance(level, { x: p.x + x * c, y: p.y + 0.162, z: p.z - x * s }, { x: s, y: 0, z: c }, 0.087) -
      0.209
    : Infinity
  const along = grade * c
  const reach = clamp(clear, 0.01, extended ? 0.661 / Math.sqrt(1 + along * along) : 0.079)
  const lift = clamp(grade * (reach * c - x * s), -0.29, 0.162)
  const tilt = extended ? -0.44 * clamp(reach / 0.661, 0, 1) : 0
  const roll = tilt - Math.atan(along) * 0.8
  const contact = level
    ? floorHeight(level, {
        x: p.x + x * c + (reach + 0.045) * s,
        z: p.z - x * s + (reach + 0.045) * c,
        y: p.y + 0.148,
      }) - p.y
    : 0
  const floor = Number.isFinite(contact) ? contact : -1
  const heel = Math.max(lift, floor)
  return { x, z: reach, lift: heel + 0.076 * Math.abs(roll), roll, floor }
}
