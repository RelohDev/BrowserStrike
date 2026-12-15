import { block, point, type Level } from '../src/shared/level.ts'

export function sampleRoom(): Level {
  return {
    id: 'pokoj',
    name: 'Pokój testowy',
    w: 10,
    d: 14,
    starts: [
      [point(0, -5), point(-2, -5)],
      [point(0, 5), point(2, 5)],
    ],
    sites: [point(-2, -2.35)],
    rescue: point(0, 5),
    captives: [point(-3, -3), point(3, -3)],
    blocks: [
      block('floor', 0, 0, 10, 14, 0.2, -0.2),
      block('stairs', 0, 0, 1.6, 0.6, 0.16),
      ...[-1, 1].flatMap((s) => [
        block('wall', s * 5.2, 0, 0.4, 14, 9),
        block('wall', 0, s * 7.2, 10, 0.4, 9),
        block('box', s * 2.9, 0, 4.2, 0.25, 3),
      ]),
    ],
  }
}

// Portable, synthetic geometry for the importer acceptance test. One instanced unit cube.
export function roomModel(level: Level) {
  const values: number[] = []
  const normals: number[] = []
  for (let axis = 0; axis < 3; axis++)
    for (const side of [-1, 1]) {
      const n = [0, 0, 0]
      n[axis] = side
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        const v = n.slice()
        v[(axis + 1) % 3] = a
        v[(axis + 2) % 3] = side * b
        values.push(...v.map((q) => q * 0.5))
        normals.push(...n)
      }
    }
  const bin = Buffer.from(Float32Array.from([...values, ...normals]).buffer)
  const json = JSON.stringify({
    asset: { version: '2.0', generator: 'Browser Strike • pokój testowy' },
    scene: 0,
    scenes: [{ nodes: level.blocks.map((_, i) => i) }],
    nodes: level.blocks.map((b) => ({ mesh: 0, translation: [-b.x, b.y, b.z], scale: [b.w, b.h, b.d] })),
    meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, material: 0 }] }],
    materials: [
      {
        pbrMetallicRoughness: {
          baseColorFactor: [0.6, 0.57, 0.53, 1],
          metallicFactor: 0,
          roughnessFactor: 1,
        },
      },
    ],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [0, 1].map((i) => ({
      buffer: 0,
      byteOffset: (i * bin.length) / 2,
      byteLength: bin.length / 2,
      target: 34962,
    })),
    accessors: [0, 1].map((i) => ({
      bufferView: i,
      componentType: 5126,
      count: 36,
      type: 'VEC3',
      min: Array(3).fill(i ? -1 : -0.5),
      max: Array(3).fill(i ? 1 : 0.5),
    })),
  })
  const jsonBytes = Buffer.from(json)
  const padded = Buffer.alloc(Math.ceil(jsonBytes.length / 4) * 4, 32)
  jsonBytes.copy(padded)
  const header = (...v: number[]) => Buffer.from(Uint32Array.from(v).buffer)
  return Buffer.concat([
    header(0x46546c67, 2, 28 + padded.length + bin.length, padded.length, 0x4e4f534a),
    padded,
    header(bin.length, 0x004e4942),
    bin,
  ])
}
