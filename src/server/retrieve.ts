import { climbAt } from '../shared/climb.ts'
import { angle, clamp, distance, floorHeight, point, type Vec, type Block } from '../shared/level.ts'
import { body, idle, keys, type Player } from '../shared/rules.ts'
import type { Navigation } from './navigation.ts'

type Ledge = { at: Vec; yaw: number; top: number }
type Plan = { path: Vec[]; ledges: Ledge[] }
const topOf = (b: Block) => b.y + b.h * 0.5
function crateAt(boxes: Block[], v: Vec) {
  return boxes.find(
    (b) =>
      Math.abs(topOf(b) - v.y) < 0.06 && Math.abs(v.x - b.x) <= b.w / 2 && Math.abs(v.z - b.z) <= b.d / 2,
  )
}

// A crate top can be a disconnected NavMesh island. Work backwards from
// the dropped objective to a reachable takeoff, checking the same clearance
// and edge rules used by the human player. No teleport or extra jump height.
function plan(nav: Navigation, me: Player, goal: Vec): Plan | undefined {
  const boxes = nav.level.blocks.filter((b) => b.kind === 'box')
  const target = crateAt(boxes, goal)
  if (!target) return
  const queue = [{ box: target, aim: goal, steps: [] as Ledge[] }]
  const visited = new Set<Block>()
  let best: Plan | undefined
  let score = Infinity
  while (queue.length && visited.size < 12) {
    const { box, aim, steps } = queue.shift()!
    if (visited.has(box)) continue
    visited.add(box)
    const top = topOf(box)
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const yaw = Math.atan2(x, z)
      const width = (x ? box.d : box.w) / 2
      if (width < 0.44) continue
      const center = clamp(x ? aim.z - box.z : aim.x - box.x, 0.44 - width, width - 0.44)
      for (const delta of new Set([center, 0, width - 0.48, 0.48 - width])) {
        const at = point(
          box.x - x * (box.w / 2 + 0.62) + (z ? delta : 0),
          box.z - z * (box.d / 2 + 0.62) + (x ? delta : 0),
          top - 0.8,
        )
        at.y = floorHeight(nav.level, at)
        if (!Number.isFinite(at.y)) continue
        const candidate = climbAt(nav.level, { ...body(at, 0), yaw })
        if (!candidate || Math.abs(at.y + candidate.rise - top) > 0.01) continue
        const ledges = [{ at, yaw, top }, ...steps]
        const lower = crateAt(boxes, at)
        if (lower && !visited.has(lower) && steps.length < 3) {
          queue.push({ box: lower, aim: at, steps: ledges })
          continue
        }
        const path = nav.path(me, at)
        if (!path.length) continue
        const cost =
          path.reduce((sum, v, i) => sum + distance(i ? path[i - 1] : me, v), 0) +
          ledges.length * 3 +
          Math.abs(delta - center)
        if (cost < score) {
          best = { path, ledges }
          score = cost
        }
      }
    }
  }
  return best
}

function steer(me: Player, target: Vec, face?: number) {
  const cmd = idle(me.yaw)
  const theta = Math.atan2(target.x - me.x, target.z - me.z)
  cmd.yaw += clamp(angle((face ?? theta) - me.yaw), -0.105, 0.105)
  const pace = clamp(distance(me, target) * 3, 0, 1)
  cmd.z = Math.cos(theta - cmd.yaw) * pace
  cmd.x = Math.sin(theta - cmd.yaw) * pace
  return cmd
}

export class Retrieval {
  private device?: Vec
  private route?: Plan
  private cursor = 0
  private attempts = 0
  reset() {
    this.device = undefined
    this.route = undefined
    this.cursor = this.attempts = 0
  }
  control(nav: Navigation, me: Player, drop: Vec | null) {
    if (me.climb) return idle(me.yaw)
    if (drop && drop !== this.device) {
      this.reset()
      this.device = drop
      if (drop.y >= 0.76) this.route = plan(nav, me, drop)
    }
    const route = this.route
    if (!route) return
    if (++this.attempts > 900) {
      this.reset()
      return
    }
    const { path, ledges } = route
    if (!drop) {
      // Another player can pick up the device mid-ascent. Descend via
      // the same edges until ordinary navigation is available again.
      if (!me.ground) return idle(me.yaw)
      while (this.cursor > 0 && me.y < ledges[this.cursor - 1].top - 0.2) this.cursor--
      if (!this.cursor) {
        this.reset()
        return
      }
      return steer(me, ledges[this.cursor - 1].at)
    }
    if (!me.ground) return idle(me.yaw)
    if (this.cursor === ledges.length) return steer(me, drop)
    const { at, yaw, top } = ledges[this.cursor]
    if (this.cursor === 0 && distance(me, at) > 0.63) {
      const next = nav.nextPoint(me, path)
      if (next && distance(me, next) > 0.12) return steer(me, next)
    }
    const cmd = steer(me, at, yaw)
    if (distance(me, at) < 0.16 && Math.abs(me.y - at.y) < 0.12 && Math.abs(angle(yaw - me.yaw)) < 0.11) {
      const ascent = climbAt(nav.level, me)
      if (ascent && Math.abs(ascent.rise + me.y - top) < 0.04 && !me.jump) {
        cmd.bits = keys.jump
        cmd.z = 1
        cmd.x = 0
        this.cursor++
      }
    }
    return cmd
  }
}
