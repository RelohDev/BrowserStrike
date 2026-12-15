import assert from 'node:assert/strict'
import { once } from 'node:events'
import { temporaryServer } from './isolated.ts'
import { setTimeout as delay } from 'node:timers/promises'
import { encode } from '@msgpack/msgpack'
import { WebSocket } from 'ws'
import { unpack } from '../src/shared/codec.ts'
import { standard, VERSION, idle, keys, type Output, type Snapshot } from '../src/shared/rules.ts'

const seats = process.env.BS_TERMINAL ? 24 : 12
const { origin, endpoint, child } = await temporaryServer()
const clients: WebSocket[] = []
const timeout = AbortSignal.timeout(12000)
async function seat(token?: string) {
  const ws = new WebSocket(endpoint, { origin })
  clients.push(ws)
  let frame: Snapshot | undefined
  ws.on('message', (buf) => {
    const d = unpack(buf as Buffer)
    if (d.t === 'state') frame = d
  })
  await once(ws, 'open', { signal: timeout })
  ws.send(
    encode({
      t: 'join',
      v: VERSION,
      rules: { ...standard, mode: 'mission', size: seats / 2, terminal: seats === 24, online: true },
      name: 'Kamil',
      token,
    }),
  )
  const result: Output = unpack((await once(ws, 'message', { signal: timeout }))[0])
  return { ws, result, frame: () => frame }
}
try {
  const wrong = new WebSocket(endpoint, { origin: 'http://example.invalid' })
  await assert.rejects(once(wrong, 'open', { signal: timeout }), /socket hang up|reset|403/i)
  const players = await Promise.all(Array.from({ length: seats }, () => seat()))
  for (const client of players) {
    assert.equal(client.result.t, 'hello')
    if (seats === 24) assert.equal(client.result.level, 'terminal')
  }
  const full = await seat()
  assert.equal(full.result.t, 'error')
  assert.match(full.result.text, /zajęte/)
  await delay(140)
  const host = players.find((p) => p.result.t === 'hello' && p.result.id === players[0].frame()?.host)!
  const guest = players.find((p) => p !== host)!
  assert.equal(guest.frame()?.phase, 'waiting')
  guest.ws.send(encode({ t: 'start' }))
  await delay(80)
  assert.equal(host.frame()?.phase, 'waiting')
  host.ws.send(encode({ t: 'start' }))
  await delay(110)
  assert.equal(guest.frame()?.phase, 'warmup')
  if (seats === 24) {
    const first = players.find((c) => c.result.t === 'hello' && c.result.id === 0)!
    first.ws.send(encode({ t: 'input', i: { ...idle(), seq: 1, bits: keys.fire } }))
    for (let i = 0; i < 30 && !players.every((c) => c.frame()?.broken?.length === 1); i++) await delay(35)
    assert.equal(first.frame()?.broken?.length, 1)
    for (const c of players) assert.deepEqual(c.frame()?.broken, first.frame()?.broken)
    console.log('Rozbita szyba na rozgrzewce widoczna u wszystkich 24 klientów.')
  }
  host.ws.send(encode({ t: 'start' }))
  await delay(110)
  assert.equal(guest.frame()?.phase, 'ready')
  if (seats === 24) for (const c of players) assert.deepEqual(c.frame()?.broken, [])
  const epoch = guest.frame()?.epoch
  guest.ws.send(encode({ t: 'again' }))
  for (const client of players) client.ws.send(encode({ t: 'input', i: { ...idle(), seq: 1 } }))
  await delay(350)
  assert.equal(guest.frame()?.epoch, epoch)
  for (const client of players) {
    const s = client.frame()!
    assert.equal(s.people.length, seats)
    assert.ok(s.people.every((p) => !p.bot && p.ack === 1))
    assert.equal(new Set(s.people.map((p) => p.name)).size, seats)
  }
  const prev = players[0].result
  assert.equal(prev.t, 'hello')
  players[0].ws.terminate()
  await once(players[0].ws, 'close', { signal: timeout })
  await delay(120)
  assert.equal((await seat()).result.t, 'error')
  const rejoined = await seat(prev.token)
  assert.equal(rejoined.result.t, 'hello')
  assert.equal(rejoined.result.id, prev.id)
  await delay(150)
  assert.equal(rejoined.frame()!.people[prev.id].name, players[1].frame()!.people[prev.id].name)
  assert.ok(rejoined.frame()!.tick > 0)
  assert.equal(rejoined.frame()!.people[prev.id].hp, 100)
  console.log(
    seats +
      '/' +
      seats +
      ' klientów otrzymało potwierdzenie wejścia i pełny stan. Zajęte miejsce, powrót i kontrola Origin OK.',
  )
} finally {
  for (const ws of clients) ws.terminate()
  child.kill()
}
