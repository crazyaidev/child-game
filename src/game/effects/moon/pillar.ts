import * as THREE from "three";
import { Random } from "../../sim/random";
import { FINISH, LIGHT, NOISE } from "./glsl";
import { IN_WATER } from "./passes";
import { glide, SCRIPT, spell } from "./script";

const HEIGHT = 2.4;
const DROPS = 260;
/** Steps from when the water lets go of him until he falls into it. */
export const SPLASH = 18;

const VERTEX = /* glsl */ `
uniform float time;
uniform float high;
uniform float wide;
uniform float turn;
varying vec3 normal_;
varying vec3 towards;
varying vec2 spot;
void main() {
  float up = position.y;
  float around = atan(position.z, position.x);
  // it twists like a rope, and stands on a broad foot
  float radius = wide * (1.0 + 0.42 * exp(-up * 30.0) + 0.09 * sin(up * 11.0 - time * 0.13 + around * 2.0)
    + 0.045 * sin(up * 27.0 - time * 0.23 - around * 3.0));
  vec3 p = vec3(cos(around) * radius, up * high, sin(around) * radius);
  vec4 world = modelMatrix * vec4(p, 1.0);
  normal_ = vec3(cos(around), 0.0, sin(around));
  towards = cameraPosition - world.xyz;
  spot = vec2(around / 6.2832 * 2.0 + turn * up, up * high);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 normal_;
varying vec3 towards;
varying vec2 spot;
uniform float time;
uniform float strength;
uniform vec3 colour;
${NOISE}
void main() {
  float edge = 1.0 - abs(dot(normalize(normal_), normalize(vec3(towards.x, 0.0, towards.z))));
  float flow = clouds(vec2(spot.x, spot.y * 0.30 - time * 0.0085));
  float threads = smoothstep(0.50, 0.70, flow) * smoothstep(0.86, 0.66, flow);
  float fine = smoothstep(0.56, 0.78, noise(vec2(spot.x * 3.0 + 0.2, spot.y * 0.42 - time * 0.017)));
  float light = threads * (0.10 + 0.62 * pow(edge, 1.4)) + fine * (0.03 + 0.26 * edge) + 0.34 * pow(edge, 7.0);
  light *= (0.35 + 0.65 * smoothstep(${HEIGHT.toFixed(1)}, 0.5, spot.y)) * strength;
  // the moon shines through it, and at its foot it takes the colour of the flowers
  vec3 shine = mix(colour, vec3(1.0, 0.76, 0.80), exp(-spot.y * 4.0) * 0.6);
  gl_FragColor = vec4(min(shine * light, 1.0), 1.0);
  ${FINISH}
}
`;

const DROP_VERTEX = /* glsl */ `
attribute vec4 seed;
uniform float since;
uniform float fallen;
uniform float size;
varying float strength;
varying float along;
void main() {
  float early = step(0.45, seed.w);
  // some are thrown up when the water rises, and the others fall when it lets go
  float t = (early > 0.5 ? since - 7.0 * seed.x : fallen - 10.0 * seed.x) / 60.0;
  float angle = 6.2832 * seed.y;
  vec3 speed = early > 0.5
    ? vec3(cos(angle) * (0.35 + 1.1 * seed.z), 1.9 + 2.0 * seed.x, sin(angle) * (0.3 + 0.7 * seed.z))
    : vec3(cos(angle) * (0.4 + 1.2 * seed.z), 1.1 + 1.3 * seed.x, sin(angle) * (0.3 + 0.8 * seed.z));
  float from = 0.0;
  vec3 p = vec3(cos(angle) * 0.24, from, sin(angle) * 0.24) + speed * max(t, 0.0);
  p.y -= 4.3 * t * t;
  vec3 now = speed - vec3(0.0, 8.6 * t, 0.0);
  strength = step(0.0, t) * step(0.0, p.y) * (0.45 + 0.55 * seed.z);
  vec4 seen = viewMatrix * modelMatrix * vec4(p, 1.0);
  vec2 way = normalize((viewMatrix * vec4(now, 0.0)).xy + 0.0001);
  float stretch = 1.0 + 0.55 * length(now);
  vec2 corner = position.x * way * stretch + position.y * vec2(-way.y, way.x);
  along = position.x;
  seen.xy += corner * size * (0.5 + 0.9 * seed.z) * step(0.001, strength);
  gl_Position = projectionMatrix * seen;
}
`;

const DROP_FRAGMENT = /* glsl */ `
varying float strength;
varying float along;
void main() {
  if (strength < 0.01) discard;
  float light = 0.55 + 0.75 * smoothstep(-0.4, 0.8, along);
  gl_FragColor = vec4(vec3(0.74, 0.88, 0.94) * light, 1.0);
  ${FINISH}
}
`;

/** The water stands up, and carries somebody. */
export class Pillar {
  readonly group = new THREE.Group();
  private readonly shells: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>[];
  private readonly drops: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;

  constructor(noiseMap: THREE.Texture) {
    const shape = new THREE.CylinderGeometry(1, 1, 1, 44, 30, true).translate(0, 0.5, 0);
    this.shells = [
      { turn: 1.7, colour: "#b9d5dc" },
      { turn: -1.1, colour: "#efe6d2" },
    ].map(({ turn, colour }) => {
      const material = new THREE.ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          high: { value: 0 },
          wide: { value: 0.3 },
          turn: { value: turn },
          strength: { value: 0 },
          colour: { value: new THREE.Color(colour) },
          noiseMap: { value: noiseMap },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        side: THREE.DoubleSide,
        ...LIGHT,
      });
      const shell = new THREE.Mesh(shape, material);
      shell.renderOrder = 6;
      return shell;
    });

    const { next } = new Random(41);
    const drop = new THREE.InstancedBufferGeometry();
    const corners = Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * 2 * Math.PI;
      return [Math.cos(angle), Math.sin(angle), 0];
    });
    drop.setAttribute("position", new THREE.Float32BufferAttribute(corners.flat(), 3));
    drop.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5]);
    const seeds = Float32Array.from({ length: DROPS * 4 }, next);
    drop.setAttribute("seed", new THREE.InstancedBufferAttribute(seeds, 4));
    drop.instanceCount = DROPS;
    this.drops = new THREE.Mesh(
      drop,
      new THREE.ShaderMaterial({
        uniforms: { since: { value: 0 }, fallen: { value: 0 }, size: { value: 0.0062 } },
        vertexShader: DROP_VERTEX,
        fragmentShader: DROP_FRAGMENT,
        side: THREE.DoubleSide,
      }),
    );
    for (const mesh of [...this.shells, this.drops]) {
      mesh.frustumCulled = false;
      mesh.layers.enable(IN_WATER);
      this.group.add(mesh);
    }
  }

  /**
   * @param at the feet of the one it carries
   * @param fall where he falls into the water
   */
  draw(time: number, at: THREE.Vector3, fall: THREE.Vector3) {
    const { strike, release, top } = SCRIPT;
    const rises = glide(time, strike - 2, strike + 20);
    const falls = glide(time, release - 2, release + 26);
    this.group.visible = time > strike - 2 && time < release + 90;
    for (const shell of this.shells) shell.position.set(at.x, 0, at.z);
    const falling = time > release + SPLASH;
    this.drops.position.set(falling ? fall.x : at.x, 0, falling ? fall.z : at.z);
    const pulse = 1 + 0.3 * spell(time, strike, strike + 10, strike + 14, top);
    this.shells.forEach(({ material: { uniforms } }, i) => {
      uniforms.time.value = time;
      uniforms.high.value = HEIGHT * rises * (1 - 0.85 * falls);
      uniforms.wide.value = (0.21 + 0.075 * i) * pulse * (1 + 0.9 * falls);
      uniforms.strength.value = (i ? 0.6 : 0.95) * rises * (1 - falls);
    });
    const { uniforms } = this.drops.material;
    uniforms.since.value = time - strike;
    // he falls into the water himself
    uniforms.fallen.value = time - release - SPLASH;
  }
}
