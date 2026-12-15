import { clamp, type Vec, type Level } from '../shared/level.ts'
import type { Body } from '../shared/rules.ts'
import type { Outlet } from './air.ts'

export const cols = 7,
  rows = 10,
  dx = 0.228,
  dy = 0.218,
  top = 4.62
export type Hanger = Vec & { nx: number; nz: number; design: number; phase: number; fan: number }
// Coordinates are local to the front of the wall. Keep the whole moving
// sheet out of the playable volume, including ledges and elevated catwalks.
export function printPosition(
  level: Level,
  x: number,
  z: number,
  nx: number,
  nz: number,
  design: number,
  fans: Outlet[],
): Hanger | undefined {
  const cx = x + 0.56 * nx,
    cz = z + 0.56 * nz
  for (const block of level.blocks) {
    if (
      block.kind === 'floor' ||
      block.kind === 'wall' ||
      block.y + block.h * 0.5 < 0.85 ||
      block.y - block.h * 0.5 > top + 0.5
    )
      continue
    if (Math.abs(block.x - cx) < block.w / 2 + 0.92 && Math.abs(block.z - cz) < block.d / 2 + 0.92) return
  }
  let fan = 0
  for (const outlet of fans) {
    const f = Math.max(0, 1 - Math.hypot(outlet.x - x, outlet.z - z) / 9)
    fan += f
  }
  return {
    x: x + 0.418 * nx,
    y: top,
    z: z + 0.418 * nz,
    nx,
    nz,
    design,
    fan,
    phase: Math.sin(x * 0.49 - z * 0.79) * 3,
  }
}

const count = cols * rows,
  h = 1 / 90
const pinned = (i: number) => i < cols
const rest = Float64Array.from({ length: cols }, (_, i) => 0.018 * Math.cos(Math.PI * i))
const seams: [number, number, number][] = []
for (let j = 0; j < rows; j++)
  for (let i = 0; i < cols; i++) {
    const a = j * cols + i
    if (i) seams.push([a, a - 1, dx])
    if (j) seams.push([a, a - cols, dy])
    if (j && i) {
      const bias = Math.sqrt(dx * dx + dy * dy)
      seams.push([a, a - cols - 1, bias], [a - 1, a - cols, bias])
    }
  }
export class Broadside {
  p: Vec[] = []
  prev: Vec[] = []
  private time = 0
  private lag = 0
  readonly mount: Hanger
  constructor(mount: Hanger) {
    this.mount = mount
    for (let i = 0; i < count; i++) {
      const x = i % cols,
        y = Math.floor(i / cols)
      const point = { x: (x - 3) * (dx - 0.003), y: -y * dy, z: rest[x] }
      this.p.push(point)
      this.prev.push({ ...point })
    }
  }
  step(dt: number, viewer?: Body) {
    this.lag += clamp(dt, 0, 0.125)
    const { x, z, nx, nz, fan, phase } = this.mount
    let wake = 0,
      lateral = 0
    if (viewer) {
      const u = viewer.x - x,
        v = viewer.z - z
      const front = u * nx + v * nz
      const speed = Math.hypot(viewer.vx, viewer.vz)
      if (front > 0 && front < 2.8 && speed > 1.3 && viewer.y < top) {
        wake = clamp(1 - (u * u + v * v) / 8, 0, 1) * Math.min(7, speed)
        lateral = (-nz * viewer.vx + nx * viewer.vz) / speed
      }
    }
    while (this.lag + 1e-10 >= h) {
      this.lag -= h
      this.time += h
      const low = Math.sin(3.2 * this.time + phase)
      const gust = Math.sin(8.7 * this.time - 2 * phase)
      const gust2 = Math.cos(this.time * 5.2 + phase)
      for (let i = cols; i < count; i++) {
        const q = this.p[i],
          l = this.prev[i],
          v = Math.floor(i / cols) / (rows - 1)
        const ax = (q.x - l.x) * 0.972 + (gust * 0.06 + wake * 0.65 * lateral) * h * h * v
        const ay = (q.y - l.y) * 0.972 - 9.81 * h * h
        const force =
          (0.12 + fan * 0.53) * (0.65 + 0.85 * low + 0.35 * gust * q.x + gust2 * v) + wake * v * 1.41
        const az = (q.z - l.z) * 0.97 + (force - 6.8 * (q.z - rest[i % cols] * (1 - v * 0.65))) * h * h
        l.x = q.x
        l.y = q.y
        l.z = q.z
        q.x += ax
        q.y += ay
        q.z += az
      }
      for (let pass = 0; pass < 4; pass++) {
        for (let k = 0; k < seams.length; k++) {
          const seam = seams[pass % 2 ? k : seams.length - 1 - k],
            i = seam[0],
            j = seam[1],
            d = seam[2]
          const a = this.p[i],
            b = this.p[j]
          const x = a.x - b.x,
            y = a.y - b.y,
            z = a.z - b.z
          const delta = 1 - d / Math.sqrt(x * x + y * y + z * z)
          if (!pinned(i)) {
            const sa = pinned(j) ? delta : delta * 0.5
            a.x -= sa * x
            a.y -= sa * y
            a.z -= sa * z
          }
          if (!pinned(j)) {
            const sb = pinned(i) ? delta : delta * 0.5
            b.x += sb * x
            b.y += sb * y
            b.z += sb * z
          }
        }
        for (let i = cols; i < count; i++) this.p[i].z = clamp(this.p[i].z, -0.134, 0.315)
      }
    }
  }
}
