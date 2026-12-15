import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Match } from '../src/server/match.ts'
import { paceRunner } from '../src/server/paceRunner.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { newRace, passed, record, stopwatch, timeLimit, track } from '../src/shared/course.ts'
import { levels } from '../src/shared/level.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { body, idle, keys, standard } from '../src/shared/rules.ts'
await initPhysics()
function start(skill = 1) {
  const match = new Match({ ...standard, course: true, profile: 2, brake: 50, skill })
  match.attach(0, 'Test')
  match.reset()
  return match
}

test('Tor zalicza manewr na właściwej wysokości i we właściwej kolejności', () => {
  const r = newRace()
  const p = { ...body(track[0], 0), ground: true }
  assert.equal(passed({ ...p, y: 0 }, track[0]), false)
  assert.equal(record(r, 0, p), true)
  assert.equal(record(r, 0, p), false)
  const q = { ...p, ...track[1] }
  assert.equal(passed(q, track[1]), false)
  assert.equal(passed({ ...q, slide: 22 }, track[1]), true)
  assert.equal(passed({ ...q, slide: 22, ground: false }, track[1]), false)
  const j = { ...p, ...track[5] }
  assert.equal(passed(j, track[5]), false)
  assert.equal(passed({ ...j, ground: false, y: 0.35 }, track[5]), true)
  assert.equal(stopwatch(3599), '0:59,98')
  assert.equal(stopwatch(timeLimit), '1:30,00')
})

test('Ten sam ruch pozwala ukończyć obie linie startowe na każdym poziomie bota', () => {
  let last = timeLimit
  for (const skill of [0, 1, 2]) {
    const m = start(skill)
    try {
      const s = m.s
      assert.equal(m.level, levels['hala-02'])
      assert.equal(m.rules.brake, 40)
      assert.equal(m.rules.profile, 0)
      for (let i = 1; i <= 1800 && s.phase !== 'over'; i++) {
        const c = paceRunner(s.people[0], s.race!, m.level, skill, 0)
        c.seq = i
        if (s.race!.elapsed < 90) c.z = 0
        c.bits |= keys.fire | keys.drop | keys.reload | keys.use | keys.zoom
        m.input(0, c)
        m.step()
      }
      assert.equal(s.phase, 'over')
      assert.deepEqual(s.score, [8, 8])
      assert.equal(s.verdict, 'Bot był szybszy')
      const [us, them] = s.race!.splits
      assert.ok(them[7] < last)
      last = them[7]
      assert.equal(us[7], s.race!.elapsed)
      assert.ok(them.every((t, i) => !i || t > them[i - 1]))
      assert.ok(s.people.every((p) => p.hp === 100 && !p.loading && !p.zoom))
      assert.equal(s.loot.length, 0)
      const packet = unpack(packSnapshot(s))
      assert.ok(packet.t === 'state')
      assert.deepEqual(packet.race, s.race)
      m.reset(true)
      assert.deepEqual(s.score, [0, 0])
      assert.deepEqual(s.race, newRace())
    } finally {
      m.free()
    }
  }
})

test('Bot czeka na gracza, pauza zatrzymuje zegar i limit wynosi dokładnie 90 sekund', () => {
  const m = start()
  try {
    const s = m.s
    for (let i = 0; i < 179; i++) m.step()
    assert.equal(s.race!.elapsed, 0)
    for (let i = 0; i < 1200; i++) m.step()
    assert.deepEqual(s.score, [0, 8])
    assert.equal(s.phase, 'live')
    s.paused = true
    for (let i = 0; i < 100; i++) m.step()
    assert.equal(s.race!.elapsed, 1200)
    s.paused = false
    for (let i = 1200; i < timeLimit + 10; i++) m.step()
    assert.equal(s.race!.elapsed, timeLimit)
    assert.equal(s.verdict, 'Koniec czasu')
  } finally {
    m.free()
  }
})

test('Tor jest dostępny wyłącznie w pojedynkę i w oryginalnej hali', () => {
  for (const rules of [{ online: true }, { custom: true }, { mode: 'mission' as const, size: 3 }]) {
    const m = new Match({ ...standard, ...rules, course: true })
    assert.equal(m.rules.course, false)
    m.free()
  }
})

test('Meta w ostatnim kroku przed limitem liczy się dla obu biegaczy', () => {
  const m = start()
  try {
    const s = m.s
    s.phase = 'live'
    s.race!.elapsed = timeLimit - 1
    s.score = [7, 7]
    for (const id of [0, 1]) {
      s.race!.splits[id] = [102, 203, 342, 518, 651, 744, 875]
      Object.assign(s.people[id], body({ ...track[7], y: 0.012 }, 0))
    }
    m.step()
    assert.equal(s.verdict, 'Remis')
    assert.deepEqual(s.score, [8, 8])
    assert.equal(s.race!.splits[1][7], timeLimit)
  } finally {
    m.free()
  }
})
