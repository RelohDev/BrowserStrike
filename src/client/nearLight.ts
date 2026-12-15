// Short-range corrections applied to the high-resolution pass. All distances
// use the same camera-space depth as the main lighting shader.
export const nearLight = `
vec2 pixelCenter(vec2 uv) {
  return clamp((floor(uv/pixel)+.5)*pixel,pixel*.5,vec2(1.)-pixel*.5);
}
#ifdef FINE_LIGHT
vec3 toScreen(vec3 v){
  return vec3(.5*vec2(dot(v,rightAxis),dot(v,upAxis))/vec2(dot(rightAxis,rightAxis),dot(upAxis,upAxis)),dot(v,forwardAxis));
}
// A short ray toward the active source fills gaps below small fittings
// missed by the large shadow map. Screen exits, grazing self-intersection
// and distant foreground silhouettes contribute nothing.
float nearShadow(vec3 p,vec3 normal,float depth,vec3 dir,float facing) {
  if(depth<.72 || depth>21. || facing<.075)return 1.;
  vec3 start=toScreen(p+normal*(.003+depth*.00035));
  vec3 march=toScreen(dir);
  float cover=0.;
  float thickness=.068+.0025*depth;
  for(int j=0;j<16;j++) {
    float q=float(j)/15.;
    float t=.018+q*(.139+q*.339);
    vec3 screen=start+march*t;
    vec2 uv=screen.xy/screen.z+.5;
    if(any(greaterThan(abs(uv-.5),vec2(.497))))break;
    uv=pixelCenter(uv);
    float hit=zAt(uv);
    float dz=screen.z-hit;
    float raised=dot(normal,rayFor(uv)*hit-p);
    float occ=smoothstep(.002,.016,dz)*(1.-smoothstep(thickness*.54,thickness,dz));
    cover=max(cover,occ*smoothstep(.003,.018,raised)*(1.-.83*q*q));
  }
  float falloff=smoothstep(.72,1.36,depth)*(1.-smoothstep(12.,21.,depth))*smoothstep(.075,.37,facing);
  return 1.-cover*.82*falloff;
}
#endif

// The previous curve saturated well-lit paint. A continuous shoulder
// preserves colour ratios on the wall as well as readable bright signage.
vec3 shoulder(vec3 colour) {
  float peak=max(colour.r,max(colour.g,colour.b));
  if(peak<=.72)return colour;
  float roll=.72+.28*(1.-exp(-3.57143*(peak-.72)));
  vec3 hue=colour/peak;
  return roll*mix(hue,vec3(1.),.26*smoothstep(1.,1.78,peak));
}
`
