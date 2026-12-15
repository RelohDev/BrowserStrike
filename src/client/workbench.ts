import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Shape, type Paint, type P, type Ring } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'
import { randomGenerator, HZ } from '../shared/rules.ts'
import type { Block, Vec } from '../shared/level.ts'
import type { Art } from './art.ts'

const cyan = '#25b7c8',
  magenta = '#da3571',
  gold = '#ecb437',
  carbon = '#30383d'
const inks = [cyan, magenta, gold, carbon]

// A second clock, visible across the mezzanine even if the player is
// looking away from the watch. Only public, server-supplied time and round.
export function consoleScreen(a: Art, b: Block) {
  const plane = CreatePlane('press console', { width: b.d - 0.064, height: b.h - 0.083 }, a.scene)
  plane.rotation.y = -Math.PI * 0.5
  plane.position.set(b.x + b.w * 0.5 + 0.003, b.y + 0.011, b.z)
  const texture = new DynamicTexture('offset monitor', { width: 768, height: 352 }, a.scene, true)
  const mat = a.mat('LCD film')
  mat.diffuseTexture = texture
  mat.disableLighting = true
  mat.emissiveColor.set(0.89, 0.94, 0.97)
  mat.specularPower = 70
  plane.material = mat
  plane.isPickable = false
  texture.anisotropicFilteringLevel = 8
  const c = texture.getContext() as CanvasRenderingContext2D
  c.fillStyle = '#12242e'
  c.fillRect(0, 0, 768, 352)
  c.fillStyle = '#203944'
  c.fillRect(0, 0, 768, 57)
  function type(x: number, y: number, text: string, color: string, size: number) {
    c.fillStyle = color
    c.font = '700 ' + size + 'px "Barlow Condensed",sans-serif'
    c.fillText(text, x, y)
  }
  type(21, 40, 'P–04    /    OFFSET', '#e4f2e8', 33)
  type(563, 37, '●    DRUK W TOKU', '#6ddcba', 25)
  type(23, 99, 'KULTURA   /   02', '#b4cacf', 24)
  c.fillStyle = '#ddceb2'
  c.fillRect(23, 114, 130, 213)
  c.fillStyle = cyan
  c.fillRect(34, 144, 108, 71)
  c.fillStyle = gold
  c.beginPath()
  c.arc(107, 177, 28, 0, Math.PI * 2)
  c.fill()
  type(34, 138, 'MIASTO', carbon, 21)
  for (let i = 0; i < 10; i++) {
    c.fillStyle = i % 4 ? carbon : magenta
    c.fillRect(34 + 10 * i, 215, 8, -20 - 16 * Math.sin(i * 0.72))
  }
  for (let i = 0; i < 15; i++) {
    for (let j = 0; j < 2; j++) c.fillRect(34 + j * 55, 224 + i * 5, 42 + 3 * Math.sin(i), 1.6)
  }
  for (let j = 0; j < 4; j++) {
    c.fillStyle = inks[j]
    c.fillRect(34 + j * 27, 306, 25, 11)
  }
  type(196, 99, 'GĘSTOŚĆ OPTYCZNA', '#a5bfc4', 23)
  for (let i = 0; i < 6; i++) {
    c.fillStyle = '#355159'
    c.fillRect(196, 141 + i * 34, 297, 1.4)
  }
  for (let i = 0; i < 4; i++) {
    const ink = i === 3 ? '#acbdc1' : inks[i]
    type(198 + i * 76, 132, 'CMYK'[i], ink, 22)
    for (let bar = 0; bar < 7; bar++) {
      const n = (i * 8 + bar) * 0.45
      const h = 78 + 23 * Math.sin(n) + 32 * Math.cos(n * 0.48)
      c.fillStyle = ink
      c.fillRect(198 + i * 76 + bar * 10, 310 - h, 7, h)
      c.fillStyle = '#ccdede'
      c.fillRect(198 + i * 76 + bar * 10, 303 - h, 7, 3)
    }
  }
  type(546, 99, 'CZAS RUNDY', '#98b4bd', 24)
  const sheen = c.createLinearGradient(0, 0, 650, 272)
  sheen.addColorStop(0, '#e1faff20')
  sheen.addColorStop(0.71, '#e1faff09')
  sheen.addColorStop(0.713, '#e1faff00')
  c.fillStyle = sheen
  c.fillRect(0, 0, 768, 352)
  let stamp = -1
  const update = (ticks: number, round: number, at?: Vec) => {
    if (at && (Math.abs(b.x - at.x) > 16 || Math.abs(b.z - at.z) > 16)) return
    const t = Math.max(0, Math.ceil(ticks / HZ))
    const key = t + round * 10000
    if (stamp === key) return
    stamp = key
    c.fillStyle = '#11212a'
    c.fillRect(532, 113, 216, 214)
    type(
      547,
      192,
      Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'),
      t <= 10 ? '#ff9b59' : '#e5f7ea',
      79,
    )
    c.fillStyle = '#32535a'
    c.fillRect(549, 213, 175, 3)
    type(547, 269, 'RUNDA  ' + String(round).padStart(2, '0'), '#a9c5cd', 32)
    type(547, 305, 'HALA OFFSETOWA', '#72cbb3', 20)
    texture.update()
  }
  update(0, 0)
  return update
}
const ink: Paint = ['#242a2d', s.polymer],
  dark: Paint = ['#151c22', s.enamel],
  aluminium: Paint = ['#9dabad', s.alloy],
  saffron: Paint = ['#df8231', s.enamel],
  porcelain: Paint = ['#e2dbbf', s.enamel],
  claret: Paint = ['#944139', s.enamel]

// Model the worktop in local metres. Its contents stay within the desk
// footprint and share the existing metal, nylon and enamel material.
export function desk(a: Art, b: Block, night: boolean) {
  const g = new Shape()
  g.offset = [b.x, b.y + b.h * 0.5, b.z]
  g.block([-0.32, 0.016, 0], 0.35, 0.032, 0.87, ink)
  g.block([-0.35, 0.08, 0], 0.09, 0.15, 0.23, aluminium)
  g.block([-0.29, 0.645, 0], 0.012, 0.013, 1.36, ink)
  g.block([-0.29, 0.038, 0], 0.015, 0.042, 1.36, ink)
  for (const z of [-0.676, 0.676]) g.block([-0.29, 0.35, z], 0.015, 0.66, 0.03, ink)
  g.block([-0.278, 0.043, 0.622], 0.005, 0.006, 0.022, ['#79c4a4', s.lens], 0.001)
  g.block([0.249, 0.004, 0.09], 0.433, 0.008, 1.36, ['#282e33', s.web], 0.002)
  g.block([0.234, 0.023, -0.067], 0.28, 0.032, 0.8, ink, 0.01)
  g.block([0.232, 0.039, -0.067], 0.267, 0.012, 0.778, dark)
  for (let i = 0; i < 5; i++) {
    const x = 0.135 + i * 0.049
    for (let j = 0; j < 15; j++) {
      if (i === 4 && j >= 4 && j <= 9) continue
      const space = i === 4 && j === 3
      const tint =
        i === 0 && j === 0
          ? saffron
          : i === 3 && j === 14
            ? (['#6ca896', s.polymer] as Paint)
            : (['#485056', s.polymer] as Paint)
      g.block(
        [x, 0.054, -0.419 + 0.05 * j + (space ? 0.15 : 0)],
        0.042,
        0.022,
        space ? 0.346 : 0.044,
        tint,
        0.004,
      )
      if (!space) g.block([x - 0.008, 0.065, -0.425 + 0.05 * j], 0.002, 0.001, 0.012, porcelain, 0.0003)
    }
  }
  g.ell([0.224, 0.035, 0.532], 0.094, 0.04, 0.063, ink)
  g.ell([0.184, 0.062, 0.532], 0.023, 0.022, 0.008, dark)
  g.sweep(
    [
      [0.141, 0.03, 0.532, 0.005, 0.005],
      [0.069, 0.024, 0.529, 0.005, 0.005],
      [-0.086, 0.014, 0.414, 0.005, 0.005],
      [-0.187, 0.041, 0.378, 0.005, 0.005],
      [-0.425, 0.051, 0.23, 0.005, 0.005],
    ],
    dark,
    6,
  )
  // Ceramic cup with dark coffee, rolled lip and bent handle.
  const x = 0.345,
    z = -0.787
  g.line([x, 0.001, z], [x, 0.01, z], 0.134, ['#2d3638', s.leather], 0.134, 24)
  g.sweep(
    [
      [x, 0.01, z, 0.079, 0.079],
      [x, 0.016, z, 0.093, 0.093],
      [x, 0.185, z, 0.096, 0.096],
      [x, 0.192, z, 0.097, 0.097],
    ],
    claret,
    36,
  )
  g.line([x, 0.185, z], [x, 0.195, z], 0.099, porcelain, 0.099, 36)
  g.line([x, 0.195, z], [x, 0.196, z], 0.087, ['#36201c', s.lens], 0.087, 36)
  g.sweep(
    [
      [x, 0.151, z - 0.088, 0.015, 0.015],
      [x, 0.153, z - 0.133, 0.016, 0.016],
      [x, 0.136, z - 0.155, 0.016, 0.016],
      [x, 0.102, z - 0.156, 0.016, 0.016],
      [x, 0.067, z - 0.123, 0.015, 0.015],
      [x, 0.054, z - 0.081, 0.015, 0.015],
    ],
    claret,
    16,
  )
  g.block([x + 0.096, 0.105, z], 0.004, 0.054, 0.041, porcelain, 0.001)
  // Offcuts and bound samples at the edge nearest the bridge.
  const stack: Paint[] = [ink, porcelain, ['#126272', s.leather], porcelain, claret, porcelain]
  for (let k = 0; k < 6; k++) {
    const page = k % 2 === 1
    g.block(
      [0.059, k * 0.023 + 0.012, 1.337 - 0.011 * k],
      page ? 0.534 : 0.559,
      0.023,
      page ? 0.686 : 0.702,
      stack[k],
      0.004,
    )
  }
  for (let i = 0; i < 7; i++) {
    const shade: Paint = [
      ['#356478', '#30869c', '#459595', '#95ac82', '#deac60', '#d27138', '#c44336'][i],
      s.polymer,
    ]
    g.block([0.087, 0.146, 1.044 + i * 0.081], 0.334, 0.005, 0.072, shade, 0.002)
    g.block([0.203, 0.15, 1.044 + i * 0.081], 0.084, 0.003, 0.072, porcelain, 0.001)
    for (let k = 0; k < 4; k++)
      g.block([0.177 + k * 0.009, 0.152, 1.041 + i * 0.081], 0.002, 0.001, 0.049, ink, 0.0004)
  }
  lamp(g)
  const bulb = a.ball(
    night ? a.mat('#fff4ca', 1.22) : a.mat('#ece4d4'),
    b.x + 0.175,
    b.y + b.h * 0.5 + 0.592,
    b.z - 1.078,
    0.104,
    0.086,
    0.09,
  )
  bulb.isPickable = false
  plant(g)
  g.mesh('print station', a.scene, a.group())
}
function lamp(g: Shape) {
  // Double parallel arm, pivots, coiled tension spring and rolled shade.
  const x = -0.31,
    z = -1.42
  g.sweep(
    [
      [x, 0, z, 0.173, 0.173],
      [x, 0.015, z, 0.178, 0.178],
      [x, 0.038, z, 0.156, 0.156],
      [x, 0.047, z, 0.064, 0.064],
    ],
    ink,
    26,
  )
  g.line([x, 0.04, z], [x, 0.12, z], 0.035, aluminium)
  const joints: P[] = [
    [x, 0.098, z],
    [-0.424, 0.56, -1.647],
    [0.011, 0.854, -1.256],
  ]
  for (let i = 0; i < 2; i++) {
    const [x0, y0, z0] = joints[i],
      [x1, y1, z1] = joints[i + 1]
    for (const dir of [-1, 1]) {
      g.line([x0 + dir * 0.018, y0, z0], [x1 + dir * 0.018, y1, z1], 0.012, ink)
    }
    const spring: Ring[] = []
    for (let k = 0; k < 81; k++) {
      const u = 0.13 + 0.63 * (k / 80)
      spring.push([
        x0 + u * (x1 - x0) + 0.009 * Math.sin(k * 1.35),
        y0 + u * (y1 - y0),
        z0 + u * (z1 - z0) + 0.009 * Math.cos(k * 1.35),
        0.003,
        0.003,
      ])
    }
    g.sweep(spring, aluminium, 5)
  }
  for (const [u, v, w] of joints) {
    g.line([u - 0.042, v, w], [u + 0.042, v, w], 0.035, ink)
    g.line([u + 0.042, v, w], [u + 0.05, v, w], 0.015, aluminium)
  }
  g.line(joints[2], [0.097, 0.835, -1.201], 0.021, ink)
  g.sweep(
    [
      [0.064, 0.89, -1.227, 0.04, 0.04],
      [0.079, 0.845, -1.214, 0.066, 0.066],
      [0.093, 0.762, -1.178, 0.067, 0.067],
      [0.119, 0.714, -1.145, 0.112, 0.112],
      [0.156, 0.634, -1.099, 0.148, 0.148],
      [0.162, 0.618, -1.09, 0.151, 0.151],
    ],
    saffron,
    30,
  )
  g.line([0.16, 0.621, -1.092], [0.164, 0.611, -1.086], 0.152, ink, 0.152, 30)
  g.line([0.162, 0.616, -1.09], [0.166, 0.607, -1.082], 0.146, porcelain, 0.146, 30)

  // Two open proof sheets and a pencil in the lamp's pool of light.
  for (let j = 0; j < 2; j++) {
    const dz = -1.25 - j * 0.094
    g.block([0.21, 0.004 + j * 0.006, dz], 0.464, 0.005, 0.574, porcelain, 0.0015)
  }
  for (let k = 0; k < 23; k++) {
    const x = 0.034 + k * 0.015
    g.block([x, 0.014, -1.337], k % 7 ? 0.003 : 0.008, 0.002, 0.32 + Math.cos(k * 0.84) * 0.06, ink, 0.0007)
  }
  for (let j = 0; j < 4; j++)
    g.block([0.396, 0.015, -1.53 + j * 0.11], 0.042, 0.002, 0.104, [inks[j], s.polymer], 0.0004)
  g.line([0.37, 0.024, -1.096], [0.086, 0.024, -1.44], 0.008, saffron, 0.008, 6)
  g.line([0.09, 0.024, -1.435], [0.068, 0.024, -1.462], 0.006, ink)
}
function plant(g: Shape) {
  // Fibrous leaves with a folded midrib, sagging under their own weight.
  const rand = randomGenerator(983)
  const x = -0.369,
    z = 1.647
  g.sweep(
    [
      [x, 0.002, z, 0.104, 0.104],
      [x, 0.018, z, 0.114, 0.114],
      [x, 0.237, z, 0.151, 0.151],
      [x, 0.252, z, 0.157, 0.157],
    ],
    porcelain,
    28,
  )
  g.line([x, 0.224, z], [x, 0.234, z], 0.154, ['#477777', s.enamel], 0.154, 28)
  g.line([x, 0.249, z], [x, 0.255, z], 0.14, ['#453122', s.leather], 0.14, 24)
  for (let i = 0; i < 23; i++) {
    const a = 2.4 * i,
      r = 0.17 + 0.14 * rand(),
      height = 0.24 + 0.36 * rand()
    const base: P = [x + 0.051 * Math.sin(a), 0.25, z + 0.051 * Math.cos(a)]
    const hinge: P = [x + 0.12 * Math.sin(a), 0.26 + height * 0.48, z + 0.12 * Math.cos(a)]
    const tip: P = [x + r * Math.sin(a), 0.26 + height, z + r * Math.cos(a)]
    const primary: Paint = [['#527335', '#3b6b42', '#719048', '#65813c'][i % 4], s.polymer]
    g.line(base, hinge, 0.0036, primary)
    const ribs: Ring[] = []
    const extent = 0.024 + rand() * 0.026
    for (let j = 0; j < 8; j++) {
      const t = j / 7
      ribs.push([
        hinge[0] + (tip[0] - hinge[0]) * t,
        hinge[1] + (tip[1] - hinge[1]) * t + 0.103 * Math.sin(t * 2.9) - 0.163 * t * t,
        hinge[2] + (tip[2] - hinge[2]) * t,
        0.002 + extent * Math.sin(t * 3.13),
        0.0025,
      ])
    }
    g.sweep(ribs, primary, 7, [Math.cos(a), 0, -Math.sin(a)])
    g.sweep(
      ribs.slice(0, 6).map(([x, y, z]) => [x, y + 0.0025, z, 0.00125, 0.00125]),
      ['#8eaa56', s.polymer],
      4,
    )
  }
}

// Long grain follows the cutting table. A few old cup rings and static
// contact shadows are drawn into the same local texture at map creation.
export function veneer(a: Art) {
  return a.texture('oiled oak', 1024, (ctx, size) => {
    const rand = randomGenerator(1625)
    ctx.fillStyle = '#aa7950'
    ctx.fillRect(0, 0, size, size)
    for (let i = 0; i < 5800; i++) {
      const y = rand() * size,
        x = rand() * size
      const length = rand() ** 3 * 920 + 17
      const wave = () => 6 * Math.sin(x * 0.009 + y * 0.012) + 3 * Math.sin(y * 0.026)
      ctx.strokeStyle = i % 3 ? '#462a1c' : '#f3d19c'
      ctx.globalAlpha = 0.014 + rand() ** 3 * 0.17
      ctx.lineWidth = 0.32 + rand() ** 5 * 5
      ctx.beginPath()
      ctx.moveTo(x - length * 0.5, y + wave())
      ctx.bezierCurveTo(
        x - length * 0.24,
        y + 4 * Math.sin(y * 0.014),
        x + length * 0.21,
        y + wave() + 3,
        x + length * 0.5,
        y,
      )
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.scale(size / 3.8, size / 1.3)
    ctx.translate(1.9, 0.65)
    const print = (x: number, z: number, r: number) => {
      ctx.strokeStyle = 'rgba(62,23,10,.23)'
      for (let j = 0; j < 110; j++) {
        ctx.lineWidth = 0.0006 + rand() * 0.001
        const a = rand() * 6.28
        ctx.beginPath()
        ctx.arc(z, x, r + rand() * 0.005, a, a + rand() * 0.61)
        ctx.stroke()
      }
    }
    print(0.18, -0.812, 0.098)
    print(0.39, 0.807, 0.099)
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = 'rgba(59,19,11,.33)'
      ctx.beginPath()
      ctx.arc(-0.813 + rand() * 0.23, 0.17 + rand() * 0.27, rand() ** 4 * 0.0095, 0, Math.PI * 2)
      ctx.fill()
    }
    for (const [x, z, r] of [
      [0.345, -0.787, 0.134],
      [-0.31, -1.42, 0.178],
      [-0.369, 1.647, 0.122],
    ]) {
      const shadow = ctx.createRadialGradient(z, x, r * 0.71, z, x, r * 1.35)
      shadow.addColorStop(0, 'rgba(20,12,8,.75)')
      shadow.addColorStop(0.4, 'rgba(24,16,12,.55)')
      shadow.addColorStop(0.58, 'rgba(24,16,12,.18)')
      shadow.addColorStop(1, 'rgba(30,26,22,0)')
      ctx.fillStyle = shadow
      ctx.fillRect(z - 2 * r, x - 2 * r, 4 * r, 4 * r)
    }
    for (const [x, z, w, d] of [
      [0.249, 0.09, 0.43, 1.36],
      [-0.32, 0, 0.35, 0.87],
      [0.059, 1.32, 0.557, 0.703],
      [0.21, -1.296, 0.464, 0.66],
    ]) {
      ctx.fillStyle = 'rgba(31,20,12,.07)'
      for (let i = 1; i <= 12; i++) {
        const s = i * i * 0.00027
        ctx.fillRect(z - d / 2 - s, x - w / 2 - s, d + 2 * s, w + 2 * s)
      }
    }
  })
}
