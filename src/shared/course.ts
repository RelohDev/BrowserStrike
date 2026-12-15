import { distance, point, type Vec } from './level.ts'
import { HZ, type Body } from './rules.ts'

export type Task = 'climb' | 'slide' | 'turn' | 'jump' | 'finish'
export type Gate = Vec & { action: Task; radius: number; name: string }
const gate = (name: string, action: Task, x: number, z: number, radius: number, y = 0): Gate => ({
  ...point(x, z, y),
  radius,
  action,
  name,
})
export const track = [
  gate('Ładunek', 'climb', 5.7, -9.6, 1.04, 1.4),
  gate('Mokra posadzka', 'slide', 4.91, -3.22, 1.76),
  gate('Za maszyną', 'turn', 2.92, 5.1, 1.38),
  gate('Skład papieru', 'turn', -5.67, 6.83, 1.17),
  gate('Magazyn', 'climb', -6, 10.48, 1.12, 1.4),
  gate('Rozlewisko', 'jump', -5.12, 3, 1.68),
  gate('Powrót', 'turn', -4.18, -5.7, 1.37),
  gate('Meta', 'finish', -3.1, -13.45, 1.58),
] as const
export const timeLimit = 90 * HZ
export const gridPosition = (id: number) => point(id ? 6.24 : 5.16, -15.53, 0.012)

export type Race = { splits: [number[], number[]]; elapsed: number }
export const newRace = (): Race => ({ splits: [[], []], elapsed: 0 })

export function passed(p: Body, g: Gate) {
  if (p.climb || distance(p, g) > g.radius) return false
  if (g.action === 'jump') return !p.ground && p.y - g.y > 0.22
  if (!p.ground || Math.abs(p.y - g.y) > 0.1) return false
  if (g.action === 'slide') return p.slide > 0
  return true
}

export function record(r: Race, id: number, p: Body) {
  const marks = r.splits[id]
  const g = track[marks.length]
  if (!g || !passed(p, g)) return false
  marks.push(r.elapsed)
  return true
}

export function stopwatch(ticks: number) {
  const centiseconds = Math.round((Math.abs(ticks) * 100) / HZ)
  const digits = (i: number) => String(i).padStart(2, '0')
  return (
    Math.floor(centiseconds / 6000) +
    ':' +
    digits(Math.floor(centiseconds / 100) % 60) +
    ',' +
    digits(centiseconds % 100)
  )
}
