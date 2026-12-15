import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { block, levels, point } from '../src/shared/level.ts'
import { body } from '../src/shared/rules.ts'
import { bend, sole, shinLength, thighLength } from '../src/client/legs.ts'
import { Stride } from '../src/client/stride.ts'
const hall = levels['hala-02']

test('Nogi utrzymują długość przy zmianie pozycji bioder, a kolana nie przechodzą jedno przez drugie', () => {
  let count = 0
  for (const sign of [-1, 1])
    for (const turn of [-0.29, -0.14, 0.07])
      for (const offset of [0, 0.244]) {
        const c = Math.cos(turn),
          s = Math.sin(turn)
        for (let i = 0; i <= 30; i++) {
          const squat = i / 30
          const dx = sign * (0.154 + 0.038 * squat),
            dz = 0.092 * sign + 0.062 * squat + offset
          const x = dx * c - dz * s - sign * 0.108,
            z = dz * c + dx * s,
            down = 0.734 - 0.527 * squat
          const { yaw, roll, thigh, knee } = bend(x, down, z, sign, turn, squat)
          function segment(r: number, a: number) {
            const across = r * Math.cos(a) * Math.sin(roll),
              forward = -r * Math.sin(a)
            return {
              x: Math.cos(yaw) * across + Math.sin(yaw) * forward,
              z: Math.cos(yaw) * forward - Math.sin(yaw) * across,
              down: r * Math.cos(a) * Math.cos(roll),
            }
          }
          const top = segment(thighLength, thigh),
            bottom = segment(shinLength, thigh + knee)
          const outward = sign * ((top.x + sign * 0.108) * c + top.z * s)
          assert.ok(outward > 0.082, 'kolano wchodzi w drugą nogę ' + outward)
          const span = Math.hypot(x, z, down)
          if (span <= 0.805) {
            assert.ok(
              Math.hypot(top.x + bottom.x - x, top.z + bottom.z - z, top.down + bottom.down - down) < 1e-6,
            )
            count++
          }
        }
      }
  assert.ok(count > 330)
})

test('Podeszwa uwzględnia przednią część buta na stopniu oraz wysokość obu stopni', () => {
  const p = body(point(9.7, -7.94, 0.18), 0)
  const left = sole(hall, p, -0.15, -0.092, -1),
    right = sole(hall, p, 0.15, 0.092, 1)
  assert.equal(left.y, 0.18)
  assert.equal(right.y, 0.36)
  assert.ok(right.z < -7.8)
  const stride = new Stride()
  stride.update(p, 1 / 60)
  assert.ok(Math.abs(stride.target(p, 1, 1 / 60, hall).lift - 0.18) < 1e-5)
  p.yaw = Math.PI
  assert.equal(sole(hall, p, 0.15, 0.092, 1).y, 0.18)
})
test('Krok na wprost i po skosie zatrzymuje się przed ścianą, wysoki podest nie blokuje stopy od góry', () => {
  const p = body(point(0, 0), 0)
  const low = block('wall', 0, 0.56, 6, 0.4, 2)
  const high = block('platform', 0, 0.56, 6, 0.4, 0.25, 2.4)
  for (const n of [-1, 1])
    for (const yaw of [-0.45, 0, 0.32]) {
      p.yaw = yaw
      const near = sole({ ...hall, blocks: [low] }, p, n * 0.15, 0.65, n)
      const far = sole({ ...hall, blocks: [high] }, p, n * 0.15, 0.65, n)
      assert.ok(near.z > 0 && near.z + 0.166 * Math.cos(yaw + n * 0.055) < 0.36)
      assert.ok(far.z > 0.44)
    }
})
