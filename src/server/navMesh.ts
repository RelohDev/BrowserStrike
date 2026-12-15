import { init, exportNavMesh, importNavMesh, NavMeshQuery } from 'recast-navigation'
import { generateSoloNavMesh } from 'recast-navigation/generators'
import { type Level, type Vec, distance } from '../shared/level.ts'

let ready: Promise<void> | undefined
export async function initNavigation() {
  await (ready ??= init())
}

// Source triangles use the simulation's Y-up coordinates. Top faces wind toward +Y.
export function bake(level: Level) {
  const vertices: number[] = [],
    triangles: number[] = []
  for (const b of level.blocks) {
    const base = vertices.length / 3
    for (const dy of [-1, 1])
      for (const dz of [-1, 1])
        for (const dx of [-1, 1])
          vertices.push(b.x + b.w * 0.5 * dx, b.y + b.h * 0.5 * dy, b.z + b.d * 0.5 * dz)
    const faces = [
      [4, 6, 7, 5],
      [0, 1, 3, 2],
      [0, 4, 5, 1],
      [2, 3, 7, 6],
      [0, 2, 6, 4],
      [1, 5, 7, 3],
    ]
    for (const [a, i, j, c] of faces)
      triangles.push(base + a, base + i, base + j, base + a, base + j, base + c)
  }
  const result = generateSoloNavMesh(vertices, triangles, {
    cs: level.id === 'terminal' ? 0.2 : 0.1,
    ch: 0.05,
    walkableHeight: 37,
    walkableClimb: 4,
    walkableRadius: level.id === 'terminal' ? 3 : 5,
    walkableSlopeAngle: 44,
    minRegionArea: 16,
    maxSimplificationError: 0.55,
  })
  if (!result.success) throw Error(result.error)
  const data = exportNavMesh(result.navMesh)
  result.navMesh.destroy()
  return data
}
export function navQuery(data: Uint8Array, large = false) {
  const { navMesh } = importNavMesh(data)
  const query = new NavMeshQuery(navMesh, { maxNodes: large ? 16384 : 2048 })
  return {
    route(start: Vec, goal: Vec) {
      const result = query.computePath(start, goal, { halfExtents: { x: 0.85, y: 1.05, z: 0.85 } })
      if (
        !result.success ||
        !result.path.length ||
        distance(goal, result.path.at(-1)!) > 0.9 ||
        Math.abs(goal.y - result.path.at(-1)!.y) > 1.05
      )
        return []
      return result.path.map((p) => ({ x: p.x, y: p.y, z: p.z }))
    },
    free() {
      query.destroy()
      navMesh.destroy()
    },
  }
}
