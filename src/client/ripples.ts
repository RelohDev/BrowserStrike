import type { Body } from '../shared/rules.ts'
import type { Vec, Level } from '../shared/level.ts'
import { wet } from '../shared/water.ts'
import { contactIndex } from '../shared/pace.ts'

export const capacity = 12
export const rippleSeconds = 1.13
export const printSeconds = 5.2
type Trace = { x: number; z: number; time: number; land: number; last: number; step: number }
type Mark = { x: number; z: number; yaw: number; start: number; strength: number }

// A wet sole dries independently of its partner. Only the current camera
// owner leaves imprints, to avoid showing where other players went.
export class Footprints {
  owner = -1
  marks: Mark[] = []
  data = new Array<number>(4 * capacity).fill(0)
  private moisture = [0, 0]
  private at = [0, 0]
  reset() {
    this.owner = -1
    this.marks.length = 0
    this.moisture.fill(0)
    this.data.fill(0)
  }
  follow(id: number) {
    if (id === this.owner) return
    this.reset()
    this.owner = id
  }
  place(level: Level, at: Vec, yaw: number, side: number, time: number) {
    if (Math.abs(at.y) < 0.06 && wet(level.puddles, at)) {
      this.moisture[side] = 1
      this.at[side] = time
      return
    }
    const damp = this.moisture[side] * Math.max(0, 1 - (time - this.at[side]) / 8)
    this.moisture[side] *= 0.585
    if (Math.abs(at.y) > 0.06 || damp < 0.085) return
    if (this.marks.length === capacity) this.marks.shift()
    const footYaw = yaw + (side ? 1 : -1) * 0.055
    this.marks.push({
      x: at.x + Math.sin(footYaw) * 0.045,
      z: at.z + Math.cos(footYaw) * 0.045,
      yaw: footYaw,
      start: time,
      strength: damp * (side ? 1 : -1),
    })
  }
  update(time: number) {
    while (this.marks.length && time - this.marks[0].start >= printSeconds) this.marks.shift()
    this.data.fill(0)
    for (let i = 0; i < this.marks.length; i++) {
      const m = this.marks[i],
        j = i * 4
      this.data[j] = m.x
      this.data[j + 1] = m.z
      this.data[j + 2] = m.yaw
      this.data[j + 3] = m.strength * (1 - ((time - m.start) / printSeconds) ** 1.5)
    }
  }
}

export class Ripples {
  traces = new Map<number, Trace>()
  prints = new Footprints()
  hits: { x: number; z: number; start: number; energy: number }[] = []
  data = new Array<number>(4 * capacity).fill(0)
  count = 0
  reset() {
    this.traces.clear()
    this.prints.reset()
    this.hits.length = this.count = 0
  }
  emit(level: Level, p: Vec, time: number, energy: number) {
    if (p.y < -0.1 || p.y > 0.13 || !wet(level.puddles, p)) return
    if (this.hits.length === capacity) this.hits.shift()
    this.hits.push({ x: p.x, z: p.z, start: time, energy })
  }
  contact(level: Level, p: Body & { id: number }, time: number, feet?: readonly { anchor: Vec }[]) {
    const { id, x, z, land } = p
    const step = contactIndex(p.pace)
    let trace = this.traces.get(id)
    if (
      !trace ||
      time - trace.last > 0.24 ||
      Math.hypot(x - trace.x, z - trace.z) > 2.02 ||
      step + 1 < trace.step
    ) {
      trace = { x, z, time: -10, last: time, land: 0, step }
      this.traces.set(id, trace)
    }
    const landing = land > trace.land
    const strike = step > trace.step
    trace.step = Math.max(step, trace.step)
    trace.last = time
    trace.land = land
    const speed = Math.hypot(p.vx, p.vz)
    const slide = p.slide > 0
    const sliding =
      slide &&
      speed > 0.18 &&
      time - trace.time >= 0.068 &&
      (trace.time < 0 || Math.hypot(x - trace.x, z - trace.z) >= 0.24)
    if (!slide) {
      trace.x = x
      trace.z = z
    }
    if (!p.ground || !(landing || sliding || strike)) return
    const point = strike && !landing && !slide ? (feet?.[step % 2]?.anchor ?? p) : p
    if (id === this.prints.owner) {
      if (landing || slide) {
        if (wet(level.puddles, p) && Math.abs(p.y) < 0.06)
          for (const side of [0, 1]) this.prints.place(level, p, p.yaw, side, time)
      } else this.prints.place(level, point, p.yaw, step % 2, time)
    }
    trace.x = x
    trace.z = z
    trace.time = time
    const energy = landing
      ? Math.min(1.42, 0.61 + p.impact * 0.103)
      : slide
        ? 0.53
        : Math.min(0.94, 0.23 + speed * 0.128)
    this.emit(level, point, time, energy)
  }
  update(time: number) {
    this.prints.update(time)
    while (this.hits.length && time - this.hits[0].start > rippleSeconds) this.hits.shift()
    this.count = this.hits.length
    for (let i = 0; i < this.count; i++) {
      const hit = this.hits[i],
        j = i * 4
      this.data[j] = hit.x
      this.data[j + 1] = hit.z
      this.data[j + 2] = time - hit.start
      this.data[j + 3] = hit.energy
    }
  }
}
