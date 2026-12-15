import { sampleEscort } from './sampleEscort.ts'
import { angle, clamp, mix } from '../shared/level.ts'
import { STEP, type Player, type Snapshot } from '../shared/rules.ts'

// A fixed-step simulation can present a different number of steps in each
// displayed frame. Interpolate only pose fields. Buttons, damage, clocks,
// contact flags and the local mouse always use the latest input/state.
export type TimedState = { s: Snapshot; presentAt: number }
function body(a: Player | undefined, b: Player, t: number) {
  if (
    !a ||
    !a.hp ||
    !b.hp ||
    a.bot !== b.bot ||
    a.side !== b.side ||
    Math.abs(b.x - a.x) > 0.23 ||
    Math.abs(b.z - a.z) > 0.23 ||
    Math.abs(b.y - a.y) > 0.36
  )
    return b
  return {
    ...b,
    x: mix(a.x, b.x, t),
    y: mix(a.y, b.y, t),
    z: mix(a.z, b.z, t),
    yaw: a.yaw + angle(b.yaw - a.yaw) * t,
    pitch: mix(a.pitch, b.pitch, t),
    crouch: mix(a.crouch, b.crouch, t),
    pace: b.pace >= a.pace ? mix(a.pace, b.pace, t) : b.pace,
    slide: a.slide > 0 && b.slide > 0 ? mix(a.slide, b.slide, t) : b.slide,
    climb: a.climb && b.climb ? { ...b.climb, step: mix(a.climb.step, b.climb.step, t) } : b.climb,
  }
}

export function samplePose(previous: TimedState | undefined, current: TimedState, now: number) {
  const b = current.s,
    a = previous?.s
  if (
    !previous ||
    !a ||
    !previous.presentAt ||
    !current.presentAt ||
    a.epoch !== b.epoch ||
    a.round !== b.round ||
    b.tick < a.tick ||
    a.paused ||
    b.paused ||
    b.phase !== 'live' ||
    a.phase !== b.phase ||
    a.people.length !== b.people.length
  )
    return b
  const gap = current.presentAt - previous.presentAt
  if (gap < STEP * 0.85 || gap > STEP * 1.15) return b
  const t = clamp((now - current.presentAt) / STEP, 0, 1)
  if (t === 1) return b
  return {
    ...b,
    hostages: b.hostages.map((h, k) => sampleEscort(a.hostages[k], h, h, t)),
    people: b.people.map((p, i) => body(a.people[i], p, t)),
  }
}
