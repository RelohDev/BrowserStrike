import type { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { clamp } from '../shared/level.ts'

// Use the same physical width on short panels too. Sample from inside the
// image edge, offsetting and reflecting between expansion joints.
export function brickUV(mesh: Mesh, width: number, index: number, tint?: Color3) {
  const pos = mesh.getVerticesData('position')!
  const uv = mesh.getVerticesData('uv')!
  const xLong = Math.abs(pos[0]) > Math.abs(pos[2])
  const phase = Math.abs((index * 0.61803398875) % 1)
  const span = Math.min(0.966, width / 4.91)
  const left = 0.017 + (0.966 - span) * phase
  const colors = new Float32Array((pos.length / 3) * 4)
  const dye = tint?.toLinearSpace()
  for (let i = 0; i < pos.length; i += 3) {
    const u = (pos[i + (xLong ? 0 : 2)] / width) * (index % 2 ? -1 : 1) + 0.5
    uv[(i / 3) * 2] = left + u * span
    uv[(i / 3) * 2 + 1] = 0.5 + pos[i + 1] / 3.21
    const v = (i / 3) * 4,
      wear = (0.93 + 0.09 * phase) * (pos[i + 1] < 0 && dye ? 0.64 : 1)
    colors[v] = wear * (dye?.r ?? 1)
    colors[v + 1] = wear * (dye?.g ?? 1)
    colors[v + 2] = wear * (dye?.b ?? 1)
    colors[v + 3] = 1
  }
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('color', colors)
}

const file = '/materials/limewash.webp'
let source: HTMLImageElement | undefined
let baked: { normal: ImageData; rough: ImageData } | undefined
const width = 768,
  height = 512
function relief(image: HTMLImageElement) {
  if (baked) return baked
  const cv = document.createElement('canvas')
  cv.width = width
  cv.height = height
  const ctx = cv.getContext('2d')!
  ctx.drawImage(image, 0, 0, width, height)
  const normal = ctx.getImageData(0, 0, width, height),
    rough = ctx.createImageData(width, height)
  const count = width * height,
    h = new Float32Array(count)
  // Recessed mortar and chipped coating are darker and less polished.
  for (let i = 0; i < count; i++) {
    const j = i * 4,
      t = normal.data[j + 1]
    h[i] = clamp((t - 95) * 0.006, 0, 0.78) + 0.003 * t
    rough.data[j] = rough.data[j + 2] = rough.data[j + 3] = 255
    rough.data[j + 1] = clamp(312 - 0.62 * t, 165, 252)
  }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = y * width + x,
        j = i * 4
      const dx = h[x > 0 ? i - 1 : i] - h[x + 1 < width ? i + 1 : i]
      const dy = h[y + 1 < height ? i + width : i] - h[y > 0 ? i - width : i]
      const k = 127 / Math.sqrt(1 + dx * dx + dy * dy)
      normal.data[j] = 128 + dx * k
      normal.data[j + 1] = 128 + dy * k
      normal.data[j + 2] = 128 + k
    }
  return (baked = { normal, rough })
}

export function limewash(scene: Scene) {
  const base = new Texture(file, scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
  base.anisotropicFilteringLevel = 8
  const field = (name: string, color: string) => {
    const map = new DynamicTexture(name, { width, height }, scene, true)
    map.gammaSpace = false
    map.anisotropicFilteringLevel = 4
    const c = map.getContext() as CanvasRenderingContext2D
    c.fillStyle = color
    c.fillRect(0, 0, width, height)
    map.update()
    return map
  }
  const bump = field('masonry relief', '#8080ff'),
    rough = field('lime roughness', '#ffebff')
  if (!source) {
    source = new Image()
    source.src = file
  }
  const image = source
  const apply = () => {
    if (scene.isDisposed || !image.naturalWidth) return
    const material = relief(image)
    for (const [map, data] of [
      [bump, material.normal],
      [rough, material.rough],
    ] as const) {
      map.getContext().putImageData(data, 0, 0)
      map.update()
    }
    bump.name = 'limewash ready'
  }
  if (image.complete) apply()
  else image.addEventListener('load', apply, { once: true })
  return { base, bump, rough }
}
