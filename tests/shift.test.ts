import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { halls, levels, point } from '../src/shared/level.ts'
import { probes } from '../src/shared/probes.ts'
import { bake } from '../tools/lightBake.ts'
import { roofRain, throughRoof } from '../src/client/roof.ts'

test('Nocne oświetlenie pięciu map ma własny zestaw danych, zgodny z kształtem hali', () => {
  for (const level of Object.values(halls)) {
    const { w, h, d, path } = probes(level, true)
    assert.notEqual(path, probes(level).path)
    const raw = gunzipSync(readFileSync('public' + path))
    assert.equal(raw.length, w * h * d * 12)
    if (level.id === 'hala-01') assert.deepEqual(new Uint8Array(raw), bake(level, 192, true))
  }
})

test('Dwie strony Hali 02 mają różne widma, pod pomostem w Drukarni jest mniej światła', () => {
  function sample(id: string) {
    const { w, h, d, path } = probes(levels[id], true)
    const raw = gunzipSync(readFileSync('public' + path))
    return (x: number, y: number, z: number) => {
      const i = Math.floor(x + w / 2) + w * (Math.floor((y * h) / 10) + h * Math.floor(z + d / 2))
      return [0, 1, 2].map((c) => {
        const offset = 4 * (i + c * w * h * d)
        return Math.max(0, raw[offset] / 170 + (raw[offset + 2] - 128) / 110)
      })
    }
  }
  const hall = sample('hala-02'),
    plant = sample('drukarnia')
  const warm = hall(-6, 1, -12),
    cold = hall(6, 1, -12)
  assert.ok(warm[0] > warm[2] * 1.7)
  assert.ok(cold[2] > cold[0] * 2)
  assert.ok(plant(0, 1, 3)[2] < plant(-6, 1, -12)[2] * 0.4)
})

test('Deszcz przy moście ma więcej wysokich tonów. Kanały różnią się i odtwarzają się powtarzalnie', () => {
  const level = levels.drukarnia
  const hall = throughRoof(level, point(-10, -5, 1.64)),
    passage = throughRoof(level, point(8, 3, 4.7))
  assert.ok(passage.cutoff > hall.cutoff * 3 && passage.gain > hall.gain * 2)
  const l = roofRain(24000, 0),
    r = roofRain(24000, 1)
  assert.deepEqual(l, roofRain(24000, 0))
  assert.notDeepEqual(l, r)
  for (const samples of [l, r]) {
    const rms = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length)
    assert.ok(rms > 0.018 && rms < 0.13)
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) < 0.95))
  }
})
