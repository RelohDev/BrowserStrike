import { clamp, type Vec, type Level } from '../shared/level.ts'
// Three complete impressions per eight-second loop.
export const printRate = 3 / 8

export function machinery(level: Level, at: Vec, yaw: number) {
  // Long presses can be 24 m wide. A source at the machine's centre would
  // be too far from a listener standing right beside either end.
  let nearest = 40,
    weight = 0,
    leftRight = 0
  for (const b of level.blocks) {
    if (b.kind !== 'press') continue
    const x = clamp(at.x, b.x - b.w * 0.5, b.x + b.w * 0.5) - at.x
    const z = clamp(at.z, b.z - b.d * 0.5, b.z + b.d * 0.5) - at.z
    const y = clamp(at.y, b.y - b.h * 0.5, b.y + b.h * 0.5) - at.y
    const range = Math.hypot(x, y, z),
      contribution = 1 / (1 + range * range)
    nearest = Math.min(nearest, range)
    leftRight += (contribution * (x * Math.cos(yaw) - z * Math.sin(yaw))) / Math.max(0.35, range)
    weight += contribution
  }
  return { nearest, pan: (0.57 * leftRight) / Math.max(0.02, weight) }
}
