// The first post-process holds the original scene. On Ultra we insert an
// additional half-size pass before grading. Its input keeps the scattered
// light, its output carries skylight visibility, visibility to the principal
// emitter and a depth guide, all in one linearly encoded RGBA8 surface.
export const horizon = `
#ifdef VOLUME_SHADOW
// Align both half-size render targets to one actual source pixel. Directly
// rounding interpolated UVs at texel boundaries can change the choice of
// neighbour between the two passes, especially at odd viewport sizes.
vec2 guideUV(ivec2 ix){return (vec2(ix)*2.+1.5)*pixel;}
#endif
#ifdef HORIZON_PASS
// Eight azimuths, four samples in each. A near object and the wall behind
// it may cover the same arc of sky. Estimate the maximum blocked angle in
// each direction rather than counting both contributions.
float skyVisibility(vec2 uv,vec3 p,vec3 n,float z){
  float radius=clamp(z*.076,.08,.82);
  vec2 span=min(vec2(.097),.5*radius/(z*vec2(length(rightAxis),length(upAxis))));
  float seed=hash(gl_FragCoord.xy);
  float a=seed*.78539816;
  vec2 dir=vec2(cos(a),sin(a));
  float blocked=0.;
  float invR2=1./(radius*radius);
  for(int j=0;j<8;j++){
    float limit=0.;
    float offset=.88+.24*fract(seed+float(j)*.618034);
    for(int k=0;k<4;k++){
      float step=(float(k)+.69)*.25;
      vec3 d=delta(uv+dir*span*(step*step*offset),p);
      float d2=dot(d,d)+1.e-7;
      float elevation=dot(n,d)*inversesqrt(d2)-.078;
      limit=max(limit,elevation*max(0.,1.-d2*invR2));
    }
    blocked+=limit;
    dir=mat2(.70710678,.70710678,-.70710678,.70710678)*dir;
  }
  return 1.-min(.62,blocked*(1.32/8.));
}

void main(){
  vec2 uv=guideUV(ivec2(gl_FragCoord.xy));
  float z=zAt(uv);
  vec3 p=rayFor(uv)*z;
  float sky=1.,source=1.;
  if(z>.01 && z<84.){
    vec3 n=normalAt(uv,p);
    sky=skyVisibility(uv,p,n,z);
    if(z>.72 && z<21.) {
#ifdef NIGHT_SHIFT
      vec3 tint;
      vec3 light=fixture(eye+p,tint);
      vec3 dir=light*inversesqrt(max(.0001,dot(light,light)));
      if(dir.y>.42)source=nearShadow(p,n,z,dir,dot(dir,n));
#else
      vec3 dir=normalize(sun);
      source=nearShadow(p,n,z,dir,dot(dir,n));
#endif
    }
  }
  // 1.30 mm precision through 85 m. Never interpolate these channels.
  float q=floor(clamp(z*768.,0.,65535.)+.5);
  gl_FragColor=vec4(sky,source,floor(q/256.)/255.,mod(q,256.)/255.);
}
#elif defined(FINE_LIGHT)
uniform sampler2D hazeMap;

// Lift the nearby estimates onto the original surface. A simple
// difference of camera depths would reject neighbouring samples on a
// receding floor. Measure distance to the pixel's tangent plane instead.
vec2 resolveShadow(vec3 point,vec3 n,float z,out vec4 air) {
  ivec2 size=textureSize(textureSampler,0);
  vec2 coord=(gl_FragCoord.xy-1.5)*.5;
  ivec2 base=ivec2(floor(coord+.5));
  vec2 pos=coord-vec2(base);
  float invPlane=1./(.004+z*.00115);
  float invZ=1./max(.025,z*.051);
  vec2 sum=vec2(0.);
  float weight=0.,softWeight=0.;
  air=vec4(0.);
  for(int j=0;j<9;j++){
    ivec2 offset=ivec2(j%3,j/3)-1;
    ivec2 ix=clamp(base+offset,ivec2(0),size-1);
    vec4 stored=texelFetch(textureSampler,ix,0);
    float depth=dot(stored.ba,vec2(256.,1.))*(255./768.);
    vec2 uv=guideUV(ix);
    vec3 diff=rayFor(uv)*depth-point;
    // Separable quadratic B-spline, continuous as the central tap changes.
    vec2 d=abs(pos-vec2(offset));
    vec2 spline=mix(.75-d*d,.5*(1.5-d)*(1.5-d),step(vec2(.5),d));
    float spatial=spline.x*spline.y;
    float dz=(depth-z)*invZ;
    float scatter=spatial/(1.+dz*dz);
    softWeight+=scatter;
    air+=texelFetch(hazeMap,ix,0)*scatter;
    float gap=dot(n,diff)*invPlane;
    float w=spatial/(1.+gap*gap+dz*dz*.14);
    weight+=w;
    sum+=w*stored.rg;
  }
  // Keep the correct thin foreground silhouette when all depth
  // samples belong to the background, e.g. a cable across the skylight.
  air/=max(softWeight,.025);
  return mix(vec2(1.),sum/max(weight,.001),smoothstep(.012,.14,weight));
}
#endif
`
