import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { halls, levels } from '../src/shared/level.ts'
import { probes } from '../src/shared/probes.ts'
import { bake } from '../tools/lightBake.ts'

test('Każda wbudowana mapa ma zgodne dane światła dla geometrii i materiałów', () => {
  for (const level of Object.values(halls)) {
    const { w, h, d, path } = probes(level)
    const raw = gunzipSync(readFileSync('public' + path))
    assert.equal(raw.length, w * h * d * 12)
    assert.ok(3 * d <= 256, 'Atlas mieści się w minimalnym rozmiarze tekstury 3D WebGL 2')
    const changed = { ...level, blocks: level.blocks.map((b, i) => (i === 0 ? { ...b, x: b.x + 1 } : b)) }
    assert.notEqual(probes(changed).path, path)
  }
})
test('Ekran podestu ogranicza strumień z góry, most i ekspedycja mają światło kierunkowe', () => {
  const level = levels.drukarnia
  const { w, h, d, path } = probes(level)
  const raw = gunzipSync(readFileSync('public' + path))
  const flux = (x: number, y: number, z: number, ny: number) => {
    const i = Math.floor(x + w / 2) + w * (Math.floor((y * h) / 10) + h * Math.floor(z + d / 2))
    let intensity = 0
    for (let c = 0; c < 3; c++) {
      const offset = 4 * (i + c * w * h * d)
      intensity += Math.max(0, raw[offset] / 170 + ((raw[offset + 2] - 128) * ny) / 110)
    }
    return intensity / 3
  }
  assert.ok(flux(0, 1, 3, 1) < flux(0, 5, 3, 1) * 0.52)
  assert.ok(flux(8, 4, 3, 1) > flux(8, 4, 3, -1) + 0.14)
  assert.ok(flux(26, 1, -12, 1) > flux(26, 1, -12, -1))
})
test('Obliczenie kierunkowego światła jest powtarzalne i nie zmienia brył mapy', () => {
  const level = levels['hala-01']
  const before = structuredClone(level)
  const a = bake(level, 16)
  assert.deepEqual(bake(level, 16), a)
  assert.deepEqual(level, before)
  assert.ok(a.some((v, i) => i % 4 === 0 && v > 50))
})
