import { test } from 'node:test'
import assert from 'node:assert/strict'
import { packAggregate } from '../src/client/grain.ts'

function patch() {
  const data = new Uint8ClampedArray(4 * 6 * 5)
  for (let i = 0; i < 30; i++) data.set([97, 122, 149, 255], i * 4)
  return { width: 6, height: 5, data }
}

test('Jednolity beton ma pionowe normalne niezależnie od krycia źródła', () => {
  const tile = patch()
  for (let i = 3; i < tile.data.length; i += 8) tile.data[i] = 0
  const packed = packAggregate(tile)
  for (let i = 0; i < packed.length; i += 4) {
    assert.deepEqual([...packed.slice(i, i + 4)], [97, 128, 149, 128])
  }
})

test('Relief betonu przechodzi przez brzeg płytki i zachowuje kanały koloru i szorstkości', () => {
  const tile = patch()
  tile.data.fill(0, 0, 3)
  const raw = tile.data.slice()
  const packed = packAggregate(tile)
  assert.ok(packed[4 + 3] < 128 && packed[5 * 4 + 3] > 128)
  assert.ok(packed[6 * 4 + 1] < 128 && packed[24 * 4 + 1] > 128)
  for (let j = 0; j < packed.length; j += 4) {
    assert.equal(packed[j], raw[j])
    assert.equal(packed[j + 2], raw[j + 2])
    assert.ok(Math.hypot(packed[j + 1] - 128, packed[j + 3] - 128) < 39)
  }
})
