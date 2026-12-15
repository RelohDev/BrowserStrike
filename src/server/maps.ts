import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { levels, distance, floorHeight, type Level, type Vec } from '../shared/level.ts'
import { bake, navQuery } from './navMesh.ts'

const validateBytes = createRequire(import.meta.url)('gltf-validator').validateBytes
const hash = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')
const finite = (v: Vec) => [v.x, v.y, v.z].every(Number.isFinite)
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg)
}
export function validate(level: Level) {
  const port = level === levels.terminal
  check(
    port || (!level.ladders && level.blocks.every((b) => b.pane === undefined)),
    'Mechanizmy Terminalu wymagają wbudowanej mapy',
  )
  check(/^[\p{L}\p{N} _.-]{1,36}$/u.test(level.name), 'Nieprawidłowa nazwa')
  check(
    [level.w, level.d].every((n) => Number.isSafeInteger(n) && n >= 5 && n <= (port ? 320 : 96)),
    'Nieprawidłowa skala poziomu',
  )
  check(
    level.blocks.length <= 1500 && level.blocks.some((b) => b.kind === 'floor'),
    'Wymagana podłoga i do 1500 brył',
  )
  for (const b of level.blocks) {
    check(
      finite(b) &&
        Math.abs(b.x) < (port ? 160 : 100) &&
        Math.abs(b.z) < (port ? 160 : 100) &&
        Math.abs(b.y) < 30 &&
        [b.w, b.d, b.h].every((n) => Number.isFinite(n) && n > 0 && n <= (port ? 320 : 100)),
      'Nieprawidłowa bryła',
    )
    check(
      ['box', 'wall', 'gate', 'floor', 'press', 'stairs', 'platform', 'roll', 'glass'].includes(b.kind),
      'Nieznany materiał kolizji',
    )
  }
  check(
    level.starts.length === 2 && level.starts.every((s) => s.length >= 1 && s.length <= (port ? 12 : 6)),
    'Brak miejsc startowych',
  )
  const starts = level.starts.flat()
  check(level.starts[0].length === level.starts[1].length, 'Nierówna liczba startów')
  check(level.sites.length <= 2 && [0, 2].includes(level.captives.length), 'Nieprawidłowa liczba celów')
  if (level.sites.length === 2)
    check(distance(level.sites[0], level.sites[1]) >= 5.6, 'Nachodzące strefy A/B')
  if (level.captives.length)
    check(
      distance(...(level.captives as [Vec, Vec])) > 0.65 &&
        level.captives.every((v) => distance(v, level.rescue) > 4),
      'Niewłaściwe strefy ewakuacji',
    )
  check((level.rooms?.length ?? 0) < 64, 'Za dużo pomieszczeń')
  const objectives = [...level.sites, ...level.captives, ...(level.captives.length ? [level.rescue] : [])]
  for (const p of objectives) {
    check(
      finite(p) &&
        Math.abs(p.x) < level.w / 2 &&
        Math.abs(p.z) < level.d / 2 &&
        Math.abs(floorHeight(level, p) - p.y) < 0.06,
      'Cel poza podłożem',
    )
    check(
      !level.blocks.some(
        (b) =>
          Math.abs(p.x - b.x) < b.w / 2 + 0.32 &&
          Math.abs(p.z - b.z) < b.d / 2 + 0.32 &&
          b.y + b.h / 2 > p.y + 0.06 &&
          b.y - b.h / 2 < p.y + 1.81,
      ),
      'Cel w przeszkodzie',
    )
  }
  for (const room of level.rooms ?? [])
    check(
      [room.x, room.z, room.w, room.d, room.ceiling, room.floor ?? 0].every(Number.isFinite) &&
        room.w > 0 &&
        room.w <= 100 &&
        room.d > 0 &&
        room.d <= 100 &&
        room.ceiling > (room.floor ?? 0) &&
        room.ceiling <= 40,
      'Nieprawidłowe pomieszczenie',
    )
  for (const [index, p] of starts.entries()) {
    check(Math.abs(floorHeight(level, p) - p.y) < 0.06, 'Start wymaga stabilnego podłoża')
    check(finite(p) && Math.abs(p.x) < level.w / 2 && Math.abs(p.z) < level.d / 2, 'Start poza poziomem')
    check(!starts.slice(0, index).some((a) => distance(a, p) < 0.65), 'Nałożone punkty startowe')
    const column = level.blocks.filter(
      (b) => Math.abs(p.x - b.x) < b.w / 2 + 0.32 && Math.abs(p.z - b.z) < b.d / 2 + 0.32,
    )
    check(
      column.some((b) => Math.abs(b.y + b.h / 2 - p.y) < 0.06),
      'Brak podłoża pod startem',
    )
    check(
      !column.some((b) => b.y + b.h / 2 > p.y + 0.01 && b.y - b.h / 2 < p.y + 1.81),
      'Start w przeszkodzie',
    )
  }
  const nav = bake(level),
    q = navQuery(nav, port)
  try {
    for (const p of [
      ...starts.slice(1),
      ...level.sites,
      ...level.captives,
      ...(level.captives.length ? [level.rescue] : []),
    ]) {
      check(finite(p), 'Błędny znacznik')
      const route = q.route(starts[0], p)
      check(
        route.length && distance(p, route.at(-1)!) < 0.6 && Math.abs(p.y - route.at(-1)!.y) < 0.45,
        'Niedostępny cel ' + JSON.stringify(p),
      )
    }
  } finally {
    q.free()
  }
  return nav
}
async function inspect(data: Uint8Array) {
  check(data.byteLength <= 32 * 1024 * 1024, 'Maksymalny rozmiar GLB wynosi 32 MiB')
  const report = await validateBytes(data, { maxIssues: 20 })
  check(!report.issues.numErrors, 'Błędy GLB ' + JSON.stringify(report.issues.messages.slice(0, 3)))
  const n = new DataView(data.buffer, data.byteOffset).getUint32(12, true)
  const asset = JSON.parse(strFromU8(data.subarray(20, 20 + n)))
  check(asset.asset.version === '2.0' && asset.meshes?.length > 0, 'Wymagany glTF 2.0 z geometrią')
  check(![...asset.buffers, ...(asset.images ?? [])].some((a) => a.uri), 'Zasoby zewnętrzne w modelu')
  check(
    !(asset.extensionsUsed ?? []).some(
      (x: string) => !['KHR_materials_unlit', 'KHR_texture_transform'].includes(x),
    ),
    'Eksportuj GLB bez zależności od dodatkowych dekoderów',
  )
  check(!asset.animations?.length && !asset.cameras?.length, 'Wyeksportuj wyłącznie statyczną geometrię')
  check((report.info?.totalTriangleCount ?? 0) <= 260000, 'Przekroczony budżet geometrii')
}
export async function pack(level: Level, model?: Uint8Array) {
  const nav = validate(level)
  if (model) await inspect(model)
  const files: Record<string, Uint8Array> = {
    'level.json': strToU8(JSON.stringify(level)),
    'navmesh.bin': nav,
  }
  if (model) files['scene.glb'] = model
  const manifest = {
    schema: 1,
    files: Object.fromEntries(Object.entries(files).map(([k, v]) => [k, hash(v)])),
  }
  files['manifest.json'] = strToU8(JSON.stringify(manifest))
  return zipSync(files, { level: 4 })
}
export async function openPackage(archive: Uint8Array) {
  check(archive.length <= 34 * 1024 * 1024, 'Za duża paczka')
  const accepted = new Set(['level.json', 'scene.glb', 'navmesh.bin', 'manifest.json'])
  const files = unzipSync(archive, {
    filter: (file) => {
      check(accepted.delete(file.name), 'Nieznany lub powtórzony plik')
      check(file.originalSize <= (file.name === 'scene.glb' ? 32 : 2) * 1024 * 1024, 'Za duży zasób')
      return true
    },
  })
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  check(manifest.schema === 1, 'Nieobsługiwana wersja mapy')
  for (const [k, v] of Object.entries(files))
    if (k !== 'manifest.json') check(manifest.files[k] === hash(v), 'Niezgodna suma pliku ' + k)
  check(
    Object.keys(manifest.files).every((k) => Object.hasOwn(files, k)) &&
      !!files['level.json'] &&
      !!files['navmesh.bin'],
    'Niepełna paczka mapy',
  )
  const level: Level = JSON.parse(strFromU8(files['level.json']))
  const baked = validate(level)
  check(hash(baked) === hash(files['navmesh.bin']), 'Niezgodna wersja nawigacji, ponów eksport')
  if (files['scene.glb']) await inspect(files['scene.glb'])
  level.id = 'local-' + hash(archive).slice(0, 16)
  return {
    level,
    model: files['scene.glb'],
    hash: manifest.files['scene.glb'] as string | undefined,
    nav: baked,
  }
}
