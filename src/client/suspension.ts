import { clamp, type Level, type Vec } from '../shared/level.ts'
import type { Body } from '../shared/rules.ts'

export const signs = {
  press: ['DRUK', '#0b5660'],
  office: ['BIURO  /  MOST', '#1d5266'],
  link: ['MOST', '#15516a'],
  dispatch: ['EKSPEDYCJA', '#a3401c'],
  store: ['MAGAZYN', '#365845'],
  west: ['T   /   01', '#214661'],
  east: ['CT   /   02', '#ab4522'],
}
export type Mark = keyof typeof signs
export type Panel = Vec & { mark: Mark; width: number; pivot: number }
export function overhead(level: Level) {
  const list: Panel[] = []
  if (!level.id.startsWith('drukarnia') || !level.rooms?.length) return list
  const [main, hall] = level.rooms
  const push = (mark: Mark, x: number, z: number, y: number, width: number) => {
    list.push({ mark, x, z, y, width, pivot: main.ceiling - 1.26 })
  }
  push('press', main.x, -main.d * (hall ? 0.204 : 0.25), 5.32, 4.7)
  const office = level.rooms.find((r) => r.name === 'Biuro mistrza')
  const gallery = level.rooms.find((r) => r.name === 'Galeria')
  if (!hall || !gallery || !office) return list
  for (const dir of [-1, 1]) {
    // Beyond the low mezzanine roofs. Leave room for a full jump on the landing.
    push('office', office.x, office.z + dir * 4.49, 6.32, 5.6)
    push('link', gallery.x, gallery.z + dir * 4.49, 6.32, 3.84)
  }
  push('dispatch', hall.x, hall.z - 4.1, 5.45, 7.2)
  push('store', main.x - main.w * 0.34, -main.d * 0.32, 6.38, 5.5)
  for (const dir of [-1, 1]) push(dir > 0 ? 'east' : 'west', main.x, dir * (main.d * 0.5 - 8.25), 4.98, 4.56)
  return list
}

// Both rods are pinned to one crossbar and rigidly attached to the frame.
// Solve the rotation of the assembly about that axis in fixed time steps.
// Keep it cosmetic and local, so movement cannot reveal another player.
const dt = 1 / 120
export const stopAngle = 0.058
export class Suspension {
  angle = 0
  speed = 0
  private lag = 0
  private time = 0
  private land = 0
  private readonly radius: number
  private readonly phase: number
  private readonly board: Panel
  constructor(board: Panel) {
    this.board = board
    const l = board.pivot - board.y
    this.radius = l + (1.08 ** 2 + 0.16 ** 2) / (12 * l)
    this.phase = board.x * 0.67 + board.z * 1.7
  }
  advance(elapsed: number, player?: Body, ventilation = 1) {
    if (elapsed <= 0) return
    this.lag += Math.min(0.125, elapsed)
    let wake = 0
    if (player) {
      const b = this.board,
        dx = Math.max(0, Math.abs(player.x - b.x) - b.width * 0.5)
      const dz = player.z - b.z,
        dy = Math.max(0, b.y - player.y - 1.8)
      const falloff = Math.max(0, 1 - (dx * dx + dz * dz + dy * dy) / 8)
      if (falloff > 0) {
        wake = -player.vz * falloff * 0.15
        if (player.ground && player.land > this.land) {
          const kick = Math.min(8, player.impact) * falloff * 0.017
          this.speed += kick * clamp(dz - player.vz * 0.3, -1, 1)
        }
      }
      this.land = player.land
    }
    while (this.lag + 1e-10 >= dt) {
      this.lag -= dt
      this.time += dt
      const t = this.time,
        p = this.phase
      const breeze =
        0.049 * Math.sin(1.46 * t + p) + 0.028 * Math.cos(2.27 * t - p) + 0.025 * Math.sin(0.63 * t + 2 * p)
      const drive = (breeze * ventilation + wake) * Math.cos(this.angle)
      const drag = (0.92 + Math.abs(this.speed) * 1.5) * this.speed
      this.speed += dt * ((drive - 9.81 * Math.sin(this.angle)) / this.radius - drag)
      this.angle += dt * this.speed
      if (Math.abs(this.angle) > stopAngle) {
        this.angle = clamp(this.angle, -stopAngle, stopAngle)
        this.speed *= -0.12
      }
    }
  }
}
