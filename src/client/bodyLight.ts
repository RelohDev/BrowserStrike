import type { MirrorTexture } from '@babylonjs/core/Materials/Textures/mirrorTexture'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { clamp, visible, type Level, type Vec } from '../shared/level.ts'
import { smokeLength, type Effect as Zone } from '../shared/rules.ts'
import { practicals, lightSlope } from '../shared/fixtures.ts'
import type { Actor } from './rig.ts'

export const maxBodies = 14,
  bodySlots = 9
export const jointLighting = `

// Seven overlapping segments are projected towards the support plane.
// Each segment widens and loses opacity with distance from the receiver.
// All positions are in metres, irrespective of resolution and zoom.
uniform int actorCount;
uniform vec4 actorPose[${maxBodies * bodySlots}];

float castSegment(vec3 a,vec3 b,float thick,vec2 bias,float diffusion){
  a.xz-=a.y*bias;
  b.xz-=b.y*bias;
  vec3 axis=b-a;
  float t=clamp(-dot(a.xz,axis.xz)/(dot(axis.xz,axis.xz)+.0001),0.,1.);
  vec3 closest=mix(a,b,t);
  float separation=max(.0,closest.y-thick);
  float outer=thick+.036+separation*diffusion;
  float lower=thick*.6;
  float footprint=1.-smoothstep(lower*lower,outer*outer,dot(closest.xz,closest.xz));
  return smoothstep(-.018,.083,closest.y)*footprint*(thick+.032)/outer;
}
float jointShadow(vec3 at,vec3 n){
  if(n.y<.51)return 1.;
  float shade=0.;
  for(int j=0;j<${maxBodies};j++){
    if(j>=actorCount)break;
    int k=j*${bodySlots};
    vec4 center=actorPose[k];
    vec3 pelvis=center.xyz-at;
    if(pelvis.y<-.31||pelvis.y>1.82||dot(pelvis.xz,pelvis.xz)>6.76)continue;
    vec4 light=actorPose[k+8];
    vec2 shift=light.xy;
    float blur=light.z;
    vec3 a=actorPose[k+2].xyz-at;
    vec3 b=actorPose[k+3].xyz-at;
    vec3 c=actorPose[k+4].xyz-at;
    vec3 d=actorPose[k+5].xyz-at;
    vec3 e=actorPose[k+6].xyz-at;
    vec3 f=actorPose[k+7].xyz-at;
    float trunk=castSegment(pelvis,actorPose[k+1].xyz-at,.254,shift,blur);
    float left=max(castSegment(a,b,.125,shift,blur),castSegment(b,c,.096,shift,blur));
    float right=max(castSegment(d,e,.125,shift,blur),castSegment(e,f,.096,shift,blur));
    float ankle=max(castSegment(c,c,.121,shift,.54),castSegment(f,f,.121,shift,.54));
    float weight=light.w*center.w*(1.-smoothstep(1.32,1.82,pelvis.y));
    shade+=weight*(.49*max(max(trunk,left),max(right,ankle))+.24*(max(ankle,left+right)+trunk));
  }
  return 1.-min(shade,.56)*smoothstep(.51,.91,n.y);
}
`

// A wet floor may only reflect bodies the main camera could see. Reject
// occluded, distant and smoke-hidden figures before either GPU pass.
export function admitsBody(level: Level, from: Vec, center: Vec, clouds: Zone[]) {
  const dx = from.x - center.x,
    dy = from.y - center.y,
    dz = from.z - center.z
  return (
    dx * dx + dy * dy + dz * dz < 28 * 28 &&
    smokeLength(from, center, clouds) <= 0.42 &&
    visible(level, from, center)
  )
}

export class BodyLight {
  private readonly level: Level
  private readonly lamps: ReturnType<typeof practicals>
  private readonly lightCache = new WeakMap<Actor, { at: Vec; source: ReturnType<typeof lightSlope> }>()
  private readonly poses = new Float32Array(maxBodies * bodySlots * 4)
  private readonly mirror?: MirrorTexture
  private readonly appended = new Set<AbstractMesh>()
  private readonly active: Actor[] = []
  private readonly night: boolean
  enabled = true
  constructor(scene: Scene, level: Level, night: boolean) {
    this.level = level
    this.night = night
    this.lamps = night ? practicals(level) : []
    this.mirror = scene.textures.find((t) => t.name === 'Burnished concrete') as MirrorTexture | undefined
  }
  get count() {
    return this.active.length
  }
  get mirrored() {
    return this.appended.size
  }
  reset() {
    this.active.length = 0
    const list = this.mirror?.renderList
    if (list && this.appended.size) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (this.appended.has(list[i])) list.splice(i, 1)
      }
    }
    this.appended.clear()
  }
  add(figure: Actor, eye: Vec, clouds: Zone[], height: number, own = false) {
    if (this.active.length >= maxBodies || !figure.root.isEnabled()) return
    if (!own) {
      const root = figure.root.position
      if (!admitsBody(this.level, eye, { x: root.x, y: root.y + height, z: root.z }, clouds)) return
    }
    this.active.push(figure)
    const list = this.mirror?.renderList
    if (!list || own) return
    const add = (m: AbstractMesh) => {
      if (!m.isEnabled() || m.isDisposed() || this.appended.has(m)) return
      list.push(m)
      this.appended.add(m)
    }
    add(figure.near)
    add(figure.far)
    if (figure.held) add(figure.held)
  }
  private light(figure: Actor, at: Vec) {
    const prev = this.lightCache.get(figure)
    if (prev && Math.hypot(prev.at.x - at.x, prev.at.y - at.y, prev.at.z - at.z) < 0.085) return prev.source
    const source = lightSlope(this.level, this.lamps, at)
    this.lightCache.set(figure, { at: { x: at.x, y: at.y, z: at.z }, source })
    return source
  }
  // Babylon has updated bone matrices by the colour pass. Read the actual
  // pose, including IK, landing compression or a simulated fall.
  bind(effect: Effect) {
    let count = 0
    if (this.enabled)
      for (const figure of this.active) {
        if (!figure.root.isEnabled()) continue
        const mesh = figure.near.isEnabled() ? figure.near : figure.far
        if (!mesh.isEnabled()) continue
        const base = count * bodySlots * 4
        const anchors = figure.anchors
        for (let n = 0; n < anchors.length; n++) {
          const point = anchors[n].getAbsolutePosition()
          const j = base + 4 * n
          this.poses[j] = point.x
          this.poses[j + 1] = point.y
          this.poses[j + 2] = point.z
        }
        this.poses[base + 3] = clamp(mesh.visibility, 0, 1)
        const k = base + 32
        if (this.night) {
          const source = this.light(figure, anchors[0].getAbsolutePosition())
          this.poses[k] = source.x
          this.poses[k + 1] = source.z
          this.poses[k + 2] = 0.45 - 0.28 * source.lit
          this.poses[k + 3] = 0.35 + 0.47 * source.lit
        } else {
          // The sharper window shadow already comes from the sun depth pass.
          this.poses[k] = 0.086
          this.poses[k + 1] = -0.037
          this.poses[k + 2] = 0.48
          this.poses[k + 3] = 0.49
        }
        count++
      }
    effect.setInt('actorCount', count)
    if (count) effect.setFloatArray4('actorPose', this.poses)
  }
}
