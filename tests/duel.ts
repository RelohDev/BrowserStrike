import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { encode } from '@msgpack/msgpack'
import { WebSocket } from 'ws'
import { unpack } from '../src/shared/codec.ts'
import {
  eye,
  idle,
  keys,
  speed,
  standard,
  VERSION,
  type Action,
  type Control,
  type Hello,
  type Snapshot,
} from '../src/shared/rules.ts'
import { temporaryServer } from './isolated.ts'

const { origin, endpoint, child } = await temporaryServer()
const sockets: WebSocket[] = []
const rules = { ...standard, online: true, expanded: true }

type Client = {
  socket: WebSocket
  hello: Hello
  snapshot: () => Snapshot | undefined
  ends: Action[]
  send: (control: Partial<Control>) => number
}

async function waitFor(client: Client, label: string, test: (state: Snapshot) => boolean, timeout = 9_000) {
  const deadline = performance.now() + timeout
  while (performance.now() < deadline) {
    const state = client.snapshot()
    if (state && test(state)) return state
    await delay(22)
  }
  const state = client.snapshot()
  assert.fail(
    `${label}. Klient ${client.hello.id}, runda ${state?.round}, faza ${state?.phase}, wynik ${state?.score}.`,
  )
}

async function join(name: string, token?: string): Promise<Client> {
  const socket = new WebSocket(endpoint, { origin })
  sockets.push(socket)
  let state: Snapshot | undefined
  let seq = 0
  const ends: Action[] = []
  socket.on('message', (message) => {
    const data = unpack(message as Buffer)
    if (data.t === 'state') state = data
    if (data.t === 'event' && data.kind === 'end') ends.push(data)
  })
  const timeout = AbortSignal.timeout(6000)
  await once(socket, 'open', { signal: timeout })
  const joined = once(socket, 'message', { signal: timeout })
  socket.send(encode({ t: 'join', v: VERSION, rules, name, token }))
  const hello = unpack((await joined)[0])
  assert.equal(hello.t, 'hello')
  return {
    socket,
    hello,
    snapshot: () => state,
    ends,
    send(control) {
      const p = state?.people[hello.id]
      socket.send(
        encode({ t: 'input', i: { ...idle(p?.yaw), seq: ++seq, view: state?.tick ?? 0, ...control } }),
      )
      return seq
    },
  }
}

async function hold(
  client: Client,
  label: string,
  control: Partial<Control>,
  until: (state: Snapshot) => boolean,
) {
  const run = setInterval(() => client.send(control), 32)
  client.send(control)
  try {
    return await waitFor(client, label, until, 5550)
  } finally {
    clearInterval(run)
    client.send({})
  }
}

async function flank(client: Client) {
  const p = (state: Snapshot) => state.people[client.hello.id]
  const side = p(client.snapshot()!).side
  await hold(client, 'Ruch do przejścia obok prasy', { x: side ? -1 : 1 }, (state) => p(state).x >= 3.13)
  await waitFor(client, 'Hamowanie przed przejściem', (state) => speed(p(state)) < 0.09)
  await hold(client, 'Ruch przez przejście', { z: 1 }, (state) =>
    side ? p(state).z <= 4.2 : p(state).z >= -4.2,
  )
  return waitFor(client, 'Hamowanie przed pojedynkiem', (state) => speed(p(state)) < 0.09)
}

try {
  const a = await join('Offset')
  await waitFor(a, 'Oczekiwanie na drugiego gracza', (state) => state.phase === 'waiting')
  const b = await join('Matryca')
  assert.equal(a.hello.level, 'hala-02')
  assert.equal(b.hello.level, a.hello.level)
  assert.notEqual(a.hello.id, b.hello.id)

  for (let round = 1; round <= 3; round++) {
    await Promise.all(
      [a, b].map((client) =>
        waitFor(client, `Start rundy ${round}`, (s) => s.phase === 'live' && s.round === round),
      ),
    )
    const started = a.snapshot()!
    const side = started.people[a.hello.id].side
    assert.equal(started.people.length, 2)
    assert.ok(started.people.every((p) => p.hp === 100 && !p.bot))
    await Promise.all([flank(a), flank(b)])

    const state = a.snapshot()!
    const from = eye(state.people[a.hello.id])
    const target = eye(state.people[b.hello.id])
    const dx = target.x - from.x
    const dz = target.z - from.z
    const yaw = Math.atan2(dx, dz)
    const pitch = Math.atan2(target.y - 0.2 - from.y, Math.hypot(dx, dz))
    const first = await hold(
      a,
      `Rozstrzygnięcie rundy ${round}`,
      { yaw, pitch, bits: keys.fire },
      (s) => s.round === round && s.phase === 'break',
    )
    const second = await waitFor(
      b,
      `Potwierdzenie rozstrzygnięcia rundy ${round}`,
      (s) => s.round === round && s.phase === 'break',
    )
    assert.deepEqual(first.score, side === 0 ? [round, 0] : [0, round])
    assert.deepEqual(second.score, first.score)
    assert.equal(first.people[b.hello.id].hp, 0)
    assert.equal(first.people[a.hello.id].kills, round)
    assert.equal(second.people[b.hello.id].deaths, round)
    assert.equal(first.verdict, 'Eliminacja')
    assert.equal(second.verdict, first.verdict)
    assert.equal(a.ends.length, round)
    assert.equal(b.ends.length, round)
    assert.equal(a.ends.at(-1)?.id, side)
    assert.equal(b.ends.at(-1)?.id, side)
    console.log(`Runda ${round}: ${first.verdict}, zgodny wynik obu klientów ${first.score.join(':')}.`)
  }

  const score = a.snapshot()!.score
  const closed = once(b.socket, 'close', { signal: AbortSignal.timeout(4000) })
  b.socket.terminate()
  await closed
  await waitFor(
    a,
    'Wstrzymanie pojedynku po rozłączeniu',
    (s) => s.phase === 'waiting' && !!s.offline?.includes(b.hello.id),
  )
  const returned = await join('Matryca', b.hello.token)
  assert.equal(returned.hello.id, b.hello.id)
  assert.equal(returned.hello.token, b.hello.token)
  const [present, returning] = await Promise.all(
    [a, returned].map((client) =>
      waitFor(
        client,
        'Odtworzenie miejsca w czwartej rundzie',
        (s) => s.round === 4 && s.phase === 'ready' && !s.offline?.includes(b.hello.id),
      ),
    ),
  )
  assert.deepEqual(present.score, score)
  assert.deepEqual(returning.score, score)
  assert.equal(returning.people[b.hello.id].name, 'Matryca')
  assert.equal(returning.people[b.hello.id].deaths, 3)
  const seq = returned.send({ yaw: Math.PI / 2 })
  const acknowledged = await waitFor(
    a,
    'Potwierdzenie sterowania po powrocie',
    (s) => s.people[b.hello.id].ack === seq,
  )
  assert.equal(acknowledged.people[b.hello.id].yaw, Math.PI / 2)
  console.log(`Powrót z tokenem przywrócił miejsce, wynik ${score.join(':')} i sterowanie w rundzie 4.`)
} finally {
  for (const socket of sockets) socket.terminate()
  child.kill()
}
