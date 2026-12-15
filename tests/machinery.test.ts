import assert from 'node:assert/strict'
import { test } from 'node:test'
import { machinery, printRate } from '../src/client/machinery.ts'
import { block, levels, point } from '../src/shared/level.ts'

test('Linia drukarska jest słyszalna na całej szerokości, kanały odpowiadają obrotowi', () => {
  const level = { ...levels.drukarnia, blocks: [block('press', 0, 0, 24, 3, 3)] }
  const a = machinery(level, point(-11, 2, 1.6), Math.PI * 0.5)
  const b = machinery(level, point(11, 2, 1.6), -Math.PI * 0.5)
  assert.equal(a.nearest, 0.5)
  assert.equal(b.nearest, 0.5)
  assert.ok(a.pan > 0.4 && b.pan < -0.4)
  assert.equal(machinery(level, point(0, 2, 1.6), 0).pan, 0)
  assert.ok(Math.abs(machinery(level, point(40, 0), 0).pan) < 0.05)
  assert.deepEqual(machinery({ ...level, blocks: [] }, point(0, 0), 0), { nearest: 40, pan: 0 })
  assert.equal(printRate * 8, 3)
})
