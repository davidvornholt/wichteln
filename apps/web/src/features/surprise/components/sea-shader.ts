// The sea at sunset, drawn for every pixel on the graphics card. No picture
// or film is loaded, so nothing of the present is in the public code.
//
// uRise runs from 0, with the camera just above the waves and looking down on
// them, to 1, with the horizon at uHorizon and the sun standing on it.
export const vertexShader = `
attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }
`;

export const fragmentShader = `
precision highp float;
uniform vec2 uSize;
uniform float uTime;
uniform float uRise;
uniform float uHorizon;

const vec3 SUN = vec3(0.0, 0.085, -0.996);

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}

float layers(vec2 p) {
  float sum = 0.0;
  float weight = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += weight * noise(p);
    p = p * 2.03 + 17.1;
    weight *= 0.5;
  }
  return sum;
}

vec3 sky(vec3 ray) {
  float height = max(ray.y, 0.0);
  float near = max(dot(ray, SUN), 0.0);
  vec3 colour = mix(vec3(0.93, 0.36, 0.16), vec3(0.62, 0.17, 0.27), smoothstep(0.0, 0.16, height));
  colour = mix(colour, vec3(0.17, 0.11, 0.32), smoothstep(0.1, 0.32, height));
  colour = mix(colour, vec3(0.025, 0.045, 0.14), smoothstep(0.24, 0.6, height));
  colour += vec3(1.0, 0.45, 0.13) * pow(near, 14.0) * 0.34;
  colour += vec3(1.0, 0.62, 0.25) * pow(near, 160.0) * 0.3;
  return colour;
}

// The slope of the water: many sharp-crested waves from slightly different
// directions, each smaller and faster than the one before.
vec2 slope(vec2 p, float detail) {
  vec2 sum = vec2(0.0);
  float angle = 0.4;
  float frequency = 0.55;
  float weight = 0.17;
  float speed = 1.0;
  for (int i = 0; i < 13; i++) {
    vec2 direction = vec2(sin(angle), cos(angle));
    float phase = dot(p, direction) * frequency + uTime * speed + float(i) * 1.7;
    float crest = exp(sin(phase) - 1.0);
    vec2 push = direction * crest * cos(phase) * weight * frequency;
    sum += push * smoothstep(1.0, 0.25, frequency * detail);
    p -= push * 0.35;
    angle += 2.1;
    frequency *= 1.34;
    weight *= 0.8;
    speed *= 1.11;
  }
  return sum;
}

void main() {
  vec2 frag = gl_FragCoord.xy / uSize.y;
  float aspect = uSize.x / uSize.y;
  float horizon = mix(1.22, uHorizon, uRise);
  vec3 ray = normalize(vec3(frag.x - aspect * 0.5, frag.y - horizon, -0.95));
  vec3 colour;

  if (ray.y >= 0.0) {
    colour = sky(ray);
    vec2 drift = vec2(ray.x * 2.2 + uTime * 0.006, ray.y * 15.0);
    float cloud = smoothstep(0.47, 0.8, layers(drift)) * smoothstep(0.02, 0.1, ray.y) * smoothstep(0.62, 0.2, ray.y);
    float lit = pow(max(dot(ray, SUN), 0.0), 5.0);
    colour = mix(colour, mix(vec3(0.24, 0.1, 0.27), vec3(1.0, 0.5, 0.26), lit), cloud * 0.6);
    vec2 cell = floor(frag * 170.0);
    float star = step(0.9965, hash(cell)) * smoothstep(0.26, 0.5, ray.y);
    star *= 0.55 + 0.45 * sin(uTime * 1.7 + hash(cell + 3.0) * 40.0);
    colour += star * smoothstep(0.5, 0.0, length(fract(frag * 170.0) - 0.5)) * 0.9;
    float disc = smoothstep(0.0665, 0.064, distance(ray, SUN));
    colour = mix(colour, mix(vec3(1.5, 0.62, 0.14), vec3(1.7, 1.05, 0.42), smoothstep(0.03, 0.15, ray.y)), disc);
    // Two islands on the horizon, left and right of the sun.
    float side = smoothstep(0.06, 0.34, abs(ray.x + 0.04));
    float ridge = side * (0.012 + 0.075 * layers(vec2(ray.x * 5.0 + 3.7, 1.0)) * smoothstep(0.75, 0.2, abs(ray.x)));
    colour = mix(colour, vec3(0.2, 0.07, 0.19) + vec3(0.25, 0.09, 0.03) * (1.0 - side), smoothstep(0.0015, -0.0015, ray.y - ridge) * smoothstep(0.0, 0.004, ridge));
  } else {
    float height = mix(0.55, 1.25, uRise);
    float reach = height / max(-ray.y, 0.0006);
    vec2 place = vec2(ray.x, ray.z) * reach + vec2(0.0, -uTime * 0.55);
    vec2 lean = slope(place, reach / uSize.y * 5.0) / (1.0 + reach * 0.018);
    vec3 normal = normalize(vec3(-lean.x, 1.0, -lean.y));
    vec3 mirrored = reflect(ray, normal);
    mirrored.y = abs(mirrored.y);
    float grazing = pow(1.0 - max(dot(normal, -ray), 0.0), 5.0);
    float shine = 0.03 + 0.97 * grazing;
    vec3 deep = mix(vec3(0.012, 0.075, 0.125), vec3(0.03, 0.24, 0.27), clamp(length(lean) * 2.2, 0.0, 1.0));
    colour = mix(deep, sky(normalize(mirrored)), clamp(shine, 0.0, 1.0));
    float glint = pow(max(dot(normalize(mirrored), SUN), 0.0), 260.0);
    colour += vec3(1.0, 0.66, 0.3) * glint * 2.4;
    colour = mix(colour, vec3(0.8, 0.3, 0.17), smoothstep(60.0, 900.0, reach) * 0.55);
  }

  colour *= mix(0.72, 1.0, uRise);
  vec2 centred = gl_FragCoord.xy / uSize - 0.5;
  colour *= 1.0 - dot(centred, centred) * 0.55;
  colour = colour * (1.0 + colour * 0.2) / (1.0 + colour * 0.42);
  // A grain too fine to see keeps the smooth sky from showing bands.
  colour += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 160.0;
  gl_FragColor = vec4(pow(max(colour, 0.0), vec3(0.86)), 1.0);
}
`;
