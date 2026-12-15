import { Match } from '../src/server/match.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { standard } from '../src/shared/rules.ts'

// Pair identical seeds with and without a stationary client. A human slot
// occupied by a test harness can carry the device to the end of the timer.
await initPhysics()
await initNavigation()
const runs = Math.min(100, Math.max(1, Number(process.argv[2] ?? 10)))
if (!Number.isInteger(runs)) throw new Error('Podaj całkowitą liczbę meczów.')
for (const size of [2, 3, 6])
  for (const idle of [true, false]) {
    const stats = {
      size,
      idle,
      runs,
      rounds: 0,
      armed: 0,
      timeouts: 0,
      idleHolder: 0,
      onlyIdle: 0,
      botHolder: 0,
      loose: 0,
      firstWins: 0,
      secondWins: 0,
    }
    for (let k = 0; k < runs; k++) {
      const seed = 42 + 7919 * k
      const game = new Match({ ...standard, mode: 'mission', size, seed })
      try {
        if (idle) {
          game.attach(0, 'Test')
          game.requestTeam(0, seed % 2)
        }
        game.reset(true)
        for (let step = 0; game.s.phase !== 'over'; step++) {
          if (step > 50000) throw new Error('Przekroczono limit symulacji w meczu ' + seed)
          game.step()
          for (const event of game.events) {
            if (event.reason === 'armed') stats.armed++
            if (event.kind !== 'end') continue
            stats.rounds++
            if (event.id === 0) stats.firstWins++
            if (event.id === 1) stats.secondWins++
            if (event.reason !== 'Koniec czasu') continue
            stats.timeouts++
            const s = game.s
            if (!s.people.some((p) => !p.side && p.bot && p.hp > 0)) stats.onlyIdle++
            if (s.holder < 0) stats.loose++
            else if (!s.people[s.holder].bot) stats.idleHolder++
            else stats.botHolder++
          }
          game.events.length = 0
        }
      } finally {
        game.free()
      }
    }
    console.log(JSON.stringify(stats))
  }
