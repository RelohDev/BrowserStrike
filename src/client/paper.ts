import '@babylonjs/core/Meshes/thinInstanceMesh'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { floorHeight, type Level } from '../shared/level.ts'
import { randomGenerator, type Body } from '../shared/rules.ts'
import { Draft, proof } from './draft.ts'
import type { Art } from './art.ts'

export function proofs(a: Art, level: Level) {
  const rand = randomGenerator(716)
  const sheet = CreateGround('press proofs', { width: 0.243, height: 0.341, subdivisions: 7 }, a.scene)
  const positions = sheet.getVerticesData('position')!
  for (let i = 0; i < positions.length; i += 3) {
    const crease = positions[i] + positions[i + 2]
    positions[i + 1] =
      Math.pow(Math.max(0, crease - 0.117), 2) * 0.82 +
      0.003 * Math.abs(crease) +
      0.0016 * Math.sin(positions[i] * 43) * Math.sin(positions[i + 2] * 31)
  }
  const normals = sheet.getVerticesData('normal')!
  VertexData.ComputeNormals(positions, sheet.getIndices()!, normals)
  sheet.setVerticesData('position', positions)
  sheet.setVerticesData('normal', normals)
  const stock = a.texture('offset test', 256, (c, s) => {
    c.fillStyle = '#cecbb7'
    c.fillRect(0, 0, s, s)
    c.fillStyle = '#3b4341'
    c.font = '900 30px "Barlow Condensed"'
    c.fillText('DRUK  /  04', 16, 40)
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#248cac', '#ba365f', '#dbb843', '#383736'][i]
      c.fillRect(15 + i * 57, 52, 54, 24)
      c.fillRect(211 + i * 7, 16, 5, 21)
    }
    for (let col = 0; col < 3; col++)
      for (let line = 0; line < 28; line++) {
        c.fillStyle = line % 9 ? '#7e7972' : '#544b43'
        c.fillRect(16 + col * 77, 86 + line * 5, 27 + rand() * 42, line % 9 ? 1 : 3)
      }
    c.fillRect(12, 236, 230, 3)
  })
  stock.backFaceCulling = false
  sheet.isPickable = false
  sheet.material = stock
  sheet.receiveShadows = true
  sheet.alwaysSelectAsActiveMesh = true
  const leaves: ReturnType<typeof proof<Vector3>>[] = []
  function scatter(x: number, z: number, radius: number, n: number) {
    for (let i = 0; i < n; i++) {
      const px = x + (rand() - 0.5) * radius,
        pz = z + (rand() - 0.5) * radius
      if (Math.abs(floorHeight(level, { x: px, y: 0.01, z: pz })) > 0.025) continue
      if (
        level.blocks.some(
          (b) =>
            b.kind !== 'floor' &&
            b.y - b.h / 2 < 0.85 &&
            Math.abs(px - b.x) < b.w / 2 + 0.246 &&
            Math.abs(pz - b.z) < b.d / 2 + 0.246,
        )
      )
        continue
      const p = new Vector3(px, 0.009 + rand() * 0.007, pz)
      const phase = rand() * 6.28
      leaves.push(proof(p, rand() * 6.28, phase, 0.72 + rand() * 0.44))
    }
  }
  for (const b of level.blocks)
    if (b.kind === 'press' || b.kind === 'roll' || b.kind === 'box') {
      for (const dir of [-1, 1])
        scatter(
          b.x + rand() * b.w * 0.7 - b.w * 0.35,
          b.z + dir * (b.d * 0.5 + 1.15),
          3.7,
          2 + Math.floor(rand() * 5),
        )
    }
  for (const points of level.starts)
    if (points.length) {
      const origin = points[0]
      scatter(origin.x + 0.35, origin.z - Math.sign(origin.z) * 4, 3.8, 7)
    }
  if (!leaves.length) {
    sheet.dispose()
    return
  }
  const matrix = Matrix.Identity(),
    rotation = new Quaternion(),
    size = Vector3.One()
  const buf = new Float32Array(leaves.length * 16)
  function transform(i: number) {
    const leaf = leaves[i]
    const tilt = Math.min(0.59, Math.max(0, (leaf.p.y - 0.008) * 3.3))
    Quaternion.RotationYawPitchRollToRef(
      leaf.angle,
      tilt * Math.sin(leaf.phase),
      tilt * Math.cos(leaf.phase * 0.7),
      rotation,
    )
    Matrix.ComposeToRef(size.setAll(leaf.scale), rotation, leaf.p, matrix)
    matrix.copyToArray(buf, i * 16)
  }
  leaves.forEach((_, i) => transform(i))
  sheet.thinInstanceSetBuffer('matrix', buf, 16, false)
  const draft = new Draft(level, leaves)
  return {
    sheet,
    reset() {
      draft.reset()
      leaves.forEach((_, i) => transform(i))
      sheet.thinInstanceBufferUpdated('matrix')
    },
    update(me: Body, dt: number, sound?: Parameters<Draft['update']>[3]) {
      if (draft.update(me, dt, transform, sound)) sheet.thinInstanceBufferUpdated('matrix')
    },
  }
}
