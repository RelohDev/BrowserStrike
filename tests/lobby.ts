import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { encode } from '@msgpack/msgpack'
import { WebSocket } from 'ws'
import { unpack } from '../src/shared/codec.ts'
import { idle, keys, standard, VERSION, type Hello, type Snapshot } from '../src/shared/rules.ts'
import { temporaryServer } from './isolated.ts'

const { origin, endpoint, child } = await temporaryServer()
const sockets: WebSocket[] = []
const rules = { ...standard, mode: 'mission', size: 6, online: true, night: true }

type Client = {
  socket: WebSocket
  hello: Hello
  snapshot: () => Snapshot | undefined
  notices: string[]
  send: (message: object) => void
}

async function join(name: string, token?: string): Promise<Client> {
  const socket = new WebSocket(endpoint, { origin })
  sockets.push(socket)
  const notices: string[] = []
  let state: Snapshot | undefined
  socket.on('message', (message) => {
    const data = unpack(message as Buffer)
    if (data.t === 'state') state = data
    if (data.t === 'notice') notices.push(data.text)
  })
  const timeout = AbortSignal.timeout(6000)
  await once(socket, 'open', { signal: timeout })
  const received = once(socket, 'message', { signal: timeout })
  const send = (payload: object) => socket.send(encode(payload))
  send({ t: 'join', v: VERSION, rules: { ...rules, night: name === 'Offset' && !token }, name, token })
  const hello = unpack((await received)[0])
  assert.equal(hello.t, 'hello')
  return { socket, hello, snapshot: () => state, notices, send }
}

async function waitFor(client: Client, label: string, test: (state: Snapshot) => boolean, timeout = 6000) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    const state = client.snapshot()
    if (state && test(state)) return state
    if (client.socket.readyState !== WebSocket.OPEN) break
    await delay(28)
  }
  const s = client.snapshot()
  assert.fail(`${label}. Klient ${client.hello.id}, runda ${s?.round}, faza ${s?.phase}, wynik ${s?.score}.`)
}

async function disconnect(client: Client) {
  const closed = once(client.socket, 'close', { signal: AbortSignal.timeout(4000) })
  client.socket.terminate()
  await closed
}

const countBots = (s: Snapshot) => s.people.filter((p) => p.bot).length
function assertBalanced(s: Snapshot) {
  assert.equal(s.people.length, 12)
  assert.equal(s.people.filter((p) => p.side === 0).length, 6)
  assert.equal(s.people.filter((p) => p.side === 1).length, 6)
}

try {
  const a = await join('Offset')
  const aId = a.hello.id
  assert.equal(a.hello.level, 'drukarnia')
  const waiting = await waitFor(a, 'Lobby przed rozpoczęciem', (s) => s.phase === 'waiting' && s.host === aId)
  assert.equal(countBots(waiting), 11)
  assertBalanced(waiting)
  const side = 1 - waiting.people[aId].side
  a.send({ t: 'team', side })
  const switched = await waitFor(a, 'Zmiana drużyny w lobby', (s) => s.people[aId].side === side)
  assert.ok(a.notices.includes('Zespół zmieniony'))
  assertBalanced(switched)
  a.send({ t: 'start' })
  await waitFor(a, 'Host uruchomił rozgrzewkę', (s) => s.phase === 'warmup')
  a.send({ t: 'start' })
  await waitFor(a, 'Host uruchomił mecz', (s) => s.phase === 'ready' && s.round === 1)
  const live = await waitFor(a, 'Runda z jednym graczem i 11 botami', (s) => s.phase === 'live', 13_000)
  assert.equal(countBots(live), 11)
  assert.equal(live.people[aId].side, side)
  a.send({ t: 'input', i: { ...idle(live.people[aId].yaw), seq: 1, z: 0.6 } })
  await waitFor(a, 'Serwer potwierdził ruch gospodarza', (s) => s.people[aId].ack === 1)
  a.send({ t: 'input', i: { ...idle(live.people[aId].yaw), seq: 2 } })
  console.log('Lobby 6 na 6: wybór drużyny, rozgrzewka i start przez gospodarza.')

  const b = await join('Matryca')
  assert.equal(a.hello.rules.night, true)
  assert.equal(b.hello.rules.night, true)
  const bId = b.hello.id
  assert.notEqual(bId, aId)
  const reserved = await waitFor(
    b,
    'Miejsce oczekujące w rozpoczętej rundzie',
    (s) => s.phase === 'live' && s.host === aId,
  )
  const botName = reserved.people[bId].name
  assert.equal(reserved.round, 1)
  assert.equal(countBots(reserved), 11)
  assert.equal(reserved.people[bId].bot, true)
  b.send({ t: 'input', i: { ...idle(), seq: 891, bits: keys.jump } })
  b.send({ t: 'team', side: 1 - reserved.people[bId].side })
  const denied = await waitFor(
    b,
    'Oczekujące miejsce nie przyjmuje sterowania',
    (s) => s.tick > reserved.tick + 5,
  )
  assert.notEqual(denied.people[bId].ack, 891)
  assert.ok(b.notices.includes('Brak miejsca w tym zespole.'))
  await disconnect(b)
  const offline = await waitFor(
    a,
    'Rezerwacja oczekującego miejsca po utracie połączenia',
    (s) => s.offline?.includes(bId) === true,
  )
  assert.equal(offline.people[bId].bot, true)
  const returned = await join('Matryca', b.hello.token)
  assert.equal(returned.hello.id, bId)
  assert.equal(returned.hello.token, b.hello.token)
  const stillPending = await waitFor(
    returned,
    'Powrót do rezerwacji przed końcem rundy',
    (s) => s.phase === 'live' && !s.offline?.includes(bId),
  )
  assert.equal(stillPending.round, 1)
  assert.equal(stillPending.people[bId].name, botName)
  assert.equal(stillPending.people[bId].bot, true)
  console.log('Wejście podczas rundy: miejsce zarezerwowane, powrót z tokenem, bot nadal gra do końca rundy.')

  const result = await waitFor(
    a,
    'Rozstrzygnięcie pierwszej rundy',
    (s) => s.round === 1 && s.phase === 'break',
    78_000,
  )
  const [rosterA, rosterB] = await Promise.all(
    [a, returned].map((c) =>
      waitFor(
        c,
        'Przejęcie bota od kolejnej rundy',
        (s) => s.round === 2 && s.phase === 'ready' && !s.people[bId].bot,
        9000,
      ),
    ),
  )
  for (const roster of [rosterA, rosterB]) {
    assertBalanced(roster)
    assert.equal(countBots(roster), 10)
    assert.equal(roster.people[bId].name, 'Matryca')
    assert.equal(roster.people[bId].hp, 100)
    assert.equal(roster.host, aId)
    assert.deepEqual(roster.score, result.score)
  }
  returned.send({ t: 'again' })
  returned.send({ t: 'input', i: { ...idle(rosterB.people[bId].yaw), seq: 1 } })
  const stillPlaying = await waitFor(
    a,
    'Gość steruje graczem, ale nie może resetować meczu',
    (s) => s.people[bId].ack === 1,
  )
  assert.equal(stillPlaying.round, 2)
  assert.equal(stillPlaying.epoch, rosterB.epoch)
  assert.deepEqual(stillPlaying.score, result.score)
  console.log(
    `Przejęcie bota w rundzie 2, sterowanie obu graczy dostępne, zgodny wynik ${result.score.join(':')}.`,
  )

  await disconnect(a)
  const migrated = await waitFor(
    returned,
    'Migracja hosta na drugiego gracza',
    (s) => s.host === bId && s.offline?.includes(aId) === true,
  )
  assert.equal(migrated.people[aId].hp, 0)
  returned.send({ t: 'again' })
  const reset = await waitFor(
    returned,
    'Restart przez nowego gospodarza',
    (s) => s.round === 1 && s.phase === 'ready' && s.epoch !== migrated.epoch,
  )
  assert.deepEqual(reset.score, [0, 0])
  assert.equal(reset.host, bId)
  assert.ok(reset.people.every((p) => p.kills === 0 && p.deaths === 0))
  const reconnected = await join('Offset', a.hello.token)
  assert.equal(reconnected.hello.id, aId)
  assert.equal(reconnected.hello.rules.night, true)
  const resumed = await waitFor(
    reconnected,
    'Powrót byłego gospodarza na zarezerwowane miejsce',
    (s) => s.host === bId && !s.offline?.includes(aId),
  )
  assert.equal(resumed.people[aId].name, 'Offset')
  assert.equal(resumed.people[aId].hp, 100)
  assert.equal(resumed.round, 1)
  assertBalanced(resumed)
  assert.equal(countBots(resumed), 10)
  console.log(
    'Migracja hosta, restart meczu przez nowego gospodarza i powrót poprzedniego gospodarza z tokenem.',
  )
} finally {
  for (const socket of sockets) socket.terminate()
  child.kill()
}
