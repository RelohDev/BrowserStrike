import { clamp, unobstructed, type Level, type Vec } from '../shared/level.ts'
import type { Body } from '../shared/rules.ts'
import { wet } from '../shared/water.ts'
import { advanceFragment } from './fragments.ts'

const step = 1 / 120
export function proof<V extends Vec>(p: V, angle: number, phase: number, scale: number) {
  return {
    p,
    angle,
    phase,
    scale,
    v: { x: 0, y: 0, z: 0 },
    spin: 0,
    rest: 0,
    idle: true,
    start: { x: p.x, y: p.y, z: p.z, angle, phase },
  }
}
type Proof = ReturnType<typeof proof>
function restore(l: Proof) {
  const { x, y, z, angle, phase } = l.start
  Object.assign(l.p, { x, y, z })
  l.angle = angle
  l.phase = phase
  l.v.x = l.v.y = l.v.z = l.rest = l.spin = 0
  l.idle = true
}

// Only the observed player's movement can disturb litter. No remote positions,
// network state or random sequence shared with the gameplay simulation.
export class Draft {
  private readonly level: Level
  private readonly solids: Level
  private readonly leaves: Proof[]
  private remainder = 0
  private lastLand = 0
  private quiet = 0
  constructor(level: Level, leaves: Proof[]) {
    this.level = level
    this.leaves = leaves
    // Conservative swept footprint of the curled sheet. Leave support height
    // unchanged and expand walls sideways, so the corners cannot cut into them.
    this.solids = {
      ...level,
      blocks: level.blocks.map((b) => (b.kind === 'floor' ? b : { ...b, w: b.w + 0.49, d: b.d + 0.49 })),
    }
  }
  reset() {
    this.lastLand = this.remainder = this.quiet = 0
    this.leaves.forEach(restore)
  }
  update(me: Body, dt: number, changed: (i: number) => void, sound?: (at: Vec, gain: number) => void) {
    if (dt <= 0) return false
    this.remainder += Math.min(dt, 0.1)
    const ticks = Math.floor((this.remainder + 1e-10) / step)
    if (!ticks) return false
    this.remainder -= ticks * step
    const elapsed = ticks * step
    this.quiet -= elapsed
    const feet = me.ground && Math.abs(me.y) < 0.24
    const land = feet && me.land > this.lastLand ? clamp((me.impact - 2.2) * 0.83, 0, 5.2) : 0
    this.lastLand = me.land
    const slide = me.slide > 0
    const wake = feet ? clamp(Math.hypot(me.vx, me.vz) - (slide ? 1.15 : 2.24), 0, 4.7) : 0
    const radius = slide ? 1.22 : 1.54
    let dirty = false,
      loudest = 0,
      cursor = -1
    for (let i = 0; i < this.leaves.length; i++) {
      const l = this.leaves[i]
      const { p, v } = l
      if (l.idle) {
        l.rest -= elapsed
        if ((!wake && !land) || l.rest > 0 || p.y > 0.18) continue
        const dx = p.x - me.x,
          dz = p.z - me.z
        const d2 = dx * dx + dz * dz
        if (d2 > 3.61) continue
        const d = Math.sqrt(d2)
        const air = Math.max(0, wake * (1 - d / radius))
        const shock = Math.max(0, land * (1 - d / 1.9))
        const force = Math.max(air, shock)
        if (force < 0.32 || wet(this.level.puddles, p)) continue
        if (!unobstructed(this.level, { x: me.x, y: 0.13, z: me.z }, p)) continue
        const heading = d < 0.04 ? l.phase : Math.atan2(dz, dx)
        const radial = shock * 0.87 + air * (slide ? 0.71 : 0.46)
        const carry = clamp(air, 0, 1) * (slide ? 0.46 : 0.17)
        v.x = Math.cos(heading) * radial + me.vx * carry
        v.z = Math.sin(heading) * radial + me.vz * carry
        v.y = Math.min(3.82, 0.42 + shock * 0.81 + air * (slide ? 0.27 : 0.84))
        l.spin = Math.sin(l.phase) * (2.9 + force * 1.8)
        l.idle = false
        if (force > loudest) {
          cursor = i
          loudest = force
        }
      }
      for (let k = 0; k < ticks; k++) {
        l.phase += step * (11.8 + 1.3 * Math.abs(v.y))
        l.angle += step * l.spin
        l.spin *= 0.984
        v.x += step * (Math.cos(l.phase) * 2.8 - 1.63 * v.x)
        v.z += step * (Math.sin(l.phase * 0.85) * 2.8 - 1.63 * v.z)
        // The large face of a descending sheet catches air. Its terminal
        // speed varies as the curved edge turns through the slipstream.
        const drag = v.y < 0 ? 3.9 + 1.5 * Math.sin(l.phase) : 0.46
        v.y -= step * drag * v.y * Math.abs(v.y)
        if (advanceFragment(this.solids, p, v, step, 0.087, 0.65)) {
          p.y += 0.007
          l.idle = true
          l.rest = 0.64
          break
        }
        if (p.y < -0.3) {
          restore(l)
          break
        }
      }
      changed(i)
      dirty = true
    }
    if (loudest && this.quiet <= 0) {
      this.quiet = 0.19
      sound?.(this.leaves[cursor].p, Math.min(1, loudest / 2.4))
    }
    return dirty
  }
}
