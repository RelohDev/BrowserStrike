// Offline lighting for the built-in levels. Only this tool traces rays.
// At runtime a single filtered lookup per colour channel provides the L0
// and L1 coefficients of the incident light, convolved with a cosine lobe.
import { gzipSync } from 'node:zlib'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { levels, type Level, type Block, clamp } from '../src/shared/level.ts'
import { hallLamps, narrowLamps } from '../src/shared/fixtures.ts'
import { probes } from '../src/shared/probes.ts'

type Axis = 'x' | 'y' | 'z'
type Emitter = 'roof' | 'lamp'
type Shape = Omit<Block, 'kind'> & { kind: Block['kind'] | Emitter; amber?: boolean }
type Bounds = {
  x0: number
  x1: number
  y0: number
  y1: number
  z0: number
  z1: number
  skip: number
  object?: Shape
}
function tree(shapes: Shape[]) {
  // Preorder layout. A miss skips the whole subtree without recursion or a stack.
  const nodes: Bounds[] = []
  function append(items: Shape[]) {
    const node: Bounds = {
      x0: Math.min(...items.map((o) => o.x - o.w * 0.5)),
      x1: Math.max(...items.map((o) => o.x + o.w * 0.5)),
      y0: Math.min(...items.map((o) => o.y - o.h * 0.5)),
      y1: Math.max(...items.map((o) => o.y + o.h * 0.5)),
      z0: Math.min(...items.map((o) => o.z - o.d * 0.5)),
      z1: Math.max(...items.map((o) => o.z + o.d * 0.5)),
      skip: 0,
    }
    nodes.push(node)
    if (items.length === 1) node.object = items[0]
    else {
      const extents = [node.x1 - node.x0, node.y1 - node.y0, node.z1 - node.z0]
      const axis: Axis = (['x', 'y', 'z'] as const)[extents.indexOf(Math.max(...extents))]
      items.sort((a, b) => a[axis] - b[axis])
      const mid = items.length >> 1
      append(items.slice(0, mid))
      append(items.slice(mid))
    }
    node.skip = nodes.length
  }
  append(shapes.slice())
  const hit = { object: shapes[0], distance: 0, nx: 0, ny: 0, nz: 0 }
  function cast(x: number, y: number, z: number, dx: number, dy: number, dz: number) {
    const ix = 1 / (dx || 1e-12),
      iy = 1 / (dy || 1e-12),
      iz = 1 / (dz || 1e-12)
    let nearest = 120
    for (let i = 0; i < nodes.length;) {
      const o = nodes[i]
      const a = (o.x0 - x) * ix,
        b = (o.x1 - x) * ix,
        c = (o.y0 - y) * iy,
        d = (o.y1 - y) * iy,
        e = (o.z0 - z) * iz,
        f = (o.z1 - z) * iz
      const ax = Math.min(a, b),
        ay = Math.min(c, d),
        az = Math.min(e, f)
      const enter = Math.max(ax, ay, az),
        exit = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f))
      if (enter > exit || exit < 1e-5 || enter >= nearest) {
        i = o.skip
        continue
      }
      i++
      if (!o.object || enter < 0.00001) continue
      nearest = enter
      hit.object = o.object
      hit.distance = enter
      hit.nx = enter === ax ? -Math.sign(dx) : 0
      hit.ny = enter === ay ? -Math.sign(dy) : 0
      hit.nz = enter === az ? -Math.sign(dz) : 0
    }
    return nearest < 120 ? hit : undefined
  }
  return cast
}
function shapes(level: Level, night: boolean) {
  const parts: Shape[] = level.blocks.filter((b) => b.kind !== 'glass')
  const rooms = level.rooms?.slice(0, 2) ?? [{ x: 0, z: 0, w: level.w, d: level.d, ceiling: 9 }]
  for (const room of rooms) {
    const { x, z, w, d, ceiling } = room
    parts.push({ x, y: ceiling, z, w, h: 0.08, d, kind: 'roof' })
    parts.push(...hallLamps(room))
  }
  if (night) parts.push(...narrowLamps(level))
  return parts
}
function aperture(o: Shape, x: number, y: number) {
  if (o.kind === 'wall' && o.h >= 6.5 && Math.abs(y - 6.6) < 1.17) return 1
  if (o.kind === 'roof' && Math.abs(Math.abs(x - o.x) - o.w * 0.21) < 1.16) return 2
  if (o.kind === 'lamp') return 3
  return 0
}
const materials: Record<Shape['kind'], number[]> = {
  roof: [0.35, 0.41, 0.46],
  wall: [0.54, 0.56, 0.58],
  floor: [0.34, 0.35, 0.34],
  press: [0.074, 0.17, 0.19],
  roll: [0.75, 0.69, 0.58],
  box: [0.47, 0.26, 0.115],
  platform: [0.21, 0.25, 0.26],
  gate: [0.28, 0.32, 0.34],
  stairs: [0.27, 0.28, 0.31],
  glass: [0, 0, 0],
  lamp: [0, 0, 0],
}
export function bake(level: Level, count = 192, night = false) {
  const objects = shapes(level, night),
    cast = tree(objects)
  const { w, h, d } = probes(level)
  const lamps = objects.filter((o) => o.kind === 'lamp')
  const cells = w * h * d
  // Each colour occupies a slab of 3D texels. L0, x, y and z are interleaved.
  const source = new Float32Array(12 * cells)
  const bounced = new Float32Array(12 * cells)
  const valid = new Uint8Array(cells)
  const index = (i: number, j: number, k: number) => i + w * (j + h * k)
  const free = (x: number, y: number, z: number) =>
    !objects.some(
      (b) => Math.abs(x - b.x) < b.w * 0.5 && Math.abs(z - b.z) < b.d * 0.5 && Math.abs(y - b.y) < b.h * 0.5,
    )
  function collect(pass: number) {
    const samples = pass ? count / 2 : count
    const rays = Array.from({ length: samples }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / samples,
        angle = 2.39996323 * i
      const r = Math.sqrt(1 - y * y)
      return [r * Math.cos(angle), y, r * Math.sin(angle)]
    })
    for (let k = 0; k < d; k++)
      for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) {
          const n = index(i, j, k)
          const x = ((i + 0.5 - w / 2) * level.w) / w,
            y = ((j + 0.5) * 10) / h,
            z = ((k + 0.5 - d / 2) * level.d) / d
          if (!pass) valid[n] = Number(free(x, y, z))
          if (!valid[n]) continue
          const angle = n * 2.39996323 + pass * 1.5708,
            cr = Math.cos(angle),
            sr = Math.sin(angle)
          const result = pass ? bounced : source
          // Long ceiling fixtures occupy too little solid angle to hit
          // reliably with uniform directions. Directly sample three strips
          // on each visible diffuser and project the energy onto L0 and L1.
          if (night && !pass)
            for (const lamp of lamps) {
              const dy = lamp.y - y - lamp.h / 2,
                dz = lamp.z - z
              if (dy <= 0.02 || Math.abs(dz) > 18 || Math.abs(lamp.x - x) > 21) continue
              for (let strip = -1; strip <= 1; strip++) {
                const dx = lamp.x - x + (strip * lamp.w) / 3
                const d2 = dx * dx + dy * dy + dz * dz
                if (d2 > 18 * 18) continue
                const len = Math.sqrt(d2)
                const hit = cast(x, y, z, dx / len, dy / len, dz / len)
                if (hit && hit.object !== lamp && hit.distance < len - 0.002) continue
                const cosine = dy / len
                const irradiance =
                  (lamp.w * lamp.d * cosine * (0.31 + 0.69 * cosine) * clamp((18 - len) * 0.23, 0, 1)) /
                  (12 * Math.PI * (d2 + 0.63))
                for (let c = 0; c < 3; c++) {
                  const energy =
                    irradiance *
                    (lamp.amber ? (c === 0 ? 62 : c === 1 ? 25 : 7.8) : c === 0 ? 19 : c === 1 ? 44 : 65)
                  const a = 4 * (n + cells * c)
                  result[a] += energy
                  result[a + 1] += ((energy * dx) / len) * 2
                  result[a + 2] += ((energy * dy) / len) * 2
                  result[a + 3] += ((energy * dz) / len) * 2
                }
              }
            }
          for (const ray of rays) {
            const dx = cr * ray[0] - sr * ray[2],
              dy = ray[1],
              dz = sr * ray[0] + cr * ray[2]
            const hit = cast(x, y, z, dx, dy, dz)
            // If a ray exits through the open ends of the bridge it sees outdoor sky.
            let r = night ? 0.11 : 0.42,
              g = night ? 0.21 : 0.57,
              b = night ? 0.38 : 0.8
            if (hit) {
              const { nx, ny, nz, object, distance } = hit
              const X = x + dx * distance,
                Y = y + dy * distance,
                Z = z + dz * distance
              const light = aperture(object, X, Y)
              if (light) {
                if (pass) continue
                if (night) {
                  if (light === 3) continue
                  r = 0.15
                  g = 0.26
                  b = 0.54
                } else if (light === 3) {
                  if (ny > -0.5) continue
                  r = 2.1
                  g = 2.55
                  b = 2.84
                } else if (light === 2 || nx > 0 || nz < 0) {
                  r = 1.36
                  g = 1.82
                  b = 2.3
                } else {
                  r = 2.48
                  g = 1.94
                  b = 1.35
                }
              } else {
                const albedo = materials[object.kind]
                if (pass) {
                  const u = clamp(Math.floor(((X + nx * 0.58) / level.w + 0.5) * w), 0, w - 1)
                  const v = clamp(Math.floor(((Y + ny * 0.58) * h) / 10), 0, h - 1)
                  const t = clamp(Math.floor(((Z + nz * 0.58) / level.d + 0.5) * d), 0, d - 1)
                  const near = index(u, v, t)
                  if (!valid[near]) continue
                  let a = 4 * near
                  const read = () =>
                    Math.max(0, source[a] + source[a + 1] * nx + source[a + 2] * ny + source[a + 3] * nz)
                  r = read() * albedo[0]
                  a += 4 * cells
                  g = read() * albedo[1]
                  a += 4 * cells
                  b = read() * albedo[2]
                } else {
                  if (night) continue
                  const facing = (nx + ny * 0.595 - nz * 0.39) * 0.814
                  if (facing <= 0) continue
                  // Visibility towards the same sun as in the direct light pass.
                  const sun = cast(X + nx * 0.002, Y + ny * 0.002, Z + nz * 0.002, 1, 0.595, -0.39)
                  if (sun && !aperture(sun.object, X + sun.distance, Y + sun.distance * 0.595)) continue
                  if (sun?.object.kind === 'lamp') continue
                  r = albedo[0] * 2.75 * facing
                  g = albedo[1] * 2.08 * facing
                  b = albedo[2] * 1.3 * facing
                }
              }
            } else if (pass) continue
            for (let c = 0; c < 3; c++) {
              const energy = (c === 0 ? r : c === 1 ? g : b) / samples
              const a = 4 * (n + cells * c)
              result[a] += energy
              result[a + 1] += energy * dx * 2
              result[a + 2] += energy * dy * 2
              result[a + 3] += energy * dz * 2
            }
          }
        }
  }
  collect(0)
  collect(1)
  // Light spatial filtering rejects solid neighbours. Fill invalid samples so
  // interpolation beside a wall doesn't draw a black seam across a character.
  const data = new Uint8Array(cells * 12)
  const weights = new Float32Array(12)
  const adjacent = (n: number, i: number, j: number, k: number) => {
    weights.fill(0)
    let sum = 0
    for (let dz = -1; dz <= 1; dz++)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (i + dx < 0 || i + dx >= w || k + dz < 0 || k + dz >= d || j + dy < 0 || j + dy >= h) continue
          const cell = index(i + dx, j + dy, k + dz)
          if (!valid[cell]) continue
          const dist = dx * dx + dy * dy + dz * dz
          const weight = dist === 0 ? 10 : dist === 1 ? 1.65 : dist === 2 ? 0.33 : 0.08
          sum += weight
          for (let c = 0; c < 3; c++)
            for (let channel = 0; channel < 4; channel++) {
              const a = 4 * (cell + c * cells) + channel
              weights[4 * c + channel] += (source[a] + bounced[a]) * weight
            }
        }
    for (let c = 0; c < 3; c++)
      for (let channel = 0; channel < 4; channel++) {
        const a = 4 * (n + c * cells) + channel
        const v = sum > 0 ? weights[4 * c + channel] / sum : 0
        data[a] = clamp(Math.round(channel === 0 ? v * 170 : 128 + v * 110), 0, 255)
      }
  }
  for (let k = 0; k < d; k++)
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) adjacent(index(i, j, k), i, j, k)
  return data
}
if (fileURLToPath(import.meta.url) === process.argv[1]) {
  mkdirSync('public/light', { recursive: true })
  const selection = process.argv.slice(2).filter((s) => !s.startsWith('--'))
  const shifts = process.argv.includes('--night') ? [true] : [false, true]
  for (const night of shifts)
    for (const level of Object.values(levels)) {
      if (selection.length && !selection.includes(level.id)) continue
      const start = performance.now()
      const { path } = probes(level, night)
      const result = gzipSync(bake(level, 192, night), { level: 9 })
      writeFileSync('public' + path, result)
      console.log(path, result.byteLength, 'B', ((performance.now() - start) * 0.001).toFixed(2), 's')
    }
}
