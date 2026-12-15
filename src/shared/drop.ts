import { clamp, floorHeight, mix, rayBox, type Level, type Vec } from './level.ts'
import { height, HZ, type Body } from './rules.ts'

// A transient launch description plus the server's final support position.
// The ground position remains usable immediately for a nearby hand-off.
export type DropStart = [tick: number, x: number, y: number, z: number, vy: number]
const gravity = 9.81
export function dropStart(p: Body, tick: number): DropStart {
  return [tick, p.x, p.y + height(p) * 0.61, p.z, clamp(p.vy * 0.35, -2, 0.76)]
}

export function settle(level: Level, p: Body, release: DropStart) {
  const y = floorHeight(level, p)
  const pos = { x: p.x, y: Number.isFinite(y) ? y : p.y, z: p.z }
  const dx = p.vx * 0.085 + Math.sin(p.yaw) * 0.34,
    dz = p.vz * 0.085 + Math.cos(p.yaw) * 0.34
  // Sweep the full vertical interval, including the apex. A projected footprint
  // keeps sideways drift conservative on ledges, stairs and at narrow openings.
  const ceiling = release[2] + Math.max(release[4], 0) ** 2 / (2 * gravity) + 0.1
  let allowed = 1
  for (const b of level.blocks) {
    if (b.y + b.h * 0.5 <= pos.y + 0.001 || b.y - b.h * 0.5 >= ceiling) continue
    const radius = 0.15
    const t = rayBox({ x: p.x, y: b.y, z: p.z }, { x: dx, y: 0, z: dz }, b, radius)
    allowed = Math.min(allowed, Math.max(0, t - 0.005))
  }
  for (const fraction of [allowed, allowed * 0.5]) {
    const target = { x: p.x + dx * fraction, y: pos.y, z: p.z + dz * fraction }
    if (Math.abs(floorHeight(level, target) - pos.y) < 0.001) return target
  }
  return pos
}

export function flight(target: Vec, release: DropStart, tick: number) {
  const [start, x, y, z, vy] = release
  const t = Math.max(0, (tick - start) / HZ)
  const speed = Math.sqrt(vy * vy + 2 * gravity * Math.max(0.001, y - target.y))
  const contact = (vy + speed) / gravity
  let elapsed = t - contact
  let vertical = 0
  if (elapsed < 0) vertical = Math.max(0, y - target.y + vy * t - 0.5 * gravity * t * t)
  else {
    let v = Math.min(1.38, speed * 0.226)
    for (let i = 0; i < 2; i++) {
      const length = (2 * v) / gravity
      if (elapsed <= length) {
        vertical = Math.max(0, elapsed * (v - 0.5 * gravity * elapsed))
        break
      }
      elapsed -= length
      v *= 0.32
    }
  }
  const f = t < contact ? (0.85 * t) / contact : 1 - 0.15 * Math.max(0, 1 - (t - contact) / 0.29) ** 2
  return {
    x: mix(x, target.x, f),
    y: target.y + vertical,
    z: mix(z, target.z, f),
    spin: 1 - f,
    contact: start + contact * HZ,
    speed,
  }
}
