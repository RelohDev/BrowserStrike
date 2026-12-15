// Shared by the volumetric lighting and drifting fibres.
export const daylight = `
// A window has a steel perimeter and three narrow vertical mullions.
// Radius of the solar disc broadens the penumbra away from each aperture.
float daylight(vec3 p){
  vec4 hall = (p.x > hall0.x + hall0.z) ? hall1 : hall0;
  vec2 q = p.xz - hall.xy;
  if (any(greaterThan(abs(q),hall.zw+.01))) return 0.;
  float side = hall.z-q.x;
  float end = (q.y+hall.w)/(-sun.z);
  float limit = min(side,end);
  float roof = (height-.2-p.y)/sun.y;
  if (roof < .0 || limit < .0) return 0.;
  float blur = .035 + min(limit,roof)*.012;
  if(roof < limit){
    vec2 hit = q + sun.xz*roof;
    float dx = abs(hit.x) - hall.z*.42;
    float bay = 2.*hall.w/ceil(2.*hall.w/5.);
    float dz = mod(hit.y+hall.w,bay);
    float slots = smoothstep(-blur,blur,1.18-abs(dx));
    float bars = min(abs(mod(dx+.3,.6)-.3),abs(dz-bay*.5));
    return slots * (.32+.68*smoothstep(-blur,blur,bars-.07)) * .83;
  }
  float y = p.y + limit*sun.y;
  float lit = smoothstep(-blur,blur,1.2-abs(y-6.6));
  float span = side < end ? hall.w : hall.z;
  float along = side < end ? q.y+sun.z*side : q.x+end;
  float cell = 2.*span/ceil(2.*span/4.5);
  float t = mod(along+span,cell);
  float post = min(t,cell-t);
  float mullion = abs(mod(t+cell*.125,cell*.25)-cell*.125);
  float bar = min(mullion,abs(abs(y-6.6)-.4));
  return lit*smoothstep(-blur,blur,post-.17)*(.22+.78*smoothstep(-blur,blur,bar-.055));
}`
