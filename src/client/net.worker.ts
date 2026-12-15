import { sampleEscort } from './sampleEscort.ts'
import { unpack } from '../shared/codec.ts'
import { encode } from '@msgpack/msgpack'
import { initPhysics, Motion } from '../shared/motion.ts'
import {
  idle,
  keys,
  STEP,
  VERSION,
  type Control,
  type Hello,
  type Player,
  type Snapshot,
} from '../shared/rules.ts'
import { angle, clamp, levels, mix } from '../shared/level.ts'

const scope = self as unknown as { postMessage: (v: unknown) => void; close: () => void }
const post = (v: unknown) => scope.postMessage(v)
const wasm = initPhysics()
let ws: WebSocket | undefined,
  physics: Motion,
  hello: Hello | undefined,
  s: Snapshot | undefined,
  me: Player | undefined
let cmd = idle(),
  seq = 0,
  pending: Control[] = [],
  frames: Snapshot[] = [],
  ackTime = 0,
  ping = 0,
  correction = 0
let retry = 0,
  leaving = false,
  last = performance.now(),
  join: any,
  edge = 0
let diff = { x: 0, y: 0, z: 0 }
const send = (d: unknown) => {
  if (ws?.readyState === WebSocket.OPEN) ws.send(encode(d))
}
function reconcile(packet: Snapshot) {
  if (packet.broken) physics.syncBroken(packet.broken)
  const id = hello!.id,
    p = packet.people[id],
    newRound = !s || s.epoch !== packet.epoch || s.round !== packet.round || s.tick > packet.tick
  if (newRound) {
    cmd = idle(p.yaw)
    edge = 0
    pending = []
    frames = []
    diff = { x: 0, y: 0, z: 0 }
    me = undefined
  }
  s = packet
  ackTime = performance.now()
  pending = pending.filter((i) => i.seq > p.ack)
  frames.push(packet)
  if (frames.length > 6) frames.shift()
  const prev = me
  me = { ...p }
  if ((s.phase === 'live' || s.phase === 'warmup') && p.hp && !p.bot && !s.paused) {
    for (const i of pending) physics.step(me, i, hello!.rules.brake)
    if (prev) {
      const x = prev.x - me.x,
        y = prev.y - me.y,
        z = prev.z - me.z
      correction = Math.hypot(x, y, z)
      if (correction < 0.18) {
        diff.x += x
        diff.y += y
        diff.z += z
      } else diff = { x: 0, y: 0, z: 0 }
    }
  }
  if (newRound || s.phase !== 'live' || s.paused) present(ackTime)
}
function present(time: number, presentAt = 0) {
  if (!hello || !s || !me) return
  const v = s.tick + Math.min(2, (time - ackTime) / STEP) - 3
  // The main thread samples the last interval. Keep the existing remote
  // delay and input reference by providing the other endpoint here.
  const end = presentAt && s.phase === 'live' ? v + 1 : v
  const after = frames.find((f) => f.tick >= end) ?? s,
    before = frames[frames.indexOf(after) - 1] ?? after
  const t = clamp((end - before.tick) / Math.max(1, after.tick - before.tick), 0, 1)
  const people = s.people.map((p) => {
    if (p.id === hello!.id && !p.bot) {
      const q = { ...me!, x: me!.x + diff.x, y: me!.y + diff.y, z: me!.z + diff.z }
      diff.x *= 0.76
      diff.y *= 0.76
      diff.z *= 0.76
      return q
    }
    const a = before.people[p.id],
      b = after.people[p.id]
    return {
      ...p,
      x: mix(a.x, b.x, t),
      y: mix(a.y, b.y, t),
      z: mix(a.z, b.z, t),
      yaw: a.yaw + angle(b.yaw - a.yaw) * t,
      crouch: mix(a.crouch, b.crouch, t),
      pace: b.pace < a.pace ? b.pace : mix(a.pace, b.pace, t),
      // A peer's legs and torso follow the same pair of samples as the eyes.
      slide: a.slide > 0 && b.slide > 0 ? mix(a.slide, b.slide, t) : t < 0.5 ? a.slide : b.slide,
    }
  })
  const hostages = s.hostages.map((h, k) => sampleEscort(before.hostages[k], after.hostages[k], h, t))
  cmd.view = v
  post({
    t: 'frame',
    presentAt,
    s: { ...s, people, hostages },
    ping,
    correction,
    age: time - ackTime,
    queue: pending.length,
  })
}
function step(time: number) {
  if (!s || !me || !hello || s.paused || s.phase === 'waiting' || s.phase === 'over') return
  if (
    (s.phase === 'live' || s.phase === 'warmup' || s.phase === 'ready') &&
    !me.bot &&
    me.hp &&
    ws?.readyState === WebSocket.OPEN
  ) {
    const i = { ...cmd, seq: ++seq, bits: cmd.bits | edge }
    edge = 0
    cmd.slot = -1
    send({ t: 'input', i })
    if (s.phase === 'live' || s.phase === 'warmup') {
      pending.push(i)
      if (pending.length > 15) pending.shift()
      physics.step(me, i, hello.rules.brake)
    }
  }
  present(time, performance.timeOrigin + last)
}
setInterval(() => {
  const now = performance.now()
  if (now - last > STEP * 4) last = now - STEP
  while (now - last >= STEP) {
    last += STEP
    step(now)
  }
}, 4)
setInterval(() => send({ t: 'ping', sent: performance.now(), rtt: ping }), 1000)
function connect() {
  const sock = (ws = new WebSocket(
    (location.protocol === 'https:' ? 'wss:' : 'ws:') + '//' + location.host + '/game',
  ))
  sock.binaryType = 'arraybuffer'
  sock.onopen = () => send({ ...join, v: VERSION, token: hello?.token })
  sock.onmessage = (e) => {
    const d = unpack(new Uint8Array(e.data))
    if (d.t === 'hello') {
      if (
        d.v !== VERSION ||
        (d.map ? d.map.id !== d.level : !Object.hasOwn(levels, d.level)) ||
        !!d.model !== !!d.hash
      ) {
        leaving = true
        post({ t: 'error', text: 'Wersje klienta i serwera różnią się.' })
        sock.close()
        return
      }
      if (d.map) levels[d.level] = d.map
      if (!physics) physics = new Motion(levels[d.level])
      hello = d
      retry = 0
      s = undefined
      post(d)
    } else if (d.t === 'state') reconcile(d)
    else if (d.t === 'pong') ping = Math.round(performance.now() - d.sent)
    else {
      if (d.t === 'error') leaving = true
      post(d)
    }
  }
  sock.onclose = () => {
    if (leaving) return
    if (++retry > 8) {
      post({ t: 'error', text: 'Nie można połączyć z serwerem.' })
      return
    }
    post({ t: 'offline' })
    setTimeout(connect, Math.min(4500, retry * 600))
  }
}
self.onmessage = async (e: MessageEvent) => {
  const d = e.data
  if (d.t === 'join') {
    join = d
    try {
      await wasm
      connect()
    } catch {
      post({ t: 'error', text: 'Nie udało się uruchomić symulacji WebAssembly.' })
    }
  } else if (d.t === 'control') {
    edge |=
      d.i.bits &
      ~cmd.bits &
      (keys.fire |
        keys.use |
        keys.jump |
        keys.reload |
        keys.zoom |
        keys.drop |
        keys.slide |
        keys.cancel |
        keys.signal)
    cmd = { ...d.i, slot: d.i.slot >= 0 ? d.i.slot : cmd.slot, view: cmd.view }
    if (d.clear) {
      edge = 0
      cmd.slot = -1
    }
  } else if (d.t === 'leave') {
    leaving = true
    send(d)
    ws?.close()
    physics?.free()
    scope.close()
  } else send(d)
}
