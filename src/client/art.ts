import { printPosition, top, type Hanger } from './broadside.ts'
import { drape } from './drape.ts'
import { highWindows } from './clerestory.ts'
import type { Body } from '../shared/rules.ts'
import { overhead, signs } from './suspension.ts'
import { hanger, wayfinding } from './signage.ts'
import { consoleScreen, desk, veneer } from './workbench.ts'
import { stepLights, stepRise, stepRun, markerHeight } from './stepLights.ts'
import { stepUV } from './tread.ts'
import { brickUV } from './masonry.ts'
import { outlets } from './air.ts'
import { housing, ventilator } from './ventilator.ts'
import { grid } from './panel.ts'
import { concrete } from './concrete.ts'
import { printLine } from './press.ts'
import { waybills, finishCase } from './freight.ts'
import { finishFactory } from './factory.ts'
import { Scene } from '@babylonjs/core/scene'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { randomGenerator } from '../shared/rules.ts'
import type { Level, Vec } from '../shared/level.ts'

type Material = string | StandardMaterial
export const orange = '#f26720',
  dark = '#20252a',
  iron = '#394149',
  edge = '#505860',
  rubber = '#111419',
  bone = '#ddd7be'
export const rgb = (hex: string) => Color3.FromHexString(hex)
export class Art {
  scene: Scene
  materials = new Map<string, StandardMaterial>()
  constructor(scene: Scene) {
    this.scene = scene
  }
  mat(name: string, glow = 0) {
    if (this.materials.has(name)) return this.materials.get(name)!
    const m = new StandardMaterial(name, this.scene)
    const base = rgb(name.startsWith('#') ? name : '#ffffff')
    m.diffuseColor = base
    m.emissiveColor = base.scale(glow)
    m.specularColor = new Color3(0.095, 0.095, 0.095)
    m.specularPower = 34
    this.materials.set(name, m)
    return m
  }
  texture(name: string, size: number, draw: (c: CanvasRenderingContext2D, s: number) => void, glow = 0) {
    if (this.materials.has(name)) return this.materials.get(name)!
    const tex = new DynamicTexture(name, size, this.scene, true)
    draw(tex.getContext() as CanvasRenderingContext2D, size)
    tex.update()
    const m = this.mat(name)
    m.diffuseTexture = tex
    if (glow) {
      m.emissiveTexture = tex
      m.emissiveColor = new Color3(glow, glow, glow)
    }
    return m
  }
  group(parent?: TransformNode, x = 0, y = 0, z = 0) {
    const g = new TransformNode('rig', this.scene)
    g.parent = parent ?? null
    g.position.set(x, y, z)
    return g
  }
  shape(
    t: 'box' | 'ball' | 'tube',
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent?: TransformNode,
  ) {
    const m =
      t === 'box'
        ? CreateBox('panel', { width: w, height: h, depth: d }, this.scene)
        : t === 'ball'
          ? CreateSphere('shell', { diameterX: w, diameterY: h, diameterZ: d, segments: 7 }, this.scene)
          : CreateCylinder('tube', { height: h, diameter: w, tessellation: 12 }, this.scene)
    m.position.set(x, y, z)
    m.isPickable = false
    if (parent) m.parent = parent
    m.material = typeof mat === 'string' ? this.mat(mat) : mat
    return m
  }
  box(
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent?: TransformNode,
  ) {
    return this.shape('box', mat, x, y, z, w, h, d, parent)
  }
  ball(
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    parent?: TransformNode,
  ) {
    return this.shape('ball', mat, x, y, z, w, h, d, parent)
  }
  tube(mat: Material, x: number, y: number, z: number, w: number, h: number, parent?: TransformNode) {
    return this.shape('tube', mat, x, y, z, w, h, w, parent)
  }
  beam(
    mat: Material,
    x: number,
    y: number,
    z: number,
    x2: number,
    y2: number,
    z2: number,
    width: number,
    parent?: TransformNode,
  ) {
    const dir = new Vector3(x2 - x, y2 - y, z2 - z)
    const m = this.box(mat, (x + x2) / 2, (y + y2) / 2, (z + z2) / 2, width, width, dir.length(), parent)
    m.lookAt(new Vector3(x2, y2, z2))
    return m
  }
  // Combine rigid pieces by material in local space, preserving movable joints.
  merge(list: Mesh[], parent?: TransformNode) {
    const groups = new Map<unknown, Mesh[]>()
    for (const m of list) {
      if (m.isDisposed()) continue
      if (!groups.has(m.material)) groups.set(m.material, [])
      groups.get(m.material)!.push(m)
    }
    for (const meshes of groups.values()) {
      if (meshes.length < 2) continue
      for (const m of meshes) m.parent = null
      const merged = Mesh.MergeMeshes(meshes, true, true)!
      merged.parent = parent ?? null
      merged.isPickable = false
    }
  }
  mergeNode(g: TransformNode) {
    const parts = g.getChildMeshes(true) as Mesh[]
    const base = this.mat('rig-uniform')
    for (const m of parts) {
      const surface = m.material as StandardMaterial
      if (surface.diffuseTexture || surface.alpha !== 1) continue
      const { r, g, b } = surface.diffuseColor,
        colors = new Float32Array(m.getTotalVertices() * 4)
      for (let j = 0; j < colors.length; j += 4) {
        colors[j] = r
        colors[j + 1] = g
        colors[j + 2] = b
        colors[j + 3] = 1
      }
      m.setVerticesData('color', colors)
      m.material = base
    }
    this.merge(parts, g)
  }
}

function grit(ctx: CanvasRenderingContext2D, size: number, seed: number, factor: number) {
  const rand = randomGenerator(seed)
  const data = ctx.getImageData(0, 0, size, size),
    a = data.data
  for (let i = 0; i < a.length; i += 4) {
    const n = (rand() - 0.5) * factor
    a[i] += n
    a[i + 1] += n
    a[i + 2] += n
  }
  ctx.putImageData(data, 0, 0)
}
export function arena(art: Art, l: Level, quality = 2, night = false) {
  const vents = quality >= 2 ? outlets(l) : []
  const rand = randomGenerator(11)
  const marking = randomGenerator(739)
  const prints: Hanger[] = []
  const waybill = quality >= 2 ? waybills(art) : undefined
  const b = art.box.bind(art),
    tube = art.tube.bind(art)
  // Materials in each atlas share GPU storage. Inset the UVs at seams.
  const mill = '/materials/mill.webp'
  const surface = (name: string, quadrant: number, tint: string, file = '/surfaces.webp') => {
    const m = art.mat(name)
    const texture = new Texture(file, art.scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
    texture.uScale = texture.vScale = 0.482
    texture.uOffset = (quadrant % 2) * 0.5 + 0.009
    texture.vOffset = quadrant < 2 ? 0.509 : 0.009
    texture.anisotropicFilteringLevel = 4
    m.diffuseTexture = texture
    m.diffuseColor = rgb(tint)
    return m
  }
  const shipping = '/materials/freight.webp'
  const cartons = surface('cartons', 0, '#e1e4e6', shipping)
  const paper = surface('paper', 1, '#c7c9c4', shipping)
  const crate = surface('crate', 2, '#f1f1f1', shipping)
  const gauges = surface('gauges', 3, '#f3f3f3', shipping)
  const lime = art.mat('lime'),
    skirting = art.mat('skirting')
  lime.diffuseColor = rgb('#dddfe1')
  const wall = surface('concrete', 0, '#d6d6d1', mill)
  const cabinet = surface('cabinet', 2, '#f4f7f9', mill)
  const zinc = surface('zinc', 3, '#abb3ba', mill)
  const wood = surface('wood', 0, '#f5f3f5'),
    oak = surface('oak', 0, '#c2cacd')
  const enamel = surface('enamel', 1, '#ffffff'),
    steel = surface('steel', 3, '#999fa2')
  const rust = surface('rust', 3, '#f87951')
  const pane = art.mat('safety')
  const aluminium = art.mat('aluminium')
  aluminium.diffuseColor = rgb('#a9b5b4')
  const warm = art.mat('#ffcf7b', 0.9),
    signal = art.mat('#51ffdb', 0.8)
  const floor = art.texture('ground', l.w > 20 && quality > 0 ? 2048 : 1024, (c, s) => {
    c.fillStyle = '#7f8583'
    c.fillRect(0, 0, s, s)
    const X = (x: number) => (x / l.w + 0.5) * s,
      Z = (z: number) => (0.5 - z / l.d) * s
    for (let a = -l.w / 2; a < l.w / 2; a += 3)
      for (let z = -l.d / 2; z < l.d / 2; z += 3) {
        c.fillStyle = 'rgba(200,190,170,' + rand() * 0.11 + ')'
        c.fillRect(X(a), Z(z + 3), (3 * s) / l.w, (3 * s) / l.d)
        c.strokeStyle = '#545956'
        c.lineWidth = 1.5
        c.strokeRect(X(a), Z(z + 3), (3 * s) / l.w, (3 * s) / l.d)
      }
    // Irregular wear in the concrete, rubber cart marks and traffic paint.
    for (let i = 0; i < 200; i++) {
      const x = rand() * s,
        y = rand() * s,
        r = (0.003 + 0.065 * rand()) * s
      const stain = c.createRadialGradient(x, y, 0, x, y, r)
      stain.addColorStop(0, 'rgba(39,44,43,' + rand() * 0.16 + ')')
      stain.addColorStop(1, 'rgba(32,32,33,0)')
      c.fillStyle = stain
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
    for (let i = 0; i < 65; i++) {
      const x = rand() * s,
        y = rand() * s,
        r = (0.02 + 0.14 * rand()) * s,
        angle = rand() * 6.28
      c.lineWidth = 0.002 * s
      c.strokeStyle = 'rgba(26,26,22,.074)'
      for (const delta of [0, 0.013]) {
        c.beginPath()
        c.arc(x, y, r + delta * s, angle, angle + rand() * 2)
        c.stroke()
      }
    }
    if (quality >= 2) concrete(c, s, l)
    for (const start of l.starts) {
      if (!start.length) continue
      const a = start[0]
      c.strokeStyle = a.z < 0 ? '#62b6cc' : '#ed8350'
      c.lineWidth = (0.075 * s) / l.w
      c.setLineDash([(0.36 * s) / l.w, (0.16 * s) / l.w])
      c.strokeRect(X(a.x - 1.6), Z(a.z + 2.25), (Math.min(11, l.w * 0.32) * s) / l.w, (4.5 * s) / l.d)
      c.setLineDash([])
    }
    for (let i = 0; i < 11000; i++) {
      c.fillStyle = 'rgba(15,18,16,' + rand() * 0.13 + ')'
      c.fillRect(rand() * s, rand() * s, rand() * 15, rand() * 2)
    }
    for (const sign of [-1, 1]) {
      c.fillStyle = '#cf9e4e'
      c.fillRect(X(sign * (l.w / 2 - 2)), 0, 5, s)
      for (let i = 0; i < s; i += 55) {
        c.fillStyle = '#b2a689'
        c.fillRect(X(sign * 2.7), i, 3, 27)
      }
      c.fillStyle = '#c68138'
      c.fillRect(X(-3), Z(sign * (l.d / 2 - 4)), (s * 6) / l.w, 5)
    }
    for (const p of l.sites) {
      c.strokeStyle = '#ffa644'
      c.lineWidth = 8
      c.beginPath()
      c.ellipse(X(p.x), Z(p.z), (s * 2.8) / l.w, (s * 2.8) / l.d, 0, 0, 7)
      c.stroke()
    }
    if (quality < 2) {
      c.save()
      c.transform(1, -0.28, 0, 1, 0, s * 0.175)
      for (let x = 0; x < s; x += s / 8)
        for (let y = -s / 2; y < s * 1.5; y += s / 5) {
          for (let j = 0; j < 4; j++) {
            const left = x + (j * s) / 34,
              r = left + s / 36
            c.fillStyle = 'rgba(255,232,181,' + (0.05 + (0.26 * r) / s) + ')'
            c.fillRect(left, y, s / 36, s * 0.143)
          }
        }
      c.restore()
    }
    for (const o of l.blocks) {
      if (o.kind === 'floor' || o.y - o.h / 2 > 1) continue
      const x = X(o.x - o.w / 2),
        z = Z(o.z + o.d / 2),
        w = (o.w * s) / l.w,
        d = (o.d * s) / l.d
      if (quality === 0) {
        c.fillStyle = 'rgba(20,17,14,.28)'
        c.fillRect(x - 18, z + 5, w + 10, d)
      }
      for (let j = 1; j <= 16; j++) {
        c.fillStyle = 'rgba(15,13,13,.066)'
        c.fillRect(x - j, z - j, w + 2 * j, d + 2 * j)
      }
    }
    grit(c, s, 6, 12)
  })
  floor.diffuseTexture!.anisotropicFilteringLevel = 8
  floor.specularColor = new Color3(0.07, 0.07, 0.07)
  const lit = art.mat(night ? '#b9e8ff' : '#fff4d6', night ? 1.13 : 0.85)
  const amber = night ? art.mat('#ffab5b', 1.18) : lit
  const yellow = '#d28a2f',
    blue = enamel
  const makeWindow = (name: string, light: Color3) => {
    const m = surface(name, 1, '#43494e', mill)
    m.emissiveColor = light
    m.specularColor = rgb('#07131e')
    return m
  }
  const glass = makeWindow('glass', night ? new Color3(0.13, 0.25, 0.42) : new Color3(1.33, 1.15, 0.87))
  const shade = makeWindow('frost', night ? new Color3(0.072, 0.144, 0.265) : new Color3(0.73, 0.88, 1.02))
  // The positive-Z face of a Babylon box is rotated by 180 degrees in its default UVs.
  // Print both long sides upright and keep text off the thin edges of a notice.
  const upright = (m: Mesh, frontOnly = true) => {
    const uv = m.getVerticesData('uv')!
    for (let i = 0; i < 8; i++) uv[i] = 1 - uv[i]
    if (frontOnly) uv.fill(0.015, 16)
    m.setVerticesData('uv', uv)
    return m
  }
  const label = (title: string, color: string) =>
    art.texture(title + color, 256, (c, s) => {
      c.fillStyle = color
      c.fillRect(0, 0, s, s)
      c.fillStyle = '#f6edd6'
      c.font = 'bold 174px "Barlow Condensed", sans-serif'
      c.textAlign = 'center'
      c.fillText(title, 128, 178, 225)
      c.fillRect(39, 201, 178, 6)
      grit(c, s, 20, 25)
    })
  const place = (
    name: string,
    mat: Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) => {
    const mesh = b(mat, x, y, z, w, h, d)
    mesh.name = name
    return mesh
  }
  const decks = l.rooms?.filter((r) => r.name !== 'Skład papieru' && r.name !== 'Pakownia') ?? [
    { name: 'Hala', x: 0, z: 0, w: l.w, d: l.d, ceiling: 9, floor: 0 },
  ]
  const truss = art.mat('#293137')
  const stamp = art.texture('offset labels', 512, (c, s) => {
    c.fillStyle = '#182a30'
    c.fillRect(0, 0, s, s)
    c.fillStyle = '#e3e3d8'
    c.font = 'bold 142px "Barlow Condensed",sans-serif'
    c.fillText('OFFSET', 26, 165, 456)
    c.fillRect(30, 194, 449, 7)
    c.fillStyle = '#f77236'
    c.font = 'bold 96px "Barlow Condensed",sans-serif'
    c.fillText('P  /  04', 28, 307)
    c.fillStyle = '#b8c5c6'
    c.font = 'bold 40px Barlow,sans-serif'
    c.fillText('DRUKARNIA • LINIA', 31, 372)
    for (let i = 0; i < 78; i++) if (i % 6) c.fillRect(34 + i * 5.7, 408, 1 + rand() * 3, 58)
    grit(c, s, 15, 20)
  })
  const line = quality >= 2 ? printLine(art) : undefined
  let officeClock: ReturnType<typeof consoleScreen> | undefined
  const hazard = art.texture('caution', 256, (c, s) => {
    c.fillStyle = '#191e20'
    c.fillRect(0, 0, s, s)
    c.fillStyle = '#efa535'
    c.transform(1, 0, -0.06, 1, 0, 0)
    for (let i = 0; i < 9; i++) c.fillRect(i * 32, 0, 16, s)
    grit(c, s, 33, 43)
  })
  for (const o of l.blocks) {
    const { x, y, z, w, d, h, kind } = o
    if (kind === 'floor') {
      const slab = b(floor, x, y, z, w, h, d)
      const xyz = slab.getVerticesData('position')!,
        uv = slab.getVerticesData('uv')!
      for (let j = 0; j < xyz.length / 3; j++) {
        uv[2 * j] = 0.5 + (x + xyz[3 * j]) / l.w
        uv[2 * j + 1] = 0.5 + (z + xyz[3 * j + 2]) / l.d
      }
      slab.setVerticesData('uv', uv)
      continue
    }
    if (kind === 'box' && o.surface === 'biuro') {
      if (w > 1) {
        const top = place('caster', quality >= 2 ? veneer(art) : oak, x, y + h / 2 - 0.055, z, w, 0.11, d)
        if (quality >= 2) {
          const xyz = top.getVerticesData('position')!,
            normals = top.getVerticesData('normal')!,
            uv = top.getVerticesData('uv')!
          for (let j = 0; j < xyz.length / 3; j++) {
            const up = normals[j * 3 + 1] > 0.8
            uv[j * 2] = 0.5 + xyz[j * 3 + 2] / d
            uv[j * 2 + 1] = up ? 0.5 - xyz[j * 3] / w : 0.03 + 0.14 * xyz[j * 3 + 1]
          }
          top.setVerticesData('uv', uv)
        }
        for (const sign of [-1, 1]) {
          b(iron, x, y - 0.05, z + sign * (d * 0.5 - 0.4), w - 0.07, h - 0.1, 0.72)
          for (let j = 0; j < 3; j++) {
            b(steel, x + w * 0.49, y - 0.304 + j * 0.239, z + sign * (d * 0.5 - 0.4), 0.075, 0.207, 0.665)
            b(
              aluminium,
              x + w * 0.522,
              y - 0.256 + j * 0.239,
              z + sign * (d * 0.5 - 0.4),
              0.032,
              0.024,
              0.232,
            )
          }
        }
        if (quality >= 2) desk(art, o, night)
        else {
          b(dark, x + 0.15, y + h * 0.5 + 0.026, z, 0.24, 0.05, 0.62)
          b(iron, x - 0.32, y + h * 0.5 + 0.013, z, 0.32, 0.026, 0.87)
          b(bone, x + 0.16, y + h * 0.5 + 0.016, z + 0.87, 0.45, 0.032, 0.64)
        }
      } else {
        place('caster', dark, x, y, z, w, h, d)
        officeClock = consoleScreen(art, o)
      }
      continue
    }
    if (kind === 'glass') {
      const { alongZ: side, length: len, bottom, count: n } = grid(o)
      const trim = (mat: Material, off: number, yy: number, long: number, high: number, thick: number) =>
        side ? b(mat, x, yy, z + off, thick, high, long) : b(mat, x + off, yy, z, long, high, thick)
      trim(pane, 0, y, len, h, 0.066)
      for (const v of [bottom + 0.055, bottom + h - 0.055, bottom + 0.86]) trim(dark, 0, v, len, 0.082, 0.17)
      trim(orange, 0, bottom + 0.93, len, 0.042, 0.125)
      for (let k = 0; k <= n; k++) {
        const a = len * (k / n - 0.5)
        trim(iron, a, y, 0.092, h, 0.15)
        trim(aluminium, a, y, 0.018, h, 0.163)
      }
      continue
    }
    if (kind === 'gate' || (kind === 'wall' && (h < 7 || Math.max(w, d) < 1.9))) {
      b(kind === 'gate' ? enamel : wall, x, y, z, w, h, d)
      b(steel, x, y - h / 2 + 0.11, z, w + 0.015, 0.22, d + 0.015)
      if (y - h / 2 < 1) b(orange, x, y - h / 2 + 1.6, z, w + 0.013, 0.13, d + 0.013)
      continue
    }
    if (kind === 'wall') {
      const side = d > w,
        length = side ? d : w,
        center = side ? z : x
      const inside = decks.find(
        (r) =>
          !(r.floor ?? 0) &&
          Math.abs((side ? r.x : r.z) - (side ? x : z)) <= (side ? r.w : r.d) / 2 + 0.35 &&
          Math.abs(center - (side ? r.z : r.x)) <= (side ? r.d : r.w) / 2 + 0.01,
      )
      const second =
        l.id.startsWith('drukarnia') && decks.length > 1 && inside ? inside === decks[1] : (side ? x : z) > 0
      const inset = inside ? Math.sign(side ? inside.x - x : inside.z - z) || 1 : (side ? x : z) > 0 ? -1 : 1
      const panel = (m: Material, a: number, H: number, W: number, T: number, dep: number) => {
        return side ? b(m, x + inset * dep, H, a, 0.095, T, W) : b(m, a, H, z + inset * dep, W, T, 0.095)
      }
      const spans = Math.ceil(length / 4.5),
        sz = length / spans
      for (let k = 0; k < spans; k++) {
        const a = center - length / 2 + sz * (k + 0.5)
        const fan = side && vents.some((p) => Math.abs(p.x - x) < 0.4 && Math.abs(p.z - a) < 0.02)
        if (side) b(wall, x, y, a, w, h, sz)
        else b(wall, a, y, z, sz, h, d)
        panel(dark, a - sz / 2, 4.5, 0.18, 9, 0.29)
        const light = (side ? inset < 0 : inset > 0) ? glass : shade
        panel(light, a, 6.6, sz - 0.24, 2.4, 0.203)
        for (let i = 1; i <= 3; i++) panel(truss, a + (i - 2) * (sz - 0.24) * 0.25, 6.6, 0.049, 2.4, 0.267)
        for (const y of [6.2, 7]) panel(iron, a, y, sz - 0.24, 0.04, 0.27)
        if (quality >= 2) {
          // Zinc flashing and split opening lights under the fixed upper row.
          panel(iron, a, 5.407, sz - 0.24, 0.048, 0.3)
          panel(aluminium, a, 5.37, sz - 0.21, 0.045, 0.367)
          if (sz > 2.42 && k % 3 === 0) {
            const u = a + (sz - 0.24) * 0.25 * (k % 2 ? 1 : -1),
              len = (sz - 0.24) * 0.5
            for (const end of [-1, 1]) {
              const px = u + end * len * 0.5
              panel(iron, px, 6.6, 0.062, 0.84, 0.334)
              panel(aluminium, u, 6.6 + end * 0.36, len, 0.044, 0.337)
              panel(iron, u + end * len * 0.36, 6.97, 0.14, 0.091, 0.381)
              panel(iron, px, 6.39, 0.049, 0.374, 0.387)
              panel(aluminium, px, 6.54, 0.057, 0.063, 0.409)
            }
            panel(iron, u, 6.24, 0.148, 0.168, 0.376)
            panel(aluminium, u - 0.078, 6.22, 0.19, 0.037, 0.431)
          }
          const paint = panel(lime, a, 3.776, sz, 2.978, 0.208)
          brickUV(paint, sz, k + (side ? 2 : 0))
        }
        if (quality >= 2 && sz > 2) {
          panel(truss, a - sz / 2, 4.52, 0.25, 8.94, 0.37)
          for (const y of [0.35, 2.95, 4.4, 6.8]) panel(iron, a - sz / 2, y, 0.31, 0.12, 0.43)
          if (!fan && k % 3 === 1) {
            panel(iron, a - 0.41, 3.98, 0.061, 2.05, 0.37)
            panel(iron, a - 0.52, 4.11, 0.037, 1.99, 0.37)
            panel(dark, a - 0.27, 2.83, 1.08, 1.12, 0.41)
            panel(cabinet, a - 0.27, 2.83, 1.02, 1.06, 0.464)
            panel(warm, a + 0.12, 3.18, 0.042, 0.042, 0.52)
          }
          if (!fan && k % 4 === 2) {
            panel(zinc, a, 3.63, sz - 0.2, 2.43, 0.22)
            if (k % 3 !== 0) panel(iron, a, 3.52, sz, 0.037, 0.31)
          }
        }
        panel(iron, a, 7.88, sz, 0.085, 0.28)
        if (quality > 0) {
          panel(aluminium, a, 5.08, sz, 0.055, 0.32)
          panel(dark, a, 4.93, sz, 0.09, 0.31)
        }
        panel(iron, a, 5.3, sz, 0.17, 0.34)
        if (quality >= 2) {
          const base = panel(skirting, a, 1.103, sz, 2.203, 0.19)
          brickUV(base, sz, k + (side ? 2 : 0), second ? rgb('#b45736') : rgb('#386c7c'))
        } else panel(second ? rust : blue, a, 1.05, sz, 2.1, 0.19)
        panel(iron, a, 0.12, sz, 0.24, 0.25)
        panel(second ? orange : '#498398', a, 2.24, sz, 0.15, 0.22)
        const nearDoor = !side && length > 10 && Math.abs(a - center) < 4.03
        const hasCabinet = k % 3 === 1 || k % 4 === 2
        if (quality >= 2 && !fan && !nearDoor && !hasCabinet && sz >= 2.4 && length >= 11) {
          const wx = side ? x : a,
            wz = side ? a : z,
            nx = side ? inset : 0,
            nz = side ? 0 : inset
          const design = (prints.length + 2) % 4
          // Small halls still keep the large numbers above the gates and
          // one wayfinding panel on each long outer wall.
          const first = side && length > 19 && k === 0
          if (!first) {
            const place = printPosition(l, wx, wz, nx, nz, design, vents)
            if (place && prints.every((p) => (p.x - place.x) ** 2 + (p.z - place.z) ** 2 > 5.3 ** 2)) {
              const nearest = prints
                .slice()
                .sort((a, b) => Math.hypot(a.x - wx, a.z - wz) - Math.hypot(b.x - wx, b.z - wz))
                .slice(0, 3)
              while (nearest.some((p) => p.design === place.design)) place.design = (place.design + 1) % 4
              prints.push(place)
              panel(dark, a, top + 0.017, 1.52, 0.083, 0.46)
              panel(aluminium, a, top + 0.036, 1.51, 0.028, 0.503)
              for (const s of [-1, 1]) {
                panel(iron, a + 0.61 * s, top + 0.085, 0.152, 0.176, 0.347)
                panel(aluminium, a + 0.61 * s, top - 0.009, 0.048, 0.062, 0.51)
              }
              continue
            }
          }
        }
        if (!fan && sz > 2.2 && (quality >= 2 ? side && length > 19 && k === 0 : k % 3 === 0)) {
          const m = label(second ? '02' : '01', second ? '#a44721' : '#24424d')
          if (side)
            upright(b(m, x + inset * 0.25, 3.54, a, 1.85, 1.85, 0.12)).rotation.y = (-inset * Math.PI) / 2
          else upright(panel(m, a, 3.54, 1.85, 1.85, 0.22))
        }
      }
      if (!side && length > 10) {
        panel(iron, center, 2.28, 5.7, 4.56, 0.36)
        panel(zinc, center, 2.22, 5.25, 4.4, 0.45)
        for (let j = 0; j < 13; j++) panel('#424749', center, 0.12 + j * 0.348, 5.25, 0.03, 0.511)
        panel(orange, center, 4.48, 5.7, 0.12, 0.43)
        upright(
          panel(label(second ? '02' : '01', second ? '#a44721' : '#24424d'), center, 2.45, 1.88, 1.88, 0.573),
        )
      }
      continue
    }
    if (kind === 'stairs' || kind === 'platform') {
      const plate = kind === 'stairs' && quality >= 2
      const part = place(
        'caster',
        plate ? art.mat('tread') : o.surface === 'biuro' ? oak : steel,
        x,
        y,
        z,
        w,
        h,
        d,
      )
      if (plate) stepUV(part, h)
      if (kind === 'stairs') {
        for (const dir of [-1, 1])
          b(yellow, x + dir * (w / 2 - 0.16), y + h / 2 + 0.004, z, 0.15, 0.008, d - 0.01)
        for (const dir of [-1, 1]) {
          b(aluminium, x, y + h / 2 - 0.0105, z + dir * (d / 2 - 0.012), w, 0.024, 0.029)
          b(iron, x + dir * (w / 2 - 0.035), y + h / 2 - 0.084, z, 0.072, 0.169, d)
          if (quality >= 2) {
            b(steel, x + dir * (w / 2 - 0.074), y, z, 0.047, h - 0.046, 0.068)
            for (const lateral of [-1, 1])
              b(
                aluminium,
                x + dir * (w / 2 - 0.13),
                y + h / 2 - 0.086,
                z + (lateral * d) / 2,
                0.035,
                0.038,
                0.018,
              )
          }
        }
      } else {
        for (const dir of [-1, 1]) {
          b(hazard, x, y, z + dir * (d / 2 + 0.012), w, 0.13, 0.024)
          b(hazard, x + dir * (w / 2 + 0.012), y, z, 0.024, 0.112, d)
          b(iron, x + dir * (w / 2 - 0.09), y - h / 2 + 0.034, z, 0.22, 0.076, d + 0.018)
        }
        if (quality >= 2) {
          for (let offset = -d * 0.47; offset < d * 0.5; offset += 1.2)
            b(steel, x, y - h / 2 + 0.006, z + offset, w, 0.057, 0.127)
          if (y > 2.65 && w >= 7)
            for (const dir of [-1, 1]) {
              b(dark, x + dir * w * 0.34, y - h / 2 - 0.05, z, 0.31, 0.096, d * 0.51)
              b(lit, x + dir * w * 0.34, y - h / 2 - 0.111, z, 0.16, 0.043, d * 0.43)
            }
        }
      }
      continue
    }
    if (kind === 'roll') {
      for (const a of [-1, 1])
        for (const j of [-1, 1]) b(iron, x + a * (w / 2 - 0.06), y, z + j * (d / 2 - 0.06), 0.12, h, 0.12)
      b(steel, x, y - h / 2 + 0.065, z, w, 0.13, d)
      const roll = CreateCylinder(
        'caster',
        { height: h - 0.14, diameter: w - 0.04, tessellation: quality >= 2 ? 48 : 20 },
        art.scene,
      )
      roll.position.set(x, y + 0.07, z)
      roll.material = paper
      for (const j of [-0.27, 0.34]) tube('#59564e', x, y + j * h, z, w + 0.012, 0.027)
      for (let j = 0; j < 4; j++)
        tube(j % 2 ? '#b8a88a' : paper, x, y + h * 0.5 + 0.002 + j * 0.003, z, w - 0.093 - j * 0.083, 0.005)
      tube('#735940', x, y + h * 0.5 + 0.01, z, 0.56, 0.035)
      for (const j of [-1, 1]) {
        b(iron, x, y + h / 2, z + j * (d / 2 - 0.052), w, 0.067, 0.1)
        b(iron, x + j * (w / 2 - 0.052), y + h / 2, z, 0.1, 0.067, d)
      }
      tube('#302d26', x, y + h / 2, z, 0.49, 0.064)
      continue
    }
    if (kind === 'box' && quality >= 1 && Math.min(w, h, d) > 0.7) {
      // Split a stack into tightly packed crates or shrink-wrapped pallets.
      // Keep the entire footprint inside the shared gameplay volume.
      const packed = Math.abs(Math.round(x * 3 + z)) % 3 !== 0
      const nx = Math.max(1, Math.round(w / 1.82)),
        nz = Math.max(1, Math.round(d / 1.82))
      const ny = Math.max(1, Math.round(h / 1.59)),
        cw = w / nx,
        cd = d / nz,
        ch = h / ny
      for (let i = 0; i < nx; i++)
        for (let j = 0; j < nz; j++)
          for (let k = 0; k < ny; k++) {
            if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1 && k < ny - 1) continue
            const cx = x + (i + 0.5) * cw - w / 2,
              cz = z + (j + 0.5) * cd - d / 2,
              base = y - h / 2 + k * ch
            const wrap = packed && (i + 2 * j + k) % 4 !== 3
            const serial = Math.floor(marking() * 2147483646) + 1
            const casing = upright(
              place(
                'caster',
                wrap ? cartons : crate,
                cx,
                base + ch / 2 + 0.065,
                cz,
                cw - 0.022,
                ch - 0.14,
                cd - 0.022,
              ),
              false,
            )
            if (waybill) {
              finishCase(casing, serial, wrap)
              const ink = serial % 8
              const top = base + ch
              const height = base + 0.14 + (ch - 0.14) * (0.4 + 0.3 * marking())
              const offset = (marking() - 0.5) * 0.51
              const skew = (marking() - 0.5) * 0.12
              const slot = Math.min(0.46, cw * 0.385, (ch - 0.24) * 0.88)
              if ((j === 0 || j === nz - 1) && (wrap || marking() > 0.23)) {
                if (j === 0) waybill(ink, cx + offset * cw, height, cz - cd * 0.5 + 0.007, slot, 0, skew)
                if (j === nz - 1)
                  waybill(ink, cx - offset * cw, height, cz + cd * 0.5 - 0.007, slot, 0, -skew)
              }
              if ((i === 0 || i === nx - 1) && (wrap || marking() > 0.27)) {
                const width = Math.min(slot, cd * 0.43)
                if (i === 0)
                  waybill(ink, cx - cw * 0.5 + 0.007, height, cz + offset * cd, width, Math.PI * 0.5, -skew)
                if (i === nx - 1)
                  waybill(ink, cx + cw * 0.5 - 0.007, height, cz - offset * cd, width, -Math.PI * 0.5, skew)
              }
              if (!wrap) {
                for (const sign of [-1, 1]) {
                  if (sign < 0 ? j !== 0 : j !== nz - 1) continue
                  const edge = cz + sign * (cd * 0.5 - 0.007)
                  for (const u of [-0.35, 0.35]) {
                    if (cw < 1.2) continue
                    b(iron, cx + cw * u, top - 0.073, edge, 0.105, 0.115, 0.008)
                    b(aluminium, cx + cw * u, top - 0.105, edge + 0.005 * sign, 0.072, 0.036, 0.008)
                    b(steel, cx + cw * u, top - 0.008, cz + sign * (cd * 0.5 - 0.107), 0.105, 0.008, 0.21)
                  }
                }
              }
            }
            b(wood, cx, base + 0.113, cz, cw - 0.012, 0.046, cd - 0.012)
            for (const lane of [-1, 0, 1])
              b(oak, cx + lane * (cw * 0.5 - 0.09), base + 0.048, cz, 0.146, 0.094, cd - 0.019)
            if (quality < 2) continue
            for (const lane of [-1, 1]) {
              if (wrap) {
                b('#2e4a43', cx + lane * cw * 0.243, base + ch - 0.007, cz, 0.031, 0.011, cd - 0.012)
                b('#2e4a43', cx, base + ch - 0.006, cz + lane * cd * 0.243, cw - 0.013, 0.012, 0.029)
              } else {
                for (const sign of [-1, 1]) {
                  const px = cx + sign * (cw / 2 - 0.05),
                    pz = cz + lane * (cd / 2 - 0.05)
                  b(iron, px, base + 0.231, pz, 0.1, 0.17, 0.1)
                  b(steel, px, base + ch - 0.082, pz, 0.1, 0.16, 0.1)
                }
              }
            }
          }
      continue
    }
    const machine = kind === 'press',
      main = machine ? enamel : rand() > 0.5 ? wood : oak
    const rollers = machine && line && w >= 4 && d >= 1.8 && h >= 2.2
    place('caster', main, x, y, z, w, h, rollers ? d - 0.68 : d)
    if (rollers)
      for (const edge of [-1, 1]) {
        b(dark, x + edge * (w / 2 - 0.055), y, z, 0.11, h - 0.23, d)
        b(iron, x, y + edge * (h / 2 - 0.151), z, w - 0.05, 0.129, d)
      }
    for (const a of [-1, 1]) {
      for (const j of [-1, 1])
        b(machine ? dark : iron, x + a * (w / 2 - 0.06), y, z + j * (d / 2 - 0.06), 0.17, h, 0.17)
      b(dark, x, y + a * (h / 2 - 0.075), z, w + 0.08, 0.15, d + 0.08)
      b(machine ? orange : '#ae8f57', x, y + 0.22 * h, z + (a * d) / 2, w - 0.24, 0.08, 0.04)
      if (machine) {
        if (quality >= 2) {
          const columns = Math.max(1, Math.round(d / 1.72))
          for (let col = 0; col < columns; col++) {
            const along = z - d / 2 + ((col + 0.5) * d) / columns
            b(
              col % 2 ? cabinet : zinc,
              x + a * (w * 0.5 + 0.028),
              y,
              along,
              0.05,
              h - 0.35,
              d / columns - 0.074,
            )
            if (!col) b(gauges, x + a * (w * 0.5 + 0.064), y + 0.08, along, 0.035, 1, 1)
          }
          b(orange, x + a * (w * 0.5 + 0.093), y + 0.41 * h, z, 0.024, 0.044, d - 0.14)
          b(iron, x + a * (w * 0.5 + 0.067), y - 0.388 * h, z, 0.076, 0.12, d - 0.19)
        }
        const cells = Math.max(1, Math.round(w / 2.5)),
          bw = w / cells
        const part = (
          material: Material,
          ox: number,
          oy: number,
          width: number,
          high: number,
          offset = 0.025,
          depth = 0.05,
        ) => b(material, x + ox, y + oy, z + a * (d / 2 + offset), width, high, depth)
        for (let cell = 0; cell < cells; cell++) {
          const ox = (cell + 0.5) * bw - w / 2
          if (rollers && (cells === 2 ? cell === 0 : cell % 4 === 2 || (cells >= 9 && cell === 4))) {
            line.cassette(x + ox, y, z + (a * d) / 2, bw, h, a)
            part(hazard, ox, -h * 0.385, bw - 0.18, 0.106, 0.133, 0.026)
            part(orange, ox, 0.35 * h, bw - 0.09, 0.06, 0.113, 0.065)
            continue
          }
          part(iron, ox, 0, bw - 0.062, h - 0.37, rollers ? -0.15 : 0.025, rollers ? 0.4 : 0.05)
          if (quality >= 2 && cell % 4 === 1) {
            part(enamel, ox, -h * 0.03, bw - 0.14, h * 0.765, 0.069, 0.056)
            const size = Math.min(bw * 0.66, h * 0.56)
            upright(part(gauges, ox, -h * 0.04, size, size, 0.11, 0.056))
            for (const dir of [-1, 1])
              part(aluminium, ox + dir * size * 0.54, -h * 0.056, 0.03, size, 0.114, 0.044)
            part(hazard, ox, -h * 0.385, bw - 0.2, 0.105, 0.112, 0.026)
            part(orange, ox, 0.35 * h, bw - 0.09, 0.06, 0.076, 0.065)
            continue
          }
          part(cell % 3 === 2 ? cabinet : enamel, ox, -h * 0.065, bw - 0.17, h * 0.69, 0.067, 0.04)
          part(dark, ox, 0.24 * h, bw - 0.22, h * 0.155, 0.09, 0.055)
          part(aluminium, ox, 0.24 * h, bw - 0.25, h * 0.072, 0.122, 0.034)
          part(dark, ox, 0.28 * h, bw - 0.25, 0.038, 0.15, 0.02)
          part('#202d31', ox, -h * 0.17, bw * 0.67, h * 0.23, 0.111, 0.025)
          for (let j = 0; j < 6; j++)
            part('#45555a', ox, -0.251 * h + j * 0.034 * h, bw * 0.63, 0.014, 0.134, 0.025)
          part(hazard, ox, -h * 0.385, bw - 0.2, 0.105, 0.112, 0.026)
          part(dark, ox + bw * 0.38, 0.021 * h, 0.092, h * 0.255, 0.11, 0.08)
          part(signal, ox + bw * 0.38, 0.078 * h, 0.037, 0.048, 0.155, 0.026)
          part(orange, ox + 0.01, 0.35 * h, bw - 0.09, 0.06, 0.076, 0.065)
          upright(part(stamp, ox - bw * 0.24, 0.046 * h, 0.4, 0.4, 0.102, 0.017))
          if (quality > 0)
            for (const edge of [-1, 1]) {
              part(aluminium, ox + edge * bw * 0.427, 0.3 * h, 0.024, 0.044, 0.135, 0.022)
              part(aluminium, ox + edge * bw * 0.427, -0.25 * h, 0.022, 0.038, 0.106, 0.022)
            }
        }
        part(dark, w * 0.28, 0, 0.54, 0.79, 0.144, 0.115)
        part('#134d58', w * 0.28, 0.115, 0.41, 0.35, 0.208, 0.023)
        for (let j = 0; j < 3; j++)
          part(j === 2 ? warm : signal, w * 0.28 - 0.13 + j * 0.13, -0.166, 0.066, 0.066, 0.226, 0.046)
        for (let j = 0; j < 4; j++)
          part(signal, w * 0.28 - 0.08, 0.21 - j * 0.06, j % 2 ? 0.15 : 0.19, 0.01, 0.222, 0.008)
        for (const n of [-1, 1]) {
          b(iron, x + a * w * 0.43, y + 0.465 * h, z + n * d * 0.32, 0.115, 0.22, 0.115)
          b(warm, x + a * w * 0.43, y + 0.507 * h, z + n * d * 0.32, 0.072, 0.054, 0.072)
        }
      } else {
        for (let j = -1; j <= 1; j++) {
          b('#5f513f', x, y + j * h * 0.25, z + (a * d) / 2, w - 0.2, 0.028, 0.026)
          b('#5f513f', x + (a * w) / 2, y + j * h * 0.25, z, 0.026, 0.028, d - 0.2)
        }
        b(bone, x + w * 0.21, y - h * 0.13, z + (a * d) / 2, 0.27, 0.15, 0.04)
      }
      const count = Math.floor(d / (machine && quality >= 2 ? 1.72 : 0.32))
      for (let j = 0; j < count; j++)
        b(
          machine ? dark : '#a4875f',
          x + (a * w) / 2,
          y,
          z - d / 2 + ((j + 0.5) * d) / count,
          0.048,
          h * 0.88,
          0.06,
        )
    }
  }
  for (const r of decks) {
    const Y = r.ceiling,
      left = r.x - r.w / 2,
      front = r.z - r.d / 2
    b('#31373a', r.x, Y, r.z, r.w, 0.165, r.d)
    if (r.w < 10 || r.d < 10) {
      for (const sign of [-1, 1]) {
        b(dark, r.x, Y - 0.16, r.z + sign * r.d * 0.34, r.w, 0.16, 0.28)
        b(lit, r.x, Y - 0.26, r.z + sign * r.d * 0.34, r.w - 0.2, 0.048, 0.12)
        for (let x = left + 0.45; x < left + r.w; x += 1.3) b(truss, x, Y - 0.12, r.z, 0.12, 0.19, r.d)
      }
      continue
    }
    const bays = Math.ceil(r.d / 5),
      step = r.d / bays
    for (let n = 0; n < bays; n++) {
      const z = front + (n + 0.5) * step
      if (quality >= 2) {
        const col = Math.ceil(r.w / 5)
        for (let i = 0; i < col; i++) {
          const cx = left + ((i + 0.5) * r.w) / col
          b(zinc, cx, Y - 0.1, z, r.w / col, 0.042, step)
        }
        // North lights run along the two ridges. Slots match the sun mask.
        for (const side of [-1, 1]) {
          const sx = r.x + side * r.w * 0.21
          b(shade, sx, Y - 0.168, z, 2.4, 0.062, step - 0.16)
          for (let j = -2; j <= 2; j++) b(iron, sx + 0.6 * j, Y - 0.218, z, 0.065, 0.074, step)
          for (let j = -1; j <= 1; j++) b(iron, sx, Y - 0.22, z + (j * step) / 3, 2.4, 0.046, 0.054)
          const line = r.x + side * (r.w / 2 - 2.85)
          b(steel, line, Y - 0.83, z, 0.66, 0.54, step)
          for (const f of [-1, 1]) {
            b(aluminium, line, Y - 0.83, z + f * step * 0.25, 0.69, 0.58, 0.051)
            b(dark, line + f * 0.39, Y - 0.67, z, 0.043, 1.21, 0.046)
          }
          b(iron, line, Y - 1.24, z, 0.88, 0.066, 0.064)
          if (n + 1 < bays) {
            let h0 = Y - 1.16
            for (let stepNo = 1; stepNo <= 10; stepNo++) {
              const drop = Y - 1.16 - (0.32 + 0.42 * (n % 2)) * Math.sin((Math.PI * stepNo) / 10)
              art.beam(
                rubber,
                line,
                h0,
                z + ((stepNo - 1) * step) / 10,
                line,
                drop,
                z + (stepNo * step) / 10,
                0.026,
              )
              h0 = drop
            }
          }
        }
      }
      b(iron, r.x, Y - 0.58, z, r.w, 0.21, 0.21)
      b(truss, r.x, Y - 1.05, z, r.w, 0.14, 0.12)
      for (let x = left; x < left + r.w - 0.75; x += 1.5) {
        art.beam(iron, x, Y - 1.04, z, x + 0.72, Y - 0.55, z, 0.069)
        art.beam(truss, x + 0.72, Y - 0.55, z, x + 1.5, Y - 1.04, z, 0.064)
      }
      if (quality > 0)
        for (let k = 0; k < 8; k++) b('#242c30', r.x, Y - 0.12, z + step * (k / 8 - 0.5), r.w, 0.073, 0.06)
      for (const side of [-1, 1]) {
        const x = r.x + side * r.w * 0.257
        const bulb = side < 0 ? amber : lit
        b(dark, x, Y - 1.27, z, 2.88, 0.18, 0.52)
        if (quality >= 2) {
          for (const dir of [-1, 1]) {
            b(bulb, x, Y - 1.38, z + dir * 0.099, 2.7, 0.066, 0.094)
            b(aluminium, x, Y - 1.37, z + dir * 0.24, 2.84, 0.086, 0.034)
          }
          for (let bar = -4; bar <= 4; bar++) b(iron, x + bar * 0.32, Y - 1.43, z, 0.024, 0.024, 0.5)
        } else b(bulb, x, Y - 1.38, z, 2.7, 0.095, 0.35)
        tube(iron, x, Y - 0.61, z, 0.04, 1.22)
        if (quality > 0) for (const edge of [-1, 1]) tube(dark, x + edge * 1.14, Y - 1.07, z, 0.027, 0.41)
        if (n === 0) {
          for (let k = 0; k < 3; k++) {
            const along = tube(
              k === 1 ? '#8f4029' : iron,
              r.x + side * (r.w / 2 - 1.1 - k * 0.26),
              Y - 1.27,
              r.z,
              0.14 + k * 0.026,
              r.d,
            )
            along.rotation.x = Math.PI / 2
          }
          b(iron, r.x + side * r.w * 0.23, Y - 0.33, r.z, 0.15, 0.18, r.d)
        }
      }
    }
  }
  if (l.rooms?.some((r) => r.name === 'Most szklany')) {
    const bridge = l.rooms.find((r) => r.name === 'Most szklany')!
    const court = quality >= 2 ? makeWindow('courtyard lights', glass.emissiveColor) : glass
    b('#555c63', bridge.x, -0.54, bridge.z, 6.1, 0.2, 48)
    for (const dir of [-1, 1])
      for (const side of [-1, 1]) {
        const x = bridge.x + dir * 2.75,
          z = bridge.z + side * 4.4
        b(court, x, 5.18, z, 0.12, 2.52, 4.42)
        for (let j = 0; j < 3; j++) b(truss, x - dir * 0.11, 3.81 + j * 1.39, z, 0.15, 0.13, 4.7)
        for (let n = 0; n < 3; n++) tube(iron, x - dir * 0.22, 4, z - 0.96 + n * 0.17, 0.114, 8)
      }
    for (const dir of [-1, 1]) {
      const z = bridge.z + dir * 6.7
      const outside = art.mat('exterior' + dir)
      const skyline = new Texture(
        night ? '/materials/district-night.webp' : '/materials/district.webp',
        art.scene,
      )
      skyline.uScale = 0.247
      skyline.uOffset = dir > 0 ? 0.2 : 0.54
      outside.diffuseTexture = skyline
      outside.disableLighting = true
      outside.emissiveColor = new Color3(1, 0.95, 0.91)
      outside.fogEnabled = false
      const horizon = CreatePlane('Łódź', { width: 6.04, height: 12.23 }, art.scene)
      horizon.position.set(bridge.x, 4.87, bridge.z + dir * 8.15)
      horizon.rotation.y = dir > 0 ? 0 : Math.PI
      horizon.material = outside
      for (const wing of [-1, 1]) {
        const x = bridge.x + wing * 3.13
        b(zinc, x, 3.4, z + dir * 0.7, 0.16, 7.8, 1.42)
        b(dark, x - wing * 0.1, 3.4, z + dir * 1.32, 0.18, 7.94, 0.16)
        for (const y of [1.01, 1.36]) tube(rust, x - wing * 0.31, y, z, 0.21, 3.8).rotation.x = Math.PI / 2
      }
      for (let i = 0; i < 5; i++) b(aluminium, bridge.x, 1.9 + i * 0.42, z - dir * 0.2, 6, 0.086, 0.16)
      b(iron, bridge.x, 7.89, z - dir * 0.23, 5.9, 0.13, 0.16)
      for (let k = 0; k < 4; k++)
        tube(k % 2 === 1 ? rust : iron, bridge.x - 2.7 + k * 0.27, 4, z - dir * 0.4, 0.195, 9)
      for (let n = 0; n < 3; n++) b(iron, bridge.x, 1 + n * 2.9, z - dir * 0.39, 6, 0.13, 0.22)
    }
  }
  const boards = overhead(l)
  if (boards.length) {
    const sign = (text: string, base: string, x: number, z: number, y: number, width: number) => {
      const mat = art.texture(
        'sign-' + text,
        512,
        (c, size) => {
          c.fillStyle = base
          c.fillRect(0, 0, size, size)
          c.fillStyle = '#fffae7'
          c.font = 'bold 110px "Barlow Condensed", sans-serif'
          c.textAlign = 'center'
          c.scale(1, 3.3)
          c.fillText(text, 256, 118, 450)
          grit(c, 512, 3, 20)
        },
        0.1,
      )
      upright(b(mat, x, y, z, width, 1.05, 0.1))
      for (const i of [-1, 1])
        tube(
          dark,
          x + i * width * 0.43,
          (decks[0].ceiling - 0.05 + y) / 2,
          z,
          0.046,
          decks[0].ceiling - 0.05 - y,
        )
    }
    for (const p of boards) {
      if (quality >= 2) hanger(art, p)
      else {
        const [text, base] = signs[p.mark]
        sign(text, base, p.x, p.z, p.y, p.width)
      }
    }
    const main = decks[0]
    if (decks.length > 1)
      for (const m of [1, -1]) {
        const z = main.d * 0.5 * m
        for (const y of [4.1, 4.29]) b(iron, main.x, y, z - m * 0.36, main.w - 0.2, 0.113, 0.105)
      }
  }
  l.sites.forEach((v, i) => {
    const a = label(i === 0 ? 'A' : 'B', '#b94d20')
    upright(b(a, v.x, 4.25, v.z, 2.1, 2.1, 0.09))
    for (const s of [-1, 1]) tube(dark, v.x + s * 0.9, 7.1, v.z, 0.04, 3.7)
  })
  if (quality >= 2)
    for (const { x, z, dir, half, lights } of stepLights(l)) {
      for (let i = 0; i < lights; i++)
        for (const side of [-1, 1]) {
          const u = x + side * half,
            cy = markerHeight + i * stepRise,
            face = z + i * dir * stepRun
          b(iron, u, cy, face + dir * 0.011, 0.234, 0.072, 0.013)
          b(aluminium, u, cy, face + dir * 0.004, 0.188, 0.041, 0.006)
          b(art.mat('#ff9c31', night ? 1.32 : 0.41), u, cy, face, 0.158, 0.018, 0.006)
        }
    }
  for (const mount of vents) housing(art, mount)
  const staticMeshes = art.scene.meshes.filter((m) => m instanceof Mesh) as Mesh[]
  const blockers = staticMeshes.filter((m) => m.name === 'caster')
  const rest = staticMeshes.filter((m) => m.name !== 'caster')
  art.merge(rest)
  const before = art.scene.meshes.filter((m) => !blockers.includes(m as Mesh))
  art.merge(blockers)
  for (const m of art.scene.meshes) if (!before.includes(m)) m.name = 'caster'
  const swing = quality >= 2 ? wayfinding(art, boards, night) : undefined
  const proofs = drape(art, prints)
  finishFactory(art.scene, quality, l)
  const windows = quality >= 2 ? highWindows(art.scene, l, night) : undefined
  for (const m of art.scene.meshes) {
    m.receiveShadows = true
    m.freezeWorldMatrix()
  }
  const fans = vents.map((p) => ventilator(art, p, quality))
  if (!officeClock && !line && !fans.length && !swing && !windows) return
  return (seconds: number, ticks: number, round: number, at: Vec | Body) => {
    windows?.(seconds)
    proofs?.(seconds, at)
    swing?.(seconds, 'land' in at ? at : undefined)
    for (const fan of fans) fan(seconds)
    line?.advance(seconds)
    officeClock?.(ticks, round, at)
  }
}
