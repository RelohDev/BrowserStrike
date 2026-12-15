import type { Scene } from '@babylonjs/core/scene'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { randomGenerator } from '../shared/rules.ts'
import type { Level, Vec } from '../shared/level.ts'
import { paneAt } from './panel.ts'

// Four original, tile-local fracture patterns. The red channel is the
// illuminated lip, green the opposite edge and blue the frosted inner ring.
function patterns(scene: Scene, size: number) {
  const tile = size / 2
  const map = new DynamicTexture('fracture atlas', size, scene, true)
  const c = map.getContext() as CanvasRenderingContext2D
  c.fillStyle = '#000'
  c.fillRect(0, 0, size, size)
  const r = randomGenerator(6304)
  c.globalCompositeOperation = 'lighter'
  for (let n = 0; n < 4; n++) {
    c.save()
    c.translate(((n % 2) + 0.5) * tile, (Math.floor(n / 2) + 0.5) * tile)
    c.scale(tile / 512, tile / 512)
    c.lineCap = 'round'
    c.lineJoin = 'round'
    const line = (a: number[], b: number[], w: number, k: number) => {
      c.globalAlpha = k
      c.beginPath()
      c.moveTo(a[0], a[1])
      c.lineTo(b[0], b[1])
      c.strokeStyle = '#00ec00'
      c.lineWidth = w * 1.65
      c.stroke()
      c.translate(-0.83 * w, -0.52 * w)
      c.strokeStyle = '#ff0000'
      c.lineWidth = w
      c.stroke()
      c.translate(0.83 * w, 0.52 * w)
    }
    const rays: number[][][] = []
    const count = 10 + n
    const theta = r() * 6.28
    for (let i = 0; i < count; i++) {
      const path = [[0, 0]]
      let a = theta + ((i + r() * 0.7) * Math.PI * 2) / count
      let length = 69 + r() * 151
      for (let d = 3; d < length; d += 3 + r() * Math.max(3, d * 0.27)) {
        a += (r() - 0.5) * 0.11
        const tip = [Math.cos(a) * d, Math.sin(a) * d]
        const fade = 1 - d / length
        line(path[path.length - 1], tip, 0.9 + fade * 0.95, 0.28 + 0.66 * fade)
        if (r() < 0.19) {
          const t = a + (0.26 + r() * 0.97) * (r() > 0.5 ? 1 : -1)
          const b = 13 + r() * 18
          line(tip, [tip[0] + Math.cos(t) * b, tip[1] + Math.sin(t) * b], 0.85, 0.49)
        }
        path.push(tip)
      }
      rays.push(path)
    }
    for (let i = 0; i < count; i++) {
      const p = rays[i],
        q = rays[(i + 1) % count]
      for (let k = 2; k < Math.min(p.length, q.length); k += 1 + Math.floor(r() * 3)) {
        if (k > 6 && r() < 0.71) continue
        const a = p[k],
          b = q[k],
          bend = r() * 0.22
        const mid = [(a[0] + b[0]) * (0.5 - bend), (a[1] + b[1]) * (0.5 - bend)]
        line(a, mid, 1, 0.6)
        line(mid, b, 1.05, 0.6)
        if (k < 6) {
          c.globalAlpha = 0.13 + r() * 0.34
          c.fillStyle = '#0000ff'
          c.beginPath()
          c.moveTo(a[0], a[1])
          c.lineTo(b[0], b[1])
          c.lineTo(q[k - 1][0], q[k - 1][1])
          c.fill()
        }
      }
    }
    for (let j = 0; j < 320; j++) {
      const a = r() * 6.28,
        d = r() ** 2 * 26
      c.globalAlpha = r() * 0.86
      c.fillStyle = r() < 0.5 ? '#0000ff' : '#ff00fa'
      c.fillRect(Math.cos(a) * d, Math.sin(a) * d, 1 + r() * 2, 1 + r() * 1.8)
    }
    c.restore()
  }
  map.update(false)
  map.wrapU = map.wrapV = Texture.CLAMP_ADDRESSMODE
  map.anisotropicFilteringLevel = 8
  return map
}

// Decals sit inside the transparent laminate, with a bright edge that moves
// as the viewer crosses a window. One updatable mesh for all panels.
const vertex = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec3 normal;
uniform mat4 viewProjection;
varying vec2 tile;
varying vec3 worldPos;
varying vec3 paneNormal;
void main(){
  tile=uv;
  paneNormal=normal;
  worldPos=position;
  gl_Position=viewProjection*vec4(position,1.);
}`
const fragment = `
precision highp float;
varying vec2 tile;
varying vec3 worldPos;
varying vec3 paneNormal;
uniform sampler2D fractureMap;
uniform vec3 cameraPosition;
void main(){
  vec3 mask=texture2D(fractureMap,tile).rgb;
  vec3 v=cameraPosition-worldPos;
  float nv=abs(dot(normalize(v),paneNormal));
  float sheen=pow(max(0.,1.-nv),1.7);
  float caustic=.5+.5*sin(dot(normalize(v),vec3(19.2,38.5,23.))+dot(worldPos,vec3(23.,26.,24.)));
  float bright=mask.r*(.75+sheen+.71*caustic)+mask.b*.82;
  float shade=mask.g*.87;
  float alpha=max(bright,shade);
  if(alpha<.016)discard;
  vec3 col=mix(vec3(.03,.11,.14),vec3(.86,1.,1.),clamp(bright/max(.04,alpha),0.,1.));
  gl_FragColor=vec4(col,min(.94,alpha)*(1.-smoothstep(15.,26.,length(v))));
}`
export function glazing(scene: Scene, level: Level, quality: number) {
  if (!level.blocks.some((b) => b.kind === 'glass')) return
  const mesh = new Mesh('laminated glass', scene)
  const mat = new ShaderMaterial(
    'fracture lips',
    scene,
    { vertexSource: vertex, fragmentSource: fragment },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['viewProjection', 'cameraPosition'],
      samplers: ['fractureMap'],
      needAlphaBlending: true,
    },
  )
  mat.backFaceCulling = false
  mat.setTexture('fractureMap', patterns(scene, quality >= 2 ? 1024 : 512))
  mesh.material = mat
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.alphaIndex = 4
  const capacity = quality >= 2 ? 24 : 12
  const positions = new Float32Array(capacity * 12)
  const normals = new Float32Array(capacity * 12)
  const uvs = new Float32Array(capacity * 8)
  const data = new VertexData()
  data.positions = positions
  data.normals = normals
  data.uvs = uvs
  const indices: number[] = []
  for (let i = 0; i < capacity * 4; i += 4) indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  data.indices = indices
  data.applyToMesh(mesh, true)
  mat.forceCompilation(mesh)
  mesh.setEnabled(false)
  let next = 0
  return {
    mesh,
    reset() {
      next = 0
      mesh.setEnabled(false)
      positions.fill(0)
    },
    strike(hit: Vec) {
      const p = paneAt(level, hit)
      if (!p) return false
      const first = next * 4
      next = (next + 1) % capacity
      for (let j = 0; j < 4; j++) {
        const i = first + j
        const u = j === 1 || j === 2 ? p.right : p.left
        const y = j > 1 ? p.top : p.bottom
        positions[i * 3] = p.alongZ ? p.plane : u
        positions[i * 3 + 1] = y
        positions[i * 3 + 2] = p.alongZ ? u : p.plane
        normals[i * 3] = p.alongZ ? 1 : 0
        normals[i * 3 + 2] = p.alongZ ? 0 : 1
        const dx = (u - p.u) * (p.seed & 4 ? -1 : 1)
        const dy = (y - p.y) * (p.seed & 8 ? -1 : 1)
        uvs[i * 2] = (p.seed & 1) * 0.5 + 0.25 + (0.25 * (p.seed & 16 ? dx : dy)) / p.r
        uvs[i * 2 + 1] = ((p.seed >> 1) & 1) * 0.5 + 0.25 + (0.25 * (p.seed & 16 ? dy : dx)) / p.r
      }
      mesh.updateVerticesData('position', positions)
      mesh.updateVerticesData('normal', normals)
      mesh.updateVerticesData('uv', uvs)
      mesh.setEnabled(true)
      return true
    },
  }
}

// Reuse an irregular, faceted prism. The glint is view dependent and the
// smaller fractured edges reflect more light than the two broad faces.
const chipVertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
uniform mat4 world;
uniform mat4 viewProjection;
varying vec3 facet;
varying vec3 worldPos;
varying float edge;
void main(){
  worldPos=vec3(world*vec4(position,1.));
  facet=mat3(world)*normal;
  edge=1.-abs(normal.y);
  gl_Position=viewProjection*vec4(worldPos,1.);
}`
const chipFragment = `
precision highp float;
varying vec3 facet;
varying vec3 worldPos;
varying float edge;
uniform vec3 cameraPosition;
void main(){
  vec3 n=normalize(facet);
  vec3 v=normalize(cameraPosition-worldPos);
  vec3 spec=reflect(-v,n);
  float glare=smoothstep(.71,.96,spec.y);
  float rim=pow(1.-abs(dot(n,v)),2.);
  float a=clamp(.24+.43*rim+.53*glare+.26*edge,.21,.97);
  vec3 c=mix(vec3(.16,.42,.55),vec3(.90,.99,1.),min(1.,.84*glare+rim*.39+edge*.51));
  gl_FragColor=vec4(c,a);
}`
export function splinters(scene: Scene, count: number) {
  const mesh = new Mesh('glass chip', scene)
  const data = new VertexData()
  // Duplicate endpoints at the facet boundaries to preserve sharp normals.
  const positions: number[] = [],
    indices: number[] = [],
    normals: number[] = []
  const a = [
    [-0.009, 0, -0.013],
    [-0.004, 0, 0.022],
    [0.007, 0, 0.007],
    [0.005, 0, -0.002],
  ]
  const face = (...sides: number[]) => {
    for (const n of sides) {
      const p = a[n % 4]
      indices.push(indices.length)
      positions.push(p[0], n < 4 ? -0.0011 : 0.0011, p[2])
    }
  }
  face(0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    face(i, j + 4, j, i, i + 4, j + 4)
  }
  VertexData.ComputeNormals(positions, indices, normals)
  data.positions = positions
  data.indices = indices
  data.normals = normals
  data.applyToMesh(mesh)
  const m = new ShaderMaterial(
    'glass bevel',
    scene,
    { vertexSource: chipVertex, fragmentSource: chipFragment },
    {
      attributes: ['position', 'normal'],
      uniforms: ['world', 'viewProjection', 'cameraPosition'],
      needAlphaBlending: true,
    },
  )
  mesh.material = m
  mesh.alphaIndex = 5
  mesh.isPickable = false
  mesh.setEnabled(false)
  m.forceCompilation(mesh)
  return Array.from({ length: count }, (_, i) => {
    const chip = i === 0 ? mesh : mesh.clone('glass chip', null, true)
    chip.setEnabled(false)
    return chip
  })
}
