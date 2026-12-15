import assert from 'node:assert/strict'
import { test } from 'node:test'
import { samplePose, type TimedState } from '../src/client/samplePose.ts'
import { Match } from '../src/server/match.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { STEP, standard } from '../src/shared/rules.ts'
await initPhysics()
const m = new Match({ ...standard, course: true })
m.attach(0, 'Test')
m.reset()
const base = structuredClone(m.s)
m.free()

function frame(tick: number): TimedState {
  const s = structuredClone(base)
  s.phase = 'live'
  s.tick = tick
  const p = s.people[0]
  p.x = (5 * tick) / 60
  p.pace = tick * 51
  return { s, presentAt: 1_000_000 + tick * STEP }
}
test('Stały bieg 5 m/s zachowuje równy odstęp przy 30, 36, 41.6, 60 i 144 Hz', () => {
  const frames = Array.from({ length: 251 }, (_, i) => frame(i))
  for (const hz of [30, 36, 41.6, 60, 144]) {
    let prior = 0,
      raw = 0,
      variance = 0,
      after = 0
    for (let i = 1; i <= hz * 4; i++) {
      // Start with two existing samples, including on a 144 Hz display.
      const now = 2 * STEP + (i * 1000) / hz,
        tick = Math.floor(now / STEP)
      const prev = frames[tick - 1],
        s = frames[tick]
      const q = samplePose(prev, s, 1_000_000 + now).people[0]
      const pos = s.s.people[0].x
      const ideal = 5 / hz
      if (i > 2) {
        variance += (pos - raw - ideal) ** 2
        after += (q.x - prior - ideal) ** 2
        assert.ok(Math.abs(q.x - prior - ideal) < 1e-8)
        assert.ok(q.x <= pos + 1e-8 && q.x >= pos - 5 / 60 - 1e-8)
      }
      prior = q.x
      raw = pos
    }
    if (!Number.isInteger(60 / hz)) assert.ok(variance > after + 0.01)
  }
})
test('Pozycja klatki nie zmienia stanu, decyzji serwera ani kierunku obrotu przy przejściu przez π', () => {
  const a = frame(5),
    b = frame(6)
  const first = a.s.people[0],
    last = b.s.people[0]
  first.yaw = Math.PI - 0.05
  last.yaw = -Math.PI + 0.05
  first.slide = 9
  last.slide = 8
  last.hp = 29
  last.crouch = 1
  const original = structuredClone(b)
  const p = samplePose(a, b, b.presentAt + 0.5 * STEP).people[0]
  assert.ok(Math.abs(p.yaw - Math.PI) < 1e-8)
  assert.equal(p.hp, 29)
  assert.ok(Math.abs(p.slide - 8.5) < 1e-8)
  assert.ok(Math.abs(p.crouch - 0.5) < 1e-8)
  assert.ok(Math.abs(p.pace - 5.5 * 51) < 1e-8)
  assert.deepEqual(b, original)
  assert.equal(samplePose(a, b, b.presentAt + 1000), b.s)
})
test('Po pauzie, zmianie rundy, dużej korekcie i utracie klatki gra używa najnowszej pozycji', () => {
  const a = frame(8)
  for (const alter of [
    (b: TimedState) => {
      b.s.paused = true
    },
    (b: TimedState) => {
      b.s.epoch = 42
    },
    (b: TimedState) => {
      b.s.people[0].x += 2
    },
    (b: TimedState) => {
      b.s.people[0].bot = true
    },
    (b: TimedState) => {
      b.s.people[0].hp = 0
    },
    (b: TimedState) => {
      b.presentAt += STEP
    },
    (b: TimedState) => {
      b.s.phase = 'ready'
    },
  ]) {
    const b = frame(9)
    alter(b)
    assert.equal(samplePose(a, b, b.presentAt + 0.2 * STEP).people[0], b.s.people[0])
  }
})
