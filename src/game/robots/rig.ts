import * as THREE from "three";
import type { Foe, Pose } from "../data/foes";
import { clamp, PI } from "../math";
import {
  ball,
  enamel,
  hoop,
  matte,
  MATERIAL,
  paint,
  put,
  roundedBox,
  stick,
  UP,
  vec,
} from "../scene/parts";
import { RobotFace } from "./face";
import { coilLimb, hoseLimb, type Limb } from "./limbs";

type Hands = { h?: THREE.Mesh; m?: THREE.Mesh };

/** The parts that differ from robot to robot. */
interface Parts {
  body: THREE.Group;
  head: THREE.Group;
  key: THREE.Group;
  paintwork: THREE.MeshPhysicalMaterial;
  trim: THREE.MeshPhysicalMaterial;
  screen: THREE.Material;
  clock?: THREE.Group;
  /** Hour and minute hand of his dial. */
  dial: Hands;
  neck?: Limb;
  /** Where his chimney puffs. */
  chimney?: THREE.Vector3;
}

/** A robot's body, built from simple shapes and posed by numbers. */
export class RobotRig {
  readonly group = new THREE.Group();
  readonly body = new THREE.Group();
  readonly face: RobotFace;
  readonly key = new THREE.Group();
  readonly shoes: THREE.Group[];
  readonly dial: Hands;
  readonly chimney?: THREE.Vector3;
  /** The painted parts, with the colour they have when dry. */
  readonly paintwork: { material: THREE.MeshPhysicalMaterial; dry: THREE.Color }[];
  private readonly head = new THREE.Group();
  private readonly hands: THREE.Group[];
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  private readonly neck?: Limb;

  constructor(readonly foe: Foe) {
    const { group: g, body, head, key } = this;
    g.add(body);
    body.add(head, key);
    body.rotation.order = "ZXY";
    g.visible = false;
    g.scale.setScalar(foe.scale ?? 1);

    this.face = new RobotFace(foe.led);
    const P = enamel(foe.paint);
    const P2 = enamel(foe.trim);
    this.paintwork = [P, P2].map((material) => ({ material, dry: material.color.clone() }));
    const parts: Parts = {
      body,
      head,
      key,
      paintwork: P,
      trim: P2,
      screen: new THREE.MeshBasicMaterial({
        map: this.face.texture,
        transparent: true,
        toneMapped: false,
      }),
      dial: {},
    };
    BUILD[foe.kind](parts);
    this.dial = parts.dial;
    this.neck = parts.neck;
    this.chimney = parts.chimney;
    addKey(key);

    const joints = foe.kind === "clunk" ? P2 : MATERIAL.rubber;
    this.arms = SIDES.map((s) =>
      foe.arms === "coil"
        ? coilLimb(g, 20, 0.029, 0.0062, MATERIAL.steel)
        : hoseLimb(g, foe.armRadius, foe.armRadius, joints, foe.armLength, [-0.35, -1, 0.5 * s]),
    );
    this.hands = SIDES.map((s) => {
      const h = new THREE.Group();
      g.add(h);
      const m = foe.kind === "boing" ? MATERIAL.coral : foe.kind === "tick" ? MATERIAL.cream : P;
      if (foe.kind === "clunk") {
        put(h, roundedBox(0.095, 0.13, 0.105, 0.028), P2, [0, -0.085, 0]);
        put(h, roundedBox(0.125, 0.11, 0.13, 0.034), P, [0, 0.03, 0]);
        for (let i = 0; i < 3; i++) {
          put(h, roundedBox(0.03, 0.03, 0.034, 0.01), MATERIAL.steel, [
            0.055,
            0.07,
            -0.038 + 0.038 * i,
          ]);
        }
      } else {
        const r = foe.kind === "boing" ? 0.062 : 0.046;
        put(h, ball, m, [0, 0.02, 0], [r, r * 1.12, r * 0.95]);
        put(h, ball, m, [r * 0.45, -0.005, r * 0.62 * s], r * 0.44);
        put(
          h,
          new THREE.CylinderGeometry(r * 0.72, r * 0.8, 0.03, 20),
          MATERIAL.cream,
          [0, -0.038, 0],
        );
      }
      return h;
    });
    this.legs = SIDES.map((s) =>
      foe.legs === "coil"
        ? coilLimb(g, 5, 0.034, 0.009, MATERIAL.steel)
        : hoseLimb(g, foe.legRadius, foe.legRadius * 1.05, joints, foe.legLength, [1, 0, 0.15 * s]),
    );
    this.shoes = SIDES.map(() => {
      const shoe = new THREE.Group();
      g.add(shoe);
      const [w, h, d] = foe.shoe;
      put(shoe, roundedBox(w, h, d, Math.min(h, d) * 0.42), foe.kind === "clunk" ? P : P2, [
        w * 0.16,
        h / 2,
        0,
      ]);
      put(shoe, ball, MATERIAL.steel, [0, h, 0], foe.legRadius * 1.25);
      return shoe;
    });
  }

  pose(p: Pose) {
    const { foe, body, head } = this;
    body.position.set(p.bx, foe.hipHeight + p.by, 0);
    body.rotation.set(p.roll, p.tw, -p.lean);
    body.scale.set(1 - p.sq * 0.5, 1 + p.sq, 1 - p.sq * 0.5);
    head.rotation.set(p.hr, clamp(p.hy - 0.55 - p.tw, -1.1, 1.1), -p.hp + p.lean * 0.35);
    body.updateMatrix();
    this.neck?.(end.set(0, 0.27, 0), start.set(0, 0.345, 0));
    SIDES.forEach((s, i) => {
      const near = s > 0;
      start.set(0, foe.shoulderHeight, foe.shoulderWidth * s).applyMatrix4(body.matrix);
      end.set(near ? p.nx : p.fx, near ? p.ny : p.fy, near ? p.nz : p.fz);
      const direction = this.arms[i](start, end);
      this.hands[i].position.copy(end);
      this.hands[i].quaternion.setFromUnitVectors(UP, direction);

      start.set(0, 0.01, foe.legSpacing * s).applyMatrix4(body.matrix);
      end.set(near ? p.ax : p.cx, (near ? p.ay : p.cy) + foe.shoe[1], foe.legSpacing * 1.15 * s);
      this.legs[i](start, end);
      this.shoes[i].position.set(end.x, end.y - foe.shoe[1], end.z);
      this.shoes[i].rotation.set(0, -0.35 * (near ? 1 : 0.4), 0);
    });
  }
}

const SIDES = [1, -1] as const;
const start = vec();
const end = vec();

function addKey(key: THREE.Group) {
  key.rotation.z = PI / 2;
  put(key, stick, MATERIAL.brass, null, [0.012, 0.075, 0.012]);
  for (const s of SIDES) {
    put(key, hoop(0.032, 0.011), MATERIAL.brass, [0.036 * s, 0.098, 0], [1.15, 0.9, 1]);
  }
  put(key, ball, MATERIAL.brass, [0, 0.082, 0], 0.018);
}

const BUILD: Record<Foe["kind"], (parts: Parts) => void> = {
  /** Tick-Tock: a round body with a clock in it. */
  tick(parts) {
    const { body, head, key, paintwork: P, trim: P2, screen: lit } = parts;
    put(body, ball, P, [0, 0.17, 0], [0.158, 0.185, 0.148]);
    put(body, hoop(0.15, 0.013), MATERIAL.steel, [0, 0.2, 0], [1.04, 0.97, 1], [PI / 2, 0, 0]);
    const dial = paint(256, 256, (c) => {
      c.fillStyle = "#fff6e2";
      c.fillRect(0, 0, 256, 256);
      c.translate(128, 128);
      c.fillStyle = "#10235a";
      for (let i = 0; i < 12; i++) {
        c.save();
        c.rotate((i * PI) / 6);
        c.fillRect(-5, -112, 10, i % 3 ? 16 : 30);
        c.restore();
      }
    });
    const clock = new THREE.Group();
    clock.position.set(0.124, 0.165, 0);
    clock.rotation.z = 0.04;
    body.add(clock);
    put(
      clock,
      new THREE.CylinderGeometry(0.086, 0.098, 0.07, 36),
      [MATERIAL.brass, matte("#fff", { map: dial, roughness: 0.5 }), MATERIAL.steel],
      [-0.018, 0, 0],
      1,
      [0, 0, -PI / 2],
    );
    put(clock, hoop(0.087, 0.01), MATERIAL.brass, [0.017, 0, 0], 1, [0, PI / 2, 0]);
    const h = (parts.dial.h = put(
      clock,
      roundedBox(0.008, 0.045, 0.011, 0.003),
      MATERIAL.rubber,
      [0.022, 0, 0],
    ));
    const m = (parts.dial.m = put(
      clock,
      roundedBox(0.008, 0.066, 0.008, 0.003),
      MATERIAL.coral,
      [0.026, 0, 0],
    ));
    h.geometry.translate(0, 0.018, 0);
    m.geometry.translate(0, 0.026, 0);
    put(clock, ball, MATERIAL.brass, [0.026, 0, 0], 0.01);
    head.position.y = 0.375;
    put(head, ball, P2, [0, 0.05, 0], [0.112, 0.1, 0.108]);
    put(head, hoop(0.098, 0.013), MATERIAL.steel, [0, 0.002, 0], 1, [PI / 2, 0, 0]);
    put(
      head,
      new THREE.SphereGeometry(1.05, 28, 18, PI - 0.82, 1.64, 1.02, 0.95),
      lit,
      [0, 0.05, 0],
      [0.112, 0.1, 0.108],
    ).castShadow = false;
    put(head, stick, MATERIAL.steel, [0, 0.14, 0], [0.006, 0.07, 0.006]);
    put(head, ball, MATERIAL.honey, [0, 0.22, 0], 0.022);
    for (const s of [-1, 1]) {
      put(head, ball, MATERIAL.brass, [0, 0.05, 0.108 * s], [0.024, 0.024, 0.016]);
    }
    key.position.set(-0.155, 0.19, 0);
  },

  /** Boing: a barrel on springs. */
  boing(parts) {
    const { body, head, key, paintwork: P, trim: P2, screen: lit } = parts;
    put(body, new THREE.CylinderGeometry(0.118, 0.128, 0.25, 36), P, [0, 0.14, 0]);
    for (const y of [0.022, 0.14, 0.262]) {
      put(
        body,
        hoop(y > 0.2 ? 0.12 : 0.124, 0.013),
        y === 0.14 ? P2 : MATERIAL.steel,
        [0, y, 0],
        1,
        [PI / 2, 0, 0],
      );
    }
    put(body, ball, P2, [0, 0.262, 0], [0.112, 0.03, 0.112]);
    put(body, roundedBox(0.03, 0.085, 0.11, 0.012), MATERIAL.cream, [0.112, 0.195, 0]);
    for (let i = 0; i < 3; i++) {
      put(
        body,
        ball,
        [MATERIAL.coral, MATERIAL.honey, P2][i],
        [0.13, 0.195, -0.03 + 0.03 * i],
        0.01,
      );
    }
    parts.neck = coilLimb(body, 5, 0.045, 0.01, MATERIAL.steel);
    head.position.y = 0.4;
    put(head, roundedBox(0.18, 0.155, 0.235, 0.055), P, [0, 0.02, 0]);
    put(head, new THREE.PlaneGeometry(0.195, 0.127), lit, [0.092, 0.02, 0], 1, [
      0,
      PI / 2,
      0,
    ]).castShadow = false;
    for (const s of [-1, 1]) {
      put(
        head,
        stick,
        MATERIAL.steel,
        [0, 0.02, 0.112 * s],
        [0.034, 0.026, 0.034],
        [(s * PI) / 2, 0, 0],
      );
      put(head, ball, MATERIAL.coral, [0, 0.02, 0.142 * s], 0.024);
      put(
        head,
        stick,
        MATERIAL.steel,
        [-0.02, 0.09, 0.055 * s],
        [0.005, 0.065, 0.005],
        [0.4 * s, 0, 0],
      );
      put(head, ball, MATERIAL.honey, [-0.02, 0.152, 0.083 * s], 0.017);
    }
    key.position.set(-0.118, 0.17, 0);
  },

  /** Big Clunk: a box with a chimney. */
  clunk(parts) {
    const { body, head, key, paintwork: P, trim: P2, screen: lit } = parts;
    put(body, roundedBox(0.27, 0.31, 0.37, 0.06), P, [0, 0.18, 0]);
    const haz = paint(
      256,
      64,
      (c) => {
        c.fillStyle = "#f3a93b";
        c.fillRect(0, 0, 256, 64);
        c.fillStyle = "#1d2745";
        for (let i = -1; i < 6; i++) {
          c.beginPath();
          c.moveTo(i * 52, 64);
          c.lineTo(i * 52 + 26, 64);
          c.lineTo(i * 52 + 58, 0);
          c.lineTo(i * 52 + 32, 0);
          c.fill();
        }
      },
      [3, 1],
    );
    put(
      body,
      roundedBox(0.284, 0.055, 0.384, 0.024),
      matte("#fff", { map: haz, roughness: 0.5 }),
      [0, 0.07, 0],
    );
    put(body, roundedBox(0.03, 0.14, 0.2, 0.014), MATERIAL.cream, [0.128, 0.215, 0]);
    const dial = paint(128, 128, (c) => {
      c.fillStyle = "#fff6e2";
      c.beginPath();
      c.arc(64, 64, 62, 0, 7);
      c.fill();
      c.lineWidth = 16;
      (
        [
          ["#4fb36a", 2.4, 3.6],
          ["#f3a93b", 3.6, 4.8],
          ["#e4523f", 4.8, 7],
        ] as const
      ).forEach(([k, a, b]) => {
        c.strokeStyle = k;
        c.beginPath();
        c.arc(64, 64, 48, a, b);
        c.stroke();
      });
    });
    const clock = new THREE.Group();
    clock.position.set(0.146, 0.225, 0.04);
    body.add(clock);
    put(
      clock,
      new THREE.CylinderGeometry(0.043, 0.043, 0.012, 28),
      [MATERIAL.steel, matte("#fff", { map: dial }), MATERIAL.steel],
      [0, 0, 0],
      1,
      [0, 0, -PI / 2],
    );
    const m = (parts.dial.m = put(
      clock,
      roundedBox(0.006, 0.036, 0.006, 0.002),
      MATERIAL.coral,
      [0.009, 0, 0],
    ));
    m.geometry.translate(0, 0.012, 0);
    for (const [y, z] of [
      [0.275, -0.075],
      [0.155, -0.075],
      [0.155, 0.085],
    ]) {
      put(body, ball, MATERIAL.brass, [0.142, y, z], 0.01);
    }
    head.position.y = 0.355;
    put(head, roundedBox(0.175, 0.125, 0.21, 0.04), P2, [0, 0.045, 0]);
    put(head, new THREE.PlaneGeometry(0.165, 0.105), lit, [0.0905, 0.043, 0], 1, [
      0,
      PI / 2,
      0,
    ]).castShadow = false;
    put(head, roundedBox(0.06, 0.022, 0.2, 0.009), P, [0.078, 0.105, 0], 1, [0, 0, -0.12]);
    for (const s of [-1, 1]) {
      put(head, ball, MATERIAL.brass, [-0.01, 0.045, 0.108 * s], [0.03, 0.03, 0.018]);
    }
    parts.chimney = vec(-0.1, 0.46, 0.1);
    put(body, stick, MATERIAL.steel, [-0.1, 0.31, 0.1], [0.024, 0.13, 0.024]);
    put(body, hoop(0.025, 0.007), MATERIAL.steel, [-0.1, 0.44, 0.1], 1, [PI / 2, 0, 0]);
    for (const s of [-1, 1]) put(body, ball, P2, [0, 0.285, 0.215 * s], [0.078, 0.078, 0.07]);
    key.position.set(-0.135, 0.2, -0.02);
  },
};
