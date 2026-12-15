import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Art } from './art.ts'
import { Shape, type P, type Paint } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'

// All mechanical details share a draw call. A separate, very small readout
// only needs uploading when a displayed number changes.
export function wristTimer(a: Art, arm: TransformNode, along: (t: number) => P) {
  const panel = a.group(arm)
  const up = Vector3.FromArray(along(1))
    .subtract(Vector3.FromArray(along(0)))
    .normalize()
  const right = Vector3.Cross(up, new Vector3(-0.15, -0.56, 0.92)).normalize()
  const inward = Vector3.Cross(right, up).normalize()
  panel.position.copyFrom(Vector3.FromArray(along(0.827)).subtract(inward.scale(0.081)))
  panel.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(right, up, inward)
  const frame = new Shape()
  const charcoal: Paint = ['#363d3e', s.polymer],
    steel: Paint = ['#a4a799', s.alloy],
    band: Paint = ['#54574b', s.web]
  const rim: Paint = ['#777769', s.enamel],
    copper: Paint = ['#eb8b46', s.tape]
  frame.sweep(
    [
      [0, 0, 0.024, 0.054, 0.041],
      [0, 0, 0.013, 0.058, 0.045],
      [0, 0, -0.002, 0.058, 0.045],
      [0, 0, -0.007, 0.055, 0.042],
    ],
    charcoal,
    32,
    [1, 0, 0],
    0.42,
  )
  frame.sweep(
    [
      [0, 0, -0.006, 0.052, 0.039],
      [0, 0, -0.011, 0.052, 0.039],
      [0, 0, -0.013, 0.049, 0.036],
    ],
    rim,
    32,
    [1, 0, 0],
    0.32,
  )
  frame.block([0, 0, -0.014], 0.084, 0.058, 0.006, charcoal, 0.002)
  for (const sign of [-1, 1]) {
    frame.block([sign * 0.057, 0, 0.001], 0.007, 0.039, 0.017, band, 0.002)
    frame.line(
      [sign * 0.058, 0.009, -0.002],
      [sign * 0.064, 0.009, -0.002],
      0.006,
      sign > 0 ? copper : steel,
      0.006,
      16,
    )
    for (const j of [-1, 1]) {
      const x = j * 0.044,
        y = sign * 0.03
      frame.line([x, y, -0.012], [x, y, -0.0145], 0.0038, steel, 0.0038, 12)
      frame.line([x, y, -0.0145], [x, y, -0.015], 0.002, charcoal, 0.002, 6)
    }
    for (let i = 0; i < 8; i++)
      frame.block([sign * 0.051, -0.017 + i * 0.005, -0.01], 0.006, 0.002, 0.005, charcoal, 0.0004)
  }
  frame.block([-0.024, 0.033, -0.013], 0.022, 0.003, 0.002, copper)
  frame.mesh('wrist timer housing', a.scene, panel).renderingGroupId = 2
  const screen = CreatePlane('round display', { width: 0.079, height: 0.053 }, a.scene)
  screen.renderingGroupId = 2
  screen.isPickable = false
  screen.parent = panel
  screen.position.z = -0.0176
  const material = a.mat('timer phosphor')
  const texture = new DynamicTexture('watch digits', { width: 256, height: 160 }, a.scene, true)
  // Even hidden models participate in Scene.isReady during the running course.
  texture.update()
  const ctx = texture.getContext() as CanvasRenderingContext2D
  material.disableLighting = true
  material.diffuseTexture = texture
  material.emissiveColor.set(0.98, 0.98, 0.98)
  screen.material = material
  let previous = ''
  return (time: number, hp: number) => {
    const seconds = Math.max(0, Math.ceil(time / 60)),
      stamp = seconds + '-' + hp
    if (stamp === previous) return
    previous = stamp
    ctx.fillStyle = '#0a171a'
    ctx.fillRect(0, 0, 256, 160)
    ctx.fillStyle = '#77ada9'
    for (let i = 0; i < 25; i++) ctx.fillRect(8 + i * 10, 8, 2, i % 5 === 0 ? 13 : 6)
    const digits = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
    ctx.font = 'bold 86px monospace'
    ctx.fillStyle = seconds <= 10 ? '#ff8e4d' : '#bbf3ea'
    ctx.textAlign = 'center'
    ctx.fillText(digits, 128, 100, 235)
    for (let i = 0; i < 10; i++) {
      ctx.fillStyle = hp <= i * 10 ? '#273939' : hp < 31 ? '#ffa067' : '#75c6bc'
      ctx.fillRect(10 + i * 24, 119, 19, 21)
    }
    const glass = ctx.createLinearGradient(0, 0, 88, 165)
    glass.addColorStop(0, '#dff5ff33')
    glass.addColorStop(0.54, '#bccede14')
    glass.addColorStop(0.55, '#ebffff02')
    glass.addColorStop(1, '#80a2ae0c')
    ctx.fillStyle = glass
    ctx.fillRect(0, 0, 256, 160)
    texture.update()
  }
}
