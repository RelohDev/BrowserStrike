import { angle, mix } from '../shared/level.ts'
import type { Hostage } from '../shared/rules.ts'

// Use the same samples as the leader. Rescue state always comes from the
// newest packet, including the instant an escort ends or a person is saved.
export function sampleEscort(a: Hostage | undefined, b: Hostage | undefined, latest: Hostage, t: number) {
  if (
    !a ||
    !b ||
    latest.saved ||
    a.saved ||
    b.saved ||
    a.leader !== b.leader ||
    b.leader !== latest.leader ||
    Math.abs(b.pos.x - a.pos.x) > 0.85 ||
    Math.abs(b.pos.z - a.pos.z) > 0.85 ||
    Math.abs(b.pos.y - a.pos.y) > 0.75
  )
    return latest
  const from = a.gait,
    to = b.gait
  if (!from || !to || to.pace < from.pace) return latest
  return {
    ...latest,
    pos: { x: mix(a.pos.x, b.pos.x, t), y: mix(a.pos.y, b.pos.y, t), z: mix(a.pos.z, b.pos.z, t) },
    gait: {
      ...(t < 0.5 ? from : to),
      yaw: from.yaw + angle(to.yaw - from.yaw) * t,
      look: mix(from.look, to.look, t),
      pace: mix(from.pace, to.pace, t),
      vx: mix(from.vx, to.vx, t),
      vy: mix(from.vy, to.vy, t),
      vz: mix(from.vz, to.vz, t),
    },
  }
}
