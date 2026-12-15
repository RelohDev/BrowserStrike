import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase'
import { ReflectionProbe } from '@babylonjs/core/Probes/reflectionProbe'
import type { Level } from '../shared/level.ts'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture'
import '@babylonjs/core/Engines/Extensions/engine.rawTexture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'

export const surface = {
  twill: 0,
  leather: 1,
  knit: 2,
  enamel: 3,
  alloy: 4,
  polymer: 5,
  lens: 6,
  web: 7,
  worker: 8,
  foreman: 9,
  tape: 10,
  stamp: 11,
  serial: 12,
  label: 13,
  glove: 14,
  seam: 15,
} as const

// The last 380 ms of a fall use the same opaque skinning program as
// normal motion in both the room and the water reflection. Interleaved
// gradient noise is stable across frames. No transparency sort or additional
// material variant on the first elimination. FXAA smooths the coverage.
class Coverage extends MaterialPluginBase {
  constructor(mat: PBRMaterial) {
    super(mat, 'Body coverage', 190, {}, true, true)
  }
  override getCustomCode(stage: string) {
    if (stage !== 'fragment') return null
    return {
      CUSTOM_FRAGMENT_MAIN_BEGIN: `
      if (visibility < .99999) {
        float grain = fract(52.982029 * fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))));
        if (grain > visibility) discard;
      }
    `,
    }
  }
}

const materials = new WeakMap<Scene, PBRMaterial>()
// The same source texels drive dye, relief and wear. Keep small profiles
// entirely procedural and avoid decoding the high-detail atlas on them.
let wardrobe: HTMLImageElement | undefined
const swatches: Array<[number, number, number, number]> = [
  [surface.twill, 0, 1.52, 0.008],
  [surface.leather, 1, 1.14, 0.007],
  [surface.knit, 3, 0.72, 0.005],
  [surface.web, 3, 0.95, 0.006],
  [surface.enamel, 2, 1.35, 0.003],
  [surface.alloy, 2, 1.15, 0.0026],
  [surface.polymer, 2, 0.96, 0.003],
]

// A room without escorted people never requests the additional skin atlas.
// Both faces use existing atlas cells and the ordinary opaque body material.
const staff = new WeakSet<Scene>()
let faces: HTMLImageElement | undefined
export function prepareStaff(scene: Scene) {
  if (staff.has(scene)) return
  staff.add(scene)
  const mat = rigMaterial(scene)
  const albedo = mat.albedoTexture as DynamicTexture
  const relief = mat.bumpTexture as DynamicTexture
  const packed = mat.metallicTexture as DynamicTexture
  const side = albedo.getSize().width / 4
  const dye = albedo.getContext() as CanvasRenderingContext2D
  const normal = relief.getContext() as CanvasRenderingContext2D
  const surface = packed.getContext() as CanvasRenderingContext2D
  if (!faces) {
    faces = new Image()
    faces.src = '/materials/staff.webp'
  }
  const source = faces
  const apply = () => {
    if (scene.isDisposed || !source.naturalWidth) return
    const width = source.naturalWidth / 2
    for (let k = 0; k < 2; k++) {
      const left = k * side,
        top = side * 2
      dye.drawImage(
        source,
        width * k,
        0,
        width,
        source.naturalHeight,
        left + 0.022 * side,
        top + 0.022 * side,
        0.956 * side,
        0.956 * side,
      )
      const channels = surface.createImageData(side, side),
        heights = normal.createImageData(side, side)
      const d = dye.getImageData(left, top, side, side).data
      for (let y = 0; y < side; y++)
        for (let x = 0; x < side; x++) {
          const j = (y * side + x) * 4
          // Suppress low-frequency gradients around the brows and nasolabial
          // folds. Those are already part of the 3D surface.
          const dx = (d[x > 0 ? j - 4 : j] - d[x < side - 1 ? j + 4 : j]) * 0.002
          const dy = (d[y < side - 1 ? j + 4 * side : j] - d[y > 0 ? j - 4 * side : j]) * 0.002
          const len = 127 / Math.hypot(dx, dy, 1)
          heights.data.set([128 + len * dx, 128 + len * dy, 128 + len, 255], j)
          const eye = ((Math.abs(x / side - 0.5) - 0.16) / 0.078) ** 2 + ((y / side - 0.444) / 0.019) ** 2 < 1
          const rough = eye ? 42 : Math.min(220, 192 - (d[j] - 92) * 0.26)
          channels.data.set([255, rough, 0, 255], j)
        }
      normal.putImageData(heights, left, top)
      surface.putImageData(channels, left, top)
    }
    for (const tex of [albedo, relief, packed]) tex.update()
    relief.name = 'staff ready'
  }
  if (source.complete) apply()
  else source.addEventListener('load', apply, { once: true })
}

function noise(x: number, y: number) {
  let n = Math.imul(x + 1973, 374761393) + Math.imul(y + 9277, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Capture the authored hall once. The render list closes before players,
// loot and effects are created, so the cubemap never reveals a hidden actor.
export function reflectHall(scene: Scene, level: Level, quality: number) {
  const rig = rigMaterial(scene)
  const probe = new ReflectionProbe('hall on lenses', quality === 3 ? 384 : 192, scene, true, false)
  const origin = level.starts[0][0]
  probe.position.set(origin.x, origin.y + 2.18, origin.z)
  probe.renderList = scene.meshes.filter((m) => !!m.material && m.material !== rig && m.isEnabled())
  probe.refreshRate = 0
  rig.reflectionTexture = probe.cubeTexture
  rig.environmentIntensity = 0.94
  // The initial pass may have been done with placeholders during shader loading.
  scene.executeWhenReady(() => {
    if (!scene.isDisposed) probe.cubeTexture.resetRefreshCounter()
  })
}

// All maps use the same local weave, grain and scratches, so light picks up a
// fabric ridge or a scuffed enamel edge at exactly the corresponding texel.
export function rigMaterial(scene: Scene, detail = false) {
  const cached = materials.get(scene)
  if (cached) return cached
  const cellSize = detail ? 384 : 192
  const side = cellSize * 4
  const map = (name: string) => new DynamicTexture('rig-' + name, side, scene, true)
  const albedo = map('dye'),
    packed = map('surface'),
    relief = map('relief')
  const color = albedo.getContext() as CanvasRenderingContext2D
  const metal = packed.getContext() as CanvasRenderingContext2D
  const pixels = color.createImageData(side, side),
    channels = metal.createImageData(side, side)
  const roughness = [
    0.92, 0.58, 0.96, 0.46, 0.34, 0.63, 0.105, 0.89, 0.66, 0.66, 0.57, 0.79, 0.51, 0.73, 0.71, 0.89,
  ]
  const metallic = [0, 0.02, 0, 0.32, 0.72, 0.03, 0.83, 0, 0, 0, 0.05, 0.01, 0.28, 0.05, 0.05, 0]
  for (let tile = 0; tile < 16; tile++) {
    const woven = [0, 2, 7, 10, 11, 13, 14, 15].includes(tile)
    for (let y = 0; y < cellSize; y++)
      for (let x = 0; x < cellSize; x++) {
        const n = noise(x, y),
          patch = noise(x >> 2, y >> 2),
          block = noise(x >> 4, y >> 4)
        let shade = 219 + n * 27,
          rough = roughness[tile]
        if (woven) {
          const warp = (x + (y >> 1)) % 6,
            weft = (y + (x >> 2)) % 5
          shade = 168 + (warp < 3 ? 32 : 0) + (weft < 2 ? 19 : 0) + 22 * n + 9 * block
          if (tile === 0) {
            if (x % 38 < 2 || y % 38 < 2) shade -= 15
            const gather = y * 0.21 + 1.6 * Math.sin(x * 0.036 + y * 0.012) + 0.5 * Math.cos(y * 0.159)
            shade += Math.sin(gather) * 15 + Math.cos(x * 0.256 + y * 0.067) * 7 + block * 15 - 9
            if (y > 142) shade -= 12 * noise(x >> 2, y >> 2)
          }
          if (tile === 7) shade += y % 12 < 3 ? -29 : 6
        } else if (tile === 1 || tile === 5) {
          shade = 182 + patch * 25 + n * 31 + 13 * Math.sin(y * 0.19 + 3 * Math.sin(x * 0.09))
        } else if (tile === 3 || tile === 4 || tile === 12) {
          shade = 206 + 19 * n + 12 * block + 10 * noise(x >> 4, y)
          if (noise(x >> 5, y + (x >> 4)) > 0.989) {
            shade += 30
            rough *= 0.65
          }
        } else if (tile === 6) {
          shade = 194 + 44 * Math.cos((y / cellSize) * 4) + n * 3
          const a = x / cellSize,
            b = y / cellSize
          shade = 116 + 109 * Math.sin(b * 3.2) + n * 4
          if (b > 0.23 + a * 0.06 && b < 0.43 && (a * 9) % 1 > 0.12 && Math.abs(b - 0.35) > 0.008) shade = 248
        }
        const i = ((y + (tile >> 2) * cellSize) * side + x + (tile % 4) * cellSize) * 4
        pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = shade
        pixels.data[i + 3] = 255
        channels.data[i] = 255
        channels.data[i + 1] = 255 * rough + (n - 0.5) * 16
        channels.data[i + 2] = metallic[tile] * 255
        channels.data[i + 3] = 255
      }
  }
  color.putImageData(pixels, 0, 0)
  metal.putImageData(channels, 0, 0)
  const reliefContext = relief.getContext() as CanvasRenderingContext2D
  const normals = reliefContext.createImageData(side, side)
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      const i = 4 * (y * side + x)
      const right = x % cellSize === cellSize - 1 ? i : i + 4
      const down = y % cellSize === cellSize - 1 ? i : i + 4 * side
      const tile = Math.floor(y / cellSize) * 4 + Math.floor(x / cellSize)
      const intensity = tile === 6 ? 0.0015 : tile === 3 || tile === 4 ? 0.0031 : 0.008
      const nx = (pixels.data[i] - pixels.data[right]) * intensity,
        ny = (pixels.data[down] - pixels.data[i]) * intensity
      const len = Math.sqrt(nx * nx + ny * ny + 1)
      normals.data[i] = 128 + (127 * nx) / len
      normals.data[i + 1] = 128 + (127 * ny) / len
      normals.data[i + 2] = 128 + 127 / len
      normals.data[i + 3] = 255
    }
  reliefContext.putImageData(normals, 0, 0)
  relief.update()
  relief.gammaSpace = false
  relief.anisotropicFilteringLevel = 4
  function label(tile: number, title: string, sub: string) {
    color.save()
    color.translate((tile % 4) * cellSize, (tile >> 2) * cellSize)
    color.scale(cellSize / 192, cellSize / 192)
    color.fillStyle = '#343b39'
    color.fillRect(6, 7, 180, 178)
    color.strokeStyle = '#a8aa95'
    color.lineWidth = 2
    color.setLineDash([6, 4])
    color.strokeRect(12, 13, 168, 166)
    color.setLineDash([])
    color.fillStyle = '#e2ddc7'
    color.fillRect(24, 33, 56, 5)
    color.font = 'bold 43px sans-serif'
    color.fillText(title, 23, 95, 147)
    color.font = 'bold 17px monospace'
    color.fillText(sub, 24, 124, 145)
    for (let i = 0; i < 31; i++) if (i % 5 !== 1) color.fillRect(25 + i * 4.5, 141, 1 + (i % 3), 15)
    color.restore()
  }
  label(11, 'BS', 'PRINT DIV.')
  label(12, 'TYPE', 'INDEX 04')
  color.save()
  color.translate(cellSize, cellSize * 3)
  color.scale(cellSize / 192, cellSize / 192)
  color.fillStyle = '#e7e1d3'
  color.fillRect(0, 0, 192, 192)
  color.fillStyle = '#283939'
  color.fillRect(0, 0, 192, 49)
  color.font = 'bold 23px sans-serif'
  color.fillStyle = '#fffced'
  color.fillText('DRUKARNIA', 13, 39, 164)
  color.fillStyle = '#25758a'
  color.fillRect(13, 58, 66, 69)
  color.fillStyle = '#add3ce'
  color.beginPath()
  color.arc(46, 83, 15, 0, Math.PI * 2)
  color.fill()
  color.beginPath()
  color.arc(46, 127, 25, Math.PI, 2 * Math.PI)
  color.fill()
  color.fillStyle = '#2d4042'
  color.font = 'bold 32px monospace'
  color.fillText('BS', 98, 88)
  color.font = 'bold 17px sans-serif'
  color.fillText('OBSŁUGA', 88, 115, 91)
  for (let i = 0; i < 34; i++) color.fillRect(13 + i * 5, 137, 1 + ((i * 83) % 5), 29)
  color.fillStyle = '#e97731'
  color.fillRect(0, 177, 192, 15)
  color.restore()
  label(14, 'GR / 7', 'TECH KNIT')
  // Neutral complexion while the optional local file is decoding.
  for (let k = 0; k < 2; k++) {
    color.fillStyle = k ? '#b47a56' : '#d99b7d'
    color.fillRect(k * cellSize, cellSize * 2, cellSize, cellSize)
  }
  albedo.update()
  packed.update()
  packed.gammaSpace = false
  albedo.anisotropicFilteringLevel = packed.anisotropicFilteringLevel = 4
  if (detail) {
    if (!wardrobe) {
      wardrobe = new Image()
      wardrobe.src = '/materials/wardrobe.webp'
    }
    const source = wardrobe
    const apply = () => {
      if (scene.isDisposed || !source.naturalWidth) return
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = cellSize
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!
      const strip = source.naturalWidth / 2
      for (const [tile, sample, contrast, gain] of swatches) {
        ctx.drawImage(
          source,
          (sample % 2) * strip + 4,
          (sample >> 1) * strip + 4,
          strip - 8,
          strip - 8,
          0,
          0,
          cellSize,
          cellSize,
        )
        const field = ctx.getImageData(0, 0, cellSize, cellSize)
        const d = field.data
        const base = (tile % 4) * cellSize,
          top = (tile >> 2) * cellSize
        let mean = 0
        for (let j = 0; j < d.length; j += 4) mean += d[j]
        mean /= cellSize * cellSize
        for (let y = 0; y < cellSize; y++)
          for (let x = 0; x < cellSize; x++) {
            const j = 4 * (y * cellSize + x),
              i = 4 * ((top + y) * side + base + x)
            const delta = (d[j] - mean) * contrast
            // Central differences retain the broad folds and fine stitching.
            const dx = (d[x > 0 ? j - 4 : j] - d[x < cellSize - 1 ? j + 4 : j]) * gain
            const dy = (d[y < cellSize - 1 ? j + 4 * cellSize : j] - d[y > 0 ? j - 4 * cellSize : j]) * gain
            const norm = 127 / Math.hypot(dx, dy, 1)
            normals.data[i] = 128 + dx * norm
            normals.data[i + 1] = 128 + dy * norm
            normals.data[i + 2] = 128 + norm
            const value = (sample === 2 ? 222 : 214) + delta + 0.15 * (pixels.data[i] - 214)
            pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value
            channels.data[i + 1] = Math.min(250, roughness[tile] * 255 - delta * (sample === 2 ? 1.28 : 0.68))
            if (sample === 2 && tile !== surface.polymer)
              channels.data[i + 2] += Math.max(0, delta - 18) * 1.3
          }
        // Dirty rectangles leave the insignia and printed labels intact.
        for (const [c, data] of [
          [color, pixels],
          [metal, channels],
          [reliefContext, normals],
        ] as const)
          c.putImageData(data, 0, 0, base, top, cellSize, cellSize)
      }
      for (const texture of [albedo, packed, relief]) texture.update()
      albedo.name = 'rig-wardrobe'
    }
    if (source.complete) apply()
    else source.addEventListener('load', apply, { once: true })
  }
  // Local studio/window reflection for bare metal and the coated lenses.
  const faces = Array.from({ length: 6 }, (_, face) => {
    const data = new Uint8Array(32 * 32 * 4)
    for (let y = 0; y < 32; y++)
      for (let x = 0; x < 32; x++) {
        const i = 4 * (32 * y + x),
          strip = (face === 0 || face === 4) && y > 5 && y < 15 && x > 3 && x < 28 && x % 8 > 1
        const value = strip ? 197 : face === 2 ? 94 : face === 3 ? 15 : 23 + 32 * (1 - y / 32)
        data[i] = value
        data[i + 1] = value * (strip ? 0.92 : 0.99)
        data[i + 2] = value * (strip ? 0.75 : 1.07)
        data[i + 3] = 255
      }
    return data
  })
  const reflections = new RawCubeTexture(
    scene,
    faces,
    32,
    Constants.TEXTUREFORMAT_RGBA,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
    true,
  )
  reflections.name = 'rig-window-reflection'
  reflections.gammaSpace = false
  const m = new PBRMaterial('rig-woven-leather-coated-alloy', scene)
  m.transparencyMode = PBRMaterial.PBRMATERIAL_OPAQUE
  new Coverage(m)
  m.albedoTexture = albedo
  m.bumpTexture = relief
  m.metallicTexture = packed
  m.metallic = m.roughness = 1
  m.useRoughnessFromMetallicTextureAlpha = false
  m.useRoughnessFromMetallicTextureGreen = true
  m.useMetallnessFromMetallicTextureBlue = true
  m.reflectionTexture = reflections
  m.environmentIntensity = 0.68
  m.maxSimultaneousLights = 3
  materials.set(scene, m)
  return m
}
