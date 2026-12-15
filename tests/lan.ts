import { randomBytes, argon2Sync } from 'node:crypto'
import { request } from 'node:https'
import { readFileSync, writeFileSync } from 'node:fs'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { encode, decode } from '@msgpack/msgpack'
import assert from 'node:assert/strict'
import { VERSION, standard } from '../src/shared/rules.ts'

// Runs only inside the isolated Docker test network. Test credentials live in tmpfs.
const origin = 'https://arena.test'
assert.equal(process.env.PUBLIC_ORIGIN, origin)
if (process.argv[2] === 'start') {
  const pass = randomBytes(22).toString('hex')
  const nonce = randomBytes(16)
  const digest = argon2Sync('argon2id', {
    message: pass,
    nonce,
    parallelism: 1,
    passes: 2,
    memory: 19456,
    tagLength: 32,
  })
  writeFileSync('/tmp/arena', nonce.toString('hex') + ':' + digest.toString('hex'), { mode: 0o600 })
  writeFileSync('/tmp/fixture', pass, { mode: 0o600 })
  await import('../src/server/index.ts')
} else {
  const ca = readFileSync(0)
  const call = (path: string, body?: string, cookie = '') =>
    new Promise<{ status: number; cookie: string; content: string }>((resolve, reject) => {
      const req = request(
        origin + path,
        { ca, method: body ? 'POST' : 'GET', headers: { origin, cookie }, timeout: 6000 },
        (res) => {
          let content = ''
          res.on('data', (v) => (content += v))
          res.on('end', () =>
            resolve({ status: res.statusCode!, cookie: res.headers['set-cookie']?.[0] ?? '', content }),
          )
        },
      )
      req.on('error', reject)
      req.on('timeout', () => req.destroy(Error('timeout')))
      req.end(body)
    })
  const status = JSON.parse((await call('/api/status')).content)
  assert.ok(status.private && !status.auth)
  assert.equal((await call('/api/login', 'wrong')).status, 401)
  const auth = await call('/api/login', readFileSync('/tmp/fixture', 'utf8'))
  assert.equal(auth.status, 204)
  assert.ok(
    auth.cookie.startsWith('__Host-arena=') && auth.cookie.includes('HttpOnly; Secure; SameSite=Strict'),
  )
  const cookie = auth.cookie.split(';')[0]
  assert.ok(JSON.parse((await call('/api/status', undefined, cookie)).content).auth)
  const socket = new WebSocket('wss://arena.test/game', {
    origin,
    headers: { cookie },
    ca,
    handshakeTimeout: 6000,
  })
  await once(socket, 'open')
  socket.send(encode({ t: 'join', name: 'Test', v: VERSION, rules: standard }))
  assert.equal((decode((await once(socket, 'message'))[0]) as { t: string }).t, 'hello')
  socket.close()
  console.log('HTTPS, logowanie, sesja oraz gra po WSS przez Caddy OK.')
}
