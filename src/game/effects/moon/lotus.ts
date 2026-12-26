import * as THREE from "three";
import { Random } from "../../sim/random";
import { FINISH } from "./glsl";
import { IN_WATER } from "./passes";
import { SCRIPT } from "./script";

const FLOWERS = 96;
/** Turning by this angle from one to the next, no two ever stand in a row. A sunflower does the same. */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
/** Petals in each ring, from the inside out. */
const PETALS = [5, 8, 9];
const ALONG = 5;
const ACROSS = 2;

const VERTEX = /* glsl */ `
attribute vec4 petal;
attribute vec4 place;
attribute vec2 own;
uniform float time;
uniform float closing;
uniform float sway;
varying vec2 spot;
varying float lit;
varying float tint;
varying float heart;

void main() {
  float age = time - own.x;
  float open = smoothstep(4.0, 46.0, age);
  float grown = smoothstep(0.0, 22.0, age) * (1.0 - closing);
  float ring = petal.z;
  float u = petal.x;
  float v = petal.y;
  heart = step(2.5, ring);

  // a bud stands upright, and an open flower lies almost flat on the water
  float outer = min(ring, 2.0) / 2.0;
  float upright = 1.44 - 0.06 * outer;
  float flat_ = mix(1.02, 0.17, outer);
  float angle = mix(upright, flat_, open * (1.0 - closing)) + u * u * mix(0.25, 0.55, outer) * open;
  float length_ = mix(0.74, 1.0, outer);
  float width = 0.36 * mix(0.85, 1.0, outer) * pow(sin(3.1416 * pow(u, 0.62)), 0.85);
  float cup = v * v * width * mix(0.75, 0.42, open);
  vec2 rise = vec2(cos(angle), sin(angle)) * u * length_;
  vec3 p = vec3(0.05 + rise.x - sin(angle) * cup, 0.02 + rise.y + cos(angle) * cup, v * width);
  vec3 n = normalize(vec3(-sin(angle), cos(angle), -v * 0.9));
  if (heart > 0.5) {
    p = vec3(0.13 * u, 0.10 + 0.05 * u * (1.0 - u) * 4.0, 0.0);
    n = vec3(0.0, 1.0, 0.0);
  }
  float turn = petal.w + place.w;
  float c = cos(turn);
  float s = sin(turn);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  n = vec3(c * n.x + s * n.z, n.y, -s * n.x + c * n.z);
  float bob = 0.006 * sin(sway * 1.3 + own.y * 40.0);
  vec4 world = vec4(vec3(place.x, bob, place.y) + p * place.z * grown, 1.0);
  world.x += 0.01 * sin(sway * 0.7 + own.y * 60.0);

  spot = vec2(u, v);
  tint = own.y;
  vec3 towards = normalize(cameraPosition - world.xyz);
  float front = abs(dot(n, towards));
  float moonlit = max(dot(n, normalize(vec3(0.0, 0.55, -1.0))), 0.0);
  lit = 0.40 + 0.34 * front + 0.42 * moonlit + 0.30 * (1.0 - u) * open;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 spot;
varying float lit;
varying float tint;
varying float heart;
uniform vec3 pale;
uniform vec3 deep;
void main() {
  float u = spot.x;
  float tip = smoothstep(0.25, 1.0, u + 0.18 * abs(spot.y));
  vec3 colour = mix(pale, deep, tip * (0.45 + 0.75 * fract(tint * 7.3)));
  float vein = 0.93 + 0.07 * cos(spot.y * 22.0);
  // light shines through where the petal is thin, and from the heart
  colour *= vein * lit;
  colour += vec3(1.0, 0.72, 0.32) * pow(1.0 - u, 3.0) * 0.45;
  colour = mix(colour, vec3(1.0, 0.70, 0.24) * (0.7 + 0.4 * lit), heart);
  gl_FragColor = vec4(colour, 1.0);
  ${FINISH}
}
`;

/** Flowers of light. They open one after the other, from his feet outwards. */
export class Lotus {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly place: THREE.InstancedBufferAttribute;
  private readonly own: THREE.InstancedBufferAttribute;

  constructor() {
    const shape = flower();
    this.place = new THREE.InstancedBufferAttribute(new Float32Array(FLOWERS * 4), 4);
    this.own = new THREE.InstancedBufferAttribute(new Float32Array(FLOWERS * 2), 2);
    shape.setAttribute("place", this.place);
    shape.setAttribute("own", this.own);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        closing: { value: 0 },
        sway: { value: 0 },
        pale: { value: new THREE.Color("#fff4ee") },
        deep: { value: new THREE.Color("#ee7fa0") },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(shape, material);
    this.mesh.frustumCulled = false;
    this.mesh.layers.enable(IN_WATER);
  }

  /** Plants them all round, and leaves room for the two. */
  plant(here: number, there: number) {
    const { next } = new Random(8);
    const middle = (here + there) / 2;
    let i = 0;
    for (let k = 1; i < FLOWERS; k++) {
      const angle = k * GOLDEN_ANGLE;
      const far = 0.2 * Math.sqrt(k) + 0.0052 * k;
      const x = middle + Math.cos(angle) * far * 1.25;
      const z = -0.3 + Math.sin(angle) * far;
      const luck = next();
      const crowded = [here, there].some((at) => Math.hypot(x - at, z) < 0.26);
      // nothing right in front of the camera
      if (crowded || z > 0.95) continue;
      this.place.setXYZW(i, x, z, 0.07 + 0.055 * luck, next() * 7);
      this.own.setXY(i, SCRIPT.bloomFrom + 23 * Math.hypot(x - here, z) + 5 * next(), next());
      i++;
    }
    this.place.needsUpdate = this.own.needsUpdate = true;
  }

  draw(time: number, clock: number, closing: number) {
    const { uniforms } = this.mesh.material;
    uniforms.time.value = time;
    uniforms.sway.value = clock;
    uniforms.closing.value = closing;
    this.mesh.visible = time > SCRIPT.bloomFrom && closing < 1;
  }
}

/** One flower, still without its shape: every corner only knows its petal, and where on it it is. */
function flower() {
  const shape = new THREE.InstancedBufferGeometry();
  const corners: number[] = [];
  const faces: number[] = [];
  const grid = (columns: number, rows: number, corner: (u: number, v: number) => number[]) => {
    const first = corners.length / 4;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= columns; j++) corners.push(...corner(i / rows, (2 * j) / columns - 1));
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < columns; j++) {
        const a = first + i * (columns + 1) + j;
        const b = a + columns + 1;
        faces.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
  };
  PETALS.forEach((count, ring) => {
    for (let i = 0; i < count; i++) {
      const angle = ((i + ring * 0.37) / count) * 2 * Math.PI;
      grid(ACROSS, ALONG, (u, v) => [u, v, ring, angle]);
    }
  });
  // the heart: a little dome, made of the same grid, bent into a circle
  grid(10, 3, (u, v) => [u, v, 3, (v + 1) * Math.PI]);
  shape.setAttribute("petal", new THREE.Float32BufferAttribute(corners, 4));
  // three.js wants to know where things are, even if only the shader does
  shape.setAttribute("position", new THREE.Float32BufferAttribute(corners.length * 0.75, 3));
  shape.setIndex(faces);
  shape.instanceCount = FLOWERS;
  return shape;
}
