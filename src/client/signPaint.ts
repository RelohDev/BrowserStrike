import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'
import { randomGenerator } from '../shared/rules.ts'
import { rigMaterial } from './rigSurface.ts'
import { signs, type Mark, type Panel } from './suspension.ts'

const ivory = '#fff4d8'
export const marks = Object.keys(signs) as Mark[]
const symbols: Record<Mark, string> = {
  press: 'M30 61V14H128V61 M41 120H11V61H147V120H117 M36 140V100H122V140Z M54 119H101 M123 80H125',
  office: 'M18 94V12H142V94Z M80 94V124 M48 125H112 M12 147H148',
  link: 'M8 104H152 M31 140V42H47V140 M113 140V42H129V140 M11 73L31 52 M47 52Q80 97 113 52 M129 52L149 73 M80 77V104',
  dispatch:
    'M12 108V33H98V108 M109 57H128L149 84V108H142 M77 108H103 M59 108H46 M17 108H12 M114 81H145 M46 118A15 15 0 1 1 16 118A15 15 0 1 1 46 118M140 118A15 15 0 1 1 110 118A15 15 0 1 1 140 118',
  store:
    'M8 114V64H66V114Z M94 114V64H152V114Z M53 62V12H109V62 M7 138H153 M21 138V150 M138 138V150 M80 17V30 M37 70V84 M121 70V84',
  west: 'M80 16L142 41V83Q142 120 80 146Q18 120 18 83V41Z M80 58L115 83 M80 58L45 83 M80 91L100 105 M80 91L60 105',
  east: 'M80 16L142 41V83Q142 120 80 146Q18 120 18 83V41Z M80 52V110 M51 81H109',
}
function paint(c: CanvasRenderingContext2D, mark: Mark, width: number, row: number) {
  const [name, base] = signs[mark]
  const w = Math.round(width * 250)
  const rand = randomGenerator(72016 + row)
  c.save()
  c.translate(0, row * 256)
  c.scale(2048 / w, 1)
  c.fillStyle = base
  c.fillRect(0, 0, w, 256)
  c.fillStyle = ivory
  c.fillRect(28, 24, 199, 208)
  c.fillRect(246, 24, 4, 208)
  c.save()
  c.translate(48, 48)
  c.strokeStyle = base
  c.lineWidth = 11
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.stroke(new Path2D(symbols[mark]))
  c.restore()
  c.textBaseline = 'alphabetic'
  c.font = '700 183px "Barlow Condensed", sans-serif'
  const metrics = c.measureText(name)
  c.save()
  c.translate((w + 226) * 0.5, 128)
  c.scale(
    (w - 360) / metrics.width,
    143 / (metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent),
  )
  c.textAlign = 'center'
  c.fillText(name, 0, (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) * 0.5)
  c.restore()
  c.strokeStyle = 'rgba(255,244,218,.77)'
  c.lineWidth = 3
  c.strokeRect(14, 12, w - 28, 232)
  // Enamel with oxidised edge chips, a roller grain, tiny impacts and drip
  // streaks under the seam. The same UVs are used on both sides.
  c.beginPath()
  c.rect(0, 0, w, 256)
  c.clip()
  for (let i = 0; i < 420; i++) {
    const x = rand() * w,
      y = rand() * 256
    c.fillStyle = rand() < 0.52 ? 'rgba(234,209,187,.09)' : 'rgba(16,25,29,.12)'
    c.fillRect(x, y, rand() * 0.9 + 0.35, 4 + rand() ** 4 * 74)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 450; i++) {
      const len = 2 + rand() ** 4 * 14
      c.fillStyle = rand() < 0.7 ? 'rgba(53,29,18,.66)' : 'rgba(213,187,154,.64)'
      c.fillRect(rand() * w, 128 + s * (126 - rand() ** 5 * 17), len, s * (1 + rand() * 2))
    }
  }
  for (let i = 0; i < 5000; i++) {
    c.fillStyle = rand() < 0.5 ? 'rgba(5,16,19,.14)' : 'rgba(235,229,219,.1)'
    c.fillRect(rand() * w, rand() * 256, 0.5 + rand() * 1.5, rand() ** 3 * 3 + 0.4)
  }
  const shade = c.createLinearGradient(0, 0, 0, 256)
  for (const [v, a] of [
    [0, 0.76],
    [0.04, 0.26],
    [0.14, 0.04],
    [0.5, 0],
    [0.88, 0.085],
    [0.96, 0.29],
    [1, 0.85],
  ]) {
    shade.addColorStop(v, 'rgba(11,14,18,' + a + ')')
  }
  c.fillStyle = shade
  c.fillRect(0, 0, w, 256)
  c.restore()
}

// A single atlas provides seven 2K panels. The last row carries the metal
// and lens samples. Only the lettering and lamp diffuse light in darkness.
export function enamel(scene: Scene, boards: Panel[], night: boolean) {
  const sheet = new DynamicTexture('enamel wayfinding', 2048, scene, true)
  const c = sheet.getContext() as CanvasRenderingContext2D
  c.fillStyle = '#ffffff'
  c.fillRect(0, 0, 2048, 2048)
  for (const board of new Map(boards.map((b) => [b.mark, b])).values())
    paint(c, board.mark, board.width, marks.indexOf(board.mark))
  sheet.update()
  sheet.anisotropicFilteringLevel = 8
  const glow = new DynamicTexture('opal lightbox', 512, scene, true)
  const light = glow.getContext() as CanvasRenderingContext2D
  light.drawImage(c.canvas, 0, 0, 512, 512)
  const d = light.getImageData(0, 0, 512, 448)
  for (let i = 0; i < d.data.length; i += 4) {
    const k = Math.max(0, (d.data[i + 1] - 90) / 170)
    for (let j = 0; j < 3; j++) d.data[i + j] *= k * k * 0.44
  }
  light.putImageData(d, 0, 0)
  light.fillStyle = '#000'
  light.fillRect(0, 448, 512, 64)
  light.fillStyle = '#ffedcd'
  light.fillRect(320, 448, 192, 64)
  glow.update()
  const m = new PBRMaterial('fired enamel', scene)
  m.albedoTexture = sheet
  m.metallic = 0.23
  m.roughness = 0.51
  m.reflectionTexture = rigMaterial(scene).reflectionTexture
  m.directIntensity = 1.5
  m.environmentIntensity = 0.57
  m.emissiveTexture = glow
  m.emissiveColor = new Color3(1, 0.96, 0.88).scale(night ? 1.54 : 0.24)
  return m
}
