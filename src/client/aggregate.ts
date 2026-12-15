import type { Scene } from '@babylonjs/core/scene'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Level } from '../shared/level.ts'
import { concrete } from './concrete.ts'
import { packAggregate } from './grain.ts'

const slabScale = 5.37
let sample: HTMLImageElement | undefined
let computed: Uint8Array | undefined
const size = 1024
export function aggregate(scene: Scene, level: Level) {
  if (!sample) {
    sample = new Image()
    sample.src = '/materials/slab.webp'
  }
  const image = sample
  const pixels = () => {
    if (!computed) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0, size, size)
      computed = packAggregate(ctx.getImageData(0, 0, size, size))
    }
    return computed
  }
  // Raw bytes preserve the independent normal channels without canvas
  // premultiplication of the albedo. Start with a flat surface if loading.
  const data = image.naturalWidth ? pixels() : new Uint8Array(size * size * 4).fill(128)
  const map = RawTexture.CreateRGBATexture(
    data,
    size,
    size,
    scene,
    true,
    true,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  map.gammaSpace = false
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  map.uScale = level.w / slabScale
  map.vScale = level.d / slabScale
  map.anisotropicFilteringLevel = 8
  if (image.naturalWidth) map.name = 'poured slab'
  else
    image.addEventListener(
      'load',
      () => {
        if (scene.isDisposed || !image.naturalWidth) return
        map.update(pixels())
        map.name = 'poured slab'
      },
      { once: true },
    )
  return map
}
export function polished(scene: Scene, level: Level) {
  const rough = new DynamicTexture('polished paths', size, scene, true)
  concrete(rough.getContext() as CanvasRenderingContext2D, size, level, true)
  rough.gammaSpace = false
  rough.anisotropicFilteringLevel = 8
  rough.update()
  return rough
}
