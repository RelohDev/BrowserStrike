import { test } from 'node:test'
import assert from 'node:assert/strict'
import { scopeFov } from '../src/client/camera.ts'
import { Match } from '../src/server/match.ts'
import { Stride } from '../src/client/stride.ts'
import { contactIndex } from '../src/shared/pace.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { gear, standard, keys, idle, speed } from '../src/shared/rules.ts'
import { unpack, packSnapshot } from '../src/shared/codec.ts'
await initPhysics()
await initNavigation()

test('30 i 60 FPS • zatrzymanie, strzał, krótkie i długie serie, powrót celności', () => {
  function exercise(fps: number) {
    const game = new Match({ ...standard, profile: 2 })
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    let tick = 0
    const trace = []
    for (let frame = 1; frame <= fps * 4; frame++) {
      const n = ((frame - 1) * 60) / fps
      const bits = n === 42 || (n >= 80 && n < 98) || (n >= 120 && n < 192) ? keys.fire : 0
      while (tick < (frame * 60) / fps) {
        game.input(0, { ...idle(0.52), x: n < 32 ? 1 : 0, bits, seq: ++tick, view: tick - 3 })
        game.step()
        const p = game.s.people[0]
        trace.push([p.x, p.z, speed(p), p.chain, p.ammo[1]])
      }
    }
    const shots = game.events.filter((e) => e.kind === 'shot')
    assert.equal(shots.length, 16)
    assert.equal(shots[0].spread, 0)
    assert.equal(shots[4].spread, 0)
    assert.ok(shots[15].spread! > shots[2].spread!)
    assert.equal(trace.at(-1)![3], 0)
    game.free()
    return { trace, shots }
  }
  assert.deepEqual(exercise(30), exercise(60))
})
test('Oba przybliżenia i powrót • płynność pola widzenia przy 30 i 60 FPS', () => {
  function run(fps: number) {
    let fov = (70 * Math.PI) / 180
    const frames: number[] = []
    for (const zoom of [1, 2, 0]) {
      const target = ([70, 38.59, 19.86][zoom] * Math.PI) / 180
      for (let frame = 1; frame <= fps * 0.4; frame++) {
        const next = scopeFov(fov, zoom, 1 / fps)
        assert.ok(Math.abs(next - target) < Math.abs(fov - target))
        assert.ok((next - target) * (fov - target) > 0)
        fov = next
        if (frame % (fps / 30) === 0) frames.push(fov)
      }
      assert.ok(Math.abs(fov - target) < 0.00005)
    }
    return frames
  }
  const slow = run(30),
    fast = run(60)
  assert.equal(slow.length, fast.length)
  slow.forEach((v, i) => assert.ok(Math.abs(v - fast[i]) < 1e-8))
})
test('Nowe modele, rytm serii, anulowanie zmiany i stan zapasowego wyposażenia na sieci', () => {
  for (const weapon of [0, 1, 2, 3, 4, 9, 10, 11, 12]) {
    const game = new Match({ ...standard, starter: weapon, profile: 2 })
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    const p = game.s.people[0]
    assert.equal(p.weapon, weapon)
    for (let i = 1; i <= 26; i++) {
      game.input(0, { ...idle(0.9), bits: i === 1 ? keys.fire : 0, seq: i })
      game.step()
    }
    assert.equal(gear[weapon].mag - p.ammo[weapon], gear[weapon].burst ?? 1)
    const received = unpack(packSnapshot(game.s))
    assert.equal(received.t, 'state')
    assert.equal(received.people[0].secondary, weapon === 9 ? 9 : 0)
    assert.deepEqual(received.people[0].ammo, p.ammo)
    game.free()
  }
  const game = new Match({ ...standard, mode: 'mission', size: 2 })
  game.attach(0, 'Test')
  game.reset()
  const p = game.s.people[0]
  p.money = 6000
  assert.ok(game.buy(0, 9))
  assert.ok(game.buy(0, 10))
  assert.equal(p.ammo[0], -1)
  game.s.left = 1
  game.input(0, { ...idle(), seq: 1, bits: keys.fire })
  game.step()
  assert.equal(p.burst, 2)
  game.input(0, { ...idle(), seq: 2, slot: 9 })
  game.step()
  assert.equal(p.burst, 0)
  game.discard(p)
  assert.equal(p.secondary, 0)
  assert.equal(p.weapon, 0)
  assert.equal(p.ammo[9], -1)
  assert.equal(p.ammo[10], 20)
  game.free()
})
test('Kontakt z podłożem bez powtarzanych kroków przy nieruchomej postaci', () => {
  const game = new Match({ ...standard, profile: 2 })
  game.attach(0, 'Test')
  game.reset()
  game.s.left = 1
  for (let n = 1; n < 370; n++) {
    game.input(0, { ...idle(), seq: n, z: 1, bits: n === 25 ? keys.jump : 0 })
    game.step()
  }
  assert.equal(game.events.filter((e) => e.kind === 'jump').length, 1)
  assert.equal(game.events.filter((e) => e.kind === 'land').length, 1)
  const count = game.events.filter((e) => e.kind === 'foot').length
  assert.ok(count > 0 && count < 10)
  game.free()
})

test('Krok słyszalny w biegu pokrywa się z podparciem, cichy chód nie emituje dźwięku', () => {
  const counts: number[] = []
  for (const bits of [0, keys.walk, keys.crouch]) {
    const game = new Match({ ...standard, profile: 2 })
    try {
      game.attach(0, 'Test')
      game.reset()
      game.s.left = 1
      const gait = new Stride()
      const p = game.s.people[0]
      let contacts = 0
      for (let i = 1; i <= 116; i++) {
        const step = contactIndex(p.pace),
          events = game.events.length
        game.input(0, { ...idle(), seq: i, z: 1, bits })
        game.step()
        gait.update(p, 1 / 60, true)
        const index = contactIndex(p.pace)
        const sound = game.events.slice(events).filter((e) => e.id === 0 && e.kind === 'foot')
        assert.equal(sound.length, Number(bits === 0 && index > step))
        gait.target(p, 0, 1 / 60)
        gait.target(p, 1, 1 / 60)
        if (index > step) {
          contacts++
          assert.ok(gait.feet[index % 2].planted)
        }
        if (i % 7 === 0) {
          const state = unpack(packSnapshot(game.s))
          assert.ok(state.t === 'state' && state.people[0].pace === p.pace)
        }
      }
      counts.push(contacts)
    } finally {
      game.free()
    }
  }
  assert.ok(counts.every((n) => n > 1))
})

test('Ten sam licznik kroków po odtworzeniu ruchu z pakietu, bez kroków w powietrzu i podczas ślizgu', () => {
  const game = new Match({ ...standard, profile: 2 })
  game.attach(0, 'Test')
  game.reset()
  game.s.left = 1
  const physics = new Motion(game.level)
  try {
    for (let i = 1; i <= 12; i++) {
      game.input(0, { ...idle(), seq: i, z: 1 })
      game.step()
    }
    const state = unpack(packSnapshot(game.s))
    assert.ok(state.t === 'state')
    const replay = state.people[0]
    let air = 0,
      slide = 0
    for (let i = 13; i <= 145; i++) {
      const cmd = { ...idle(), z: 1, seq: i, bits: i === 18 ? keys.slide : i === 74 ? keys.jump : 0 }
      const pace = replay.pace
      game.input(0, cmd)
      game.step()
      physics.step(replay, cmd, game.rules.brake)
      assert.equal(replay.pace, game.s.people[0].pace)
      if (!replay.ground || replay.slide > 0) {
        if (!replay.ground) air++
        if (replay.slide > 0) slide++
        assert.equal(replay.pace, pace)
      }
    }
    assert.ok(slide > 10 && air > 10)
  } finally {
    physics.free()
    game.free()
  }
})
