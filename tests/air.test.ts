import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TellTale, hearVent, links, outlets, ventSound, vanes, revolutions } from '../src/client/air.ts'
import { halls, levels, point } from '../src/shared/level.ts'

test('Wloty na pięciu mapach mają zapas miejsca na wysokości postaci', () => {
  for (const level of Object.values(halls)) {
    const vents = outlets(level)
    assert.ok(vents.length >= 2 && vents.length <= 4)
    for (const p of vents) {
      const surface = level.blocks.find(
        (w) =>
          w.kind === 'wall' && Math.abs(w.x + p.normal * 0.27 - p.x) < 0.001 && Math.abs(w.z - p.z) < w.d / 2,
      )
      assert.ok(surface)
      assert.ok((p.x + p.normal * 0.85) * p.normal > p.x * p.normal)
      assert.ok(p.y - 0.88 - 0.68 > 1.82)
    }
  }
  assert.equal(outlets({ ...levels['hala-01'], id: 'custom' }).length, 0)
})
test('Paski przy kratce zachowują zakotwiczenie, długość i ten sam ruch przy 20, 30, 60 i 144 Hz', () => {
  function run(hz: number) {
    const t = new TellTale(0.64, 1)
    for (let i = 0; i < 4 * hz; i++) {
      t.advance(1 / hz)
      assert.deepEqual(t.points[0], { x: 0, y: -0, z: 0 })
      for (let j = 1; j <= links; j++) {
        const a = t.points[j],
          b = t.points[j - 1]
        assert.ok(a.z >= 0)
        const length = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
        assert.ok(length > t.dl * 0.952 && length < t.dl * 1.048)
      }
    }
    const shape = structuredClone(t.points)
    t.advance(0)
    assert.deepEqual(t.points, shape)
    assert.ok(t.points[links].z > 0.2)
    for (let i = 0; i < hz * 5; i++) t.advance(1 / hz, 0)
    assert.ok(t.points[links].z < 0.005)
    return shape
  }
  const ref = run(60)
  for (const hz of [20, 30, 144]) assert.deepEqual(run(hz), ref)
})
test('Szum nawiewu uwzględnia odległość, stronę i orientację słuchacza', () => {
  const l = levels['hala-02'],
    p = point(-9, 0, 1.52)
  const front = hearVent(l, p, 0)
  assert.ok(front.gain > 0.35 && front.pan < -0.48)
  const end = hearVent(l, p, Math.PI)
  assert.ok(Math.abs(front.pan + end.pan) < 1e-6)
  assert.equal(end.gain, front.gain)
  assert.equal(hearVent(l, point(1, 17, 1.6), 0).gain, 0)
  const samples = ventSound(24000)
  assert.equal(samples.length, 24000 * 8)
  assert.equal(8 * revolutions * vanes, 78)
  let peak = 0,
    power = 0
  for (const x of samples) {
    peak = Math.max(peak, Math.abs(x))
    power += x * x
  }
  assert.ok(peak > 0.08 && peak < 0.25)
  assert.ok(power / samples.length > 0.0002 && power / samples.length < 0.003)
  assert.ok(Math.abs(samples[0] - samples.at(-1)!) < 0.01)
})
