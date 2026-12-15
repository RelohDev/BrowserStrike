import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { encode } from '@msgpack/msgpack'
import { WebSocket } from 'ws'
import { unpack } from '../src/shared/codec.ts'
import { distance, levels, visible } from '../src/shared/level.ts'
import { eye, idle, keys, standard, VERSION, type Hello, type Snapshot } from '../src/shared/rules.ts'
import { temporaryServer } from './isolated.ts'

const minutes = Number(process.argv[2] ?? '12')
assert.ok(Number.isFinite(minutes) && minutes >= 1 && minutes <= 60, 'Czas próby w minutach, od 1 do 60.')
const duration = minutes * 60_000
const { origin, endpoint, child } = await temporaryServer()
const socket = new WebSocket(endpoint, { origin })
const rules = { ...standard, mode: 'mission', size: 6, skill: 1, online: true }
const rtt: number[] = []
const rss: { minute: number; mib: number }[] = []
const verdicts: Record<string, number> = {}
let signalFailure: (err: unknown) => void = () => {}
const failure = new Promise<never>((_, reject) => (signalFailure = reject))
// Handlers report failures to the test's await points, even during startup.
void failure.catch(() => {})
let hello: Hello | undefined
let state: Snapshot | undefined
let active = true
let seq = 0
let ack = 0
let frames = 0
let events = 0
let liveTicks = 0
let liveWall = 0
let largestGap = 0
let lastFrame = 0
let buyEpoch = -1
let restartEpoch = -1
let rounds = 0
let matches = 0
let restarts = 0
let restartConfirmed = 0
let started = 0
let pingSent = 0
let pingReplies = 0

child.stdout?.resume()
child.on('exit', (code, signal) => {
  if (active) signalFailure(new Error(`Serwer zakończył pracę (${code ?? signal}).`))
})
socket.on('close', (code) => {
  if (active) signalFailure(new Error(`Połączenie zostało przerwane (${code}).`))
})
socket.on('error', signalFailure)

const send = (payload: object) => socket.send(encode(payload))
const elapsed = () => (performance.now() - started) / 1000
const percentile = (data: number[], p: number) => {
  const sorted = data.toSorted((a, b) => a - b)
  return sorted[Math.max(0, Math.ceil(sorted.length * p) - 1)] ?? 0
}

socket.on('message', (message) => {
  try {
    const packet = unpack(message as Buffer)
    if (packet.t === 'hello') hello = packet
    if (packet.t === 'error') throw new Error(packet.text)
    if (packet.t === 'pong') {
      rtt.push(performance.now() - packet.sent)
      pingReplies++
    }
    if (packet.t === 'event') {
      events++
      if (packet.kind === 'end') {
        rounds++
        const reason = packet.reason ?? 'nieznany'
        verdicts[reason] = (verdicts[reason] ?? 0) + 1
      }
    }
    if (packet.t !== 'state' || !hello) return
    const now = performance.now()
    frames++
    assert.equal(packet.people.length, 12)
    assert.equal(packet.people.filter((p) => p.bot).length, 11)
    assert.equal(packet.host, hello.id)
    assert.deepEqual(packet.offline, [])
    const p = packet.people[hello.id]
    assert.equal(p.name, 'Próba ciągła')
    assert.ok(packet.people.every((entry) => [entry.x, entry.y, entry.z, entry.hp].every(Number.isFinite)))
    assert.ok(p.ack <= seq)
    ack = Math.max(ack, p.ack)
    if (lastFrame && state) {
      largestGap = Math.max(largestGap, now - lastFrame)
      if (packet.phase === 'live' && state.phase === 'live' && packet.epoch === state.epoch) {
        assert.ok(packet.tick >= state.tick)
        liveTicks += packet.tick - state.tick
        liveWall += now - lastFrame
      }
      if (state.phase === 'over' && packet.phase === 'ready') {
        assert.deepEqual(packet.score, [0, 0])
        assert.equal(packet.round, 1)
        restartConfirmed++
      }
    }
    state = packet
    lastFrame = now
    if (packet.phase === 'over' && restartEpoch !== packet.epoch) {
      restartEpoch = packet.epoch ?? 0
      matches++
      console.log(
        `[${elapsed().toFixed(0)} s] mecz ${matches}, wynik ${packet.score.join(':')}, ${packet.verdict}`,
      )
      send({ t: 'again' })
      restarts++
    }
  } catch (error) {
    signalFailure(error)
  }
})

function runController() {
  if (!state || !hello) return
  const player = state.people[hello.id]
  if (state.phase === 'ready' && buyEpoch !== state.epoch) {
    buyEpoch = state.epoch ?? 0
    if (player.money >= 2000 && player.ammo[1] < 0) send({ t: 'buy', w: 1 })
  }
  if (state.phase !== 'live' && state.phase !== 'ready') return
  if (state.phase === 'live' && player.hp <= 0) return
  const input = { ...idle(player.yaw), seq: ++seq, view: state.tick }
  if (state.phase === 'live') {
    const map = levels[hello.level]
    const origin = eye(player)
    const opponents = state.people.filter((p) => p.side !== player.side && p.hp && distance(player, p) < 18)
    opponents.sort((a, b) => distance(player, a) - distance(player, b))
    const opponent = opponents.find((p) => visible(map, origin, eye(p)))
    if (opponent) {
      const target = eye(opponent)
      input.yaw = Math.atan2(target.x - origin.x, target.z - origin.z)
      input.pitch = Math.atan2(target.y - 0.19 - origin.y, distance(origin, target))
      input.bits = player.ammo[player.weapon] ? keys.fire : keys.reload
    } else {
      const allies = state.people.filter(
        (p) => p.side === player.side && p.bot && p.hp && visible(map, origin, eye(p)),
      )
      allies.sort((a, b) => distance(player, a) - distance(player, b))
      const leader = allies.find((p) => distance(p, player) > 3)
      const target = leader ?? { x: 0, z: player.side ? 6 : -6 }
      input.yaw = Math.atan2(target.x - player.x, target.z - player.z)
      input.z = 0.88
      if (player.activity) input.bits |= keys.use
    }
  }
  send({ t: 'input', i: input })
}

function sampleRss() {
  const pid = child.pid
  if (!pid) return
  execFile('ps', ['-o', 'rss=', '-p', String(pid)], (error, stdout) => {
    const kib = Number(stdout.trim())
    if (!error && kib > 0) rss.push({ minute: elapsed() / 60, mib: kib / 1024 })
  })
}

const intervals: ReturnType<typeof setInterval>[] = []
try {
  started = performance.now()
  await Promise.race([once(socket, 'open', { signal: AbortSignal.timeout(6000) }), failure])
  send({ t: 'join', v: VERSION, rules, name: 'Próba ciągła' })
  for (let attempt = 0; attempt < 120 && !state; attempt++) await Promise.race([delay(50), failure])
  assert.ok(hello && state && (state as Snapshot).phase === 'waiting')
  console.log(`Start ${new Date().toISOString()}, Drukarnia 6 na 6, 1 klient i 11 botów, ${minutes} min.`)
  send({ t: 'start' })
  started = performance.now()
  sampleRss()
  intervals.push(setInterval(runController, 70))
  intervals.push(setInterval(sampleRss, 15_000))
  intervals.push(
    setInterval(() => {
      send({ t: 'ping', sent: performance.now() })
      pingSent++
    }, 3000),
  )
  intervals.push(
    setInterval(() => {
      if (performance.now() - lastFrame > 4000)
        signalFailure(new Error('Brak stanu serwera przez 4 sekundy.'))
    }, 1000),
  )
  intervals.push(
    setInterval(
      () =>
        console.log(
          `[${elapsed().toFixed(0)} s] ${rounds} rund, ${matches} meczów, ${frames} stanów, ${events} zdarzeń.`,
        ),
      60_000,
    ),
  )
  await Promise.race([delay(duration, undefined, { ref: false }), failure])
  const seconds = elapsed()
  const statistics = {
    elapsedSeconds: seconds,
    frames,
    events,
    rounds,
    matches,
    restarts,
    restartConfirmed,
    verdicts,
    sentInputs: seq,
    lastAck: ack,
    liveTicks,
    liveSeconds: liveWall / 1000,
    liveTicksPerSecond: (1000 * liveTicks) / liveWall,
    stateFramesPerSecond: frames / seconds,
    largestSnapshotGapMs: largestGap,
    pingSent,
    pingReplies,
    rttP50Ms: percentile(rtt, 0.5),
    rttP95Ms: percentile(rtt, 0.95),
    rttMaxMs: Math.max(...rtt),
    rss,
  }
  console.log(JSON.stringify(statistics))
  assert.ok(rounds >= Math.floor(minutes / 2))
  assert.ok(frames / seconds > 20)
  assert.ok((1000 * liveTicks) / liveWall > 45)
  assert.ok(pingReplies >= pingSent - 1)
  assert.ok(ack >= seq - 6)
  if (minutes >= 9) assert.ok(matches >= 1 && restartConfirmed >= 1)
} finally {
  active = false
  for (const interval of intervals) clearInterval(interval)
  socket.terminate()
  child.kill()
}
