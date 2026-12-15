import { printRate } from './machinery.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { randomGenerator } from '../shared/rules.ts'
import type { Art } from './art.ts'

function master(a: Art) {
  // Continuous, two-up print job. A single UV transform moves all visible
  // sheets by the same physical distance, including the curved sections.
  const ink = ['#1b92ad', '#b23a5c', '#d89220', '#252c30']
  const mat = a.texture(
    'rotary press',
    1024,
    (ctx, s) => {
      const rand = randomGenerator(1008)
      ctx.fillStyle = '#cec6af'
      ctx.fillRect(0, 0, s, s)
      for (let i = 0; i < 2; i++) {
        ctx.save()
        ctx.translate(24 + 495 * i, 30)
        ctx.fillStyle = '#20272a'
        ctx.fillRect(0, 0, 480, 5)
        ctx.font = '900 83px "Barlow Condensed",sans-serif'
        ctx.fillText(i ? 'WYDANIE 02' : 'KULTURA', 2, 82)
        ctx.fillRect(0, 96, 480, 4)
        ctx.font = '700 18px Barlow,sans-serif'
        ctx.fillText(i ? 'MIESIĘCZNIK / PROJEKT I RZEMIOSŁO' : 'ŁÓDŹ    •    ARCHITEKTURA I MUZYKA', 6, 125)
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 150, 480, 390)
        ctx.clip()
        ctx.fillStyle = i ? ink[3] : ink[0]
        ctx.fillRect(0, 150, 480, 390)
        ctx.fillStyle = i ? ink[0] : ink[2]
        ctx.beginPath()
        ctx.arc(300, 318, 178, 0, Math.PI * 2)
        ctx.fill()
        for (let j = 0; j < 11; j++) {
          ctx.fillStyle = j % 3 === 0 ? ink[1] : '#262729'
          ctx.fillRect(j * 51 - 48, 430 + Math.cos(j * 0.53) * 103, 45, 345)
          ctx.fillStyle = '#e6d9bb'
          for (let k = 0; k < 8; k++)
            ctx.fillRect(j * 51 - 39, 444 + Math.cos(j * 0.53) * 103 + k * 24, 23, 10)
        }
        ctx.restore()
        ctx.fillStyle = '#20272a'
        ctx.font = '900 42px "Barlow Condensed",sans-serif'
        ctx.fillText(i ? 'Studio / rozmowy' : 'Miasto po godzinach', 0, 595)
        for (let col = 0; col < 3; col++)
          for (let j = 0; j < 27; j++) {
            ctx.fillStyle = j === 0 ? '#152b36' : '#41433e'
            ctx.fillRect(164 * col, 625 + j * 10, j % 9 === 8 ? 64 : 117 + rand() * 35, j === 0 ? 7 : 4)
          }
        for (let j = 0; j < 16; j++) {
          ctx.fillStyle = ink[j % 4]
          ctx.globalAlpha = 0.35 + Math.floor(j / 4) * 0.21
          ctx.fillRect(j * 30, 922, 29, 25)
        }
        ctx.restore()
      }
      const pixels = ctx.getImageData(0, 0, s, s)
      for (let i = 0; i < pixels.data.length; i += 4) {
        const texture = (rand() - 0.5) * 38
        for (let j = 0; j < 3; j++) pixels.data[i + j] += texture
      }
      ctx.putImageData(pixels, 0, 0)
    },
    0.11,
  )
  mat.backFaceCulling = false
  const texture = mat.diffuseTexture as Texture
  texture.anisotropicFilteringLevel = 8
  texture.wrapV = Texture.WRAP_ADDRESSMODE
  return mat
}

export function printLine(a: Art) {
  const stock = master(a)
  const paper = stock.diffuseTexture as Texture
  const steel = a.mat('steel'),
    brushed = a.mat('aluminium'),
    casework = a.mat('cabinet'),
    black = '#141b20',
    rail = '#e39f27'
  function cassette(x: number, y: number, z: number, width: number, h: number, side: number) {
    const part = (
      material: Parameters<Art['box']>[0],
      u: number,
      v: number,
      t: number,
      w: number,
      height: number,
      depth: number,
    ) => a.box(material, x + u, y + v, z + side * t, w, height, depth)
    const span = width * 0.69,
      radius = 0.159,
      axis = -0.112
    const spool = (v: number, t: number, r: number, length: number, material: typeof steel | string) => {
      const m = CreateCylinder(
        'offset roller',
        { height: length, diameter: 2 * r, tessellation: 32 },
        a.scene,
      )
      m.rotation.z = Math.PI * 0.5
      m.position.set(x, y + v, z + side * t)
      m.material = typeof material === 'string' ? a.mat(material) : material
      return m
    }
    part(black, 0, 0, -0.335, width, h - 0.27, 0.046)
    for (const dir of [-1, 1]) {
      const u = dir * (width * 0.5 - 0.105)
      part(steel, u, 0, -0.087, 0.206, h - 0.31, 0.454)
      part(brushed, u, 0, 0.148, 0.096, h - 0.43, 0.025)
      part(casework, 0, dir * (h * 0.25 + 0.28), -0.05, width - 0.29, h * 0.5 - 0.77, 0.32)
      part('#32454a', 0, dir * 0.681, 0.095, width - 0.24, 0.08, 0.105)
      part(steel, dir * (span * 0.5 + 0.075), 0, axis, 0.08, 1.14, 0.36)
      spool(dir * 0.356, axis, 0.151, width - 0.24, brushed)
      spool(dir * 0.356, axis, 0.162, span - 0.001, black)
      spool(dir * 0.554, axis + 0.125, 0.061, width - 0.28, brushed)
      for (const row of [-1, 1]) {
        part('#29383a', u, row * 0.353, 0.17, 0.14, 0.245, 0.072)
        part(rail, u, row * 0.353, 0.213, 0.077, 0.092, 0.028)
        part(brushed, u, row * 0.353, 0.231, 0.031, 0.042, 0.016)
      }
    }
    part('#fff2cd', 0, 0.625, 0.098, span + 0.16, 0.018, 0.036)
    part(rail, 0, -0.596, 0.165, width - 0.28, 0.043, 0.058)
    for (const q of [-1, 1]) part(rail, q * width * 0.397, -0.48, 0.165, 0.035, 0.25, 0.058)
    // Arc length around both .165 m rollers keeps lettering and paper speed
    // continuous. Normals follow the curved stock, even at grazing angles.
    const geom = new VertexData()
    const pos: number[] = [],
      normals: number[] = [],
      uv: number[] = [],
      indices: number[] = []
    let dist = 0,
      prevV = 0,
      prevT = 0
    const phase = Math.abs(x * 1.713 + z * 0.331) % 1
    const row = (v: number, t: number, ny: number, nz: number) => {
      const base = pos.length / 3
      if (base) dist += Math.hypot(v - prevV, t - prevT)
      prevV = v
      prevT = t
      for (const k of [-1, 1]) {
        pos.push(x - side * span * 0.5 * k, y + v, z + side * t)
        normals.push(0, ny, side * nz)
        uv.push((k + 1) / 2, 1 - dist / 1.26 + phase)
      }
      if (base > 0) indices.push(base - 2, base, base - 1, base - 1, base, base + 1)
    }
    for (const top of [1, -1]) {
      for (let j = 0; j <= 16; j++) {
        const angle = ((top > 0 ? 16 - j : -j) * Math.PI) / 16
        const sn = Math.sin(angle),
          cs = Math.cos(angle)
        row(top * 0.356 + sn * (radius + 0.008), axis + cs * (radius + 0.008), sn, cs)
      }
    }
    geom.positions = pos
    geom.normals = normals
    geom.uvs = uv
    geom.indices = indices
    const sheet = new Mesh('newsprint', a.scene)
    geom.applyToMesh(sheet)
    sheet.material = stock
  }
  return {
    cassette,
    advance(seconds: number) {
      paper.vOffset = (seconds * printRate) % 1
    },
  }
}
