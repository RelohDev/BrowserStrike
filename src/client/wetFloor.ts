import { Constants } from '@babylonjs/core/Engines/constants'
import type { Scene } from '@babylonjs/core/scene'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { depthAt } from '../shared/water.ts'
import type { Level } from '../shared/level.ts'
import { capacity, Ripples } from './ripples.ts'

const geom = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec3 normal;
uniform mat4 viewProjection;
varying vec3 worldPos;
varying vec4 projected;
varying vec2 coord;
varying vec3 drip;
void main(){
  worldPos=position;
  coord=uv;
  drip=normal;
  projected=viewProjection*vec4(position,1.);
  gl_Position=projected;
}`

const shared = `
uniform float clockTime;
uniform vec4 rings[${capacity}];
uniform int count;
float period(vec2 center){
  return 1.21+.53*fract(abs(center.x*1.72+center.y*.65));
}
float elapsed(vec2 center){
  return mod(clockTime+abs(center.x*23.132),period(center));
}`

// The footprint has the same outline on all profiles. Only Ultra samples
// the existing planar reflection. It includes scenery and only the figures admitted by BodyLight.
const shade = `
precision highp float;
varying vec3 worldPos;
varying vec4 projected;
varying vec2 coord;
varying vec3 drip;
uniform vec3 cameraPosition;
uniform sampler2D contour;
#ifdef MIRROR
uniform sampler2D reflectionMap;
#endif
${shared}
vec2 slope(vec2 p,float age,float gain) {
  float d=length(p);
  float delta=d-age*1.14;
  float amplitude=gain*(1.-smoothstep(.15,1.12,age))*smoothstep(-.42,-.19,delta)*(1.-smoothstep(.015,.083,delta));
  float wave=.87*cos(delta*69.-age*2.)+.35*cos(delta*95.+age*4.);
  return .088*wave*amplitude*p/(d+.035);
}
void main(){
  float h=texture2D(contour,coord).r;
  if(h<.011)discard;
  float rim=max(fwidth(h)*.51,.013);
  float cover=smoothstep(.35-rim,.35+rim,h);
  vec2 p=worldPos.xz;
  vec3 ray=worldPos-cameraPosition;
  float d=length(ray);
  ray/=max(d,.001);
  vec2 grad=slope(p-drip.xz,elapsed(drip.xz),.54);
  for(int j=0;j<${capacity};j++){
    if(j>=count)break;
    vec4 r=rings[j];
    grad+=slope(p-r.xy,r.z,r.w);
  }
  grad*=1.-smoothstep(6.,17.,d);
  grad+=.0023*vec2(sin(9.*p.x+sin(28.*p.y)),cos(25.*p.y+p.x*19.));
  vec3 n=normalize(vec3(grad.x,1.,grad.y));
  vec3 refl=reflect(ray,n);
  float fresnel=.026+.96*pow(1.-clamp(-dot(ray,n),0.,1.),5.);
  float light=dot(normalize(vec3(1.,.595,-.39)),refl);
  vec3 sky;
#ifdef MIRROR
  vec2 screen=.5+.5*projected.xy/projected.w;
  vec2 warp=grad*vec2(.24,-.39);
  sky=texture2D(reflectionMap,clamp(screen+warp,vec2(.002),vec2(.998))).rgb;
#else
  // Approximate the highlights of the glazing with a broad cool strip.
  sky=mix(vec3(.095,.145,.186),vec3(.69,.78,.85),1.-smoothstep(.015,.11,abs(refl.y-.49)));
#endif
  float intensity=smoothstep(.92,1.,light);
  float caustic=.023+.75*length(grad);
  vec3 shine=sky*1.32+vec3(1.,.91,.73)*(.068*intensity+pow(max(light,0.),178.)*.72);
  vec3 damp=vec3(.043,.061,.071);
#ifdef MIRROR
  // The concrete under the water already reflects the hall. Preserve
  // contrast in the deeper film, including the moving silhouette.
  float deep=smoothstep(.35,.76,h);
  vec3 c=mix(damp,shine,cover*(.15+.24*deep+(.83-.24*deep)*fresnel));
#else
  vec3 c=mix(damp,shine,cover*(.18+.82*fresnel));
#endif
  c+=vec3(caustic*cover+.084*(1.-smoothstep(.0,.034,abs(h-.35))));
  gl_FragColor=vec4(c,(.46+.33*cover)*smoothstep(.016,.253,h));
}`

// One strip per falling roof drop plus a small ballistic spray per contact.
// All distances use metres, all ages use the pause-aware simulation clock.
const drops = `
precision highp float;
attribute vec3 position;
attribute vec2 uv;
attribute vec3 normal;
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
varying vec2 coord;
varying float alpha;
${shared}
void main(){
  vec3 p=position;
  float width=.0045,height=.054;
  alpha=.7;
  if(normal.x<0.){
    float age=elapsed(p.xz);
    float t=sqrt(2.*p.y/9.81)+age-period(p.xz);
    p.y-=4.905*t*t;
    height=.017+.037*t;
    if(t<0.) alpha=0.;
  }else{
    int slot=int(normal.x);
    if(slot>=count){gl_Position=vec4(0.,0.,2.,1.);alpha=0.;coord=uv;return;}
    vec4 ring=rings[slot];
    float theta=normal.y+ring.x*8.;
    float age=ring.z;
    float speed=(.71+normal.z*1.22)*sqrt(ring.w);
    p.xz=ring.xy+vec2(cos(theta),sin(theta))*age*(.52+1.25*normal.z);
    p.y=.012+age*(speed-4.905*age);
    width=.004+.005*normal.z;
    height=width*(1.71+abs(speed-9.81*age));
    alpha*=smoothstep(.0,.035,p.y);
  }
  vec3 delta=p-cameraPosition;
  vec3 right=normalize(vec3(delta.z+.00001,0.,-delta.x));
  alpha*=1.-smoothstep(6.,14.,length(delta));
  p+=right*width*uv.x+vec3(0.,height*uv.y,0.);
  coord=uv;
  gl_Position=viewProjection*vec4(p,1.);
}`
const highlights = `
precision highp float;
varying vec2 coord;
varying float alpha;
void main(){
  float a=alpha*(1.-smoothstep(.18,1.,dot(coord,coord)));
  if(a<.018)discard;
  gl_FragColor=vec4(.81,.914,1.,a);
}`

// The normal attribute carries a constant per-quad source position or
// spray seed. Both batches stay resident, including when a drop is at rest.
// A single transparent batch, with one signed moisture value per sole.
// The sign mirrors the instep. A dry boot collapses its quad off screen.
const printVertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform vec4 marks[${capacity}];
uniform mat4 viewProjection;
uniform vec3 cameraPosition;
varying vec2 sole;
varying vec3 worldPos;
varying float strength;
void main(){
  vec4 mark=marks[int(normal.x)];
  float c=cos(mark.z),s=sin(mark.z);
  vec2 off=mat2(c,-s,s,c)*(uv*vec2(.096,.153));
  worldPos=vec3(mark.x+off.x,.005,mark.y+off.y);
  strength=abs(mark.w);
  sole=vec2(uv.x*sign(mark.w),uv.y);
  gl_Position=strength<.001?vec4(3.,3.,3.,1.):viewProjection*vec4(worldPos,1.);
}`

const printFragment = `
precision highp float;
varying vec2 sole;
varying vec3 worldPos;
varying float strength;
uniform vec3 cameraPosition;
float hash(vec2 p){
  vec3 t=fract(p.xyx*vec3(.1031,.103,.0973));
  t+=dot(t,t.yzx+33.33);
  return fract((t.x+t.y)*t.z);
}
float rect(vec2 p,vec2 size,float r){
  vec2 q=abs(p)-size+r;
  return length(max(q,vec2(0.)))+min(max(q.x,q.y),0.)-r;
}
void main(){
  vec2 p=sole;
  float noise=hash(floor(worldPos.xz*410.));
  float edge=hash(floor(worldPos.xz*107.));
  float heel=rect(p-vec2(.04,-.56),vec2(.54,.29),.205);
  float toe=rect(p+vec2(.036,-.345),vec2(.658,.518),.395);
  float arch=rect(p-vec2(.38,-.16),vec2(.138,.43),.10);
  float hull=min(min(heel,toe),arch);
  float inside=1.-smoothstep(-.037,.044,hull+.063*(edge-.5));
  float ribs=abs(fract((p.y+.108*abs(p.x))*5.)-.5);
  float lug=smoothstep(.094,.19,ribs)*smoothstep(.022,.086,abs(abs(p.x)-.326));
  float wet=inside*mix(.32,1.,lug)*(.62+.31*noise+.15*edge);
  float sheen=pow(max(0.,1.-normalize(cameraPosition-worldPos).y),2.);
  gl_FragColor=vec4(mix(vec3(.026,.043,.053),vec3(.34,.43,.48),sheen),wet*strength*.62);
}`

function quads() {
  const data = new VertexData()
  const positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    indices: number[] = []
  return {
    add(
      x: number,
      y: number,
      z: number,
      ax: number,
      ay: number,
      az: number,
      dx = 0,
      dz = 0,
      v = -1,
      span = 2,
    ) {
      const i = positions.length / 3
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        positions.push(x + a * dx, y, z + b * dz)
        normals.push(ax, ay, az)
        uvs.push(dx ? (a + 1) * 0.5 : a, v + (b + 1) * 0.5 * span)
      }
      indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
    },
    build(scene: Scene, name: string, material: ShaderMaterial, index: number) {
      const mesh = new Mesh(name, scene)
      data.positions = positions
      data.normals = normals
      data.uvs = uvs
      data.indices = indices
      data.applyToMesh(mesh)
      mesh.material = material
      material.backFaceCulling = false
      material.disableDepthWrite = true
      mesh.alphaIndex = index
      mesh.isPickable = false
      if (index === -1) mesh.alwaysSelectAsActiveMesh = true
      return mesh
    },
  }
}

export function wetFloor(scene: Scene, level: Level, quality: number) {
  const pools = level.puddles
  if (!pools?.length) return
  const side = quality > 1 ? 192 : 96
  const bytes = new Uint8Array(side * side * pools.length)
  const patches = quads(),
    mist = quads()
  for (const [slot, pool] of pools.entries()) {
    const { x, z, rx, rz } = pool
    const sx = rx * 1.41,
      sz = rz * 1.41
    for (let j = 0; j < side; j++) {
      const v = z + (((j + 0.5) / side) * 2 - 1) * sz
      for (let i = 0; i < side; i++) {
        const u = x + (((i + 0.5) / side) * 2 - 1) * sx
        bytes[(side * slot + j) * side + i] = Math.max(
          0,
          Math.min(255, Math.round((0.35 + depthAt(pool, u, v) * 1.13) * 255)),
        )
      }
    }
    const roof = (level.rooms?.[0]?.ceiling ?? 9) - 0.77
    patches.add(x, 0.006, z, x, roof, z, sx, sz, slot / pools.length, 1 / pools.length)
    mist.add(x, roof, z, -1, 0, 0)
  }
  const contour = RawTexture.CreateRTexture(
    bytes,
    side,
    side * pools.length,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
  )
  contour.name = 'Wet edges'
  contour.wrapU = contour.wrapV = Texture.CLAMP_ADDRESSMODE
  contour.anisotropicFilteringLevel = 4
  const mirror = quality === 3 ? scene.textures.find((t) => t.name === 'Burnished concrete') : undefined
  const opts = {
    attributes: ['position', 'normal', 'uv'],
    uniforms: ['viewProjection', 'cameraPosition', 'clockTime', 'count', 'rings'],
    needAlphaBlending: true,
  }
  const water = new ShaderMaterial(
    'water film',
    scene,
    { vertexSource: geom, fragmentSource: shade },
    {
      ...opts,
      defines: mirror ? ['#define MIRROR'] : [],
      samplers: mirror ? ['contour', 'reflectionMap'] : ['contour'],
    },
  )
  water.setTexture('contour', contour)
  if (mirror) water.setTexture('reflectionMap', mirror)
  patches.build(scene, 'wet concrete', water, -2)
  const materials = [water]
  if (quality > 0) {
    const beads = quality === 3 ? 17 : 9
    for (let j = 0; j < capacity; j++)
      for (let i = 0; i < beads; i++) {
        mist.add(0, 0, 0, j, i * 2.39996, ((i * 13) % beads) / beads)
      }
    const spray = new ShaderMaterial(
      'light on droplets',
      scene,
      { vertexSource: drops, fragmentSource: highlights },
      opts,
    )
    mist.build(scene, 'roof drops', spray, -1)
    materials.push(spray)
  }
  const soles = quads()
  for (let i = 0; i < capacity; i++) soles.add(0, 0, 0, i, 0, 0)
  const prints = new ShaderMaterial(
    'water from boots',
    scene,
    { vertexSource: printVertex, fragmentSource: printFragment },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['viewProjection', 'cameraPosition', 'marks'],
      needAlphaBlending: true,
    },
  )
  const imprints = soles.build(scene, 'wet boot prints', prints, -1)
  imprints.isVisible = false
  prints.forceCompilation(imprints)
  const ripples = new Ripples()
  return {
    ripples,
    reflections: !!mirror,
    update(time: number) {
      ripples.update(time)
      imprints.isVisible = ripples.prints.marks.length > 0
      if (imprints.isVisible) prints.setArray4('marks', ripples.prints.data)
      for (const material of materials) {
        material.setFloat('clockTime', time)
        material.setInt('count', ripples.count)
        material.setArray4('rings', ripples.data)
      }
    },
  }
}
