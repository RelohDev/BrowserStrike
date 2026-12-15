import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { randomGenerator } from '../shared/rules.ts'
import type { Art } from './art.ts'

export function yardPaint(a: Art, night: boolean) {
  const rnd = randomGenerator(422)
  function grit(c: CanvasRenderingContext2D, s: number, n: number) {
    for (let i = 0; i < n; i++) {
      c.fillStyle = rnd() > 0.5 ? '#120f0b20' : '#f9eee118'
      c.fillRect(rnd() * s, rnd() * s, 1 + rnd() * 3, 1 + rnd() * 4)
    }
  }
  const concrete = a.mat('port slab')
  const texture = (concrete.diffuseTexture = new Texture('/materials/slab.webp', a.scene))
  texture.anisotropicFilteringLevel = 8
  const boxes = a.mat('pallet')
  const crate = (boxes.diffuseTexture = new Texture('/materials/freight.webp', a.scene))
  crate.uScale = crate.vScale = 0.482
  crate.uOffset = crate.vOffset = 0.009
  const cargo = a.texture('corrugation', 512, (c, s) => {
    c.fillStyle = '#eee'
    c.fillRect(0, 0, s, s)
    for (let j = 0; j < 32; j++) {
      const x = j * 16
      const g = c.createLinearGradient(x, 0, x + 16, 0)
      for (const [k, col] of [
        [0, '#9b9b9b'],
        [0.18, '#888'],
        [0.22, '#fff'],
        [0.34, '#eee'],
        [0.69, '#eaeaea'],
        [0.78, '#797979'],
        [1, '#aaa'],
      ] as const)
        g.addColorStop(k, col)
      c.fillStyle = g
      c.fillRect(x, 0, 16, s)
      c.fillStyle = '#45251524'
      c.fillRect(x + 11, 0, 2, rnd() * 200)
    }
    const shade = c.createLinearGradient(0, 0, 0, s)
    shade.addColorStop(0, '#17131ad0')
    shade.addColorStop(0.06, '#1110')
    shade.addColorStop(0.8, '#1110')
    shade.addColorStop(1, '#31180a95')
    c.fillStyle = shade
    c.fillRect(0, 0, s, s)
    c.save()
    c.scale(1, 3.8)
    c.fillStyle = '#ffffffb0'
    c.font = '900 57px sans-serif'
    c.fillText('N O R D', 60, 87)
    c.fillStyle = '#fffa'
    c.font = 'bold 9px monospace'
    c.fillText('PN / E-04   102', 389, 28)
    c.fillRect(420, 95, 30, 17)
    c.restore()
    grit(c, s, 12000)
  })
  const doors = a.texture('locking bars', 256, (c, s) => {
    c.fillStyle = '#aaa'
    c.fillRect(0, 0, s, s)
    for (let i = 0; i < 2; i++) {
      c.fillStyle = '#494949'
      c.fillRect(i * 128 + 3, 4, 122, 248)
      c.fillStyle = '#ddd'
      c.fillRect(i * 128 + 6, 7, 116, 242)
      for (let j = 0; j < 4; j++) {
        c.fillStyle = '#999'
        c.fillRect(i * 128 + 12, j * 60 + 17, 104, 38)
        c.fillStyle = '#eee'
        c.fillRect(i * 128 + 14, j * 60 + 21, 100, 33)
      }
    }
    for (const x of [25, 100, 156, 231]) {
      c.fillStyle = '#454545'
      c.fillRect(x - 4, 0, 9, s)
      c.fillStyle = '#eee'
      c.fillRect(x - 3, 0, 4, s)
      for (const y of [26, 101, 176, 232]) c.fillRect(x - 7, y, 14, 7)
    }
    c.fillStyle = '#424242'
    c.font = 'bold 10px monospace'
    c.fillText('ST 4210', 172, 35)
    c.fillText('MAX 30T', 172, 52)
    grit(c, s, 4200)
  })
  const ramp = a.texture('traction strips', 256, (c, s) => {
    c.fillStyle = '#5e676a'
    c.fillRect(0, 0, s, s)
    for (let y = 0; y < s; y += 8)
      for (let x = 0; x < s; x += 8) {
        c.fillStyle = '#1f2b34'
        c.fillRect(x, y, 5, 4)
        c.fillStyle = '#95a2a3'
        c.fillRect(x, y + 5, 5, 1)
      }
    grit(c, s, 3000)
  })
  const signs = [
    'A',
    'B',
    '01',
    '02',
    '03',
    '04',
    'NORD',
    '←  A      B  →',
    '←  B      A  →',
    'C   /   CŁO',
    'P   /   PRZEŁADUNEK',
  ].map((t, i) =>
    a.texture(
      'quay ' + i,
      512,
      (c, s) => {
        c.fillStyle = i === 0 ? '#006a95' : i === 1 ? '#d35c22' : '#132d40'
        c.fillRect(0, 0, s, s)
        c.strokeStyle = '#eee8d1'
        c.lineWidth = 7
        c.strokeRect(12, 12, 488, 488)
        c.fillStyle = '#f9f0d7'
        c.textAlign = 'center'
        if (i < 6) {
          c.font = '900 350px sans-serif'
          c.fillText(t, 256, 353, 418)
          c.font = 'bold 40px monospace'
          c.fillText(i < 2 ? 'S T R E F A' : 'T E R M I N A L', 256, 455, 420)
        } else {
          c.scale(1, 4.2)
          c.font = '900 96px sans-serif'
          c.fillText(t, 256, 95, 459)
        }
        grit(c, s, 8000)
      },
      night ? 0.48 : 0.045,
    ),
  )
  const glass = a.texture(
    'tempered glass',
    512,
    (c, s) => {
      const g = c.createLinearGradient(0, 0, 115, 512)
      g.addColorStop(0, '#aed8e78a')
      g.addColorStop(0.61, '#5eabc456')
      g.addColorStop(1, '#053c518a')
      c.fillStyle = g
      c.fillRect(0, 0, s, s)
      c.strokeStyle = '#c1ffffba'
      c.lineWidth = 6
      c.strokeRect(2, 2, 508, 508)
      c.fillStyle = '#d5fbffba'
      for (let i = 0; i < 17; i++) c.fillRect(12 + 30 * i, 272, 18, 8)
      c.fillStyle = '#f7c758eb'
      c.fillRect(226, 223, 60, 8)
      c.fillRect(226, 241, 60, 8)
      c.save()
      c.transform(1, 0, -0.52, 1, 0, 0)
      c.fillStyle = '#ffffff27'
      c.fillRect(361, 0, 16, s)
      c.fillRect(389, 0, 88, s)
      c.restore()
      grit(c, s, 3000)
    },
    night ? 0.35 : 0.07,
  )
  glass.diffuseTexture!.hasAlpha = true
  glass.useAlphaFromDiffuseTexture = true
  glass.alpha = 0.98
  const pool = a.texture(
    'apron light',
    128,
    (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 1, s / 2, s / 2, s / 2)
      g.addColorStop(0, '#ffecbd70')
      g.addColorStop(1, '#ffda8100')
      c.fillStyle = g
      c.fillRect(0, 0, s, s)
    },
    1,
  )
  pool.diffuseTexture!.hasAlpha = true
  pool.useAlphaFromDiffuseTexture = true
  pool.disableLighting = true
  return { concrete, boxes, cargo, doors, ramp, signs, glass, pool }
}
