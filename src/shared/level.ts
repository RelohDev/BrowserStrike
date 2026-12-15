import { terminal, type Ladder } from './terminal.ts'
import { registerStairs } from './stairs.ts'
import { puddle, wet, type Puddle } from './water.ts'
export type Vec = { x: number; y: number; z: number }
export type Pos = Pick<Vec, 'x' | 'z'>
export const point = (x: number, z: number, y = 0): Vec => ({ x, y, z })
export const distance = (a: Pos, b: Pos) => Math.hypot(a.x - b.x, a.z - b.z)
export const clamp = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x))
export const mix = (x: number, y: number, t: number) => x + (y - x) * t
export const angle = (x: number) => Math.atan2(Math.sin(x), Math.cos(x))
export type Surface = 'metal' | 'beton' | 'drewno' | 'biuro' | 'szklo' | 'woda'
export type Room = {
  name: string
  x: number
  z: number
  w: number
  d: number
  ceiling: number
  floor?: number
  surface?: Surface
}
export type Block = Vec & {
  pane?: number
  w: number
  h: number
  d: number
  kind: 'wall' | 'floor' | 'box' | 'press' | 'stairs' | 'platform' | 'roll' | 'gate' | 'glass'
  surface?: Surface
}
export type Level = {
  id: string
  name: string
  w: number
  d: number
  ladders?: Ladder[]
  rooms?: Room[]
  puddles?: Puddle[]
  blocks: Block[]
  starts: [Vec[], Vec[]]
  sites: Vec[]
  rescue: Vec
  captives: Vec[]
}
export type MapInfo = { slots: number; sites: number; captives: number; version: string }
export function info(level: Level): MapInfo {
  return {
    slots: Math.min(...level.starts.map((a) => a.length)),
    sites: level.sites.length,
    captives: level.captives.length,
    version: level.id,
  }
}
export const supports = (map: MapInfo | undefined, mode: 'duel' | 'mission' | 'rescue', size: number) =>
  !!map && map.slots >= size && (mode === 'duel' || (mode === 'mission' ? map.sites > 0 : map.captives === 2))
export function block(
  kind: Block['kind'],
  x: number,
  z: number,
  w: number,
  d: number,
  h: number,
  bottom = 0,
): Block {
  return { kind, x, z, w, d, h, y: bottom + h / 2 }
}
function shell(w: number, d: number) {
  const blocks = [block('floor', 0, 0, w, d, 0.3, -0.3)]
  for (const s of [-1, 1]) {
    blocks.push(
      block('wall', s * (w / 2 + 0.2), 0, 0.4, d + 0.8, 9),
      block('wall', 0, s * (d / 2 + 0.2), w, 0.4, 9),
    )
  }
  return blocks
}
function stairs(x: number, z: number, width: number, dir: number, n: number) {
  return registerStairs(
    Array.from({ length: n }, (_, i) =>
      block('stairs', x, z + dir * (i + 0.5) * 0.4, width, 0.4, (i + 1) * 0.18),
    ),
    dir,
  )
}
function arena(): Level {
  return {
    id: 'hala-01',
    name: 'Hala 01',
    puddles: [puddle(3.35, -3.04, 1.18, 1.64), puddle(-3.78, 3.32, 1.25, 1.41)],
    w: 18,
    d: 28,
    starts: [[point(0, -11.6)], [point(0, 11.6)]],
    blocks: [
      ...shell(18, 28),
      block('press', -0.6, 0, 4.4, 2.4, 2.35),
      block('box', -4.9, -6.8, 3, 2.1, 2.24),
      block('box', -2.925, -6.5, 0.95, 1.5, 1.12),
      block('box', 4.8, 6.8, 3.8, 2, 2.24),
      block('box', 3, 5.2, 1.5, 1.2, 1.12),
      block('roll', -5.3, 6.6, 2.6, 2.6, 1.9),
      block('box', -7.9, 0.7, 2.2, 3.5, 1.25),
      block('platform', 6.9, -5.7, 4.2, 4.2, 1.44),
      ...stairs(6.9, -11, 4.2, 1, 8),
      block('box', 7.4, -5.5, 2, 2, 1.28, 1.44),
      block('box', 7.5, 1.8, 3, 2.5, 2),
    ],
    sites: [],
    rescue: point(0, 11),
    captives: [],
  }
}
function duelHall(): Level {
  const b = shell(24, 36)
  b.push(
    block('press', -0.5, 0, 5, 3.2, 2.6),
    block('roll', -7.5, -6.5, 3.2, 3.2, 2.2),
    block('box', 5.85, 8, 3.2, 2.8, 2.2),
    block('box', -6, 10.5, 5, 2.4, 1.4),
    block('box', 5.7, -9.5, 2.4, 3.4, 1.4),
    block('platform', 9.7, 0, 4.5, 10, 0.24, 1.2),
    ...stairs(9.7, -8.2, 4.5, 1, 8),
    ...stairs(9.7, 8.2, 4.5, -1, 8),
  )
  return {
    id: 'hala-02',
    name: 'Hala 02',
    puddles: [puddle(4.91, -3.22, 1.47, 2.1), puddle(-5.12, 3, 1.85, 1.34)],
    w: 24,
    d: 36,
    blocks: b,
    rooms: [{ name: 'Hala prób', x: 0, z: 0, w: 24, d: 36, ceiling: 8 }],
    starts: [[point(0, -11.6)], [point(0, 14.4)]],
    sites: [],
    rescue: point(0, 14),
    captives: [],
  }
}
function spawnLine(x: number, z: number) {
  return [-3, -1.5, 0, 1.5, 3, 4.5].map((dx) => point(x + dx, z))
}
function oldHall(): Level {
  const b = shell(32, 40)
  b.push(
    block('press', -1.6, -6.5, 10.6, 3.6, 3.2),
    block('press', 1.6, 7.5, 10.6, 3.6, 3.2),
    block('box', -8, 1, 4, 4, 2.5),
    block('box', 8, -1.5, 3.5, 3, 2.3),
    block('roll', -11.2, -11, 3.4, 3.4, 2.1),
    block('platform', 13.5, 5, 4.8, 8, 1.44),
    ...stairs(13.5, -2.2, 4.8, 1, 8),
    block('box', 6.8, 12.5, 3, 2.5, 1.3),
  )
  return {
    id: 'drukarnia-mala',
    name: 'Drukarnia Mała',
    puddles: [puddle(-6.51, -12.1, 1.83, 1.11), puddle(6.6, 3.45, 2.25, 1.18)],
    w: 32,
    d: 40,
    blocks: b,
    rooms: [{ name: 'Stara maszynownia', x: 0, z: 0, w: 32, d: 40, ceiling: 8 }],
    starts: [spawnLine(0, -17.5), spawnLine(0, 17.5)],
    sites: [point(-4, 1)],
    rescue: point(0, 17),
    captives: [point(-12, 3.5), point(10.5, -6.5)],
  }
}
// Rectangular floor plates follow the buildings, including the three independent links.
function printworks(medium: boolean): Level {
  const left = medium ? -30 : -39,
    seam = medium ? 3 : 5,
    east = seam + 6,
    right = -left
  const depth = medium ? 25 : 34,
    north = medium ? -18 : -19,
    south = medium ? 22 : 29
  const links = [north + 5, 3, south - 7]
  const halfWidths = [2.4, 2, 2.6]
  const rooms: Room[] = []
  const b: Block[] = []
  function room(
    name: string,
    xmin: number,
    xmax: number,
    zmin: number,
    zmax: number,
    floor = 0,
    ceiling = 9,
    surface: Surface = 'beton',
  ) {
    const r = {
      name,
      x: (xmin + xmax) / 2,
      z: (zmin + zmax) / 2,
      w: xmax - xmin,
      d: zmax - zmin,
      floor,
      ceiling,
      surface,
    }
    rooms.push(r)
    return r
  }
  function plate(r: Room) {
    b.push({
      ...block(r.floor ? 'platform' : 'floor', r.x, r.z, r.w, r.d, 0.24, (r.floor ?? 0) - 0.24),
      surface: r.surface,
    })
  }
  const main = room('Hala offsetowa', left, seam, -depth, depth)
  const depot = room('Ekspedycja', east, right, north, south)
  plate(main)
  plate(depot)
  for (const z of [-depth, depth]) b.push(block('wall', main.x, z, main.w, 0.4, 9))
  for (const z of [north, south]) b.push(block('wall', depot.x, z, depot.w, 0.4, 9))
  b.push(block('wall', left, 0, 0.4, main.d, 9), block('wall', right, depot.z, 0.4, depot.d, 9))
  for (const [x, min, max] of [
    [seam, -depth, depth],
    [east, north, south],
  ]) {
    let edge = min
    links.forEach((z, i) => {
      const lo = z - halfWidths[i],
        hi = z + halfWidths[i]
      b.push(block('wall', x, (edge + lo) / 2, 0.4, lo - edge, 9))
      if (i === 1) b.push(block('wall', x, z, 0.4, hi - lo, 2.82))
      else b.push(block('wall', x, z, 0.4, hi - lo, 5, 4))
      edge = hi
    })
    b.push(block('wall', x, (edge + max) / 2, 0.4, max - edge, 9))
  }
  links.forEach((z, i) => {
    const d = halfWidths[i],
      upper = i === 1,
      y = upper ? 3.06 : 0
    const r = room(
      ['Łącznik przy składzie', 'Most szklany', 'Łącznik wysyłki'][i],
      seam,
      east,
      z - d,
      z + d,
      y,
      upper ? 6.4 : 4,
      upper ? 'szklo' : 'beton',
    )
    plate(r)
    for (const edge of [z - d, z + d])
      b.push(block(upper ? 'glass' : 'wall', r.x, edge, r.w, 0.24, upper ? 3.34 : 4, y))
  })
  const office = room('Biuro mistrza', seam - 9, seam, -1, 7, 3.06, 6.6, 'biuro')
  const gallery = room('Galeria', east, east + 7, -1, 7, 3.06, 7, 'metal')
  plate(office)
  plate(gallery)
  // Worktops have their own collision volume on the mezzanine.
  b.push({ ...block('box', seam - 7.9, 3, 1.3, 3.8, 0.87, 3.06), surface: 'biuro' })
  b.push({ ...block('box', seam - 8.28, 3, 0.18, 1.4, 0.7, 3.93), surface: 'biuro' })
  b.push(block('glass', seam - 9, 3, 0.18, 8, 2.3, 3.06), block('glass', east + 7, 3, 0.18, 8, 1.3, 3.06))
  for (const x of [seam - 4.3, east + 3.4]) {
    b.push(...stairs(x, -7.8, 3.8, 1, 17), ...stairs(x, 13.8, 3.8, -1, 17))
  }
  const center = main.x,
    rackX = right - 4.2
  for (const sign of [-1, 1]) {
    const stackZ = sign < 0 ? 7.6 - depth : depth - 10
    // Leave the bottom landing and 1.5 m beside the office stairs clear.
    const trim = medium && sign > 0 ? 5.72 : 0
    b.push(
      block(
        'press',
        center + sign * main.w * 0.16 - trim * 0.5,
        sign * (depth - 12),
        main.w * 0.56 - trim,
        3.8,
        3.1,
      ),
      block('press', center - 7, sign * 6.2, 4, 7, 3.6),
      block('box', left + 3.8, stackZ, 4, 5, 2.4),
      block('box', center + 9, sign * (depth - 7.5), 3.6, 4.2, 2.6),
      block('box', rackX, sign * 8 + 3, 4.4, 5.4, 3.4),
      block('box', rackX - 3.1, sign * 8 + 3, 1.8, 3.4, 1.25),
      block('box', left + 6.65, stackZ, 1.7, sign < 0 ? 5 : 3.5, 1.15),
    )
  }
  b.push(
    block('press', center + 2.6, 1, 5, 10, 3.1),
    block('roll', left + 3.7, 2, 3.2, 3.2, 2.1),
    block('box', east + 8.8, north + 7.5, 3.3, 3.6, 2.2),
    block('box', east + 8.8, south - 6.5, 3.3, 4.4, 2.2),
  )
  if (!medium) b.push(block('press', center, -5.7, 8, 2.4, 2.8))
  room('Skład papieru', left + 0.3, center - 5, -depth + 0.3, -depth + 14, 0, 9, 'drewno')
  room('Pakownia', east + 0.3, right - 0.3, south - 10, south - 0.3, 0, 9, 'drewno')
  return {
    id: medium ? 'drukarnia-srednia' : 'drukarnia',
    name: medium ? 'Drukarnia Średnia' : 'Drukarnia',
    puddles: medium
      ? [
          puddle(-6.4, -5.7, 1.5, 2.3),
          puddle(-20.5, 1.05, 1.8, 1.05),
          puddle(23.9, -10.7, 1.51, 1.74),
          puddle(23.84, 5.83, 1.67, 1.7),
        ]
      : [
          puddle(-7.74, -11.15, 1.98, 2.18),
          puddle(-26.24, -14, 2.06, 2.83),
          puddle(-7.76, 14.7, 2.55, 1.58),
          puddle(-26.18, 13.61, 2.2, 1.46),
          puddle(30.87, -11.62, 1.86, 2.56),
          puddle(19.34, 12.79, 1.81, 1.66),
          puddle(30.76, 16.3, 1.37, 1.6),
        ],
    w: right - left,
    d: depth * 2,
    blocks: b,
    rooms,
    starts: [spawnLine(center, -depth + 3.4), spawnLine(center, depth - 3.4)],
    sites: [medium ? point(center - 3.5, 2) : point(left + 11, -7), point(east + (right - east) * 0.58, 2)],
    rescue: point(center, depth - 3.8),
    captives: [medium ? point(left + 6.8, -depth * 0.24) : point(left + 6, -2), point(east + 5, south - 3.6)],
  }
}
export const halls: Record<string, Level> = Object.fromEntries(
  [arena(), duelHall(), oldHall(), printworks(true), printworks(false)].map((l) => [l.id, l]),
)

export const levels: Record<string, Level> = { ...halls, terminal: terminal(block, stairs) }

// Slab intersection. Distances are in map units when dir is a unit vector.
export function rayBox(o: Vec, dir: Vec, b: Block, inflate = 0) {
  let near = 0,
    far = Infinity
  for (const k of ['x', 'y', 'z'] as const) {
    const r = (k === 'x' ? b.w : k === 'y' ? b.h : b.d) * 0.5 + inflate
    const c = b[k] - o[k]
    if (Math.abs(dir[k]) < 1e-8) {
      if (Math.abs(c) > r) return Infinity
      continue
    }
    const a = (c - r) / dir[k],
      e = (c + r) / dir[k]
    near = Math.max(near, Math.min(a, e))
    far = Math.min(far, Math.max(a, e))
    if (near > far) return Infinity
  }
  return near
}
export function wallDistance(level: Level, o: Vec, d: Vec, inflate = 0) {
  let near = Infinity
  for (const b of level.blocks) near = Math.min(near, rayBox(o, d, b, inflate))
  return near
}
export function unobstructed(level: Level, a: Vec, b: Vec, pad = 0) {
  return wallDistance(level, a, { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, pad) >= 0.99999
}
export function visible(level: Level, a: Vec, b: Vec) {
  const dir = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
  return !level.blocks.some((v) => v.kind !== 'glass' && rayBox(a, dir, v) < 0.99999)
}
function support(level: Level, v: Vec) {
  let best: Block | undefined
  let elevation = -Infinity
  // Adjacent decimal tread centres can round in opposite directions and
  // leave a point on the common edge outside both boxes.
  const epsilon = 1e-7
  for (const b of level.blocks) {
    const top = b.y + b.h / 2
    if (
      top > v.y + 0.06 ||
      top <= elevation ||
      Math.abs(v.x - b.x) > b.w / 2 + epsilon ||
      Math.abs(v.z - b.z) > b.d / 2 + epsilon
    )
      continue
    elevation = top
    best = b
  }
  return best
}
export function floorHeight(level: Level, v: Vec) {
  const b = support(level, v)
  return b ? b.y + b.h / 2 : -Infinity
}
export function surface(level: Level, v: Vec): Surface {
  const b = support(level, v)
  if (b && b.kind !== 'floor')
    return b.surface ?? (b.kind === 'box' ? 'drewno' : b.kind === 'glass' ? 'szklo' : 'metal')
  if (b && wet(level.puddles, v)) return 'woda'
  const rooms = level.rooms ?? []
  for (let i = rooms.length - 1; i >= 0; i--) {
    const r = rooms[i]
    if (r.surface && (r.floor ?? 0) < 0.1 && Math.abs(v.x - r.x) <= r.w / 2 && Math.abs(v.z - r.z) <= r.d / 2)
      return r.surface
  }
  return b?.surface ?? 'beton'
}
