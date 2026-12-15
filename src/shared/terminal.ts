import type { Block, Level, Vec } from './level.ts'

export type Ladder = { x: number; z: number; dir: number; top: number }
const at = (x: number, z: number, y = 0): Vec => ({ x, y, z })
export const quay = 4.32
export const towers = 8.64
export function terminal(
  b: typeof import('./level.ts').block,
  stairs: (x: number, z: number, width: number, dir: number, n: number) => Block[],
): Level {
  const w = 312,
    d = 255
  const blocks = [b('floor', 0, 0, w, d, 0.3, -0.3)]
  const ladders: Ladder[] = []
  let next = 0
  function screen(x: number, z: number, y: number, alongZ = false) {
    blocks.push({ ...b('glass', x, z, alongZ ? 0.12 : 3.98, alongZ ? 3.98 : 0.12, 3.24, y), pane: next++ })
  }
  function cargo(x: number, z: number, tiers = 1, alongZ = false) {
    blocks.push(b('press', x, z, alongZ ? 2.6 : 12.2, alongZ ? 12.2 : 2.6, 2.8 * tiers))
  }
  function crate(x: number, z: number, y = 0) {
    blocks.push(b('box', x, z, 2.2, 1.9, 1.28, y))
  }
  function stair(x: number, edge: number, dir: number, n = 24) {
    blocks.push(...stairs(x, edge - dir * 0.4 * n, 4, dir, n))
  }
  // An uninterrupted viaduct with routes both above and below the A/B crossings.
  blocks.push(b('platform', 0, 0, 168, 10, 0.32, quay - 0.32))
  for (const s of [-1, 1]) {
    blocks.push(
      b('wall', s * (w / 2 + 0.2), 0, 0.4, d + 0.8, 3.6),
      b('wall', 0, s * (d / 2 + 0.2), w, 0.4, 3.6),
    )
    // Dispatch mezzanines. The centre ladder and both stairs are visible from spawn.
    blocks.push(b('platform', 0, s * 83, 30, 12, 0.32, quay - 0.32))
    ladders.push({ x: 0, z: s * 89, dir: -s, top: quay }, { x: 0, z: s * 77, dir: s, top: quay })
    for (const x of [-4, 0, 4]) {
      screen(x, s * 83, 0)
      screen(x, s * 83, quay)
    }
    for (const k of [-1, 1]) {
      stair(k * 11, s * 89, -s)
      for (const z of [78, 88]) blocks.push(b('wall', k * 14, s * z, 1, 1, 4))
      blocks.push(b('wall', k * 6.28, s * 83, 0.54, 0.56, 7.56))
      crate(k * 4, s * 87)
      crate(k * 9, s * 79, quay)
      cargo(k * 22, s * 91, 2, true)
      cargo(k * 29, s * 81)
      cargo(k * 14, s * 110)
      cargo(k * 42, s * 108, 2)
      cargo(k * 66, s * 112, 3)
      // Service roads and container alleys leave open flanking routes at the edges.
      for (const [x, z, n, turn] of [
        [12, 63, 2, 0],
        [4, 47, 1, 1],
        [9, 26, 2, 0],
        [26, 68, 1, 1],
        [31, 55, 3, 0],
        [29, 37, 2, 1],
        [23, 19, 1, 1],
        [43, 26, 2, 0],
        [47, 44, 1, 1],
        [45, 68, 2, 0],
        [55, 88, 2, 1],
        [59, 73, 1, 0],
        [63, 53, 3, 1],
        [63, 32, 1, 0],
        [59, 18, 2, 1],
        [82, 96, 2, 0],
        [91, 82, 3, 1],
        [82, 61, 1, 1],
        [87, 43, 2, 0],
        [90, 24, 1, 1],
        [103, 10, 2, 0],
        [100, 65, 2, 1],
        [104, 105, 1, 1],
        [117, 91, 2, 0],
        [122, 72, 3, 1],
        [139, 103, 2, 0],
        [138, 80, 2, 1],
        [139, 58, 1, 0],
        [135, 26, 3, 0],
        [127, 8, 2, 1],
        [148, 10, 1, 1],
      ])
        cargo(k * x, s * z, n, !!turn)
      for (const [x, z] of [
        [5, 66],
        [16, 39],
        [37, 82],
        [35, 29],
        [51, 55],
        [64, 84],
        [72, 42],
        [87, 15],
        [105, 86],
        [135, 41],
        [110, 20],
        [145, 116],
      ])
        crate(k * x, s * z)
      // Twin observation decks above the outer rail yards.
      blocks.push(b('platform', k * 115, s * 43, 18, 14, 0.4, towers - 0.4))
      for (const x of [107, 123])
        for (const z of [37, 49]) blocks.push(b('wall', k * x, s * z, 1.4, 1.4, towers - 0.4))
      stair(k * 111, s * 50, -s, 48)
      ladders.push({ x: k * 118, z: s * 36, dir: s, top: towers })
      for (const x of [110.88, 123.12]) blocks.push(b('wall', k * x, s * 43, 0.24, 0.25, 3.48, towers))
      for (const x of [113, 117, 121]) screen(k * x, s * 43, towers)
      crate(k * 109, s * 38, towers)
      blocks.push(b('roll', k * 125, s * 111, 8, 8, 10), b('roll', k * 115, s * 113, 8, 8, 8))
      // Four flights and four ladders on each side of the main bridge.
      for (const x of [35, 78]) stair(k * x, s * 5, -s)
      for (const x of [17, 65]) ladders.push({ x: k * x, z: s * 5, dir: -s, top: quay })
      for (const x of [8, 25, 48, 61, 83]) blocks.push(b('wall', k * x, s * 3.9, 1.4, 1.4, 4))
      crate(k * 69, s * 7)
      crate(k * 49, s * 2.7, quay)
      cargo(k * 73, s * 13, 1, true)
      blocks.push(
        b('wall', k * 73, s * 3.94, 5, 0.36, 1.03, quay),
        b('wall', k * 73, s * 4.92, 3.88, 0.16, 2.38, quay),
      )
    }
    // Covered western freight sheds and smaller eastern customs docks.
    for (const [x, z, width, depth] of [
      [-41, 46, 32, 32],
      [86, 85, 26, 24],
    ]) {
      blocks.push(b('gate', x, s * z, width, depth, 1.8, 10.4))
      for (const k of [-1, 1])
        for (const j of [-1, 1])
          blocks.push(b('wall', x + k * (width / 2 - 1), s * z + j * (depth / 2 - 1), 1.2, 1.2, 10.4))
    }
    for (const x of [24, 55]) {
      for (const sign of [-1, 1]) {
        blocks.push(
          b('wall', s * x, -2 + sign * 2.08, 0.22, 0.16, 3.35, quay),
          b('wall', s * x, 2 + sign * 2.08, 0.22, 0.16, 4),
        )
      }
      screen(s * x, -2, quay, true)
      screen(s * x, 2, 0, true)
    }
    cargo(s * 97, 0, 1, true)
    crate(s * 18, 1, quay)
    crate(s * 40, 1)
  }
  const starts = (s: number) =>
    [0, -4, 4, -42, 42, 6, -65, 65, -32, 32, -7, 8].map((x, i) => at(s * x, s * (i < 5 ? 100 : 104)))
  return {
    id: 'terminal',
    name: 'Terminal Północny',
    w,
    d,
    blocks,
    ladders,
    starts: [starts(-1), starts(1)],
    sites: [at(-73, 0), at(73, 0)],
    captives: [at(-73, 0), at(73, 0)],
    rescue: at(0, 100),
  }
}
