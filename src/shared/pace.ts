import { HZ } from './rules.ts'
import { clamp } from './level.ts'

// One integer step crossing is an alternating heel strike. Accumulate only
// completed displacement at the physics rate. A small fixed-point counter
// survives prediction, reconciliation and the compact snapshot format.
export const unitsPerStep = 1024
export const contactIndex = (pace: number) => Math.floor(pace / unitsPerStep)
export const gaitPhase = (pace: number) => Math.PI * ((pace / unitsPerStep) % 2)
export const stepLength = (speed: number) => 0.245 * (1 + clamp(speed, 1.3, 5))
export function stepAdvance(distance: number) {
  return Math.round((distance / stepLength(distance * HZ)) * unitsPerStep)
}
