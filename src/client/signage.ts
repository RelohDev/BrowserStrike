import { Skeleton } from '@babylonjs/core/Bones/skeleton'
import { Bone } from '@babylonjs/core/Bones/bone'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { Shape, type Paint } from './rigGeometry.ts'
import type { Art } from './art.ts'
import type { Body } from '../shared/rules.ts'
import { Suspension, type Panel } from './suspension.ts'
import { marks, enamel } from './signPaint.ts'

const carbon: Paint = ['#242a2d', 0],
  zinc: Paint = ['#73868a', 0],
  bolt: Paint = ['#aeb4ac', 0],
  amber: Paint = ['#ffb35a', 0],
  milk: Paint = ['#fff6de', 0]

export function hanger(a: Art, b: Panel) {
  const { x, z, width: w, pivot: h } = b
  a.box('#293137', x, h + 0.128, z, w * 0.87, 0.098, 0.127)
  for (const s of [-1, 1]) {
    const u = x + s * w * 0.402
    a.box('#505860', u, h + 0.691, z, 0.089, 1.103, 0.091)
    a.box('#293137', u, h + 1.097, z, 0.295, 0.073, 0.25)
    a.box('#394149', u, h + 0.04, z, 0.176, 0.153, 0.104)
    a.tube('#8e989b', u, h, z, 0.064, 0.209).rotation.z = Math.PI / 2
  }
}
function solid(g: Shape, b: Panel) {
  const { width: w } = b
  const length = b.pivot - b.y
  let i = g.uv.length
  g.block([0, 0, 0], w, 1.08, 0.15, carbon, 0.016)
  for (const s of [-1, 1]) {
    g.block([0, s * 0.508, 0], w + 0.032, 0.076, 0.209, zinc, 0.012)
    g.block([s * (w * 0.5 - 0.014), 0, 0], 0.062, 1.042, 0.206, zinc, 0.009)
    for (const rim of [-1, 1]) {
      g.block([0, 0.482 * s, rim * 0.099], w - 0.1, 0.027, 0.02, carbon)
      g.block([s * (w * 0.5 - 0.049), 0, rim * 0.098], 0.024, 1.011, 0.023, carbon)
      g.block([w * 0.402 * s, rim * 0.51, 0], 0.139, 0.083, 0.224, carbon, 0.01)
      for (const q of [-1, 1]) {
        const x = s * (w * 0.5 - 0.094),
          y = rim * 0.398
        g.line([x, y, 0.081 * q], [x, y, 0.099 * q], 0.022, carbon, 0.022, 8)
        g.line([x, y, 0.096 * q], [x, y, 0.11 * q], 0.015, bolt, 0.015, 6)
      }
    }
    const x = s * 0.402 * w
    g.line([x, 0.531, 0], [x, length, 0], 0.016, zinc)
    g.line([x, 0.551, 0], [x, 0.683, 0], 0.041, carbon, 0.041, 6)
    g.line([x, 0.652, 0], [x, 0.71, 0], 0.032, bolt, 0.032, 6)
    g.line([x, length - 0.23, 0], [x, length - 0.098, 0], 0.029, zinc, 0.029, 6)
    g.line([x, length - 0.209, 0], [x, length - 0.171, 0], 0.031, amber, 0.031, 6)
    g.block([x, length - 0.039, 0], 0.064, 0.118, 0.075, carbon)
    g.block([w * 0.345 * s, -0.542, 0], 0.173, 0.078, 0.147, carbon, 0.01)
  }
  g.block([0, -0.55, 0], w * 0.68, 0.066, 0.132, carbon, 0.012)
  for (; i < g.uv.length; i += 2) {
    g.uv[i] = 0.25
    g.uv[i + 1] = 0.0625
  }
  g.block([0, -0.579, 0], w * 0.65, 0.044, 0.089, milk, 0.012)
  for (; i < g.uv.length; i += 2) {
    g.uv[i] = 0.8
    g.uv[i + 1] = 0.0625
  }
  const row = marks.indexOf(b.mark)
  for (const face of [-1, 1]) {
    const dx = (w * 0.5 - 0.047) * face
    const z = face * 0.091
    g.face(
      [
        [dx, -0.48, z],
        [-dx, -0.48, z],
        [-dx, 0.48, z],
        [dx, 0.48, z],
      ],
      [0, 0, face],
      ['#ffffff', 0],
    )
    for (let k = 0; k < 4; k++) {
      g.uv[i++] = k === 0 || k === 3 ? 0.002 : 0.998
      g.uv[i++] = 1 - (row + (k < 2 ? 0.991 : 0.009)) / 8
    }
  }
}

export function wayfinding(a: Art, boards: Panel[], night: boolean) {
  if (!boards.length) return
  const root = a.group(),
    skeleton = new Skeleton('overhead signs', '', a.scene)
  const g = new Shape()
  g.skinned = true
  const joints = boards.map((b, k) => {
    const node = a.group(root, b.x, b.pivot, b.z)
    node.name = 'pivot ' + b.mark
    const bone = new Bone(node.name, skeleton, null, Matrix.Translation(b.x, b.pivot, b.z))
    bone.linkTransformNode(node)
    g.bind(k, [b.x, b.y, b.z])
    solid(g, b)
    return { node, pendulum: new Suspension(b) }
  })
  const mesh = g.mesh('caster', a.scene, root)
  mesh.numBoneInfluencers = 1
  mesh.skeleton = skeleton
  mesh.material = enamel(a.scene, boards, night)
  let last = -1
  return (seconds: number, player?: Body) => {
    if (last >= 0 && seconds > last) {
      for (const { node, pendulum } of joints) {
        pendulum.advance(seconds - last, player)
        node.rotation.x = pendulum.angle
      }
    }
    last = seconds
  }
}
