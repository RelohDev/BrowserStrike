import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Shape, type Paint } from './rigGeometry.ts'
import { Art } from './art.ts'
import { surface as s } from './rigSurface.ts'

// Sealed print proof recorder with a phosphor display and protective corner mouldings.
export function missionRecorder(a: Art, parent: TransformNode) {
  const g = new Shape()
  const shell: Paint = ['#9d8760', s.enamel],
    rubber: Paint = ['#383f3d', s.polymer],
    alloy: Paint = ['#858c84', s.alloy]
  g.plate(
    0,
    0.122,
    [
      [-0.067, -0.084],
      [-0.046, -0.108],
      [0.012, -0.108],
      [0.046, -0.079],
      [0.046, 0.125],
      [0.024, 0.15],
      [-0.048, 0.15],
      [-0.07, 0.121],
    ],
    shell,
    0.012,
  )
  for (const sign of [-1, 1]) {
    for (const z of [-0.062, 0.104]) {
      g.plate(
        sign * 0.114,
        0.018,
        [
          [-0.067, z - 0.029],
          [-0.04, z - 0.042],
          [0.021, z - 0.039],
          [0.047, z - 0.022],
          [0.047, z + 0.024],
          [0.024, z + 0.039],
          [-0.059, z + 0.036],
        ],
        rubber,
        0.008,
      )
      g.line([sign * 0.102, 0.036, z], [sign * 0.102, 0.048, z], 0.007, alloy, 0.007, 8)
    }
    for (let i = 0; i < 5; i++)
      g.block([sign * 0.125, -0.019, -0.02 + i * 0.016], 0.009, 0.039, 0.006, alloy, 0.001)
  }
  g.block([0, 0.048, 0.057], 0.18, 0.012, 0.124, rubber, 0.005)
  for (const x of [-0.057, -0.011, 0.036]) g.block([x, 0.049, -0.04], 0.029, 0.012, 0.027, rubber, 0.004)
  g.block([0.074, 0.049, -0.04], 0.015, 0.009, 0.026, alloy)
  g.block([0, -0.013, -0.106], 0.062, 0.024, 0.011, ['#c7c4a9', s.serial])
  const body = g.mesh('moduł odbitki', a.scene, parent)
  body.renderingGroupId = 2
  body.rotation.x = -0.34
  const screenMat = a.texture(
    'proof-recorder-display',
    256,
    (c, n) => {
      c.fillStyle = '#10231e'
      c.fillRect(0, 0, n, n)
      c.fillStyle = '#76bda1'
      c.font = 'bold 22px monospace'
      c.fillText('PASMO / SYNC', 15, 38)
      c.fillRect(14, 51, 227, 2)
      c.fillStyle = '#cef7bc'
      c.font = 'bold 90px monospace'
      c.fillText('M 05', 12, 157, 229)
      c.fillStyle = '#70a792'
      c.fillRect(15, 176, 223, 2)
      for (let i = 0; i < 19; i++) {
        c.fillStyle = i < 15 ? '#a1ce9b' : '#304c42'
        c.fillRect(16 + i * 12, 194, 8, 14)
      }
      c.fillStyle = '#75ad97'
      c.font = 'bold 17px monospace'
      c.fillText('REJESTR  /  04', 16, 236)
    },
    0.8,
  )
  const screen = CreateGround('display', { width: 0.164, height: 0.105 }, a.scene)
  screen.position.set(0, 0.055, 0.057)
  screen.parent = body
  screen.material = screenMat
  screen.isPickable = false
  screen.renderingGroupId = 2
  const lamp = a.ball(a.mat('#b3eeb1', 0.85), 0.074, 0.056, -0.04, 0.009, 0.003, 0.018, body)
  lamp.renderingGroupId = 2
  return body
}
