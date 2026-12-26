import * as THREE from "three";
import type { Stage } from "../../scene/stage";
import { FINISH, NOISE } from "./glsl";
import { FRAME_SIZE, IN_WATER, Photographer, plate } from "./passes";
import { glide, SCRIPT, spell } from "./script";

/** His arms leave this many pictures behind them, one every few steps. */
const TRAIL = 9;
const TRAIL_EVERY = 4;
const TRAIL_FROM = 26;
const TRAIL_TO = 164;
/** The moments in which his other selves stand still, and where they stand round the other one. */
const CROWD = [
  { taken: 157, x: -0.62, z: -0.95 },
  { taken: 64, x: 0.02, z: -1.5 },
  { taken: 118, x: 0.66, z: -1.0 },
  { taken: 98, x: -1.12, z: -1.75 },
  { taken: 142, x: 1.12, z: -1.7 },
  { taken: 78, x: 0.42, z: -2.3 },
] as const;

const VERTEX = /* glsl */ `
varying vec2 spot;
void main() {
  spot = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT = /* glsl */ `
varying vec2 spot;
uniform sampler2D map;
uniform float opacity;
uniform float haze;
uniform float time;
uniform vec3 light;
${NOISE}
void main() {
  // like something seen through moving water
  vec2 bent = spot + haze * 0.012 * vec2(sin(spot.y * 23.0 + time * 2.1), 0.0);
  vec4 body = texture2D(map, bent);
  if (body.a < 0.01) discard;
  vec3 own = body.rgb / body.a;
  float bright = dot(own, vec3(0.3, 0.6, 0.1));
  vec3 colour = mix(own, light * (0.12 + 1.9 * bright), 0.8);
  float thin = mix(1.0, 0.45 + 0.9 * noise(spot * vec2(0.35, 0.5) - vec2(0.0, time * 0.03)), haze);
  gl_FragColor = vec4(colour, body.a * opacity * min(thin, 1.0));
  ${FINISH}
}
`;

type Ghost = THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

/** He is in more than one place: his arms leave shadows of light behind, and others like him stand all round. */
export class Mirages {
  readonly group = new THREE.Group();
  private readonly photographer: Photographer;
  private readonly trail: { ghost: Ghost; taken: number }[];
  private readonly crowd: Ghost[];
  private readonly targets: THREE.WebGLRenderTarget[] = [];
  private newest = -1;
  private readonly seen = new Set<number>();

  constructor(
    stage: Stage,
    private readonly noiseMap: THREE.Texture,
  ) {
    this.photographer = new Photographer(stage);
    const { wide, high, below } = FRAME_SIZE;
    const shape = new THREE.PlaneGeometry(wide, high).translate(0, high / 2 - below, 0);
    this.trail = Array.from({ length: TRAIL }, () => ({
      ghost: this.ghost(shape, "#f6dfae"),
      taken: -1,
    }));
    this.crowd = CROWD.map(() => this.ghost(shape, "#bcd9e6"));
    for (const { ghost } of this.trail) ghost.renderOrder = 5;
    this.crowd.forEach((ghost, i) => {
      // whoever stands further away is drawn first
      ghost.renderOrder = 4 + 0.1 * CROWD[i].z;
      ghost.layers.enable(IN_WATER);
    });
  }

  private ghost(shape: THREE.PlaneGeometry, light: string): Ghost {
    const target = plate();
    this.targets.push(target);
    const ghost = new THREE.Mesh(
      shape,
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: target.texture },
          noiseMap: { value: this.noiseMap },
          opacity: { value: 0 },
          haze: { value: 0 },
          time: { value: 0 },
          light: { value: new THREE.Color(light) },
        },
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    ghost.visible = false;
    this.group.add(ghost);
    return ghost;
  }

  /** Nobody has been photographed yet. */
  begin() {
    this.newest = -1;
    this.seen.clear();
    for (const one of this.trail) one.taken = -1;
  }

  /**
   * @param at where he stands, and `there` the other one
   * @param way the side the other one is on
   */
  draw(time: number, clock: number, at: THREE.Vector3, there: number, way: number, calm: boolean) {
    this.takePictures(time, at);
    for (const { ghost, taken } of this.trail) {
      const age = time - taken;
      const { uniforms } = ghost.material;
      ghost.visible = !calm && taken >= 0 && age > 1 && age < TRAIL * TRAIL_EVERY + 6;
      uniforms.opacity.value = 0.72 * (1 - age / (TRAIL * TRAIL_EVERY + 6)) ** 1.3;
      uniforms.time.value = clock;
      ghost.position.z = at.z - 0.03 - age * 0.0012;
    }
    this.crowd.forEach((ghost, i) => {
      const { x, z, taken } = CROWD[i];
      const from = SCRIPT.crowdFrom + 6 * i;
      const shown = spell(time, from, from + 26, SCRIPT.strike + 2, SCRIPT.strike + 26);
      const { uniforms } = ghost.material;
      ghost.visible = shown > 0.01 && this.seen.has(taken);
      uniforms.opacity.value = shown * 0.7;
      uniforms.haze.value = 1;
      uniforms.time.value = clock + i * 2.3;
      // each of them faces the one in the middle
      const side = x > 0.2 ? -way : way;
      ghost.scale.set(side * way, 1, 1);
      const rise = 0.05 * (1 - glide(time, from, from + 30));
      ghost.position.set(there + x * way, at.y - rise, z);
    });
  }

  private takePictures(time: number, at: THREE.Vector3) {
    CROWD.forEach(({ taken }, i) => {
      if (time < taken || time > taken + 12 || this.seen.has(taken)) return;
      this.seen.add(taken);
      this.photographer.shoot(this.targets[TRAIL + i], at);
    });
    if (time < TRAIL_FROM || time > TRAIL_TO) return;
    const now = Math.floor(time / TRAIL_EVERY);
    if (now === this.newest) return;
    this.newest = now;
    const i = now % TRAIL;
    this.trail[i].taken = time;
    this.trail[i].ghost.position.copy(at);
    this.photographer.shoot(this.targets[i], at);
  }
}
