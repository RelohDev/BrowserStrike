import { Shape, type Paint, type P } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'

const rubber: Paint = ['#353a39', s.polymer],
  recess: Paint = ['#202827', s.polymer]
const black: Paint = ['#586164', s.enamel],
  steel: Paint = ['#929997', s.alloy],
  hardware: Paint = ['#5f625e', s.alloy]
const ivory: Paint = ['#e1d3ab', s.tape],
  label: Paint = ['#e0dbca', s.serial]
const shells = [
  '#738080',
  '#827f6d',
  '#858775',
  '#607975',
  '#705f54',
  '#a38b67',
  '#93816b',
  '#687a74',
  '#9a9d8e',
  '#79605c',
  '#68777f',
  '#687367',
  '#7d7770',
]
const marks = [
  '#b99561',
  '#cda255',
  '#aac7c9',
  '#94b6ae',
  '#c88d5b',
  '#f2a74e',
  '#c79a5a',
  '#a5bdb0',
  '#d3cdaa',
  '#c39982',
  '#a8becc',
  '#b0bc8f',
  '#cfad6b',
]
export const sidearm = (w: number) => w === 0 || w === 9
export const utility = (w: number) => w >= 5 && w <= 8
export const reach = (w: number) =>
  sidearm(w)
    ? -0.045
    : utility(w)
      ? -0.14
      : ([0, 0.205, 0.28, 0.126, 0.249, 0, 0, 0, 0, 0, 0.19, 0.221, 0.245][w] ?? 0.205)
export const tip = (w: number) =>
  [0.235, 0.565, 0.72, 0.359, 0.615, 0.387, 0.09, 0.08, 0.08, 0.27, 0.515, 0.66, 0.58][w] ?? 0.4

function rail(g: Shape, z: number, len: number, y: number) {
  g.block([0, y, z], 0.069, 0.013, len, black)
  if (g.lod) return
  const n = Math.max(2, Math.floor(len / 0.027))
  for (let i = 0; i < n; i++)
    g.block([0, y + 0.01, z + len * ((i + 0.5) / n - 0.5)], 0.071, 0.009, 0.012, hardware, 0.002)
}

function grip(g: Shape, p: Paint, z: number, scale = 1) {
  const section: [number, number][] = [
    [-0.041, z - 0.051],
    [-0.042, z + 0.034],
    [-0.195 * scale, z - 0.009],
    [-0.203 * scale, z - 0.069],
    [-0.174 * scale, z - 0.077],
  ]
  g.plate(0, 0.034, section, p, 0.009)
  if (!g.lod)
    for (const side of [-1, 1])
      for (let i = 0; i < 5; i++) {
        const y = -0.086 - i * 0.018
        g.line(
          [side * 0.035, y, z - 0.045 - i * 0.002],
          [side * 0.035, y + 0.006, z + 0.008 - i * 0.004],
          0.003,
          recess,
          0.003,
          6,
        )
      }
}
function sight(g: Shape, z: number, height: number, p: Paint) {
  g.block([0, 0.081, z], 0.079, 0.024, 0.044, black)
  for (const sign of [-1, 1])
    g.plate(
      sign * 0.033,
      0.008,
      [
        [0.088, z - 0.022],
        [height - 0.007, z - 0.016],
        [height, z + 0.024],
        [0.088, z + 0.021],
      ],
      p,
    )
  g.block([0, height, z + 0.004], 0.065, 0.013, 0.043, p)
}

// The player-facing surfaces carry the edition marking, fasteners, edging and
// recessed panels. All profiles are original shapes in the printworks set.
export function buildItem(g: Shape, w: number) {
  const coat: Paint = [shells[w] ?? shells[1], s.enamel],
    trim: Paint = [marks[w] ?? marks[1], s.enamel]
  if (w === 5) {
    g.sweep(
      [
        [0, -0.068, -0.112, 0.03, 0.038],
        [0, -0.065, -0.079, 0.039, 0.043],
        [0, -0.024, 0.083, 0.035, 0.037],
        [0, -0.014, 0.109, 0.046, 0.039],
      ],
      rubber,
      14,
    )
    g.plate(
      0,
      0.02,
      [
        [-0.043, 0.08],
        [0.032, 0.071],
        [0.074, 0.12],
        [0.077, 0.301],
        [0.054, 0.387],
        [0.031, 0.361],
        [-0.018, 0.154],
      ],
      steel,
      0.008,
    )
    g.plate(
      -0.021,
      0.0015,
      [
        [0.008, 0.109],
        [0.042, 0.118],
        [0.057, 0.288],
        [0.04, 0.331],
        [0.019, 0.194],
      ],
      coat,
    )
    g.block([0, 0.007, 0.08], 0.143, 0.038, 0.045, trim)
    return
  }
  if (w >= 6 && w <= 8) {
    const y = -0.085
    if (w === 6)
      g.sweep(
        [
          [0, y - 0.085, 0, 0.038, 0.038],
          [0, y - 0.071, 0, 0.074, 0.07],
          [0, y - 0.018, 0, 0.089, 0.082],
          [0, y + 0.05, 0, 0.077, 0.072],
          [0, y + 0.072, 0, 0.045, 0.045],
        ],
        coat,
        12,
        [1, 0, 0],
        0.85,
      )
    if (w === 7)
      g.sweep(
        [
          [0, y - 0.094, 0, 0.055, 0.054],
          [0, y - 0.084, 0, 0.069, 0.069],
          [0, y + 0.067, 0, 0.07, 0.07],
          [0, y + 0.078, 0, 0.059, 0.059],
        ],
        coat,
        16,
      )
    if (w === 8)
      g.sweep(
        [
          [0, y - 0.079, 0, 0.045, 0.044],
          [0, y - 0.068, 0, 0.059, 0.058],
          [0, y + 0.068, 0, 0.059, 0.058],
          [0, y + 0.079, 0, 0.047, 0.047],
        ],
        coat,
        10,
        [1, 0, 0],
        0.8,
      )
    for (const level of [-0.045, 0.033])
      g.sweep(
        [
          [0, y + level, 0, w === 6 ? 0.084 : 0.07, w === 6 ? 0.08 : 0.07],
          [0, y + level + 0.012, 0, w === 6 ? 0.085 : 0.071, w === 6 ? 0.081 : 0.071],
        ],
        w === 7 ? ivory : rubber,
        14,
      )
    g.sweep(
      [
        [0, y + 0.074, 0, 0.038, 0.038],
        [0, y + 0.096, 0, 0.04, 0.04],
        [0, y + 0.108, 0, 0.028, 0.028],
      ],
      trim,
      10,
    )
    g.plate(
      -0.016,
      0.016,
      [
        [y + 0.11, -0.023],
        [y + 0.116, 0.046],
        [y + 0.085, 0.065],
        [y - 0.014, 0.078],
        [y - 0.019, 0.065],
        [y + 0.077, 0.05],
      ],
      hardware,
    )
    return
  }
  const compact = sidearm(w)
  const end = tip(w)
  grip(g, rubber, -0.006, compact ? 1 : 0.95)
  // Open negative space in the lower frame preserves an easily read outline.
  g.plate(
    0,
    0.02,
    [
      [-0.044, 0.084],
      [-0.039, 0.111],
      [-0.082, 0.102],
      [-0.107, 0.077],
      [-0.105, 0.056],
      [-0.082, 0.078],
    ],
    black,
  )
  g.line([0, -0.104, 0.068], [0, -0.105, -0.006], 0.008, black, 0.009)
  if (compact) {
    const h = w === 9 ? 0.082 : 0.057,
      bottom = -0.033
    g.plate(
      0,
      w === 9 ? 0.044 : 0.038,
      [
        [bottom, -0.069],
        [0.034, -0.082],
        [h, -0.058],
        [h, end - 0.032],
        [h - 0.016, end],
        [bottom + 0.01, end],
        [bottom, 0.077],
      ],
      coat,
      0.008,
    )
    g.plate(
      0,
      0.035,
      [
        [-0.056, -0.076],
        [bottom, -0.07],
        [bottom, end - 0.018],
        [-0.06, end - 0.035],
        [-0.075, 0.115],
        [-0.061, 0.012],
      ],
      black,
    )
    g.line([0, 0.018, end - 0.021], [0, 0.018, end + 0.005], 0.022, recess, 0.022, 14)
    for (const sig of [-1, 1])
      for (let j = 0; j < 5; j++)
        g.line(
          [sig * (w === 9 ? 0.045 : 0.039), 0.008, -0.054 + j * 0.009],
          [sig * (w === 9 ? 0.045 : 0.039), h - 0.015, -0.046 + j * 0.009],
          0.0027,
          rubber,
          0.002,
          6,
        )
    for (const sig of [-1, 1]) g.block([sig * 0.026, h + 0.009, -0.045], 0.012, 0.019, 0.022, black)
    g.block([0, h + 0.009, end - 0.033], 0.009, 0.02, 0.018, trim)
    return
  }
  const stub = w === 3,
    bull = w === 10,
    heavy = w === 12,
    optic = w === 2
  const bodyBack = bull ? -0.23 : stub ? -0.134 : -0.154
  const front = stub ? 0.112 : bull ? 0.164 : heavy ? 0.21 : 0.188
  const h = heavy ? 0.08 : 0.062,
    width = heavy ? 0.062 : 0.052
  // Main cast housing and tapered cheek rest.
  g.plate(
    0,
    width,
    [
      [-0.035, bodyBack],
      [0.025, bodyBack - 0.008],
      [h, bodyBack + 0.024],
      [h, front - 0.029],
      [0.041, front + 0.006],
      [-0.031, front + 0.014],
      [-0.063, front - 0.037],
      [-0.066, 0.019],
    ],
    coat,
    0.009,
  )
  g.plate(
    0,
    width * 0.88,
    [
      [-0.076, bodyBack + 0.025],
      [-0.031, bodyBack + 0.008],
      [-0.033, front - 0.004],
      [-0.079, front - 0.009],
      [-0.092, 0.078],
      [-0.069, -0.021],
    ],
    black,
    0.006,
  )
  const back = stub ? -0.265 : bull ? -0.31 : optic ? -0.389 : -0.335
  if (!bull) {
    g.plate(
      0,
      0.038,
      [
        [-0.022, bodyBack + 0.017],
        [0.036, bodyBack + 0.01],
        [0.018, back + 0.026],
        [-0.014, back + 0.016],
        [-0.047, bodyBack - 0.034],
      ],
      hardware,
    )
    g.plate(
      0,
      0.033,
      [
        [-0.075, bodyBack + 0.015],
        [-0.047, bodyBack + 0.003],
        [-0.078, back + 0.033],
        [-0.113, back + 0.026],
      ],
      black,
    )
  }
  g.plate(
    0,
    0.057,
    [
      [-0.117, back],
      [0.023, back],
      [0.033, back + 0.114],
      [0.002, bodyBack + 0.007],
      [-0.031, bodyBack - 0.01],
      [-0.035, back + 0.069],
      [-0.104, back + 0.046],
    ],
    bull ? coat : rubber,
    0.01,
  )
  g.plate(
    0,
    0.058,
    [
      [-0.118, back - 0.012],
      [0.019, back - 0.012],
      [0.027, back + 0.009],
      [-0.12, back + 0.011],
    ],
    recess,
  )
  const foreEnd = end - (optic ? 0.205 : stub ? 0.049 : 0.096)
  const forePaint =
    w === 4
      ? (['#96795c', s.enamel] as Paint)
      : w === 1
        ? (['#6b7265', s.enamel] as Paint)
        : bull
          ? black
          : coat
  g.sweep(
    [
      [0, 0.001, front - 0.014, width * 0.9, 0.048],
      [0, 0.005, front + 0.012, width * 0.92, 0.05],
      [0, 0.007, foreEnd - 0.017, width * 0.78, 0.045],
      [0, 0.006, foreEnd, width * 0.68, 0.035],
    ],
    forePaint,
    10,
    [1, 0, 0],
    0.62,
  )
  g.sweep(
    [
      [0, 0.015, foreEnd - 0.01, 0.023, 0.023],
      [0, 0.015, end - 0.061, 0.022, 0.022],
      [0, 0.015, end - 0.058, 0.029, 0.029],
      [0, 0.015, end - 0.006, 0.03, 0.03],
      [0, 0.015, end, 0.026, 0.026],
    ],
    steel,
    14,
  )
  g.line([0, 0.015, end - 0.002], [0, 0.015, end + 0.001], 0.018, recess, 0.018, 12)
  g.sweep(
    [
      [0, 0.004, front + 0.015, width * 0.94, 0.051],
      [0, 0.004, front + 0.024, width * 0.94, 0.051],
    ],
    trim,
    10,
    [1, 0, 0],
    0.62,
  )
  if (w === 4) g.line([0, -0.032, front + 0.018], [0, -0.032, end - 0.049], 0.024, black, 0.025, 12)
  rail(g, front * 0.25, 0.23, h + 0.005)
  if (optic) {
    for (const z of [-0.074, 0.056]) g.block([0, 0.09, z], 0.04, 0.07, 0.026, black)
    g.sweep(
      [
        [0, 0.143, -0.17, 0.055, 0.055],
        [0, 0.143, -0.144, 0.054, 0.054],
        [0, 0.143, -0.108, 0.039, 0.039],
        [0, 0.143, 0.062, 0.032, 0.032],
        [0, 0.143, 0.112, 0.054, 0.054],
        [0, 0.143, 0.174, 0.059, 0.059],
      ],
      rubber,
      20,
    )
    g.line([0, 0.143, -0.173], [0, 0.143, -0.171], 0.045, ['#739b9d', s.lens], 0.045, 20)
    g.line([0, 0.17, -0.007], [0, 0.197, -0.007], 0.024, hardware, 0.024, 12)
  } else if (w === 10 || w === 12) {
    sight(g, -0.015, 0.15, black)
    g.block([0, 0.093, 0.017], 0.084, 0.013, 0.073, trim)
  } else {
    for (const sign of [-1, 1])
      g.plate(
        sign * 0.025,
        0.006,
        [
          [0.07, -0.12],
          [0.113, -0.117],
          [0.119, -0.092],
          [0.072, -0.084],
        ],
        black,
      )
    g.block([0, 0.086, foreEnd - 0.031], 0.012, 0.092, 0.017, black)
    g.block([0, 0.132, foreEnd - 0.032], 0.01, 0.01, 0.012, trim)
  }
  if (g.lod) return
  // Exposed wear on the narrow rim and a recessed channel below the top cover.
  for (const sign of [-1, 1]) {
    const x = sign * (width + 0.002)
    g.line([x, 0.043, bodyBack + 0.03], [x, 0.043, front - 0.047], 0.0024, hardware, 0.0016, 7)
    g.plate(
      x,
      0.0015,
      [
        [0.017, 0.026],
        [0.036, 0.022],
        [0.036, 0.132],
        [0.028, 0.138],
        [0.015, 0.124],
      ],
      recess,
    )
    g.line([x + sign * 0.003, 0.027, 0.039], [x + sign * 0.003, 0.027, 0.121], 0.0037, steel, 0.0031, 8)
    g.plate(
      x + sign * 0.006,
      0.006,
      [
        [0.015, 0.054],
        [0.031, 0.057],
        [0.033, 0.073],
        [0.022, 0.082],
        [0.013, 0.079],
      ],
      hardware,
    )
    g.line([sign * 0.024, 0.107, -0.114], [sign * 0.024, 0.115, -0.112], 0.0038, ivory, 0.0038, 7)
  }
  g.sweep(
    [
      [0, 0.026, back + 0.034, 0.047, 0.012],
      [0, 0.032, back + 0.058, 0.051, 0.014],
      [0, 0.04, bodyBack - 0.008, 0.046, 0.014],
      [0, 0.048, bodyBack + 0.012, 0.039, 0.01],
    ],
    black,
    12,
    [1, 0, 0],
    0.72,
  )
  for (const side of [-1, 1]) {
    const x = side * (width + 0.001)
    g.plate(
      x,
      0.0018,
      [
        [-0.019, bodyBack + 0.027],
        [0.026, bodyBack + 0.025],
        [0.039, -0.005],
        [0.032, 0.062],
        [-0.007, 0.036],
      ],
      black,
    )
    for (let i = 0; i < 3; i++) {
      const z = bodyBack + 0.044 + i * 0.018
      g.plate(
        side * (width + 0.004),
        0.0014,
        [
          [0.001, z],
          [0.017, z + 0.004],
          [0.021, z + 0.009],
          [0.003, z + 0.005],
        ],
        trim,
      )
    }
    const count = Math.floor((foreEnd - front) / 0.036)
    for (let j = 0; j < count; j++) {
      const z = front + 0.037 + j * 0.035
      g.plate(
        side * width * (0.87 - j * 0.016),
        0.002,
        [
          [-0.014, z],
          [0.013, z + 0.005],
          [0.017, z + 0.024],
          [-0.008, z + 0.019],
        ],
        recess,
      )
    }
    for (const z of [bodyBack + 0.024, 0.035, front - 0.028]) {
      const y = z === 0.035 ? -0.015 : 0.018
      g.line([x, y, z], [x + side * 0.004, y, z], 0.0057, hardware, 0.0057, 8)
    }
    g.block([side * (width + 0.002), 0.008, 0.111], 0.004, 0.034, 0.057, label, 0.001)
  }
  g.block([0, -0.012, bodyBack - 0.009], 0.045, 0.024, 0.003, label, 0.001)
}

export function buildCell(g: Shape, w: number) {
  if (sidearm(w) || utility(w)) return
  const z = w === 10 ? -0.135 : 0.109
  if (w === 12) {
    g.line([-0.068, -0.128, z], [0.068, -0.128, z], 0.079, black, 0.079, 18)
    for (const x of [-0.071, 0.071])
      g.line([x, -0.128, z], [x + Math.sign(x) * 0.003, -0.128, z], 0.059, hardware, 0.059, 16)
    return
  }
  const dz = w === 3 ? 0.013 : 0.034,
    length = w === 2 ? 0.071 : w === 4 ? 0.082 : 0.146
  g.plate(
    0,
    0.035,
    [
      [-0.044, z - 0.038],
      [-0.048, z + 0.031],
      [-0.055 - length * 0.6, z + 0.038 + dz],
      [-0.057 - length, z + 0.04 + dz],
      [-0.069 - length, z - 0.025 + dz],
      [-0.108, z - 0.026],
    ],
    rubber,
    0.006,
  )
  if (!g.lod)
    for (const sign of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const start: P = [sign * 0.036, -0.076, z - 0.02 + i * 0.016],
          end: P = [sign * 0.036, -0.047 - length, z - 0.014 + i * 0.016 + dz]
        g.line(start, end, 0.0029, hardware, 0.003, 6)
      }
}
