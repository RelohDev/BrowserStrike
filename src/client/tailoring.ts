import type { Shape, Paint, P } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'

const rubber: Paint = ['#21272a', s.polymer],
  tape: Paint = ['#585c51', s.web],
  buckle: Paint = ['#94978c', s.alloy],
  chain: Paint = ['#9c9785', s.seam],
  carbon: Paint = ['#3c4548', s.polymer]

// Small details follow their parent joint and are merged into the close mesh.
export function faceTrim(g: Shape, accent: Paint) {
  for (const sign of [-1, 1]) {
    // Padded rim across brow, taper at the temples and elastic keeper.
    g.sweep(
      [
        [sign * 0.004, 0.2, 0.142, 0.006, 0.006],
        [sign * 0.042, 0.209, 0.14, 0.008, 0.009],
        [sign * 0.079, 0.209, 0.121, 0.008, 0.009],
        [sign * 0.109, 0.204, 0.089, 0.007, 0.007],
        [sign * 0.12, 0.199, 0.056, 0.006, 0.007],
      ],
      rubber,
      9,
      [0, 1, 0],
    )
    g.sweep(
      [
        [sign * 0.018, 0.151, 0.15, 0.006, 0.007],
        [sign * 0.035, 0.137, 0.145, 0.006, 0.007],
        [sign * 0.071, 0.139, 0.128, 0.006, 0.007],
        [sign * 0.095, 0.144, 0.1, 0.006, 0.007],
        [sign * 0.113, 0.152, 0.074, 0.005, 0.007],
      ],
      rubber,
      10,
      [0, 1, 0],
    )
    g.block([sign * 0.119, 0.178, 0.055], 0.014, 0.045, 0.027, carbon, 0.003)
    g.block([sign * 0.127, 0.175, 0.057], 0.003, 0.006, 0.022, accent)
    g.block([sign * 0.123, 0.18, 0.018], 0.012, 0.053, 0.016, buckle, 0.002)
    g.block([sign * 0.13, 0.18, 0.018], 0.008, 0.04, 0.012, tape, 0.002)
    // Soft pleats run back from the bridge of the nose.
    for (let i = 0; i < 4; i++) {
      const y = 0.105 - i * 0.016
      g.sweep(
        [
          [sign * 0.006, y, 0.148 - i * 0.006, 0.003, 0.003],
          [sign * 0.044, y - 0.007, 0.138 - i * 0.005, 0.006, 0.005],
          [sign * 0.076, y - 0.01, 0.116 - i * 0.007, 0.006, 0.007],
          [sign * 0.101, y + 0.009, 0.072 - i * 0.006, 0.004, 0.006],
        ],
        i % 2 === 0 ? ['#434d4b', s.knit] : ['#313a38', s.twill],
        9,
        [0, 1, 0],
      )
    }
    for (let j = 0; j < 7; j++) {
      const x = sign * (0.059 + 0.004 * j),
        y = 0.062 + 0.009 * j,
        z = 0.12 - 0.002 * j
      g.line([x, y, z], [x + sign * 0.002, y + 0.005, z - 0.001], 0.0009, chain, 0.001, 5)
    }
    // Ear-cup relief and felt-covered rim.
    g.ell([sign * 0.141, 0.134, -0.01], 0.009, 0.031, 0.028, rubber, 12)
    g.ell([sign * 0.147, 0.134, -0.01], 0.006, 0.027, 0.024, carbon, 12)
    for (let i = 0; i < 3; i++) g.block([sign * 0.153, 0.121 + i * 0.01, -0.008], 0.003, 0.003, 0.025, rubber)
  }
  g.line([0, 0.145, 0.157], [0, 0.192, 0.155], 0.01, rubber, 0.009, 10)
}

export function helmetTrim(g: Shape, accent: Paint) {
  // Raised, segmented textile shell with a central stitched channel.
  for (const sign of [-1, 1]) {
    g.sweep(
      [
        [sign * 0.022, 0.003, 0.116, 0.013, 0.006],
        [sign * 0.028, 0.04, 0.109, 0.014, 0.005],
        [sign * 0.035, 0.084, 0.075, 0.017, 0.006],
        [sign * 0.033, 0.107, 0.009, 0.016, 0.006],
        [sign * 0.031, 0.102, -0.063, 0.016, 0.005],
        [sign * 0.032, 0.071, -0.115, 0.014, 0.005],
        [sign * 0.036, 0.023, -0.14, 0.013, 0.004],
      ],
      tape,
      10,
    )
    g.sweep(
      [
        [sign * 0.045, 0.015, 0.103, 0.017, 0.007],
        [sign * 0.079, 0.019, 0.091, 0.019, 0.008],
        [sign * 0.107, 0.024, 0.061, 0.018, 0.009],
        [sign * 0.126, 0.024, 0.019, 0.019, 0.009],
        [sign * 0.13, 0.024, -0.027, 0.017, 0.009],
        [sign * 0.12, 0.019, -0.076, 0.015, 0.006],
      ],
      carbon,
      10,
      [0, 1, 0],
      0.58,
    )
    for (let i = 0; i < 4; i++)
      g.block([sign * 0.136, 0.025, 0.012 - i * 0.016], 0.009, 0.021, 0.009, rubber, 0.002)
    for (const z of [-0.059, 0.041])
      g.line([sign * 0.125, 0.023, z], [sign * 0.134, 0.023, z], 0.006, buckle, 0.006, 8)
    for (const gap of [0, 0.013])
      g.line(
        [sign * 0.105, 0.045 + gap, 0.061 - gap],
        [sign * 0.081, 0.046 + gap, 0.088 - gap],
        0.0034,
        accent,
        0.0026,
        7,
      )
  }
  g.block([0, 0.021, 0.122], 0.054, 0.039, 0.011, rubber, 0.003)
  g.block([0, 0.022, 0.13], 0.036, 0.029, 0.007, tape, 0.002)
  for (const sign of [-1, 1])
    g.line([sign * 0.021, 0.016, 0.124], [sign * 0.021, 0.016, 0.132], 0.0033, buckle, 0.0033, 8)
}

export function stitchSleeve(g: Shape, sign: number, e: P, cloth: Paint) {
  // Curved patch border, pen pocket and compression seam down the arm.
  for (const z of [-0.005, 0.057])
    g.line([sign * 0.128, -0.035, z], [sign * 0.128, -0.082, z], 0.0018, chain, 0.0013, 6)
  g.sweep(
    [
      [sign * 0.052, -0.019, -0.063, 0.018, 0.021],
      [sign * 0.077, -0.065, -0.053, 0.024, 0.02],
      [sign * 0.071, -0.12, -0.033, 0.02, 0.016],
      [sign * 0.065, -0.15, -0.021, 0.014, 0.011],
    ],
    cloth,
    10,
  )
  g.line([sign * 0.074, -0.012, -0.064], [sign * 0.086, -0.121, -0.041], 0.005, rubber)
  g.line([sign * 0.074, -0.012, -0.064], [sign * 0.075, -0.022, -0.062], 0.006, buckle)
  g.sweep(
    [
      [sign * 0.118, -0.086, 0.026, 0.003, 0.003],
      [sign * 0.104, -0.118, 0.042, 0.004, 0.004],
      [e[0] + sign * 0.067, e[1] + 0.044, e[2] * 0.79, 0.004, 0.004],
      [e[0] + sign * 0.057, e[1] + 0.012, e[2], 0.003, 0.004],
    ],
    tape,
    7,
  )
}

// Leg details use the same material atlas as the upper body and add no
// additional material passes. In particular, keep the folds above the knee
// on the thigh and the boot tongue on the foot during a slide.
export function legPocket(g: Shape, sign: number, accent: Paint) {
  const outer: Paint = ['#515859', s.twill]
  g.sweep(
    [
      [sign * 0.058, -0.096, 0.078, 0.048, 0.022],
      [sign * 0.062, -0.123, 0.084, 0.055, 0.029],
      [sign * 0.056, -0.192, 0.077, 0.052, 0.025],
      [sign * 0.047, -0.232, 0.066, 0.044, 0.019],
    ],
    outer,
    12,
    [1, 0, 0],
    0.57,
  )
  g.sweep(
    [
      [sign * 0.059, -0.099, 0.091, 0.049, 0.021],
      [sign * 0.062, -0.123, 0.098, 0.056, 0.021],
      [sign * 0.06, -0.146, 0.099, 0.049, 0.017],
      [sign * 0.051, -0.157, 0.099, 0.024, 0.014],
    ],
    tape,
    12,
    [1, 0, 0],
    0.55,
  )
  g.block([sign * 0.049, -0.147, 0.117], 0.021, 0.031, 0.008, rubber)
  g.block([sign * 0.049, -0.152, 0.122], 0.019, 0.006, 0.003, accent, 0.001)
  g.sweep(
    [
      [0, -0.241, 0.003, 0.087, 0.099],
      [0, -0.256, 0.003, 0.089, 0.104],
      [0, -0.266, 0.004, 0.089, 0.103],
    ],
    tape,
    20,
  )
  g.block([sign * 0.064, -0.254, 0.067], 0.032, 0.036, 0.024, rubber)
  g.block([sign * 0.063, -0.254, 0.081], 0.019, 0.028, 0.006, buckle)
  for (const direction of [-1, 1]) {
    const x = sign * 0.058 + direction * 0.027
    g.line([x, -0.109, 0.115], [x, -0.136, 0.116], 0.0015, chain)
  }
}

export function padTrim(g: Shape) {
  g.ell([0, 0, 0.008], 0.085, 0.09, 0.093, rubber, 18)
  g.sweep(
    [
      [0, 0.066, 0.026, 0.044, 0.042],
      [0, 0.035, 0.057, 0.067, 0.052],
      [0, -0.022, 0.059, 0.071, 0.055],
      [0, -0.075, 0.046, 0.051, 0.044],
      [0, -0.094, 0.04, 0.032, 0.034],
    ],
    carbon,
    16,
    [1, 0, 0],
    0.74,
  )
  for (let i = 0; i < 3; i++)
    g.block([0, 0.012 - i * 0.021, 0.111 - i * 0.002], 0.091 - 0.014 * i, 0.011, 0.011, rubber, 0.003)
}
export function shinStraps(g: Shape) {
  g.sweep(
    [
      [0, -0.1, -0.014, 0.079, 0.086],
      [0, -0.134, -0.019, 0.079, 0.087],
    ],
    tape,
    18,
  )
  g.sweep(
    [
      [0, -0.263, -0.015, 0.062, 0.074],
      [0, -0.286, -0.006, 0.067, 0.074],
    ],
    tape,
    16,
  )
}

export function walkingBoot(g: Shape) {
  const welt: Paint = ['#988a73', s.leather]
  const dark: Paint = ['#3c3830', s.leather]
  // Wrap the sole up at the front. Underneath, stagger the rubber cleats.
  g.sweep(
    [
      [0, -0.067, 0.096, 0.072, 0.014],
      [0, -0.061, 0.137, 0.068, 0.029],
      [0, -0.064, 0.156, 0.059, 0.032],
      [0, -0.071, 0.166, 0.042, 0.024],
    ],
    rubber,
    16,
    [1, 0, 0],
    0.59,
  )
  g.sweep(
    [
      [0, -0.079, -0.071, 0.057, 0.006],
      [0, -0.075, 0.014, 0.076, 0.009],
      [0, -0.082, 0.13, 0.077, 0.008],
      [0, -0.081, 0.169, 0.042, 0.006],
    ],
    welt,
    16,
    [1, 0, 0],
    0.5,
  )
  for (let n = 0; n < 6; n++)
    g.block([0, -0.11, -0.06 + n * 0.04], n === 0 ? 0.1 : 0.123, 0.014, 0.023, rubber, 0.004)
  // Boot tongue, stitched side channels and alternating lace crossovers.
  g.sweep(
    [
      [0, 0.071, 0.015, 0.039, 0.03],
      [0, 0.046, 0.042, 0.05, 0.026],
      [0, 0.012, 0.073, 0.048, 0.026],
      [0, -0.018, 0.112, 0.044, 0.018],
    ],
    dark,
    14,
    [1, 0, 0],
    0.68,
  )
  for (const sign of [-1, 1]) {
    g.sweep(
      [
        [sign * 0.05, 0.062, 0.015, 0.02, 0.036],
        [sign * 0.048, 0.045, 0.04, 0.021, 0.033],
        [sign * 0.048, 0.01, 0.073, 0.019, 0.026],
        [sign * 0.046, -0.022, 0.109, 0.017, 0.02],
      ],
      tape,
      10,
    )
    g.line([sign * 0.052, 0.057, 0.066], [sign * 0.051, -0.017, 0.126], 0.002, chain)
    for (let i = 0; i < 4; i++) {
      const y = 0.063 - i * 0.018,
        z = 0.056 + i * 0.016
      g.ell([sign * 0.04, y, z], 0.009, 0.007, 0.008, buckle, 7)
      g.line([sign * 0.04, y + 0.002, z + 0.001], [-sign * 0.04, y - 0.015, z + 0.02], 0.0049, chain)
    }
  }
  g.line([-0.045, 0.011, 0.12], [0.045, 0.011, 0.12], 0.0045, chain)
}

// The cloth bib has its own stitching and reflective strips. All vertices
// follow the chest, with no transparent decal or extra draw on the runner.
export function raceBib(g: Shape) {
  const orange: Paint = ['#ff7925', s.tape],
    ivory: Paint = ['#e9dfc5', s.web],
    base: Paint = ['#2d343b', s.twill]
  g.sweep(
    [
      [0, 0.084, -0.006, 0.173, 0.136],
      [0, 0.121, -0.007, 0.181, 0.14],
      [0, 0.201, -0.012, 0.202, 0.149],
      [0, 0.295, -0.01, 0.213, 0.154],
      [0, 0.362, -0.008, 0.216, 0.15],
      [0, 0.414, -0.011, 0.185, 0.126],
    ],
    base,
    20,
    [1, 0, 0],
    0.83,
  )
  for (const a of [-1, 1]) {
    g.sweep(
      [
        [a * 0.123, 0.117, -0.114, 0.029, 0.012],
        [a * 0.139, 0.238, -0.137, 0.029, 0.013],
        [a * 0.136, 0.35, -0.127, 0.028, 0.012],
        [a * 0.116, 0.423, -0.077, 0.026, 0.015],
        [a * 0.109, 0.467, -0.019, 0.025, 0.02],
        [a * 0.115, 0.444, 0.069, 0.026, 0.019],
        [a * 0.135, 0.343, 0.128, 0.03, 0.016],
        [a * 0.141, 0.219, 0.138, 0.027, 0.014],
        [a * 0.124, 0.107, 0.101, 0.027, 0.012],
      ],
      orange,
      12,
      [1, 0, 0],
      0.65,
    )
    if (!g.lod) {
      g.line([a * 0.126, 0.337, -0.144], [a * 0.12, 0.391, -0.107], 0.017, ivory, 0.017)
      g.line([a * 0.135, 0.259, -0.149], [a * 0.139, 0.186, -0.144], 0.013, ivory)
    }
  }
  g.sweep(
    [
      [0, 0.097, -0.008, 0.182, 0.148],
      [0, 0.126, -0.008, 0.19, 0.15],
    ],
    orange,
    20,
    [1, 0, 0],
    0.75,
  )
  g.block([0, 0.253, -0.162], 0.204, 0.158, 0.014, base, 0.004)
  g.block([0, 0.253, -0.17], 0.192, 0.15, 0.006, ivory, 0.002)
  if (g.lod) return
  g.block([0, 0.31, -0.174], 0.18, 0.024, 0.002, orange, 0.001)
  for (const x of [-0.087, 0.087])
    for (const y of [0.191, 0.315]) g.ell([x, y, -0.177], 0.004, 0.004, 0.002, buckle, 8)
  for (const x of [-0.036, 0.036]) {
    for (const y of [0.202, 0.28]) g.block([x, y, -0.175], 0.047, 0.012, 0.003, rubber, 0.001)
    if (x > 0) g.block([x, 0.241, -0.175], 0.047, 0.012, 0.003, rubber, 0.001)
    for (const dir of [-1, 1]) {
      const y = x < 0 ? 0.241 : 0.241 + dir * 0.018
      g.block([x + dir * 0.022, y, -0.175], 0.012, x < 0 ? 0.076 : 0.04, 0.003, rubber, 0.001)
    }
  }
}
