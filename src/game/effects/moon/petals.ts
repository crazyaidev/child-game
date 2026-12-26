import * as THREE from "three";
import { Random } from "../../sim/random";
import { FINISH, LIGHT, LUCK } from "./glsl";
import { IN_WATER } from "./passes";
import { LAST_PETALS, SCRIPT } from "./script";

const PETALS = 440;
const SPARKS = 220;
const COLOURS = ["#f7b4c4", "#ef8fa9", "#fbd3da", "#f3a2b6", "#fff3ee", "#f7c9a8"];

/*
 * Where everything that flies about is at a moment. First it rises from the water and drifts round the middle. Then it
 * is drawn into the pillar of water and climbs round the other one. When the water lets go, it scatters and falls.
 */
const PATH = /* glsl */ `
uniform float time;
uniform vec2 middle;
uniform vec3 there;
${LUCK}

vec3 pathOf(vec4 seed, float quick, out float shown) {
  float born = ${SCRIPT.bloomFrom.toFixed(1)} + 12.0 + 70.0 * seed.x;
  float age = max(time - born, 0.0);
  float drift = min(age, 150.0);
  float turn = 6.2832 * seed.y + drift * 0.0042 * (0.5 + seed.z) * quick;
  float wide = (0.35 + 1.75 * sqrt(seed.w)) * (1.0 - 0.0010 * drift);
  vec3 free = vec3(
    middle.x + cos(turn) * wide * 1.15,
    0.03 + drift * 0.0040 * (0.2 + 1.3 * seed.z * seed.z) * quick + 0.03 * sin(age * 0.06 + seed.x * 30.0),
    middle.y + sin(turn) * wide * 0.62
  );

  float strike = ${SCRIPT.strike.toFixed(1)};
  float release = ${SCRIPT.release.toFixed(1)};
  float until = min(time, release);
  float drawn = smoothstep(strike - 4.0 + 24.0 * seed.z, strike + 24.0 + 26.0 * seed.z, until);
  float climb = max(until - strike, 0.0);
  float round_ = 6.2832 * seed.y + climb * 0.088 * (0.65 + 0.6 * seed.x);
  float up = mod(seed.x * 1.5 + climb * 0.0092 * (0.5 + seed.w) * quick, 1.5);
  float near = 0.19 + 0.16 * seed.w + 0.04 * sin(climb * 0.05 + seed.z * 20.0) + 0.10 * exp(-6.0 * up);
  vec3 held = vec3(there.x + cos(round_) * near, up, there.z + sin(round_) * near);
  vec3 p = mix(free, held, drawn);

  float after = max(time - release, 0.0);
  float blown = 1.0 - exp(-after * 0.045);
  vec2 away = vec2(cos(round_ + 0.4), sin(round_ + 0.4) * 0.6);
  p.xz += away * blown * (0.25 + 1.25 * seed.z);
  p.x += 0.05 * sin(after * 0.05 + seed.x * 20.0) * blown;
  float falls = after * 0.0046 * (0.55 + 0.9 * seed.w);
  p.y = max(p.y + 0.22 * blown * seed.y - falls * step(0.001, after), 0.012);
  shown = smoothstep(0.0, 14.0, age)
    * (1.0 - smoothstep(${(LAST_PETALS - 70).toFixed(1)}, ${LAST_PETALS.toFixed(1)}, after + 40.0 * seed.x));
  return p;
}
`;

const PETAL_VERTEX = /* glsl */ `
attribute vec4 seed;
attribute vec3 tint;
uniform float size;
varying vec3 colour;
${PATH}
mat3 spin(vec3 a) {
  vec3 c = cos(a);
  vec3 s = sin(a);
  return mat3(c.y * c.z, c.y * s.z, -s.y,
    s.x * s.y * c.z - c.x * s.z, s.x * s.y * s.z + c.x * c.z, s.x * c.y,
    c.x * s.y * c.z + s.x * s.z, c.x * s.y * s.z - s.x * c.z, c.x * c.y);
}
void main() {
  float shown;
  vec3 at = pathOf(seed, 1.0, shown);
  float lies = step(at.y, 0.013);
  float t = time * (0.045 + 0.05 * seed.z);
  mat3 turn = lies > 0.5
    ? spin(vec3(1.5708, 0.0, 6.28 * seed.x))
    : spin(vec3(t + 9.0 * seed.x, 0.8 * t + 9.0 * seed.y, 0.5 * t + 9.0 * seed.w));
  float u = position.x;
  float v = position.y;
  // narrow where it grew, broad towards the end, with a small notch there, and hollow like a spoon
  float width = 0.50 * pow(u, 0.62) * pow(1.0 - 0.93 * u * u * u, 0.55);
  float notch = 0.13 * (1.0 - abs(v)) * smoothstep(0.72, 1.0, u);
  float hollow = 0.34 * (0.5 + seed.x);
  vec3 own = vec3(u - notch - 0.5, v * width, hollow * ((u - 0.5) * (u - 0.5) * 1.5 + v * v * width));
  vec3 n = turn * normalize(vec3(-3.0 * hollow * (u - 0.5), -2.0 * hollow * v, 1.0));
  vec3 world = at + turn * own * size * (0.6 + 0.8 * seed.w) * shown;
  // the moon shines through it from behind
  vec3 towards = normalize(cameraPosition - world);
  float through = pow(max(dot(-towards, normalize(vec3(0.0, 0.5, -1.0))), 0.0), 2.0);
  float light = 0.50 + 0.36 * abs(dot(n, normalize(vec3(-0.4, 0.8, 0.5)))) + 0.30 * through;
  colour = mix(vec3(1.0, 0.95, 0.93), tint, smoothstep(0.0, 0.85, u + 0.25 * abs(v))) * light;
  gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
}
`;

const PETAL_FRAGMENT = /* glsl */ `
varying vec3 colour;
void main() {
  gl_FragColor = vec4(colour, 1.0);
  ${FINISH}
}
`;

const SPARK_VERTEX = /* glsl */ `
attribute vec4 seed;
uniform float size;
uniform float clock;
varying float strength;
${PATH}
void main() {
  float shown;
  vec3 at = pathOf(seed, 1.7, shown);
  float after = max(time - ${SCRIPT.release.toFixed(1)}, 0.0);
  strength = shown * (0.45 + 0.55 * sin(clock * (1.5 + 3.0 * seed.z) + 40.0 * seed.x)) * exp(-after * 0.035);
  vec4 seen = viewMatrix * vec4(at, 1.0);
  gl_Position = projectionMatrix * seen;
  gl_PointSize = max(size * (0.4 + 1.2 * seed.w * seed.w) / -seen.z, 1.0);
}
`;

const SPARK_FRAGMENT = /* glsl */ `
varying float strength;
uniform vec3 colour;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = exp(-9.0 * r * r) + 0.35 * exp(-2.6 * r) * (1.0 - r);
  if (strength <= 0.01 || r > 1.0) discard;
  gl_FragColor = vec4(min(colour * core * strength, 1.0), 1.0);
  ${FINISH}
}
`;

/** Loose petals, and sparks between them. */
export class Petals {
  readonly group = new THREE.Group();
  private readonly shared = {
    time: { value: 0 },
    middle: { value: new THREE.Vector2() },
    there: { value: new THREE.Vector3() },
  };
  private readonly clock = { value: 0 };
  private readonly dot = { value: 40 };

  constructor() {
    const random = new Random(77);
    const { next } = random;
    const seeds = (count: number) => Float32Array.from({ length: count * 4 }, next);

    const shape = new THREE.InstancedBufferGeometry();
    const leaf = new THREE.PlaneGeometry(1, 2, 6, 2).translate(0.5, 0, 0);
    shape.setAttribute("position", leaf.getAttribute("position"));
    shape.setIndex(leaf.index);
    shape.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds(PETALS), 4));
    const tints = Array.from({ length: PETALS }, () => new THREE.Color(random.pick(COLOURS)));
    const tint = Float32Array.from(tints.flatMap(({ r, g, b }) => [r, g, b]));
    shape.setAttribute("tint", new THREE.InstancedBufferAttribute(tint, 3));
    shape.instanceCount = PETALS;
    const petals = new THREE.Mesh(
      shape,
      new THREE.ShaderMaterial({
        uniforms: { ...this.shared, size: { value: 0.05 } },
        vertexShader: PETAL_VERTEX,
        fragmentShader: PETAL_FRAGMENT,
        side: THREE.DoubleSide,
      }),
    );

    const dots = new THREE.BufferGeometry();
    dots.setAttribute("position", new THREE.Float32BufferAttribute(SPARKS * 3, 3));
    dots.setAttribute("seed", new THREE.Float32BufferAttribute(seeds(SPARKS), 4));
    const sparks = new THREE.Points(
      dots,
      new THREE.ShaderMaterial({
        uniforms: {
          ...this.shared,
          clock: this.clock,
          size: this.dot,
          colour: { value: new THREE.Color("#ffdf9c") },
        },
        vertexShader: SPARK_VERTEX,
        fragmentShader: SPARK_FRAGMENT,
        ...LIGHT,
      }),
    );
    sparks.renderOrder = 7;
    for (const mesh of [petals, sparks]) {
      mesh.frustumCulled = false;
      mesh.layers.enable(IN_WATER);
      this.group.add(mesh);
    }
  }

  /**
   * @param here where the one who does it stands, and `there` the feet of the other one
   * @param dot how big a spark is, in pixels, one metre away
   */
  draw(time: number, clock: number, here: number, there: THREE.Vector3, dot: number) {
    this.shared.time.value = time;
    this.shared.middle.value.set((here + there.x) / 2, -0.45);
    this.shared.there.value.copy(there);
    this.clock.value = clock;
    this.dot.value = dot;
    this.group.visible = time > SCRIPT.bloomFrom && time < SCRIPT.release + LAST_PETALS;
  }
}
