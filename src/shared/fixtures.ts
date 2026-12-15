import { clamp, unobstructed, type Level, type Vec } from './level.ts'

type Lamp = Vec & { kind: 'lamp'; h: number; w: number; d: number; amber?: boolean }
export function hallLamps(r: { x: number; z: number; w: number; d: number; ceiling: number }) {
  const lamps: Lamp[] = []
  const bays = Math.ceil(r.d / 5)
  for (let k = 0; k < bays; k++)
    for (const side of [-1, 1])
      lamps.push({
        kind: 'lamp',
        amber: side < 0,
        x: r.x + side * r.w * 0.257,
        y: r.ceiling - 1.42,
        z: r.z + ((k + 0.5) / bays - 0.5) * r.d,
        w: 2.65,
        h: 0.1,
        d: 0.32,
      })
  return lamps
}
export function narrowLamps(level: Level) {
  const lamps: Lamp[] = []
  for (const r of level.rooms?.slice(2) ?? []) {
    if (r.w >= 10 && r.d >= 10) continue
    for (const dir of [-1, 1])
      lamps.push({
        kind: 'lamp',
        x: r.x,
        y: r.ceiling - 0.26,
        z: r.z + dir * r.d * 0.34,
        w: r.w - 0.2,
        h: 0.048,
        d: 0.12,
      })
  }
  return lamps
}
export function practicals(level: Level) {
  const rooms = level.rooms?.slice(0, 2) ?? [{ x: 0, z: 0, w: level.w, d: level.d, ceiling: 9 }]
  return [...rooms.flatMap(hallLamps), ...narrowLamps(level)]
}

// Optical centre of the adjacent luminous strips. The overlap prevents
// the shadow from flipping as the body crosses a bay boundary. An opaque
// mezzanine or press above the pelvis blocks the overhead contribution.
export function lightSlope(level: Level, lamps: Lamp[], at: Vec) {
  let x = 0,
    z = 0,
    energy = 0
  for (const lamp of lamps) {
    const h = lamp.y - at.y
    const dz = lamp.z - at.z
    if (h < 0.24 || Math.abs(dz) > 6.4) continue
    const dx = lamp.x - at.x + clamp(at.x - lamp.x, -lamp.w * 0.42, lamp.w * 0.42)
    const d2 = dx * dx + dz * dz
    if (d2 >= 40.96) continue
    const v = 1 - d2 / 40.96
    const w = (v * v * h * h) / (d2 + h * h + 1) ** 2
    if (w < 0.00005 || !unobstructed(level, at, { x: at.x + dx, y: lamp.y, z: lamp.z })) continue
    x += (w * dx) / h
    z += (w * dz) / h
    energy += w
  }
  const k = 1 / (0.003 + energy)
  const scale = k / Math.max(1, (Math.hypot(x, z) * k) / 0.94)
  return { x: x * scale, z: z * scale, lit: Math.min(1, energy * 44) }
}
