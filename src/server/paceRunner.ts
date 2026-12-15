import { angle, clamp, distance, type Level } from '../shared/level.ts'
import { idle, keys, type Body } from '../shared/rules.ts'
import { climbAt } from '../shared/climb.ts'
import { track, type Race } from '../shared/course.ts'

// A pace runner uses ordinary controls, including approach, jump, crouch
// and friction. Exact same collision solver and checkpoint checks as the player.
export function paceRunner(p: Body, r: Race, level: Level, skill: number, id = 1) {
  const idx = r.splits[id].length,
    g = track[idx]
  if (!g) return idle(p.yaw)
  const desired = Math.atan2(g.x - p.x, g.z - p.z)
  const yaw = p.yaw + clamp(angle(desired - p.yaw), -0.155, 0.155)
  const cmd = idle(yaw)
  if (p.climb) {
    cmd.z = 1
    return cmd
  }
  if (r.elapsed < [69, 39, 9][skill]) return cmd
  if (Math.abs(angle(desired - yaw)) > 0.49) return cmd
  cmd.z = 1
  const d = distance(p, g)
  if (g.action === 'climb' && climbAt(level, { ...p, yaw })) cmd.bits |= keys.jump
  if (g.action === 'slide' && d < 1.73 && p.ground) cmd.bits |= keys.slide
  if (g.action === 'jump' && d < 1.94 && p.ground) cmd.bits |= keys.jump
  if ((g.action === 'turn' || g.action === 'finish') && skill < 2 && d > 2.6) {
    if (skill === 0 || idx === 3 || idx === 7) cmd.bits |= keys.walk
  }
  return cmd
}
