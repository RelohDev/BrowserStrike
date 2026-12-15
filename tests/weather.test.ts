import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Crosswind } from '../src/client/weather.ts'
test('Wiatr ugina przewody niezależnie od FPS i zamiera razem z zegarem hali', () => {
  function at(fps: number) {
    const gust = new Crosswind()
    for (let i = 0; i < 8 * fps; i++) gust.step(1 / fps, 1.57)
    const result = { ...gust.main, ripple: gust.ripple.value }
    assert.ok(Math.abs(gust.main.value) + Math.abs(gust.ripple.value) > 0.002)
    gust.step(0, 12)
    assert.deepEqual(result, { ...gust.main, ripple: gust.ripple.value })
    return result
  }
  for (const fps of [24, 36, 60, 144]) assert.deepEqual(at(fps), at(120))
})
test('Przewód wraca do spoczynku po ustaniu podmuchów. Deszcz zwiększa amplitudę drgań', () => {
  const dry = new Crosswind(),
    rain = new Crosswind()
  let a = 0,
    b = 0
  for (let i = 0; i < 1200; i++) {
    dry.step(1 / 40, 1)
    rain.step(1 / 40, 1.57)
    a = Math.max(a, Math.abs(dry.main.value) + Math.abs(dry.ripple.value))
    b = Math.max(b, Math.abs(rain.main.value) + Math.abs(rain.ripple.value))
  }
  assert.ok(a > 0.03 && b > a * 1.5 && b < 0.4)
  for (let i = 0; i < 600; i++) rain.step(1 / 40, 0)
  for (const mode of [rain.main, rain.ripple])
    assert.ok(Math.abs(mode.value) + Math.abs(mode.velocity) < 0.00015)
})
