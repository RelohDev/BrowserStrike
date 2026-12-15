import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { floorHeight, point } from '../src/shared/level.ts'
import { idle, keys, standard, type Rules } from '../src/shared/rules.ts'

await initPhysics()
await initNavigation()

function game(mode: Rules['mode'] = 'mission', size = 2) {
  const m = new Match({ ...standard, mode, size, profile: 2 })
  for (const p of m.s.people) m.attach(p.id, 'Gracz ' + p.id)
  m.reset()
  return m
}
function live(m: Match) {
  assert.equal(m.s.phase, 'ready')
  m.s.left = 1
  m.step()
  assert.equal(m.s.phase, 'live')
}
function nextRound(m: Match) {
  assert.equal(m.s.phase, 'break')
  m.s.left = 1
  m.step()
  assert.equal(m.s.phase, 'ready')
}
function wipe(m: Match, side: number) {
  const scorer = m.s.people.find((p) => p.side !== side)!
  for (const victim of m.s.people.filter((p) => p.side === side)) m.damage(scorer, victim, 200)
  m.step()
}
test('Pełne sześć rund, saldo i wyposażenie po przeżyciu, zmiana stron i rewanż', () => {
  const m = game()
  try {
    const p = m.s.people[0]
    assert.equal(p.money, 2200)
    assert.ok(m.buy(0, 1))
    live(m)
    m.s.left = 1
    m.step()
    assert.deepEqual(m.s.score, [0, 1])
    assert.equal(p.money, 1600)
    nextRound(m)
    assert.equal(p.weapon, 1)
    live(m)
    wipe(m, 1)
    assert.deepEqual(m.s.score, [1, 1])
    assert.equal(p.kills, 2)
    assert.equal(p.money, 4300)
    nextRound(m)
    live(m)
    m.s.left = 1
    m.step()
    assert.deepEqual(m.s.score, [1, 2])
    assert.equal(p.money, 5700)
    nextRound(m)
    assert.deepEqual(m.s.score, [2, 1])
    assert.equal(p.side, 1)
    assert.equal(p.money, 2200)
    assert.equal(p.ammo[1], -1)
    assert.equal(p.armor, 0)
    assert.equal(p.kills, 2)
    for (let n = 4; n <= 6; n++) {
      if (n !== 4) nextRound(m)
      assert.equal(m.s.round, n)
      live(m)
      wipe(m, 0)
    }
    assert.equal(m.s.phase, 'over')
    assert.deepEqual(m.s.score, [2, 4])
    assert.equal(p.money, 6000)
    m.reset(true)
    assert.equal(m.s.round, 1)
    assert.deepEqual(m.s.score, [0, 0])
    assert.equal(p.side, 1)
    assert.equal(p.kills, 0)
    assert.equal(p.money, 2200)
  } finally {
    m.free()
  }
})
test('Pancerz chroni tułów, hełm jedno trafienie w głowę, nogi pozostają odsłonięte', () => {
  const m = game()
  try {
    const [a, v, c] = m.s.people
    assert.ok(m.buy(v.id, 13))
    assert.ok(m.buy(v.id, 14))
    live(m)
    assert.equal(m.damage(c, a, 40), 0)
    assert.equal(a.hp, 100)
    assert.equal(m.damage(a, v, 20, 1), 13)
    assert.equal(v.armor, 93)
    assert.equal(m.damage(a, v, 20, 0), 13)
    assert.equal(v.helmet, false)
    assert.equal(v.armor, 93)
    assert.equal(m.damage(a, v, 20, 0), 20)
    assert.equal(m.damage(a, v, 20, 2), 20)
    assert.equal(v.armor, 93)
    assert.equal(a.hits, 4)
    assert.deepEqual(
      m.events.filter((e) => e.kind === 'hit').map((e) => e.absorbed),
      [7, 7, 0, 0],
    )
  } finally {
    m.free()
  }
})
test('Asysty rozliczają rzeczywiste obrażenia każdego pomocnika w ostatnich 600 krokach', () => {
  const m = game('mission', 6)
  try {
    live(m)
    const [killer, victim, helper, , expired, , small, , second] = m.s.people
    const wallets = m.s.people.map((p) => p.money)
    m.s.tick = 20
    m.damage(expired, victim, 24)
    m.s.tick = 21
    m.damage(expired, victim, 1)
    m.damage(helper, victim, 14)
    m.s.tick = 621
    m.damage(helper, victim, 11)
    m.damage(small, victim, 24)
    m.damage(second, victim, 25)
    m.damage(killer, victim, 99)
    assert.equal(victim.deaths, 1)
    assert.equal(victim.eliminator, killer.id)
    assert.equal(killer.kills, 1)
    assert.equal(killer.money, wallets[killer.id] + 250)
    for (const p of [helper, second]) {
      assert.equal(p.assists, 1)
      assert.equal(p.money, wallets[p.id] + 100)
    }
    for (const p of [expired, small, killer]) assert.equal(p.assists, 0)
    assert.equal(m.damage(killer, victim, 99), 0)
    assert.equal(m.events.filter((e) => e.kind === 'out').length, 1)
  } finally {
    m.free()
  }
})
test('Losowanie modułu obejmuje żywy skład T i pomija rezerwację odłączonego gracza', () => {
  const m = game('mission', 6)
  try {
    m.s.offline = [2]
    const owners = new Set<number>()
    for (let n = 0; n < 40; n++) {
      m.rules.seed = n * 8191
      m.reset()
      const p = m.s.people[m.s.holder]
      assert.equal(p.side, 0)
      assert.notEqual(p.id, 2)
      owners.add(p.id)
    }
    assert.deepEqual(
      [...owners].sort((a, b) => a - b),
      [0, 4, 6, 8, 10],
    )
  } finally {
    m.free()
  }
})
test('Moduł i broń pozostają na antresoli i wymagają dostępu na odpowiedniej wysokości', () => {
  const m = game('mission', 3)
  try {
    const [p, , ally] = m.s.people
    const office = m.level.rooms!.find((r) => r.surface === 'biuro')!,
      top = point(office.x, office.z, 3.06)
    assert.ok(m.buy(0, 1))
    live(m)
    m.s.holder = p.id
    Object.assign(p, { ...top, y: 3.64 })
    m.drop(p)
    assert.equal(m.s.released?.[0], m.s.tick)
    assert.ok(m.s.device && Math.abs(m.s.device.y - floorHeight(m.level, top)) < 0.001)
    Object.assign(ally, { ...top, y: 0 })
    m.interact(ally, idle())
    assert.equal(m.s.holder, -1)
    Object.assign(ally, top)
    m.interact(ally, idle())
    assert.equal(m.s.holder, ally.id)
    assert.equal(m.s.released, undefined)
    p.ammo[1] = 7
    p.reserve[1] = 33
    m.discard(p)
    assert.equal(m.s.loot[0].release?.[0], m.s.tick)
    assert.ok(Math.abs(m.s.loot[0].pos.y - 3.06) < 0.001)
    const use = { ...idle(), bits: keys.use }
    ally.y = 0
    m.interact(ally, use)
    assert.equal(ally.ammo[1], -1)
    ally.y = 3.06
    m.interact(ally, use)
    assert.equal(ally.weapon, 1)
    assert.equal(ally.ammo[1], 7)
    assert.equal(ally.reserve[1], 33)
    assert.equal(m.s.loot.length, 0)
  } finally {
    m.free()
  }
})
test('Podłożenie i rozbrojenie wymagają ciągłego przytrzymania, nagrody wypłacają się jednokrotnie', () => {
  const m = game()
  try {
    live(m)
    const t = m.s.people[m.s.holder],
      ct = m.s.people.find((p) => p.side === 1)!
    Object.assign(t, m.level.sites[0])
    const use = { ...idle(), bits: keys.use }
    for (let i = 0; i < 179; i++) m.interact(t, use)
    assert.equal(m.s.site, -1)
    m.interact(t, idle())
    assert.equal(t.progress, 0)
    for (let i = 0; i < 180; i++) m.interact(t, use)
    assert.equal(m.s.site, 0)
    assert.equal(t.money, 2500)
    const ctMoney = ct.money
    Object.assign(ct, m.s.device)
    for (let i = 0; i < 299; i++) m.interact(ct, use)
    assert.equal(m.s.phase, 'live')
    m.interact(ct, use)
    assert.equal(m.s.verdict, 'Rozbrojono cel')
    assert.deepEqual(m.s.score, [0, 1])
    assert.equal(ct.money, ctMoney + 300 + 2200)
    m.finish(1, 'Rozbrojono cel')
    assert.equal(ct.money, ctMoney + 300 + 2200)
  } finally {
    m.free()
  }
})
test('Zegar, eliminacje, aktywny moduł, remis pojedynku i obrona przed ewakuacją', () => {
  const cases: { mode: Rules['mode']; lost?: number[]; armed?: boolean; winner: number; verdict: string }[] =
    [
      { mode: 'duel', lost: [0, 1], winner: -1, verdict: 'Remis' },
      { mode: 'duel', winner: -1, verdict: 'Koniec czasu' },
      { mode: 'duel', lost: [1], winner: 0, verdict: 'Eliminacja' },
      { mode: 'mission', lost: [0], winner: 1, verdict: 'Eliminacja' },
      { mode: 'mission', lost: [1], armed: true, winner: 0, verdict: 'Eliminacja' },
      { mode: 'mission', winner: 1, verdict: 'Koniec czasu' },
      { mode: 'mission', lost: [0], armed: true, winner: 0, verdict: 'Cel aktywowany' },
      { mode: 'rescue', winner: 0, verdict: 'Koniec czasu' },
      { mode: 'rescue', lost: [0], winner: 1, verdict: 'Eliminacja' },
      { mode: 'rescue', lost: [1], winner: 0, verdict: 'Eliminacja' },
    ]
  for (const c of cases) {
    const m = game(c.mode, c.mode === 'duel' ? 1 : 2)
    try {
      live(m)
      if (c.armed) {
        m.s.site = 0
        m.s.holder = -1
        m.s.device = m.level.sites[0]
      }
      for (const p of m.s.people) if (c.lost?.includes(p.side)) p.hp = 0
      if (c.armed && c.lost?.includes(0)) {
        m.step()
        assert.equal(m.s.phase, 'live')
      }
      m.s.left = 1
      m.step()
      assert.equal(m.s.verdict, c.verdict)
      const ends = m.events.filter((e) => e.kind === 'end')
      assert.equal(ends.length, 1)
      assert.equal(ends[0].id, c.winner)
      assert.deepEqual(m.s.score, [Number(c.winner === 0), Number(c.winner === 1)])
    } finally {
      m.free()
    }
  }
})
test('Rezerwacja drużyny w lobby i po rundzie utrzymuje równe liczebności', () => {
  const m = new Match({ ...standard, mode: 'mission', size: 3 })
  try {
    m.attach(0, 'Test')
    assert.equal(m.requestTeam(0, 1), true)
    assert.equal(m.s.people[0].side, 1)
    m.reset(true)
    assert.equal(m.requestTeam(0, 0), true)
    assert.equal(m.s.people[0].side, 1)
    live(m)
    m.s.left = 1
    m.step()
    nextRound(m)
    assert.equal(m.s.people[0].side, 0)
    assert.equal(m.s.people.filter((p) => p.side === 0).length, 3)
    assert.equal(m.s.people.filter((p) => p.side === 1).length, 3)
  } finally {
    m.free()
  }
})

test('Wybór CT w trzeciej rundzie obowiązuje po zmianie stron', () => {
  const m = new Match({ ...standard, mode: 'mission', size: 3, profile: 2 })
  try {
    m.attach(0, 'Test')
    m.reset()
    for (let n = 1; n <= 3; n++) {
      live(m)
      if (n === 3) {
        assert.equal(m.s.people[0].side, 0)
        assert.ok(m.requestTeam(0, 1))
      }
      m.s.left = 1
      m.step()
      nextRound(m)
    }
    assert.equal(m.s.round, 4)
    assert.equal(m.s.people[0].side, 1)
    assert.equal(m.s.people.filter((p) => p.side === 1).length, 3)
  } finally {
    m.free()
  }
})
