import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { navigation } from '../src/server/navigation.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import {
  distance,
  floorHeight,
  levels,
  point,
  surface,
  unobstructed,
  visible,
  type Level,
  type Vec,
} from '../src/shared/level.ts'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { body, eye, idle, keys, speed, standard } from '../src/shared/rules.ts'

await initPhysics()
await initNavigation()

function travel(level: Level, motion: Motion, start: Vec, goal: Vec) {
  const nav = navigation(level),
    path = nav.path(start, goal),
    p = body(start, 0)
  assert.ok(path.length, level.id + ' brak trasy ' + JSON.stringify({ start, goal }))
  for (let tick = 0; tick < (level.id === 'terminal' ? 3600 : 1500); tick++) {
    if (distance(p, goal) < 0.32 && Math.abs(p.y - goal.y) < 0.22) return tick / 60
    const wp = nav.nextPoint(p, path)
    const yaw = Math.atan2(wp.x - p.x, wp.z - p.z)
    motion.step(p, { ...idle(yaw), z: 1 }, 40)
  }
  assert.fail('Trasa zatrzymana ' + JSON.stringify({ start, p, goal, path }))
}
test('Terminal • z każdego z 24 startów da się dobiec do obu celów', () => {
  const level = levels.terminal,
    motion = new Motion(level)
  try {
    for (const [side, spawns] of level.starts.entries()) {
      for (const [site, goal] of level.sites.entries()) {
        const seconds = spawns.map((start) => travel(level, motion, start, goal))
        console.log(
          'Terminal',
          side ? 'CT' : 'T',
          site ? 'B' : 'A',
          Math.min(...seconds).toFixed(2),
          Math.max(...seconds).toFixed(2),
          's',
        )
        assert.ok(Math.max(...seconds) < 45)
      }
    }
  } finally {
    motion.free()
  }
})
test('Cztery klatki schodowe, most na piętrze i odseparowany parter', () => {
  for (const id of ['drukarnia', 'drukarnia-srednia']) {
    const l = levels[id],
      m = new Motion(l)
    try {
      const rooms = l.rooms!,
        bridge = rooms.find((r) => r.surface === 'szklo')!,
        office = rooms.find((r) => r.surface === 'biuro')!,
        gallery = rooms.find((r) => r.name === 'Galeria')!
      const upper = point(bridge.x, bridge.z, 3.06)
      assert.ok(Math.abs(floorHeight(l, upper) - 3.06) < 0.001)
      assert.equal(floorHeight(l, { ...upper, y: 0 }), -Infinity)
      assert.equal(surface(l, upper), 'szklo')
      assert.equal(surface(l, point(office.x, office.z, 3.1)), 'biuro')
      assert.equal(surface(l, point(gallery.x, gallery.z, 3.1)), 'metal')
      for (const r of [office, gallery])
        for (const dir of [-1, 1]) {
          const ground = point(r.x, r.z + dir * 13)
          travel(l, m, ground, upper)
          travel(l, m, upper, ground)
        }
      for (const r of rooms.filter((r) => r.name.startsWith('Łącznik'))) {
        const a = point(r.x - r.w / 2 - 2, r.z),
          b = point(r.x + r.w / 2 + 2, r.z)
        assert.ok(travel(l, m, a, b) < 3)
      }
    } finally {
      m.free()
    }
  }
})
test('Szyba blokuje ruch i pociski, bot widzi cel i wstrzymuje ogień', () => {
  const game = new Match({ ...standard, mode: 'mission', size: 3 })
  try {
    game.reset()
    const l = game.level,
      room = l.rooms!.find((r) => r.surface === 'biuro')!
    const x = room.x - room.w / 2
    const [q, p] = game.s.people
    const start = point(x + 1.1, room.z + 2.6, 3.06),
      target = point(x - 1.6, room.z + 2.6, 3.06)
    Object.assign(q, body(target, 0))
    Object.assign(p, body(start, 1), { yaw: -Math.PI / 2 })
    for (const v of game.s.people.slice(2)) v.hp = 0
    assert.ok(visible(l, eye(p), eye(q)))
    assert.equal(unobstructed(l, eye(p), eye(q)), false)
    const brain = game.bots.get(p.id)!
    for (let i = 1; i < 100; i++) {
      game.s.tick = i
      const cmd = brain.act(p, game.s)
      assert.equal(cmd.bits & keys.fire, 0)
    }
    assert.equal(brain.target?.id, q.id)
    assert.equal(brain.target?.clear, false)
    for (let i = 0; i < 50; i++) game.motion.step(p, { ...idle(-Math.PI / 2), z: 1 }, 40)
    assert.ok(p.x > x + 0.36)
    assert.ok(speed(p) < 0.12)
  } finally {
    game.free()
  }
})
test('Ślizg po ścianie zachowuje ruch styczny i gasi składową prostopadłą', () => {
  const l = levels['hala-01'],
    m = new Motion(l),
    p = body(point(-8.1, -11), 0)
  try {
    for (let i = 0; i < 70; i++) m.step(p, { ...idle(), x: -1, z: 1 }, 40)
    assert.ok(p.x >= -8.69 && p.x < -8.6)
    assert.ok(Math.abs(p.vx) < 0.1)
    assert.ok(p.vz > 2.5)
    for (let i = 0; i < 40; i++) m.step(p, { ...idle(), x: -1 }, 40)
    assert.ok(speed(p) < 0.12)
  } finally {
    m.free()
  }
})
test('Aktywny bot dociera do bezczynnego klienta w większej hali pojedynkowej', () => {
  let wins = 0
  for (let seed = 1; seed <= 20; seed++) {
    const m = new Match({ ...standard, expanded: true, seed })
    try {
      m.attach(0, 'Test')
      m.reset()
      m.s.left = 1
      while (m.s.phase !== 'break' && m.s.tick < 3800) m.step()
      if (m.s.score[1] === 1) wins++
    } finally {
      m.free()
    }
  }
  console.log('Hala 02, zwycięstwa aktywnego bota', wins, '/20')
  assert.ok(wins >= 19)
})
test('Hałas za osłoną ma mniejszy zasięg i daje przybliżony punkt bez identyfikacji przeciwnika', () => {
  const game = new Match({ ...standard })
  try {
    game.reset()
    const p = game.s.people[1],
      b = game.bots.get(1)!
    Object.assign(p, body(point(0, 4.2), 1))
    b.hear(p, point(0.8, -4.2), false, 100)
    assert.equal(b.lastSeen, null)
    b.hear(p, point(0.8, -4.2, 1.64), true, 100)
    assert.deepEqual(b.lastSeen, point(0, -5, 0))
    assert.equal(b.target, null)
  } finally {
    game.free()
  }
})
test('Czasy dojścia z obu startów do celów', () => {
  for (const id of ['drukarnia-mala', 'drukarnia-srednia', 'drukarnia']) {
    const l = levels[id],
      m = new Motion(l)
    try {
      const times = l.starts.map((side) => l.sites.map((site) => travel(l, m, side[2], site).toFixed(2)))
      console.log(id, 'T/CT → A/B [s]', times)
    } finally {
      m.free()
    }
  }
})
test(
  'Trzy pełne mecze każdego rozmiaru i trybu z jednym bezczynnym klientem',
  {
    skip: process.env.BS_LAYOUT_TRIALS !== '1',
  },
  () => {
    for (const size of [2, 3, 6])
      for (const mode of ['rescue', 'mission'] as const) {
        const verdicts: Record<string, number> = {},
          first: number[] = [],
          sight: number[] = []
        let saved = 0,
          armed = 0,
          rounds = 0,
          tWins = 0,
          ctWins = 0
        const afterSwap = [0, 0]
        for (const seed of [42, 7961, 15880]) {
          const m = new Match({ ...standard, mode, size, seed })
          try {
            m.attach(0, 'Test')
            m.requestTeam(0, seed % 2)
            m.reset(true)
            let saw = false,
              fired = false
            for (let ticks = 0; m.s.phase !== 'over'; ticks++) {
              assert.ok(ticks < 50000, 'Przekroczony czas meczu')
              m.step()
              if (m.s.phase === 'ready') {
                saw = false
                fired = false
              }
              if (m.s.phase === 'live') {
                if (!saw && [...m.bots.values()].some((b) => b.target)) {
                  sight.push((m.s.tick - m.liveAt) / 60)
                  saw = true
                }
              }
              for (const e of m.events) {
                if (e.kind === 'shot' && !fired) {
                  first.push((m.s.tick - m.liveAt) / 60)
                  fired = true
                }
                if (e.reason === 'armed') armed++
                if (e.reason === 'saved') saved++
                if (e.kind === 'end') {
                  verdicts[e.reason!] = (verdicts[e.reason!] ?? 0) + 1
                  rounds++
                  if (e.id === 0) tWins++
                  if (e.id === 1) ctWins++
                  if (m.s.round >= 4 && e.id >= 0) afterSwap[e.id]++
                  if (e.reason === 'Udana ewakuacja')
                    assert.equal(m.s.hostages.filter((h) => h.saved).length, 2)
                }
              }
              m.events.length = 0
            }
          } finally {
            m.free()
          }
        }
        const summary = (v: number[]) =>
          v.sort((a, b) => a - b).length
            ? [v[0], v[Math.floor(v.length / 2)], v.at(-1)!].map((n) => n.toFixed(2)).join('/')
            : '—'
        console.log(
          JSON.stringify({
            size,
            mode,
            rounds,
            verdicts,
            saved,
            armed,
            tWins,
            ctWins,
            afterSwap,
            firstSight: summary(sight),
            firstShot: summary(first),
          }),
        )
        assert.ok(rounds >= 12)
        if (mode === 'rescue') assert.ok((verdicts['Udana ewakuacja'] ?? 0) >= 2)
        else assert.ok(armed >= 2)
      }
  },
)
