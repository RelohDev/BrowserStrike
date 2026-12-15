import { clamp, type Level } from './level.ts'
import { HZ, type Body } from './rules.ts'

export type Ascent = {
  x: number
  y: number
  z: number
  dx: number
  dz: number
  rise: number
  step: number
  carry?: { approach: number; lift: number; ticks: number; caught: boolean }
}
export const climbSteps = 40
const reach = 0.81,
  landing = 0.51
const curve = (u: number) => {
  const t = clamp(u, 0, 1)
  return t * t * (3 - 2 * t)
}

// Require a flat, foot-sized landing and enough space for the capsule during
// the entire pull-up. A rejected candidate is an ordinary jump.
export function climbAt(level: Level, p: Body): Ascent | 0 {
  if (!p.ground || p.crouch > 0.1 || p.climb) return 0
  return findGrip(level, p, p.y, false)
}
// Start only from a real take-off with the key still held. Compare the
// obstacle with the floor at take-off, never with the height gained in air.
export function catchEdge(level: Level, p: Body): Ascent | 0 {
  if (!p.takeoff || p.ground || p.vy <= 0 || p.crouch > 0.1 || p.climb) return 0
  return findGrip(level, p, p.takeoff.y, true)
}
// A slightly conservative cue covers the run-up only. The live test still
// requires real contact range after take-off, facing the same side of the box.
export function runningCue(level: Level, p: Body) {
  if (
    !p.ground ||
    p.jump ||
    p.climb ||
    p.crouch > 0.1 ||
    p.slide > 0 ||
    p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw) < 3.15
  )
    return false
  return !!findGrip(level, p, p.y, false, true)
}
function findGrip(level: Level, p: Body, base: number, caught: boolean, guide = false): Ascent | 0 {
  const forwardX = Math.sin(p.yaw),
    forwardZ = Math.cos(p.yaw)
  const alongX = Math.abs(forwardX) > Math.abs(forwardZ)
  const sign = Math.sign(alongX ? forwardX : forwardZ)
  if (Math.abs(alongX ? forwardX : forwardZ) < 0.78) return 0
  for (const b of level.blocks) {
    if (b.kind !== 'box') continue
    const top = b.y + b.h * 0.5
    const rise = top - p.y
    if (top - base < 0.76 || top - base > 1.46 || rise < 0.46) continue
    const span = alongX ? b.w : b.d
    const gap = sign * (alongX ? b.x - p.x : b.z - p.z) - span * 0.5
    if (gap < 0.295 || span < 0.92) continue
    if (guide) {
      const speed = sign * (alongX ? p.vx : p.vz)
      const sideways = alongX ? p.vz : p.vx
      if (speed < 3.12 || gap <= reach || gap > 0.59 + speed * clamp((rise - 0.54) * 0.35, 0.04, 0.235))
        continue
      const drift = (sideways * (gap - 0.58)) / speed
      if (Math.abs((alongX ? p.z - b.z : p.x - b.x) + drift) > (alongX ? b.d : b.w) * 0.5 - 0.43) continue
    } else if (gap > (caught ? 0.65 : reach)) continue
    if (Math.abs(alongX ? p.z - b.z : p.x - b.x) > (alongX ? b.d : b.w) * 0.5 - 0.39) continue
    const dx = alongX ? sign * (gap + landing) : 0
    const dz = alongX ? 0 : sign * (gap + landing)
    const blocked = level.blocks.some((w) => {
      if (w === b || w.y + w.h * 0.5 <= p.y + 0.015 || w.y - w.h * 0.5 > top + 1.91) return false
      const x = Math.abs(w.x - p.x),
        z = Math.abs(w.z - p.z)
      const sx = w.w * 0.5 + 0.326,
        sz = w.d * 0.5 + 0.326
      // Vertical part of the swept volume, then the traverse over the lip.
      if (x < sx && z < sz) return true
      return (
        (guide || w.y + w.h * 0.5 > top + 0.005) &&
        Math.abs(w.x - p.x - dx * 0.5) < sx + Math.abs(dx) * 0.5 &&
        Math.abs(w.z - p.z - dz * 0.5) < sz + Math.abs(dz) * 0.5
      )
    })
    if (blocked) continue
    const plan: Ascent = { x: p.x, y: p.y, z: p.z, dx, dz, rise, step: 0 }
    const approach = clamp(sign * (alongX ? p.vx : p.vz), 0, 5)
    if (caught && approach < 2.6) continue
    if (approach >= 2.6) {
      const ticks = climbSteps - Math.round(1.34 * approach + 9 * (p.y - base))
      plan.carry = { approach, ticks, lift: caught ? p.vy : 0, caught }
    }
    return plan
  }
  return 0
}
// A guide can be ahead of the authoritative position by a couple of
// ticks. Reserve that distance while running, but keep the full reach
// when standing still and for the actual input.
export function climbCue(level: Level, p: Body, tickSeconds: number) {
  const target = climbAt(level, p)
  if (!target) return false
  const margin = 2 * tickSeconds * Math.max(0, Math.sign(target.dx) * p.vx + Math.sign(target.dz) * p.vz)
  return Math.abs(target.dx) + Math.abs(target.dz) <= landing + reach - margin
}
export const climbDuration = (c: Ascent) => c.carry?.ticks ?? climbSteps
export const climbPhase = (c: Ascent) => c.step / climbDuration(c)
export const exitSpeed = (c: Ascent) => (c.carry?.approach ?? 0) * 0.56
// Draw the knees up as the hands take weight. Only running entries need
// this additional compression. Settle to full height as the feet come down.
export function climbTuck(c: Ascent) {
  if (!c.carry) return 0
  const t = climbPhase(c)
  return (c.carry.caught ? 0.78 : 0.6) * curve(t / 0.365) * curve((1 - t) / 0.47)
}
export function climbGoal(c: Ascent) {
  const t = climbPhase(c)
  if (c.carry) {
    // Move up to arm's length while loading the hands. Do not send the
    // capsule through the corner while the feet are still below the lip.
    const seconds = c.carry.ticks / HZ
    const span = Math.abs(c.dx) + Math.abs(c.dz)
    const gap = span - landing
    const coast = clamp(gap - 0.397, 0, 0.37)
    const u = clamp(t / 0.6, 0, 1)
    // Hermite lift matches the upward velocity at the instant of the catch.
    const lift = (c.rise + 0.075) * curve(u) + c.carry.lift * seconds * 0.6 * u * (1 - u) ** 2
    const v = clamp((t - 0.49) / 0.51, 0, 1)
    const approach = coast * (1 - (1 - clamp(t / 0.36, 0, 1)) ** 2)
    const traverse = (span - coast) * curve(v) - exitSpeed(c) * seconds * 0.51 * v * v * (1 - v)
    const along = (approach + traverse) / span
    return { x: c.x + c.dx * along, z: c.z + c.dz * along, y: c.y + lift - 0.12 * curve((t - 0.81) / 0.19) }
  }
  const advance = curve((t - 0.49) / 0.48)
  const lift = curve(t / 0.61)
  return {
    x: c.x + c.dx * advance,
    z: c.z + c.dz * advance,
    y: c.y + (c.rise + 0.075) * lift - 0.12 * curve((t - 0.83) / 0.17),
  }
}
