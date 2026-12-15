import type { Block, Level, Vec } from './level.ts'

// Only the original staircase builder registers flights. Imported maps retain
// their individual AABBs, even if an author uses "stairs" for unrelated props.
const lead = 0.336
const flights = new WeakMap<Block, { count: number; dir: number }>()
export function registerStairs(steps: Block[], dir: number) {
  flights.set(steps[0], { count: steps.length, dir })
  return steps
}

// End caps, bottom, back, landing and slope in local coordinates.
// Rapier welds internal edges, including the diagonal of the slope.
const forward = new Uint32Array([
  0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 1, 5, 6, 1, 6, 2, 2, 6, 7, 2, 7, 3, 3, 7, 4, 3, 4, 0,
])
const reverse = forward.slice().reverse()
export function stairRun(first: Block) {
  return flights.get(first)
}
export function flight(first: Block) {
  const run = stairRun(first)
  if (!run) return
  const { dir, count } = run
  const length = count * first.d,
    height = first.h * count
  const edge = dir * (length - first.d * 0.5)
  // At a slope of 0.45, the capsule's 32 cm hemisphere lifts its base
  // by 3.1 cm. Advance the support by 33.6 cm so the base clears each lip
  // with the same margin as on flat ground. Keep real treads for the soles.
  const top = edge - dir * lead,
    base = top - dir * length
  const points = []
  for (const side of [-1, 1]) {
    const x = side * first.w * 0.5
    points.push(x, 0, base, x, 0, edge, x, height, edge, x, height, top)
  }
  return { count, points: new Float32Array(points), indices: dir > 0 ? forward : reverse }
}

// The direction of steepest ascent for the registered runs is always Z.
// Contacts near the top and bottom fade over the radius of a boot sole.
type Incline = { x: number; half: number; base: number; dir: number; pitch: number; length: number }
const inclines = new WeakMap<Level, Incline[]>()
function runs(level: Level) {
  let list = inclines.get(level)
  if (list) return list
  list = []
  for (const first of level.blocks) {
    const run = flights.get(first)
    if (!run) continue
    list.push({
      x: first.x,
      half: first.w * 0.5,
      base: first.z - run.dir * (first.d * 0.5 + lead),
      dir: run.dir,
      pitch: first.h / first.d,
      length: first.d * run.count,
    })
  }
  inclines.set(level, list)
  return list
}
export function gradient(level: Level, p: Vec, fade = 0.22) {
  for (const r of runs(level)) {
    if (Math.abs(p.x - r.x) > r.half) continue
    const u = (p.z - r.base) * r.dir
    if (u <= 0 || u >= r.length || Math.abs(p.y - r.pitch * u) > 0.095) continue
    const edge = Math.min(1, u / fade, (r.length - u) / fade)
    return r.dir * r.pitch * edge
  }
  return 0
}
