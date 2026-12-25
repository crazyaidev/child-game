import * as THREE from "three";
import type { Foe, FoeKind, Pose } from "../data/foes";
import { clamp, PI } from "../math";
import { lettering } from "../scene/lettering";
import { ball, hoop, matte, paint, put, roundedBox, stick, UP, vec } from "../scene/parts";
import { lacquer, weather } from "../scene/surfaces";
import { jointedLimb, strungLimb, type Limb } from "./limbs";
import type { Glare } from "./poses";

/** What the parts of one wooden man are made of. */
interface Stuff {
  wood: THREE.MeshStandardMaterial;
  joints: THREE.MeshStandardMaterial;
  rope: THREE.Material;
  iron: THREE.Material;
  eyes: THREE.MeshStandardMaterial;
}

const SIDES = [1, -1] as const;
const EYES: Record<Glare, readonly [colour: string, strength: number]> = {
  out: ["#120a06", 0],
  dim: ["#5a2a12", 0.5],
  calm: ["#d98a3a", 1.1],
  warn: ["#ffe9a8", 5],
  fierce: ["#ff5a24", 2.8],
};
const start = vec();
const end = vec();

/** A round shape from a list of radii and heights. */
const lathe = (profile: readonly (readonly [radius: number, height: number])[], sides = 26) =>
  new THREE.LatheGeometry(
    profile.map(([r, h]) => new THREE.Vector2(r, h)),
    sides,
  );

/** A wooden man's body, turned and carved from simple shapes, and posed by numbers. */
export class RobotRig {
  readonly group = new THREE.Group();
  readonly shoes: THREE.Group[];
  /** What can get wet, with the colour it has when dry. */
  readonly paintwork: { material: THREE.MeshStandardMaterial; dry: THREE.Color }[];
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly eyes: THREE.MeshStandardMaterial;
  private readonly hands: THREE.Group[];
  private readonly arms: Limb[];
  private readonly legs: Limb[];
  private glaring: Glare | null = null;

  constructor(readonly foe: Foe) {
    const { group, body, head } = this;
    group.add(body);
    body.add(head);
    body.rotation.order = "ZXY";
    group.visible = false;

    const metal = foe.kind === "bronze";
    const wood = lacquer(foe.body, metal ? 0.36 : 0.62, metal ? 0.3 : 0.24);
    if (metal) wood.metalness = 0.82;
    const joints = lacquer(foe.joints, metal ? 0.42 : 0.7, 0.2);
    if (metal) joints.metalness = 0.75;
    const rope = matte("#bfa574", { roughness: 1 });
    const iron = matte("#4a4c4e", { roughness: 0.45, metalness: 0.8 });
    this.eyes = matte("#120a06", { roughness: 0.4 });
    const stuff: Stuff = { wood, joints, rope, iron, eyes: this.eyes };
    this.paintwork = [wood, joints].map((material) => ({ material, dry: material.color.clone() }));

    BUILD[foe.kind](body, head, stuff, foe);
    const plate = new THREE.Mesh(new THREE.CircleGeometry(0.036, 24), numberPlate(foe.number));
    plate.position.copy(PLATE[foe.kind]);
    plate.rotation.y = PI / 2;
    body.add(plate);

    this.arms = SIDES.map((s) =>
      foe.arms === "strung"
        ? strungLimb(group, 9, foe.armRadius, wood, rope)
        : jointedLimb(group, foe.armRadius * 1.1, foe.armRadius, wood, joints, foe.armLength, [
            -0.35,
            -1,
            0.5 * s,
          ]),
    );
    this.hands = SIDES.map((s) => {
      const hand = new THREE.Group();
      group.add(hand);
      const r = foe.kind === "bronze" ? 0.052 : foe.kind === "longarm" ? 0.045 : 0.036;
      put(hand, roundedBox(r * 1.5, r * 1.7, r * 1.45, r * 0.42), wood, [0, r * 0.5, 0]);
      put(hand, roundedBox(r * 0.5, r * 1.1, r * 0.5, r * 0.2), joints, [
        r * 0.55,
        r * 0.2,
        r * 0.66 * s,
      ]);
      if (foe.kind === "longarm") {
        for (const y of [0.12, 0.44, 0.76]) {
          put(hand, hoop(r * 0.92, r * 0.13), rope, [0, r * y, 0], 1, [PI / 2, 0, 0]);
        }
      } else put(hand, stick, joints, [0, -r * 0.62, 0], [r * 0.56, r * 0.4, r * 0.56]);
      return hand;
    });
    this.legs = SIDES.map((s) =>
      jointedLimb(group, foe.legRadius * 1.16, foe.legRadius * 0.92, wood, joints, foe.legLength, [
        1,
        0,
        0.2 * s,
      ]),
    );
    this.shoes = SIDES.map(() => {
      const shoe = new THREE.Group();
      group.add(shoe);
      const [w, h, d] = foe.shoe;
      put(shoe, roundedBox(w, h, d, h * 0.42), joints, [w * 0.2, h / 2, 0]);
      put(shoe, ball, wood, [0, h, 0], foe.legRadius * 0.86);
      return shoe;
    });
    this.glare("calm");
  }

  /** What his eyes say. */
  glare(glare: Glare) {
    if (this.glaring === glare) return;
    this.glaring = glare;
    const [colour, strength] = EYES[glare];
    this.eyes.emissive.set(colour);
    this.eyes.emissiveIntensity = strength;
  }

  pose(p: Pose) {
    const { foe, body, head } = this;
    body.position.set(p.bx, foe.hipHeight + p.by, 0);
    body.rotation.set(p.roll, p.tw, -p.lean);
    body.scale.set(1 - p.sq * 0.5, 1 + p.sq, 1 - p.sq * 0.5);
    head.rotation.set(p.hr, clamp(p.hy - 0.55 - p.tw, -1.1, 1.1), -p.hp + p.lean * 0.35);
    body.updateMatrix();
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

/** Where the number is, on each of them. */
const PLATE: Record<FoeKind, THREE.Vector3> = {
  sentry: vec(0.0765, 0.168, 0),
  longarm: vec(0.0835, 0.17, 0),
  bronze: vec(0.1255, 0.19, 0),
};

const numberPlate = (text: string) =>
  matte("#fff", {
    roughness: 0.8,
    map: paint(128, 128, (g) => {
      g.fillStyle = "#e6dcc2";
      g.fillRect(0, 0, 128, 128);
      weather(g, 0.2, { cells: 4, octaves: 4, seed: 71, tile: 128 });
      g.strokeStyle = "#a3352a";
      g.lineWidth = 9;
      g.beginPath();
      g.arc(64, 64, 55, 0, 7);
      g.stroke();
      g.fillStyle = "#1a1714";
      g.font = lettering(86);
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, 64, 67);
    }),
  });

/** Brow, nose, cheeks and two slits for the eyes, cut into the front of a head. */
function carveFace(
  head: THREE.Group,
  { wood, joints, eyes }: Stuff,
  { front, y, size }: { front: number; y: number; size: number },
) {
  const at = (x: number, up: number, z: number) =>
    [front + x * size, y + up * size, z * size] as const;
  put(
    head,
    roundedBox(0.03 * size, 0.018 * size, 0.1 * size, 0.007 * size),
    joints,
    at(0, 0.026, 0),
  );
  put(
    head,
    roundedBox(0.026 * size, 0.046 * size, 0.018 * size, 0.007 * size),
    wood,
    at(0.008, 0, 0),
  );
  put(
    head,
    roundedBox(0.016 * size, 0.008 * size, 0.046 * size, 0.003 * size),
    joints,
    at(0.002, -0.04, 0),
  );
  for (const s of SIDES) {
    const eye = put(
      head,
      roundedBox(0.012 * size, 0.009 * size, 0.026 * size, 0.004 * size),
      eyes,
      at(0.004, 0.009, 0.027 * s),
      1,
      [0.16 * s, 0, 0],
    );
    eye.castShadow = false;
    put(head, ball, wood, at(-0.006, -0.018, 0.034 * s), [
      0.012 * size,
      0.012 * size,
      0.014 * size,
    ]);
  }
}

const BUILD: Record<
  FoeKind,
  (body: THREE.Group, head: THREE.Group, stuff: Stuff, foe: Foe) => void
> = {
  /** Slender, of pale ash, pegged together like a jointed doll. */
  sentry(body, head, stuff, foe) {
    const { wood, joints } = stuff;
    put(body, ball, wood, [0, 0.004, 0], [0.062, 0.05, 0.082]);
    put(body, stick, joints, [0, 0.03, 0], [0.036, 0.05, 0.042]);
    const chest = lathe([
      [0, 0],
      [0.05, 0],
      [0.064, 0.02],
      [0.086, 0.095],
      [0.09, 0.13],
      [0.07, 0.165],
      [0.034, 0.18],
      [0, 0.182],
    ]);
    put(body, chest, wood, [0, 0.066, 0], [0.84, 1, 1.12]);
    put(body, hoop(0.072, 0.0055), joints, [0, 0.1, 0], [0.86, 1.13, 1], [PI / 2, 0, 0]);
    for (const s of SIDES)
      put(body, ball, joints, [0, foe.shoulderHeight, foe.shoulderWidth * s], 0.027);
    put(body, stick, joints, [0, 0.236, 0], [0.021, 0.04, 0.021]);
    head.position.y = 0.268;
    const skull = lathe([
      [0, 0],
      [0.03, 0.002],
      [0.05, 0.028],
      [0.056, 0.062],
      [0.052, 0.094],
      [0.032, 0.116],
      [0, 0.122],
    ]);
    put(head, skull, wood, [0, 0, 0], [1, 1, 0.92]);
    put(head, stick, joints, [0, 0.114, 0], [0.012, 0.026, 0.012]);
    put(head, ball, wood, [0, 0.146, 0], 0.015);
    carveFace(head, stuff, { front: 0.05, y: 0.062, size: 0.92 });
  },

  /** Walnut staves with rope round them, and a hat of split bamboo. */
  longarm(body, head, stuff, foe) {
    const { wood, joints, rope } = stuff;
    put(body, ball, wood, [0, 0.004, 0], [0.066, 0.052, 0.084]);
    const barrel = lathe([
      [0, 0],
      [0.06, 0],
      [0.074, 0.05],
      [0.082, 0.11],
      [0.082, 0.15],
      [0.07, 0.2],
      [0.03, 0.216],
      [0, 0.218],
    ]);
    put(body, barrel, wood, [0, 0.036, 0], [0.98, 1, 1.12]);
    for (const [y, r] of [
      [0.06, 0.066],
      [0.074, 0.071],
      [0.088, 0.075],
      [0.222, 0.079],
      [0.236, 0.074],
    ]) {
      put(body, hoop(r, 0.0068), rope, [0, y, 0], [1, 1.13, 1], [PI / 2, 0, 0]);
    }
    for (const s of SIDES)
      put(body, ball, joints, [0, foe.shoulderHeight, foe.shoulderWidth * s], 0.032);
    put(body, stick, joints, [0, 0.246, 0], [0.023, 0.045, 0.023]);
    head.position.y = 0.284;
    put(head, roundedBox(0.098, 0.116, 0.094, 0.026), wood, [0, 0.06, 0]);
    carveFace(head, stuff, { front: 0.052, y: 0.058, size: 0.96 });
    const hat = new THREE.Mesh(
      new THREE.ConeGeometry(0.15, 0.085, 30, 3, true),
      matte("#fff", {
        roughness: 1,
        side: THREE.DoubleSide,
        map: paint(
          256,
          64,
          (g, w, h) => {
            g.fillStyle = "#c8ad74";
            g.fillRect(0, 0, w, h);
            g.strokeStyle = "rgb(90 62 26/.5)";
            g.lineWidth = 2;
            for (let i = -8; i < 40; i++) {
              for (const lean of [28, -28]) {
                g.beginPath();
                g.moveTo(i * 8, 0);
                g.lineTo(i * 8 + lean, h);
                g.stroke();
              }
            }
          },
          [3, 1],
        ),
      }),
    );
    hat.position.set(0, 0.15, 0);
    hat.rotation.z = -0.1;
    hat.castShadow = true;
    head.add(hat);
    put(head, hoop(0.148, 0.005), rope, [0.004, 0.108, 0], 1, [PI / 2, -0.1, 0]);
  },

  /** Cast in bronze, broad, with plates on his shoulders and rings in his ears. */
  bronze(body, head, stuff, foe) {
    const { wood, joints, iron } = stuff;
    put(body, ball, joints, [0, 0, 0], [0.094, 0.06, 0.12]);
    put(body, stick, wood, [0, 0.03, 0], [0.086, 0.05, 0.102]);
    const chest = lathe([
      [0, 0],
      [0.088, 0],
      [0.104, 0.05],
      [0.128, 0.13],
      [0.128, 0.17],
      [0.1, 0.212],
      [0.044, 0.232],
      [0, 0.234],
    ]);
    put(body, chest, wood, [0, 0.07, 0], [0.92, 1, 1.24]);
    for (const [y, r] of [
      [0.045, 0.09],
      [0.092, 0.101],
      [0.134, 0.116],
    ]) {
      put(body, hoop(r, 0.009), joints, [0, y, 0], [0.94, 1.25, 1], [PI / 2, 0, 0]);
    }
    for (const s of SIDES) {
      const z = foe.shoulderWidth * s;
      put(body, ball, wood, [0, foe.shoulderHeight + 0.004, z], [0.062, 0.058, 0.058]);
      put(body, hoop(0.054, 0.008), joints, [0, foe.shoulderHeight - 0.014, z], 1, [PI / 2, 0, 0]);
      put(body, ball, iron, [0.05, foe.shoulderHeight + 0.022, z], 0.0095);
      // muscles, as the founder saw them
      put(body, ball, wood, [0.076, 0.215, 0.052 * s], [0.046, 0.044, 0.062]);
    }
    put(body, stick, wood, [0, 0.29, 0], [0.045, 0.05, 0.05]);
    head.position.y = 0.322;
    const skull = lathe([
      [0, 0],
      [0.042, 0.002],
      [0.062, 0.03],
      [0.066, 0.066],
      [0.06, 0.104],
      [0.036, 0.13],
      [0, 0.136],
    ]);
    put(head, skull, wood, [0, 0, 0], [1, 1, 0.94]);
    put(head, hoop(0.063, 0.0075), joints, [0, 0.094, 0], [1, 0.95, 1], [PI / 2, 0, 0]);
    put(head, ball, joints, [0, 0.136, 0], [0.024, 0.02, 0.024]);
    for (const s of SIDES) put(head, hoop(0.015, 0.0036), iron, [0, 0.026, 0.066 * s]);
    carveFace(head, stuff, { front: 0.06, y: 0.064, size: 1.06 });
  },
};
