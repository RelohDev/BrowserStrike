import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { roomModel, sampleRoom } from './room.ts'
import { levels } from '../src/shared/level.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { openPackage, pack, validate } from '../src/server/maps.ts'
await initNavigation()
const [action, path, target, glb] = process.argv.slice(2)
if (action === 'pack') {
  const out = await pack(JSON.parse(readFileSync(path, 'utf8')), glb ? readFileSync(glb) : undefined)
  writeFileSync(target, out, { flag: 'wx' })
  console.log('Paczka zapisana •', target, out.length, 'B')
} else if (action === 'check') {
  const { level, model } = await openPackage(readFileSync(path))
  console.log(level.name, level.id, model ? 'GLB' : 'geometria proceduralna')
} else {
  const room = sampleRoom()
  for (const level of [...Object.values(levels), room])
    console.log(level.name, validate(level).byteLength, 'B • navmesh OK')
  const model = roomModel(room)
  const demo = await pack(room, model)
  await openPackage(demo)
  if (action === 'sample') {
    mkdirSync('test-results', { recursive: true })
    writeFileSync('test-results/room.json', JSON.stringify(room, null, 2))
    writeFileSync('test-results/room.glb', model)
    writeFileSync('test-results/room.bsmap', demo)
  }
}
