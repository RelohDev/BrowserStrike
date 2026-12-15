import { clamp, type Block, type Vec } from '../shared/level.ts'

// Cosmetic, world-space particles. No writes to the objects received from
// the server. All lengths are taken from the last animated pose in metres.
const h = 1 / 120
const separation = (a: Vec, b: Vec) => Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
export type FallPoint = Vec & {
  old: Vec
  inv: number
  radius: number
  contact: Vec
}
type Link = { a: FallPoint; b: FallPoint; min: number; max: number; strength: number }

export type FallPose = {
  pelvis: Vec
  neck: Vec
  crown: Vec
  front: Vec
  back: Vec
  limbs: { shoulder: Vec; elbow: Vec; wrist: Vec; hip: Vec; knee: Vec; ankle: Vec; toe: Vec }[]
}
export type Push = { x: number; z: number; weight: number; zone: number }

function project({ a, b, min, max, strength }: Link) {
  const x = b.x - a.x,
    y = b.y - a.y,
    z = b.z - a.z
  const d2 = x * x + y * y + z * z
  if (d2 < 1e-14 || (min * min <= d2 && d2 <= max * max)) return
  const d = Math.sqrt(d2)
  const k = ((1 - clamp(d, min, max) / d) * strength) / (a.inv + b.inv)
  a.x += x * k * a.inv
  a.y += y * k * a.inv
  a.z += z * k * a.inv
  b.x -= x * k * b.inv
  b.y -= y * k * b.inv
  b.z -= z * k * b.inv
}

function collide(p: FallPoint, b: Block) {
  const x = p.x - b.x,
    y = p.y - b.y,
    z = p.z - b.z,
    r = p.radius
  const w = b.w * 0.5,
    t = b.h * 0.5,
    d = b.d * 0.5
  if (Math.abs(x) >= w + r || Math.abs(y) >= t + r || Math.abs(z) >= d + r) return
  let nx = x - clamp(x, -w, w),
    ny = y - clamp(y, -t, t),
    nz = z - clamp(z, -d, d)
  const length2 = nx * nx + ny * ny + nz * nz
  if (length2 >= r * r) return
  let depth
  if (length2 > 1e-12) {
    const len = Math.sqrt(length2)
    nx /= len
    ny /= len
    nz /= len
    depth = r - len
  } else {
    // A joint can initially intersect a crate on a tight corner.
    const dx = w - Math.abs(x),
      dy = t - Math.abs(y),
      dz = d - Math.abs(z)
    depth = r + Math.min(dx, dy, dz)
    if (dy <= dx && dy <= dz) ny = y < 0 ? -1 : 1
    else if (dx <= dz) nx = x < 0 ? -1 : 1
    else nz = z < 0 ? -1 : 1
  }
  p.x += nx * depth
  p.y += ny * depth
  p.z += nz * depth
  p.contact.x = nx
  p.contact.y = ny
  p.contact.z = nz
}

function friction(p: FallPoint) {
  const n = p.contact
  if (!n.x && !n.y && !n.z) return
  const x = p.x - p.old.x,
    y = p.y - p.old.y,
    z = p.z - p.old.z
  const velocity = x * n.x + y * n.y + z * n.z
  const dx = x - n.x * velocity,
    dy = y - n.y * velocity,
    dz = z - n.z * velocity
  const friction = Math.max(
    0,
    1 -
      (0.54 * (9.81 * h * h + Math.max(0, -velocity))) /
        Math.max(1e-8, Math.sqrt(dx * dx + dy * dy + dz * dz)),
  )
  // Dissipate compression and keep the outward component of a departing joint.
  const away = Math.max(0, velocity)
  p.old.x = p.x - dx * friction - away * n.x
  p.old.y = p.y - dy * friction - away * n.y
  p.old.z = p.z - dz * friction - away * n.z
}

export class Fall {
  points: FallPoint[] = []
  private links: Link[] = []
  private colliders: Block[] = []
  private map: Block[]
  private origin: Vec
  private remainder = 0
  private quiet = 0
  sleeping = false
  impact = 0
  private struck = false
  pelvis: FallPoint
  neck: FallPoint
  crown: FallPoint
  front: FallPoint
  back: FallPoint
  limbs: {
    shoulder: FallPoint
    elbow: FallPoint
    wrist: FallPoint
    hip: FallPoint
    knee: FallPoint
    ankle: FallPoint
    toe: FallPoint
  }[]
  constructor(pose: FallPose, blocks: Block[], velocity: Vec, force: Push) {
    this.map = blocks
    // Babylon Vector3 exposes coordinates through prototype getters.
    const { x, y, z } = pose.pelvis
    this.origin = { x, y, z }
    this.nearby()
    const point = (v: Vec, radius: number, mass: number, impulse: number, spread = 0): FallPoint => {
      const scale = clamp(0.84 + force.weight * 0.54, 0.84, 1.52) * impulse
      const old = {
        x: v.x - (clamp(velocity.x, -5, 5) * 0.66 + force.x * scale + force.z * spread) * h,
        y: v.y - clamp(velocity.y, -9, 4) * h,
        z: v.z - (clamp(velocity.z, -5, 5) * 0.66 + force.z * scale - force.x * spread) * h,
      }
      const node = { x: v.x, y: v.y, z: v.z, old, inv: 1 / mass, radius, contact: { x: 0, y: 0, z: 0 } }
      this.points.push(node)
      return node
    }
    const range = (a: FallPoint, b: FallPoint, min: number, max = Infinity, strength = 0.82) =>
      this.links.push({ a, b, min, max, strength })
    const bar = (a: FallPoint, b: FallPoint) => {
      const len = separation(a, b)
      range(a, b, len, len, 1)
    }
    this.pelvis = point(pose.pelvis, 0.132, 7, 0.55)
    this.neck = point(pose.neck, 0.09, 3, 1.55)
    this.crown = point(pose.crown, 0.143, 4, force.zone === 0 ? 2.16 : 1.55)
    this.front = point(pose.front, 0.105, 4, 1.2)
    this.back = point(pose.back, 0.11, 4, 1.2)
    const core = [this.pelvis, this.neck, this.front, this.back]
    this.limbs = pose.limbs.map((l, i) => {
      const sign = i === 0 ? -1 : 1
      const shoulder = point(l.shoulder, 0.099, 3.8, 1.32 + 0.21 * sign)
      const elbow = point(l.elbow, 0.071, 1.7, 0.73, 0.99 * sign)
      const wrist = point(l.wrist, 0.074, 1, 0.22, sign * 0.88)
      const hip = point(l.hip, 0.114, 4, 0.46)
      const knee = point(l.knee, 0.089, 3.8, force.zone === 2 ? 0.57 : 0.14, 0.21 * sign)
      const ankle = point(l.ankle, 0.088, 1.5, -0.05, 0.16 * sign)
      const toe = point(l.toe, 0.046, 0.65, -0.08)
      core.push(shoulder, hip)
      bar(shoulder, elbow)
      bar(elbow, wrist)
      bar(hip, knee)
      bar(knee, ankle)
      bar(ankle, toe)
      range(shoulder, wrist, 0.135, 0.553)
      range(hip, ankle, 0.276, 0.805)
      range(knee, toe, 0.4, 0.539)
      range(this.neck, knee, 0.76, 1.03, 0.35)
      range(this.pelvis, ankle, 0.46)
      range(this.back, knee, 0.43)
      range(this.crown, shoulder, 0.198, 0.393)
      for (const joint of [this.front, this.back, this.crown, this.pelvis]) {
        range(joint, elbow, joint.radius + elbow.radius)
        range(joint, wrist, joint.radius + wrist.radius)
      }
      return { shoulder, elbow, wrist, hip, knee, ankle, toe }
    })
    for (let i = 1; i < core.length; i++) for (let j = 0; j < i; j++) bar(core[i], core[j])
    bar(this.neck, this.crown)
    range(this.pelvis, this.crown, 0.724, 0.79)
    range(this.front, this.crown, 0.31, 0.51)
    range(this.back, this.crown, 0.29, 0.51)
    for (const key of ['wrist', 'elbow', 'knee', 'ankle', 'toe'] as const) {
      const a = this.limbs[0][key],
        b = this.limbs[1][key]
      range(a, b, a.radius + b.radius, key === 'knee' ? 0.68 : 1.15)
    }
  }

  private nearby() {
    const p = this.origin
    this.colliders = this.map.filter(
      (b) =>
        Math.abs(b.x - p.x) < b.w / 2 + 2.25 &&
        Math.abs(b.y - p.y) < b.h / 2 + 2.25 &&
        Math.abs(b.z - p.z) < b.d / 2 + 2.25,
    )
  }

  advance(dt: number) {
    if (this.sleeping) return
    this.remainder += clamp(dt, 0, 0.125)
    while (this.remainder + 1e-10 >= h && !this.sleeping) {
      this.remainder -= h
      if (separation(this.origin, this.pelvis) > 0.54) {
        Object.assign(this.origin, { x: this.pelvis.x, y: this.pelvis.y, z: this.pelvis.z })
        this.nearby()
      }
      for (const p of this.points) {
        const { x, y, z, old } = p
        const dx = x - old.x,
          dy = y - old.y,
          dz = z - old.z
        // Bound travel to less than the smallest contact diameter per step.
        const drag = Math.min(0.995, 0.074 / Math.sqrt(dx * dx + dy * dy + dz * dz))
        p.x += dx * drag
        p.y += dy * drag - h * h * 9.81
        p.z += dz * drag
        old.x = x
        old.y = y
        old.z = z
        p.contact.x = p.contact.y = p.contact.z = 0
      }
      for (let pass = 0; pass < 6; pass++) {
        for (const link of this.links) project(link)
        for (const p of this.points) for (const b of this.colliders) collide(p, b)
      }
      let active = false,
        supported = false
      for (const p of this.points) {
        if (p.contact.y > 0.5) supported = true
        if (!this.struck && p.contact.y > 0.5 && (p === this.pelvis || p === this.front || p === this.back)) {
          const speed = (p.old.y - p.y) / h
          if (speed > 0.67) {
            this.impact = speed
            this.struck = true
          }
        }
        friction(p)
        if (separation(p, p.old) > h * 0.076) active = true
      }
      this.quiet = !active && supported ? this.quiet + 1 : 0
      this.sleeping = this.quiet >= 22
    }
  }
}
