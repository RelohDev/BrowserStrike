import test from 'node:test'
import assert from 'node:assert/strict'
import { levels, point, block, type Level } from '../src/shared/level.ts'
import { body, type Body } from '../src/shared/rules.ts'
import { puddle } from '../src/shared/water.ts'
import { Draft, proof } from '../src/client/draft.ts'

const floor = block('floor', 0, 0, 14, 14, 0.3, -0.3)
const site = { ...levels['hala-02'], blocks: [floor], puddles: [] }
const land = { ...body(point(0, 0), 0), land: 8, impact: 7.3 }
const sheet = () => proof(point(0.39, 0, 0.009), 0.7, 0.93, 1)
const noop = () => {}

test('Uderzenie o ziemię rozsuwa makulaturę w tych samych miejscach przy 20, 30, 60 i 144 FPS', () => {
  const fall = (hz: number) => {
    const l = sheet()
    const draft = new Draft(site, [l])
    const frames: number[][] = []
    let sounds = 0
    const render = () => draft.update(land, 1 / hz, noop, () => sounds++)
    for (let frame = 1; frame <= hz * 2; frame++) {
      render()
      if (frame % (hz / 2) === 0) frames.push([l.p.x, l.p.y, l.p.z, l.angle])
    }
    assert.ok(l.idle)
    assert.ok(l.p.x > 0.95)
    assert.ok(frames[0][1] > 0.06)
    assert.ok(l.p.y > 0 && l.p.y < 0.015)
    assert.equal(sounds, 1)
    draft.reset()
    assert.deepEqual(l, sheet())
    return frames
  }
  const baseline = fall(60)
  for (const fps of [20, 30, 144]) assert.deepEqual(fall(fps), baseline)
})
test('Papier na wodzie, za szkłem i pod podestem nie reaguje na obce podmuchy', () => {
  const wall = block('glass', 0.1, 0, 0.04, 6, 3)
  for (const [world, player] of [
    [{ ...site, puddles: [puddle(0.39, 0, 1, 1)] }, land],
    [{ ...site, blocks: [floor, wall] }, land],
    [site, { ...land, y: 2 }],
    [site, { ...land, ground: false }],
  ] satisfies [Level, Body][]) {
    const l = sheet()
    assert.equal(new Draft(world, [l]).update(player, 0.1, noop), false)
    assert.deepEqual(l.p, sheet().p)
  }
})
test('Wślizg spycha arkusz wzdłuż podłoża, bieg unosi go, dźwięk jest wspólny dla stosu', () => {
  function run(slide: number) {
    const stack = Array.from({ length: 6 }, sheet)
    const draft = new Draft(site, stack)
    const p = { ...body(point(0, 0), 0), vz: 5, slide }
    let heard = 0
    assert.equal(draft.update(p, 0, noop), false)
    for (let i = 0; i < 2; i++) draft.update(p, 0.1, noop, () => heard++)
    assert.equal(heard, 1)
    return stack[0].p
  }
  const slide = run(20),
    stride = run(0)
  assert.ok(slide.z > stride.z + 0.18)
  assert.ok(slide.y < stride.y - 0.1)
})
test('Nawet przy 10 FPS narożnik wydruku pozostaje przed maszyną', () => {
  const l = sheet()
  const draft = new Draft({ ...site, blocks: [floor, block('press', 1.2, 0, 0.4, 4, 2)] }, [l])
  let max = 0
  for (let i = 0; i < 20; i++) {
    draft.update(land, 0.1, noop)
    max = Math.max(max, l.p.x)
    assert.ok(l.p.x + 0.243 < 1)
  }
  assert.ok(max > 0.67)
  assert.ok(l.idle)
})
