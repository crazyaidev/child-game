import * as THREE from "three";
import { Cloth, type Capsule, type Hull } from "../physics/cloth";
import type { SoftBody } from "../physics/soft-body";
import { vec } from "../scene/parts";
import type { FighterId, MasterId, OutfitId, Triple } from "../types";
import { HeadShape } from "./head-shape";

export type Bones = Record<string, THREE.Bone>;
/** Where a bone has moved the standing model to, now. */
export type BoneMatrix = () => THREE.Matrix4;

/** What outfits may look at while they move. */
export interface Wearer {
  /** Seconds since the game began. */
  readonly clock: number;
  /** He is jumping, hitting out or celebrating. */
  readonly lively: boolean;
}

/** Everything one outfit adds to a fighter. */
export interface OutfitParts {
  /** Shown only while he wears it. */
  objects: THREE.Object3D[];
  cloths: Cloth[];
  soft: SoftBody[];
  /** Run every frame while he wears it. */
  updates: ((seconds: number) => void)[];
}

/** One end of a bar in his body: where it is on the standing model, and now. */
interface BarEnd {
  bone: BoneMatrix;
  rest: THREE.Vector3;
  now: THREE.Vector3;
}

/** Whoever goes shopping. The masters wear what they have always worn. */
export type Customer = Exclude<FighterId, MasterId>;

/** The tools for making outfits on one fighter. Hats and belts are measured on his real hair and clothes. */
export class Tailor {
  readonly parts: Partial<Record<OutfitId, OutfitParts>> = {};
  readonly head: HeadShape;
  readonly chest: BoneMatrix;
  readonly hips: BoneMatrix;
  readonly belly: BoneMatrix;
  readonly skull: BoneMatrix;
  private readonly skeleton: THREE.Skeleton;
  private readonly body: { ends: [BarEnd, BarEnd]; radius: number }[];
  private readonly backward = vec();

  constructor(
    readonly scene: THREE.Scene,
    fighter: Customer,
    readonly meshes: readonly THREE.SkinnedMesh[],
    private readonly bones: Bones,
    readonly wearer: Wearer,
  ) {
    this.skeleton = meshes[0].skeleton;
    this.head = new HeadShape(
      meshes.filter((mesh) => materialOf(mesh).name === "Hair"),
      HEAD_CENTRE[fighter],
    );
    this.chest = this.bone("Spine2");
    this.hips = this.bone("Hips");
    this.belly = this.bone("Spine");
    this.skull = this.bone("Head");
    const end = (name: string, rest: Triple) => ({
      bone: this.bone(name),
      rest: vec(...rest),
      now: vec(),
    });
    this.body = BODY[fighter].map(([bones, from, to, radius]) => ({
      ends: [end(bones[0], from), end(bones[bones.length - 1], to)],
      radius,
    }));
  }

  private indexOf(name: string) {
    return this.skeleton.bones.findIndex((bone) => bone.name === name);
  }

  bone(name: string): BoneMatrix {
    const index = this.indexOf(name);
    const matrix = new THREE.Matrix4();
    return () =>
      matrix.multiplyMatrices(
        this.skeleton.bones[index].matrixWorld,
        this.skeleton.boneInverses[index],
      );
  }

  private partsOf(id: OutfitId): OutfitParts {
    return (this.parts[id] ??= { objects: [], cloths: [], soft: [], updates: [] });
  }

  /** A group that moves with a bone. Inside it, coordinates are those of the standing model, in metres. */
  on = (id: OutfitId, bone: string) => {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.matrix.copy(this.skeleton.boneInverses[this.indexOf(bone)]);
    group.visible = false;
    this.bones[bone].add(group);
    this.partsOf(id).objects.push(group);
    return group;
  };

  /** Something in the room that belongs to the outfit. */
  add = <T extends THREE.Object3D>(id: OutfitId, object: T) => {
    object.visible = false;
    this.partsOf(id).objects.push(object);
    return object;
  };

  soft = (id: OutfitId, body: SoftBody) => {
    this.partsOf(id).soft.push(body);
    return body;
  };

  everyFrame = (id: OutfitId, update: (seconds: number) => void) => {
    this.partsOf(id).updates.push(update);
  };

  /** Hangs a cloth from a bone. */
  hang = (id: OutfitId, cloth: Cloth, bone: BoneMatrix, hull?: () => Hull) => {
    this.partsOf(id).cloths.push(cloth);
    this.everyFrame(id, (seconds) =>
      cloth.update(bone(), this.capsules(), this.backwards(), seconds, hull?.()),
    );
  };

  /** His body as bars that cloth can't go through, where they are now. */
  private capsules(): Capsule[] {
    return this.body.map(({ ends, radius }) => {
      const [from, to] = ends.map(({ bone, rest, now }) => now.copy(rest).applyMatrix4(bone()));
      return [from, to, radius];
    });
  }

  private backwards() {
    const e = this.chest().elements;
    return this.backward.set(-e[8], 0, -e[10]).normalize();
  }

  /**
   * Keeps a cape behind him, however fast he turns.
   *
   * @param fit moves a point, in the coordinates of the standing model, and says whether it did
   * @param split the heights up to which the hips count, and from which the chest does
   */
  hull(
    fit: (point: THREE.Vector3) => boolean,
    { hipsUpTo, chestFrom }: { hipsUpTo: number; chestFrom: number },
  ): () => Hull {
    const point = vec();
    const chest = { matrix: new THREE.Matrix4(), inverse: new THREE.Matrix4() };
    const hips = { matrix: new THREE.Matrix4(), inverse: new THREE.Matrix4() };
    const fitTo = (
      p: THREE.Vector3,
      { matrix, inverse }: typeof chest,
      counts: (height: number) => boolean,
    ) => {
      point.copy(p).applyMatrix4(inverse);
      if (counts(point.y) && fit(point)) p.copy(point).applyMatrix4(matrix);
    };
    const hull: Hull = {
      side: vec(),
      fit(p) {
        fitTo(p, chest, (height) => height >= chestFrom);
        fitTo(p, hips, (height) => height < hipsUpTo);
      },
    };
    return () => {
      chest.matrix.copy(this.chest());
      hips.matrix.copy(this.hips());
      chest.inverse.copy(chest.matrix).invert();
      hips.inverse.copy(hips.matrix).invert();
      hull.side.setFromMatrixColumn(chest.matrix, 0).normalize();
      return hull;
    };
  }
}

export const materialOf = (mesh: THREE.Mesh) => mesh.material as THREE.MeshPhysicalMaterial;

const HEAD_CENTRE: Record<Customer, Triple> = {
  kid: [0, 0.652, -0.012],
  grownup: [0, 0.731, -0.01],
};

/** The bone that moves it, or one for each end. */
type Bar = readonly [bones: readonly string[], from: Triple, to: Triple, radius: number];

const BODY: Record<Customer, readonly Bar[]> = {
  kid: [
    [["Spine2", "Hips"], [0, 0.47, -0.022], [0, 0.31, -0.012], 0.062],
    [["Head"], [0, 0.6, -0.02], [0, 0.66, -0.012], 0.098],
    [["Hips"], [-0.04, 0.325, -0.014], [0.04, 0.325, -0.014], 0.07],
    [["Spine2"], [-0.052, 0.44, -0.026], [0.052, 0.44, -0.026], 0.052],
  ],
  grownup: [
    [["Spine2"], [0, 0.575, -0.012], [0, 0.43, -0.012], 0.057],
    [["Hips"], [0, 0.43, -0.012], [0, 0.335, -0.013], 0.061],
    [["Spine2"], [0.028, 0.55, -0.014], [0.03, 0.44, -0.014], 0.05],
    [["Spine2"], [-0.028, 0.55, -0.014], [-0.03, 0.44, -0.014], 0.05],
    [["Hips"], [0.03, 0.43, -0.012], [0.036, 0.32, -0.012], 0.049],
    [["Hips"], [-0.03, 0.43, -0.012], [-0.036, 0.32, -0.012], 0.049],
    [["Spine2"], [-0.082, 0.56, -0.012], [0.082, 0.56, -0.012], 0.038],
    [["Head"], [0, 0.69, -0.008], [0, 0.745, -0.01], 0.084],
    [["LeftUpLeg"], [0.041, 0.275, -0.01], [0.0412, 0.18, -0.008], 0.038],
    [["RightUpLeg"], [-0.041, 0.275, -0.01], [-0.0412, 0.18, -0.008], 0.038],
    [["LeftLeg"], [0.0412, 0.18, -0.008], [0.042, 0.08, -0.01], 0.036],
    [["RightLeg"], [-0.0412, 0.18, -0.008], [-0.042, 0.08, -0.01], 0.036],
  ],
};
