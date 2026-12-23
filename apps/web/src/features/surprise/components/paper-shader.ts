// The wrapping paper as a sheet in space, drawn on the graphics card. It
// tears along one line, both sides roll back over themselves, and scraps fly
// from the tear and fall out of the picture. Everything follows from the
// time alone, so nothing has to be simulated from frame to frame.
//
// The screen is 2 high and 2 * uAspect wide, with the paper at z = 0 and the
// viewer at z = EYE.
export const paperCommon = `#version 300 es
precision highp float;

const float PI = 3.14159265;
uniform float uTime;
uniform float uAspect;
uniform float uTip;
uniform float uPart;
uniform float uStrain;
uniform float uGlow;

float hash(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float noise(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash(i), hash(i + 1.0), f * f * (3.0 - 2.0 * f));
}
float hash2(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x),
    mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

// The tear wanders slowly down the middle, and its fibres stray from it.
float course(float y) {
  return (sin(y * 3.1 + 0.6) * 0.055 + sin(y * 7.3) * 0.018) * min(uAspect * 1.6, 1.3);
}
float tear(float y) {
  return course(y)
    + (noise(y * 11.0 + 40.0) - 0.5) * 0.075
    + (noise(y * 37.0 + 90.0) - 0.5) * 0.026
    + (noise(y * 150.0) - 0.5) * 0.007;
}
`;

export const paperCamera = `
const float EYE = 3.4;
vec4 project(vec3 p) {
  float near = max(EYE - p.z, 0.15);
  return vec4(p.x / uAspect, p.y, p.z * -0.2 * near / EYE, near / EYE);
}
`;

// One half of the paper (uKind 0) or of the ribbon (uKind 1), as a grid
// without buffers: every vertex finds its place from its number.
export const sheetColumns = 72;
export const sheetRows = 96;
export const sheetVertex = `${paperCommon}${paperCamera}
uniform float uSide;
uniform float uKind;
uniform float uSnap;
uniform float uBand;
out vec3 vPlace;
out vec3 vNormal;
out vec2 vFlat;
out float vAcross;
out float vRolled;
out float vRadius;

const float MARGIN = 0.12;

float radius(float y) {
  return mix(0.085 + 0.05 * noise(y * 1.7 + uSide * 5.0 + 9.0), 0.055, uKind) * min(uAspect * 0.9 + 0.55, 1.25);
}

// How much of the half has rolled up at this height, from the tear outwards.
float rolled(float y) {
  float whole = uAspect + 0.75;
  if (uKind > 0.5) {
    float p = clamp((uTime - uSnap) / 0.8, 0.0, 1.0);
    return -0.02 + whole * (1.0 - pow(1.0 - p, 2.6));
  }
  float above = max(y - uTip, 0.0);
  float open = 0.4 * min(uAspect + 0.45, 1.25) * (1.0 - exp(-above * 1.5));
  float late = (1.0 - y) * 0.17 + 0.05 * noise(uSide * 3.0 + 7.0);
  float p = clamp((uTime - uPart - late) / 1.7, 0.0, 1.0);
  float leave = p * p * (1.7 - 0.7 * p);
  float flutter = 0.014 * sin(uTime * 8.0 + y * 4.0 + uSide) * smoothstep(0.0, 0.4, above);
  return -MARGIN + open + flutter + (whole + MARGIN) * leave;
}

vec3 place(float across, float y) {
  float reach = rolled(y);
  float r = radius(y);
  float bent = reach - across;
  vec3 p = vec3(across, y, 0.0);
  if (bent > 0.0) {
    float angle = bent / r;
    if (angle < PI) {
      p.x = reach - r * sin(angle);
      p.z = r * (1.0 - cos(angle));
    } else {
      float flap = bent - PI * r;
      p.x = reach + flap;
      // The loose flap stands off the paper, flutters and sags.
      p.z = 2.0 * r + flap * 0.22 + 0.03 * sin(flap * 9.0 - uTime * 7.0 + y * 3.0) * min(flap * 4.0, 1.0);
      p.y -= flap * flap * 0.16;
    }
  }
  if (uKind > 0.5) {
    float whip = smoothstep(uSnap, uSnap + 0.12, uTime);
    p.y += whip * 0.1 * sin(across * 7.0 - uTime * 19.0) * (1.0 - smoothstep(0.0, 0.9, across - reach));
    p.z += 0.012;
  }
  p.x = p.x * uSide + course(y) * (1.0 - uKind);
  // The pull lifts the paper around the point where it is about to give way.
  vec2 off = vec2(p.x - course(uTip), y - min(uTip, 0.95));
  p.z += 0.1 * uStrain * exp(-dot(off, off) * 7.0);
  p.xy += uStrain * 0.0035 * vec2(sin(uTime * 97.0), cos(uTime * 83.0));
  return p;
}

void main() {
  int cell = gl_VertexID / 6;
  int corner = gl_VertexID % 6;
  vec2 step = vec2(corner == 1 || corner == 2 || corner == 4 ? 1.0 : 0.0, corner == 2 || corner == 4 || corner == 5 ? 1.0 : 0.0);
  float u = (float(cell % ${sheetColumns}) + step.x) / float(${sheetColumns});
  float v = (float(cell / ${sheetColumns}) + step.y) / float(${sheetRows});
  float start = mix(-MARGIN, 0.0, uKind);
  float across = start + u * (uAspect + 0.3 - start);
  float y = mix(1.06 - 2.12 * v, uBand * (1.0 - 2.0 * v), uKind);
  vec3 p = place(across, y);
  vec3 alongX = place(across + 0.004, y) - p;
  vec3 alongY = place(across, y + 0.004) - p;
  vNormal = normalize(cross(alongX, alongY)) * uSide;
  vPlace = p;
  vFlat = vec2(across * uSide + course(y) * (1.0 - uKind), y);
  vAcross = across;
  vRolled = rolled(y);
  vRadius = radius(y);
  gl_Position = project(p);
}
`;

export const sheetFragment = `${paperCommon}
uniform float uSide;
uniform float uKind;
uniform float uSnap;
uniform float uBand;
uniform float uPixels;
uniform vec3 uPaper;
uniform vec3 uCard;
uniform vec3 uAccent;
in vec3 vPlace;
in vec3 vNormal;
in vec2 vFlat;
in float vAcross;
in float vRolled;
in float vRadius;
out vec4 colour;

const vec3 WARM = vec3(1.0, 0.56, 0.2);

// The same print as the paper of a gift, in styles/papers.css.
vec3 print(vec2 flatPlace) {
  vec2 pixel = vec2(flatPlace.x + uAspect, 1.0 - flatPlace.y) * uPixels * 0.5;
  float dotted = length(mod(pixel, 22.1) - 11.05);
  return mix(uPaper, vec3(1.0), 0.2 * (1.0 - smoothstep(2.21, 3.06, dotted)));
}

// Crumpled paper is flat between sharp folds, so each fold tilts everything
// on one side of it by the same amount.
vec2 crumple(vec2 p) {
  vec2 tilt = vec2(0.0);
  for (int fold = 0; fold < 6; fold += 1) {
    float number = float(fold);
    float angle = number * 1.05 + 0.5 * hash(number + 3.0);
    vec2 way = vec2(cos(angle), sin(angle));
    float wave = sin(dot(p, way) * (5.0 + 2.6 * number) + 2.6 * noise2(p * 1.7 + number * 9.0) * 2.0 + number * 2.4);
    tilt += way * clamp(wave * 9.0, -1.0, 1.0) / (1.6 + number * 0.5);
  }
  return tilt;
}

void main() {
  vec3 view = normalize(vec3(0.0, 0.0, 3.4) - vPlace);
  vec3 normal = normalize(vNormal);
  bool front = dot(normal, view) > 0.0;
  if (!front) normal = -normal;

  float inward = uSide * (vFlat.x - tear(vFlat.y));
  float torn = smoothstep(-0.01, 0.04, vFlat.y - uTip);
  // The paper gives a little around the tear, so its light and folds end softly.
  float loose = smoothstep(-0.04, 0.5, vFlat.y - uTip);
  float alpha = 1.0;
  vec3 base;
  vec3 back = vec3(0.9, 0.88, 0.85) * (0.93 + 0.09 * noise2(vFlat * vec2(60.0, 260.0)));
  if (uKind > 0.5) {
    float line = uBand / 8.0;
    float edge = fwidth(vFlat.y);
    base = mix(uAccent, uCard, smoothstep(line - edge, line + edge, abs(vFlat.y)));
    if (!front) base = uCard * 0.9;
  } else {
    alpha = clamp((inward + (1.0 - torn) * 0.02) / max(fwidth(inward), 0.0004) + 0.5, 0.0, 1.0);
    // Whole paper has no edge, only two sheets that overlap.
    if (torn <= 0.0) alpha = step(-0.02, inward);
    if (alpha < 0.04) discard;
    // Where it tore, the white fibres inside the paper reach past the print.
    float rim = torn * (0.006 + 0.022 * noise(vFlat.y * 48.0 + uSide * 20.0) + 0.008 * noise(vFlat.y * 210.0)) * (uSide > 0.0 ? 1.0 : 0.6);
    base = front ? mix(back * 1.05, print(vFlat), smoothstep(rim - 0.002, rim + 0.002, inward - 0.0001)) : back;
    if (torn <= 0.0 && front) base = print(vFlat);
  }

  // Creases run out from the tear once the paper moves.
  float stressed = (uStrain * 0.15 + loose) * exp(-max(inward, 0.0) * 1.9) * (1.0 - uKind);
  normal = normalize(normal + vec3(crumple(vFlat + uSide * 4.0) * 0.24 * stressed, 0.0));

  const vec3 LIGHT = vec3(-0.27, 0.53, 0.8);
  float lit = max(dot(normal, LIGHT), 0.0) / 0.8;
  float shine = pow(max(dot(normal, normalize(LIGHT + view)), 0.0), 26.0);
  vec3 seen = base * (0.42 + 0.58 * lit);
  if (front) seen += (0.13 * smoothstep(0.02, 0.3, length(normal.xy))) * shine * vec3(1.0, 0.96, 0.9) * 1.5;

  // The rolled-up side lies over the rest and shades it.
  if (front && vAcross > vRolled) {
    float lifted = smoothstep(PI * 0.55, PI * 1.15, vRolled / vRadius);
    float flap = vRolled + max(vRolled - PI * vRadius, 0.0);
    float beyond = max(vAcross - flap - vRadius * 0.4, 0.0);
    seen *= 1.0 - 0.62 * lifted * exp(-beyond * 8.0);
  }
  if (uKind < 0.5) {
    // The ribbon's shadow, for as long as it is there.
    float gone = smoothstep(uSnap, uSnap + 0.35, uTime);
    seen *= 1.0 - 0.4 * (1.0 - gone) * exp(-max(abs(vFlat.y + 0.012) - uBand, 0.0) * 55.0);
    // The evening light behind the paper shines through it along the tear,
    // and falls on the side that has rolled over.
    float near = exp(-max(inward, 0.0) * 9.0) * loose + 0.7 * uStrain * exp(-length(vec2(inward, (vFlat.y - uTip) * 0.8)) * 8.0) * step(uTip, 1.12);
    seen += WARM * near * (front ? 0.4 : 0.1) * (0.25 + uGlow);
    if (!front) seen *= mix(vec3(1.0), vec3(0.98, 0.8, 0.62), uGlow);
    if (!front) seen += WARM * uGlow * 0.12 * exp(-abs(vPlace.x - course(vFlat.y)) * 2.2);
  } else {
    seen += WARM * uGlow * 0.12;
  }
  colour = vec4(seen * alpha, alpha);
}
`;
