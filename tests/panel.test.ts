import test from 'node:test'
import assert from 'node:assert/strict'
import { point, levels } from '../src/shared/level.ts'
import { paneAt, grid } from '../src/client/panel.ts'

test('Pęknięcie z obu stron mieści się w jednej z szyb biura i łącznika', () => {
  for (const name of ['drukarnia', 'drukarnia-srednia']) {
    const level = levels[name]
    const all = level.blocks.filter((b) => b.kind === 'glass')
    assert.equal(all.length, 4)
    for (const b of all) {
      const { alongZ, length, count, bottom, unit } = grid(b)
      const plane = alongZ ? b.x : b.z
      const start = (alongZ ? b.z : b.x) - length / 2
      for (const sign of [-1, 1]) {
        const face = plane + (Math.min(b.w, b.d) * sign) / 2
        function pane(offset: number, h: number) {
          const u = start + offset
          return paneAt(level, alongZ ? point(face, u, bottom + h) : point(u, face, bottom + h))
        }
        for (let i = 0; i < count; i++) {
          assert.equal(pane(i * unit, 0.5), undefined)
          for (const y of [0.05, 0.86, 0.93, b.h - 0.08]) assert.equal(pane((i + 0.5) * unit, y), undefined)
          for (const h of [0.11, 0.43, 0.803, 0.958, b.h - 0.101]) {
            for (const x of [0.051, unit / 2, unit - 0.053]) {
              const p = pane(i * unit + x, h)
              assert.ok(p)
              assert.equal(p.face, sign)
              assert.ok(p.left >= start + i * unit + 0.045 && p.right <= start + (i + 1) * unit - 0.045)
              assert.ok(p.top <= bottom + b.h - 0.095 && p.bottom >= bottom + 0.095)
              if (h > 0.9) assert.ok(p.bottom > bottom + 0.95)
              else assert.ok(p.top < bottom + 0.82)
              assert.ok(p.left <= p.u && p.right >= p.u && p.top >= p.y && p.bottom <= p.y)
              assert.deepEqual(pane(i * unit + x, h), p)
            }
          }
        }
      }
    }
    assert.equal(paneAt(level, point(0, 0, 3.8)), undefined)
  }
})
test('Przeszklona powierzchnia podłogi nie otrzymuje śladu pionowej szyby', () => {
  const level = levels.drukarnia
  const deck = level.rooms!.find((r) => r.name === 'Most szklany')!
  assert.equal(paneAt(level, point(deck.x, deck.z, deck.floor)), undefined)
  assert.equal(paneAt(levels['hala-02'], point(0, 0, 1.2)), undefined)
})
