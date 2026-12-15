import { clamp } from '../shared/level.ts'
// The sagging spans have fixed ends. Evolve the first two modes of a
// damped string with a repeatable, irregular wind load. The second mode
// responds mainly to gusts near one of the supports.
type Mode = { value: number; velocity: number }
const h = 1 / 120
function integrate(s: Mode, w: number, drag: number, load: number) {
  s.velocity += (load - w * w * s.value - drag * s.velocity) * h
  s.value += s.velocity * h
}
export class Crosswind {
  main: Mode = { value: 0, velocity: 0 }
  ripple: Mode = { value: 0, velocity: 0 }
  private lag = 0
  private t = 0
  step(dt: number, force: number) {
    this.lag += clamp(dt, 0, 0.125)
    while (this.lag + 1e-10 >= h) {
      this.lag -= h
      this.t += h
      const t = this.t
      const wave = Math.sin(1.31 * t + 0.61)
      const eddy = Math.sin(t * 5.1 + Math.cos(t * 1.23))
      const drive = wave * 0.57 + eddy * 0.41 + Math.sin(3.21 * t) * 0.48
      integrate(this.main, 3.8, 1.31, force * drive)
      integrate(this.ripple, 7.6, 2.52, force * (0.87 * eddy - 0.38 * wave + Math.sin(t * 7.9) * 0.35))
    }
  }
}
