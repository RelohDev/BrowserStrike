import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { randomGenerator } from '../shared/rules.ts'
import type { Level, Vec } from '../shared/level.ts'
import { daylight } from './daylight.ts'

const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
uniform vec4 hall0;
uniform vec4 hall1;
uniform float height;
uniform float time;
uniform vec3 clouds[12];
uniform int cloudCount;
uniform vec2 pixel;
varying vec2 coord;
varying float energy;
const vec3 sun = vec3(1.,.595,-.39);
${daylight}
void main() {
  float r=fract(position.x*92.1+position.z*57.);
  float phase=position.x*11.+time*(.21+.46*r);
  vec3 drag=vec3(.18*sin(phase)+.048*time,.12*sin(phase*1.18)-time*(.032+.043*r),.19*cos(phase));
  vec3 p=mod(position+drag-cameraPosition+9.,18.)-9.;
  float d=length(p);
  vec3 world=cameraPosition+p;
  vec4 c=viewProjection*vec4(world,1.);
  float lum=daylight(world);
  energy=(.033+.48*lum)*smoothstep(.76,2.4,d)*(1.-smoothstep(5.,8.96,d));
  for(int i=0;i<12;i++){
    if(i>=cloudCount)break;
    vec3 drop=clouds[i]-cameraPosition;
    vec3 segment=p*clamp(dot(drop,p)/max(.001,d*d),0.,1.);
    energy*=smoothstep(3.,4.18,length(drop-segment));
  }
  float radius=clamp(7.5/max(.45,d),1.2,4.7)*(.68+.74*r);
  coord=uv;
  c.xy+=coord*radius*pixel*c.w;
  gl_Position=c;
}`
const fragmentSource = `
precision highp float;
varying vec2 coord;
varying float energy;
void main(){
 float a=max(0.,1.-dot(coord,coord));
 gl_FragColor=vec4(1.,.912,.724,energy*a*a);
}`

export function fibres(scene: Scene, level: Level) {
  const mesh = new Mesh('floating fibres', scene)
  const data = new VertexData()
  const pos: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const rand = randomGenerator(3802)
  for (let i = 0; i < 1950; i++) {
    const x = 18 * rand(),
      y = 18 * rand(),
      z = 18 * rand(),
      k = i * 4
    for (let n = 0; n < 4; n++) pos.push(x, y, z)
    uv.push(-1, -1, 1, -1, 1, 1, -1, 1)
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3)
  }
  data.positions = pos
  data.uvs = uv
  data.indices = indices
  data.applyToMesh(mesh)
  const material = new ShaderMaterial(
    'suspended paper fibres',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position', 'uv'],
      uniforms: [
        'viewProjection',
        'cameraPosition',
        'time',
        'hall0',
        'hall1',
        'height',
        'pixel',
        'clouds',
        'cloudCount',
      ],
      needAlphaBlending: true,
    },
  )
  mesh.material = material
  mesh.alwaysSelectAsActiveMesh = true
  material.backFaceCulling = false
  material.disableDepthWrite = true
  mesh.isPickable = false
  const hall = level.rooms?.[0] ?? { x: 0, z: 0, w: level.w, d: level.d, ceiling: 9 }
  const annex = level.rooms?.[1] ?? hall
  for (const [i, room] of [hall, annex].entries())
    material.setVector4('hall' + i, new Vector4(room.x, room.z, room.w * 0.5, room.d * 0.5))
  material.setFloat('height', hall.ceiling)
  const engine = scene.getEngine(),
    pixel = new Vector2()
  const centers = new Array<number>(36).fill(0)
  mesh.alphaIndex = -1
  return (time: number, effects: { kind: number; pos: Vec }[]) => {
    // Only attenuate rays through a cloud. A distant effect on the far
    // side of the hall must not switch off the entire particle system.
    let count = 0
    for (const { pos, kind } of effects)
      if (kind === 7 && count < 12) {
        centers[3 * count] = pos.x
        centers[3 * count + 1] = pos.y
        centers[3 * count + 2] = pos.z
        count++
      }
    material.setInt('cloudCount', count)
    if (count) material.setArray3('clouds', centers)
    material.setFloat('time', time * 0.001)
    material.setVector2('pixel', pixel.set(2 / engine.getRenderWidth(), 2 / engine.getRenderHeight()))
  }
}
