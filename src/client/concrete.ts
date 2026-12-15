import type { Level } from '../shared/level.ts'
import { randomGenerator } from '../shared/rules.ts'

// Both passes draw the exact same paths in metres. Blue carries the
// metallic multiplier and green carries roughness on the material pass.
export function concrete(c: CanvasRenderingContext2D, s: number, level: Level, mask = false) {
  const rand = randomGenerator(38041)
  c.save()
  if (mask) {
    c.fillStyle = '#ffaece'
    c.fillRect(0, 0, s, s)
  }
  c.translate(s * 0.5, s * 0.5)
  c.scale(s / level.w, s / level.d)
  const paint = (color: string, roughness: number, metal = 220) => {
    c.fillStyle = c.strokeStyle = mask ? 'rgb(255,' + roughness + ',' + metal + ')' : color
  }
  // Old repair lines with one light broken edge, branching at slab joints.
  for (let i = 0; i < (level.w * level.d) / 17; i++) {
    const x = (rand() - 0.5) * level.w,
      y = (rand() - 0.5) * level.d
    const a = rand() * Math.PI * 2
    c.save()
    c.translate(x, y)
    c.rotate(a)
    c.beginPath()
    c.moveTo(0, 0)
    let u = 0,
      v = 0
    for (let k = 0; k < 11; k++) {
      u += 0.09 + rand() * 0.16
      v += rand() * 0.13 - 0.065
      c.lineTo(u, v)
      if (k === 6) {
        c.lineTo(u + 0.23, v + 0.12)
        c.lineTo(u + 0.29, v + 0.23)
        c.moveTo(u, v)
      }
    }
    c.globalAlpha = 0.18 + rand() * 0.21
    c.lineWidth = 0.016 + rand() * 0.028
    paint('#151c1c', 246, 90)
    c.stroke()
    c.translate(0.01, 0.036)
    c.globalAlpha = 0.13
    paint('#eadaba', 225, 120)
    c.stroke()
    c.restore()
  }
  for (const b of level.blocks) {
    if (b.kind !== 'press') continue
    c.save()
    c.translate(b.x, -b.z)
    // Wheels polish separate narrow tracks in the heavily used lanes.
    c.globalAlpha = 0.14
    paint('#191a19', 68, 248)
    for (const dir of [-1, 1]) {
      const z = dir * (b.d * 0.5 + 1.68)
      for (const wheel of [-1, 1]) {
        for (let lane = 0; lane < 2; lane++) {
          c.beginPath()
          const drift = wheel * 0.454 + lane * 0.084
          c.moveTo(-b.w * 0.5 - 3, z + drift + dir * 2.7)
          c.bezierCurveTo(
            -b.w * 0.5 - 1,
            z + drift - 0.12,
            -b.w * 0.5 + 0.32,
            z + drift,
            b.w * 0.46,
            z + drift - 0.11,
          )
          c.lineWidth = lane ? 0.036 : 0.096
          c.stroke()
        }
      }
      paint('#dda94d', 222, 125)
      c.globalAlpha = 0.67
      for (let x = -b.w * 0.5 - 0.17; x < b.w * 0.5 + 0.2;) {
        const length = Math.min(b.w * 0.5 + 0.2 - x, 0.12 + rand() * 0.86)
        c.fillRect(x, dir * (b.d * 0.5 + 0.58) - 0.044, length, 0.088)
        x += length + rand() * 0.041
      }
      // Narrow patches of old sealant, polished by traffic and irregular at the rim.
      for (let q = 0; q < Math.ceil(b.w * 0.38); q++) {
        const x = (rand() - 0.5) * b.w,
          y = dir * (b.d * 0.5 + rand() * 0.4 - 0.09)
        const minor = 0.22 + rand() * 0.54,
          major = 0.28 + rand() * 0.93
        const phase = rand() * 6.28
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          for (let k = 0; k < 49; k++) {
            const angle = (k / 48) * 2 * Math.PI
            const r =
              (1 - 0.099 * j) *
              (0.84 + 0.11 * Math.cos(3 * angle + phase) + 0.1 * Math.cos(5 * angle) + 0.13 * rand())
            c.lineTo(x + Math.cos(angle) * major * r, y + Math.sin(angle) * minor * r)
          }
          c.closePath()
          paint('#1b1a13', 44, 253)
          c.globalAlpha = mask ? 0.3 : 0.105
          c.fill()
        }
      }
    }
    c.restore()
  }
  c.restore()
}
