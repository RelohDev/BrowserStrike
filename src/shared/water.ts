import type { Pos } from './level.ts'

export type Puddle = { x: number; z: number; rx: number; rz: number }
export const puddle = (x: number, z: number, rx: number, rz: number): Puddle => ({ x, z, rx, rz })

// Positive values are water. A narrow negative band is the wet concrete at
// the edge. Rendering and movement sample this same contour, in metres.
export function depthAt({ x, z, rx, rz }: Puddle, u: number, v: number) {
  const a = (u - x) / rx,
    b = (v - z) / rz
  if (Math.abs(a) > 1.38 || Math.abs(b) > 1.38) return -1
  const p = u * 3.1 + v * 1.6,
    q = v * 4.3 - u * 1.43
  const changes =
    0.21 * Math.sin(p) * Math.cos(q * 0.74) +
    0.119 * Math.cos(q * 1.88 + p * 0.38) +
    0.079 * Math.sin(p * 4.15) * Math.cos(q * 2.7) +
    0.043 * Math.sin(p * 7.54 + q * 4.98) +
    0.022 * Math.sin(p * 17.6) * Math.sin(q * 15.3)
  return 0.88 - a * a - b * b + changes
}

export function wet(pools: readonly Puddle[] | undefined, p: Pos) {
  if (pools) for (const pool of pools) if (depthAt(pool, p.x, p.z) > 0) return true
  return false
}
