import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'

// Procedural cloud bank over the harbour. The sun shares the shadow direction.
const vertexSource = `
precision highp float;
attribute vec3 position;
uniform mat4 worldViewProjection;
varying vec3 sky;
void main(){
  sky=position;
  gl_Position=worldViewProjection*vec4(position,1.);
}`
const fragmentSource = `
precision highp float;
varying vec3 sky;
uniform float time;
uniform float night;
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
}
void main(){
  vec3 ray=normalize(sky);
  float h=max(.0,ray.y);
  vec2 p=ray.xz/(h+.12)*2.+vec2(.004*time,1.);
  float n=.5*noise(p)+.28*noise(2.15*p)+.14*noise(p*4.25)+.07*noise(p*8.6)+.035*noise(p*17.);
  float cloud=smoothstep(.43,.74,n)*smoothstep(.0,.13,h);
  float sun=clamp(dot(ray,normalize(vec3(.72,.83,-.43))),0.,1.);
  vec3 color=mix(mix(vec3(.79,.81,.82),vec3(.118,.207,.303),night),
    mix(vec3(.11,.345,.57),vec3(.012,.036,.089),night),sqrt(min(1.,1.45*h)));
  vec3 fluff=mix(vec3(.95,.94,.88),vec3(.53,.64,.72),smoothstep(.55,.82,n));
  color=mix(color,fluff*mix(1.,.165,night),cloud);
  color+=vec3(1.,.83,.56)*(.22*pow(sun,9.)+.52*pow(sun,180.)+.66*smoothstep(.99965,.99987,sun))*(1.-.8*cloud)*(1.-.84*night);
  gl_FragColor=vec4(color,1.);
}`
export function portSky(scene: Scene, night: boolean) {
  const sphere = CreateSphere('offshore', { diameter: 720, segments: 24 }, scene)
  sphere.infiniteDistance = true
  sphere.isPickable = false
  const material = new ShaderMaterial(
    'coastal sky',
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ['position'],
      uniforms: ['worldViewProjection', 'time', 'night'],
    },
  )
  sphere.material = material
  material.backFaceCulling = false
  material.setFloat('night', Number(night))
  return (time: number) => material.setFloat('time', time)
}
