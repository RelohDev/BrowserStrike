import { Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Fall, type FallPose } from '../src/client/fall.ts'
import { point, type Block, type Vec } from '../src/shared/level.ts'

const floor: Block = { x: 0, y: -0.08, z: 0, w: 40, d: 40, h: 0.16, kind: 'floor' }
function stand(height = 0): FallPose {
  const v = (x: number, y: number, z = 0) => point(x, z, height + y)
  return {
    pelvis: v(0, 0.86),
    neck: v(0, 1.476, 0.012),
    crown: v(0, 1.635, 0.025),
    front: v(0, 1.196, 0.086),
    back: v(0, 1.196, -0.067),
    limbs: [-1, 1].map((s) => ({
      shoulder: v(s * 0.198, 1.383),
      elbow: v(s * 0.237, 1.17, 0.074),
      wrist: v(s * 0.09, 1.222, 0.263),
      hip: v(s * 0.108, 0.856),
      knee: v(s * 0.117, 0.5, 0.17),
      ankle: v(s * 0.149, 0.12, 0.015),
      toe: v(s * 0.149, 0.046, 0.145),
    })),
  }
}
function create(fps: number, blocks = [floor], base = 0, direction = 1, velocity = 0) {
  const pose = stand(base)
  const copy = structuredClone(pose)
  const sim = new Fall(pose, blocks, point(0, velocity), { x: 0, z: direction, weight: 0.85, zone: 1 })
  for (let i = 0; i < fps * 3; i++) sim.advance(1 / fps)
  assert.deepEqual(pose, copy)
  return sim
}
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
test('Upadek zależy od impulsu, zachowuje długość nóg i nie przenika posadzki', () => {
  for (const direction of [1, -1]) {
    const f = create(60, [floor], 0, direction)
    assert.ok(f.neck.z * direction > 0.3)
    assert.ok(f.pelvis.y < 0.24)
    assert.ok(f.crown.y < 0.39)
    assert.ok(f.sleeping)
    for (const p of f.points) assert.ok(p.y >= p.radius - 1e-6)
    for (const l of f.limbs) {
      assert.ok(Math.abs(dist(l.hip, l.knee) - 0.394) < 0.012)
      assert.ok(Math.abs(dist(l.knee, l.ankle) - 0.412) < 0.012)
    }
  }
})
test('Wektor pozycji z silnika 3D włącza kolizje także poza początkiem układu współrzędnych', () => {
  const pose = stand(0)
  for (const p of [
    pose.pelvis,
    pose.neck,
    pose.crown,
    pose.front,
    pose.back,
    ...pose.limbs.flatMap((l) => Object.values(l)),
  ])
    p.x += 26
  pose.pelvis = new Vector3(pose.pelvis.x, pose.pelvis.y, pose.pelvis.z)
  const sim = new Fall(pose, [{ ...floor, x: 26 }], point(0, 0), { x: 0, z: 1, weight: 0.9, zone: 1 })
  for (let i = 0; i < 120; i++) sim.advance(1 / 60)
  assert.ok(sim.points.every((p) => p.y >= p.radius - 1e-6))
})

test('Pozycje przegubów po trzech sekundach są takie same przy 20, 30, 60 i 144 FPS', () => {
  const ref = create(60, [floor], 1, 1, 3)
  for (const fps of [20, 30, 144]) assert.deepEqual(create(fps, [floor], 1, 1, 3).points, ref.points)
})
test('Cienki podest, ściana i zejście z krawędzi utrzymują kontakt na właściwej kondygnacji', () => {
  const platform: Block = { ...floor, y: 3.03, h: 0.06, kind: 'platform' }
  const wall: Block = { ...floor, kind: 'wall', y: 3.8, z: 0.86, d: 0.08, h: 3 }
  const up = create(30, [floor, platform, wall], 3.06, 1, 3)
  for (const p of up.points) {
    assert.ok(p.y >= 3.06 + p.radius - 1e-6)
    assert.ok(p.z <= 0.82 - p.radius + 1e-6)
  }
  const edge = { ...platform, d: 3, z: -1.1 }
  const down = create(30, [floor, edge], 3.06, 1, 5)
  assert.ok(down.neck.z > 1 && down.neck.y < 0.4)
  assert.ok(down.points.every((p) => p.y >= p.radius - 1e-6))
})
