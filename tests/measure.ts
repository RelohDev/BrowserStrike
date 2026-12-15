import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { cpSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { cpus, totalmem, platform, arch } from 'node:os'
import { strict as assert } from 'node:assert'
import { temporaryServer } from './isolated.ts'
import { summarize, type Result } from '../src/client/benchmark.ts'

// Isolate every measurement from the developer's game. Runs deliberately
// execute in sequence so they don't compete for the GPU or socket.
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const now = new Date().toISOString().replaceAll(':', '-')
const root = 'test-results/measures/' + version + '-' + now
mkdirSync(root, { recursive: true })
const read = (path: string) => JSON.parse(readFileSync('test-results/' + path + '.json', 'utf8'))
const save = (from: string, to = from) => cpSync('test-results/' + from, root + '/' + to)
const context = { version, now, system: platform(), arch: arch(), cpu: cpus()[0]?.model, memory: totalmem() }
async function measure(script: string, quality: number, night: boolean) {
  const arena = await temporaryServer()
  try {
    const args = script === 'graphics' ? ['--gpu'] : []
    const child = spawn(process.execPath, ['tests/' + script + '.ts', ...args], {
      stdio: 'inherit',
      env: {
        ...process.env,
        ARENA_URL: arena.origin,
        ARENA_RUNS: '1',
        ARENA_TRACE_GL: '',
        ARENA_SECONDS: '90',
        ARENA_QUALITY: String(quality),
        ARENA_NIGHT: night ? '1' : '0',
      },
    })
    const [code] = await once(child, 'exit')
    assert.equal(code, 0, script + ' • nieudana próba')
  } finally {
    arena.child.kill()
  }
}
await measure('office', 3, true)
assert.equal(read('office').rules.night, true)
for (const name of ['office.json', 'office-summary.json', 'office-match.jpg', 'office-timing.json'])
  save(name)
const graphics = []
for (const [id, level, night] of [
  ['ultra-final', 3, true],
  ['high-final', 2, true],
  ['ultra-day', 3, false],
] as const) {
  await measure('graphics', level, night)
  const r: Result = read('graphics-gpu')
  assert.equal(Boolean(r.night), night)
  assert.equal(r.quality, level)
  assert.ok(r.frames.reduce((t, v) => t + v, 0) >= 89000)
  save('graphics-gpu.json', id + '.json')
  save('render-test.jpg', id + '.jpg')
  graphics.push({
    id,
    quality: level,
    night,
    resolution: r.resolution,
    calls: r.calls,
    triangles: r.triangles,
    count: r.frames.length,
    cpu: summarize(r.cpu).p95,
    gpu: r.gpu.length ? summarize(r.gpu).p95 : null,
    ...r.summary,
  })
}
const match = read('office-summary')
const report = { ...context, match, graphics }
writeFileSync(root + '/report.json', JSON.stringify(report, null, 2))
console.table(
  graphics.map(({ id, count, avgFPS, low, p95, p99, drops }) => ({
    id,
    count,
    avgFPS,
    low,
    p95,
    p99,
    drops,
  })),
)
console.log('Wyniki zapisano w ' + root)
