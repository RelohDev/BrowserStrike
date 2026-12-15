import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { randomGenerator } from '../shared/rules.ts'
import type { Scene } from '@babylonjs/core/scene'
import type { Vec } from '../shared/level.ts'

// The 3 m opaque core is shared with the server. Noise only changes shading and the exterior fringe.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
uniform mat4 world;
varying vec3 vLocal;
varying vec3 vWorld;
void main(){
 vLocal=position;
 vWorld=(world*vec4(position,1.)).xyz;
 gl_Position=worldViewProjection*vec4(position,1.);
}`
const fragmentSource = `
precision highp float;
uniform float time;
uniform vec3 cameraPosition;
uniform sampler2D noiseMap;
varying vec3 vLocal;
varying vec3 vWorld;
void main(){
 vec3 rd=normalize(vWorld-cameraPosition);
 vec3 closest=vLocal-rd*dot(rd,vLocal);
 float radius=length(closest);
 vec2 p=closest.xy + vec2(.52,-.4)*closest.z;
 vec2 drift=vec2(time*.013,-time*.028);
 float a=texture2D(noiseMap,p*.21+drift).r;
 float b=texture2D(noiseMap,p*.43+drift*1.55+a*.21).r;
 float c=texture2D(noiseMap,p*.83-drift*.54+b*.12).r;
 float n=a*.48+b*.35+c*.17;
 float edge=smoothstep(2.98,3.015+clamp(n-.27,0.,.65),radius);
 float h=.49+.063*closest.y + (n-.5)*.49;
 vec3 tint=mix(vec3(.32,.33,.365),vec3(.87,.825,.715),clamp(h+.16*closest.x,0.,1.));
 gl_FragColor=vec4(tint*(.61+.84*n),1.-edge);
}`
// A tileable 3D noise lookup, with large billows and two octaves of detail.
// Generated once per scene and shared by every active cloud.
function turbulence(scene: Scene) {
  const n = 64,
    random = randomGenerator(319)
  const data = new Uint8Array(n ** 3 * 4)
  for (const [channel, scale] of [5, 11, 25, 53].entries()) {
    const grid = Float32Array.from({ length: scale ** 3 }, () => random() * 255)
    const at = (x: number, y: number, z: number) =>
      grid[((z % scale) * scale + (y % scale)) * scale + (x % scale)]
    const smooth = (f: number) => f * f * (3 - 2 * f)
    const mix = (a: number, b: number, f: number) => a + (b - a) * f
    for (let k = 0; k < n; k++) {
      const z = (k * scale) / n,
        iz = z | 0,
        tz = smooth(z - iz)
      for (let j = 0; j < n; j++) {
        const y = (j * scale) / n,
          iy = y | 0,
          ty = smooth(y - iy)
        for (let i = 0; i < n; i++) {
          const x = (i * scale) / n,
            ix = x | 0,
            tx = smooth(x - ix)
          const line = (y: number, z: number) => mix(at(ix, y, z), at(ix + 1, y, z), tx)
          const layer = (z: number) => mix(line(iy, z), line(iy + 1, z), ty)
          data[4 * ((k * n + j) * n + i) + channel] = mix(layer(iz), layer(iz + 1), tz)
        }
      }
    }
  }
  const texture = new RawTexture3D(
    data,
    n,
    n,
    n,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  texture.wrapU = texture.wrapV = texture.wrapR = Texture.WRAP_ADDRESSMODE
  return texture
}

const volume = `
precision highp float;
uniform float time;
uniform vec3 cameraPosition;
uniform highp sampler3D noiseMap;
varying vec3 vLocal;
varying vec3 vWorld;
void main(){
 vec3 rd=normalize(vWorld-cameraPosition);
 vec3 ro=cameraPosition-(vWorld-vLocal);
 float mid=-dot(ro,rd);
 float radius=length(ro+rd*mid);
 // Cull the second shell intersection unless the viewer is within the volume.
 if (length(ro)>4.21 && dot(rd,vLocal)>0.)discard;
 float range=sqrt(max(0.,4.18*4.18-radius*radius));
 float nearT=max(0.,mid-range);
 float farT=max(nearT,mid+range);
 float segment=(farT-nearT)/float(STEPS);
 float trans=1.;
 vec3 lit=vec3(0.);
 vec3 wind=vec3(.014,-.026,.018)*time;
 vec3 skin=ro+rd*max(0.,mid-1.36);
 vec4 edgeNoise=texture(noiseMap,skin*.285+wind);
 vec4 fold=texture(noiseMap,skin.yzx*.48+edgeNoise.r*.174-wind);
 float puff=dot(edgeNoise,vec4(.45,.17,.08,.04))+dot(fold,vec4(.14,.07,.03,.02));
 float swell=smoothstep(.29,.72,puff);
 float shell=3.41+swell*.72;
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<STEPS;i++){
    vec3 p=ro+rd*(nearT+segment*(float(i)+jitter));
    vec3 q=p*.31+wind;
    vec4 billows=texture(noiseMap,q);
    vec4 curls=texture(noiseMap,q.zxy*.81+billows.r*.082-wind*.57);
    float n=dot(billows,vec4(.38,.16,.08,.04))+dot(curls,vec4(.135,.119,.054,.032));
    float density=(1.-smoothstep(shell-.95,shell+.04,length(p)))*smoothstep(.26,.65,n);
    float scatter=1.-exp(-segment*density*2.85);
    float shade=texture(noiseMap,q+vec3(.11,.096,-.045)).r;
    float arrival=clamp(.43+.071*p.x+.091*p.y-.038*p.z+1.23*(puff-shade*.39-.27)+(n-.5)*.8,0.,1.);
    vec3 color=mix(vec3(.178,.195,.223),vec3(.832,.79,.69),arrival);
    lit+=color*trans*scatter;
    trans*=1.-scatter;
    if(trans<.005)break;
 }
 // Optical thickness of the shared core does not vary with the noise or quality.
 float core=1.-smoothstep(3.+swell*.31,shell,radius);
 float alpha=max(core,(1.-trans)*(1.-smoothstep(2.84,4.14,radius)));
 vec3 fallback=mix(vec3(.32,.33,.36),vec3(.61,.586,.547),puff);
 gl_FragColor=vec4((lit+.074*fallback)/(1.074-trans),alpha);
}`

export function cloud(scene: Scene, quality: number) {
  const high = quality >= 2
  const material = new ShaderMaterial(
    'paper dust',
    scene,
    {
      vertexSource,
      fragmentSource: high ? '#define STEPS ' + (quality > 2 ? 16 : 10) + '\n' + volume : fragmentSource,
    },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'world', 'cameraPosition', 'time'],
      samplers: ['noiseMap'],
      needAlphaBlending: true,
    },
  )
  if (high) material.setTexture('noiseMap', turbulence(scene))
  else {
    const size = 256,
      tex = new DynamicTexture('turbulence', size, scene, true)
    const ctx = tex.getContext() as CanvasRenderingContext2D
    const rand = randomGenerator(42),
      data = ctx.createImageData(size, size)
    const grid = Float32Array.from({ length: 32 * 32 }, () => rand())
    const fade = (x: number) => x * x * (3 - 2 * x)
    const field = (x: number, y: number, n: number) => {
      x *= n
      y *= n
      const i = Math.floor(x),
        j = Math.floor(y),
        u = fade(x - i),
        v = fade(y - j)
      const at = (a: number, b: number) => grid[(a % n) + 32 * (b % n)]
      return (
        ((1 - u) * at(i, j) + u * at(i + 1, j)) * (1 - v) +
        ((1 - u) * at(i, j + 1) + u * at(i + 1, j + 1)) * v
      )
    }
    for (let i = 0; i < size * size; i++) {
      const x = (i % size) / size,
        y = Math.floor(i / size) / size
      data.data[i * 4] = (field(x, y, 6) * 0.5 + field(x, y, 13) * 0.32 + field(x, y, 32) * 0.18) * 255
      data.data[i * 4 + 3] = 255
    }
    ctx.putImageData(data, 0, 0)
    tex.update()
    tex.wrapU = tex.wrapV = DynamicTexture.WRAP_ADDRESSMODE
    material.setTexture('noiseMap', tex)
  }
  material.backFaceCulling = false
  material.onBindObservable.add(() => {
    if (scene.activeCamera) material.setVector3('cameraPosition', scene.activeCamera.globalPosition)
  })
  // Geometry, material and program are shared. Warm them before the
  // first live event, even if the player never sees the initial cloud.
  const source = CreateSphere('cloud pattern', { diameter: high ? 8.43 : 7.34, segments: 21 }, scene)
  source.material = material
  source.isPickable = false
  source.setEnabled(false)
  material.setFloat('time', 0)
  material.forceCompilation(source)
  return {
    animate: (time: number) => material.setFloat('time', time / 1000),
    create: (pos: Vec) => {
      const m = source.clone('cloud', null, true)
      m.setEnabled(true)
      m.position.set(pos.x, pos.y, pos.z)
      m.isPickable = false
      return m
    },
  }
}
