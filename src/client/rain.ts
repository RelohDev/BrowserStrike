import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { randomGenerator } from '../shared/rules.ts'
import type { Level } from '../shared/level.ts'

// Streaks move through two narrow outdoor courtyards, bounded on the
// interior by the actual width of the pedestrian bridge.
const falling = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
uniform float time;
uniform vec2 pixel;
varying vec2 coord;
varying float strength;
void main(){
  vec3 p=position;
  float seed=fract(position.x*149.582+position.z*83.233);
  float speed=6.9+seed*3.1;
  p.y=mod(p.y-time*speed,10.);
  p.x+=.048*(5.-p.y)+.08*sin(p.z+time*1.6);
  float extent=.037+.067*seed;
  p.xy+=uv.y*vec2(-.048,1.)*extent;
  vec4 projected=viewProjection*vec4(p,1.);
  projected.x+=uv.x*pixel.x*max(.56*projected.w,2.1);
  gl_Position=projected;
  coord=uv;
  strength=(.08+.31*seed)*(1.-smoothstep(6.,14.,distance(p,cameraPosition)));
}`
const streak = `
precision highp float;
varying vec2 coord;
varying float strength;
void main(){
  float a=strength*(1.-abs(coord.x))*(1.-coord.y*coord.y);
  gl_FragColor=vec4(.71,.893,1.,a);
}`
const plane = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform mat4 world;
varying vec3 p;
void main(){
  p=(world*vec4(position,1.)).xyz;
  gl_Position=worldViewProjection*vec4(position,1.);
}`
const film = `
precision highp float;
uniform vec3 cameraPosition;
uniform float time;
varying vec3 p;
float hash(vec2 t){
  vec3 q=fract(t.xyx*vec3(.11369,.13787,.11987));
  q+=dot(q,q.yzx+19.731);
  return fract((q.x+q.y)*q.z);
}
vec2 bead(vec2 pt, float trailing) {
  vec2 cell=floor(pt);
  float key=hash(cell);
  vec2 c=fract(pt)-.5;
  c.x+=(key-.5)*.49;
  c.y+=(hash(cell+7.)-.5)*.38;
  float size=.046+.125*hash(cell.yx-10.);
  vec2 unit=c/size;
  float r=length(unit);
  float mask=1.-smoothstep(.72,1.12,r);
  float rim=smoothstep(.22,.96,r);
  float spec=1.-smoothstep(.08,.51,length(unit-vec2(-.23,.38)));
  float tail=trailing*.23*exp(-19.*abs(unit.x))*step(.0,c.y);
  return vec2((spec+rim*max(.0,-unit.y)*.87)*mask+tail,.42*mask);
}
void main(){
  vec2 st=p.xy+vec2(p.z*.41,0.);
  float column=hash(vec2(floor(st.x*14.),11.));
  float now=time+column*31.;
  float phase=now*(.295+.26*column)+.09*sin(now*2.7+column);
  vec2 slide=bead(vec2(st.x*14.+.081*sin(st.y*13.),st.y*6.4+phase),1.);
  vec2 a=bead(st*25.,0.)*.83+bead(st*52.,0.)*.65+slide;
  float alpha=max(a.x,a.y)*(1.-smoothstep(3.,7.,distance(cameraPosition,p)));
  if(alpha<.025)discard;
  gl_FragColor=vec4(mix(vec3(.015,.031,.04),vec3(.81,.939,1.),smoothstep(.0,.68,a.x)),min(.8,alpha));
}`

export function rain(scene: Scene, level: Level, quality: number) {
  const bridge = level.rooms?.find((room) => room.name === 'Most szklany')
  if (!bridge || quality === 0) return
  const mesh = new Mesh('rain outside', scene)
  const data = new VertexData()
  const positions: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  const random = randomGenerator(43673)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < [0, 400, 960, 1580][quality]; i++) {
      const x = bridge.x + (random() - 0.5) * (bridge.w - 0.69)
      const z = bridge.z + sign * (bridge.d * 0.5 + 0.09 + random() * 5.66)
      const y = random() * 10
      const k = positions.length / 3
      for (let j = 0; j < 4; j++) positions.push(x, y, z)
      uvs.push(-1, -1, 1, -1, 1, 1, -1, 1)
      indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
    }
  }
  data.positions = positions
  data.uvs = uvs
  data.indices = indices
  data.applyToMesh(mesh)
  const material = new ShaderMaterial(
    'blue hour rain',
    scene,
    { vertexSource: falling, fragmentSource: streak },
    {
      attributes: ['position', 'uv'],
      uniforms: ['viewProjection', 'cameraPosition', 'time', 'pixel'],
      needAlphaBlending: true,
    },
  )
  const glass = new ShaderMaterial(
    'raindrops on panes',
    scene,
    { vertexSource: plane, fragmentSource: film },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'world', 'cameraPosition', 'time'],
      needAlphaBlending: true,
    },
  )
  for (const m of [glass, material]) {
    m.backFaceCulling = false
    m.disableDepthWrite = true
  }
  mesh.material = material
  mesh.isPickable = false
  mesh.alphaIndex = -1
  const panes: Mesh[] = []
  if (quality >= 2)
    for (const dir of [-1, 1]) {
      const bottom = bridge.floor ?? 0
      const h = bridge.ceiling - bottom
      const pane = CreatePlane('rain glass', { width: bridge.w - 0.064, height: h - 0.076 }, scene)
      pane.position.set(bridge.x, bottom + h * 0.5, bridge.z + dir * (bridge.d * 0.5 - 0.035))
      pane.material = glass
      pane.alphaIndex = 1
      pane.isPickable = false
      panes.push(pane)
    }
  const pixel = new Vector2(),
    engine = scene.getEngine()
  return (time: number, x: number, z: number) => {
    const close = Math.abs(x - bridge.x) < bridge.w * 0.5 + 14 && Math.abs(z - bridge.z) < 15
    if (mesh.isEnabled() !== close) {
      mesh.setEnabled(close)
      for (const pane of panes) pane.setEnabled(close)
    }
    if (!close) return
    material.setVector2('pixel', pixel.set(2 / engine.getRenderWidth(), 2 / engine.getRenderHeight()))
    material.setFloat('time', time)
    glass.setFloat('time', time)
  }
}
