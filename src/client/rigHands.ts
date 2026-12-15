import { wristTimer } from './wrist.ts'
import { Shape, type Ring, type P, type Paint } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'
import type { Art } from './art.ts'

const cuff: Paint = ['#454a44', s.knit],
  leather: Paint = ['#626056', s.leather],
  palm: Paint = ['#45493f', s.leather]
const armor: Paint = ['#4e524b', s.polymer],
  gusset: Paint = ['#393e39', s.knit],
  thread: Paint = ['#938d75', s.web]
const seam = (g: Shape, a: P, b: P) => g.line(a, b, 0.00145, thread, 0.001, 5)

// Sleeves, wrist closure and glove share overlapping sections at the wrist.
// Each glove has five individual digit paths and a separate finger hinge.
export function hands(a: Art, left: boolean) {
  const root = a.group(),
    fingers = a.group(root),
    g = new Shape(),
    digits = new Shape()
  const sign = left ? -1 : 1
  const fabric: Paint = [left ? '#686e62' : '#62685b', s.twill]
  const wrist: P = left ? [-0.147, -0.122, -0.057] : [0.105, -0.145, -0.079]
  const elbow: P = left ? [-0.464, -0.345, -0.311] : [0.324, -0.331, -0.354]
  const along = (f: number): P => elbow.map((v, i) => v + (wrist[i] - v) * f) as P
  const bands: Ring[] = []
  for (const [f, r, h] of [
    [-0.25, 0.132, 0.122],
    [0.02, 0.108, 0.103],
    [0.19, 0.111, 0.103],
    [0.26, 0.105, 0.094],
    [0.32, 0.11, 0.102],
    [0.38, 0.096, 0.091],
    [0.53, 0.094, 0.084],
    [0.6, 0.1, 0.085],
    [0.67, 0.077, 0.074],
    [0.72, 0.085, 0.075],
    [0.79, 0.075, 0.069],
    [0.83, 0.082, 0.07],
    [0.89, 0.063, 0.058],
    [0.99, 0.062, 0.054],
  ])
    bands.push([...along(f), r, h])
  g.sweep(bands, fabric, 22, [0, 1, 0], 0.85)
  for (const f of [0.35, 0.61, 0.8]) {
    const p = along(f),
      q = along(f + 0.037),
      radius = f < 0.5 ? 0.104 : f < 0.7 ? 0.091 : 0.077
    g.sweep(
      [
        [...p, radius, radius * 0.92],
        [...q, radius * 0.94, radius * 0.87],
      ],
      ['#5d6358', s.twill],
      18,
      [0, 1, 0],
      0.85,
    )
  }
  g.sweep(
    [
      [...along(0.88), 0.067, 0.06],
      [...along(0.93), 0.065, 0.057],
      [...along(1.05), 0.058, 0.053],
    ],
    cuff,
    18,
    [0, 1, 0],
    0.84,
  )
  g.sweep(
    [
      [...along(0.918), 0.0675, 0.062],
      [...along(0.981), 0.066, 0.06],
    ],
    ['#3e453e', s.web],
    18,
    [0, 1, 0],
    0.83,
  )
  // Back-of-wrist woven closure with a stitched label and pull tab.
  const pad = along(0.943)
  g.block([pad[0] - 0.009, pad[1] + 0.045, pad[2] - 0.005], 0.069, 0.016, 0.051, ['#d5cdb2', s.glove], 0.004)
  if (left) {
    g.sweep(
      [
        [-0.149, -0.123, -0.058, 0.049, 0.043],
        [-0.131, -0.11, -0.043, 0.056, 0.046],
        [-0.113, -0.092, -0.018, 0.06, 0.044],
        [-0.093, -0.074, 0.002, 0.058, 0.043],
        [-0.079, -0.061, 0.006, 0.052, 0.034],
      ],
      leather,
      20,
      [0, 0, 1],
      0.82,
    )
    g.sweep(
      [
        [-0.149, -0.108, -0.052, 0.038, 0.029],
        [-0.137, -0.088, -0.03, 0.047, 0.03],
        [-0.12, -0.07, -0.008, 0.044, 0.024],
        [-0.106, -0.061, 0.008, 0.035, 0.02],
      ],
      armor,
      18,
      [0, 0, 1],
    )
    g.sweep(
      [
        [-0.122, -0.092, -0.014, 0.022, 0.023],
        [-0.112, -0.065, 0.019, 0.028, 0.022],
        [-0.093, -0.04, 0.05, 0.024, 0.021],
        [-0.075, -0.021, 0.067, 0.021, 0.019],
        [-0.059, -0.006, 0.077, 0.018, 0.016],
        [-0.051, -0.002, 0.078, 0.01, 0.012],
      ],
      leather,
      14,
      [0, 0, 1],
    )
    g.sweep(
      [
        [-0.111, -0.06, 0.023, 0.016, 0.019],
        [-0.098, -0.047, 0.042, 0.018, 0.018],
        [-0.089, -0.038, 0.052, 0.012, 0.014],
      ],
      armor,
      12,
    )
    for (let i = 0; i < 4; i++) {
      const z = -0.046 + i * 0.029,
        scale = [0.82, 0.95, 1, 0.97][i]
      const path: Ring[] = [
        [-0.099, -0.078, z, 0.017 * scale, 0.019 * scale],
        [-0.087, -0.081, z + 0.004, 0.019 * scale, 0.019 * scale],
        [-0.064, -0.09, z + 0.006, 0.018 * scale, 0.016 * scale],
        [-0.034, -0.087, z + 0.007, 0.016 * scale, 0.015 * scale],
        [-0.013, -0.078, z + 0.006, 0.015 * scale, 0.014 * scale],
        [0.008, -0.064, z + 0.006, 0.013 * scale, 0.013 * scale],
        [0.015, -0.059, z + 0.005, 0.008, 0.009],
      ]
      digits.sweep(path, palm, 12, [0, 0, 1])
      g.sweep(
        [
          [-0.129, -0.069, z - 0.008, 0.01 * scale, 0.012],
          [-0.121, -0.061, z - 0.002, 0.015 * scale, 0.014],
          [-0.108, -0.056, z + 0.003, 0.014 * scale, 0.012],
          [-0.099, -0.059, z + 0.005, 0.008, 0.009],
        ],
        armor,
        12,
        [0, 0, 1],
        0.76,
      )
      seam(g, [-0.134, -0.067, z - 0.009], [-0.123, -0.059, z - 0.002])
      seam(g, [-0.126, -0.08, z - 0.003], [-0.14, -0.095, z - 0.012])
    }
    seam(g, [-0.142, -0.088, -0.048], [-0.109, -0.061, -0.028])
  } else {
    g.sweep(
      [
        [0.111, -0.146, -0.082, 0.041, 0.045],
        [0.093, -0.138, -0.059, 0.044, 0.051],
        [0.074, -0.122, -0.035, 0.051, 0.056],
        [0.062, -0.105, -0.006, 0.045, 0.055],
        [0.049, -0.096, 0.009, 0.038, 0.052],
      ],
      leather,
      20,
      [0, 1, 0],
      0.83,
    )
    g.sweep(
      [
        [0.111, -0.127, -0.078, 0.032, 0.029],
        [0.102, -0.107, -0.054, 0.037, 0.031],
        [0.084, -0.093, -0.026, 0.038, 0.026],
        [0.073, -0.089, -0.007, 0.03, 0.021],
      ],
      armor,
      16,
      [0, 1, 0],
    )
    // The thumb crosses the rear of the palm; the index has its own travel.
    g.sweep(
      [
        [0.078, -0.127, -0.055, 0.025, 0.023],
        [0.058, -0.12, -0.067, 0.026, 0.023],
        [0.032, -0.102, -0.067, 0.022, 0.021],
        [0.005, -0.083, -0.059, 0.018, 0.017],
        [-0.014, -0.072, -0.046, 0.014, 0.013],
      ],
      leather,
      14,
    )
    for (let i = 0; i < 4; i++) {
      const y = -0.153 + i * 0.027,
        scale = [0.8, 0.91, 1, 0.92][i]
      const target = i === 3 ? digits : g
      const end = i === 3 ? 0.071 : 0.038
      target.sweep(
        [
          [0.067, y, -0.008, 0.019 * scale, 0.019 * scale],
          [0.056, y + 0.002, 0.014, 0.02 * scale, 0.019 * scale],
          [0.034, y + 0.004, end - 0.009, 0.018 * scale, 0.017 * scale],
          [0.011, y + 0.005, end, 0.016 * scale, 0.016 * scale],
          [-0.011, y + 0.004, end - 0.003, 0.014 * scale, 0.014 * scale],
          [-0.023, y + 0.002, end - 0.012, 0.009, 0.01],
        ],
        palm,
        12,
        [0, 1, 0],
      )
      g.ell([0.065, y + 0.003, 0.005], 0.014, 0.013, 0.017, armor, 12)
    }
  }
  for (const [shape, node, name] of [
    [g, root, 'palm and sleeve'],
    [digits, fingers, 'flexed fingers'],
  ] as const) {
    const m = shape.mesh((left ? 'left ' : 'right ') + name, a.scene, node)
    m.renderingGroupId = 2
  }
  if (left) {
    const strap = new Shape()
    strap.sweep(
      [
        [...along(0.755), 0.081, 0.077],
        [...along(0.767), 0.085, 0.078],
        [...along(0.88), 0.082, 0.078],
        [...along(0.895), 0.076, 0.07],
      ],
      ['#4e5348', s.web],
      28,
      [0, 1, 0],
      0.84,
    )
    for (const f of [0.762, 0.873])
      strap.sweep(
        [
          [...along(f), 0.086, 0.08],
          [...along(f + 0.009), 0.086, 0.08],
        ],
        ['#807f6b', s.seam],
        28,
        [0, 1, 0],
        0.84,
      )
    strap.mesh('timer strap', a.scene, root).renderingGroupId = 2
  }
  return { root, fingers, sign, timer: left ? wristTimer(a, root, along) : undefined }
}
