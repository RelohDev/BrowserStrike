import { markerHeight, stepRise, stepRun, stepLights, stepUniforms } from '../src/client/stepLights.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { halls, levels, point, floorHeight, surface, distance, type Level } from '../src/shared/level.ts'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { body, idle, keys, HZ, speed, standard } from '../src/shared/rules.ts'
import { slideBoot } from '../src/client/legs.ts'
import { packSnapshot, unpack } from '../src/shared/codec.ts'
import { Match } from '../src/server/match.ts'
import { slideTicks } from '../src/shared/slide.ts'
import { flight, gradient } from '../src/shared/stairs.ts'

await initPhysics()
function eachFlight(
  check: (
    level: Level,
    motion: Motion,
    run: { x: number; z: number; dir: number; len: number; y: number; depth: number; rise: number },
  ) => void,
) {
  let count = 0
  for (const l of Object.values(levels)) {
    const m = new Motion(l)
    try {
      l.blocks.forEach((b, i) => {
        const f = flight(b)
        if (!f) return
        const dir = Math.sign(l.blocks[i + 1].z - b.z)
        check(l, m, {
          x: b.x,
          z: b.z - (dir * b.d) / 2,
          dir,
          len: b.d * f.count,
          y: b.h * f.count,
          depth: b.d,
          rise: b.h,
        })
        count++
      })
    } finally {
      m.free()
    }
  }
  assert.equal(count, 28)
}

test('Wspólne krawędzie stopni zachowują pełną wysokość podparcia po obu stronach styku', () => {
  let checked = 0
  eachFlight((l, _, run) => {
    for (let i = 1; i < Math.round(run.y / run.rise); i++) {
      const high = (i + 1) * run.rise
      for (const delta of [-1e-10, 0, 1e-10]) {
        const v = point(run.x, run.z + run.dir * i * run.depth + delta, high)
        assert.ok(
          Math.abs(floorHeight(l, v) - high) < 1e-6,
          JSON.stringify({ name: l.id, v, y: floorHeight(l, v) }),
        )
        assert.ok(Math.abs(floorHeight(l, { ...v, y: high - run.rise }) - (high - run.rise)) < 1e-6)
        checked++
      }
    }
  })
  assert.equal(checked, 1860)
})

test('Dojścia do schodów pozostają wolne, a importowane stopnie zachowują własne bryły', () => {
  for (const level of Object.values(levels)) {
    for (const a of level.blocks) {
      if (a.kind !== 'stairs') continue
      assert.equal(flight({ ...a }), undefined)
      for (const b of level.blocks) {
        if (b === a) continue
        assert.ok(
          Math.abs(a.x - b.x) >= (a.w + b.w) * 0.5 - 1e-5 ||
            Math.abs(a.z - b.z) >= (a.d + b.d) * 0.5 - 1e-5 ||
            Math.abs(a.y - b.y) >= (a.h + b.h) * 0.5 - 1e-5,
          level.id + ' ' + b.kind,
        )
      }
    }
  }
})

test('Bieg, chód i kucanie w obu kierunkach bez szarpania i pozornych lądowań', () => {
  eachFlight((l, m, { x, z, dir, len, y }) => {
    for (const uphill of [false, true])
      for (const bits of [0, keys.walk, keys.crouch]) {
        const direction = uphill ? dir : -dir
        const p = body(point(x, z + dir * (uphill ? -1 : len + 0.55), 0.012 + (uphill ? 0 : y)), 0)
        const control = { ...idle(direction === 1 ? 0 : Math.PI), bits, z: 1 }
        let done = false
        for (let i = 0; i < Math.max(600, len * 58); i++) {
          const before = p.z
          m.step(p, control, 40)
          const along = dir * (p.z - z)
          assert.ok(p.ground && !p.land && !p.impact, l.id + ' ' + along)
          if (along > 0.04 && along < len - 0.4) {
            const rate = (p.z - before) * direction * HZ
            if (!bits)
              assert.ok(uphill ? rate > 3.5 && rate < 4.2 : rate > 4.9 && rate < 5.12, l.id + ' ' + rate)
            assert.ok(rate > 0.6)
            const gap = p.y - floorHeight(l, p)
            assert.ok(gap >= 0 && gap < 0.205, l.id + ' ' + gap)
            assert.equal(surface(l, p), 'metal')
          }
          if (uphill ? along >= len + 0.2 : along <= -0.7) {
            assert.ok(Math.abs(p.y - (uphill ? y : 0)) < 0.025)
            done = true
            break
          }
        }
        assert.ok(done, l.id)
      }
  })
})
test('Po puszczeniu ruchu na środku schodów postać stoi, skok pozostaje dostępny', () => {
  eachFlight((l, m, { x, z, dir, len }) => {
    const p = body(point(x, z - dir, 0.012), 0)
    const input = idle(dir === 1 ? 0 : Math.PI)
    for (let i = 0; i < 150 && (p.z - z) * dir < len * 0.4; i++) m.step(p, { ...input, z: 1 }, 40)
    for (let i = 0; i < 24; i++) m.step(p, input, 40)
    const stop = { ...p }
    assert.ok(p.ground && p.y > 0.4)
    for (let i = 0; i < HZ * 4; i++) m.step(p, input, 40)
    assert.ok(distance(p, stop) < 0.0001, l.id)
    assert.ok(Math.abs(p.y - stop.y) < 0.003, l.id + ' ' + (p.y - stop.y))
    assert.equal(p.pace, stop.pace)
    assert.ok(m.step(p, { ...input, bits: keys.jump }, 40))
    assert.ok(!p.ground && p.vy > 0)
    for (let i = 0; i < HZ; i++) m.step(p, input, 40)
    assert.ok(p.ground)
  })
})

test('Grawitacja wydłuża ślizg w dół, skraca pod górę i ustępuje przy zejściu ze schodów', () => {
  eachFlight((l, m, { x, z, dir, len, y }) => {
    for (const way of [-1, 1]) {
      const p = body(point(x, way < 0 ? z + dir * (len + 0.55) : z - dir, way < 0 ? y + 0.012 : 0.012), 0)
      const yaw = dir * way > 0 ? 0 : Math.PI
      const move = { ...idle(yaw), z: 1 }
      for (let j = 0; j < 90; j++) {
        m.step(p, move, 40)
        if (way * dir * (p.z - z) > (way < 0 ? -len + 0.45 : -0.25)) break
      }
      let ticks = 0,
        peak = 0
      const start = p.z
      for (let j = 0; j < 42; j++) {
        m.step(p, { ...move, bits: keys.slide }, 40)
        assert.ok(p.ground && !p.land)
        if (p.slide <= 0) break
        ticks++
        peak = Math.max(peak, speed(p))
        const boot = slideBoot(l, p, -1, true)
        assert.ok(boot.lift >= boot.floor && Number.isFinite(boot.floor))
        assert.ok(boot.z <= 0.661 && boot.z > 0)
        if (way < 0 && Math.abs(gradient(l, p)) > 0.4) assert.ok(boot.lift < 0)
      }
      const length = Math.abs(p.z - start)
      if (way < 0) {
        assert.equal(ticks, slideTicks)
        assert.ok(peak > 5.7 && peak <= 6.6)
        assert.ok(length > 3 && length < 3.55)
      } else {
        assert.ok(ticks < slideTicks && peak < 5)
        assert.ok(length > 0.6 && length < 1)
      }
      assert.equal(gradient(l, point(x, z + dir * (len + 1), y)), 0)
      assert.equal(gradient(l, point(x, z + dir * len * 0.5, y + 1)), 0)
    }
  })
})
test('Po odebraniu stanu ze schodów skręt i hamowanie dają te same pozycje', () => {
  const game = new Match({ ...standard, course: true })
  game.attach(0, 'Test')
  game.reset()
  const client = new Motion(game.level)
  try {
    const p = game.s.people[0]
    Object.assign(p, body(point(9.7, -4.45, 1.452), Math.PI))
    const move = { ...idle(Math.PI), z: 1 }
    for (let j = 0; j < 16; j++) game.motion.step(p, move, 40)
    for (let j = 0; j < 7; j++) game.motion.step(p, { ...move, bits: keys.slide }, 40)
    assert.ok(p.slide > 0 && gradient(game.level, p) > 0.4 && speed(p) > 5)
    const packet = unpack(packSnapshot(game.s))
    assert.equal(packet.t, 'state')
    const replay = packet.people[0]
    for (let i = 0; i < 42; i++) {
      const cmd = { ...move, x: i < 12 ? 0.5 : 0, bits: i === 17 ? keys.cancel : 0 }
      client.step(replay, cmd, 40)
      game.motion.step(p, cmd, 40)
      assert.ok(distance(p, replay) < 1e-6 && Math.abs(p.y - replay.y) < 1e-6)
      assert.equal(p.slide, replay.slide)
      if (i === 17) assert.ok(replay.slide < 0)
    }
  } finally {
    client.free()
    game.free()
  }
})

test('Światła obu brzegów schodów trafiają w pionowe ścianki i mieszczą się w danych dla GPU', () => {
  let count = 0
  for (const l of Object.values(halls)) {
    const lamps = stepLights(l),
      slots = stepUniforms(l)
    assert.equal(slots.count, lamps.length)
    assert.equal(slots.data.length, 16)
    lamps.forEach(({ x, z, half, dir, lights }, i) => {
      assert.deepEqual(slots.data.slice(4 * i, 4 * i + 4), [x, z, half, dir * lights])
      for (let j = 0; j < lights; j++)
        for (const side of [-1, 1]) {
          const u = x + side * half,
            v = z + dir * stepRun * j,
            h = markerHeight + j * stepRise
          const base = floorHeight(l, point(u, v, h))
          const rise = floorHeight(l, point(u, v + dir * 0.025, h + 0.18))
          assert.ok(Math.abs(rise - base - 0.18) < 0.00001)
          assert.ok(h > base && h < rise)
          count++
        }
    })
  }
  assert.equal(count, 120)
})
