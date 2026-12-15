import { argon2Sync, randomBytes } from 'node:crypto'
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs'
// Read from stdin. Never expose the shared password via argv, env, or diagnostic output.
const pass = readFileSync(0, 'utf8').replace(/\r?\n$/, '')
if (pass.length < 10 || pass.length > 128) throw Error('Użyj od 10 do 128 znaków.')
const nonce = randomBytes(16)
const digest = argon2Sync('argon2id', {
  message: pass,
  nonce,
  parallelism: 1,
  passes: 2,
  memory: 19456,
  tagLength: 32,
})
mkdirSync('.secrets', { mode: 0o700, recursive: true })
writeFileSync('.secrets/arena', nonce.toString('hex') + ':' + digest.toString('hex'), { mode: 0o600 })
console.log('Zapisano skrót hasła w .secrets/arena.')
