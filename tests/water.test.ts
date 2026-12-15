import test from 'node:test'
import assert from 'node:assert/strict'
import { halls, levels, surface, point, wallDistance } from '../src/shared/level.ts'
import { depthAt, puddle, wet } from '../src/shared/water.ts'
import { body, keys, idle } from '../src/shared/rules.ts'
import { unitsPerStep } from '../src/shared/pace.ts'
import { capacity, Ripples, rippleSeconds, printSeconds } from '../src/client/ripples.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import { renderSound, surfaces, impacts } from '../src/client/audio-palette.ts'

test('Woda leży na betonie pod dachem na każdej z pięciu map i nie zalewa startów', () => {
  let total = 0
  for (const level of Object.values(halls)) {
    assert.ok(level.puddles?.length)
    for (const start of level.starts.flat()) assert.equal(wet(level.puddles, start), false)
    for (const pool of level.puddles) {
      total++
      const v = point(pool.x, pool.z, 0.012)
      assert.equal(surface({ ...level, puddles: undefined }, v), 'beton')
      assert.equal(surface(level, v), 'woda')
      assert.equal(wallDistance(level, v, point(0, 0, 1)), Infinity)
      for (let i = -12; i <= 12; i++)
        for (let j = -12; j <= 12; j++) {
          const x = pool.x + pool.rx * i * 0.1,
            z = pool.z + pool.rz * j * 0.1
          if (depthAt(pool, x, z) > 0)
            assert.equal(
              wallDistance(level, point(x, z, 0.1), point(0, 0, 1)),
              Infinity,
              level.id + ' ' + [x, z],
            )
        }
    }
  }
  assert.equal(total, 17)
})

test('Spokojna tafla i powrót do spoczynku, ruch, kontakt przy lądowaniu i górny limit liczby fal', () => {
  const level = levels['hala-01'],
    pool = level.puddles![0]
  const p = { ...body(point(pool.x, pool.z, 0.012), 0), id: 4 }
  const water = new Ripples()
  water.contact(level, p, 1)
  assert.equal(water.hits.length, 0)
  p.vz = 4.4
  p.pace += unitsPerStep
  water.contact(level, p, 1.1)
  const energy = water.hits[0].energy
  water.contact(level, p, 1.13)
  assert.equal(water.hits.length, 1)
  p.vz = 0
  p.land = 8
  p.impact = 6
  water.contact(level, p, 1.18)
  assert.equal(water.hits.length, 2)
  assert.ok(water.hits[1].energy > energy)
  p.ground = false
  p.vx = 4
  p.y = 0.7
  water.contact(level, p, 1.2)
  water.emit(level, p, 1.23, 1)
  assert.equal(water.hits.length, 2)
  p.y = 0.01
  for (let i = 0; i < 30; i++) water.emit(level, p, 1.25 + i * 0.01, 1)
  water.update(1.6)
  assert.equal(water.count, capacity)
  assert.equal(water.data[0], p.x)
  assert.ok(Math.abs(water.data[2] - 0.17) < 0.00001)
  water.update(1.6 + rippleSeconds)
  assert.equal(water.count, 0)
  water.reset()
  assert.equal(water.traces.size, 0)
})

test('Materiał wody wpływa na ślizg tylko w granicach widocznego obrysu', async () => {
  await initPhysics()
  const run = (scale: number) => {
    const level = { ...levels['hala-01'], puddles: scale ? [puddle(0, -9, scale, scale)] : [] }
    const p = { ...body(point(0, -10, 0.012), 0), vz: 5 }
    const motion = new Motion(level)
    try {
      for (let i = 0; i < 34; i++) motion.step(p, { ...idle(), z: 1, bits: keys.slide }, 40)
      return p.z + 10
    } finally {
      motion.free()
    }
  }
  const dry = run(0),
    part = run(0.49),
    all = run(2.2)
  assert.ok(part > dry + 0.08 && all > part + 0.075 && all < 2.6)
  for (const sound of [surfaces.woda, impacts.woda]) {
    const samples = renderSound(sound, 1)
    assert.ok(samples.every((x) => Number.isFinite(x) && Math.abs(x) <= 1))
    assert.ok(Math.max(...samples) > 0.1)
  }
})

test('Fala pod właściwym butem i osobne wysychanie podeszw, bez ujawniania cudzych śladów', () => {
  const level = levels['hala-02'],
    pool = level.puddles![0]
  const p = { ...body(point(pool.x, pool.z), 0), id: 2, vz: 3 }
  const left = { anchor: point(p.x - 0.18, p.z) },
    right = { anchor: point(p.x + 0.18, p.z) }
  const ripples = new Ripples()
  const place = (time: number) => ripples.contact(level, p, time, [left, right])
  ripples.prints.follow(2)
  place(1)
  assert.equal(ripples.hits.length, 0)
  p.pace = unitsPerStep
  place(1.11)
  assert.equal(ripples.hits[0].x, right.anchor.x)
  place(1.16)
  assert.equal(ripples.hits.length, 1)
  p.pace = unitsPerStep * 2
  place(1.32)
  assert.equal(ripples.hits[1].x, left.anchor.x)
  for (let i = 0; i < 4; i++) {
    p.z += 1.1
    left.anchor.z = right.anchor.z = p.z
    p.pace += unitsPerStep
    place(1.52 + 0.2 * i)
  }
  const marks = ripples.prints.marks
  assert.ok(marks.length >= 2)
  assert.ok(marks.at(-2)!.strength * marks.at(-1)!.strength < 0)
  const n = marks.length
  p.id = 3
  place(2.15)
  p.pace += unitsPerStep
  place(2.22)
  assert.equal(marks.length, n)
  ripples.update(2.4)
  assert.ok(Math.abs(ripples.prints.data[3]) > 0.1)
  ripples.update(2.4 + printSeconds)
  assert.equal(marks.length, 0)
  assert.ok(ripples.prints.data.every((x) => x === 0))
  ripples.prints.place(level, point(pool.x, pool.z), 0, 1, 9)
  ripples.prints.place(level, point(0, -10), 0, 1, 9.3)
  assert.equal(marks.length, 1)
  ripples.prints.follow(4)
  assert.equal(marks.length, 0)
})

test('Nie ma fantomowego kroku po korekcie licznika, w pauzie i po powrocie do kadru', () => {
  const level = levels['hala-02'],
    pool = level.puddles![0],
    water = new Ripples()
  const p = { ...body(point(pool.x, pool.z), 0), id: 1, vz: 4 }
  for (const [t, i] of [
    [1, 0.97],
    [1.05, 1.03],
    [1.1, 0.98],
    [1.14, 1.04],
    [1.14, 1.04],
    [2, 4.1],
  ]) {
    p.pace = i * unitsPerStep
    water.contact(level, p, t)
  }
  assert.equal(water.hits.length, 1)
})
