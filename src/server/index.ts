import http, { type IncomingMessage } from 'node:http'
import { readFileSync, createReadStream, statSync, existsSync } from 'node:fs'
import { randomBytes, timingSafeEqual, argon2 } from 'node:crypto'
import { resolve, extname, sep } from 'node:path'
import { WebSocketServer, WebSocket } from 'ws'
import { encode, decode } from '@msgpack/msgpack'
import { initPhysics } from '../shared/motion.ts'
import {
  idle,
  standard,
  modes,
  starters,
  gear,
  VERSION,
  STEP,
  type Control,
  type Rules,
  type Output,
} from '../shared/rules.ts'
import { clamp, supports, info } from '../shared/level.ts'
import { packSnapshot } from '../shared/codec.ts'
import { Match } from './match.ts'
import { openPackage } from './maps.ts'
import { levels } from '../shared/level.ts'
import { initNavigation } from './navMesh.ts'
import { navigation } from './navigation.ts'

const port = Number(process.env.PORT ?? 4783)
const origin = process.env.PUBLIC_ORIGIN
const dev = process.argv.includes('--dev')
if (origin && (!origin.startsWith('https://') || dev))
  throw Error('LAN wymaga produkcyjnego wydania oraz PUBLIC_ORIGIN z HTTPS.')
const secret = origin ? readFileSync(process.env.SECRET_FILE ?? '/run/secrets/arena', 'utf8').trim() : ''
if (origin && !secret.match(/^[a-f0-9]{32}:[a-f0-9]{64}$/)) throw Error('Brak prawidłowego skrótu hasła LAN.')
const allowed = origin ? [origin] : ['http://127.0.0.1:' + port, 'http://localhost:' + port]
const cookieName = origin ? '__Host-arena' : 'arena'
const sessions = new Map<string, number>(),
  rate = new Map<string, { n: number; end: number }>()
const sid = (req: IncomingMessage) =>
  req.headers.cookie
    ?.split('; ')
    .find((x) => x.startsWith(cookieName + '='))
    ?.split('=')[1] ?? ''
const logged = (req: IncomingMessage) => !origin || (sessions.get(sid(req)) ?? 0) > Date.now()
const token = () => randomBytes(24).toString('hex')
const allowedHost = (req: IncomingMessage) =>
  allowed.includes((origin ? 'https://' : 'http://') + req.headers.host)
const validOrigin = (req: IncomingMessage) =>
  allowedHost(req) && req.headers.origin === (origin ? 'https://' : 'http://') + req.headers.host
const root = resolve('dist')
const mime: Record<string, string> = {
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.opus': 'audio/ogg; codecs=opus',
  '.ogg': 'audio/ogg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.env': 'application/octet-stream',
  '.wasm': 'application/wasm',
}
const vite = dev
  ? await (
      await import('vite')
    ).createServer({ server: { middlewareMode: true, hmr: false }, appType: 'spa' })
  : null
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Cache-Control', 'no-store')
  if (!allowedHost(req)) {
    res.writeHead(403).end()
    return
  }
  const path = (req.url ?? '/').split('?')[0]
  if (path.startsWith('/maps/') && custom?.model && path === modelURL && logged(req)) {
    res.setHeader('Content-Type', 'model/gltf-binary')
    res.end(custom.model)
    return
  }
  if (path === '/api/status') {
    res.setHeader('Content-Type', 'application/json')
    res.end(
      JSON.stringify({
        version: VERSION,
        private: !!origin,
        auth: logged(req),
        map: logged(req) ? custom?.level.name : undefined,
        mapInfo: logged(req) && custom ? info(custom.level) : undefined,
        lan: logged(req) ? (lan?.game.rules ?? null) : null,
      }),
    )
    return
  }
  if (path === '/api/login') {
    if (!validOrigin(req) || req.method !== 'POST' || !origin) {
      res.writeHead(403).end()
      return
    }
    const ip = req.headers['x-forwarded-for']?.toString().split(',').at(-1)?.trim() ?? 'local'
    const count = rate.get(ip)
    if (!count || count.end < Date.now()) rate.set(ip, { n: 1, end: Date.now() + 60000 })
    else if (++count.n > 10) {
      res.writeHead(429).end()
      return
    }
    let pass = ''
    try {
      req.setEncoding('utf8')
      for await (const part of req) {
        pass += part
        if (pass.length > 256) {
          res.writeHead(413).end()
          return
        }
      }
    } catch {
      return
    }
    const [salt, hash] = secret.split(':')
    argon2(
      'argon2id',
      {
        message: pass,
        nonce: Buffer.from(salt, 'hex'),
        parallelism: 1,
        passes: 2,
        memory: 19456,
        tagLength: 32,
      },
      (err, out) => {
        if (err || !timingSafeEqual(out, Buffer.from(hash, 'hex'))) {
          res.writeHead(401).end()
          return
        }
        const id = token()
        sessions.set(id, Date.now() + 8 * 3600000)
        res.setHeader('Set-Cookie', cookieName + '=' + id + '; Path=/; HttpOnly; Secure; SameSite=Strict')
        res.writeHead(204).end()
      },
    )
    return
  }
  if (vite) {
    vite.middlewares(req, res)
    return
  }
  if (!['GET', 'HEAD'].includes(req.method ?? '')) {
    res.writeHead(405).end()
    return
  }
  if (path.startsWith('/maps/') && !logged(req)) {
    res.writeHead(401).end()
    return
  }
  const file = resolve(root, '.' + (path === '/' ? '/index.html' : path))
  if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    res.writeHead(404).end()
    return
  }
  if (path.startsWith('/assets/')) res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
  res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream')
  createReadStream(file)
    .on('error', () => res.destroy())
    .pipe(res)
})

type Seat = {
  id: number
  ws: WebSocket | null
  token: string
  user: string
  name: string
  skin: number
  until: number
  pending: boolean
}
type Room = { game: Match; seats: Map<number, Seat>; last: number; round: number }
const rooms = new Set<Room>()
let lan: Room | undefined
function destroy(r: Room) {
  if (!rooms.delete(r)) return
  if (lan === r) lan = undefined
  r.game.free()
}
function send(ws: WebSocket | null, o: Output) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(encode(o))
}
function snapshot(r: Room) {
  const game = r.game,
    roster = [...r.seats.values()]
  game.s.offline = roster.filter((s) => !s.ws).map((s) => s.id)
  if (!r.seats.get(game.s.host ?? -1)?.ws) game.s.host = roster.find((s) => s.ws)?.id
  const bytes = packSnapshot(game.s)
  for (const seat of r.seats.values()) {
    const ws = seat.ws
    if (ws?.readyState === WebSocket.OPEN && ws.bufferedAmount < 64000) ws.send(bytes)
  }
}
function activate(r: Room) {
  for (const seat of r.seats.values()) {
    if (!seat.pending) continue
    seat.pending = false
    r.game.attach(seat.id, seat.name, seat.skin)
    const p = r.game.s.people[seat.id]
    p.kills = p.assists = p.deaths = 0
    p.hp = 0
    p.money = 2200
  }
}
function parseRules(v: any): Rules {
  const mode = modes.includes(v?.mode) ? v.mode : 'duel'
  const terminal = mode !== 'duel' && v?.custom !== true && (v?.terminal === true || v?.size === 12)
  const size =
    mode === 'duel' ? 1 : terminal ? (v?.size === 6 ? 6 : 12) : [2, 3, 6].includes(v?.size) ? v.size : 3
  const useMap = v?.custom === true && !!custom && supports(info(custom.level), mode, size)
  return {
    ...standard,
    mode,
    starter: mode === 'duel' && starters.includes(v?.starter) ? v.starter : 1,
    expanded: mode === 'duel' && v?.expanded === true,
    night: v?.night === true && !useMap,
    lobby: mode !== 'duel' && v?.online === true,
    custom: useMap,
    terminal,
    course: v?.course === true && mode === 'duel' && !useMap && !v?.online,
    online: v?.online === true,
    size,
    seed: Number.isSafeInteger(v?.seed) ? v.seed >>> 0 : 42,
    brake: v?.brake === 50 ? 50 : 40,
    skill: [0, 1, 2].includes(v?.skill) ? v.skill : 1,
    profile: mode === 'duel' && !v?.online && [1, 2].includes(v?.profile) ? v.profile : 0,
  }
}
function valid(i: Control) {
  return (
    i &&
    Number.isSafeInteger(i.seq) &&
    i.seq >= 0 &&
    i.seq < 1e10 &&
    Number.isInteger(i.bits) &&
    i.bits >= 0 &&
    i.bits < 2048 &&
    Number.isInteger(i.slot) &&
    i.slot >= -1 &&
    (i.slot === -1 || (i.slot < gear.length && gear[i.slot].category !== 'protection')) &&
    [i.x, i.z, i.yaw, i.pitch, i.view].every(Number.isFinite) &&
    Math.abs(i.x) <= 1 &&
    Math.abs(i.z) <= 1 &&
    Math.abs(i.yaw) < 1e6 &&
    Math.abs(i.pitch) < 1.56
  )
}
const wss = new WebSocketServer({ noServer: true, maxPayload: 2048, perMessageDeflate: false })
server.on('upgrade', (req, socket, head) => {
  if (!validOrigin(req) || req.url !== '/game' || !logged(req)) {
    socket.destroy()
    return
  }
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req))
})
wss.on('connection', (ws, req) => {
  let room: Room | undefined,
    seat: Seat | undefined,
    leave = false,
    received = 0,
    last = Date.now(),
    alive = true
  const user = sid(req)
  const heartbeat = setInterval(() => {
    if (!alive || !room || !logged(req)) {
      ws.terminate()
      return
    }
    alive = false
    ws.ping()
  }, 5000)
  ws.on('pong', () => (alive = true))
  ws.on('error', () => ws.terminate())
  const fail = (text: string) => {
    send(ws, { t: 'error', text })
    ws.close()
  }
  ws.on('message', (buf, binary) => {
    if (Date.now() > last + 1000) {
      last = Date.now()
      received = 0
    }
    if (++received > 220 || !binary) return ws.close()
    let msg: any
    try {
      msg = decode(buf as Buffer, { maxArrayLength: 20, maxMapLength: 32, maxStrLength: 200 })
    } catch {
      return ws.close()
    }
    if (!msg || typeof msg.t !== 'string') return ws.close()
    if (!room || !seat) {
      if (msg.t !== 'join' || msg.v !== VERSION) return fail('Odśwież grę, wersje są różne.')
      const rules = parseRules(msg.rules)
      if (msg.token) {
        for (const r of rooms) {
          const existing = [...r.seats.values()].find((s) => s.token === msg.token && s.user === user)
          if (!existing) continue
          room = r
          seat = existing
          existing.ws?.close()
          existing.ws = ws
          existing.until = Infinity
          r.game.s.paused = false
          const returning = r.game.s.people[existing.id]
          returning.ack = 0
          r.game.commands[existing.id] = idle(returning.yaw)
          if (r.game.s.phase === 'ready' && !existing.pending) returning.hp = 100
          if (
            r.game.duel &&
            r.game.rules.online &&
            [...r.seats.values()].every((s) => s.ws) &&
            r.seats.size === 2 &&
            r.game.s.phase === 'waiting'
          )
            r.game.startRound()
          break
        }
        if (!seat) return fail('Rezerwacja miejsca wygasła. Rozpocznij nowy mecz.')
      }
      if (!room || !seat) {
        if (rooms.size >= 16 && !(rules.online && lan)) return fail('Brak wolnych aren.')
        let r = rules.online ? lan : undefined
        if (!r) {
          if (msg.rules?.custom && (!rules.custom || (msg.version && msg.version !== custom?.level.id)))
            return fail('Mapa na serwerze zmieniła się. Wybierz poziom ponownie.')
          r = {
            game: new Match(rules, rules.custom ? custom?.level : undefined),
            seats: new Map(),
            last: performance.now(),
            round: 0,
          }
          if (rules.online) lan = r
          rooms.add(r)
        }
        const game = r.game
        const count = [0, 0]
        for (const s of r.seats.values()) count[game.s.people[s.id].side]++
        const id = game.s.people
          .filter((p) => !r.seats.has(p.id))
          .sort((a, b) => count[a.side] - count[b.side])[0]?.id
        if (id === undefined) return fail('Wszystkie miejsca są zajęte.')
        const nick =
          typeof msg.name === 'string'
            ? msg.name
                .replace(/[^\p{L}\p{N} _.-]/gu, '')
                .trim()
                .slice(0, 16)
            : ''
        let name = nick || 'Gracz',
          n = 1
        while ([...r.seats.values()].some((s) => s.name.toLocaleLowerCase() === name.toLocaleLowerCase()))
          name = (nick || 'Gracz') + ' ' + ++n
        const pending = (game.s.phase === 'live' || game.s.phase === 'break') && !game.duel
        seat = {
          id,
          ws,
          token: token(),
          user,
          name,
          skin: clamp(Number(msg.skin) | 0, 0, 4),
          until: Infinity,
          pending,
        }
        r.seats.set(id, seat)
        room = r
        if (!pending) {
          game.attach(id, name, seat.skin)
          if (game.s.phase === 'ready' && !game.duel) game.newSeat(id)
        }
        if (
          game.s.phase === 'waiting' &&
          (!game.rules.online || (game.duel && [...r.seats.values()].filter((s) => s.ws).length === 2))
        ) {
          const firstSide =
            !game.rules.online &&
            game.rules.mode === 'rescue' &&
            msg.soloCT === true &&
            game.requestTeam(id, 1)
          game.reset(firstSide)
        }
      }
      const g = room.game
      send(ws, {
        t: 'hello',
        id: seat.id,
        v: VERSION,
        level: g.level.id,
        token: seat.token,
        rules: g.rules,
        map: g.rules.custom ? custom?.level : undefined,
        model: g.rules.custom ? modelURL : undefined,
        hash: g.rules.custom ? custom?.hash : undefined,
      })
      snapshot(room)
      return
    }
    if (seat.ws !== ws) return
    const g = room.game,
      id = seat.id
    switch (msg.t) {
      case 'ping':
        if (Number.isFinite(msg.rtt)) g.s.people[id].ping = clamp(msg.rtt, 0, 9999)
        if (Number.isFinite(msg.sent)) send(ws, { t: 'pong', sent: msg.sent })
        break
      case 'input':
        if (!seat.pending && valid(msg.i)) g.input(id, msg.i)
        break
      case 'team':
        send(ws, {
          t: 'notice',
          text:
            !seat.pending && g.requestTeam(id, msg.side)
              ? g.s.phase === 'waiting'
                ? 'Zespół zmieniony'
                : 'Wybór zapisany • od kolejnej rundy'
              : 'Brak miejsca w tym zespole.',
        })
        snapshot(room)
        break
      case 'start':
        if (g.s.host === id && g.rules.lobby && (g.s.phase === 'waiting' || g.s.phase === 'warmup')) {
          activate(room)
          if (g.s.phase === 'waiting') g.warmup()
          else g.reset(true)
          snapshot(room)
        }
        break
      case 'buy':
        if (seat.pending || !g.buy(id, msg.w))
          send(ws, { t: 'notice', text: 'Zakup niedostępny. Sprawdź czas i strefę.' })
        break
      case 'pause':
        if (!g.rules.online) {
          g.s.paused = !!msg.value
          snapshot(room)
        }
        break
      case 'again':
        if ((!g.rules.online || g.s.host === id) && g.s.phase !== 'waiting') {
          activate(room)
          g.reset(true)
          snapshot(room)
        }
        break
      case 'leave':
        leave = true
        ws.close()
        break
    }
  })
  ws.on('close', () => {
    clearInterval(heartbeat)
    if (!seat || !room || seat.ws !== ws) return
    const g = room.game
    seat.ws = null
    seat.until = Date.now() + 60000
    if (leave) room.seats.delete(seat.id)
    if (!room.seats.size) {
      destroy(room)
      return
    }
    if (!g.rules.online) {
      g.s.paused = true
      return
    }
    const p = g.s.people[seat.id]
    if (!seat.pending) g.disconnect(p)
    if (leave) {
      p.bot = true
      p.name = 'BOT ' + (p.id + 1)
    }
    if (g.duel) g.s.phase = 'waiting'
    snapshot(room)
  })
})
function update() {
  const now = performance.now()
  for (const r of rooms) {
    const g = r.game
    const previousSize = r.seats.size
    for (const [id, s] of r.seats)
      if (s.until < Date.now()) {
        r.seats.delete(id)
        g.s.people[id].bot = true
        g.s.people[id].name = 'BOT ' + (id + 1)
      }
    if (!r.seats.size) {
      destroy(r)
      continue
    }
    for (const seat of r.seats.values())
      if (!seat.ws && !seat.pending && g.s.people[seat.id].hp) g.disconnect(g.s.people[seat.id])
    if (g.s.paused || g.s.phase === 'waiting' || g.s.phase === 'over') {
      if (r.seats.size !== previousSize) snapshot(r)
      r.last = now
      continue
    }
    if (now - r.last > STEP * 5) r.last = now - STEP * 5
    while (now - r.last >= STEP) {
      r.last += STEP
      if ((g.s.phase === 'break' || g.s.phase === 'warmup') && g.s.left === 1) activate(r)
      g.step()
      for (const e of g.events)
        for (const seat of r.seats.values()) {
          if (e.kind === 'hit' && seat.id !== e.id && seat.id !== e.victim) continue
          send(seat.ws, e)
        }
      g.events.length = 0
      if (g.s.tick % 2 === 0 || (g.s.phase as string) === 'over') snapshot(r)
      if ((g.s.phase as string) === 'over') break
    }
  }
}
await Promise.all([initPhysics(), initNavigation()])
for (const level of Object.values(levels)) navigation(level)
const pathToMap = process.env.ARENA_MAP ?? 'maps/local.bsmap'
const custom = existsSync(pathToMap) ? await openPackage(readFileSync(pathToMap)) : undefined
if (custom) navigation(custom.level, custom.nav)
const modelURL = custom?.model ? '/maps/' + custom.level.id + '.glb' : undefined
server.listen(port, origin || (!dev && process.env.LOCAL_CONTAINER === '1') ? '0.0.0.0' : '127.0.0.1', () =>
  console.log('Browser Strike  •  ' + allowed[0]),
)
setInterval(update, 4)
setInterval(() => {
  for (const [k, v] of sessions) if (v < Date.now()) sessions.delete(k)
  for (const [k, v] of rate) if (v.end < Date.now()) rate.delete(k)
}, 60000)
process.on('SIGUSR2', () => {
  if (lan && lan.game.s.phase !== 'waiting') {
    lan.game.reset()
    snapshot(lan)
  }
})
