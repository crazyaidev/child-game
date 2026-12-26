import * as THREE from "three";
import { writeDown } from "../../scene/lettering";
import { paint } from "../../scene/parts";
import { IN_WATER } from "./passes";
import { glide, SCRIPT } from "./script";

/** "Flower in the mirror, moon in the water": beautiful, there for everybody to see, and nobody can take hold of it. */
const VERSE = [..."鏡花水月"];
const SIZE = 0.2;

/** Four characters that a brush writes into the night, one below the other. */
export class Verse {
  readonly group = new THREE.Group();
  private readonly signs: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];

  constructor() {
    const shape = new THREE.PlaneGeometry(1, 1);
    this.signs = VERSE.map((sign, i) => {
      const material = new THREE.MeshBasicMaterial({
        map: paint(256, 256, (g) => {
          g.fillStyle = "#fff";
          writeDown(g, sign, 128, 0, 240);
        }),
        color: "#f4ecd8",
        transparent: true,
        depthWrite: false,
        fog: false,
      });
      const mesh = new THREE.Mesh(shape, material);
      mesh.position.y = 0.9 - i * SIZE * 1.06;
      mesh.renderOrder = 4;
      mesh.layers.enable(IN_WATER);
      this.group.add(mesh);
      return mesh;
    });
  }

  /** @param x the middle of the column */
  draw(time: number, x: number) {
    this.group.position.set(x, 0, -0.6);
    this.signs.forEach((sign, i) => {
      const from = SCRIPT.writeFrom + i * SCRIPT.writeEach;
      const shown = glide(time, from, from + 14) * (1 - glide(time, SCRIPT.writeTo, SCRIPT.touch));
      sign.visible = shown > 0;
      sign.material.opacity = 0.9 * shown;
      sign.scale.setScalar(SIZE * (1.22 - 0.22 * glide(time, from, from + 18)));
    });
  }
}
