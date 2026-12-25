import * as THREE from "three";
import type { Game } from "../game";
import { lerp, PI } from "../math";
import { put, vec } from "../scene/parts";
import type { Facing } from "../types";

/** The wave that Big Clunk sends along the floor. */
export interface FloorWave {
  x: number;
  direction: Facing;
  age: number;
  hit: boolean;
}

/** Soft shadows under both pairs of feet, and the wave on the floor. */
export class FloorEffects {
  private readonly playerShadows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly robotShadows: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly wave = buildWave();

  constructor(private readonly game: Game) {
    const { scene } = game.stage;
    const shadow = (width: number, depth: number) => {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(width, depth),
        new THREE.MeshBasicMaterial({
          map: game.particles.pictures.shadow,
          transparent: true,
          depthWrite: false,
        }),
      );
      mesh.rotation.x = -PI / 2;
      mesh.position.y = 0.0022;
      mesh.renderOrder = 1;
      scene.add(mesh);
      return mesh;
    };
    this.playerShadows = [shadow(0.17, 0.13), shadow(0.17, 0.13)];
    this.robotShadows = [shadow(0.22, 0.17), shadow(0.22, 0.17)];
    scene.add(this.wave);
  }

  drawPlayerShadows() {
    const { bones } = this.game.view.model;
    (["Left", "Right"] as const).forEach((side, i) => {
      bones[`${side}Foot`].getWorldPosition(heel);
      bones[`${side}ToeBase`].getWorldPosition(toe);
      const shadow = this.playerShadows[i];
      shadow.position.x = lerp(heel.x, toe.x, 0.5);
      shadow.position.z = lerp(heel.z, toe.z, 0.5);
      shadow.rotation.z = Math.atan2(-(toe.z - heel.z), toe.x - heel.x);
      shadow.material.opacity = Math.max(0.12, 1 - Math.max(0, toe.y - 0.02) / 0.16);
    });
  }

  drawRobotShadows() {
    const { rig, facing } = this.game.robot;
    rig.shoes.forEach((shoe, i) => {
      shoe.getWorldPosition(heel);
      const shadow = this.robotShadows[i];
      shadow.position.x = heel.x + facing * 0.02;
      shadow.position.z = heel.z;
      shadow.scale.setScalar(rig.foe.scale ?? 1);
      shadow.material.opacity = Math.max(0.45, 1 - Math.max(0, heel.y) / 0.4);
      shadow.visible = rig.group.visible;
    });
  }

  drawWave() {
    const { waves, clock } = this.game;
    const [first] = waves;
    this.wave.visible = !!first;
    if (!first) return;
    this.wave.position.set(first.x, 0, 0);
    this.wave.scale.set(first.direction, 0.9 + 0.12 * Math.sin(clock * 40), 1);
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
