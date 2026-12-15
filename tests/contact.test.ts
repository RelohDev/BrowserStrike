import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { idle, keys, body } from '../src/shared/rules.ts'
import { levels, point } from '../src/shared/level.ts'
import { advanceFragment, contactNormal } from '../src/client/fragments.ts'
import { lightField } from '../src/client/irradiance.ts'
import { climb, tumble, shards, paper, renderSound, sampleRate } from '../src/client/audio-palette.ts'
import { Spring, ViewMotion, CarryMotion, obstruction } from '../src/client/camera.ts'

await initPhysics()
const jump = { ...idle(), bits: keys.jump }
const map = levels['hala-02']

test('Wyjście poza krawędź daje cztery kroki tolerancji, bez drugiego skoku', () => {
  const motion = new Motion(map)
  try {
    for (const late of [1, 4, 5, 9]) {
      const p = body(point(8.7, 0, 1.44), 0)
      for (let i = 0; i < 36 && p.ground; i++) motion.step(p, { ...idle(), x: -1 }, 40)
      assert.ok(!p.ground)
      for (let i = 1; i < late; i++) motion.step(p, idle(), 40)
      assert.equal(motion.step(p, jump, 40), late <= 4)
      if (late <= 4) assert.ok(p.vy > 4)
      motion.step(p, idle(), 40)
      assert.equal(motion.step(p, jump, 40), false)
    }
  } finally {
    motion.free()
  }
})
test('Wciśnięcie przed lądowaniem działa raz, stare żądanie wygasa', () => {
  const motion = new Motion(map)
  try {
    for (const y of [0.13, 1.33]) {
      const p = { ...body(point(0, -10, y), 0), ground: false, vy: -4 }
      let jumps = 0,
        impact = 0
      for (let i = 0; i < 75; i++) {
        jumps += Number(motion.step(p, i === 0 ? jump : idle(), 40))
        impact = Math.max(impact, p.impact)
      }
      assert.equal(jumps, y < 1 ? 1 : 0)
      assert.ok(impact > 4)
      assert.equal(p.impact, 0)
      assert.equal(p.jumpBuffer, 0)
    }
  } finally {
    motion.free()
  }
})
test('Podłoże wyhamowuje szybciej niż powietrze, prędkość lądowania zależy od wysokości', () => {
  const motion = new Motion(map)
  try {
    const fall = (height: number) => {
      const p = { ...body(point(0, -10, height), 0), ground: false, vx: 4 }
      motion.step(p, idle(), 40)
      assert.ok(p.vx > 3.9 && p.vx < 4)
      for (let n = 0; n < 100 && !p.ground; n++) motion.step(p, idle(), 40)
      const before = p.vx
      motion.step(p, idle(), 40)
      assert.ok(before - p.vx > 0.6)
      return p.impact
    }
    assert.ok(fall(3.06) > fall(0.81) * 1.7)
  } finally {
    motion.free()
  }
})
test('Ugięcie po lądowaniu, powrót kamery i schody przy 20, 30, 60 i 144 FPS', () => {
  const heights = [20, 30, 60, 144].map((fps) => {
    const f = new ViewMotion(),
      p = body(point(0, 0), 0)
    f.update(p, 1.64, 1 / fps)
    const stair = f.update(p, 1.82, 1 / fps)
    assert.ok(stair > 1.64 && stair < 1.82)
    p.land = 8
    p.impact = 12
    const down = f.update(p, 1.82, 1 / fps)
    assert.ok(down < 1.82 && down >= 1.759)
    for (let i = 1; i < fps; i++) f.update(p, 1.82, 1 / fps)
    assert.ok(Math.abs(f.compression.value) < 1e-6)
    assert.equal(f.update(p, 5.1, 1 / fps), 5.1)
    const s = new Spring()
    s.velocity = -3
    for (let i = 0; i < fps / 2; i++) s.follow(0.18, 2, 1 / fps)
    return s.value
  })
  assert.ok(Math.max(...heights) - Math.min(...heights) < 1e-10)
})

test('Szybkie drobiny nie przecinają cienkiej szyby, odbijają się i wytracają pęd', () => {
  const level = levels.drukarnia
  const p = point(8, 3, 4.6),
    v = point(0, 39, 0)
  const n = contactNormal(level, p, point(8, 4.88, 4.6))
  assert.deepEqual(n, { x: 0, y: 0, z: -1 })
  advanceFragment(level, p, v, 0.07, 0.45, 0.65)
  assert.ok(p.z < 4.88 && v.z < 0 && Math.abs(v.z) < 19)
  const q = point(2, -8, 2.1),
    u = point(1.3, 1, 0.2)
  let resting = false
  for (let i = 0; i < 190 && !resting; i++) {
    resting = advanceFragment(map, q, u, 1 / 30, 0.47, 0.8)
    assert.ok(q.y >= 0)
  }
  assert.ok(resting)
  assert.ok(q.y < 0.01)
  assert.deepEqual(u, point(0, 0))
})

test('Swobodny lot przy 20 i 120 FPS ma ten sam czas i tor', () => {
  function step(fps: number) {
    const p = point(0, -10, 2),
      v = point(0.83, 1.77, 1.23)
    for (let i = 0; i < fps * 0.5; i++) advanceFragment(map, p, v, 1 / fps, 0.45, 0.75)
    return p
  }
  const a = step(20),
    b = step(120)
  assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6)
})
test('Pole światła rozróżnia wolne przejście, podest i bliskość okna', () => {
  const { w, h, d, data } = lightField(map)
  const probe = (x: number, y: number, z: number, channel: number) =>
    data[4 * ((Math.floor(d / 2 + z * 3) * h + Math.floor(y * 3)) * w + Math.floor(w / 2 + x * 3)) + channel]
  assert.equal(data.length, w * h * d * 4)
  assert.ok(probe(9, 0.66, 0, 1) > probe(0, 0.66, -7, 1) + 110)
  assert.ok(probe(11.45, 6.6, 0, 3) > probe(0, 6.6, 0, 3) + 90)
})

test('Ręce cofają się przy bryle, a po obrocie i zmianie widoku wracają bez skoku na granicy kąta', () => {
  const pos = point(-0.5, -2.015, 1.64)
  assert.ok(obstruction(map, pos, 0, 0) > 0.95)
  assert.equal(obstruction(map, pos, Math.PI, 0), 0)
  const simulate = (fps: number) => {
    const motion = new CarryMotion()
    const frame = 1 / fps
    motion.update(3, map, point(1, -8, 1.64), 0, 0, frame)
    for (let i = 0; i < fps / 2; i++) motion.update(3, map, pos, 0, 0, frame)
    assert.ok(motion.close.value > 0.95)
    motion.update(3, map, pos, Math.PI - 0.001, 0, frame)
    const wrapped = motion.update(3, map, pos, -Math.PI + 0.001, 0, frame)
    assert.ok(Math.abs(wrapped.turn) < 0.002)
    assert.equal(motion.update(4, map, pos, 0, 0, frame).turn, 0)
    return motion.close.value
  }
  assert.equal(simulate(30), simulate(60))
})
test('Odgłosy ruchu, papieru i szkła mają skończone, zróżnicowane próbki bez obcięcia', () => {
  for (const sound of [climb, tumble, shards, paper]) {
    const a = renderSound(sound, 0)
    assert.ok(a.length > sampleRate * 0.25 && a.length < sampleRate)
    assert.ok(a.every((x) => Number.isFinite(x) && Math.abs(x) < 1))
    assert.ok(a.some((x) => Math.abs(x) > 0.1))
    assert.notDeepEqual(a, renderSound(sound, 2))
    assert.ok(Math.abs(a[a.length - 1]) < 0.003)
  }
})
