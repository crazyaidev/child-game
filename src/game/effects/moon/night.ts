import * as THREE from "three";
import { Random } from "../../sim/random";
import { paint } from "../../scene/parts";
import { FINISH, LUCK, NOISE } from "./glsl";

/** While the night spreads, it hides the place from just behind the fighters. */
const BEHIND = -0.68;
/** Later there is nothing left to hide, and flowers need room behind them. */
const FAR = -24;
const RINGS = 6;

/** A ripple: where its middle is, how far it has got, and how high it is. */
export interface Ripple {
  x: number;
  z: number;
  radius: number;
  strength: number;
}

const VERTEX = /* glsl */ `
varying vec3 at;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  at = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/*
 * One picture for the wall and the floor: every pixel follows its own line of sight, up into the sky, or down onto a
 * lake without an end, and from there into the sky again.
 */
const FRAGMENT = /* glsl */ `
varying vec3 at;
uniform float time;
uniform float share;
uniform float reach;
uniform vec3 start;
uniform vec3 moon;
uniform float glow;
uniform float swell;
uniform float broken;
uniform vec4 rings[${RINGS}];
uniform sampler2D moonMap;
uniform sampler2D mirrorMap;
uniform mat4 mirrorMatrix;
uniform vec3 petal;
uniform vec3 foot;
${NOISE}
${LUCK}

/* Peaks as in an ink painting: steep, and lower towards the middle. */
float peaks(float x, float seed, float high) {
  float away = smoothstep(0.10, 0.44, abs(x));
  float steep = smoothstep(0.30, 0.72, noise(vec2(x * 0.62 + seed, seed)));
  float rough = 0.30 * noise(vec2(x * 2.1 + seed, 0.3)) + 0.12 * noise(vec2(x * 7.0, seed));
  return high * away * (0.18 + steep + rough) - 0.003;
}

vec3 sky(vec3 way, float sharp) {
  vec2 p = way.xy / max(-way.z, 0.04);
  float up = max(p.y, 0.0);
  vec3 colour = mix(vec3(0.030, 0.085, 0.115), vec3(0.0035, 0.009, 0.026), smoothstep(0.0, 0.5, up));

  // stars, fewer towards the horizon
  vec2 cell = p * 46.0;
  vec2 corner = floor(cell);
  float chance = luck(corner);
  vec2 star = cell - corner - 0.5 - 0.6 * (vec2(luck(corner + 3.1), luck(corner + 7.7)) - 0.5);
  float twinkle = 0.6 + 0.4 * sin(time * (0.8 + 2.2 * luck(corner + 1.3)) + 40.0 * chance);
  float point = smoothstep(0.11, 0.0, length(star)) * step(0.82, chance) * twinkle;
  colour += vec3(0.75, 0.85, 1.0) * point * smoothstep(0.02, 0.3, p.y) * sharp;

  vec2 fromMoon = (p - moon.xy) / moon.z;
  float r = length(fromMoon);
  float halo = 0.30 * exp(-2.6 * max(r - 0.94, 0.0)) + 0.20 * exp(-0.75 * max(r - 0.94, 0.0));
  colour += vec3(0.62, 0.78, 0.86) * halo * glow;
  vec4 disc = texture2D(moonMap, fromMoon * 0.49 + 0.5);
  float edge = 0.012 + 0.03 * (1.0 - sharp);
  float inside = 1.0 - smoothstep(1.0 - edge, 1.0 + edge, r);
  colour = mix(colour, disc.rgb * 1.22, inside * glow);

  // long thin clouds drift by, silver where the moon is near
  float drift = time * 0.0045;
  float veil = clouds(vec2(p.x * 0.34 + drift, p.y * 2.3 + 0.21));
  veil = smoothstep(0.47, 0.66, veil) * smoothstep(0.012, 0.06, p.y) * smoothstep(0.62, 0.16, p.y);
  vec3 lining = mix(vec3(0.020, 0.045, 0.066), vec3(0.58, 0.68, 0.72), exp(-1.15 * r) * glow);
  colour = mix(colour, lining, veil * 0.72);

  // two rows of mountains, with mist at their feet
  for (int i = 0; i < 2; i++) {
    float near = float(i);
    float ridge = peaks(p.x, 0.31 + 0.27 * near, 0.19 - 0.085 * near);
    float mass = smoothstep(ridge, ridge - 0.004 - 0.01 * (1.0 - sharp), p.y);
    vec3 ink = mix(vec3(0.022, 0.052, 0.068), vec3(0.008, 0.021, 0.030), near);
    float mist = exp(-p.y * (30.0 - 6.0 * near)) * (0.55 + 0.45 * noise(vec2(p.x * 0.5 - drift, near)));
    ink = mix(ink, vec3(0.10, 0.18, 0.21) * (0.6 + 0.6 * glow), mist * 0.8);
    colour = mix(colour, ink, mass);
  }
  return colour;
}

/* The slope of the water, from the wind and from every ripple. */
vec2 slopeAt(vec2 w, float far, out float crest) {
  vec2 a = w * 0.42 + vec2(time * 0.012, time * 0.020);
  vec2 b = w * 0.97 - vec2(time * 0.021, time * 0.008);
  const float e = 0.012;
  vec2 slope = vec2(noise(a + vec2(e, 0.0)) - noise(a - vec2(e, 0.0)), noise(a + vec2(0.0, e)) - noise(a - vec2(0.0, e)));
  slope += 0.6 * vec2(noise(b + vec2(e, 0.0)) - noise(b - vec2(e, 0.0)), noise(b + vec2(0.0, e)) - noise(b - vec2(0.0, e)));
  // big slow waves break the moon into pieces
  vec2 c = w * 0.23 + vec2(time * 0.05, -time * 0.04);
  slope += broken * 2.6 * vec2(noise(c + vec2(e, 0.0)) - noise(c - vec2(e, 0.0)), noise(c + vec2(0.0, e)) - noise(c - vec2(0.0, e)));
  slope *= swell * (1.0 + 1.6 * broken);
  crest = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 ring = rings[i];
    if (ring.w <= 0.0) continue;
    vec2 off = w - ring.xy;
    float d = length(off);
    float behind = ring.z - d;
    // the front, and smaller and smaller waves after it
    float body = smoothstep(-0.05, 0.02, behind) * exp(-2.4 * max(behind, 0.0));
    float wave = sin(behind * 34.0) * body * ring.w / (1.0 + 0.9 * d);
    slope += off / max(d, 0.02) * wave * 0.16;
    crest += ring.w * exp(-pow(behind / 0.035, 2.0)) / (1.0 + 1.4 * d);
  }
  return slope / (1.0 + 0.16 * far);
}

vec3 lake(vec3 way, vec3 eye) {
  float far = eye.y / max(-way.y, 0.0004);
  vec3 w = eye + way * far;
  float crest;
  vec2 slope = slopeAt(w.xz, far, crest);
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 back = reflect(way, up);
  back.y = abs(back.y) + 0.0005;
  float grazing = pow(1.0 - clamp(dot(-way, up), 0.0, 1.0), 2.0);
  vec3 colour = sky(back, 0.0) * (0.30 + 0.62 * grazing) + vec3(0.002, 0.009, 0.013);

  vec4 seen = mirrorMatrix * vec4(w.x, 0.0, w.z, 1.0);
  vec2 uv = seen.xy / seen.w + slope * vec2(0.55, 0.9) / (0.6 + 0.35 * far);
  vec4 body = texture2D(mirrorMap, uv);
  colour = colour * (1.0 - body.a) + body.rgb * (0.40 + 0.42 * grazing);
  colour += vec3(0.72, 0.88, 0.95) * crest * 0.55 * share;
  colour += petal * exp(-0.55 * length(w.xz - start.xz)) * 0.05;
  colour += vec3(0.50, 0.66, 0.72) * foot.z * exp(-3.4 * length(w.xz - foot.xy)) * (0.35 + 0.65 * grazing);
  return colour;
}

void main() {
  float spread = 1.0;
  float rim = 0.0;
  if (reach < 50.0) {
    // it runs outwards like ink in water
    vec2 paper = vec2(at.x + at.z * 0.55, at.y - at.z * 0.8);
    float ragged = clouds(paper * 0.16) + 0.42 * noise(paper * 0.62) + 0.2 * noise(paper * 1.9) - 0.81;
    float inside = reach - distance(at, start) + ragged * 1.35;
    // a pale wet edge first, and then the ink
    spread = 0.45 * smoothstep(-0.10, 0.0, inside) + 0.55 * smoothstep(0.0, 0.09, inside);
    rim = smoothstep(0.0, 0.05, inside) * (1.0 - smoothstep(0.05, 0.2, inside));
  }
  float alpha = spread * share;
  if (alpha < 0.004) discard;
  vec3 way = normalize(at - cameraPosition);
  vec3 colour = way.y < -0.0004 ? lake(way, cameraPosition) : sky(way, 1.0);
  colour += vec3(0.70, 0.84, 0.88) * rim * 0.42;
  gl_FragColor = vec4(colour, alpha);
  ${FINISH}
}
`;

/** A lake without an end, under a full moon. It lies over the place where they fight. */
export class Night {
  readonly group = new THREE.Group();
  readonly uniforms;
  private readonly wall: THREE.Mesh;
  private readonly floor: THREE.Mesh;

  constructor(noiseMap: THREE.Texture, mirrorMap: THREE.Texture, mirrorMatrix: THREE.Matrix4) {
    this.uniforms = {
      time: { value: 0 },
      /** How much of the day it covers. */
      share: { value: 1 },
      /** How far it has spread from `start`, in metres. */
      reach: { value: 0 },
      start: { value: new THREE.Vector3() },
      /** Where the moon is, and how big: as far from the middle of the sky as something one metre away. */
      moon: { value: new THREE.Vector3(0, 0.12, 0.13) },
      glow: { value: 1 },
      swell: { value: 0.5 },
      /** 1 when the picture in the water breaks into pieces. */
      broken: { value: 0 },
      rings: { value: Array.from({ length: RINGS }, () => new THREE.Vector4()) },
      moonMap: { value: fullMoon() },
      mirrorMap: { value: mirrorMap },
      mirrorMatrix: { value: mirrorMatrix },
      /** The light of the flowers on the water. */
      petal: { value: new THREE.Color("#000000") },
      /** The light of the pillar: where it stands, and how strong it is. */
      foot: { value: new THREE.Vector3() },
      noiseMap: { value: noiseMap },
    };
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
    });
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    this.floor = new THREE.Mesh(floorShape(), material);
    for (const mesh of [this.wall, this.floor]) {
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
    }
    this.group.add(this.wall, this.floor);
    this.reachTo(false);
  }

  /** @param everywhere the place behind it isn't there any more */
  reachTo(everywhere: boolean) {
    const { wall, floor } = this;
    const z = everywhere ? FAR : BEHIND;
    const size = everywhere ? 12 : 1;
    wall.position.set(0, 2 * size, z);
    wall.scale.set(24 * size, 12 * size, 1);
    floor.position.z = z;
  }

  ripple(i: number, { x, z, radius, strength }: Ripple) {
    this.uniforms.rings.value[i].set(x, z, radius, strength);
  }
}

/** Flat, but in front of the fighters a little higher, where some platforms have an edge. */
function floorShape() {
  const shape = new THREE.BufferGeometry();
  const half = 90;
  const points = [
    [0, 0.0016],
    [2.02, 0.0016],
    [2.06, 0.018],
    [36, 0.018],
  ].flatMap(([z, y]) => [-half, y, z, half, y, z]);
  shape.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  shape.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7]);
  return shape;
}

/** The full moon, with its dark seas and bright craters. */
const fullMoon = () =>
  paint(512, 512, (g, size) => {
    const middle = size / 2;
    const { next } = new Random(15);
    const light = g.createRadialGradient(middle * 0.86, middle * 0.84, 20, middle, middle, middle);
    light.addColorStop(0, "#fffaea");
    light.addColorStop(0.7, "#f3ead2");
    light.addColorStop(1, "#cfc6b4");
    g.fillStyle = light;
    g.fillRect(0, 0, size, size);
    const blot = (x: number, y: number, r: number, colour: string, times: number) => {
      for (let i = 0; i < times; i++) {
        const cx = x + (next() - 0.5) * r * 1.5;
        const cy = y + (next() - 0.5) * r * 1.2;
        const own = r * (0.3 + next() * 0.5);
        const soft = g.createRadialGradient(cx, cy, 0, cx, cy, own);
        soft.addColorStop(0, colour);
        soft.addColorStop(1, "rgb(150 152 150/0)");
        g.fillStyle = soft;
        g.fillRect(0, 0, size, size);
      }
    };
    const sea = "rgb(134 140 142/.17)";
    for (const [x, y, r] of [
      [180, 150, 74],
      [286, 168, 54],
      [330, 220, 60],
      [352, 292, 38],
      [140, 268, 80],
      [212, 330, 46],
      [400, 176, 26],
    ]) {
      blot(x, y, r, sea, 22);
    }
    for (let i = 0; i < 260; i++) {
      const r = 1.5 + next() * next() * 13;
      const x = next() * size;
      const y = next() * size;
      g.fillStyle = `rgb(255 253 244/${0.05 + next() * 0.16})`;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.fillStyle = `rgb(120 122 120/${0.03 + next() * 0.09})`;
      g.beginPath();
      g.arc(x + r * 0.2, y + r * 0.2, r * 0.7, 0, 7);
      g.fill();
    }
    // two young craters, with rays all round
    for (const [x, y, rays] of [
      [236, 424, 34],
      [150, 206, 16],
    ]) {
      for (let i = 0; i < rays; i++) {
        const angle = next() * 7;
        const length = 26 + next() * (rays * 3.4);
        g.strokeStyle = `rgb(255 254 246/${0.05 + next() * 0.14})`;
        g.lineWidth = 0.8 + next() * 2.2;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
        g.stroke();
      }
      blot(x, y, rays * 0.34, "rgb(255 255 250/.5)", 5);
    }
  });
