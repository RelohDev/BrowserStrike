import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { track, type Race } from '../shared/course.ts'
import { distance, clamp, type Vec } from '../shared/level.ts'
import type { Art } from './art.ts'

// Both marks are ordinary depth-tested surfaces. The compass remains available
// around a corner. Only the current gate needs geometry and a texture upload.
export function courseMarker(a: Art) {
  const ring = CreateGround('timing line', { width: 2, height: 2 }, a.scene)
  const pad = a.texture(
    'rubber timing line',
    512,
    (c) => {
      c.translate(256, 256)
      c.lineWidth = 44
      c.strokeStyle = '#161b21'
      const arc = (r: number) => {
        c.beginPath()
        c.arc(0, 0, r, 0, Math.PI * 2)
        c.stroke()
      }
      arc(228)
      c.lineWidth = 30
      c.strokeStyle = '#ff8a24'
      c.setLineDash([65, 14.58])
      arc(228)
      c.setLineDash([])
      c.lineWidth = 4
      c.strokeStyle = '#ffefb8'
      arc(202)
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI / 2)
        c.fillStyle = '#ffcb73'
        c.beginPath()
        c.moveTo(-26, -188)
        c.lineTo(26, -188)
        c.lineTo(0, -153)
        c.closePath()
        c.fill()
      }
    },
    0.48,
  )
  pad.diffuseTexture!.hasAlpha = true
  pad.useAlphaFromDiffuseTexture = true
  ring.material = pad
  const tag = CreatePlane('course gate', { size: 1 }, a.scene)
  const mat = a.mat('course gate')
  const label = new DynamicTexture('current number', 256, a.scene, true)
  const c = label.getContext() as CanvasRenderingContext2D
  label.update()
  label.hasAlpha = true
  mat.diffuseTexture = mat.emissiveTexture = label
  mat.emissiveColor.set(1, 1, 1)
  mat.useAlphaFromDiffuseTexture = true
  mat.disableLighting = true
  tag.material = mat
  ring.isPickable = tag.isPickable = false
  let previous = -1
  return (r: Race | undefined, p: Vec, yaw: number) => {
    const i = r?.splits[0].length ?? -1,
      g = track[i]
    ring.setEnabled(!!g)
    tag.setEnabled(!!g)
    if (!g) return
    if (i !== previous) {
      previous = i
      const size = g.action === 'climb' ? 0.85 : g.radius
      ring.position.set(g.x, g.y + 0.019, g.z)
      ring.scaling.set(size, 1, size)
      c.clearRect(0, 0, 256, 256)
      c.fillStyle = '#141b20'
      c.strokeStyle = '#ff892b'
      c.lineWidth = 12
      c.beginPath()
      c.roundRect(25, 11, 206, 171, 24)
      c.fill()
      c.stroke()
      c.fillStyle = '#ffffff'
      c.font = '900 122px "Barlow Condensed", sans-serif'
      c.textAlign = 'center'
      c.fillText(String(i + 1).padStart(2, '0'), 128, 139)
      c.beginPath()
      c.moveTo(81, 205)
      c.lineTo(175, 205)
      c.lineTo(128, 250)
      c.closePath()
      c.fillStyle = '#ff892b'
      c.fill()
      label.update()
    }
    const d = distance(p, g)
    tag.scaling.setAll(clamp(d * 0.085, 0.15, 0.84))
    tag.position.set(g.x, g.y + clamp(0.19 * d, 0.51, 1.3), g.z)
    tag.rotation.y = yaw
  }
}
