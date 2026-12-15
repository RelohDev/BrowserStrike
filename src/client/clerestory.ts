import type { Scene } from '@babylonjs/core/scene'
import { Vector2 } from '@babylonjs/core/Maths/math.vector'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { elevation } from './elevation.ts'
import { Crosswind } from './weather.ts'
import type { Level } from '../shared/level.ts'

const vertex = `
precision highp float;
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 worldViewProjection;
uniform mat4 world;
uniform mat4 view;
varying vec3 p;
varying vec3 sight;
varying vec3 outside;
varying vec2 tile;
void main(){
  gl_Position=worldViewProjection*vec4(position,1.);
  p=(world*vec4(position,1.)).xyz;
  // The concrete mirror and the six probe faces have independent views.
  // Derive the eye from the bound view, including the reflected eye.
  sight=p+view[3].xyz*mat3(view);
  outside=-normalize(mat3(world)*normal);
  tile=uv;
}`

const fragment = `
precision highp float;
uniform sampler2D city;
uniform sampler2D grime;
uniform sampler2D street;
uniform float time;
uniform float width;
uniform vec2 sway;
varying vec3 p;
varying vec3 sight;
varying vec3 outside;
varying vec2 tile;
const vec3 sun=vec3(.8147,.48455,-.31773);

float noise(vec2 q){
 vec3 t=fract(q.xyx*vec3(.1351,.3003,.1973));
 t+=dot(t,t.yzx+7.82);
 return fract((t.x+t.y)*t.z);
}

// The second layer is a row of roof profiles, sampled in metres from the
// actual pane. Beyond it the horizon follows the azimuth, not the pane UV.
vec3 backdrop(vec3 ray,float frost,float sky){
 vec3 horizon=p+ray*122.;
 float turn=atan(horizon.z,horizon.x)*.63661977+1.01;
 float u=1.-abs(mod(turn,2.)-1.);
 float v=.477+horizon.y*.00672;
 vec2 link=vec2(u,clamp(v,.014,.973));
 vec3 distant=texture2D(city,link,1.1+frost*1.6).rgb;
 float light=dot(ray,sun);
#ifdef RAINY
 vec3 zenith=vec3(.072,.154,.285);
 vec3 air=vec3(.278,.423,.614);
 float haze=.128;
#else
 vec3 zenith=vec3(.398,.658,.857);
 vec3 air=mix(vec3(.704,.86,.956),vec3(1.,.839,.561),pow(max(.0,light),4.));
 float haze=.115;
#endif
 float overhead=smoothstep(.86,1.06,v);
 vec3 colour=mix(distant,zenith,overhead);
 colour=mix(colour,air,haze);
 if(sky<.5 && abs(outside.y)<.2){
    vec3 side=vec3(outside.z,0.,-outside.x);
    float facing=max(.105,dot(outside,ray));
    float inner=abs(outside.x)>.5 && abs(p.x)<width*.5-1.?1.:0.;
    float depth=mix(10.24,6.35,inner);
    vec3 far=p+ray*(depth/facing);
    float x=dot(far,side)+54.+23.*outside.x-11.*outside.z;
    vec2 sampleAt=vec2(x/96.,(far.y+inner*.63)/28.);
    vec4 nearView=texture2D(street,sampleAt,.22+1.23*frost);
    // Mips around the silhouette are stored with transparent black.
    vec3 cover=nearView.rgb/max(.08,nearView.a);
    #ifdef RAINY
    // Warm lamps in the sheds across the service road, behind the glass.
    cover+=max(cover.r-.47,.0)*vec3(1.05,.48,.16);
#endif
    cover=mix(cover,air,.092+haze*.31);
    colour=mix(colour,cover,nearView.a*(1.-smoothstep(24.,28.,far.y)));
    // Two cables share supports on the opposite eaves. First and second
    // transverse modes have nodes at every insulator.
    vec3 close=p+ray*(3.74/facing);
    float s=dot(close,side)+8.7*outside.x+11.7*outside.z;
    float t=fract(s/18.5);
    float sag=t*(1.-t);
    float line=close.y-(10.27-3.98*sag+sin(t*3.14159)*sway.x+sin(t*6.28318)*sway.y);
    float aa=max(fwidth(line)*.7,.008);
    float d=min(abs(line),abs(line-.27+.28*sag));
    float wire=(1.-smoothstep(.021-aa,.021+aa,d))*min(1.,.042/aa);
    colour*=1.-.52*wire;
 }
#ifndef RAINY
 float disc=clamp(dot(ray,normalize(sun)),.0,1.);
 float glare=pow(disc,27.);
 colour+=vec3(1.,.748,.451)*(.149*glare+.36*pow(glare,9.)+.52*pow(glare,141.));
#endif
 return colour;
}

#ifdef RAINY
// Thin films collect between vertical streaks on the panes. Elliptical
// moving beads refract the roofline. Suppress sub-pixel drops in the distance.
vec3 runoff(vec2 st){
  float aa=length(fwidth(st));
  float lane=floor(st.x*8.);
  float id=noise(vec2(5.,lane));
  float t=time*(.119+.21*id)+id*71.;
  float phase=t+.069*sin(6.283*t);
  vec2 g=st*vec2(8.,2.74)+vec2(.079*sin(15.*st.y+id*173.),phase);
  float spot=noise(floor(g));
  vec2 q=fract(g)-.5;
  q.x+=.43*(spot-.5);
  vec2 r=q*vec2(1.,1.43);
  float radius=.063+.096*spot;
  float drop=1.-smoothstep(radius*.5,radius*1.38,length(r));
  float trail=exp(-abs(q.x)*33.)*smoothstep(.0,.13,q.y)*(1.-smoothstep(.25,.5,q.y));
  float fade=1.-smoothstep(.013,.062,aa);
  return vec3(r*drop,.078*trail+drop*(.028+q.y*2.7))*fade;
}
#endif
float wireMesh(vec2 position){
 vec2 span=max(fwidth(position),vec2(.001));
 vec2 d=abs(fract(position+.5)-.5);
 vec2 grid=(1.-smoothstep(.033-span*.53,.033+span*.53,d))*min(.093/span,1.);
 return max(grid.x,grid.y)*(1.-smoothstep(.49,1.2,max(span.x,span.y)));
}
void main(){
  vec3 ray=normalize(sight);
  float sky=abs(outside.y);
  vec2 pane=mix(vec2(tile.x,(p.y-5.4)/2.4),tile,sky);
  vec2 q=clamp(pane,.0,1.);
  vec2 grid=mix(vec2(4.,3.),vec2(4.,2.),sky);
  vec2 cell=floor(q*grid);
  vec2 d=abs(fract(q*grid)-.5)*2.;
  float edge=smoothstep(.74,1.,max(d.x,d.y));
  // Sample dirt in pane space, with a different frost pattern for each bay.
  float key=noise(cell+vec2(floor(dot(outside,p)*.25),outside.z*11.41));
  vec3 dirt=texture2D(grime,vec2(.51)+q*.48).rgb;
  float coating=clamp(1.34-1.42*dirt.g,.02,1.);
  float frost=clamp(.055+.27*key+coating*.19+edge*.23+sky*.16,.0,1.);
  float slant=abs(dot(ray,outside));
  float grazing=pow(max(.0,1.-slant),4.);
  vec3 warped=normalize(ray+vec3(dirt.g-.74,dirt.r-.635,dirt.b-.775)*.036);
#ifdef RAINY
  vec2 wetUV=mix(vec2(p.x+p.z,p.y),p.xz,sky);
  vec3 bead=runoff(wetUV);
  warped=normalize(warped+vec3(bead.x,bead.y,bead.x)*.58);
#endif
  vec3 colour=backdrop(warped,frost,sky);
  float warmth=clamp(dot(outside,normalize(sun))+.1,.0,1.);
#ifdef RAINY
  vec3 wash=mix(vec3(.071,.151,.277),vec3(.165,.291,.447),warmth);
  vec3 base=colour*vec3(1.02,1.11,1.16);
#else
  vec3 wash=mix(vec3(.716,.848,.913),vec3(1.,.9,.684),warmth);
  vec3 base=colour*vec3(1.07,1.037,1.);
#endif
  colour=mix(base,wash,clamp(frost+.28*grazing,.0,.84));
  vec2 metal=mix(vec2((p.x+p.z)*11.,p.y*11.),p.xz*11.,sky);
  float wires=wireMesh(vec2(metal.x+metal.y,metal.y-metal.x)*.68);
  colour*=.995-.26*coating-.068*edge-.055*key-.115*wires;
  colour+=.052*dirt*wash;
#ifdef RAINY
  colour+=vec3(.49,.72,.92)*bead.z;
#endif
  gl_FragColor=vec4(colour,1.);
}`

// These panes stay opaque in the depth buffer. They do not sample other
// rooms or actors and cannot open a line of sight across the factory wall.
export function highWindows(scene: Scene, level: Level, night: boolean) {
  const m = new ShaderMaterial(
    'clerestory',
    scene,
    { vertexSource: vertex, fragmentSource: fragment },
    {
      attributes: ['position', 'normal', 'uv'],
      uniforms: ['world', 'worldViewProjection', 'view', 'time', 'width', 'sway'],
      samplers: ['city', 'grime', 'street'],
      defines: night ? ['#define RAINY'] : [],
    },
  )
  const city = new Texture(
    '/materials/district' + (night ? '-night' : '') + '.webp',
    scene,
    false,
    true,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  city.wrapU = city.wrapV = Texture.CLAMP_ADDRESSMODE
  const dirt = new Texture('/materials/mill.webp', scene, false, true, Texture.TRILINEAR_SAMPLINGMODE)
  const strip = elevation(scene, night)
  m.setTexture('city', city)
  m.setTexture('street', strip)
  m.setTexture('grime', dirt)
  m.setFloat('width', level.w)
  const wind = new Crosswind(),
    sway = new Vector2()
  let last = -1
  for (const mesh of scene.meshes) {
    const name = mesh.material?.name
    if (name === 'glass' || name === 'frost') mesh.material = m
  }
  const apply = (seconds: number) => {
    if (last === seconds) return
    if (last >= 0) wind.step(seconds - last, night ? 1.57 : 1)
    last = seconds
    m.setFloat('time', seconds)
    m.setVector2('sway', sway.set(wind.main.value, wind.ripple.value))
  }
  apply(0)
  return apply
}
