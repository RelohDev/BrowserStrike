import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
export async function temporaryServer(map = 'test-results/unused.bsmap') {
  // Use an isolated, temporary loopback room. Never join a developer's ongoing match.
  const probe = createServer()
  probe.listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const addr = probe.address()
  assert.ok(addr && typeof addr === 'object')
  const { port } = addr
  await new Promise<void>((resolve) => probe.close(() => resolve()))
  const origin = 'http://127.0.0.1:' + port,
    endpoint = 'ws://127.0.0.1:' + port + '/game'
  const child = spawn(process.execPath, ['src/server/index.ts'], {
    env: { ...process.env, PUBLIC_ORIGIN: '', PORT: String(port), ARENA_MAP: map },
    stdio: ['ignore', 'pipe', 'inherit'],
  })

  try {
    await once(child.stdout, 'data', { signal: AbortSignal.timeout(12000) })
    return { origin, endpoint, child }
  } catch (err) {
    child.kill()
    throw err
  }
}
