import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels, point, distance, floorHeight, unobstructed } from '../src/shared/level.ts'
import { body, idle, keys, standard, HZ, roundTicks } from '../src/shared/rules.ts'
import { stairRun } from '../src/shared/stairs.ts'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { Match } from '../src/server/match.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { navigation } from '../src/server/navigation.ts'
import { validate } from '../src/server/maps.ts'

await initPhysics()
await initNavigation()
const l = levels.terminal
const rules = { ...standard, mode: 'mission', size: 12, terminal: true } as const
test('Terminal zajmuje piętnaście Drukarni, z wejściem na każdy podest i do obu stref', () => {
  assert.equal(l.w * l.d, 15 * levels.drukarnia.w * levels.drukarnia.d)
  assert.deepEqual(
    l.starts.map((v) => v.length),
    [12, 12],
  )
  assert.equal(l.blocks.filter((b) => stairRun(b)).length, 16)
  assert.equal(l.ladders!.length, 16)
  assert.equal(new Set(l.blocks.flatMap((b) => (b.pane === undefined ? [] : [b.pane]))).size, 32)
  assert.throws(() => validate({ ...l }), /Terminalu/)
  const nav = navigation(l)
  for (const p of l.starts.flat()) for (const t of l.sites) assert.ok(nav.path(p, t).length)
  for (const deck of l.blocks.filter((b) => b.kind === 'platform')) {
    const target = point(deck.x, deck.z + 2, deck.y + deck.h / 2)
    assert.ok(nav.path(l.starts[0][0], target).length, JSON.stringify(deck))
  }
})
test('Każda drabina przenosi w obie strony bez wejścia w strop, E nie powtarza przejścia', () => {
  const sim = new Motion(l)
  try {
    for (const a of l.ladders!) {
      const p = body(point(a.x, a.z - a.dir * 0.63, 0.012), 0)
      for (const up of [true, false]) {
        sim.step(p, idle(), 40)
        let n = 0
        do {
          sim.step(p, { ...idle(), bits: keys.use }, 40)
          assert.ok(
            !l.blocks.some(
              (b) =>
                Math.abs(p.x - b.x) < b.w / 2 + 0.319 &&
                Math.abs(p.z - b.z) < b.d / 2 + 0.319 &&
                p.y + 1.79 > b.y - b.h / 2 &&
                p.y < b.y + b.h / 2 - 0.001,
            ),
            JSON.stringify({ a, p }),
          )
          assert.ok(++n < 190)
        } while (p.ladder)
        assert.ok(n > 60 && p.ground)
        assert.ok(Math.abs(p.y - (up ? a.top : 0)) < 0.025)
        assert.ok(Math.abs(p.y - floorHeight(l, p)) < 0.025)
        sim.step(p, { ...idle(), bits: keys.use }, 40)
        assert.ok(!p.ladder && p.ground)
      }
    }
  } finally {
    sim.free()
  }
})
test('Zmiana kierunku na szczeblach, odskok i odtworzenie ruchu z pakietu', () => {
  const m = new Match(rules)
  try {
    m.attach(0, 'Test')
    m.reset()
    const p = m.s.people[0]
    Object.assign(p, body(point(0, -89.55, 0.012), 0))
    for (let n = 0; n < 40; n++) m.motion.step(p, { ...idle(), bits: n ? 0 : keys.use }, 40)
    const snap = unpack(packSnapshot(m.s))
    assert.equal(snap.t, 'state')
    const copy = snap.people[0]
    assert.ok(copy.ladder)
    const height = p.y
    for (const q of [p, copy]) {
      for (let n = 0; n < 10; n++) m.motion.step(q, { ...idle(), bits: keys.cancel, z: -1 }, 40)
      assert.ok(q.ladder && q.y < height)
      m.motion.step(q, { ...idle(), bits: keys.jump }, 40)
      assert.ok(!q.ladder && q.vy > 0)
      for (let n = 0; n < 100; n++) m.motion.step(q, idle(), 40)
      assert.ok(q.ground && q.z < -90)
    }
    assert.equal(p.y, copy.y)
    assert.equal(p.z, copy.z)
  } finally {
    m.free()
  }
})
test('Trafienie otwiera drogę w konkretnym pokoju, stan dołączenia i następna runda odtwarzają kolizje', () => {
  const m = new Match(rules),
    other = new Match(rules),
    client = new Motion(l)
  try {
    m.attach(0, 'Test')
    m.warmup()
    const p = m.s.people[0]
    Object.assign(p, body(point(0, -86, 0.012), 0))
    const a = point(0, -86, 1.4),
      b = point(0, -80, 1.4)
    assert.ok(!unobstructed(m.level, a, b))
    m.input(0, { ...idle(), seq: 1, bits: keys.fire })
    m.step()
    assert.equal(m.s.broken?.length, 1)
    assert.ok(unobstructed(m.level, a, b))
    assert.ok(unobstructed(navigation(m.level).level, a, b))
    assert.ok(!unobstructed(other.level, a, b))
    assert.ok(!unobstructed(l, a, b))
    const packet = unpack(packSnapshot(m.s))
    assert.equal(packet.t, 'state')
    client.syncBroken(packet.broken!)
    const cross = (sim: Motion) => {
      const p = body(point(0, -86, 0.012), 0)
      for (let n = 0; n < 70; n++) sim.step(p, { ...idle(), z: 1 }, 40)
      return p.z
    }
    assert.ok(cross(client) > -82 && cross(m.motion) > -82 && cross(other.motion) < -83)
    m.startRound()
    client.syncBroken(m.s.broken!)
    assert.ok(cross(client) < -83 && cross(m.motion) < -83)
  } finally {
    m.free()
    other.free()
    client.free()
  }
})
test('W trybach drużynowych 6 i 12 osób na stronę gra z botami od razu po starcie', () => {
  for (const mode of ['mission', 'rescue'] as const)
    for (const size of [6, 12]) {
      const m = new Match({ ...rules, size, mode })
      try {
        m.attach(0, 'Test')
        m.reset()
        assert.equal(m.s.people.filter((p) => p.bot).length, 2 * size - 1)
        assert.equal(new Set(m.s.people.map((p) => p.name)).size, 2 * size)
        assert.equal(roundTicks(m.rules), HZ * (mode === 'mission' ? 150 : 180))
        const here = m.s.people.map((p) => ({ ...p }))
        for (let n = 0; n < 700; n++) m.step()
        assert.equal(m.s.phase, 'live')
        assert.ok(m.s.people.filter((p) => p.bot).every((p) => distance(p, here[p.id]) > 2))
      } finally {
        m.free()
      }
    }
})
