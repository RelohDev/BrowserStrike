import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { randomGenerator } from '../shared/rules.ts'

// A rolled chequer plate and its folded vertical return occupy separate
// strips in one material. V=0 is the first row uploaded to the GPU.
const w = 1024,
  h = 256
let plate: ImageData[] | undefined
function roll(ctx: CanvasRenderingContext2D) {
  if (plate) return plate
  const rng = randomGenerator(0xf796)
  const colour = ctx.createImageData(w, h),
    normal = ctx.createImageData(w, h),
    orm = ctx.createImageData(w, h)
  const height = new Float32Array(w * h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = i * 4,
        tread = y < 128
      const u = (x % 16) - 7.5,
        v = (y % 16) - 7.5
      const sign = ((x >> 4) + (y >> 4)) % 2 === 0 ? 1 : -1
      const a = (u + sign * v) * 0.7071,
        b = (v - sign * u) * 0.7071
      const rise = tread ? Math.max(0, Math.min(1, 1.3 - (a * a * 0.013 + b * b * 0.29))) : 0
      const patina =
        0.45 * Math.sin(x * 0.067 + y * 0.084) +
        0.34 * Math.sin(x * 0.163 - y * 0.26) +
        0.21 * Math.sin(0.033 * x - 0.37 * y)
      const dust = rng() - 0.5
      const polish = rise * (0.5 + 0.32 * patina + 0.18 * dust)
      const seam = tread ? Math.min(1, Math.min(y, 127 - y) / 11) : 1
      const light = (tread ? 63 + seam * 22 : 63) + patina * 11 + dust * 16 + polish * 59
      const oxide = Math.max(0, patina + dust * 0.71 - 0.58)
      height[i] = rise * 0.66 + dust * 0.09 + 0.044 * patina
      colour.data[j] = light + oxide * 52
      colour.data[j + 1] = light + 8 - oxide * 7
      colour.data[j + 2] = light + 11 - oxide * 28
      orm.data[j] = 255
      orm.data[j + 1] = 206 + 31 * dust - 77 * polish
      orm.data[j + 2] = 239 - oxide * 136
      orm.data[j + 3] = normal.data[j + 3] = colour.data[j + 3] = 255
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x,
        j = i * 4
      const dx = height[y * w + ((x + w - 1) % w)] - height[y * w + ((x + 1) % w)]
      const dy = height[Math.max(0, i - w)] - height[Math.min(height.length - 1, i + w)]
      const n = 126 / Math.sqrt(1 + dx * dx + dy * dy)
      normal.data[j] = 128 + n * dx
      normal.data[j + 1] = 128 + n * dy
      normal.data[j + 2] = 128 + n
    }
  return (plate = [colour, normal, orm])
}
export function chequer(scene: Scene) {
  const make = (name: string, index: number) => {
    const map = new DynamicTexture(name, { width: w, height: h }, scene, true)
    const ctx = map.getContext() as CanvasRenderingContext2D
    ctx.putImageData(roll(ctx)[index], 0, 0)
    map.wrapU = DynamicTexture.WRAP_ADDRESSMODE
    map.gammaSpace = index === 0
    map.anisotropicFilteringLevel = 8
    map.update(false)
    return map
  }
  return { base: make('checker plate', 0), bump: make('checker relief', 1), rough: make('checker polish', 2) }
}
export function stepUV(m: Mesh, rise: number) {
  const p = m.getVerticesData('position')!,
    n = m.getVerticesData('normal')!,
    uv = m.getVerticesData('uv')!
  const phase = (rise * 1.713) % 1
  for (let j = 0; j < p.length; j += 3) {
    const k = (j / 3) * 2
    uv[k] = phase + 0.5 + (Math.abs(n[j]) > 0.5 ? p[j + 2] : p[j]) / 3.55
    // Sampling the middle of the folded flange on side faces avoids
    // stretching the diamond pattern over the entire height of the step.
    uv[k + 1] = n[j + 1] > 0.5 ? 0.25 + p[j + 2] * 1.116 : 0.75 + p[j + 1] * (0.423 / rise)
  }
  m.setVerticesData('uv', uv)
}
