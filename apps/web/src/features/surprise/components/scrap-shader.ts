import { strokes, tearLength, tearTop } from './paper-motion';
import { paperCamera, paperCommon } from './paper-shader';

export const scraps = 190;
export const scrapVertices = 15;
export const sparks = 130;

const flight = `
// Every stroke of the tear: its start, its end, and the shares of the way
// between which it tears.
uniform vec4 uStrokes[${strokes.length}];
// When the tear passes a height: tornAt in paper-motion.ts, solved for time.
float momentAt(float y) {
  float torn = (float(${tearTop}) - y) / float(${tearLength});
  vec4 stroke = uStrokes[0];
  for (int next = 1; next < ${strokes.length}; next += 1) {
    if (torn > uStrokes[next].z) stroke = uStrokes[next];
  }
  float share = clamp((torn - stroke.z) / (stroke.w - stroke.z), 0.0, 1.0);
  return mix(stroke.x, stroke.y, 0.5 - sin(asin(1.0 - 2.0 * share) / 3.0));
}
float random(float salt) { return hash(float(gl_InstanceID) * 1.37 + salt * 31.7 + 1.0); }
`;

// Scraps burst from the tear, lose their speed to the air, and tumble down
// until they have left the picture below.
export const scrapVertex = `${paperCommon}${paperCamera}${flight}
uniform float uPixels;
out vec3 vNormal;
out vec2 vPattern;
out float vWarm;
out float vInside;

mat3 turn(vec3 axis, float angle) {
  float s = sin(angle);
  float c = cos(angle);
  vec3 a = normalize(axis);
  return mat3(c) + (1.0 - c) * outerProduct(a, a) + s * mat3(0.0, a.z, -a.y, -a.z, 0.0, a.x, a.y, -a.x, 0.0);
}

void main() {
  float y0 = 1.0 - 2.0 * random(1.0);
  float burst = step(0.55, random(2.0));
  // Half of them fly as the tear passes, the rest as the halves part.
  float born = mix(momentAt(y0), uPart + 0.12 * random(3.0), burst);
  float age = uTime - born;
  if (age <= 0.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float side = random(4.0) < 0.5 ? -1.0 : 1.0;
  vec3 speed = vec3(side * (0.15 + 1.9 * random(5.0) * random(6.0)) * min(uAspect + 0.4, 1.5), -0.2 + 2.3 * random(7.0), 0.5 + 3.0 * random(8.0) * random(9.0));
  speed *= mix(0.75, 1.35, burst);
  float drag = 1.7 + random(10.0);
  float slowed = (1.0 - exp(-drag * age)) / drag;
  float fall = 1.3 + 0.7 * random(11.0);
  vec3 p = vec3(tear(y0), y0, 0.05) + speed * slowed;
  p.y -= fall * (age - slowed);
  float sway = 2.2 + 2.5 * random(12.0);
  p.x += 0.07 * sin(age * sway + random(13.0) * 6.3) * min(age, 1.0);

  int triangle = gl_VertexID / 3;
  int corner = gl_VertexID % 3;
  float number = float(triangle + (corner == 2 ? 1 : 0));
  float size = 0.009 + 0.042 * pow(random(14.0), 2.8);
  vec2 shape = vec2(0.0);
  vInside = corner > 0 ? 0.0 : 1.0;
  if (corner > 0) {
    float around = mod(number, 5.0);
    float angle = (around + 0.7 * hash(around + random(15.0) * 90.0)) / 5.0 * 2.0 * PI;
    shape = vec2(cos(angle), sin(angle)) * size * (0.55 + 0.75 * hash(around * 7.0 + random(16.0) * 50.0)) * vec2(1.25, 0.8);
  }
  mat3 spin = turn(vec3(random(17.0), random(18.0), random(19.0)) - 0.5 + vec3(0.001), random(20.0) * 6.3 + age * (3.0 + 8.0 * random(21.0)));
  // A scrap is slightly bent, so it catches the light as it turns.
  vec3 local = vec3(shape, dot(shape, shape) / size * 0.7);
  vNormal = spin * normalize(vec3(-shape / size * 0.9, 1.0));
  vPattern = shape * uPixels * 0.5 + random(22.0) * 22.1;
  vWarm = exp(-abs(p.x) * 1.4) * uGlow;
  gl_Position = project(p + spin * local);
}
`;

export const scrapFragment = `${paperCommon}
uniform vec3 uPaper;
in vec3 vNormal;
in vec2 vPattern;
in float vWarm;
in float vInside;
out vec4 colour;
void main() {
  vec3 normal = normalize(vNormal);
  bool front = normal.z > 0.0;
  if (!front) normal = -normal;
  float dotted = length(mod(vPattern, 22.1) - 11.05);
  vec3 base = front ? mix(uPaper, vec3(1.0), 0.2 * (1.0 - smoothstep(2.21, 3.06, dotted))) : vec3(0.93, 0.9, 0.86);
  // The torn rim shows the white inside of the paper.
  float rim = 0.32 * pow(noise2(vPattern * 0.22), 2.0);
  base = mix(vec3(0.8, 0.77, 0.73), base, smoothstep(rim, rim + 0.07, vInside));
  float lit = max(dot(normal, vec3(-0.27, 0.53, 0.8)), 0.0);
  // Behind the falling scraps the sun is low, so they stay warm at the rim.
  vec3 seen = base * (0.3 + 0.75 * lit) * vec3(1.0, 0.93, 0.86);
  seen += vec3(1.0, 0.5, 0.2) * (0.02 + 0.16 * vWarm + 0.14 * pow(1.0 - normal.z, 3.0));
  colour = vec4(seen, 1.0);
}
`;

// Dust of the torn fibres, glowing in the light, that fades as it drifts.
export const sparkVertex = `${paperCommon}${paperCamera}${flight}
uniform float uPixels;
out float vBright;
void main() {
  float y0 = 1.0 - 2.0 * random(41.0);
  float age = uTime - momentAt(y0) - 0.25 * random(42.0);
  float life = 1.3 + 1.9 * random(43.0);
  if (age <= 0.0 || age >= life) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = 1.0;
    vBright = 0.0;
    return;
  }
  float slowed = (1.0 - exp(-2.2 * age)) / 2.2;
  vec3 speed = vec3((random(44.0) - 0.5) * 2.4, (random(45.0) - 0.35) * 1.6, 2.4 * random(46.0));
  vec3 p = vec3(tear(y0), y0, 0.0) + speed * slowed;
  p.x += 0.05 * sin(age * 3.0 + random(47.0) * 6.3);
  p.y += 0.07 * age;
  float share = age / life;
  vBright = smoothstep(0.0, 0.08, share) * pow(1.0 - share, 1.6) * (0.55 + 0.45 * sin(age * 13.0 + random(48.0) * 6.3));
  gl_Position = project(p);
  gl_PointSize = uPixels * (0.003 + 0.006 * random(49.0) * random(50.0)) * 1.6;
}
`;

export const sparkFragment = `${paperCommon}
in float vBright;
out vec4 colour;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  float soft = 1.0 - smoothstep(0.0, 1.0, d);
  colour = vec4(vec3(1.0, 0.72, 0.36) * soft * soft * vBright * 1.5, 0.0);
}
`;

// The light of the evening behind the paper: it stands in the tear, and as
// the halves part it breaks through in rays.
export const lightVertex = `${paperCommon}
out vec2 vPlace;
void main() {
  vec2 corner = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
  vPlace = corner * vec2(uAspect, 1.0);
  gl_Position = vec4(corner, 0.0, 1.0);
}
`;

export const lightFragment = `${paperCommon}
uniform float uFlash;
in vec2 vPlace;
out vec4 colour;
void main() {
  float away = abs(vPlace.x - course(vPlace.y));
  float open = smoothstep(uTip - 0.12, uTip + 0.3, vPlace.y);
  float standing = (exp(-away * 14.0) * 0.32 + exp(-away * 4.0) * 0.13) * open * uGlow;
  // It stands in the tear only while there is paper on both sides of it.
  standing *= 1.0 - smoothstep(uPart, uPart + 0.55, uTime);
  vec2 from = vPlace - vec2(course(0.1), 0.1);
  float angle = atan(from.y, from.x);
  float reach = length(from * vec2(1.0, 0.72));
  // The angle jumps at the left, so the rays are read from its direction.
  vec2 way = vec2(cos(angle), sin(angle));
  float rays = mix(0.3, noise2(way * 3.6 + uTime * 0.3) * noise2(way * 8.0 - uTime * 0.4), smoothstep(0.05, 0.75, reach));
  float breaking = (rays * 1.5 * exp(-reach * 1.1) + 0.45 * exp(-reach * reach * 2.2)) * uFlash;
  float haze = rays * 0.3 * uGlow * open * exp(-reach * 1.3);
  vec3 seen = vec3(1.0, 0.6, 0.26) * (standing + haze) + mix(vec3(1.0, 0.6, 0.26), vec3(1.0, 0.95, 0.85), exp(-reach * 1.6)) * breaking;
  seen += (hash2(gl_FragCoord.xy) - 0.5) / 200.0 * step(0.004, seen.r);
  colour = vec4(max(seen, 0.0), 0.0);
}
`;
