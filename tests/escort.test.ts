import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { standard, body, keys, idle, HZ, type Hostage } from '../src/shared/rules.ts'
import { angle, distance, point, floorHeight } from '../src/shared/level.ts'
import { stairRun } from '../src/shared/stairs.ts'
import { sampleEscort } from '../src/client/sampleEscort.ts'
import { PassMotion } from '../src/client/passMotion.ts'
import { bindingsWithSlide } from '../src/client/preferences.ts'

await initPhysics()
await initNavigation()
function room(size = 3) {
  const game = new Match({ ...standard, mode: 'rescue', size })
  game.s.people.forEach((p) => game.attach(p.id, 'Gracz ' + p.id))
  game.reset()
  game.s.left = 1
  game.step()
  return game
}
function pair(game: Match) {
  const { x, z } = game.level.rescue
  for (const [k, h] of game.s.hostages.entries()) {
    h.leader = 1
    h.pos = point(x + 7 + 2 * k, z)
    game.followers[k] = body(h.pos, 1)
  }
  Object.assign(game.s.people[1], point(x + 4.25, z))
}
test('Dwie osoby po zatrzymaniu na prostym odcinku zostawiają odstęp na trzech rozmiarach Drukarni', () => {
  for (const size of [2, 3, 6]) {
    const game = room(size)
    try {
      pair(game)
      const [a, b] = game.s.hostages
      for (let j = 0; j < 200; j++) {
        game.step()
        assert.ok(distance(a.pos, b.pos) > 0.88)
      }
      assert.ok(Math.abs(distance(a.pos, b.pos) - 0.91) < 0.006)
      assert.ok(distance(a.pos, game.s.people[1]) < 1.26)
      Object.assign(game.s.people[1], game.level.rescue)
      for (let j = 0; j < 100 && !game.s.score[1]; j++) game.step()
      assert.equal(game.s.score[1], 1)
      assert.ok(a.saved && b.saved)
    } finally {
      game.free()
    }
  }
})
test('Po obejściu przeszkód obrót ciała i kroki odpowiadają rzeczywistemu ruchowi. Obie osoby dochodzą do wyjścia', () => {
  for (const size of [2, 3, 6]) {
    const game = room(size)
    try {
      const s = game.s
      Object.assign(s.people[1], game.level.rescue)
      s.hostages.forEach((h) => (h.leader = 1))
      let steps = 0,
        away = 0
      for (let i = 0; i < 1300 && s.phase === 'live'; i++) {
        const prev = structuredClone(s.hostages)
        game.events.length = 0
        game.step()
        steps += game.events.filter((e) => e.kind === 'foot' && e.reason === 'escort').length
        s.hostages.forEach((h, k) => {
          if (prev[k].saved) return
          const a = prev[k].gait,
            b = h.gait!
          assert.ok(Math.abs(angle(b.yaw - (a?.yaw ?? Math.PI))) <= 7.3 / HZ + 1e-8)
          assert.ok(Math.abs(b.look) <= 0.71)
          assert.ok(Math.abs((h.pos.x - prev[k].pos.x) * HZ - b.vx) < 1e-8)
          assert.ok(Math.abs((h.pos.z - prev[k].pos.z) * HZ - b.vz) < 1e-8)
          assert.equal(b.pace, game.followers[k].pace)
          const target = Math.atan2(s.people[1].x - h.pos.x, s.people[1].z - h.pos.z)
          if (Math.hypot(b.vx, b.vz) > 2 && Math.abs(angle(target - b.yaw)) > 0.46) away++
        })
      }
      assert.equal(s.score[1], 1)
      assert.ok(steps > 15 && away > 8)
    } finally {
      game.free()
    }
  }
})
test('Polecenie działa raz na naciśnięcie. Pauza, przekazanie czekającego pracownika i ponowne ruszenie', () => {
  const game = room()
  try {
    pair(game)
    const s = game.s,
      [a, b] = s.hostages
    function press(id: number, bits: number) {
      game.input(id, { ...idle(), seq: s.tick + 1, bits })
      game.step()
    }
    press(0, keys.signal)
    assert.ok(!a.waiting && !b.waiting)
    for (let i = 0; i < 20; i++) press(1, keys.signal)
    assert.ok(a.waiting && b.waiting)
    assert.equal(game.events.filter((e) => e.reason === 'wait').length, 1)
    const paused = structuredClone(s.hostages)
    s.paused = true
    game.step()
    assert.deepEqual(s.hostages, paused)
    s.paused = false
    const q = s.people[3]
    Object.assign(q, a.pos)
    for (let i = 0; i < 29; i++) press(q.id, keys.use)
    assert.equal(a.leader, 1)
    assert.equal(q.progress, 29)
    press(q.id, keys.use)
    assert.equal(a.leader, q.id)
    assert.ok(!a.waiting && b.waiting)
    press(1, keys.signal)
    assert.ok(!b.waiting && !a.waiting)
    press(1, 0)
    press(1, keys.signal)
    assert.ok(b.waiting && !a.waiting)
    game.disconnect(s.people[1])
    assert.equal(b.leader, -1)
    assert.ok(!b.waiting)
  } finally {
    game.free()
  }
})
test('Po utracie przewodnika w locie kapsuła ląduje na schodach i nie przesuwa się dalej', () => {
  const game = room(6)
  try {
    const l = game.level,
      b = l.blocks.find((v) => stairRun(v))!
    const h = game.s.hostages[0],
      run = stairRun(b)!
    const z = b.z + run.dir * b.d * (run.count / 2 - 1)
    const floor = floorHeight(l, point(b.x, z, 2))
    h.pos = point(b.x, z, floor + 0.46)
    game.followers[0] = { ...body(h.pos, 1), ground: false, vy: -0.8, vz: run.dir * 1.1 }
    h.leader = 1
    game.escort()
    assert.equal(h.gait?.ground, false)
    game.disconnect(game.s.people[1])
    let landed = false
    for (let i = 0; i < 90; i++) {
      game.escort()
      if (h.gait!.land > 0) landed = true
    }
    assert.ok(landed && h.gait!.ground)
    assert.equal(h.gait!.land, 0)
    assert.ok(Math.abs(floorHeight(l, h.pos) - h.pos.y) < 0.22)
    const stop = { ...h.pos }
    for (let i = 0; i < 80; i++) game.escort()
    assert.deepEqual(h.pos, stop)
    assert.equal(h.leader, -1)
  } finally {
    game.free()
  }
})
test('Pakiet eskorty przechodzi przez MessagePack i interpolację przy przejściu przez π bez cofnięcia decyzji', () => {
  const game = room()
  try {
    pair(game)
    for (let i = 0; i < 20; i++) game.step()
    const first = structuredClone(game.s.hostages[0])
    game.step()
    game.step()
    const packet = unpack(packSnapshot(game.s))
    assert.ok(packet.t === 'state')
    const second = packet.hostages[0]
    assert.deepEqual(second, game.s.hostages[0])
    first.gait!.yaw = Math.PI - 0.03
    second.gait!.yaw = -Math.PI + 0.03
    const latest: Hostage = { ...second, waiting: true }
    const middle = sampleEscort(first, second, latest, 0.5)
    assert.ok(Math.abs(middle.gait!.yaw - Math.PI) < 1e-8)
    assert.ok(middle.waiting)
    assert.equal(middle.gait!.pace, (first.gait!.pace + second.gait!.pace) / 2)
    assert.ok(Math.abs(middle.pos.x - (first.pos.x + second.pos.x) / 2) < 1e-8)
    for (const override of [{ saved: true }, { leader: 3 }, { leader: -1 }]) {
      const changed = { ...latest, ...override }
      assert.equal(sampleEscort(first, second, changed, 0.2), changed)
    }
  } finally {
    game.free()
  }
})
test('Zachowane F i V pozostają przy poprzednich akcjach', () => {
  const saved = { use: 'KeyF', drop: 'KeyV' }
  const result = bindingsWithSlide(saved)
  assert.equal(result.use, 'KeyF')
  assert.equal(result.drop, 'KeyV')
  assert.equal(new Set(Object.values(result)).size, Object.keys(result).length)
  assert.equal(bindingsWithSlide().signal, 'KeyF')
  assert.equal(bindingsWithSlide({ ...result, signal: 'KeyU' }).signal, 'KeyU')
})
test('Identyfikator reaguje na hamowanie, opiera się o kurtkę i wygasza ruch po zatrzymaniu przy różnych FPS', () => {
  for (const fps of [24, 36, 60, 144]) {
    const sim = new PassMotion()
    const p = { vx: 0, vz: 4, yaw: 0, ground: true }
    const dt = 1 / fps
    sim.update(p, dt, 0)
    let maximum = 0
    for (let i = 0; i < fps * 3; i++) {
      p.vz = Math.max(0, 4 - 24 * (i + 1) * dt)
      p.vx = i < fps * 0.12 ? 2 : 0
      sim.update(p, dt, 0)
      assert.ok(Math.abs(sim.side) <= 0.55 && sim.out >= 0 && sim.out <= 0.9)
      maximum = Math.max(maximum, sim.out)
      const pose = [sim.out, sim.side]
      sim.update(p, 0, 0)
      assert.deepEqual([sim.out, sim.side], pose)
    }
    assert.ok(maximum > 0.21 && sim.out < 0.001 && Math.abs(sim.side) < 0.001)
    sim.reset()
    sim.update({ ...p, vx: -4 }, dt, 0)
    assert.equal(sim.side, 0)
  }
})
