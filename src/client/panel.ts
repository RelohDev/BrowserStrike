import { clamp, type Block, type Level, type Vec } from '../shared/level.ts'

// The decorative aluminium grid subdivides a continuous collider. Use the
// exact frame spacing from the mesh also when clipping a decal to one pane.
export function grid(b: Block) {
  const alongZ = b.d > b.w
  const length = Math.max(b.w, b.d)
  const count = Math.max(1, Math.round(length / 2))
  const bottom = b.y - b.h / 2
  return { alongZ, length, count, bottom, unit: length / count }
}
export function paneAt(level: Level, hit: Vec) {
  for (const b of level.blocks) {
    if (b.kind !== 'glass') continue
    const { alongZ, length, count, bottom, unit } = grid(b)
    const plane = alongZ ? b.x : b.z
    const u = alongZ ? hit.z : hit.x
    const side = (alongZ ? hit.x : hit.z) - plane
    if (Math.abs(Math.abs(side) - Math.min(b.w, b.d) / 2) > 0.009) continue
    const offset = u - (alongZ ? b.z : b.x) + length * 0.5
    const row = Math.floor(offset / unit)
    if (row < 0 || row >= count) continue
    const h = hit.y - bottom
    const low = h < 0.86 ? 0.096 : 0.951
    const high = h < 0.86 ? 0.819 : b.h - 0.096
    const x = offset - row * unit
    if (h < low || h > high || x < 0.046 || x > unit - 0.046) continue
    const seed =
      Math.imul(Math.round(hit.x * 1000), 93097) ^
      Math.imul(Math.round(hit.z * 1000), 49201) ^
      Math.imul(Math.round(hit.y * 1000), 233)
    const r = 0.42 + ((seed >>> 8) & 255) / 1190
    return {
      alongZ,
      plane,
      seed,
      r,
      face: Math.sign(side),
      u,
      y: hit.y,
      left: u - clamp(x - 0.046, 0, r),
      right: u + clamp(unit - 0.046 - x, 0, r),
      bottom: hit.y - clamp(h - low, 0, r),
      top: hit.y + clamp(high - h, 0, r),
    }
  }
}
export type Pane = NonNullable<ReturnType<typeof paneAt>>
