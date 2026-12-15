import type { Level } from '../shared/level.ts'
import { stairRun } from '../shared/stairs.ts'

export const stepRise = 0.54,
  stepRun = 1.2,
  markerHeight = 0.088
const maxFlights = 4
export function stepLights(level: Level) {
  const out = []
  for (const b of level.blocks) {
    const f = stairRun(b)
    if (f)
      out.push({
        x: b.x,
        z: b.z - f.dir * (b.d * 0.5 + 0.011),
        half: b.w * 0.5 - 0.295,
        dir: f.dir,
        lights: Math.ceil(f.count / 3),
      })
  }
  return out
}
export function stepUniforms(level: Level) {
  const runs = stepLights(level)
  const data = new Array<number>(maxFlights * 4).fill(0)
  runs.slice(0, maxFlights).forEach(({ x, z, half, dir, lights }, i) => {
    data.splice(i * 4, 4, x, z, half, dir * lights)
  })
  return { count: Math.min(maxFlights, runs.length), data }
}

// One descriptor per flight. Solve the nearest luminous segment directly,
// so a long staircase costs the same as a short one.
export const stepShader = `
#ifdef NIGHT_SHIFT
uniform vec4 stepRuns[${maxFlights}];
uniform int stepCount;
vec3 litSteps(vec3 p,vec3 n,vec3 eyeDir,vec3 albedo) {
  for(int j=0;j<${maxFlights};j++){
    if(j>=stepCount) break;
    vec4 r=stepRuns[j];
    float side=abs(p.x-r.x)-r.z;
    if(abs(side)>.46) continue;
    float dir=sign(r.w);
    float along=(p.z-r.y)*dir;
    float k=floor(along/${stepRun}+.5);
    if(k<0. || k>=abs(r.w))continue;
    vec3 l=vec3(-sign(p.x-r.x)*sign(side)*max(0.,abs(side)-.078),${markerHeight}+k*${stepRise}-p.y,dir*(k*${stepRun}-along));
    float d2=dot(l,l);
    if(d2>.17||along>k*${stepRun}+.031)continue;
    vec3 L=l*inversesqrt(max(d2,.000001));
    float fade=(1.-smoothstep(.043,.17,d2))/(1.+d2*82.);
    float face=max(0.,dot(n,L));
    float shine=pow(max(0.,dot(reflect(-L,n),eyeDir)),12.);
    vec3 amber=vec3(1.,.493,.126);
    return amber*fade*(.085+(.17+albedo*.78)*face+.23*shine);
  }
  return vec3(0.);
}
#endif
`
