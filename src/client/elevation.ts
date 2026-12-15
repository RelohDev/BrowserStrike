import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'
import { randomGenerator } from '../shared/rules.ts'

// A repeating elevation of the buildings across the narrow service road.
// The upper part stays transparent. Panoramic sky, roofs and utility wires
// are sampled at three different distances by the clerestory material.
export function elevation(scene: Scene, night: boolean) {
  const tex = new DynamicTexture('service road', { width: 3072, height: 896 }, scene, true)
  const c = tex.getContext() as CanvasRenderingContext2D
  const rand = randomGenerator(27044)
  c.scale(32, -32)
  c.translate(0, -28)
  const coal = night ? '#111e32' : '#484e53',
    iron = night ? '#334767' : '#777979',
    light = night ? '#55718c' : '#b9b1a3'
  const brick = night ? '#29354a' : '#955f4b'
  function box(colour: string | CanvasGradient, x: number, y: number, w: number, h: number) {
    c.fillStyle = colour
    c.fillRect(x, y, w, h)
  }
  function line(colour: string, x: number, y: number, u: number, v: number, t: number) {
    c.strokeStyle = colour
    c.lineWidth = t
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function shed(x: number, y: number, w: number) {
    box(brick, x, 0, w, y)
    for (let j = 0; j < y / 0.15 - 1; j++) {
      const colour = j % 2 ? 'rgba(246,202,165,.16)' : 'rgba(55,30,20,.17)'
      for (let i = 0; i < w - 0.33; i += 0.37)
        if (rand() > 0.74) box(colour, x + i + (j % 2) * 0.1, j * 0.15, 0.32, 0.117)
    }
    const bays = Math.floor(w / 3.3),
      b = w / bays
    for (let j = 0; j < bays; j++) {
      const u = x + b * j
      box('rgba(10,17,19,.3)', u + 0.098, 0, 0.24, y)
      box(brick, u, 0, 0.26, y)
      box('rgba(255,244,238,.18)', u + 0.008, 0, 0.089, y)
      const width = b - 0.97
      const glass = c.createLinearGradient(0, y - 0.84, 0, y - 3.5)
      const on = rand() < 0.4 && night
      glass.addColorStop(0, on ? '#ffc980' : light)
      glass.addColorStop(1, on ? '#905235' : coal)
      box(coal, u + 0.5, y - 3.72, width + 0.16, 3.21)
      box(glass, u + 0.58, y - 3.62, width, 2.96)
      for (let k = 1; k <= 5; k++) box(coal, u + 0.58 + (k * width) / 6, y - 3.62, 0.052, 2.96)
      for (let k = 1; k < 5; k++) box(coal, u + 0.58, y - 3.62 + k * 0.592, width, k === 3 ? 0.102 : 0.044)
      box(iron, u + 0.45, y - 3.82, width + 0.26, 0.12)
      if (j % 3 === 0) {
        const h = 0.98 + rand() * 0.45
        box(iron, u + 0.62, y, 0.9, h)
        box(coal, u + 0.62, y, 0.21, h)
        for (let l = 0; l < 4; l++) box(coal, u + 0.658, y + h - 0.15 - l * 0.098, 0.831, 0.05)
        box(coal, u + 0.46, y + h, 1.22, 0.13)
        box(light, u + 0.47, y + h + 0.13, 1.14, 0.044)
      }
    }
    box(coal, x, y - 0.25, w, 0.32)
    box(iron, x, y + 0.07, w, 0.06)
  }
  function stack(x: number, y: number, r: number) {
    c.save()
    c.beginPath()
    c.moveTo(x - r * 1.46, 0)
    c.lineTo(x - r, y)
    c.lineTo(x + r, y)
    c.lineTo(x + r * 1.46, 0)
    c.closePath()
    c.clip()
    const gradient = c.createLinearGradient(x - r, 0, x + r, 0)
    gradient.addColorStop(0, coal)
    gradient.addColorStop(0.64, brick)
    gradient.addColorStop(1, night ? '#374963' : '#df9f70')
    box(gradient, x - 2 * r, 0, r * 4, y)
    for (let j = 0; j < y / 0.106; j++)
      for (let k = 0; k < 8; k++)
        box(
          rand() < 0.43 ? 'rgba(248,191,145,.13)' : 'rgba(29,13,8,.15)',
          x + (rand() - 0.5) * r * 3,
          j * 0.106,
          0.224,
          0.072,
        )
    for (let h = y - 0.31; h > 0; h -= 1.55) box(coal, x - r * 1.5, h, r * 3, 0.085)
    c.restore()
    box(coal, x - r * 1.08, y - 0.04, 2.16 * r, 0.27)
    box(iron, x - r * 1.1, y + 0.14, 2.2 * r, 0.11)
    // Maintenance walkway and ladder.
    for (const s of [-1, 1]) box(coal, x - r * 1.16 + s * 0.169, 3, 0.047, y - 3)
    for (let j = 6; j < y; j += 0.26) box(iron, x - r * 1.16 - 0.17, j, 0.37, 0.025)
    box(coal, x - r - 0.51, y - 1.6, 2 * r + 1, 0.13)
    box(iron, x - r - 0.51, y - 0.63, 2 * r + 1, 0.045)
    for (let j = 0; j < 6; j++) box(coal, x - r - 0.5 + (j * (2 * r + 1)) / 5, y - 1.59, 0.04, 0.96)
  }
  function poplar(x: number, y: number, width: number) {
    line(coal, x, 1, x, y, 0.148)
    const shades = night
      ? ['#172236', '#1e3341', '#2c4052', '#3b505e']
      : ['#464634', '#5b6337', '#838343', '#b1a448']
    for (let i = 0; i < 130; i++) {
      const t = rand(),
        extent = width * (0.32 + 0.68 * rand()) * Math.pow(Math.sin(Math.PI * t), 0.55)
      const dx = extent * (rand() < 0.5 ? -1 : 1)
      const z = 4 + (y - 4) * t
      line(coal, x, z - 2.24, x + dx, z, 0.041)
      for (let k = 0; k < 27; k++) {
        const a = rand() - 0.5,
          b = rand() - 0.5
        const hue = Math.floor(Math.min(3.9, rand() * 2.9 + Math.max(0, (dx * 1.4) / width)))
        box(shades[hue], x + dx + a * 0.76, z + b * 1.4, 0.046 + 0.148 * rand(), 0.133 + 0.24 * rand())
      }
    }
  }
  stack(13, 23.8, 1.03)
  stack(82, 17.4, 0.63)
  stack(84, 17.4, 0.63)
  shed(0, 8.52, 20)
  shed(20, 6.17, 21)
  shed(41, 11.44, 15)
  shed(56, 7.36, 11)
  shed(67, 9.34, 14)
  shed(81, 8.52, 15)
  // Back row rises above the ridgeline. A stairwell and clerestory are
  // still lit during second shift.
  for (const [x, y, w] of [
    [4, 15.2, 9],
    [26, 12.4, 8],
    [42, 15.3, 12],
    [71, 13.3, 10],
    [85, 14.4, 7],
  ]) {
    const base = x < 20 ? 8.52 : x < 40 ? 6.17 : x < 56 ? 11.44 : x < 81 ? 9.34 : 8.52
    box(brick, x, base, w, y - base)
    for (let i = 0; i < Math.floor(w / 2); i++) {
      const left = x + 0.4 + 2 * i
      const on = night && (i + Math.round(x)) % 4 !== 1
      box(coal, left - 0.1, y - 2.74, 1.7, 2.14)
      const glow = c.createLinearGradient(0, y - 0.67, 0, y - 2.6)
      glow.addColorStop(0, on ? '#ffcd77' : light)
      glow.addColorStop(1, on ? '#c16f30' : coal)
      box(glow, left, y - 2.64, 1.51, 1.93)
      for (let j = 1; j <= 2; j++) box(coal, left + 0.5 * j, y - 2.64, 0.047, 1.93)
      for (let j = 1; j <= 4; j++) box(coal, left, y - 2.64 + 0.39 * j, 1.51, 0.045)
      box(coal, left - 0.12, y - 2.74, 1.77, 0.112)
      box(iron, left - 0.1, y - 2.69, 1.74, 0.052)
    }
    box(coal, x - 0.21, y - 0.18, w + 0.42, 0.29)
    box(iron, x - 0.21, y + 0.11, w + 0.42, 0.057)
    box(coal, x + 0.4, y, 0.13, 1.19)
    box(coal, x + w - 0.6, y, 0.13, 1.19)
    box(iron, x + 0.4, y + 1.1, w - 1, 0.068)
    box(iron, x + 0.4, y + 0.58, w - 1, 0.062)
    for (let j = 2; j < w - 1; j += 2) box(iron, x + j, y, 0.058, 1.13)
  }
  for (const x of [25, 31, 43, 51, 71]) {
    const h = x < 40 ? 8.05 : x < 58 ? 13.5 : 11.83
    line(coal, x, h - 0.79, x, h + 3.46, 0.06)
    for (let i = 0; i < 3; i++)
      line(iron, x - 1.25 + i * 0.23, h + 2.6 - i * 0.91, x + 1.32 - i * 0.21, h + 2.6 - i * 0.91, 0.06)
  }
  for (const [x, h, r] of [
    [5, 14, 1.76],
    [22, 16, 2.11],
    [27, 14, 1.83],
    [39, 18, 2.41],
    [60, 13, 2.7],
    [64, 14, 1.65],
    [90, 12, 2.42],
  ])
    poplar(x, h, r)
  c.resetTransform()
  tex.update()
  tex.wrapV = DynamicTexture.CLAMP_ADDRESSMODE
  tex.wrapU = DynamicTexture.WRAP_ADDRESSMODE
  tex.anisotropicFilteringLevel = 4
  return tex
}
