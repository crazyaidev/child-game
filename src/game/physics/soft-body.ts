import * as THREE from "three";
import { clamp } from "../math";
import { throwAway, vec } from "../scene/parts";

const SEGMENTS = 12;
const rings = () => Array.from({ length: SEGMENTS + 1 }, () => vec());

interface Skin {
  position: THREE.BufferAttribute;
  normal: THREE.BufferAttribute;
  restPosition: Float32Array;
  restNormal: Float32Array;
}

/**
 * Something soft and long, such as a pool noodle or a dino's tail. Its shape runs along y, and it curls and
 * lags behind whatever swings it. It lives in the room, not on the hand that holds it.
 */
export class SoftBody {
  private readonly centre = rings();
  private readonly along = rings();
  private readonly across = rings();
  private readonly outward = rings();
  private readonly tip = vec(0, 1, 0);
  private readonly tipSpeed = vec();
  private readonly skins: Skin[];
  private readonly step = vec();
  private readonly axis = vec();
  private fresh = true;

  /**
   * @param stiffness how hard it pulls itself straight
   * @param damping how fast it stops wobbling
   * @param maxBend the furthest it bends, in radians
   */
  constructor(
    scene: THREE.Scene,
    readonly meshes: readonly THREE.Mesh[],
    private readonly length: number,
    private readonly stiffness: number,
    private readonly damping: number,
    private readonly maxBend: number,
  ) {
    this.skins = meshes.map((mesh) => {
      mesh.frustumCulled = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      scene.add(mesh);
      const position = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const normal = mesh.geometry.attributes.normal as THREE.BufferAttribute;
      return {
        position,
        normal,
        restPosition: Float32Array.from(position.array),
        restNormal: Float32Array.from(normal.array),
      };
    });
  }

  show(visible: boolean) {
    if (!visible) this.fresh = true;
    for (const mesh of this.meshes) mesh.visible = visible;
  }

  dispose() {
    for (const mesh of this.meshes) {
      mesh.removeFromParent();
      throwAway(mesh);
    }
  }

  /** The fighter turned round, and he turns by mirroring. */
  mirror() {
    this.tip.x *= -1;
    this.tipSpeed.x *= -1;
  }

  /** A point on its middle line: 0 is the grip, 1 is the tip. */
  pointAt(share: number) {
    return this.centre[Math.round(share * SEGMENTS)];
  }

  /**
   * @param grip where it is held
   * @param direction which way it leaves the hand
   * @param palm which way the palm looks
   * @param aim where its tip wants to point, when that isn't straight ahead
   */
  update(
    grip: THREE.Vector3,
    direction: THREE.Vector3,
    palm: THREE.Vector3,
    seconds: number,
    scale = 1,
    aim = direction,
  ) {
    this.swingTip(aim, seconds);
    this.bend(grip, direction, palm, scale);
    this.moveSkins(scale);
  }

  private swingTip(aim: THREE.Vector3, seconds: number) {
    const { tip, tipSpeed, step } = this;
    if (this.fresh) {
      tip.copy(aim);
      tipSpeed.set(0, 0, 0);
      this.fresh = false;
    }
    const steps = Math.max(1, Math.ceil(seconds * 240));
    const time = seconds / steps;
    for (let i = 0; i < steps; i++) {
      tipSpeed
        .addScaledVector(step.subVectors(aim, tip), this.stiffness * time)
        .multiplyScalar(Math.exp(-this.damping * time));
      tip.addScaledVector(tipSpeed, time);
    }
    tip.normalize();
  }

  private bend(grip: THREE.Vector3, direction: THREE.Vector3, palm: THREE.Vector3, scale: number) {
    const { tip, tipSpeed, axis, step, centre, along, across, outward } = this;
    axis.crossVectors(direction, tip);
    let angle = Math.atan2(axis.length(), direction.dot(tip));
    if (axis.lengthSq() < 1e-9) axis.copy(palm);
    axis.normalize();
    if (angle > this.maxBend) {
      angle = this.maxBend;
      tip.copy(direction).applyAxisAngle(axis, angle);
      tipSpeed.multiplyScalar(0.8);
    }
    centre[0].copy(grip);
    for (let i = 0; i <= SEGMENTS; i++) {
      along[i].copy(direction).applyAxisAngle(axis, (angle * i) / SEGMENTS);
      if (i) {
        centre[i]
          .copy(centre[i - 1])
          .addScaledVector(
            step.addVectors(along[i - 1], along[i]),
            (this.length / SEGMENTS) * 0.5 * scale,
          );
      }
      across[i].crossVectors(along[i], palm).normalize();
      outward[i].crossVectors(across[i], along[i]);
    }
  }

  private moveSkins(scale: number) {
    const { centre, along, across, outward } = this;
    for (const { position, normal, restPosition, restNormal } of this.skins) {
      const p = position.array;
      const n = normal.array;
      for (let j = 0; j < p.length; j += 3) {
        const x = restPosition[j] * scale;
        const z = restPosition[j + 2] * scale;
        const height = (restPosition[j + 1] / this.length) * SEGMENTS;
        const i = clamp(Math.floor(height), 0, SEGMENTS - 1);
        const w = height - i;
        const v = 1 - w;
        const c0 = centre[i];
        const c1 = centre[i + 1];
        const x0 = across[i];
        const x1 = across[i + 1];
        const z0 = outward[i];
        const z1 = outward[i + 1];
        const y0 = along[i];
        p[j] = c0.x * v + c1.x * w + (x0.x * v + x1.x * w) * x + (z0.x * v + z1.x * w) * z;
        p[j + 1] = c0.y * v + c1.y * w + (x0.y * v + x1.y * w) * x + (z0.y * v + z1.y * w) * z;
        p[j + 2] = c0.z * v + c1.z * w + (x0.z * v + x1.z * w) * x + (z0.z * v + z1.z * w) * z;
        const nx = restNormal[j];
        const ny = restNormal[j + 1];
        const nz = restNormal[j + 2];
        n[j] = x0.x * nx + y0.x * ny + z0.x * nz;
        n[j + 1] = x0.y * nx + y0.y * ny + z0.y * nz;
        n[j + 2] = x0.z * nx + y0.z * ny + z0.z * nz;
      }
      position.needsUpdate = true;
      normal.needsUpdate = true;
    }
  }
}
