import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate'
import { initNavigation } from '../src/server/navMesh.ts'
import { navigation } from '../src/server/navigation.ts'
import { Motion, initPhysics } from '../src/shared/motion.ts'
import { levels, point, visible, info, supports } from '../src/shared/level.ts'
import { validate, pack, openPackage } from '../src/server/maps.ts'
import { Match } from '../src/server/match.ts'
import { body, idle, standard } from '../src/shared/rules.ts'
import { roomModel, sampleRoom } from '../tools/room.ts'
await initNavigation()
await initPhysics()
const level = {
  ...levels['drukarnia-mala'],
  starts: [
    levels['drukarnia-mala'].starts[0].slice(0, 2),
    levels['drukarnia-mala'].starts[1].slice(0, 2),
  ] as (typeof levels)[string]['starts'],
}
test('Paczka mapy wiąże model i rewizję kolizji z NavMesh, pilnuje limitu miejsc i misji', async () => {
  const archive = await pack(level, roomModel(level))
  const imported = await openPackage(archive)
  assert.ok(imported.hash?.length === 64)
  assert.match(imported.level.id, /^local-[a-f0-9]{16}$/)
  assert.ok(supports(info(imported.level), 'mission', 2))
  assert.ok(supports(info(imported.level), 'rescue', 2))
  assert.ok(!supports(info(imported.level), 'mission', 6))
  for (const mode of ['mission', 'rescue'] as const) {
    const m = new Match({ ...standard, mode, size: 2, custom: true }, imported.level)
    m.attach(0, 'Test')
    m.reset()
    assert.ok(m.buy(0, 1))
    assert.equal(m.s.hostages.length, mode === 'rescue' ? 2 : 0)
    assert.equal(m.s.holder >= 0, mode === 'mission')
    m.free()
  }
  const files = unzipSync(archive)
  for (const name of ['navmesh.bin', 'scene.glb', 'level.json']) {
    const bad = files[name].slice()
    bad[22] ^= 1
    await assert.rejects(openPackage(zipSync({ ...files, [name]: bad })), /suma/)
  }
  const manifest = JSON.parse(strFromU8(files['manifest.json']))
  manifest.schema = 44
  await assert.rejects(
    openPackage(zipSync({ ...files, 'manifest.json': strToU8(JSON.stringify(manifest)) })),
    /wersja/,
  )
})
test('Importer odrzuca złą skalę, brak podłoża, kolidujące starty i niedostępne strefy', () => {
  assert.throws(() => validate({ ...level, d: 1 }), /skala/)
  assert.throws(() => validate({ ...level, starts: [[point(0, 0, 9)], [point(0, 0)]] }), /podłoża/)
  assert.throws(() => validate({ ...level, starts: [[point(0, 0)], [point(0, 0)]] }), /Nałożone/)
  assert.throws(() => validate({ ...level, sites: [point(0, 0, 20)] }), /podłożem/)
  assert.throws(() => validate({ ...level, sites: [point(0, 0), point(0.2, 0.2)] }), /Nachodzące/)
  assert.throws(() => validate({ ...level, captives: [point(0, 0)] }), /liczba/)
})
test('Przesłona i przejście • zgodność ruchu człowieka i bota po ponownym wczytaniu paczki', async () => {
  const l = (await openPackage(await pack(level, roomModel(level)))).level
  assert.equal(visible(l, point(0, -12, 1.3), point(0, 3, 1.3)), false)
  const m = new Match({ ...standard, custom: true }, l)
  m.attach(0, 'Test')
  m.reset()
  for (let n = 0; n < 460; n++) {
    m.input(0, { ...idle(), z: 1, seq: n + 1 })
    m.step()
  }
  assert.ok(m.s.people[0].z < -8)
  assert.ok(m.s.people[1].z < 15)
  m.free()
})

test('Pokój GLB 10 × 14 m • próg 16 cm, trasa po wczytanym NavMesh i obustronna zasłona', async () => {
  const sample = sampleRoom()
  const { level, nav } = await openPackage(await pack(sample, roomModel(sample)))
  assert.equal(level.w, 10)
  assert.equal(level.d, 14)
  const movement = new Motion(level),
    routing = navigation(level, nav)
  try {
    const start = level.starts[0][0],
      goal = level.starts[1][0]
    const path = routing.path(start, goal)
    assert.ok(path.length > 0)
    const p = body(start, 0)
    let highest = 0
    for (let i = 0; i < 200 && p.z < 4.8; ++i) {
      const next = routing.nextPoint(p, path)
      const yaw = Math.atan2(next.x - p.x, next.z - p.z)
      movement.step(p, { ...idle(yaw), z: 1 }, 40)
      highest = Math.max(highest, p.y)
    }
    assert.ok(highest >= 0.155 && highest < 0.2, String(highest))
    assert.ok(p.ground && p.z >= 4.8 && p.y < 0.03)
    assert.equal(visible(level, point(0, -5, 1.3), point(0, 5, 1.3)), true)
    for (const side of [-1, 1]) {
      const x = side * 2.9
      const stopped = body(point(x, side * 5), 0)
      for (let i = 0; i < 100; ++i) movement.step(stopped, { ...idle(), z: -side }, 40)
      assert.ok(stopped.z * side > 0.42 && stopped.z * side < 0.49)
      assert.equal(visible(level, point(x, side * 5, 1.3), point(x, -side * 5, 1.3)), false)
    }
  } finally {
    movement.free()
  }
})
