import assert from 'node:assert/strict'
import { test } from 'node:test'
import { block, levels, point } from '../src/shared/level.ts'
import { dropStart, flight, settle } from '../src/shared/drop.ts'
import { body, HZ } from '../src/shared/rules.ts'

const floor = block('floor', 0, 0, 10, 10, 0.2, -0.2)
const room = { ...levels['hala-01'], blocks: [floor] }

test('Przedmiot zachowuje część ruchu, odbija się i zatrzymuje na wspólnej pozycji', () => {
  const p = body(point(0, 0, 0.012), 0)
  p.vx = 4
  const start = dropStart(p, 700)
  const goal = settle(room, p, start)
  assert.ok(goal.x > 0.23 && goal.z > 0.2)
  const first = flight(goal, start, 700)
  assert.ok(first.y > 1)
  assert.equal(first.x, 0)
  const hit = flight(goal, start, first.contact)
  assert.ok(Math.abs(hit.y) < 1e-4)
  assert.ok(flight(goal, start, first.contact + 5).y > hit.y + 0.02)
  for (const fps of [20, 30, 60, 144]) {
    let touches = 0
    let prior = 700
    let end = first
    for (let i = 1; i <= fps * 2; i++) {
      const now = 700 + (i * HZ) / fps
      end = flight(goal, start, now)
      assert.ok(end.y >= 0 && end.x <= goal.x + 1e-5)
      if (prior < end.contact && now >= end.contact) touches++
      prior = now
    }
    assert.equal(touches, 1)
    assert.equal(end.y, 0)
    assert.equal(end.spin, 0)
    assert.equal(end.x, goal.x)
  }
})
test('Położenie po upuszczeniu uwzględnia ścianę i skraj podestu', () => {
  const p = body(point(0, 0, 0.012), 0)
  p.yaw = Math.PI * 0.5
  p.vx = 5
  const wall = block('wall', 0.56, 0, 0.04, 4, 3)
  const target = settle({ ...room, blocks: [floor, wall] }, p, dropStart(p, 30))
  assert.ok(target.x > 0 && target.x < 0.4)
  const deck = block('platform', -1, 0, 2.4, 4, 0.2, 2.86)
  p.y = 3.072
  const upper = settle({ ...room, blocks: [floor, deck] }, p, dropStart(p, 32))
  assert.ok(upper.x <= 0.2 && Math.abs(upper.y - 3.06) < 1e-6)
})
test('Kucnięcie skraca opadanie, prędkość pionowa zmienia siłę kontaktu', () => {
  const p = body(point(0, 0, 0.012), 0)
  const at = () => flight(point(0, 0), dropStart(p, 0), 0)
  const normal = at()
  p.crouch = 1
  assert.ok(at().contact < normal.contact)
  p.crouch = 0
  p.vy = -6
  assert.ok(at().speed > normal.speed)
})
