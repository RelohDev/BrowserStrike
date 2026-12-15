import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { type Level, type Vec } from '../shared/level.ts'
import { stairRun } from '../shared/stairs.ts'
import { randomGenerator } from '../shared/rules.ts'
import { type Art } from './art.ts'
import { Batch } from './portGeometry.ts'
import { yardPaint } from './portPaint.ts'
import { portSky } from './portSky.ts'

const amber = '#ffac21',
  steel = '#384752',
  trim = '#909c9c',
  carbon = '#1e2c36',
  paint = '#f0e2c2'
const palette = ['#ab4932', '#567887', '#147683', '#d27f39', '#375568', '#a7b3ad', '#436c9c']
export function terminalArt(a: Art, level: Level, night: boolean, sun: DirectionalLight) {
  const scene = a.scene,
    rand = randomGenerator(67)
  const sky = portSky(scene, night)
  const m = yardPaint(a, night)
  const frame = new Batch(),
    concrete = new Batch(),
    lines = new Batch(),
    iron = new Batch(),
    light = new Batch(),
    panels = new Batch(),
    ends = new Batch(),
    crates = new Batch(),
    flood = new Batch(),
    boards = m.signs.map(() => new Batch())
  const panes = new Map<number, Mesh>()
  const blocks = level.blocks
  function sign(i: number, x: number, y: number, z: number, w: number, h: number, k: number) {
    boards[i].face('#fffefd', x, y, z, new Vector3(-k * w, 0, 0), new Vector3(0, h, 0))
  }
  function striped(x: number, y: number, z: number, width: number) {
    frame.box(carbon, x, y, z, width, 0.22, 0.21)
    for (let i = 0; i < width - 0.34; i += 0.56)
      frame.beam(amber, x - width / 2 + i, y - 0.067, z, x - width / 2 + i + 0.22, y + 0.067, z, 0.234)
  }
  function lane(x: number, z: number, w: number, d: number, tint = paint) {
    lines.flat(tint, x, 0.016, z, w, d)
  }
  for (const b of blocks) {
    const { x, y, z, w, h, d } = b
    const base = y - h / 2,
      top = y + h / 2
    switch (b.kind) {
      case 'floor':
        concrete.flat(night ? '#828c98' : '#a4a8a8', x, top, z, w, d, 6)
        break
      case 'platform':
        iron.box('#eaebea', x, y, z, w, h, d, 2)
        for (const k of [-1, 1]) {
          frame.box(steel, x, y - 0.22, z + k * (d / 2 - 0.24), w, 0.44, 0.27)
          frame.box(amber, x, y + 0.095, z + (k * d) / 2, w, 0.09, 0.04)
          lines.flat(amber, x, top + 0.011, z + k * (d / 2 - 0.19), w, 0.09)
          frame.box(steel, x + (k * w) / 2, y - 0.1, z, 0.1, 0.4, d)
        }
        for (let i = 1; i < w; i += 3) frame.box(steel, x - w / 2 + i, y - 0.21, z, 0.24, 0.14, d - 0.28)
        break
      case 'gate': {
        const color = x < 0 ? '#ab5834' : '#23728b'
        frame.box(steel, x, y, z, w, h, d)
        frame.box(color, x, y, z, w + 0.08, 1.52, d + 0.08)
        frame.box(steel, x, top + 0.112, z, w + 0.46, 0.22, d + 0.46)
        for (const k of [-1, 1]) {
          sign(x < 0 ? 10 : 9, x, y, z + k * (d * 0.5 + 0.09), 10, 1.42, k)
          frame.box(trim, x, top + 0.55, z + k * 5, 12, 1, 3)
          for (let t = -5; t <= 5; t += 0.5) frame.box(steel, x + t, top + 1.1, z + k * 5, 0.29, 0.12, 3)
          frame.box(carbon, x + k * (w * 0.5 - 0.25), y, z, 0.27, 0.68, d + 0.24)
          for (let i = 1; i < d - 1; i += 2)
            frame.box(
              night ? '#c69860' : '#8fa6ac',
              x + k * (w * 0.5 + 0.06),
              y,
              z + i - d / 2,
              0.08,
              0.72,
              1.76,
            )
        }
        for (let i = -d * 0.5 + 1; i < d * 0.5; i += 6) {
          frame.box(steel, x, base - 0.29, z + i, w, 0.58, 0.25)
          for (const k of [-1, 1]) light.box('#ffedc8', x + k * 6, base - 0.65, z + i, 4, 0.18, 0.21)
        }
        if (night) flood.flat('#ffefd1', x, 0.029, z, w * 1.3, d * 1.3)
        break
      }
      case 'glass': {
        const pane = a.box(m.glass, x, y, z, w, h, d)
        pane.name = 'pane ' + b.pane
        panes.set(b.pane!, pane)
        frame.box(steel, x, top + 0.07, z, w + 0.14, 0.14, d + 0.14)
        light.box('#bce6f8', x, top - 0.03, z, w + 0.012, 0.033, d + 0.012)
        break
      }
      case 'roll':
        concrete.box('#dedbcf', x, y, z, w, h, d, 6)
        for (let i = 0; i <= h; i += 2) frame.box(i === h ? amber : steel, x, i, z, w + 0.1, 0.24, d + 0.1)
        frame.box(steel, x, top + 0.45, z, 3, 0.9, 3)
        break
      case 'press': {
        const along = d > w
        for (let j = 0; j < Math.round(h / 2.8); j++) {
          const cy = base + j * 2.8 + 1.4
          const color = palette[Math.floor(rand() * palette.length)]
          if (cy + 1.41 >= top) {
            iron.flat(color, x, top + 0.018, z, w - 0.19, d - 0.19, 3.6)
            for (const k of [-1, 1])
              for (const q of [-1, 1])
                frame.box(
                  trim,
                  x + k * (w / 2 - 0.095),
                  top + 0.015,
                  z + q * (d / 2 - 0.095),
                  0.18,
                  0.05,
                  0.18,
                )
          }
          for (const k of [-1, 1]) {
            ;(along ? ends : panels).face(
              color,
              x,
              cy,
              z + (k * d) / 2,
              new Vector3(-k * w, 0, 0),
              new Vector3(0, 2.8, 0),
            )
            ;(along ? panels : ends).face(
              color,
              x + (k * w) / 2,
              cy,
              z,
              new Vector3(0, 0, k * d),
              new Vector3(0, 2.8, 0),
            )
            frame.box(color, x, cy + 1.33 * k, z, w + 0.04, 0.14, d + 0.04)
            for (const q of [-1, 1])
              frame.box(steel, x + k * (w / 2 - 0.046), cy, z + q * (d / 2 - 0.046), 0.113, 2.72, 0.113)
          }
        }
        break
      }
      case 'stairs': {
        const run = stairRun(b)
        if (run) {
          for (const k of [-1, 1]) {
            const sx = x + k * (w / 2 - 0.08)
            for (let j = 1; j <= run.count; j += 6) {
              const sy = j * h
              frame.box(steel, sx, sy + 0.52, z + run.dir * (j - 1) * d, 0.058, 1.04, 0.058)
            }
            for (const rise of [0.48, 1.02])
              frame.beam(
                amber,
                sx,
                rise + h,
                z,
                sx,
                rise + run.count * h,
                z + (run.count - 1) * run.dir * d,
                0.062,
              )
          }
        }
        iron.box('#ffffff', x, y, z, w, h, d, 1.5)
        for (const k of [-1, 1]) lines.flat(amber, x + k * (w / 2 - 0.21), h + 0.009, z, 0.24, d - 0.05)
        lines.flat(trim, x, h + 0.008, z, w - 0.79, 0.04)
        break
      }
      case 'box': {
        crates.box('#e0d7c6', x, y, z, w, h, d)
        for (const k of [-1, 1]) {
          frame.box('#553d2a', x, y + k * (h / 2 - 0.06), z, w + 0.029, 0.076, d + 0.03)
          frame.box(steel, x + k * w * 0.3, y, z, 0.057, h + 0.028, d + 0.035)
        }
        break
      }
      default:
        concrete.box('#c3c4bc', x, y, z, w, h, d, 4)
        if (Math.max(w, d) > 200) {
          frame.box(steel, x, top, z, w + 0.08, 0.28, d + 0.08)
          for (let t = -Math.max(w, d) / 2 + 1; t < Math.max(w, d) / 2; t += 6)
            frame.box(steel, w > d ? t : x, y, d > w ? t : z, w > d ? 0.18 : 0.6, h, w > d ? 0.6 : 0.18)
        } else if (w < 0.3) {
          frame.box(steel, x, y, z, w + 0.016, h, d + 0.016)
          frame.box(amber, x, base + 1.28, z, w + 0.024, 0.21, d + 0.024)
        } else if (h >= 3) {
          frame.box(steel, x, base + 0.31, z, w + 0.08, 0.62, d + 0.08)
          frame.box(amber, x, base + 1.38, z, w + 0.018, 0.16, d + 0.018)
          frame.box(steel, x, top - 0.25, z, w + 0.16, 0.5, d + 0.16)
        }
    }
  }
  for (const l of level.ladders!) {
    const z = l.z - l.dir * 0.11
    for (const k of [-1, 1]) {
      const x = l.x + k * 0.49
      frame.box(amber, x, l.top / 2 + 0.43, z, 0.084, l.top + 0.86, 0.098)
      frame.box(carbon, x, l.top + 0.5, z, 0.091, 0.54, 0.11)
      light.box('#ffdd81', x, l.top + 0.81, z, 0.11, 0.08, 0.12)
      for (let y = 0.32; y < l.top; y += 1.44) frame.box(steel, x, y, z + l.dir * 0.085, 0.15, 0.096, 0.23)
    }
    for (let y = 0.31; y <= l.top + 0.15; y += 0.36) frame.box(trim, l.x, y, z, 1.02, 0.051, 0.081)
    for (const k of [-1, 1]) lane(l.x + k * 0.73, z - l.dir * 0.65, 0.1, 1.24, amber)
  }
  // Wayfinding is aligned to the actual goals, regardless of starting side.
  for (const k of [-1, 1]) {
    for (const x of [-73, 73]) {
      sign(x < 0 ? 0 : 1, x, 5.08, k * 5.09, 3.8, 3.24, k)
      frame.box(steel, x, 5.08, k * 5.024, 3.88, 3.32, 0.095)
      lane(x, k * 3.1, 7, 0.14, amber)
      lane(x + k * 3.44, 0, 0.14, 6.1, amber)
    }
    for (const x of [-5.66, 5.66]) {
      frame.box(steel, x, 3.62, k * 89, 4.42, 1.13, 0.18)
      sign(k < 0 ? 7 : 8, x, 3.62, k * 89.1, 4.37, 1.1, k)
    }
    for (const x of [-1, 1]) {
      lane(x * 1.31, k * 94, 0.11, 4, amber)
      for (let i = 0; i < 4; i++) lane(x * (1.56 + i * 0.48), k * 91, 0.21, 1.32, amber)
    }
    for (let i = 0; i < 9; i++) {
      lane(0, k * (91.8 + i * 0.18), 0.18 + i * 0.12, 0.147, amber)
    }
    lane(0, k * 94.27, 0.41, 2.1, amber)
    frame.box(steel, 0, 8.86, k * 83, 10.5, 1.99, 0.19)
    for (const j of [-1, 1]) {
      // Steel portals over the dispatch windows.
      frame.box(steel, 0, 7.77, k * 83 + j * 0.26, 14, 0.34, 0.23)
      frame.box(steel, j * 5, 8.35, k * 83, 0.14, 1.45, 0.14)

      sign(6, 0, 8.86, k * 83 + j * 0.11, 10.46, 1.96, j)
      striped(j * 2.06, 4.02, k * 89, 2.52)
      for (let i = 0; i < 4; i++) frame.box(steel, j * (6.47 + i * 2.2), 4.85, k * 77, 0.1, 1.1, 0.1)
      frame.box(amber, j * 9.77, 5.4, k * 77, 6.74, 0.083, 0.086)
      const id = (k < 0 ? 2 : 4) + (j < 0 ? 0 : 1)
      frame.box(steel, j * 115, 6.43, k * 36, 4, 3.62, 0.24)
      sign(id, j * 115, 6.43, k * 35.86, 3.94, 3.5, -k)
      frame.box(amber, j * 115, 12.12, k * 43, 13, 0.46, 0.54)
      for (const x of [110.88, 123.12]) frame.box(steel, j * x, 10.3, k * 43, 0.28, 3.51, 0.3)
      for (const x of [25, 48, 61, 83]) light.box('#ffe7b0', j * x, 3.47, k * 3.17, 1.02, 0.14, 0.12)
    }
    // Painted traffic lanes, edge lines and loading bays.
    for (const x of [-74, -19, 19, 74]) {
      lane(x + k * 3.6, 0, 0.09, 243, amber)
      if (k > 0) for (let i = -121; i < 123; i += 6) lane(x, i, 0.14, 2)
    }
    for (let i = -148; i < 149; i += 7) lane(i, k * 99, 2, 0.14)
    lane(0, k * 96, 298, 0.105)
    for (const x of [-11, 11]) for (let i = 0; i < 9; i++) lane(x - 2 + i * 0.5, k * 100.2, 0.25, 1.85, amber)
    lane(k * 2.36, 103, 0.105, 9, amber)
    lane(k * 2.36, -103, 0.105, 9, amber)
    for (let i = 0; i < 5; i++)
      for (const j of [-1, 1]) {
        const x = j * 138,
          z = k * (i * 23 + 10)
        lane(x, z, 24, 0.13, amber)
        lane(x + j * 12, z, 0.13, 21, amber)
      }
  }
  // Gantries stand beyond the fence. The overhead boom, carriers and
  // suspension cables remain above the playable volume, including towers.
  for (const side of [-1, 1]) {
    for (const z of [-83, 0, 83]) {
      const x = side * 169,
        boom = '#d35a2b',
        level = z === 0 ? 37 : 30
      for (const k of [-1, 1]) {
        for (const j of [-1, 1]) {
          frame.beam(boom, x + j * 10, 0, z + k * 15, x + j * 3, level, z + k * 4, 2.1)
          frame.beam(boom, x + j * 3, level, z + k * 4, x, level + 16, z + k * 3, 1.12)
          for (const t of [27, 61])
            frame.beam(steel, x, level + 16, z + k * 3, x + side * j * t, level + 2, z + k * 3, 0.21)
        }
        for (const h of [0, 3]) frame.box(boom, x - side * 14, level + h, z + k * 4, 154, 1.25, 1.08)
        for (let i = 0; i < 31; i++)
          frame.beam(
            boom,
            x + side * (61 - 5 * i),
            level,
            z + k * 4,
            x + side * (56 - 5 * i),
            level + 3,
            z + k * 4,
            0.44,
          )
        frame.box(steel, x - side * 56, level - 0.74, z + k * 3, 8, 2, 4)
        frame.box(carbon, x - side * 56, level - 6, z + k * 2, 0.13, 12, 0.13)
        light.box('#ff5a27', x, level + 16, z + k * 3, 0.68, 0.68, 0.68)
      }
      frame.box(amber, x - side * 56, level - 12, z, 3, 1, 7)
      frame.box(boom, x - side * 38, level - 2.6, z, 6, 5.3, 7.4)
      frame.box(steel, x - side * 38, level - 2.42, z, 6.13, 2.3, 7.6)
      sign(6, x - side * 12, level + 1.47, z + 4.67, 18, 4, 1)
      sign(6, x - side * 12, level + 1.47, z - 4.67, 18, 4, -1)
    }
    for (let t = -194; t < 200; t += 17) {
      const h = 7 + rand() * 22
      frame.box('#506578', t, h / 2, side * (175 + rand() * 55), 17, h, 24)
      if (rand() > 0.51)
        for (let n = 0; n < 6; n++) frame.box(n % 2 ? trim : '#ba664c', t, h + n * 4, side * 190, 2, 4, 2)
      frame.box('#415569', side * 212, h * 0.4, t, 32, h * 0.8, 21)
    }
    for (const k of [-1, 1])
      for (const x of [14, 48, 83]) {
        const z = side * (x === 14 ? 78 : 3.9)
        frame.box(steel, k * x, 6.55, z, 0.21, 13.1, 0.21)
        frame.box(steel, k * x, 12.87, z, 3.25, 0.84, 0.32)
        for (const j of [-1, 0, 1]) light.box('#ffefd1', k * x + j, 12.87, z, 0.9, 0.71, 0.39)
        if (night) flood.flat('#ffefd1', k * x, 0.026, z + side * 7, 27, 26)
      }
  }
  concrete.flush(scene, m.concrete)
  iron.flush(scene, m.ramp)
  panels.flush(scene, m.cargo)
  ends.flush(scene, m.doors)
  crates.flush(scene, m.boxes)
  frame.flush(scene, a.mat('structural steel'))
  lines.flush(scene, a.mat('paint'), false)
  const lamp = a.mat('work lights', night ? 1.38 : 0.44)
  lamp.disableLighting = true
  light.flush(scene, lamp, false)
  flood.flush(scene, m.pool, false)
  boards.forEach((v, i) => v.flush(scene, m.signs[i], false))
  let previous = ''
  return (time: number, broken: readonly number[], eye: Vec) => {
    sky(time)
    const key = broken.join(',')
    if (key !== previous) {
      previous = key
      for (const [id, pane] of panes) pane.setEnabled(!broken.includes(id))
      level.blocks = blocks.filter((b) => b.pane === undefined || !broken.includes(b.pane))
    }

    sun.position.x = Math.round(eye.x / 4) * 4 + 58
    sun.position.z = Math.round(eye.z / 4) * 4 - 35
  }
}
