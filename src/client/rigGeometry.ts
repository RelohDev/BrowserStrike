import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { rigMaterial, surface } from './rigSurface.ts'

export type P = [number, number, number]
export type Ring = [number, number, number, number, number]
export type Paint = [string, number]
const origin: P = [0, 0, 0]
const palette = new Map<string, Color3>()
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const mul = (a: P, b: number): P => [a[0] * b, a[1] * b, a[2] * b]
const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: P, b: P) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: P, b: P): P => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
const unit = (a: P): P => mul(a, 1 / (Math.hypot(...a) || 1))

// One vertex stream per articulated figure/LOD or viewmodel piece. Skinning
// indices use bind-space coordinates, allowing the entire body one draw call.
export class Shape {
  pos: number[] = []
  normal: number[] = []
  uv: number[] = []
  color: number[] = []
  index: number[] = []
  joints: number[] = []
  weights: number[] = []
  offset: P = [0, 0, 0]
  joint = 0
  skinned = false
  lod = false

  private vertex(p: P, n: P, u: number, v: number, paint: Paint) {
    const index = this.pos.length / 3,
      [hex, tile] = paint
    let tint = palette.get(hex)
    if (!tint) {
      tint = Color3.FromHexString(hex).toLinearSpace()
      palette.set(hex, tint)
    }
    this.pos.push(...add(p, this.offset))
    this.normal.push(...n)
    this.color.push(tint.r, tint.g, tint.b, 1)
    this.uv.push(((tile % 4) + 0.022 + 0.956 * u) / 4, 1 - ((tile >> 2) + 0.022 + 0.956 * (1 - v)) / 4)
    if (this.skinned) {
      this.joints.push(this.joint, 0, 0, 0)
      this.weights.push(1, 0, 0, 0)
    }
    return index
  }

  private tri(a: number, b: number, c: number) {
    const p = this.pos,
      n = this.normal,
      ia = 3 * a,
      ib = 3 * b,
      ic = 3 * c
    const ux = p[ib] - p[ia],
      uy = p[ib + 1] - p[ia + 1],
      uz = p[ib + 2] - p[ia + 2]
    const vx = p[ic] - p[ia],
      vy = p[ic + 1] - p[ia + 1],
      vz = p[ic + 2] - p[ia + 2]
    const dir =
      (uy * vz - uz * vy) * n[ia] + (uz * vx - ux * vz) * n[ia + 1] + (ux * vy - uy * vx) * n[ia + 2]
    if (dir > 0) this.index.push(a, c, b)
    else this.index.push(a, b, c)
  }

  // Parametric patch with unit normals from both surface tangents. Use
  // separate patches at UV seams and shared positions along their borders.
  patch(
    cols: number,
    rows: number,
    paint: Paint,
    sample: (u: number, v: number) => { point: P; uv: [number, number] },
  ) {
    const stride = cols + 1,
      base = this.pos.length / 3
    const points = Array.from({ length: stride * (rows + 1) }, (_, i) =>
      sample((i % stride) / cols, Math.floor(i / stride) / rows),
    )
    points.forEach(({ point, uv }, i) => {
      const x = i % stride,
        y = Math.floor(i / stride)
      const du = sub(points[x === cols ? i : i + 1].point, points[x ? i - 1 : i].point)
      const dv = sub(points[y === rows ? i : i + stride].point, points[y ? i - stride : i].point)
      const normal = unit(cross(du, dv))
      this.vertex(point, normal, ...uv, paint)
      if (!x || !y) return
      const k = base + i
      this.tri(k - stride - 1, k - stride, k)
      this.tri(k - stride - 1, k, k - 1)
    })
  }

  face(p: P[], n: P, paint: Paint) {
    const corner = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]
    const first = this.pos.length / 3
    for (let i = 0; i < p.length; i++) this.vertex(p[i], n, ...(corner[i % 4] as [number, number]), paint)
    for (let i = 2; i < p.length; i++) this.tri(first, first + i - 1, first + i)
  }

  // Parallel-transported oval cross sections follow curved fingers, draped
  // clothing, straps and faceted hard shells without gaps at bends.
  sweep(rings: Ring[], paint: Paint, segments = 12, hint: P = [1, 0, 0], squareness = 1) {
    if (this.lod && rings.length >= 5)
      rings = rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % 2 === 1)
    const woven = !this.lod && paint[1] === surface.twill && rings.length >= 4
    if (woven) {
      // Extra sections on long cloth spans only. Gather near joints while
      // leaving ring endpoints intact where separately posed meshes overlap.
      const detailed: Ring[] = []
      for (let j = 1; j < rings.length; j++) {
        const a = rings[j - 1],
          b = rings[j]
        const segments = Math.min(5, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 0.025))
        for (let k = 0; k < segments; k++)
          detailed.push(a.map((x, i) => x + ((b[i] - x) * k) / segments) as Ring)
      }
      rings = [...detailed, rings.at(-1)!]
    }
    const steps = this.lod ? Math.max(5, Math.round(segments * 0.55)) : segments
    const first = this.pos.length / 3
    let reference = hint
    const stem = rings.map((r) => r.slice(0, 3) as P)
    const lengths = [0]
    for (let j = 1; j < stem.length; j++)
      lengths.push(lengths[j - 1] + Math.hypot(...sub(stem[j], stem[j - 1])))
    let before: P[] = []
    for (let j = 0; j < rings.length; j++) {
      const r = rings[j],
        center = stem[j],
        t = unit(sub(stem[Math.min(j + 1, stem.length - 1)], stem[Math.max(0, j - 1)]))
      if (Math.abs(dot(t, reference)) > 0.96) reference = Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [0, 0, 1]
      const v = unit(cross(t, reference)),
        u = unit(cross(v, t))
      reference = u
      const section: P[] = []
      for (let i = 0; i <= steps; i++) {
        const angle = (i / steps) * Math.PI * 2,
          x = Math.cos(angle),
          y = Math.sin(angle)
        const power = (s: number, n: number) => Math.sign(s) * Math.pow(Math.abs(s), n)
        const across = mul(u, power(x, squareness) * r[3])
        const wide = mul(v, power(y, squareness) * r[4])
        const fold = lengths[j] * 91 + 3.1 * Math.sin(angle * 2 + lengths[j] * 6) + this.joint
        const amplitude =
          woven && j > 0 && j < rings.length - 1 ? Math.min(0.046, 0.004 / Math.max(r[3], r[4])) : 0
        const volume = 1 + amplitude * (Math.sin(fold) + 0.54 * Math.sin(5 * angle - lengths[j] * 25))
        const q = add(center, mul(add(across, wide), volume))
        section.push(q)
        const ca = Math.max(j - 1, 0),
          cb = Math.min(j + 1, stem.length - 1)
        const rise = (rings[cb][3] - rings[ca][3]) * x * x + (rings[cb][4] - rings[ca][4]) * y * y
        const slope = rise / Math.max(0.0001, lengths[cb] - lengths[ca]) + amplitude * 5.7 * Math.cos(fold)
        const n = unit(
          add(
            unit(
              add(
                mul(u, power(x, 2 - squareness) / Math.max(0.001, r[3])),
                mul(v, power(y, 2 - squareness) / Math.max(0.001, r[4])),
              ),
            ),
            mul(t, -slope),
          ),
        )
        const index = this.vertex(q, n, i / steps, lengths[j] / (lengths.at(-1) || 1), paint)
        if (woven) {
          const value = Math.min(1.09, 0.92 + (volume - 1) * 3.9)
          for (let k = 0; k < 3; k++) this.color[4 * index + k] *= value
        }
        if (j && i) {
          const k = first + j * (steps + 1) + i
          this.tri(k - steps - 2, k - steps - 1, k)
          this.tri(k - steps - 2, k, k - 1)
        }
      }
      if (j === 0) before = section
      if (j === rings.length - 1) {
        for (const [sectionPts, normal, point] of [
          [before, unit(sub(stem[0], stem[1])), stem[0]],
          [section, t, center],
        ] as [P[], P, P][]) {
          const hub = this.vertex(point, normal, 0.5, 0.5, paint)
          for (let i = 0; i <= steps; i++)
            this.vertex(
              sectionPts[i],
              normal,
              0.5 + 0.48 * Math.cos((i / steps) * 2 * Math.PI),
              0.5 + 0.48 * Math.sin((i / steps) * 2 * Math.PI),
              paint,
            )
          for (let i = 0; i < steps; i++) this.tri(hub, hub + 1 + i, hub + 2 + i)
        }
      }
    }
  }

  ell(p: P, rx: number, ry: number, rz: number, paint: Paint, n = 12) {
    const stack = this.lod ? 4 : 6
    const bands: Ring[] = []
    for (let j = 0; j <= stack; j++) {
      const angle = (Math.PI * j) / stack,
        r = Math.max(0.015, Math.sin(angle))
      bands.push([p[0], p[1] - ry * Math.cos(angle), p[2], rx * r, rz * r])
    }
    this.sweep(bands, paint, n)
  }

  // A convex machined plate with chamfered transitions and planar side UVs.
  plate(x: number, halfWidth: number, yz: [number, number][], paint: Paint, bevel = 0.004) {
    const cy = yz.reduce((s, p) => s + p[0], 0) / yz.length,
      cz = yz.reduce((s, p) => s + p[1], 0) / yz.length
    const ys = yz.map((p) => p[0]),
      zs = yz.map((p) => p[1]),
      minY = Math.min(...ys),
      minZ = Math.min(...zs)
    const spanY = Math.max(...ys) - minY,
      spanZ = Math.max(...zs) - minZ
    const w = Math.min(bevel, halfWidth * 0.35, spanY * 0.14, spanZ * 0.14)
    const tiers = this.lod
      ? [
          [-halfWidth, 0],
          [halfWidth, 0],
        ]
      : [
          [-halfWidth, w],
          [-halfWidth + w, 0],
          [halfWidth - w, 0],
          [halfWidth, w],
        ]
    const rings = tiers.map(([dx, inset]) =>
      yz.map(([y, z]): P => [
        x + dx,
        cy + (y - cy) * (1 - (2 * inset) / spanY),
        cz + (z - cz) * (1 - (2 * inset) / spanZ),
      ]),
    )
    const center: P = [x, cy, cz]
    for (let j = 1; j < tiers.length; j++)
      for (let i = 0; i < yz.length; i++) {
        const k = (i + 1) % yz.length
        const f = [rings[j - 1][i], rings[j - 1][k], rings[j][k], rings[j][i]]
        let n = unit(cross(sub(f[1], f[0]), sub(f[2], f[0])))
        if (dot(n, sub(f[0], center)) < 0) n = mul(n, -1)
        this.face(f, n, paint)
      }
    for (const s of [-1, 1]) {
      const vertices = rings[s === -1 ? 0 : tiers.length - 1],
        n: P = [s, 0, 0],
        first = this.pos.length / 3
      for (const p of vertices)
        this.vertex(p, n, 0.5 + s * ((p[2] - minZ) / spanZ - 0.5), (p[1] - minY) / spanY, paint)
      for (let i = 2; i < vertices.length; i++) this.tri(first, first + i - 1, first + i)
    }
  }
  block(p: P, w: number, h: number, d: number, paint: Paint, bevel = 0.004) {
    const [x, y, z] = p
    this.plate(
      x,
      w / 2,
      [
        [y - h / 2, z - d / 2],
        [y - h / 2, z + d / 2],
        [y + h / 2, z + d / 2],
        [y + h / 2, z - d / 2],
      ],
      paint,
      bevel,
    )
  }
  line(a: P, b: P, rx: number, paint: Paint, ry = rx, n = 8) {
    this.sweep(
      [
        [...a, rx, ry],
        [...b, rx, ry],
      ],
      paint,
      n,
    )
  }
  mesh(name: string, scene: Scene, parent: TransformNode) {
    const m = new Mesh(name, scene),
      data = new VertexData()
    data.positions = this.pos
    data.indices = this.index
    data.normals = this.normal
    data.colors = this.color
    data.uvs = this.uv
    if (this.skinned) {
      data.matricesIndices = this.joints
      data.matricesWeights = this.weights
    }
    data.applyToMesh(m)
    m.material = rigMaterial(scene)
    m.isPickable = false
    m.parent = parent
    return m
  }
  bind(joint: number, offset: P = origin) {
    this.joint = joint
    this.offset = offset
  }
}
