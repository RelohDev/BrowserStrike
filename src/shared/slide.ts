import { gradient } from './stairs.ts'
import { surface, type Level } from './level.ts'
import { gravity, HZ, keys, type Body, type Control } from './rules.ts'

export const slideTicks = 34,
  slideRecovery = 42
export const landingWindow = 7
const friction = { beton: 5.2, drewno: 6.2, metal: 4.45, biuro: 7.7, szklo: 4.7, woda: 3.13 }

// Positive means moving, negative means recovering. The latch and both
// counters are predicted and replayed from the same authoritative frame.
export function beginSlide(p: Body, i: Control) {
  const held = !!(i.bits & keys.slide)
  const pressed = held && !p.slideHeld
  p.slideHeld = held
  if (p.slide < 0) p.slide++
  // A tap on descent can be consumed on the first grounded step. Check
  // speed, intent and facing again after contact with the actual obstacle.
  const allowed =
    p.slide === 0 &&
    !p.climb &&
    p.crouch < 0.12 &&
    i.z > 0.5 &&
    !(i.bits & (keys.crouch | keys.walk | keys.jump | keys.cancel)) &&
    p.jumpBuffer === 0 &&
    Math.hypot(p.vx, p.vz) > 4.12 &&
    p.vx * Math.sin(i.yaw) + p.vz * Math.cos(i.yaw) > 3.4
  if (!allowed) p.slideBuffer = 0
  if (p.slide > 0) {
    if (!p.ground || i.z < -0.5 || i.bits & keys.cancel || p.slide === 1) p.slide = -slideRecovery
    else p.slide--
  } else if (p.ground) {
    if (allowed && (pressed || p.slideBuffer > 0)) p.slide = slideTicks
    p.slideBuffer = 0
  } else if (allowed) {
    p.slideBuffer = pressed && p.vy < -0.8 ? landingWindow : Math.max(0, p.slideBuffer - 1)
  }
  if (p.slide > 0) {
    p.jumpBuffer = 0
    p.edgeGrace = 0
  }
}

// Steering bends existing momentum without adding energy. Tangential
// speed is then removed at a rate determined by the supporting surface.
export function glide(level: Level, p: Body, i: Control) {
  const grade = gradient(level, p)
  const cosine = 1 / Math.sqrt(1 + grade * grade)
  // Tangent-plane velocity. The downslope component of gravity is
  // g sin(theta), while friction scales with the normal reaction.
  const vz = p.vz / cosine - (gravity * grade * cosine) / HZ
  const speed = Math.hypot(p.vx, vz)
  if (speed < 0.01) return
  const next = Math.min(
    6.6,
    Math.max(0, speed - (friction[grade ? 'metal' : surface(level, p)] * cosine) / HZ),
  )
  const rotation = (i.x * 0.77) / HZ,
    c = Math.cos(rotation),
    s = Math.sin(rotation)
  const vx = p.vx
  p.vx = ((c * vx + s * vz) * next) / speed
  p.vz = ((c * vz - s * vx) * next * cosine) / speed
}

export function finishSlide(p: Body) {
  if (p.slide > 0 && (!p.ground || Math.hypot(p.vx, p.vz) < 1.76)) p.slide = -slideRecovery
}

export function slideWeight(p: Body) {
  if (p.slide <= 0) return 0
  return Math.min(p.crouch, p.slide / 8, (slideTicks - p.slide + 1) / 7)
}
