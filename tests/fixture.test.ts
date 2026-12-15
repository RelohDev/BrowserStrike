import test from 'node:test'
import assert from 'node:assert/strict'
import { halls, levels, point, block } from '../src/shared/level.ts'
import { lightSlope, practicals, hallLamps } from '../src/shared/fixtures.ts'
import { admitsBody } from '../src/client/bodyLight.ts'

const level = levels['hala-02']

test('Oprawy w hali mają jednakowe odstępy. Cień przemieszcza się płynnie między rzędami', () => {
  const lamps = practicals(level)
  assert.equal(lamps.length, 16)
  assert.equal(lamps[0].x, -0.257 * level.w)
  const open = { ...level, blocks: [] }
  const a = lightSlope(open, lamps, point(-9, -12, 1))
  const b = lightSlope(open, lamps, point(-3, -12, 1))
  assert.ok(a.x > 0.1 && b.x < -0.1)
  let last = lightSlope(open, lamps, point(-6, -14, 0.87))
  for (let i = 1; i <= 200; i++) {
    const current = lightSlope(open, lamps, point(-6, -14 + 0.04 * i, 0.87))
    assert.ok(current.lit > 0.5)
    assert.ok(Math.abs(current.z - last.z) < 0.035)
    last = current
  }
  for (const map of Object.values(halls)) {
    const all = practicals(map)
    assert.ok(all.every((light) => light.w > 0 && light.y > 1.8))
  }
})

test('Nieprzezroczysty podest blokuje światło nad postacią', () => {
  const lamps = hallLamps(level.rooms![0])
  const ceiling = { ...level, blocks: [block('platform', 0, 0, level.w, level.d, 0.25, 3)] }
  const hidden = lightSlope(ceiling, lamps, point(6, 0, 1))
  assert.deepEqual(hidden, { x: 0, z: 0, lit: 0 })
  assert.ok(lightSlope(ceiling, lamps, point(6, 0, 4.2)).lit > 0.85)
})
test('Odbicie i miękki cień znikają za murem i dymem, a odległy model nie trafia do partii', () => {
  const from = point(0, -11, 1.64),
    open = point(0, -3, 1)
  assert.equal(admitsBody(level, from, open, []), true)
  assert.equal(admitsBody(level, from, point(0, 4, 1), []), false)
  assert.equal(admitsBody(level, from, open, [{ kind: 7, pos: point(0, -6, 1.22), until: 180 }]), false)
  assert.equal(admitsBody({ ...level, blocks: [] }, from, point(0, 17, 1), []), false)
})
