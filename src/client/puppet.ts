import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { floorHeight, type Level, type Vec } from '../shared/level.ts'
import type { Player } from '../shared/rules.ts'
import { Fall, type Push } from './fall.ts'

type Joint = { node: TransformNode }
type Limb = { hip: Joint; knee: Joint; foot: Joint; upper: Joint; lower: Joint; hand: Joint }
function marker({ node }: Joint, x = 0, y = 0, z = 0) {
  return Vector3.TransformCoordinates(new Vector3(x, y, z), node.computeWorldMatrix(true))
}
function axis(a: Vec, b: Vec) {
  return new Vector3(b.x - a.x, b.y - a.y, b.z - a.z).normalize()
}
function frame(right: Vector3, up: Vector3) {
  const front = Vector3.Cross(right, up).normalize()
  return Quaternion.RotationQuaternionFromAxis(Vector3.Cross(up, front).normalize(), up, front)
}
function aim({ node }: Joint, parent: Quaternion, from: Vector3, a: Vec, b: Vec) {
  const local = axis(a, b).rotateByQuaternionToRef(parent.conjugate(), new Vector3())
  const q = (node.rotationQuaternion ??= Quaternion.Identity())
  Quaternion.FromUnitVectorsToRef(from.normalizeToNew(), local, q)
  return parent.multiply(q)
}

// The solver lives in world space. Convert its segment directions back to
// parent-local rotations, keeping the bind-space translations and skin intact.
export function puppet(
  root: TransformNode,
  hips: Joint,
  chest: Joint,
  head: Joint,
  limbs: Limb[],
  shadow: Mesh,
  level?: Level,
) {
  let fall: Fall | undefined
  const down = new Vector3(0, -1, 0),
    toe = new Vector3(0, -0.068, 0.12),
    crown = new Vector3(0, 0.159, 0.012)
  const joints = [hips, chest, head, ...limbs.flatMap((l) => [l.hip, l.knee, l.foot, l.upper, l.lower])]
  return {
    reset() {
      if (!fall) return
      fall = undefined
      for (const j of joints) {
        j.node.rotationQuaternion = null
        j.node.rotation.setAll(0)
      }
      shadow.scaling.setAll(1)
      shadow.position.set(0, 0.007, 0)
      shadow.rotation.y = 0
    },
    takeImpact() {
      const n = fall?.impact ?? 0
      if (fall) fall.impact = 0
      return n
    },
    get active() {
      return !!fall
    },
    update(p: Player, push: Push, dt: number) {
      if (!fall) {
        const pose = {
          pelvis: marker(hips),
          neck: marker(head),
          crown: marker(head, crown.x, crown.y, crown.z),
          front: marker(chest, 0, 0.23, 0.086),
          back: marker(chest, 0, 0.23, -0.067),
          limbs: limbs.map((l) => ({
            shoulder: marker(l.upper),
            elbow: marker(l.lower),
            wrist: marker(l.hand),
            hip: marker(l.hip),
            knee: marker(l.knee),
            ankle: marker(l.foot),
            toe: marker(l.foot, toe.x, toe.y, toe.z),
          })),
        }
        fall = new Fall(pose, level?.blocks ?? [], { x: p.vx, y: p.vy, z: p.vz }, push)
      } else if (fall.sleeping) return fall.pelvis
      fall.advance(dt)
      const {
        pelvis,
        neck,
        limbs: [left, right],
      } = fall
      root.rotation.setAll(0)
      root.position.set(pelvis.x, pelvis.y, pelvis.z)
      hips.node.position.setAll(0)
      const up = axis(pelvis, neck)
      const hipQ = frame(axis(left.hip, right.hip), up)
      const chestQ = frame(axis(left.shoulder, right.shoulder), up)
      hips.node.rotationQuaternion = hipQ
      chest.node.rotationQuaternion = hipQ.conjugate().multiply(chestQ)
      aim(head, chestQ, crown, neck, fall.crown)
      for (let i = 0; i < limbs.length; i++) {
        const l = limbs[i],
          sim = fall.limbs[i]
        const arm = aim(l.upper, chestQ, l.lower.node.position, sim.shoulder, sim.elbow)
        aim(l.lower, arm, l.hand.node.position, sim.elbow, sim.wrist)
        const thigh = aim(l.hip, hipQ, down, sim.hip, sim.knee)
        const leg = aim(l.knee, thigh, down, sim.knee, sim.ankle)
        aim(l.foot, leg, toe, sim.ankle, sim.toe)
      }
      const y = level ? floorHeight(level, pelvis) : p.y
      shadow.setEnabled(pelvis.y - y < 0.44)
      if (Number.isFinite(y)) {
        shadow.position.set(0, y - pelvis.y + 0.009, 0)
        shadow.scaling.set(1.33, 1, 2.77)
        shadow.rotation.y = Math.atan2(up.x, up.z)
      }
      return pelvis
    },
  }
}
