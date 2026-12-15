import { clamp, unobstructed, type Level, type Vec } from '../shared/level.ts'
import { randomGenerator } from '../shared/rules.ts'

export const revolutions = 1.625
export const vanes = 6
export type Outlet = Vec & { normal: number; phase: number }
const cache = new WeakMap<Level, Outlet[]>()

// These fixtures replace electrical cabinets only on the long outside walls.
// Keeping them above clear ground makes them scenery, outside the playable hull.
export function outlets(level: Level) {
  const prev = cache.get(level)
  if (prev) return prev
  const list: Outlet[] = []
  cache.set(level, list)
  if (!['hala-01', 'hala-02', 'drukarnia-mala', 'drukarnia-srednia', 'drukarnia'].includes(level.id))
    return list
  for (const w of level.blocks) {
    if (w.kind !== 'wall' || w.h < 7 || w.d < 19 || Math.abs(w.x) < level.w * 0.5 - 0.3) continue
    const n = Math.ceil(w.d / 4.5),
      normal = -Math.sign(w.x)
    const fractions = w.d >= 45 ? [0.28, 0.72] : [0.5]
    for (const f of fractions) {
      for (const offset of [0, -1, 1, -2, 2]) {
        const k = Math.floor(n * f) + offset,
          z = w.z + w.d * ((k + 0.5) / n - 0.5)
        if (k < 1 || k >= n - 1 || list.some((p) => Math.abs(p.x - w.x) < 1 && Math.abs(z - p.z) < 8))
          continue
        const x = w.x + normal * 0.27
        if (
          level.blocks.some(
            (b) =>
              b.kind !== 'wall' &&
              b.kind !== 'floor' &&
              b.y + b.h * 0.5 > 1.2 &&
              Math.abs(z - b.z) < b.d * 0.5 + 1.33 &&
              Math.abs(x - b.x) < b.w * 0.5 + 0.98,
          )
        )
          continue
        list.push({ x, y: 3.74, z, normal, phase: list.length * 1.14 + 0.6 })
        break
      }
    }
  }
  return list
}

export function hearVent(level: Level, at: Vec, yaw: number) {
  let total = 0,
    lateral = 0
  for (const mount of outlets(level)) {
    const x = mount.x - at.x,
      y = mount.y - at.y,
      z = mount.z - at.z
    const d = Math.hypot(x, y, z)
    if (d >= 14 || x * mount.normal > 0) continue
    const gain = (1 - d / 14) ** 2 * (unobstructed(level, at, mount) ? 0.72 : 0.12)
    total += gain
    lateral += (gain * (x * Math.cos(yaw) - z * Math.sin(yaw))) / Math.max(1.2, d)
  }
  return { gain: clamp(total, 0, 0.7), pan: (0.79 * lateral) / Math.max(0.01, total) }
}

// The six vanes modulate filtered broadband air. Thirteen turns per loop
// keep all tonal components periodic. Fade just the aperiodic turbulence.
export function ventSound(rate: number) {
  const duration = 8,
    data = new Float32Array(rate * duration)
  const rand = randomGenerator(773)
  let bass = 0,
    air = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / rate,
      angle = t * 2 * Math.PI * revolutions
    const white = rand() * 2 - 1
    bass += 0.043 * (white - bass)
    air += 0.169 * (white - air)
    const band = (0.088 * air + 0.23 * bass) * clamp(Math.min(t, duration - t) * 16, 0, 1)
    const motor = 0.026 * Math.sin(angle * 42) + 0.014 * Math.sin(angle * 77 + 0.38 * Math.sin(angle))
    data[i] = (motor + band) * (0.77 + 0.124 * Math.sin(angle * vanes) + 0.1 * Math.cos(angle))
  }
  return data
}

export const links = 11,
  step = 1 / 120
const bead = (i: number, dl: number) => ({ x: 0, y: -dl * i, z: 0 })
// Three-dimensional inextensible inspection tape pinned at one end. The free
// tip trails the flow and flutters. It can never travel behind the housing.
export class TellTale {
  points: Vec[]
  previous: Vec[]
  readonly dl: number
  private lag = 0
  private t = 0
  readonly phase: number
  constructor(length: number, phase: number) {
    this.phase = phase
    this.dl = length / links
    this.points = Array.from({ length: links + 1 }, (_, i) => bead(i, this.dl))
    this.previous = this.points.map((p) => ({ ...p }))
  }
  advance(dt: number, wind = 1) {
    this.lag += clamp(dt, 0, 0.125)
    const p = this.points
    while (this.lag + 1e-10 >= step) {
      this.lag -= step
      this.t += step
      const beat = 2 * Math.PI * this.t * revolutions + this.phase
      for (let i = 1; i <= links; i++) {
        const a = p[i],
          b = this.previous[i],
          q = i / links
        const wave = beat - 6 * q
        const ax =
          wind *
          (4.4 * Math.sin(wave) +
            2.5 * Math.cos(1.64 * wave + this.phase) +
            1.4 * Math.sin(beat * vanes - 11 * q))
        const force =
          wind *
          (8.9 + 3.1 * Math.sin(0.63 * beat) + 4.8 * Math.sin(1.91 * wave) + 2.8 * Math.cos(beat * vanes))
        const x = a.x,
          y = a.y,
          z = a.z
        a.x += 0.963 * (x - b.x) + ax * step * step
        a.y += 0.963 * (y - b.y) - 9.81 * step * step
        a.z = Math.max(0, z + 0.963 * (z - b.z) + force * step * step)
        b.x = x
        b.y = y
        b.z = z
      }
      for (let pass = 0; pass < 6; pass++) {
        for (let i = 1; i <= links; i++) {
          const a = p[i - 1],
            b = p[i],
            x = b.x - a.x,
            y = b.y - a.y,
            z = b.z - a.z
          const amount =
            (1 - this.dl / Math.max(1e-7, Math.sqrt(x * x + y * y + z * z))) * (i === 1 ? 1 : 0.5)
          if (i > 1) {
            a.x += x * amount
            a.y += y * amount
            a.z = Math.max(0, a.z + z * amount)
          }
          b.x -= x * amount
          b.y -= y * amount
          b.z = Math.max(0, b.z - z * amount)
        }
      }
    }
  }
}
