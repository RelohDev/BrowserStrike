import type { Art } from './art.ts'
import { randomGenerator } from '../shared/rules.ts'

// Four two-ink festival posters in a common paper atlas. Work at B-series
// proportions, then pack the quadrants to leave a bleed at mip boundaries.
export function posters(art: Art) {
  const mat = art.texture('festival proofs', 2048, (c, s) => {
    const rand = randomGenerator(3196)
    const ink = '#182331',
      paper = '#e0d1b3',
      red = '#c74930',
      cream = '#f2e3bf',
      cyan = '#269eab'
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const disc = (color: string, x: number, y: number, r: number) => {
      c.beginPath()
      c.arc(x, y, r, 0, Math.PI * 2)
      c.fillStyle = color
      c.fill()
    }
    const type = (text: string, color: string, x: number, y: number, size: number, width: number) => {
      c.fillStyle = color
      c.font = '700 ' + size + 'px "Barlow Condensed",sans-serif'
      c.fillText(text, x, y, width)
    }
    const poly = (color: string, ...xy: number[]) => {
      c.beginPath()
      c.moveTo(xy[0], xy[1])
      for (let i = 2; i < xy.length; i += 2) c.lineTo(xy[i], xy[i + 1])
      c.closePath()
      c.fillStyle = color
      c.fill()
    }
    for (let id = 0; id < 4; id++) {
      c.save()
      c.translate((id % 2) * 1024, Math.floor(id / 2) * 1024)
      c.scale(1024 / 704, 1)
      c.beginPath()
      c.rect(0, 0, 704, 1024)
      c.clip()
      rect(paper, 0, 0, 704, 1024)
      if (id === 0) {
        // Keyboard cutting into a setting sun.
        rect(red, 14, 14, 676, 934)
        type('NOC JAZZU', cream, 36, 167, 151, 624)
        type('ŁÓDŹ    •    SCENA DRUKARNI', ink, 44, 228, 48, 609)
        disc(ink, 352, 567, 292)
        for (let r = 282; r >= 133; r -= 11) {
          c.strokeStyle = '#44404a'
          c.lineWidth = 2
          c.beginPath()
          c.arc(352, 567, r, 0.49, 5.73)
          c.stroke()
        }
        disc(cream, 352, 567, 123)
        disc(red, 352, 567, 24)
        c.save()
        c.translate(352, 567)
        c.rotate(-0.27)
        for (let i = -4; i <= 4; i++) {
          const x = i * 58
          rect(cream, x - 24, 98 + 29 * Math.cos(i), 49, 459)
          if (![-4, 0, 3].includes(i)) rect(ink, x - 42, 100, 29, 148)
        }
        c.restore()
        rect(ink, 0, 949, 704, 75)
        type('23 VI     •     KONCERTY DO ŚWITU', cream, 42, 998, 41, 620)
      } else if (id === 1) {
        rect('#d5b53a', 12, 12, 680, 1000)
        type('FORMA', ink, 38, 217, 248, 620)
        type('PAPIER  /  TYPOGRAFIA', ink, 45, 272, 48, 595)
        // Folds of a loose folio.
        for (let i = 6; i >= 0; i--) {
          const a = 318 + i * 68,
            u = 540 - i * 16
          poly(i % 2 ? ink : '#295568', 72, a + 67, 351, a, u + 85, a + 43, 351, a + 115)
          poly(i % 2 ? cream : red, 351, a + 115, 351, a + 17, u + 85, a + 43, 610, a + 123)
          poly(paper, 72, a + 67, 351, a + 115, 351, a + 128, 72, a + 80)
        }
        type('WYSTAWA', ink, 46, 930, 81, 455)
        type('MAJ', red, 482, 930, 84, 175)
        type('PRACOWNIE GRAFIKI     •     ŁÓDŹ', ink, 46, 981, 38, 615)
      } else if (id === 2) {
        rect('#1f405c', 12, 12, 680, 1000)
        type('MIASTO', cream, 38, 178, 188, 628)
        type('PO GODZINACH', cyan, 41, 284, 123, 620)
        disc('#e59642', 429, 548, 213)
        for (let j = 0; j < 3; j++) {
          const y = 664 + j * 89
          for (let i = 0; i < 5; i++) {
            const x = -51 + 176 * i - j * 32
            poly([cyan, '#255073', ink][j], x, y, x + 176, y - 122, x + 176, y + 92, x, y + 92)
            for (let k = 0; k < 6; k++) rect(rand() > 0.74 ? cream : ink, x + 35 + k * 20, y - 12, 13, 35)
          }
        }
        for (const [x, y] of [
          [106, 371],
          [192, 446],
          [520, 539],
        ]) {
          poly(ink, x, y, x + 24, y, x + 46, 891, x - 19, 891)
          rect(red, x - 7, y, 38, 12)
          for (let k = 0; k < 5; k++) rect('#e59642', x - 3 - k, 55 * k + y + 28, 7, 36)
        }
        rect(ink, 0, 909, 704, 115)
        type('WIECZÓR FOTOGRAFII', cream, 46, 979, 61, 608)
      } else {
        // Flower printed out of register in red and blue.
        for (let k = 0; k < 13; k++) {
          c.save()
          c.translate(352, 369)
          c.rotate((k * Math.PI * 2) / 13)
          c.beginPath()
          c.ellipse(6, 150, 58, 158, 0.18, 0, 2 * Math.PI)
          c.fillStyle = k % 2 ? red : cyan
          c.fill()
          poly(ink, 6, 6, 35, 115, -14, 269, -9, 59)
          c.restore()
        }
        disc(ink, 352, 369, 106)
        disc(paper, 352, 369, 73)
        disc(red, 352, 369, 41)
        type('BARWA', ink, 24, 899, 251, 651)
        rect(red, 37, 918, 630, 12)
        type('III BIENNALE PLAKATU', ink, 38, 983, 51, 524)
        type('ŁÓDŹ', red, 563, 983, 45, 107)
      }
      // Torn fibre flecks, roller streaks and a folded edge.
      for (let j = 0; j < 10000; j++) {
        c.globalAlpha = rand() ** 3 * 0.49
        rect(j % 2 ? cream : ink, rand() * 704, rand() * 1024, 0.44 + rand() * 2.9, 0.45 + rand() * 3.5)
      }
      for (let k = 0; k < 157; k++) {
        c.globalAlpha = 0.014 + rand() * 0.054
        rect(k % 2 ? ink : paper, rand() * 704, 0, 0.7 + rand() * 7, 1024)
      }
      for (let j = 0; j < 10; j++) {
        c.globalAlpha = 0.024 + (0.037 * j) / 10
        rect(ink, 0, j * 7, 704, 77 - 7 * j)
      }
      c.globalAlpha = 0.2
      rect(cream, 0, 511, 704, 2)
      rect(ink, 0, 513, 704, 1)
      rect(cream, 351, 0, 2, 1024)
      rect(ink, 353, 0, 1, 1024)
      c.restore()
    }
    const data = c.getImageData(0, 0, s, s),
      a = data.data
    for (let i = 0; i < a.length; i += 4) {
      const n = (rand() - 0.5) * 36
      a[i] += n
      a[i + 1] += n
      a[i + 2] += n
    }
    c.putImageData(data, 0, 0)
  })
  mat.diffuseTexture!.anisotropicFilteringLevel = 8
  return mat
}
