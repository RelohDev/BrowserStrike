import { clamp } from '../shared/level.ts'
import type { Body } from '../shared/rules.ts'

// A clipped pass swings about two axes. The chest is a unilateral stop
// and absorbs most of the return impulse. Acceleration is measured in world
// space before projection, so turning in place never launches the card.
export class PassMotion {
  out = 0
  side = 0
  private across = 0
  private forward = 0
  private vx = 0
  private vz = 0
  private valid = false
  reset() {
    this.valid = false
    this.out = this.side = this.across = this.forward = 0
  }
  update(p: Pick<Body, 'vx' | 'vz' | 'yaw' | 'ground'>, dt: number, tilt: number) {
    if (!this.valid || dt > 0.14) {
      this.reset()
      this.valid = true
      this.vx = p.vx
      this.vz = p.vz
      return
    }
    if (dt <= 0) return
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const ax = (p.vx - this.vx) / dt,
      az = (p.vz - this.vz) / dt
    this.vx = p.vx
    this.vz = p.vz
    const lateral = clamp(az * s - ax * c, -15, 15)
    const lift = clamp(-az * c - ax * s, -15, 15)
    const steps = Math.ceil(dt * 120),
      h = dt / steps,
      gravity = p.ground ? 9.81 : 0
    for (let i = 0; i < steps; i++) {
      this.across +=
        h * ((lateral * Math.cos(this.side) - gravity * Math.sin(this.side)) / 0.072 - 7.7 * this.across)
      this.forward +=
        h * ((lift * Math.cos(this.out) - gravity * Math.sin(this.out - tilt)) / 0.072 - 6.5 * this.forward)
      this.out += h * this.forward
      this.side += h * this.across
      if (this.out < 0 || this.out > 0.9) {
        this.out = clamp(this.out, 0, 0.9)
        this.forward *= -0.14
      }
      if (Math.abs(this.side) > 0.55) {
        this.side = clamp(this.side, -0.55, 0.55)
        this.across *= -0.22
      }
    }
  }
}
