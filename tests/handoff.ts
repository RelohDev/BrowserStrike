import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
import { encode } from '@msgpack/msgpack'
import { unpack } from '../src/shared/codec.ts'
import { distance, point, type Vec } from '../src/shared/level.ts'
import { idle, keys, standard, VERSION, type Snapshot } from '../src/shared/rules.ts'
import { temporaryServer } from './isolated.ts'

// One regular Chromium host and three protocol clients, in their own local
// room. The other player reports the state after the real server accepts an
// action. No test hooks in the game and no change to the starting positions.
const { origin, endpoint, child } = await temporaryServer()
const sockets = new Map<number, WebSocket>()
let s!: Snapshot
const issues: string[] = []
let signals = 0
async function join(index: number) {
  const ws = new WebSocket(endpoint, { origin })
  const signal = AbortSignal.timeout(6000)
  const hello = new Promise<void>((resolve, reject) => {
    signal.onabort = () => reject(Error('Brak powitania'))
    ws.on('message', (bytes) => {
      const packet = unpack(bytes as Buffer)
      if (packet.t === 'hello') {
        sockets.set(packet.id, ws)
        resolve()
      } else if (packet.t === 'state' && index === 0) s = packet
      else if (packet.t === 'event' && index === 0 && packet.kind === 'action' && packet.reason === 'wait')
        signals++
      else if (packet.t === 'error') reject(Error(packet.text))
    })
  })
  await once(ws, 'open', { signal })
  ws.send(
    encode({
      t: 'join',
      v: VERSION,
      rules: { ...standard, mode: 'rescue', size: 2, online: true },
      name: 'Próba ' + index,
    }),
  )
  await hello
}
async function until(check: () => boolean, label: string, limit = 5200) {
  const start = performance.now()
  while (!check()) {
    if (performance.now() - start > limit) throw Error('Upłynął czas · ' + label)
    await delay(16)
  }
}
await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.on('pageerror', (e) => issues.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') issues.push(m.text().slice(0, 200))
})
const shot = (name: string) => p.screenshot({ path: 'test-results/handoff-' + name + '.jpg', quality: 92 })
const goal = (pattern: RegExp) => p.locator('#goal').filter({ hasText: pattern }).waitFor({ timeout: 4000 })
async function walk(key: string, condition: () => boolean) {
  await p.keyboard.down(key)
  await until(condition, 'Dojście do pracownika')
  await p.keyboard.up(key)
  await delay(260)
}
try {
  await p.goto(origin)
  await p.waitForSelector('#status.online')
  await p.click('#mapCard')
  await p.selectOption('#mode', '2')
  await p.selectOption('#size', '0')
  await p.locator('#panel img').evaluate((picture: HTMLImageElement) => picture.decode())
  await shot('menu')
  await p.click('#done')
  await p.click('#local')
  await p.fill('#nick', 'Przewodnik')
  await p.click('#join')
  await p.waitForSelector('.roster')
  await p.click('#pick1')
  await p.waitForSelector('#pick1:disabled')
  for (let i = 0; i < 3; i++) await join(i)
  await until(() => s?.people.filter((v) => !v.bot).length === 4, 'Dołączenie')
  await p.click('#begin')
  await goal(/Rozgrzewka/)
  await p.keyboard.press('Enter')
  await until(() => s.phase === 'live', 'Początek rundy', 17000)
  const me = () => s.people[0],
    worker = () => s.hostages[0]
  assert.equal(me().side, 1)
  const target = worker().pos
  const heading = Math.atan2(target.x - me().x, target.z - me().z)
  const turn = Math.atan2(Math.sin(heading - me().yaw), Math.cos(heading - me().yaw))
  await p.mouse.down({ button: 'right' })
  await p.evaluate(
    (dx) => document.dispatchEvent(new PointerEvent('pointermove', { movementX: dx })),
    Math.round(turn / 0.002),
  )
  await p.mouse.up({ button: 'right' })
  await until(() => Math.cos(me().yaw - heading) > 0.999, 'Spojrzenie na pracownika')
  const ally = s.people.find((v) => v.side === 1 && v.id !== 0)!.id
  const ws = sockets.get(ally)!
  let seq = 0
  async function guide(dest?: Vec, use = false) {
    const who = s.people[ally],
      i = idle()
    i.seq = ++seq
    i.view = s.tick
    if (dest) {
      i.z = Math.min(1, distance(who, dest))
      i.yaw = Math.atan2(dest.x - who.x, dest.z - who.z)
    }
    if (use) i.bits |= keys.use
    ws.send(encode({ t: 'input', i }))
    await delay(46)
  }
  async function reach(dest: Vec) {
    const due = performance.now() + 5000
    while (distance(s.people[ally], dest) > 0.42 && performance.now() < due) await guide(dest)
    await guide()
    assert.ok(distance(s.people[ally], dest) < 0.65, 'Dojście drugiego gracza')
  }
  await walk('w', () => distance(me(), worker().pos) < 1.9)
  await p.keyboard.down('e')
  await until(() => worker().leader === 0, 'Przejęcie pod opiekę')
  await p.keyboard.up('e')
  await goal(/F.+Zaczekaj/)
  await p.keyboard.down('f')
  await until(() => !!worker().waiting, 'Polecenie czekania')
  await goal(/F.+Za mną/)
  await shot('wait')
  await p.keyboard.up('f')
  await walk('s', () => me().z > 7.5)
  assert.ok(worker().waiting)
  assert.equal(signals, 1)
  await p.keyboard.press('f')
  await until(() => !worker().waiting && (worker().gait?.pace ?? 0) > 0, 'Powrót do przewodnika')
  await walk('s', () => me().z > 10.9)
  await until(() => distance(me(), worker().pos) < 1.43, 'Dogonienie prowadzącego')
  await p.keyboard.press('f')
  await until(() => !!worker().waiting, 'Zatrzymanie do przekazania')
  await goal(/Za mną/)
  await shot('second')
  await reach(point(-12, 17))
  await reach(worker().pos)
  for (let i = 0; i < 24 && worker().leader !== ally; i++) await guide(undefined, true)
  await guide()
  assert.equal(worker().leader, ally)
  assert.ok(!worker().waiting)
  await goal(/Eskortuj do wyjścia/)
  await reach(point(-12, 17))
  await reach(point(0, 17))
  await until(() => worker().saved, 'Zaliczenie jednej osoby')
  await goal(/1\/2/)
  assert.equal(signals, 2)
  assert.deepEqual(issues, [])
  console.log('E → F → F → F → drugie E • przekazano i ewakuowano', await p.innerText('#goal'))
  await shot('done')
} catch (error) {
  if (s)
    console.error(
      s.phase,
      s.people.map(({ x, z, yaw, side }) => ({ x, z, yaw, side })),
      s.hostages,
    )
  console.error(
    issues,
    await p
      .locator('#goal')
      .textContent({ timeout: 600 })
      .catch(() => null),
  )
  await shot('error')
  throw error
} finally {
  for (const ws of sockets.values()) ws.terminate()
  await browser.close()
  child.kill()
}
