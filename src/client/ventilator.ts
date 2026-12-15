import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shape, type Paint, type P, type Ring } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'
import { TellTale, links, revolutions, vanes, type Outlet } from './air.ts'
import type { Art } from './art.ts'

const shadow: Paint = ['#10171a', s.polymer],
  frame: Paint = ['#314446', s.enamel],
  metal: Paint = ['#6e7775', s.alloy],
  wire: Paint = ['#535e61', s.enamel],
  bright: Paint = ['#b5b5a7', s.alloy],
  orange: Paint = ['#e98131', s.enamel]
const tau = Math.PI * 2
const polar = (r: number, angle: number, z: number): P => [r * Math.cos(angle), r * Math.sin(angle), z]

function hoop(g: Shape, r: number, z: number, depth: number, thickness: number, color: Paint, n = 48) {
  const ring: Ring[] = []
  for (let i = 0; i <= n; i++) ring.push([...polar(r, (i * tau) / n, z), depth, thickness])
  g.sweep(ring, color, 6, [0, 0, 1], 0.72)
}

// The static frame joins the normal factory batches before the scene is frozen.
export function housing(a: Art, place: Outlet) {
  const g = new Shape()
  g.block([0, 0, 0.002], 1.98, 1.98, 0.11, shadow, 0.026)
  g.block([0, 0, 0.049], 1.94, 1.94, 0.104, frame, 0.022)
  for (const sign of [-1, 1]) {
    g.block([sign * 0.919, 0, 0.105], 0.044, 1.87, 0.042, metal)
    g.block([0, sign * 0.925, 0.105], 1.88, 0.038, 0.042, metal)
    for (const edge of [-1, 1]) {
      g.block([sign * 0.838, edge * 0.824, 0.104], 0.114, 0.128, 0.024, wire)
      g.line(
        [sign * 0.838, edge * 0.824, 0.107],
        [sign * 0.838, edge * 0.824, 0.136],
        0.032,
        bright,
        0.032,
        6,
      )
    }
  }
  g.line([0, 0, 0.093], [0, 0, 0.113], 0.874, shadow, 0.874, 48)
  hoop(g, 0.863, 0.212, 0.126, 0.042, metal)
  hoop(g, 0.833, 0.325, 0.045, 0.023, wire)
  hoop(g, 0.873, 0.351, 0.019, 0.012, bright)
  for (let i = 0; i < 6; i++) hoop(g, 0.239 + i * 0.102, 0.368, 0.009, 0.009, wire, 40)
  for (let k = 0; k < 12; k++) {
    const angle = ((k + 0.5) * tau) / 12
    g.line(polar(0.139, angle, 0.375), polar(0.841, angle, 0.375), 0.011, wire, 0.011, 6)
    g.line(polar(0.854, angle, 0.347), polar(0.854, angle, 0.377), 0.018, bright, 0.018, 6)
  }
  g.line([0, 0, 0.351], [0, 0, 0.405], 0.158, frame, 0.158, 22)
  hoop(g, 0.152, 0.404, 0.009, 0.01, metal, 22)
  g.line([0, 0, 0.4], [0, 0, 0.414], 0.077, orange, 0.077, 18)
  g.line([0, 0, 0.414], [0, 0, 0.422], 0.035, shadow, 0.035, 8)
  g.block([0.68, -0.815, 0.13], 0.19, 0.079, 0.014, ['#e7d6b8', s.serial])
  for (const x of [-0.54, -0.434]) g.block([x, -0.877, 0.235], 0.089, 0.065, 0.258, wire)
  // Armoured conduit following the masonry up to the cable tray.
  g.sweep(
    [
      [-0.76, 0.9, 0.09, 0.026, 0.026],
      [-0.76, 1.044, 0.089, 0.026, 0.026],
      [-0.799, 1.125, 0.087, 0.026, 0.026],
      [-0.842, 1.19, 0.085, 0.026, 0.026],
      [-0.842, 1.33, 0.085, 0.026, 0.026],
    ],
    wire,
    10,
  )
  const m = g.mesh('fan housing', a.scene, a.group())
  m.position.set(place.x, place.y, place.z)
  m.rotation.y = (place.normal * Math.PI) / 2
}

function impeller() {
  const g = new Shape()
  for (let i = 0; i < vanes; i++) {
    const t = (i * tau) / vanes
    // Each vane widens towards the rim. Make two curved skins with a
    // distinct pitch at the trailing edge, and close the rolled rim.
    const leaf: Paint = ['#afbab1', s.alloy]
    const edge = (u: number, v: number): P => {
      const r = 0.121 + 0.64 * u - 0.042 * v * v
      return polar(
        r,
        t + u * 0.36 + (0.39 - u * 0.17) * v,
        0.217 + v * (0.045 + 0.02 * u) + 0.021 * (1 - v * v),
      )
    }
    for (let j = 0; j < 7; j++) {
      const u = j / 7,
        next = (j + 1) / 7
      for (let k = 0; k < 4; k++) {
        const v = k / 2 - 1,
          w = v + 0.5
        const corners = [edge(u, v), edge(next, v), edge(next, w), edge(u, w)]
        const metalTip = j === 6 && i === 0 ? orange : leaf
        const [p, q, , r] = corners
        const x = (q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1])
        const y = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2])
        const z = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])
        const len = Math.hypot(x, y, z)
        g.face(corners, [x / len, y / len, z / len], metalTip)
        g.face(corners, [-x / len, -y / len, -z / len], metal)
      }
      g.line(edge(u, -1), edge(next, -1), 0.006, bright, 0.006, 5)
    }
  }
  g.line([0, 0, 0.16], [0, 0, 0.295], 0.18, wire, 0.18, 22)
  return g
}

// Animation is local to the housing. Keep the two tapes in a single mesh.
export function ventilator(a: Art, place: Outlet, quality: number) {
  const root = a.group(undefined, place.x, place.y, place.z)
  root.rotation.y = (place.normal * Math.PI) / 2
  const rotor = impeller().mesh('air impeller', a.scene, root)
  rotor.receiveShadows = true
  let last = -1
  const updateTape = quality === 3 ? ribbons(a, root, place.phase) : undefined
  return (seconds: number) => {
    if (seconds === last) return
    rotor.rotation.z = place.phase + seconds * tau * revolutions
    const dt = last < 0 ? 0 : Math.max(0, seconds - last)
    last = seconds
    updateTape?.(dt)
  }
}

function ribbons(a: Art, root: ReturnType<Art['group']>, phase: number) {
  const tapes = [new TellTale(0.64, phase), new TellTale(0.49, phase + 1.93)]
  const strip = new Mesh('airflow indicators', a.scene)
  strip.parent = root
  strip.isPickable = false
  const data = new VertexData()
  const positions = new Float32Array(tapes.length * (links + 1) * 6)
  const normals = new Float32Array(positions.length)
  const uv: number[] = [],
    triangles: number[] = []
  for (let n = 0; n < tapes.length; n++)
    for (let i = 0; i <= links; i++) {
      const v = n * (links + 1) * 2 + i * 2
      uv.push(n * 0.5, i / links, n * 0.5 + 0.49, i / links)
      if (i < links) triangles.push(v, v + 1, v + 2, v + 2, v + 1, v + 3)
    }
  function move(dt: number) {
    let j = 0
    for (let n = 0; n < tapes.length; n++) {
      const tape = tapes[n]
      tape.advance(dt)
      for (let i = 0; i <= links; i++) {
        const p = tape.points[i]
        const twist = Math.sin(p.z * 8 + 9 * p.x + i * 0.33) * 0.58
        for (const x of [-0.033, 0.033]) {
          positions[j++] = -0.54 + n * 0.106 + p.x + x * Math.cos(twist)
          positions[j++] = -0.88 + p.y
          positions[j++] = 0.362 + p.z + x * Math.sin(twist)
        }
      }
    }
    VertexData.ComputeNormals(positions, triangles, normals)
  }
  move(0)
  data.positions = positions
  data.normals = normals
  data.uvs = uv
  data.indices = triangles
  data.applyToMesh(strip, true)
  // The anchors cannot move. Cover the full length sweep in local space
  // once, so updated vertices keep the parent's world-space culling volume.
  strip.setBoundingInfo(new BoundingInfo(new Vector3(-1.3, -1.62, 0.28), new Vector3(0.32, -0.13, 1.1)))
  const mat = a.texture(
    'service ribbon',
    128,
    (c, n) => {
      c.fillStyle = '#ff7524'
      c.fillRect(0, 0, n / 2, n)
      c.fillStyle = '#ded6b1'
      c.fillRect(n / 2, 0, n / 2, n)
      c.fillStyle = '#3c4143'
      for (let i = -1; i < 6; i++) c.fillRect(0, i * 26 + 4, n, 4)
    },
    0.035,
  )
  mat.backFaceCulling = false
  mat.twoSidedLighting = true
  strip.material = mat
  strip.receiveShadows = true
  return (dt: number) => {
    move(dt)
    strip.updateVerticesData('position', positions)
    strip.updateVerticesData('normal', normals)
  }
}
