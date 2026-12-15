// Reuse a known installed runtime for local development. The client and
// server are immutable copies, independent of subsequent builds in dist/.
import { strict as assert } from 'node:assert'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, renameSync } from 'node:fs'
import { resolve, join } from 'node:path'

const docker = (...args: string[]) =>
  execFileSync('docker', args, { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }).trim()
const compose = (...args: string[]) => docker('compose', '-f', 'compose.local.yaml', ...args)
const container = compose('ps', '-q', 'game')
assert.match(container, /^[a-f0-9]{12,64}$/, 'Uruchom wcześniej lokalny kontener gry')
// A failed image export can leave the old container usable but untagged.
const runtime = process.env.BS_NODE_IMAGE ?? 'node:26-bookworm-slim'
assert.match(runtime, /^node:26(?:\.\d+\.\d+)?-bookworm-slim$/)
const arch = docker('image', 'inspect', runtime, '--format', '{{.Architecture}}')
assert.equal(arch, docker('exec', container, 'node', '-p', "process.arch==='x64'?'amd64':process.arch"))
const read = (path: string) => readFileSync(path, 'utf8')
function libraries(source: string) {
  const lock = JSON.parse(source)
  assert.equal(lock.name, 'browser-strike')
  delete lock.version
  delete lock.packages[''].version
  return lock
}
const original = libraries(docker('exec', container, 'cat', '/app/package-lock.json'))
const current = libraries(read('package-lock.json'))
assert.deepEqual(current, original, 'Pakiety uległy zmianie. Zbuduj nowy obraz gry.')
const { version, dependencies } = JSON.parse(read('package.json'))
assert.deepEqual(dependencies, current.packages[''].dependencies)
assert.match(version, /^\d+\.\d+\.\d+$/)
assert.ok(read('dist/index.html').includes('v' + version + '<'), 'Wykonaj npm run build')
const root = resolve('.local-game')
mkdirSync(root, { recursive: true })
const copy = mkdtempSync(join(root, version + '-'))
const paths = ['package.json', 'package-lock.json', 'dist', 'src/server', 'src/shared']
for (const path of paths) cpSync(path, join(copy, path), { recursive: true })
docker('cp', container + ':/app/node_modules', join(copy, 'node_modules'))
paths.push('node_modules')
const overlay = {
  services: {
    game: {
      image: runtime,
      user: 'node',
      working_dir: '/app',
      command: ['node', 'src/server/index.ts'],
      pull_policy: 'never',
      volumes: paths.map((path) => ({
        type: 'bind',
        source: join(copy, path),
        target: '/app/' + path,
        read_only: true,
        bind: { create_host_path: false },
      })),
    },
  },
}
const file = join(root, 'snapshot.json')
writeFileSync(join(copy, 'compose.json'), JSON.stringify(overlay, null, 2))
compose('-f', join(copy, 'compose.json'), 'config', '--quiet')
cpSync(join(copy, 'compose.json'), file + '.next')
renameSync(file + '.next', file)
console.log('Lokalna kopia gry ' + version + ' w ' + copy)
