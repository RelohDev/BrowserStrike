import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Broadside, cols, dy, top, printPosition } from '../src/client/broadside.ts'
import { body } from '../src/shared/rules.ts'
import { levels } from '../src/shared/level.ts'

const loc = { x: 0, y: top, z: 0, nx: 1, nz: 0, design: 0, phase: 1.75, fan: 0.63 }
const runner = { ...body({ x: 0.68, y: 0, z: -0.46 }, 0), vz: 5 }

test('Przy tym samym czasie arkusz ma taki sam kształt przy 24, 60 i 144 FPS. Pauza zatrzymuje ruch', () => {
  function run(fps: number) {
    const b = new Broadside(loc)
    for (let i = 0; i < fps * 2; i++) b.step(1 / fps, i < fps * 0.5 ? runner : undefined)
    const pos = structuredClone(b.p)
    b.step(0, runner)
    assert.deepEqual(b.p, pos)
    return b.p
  }
  const ref = run(90)
  for (const fps of [24, 60, 144]) assert.deepEqual(run(fps), ref)
})
test('Po podmuchu dół arkusza wraca, zaciski nie puszczają, papier nie przecina cegły ani drogi gracza', () => {
  const a = new Broadside(loc),
    b = new Broadside(loc)
  const fixed = structuredClone(a.p.slice(0, cols))
  let delta = 0,
    stretch = 0
  for (let j = 0; j < 390; j++) {
    a.step(1 / 60, j >= 30 && j < 55 ? runner : undefined)
    b.step(1 / 60, { ...runner, x: -0.68 })
    assert.deepEqual(a.p.slice(0, cols), fixed)
    for (let i = cols; i < a.p.length; i++) {
      const p = a.p[i],
        u = a.p[i - cols]
      assert.ok(p.y + top > 2.6 && p.z >= -0.134 && p.z <= 0.315)
      stretch = Math.max(stretch, Math.abs(Math.hypot(p.x - u.x, p.y - u.y, p.z - u.z) / dy - 1))
      delta = Math.max(delta, Math.abs(b.p[i].z - p.z))
    }
  }
  assert.ok(delta > 0.19 && stretch < 0.04)
  for (let i = cols; i < a.p.length; i++) assert.ok(Math.abs(a.p[i].z - b.p[i].z) < 0.001)
})
test('Nie ma arkusza przy podestach, skrzyniach i schodach', () => {
  let n = 0
  for (const l of Object.values(levels))
    for (const b of l.blocks) {
      if (b.kind === 'floor' || b.kind === 'wall' || b.y + b.h * 0.5 < 0.85 || b.y - b.h * 0.5 > top + 0.5)
        continue
      n++
      assert.equal(printPosition(l, b.x - 0.56, b.z, 1, 0, 1, []), undefined)
    }
  assert.ok(n > 100)
})
