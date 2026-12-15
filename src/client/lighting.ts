import { stepUniforms, stepShader } from './stepLights.ts'
import { horizon } from './horizon.ts'
import { nearLight } from './nearLight.ts'
import '@babylonjs/core/Rendering/depthRendererSceneComponent'
import type { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Constants } from '@babylonjs/core/Engines/constants'
import { jointLighting, type BodyLight } from './bodyLight.ts'
import { daylight } from './daylight.ts'
import { probeTexture } from './probeTexture.ts'
import { lightField } from './irradiance.ts'
import { Effect } from '@babylonjs/core/Materials/effect'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { PostProcess } from '@babylonjs/core/PostProcesses/postProcess'
import type { Scene } from '@babylonjs/core/scene'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Level } from '../shared/level.ts'

// Reconstruct the scene from *metric* view depth. The kernel stays the same
// size in metres when changing resolution or zoom. No temporal history.
Effect.ShadersStore.pressLightPixelShader = `
precision highp float;
varying vec2 vUV;
uniform highp sampler2D textureSampler;
uniform highp sampler2D depthMap;
uniform sampler2D sceneColor;
#ifndef CUSTOM_LEVEL
uniform highp sampler3D field;
uniform highp sampler3D probeMap;
uniform vec2 probeInfo;
uniform highp sampler2DShadow sunDepth;
uniform vec3 invBounds;
uniform vec3 taskLight;
uniform mat4 sunView;
uniform float texel;
// Three colour slabs packed along the z axis. Clamp within each slab so
// hardware filtering never mixes coefficients from different channels.
vec3 diffuseBounce(vec3 pos,vec3 normal){
  vec3 t=(pos+.52*normal)*invBounds+vec3(.5,0.,.5);
  t.z=clamp(t.z,probeInfo.y,1.-probeInfo.y)/3.;
  vec3 stepZ=vec3(0.,0.,1./3.);
  vec4 basis=vec4(1.5,normal*(255./110.));
  float bias=dot(normal,vec3(128./110.));
  vec3 flux=vec3(dot(texture(probeMap,t),basis),dot(texture(probeMap,t+stepZ),basis),dot(texture(probeMap,t+2.*stepZ),basis))-bias;
#ifdef NIGHT_SHIFT
  return mix(vec3(.64,.73,.85),sqrt(clamp(flux,.003,1.6)),probeInfo.x);
#else
  return mix(vec3(1.),.36+1.23*sqrt(clamp(flux,.015,1.)),probeInfo.x);
#endif
}
float visibility(vec3 p){
  vec3 coord=(sunView*vec4(p,1.)).xyz*.5+.5;
  coord.z-=.00012;
  vec3 d=vec3(texel*.78,texel*.78,0.);
  return .25*(texture(sunDepth,coord-d)+texture(sunDepth,coord+d)+
              texture(sunDepth,coord+vec3(d.x,-d.y,0.))+texture(sunDepth,coord+vec3(-d.x,d.y,0.)));
}
#endif
uniform vec3 eye;
uniform vec3 rightAxis;
uniform vec3 upAxis;
uniform vec3 forwardAxis;
uniform vec2 pixel;
uniform vec4 hall0;
uniform vec4 hall1;
uniform float height;
uniform vec3 clouds[12];
uniform int cloudCount;
const vec3 sun = vec3(1.,.595,-.39);
const mat2 turn = mat2(-.73737,.67549,-.67549,-.73737);

vec3 rayFor(vec2 p){
  return forwardAxis + rightAxis*(p.x*2.-1.) + upAxis*(p.y*2.-1.);
}
float zAt(vec2 p) { return texture2D(depthMap,p).r; }
float hash(vec2 p) { return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))); }

${daylight}
${nearLight}
${stepShader}

vec3 delta(vec2 uv,vec3 here) {
  vec2 t=pixelCenter(uv);
  return rayFor(t)*zAt(t)-here;
}
vec3 tangent(vec2 uv,vec2 duv,vec3 here){
  vec3 a=delta(uv+duv,here);
  vec3 b=-delta(uv-duv,here);
  return dot(a,a)<dot(b,b) ? a : b;
}
vec3 normalAt(vec2 uv,vec3 here){
  vec3 n=cross(tangent(uv,vec2(0.,pixel.y),here),tangent(uv,vec2(pixel.x,0.),here));
  return n*inversesqrt(max(dot(n,n),1.e-16));
}
float contact(vec3 here,vec3 normal,float depth,float seed) {
  float radius=clamp(depth*.076,.08,.82);
  vec2 size=min(vec2(.097),.5*radius/(depth*vec2(length(rightAxis),length(upAxis))));
  float angle=6.283185*seed;
  vec2 dir=vec2(cos(angle),sin(angle));
  float sum=0.;
  for(int i=0;i<AO_COUNT;i++){
    dir=turn*dir;
    float t=(float(i)+.5)/float(AO_COUNT);
    vec3 d=delta(vUV+size*dir*t,here);
    float d2=dot(d,d)+.000001;
    float facing=max(0.,dot(normal,d)*inversesqrt(d2)-.075);
    sum+=facing*max(0.,1.-d2/(radius*radius));
  }
  return 1.-min(.63,sum*(2.5/float(AO_COUNT)));
}

#ifdef NIGHT_SHIFT
// The same centres, spacing and diffuser width as the strip lights in art.ts.
// Return the displacement to the nearest point of the luminous segment.
vec3 fixture(vec3 p,out vec3 tint) {
  vec4 hall=p.x>hall0.x+hall0.z?hall1:hall0;
  vec2 q=p.xz-hall.xy;
  float bay=2.*hall.w/ceil(2.*hall.w/5.);
  float a=abs(q.x)-.514*hall.z;
  float x=clamp(a,-1.34,1.34)-a;
  tint=q.x<0.?vec3(1.,.51,.205):vec3(.385,.765,1.);
  if(any(greaterThan(abs(q),hall.zw))) tint=vec3(0.);
  return vec3(q.x<0.?-x:x,height-1.42-p.y,.5*bay-mod(q.y+hall.w,bay));
}
#endif

${horizon}
#ifdef SCATTER
// Integrate only the low frequency light transport at half width and height.
// Store light diffusion in RGB and single scattering in A; preserve scene colour.
void main(){
  float mist=0.;
  vec3 electric=vec3(0.);
#ifdef VOLUME_SHADOW
  vec2 centre=guideUV(ivec2(gl_FragCoord.xy));
#else
  vec2 centre=vUV;
#endif
#ifndef CUSTOM_LEVEL
  vec3 ray=rayFor(centre);
  float seed=hash(gl_FragCoord.xy);
  vec3 toEye=-normalize(ray);
  float farT=min(27.,length(ray)*zAt(centre));
    float fog=0.;
    for(int j=0;j<VOL_COUNT;j++){
      float t=(float(j)+seed)*farT/float(VOL_COUNT);
      vec3 samplePoint=eye-toEye*t;
#ifdef NIGHT_SHIFT
      vec3 tint;
      vec3 l=fixture(samplePoint,tint);
      float radial=dot(l.xz,l.xz);
      float shaft=exp(-radial/(.085+.123*l.y*l.y))*smoothstep(-.02,.16,l.y)/(1.+.63*l.y*l.y);
      electric+=tint*shaft;
#else
      float scatter=daylight(samplePoint);
#ifdef VOLUME_SHADOW
      vec3 coord=(sunView*vec4(samplePoint,1.)).xyz*.5+.5;
      scatter*=texture(sunDepth,coord);
#endif
      fog+=scatter;
#endif
    }
    float mie=pow(max(0.,dot(-toEye,normalize(sun))),5.);
    float density=farT*fog/float(VOL_COUNT);

  mist=1.-exp(-density*(.021+.047*mie));
  electric*=farT*.49/float(VOL_COUNT);
#endif
  // Diffusion around bright windows and lamps, sampled before the tone curve.
  vec3 glow=vec3(0.);
  vec2 axis=vec2(.001,.0);
  for(int k=0;k<BLOOM_COUNT;k++){
    vec2 duv=axis*(1.+float(k)*1.6)*vec2(pixel.x/pixel.y,1.);
    vec3 bright=texture2D(textureSampler,centre+duv).rgb;
    glow+=bright*smoothstep(.71,.99,dot(bright,vec3(.29,.6,.11)));
    axis=turn*axis;
  }

  gl_FragColor=vec4(glow/float(BLOOM_COUNT)+electric,mist);
}
#elif !defined(HORIZON_PASS)
#ifdef SOFT_SHADOW
${jointLighting}
#endif
void main(){
#ifdef FINE_LIGHT
  vec4 air=vec4(0.);
#else
  vec4 air=texture2D(textureSampler,vUV);
#endif
  vec3 col=texture2D(sceneColor,vUV).rgb;
  vec3 ray=rayFor(vUV);
  float seed=hash(gl_FragCoord.xy);
  float z=zAt(vUV);
  vec3 here=ray*z;
  vec3 point=eye+here;
  vec3 toEye=-normalize(ray);
  float closestCloud=10000.;
  for(int i=0;i<12;i++){
    if(i>=cloudCount) break;
    vec3 center=clouds[i]-eye;
    vec3 d=center+toEye*clamp(-dot(center,toEye),0.,length(here));
    closestCloud=min(closestCloud,dot(d,d));
  }
  if(z>.01 && closestCloud>9.){
    vec3 n=normalAt(vUV,here);
#ifdef FINE_LIGHT
    vec2 local=resolveShadow(here,n,z,air);
    float ao=local.x;
#else
    float ao=contact(here,n,z,seed);
#endif
#ifdef SOFT_SHADOW
    col*=jointShadow(point,n);
#endif
    col*=mix(vec3(.94,.97,1.),vec3(1.),ao)*mix(1.,ao,smoothstep(.04,.31,z));
#ifndef CUSTOM_LEVEL
    vec4 bounce=texture(field,(point+n*.41)*invBounds+vec3(.5,0.,.5));
    float shelter=1.-.44*bounce.r-.34*bounce.g;
    float clearSun=visibility(point+n*.034);
    float light=daylight(point)*clearSun;
    float direct=max(.0,dot(n,normalize(sun)));
    float luminous=smoothstep(.61,.96,max(col.r,max(col.g,col.b)));
    float strength=mix(.75,1.,smoothstep(.15,1.1,z));
#ifdef NIGHT_SHIFT
    vec3 tint;
    vec3 l=fixture(point,tint);
    float d2=max(dot(l,l),.0001);
    vec3 ld=l*inversesqrt(d2);
    vec3 indirect=diffuseBounce(point,n);
    float occlusion=max(.20,shelter);
    vec3 fill=vec3(.17,.22,.305)+indirect*1.17;
    fill+=vec3(.14,.36,.53)*bounce.b+vec3(.43,.17,.047)*bounce.a;
    float facing=max(.0,dot(n,ld));
    float cone=smoothstep(.42,.92,ld.y);
    float energy=cone*min(1.7,18./(d2+.73))*facing;
    float gate=.3+.7*max(indirect.r,max(indirect.g,indirect.b));
#ifdef FINE_LIGHT
    if(energy>.012 && closestCloud>17.) energy*=local.y;
#endif
    fill+=tint*energy*gate;
    vec3 night=fill*occlusion + vec3(.12,.25,.49)*light*(direct+.28);
    float polished=pow(max(0.,dot(reflect(-ld,n),toEye)),42.);
    col*=mix(night,vec3(1.14),luminous)*strength+(1.-strength);
    col+=.56*polished*tint*energy*gate*occlusion;
    if(z<23. && point.y<3.36)col+=litSteps(point,n,toEye,col)*strength*(1.-smoothstep(17.,23.,z));
    col+=vec3(.027,.059,.093)*(1.-exp(-min(length(here),35.)*.065));
#else
    vec3 shade=vec3(.68,.77,.84)*mix(1.,1.16,luminous);
    shade*=max(.4,shelter)*mix(.82,1.,clearSun);
    shade+=vec3(.2,.48,.64)*bounce.b+vec3(.54,.28,.09)*bounce.a;
    shade*=diffuseBounce(point,n);
#ifdef FINE_LIGHT
    if(light>.06 && closestCloud>17.) light*=local.y;
#endif
    vec3 gold=vec3(1.,.73,.42)*(.39+direct*1.69);
    col*=mix(shade+light*gold,vec3(1.09),luminous)*strength+(1.-strength);
    float farT=min(27.,length(here));
    // Bound the integration by full resolution depth at silhouettes.
    col+=vec3(1.,.809,.55)*min(air.a,farT*.041);
    col+=vec3(.044,.052,.054)*(1.-exp(-farT*.044));
#endif
#ifdef NIGHT_SHIFT
    // A small tungsten task light points down the proofing table. Keep the
    // falloff bounded by the worktop so no pool of light leaks downstairs.
    vec3 deskRay=taskLight-point;
    float lampD=dot(deskRay,deskRay);
    if(lampD<1.6 && deskRay.y<.616) {
      vec3 L=deskRay*inversesqrt(max(.0002,lampD));
      float cosine=dot(L,vec3(-.16,.9695,-.185));
      float hood=smoothstep(.57,.905,cosine);
      float scatter=(.07+hood)*max(.0,dot(n,L))*(1.-smoothstep(.48,1.56,lampD))/(.42+lampD);
      vec3 amber=vec3(1.,.51,.18);
      col+=amber*(.13+.73*col)*scatter;
      col+=amber*(1.-smoothstep(.002,.0042,lampD))*.46;
    }
#endif
#endif
  }
#ifdef NIGHT_SHIFT
  col+=air.rgb*.43;
#else
  col+=air.rgb*.24;
#endif
  if(closestCloud<17.) col=mix(texture2D(sceneColor,vUV).rgb,col,smoothstep(9.,17.,closestCloud));
  vec2 d=vUV-.5;
  col*=1.09-.47*dot(d,d);
  col=max(vec3(.0),col-.019);
#ifndef CUSTOM_LEVEL
  col=shoulder(col);
#endif
  col=col*(1.18+.45*col)/(.114*col+1.+.514*col*col);
  col+=vec3(.004,.01,.017)+(seed-.5)*.009;
  gl_FragColor=vec4(col,1.);
}
#endif`

export function installLighting(
  scene: Scene,
  cam: FreeCamera,
  quality: number,
  level: Level,
  custom: boolean,
  shadow: ShadowGenerator,
  night = false,
  bodies?: BodyLight,
) {
  const engine = scene.getEngine()
  const caps = engine.getCaps()
  if (!caps.textureFloatRender && !caps.textureHalfFloatRender) return
  const depth = scene.enableDepthRenderer(cam, false, true, Texture.NEAREST_SAMPLINGMODE, true).getDepthMap()
  const max = quality === 3
  const probes = custom ? undefined : probeTexture(scene, level, night)
  let field: RawTexture3D | undefined
  if (!custom) {
    const { w, h, d, data } = lightField(level)
    field = new RawTexture3D(
      data,
      w,
      h,
      d,
      Constants.TEXTUREFORMAT_RGBA,
      scene,
      false,
      false,
      Texture.BILINEAR_SAMPLINGMODE,
    )
    field.wrapU = field.wrapV = field.wrapR = Texture.CLAMP_ADDRESSMODE
  }
  // Babylon sizes the input of a pass. The original image remains in
  // air, while the two half-size targets hold radiance and visibility.
  const fine = max && !custom
  const stage = (name: 'Window haze' | 'Local visibility' | 'Late shift') => {
    const scatter = name === 'Window haze',
      estimate = name === 'Local visibility'
    return new PostProcess(
      name,
      'pressLight',
      [
        'eye',
        'rightAxis',
        'upAxis',
        'forwardAxis',
        'pixel',
        'hall0',
        'hall1',
        'height',
        'clouds',
        'cloudCount',
        'actorCount',
        'actorPose',
        'invBounds',
        'stepRuns',
        'stepCount',
        'taskLight',
        'probeInfo',
        'sunView',
        'texel',
      ],
      ['depthMap', 'field', 'probeMap', 'sunDepth', 'sceneColor', 'hazeMap'],
      scatter ? 1 : 0.5,
      cam,
      Texture.BILINEAR_SAMPLINGMODE,
      engine,
      false,
      (bodies && !scatter && !estimate ? '#define SOFT_SHADOW\n' : '') +
        (fine && !scatter ? '#define FINE_LIGHT\n' : '') +
        (estimate ? '#define HORIZON_PASS\n' : '') +
        (night && !custom ? '#define NIGHT_SHIFT\n' : '') +
        (scatter ? '#define SCATTER\n' : '') +
        '#define AO_COUNT ' +
        (max ? 20 : 10) +
        '\n#define VOL_COUNT ' +
        (max ? 32 : 16) +
        '\n#define BLOOM_COUNT ' +
        (max ? 24 : 12) +
        (custom ? '\n#define CUSTOM_LEVEL' : max ? '\n#define VOLUME_SHADOW' : ''),
    )
  }
  const air = stage('Window haze'),
    estimate = fine ? stage('Local visibility') : undefined,
    grade = stage('Late shift')
  const main = level.rooms?.[0] ?? { x: 0, z: 0, w: level.w, d: level.d, ceiling: 9 }
  const steps = stepUniforms(level)
  const table = level.blocks.find((b) => b.kind === 'box' && b.surface === 'biuro' && b.w > 1)
  const annex = level.rooms?.[1] ?? main
  const centers = new Array<number>(36).fill(0)
  let count = 0
  for (const post of estimate ? [air, estimate, grade] : [air, grade])
    post.onApply = (effect) => {
      if (post === grade) {
        effect.setTextureFromPostProcess('sceneColor', air)
        if (estimate) effect.setTextureFromPostProcess('hazeMap', estimate)
        bodies?.bind(effect)
      }
      effect.setTexture('depthMap', depth)
      if (field && probes && post !== estimate) {
        if (night && post === grade) {
          effect.setInt('stepCount', steps.count)
          if (steps.count) effect.setArray4('stepRuns', steps.data)
          if (table)
            effect.setFloat3('taskLight', table.x + 0.175, table.y + table.h * 0.5 + 0.592, table.z - 1.078)
          else effect.setFloat3('taskLight', 0, -500, 0)
        }
        effect.setTexture('probeMap', probes.tex)
        effect.setFloat2('probeInfo', probes.strength, probes.edge)
        effect.setTexture('field', field)
        effect.setFloat3('invBounds', 1 / level.w, 0.1, 1 / level.d)
        const map = shadow.getShadowMapForRendering()
        effect.setMatrix('sunView', shadow.getTransformMatrix())
        effect.setFloat('texel', 1 / (map?.getSize().width ?? 2048))
        effect.setDepthStencilTexture('sunDepth', map)
      }
      const m = cam.getWorldMatrix().m
      const sy = Math.tan(cam.fov * 0.5),
        sx = sy * engine.getAspectRatio(cam)
      effect.setVector3('eye', cam.globalPosition)
      effect.setFloat3('rightAxis', m[0] * sx, m[1] * sx, m[2] * sx)
      effect.setFloat3('upAxis', m[4] * sy, m[5] * sy, m[6] * sy)
      effect.setFloat3('forwardAxis', m[8], m[9], m[10])
      effect.setFloat2('pixel', 1 / air.width, 1 / air.height)
      effect.setFloat4('hall0', main.x, main.z, main.w / 2, main.d / 2)
      effect.setFloat4('hall1', annex.x, annex.z, annex.w / 2, annex.d / 2)
      effect.setFloat('height', main.ceiling)
      effect.setInt('cloudCount', count)
      if (count) effect.setArray3('clouds', centers)
    }
  return (effects: { kind: number; pos: { x: number; y: number; z: number } }[]) => {
    count = 0
    for (const { kind, pos } of effects)
      if (kind === 7 && count < 12) {
        centers[3 * count] = pos.x
        centers[3 * count + 1] = pos.y
        centers[3 * count + 2] = pos.z
        count++
      }
  }
}
