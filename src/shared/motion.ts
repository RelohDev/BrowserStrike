import RAPIER from '@dimforge/rapier3d-compat'
import { ride } from './ladder.ts'
import { flight, gradient } from './stairs.ts'
import { stepAdvance } from './pace.ts'
import { beginSlide, glide, finishSlide } from './slide.ts'
import { climbAt, climbGoal, climbDuration, climbTuck, catchEdge, exitSpeed } from './climb.ts'
import { clamp, type Level } from './level.ts'
import { gravity, height, keys, HZ, type Body, type Control } from './rules.ts'

let ready: Promise<void> | undefined
export function initPhysics() {
  return (ready ??= RAPIER.init())
}

// A single reusable query capsule. Players do not physically push one another.
export class Motion {
  world = new RAPIER.World({ x: 0, y: 0, z: 0 })
  kcc = this.world.createCharacterController(0.012)
  capsule = this.world.createCollider(RAPIER.ColliderDesc.capsule(0.58, 0.32).setSensor(true))
  readonly intact: Level
  panes = new Map<number, RAPIER.Collider>()
  private broken: number[] = []
  level: Level
  constructor(level: Level) {
    this.intact = level
    this.level = level.ladders ? { ...level } : level
    for (let index = 0; index < level.blocks.length; index++) {
      const b = level.blocks[index],
        stairs = flight(b)
      if (stairs) {
        const shape = RAPIER.ColliderDesc.trimesh(
          stairs.points,
          stairs.indices,
          RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES,
        )
        this.world.createCollider(shape.setTranslation(b.x, 0, b.z))
        index += stairs.count - 1
        continue
      }
      const collider = this.world.createCollider(
        RAPIER.ColliderDesc.cuboid(b.w / 2, b.h / 2, b.d / 2).setTranslation(b.x, b.y, b.z),
      )
      if (b.pane !== undefined) this.panes.set(b.pane, collider)
    }
    this.world.step()
    this.kcc.enableAutostep(0.22, 0.14, false)
    this.kcc.enableSnapToGround(0.24)
    this.kcc.setMaxSlopeClimbAngle(Math.PI / 4)
    this.kcc.setSlideEnabled(true)
  }
  syncBroken(ids: readonly number[]) {
    if (this.broken.length === ids.length && this.broken.every((id, i) => id === ids[i])) return
    this.broken = ids.slice()
    for (const [id, pane] of this.panes) pane.setEnabled(!ids.includes(id))
    this.level.blocks = this.intact.blocks.filter((b) => b.pane === undefined || !ids.includes(b.pane))
    this.world.step()
  }
  step(p: Body, i: Control, brake: number) {
    const k = keys,
      jump = !!(i.bits & k.jump)
    p.yaw = i.yaw
    p.pitch = i.pitch
    if (this.level.ladders && ride(this.level, p, i)) return false
    // Counters belong to the predicted body and are replayed from server snapshots.
    // Four frames to leave a ledge, five to request a jump just before landing.
    if (jump && !p.jump) p.jumpBuffer = 5
    p.jump = jump
    beginSlide(p, i)
    const crouching = !!(i.bits & k.crouch) || p.slide > 0
    const forwardRun = jump && i.z > 0.65 && !(i.bits & (k.cancel | k.walk | k.crouch)) && !crouching
    if (p.takeoff) {
      if (!forwardRun || p.vy <= 0 || p.ground) p.takeoff = 0
      else p.climb = catchEdge(this.level, p)
    }
    if (!p.climb && p.jumpBuffer > 0 && i.z > 0.65 && !(i.bits & k.cancel) && !crouching)
      p.climb = climbAt(this.level, p)
    if (p.climb) {
      p.takeoff = 0
      if (i.z < -0.5 || i.bits & k.cancel) {
        p.climb = 0
        p.vx = p.vz = p.vy = 0
      } else {
        // Never mutate a climb object from an authoritative snapshot.
        const c = { ...p.climb, step: p.climb.step + 1 }
        const goal = climbGoal(c)
        if (c.carry) p.crouch = climbTuck(c)
        this.capsule.setHalfHeight(height(p) / 2 - 0.32)
        this.capsule.setTranslation({ x: p.x, y: p.y + height(p) / 2, z: p.z })
        this.kcc.computeColliderMovement(
          this.capsule,
          { x: goal.x - p.x, y: goal.y - p.y, z: goal.z - p.z },
          RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
        )
        const m = this.kcc.computedMovement()
        p.x += m.x
        p.y += m.y
        p.z += m.z
        p.vx = m.x * HZ
        p.vy = m.y * HZ
        p.vz = m.z * HZ
        p.jumpBuffer = p.edgeGrace = p.impact = p.land = 0
        const missed = Math.hypot(goal.x - p.x, goal.y - p.y, goal.z - p.z) > 0.144
        p.climb = c.step < climbDuration(c) && !missed ? c : 0
        p.ground = !p.climb && this.kcc.computedGrounded()
        if (!p.climb) {
          p.vx = p.vy = p.vz = 0
          if (p.ground) {
            const drive = Math.sin(p.yaw) * Math.sign(c.dx) + Math.cos(p.yaw) * Math.sign(c.dz)
            if (!missed && drive > 0.7 && i.z > 0.65 && !(i.bits & (k.walk | k.crouch))) {
              p.vx = exitSpeed(c) * Math.sign(c.dx)
              p.vz = exitSpeed(c) * Math.sign(c.dz)
            }
            p.land = 8
            p.impact = 2.7
          }
        }
        return c.step === 1 && !c.carry?.caught
      }
    }
    const prev = p.crouch
    p.crouch = clamp(prev + (crouching ? 1 : -1) / 6, 0, 1)
    if (
      prev > p.crouch &&
      this.level.blocks.some(
        (b) =>
          b.y - b.h / 2 >= p.y + 1.23 &&
          b.y - b.h / 2 < p.y + height(p) + 0.01 &&
          Math.abs(p.x - b.x) < b.w / 2 + 0.32 &&
          Math.abs(p.z - b.z) < b.d / 2 + 0.32,
      )
    )
      p.crouch = prev
    if (p.slide > 0) glide(this.level, p, i)
    else {
      const rate = p.crouch > 0.1 ? 1.7 : i.bits & k.walk ? 2.4 : 5
      const f = rate / Math.max(1, Math.hypot(i.x, i.z)),
        c = Math.cos(i.yaw),
        s = Math.sin(i.yaw)
      let tx = (i.x * c + i.z * s) * f,
        tz = (i.z * c - i.x * s) * f
      if (p.vx * tx + p.vz * tz < -0.001) {
        tx = 0
        tz = 0
      }
      const driving = tx !== 0 || tz !== 0
      // Releasing input in flight keeps horizontal inertia. Steering stays limited.
      const drag = Math.hypot(p.vx, p.vz) * 0.32
      const change = (p.ground ? (driving ? 32 : brake) : driving ? 3 : drag) / HZ
      const m = Math.min(1, change / (Math.hypot(tx - p.vx, tz - p.vz) || 1))
      p.vx += (tx - p.vx) * m
      p.vz += (tz - p.vz) * m
    }
    const takeOff = p.jumpBuffer > 0 && (p.ground || p.edgeGrace > 0)
    if (takeOff) {
      p.takeoff =
        p.ground && forwardRun && p.vx * Math.sin(p.yaw) + p.vz * Math.cos(p.yaw) >= 2.6 ? { y: p.y } : 0
      p.vy = 5.15
      p.ground = false
      p.jumpBuffer = 0
      p.edgeGrace = 0
    } else {
      p.edgeGrace = p.ground ? 4 : Math.max(0, p.edgeGrace - 1)
      p.jumpBuffer = Math.max(0, p.jumpBuffer - 1)
    }
    p.vy = p.ground ? -0.8 : p.vy - gravity / HZ
    const h = height(p)
    this.capsule.setHalfHeight(h / 2 - 0.32)
    this.capsule.setTranslation({ x: p.x, y: p.y + h / 2, z: p.z })
    this.kcc.computeColliderMovement(
      this.capsule,
      { x: p.vx / HZ, y: p.vy / HZ, z: p.vz / HZ },
      RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    )
    const v = this.kcc.computedMovement(),
      grounded = this.kcc.computedGrounded()
    // Far from the origin 32-bit contacts along the long ramps can jitter
    // around the triangle seam. Project the drive onto the plane only when
    // Rapier confirms an uninterrupted climb (never override a blocked move).
    if (this.level.ladders && grounded && p.ground && p.vz) {
      const slope = gradient(this.level, p, 0.055)
      if (Math.abs(slope) > 0.449 && slope * p.vz > 0 && v.y > 0) {
        const dz = (p.vz + p.vy * slope) / (HZ * (1 + slope * slope))
        if (Math.abs(dz - v.z) < 0.016 && Math.abs(v.y - slope * v.z) < 0.019) {
          v.y += slope * (dz - v.z)
          v.z = dz
        }
      }
    }
    // At rest on a slope Rapier can feed the contact offset back as a
    // horizontal push. Retain the vertical correction without creeping.
    if (p.ground && grounded && !p.vx && !p.vz && Math.hypot(v.x, v.z) < 0.00025) v.x = v.z = 0
    p.x += v.x
    p.y += v.y
    p.z += v.z
    // A riser redirects some horizontal drive upwards. Preserve that drive on
    // steps, but remove velocity into walls so accuracy and footsteps agree
    // with the character actually standing still or sliding along a wall.
    const actualX = v.x * HZ,
      actualZ = v.z * HZ
    if (Math.hypot(actualX - p.vx, actualZ - p.vz) > 0.022) {
      for (let n = 0; n < this.kcc.numComputedCollisions(); n++) {
        const hit = this.kcc.computedCollision(n)
        if (!hit || Math.abs(hit.normal1.y) > 0.25) continue
        if (Math.abs(actualX - p.vx) > 0.022) p.vx = Math.abs(actualX) < 0.022 ? 0 : actualX
        if (Math.abs(actualZ - p.vz) > 0.022) p.vz = Math.abs(actualZ) < 0.022 ? 0 : actualZ
        break
      }
    }
    if (p.vy > 0 && v.y < p.vy / HZ - 0.002) p.vy = 0
    const landed = !p.ground && grounded
    p.land = landed ? 8 : Math.max(0, p.land - 1)
    if (landed) p.impact = Math.max(0, -p.vy)
    if (!p.land) p.impact = 0
    if (grounded && p.ground && p.slide <= 0) p.pace += stepAdvance(Math.hypot(v.x, v.z))
    p.ground = grounded
    if (grounded) p.vy = 0
    if (p.vy <= 0) p.takeoff = 0
    finishSlide(p)
    return takeOff
  }
  free() {
    this.world.free()
  }
}
