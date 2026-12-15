import type { Level } from '../shared/level.ts'
import { chequer } from './tread.ts'
import { limewash } from './masonry.ts'
import { aggregate, polished } from './aggregate.ts'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import { Plane } from '@babylonjs/core/Maths/math.plane'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Scene } from '@babylonjs/core/scene'
import { rigMaterial } from './rigSurface.ts'
import { randomGenerator } from '../shared/rules.ts'

// Grain is tiled independently of colour so a 40 m floor retains surface detail up close.
function finish(scene: Scene, size: number, repeat: number) {
  const bump = new DynamicTexture('rolled relief', size, scene, true)
  const rough = new DynamicTexture('micro-roughness', size, scene, true)
  const c = bump.getContext() as CanvasRenderingContext2D
  const p = c.createImageData(size, size),
    r = c.createImageData(size, size)
  const noise = randomGenerator(3194),
    height = new Float32Array(size * size)
  for (let n = 0; n < height.length; n++) height[n] = noise() ** 2
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = x + y * size,
        k = 4 * i
      const stripe = Math.sin(y * 0.35) * 0.03 + Math.sin(x * 0.31) * Math.cos(y * 0.11) * 0.03
      const u = height[i] - height[((x + 1) % size) + y * size],
        v = height[i] - height[x + ((y + 1) % size) * size]
      p.data.set([128 + u * 42, 128 + v * 42, 254, 255], k)
      r.data.set([255, 175 + stripe * 244 + 55 * height[i], 255, 255], k)
    }
  c.putImageData(p, 0, 0)
  ;(rough.getContext() as CanvasRenderingContext2D).putImageData(r, 0, 0)
  for (const t of [bump, rough]) {
    t.update()
    t.wrapU = t.wrapV = DynamicTexture.WRAP_ADDRESSMODE
    t.gammaSpace = false
    t.uScale = t.vScale = repeat
    t.anisotropicFilteringLevel = 4
  }
  return { bump, rough }
}

const response: Record<string, [number, number]> = {
  ground: [0.09, 0.71],
  zinc: [0.39, 0.71],
  cabinet: [0.24, 0.61],
  paper: [0.01, 0.92],
  'festival proofs': [0.009, 0.84],
  crate: [0.06, 0.87],
  cartons: [0.09, 0.43],
  gauges: [0.33, 0.57],
  steel: [0.67, 0.66],
  tread: [0.67, 0.72],
  concrete: [0.02, 0.97],
  lime: [0, 0.996],
  skirting: [0.007, 0.79],
  wood: [0.04, 0.98],
  oak: [0.04, 0.88],
  'oiled oak': [0.053, 0.64],
  rust: [0.38, 0.83],
  enamel: [0.43, 0.57],
  safety: [0.12, 0.15],
  aluminium: [0.78, 0.41],
  ceramic: [0.04, 0.8],
}
export function finishFactory(scene: Scene, quality: number, level: Level) {
  const { w: width, d: depth } = level
  const size = Math.max(width, depth)
  // Static base. BodyLight adds visible characters for the current frame.
  const scenery = scene.meshes.filter((m) => m.material && !['ground', 'safety'].includes(m.material.name))

  const reflection = rigMaterial(scene).reflectionTexture
  const grit = finish(scene, 256, 2)
  const slab =
    quality >= 2 ? { bump: null, rough: polished(scene, level) } : finish(scene, 256, Math.max(4, size / 3.6))
  let brick: ReturnType<typeof limewash> | undefined
  const cache = new Map<StandardMaterial, PBRMaterial>()
  for (const mesh of scene.meshes) {
    if (!(mesh instanceof Mesh)) continue
    const base = mesh.material as StandardMaterial
    const pair = response[base.name]
    if (!pair) continue
    if (!cache.has(base)) {
      const m = new PBRMaterial('atelier / ' + base.name, scene)
      m.maxSimultaneousLights = 3
      m.albedoColor = base.diffuseColor.toLinearSpace()
      m.albedoTexture = base.diffuseTexture
      m.reflectionTexture = reflection
      m.metallic = pair[0]
      m.roughness = pair[1]
      m.environmentIntensity = base.name === 'ground' ? 0.41 : 0.52
      m.directIntensity = 1.36
      if (base.name === 'lime' || base.name === 'skirting' || base.name === 'tread') {
        const surface = base.name === 'tread' ? chequer(scene) : (brick ??= limewash(scene))
        m.albedoTexture = surface.base
        m.bumpTexture = surface.bump
        m.metallicTexture = surface.rough
        m.useRoughnessFromMetallicTextureAlpha = false
        m.useRoughnessFromMetallicTextureGreen = true
        m.useMetallnessFromMetallicTextureBlue = true
      } else if (base.name === 'safety') {
        m.alpha = 0.23
        m.transparencyMode = PBRMaterial.PBRMATERIAL_ALPHABLEND
        m.backFaceCulling = true
        m.environmentIntensity = 0.8
        m.albedoColor = new Color3(0.13, 0.41, 0.53)
      } else if (quality > 0) {
        const { bump, rough } = base.name === 'ground' ? slab : grit
        m.bumpTexture = bump
        m.metallicTexture = rough
        m.useRoughnessFromMetallicTextureAlpha = false
        m.useRoughnessFromMetallicTextureGreen = true
        m.useMetallnessFromMetallicTextureBlue = true
      }
      if (base.name === 'ground' && quality >= 1) {
        m.detailMap.texture = aggregate(scene, level)
        m.detailMap.isEnabled = true
        m.detailMap.bumpLevel = quality >= 2 ? 1 : 0.75
        m.detailMap.diffuseBlendLevel = quality >= 2 ? 1.06 : 1.42
        m.detailMap.roughnessBlendLevel = 0.77
        if (quality === 3) {
          const mirror = new MirrorTexture('Burnished concrete', { ratio: 0.5 }, scene, true)
          mirror.mirrorPlane = new Plane(0, -1, 0, 0.006)
          mirror.renderList = scenery
          mirror.blurKernelX = 4
          mirror.blurKernelY = 7
          m.reflectionTexture = mirror
          m.environmentIntensity = 1.48
          m.roughness = 0.415
          m.metallic = 0.155
        }
      }
      cache.set(base, m)
    }
    mesh.material = cache.get(base)!
  }
}
