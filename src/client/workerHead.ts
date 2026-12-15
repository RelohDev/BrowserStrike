import { clamp, mix } from '../shared/level.ts'
import type { P, Paint, Shape } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'

// Sections from the crown down to the underside of the jaw. Source y, half
// width of the skin UV island, sagittal depths (front, side, rear) in mm.
// Nose, orbit, lips and changes in cheek volume are added independently.
const rows = [
  [15, 30, -5, -12, -26],
  [90, 198, 55, -18, -86],
  [160, 251, 79, -16, -101],
  [238, 285, 87, -13, -110],
  [332, 295, 91, -12, -113],
  [390, 288, 92, -8, -112],
  [452, 278, 88, -6, -108],
  [515, 277, 88, -3, -103],
  [558, 275, 87, 0, -98],
  [625, 266, 84, 3, -92],
  [682, 254, 85, 5, -82],
  [731, 244, 86, 8, -66],
  [790, 230, 83, 12, -47],
  [838, 204, 82, 18, -28],
  [885, 154, 83, 28, -6],
  [924, 112, 80, 40, 15],
  [949, 63, 73, 53, 36],
  [958, 8, 61, 57, 51],
]

const bulb = (x: number, width: number) => Math.exp(-((x / width) ** 2))
const height = (y: number) => 0.165 + (450 - y) * 0.000252
export const lidOrigin: P = [0, height(450), 0.061]
const section = (y: number) => {
  let i = 0
  while (i < rows.length - 2 && rows[i + 1][0] < y) i++
  const prev = rows[Math.max(i - 1, 0)],
    a = rows[i],
    b = rows[i + 1],
    next = rows[Math.min(rows.length - 1, i + 2)]
  const t = (y - a[0]) / (b[0] - a[0])
  return a.map((v, k) => {
    const m = ((b[k] - prev[k]) * (b[0] - a[0])) / (b[0] - prev[0])
    const n = ((next[k] - v) * (b[0] - a[0])) / (next[0] - a[0])
    return mix(v, b[k], t * t * (3 - 2 * t)) + t * (1 - t) * (m * (1 - t) - n * t)
  })
}

function contour(x: number, y: number, other: boolean) {
  const d = Math.abs(x)
  const socket = bulb(d - 126, 90),
    orbital = bulb(d - 126, 56)
  const bridge = bulb(x, other ? 53 : 43)
  const lip = bulb(x, 95)
  // Brow ridge, orbital cavity with projecting globe, lower lid and cheek.
  let z = 5.6 * socket * bulb(y - 393, 33) - 10.7 * socket * bulb(y - 456, 64)
  z += 6.2 * orbital * bulb(y - 451, 36) + 1.4 * socket * bulb(y - 487, 14)
  z += 7.7 * bulb(d - 168, 93) * bulb(y - 548, 72) - 4.5 * bulb(d - 208, 62) * bulb(y - 684, 80)
  z += 3.8 * bulb(x, 49) * bulb(y - 386, 40)
  // Bridge, bulb and two separate nasal wings with a recessed lower edge.
  const tip = other ? 595 : 611
  z += bridge * (12.4 * bulb(y - 524, 108) + 11 * bulb(y - tip, 74) + 10.8 * bulb(y - tip, 34))
  z += bulb(d - (other ? 61 : 54), 26) * bulb(y - (tip + 11), 36) * 12
  z -= 3.9 * bulb(d - 41, 15) * bulb(y - tip - 29, 9)
  z -= 2.2 * bulb(d - 72 - (y - 645) * 0.39, 12) * bulb(y - 682, 70)
  const mouth = other ? 745 : 753
  z += 4.2 * lip * bulb(y - 720, 72) - 1.9 * bulb(x, 10) * bulb(y - 695, 29)
  z += lip * (4.7 * bulb(y - mouth + 13, 12) + 6.2 * bulb(y - mouth - 17, 17) - 1.7 * bulb(y - mouth, 5))
  z -= 3.2 * bulb(d - 95, 24) * bulb(y - mouth, 19)
  z += lip * (-2.6 * bulb(y - 808, 18) + 4.8 * bulb(y - 868, 55))
  return z
}

function facePoint(x: number, y: number, other: boolean, [, width, front, side]: number[]): P {
  const t = x / width
  const curvature = Math.max(0, 1 - t * t)
  const z = mix(side, front, curvature ** 0.4) + contour(x, y, other) * Math.min(1, curvature * 2.7)
  return [x * (other ? 0.000282 : 0.000273), height(y), z * 0.001]
}

export function printWorker(g: Shape, skin: number, blinkJoint: number) {
  const other = skin % 2 === 1,
    hair: Paint = [other ? '#2a211e' : '#483c33', s.knit]
  const atlas: Paint = ['#ffffff', other ? s.foreman : s.worker]
  const centre = other ? 391 : 390
  // Save the sections, since all vertices in a parallel use the same one.
  const cached = new Map<number, number[]>()
  function ring(v: number) {
    let r = cached.get(v)
    if (!r) {
      // Concentrate rows between the brow and chin.
      const y = 958 - 943 * (0.76 * v + 0.24 * v * v * v)
      r = section(y)
      cached.set(v, r)
    }
    return r
  }
  g.patch(g.lod ? 16 : 56, g.lod ? 15 : 71, atlas, (u, v) => {
    const r = ring(v),
      y = r[0],
      x = Math.sin((u - 0.5) * Math.PI) * r[1]
    return { point: facePoint(x, y, other, r), uv: [(centre - x) / 768, 1 - y / 1024] }
  })
  g.patch(g.lod ? 9 : 22, g.lod ? 15 : 71, hair, (u, v) => {
    const r = ring(v),
      y = r[0],
      a = u * Math.PI
    return {
      point: [
        (other ? 0.000282 : 0.000273) * r[1] * Math.cos(a),
        height(y),
        0.001 * mix(r[3], r[4], Math.sin(a)),
      ],
      uv: [u, v],
    }
  })
  // Both outer ears are modelled on a curved shell angled back toward the
  // skull. The recessed concha and raised helix read even from the side.
  for (const sign of [-1, 1]) {
    const dermis: Paint = [other ? '#b47f62' : '#de9d7e', s.polymer]
    g.ell([sign * 0.078, 0.139, -0.004], 0.011, 0.032, 0.018, dermis, g.lod ? 6 : 14)
    if (g.lod) continue
    g.patch(10, 18, atlas, (u, v) => {
      const t = sign > 0 ? u : 1 - u,
        y = 427 + 239 * (1 - v)
      const lobe = bulb(v - 0.08, 0.21)
      const x = 0.074 + t * (0.016 + 0.006 * v - 0.004 * lobe)
      const z = 0.009 - 0.015 * t + 0.003 * bulb(t - 0.73, 0.13) - 0.004 * bulb(t - 0.4, 0.22)
      return {
        point: [sign * x, height(y), z],
        uv: [(centre - sign * (289 + t * (57 - 13 * lobe))) / 768, 1 - y / 1024],
      }
    })
    g.sweep(
      [
        [sign * 0.083, 0.111, 0.002, 0.003, 0.003],
        [sign * 0.091, 0.137, -0.004, 0.003, 0.004],
        [sign * 0.094, 0.163, -0.006, 0.003, 0.004],
        [sign * 0.089, 0.17, 0, 0.003, 0.003],
        [sign * 0.078, 0.166, 0.008, 0.002, 0.002],
      ],
      dermis,
      7,
    )
  }
  if (g.lod) return
  // One hinge for the two upper lids. The pivot is behind their convex
  // surface. The stored vertices are in head bind space, like the face.
  const prior = g.joint
  g.joint = blinkJoint
  for (const sign of [-1, 1]) {
    g.patch(16, 6, atlas, (u, v) => {
      const t = 2 * u - 1,
        arc = Math.sqrt(1 - t * t)
      const x = sign * 128 + t * 66
      const y = 453 + arc * (27 - v * 62) + 1.2 * (0.5 - v)
      const p = facePoint(x, y, other, section(y))
      p[2] += 0.0004 + 0.0014 * arc
      return { point: p, uv: [(centre - x) / 768, 1 - (425 - v * 14) / 1024] }
    })
  }
  g.joint = prior
}

export function workerHat(g: Shape, skin: number, cloth: Paint, tape: Paint) {
  const visor: Paint = [skin ? '#515b5c' : '#604d37', s.twill]
  const crown: Paint = skin ? ['#445760', s.twill] : cloth
  const seam: Paint = [skin ? '#7b9196' : '#c3a06a', s.web]
  const rubber: Paint = ['#252e32', s.polymer]
  const band: Paint = ['#464d4b', s.enamel]
  // A sewn six-panel cap. The visor curves down at the temples.
  g.sweep(
    [
      [0, 0.201, -0.007, 0.085, 0.105],
      [0, 0.211, -0.009, 0.088, 0.109],
      [0, 0.235, -0.011, 0.088, 0.105],
      [0, 0.257, -0.015, 0.078, 0.091],
      [0, 0.277, -0.016, 0.054, 0.072],
      [0, 0.288, -0.017, 0.02, 0.032],
      [0, 0.289, -0.017, 0.006, 0.007],
    ],
    crown,
    28,
  )
  const steps = g.lod ? 10 : 22
  const bill = (u: number, t: number, edge: number): P => {
    const a = 2 * u - 1
    const width = 0.077 * Math.sin(a * 1.48)
    return [
      width,
      0.208 - 0.016 * a * a - 0.005 * t + 0.003 * edge,
      0.081 - 0.04 * a * a + t * (0.078 - 0.025 * a ** 4),
    ]
  }
  g.patch(steps, 4, crown, (u, v) => ({ point: bill(u, 1 - v, 1), uv: [u, v] }))
  g.patch(steps, 4, visor, (u, v) => ({ point: bill(u, v, -1), uv: [u, v] }))
  g.patch(steps, 1, seam, (u, v) => ({ point: bill(u, 1, 2 * v - 1), uv: [u, v] }))
  for (const s of [-1, 1])
    g.patch(4, 1, visor, (u, v) => ({ point: bill(s > 0 ? 1 : 0, s > 0 ? 1 - u : u, 2 * v - 1), uv: [u, v] }))
  if (!g.lod) {
    g.sweep(
      [
        [0, 0.2, -0.007, 0.086, 0.106],
        [0, 0.205, -0.008, 0.088, 0.108],
      ],
      seam,
      32,
    )
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3
      const x = Math.sin(a),
        z = Math.cos(a)
      g.sweep(
        [
          [0.088 * x, 0.206, -0.008 + 0.109 * z, 0.001, 0.001],
          [0.088 * x, 0.234, -0.011 + 0.106 * z, 0.0013, 0.0013],
          [0.079 * x, 0.257, -0.015 + 0.092 * z, 0.0015, 0.0015],
          [0.055 * x, 0.277, -0.016 + 0.073 * z, 0.0014, 0.0014],
          [0, 0.29, -0.017, 0.001, 0.001],
        ],
        seam,
        6,
      )
    }
    g.ell([0, 0.29, -0.017], 0.008, 0.004, 0.008, visor, 10)
    g.patch(8, 3, ['#e7dfc4', s.stamp], (u, v) => ({
      point: [0.053 * (u - 0.5), 0.212 + 0.028 * v, 0.106 - 0.023 * (0.5 - u) ** 2 - 0.006 * v],
      uv: [1 - u, v],
    }))
    g.patch(steps, 1, seam, (u, v) => ({ point: bill(u, 0.9 - 0.017 * v, 1.16), uv: [u, v] }))
    for (const sign of [-1, 1]) {
      g.ell([sign * 0.076, 0.236, -0.057], 0.0035, 0.0035, 0.0035, rubber, 8)
    }
  }
  if (skin % 2 === 0) {
    for (const sign of [-1, 1]) {
      g.ell([sign * 0.088, 0.143, -0.006], 0.022, 0.045, 0.038, rubber, 14)
      g.ell([sign * 0.103, 0.143, -0.006], 0.017, 0.039, 0.034, band, 12)
      if (!g.lod) {
        g.sweep(
          [
            [sign * 0.108, 0.149, -0.005, 0.004, 0.004],
            [sign * 0.104, 0.202, -0.009, 0.006, 0.008],
            [sign * 0.091, 0.235, -0.017, 0.004, 0.009],
            [sign * 0.073, 0.271, -0.023, 0.004, 0.012],
            [sign * 0.04, 0.29, -0.024, 0.004, 0.015],
            [0, 0.296, -0.022, 0.004, 0.016],
          ],
          rubber,
          8,
        )
        g.ell([sign * 0.117, 0.142, -0.006], 0.005, 0.031, 0.026, visor, 12)
        g.block([sign * 0.122, 0.141, -0.006], 0.004, 0.008, 0.036, tape)
        g.line([sign * 0.119, 0.16, -0.007], [sign * 0.119, 0.18, -0.007], 0.004, rubber, 0.003, 7)
      }
    }
    if (!g.lod) {
      g.sweep(
        [
          [-0.109, 0.145, 0.011, 0.003, 0.003],
          [-0.111, 0.127, 0.038, 0.003, 0.003],
          [-0.089, 0.1, 0.082, 0.003, 0.003],
          [-0.054, 0.093, 0.111, 0.003, 0.003],
          [-0.038, 0.092, 0.121, 0.003, 0.003],
        ],
        rubber,
        8,
      )
      g.line([-0.051, 0.093, 0.112], [-0.031, 0.091, 0.123], 0.007, rubber, 0.006, 10)
    }
  }
}

export function blink(time: number, skin: number) {
  const cycle = skin ? 4381 : 3697
  const ms = (((time + (skin ? 1980 : 327)) % cycle) + cycle) % cycle
  const t = clamp(ms < 76 ? ms / 76 : 1 - (ms - 76) / 139, 0, 1)
  return t * t * (3 - 2 * t)
}
