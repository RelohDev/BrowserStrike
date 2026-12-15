import type { Art } from './art.ts'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { randomGenerator } from '../shared/rules.ts'

// One print run for all waybills. All front and back faces share the same
// texture and material after the static meshes have been merged.
export function waybills(a: Art) {
  const stock = a.texture('waybills', 1024, (ctx, size) => {
    const inks = ['#197b92', '#a83450', '#ca8a1f', '#272b2c']
    const shade = ['#edead7', '#dad6bf', '#e5ddcb', '#dfcda0']
    const rand = randomGenerator(1701)
    ctx.fillStyle = shade[1]
    ctx.fillRect(0, 0, size, size)
    for (let n = 0; n < 8; n++) {
      const ink = inks[n % 4]
      ctx.save()
      ctx.translate((n % 2) * 512, Math.floor(n / 2) * 256)
      ctx.fillStyle = shade[(n + Math.floor(n / 3)) % 4]
      ctx.fillRect(0, 0, 512, 256)
      ctx.fillStyle = ink
      ctx.fillRect(0, 0, 512, 48)
      ctx.fillStyle = '#fffbec'
      ctx.font = 'bold 30px "Barlow Condensed",sans-serif'
      ctx.fillText(n % 2 === 0 ? 'DRUKARNIA   /   PAPIER' : 'DRUKARNIA   /   OFFSET', 22, 37)
      ctx.fillText('WZ  ' + (n + 14), 412, 37)
      ctx.fillStyle = '#27272b'
      ctx.font = 'bold 92px "Barlow Condensed",sans-serif'
      ctx.fillText(
        ['KRK', 'WRO', 'GDN', 'POZ', 'WAW', 'KTW', 'LOD', 'LUB'][n] +
          ' ' +
          (n * 13 + 2).toString().padStart(2, '0'),
        20,
        135,
      )
      ctx.font = 'bold 22px Barlow,sans-serif'
      ctx.fillText('ARKUSZE   /   ' + [100, 120, 190, 230][n % 4] + ' g   •   700 × 1000', 23, 166)
      ctx.fillStyle = ink
      ctx.fillRect(371, 63, 118, 100)
      ctx.fillStyle = '#fffcde'
      ctx.font = 'bold 79px "Barlow Condensed",sans-serif'
      ctx.fillText(['C', 'M', 'Y', 'K'][n % 4], 411, 141)
      ctx.fillStyle = '#303131'
      for (let x = 23; x < 483;) {
        const w = 2 + 5 * rand()
        ctx.fillRect(x, 182, w, 51)
        x += w + 1 + rand() * 5
      }
      ctx.restore()
    }
    const pixels = ctx.getImageData(0, 0, size, size)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (rand() - 0.5) * 36
      for (let j = 0; j < 3; j++) pixels.data[i + j] += noise
    }
    ctx.putImageData(pixels, 0, 0)
  })
  stock.diffuseTexture!.anisotropicFilteringLevel = 8
  return (n: number, x: number, y: number, z: number, width: number, yaw: number, tilt: number) => {
    const board = a.box(stock, x, y, z, width, width * 0.5, 0.005)
    board.rotation.set(0, yaw, tilt)
    const uv = board.getVerticesData('uv')!
    for (let k = 0; k < uv.length; k += 2) {
      const u = k < 8 ? 1 - uv[k] : uv[k],
        v = k < 8 ? 1 - uv[k + 1] : uv[k + 1]
      uv[k] = ((n % 2) + 0.012 + 0.976 * u) * 0.5
      uv[k + 1] = (3 - Math.floor(n / 2) + 0.018 + 0.964 * v) * 0.25
    }
    board.setVerticesData('uv', uv)
  }
}

// Preserve orientations on printed cartons. Alternate diagonal braces on
// wooden cases, and vary their stain independently per stack and face.
export function finishCase(mesh: Mesh, seed: number, wrapped: boolean) {
  const rand = randomGenerator(seed)
  const tint = new Float32Array(mesh.getTotalVertices() * 4)
  const uv = mesh.getVerticesData('uv')!
  const brightness = 0.69 + 0.39 * rand()
  const warm = wrapped ? 0.01 : rand() * 0.125
  for (let i = 0; i < mesh.getTotalVertices(); i += 4) {
    const value = brightness * (0.94 + 0.08 * rand())
    const flip = !wrapped && rand() < 0.5
    for (let k = i; k < i + 4; k++) {
      if (flip) uv[k * 2] = 1 - uv[k * 2]
      tint.set([value * (1 + warm), value, value * (1 - warm), 1], k * 4)
    }
  }
  mesh.setVerticesData('uv', uv)
  mesh.setVerticesData('color', tint)
}
