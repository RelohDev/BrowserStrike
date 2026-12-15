import { gaitPhase, stepLength } from '../shared/pace.ts'
import { sole } from './legs.ts'
import { clamp, mix, point, type Level } from '../shared/level.ts'
import { speed, type Body } from '../shared/rules.ts'
import { Spring } from './camera.ts'

const tau = 2 * Math.PI
const foot = () => ({ anchor: point(0, 0), height: new Spring(), planted: false, valid: false })

// Fix a shoe in world coordinates during support. The swing finishes at the
// predicted next contact, not at a fixed offset relative to the camera.
export class Stride {
  feet = [foot(), foot()]
  phase = 0
  private last = point(0, 0)
  private valid = false
  private previousYaw = 0
  private activity = new Spring()
  private forward = 0
  private right = 0
  private stance = 0
  private amount = 0
  reset() {
    this.valid = false
    this.activity.reset()
    for (const f of this.feet) f.valid = f.planted = false
  }
  update(p: Body, dt: number, tracked = false) {
    const dx = p.x - this.last.x,
      dz = p.z - this.last.z
    const d = Math.hypot(dx, dz),
      v = speed(p)
    if (d > 0.85 || Math.abs(this.last.y - p.y) > 0.53 || Math.cos(p.yaw - this.previousYaw) < 0.56)
      this.reset()
    this.stance = mix(0.5, 0.27, clamp((v - 2.1) / 2.9, 0, 1))
    // Players and escorted workers share the simulation's displacement
    // counter. Standalone animation previews can integrate measured travel.
    const active = tracked || !this.valid ? v : Math.min(v, d / Math.max(1 / 240, dt))
    if (tracked) this.phase = gaitPhase(p.pace)
    else if (p.ground) this.phase += (dt * active * Math.PI) / stepLength(v)
    if (!this.valid) this.activity.reset(Math.sqrt(clamp(v / 5, 0, 1)))
    this.amount = this.activity.follow(Math.sqrt(clamp(active / 5, 0, 1)), 4.8, dt)
    if (v > 0.06) {
      this.forward = (p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw)) / v
      this.right = (p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) / v
    }
    this.last.x = p.x
    this.last.y = p.y
    this.last.z = p.z
    this.previousYaw = p.yaw
    this.valid = true
    return this.amount
  }
  target(p: Body, i: number, dt: number, level?: Level) {
    const f = this.feet[i],
      sign = i ? 1 : -1
    const cycle = (this.phase / tau + i * 0.5) % 1
    const swing = clamp((cycle - this.stance) / (1 - this.stance), 0, 1)
    const length = clamp(stepLength(speed(p)) * this.stance, 0.17, 0.358) * Math.min(1, this.amount * 1.7)
    const arc = Math.sin(Math.PI * swing)
    const support = cycle < this.stance
    const stride = support ? 1 - (2 * cycle) / this.stance : -Math.cos(swing * Math.PI)
    const gait = p.ground ? stride * length : sign < 0 ? 0.147 : -0.097
    const spread = sign * (0.154 + p.crouch * 0.038)
    let x = spread + this.right * gait * 0.83
    let z = sign * (0.092 - 0.065 * this.amount) + this.forward * gait - 0.023 * p.crouch
    const c = Math.cos(p.yaw),
      s = Math.sin(p.yaw)
    const lock = p.ground && p.slide <= 0 && support && this.amount > 0.26 && speed(p) > 0.28
    const wx = p.x + x * c + z * s,
      wz = p.z + z * c - x * s
    if (!f.planted || !lock || Math.hypot(f.anchor.x - wx, f.anchor.z - wz) > 0.185) {
      f.anchor = level && p.ground ? sole(level, p, x, z, sign) : point(wx, wz, p.y)
    }
    x = (f.anchor.x - p.x) * c - (f.anchor.z - p.z) * s
    z = (f.anchor.x - p.x) * s + (f.anchor.z - p.z) * c
    f.planted = lock
    if (!f.valid || !p.ground || Math.abs(f.height.value - p.y) > 0.31) f.height.reset(f.anchor.y)
    f.valid = true
    const rise = f.height.follow(f.anchor.y, 12, dt) - p.y
    const lift = p.ground ? arc * arc * this.amount * (0.111 + 0.063 * (1 - swing)) : i ? 0.066 : 0.142
    const roll = p.ground ? arc * this.amount * (0.24 - 0.43 * swing) : 0.21
    return { x, z, lift: clamp(rise, -0.183, 0.222) + lift, roll, floor: f.anchor.y - p.y }
  }
}
