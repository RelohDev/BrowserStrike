import { test } from 'node:test'
import assert from 'node:assert/strict'
import { block, levels, point, type Surface } from '../src/shared/level.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import { body, idle, standard, keys, speed } from '../src/shared/rules.ts'
import { bindingsWithSlide } from '../src/client/preferences.ts'
import { slideTicks } from '../src/shared/slide.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { Match } from '../src/server/match.ts'
await initPhysics()
await initNavigation()

const input = { ...idle(), z: 1, bits: keys.slide }
const run = { ...idle(), z: 1 }
function track(surface: Surface = 'beton', wall = false) {
  return new Motion({
    ...levels['hala-01'],
    rooms: [],
    puddles: [],
    blocks: [
      { ...block('floor', 0, 5, 14, 24, 0.25, -0.25), surface },
      ...(wall ? [block('wall', 0, 1.3, 4, 0.2, 3)] : []),
    ],
  })
}
function runner() {
  const p = body(point(0, 0, 0.012), 0)
  p.vz = 5
  return p
}

test('Ślizg wymaga rozbiegu, nie odtwarza się przy trzymaniu klawisza ani po zbyt wczesnym naciśnięciu w powietrzu', () => {
  const m = track()
  try {
    for (const initial of [{ vz: 0 }, { vz: -5 }, { ground: false, y: 1 }, { crouch: 1 }]) {
      const p = runner()
      Object.assign(p, initial)
      for (let i = 0; i < 100; i++) {
        m.step(p, input, 40)
        assert.equal(p.slide, 0)
      }
    }
    const p = runner()
    m.step(p, input, 40)
    assert.equal(p.slide, slideTicks)
    for (let i = 0; i < 117; i++) {
      m.step(p, input, 40)
      if (i > slideTicks) assert.ok(p.slide <= 0)
    }
    assert.equal(p.slide, 0)
    m.step(p, run, 40)
    m.step(p, input, 40)
    assert.equal(p.slide, slideTicks)
  } finally {
    m.free()
  }
})
test('Kontakt z podłożem rozprasza energię, skręt nie przyspiesza, powierzchnia zmienia drogę', () => {
  function length(surface: Surface, x = 0) {
    const m = track(surface)
    const p = runner()
    try {
      let distance = 0,
        integrated = 0
      for (let i = 0; i < slideTicks; i++) {
        const before = speed(p),
          a = p.x,
          b = p.z
        m.step(p, { ...input, x }, 40)
        distance += Math.hypot(p.x - a, p.z - b)
        integrated += speed(p) / 60
        assert.ok(speed(p) < before)
        if (p.slide < 0) break
      }
      // Small contact corrections on the capsule can reach a few millimetres.
      assert.ok(Math.abs(distance - integrated) < 0.003)
      return integrated
    } finally {
      m.free()
    }
  }
  const concrete = length('beton')
  assert.ok(concrete > 1.5 && concrete < 2.35)
  assert.ok(length('metal') > concrete)
  assert.ok(length('woda') > length('metal'))
  assert.ok(length('biuro') < concrete)
  for (const x of [1, -1, 0.3]) assert.ok(Math.abs(length('beton', x) - concrete) < 1e-10)
})
test('Cofnięcie i zderzenie kończą ślizg, skok nie jest przenoszony na następny krok', () => {
  for (const wall of [true, false]) {
    const m = track('beton', wall)
    const p = runner()
    try {
      m.step(p, input, 40)
      for (let i = 0; i < 18; i++) {
        m.step(p, { ...input, z: wall ? 1 : -1, bits: keys.slide | (i === 1 && wall ? keys.jump : 0) }, 40)
        if (!wall && i === 0) assert.ok(p.slide < 0)
        assert.ok(p.ground)
      }
      assert.ok(p.slide < 0)
      assert.ok(p.z < 0.91)
      assert.equal(p.jumpBuffer, 0)
    } finally {
      m.free()
    }
  }
})
test('Jednoczesne trzymanie obu kierunków daje sygnał przerwania niezależnie od osi ruchu', () => {
  const m = track()
  try {
    const p = runner()
    m.step(p, input, 40)
    assert.ok(p.slide > 0)
    m.step(p, idle(), 40)
    assert.ok(p.slide > 0)
    m.step(p, { ...idle(), bits: keys.cancel }, 40)
    assert.ok(p.slide < 0)
    const q = runner()
    m.step(q, { ...input, bits: keys.slide | keys.cancel }, 40)
    assert.equal(q.slide, 0)
  } finally {
    m.free()
  }
})
test('Po zmianie domyślnego układu V pozostaje przy wybranej akcji', () => {
  const saved = { drop: 'KeyV', reload: 'KeyX', shop: 'KeyZ' }
  const result = bindingsWithSlide(saved)
  assert.equal(result.drop, 'KeyV')
  assert.equal(result.slide, 'KeyF')
  assert.equal(new Set(Object.values(result)).size, Object.keys(result).length)
  assert.equal(bindingsWithSlide().slide, 'KeyV')
  assert.equal(bindingsWithSlide({ ...saved, slide: 'KeyY' }).slide, 'KeyY')
})
test('Ruch w trakcie ślizgu zgadza się po odebraniu pakietu i generuje jeden odgłos', () => {
  const game = new Match({ ...standard, profile: 2 })
  try {
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    game.step()
    const p = game.s.people[0]
    Object.assign(p, runner(), { x: 0, z: -10 })
    let count = 0
    for (let i = 1; i <= 8; i++) {
      game.input(0, { ...input, seq: i })
      game.step()
      count += game.events.filter((e) => e.kind === 'slide' && e.id === 0).length
      game.events.length = 0
    }
    const packet = unpack(packSnapshot(game.s))
    assert.equal(packet.t, 'state')
    if (packet.t !== 'state') throw Error('Brak migawki')
    const replay = packet.people[0]
    assert.equal(p.slide, replay.slide)
    assert.ok(replay.slideHeld)
    const prediction = new Motion(game.level)
    try {
      for (let i = 9; i <= 76; i++) {
        game.input(0, { ...input, seq: i })
        game.step()
        count += game.events.filter((e) => e.kind === 'slide' && e.id === 0).length
        game.events.length = 0
        prediction.step(replay, input, game.rules.brake)
        assert.ok(Math.hypot(replay.x - p.x, replay.y - p.y, replay.z - p.z) < 0.0001)
        assert.equal(p.slide, replay.slide)
      }
    } finally {
      prediction.free()
    }
    assert.equal(count, 1)
  } finally {
    game.free()
  }
})

test('Pojedyncze V przy opadaniu rozpoczyna ślizg po lądowaniu, także po odtworzeniu z serwera', () => {
  const game = new Match({ ...standard, profile: 2 })
  const m = new Motion(game.level)
  try {
    game.attach(0, 'Test')
    game.reset()
    game.s.left = 1
    game.step()
    const p = game.s.people[0]
    Object.assign(p, runner(), { x: 0, z: -10, y: 0.36, vy: -4.2, ground: false })
    game.input(0, { ...input, seq: 1 })
    game.step()
    assert.equal(p.slide, 0)
    assert.equal(p.slideBuffer, 7)
    const pkt = unpack(packSnapshot(game.s))
    if (pkt.t !== 'state') throw Error('Brak migawki')
    const replay = pkt.people[0]
    assert.equal(replay.slideBuffer, p.slideBuffer)
    let start = 0,
      land = 0,
      events = 0
    for (let i = 2; i <= 60; i++) {
      game.events.length = 0
      game.input(0, { ...run, seq: i })
      game.step()
      for (const e of game.events)
        if (e.id === 0) {
          if (e.kind === 'land') land = i
          if (e.kind === 'slide') {
            start = i
            events++
          }
        }
      m.step(replay, run, game.rules.brake)
      assert.equal(p.slide, replay.slide)
      assert.equal(p.slideBuffer, replay.slideBuffer)
      assert.ok(Math.hypot(replay.x - p.x, replay.y - p.y, replay.z - p.z) < 0.0001)
      if (!p.ground) assert.equal(p.slide, 0)
    }
    assert.ok(land >= 3 && land <= 7)
    assert.equal(start, land + 1)
    assert.equal(events, 1)
  } finally {
    game.free()
    m.free()
  }
})
test('Lądowanie bez ślizgu po anulowaniu, utracie rozpędu, zmianie kierunku i zbyt wczesnym naciśnięciu', () => {
  const m = track()
  try {
    for (const cancel of [
      { ...run, bits: keys.cancel },
      { ...run, z: 0 },
      { ...run, bits: keys.walk },
      { ...run, bits: keys.crouch },
      { ...run, yaw: Math.PI },
      { ...run, bits: keys.jump },
    ]) {
      const p = Object.assign(runner(), { ground: false, y: 0.36, vy: -4.2 })
      m.step(p, input, 40)
      assert.ok(p.slideBuffer)
      m.step(p, cancel, 40)
      assert.equal(p.slideBuffer, 0)
      for (let j = 0; j < 20; j++) {
        m.step(p, run, 40)
        assert.equal(p.slide, 0)
      }
    }
    for (const seed of [
      { y: 1.55, vy: -2 },
      { y: 0.16, vy: 1.2 },
      { y: 0.31, vy: -4.2, vz: 3.2 },
    ]) {
      const p = Object.assign(runner(), { ground: false }, seed)
      for (let j = 0; j < 40; j++) {
        m.step(p, input, 40)
        assert.equal(p.slide, 0)
      }
      assert.equal(p.slideBuffer, 0)
      assert.ok(p.ground)
    }
  } finally {
    m.free()
  }
})
