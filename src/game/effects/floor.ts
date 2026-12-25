import * as THREE from "three";
import type { Actor } from "../fighter/actor";
import type { Game } from "../game";
import { lerp, PI } from "../math";
import { put, vec } from "../scene/parts";

type Shadow = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

/** Soft shadows under everybody's feet, and the wave on the floor. */
export class FloorEffects {
  private readonly players = new Map<Actor, readonly Shadow[]>();
  private readonly robot: readonly Shadow[];
  private readonly wave = buildWave();

  constructor(private readonly game: Game) {
    this.robot = [this.shadow(0.22, 0.17), this.shadow(0.22, 0.17)];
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

  under(actor: Actor) {
    let shadows = this.players.get(actor);
    if (!shadows) {
      shadows = [this.shadow(0.17, 0.13), this.shadow(0.17, 0.13)];
      this.players.set(actor, shadows);
    }
    const { bones, root } = actor;
    (["Left", "Right"] as const).forEach((side, i) => {
      bones[`${side}Foot`].getWorldPosition(heel);
      bones[`${side}ToeBase`].getWorldPosition(toe);
      const shadow = shadows[i];
      shadow.visible = root.visible;
      shadow.position.x = lerp(heel.x, toe.x, 0.5);
      shadow.position.z = lerp(heel.z, toe.z, 0.5);
      shadow.rotation.z = Math.atan2(-(toe.z - heel.z), toe.x - heel.x);
      shadow.material.opacity = Math.max(0.12, 1 - Math.max(0, toe.y - 0.02) / 0.16);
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
      shadow.scale.setScalar(rig.foe.scale ?? 1);
      shadow.material.opacity = Math.max(0.45, 1 - Math.max(0, heel.y) / 0.4);
      shadow.visible = rig.group.visible;
    });
  }

  drawWave() {
    const { match, clock, mirror } = this.game;
    const [first] = match.waves;
    this.wave.visible = !!first;
    if (!first) return;
    this.wave.position.set(first.x * mirror, 0, 0);
    this.wave.scale.set(first.direction * mirror, 0.9 + 0.12 * Math.sin(clock * 40), 1);
  }
}

const heel = vec();
const toe = vec();

function buildWave() {
  const wave = new THREE.Group();
  ["#ffd44f", "#f5a83f", "#fff4df"].forEach((color, i) => {
    put(
      wave,
      new THREE.TorusGeometry(0.1 - 0.022 * i, 0.022, 10, 24, PI),
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.5,
        emissive: "#c97f1c",
        emissiveIntensity: 0.25,
      }),
      [-0.07 * i, 0, 0],
      [1.6, 1, 1],
      [0, PI / 2, 0],
    );
  });
  wave.visible = false;
  return wave;
}
