import type { Body } from '../shared/rules.ts'
import { angle, clamp, mix, rayBox, type Level, type Vec } from '../shared/level.ts'

const fields = [70, 38.59, 19.86].map((degrees) => (degrees * Math.PI) / 180)

// The time constant is expressed in seconds, independent of the frame rate.
export function scopeFov(fov: number, zoom: number, dt: number) {
  return mix(fov, fields[zoom] ?? fields[0], 1 - Math.exp(-dt / 0.04))
}

// Exact critically damped spring solution for a constant target over dt.
// Both visual motion and impulse decay stay stable at long frame times.
export class Spring {
  value = 0
  velocity = 0
  reset(value = 0) {
    this.value = value
    this.velocity = 0
  }
  follow(target: number, hz: number, dt: number) {
    const omega = 2 * Math.PI * hz
    const displacement = this.value - target
    const p = (this.velocity + omega * displacement) * dt
    const decay = Math.exp(-omega * dt)
    this.value = target + (displacement + p) * decay
    this.velocity = (this.velocity - omega * p) * decay
    return this.value
  }
}

export class ViewMotion {
  step = new Spring()
  compression = new Spring()
  previous = 0
  initialized = false
  reset() {
    this.initialized = false
  }
  update(p: Body, eyeY: number, dt: number) {
    if (!this.initialized || Math.abs(eyeY - this.step.value) > 0.52) {
      this.initialized = true
      this.step.reset(eyeY)
      this.compression.reset()
      this.previous = p.land
    }
    if (p.land > this.previous && p.impact > 2) {
      this.compression.velocity = -Math.min(3.35, (p.impact - 1.6) * 0.46)
      this.step.reset(eyeY)
    }
    this.previous = p.land
    if (!p.ground) this.step.reset(eyeY)
    const smoothed = this.step.follow(eyeY, 7.3, dt)
    const pulse = this.compression.follow(0, 3.3, dt)
    return eyeY + clamp(smoothed - eyeY, -0.115, 0.115) + clamp(pulse, -0.061, 0)
  }
}

// Work from level solids only. Other players cannot trigger an animation
// that gives away their location through a partition.
export function obstruction(level: Level, eye: Vec, yaw: number, pitch: number) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    f = Math.cos(pitch)
  const origin = { x: eye.x + c * 0.128, y: eye.y - 0.177, z: eye.z - s * 0.128 }
  const gaze = { x: s * f, y: Math.sin(pitch), z: c * f }
  let distance = Infinity
  for (const block of level.blocks) {
    if (
      Math.abs(origin.x - block.x) > block.w * 0.5 + 1.23 ||
      Math.abs(origin.z - block.z) > block.d * 0.5 + 1.23 ||
      Math.abs(origin.y - block.y) > block.h * 0.5 + 1.23
    )
      continue
    distance = Math.min(distance, rayBox(origin, gaze, block, 0.072))
  }
  const t = clamp((1.09 - distance) / 0.82, 0, 1)
  return t * t * (3 - 2 * t)
}

export class CarryMotion {
  close = new Spring()
  yaw = new Spring()
  pitch = new Spring()
  private previous: { id: number; yaw: number; pitch: number } | undefined
  reset() {
    this.previous = undefined
  }
  update(id: number, level: Level, eyes: Vec, yaw: number, pitch: number, dt: number) {
    const target = obstruction(level, eyes, yaw, pitch)
    const previous = this.previous
    const turn = previous ? angle(yaw - previous.yaw) : 0
    const look = previous ? pitch - previous.pitch : 0
    if (!previous || previous.id !== id || Math.abs(turn) > 0.88 || Math.abs(look) > 0.77) {
      this.close.reset(target)
      this.yaw.reset()
      this.pitch.reset()
    } else {
      this.close.follow(target, target > this.close.value ? 8.2 : 4.6, dt)
      this.yaw.follow(clamp((-turn * 0.012) / Math.max(0.001, dt), -0.076, 0.076), 5.4, dt)
      this.pitch.follow(clamp((look * 0.011) / Math.max(0.001, dt), -0.05, 0.05), 5.4, dt)
    }
    this.previous = { id, yaw, pitch }
    return { close: this.close.value, turn: this.yaw.value, look: this.pitch.value }
  }
}
