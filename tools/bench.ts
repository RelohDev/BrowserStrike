import { performance } from 'node:perf_hooks'
import { packSnapshot } from '../src/shared/codec.ts'
import { encode } from '@msgpack/msgpack'
import { Match } from '../src/server/match.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { idle, keys, standard } from '../src/shared/rules.ts'
import { initNavigation } from '../src/server/navMesh.ts'

await initPhysics()
await initNavigation()
const seconds = Number(process.argv[2] ?? 60)
if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 3600) throw Error('Podaj 1–3600 s.')
for (const humans of [12, 6, 1]) {
  const g = new Match({ ...standard, mode: 'mission', size: 6 })
  for (let i = 0; i < humans; i++) g.attach(i, 'Gracz ' + (i + 1))
  g.reset()
  const times: number[] = []
  let bytes = 0,
    games = 0,
    streak = 0,
    longest = 0
  const start = performance.now()
  for (let n = 0; n < seconds * 60; n++) {
    const tick = performance.now()
    if (g.s.phase === 'over') {
      g.reset()
      games++
    }
    if (g.s.phase !== 'live') g.s.left = 1
    for (let j = 0; j < humans; j++) {
      g.input(j, {
        ...idle((j % 2 ? Math.PI : 0) + Math.sin(n * 0.012 + j) * 1.25),
        seq: n + 1,
        view: g.s.tick - 3,
        x: Math.sin(n * 0.06),
        z: Math.cos(j + n * 0.01),
        bits: n % 5 ? keys.fire : keys.reload,
      })
    }
    g.step()
    if (n % 2 === 0) bytes += packSnapshot(g.s).byteLength * humans
    for (const e of g.events) bytes += encode(e).byteLength * humans
    g.events.length = 0
    const dt = performance.now() - tick
    times.push(dt)
    streak = dt > 1000 / 60 ? streak + 1 : 0
    longest = Math.max(longest, streak)
  }
  const elapsed = (performance.now() - start) / 1000
  times.sort((a, b) => a - b)
  const p = (n: number) => times[Math.floor(times.length * n)]
  const misses = times.filter((t) => t > 1000 / 60).length
  const pass = p(0.95) <= 5 && p(0.99) <= 8 && misses / times.length < 0.001 && longest <= 1
  console.log({
    humans,
    bots: 12 - humans,
    simulatedSeconds: seconds,
    elapsedSeconds: +elapsed.toFixed(2),
    games,
    p95_ms: +p(0.95).toFixed(3),
    p99_ms: +p(0.99).toFixed(3),
    misses,
    longest,
    payload_Mbit_s: +((bytes * 8) / seconds / 1e6).toFixed(2),
    pass,
  })
  if (!pass) process.exitCode = 1
  g.free()
}
