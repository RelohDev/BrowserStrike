import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { Brain } from '../src/server/bot.ts'
import { navigation } from '../src/server/navigation.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import {
  body,
  idle,
  keys,
  standard,
  gear,
  randomGenerator,
  smokeLength,
  speed,
  type Rules,
} from '../src/shared/rules.ts'
import { distance, levels, point } from '../src/shared/level.ts'

import { initNavigation } from '../src/server/navMesh.ts'
await initPhysics()
await initNavigation()
function match(r: Partial<Rules> = {}) {
  const m = new Match({ ...standard, ...r })
  m.attach(0, 'Test')
  m.reset()
  return m
}
function run(m: Match, n: number, bits = 0) {
  for (let j = 0; j < n; j++) {
    const t = m.s.tick
    m.input(0, { ...idle(), seq: t + 1, bits, view: t - 3 })
    m.step()
  }
}
test('Stały krok, wyniki niezależne od FPS i hamowanie 8 / 6 kroków', () => {
  const motion = new Motion(levels['hala-01'])
  function trial(fps: number, brake = 40) {
    const p = body(point(0, -12), 0)
    let steps = 0
    for (let frame = 1; frame <= fps; frame++)
      while (steps < Math.floor((frame * 60) / fps)) {
        motion.step(p, { ...idle(), z: 1 }, brake)
        steps++
      }
    assert.equal(speed(p), 5)
    let t = 0
    while (speed(p) > 0.25 && t++ < 10) motion.step(p, idle(), brake)
    assert.equal(t, brake === 40 ? 8 : 6)
    return p
  }
  assert.deepEqual(trial(30), trial(144))
  assert.deepEqual(trial(30), trial(60))
  trial(60, 50)
  motion.free()
})
test('Kolizje, schody, kucanie, pojedynczy skok przy trzymaniu klawisza', () => {
  const motion = new Motion(levels['hala-01'])
  const p = body(point(6, -12), 0)
  for (let j = 0; j < 90; j++) motion.step(p, { ...idle(), z: 1 }, 40)
  assert.ok(p.y >= 1.43 && p.y < 1.46)
  const q = body(point(0, -9), 0)
  let landings = 0
  for (let j = 0; j < 170; j++) {
    motion.step(q, { ...idle(), z: 1, bits: keys.jump }, 40)
    if (q.land === 8) landings++
  }
  assert.equal(landings, 1)
  assert.ok(q.z <= -1.51)
  for (let j = 0; j < 7; j++) motion.step(q, { ...idle(), bits: keys.crouch }, 40)
  assert.equal(q.crouch, 1)
  motion.free()
})
test('Serwer rozstrzyga wynik, blokuje przeszkody i ogranicza cofnięcie', () => {
  const m = match({ profile: 2 })
  run(m, 185)
  const p = m.s.people[1]
  p.z = 8
  // Shots reference a previously rendered pose. Age the visible pose out of the rewind window.
  run(m, 7)
  run(m, 7, keys.fire)
  assert.equal(p.hp, 100)
  p.z = -4
  run(m, 35)
  m.input(0, { ...idle(), seq: 300, bits: keys.fire, view: 0 })
  m.step()
  const e = m.events.at(-1)!
  assert.equal(e.kind, 'shot')
  assert.equal(e.rewind, 6)
  assert.ok(p.hp < 100)
  m.free()
})
test('Pojedynek do 5, przerwy, 20 rund, rewanże i pauza', () => {
  const m = match({ profile: 2 })
  for (let i = 0; i < 4; i++) {
    m.reset()
    m.s.paused = true
    run(m, 250)
    assert.equal(m.s.tick, 0)
    m.s.paused = false
    for (let j = 1; j <= 5; j++) {
      let remaining = 361
      while (m.s.phase !== 'live' && remaining-- > 0) m.step()
      assert.equal(m.s.phase, 'live')
      run(m, 15, keys.fire)
      assert.equal(m.s.score[0], j)
    }
    assert.equal(m.s.phase, 'over')
  }
  m.free()
})
test('100 rund z aktywnym przeciwnikiem, każda runda się kończy', () => {
  const m = match()
  let won = 0
  for (let j = 1; j <= 100; j++) {
    m.rules.seed = j
    m.reset()
    let left = 3800
    while (m.s.phase !== 'break' && left-- > 0) m.step()
    assert.equal(m.s.phase, 'break')
    if (m.s.score[1]) won++
    m.events.length = 0
  }
  console.log('Bot zdobył punkt w ' + won + '/100 rund przeciw nieruchomemu graczowi')
  assert.ok(won >= 95)
  m.free()
})
test('1000 par obserwacji bez wiedzy za ścianą', () => {
  const m = match(),
    nav = navigation(m.level)
  const [p, q] = m.s.people
  Object.assign(q, body(point(0, 4), 1))
  for (let i = 0; i < 1000; i++) {
    const a = new Brain(nav, m.rules, i),
      b = new Brain(nav, m.rules, i)
    m.s.tick = i * 6 + 1
    p.x = -1
    p.z = -5
    const cmd = a.act(q, m.s)
    p.x = 0.7
    p.z = -7
    assert.deepEqual(cmd, b.act(q, m.s))
    assert.equal(a.target, null)
    assert.equal(b.target, null)
  }
  m.free()
})
test('Ekonomia, zakup jednokrotny, przeładowanie i odwrócenie stron', () => {
  const m = match({ mode: 'mission', size: 3 })
  const p = m.s.people[0]
  assert.equal(m.buy(0, 1), true)
  assert.equal(m.buy(0, 1), false)
  assert.equal(p.money, 200)
  m.s.left = 1
  m.step()
  run(m, 1, keys.fire)
  run(m, 1, keys.reload)
  run(m, gear[1].load)
  assert.equal(p.ammo[1], 24)
  assert.equal(p.reserve[1], 71)
  m.finish(1, 'Test')
  assert.equal(p.money, 1600)
  m.s.round = 3
  m.startRound()
  assert.equal(p.side, 1)
  assert.equal(p.money, 2200)
  assert.deepEqual(m.s.score, [1, 0])
  m.free()
})
test('Interakcje, rozłączenie i rozstrzygnięcie podczas odliczania', () => {
  const m = match({ mode: 'mission', size: 2 })
  const [p, q] = m.s.people
  m.disconnect(p)
  assert.ok(m.s.device)
  assert.equal(m.s.holder, -1)
  m.reset()
  m.s.left = 1
  m.step()
  Object.assign(p, m.level.sites[0])
  for (let j = 0; j < 180; j++) m.interact(p, { ...idle(), bits: keys.use })
  assert.equal(m.s.site, 0)
  assert.equal(m.s.left, 1500)
  m.s.people.filter((v) => !v.side).forEach((v) => m.disconnect(v))
  m.step()
  assert.equal(m.s.phase, 'live')
  Object.assign(q, m.s.device)
  for (let j = 0; j < 300; j++) m.interact(q, { ...idle(), bits: keys.use })
  assert.equal(m.s.score[1], 1)
  m.free()
})
test('Eskorta, utrata opiekuna oraz dojście do strefy', () => {
  const m = match({ mode: 'rescue', size: 3 })
  m.s.left = 1
  m.step()
  const p = m.s.people[1],
    h = m.s.hostages[0]
  Object.assign(p, h.pos)
  for (let j = 0; j < 30; j++) m.interact(p, { ...idle(), bits: keys.use })
  assert.equal(h.leader, 1)
  m.disconnect(p)
  assert.equal(h.leader, -1)
  const q = m.s.people[3]
  Object.assign(q, m.level.rescue)
  for (const hc of m.s.hostages) hc.leader = q.id
  for (let j = 0; j < 1600; j++) {
    m.s.tick++
    m.escort()
  }
  assert.equal(m.s.score[1], 1)
  m.free()
})
test('Ścieżki obejmują całą dostępną mapę i co najmniej 95% prób ruchu', () => {
  const gen = randomGenerator(81)
  for (const level of Object.values(levels)) {
    const nav = navigation(level),
      motion = new Motion(level)
    let pass = 0
    for (let n = 0; n < 40; n++) {
      const pick = () => nav.nodes[Math.floor(gen() * nav.nodes.length)]
      const from = pick(),
        goal = pick(),
        path = nav.path(from, goal)
      const p = body({ ...from, y: 0 }, 0)
      for (let i = 0; i < (level.id === 'terminal' ? 6000 : 1350) && distance(p, goal) > 0.68; i++) {
        const v = nav.nextPoint(p, path)
        const yaw = Math.atan2(v.x - p.x, v.z - p.z)
        motion.step(p, { ...idle(yaw), z: 1 }, 40)
      }
      if (distance(p, goal) < 0.7) pass++
    }
    console.log(level.id, pass, '/40')
    assert.ok(pass >= 38)
    motion.free()
  }
})
test('Jednolity odcinek widoczności w dymie', () => {
  const fx = [{ kind: 7, pos: point(0, 0), until: 120 }]
  assert.equal(smokeLength(point(-5, 0), point(5, 0), fx), 6)
  assert.equal(smokeLength(point(4, 0), point(8, 0), fx), 0)
})

test('Wybór wyposażenia treningowego i oba poziomy lunety', () => {
  const m = match({ starter: 2, profile: 2 })
  run(m, 181)
  const player = m.s.people[0]
  assert.equal(player.weapon, 2)
  for (const zoom of [1, 2, 0]) {
    run(m, 1, keys.zoom)
    assert.equal(player.zoom, zoom)
    run(m, 1)
  }
  run(m, 1, keys.zoom)
  run(m, 1, keys.fire)
  assert.equal(m.s.score[0], 1)
  m.free()
})
test('Po upuszczeniu moduł nie wraca natychmiast, przedmiot zachowuje stan', () => {
  const m = match({ mode: 'mission', size: 3 })
  const p = m.s.people[0]
  assert.ok(m.buy(0, 1))
  p.ammo[1] = 7
  m.s.left = 1
  m.step()
  run(m, 1, keys.drop)
  assert.equal(m.s.holder, -1)
  assert.ok(m.s.device)
  run(m, 1)
  run(m, 1, keys.drop)
  assert.equal(p.weapon, 0)
  assert.equal(m.s.loot.length, 1)
  run(m, 1, keys.use)
  assert.equal(p.weapon, 1)
  assert.equal(p.ammo[1], 7)
  assert.equal(m.s.loot.length, 0)
  m.free()
})
test('Upływ czasu bez ewakuacji przyznaje rundę obrońcom zakładników', () => {
  const m = match({ mode: 'rescue', size: 2 })
  m.s.left = 1
  m.step()
  m.s.left = 1
  m.step()
  assert.deepEqual(m.s.score, [1, 0])
  m.free()
})
test('Po utracie kontaktu bot zapamiętuje ostatnią widoczną pozycję', () => {
  const m = match()
  const [p, q] = m.s.people
  Object.assign(q, body(point(0, 5), 1))
  Object.assign(p, body(point(0, 3), 0))
  const brain = m.bots.get(1)!
  m.s.tick = 1
  brain.act(q, m.s)
  assert.equal(brain.target?.id, 0)
  const seen = brain.lastSeen
  p.z = -5
  for (let time = 7; time < 55; time += 6) {
    p.x = Math.sin(time)
    m.s.tick = time
    brain.act(q, m.s)
    assert.equal(brain.target, null)
    assert.deepEqual(brain.lastSeen, seen)
  }
  m.free()
})
