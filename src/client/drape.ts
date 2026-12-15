import type { Art } from './art.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import type { Body } from '../shared/rules.ts'
import type { Vec } from '../shared/level.ts'
import { Broadside, cols, rows, type Hanger } from './broadside.ts'
import { posters } from './posters.ts'

// All flexible sheets share one vertex buffer and one print atlas, in
// world space. Keep the same bounds even when wind lifts the lower hem.
export function drape(art: Art, places: Hanger[]) {
  if (!places.length) return
  const sheets = places.map((p) => new Broadside(p))
  const n = cols * rows,
    count = n * sheets.length
  const positions = new Float32Array(count * 3),
    normals = new Float32Array(count * 3),
    uv = new Float32Array(count * 2)
  const indices: number[] = []
  const mesh = new Mesh('hanging proofs', art.scene)
  const min = new Vector3(Infinity, Infinity, Infinity),
    max = new Vector3(-Infinity, -Infinity, -Infinity)
  function sync(sheet: Broadside, start: number) {
    const { x, y, z, nx, nz } = sheet.mount
    for (let i = 0; i < n; i++) {
      const p = sheet.p[i],
        a = 3 * (i + start)
      positions[a] = x + p.z * nx - p.x * nz
      positions[a + 1] = y + p.y
      positions[a + 2] = z + p.z * nz + p.x * nx
    }
  }
  for (const [k, s] of sheets.entries()) {
    const m = s.mount
    const off = k * n
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = off + cols * j + i
        uv[2 * a] = 0.5 * ((m.design % 2) + 0.012 + (0.976 * i) / (cols - 1))
        uv[2 * a + 1] = 1 - 0.5 * (Math.floor(m.design / 2) + 0.012 + (0.976 * j) / (rows - 1))
        if (i + 1 < cols && j + 1 < rows) indices.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1)
      }
    sync(s, off)
    min.minimizeInPlaceFromFloats(m.x - 1, m.y - 2.25, m.z - 1)
    max.maximizeInPlaceFromFloats(m.x + 1, m.y + 0.03, m.z + 1)
  }
  VertexData.ComputeNormals(positions, indices, normals)
  mesh.setVerticesData('position', positions, true)
  mesh.setVerticesData('normal', normals, true)
  mesh.setVerticesData('uv', uv)
  mesh.setIndices(indices)
  mesh.material = posters(art)
  mesh.isPickable = false
  mesh.setBoundingInfo(new BoundingInfo(min, max))
  let last = -1
  return (seconds: number, viewer: Body | Vec) => {
    const dt = seconds - last
    last = seconds
    if (dt <= 0) return
    let dirty = false
    for (let i = 0; i < sheets.length; i++) {
      const sheet = sheets[i],
        m = sheet.mount
      if ((viewer.x - m.x) ** 2 + (viewer.z - m.z) ** 2 > 16 ** 2) continue
      sheet.step(dt, 'land' in viewer ? viewer : undefined)
      sync(sheet, n * i)
      dirty = true
    }
    if (!dirty) return
    VertexData.ComputeNormals(positions, indices, normals)
    mesh.updateVerticesData('position', positions)
    mesh.updateVerticesData('normal', normals)
  }
}
