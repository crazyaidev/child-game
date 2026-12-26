import * as THREE from "three";
import type { Actor } from "../fighter/actor";
import type { Game } from "../game";
import { lerp, PI } from "../math";
import { vec } from "../scene/parts";

type Shadow = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

/** Soft shadows under everybody's feet, and the wave on the floor. */
export class FloorEffects {
  private readonly players = new Map<Actor, readonly Shadow[]>();
  private readonly robot: readonly Shadow[];
  private readonly wave: THREE.Group;

  constructor(private readonly game: Game) {
    this.robot = [this.shadow(0.22, 0.17), this.shadow(0.22, 0.17)];
    this.wave = buildWave(game.particles.pictures.cloud);
    game.stage.scene.add(this.wave);
  }

  private shadow(width: number, depth: number) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        map: this.game.particles.pictures.shadow,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.rotation.x = -PI / 2;
    mesh.position.y = 0.0022;
    mesh.renderOrder = 1;
    this.game.stage.scene.add(mesh);
    return mesh;
  }

  /** By moonlight, and on water, nobody has one. */
  private get daylight() {
    return 1 - (this.game.moon?.darkness ?? 0);
  }

  under(actor: Actor) {
    let shadows = this.players.get(actor);
    if (!shadows) {
      shadows = [this.shadow(0.17, 0.13), this.shadow(0.17, 0.13)];
      this.players.set(actor, shadows);
    }
    const { bones, root } = actor;
    const { daylight } = this;
    (["Left", "Right"] as const).forEach((side, i) => {
      bones[`${side}Foot`].getWorldPosition(heel);
      bones[`${side}ToeBase`].getWorldPosition(toe);
      const shadow = shadows[i];
      shadow.visible = root.visible;
      shadow.position.x = lerp(heel.x, toe.x, 0.5);
      shadow.position.z = lerp(heel.z, toe.z, 0.5);
      shadow.rotation.z = Math.atan2(-(toe.z - heel.z), toe.x - heel.x);
      shadow.material.opacity = Math.max(0.12, 1 - Math.max(0, toe.y - 0.02) / 0.16) * daylight;
    });
  }

  underRobot() {
    const { rig } = this.game.robotView;
    const { x: facing } = rig.group.scale;
    rig.shoes.forEach((shoe, i) => {
      shoe.getWorldPosition(heel);
      const shadow = this.robot[i];
      shadow.position.x = heel.x + Math.sign(facing) * 0.02;
      shadow.position.z = heel.z;
      shadow.scale.setScalar(Math.abs(facing));
      shadow.material.opacity = Math.max(0.45, 1 - Math.max(0, heel.y) / 0.4) * this.daylight;
      shadow.visible = rig.group.visible;
    });
  }

  drawWave() {
    const { match, clock, mirror } = this.game;
    const [first] = match.waves;
    this.wave.visible = !!first;
    if (!first) return;
    this.wave.position.set(first.x * mirror, 0, 0);
    this.wave.scale.set(first.direction * mirror, 0.92 + 0.14 * Math.sin(clock * 34), 1);
  }
}

const heel = vec();
const toe = vec();

/** A roll of dust that runs along the floor: high in front, and thinning out behind. */
function buildWave(cloud: THREE.Texture) {
  const wave = new THREE.Group();
  const puffs = [
    [0.02, 0.09, 0.2, 0.95],
    [-0.05, 0.13, 0.25, 0.9],
    [-0.14, 0.09, 0.24, 0.75],
    [-0.24, 0.07, 0.22, 0.5],
    [0.05, 0.04, 0.14, 1],
  ] as const;
  for (const [x, y, size, thick] of puffs) {
    const material = new THREE.SpriteMaterial({
      map: cloud,
      color: "#efe4cc",
      opacity: thick,
      transparent: true,
      depthWrite: false,
    });
    const puff = new THREE.Sprite(material);
    puff.position.set(x, y, 0.12);
    puff.scale.setScalar(size);
    wave.add(puff);
  }
  wave.visible = false;
  return wave;
}
