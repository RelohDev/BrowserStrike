import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { levels, point, type Level } from '../src/shared/level.ts'
import { body, keys, idle, standard, eye, type Body } from '../src/shared/rules.ts'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { runningCue, climbDuration, climbPhase, climbSteps } from '../src/shared/climb.ts'
await initPhysics()
await initNavigation()
const level = levels['hala-02'],
  run = { ...idle(), z: 1, bits: keys.jump }
const start = (gap = 1.5) => ({ ...body(point(5.7, -11.2 - gap, 0.012), 0), vz: 5 })
test('Rozbieg rozszerza okno chwytu i zachowuje część prędkości na górze', () => {
  const motion = new Motion(level)
  try {
    for (let i = 35; i <= 205; i++) {
      const gap = i * 0.01,
        p = start(gap)
      let catches = 0,
        jumps = 0,
        tuck = 0,
        time = 0
      for (; time < 48; time++) {
        const prev = eye(p)
        if (motion.step(p, run, 40)) jumps++
        assert.ok(Math.abs(eye(p).y - prev.y) < 0.19)
        if (p.climb) {
          assert.ok(climbDuration(p.climb) < climbSteps)
          assert.ok(climbPhase(p.climb) > 0 && climbPhase(p.climb) < 1)
          if (p.climb.step === 1 && p.climb.carry?.caught) catches++
        }
        tuck = Math.max(tuck, p.crouch)
        if (p.z > -11.2) assert.ok(p.y >= 1.4)
        if (p.ground) break
      }
      assert.equal(jumps, 1)
      if (i !== 81) assert.equal(catches, i > 81 ? 1 : 0)
      assert.ok(tuck > 0.5)
      assert.ok(p.ground && !p.climb && !p.takeoff && Math.abs(p.y - 1.412) < 0.003, 'odległość ' + gap)
      assert.ok(Math.abs(p.z + 10.69) < 0.002)
      assert.equal(p.crouch, 0)
      assert.ok(Math.abs(p.vz - 2.8) < 0.001)
      if (i === 205) assert.equal(time + 1, 44)
    }
  } finally {
    motion.free()
  }
})
test('Puszczenie klawisza, anulowanie, spadanie i skok zbyt daleko od skrzyni wykluczają chwyt', () => {
  const m = new Motion(level)
  try {
    for (const choice of ['far', 'release', 'back', 'walk', 'crouch', 'noRun', 'fall', 'coyote']) {
      const p = start(choice === 'far' ? 2.12 : 1.55)
      if (choice === 'noRun') p.vz = 0
      if (choice === 'fall') Object.assign(p, { y: 0.49, vy: -2, ground: false, z: -11.82 })
      if (choice === 'coyote') Object.assign(p, { ground: false, edgeGrace: 3 })
      for (let n = 0; n < 45; n++) {
        const input = { ...run }
        if (n === 4) {
          if (choice === 'release') input.bits = 0
          if (choice === 'back') input.bits |= keys.cancel
          if (choice === 'walk') input.bits |= keys.walk
          if (choice === 'crouch') input.bits |= keys.crouch
        }
        m.step(p, input, 40)
        assert.equal(p.climb, 0, choice)
        if (n >= (choice === 'far' ? 18 : 4)) assert.equal(p.takeoff, 0, choice)
      }
    }
  } finally {
    m.free()
  }
})
test('Wysokość jest liczona od podłoża przy wybiciu. Nie da się złapać piętrowego ładunku ani wejść pod niski strop', () => {
  const box = level.blocks.find((b) => b.kind === 'box' && Math.abs(b.x - 5.7) < 0.1)!
  assert.ok(box)
  const high: Level = {
    ...level,
    blocks: level.blocks.map((b) => (b === box ? { ...b, y: 0.98, h: 1.96 } : b)),
  }
  const roof: Level = {
    ...level,
    blocks: [...level.blocks, { kind: 'platform', x: 5.7, y: 3.18, z: -10, w: 3, d: 3, h: 0.2 }],
  }
  for (const l of [high, roof]) {
    const p = start()
    const m = new Motion(l)
    try {
      assert.equal(runningCue(l, p), false)
      for (let i = 0; i < 46; i++) {
        m.step(p, run, 40)
        assert.equal(p.climb, 0)
        assert.ok(p.y < 0.76)
      }
    } finally {
      m.free()
    }
  }
})
test('Przerwanie w powietrzu nie odnawia skoku. Zwolnienie biegu zatrzymuje postać na skrzyni', () => {
  const m = new Motion(level)
  try {
    for (const choice of ['back', 'release', 'turn']) {
      const p = start()
      for (let i = 0; i < 15; i++) m.step(p, run, 40)
      assert.ok(p.climb && p.climb.carry?.caught)
      assert.equal(p.takeoff, 0)
      if (choice === 'back') {
        m.step(p, { ...idle(), bits: keys.cancel }, 40)
        assert.ok(!p.ground && !p.climb)
        assert.equal(m.step(p, run, 40), false)
        for (let i = 0; i < 36; i++) m.step(p, idle(), 40)
        assert.ok(p.y < 0.05 && p.ground)
      } else {
        const input = choice === 'release' ? idle() : { ...run, yaw: Math.PI }
        while (p.climb) m.step(p, input, 40)
        assert.ok(p.ground && p.y > 1.4)
        assert.equal(p.vz, 0)
      }
    }
  } finally {
    m.free()
  }
})
test('Przewidywanie z pakietu podczas skoku i po chwycie odtwarza serwer bez kolejnego wybicia', () => {
  const game = new Match({ ...standard, expanded: true, profile: 2 })
  const m = new Motion(level),
    predictions: Body[] = []
  try {
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    const p = game.s.people[0]
    Object.assign(p, start())
    for (let seq = 1; seq <= 44; seq++) {
      const i = { ...run, seq }
      game.input(0, i)
      game.step()
      for (const q of predictions) m.step(q, i, 40)
      if (seq === 4 || seq === 17) {
        const snap = unpack(packSnapshot(game.s))
        assert.ok(snap.t === 'state')
        const q = snap.people[0]
        if (seq === 4) {
          assert.ok(q.takeoff)
          Object.freeze(q.takeoff)
        } else {
          assert.ok(q.climb && q.climb.carry?.caught)
          Object.freeze(q.climb.carry)
          Object.freeze(q.climb)
        }
        predictions.push({ ...q })
      }
      for (const q of predictions)
        for (const k of [
          'x',
          'y',
          'z',
          'vx',
          'vy',
          'vz',
          'crouch',
          'climb',
          'takeoff',
          'ground',
          'land',
        ] as const)
          assert.deepEqual(q[k], p[k])
    }
    assert.ok(p.ground && p.y > 1.4)
    for (const k of ['jump', 'land', 'grip'])
      assert.equal(game.events.filter((e) => e.id === 0 && e.kind === k).length, 1, k)
  } finally {
    m.free()
    game.free()
  }
})
