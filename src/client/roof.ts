import type { Level, Vec } from '../shared/level.ts'
import { clamp } from '../shared/level.ts'
import { randomGenerator } from '../shared/rules.ts'

// A loop of low wind in the shell and individually damped taps on the
// metal roof. Ring tails wrap back around, keeping the loop seamless.
export function roofRain(rate: number, channel: number, seconds = 6.7) {
  const n = Math.round(rate * seconds)
  const data = new Float32Array(n)
  const rand = randomGenerator(653 + channel * 25)
  let current = 0,
    air = 0
  for (let i = 0; i < n; i++) {
    const noise = rand() * 2 - 1
    current += (noise - current) * 0.016
    air += (noise - air) * 0.43
    const t = (i / n) * Math.PI * 2
    data[i] = (current * 0.86 + air * 0.115) * (0.89 + 0.08 * Math.sin(2 * t + 0.45) + 0.03 * Math.sin(t * 7))
  }
  for (let i = 0; i < seconds * 178; i++) {
    const at = Math.floor(n * rand()),
      duration = rate * (0.012 + rand() ** 3 * 0.068)
    const hz = 610 + rand() ** 1.5 * 3500
    const gain = 0.021 + rand() ** 4 * 0.187
    for (let k = 0; k < duration; k++) {
      const bend = (k / rate) * hz * 6.2831853 * (1 + (0.024 * k) / duration)
      const tap = 0.38 * Math.sin(bend) + 0.17 * Math.sin(bend * 1.72) + 0.45 * (rand() * 2 - 1)
      data[(at + k) % n] += gain * tap * (1 - k / duration) ** 4 * Math.min(1, k / (0.001 * rate))
    }
  }
  return data
}

export function throughRoof(level: Level, p: Vec) {
  const bridge = level.rooms?.find((room) => room.name === 'Most szklany')
  const near = bridge
    ? clamp(
        1 -
          Math.hypot(
            Math.max(0, Math.abs(p.x - bridge.x) - bridge.w / 2),
            Math.abs(p.z - bridge.z),
            2 * Math.abs(p.y - 4.58),
          ) /
            11,
        0,
        1,
      )
    : 0
  const raised = clamp((p.y - 1.6) / 3, 0, 1)
  return { gain: 0.081 + 0.031 * raised + 0.21 * near, cutoff: 1140 + 950 * raised + 4900 * near }
}
