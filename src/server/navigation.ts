import { bake, navQuery } from './navMesh.ts'
import { levels, type Level, type Vec, point, distance, unobstructed } from '../shared/level.ts'

// Bake a graph from static collision data, leaving clearance for a moving capsule.
export class Navigation {
  level: Level
  mesh?: ReturnType<typeof navQuery>
  nodes: Vec[] = []
  edges: number[][] = []
  grid = new Map<number, number>()
  constructor(level: Level, data?: Uint8Array) {
    this.level = level
    if (level.id === 'terminal' && level !== levels.terminal) {
      // Share the route mesh. Bot sight and sound use this match's own glazing.
      const base = navigation(levels.terminal)
      this.mesh = base.mesh
      this.grid = base.grid
      this.nodes = base.nodes
      return
    }
    if (level.id !== 'hala-01') this.mesh = navQuery(data ?? bake(level), level.id === 'terminal')
    const stride = level.id === 'terminal' ? 3 : 1
    for (let x = 1 - level.w / 2; x < level.w / 2; x += stride)
      for (let z = 1 - level.d / 2; z < level.d / 2; z += stride) {
        if (
          !level.blocks.some(
            (b) =>
              b.kind === 'floor' && Math.abs(b.x - x) < b.w / 2 - 0.4 && Math.abs(b.z - z) < b.d / 2 - 0.4,
          )
        )
          continue
        if (
          level.blocks.some(
            (b) =>
              b.y + b.h / 2 > 0.15 &&
              b.y - b.h / 2 < 1.8 &&
              Math.abs(b.x - x) < b.w / 2 + 0.39 &&
              Math.abs(b.z - z) < b.d / 2 + 0.39,
          )
        )
          continue
        this.grid.set(x * 1024 + z, this.nodes.length)
        this.nodes.push(point(x, z, this.mesh ? 0 : 0.8))
      }
    if (this.mesh) return
    for (const a of this.nodes) {
      const neighbors: number[] = []
      for (let dx = -1; dx <= 1; dx++)
        for (let dz = -1; dz <= 1; dz++) {
          if (!dx && !dz) continue
          const n = this.grid.get((a.x + dx) * 1024 + a.z + dz)
          if (n !== undefined && unobstructed(level, a, this.nodes[n], 0.37)) neighbors.push(n)
        }
      this.edges.push(neighbors)
    }
  }
  nearest(a: Vec) {
    const idx = this.grid.get(Math.round(a.x) * 1024 + Math.round(a.z))
    if (idx !== undefined) return idx
    let best = Infinity,
      id = 0
    this.nodes.forEach((v, i) => {
      const d = (a.x - v.x) ** 2 + (a.z - v.z) ** 2
      if (d < best) {
        best = d
        id = i
      }
    })
    return id
  }
  path(a: Vec, b: Vec): Vec[] {
    if (this.mesh) {
      const route = this.mesh.route(a, b)
      return route.length > 1 ? route.slice(1) : route
    }
    const from = this.nearest(a),
      to = this.nearest(b)
    if (from === to) return [this.nodes[to]]
    const queue = [from],
      back = new Int32Array(this.nodes.length).fill(-1)
    back[from] = from
    for (let i = 0; i < queue.length && back[to] < 0; i++) {
      const n = queue[i]
      for (const j of this.edges[n])
        if (back[j] < 0) {
          back[j] = n
          queue.push(j)
        }
    }
    if (back[to] < 0) return []
    const result = [this.nodes[to]]
    let id = to
    while (back[id] !== from) {
      id = back[id]
      if (distance(this.nodes[id], result.at(-1)!) > 1.6) result.push(this.nodes[id])
    }
    if (distance(result.at(-1)!, a) < 0.45 && result.length > 1) result.pop()
    return result.reverse()
  }
  nextPoint(a: Vec, path: Vec[]) {
    if (this.mesh) {
      while (path.length > 1 && distance(a, path[0]) < 0.22 && Math.abs(a.y - path[0].y) < 0.5) path.shift()
      return path[0]
    }
    while (
      path.length > 1 &&
      (distance(a, path[0]) < 0.52 || unobstructed(this.level, point(a.x, a.z, 0.8), path[1], 0.39))
    )
      path.shift()
    return path[0]
  }
}
const cached = new WeakMap<Level, Navigation>()
export function navigation(level: Level, data?: Uint8Array): Navigation {
  // The permanent routes leave space around every pane, even before it breaks.
  if (!cached.has(level)) cached.set(level, new Navigation(level, data))
  return cached.get(level)!
}
