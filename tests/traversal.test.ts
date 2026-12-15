import { test } from 'node:test'
import assert from 'node:assert/strict'
import { climbAt, climbCue, climbSteps } from '../src/shared/climb.ts'
import { levels, point, type Level } from '../src/shared/level.ts'
import { HZ, body, idle, keys, standard, type Body } from '../src/shared/rules.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import { Match } from '../src/server/match.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { Stride } from '../src/client/stride.ts'
await initPhysics()
await initNavigation()

const hall = levels['hala-02']
const jump = { ...idle(), z: 1, bits: keys.jump }
const pos = () => body(point(5.7, -11.72, 0.012), 0)

test('Sygnał na torze uwzględnia dwa kroki ruchu, a stojący gracz wykorzystuje cały zasięg', () => {
  for (const [x, edge] of [
    [5.7, -11.2],
    [-6, 9.3],
  ]) {
    const p = body(point(x, edge - 0.795, 0.012), 0)
    assert.ok(climbCue(hall, p, 1 / HZ))
    p.vz = 5
    assert.ok(climbAt(hall, p))
    assert.ok(!climbCue(hall, p, 1 / HZ))
    p.z += (2 * p.vz) / HZ
    assert.ok(climbCue(hall, p, 1 / HZ))
    assert.ok(climbAt(hall, { ...p, z: p.z - (2 * p.vz) / HZ }))
  }
})

test('Każda strona Hali 02 oraz oba magazyny Drukarni mają dostępne niskie skrzynie', () => {
  for (const [id, x, z, yaw, height] of [
    ['hala-02', 5.7, -11.72, 0, 1.4],
    ['hala-02', -6, 12.05, Math.PI, 1.4],
    ['drukarnia', 30.35, -5, Math.PI / 2, 1.25],
    ['drukarnia', -31, 24, -Math.PI / 2, 1.15],
  ] as const) {
    const map = levels[id],
      m = new Motion(map)
    try {
      const p = body(point(x, z, 0.012), 0)
      p.yaw = yaw
      const plan = climbAt(map, p)
      assert.ok(plan)
      let takeoffs = 0
      for (let i = 0; i < climbSteps + 5; i++) {
        if (m.step(p, { ...jump, yaw, z: i ? 0 : 1 }, 40)) takeoffs++
        if (i < climbSteps - 1) assert.ok(!p.ground && p.climb)
        // The feet pass above the upper edge before entering the crate.
        if (Math.hypot(p.x - x, p.z - z) > Math.hypot(plan.dx, plan.dz) - 0.51) assert.ok(p.y >= height)
      }
      assert.equal(takeoffs, 1)
      assert.ok(Math.abs(p.y - height) < 0.02 && p.ground && !p.climb)
      assert.ok(Math.hypot(x + plan.dx - p.x, z + plan.dz - p.z) < 0.025)
    } finally {
      m.free()
    }
  }
})
test('Niski strop, narożnik, przykucnięcie i zła orientacja uniemożliwiają wspinanie', () => {
  const ceiling: Level = {
    ...hall,
    blocks: [...hall.blocks, { kind: 'platform', x: 5.7, z: -11.2, y: 2.2, w: 3, d: 4, h: 0.16 }],
  }
  assert.equal(climbAt(ceiling, pos()), 0)
  for (const patch of [{ x: 6.8 }, { yaw: Math.PI / 2 }, { z: -12.25 }, { ground: false }, { crouch: 0.7 }]) {
    assert.equal(climbAt(hall, { ...pos(), ...patch }), 0)
  }
  for (const [map, input] of [
    [ceiling, jump],
    [hall, { ...jump, z: 0 }],
    [hall, { ...jump, bits: keys.crouch | keys.jump }],
  ] as const) {
    const m = new Motion(map)
    const p = pos()
    try {
      assert.equal(m.step(p, input, 40), true)
      assert.ok(!p.climb && p.vy > 0)
    } finally {
      m.free()
    }
  }
})
test('Cofnięcie przerywa podciągnięcie i nie tworzy drugiego skoku w powietrzu', () => {
  const m = new Motion(hall),
    p = pos()
  try {
    for (let i = 0; i < 12; i++) m.step(p, jump, 40)
    assert.ok(p.climb && !p.ground && p.y > 0.3)
    m.step(p, { ...idle(), z: -1 }, 40)
    assert.ok(!p.climb && !p.ground && p.vy <= 0)
    assert.equal(m.step(p, jump, 40), false)
    for (let i = 0; i < 40; i++) m.step(p, idle(), 40)
    assert.ok(p.ground && p.y < 0.02 && p.z < -11.42)
  } finally {
    m.free()
  }
})
test('Powtórzenie wspinania z pakietu pośredniego ma ten sam wynik co ruch na serwerze', () => {
  const game = new Match({ ...standard, expanded: true, profile: 2 })
  const prediction = new Motion(hall)
  try {
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    const p = game.s.people[0]
    Object.assign(p, pos())
    let replay: Body | undefined
    for (let seq = 1; seq <= climbSteps; seq++) {
      const cmd = { ...jump, seq, z: seq === 1 ? 1 : 0, bits: seq === 1 ? keys.jump : 0 }
      game.input(0, cmd)
      game.step()
      if (seq === 11) {
        const snap = unpack(packSnapshot(game.s))
        assert.ok(snap.t === 'state' && snap.people[0].climb)
        Object.freeze(snap.people[0].climb)
        replay = { ...snap.people[0] }
      } else if (replay) prediction.step(replay, cmd, 40)
      if (replay)
        for (const k of ['x', 'y', 'z', 'climb', 'ground', 'land'] as const) assert.deepEqual(replay[k], p[k])
    }
    assert.ok(p.ground && p.y > 1.4)
    for (const kind of ['jump', 'land'])
      assert.equal(game.events.filter((e) => e.id === 0 && e.kind === kind).length, 1)
  } finally {
    game.free()
    prediction.free()
  }
})
test('Stopa w fazie podparcia pozostaje w miejscu również przy zmianie liczby klatek', () => {
  for (const fps of [30, 60, 144]) {
    const walk = new Stride(),
      p = body(point(0, 0), 0)
    p.vz = 4.8
    let contacts = 0
    const last = [NaN, NaN]
    for (let i = 0; i < fps; i++) {
      p.z += p.vz / fps
      walk.update(p, 1 / fps)
      for (let n = 0; n < 2; n++) {
        const step = walk.target(p, n, 1 / fps)
        if (walk.feet[n].planted) {
          if (Number.isFinite(last[n])) {
            assert.ok(Math.abs(last[n] - step.z - p.z) < 0.0001)
            contacts++
          }
          last[n] = p.z + step.z
        } else last[n] = NaN
      }
    }
    assert.ok(contacts > fps * 0.4)
    p.z = 19
    p.vz = 0
    walk.update(p, 1 / fps)
    assert.ok(Math.abs(walk.target(p, 0, 1 / fps).z) < 0.1)
  }
})

test('Stosy nie wchodzą w inne skrzynie ani w bryły maszyn', () => {
  for (const map of Object.values(levels)) {
    for (const a of map.blocks.filter((b) => b.kind === 'box'))
      for (const b of map.blocks) {
        if (a === b || !(b.kind === 'box' || b.kind === 'press')) continue
        assert.ok(
          Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 0.001 ||
            Math.abs(a.z - b.z) >= (a.d + b.d) / 2 - 0.001 ||
            Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 0.001,
          map.id + ' ' + JSON.stringify([a, b]),
        )
      }
  }
})

test('Bot przejmuje moduł z ładunku i schodzi z powrotem do sieci nawigacyjnej', () => {
  for (const [size, from, device, hops] of [
    [6, point(26, -12), point(31.7, -5, 1.25), 1],
    [6, point(-27, -28), point(-35.2, -26.4, 2.4), 2],
    [2, point(1, 11), point(6.8, 12.5, 1.3), 1],
    [3, point(19, 1), point(22.7, -5, 1.25), 1],
  ] as const) {
    const game = new Match({ ...standard, mode: 'mission', size })
    try {
      game.reset(true)
      const s = game.s,
        p = s.people[2],
        bot = game.bots.get(2)!
      for (const q of s.people) if (q !== p) q.hp = 0
      Object.assign(p, body(from, 0))
      s.holder = -1
      s.device = device
      let entered = 0
      for (let n = 1; n < 600; n++) {
        s.tick = n
        const cmd = bot.act(p, s)
        game.motion.step(p, cmd, 40)
        game.interact(p, cmd)
        if (p.climb && p.climb.step === 1) entered++
        if (s.holder === p.id && p.ground && p.y < 0.08) break
      }
      assert.equal(entered, hops)
      assert.equal(s.holder, p.id)
      assert.ok(!s.device && p.ground && p.y < 0.08)
    } finally {
      game.free()
    }
  }
})

test('Wszystkie podpowiedzi przy niskich ładunkach prowadzą na ich wierzch', () => {
  let attempts = 0
  for (const map of Object.values(levels)) {
    const m = new Motion(map)
    try {
      for (const b of map.blocks.filter((b) => b.kind === 'box' && b.y + b.h / 2 <= 1.46)) {
        for (const gap of [0.332, 0.375, 0.5, 0.75, 0.81])
          for (const yaw of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
            const p = body(
              point(b.x - Math.sin(yaw) * (gap + b.w / 2), b.z - Math.cos(yaw) * (gap + b.d / 2), 0.012),
              0,
            )
            p.yaw = yaw
            if (!climbAt(map, p)) continue
            attempts++
            for (let j = 0; j < climbSteps + 4; j++) m.step(p, { ...jump, yaw, z: j === 0 ? 1 : 0 }, 40)
            assert.ok(
              Math.abs(p.y - (b.y + b.h / 2)) < 0.03 && p.ground,
              map.id + ' ' + JSON.stringify([b.x, b.z, yaw, gap]),
            )
          }
      }
    } finally {
      m.free()
    }
  }
  assert.ok(attempts >= 180)
})
