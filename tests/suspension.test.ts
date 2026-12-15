import { test } from 'node:test'
import assert from 'node:assert/strict'
import { halls, levels, point } from '../src/shared/level.ts'
import { body } from '../src/shared/rules.ts'
import { overhead, Suspension, stopAngle } from '../src/client/suspension.ts'

const gallery = overhead(levels.drukarnia).find((p) => p.mark === 'link')!
test('Mocowania tablic i skrajne położenie lamp zachowują prześwit nad pełnym skokiem', () => {
  let count = 0
  for (const l of Object.values(halls)) {
    const list = overhead(l)
    assert.equal(list.length, l.id === 'drukarnia-mala' ? 1 : l.id.startsWith('drukarnia') ? 9 : 0)
    for (const p of list) {
      count++
      const radius = p.pivot - p.y + 0.61
      const range = radius * Math.sin(stopAngle) + 0.12
      assert.ok(p.pivot - p.y > 1)
      for (const b of l.blocks) {
        if (
          Math.abs(p.x - b.x) >= (p.width + b.w) * 0.5 + 0.35 ||
          Math.abs(p.z - b.z) >= b.d * 0.5 + range + 0.33
        )
          continue
        const space = p.y - 0.61 - (b.y + b.h * 0.5)
        assert.ok(space > 2.59, l.id + ' ' + p.mark + ' ' + b.kind + ' ' + space)
      }
    }
  }
  assert.equal(count, 19)
})

test('Nawiew daje tę samą fazę przy różnych FPS i zatrzymuje się podczas pauzy', () => {
  function step(fps: number) {
    const s = new Suspension(gallery)
    for (let i = 0; i < 5 * fps; i++) s.advance(1 / fps)
    const { angle, speed } = s
    for (let i = 0; i < fps; i++) s.advance(0)
    assert.equal(s.angle, angle)
    assert.equal(s.speed, speed)
    return { angle, speed }
  }
  const check = step(60)
  assert.ok(Math.abs(check.angle) + Math.abs(check.speed) > 0.001)
  for (const fps of [24, 36, 72, 144]) assert.deepEqual(step(fps), check)
})

test('Przejście i lądowanie obok wahadła, wygaszanie ruchu i mechaniczny ogranicznik', () => {
  const moving = new Suspension(gallery),
    quiet = new Suspension(gallery)
  const me = body(point(gallery.x, gallery.z - 0.3, 3.06), 0)
  me.vz = 4.8
  const other = { ...me, x: me.x + 6 }
  for (let i = 0; i < 9; i++) {
    moving.advance(1 / 60, me, 0)
    quiet.advance(1 / 60, other, 0)
  }
  assert.equal(quiet.angle, 0)
  assert.ok(moving.angle < -0.001)
  me.vz = 0
  me.impact = 6
  me.land = 8
  me.ground = true
  me.z += 1
  const before = moving.speed
  moving.advance(1 / 60, me, 0)
  assert.ok(moving.speed > before + 0.018)
  for (let i = 0; i < 360; i++) {
    moving.advance(1 / 30, me, 0)
    assert.ok(Math.abs(moving.angle) <= stopAngle)
  }
  assert.ok(Math.abs(moving.angle) + Math.abs(moving.speed) < 0.001)
  moving.speed = -9
  moving.advance(1 / 120, undefined, 0)
  assert.equal(moving.angle, -stopAngle)
  assert.ok(moving.speed > 0)
})
