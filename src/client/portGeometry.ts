import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { rgb } from './art.ts'

// Static parts share vertex buffers by finish. Even the individual safety
// strips, rungs and diagonal trusses don't need separate draw calls.
export class Batch {
  positions: number[] = []
  normals: number[] = []
  colors: number[] = []
  uvs: number[] = []
  indices: number[] = []
  face(
    tint: string,
    x: number,
    y: number,
    z: number,
    u: Vector3,
    v: Vector3,
    repeatX = 1,
    repeatY = 1,
    shade = 1,
  ) {
    const base = this.positions.length / 3,
      n = Vector3.Cross(v, u).normalize(),
      c = rgb(tint)
    for (const [a, b] of [
      [-0.5, -0.5],
      [0.5, -0.5],
      [0.5, 0.5],
      [-0.5, 0.5],
    ]) {
      const f = shade * (v.y > 1.5 && b < 0 ? 0.77 : 1)
      this.positions.push(x + a * u.x + b * v.x, y + a * u.y + b * v.y, z + a * u.z + b * v.z)
      this.normals.push(n.x, n.y, n.z)
      this.colors.push(c.r * f, c.g * f, c.b * f, 1)
      this.uvs.push((a + 0.5) * repeatX, (b + 0.5) * repeatY)
    }
    this.indices.push(base, base + 1, base + 2, base, base + 2, base + 3)
  }
  flat(tint: string, x: number, y: number, z: number, w: number, d: number, tile = 0) {
    this.face(
      tint,
      x,
      y,
      z,
      new Vector3(w, 0, 0),
      new Vector3(0, 0, d),
      tile ? w / tile : 1,
      tile ? d / tile : 1,
    )
  }
  box(tint: string, x: number, y: number, z: number, w: number, h: number, d: number, tile = 0) {
    const v = new Vector3(0, h, 0)
    for (const k of [-1, 1]) {
      this.face(
        tint,
        x,
        y,
        z + (k * d) / 2,
        new Vector3(-k * w, 0, 0),
        v,
        tile ? w / tile : 1,
        tile ? h / tile : 1,
      )
      this.face(
        tint,
        x + (k * w) / 2,
        y,
        z,
        new Vector3(0, 0, k * d),
        v,
        tile ? d / tile : 1,
        tile ? h / tile : 1,
      )
      this.flat(tint, x, y + (k * h) / 2, z, k * w, d, tile)
    }
  }
  beam(tint: string, x: number, y: number, z: number, X: number, Y: number, Z: number, width: number) {
    const along = new Vector3(X - x, Y - y, Z - z)
    const u = Vector3.Cross(along, Math.abs(along.y) > 0.95 * along.length() ? Vector3.Right() : Vector3.Up())
      .normalize()
      .scale(width)
    const v = Vector3.Cross(along, u).normalize().scale(width)
    for (const k of [-1, 1]) {
      this.face(tint, (x + X + k * u.x) / 2, (y + Y + k * u.y) / 2, (z + Z + k * u.z) / 2, v.scale(-k), along)
      this.face(tint, (x + X + k * v.x) / 2, (y + Y + k * v.y) / 2, (z + Z + k * v.z) / 2, u.scale(k), along)
    }
  }
  flush(scene: Scene, m: StandardMaterial, shadow = true) {
    if (!this.indices.length) return
    const mesh = new Mesh(shadow ? 'caster' : 'yard', scene),
      v = new VertexData()
    v.positions = this.positions
    v.indices = this.indices
    v.normals = this.normals
    v.colors = this.colors
    v.uvs = this.uvs
    v.applyToMesh(mesh)
    mesh.material = m
    mesh.receiveShadows = true
    mesh.isPickable = false
    mesh.freezeWorldMatrix()
    return mesh
  }
}
