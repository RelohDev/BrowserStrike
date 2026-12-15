import { rayBox, type Block, type Level, type Vec } from '../shared/level.ts'

// The same solids as the simulation, with no dynamic bodies: local visual
// effects cannot query another player's location.
export function faceNormal(p: Vec, b: Block): Vec {
  const x = p.x - b.x,
    y = p.y - b.y,
    z = p.z - b.z
  const dx = Math.abs(Math.abs(x) - b.w / 2),
    dy = Math.abs(Math.abs(y) - b.h / 2),
    dz = Math.abs(Math.abs(z) - b.d / 2)
  if (dy <= dx && dy <= dz) return { x: 0, y: y < 0 ? -1 : 1, z: 0 }
  if (dx <= dz) return { x: x < 0 ? -1 : 1, y: 0, z: 0 }
  return { x: 0, y: 0, z: z < 0 ? -1 : 1 }
}

function sweep(level: Level, p: Vec, step: Vec) {
  let block: Block | undefined,
    t = 1
  for (const b of level.blocks) {
    if (
      Math.abs(b.x - p.x) > b.w / 2 + Math.abs(step.x) ||
      Math.abs(b.z - p.z) > b.d / 2 + Math.abs(step.z) ||
      Math.abs(b.y - p.y) > b.h / 2 + Math.abs(step.y)
    )
      continue
    const f = rayBox(p, step, b)
    if (f <= t) {
      block = b
      t = f
    }
  }
  return { block, t }
}
export function contactNormal(level: Level, source: Vec, end: Vec) {
  const step = { x: (end.x - source.x) * 1.001, y: (end.y - source.y) * 1.001, z: (end.z - source.z) * 1.001 }
  const hit = sweep(level, source, step)
  return hit.block ? faceNormal(end, hit.block) : { x: 0, y: 1, z: 0 }
}

// Sweep along the displacement rather than testing an endpoint. Split the
// remaining time at first contact, then damp normal and tangential velocity.
export function advanceFragment(
  level: Level,
  p: Vec,
  v: Vec,
  dt: number,
  bounce: number,
  friction: number,
  gravity = 9.81,
  onFloor?: (p: Vec, speed: number) => void,
) {
  let left = dt
  while (left > 1e-7) {
    const step = Math.min(left, 1 / 60)
    left -= step
    let time = step
    for (let i = 0; i < 3 && time > 1e-7; i++) {
      const delta = { x: v.x * time, y: (v.y - 0.5 * gravity * time) * time, z: v.z * time }
      const { block, t } = sweep(level, p, delta)
      p.x += delta.x * t
      p.y += delta.y * t
      p.z += delta.z * t
      v.y -= gravity * time * t
      if (!block) break
      const n = faceNormal(p, block)
      p.x += n.x * 0.002
      p.y += n.y * 0.002
      p.z += n.z * 0.002
      const normal = Math.min(0, n.x * v.x + n.y * v.y + n.z * v.z)
      if (n.y > 0 && normal < -2.1) onFloor?.(p, -normal)
      const reflect = normal * (friction + bounce)
      v.x = v.x * friction - reflect * n.x
      v.y = v.y * friction - reflect * n.y
      v.z = v.z * friction - reflect * n.z
      if (n.y > 0 && Math.abs(v.y) < 0.22 && v.x * v.x + v.z * v.z < 0.25) {
        v.x = v.y = v.z = 0
        return true
      }
      time *= 1 - t
    }
  }
  return false
}
