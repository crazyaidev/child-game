import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import type { Stage } from "../../scene/stage";

/** What shows in the water, and whoever gets his picture taken. Everything is on layer 0 as well. */
export const IN_WATER = 1;
export const IN_PICTURES = 2;

/** Puts something, with all that belongs to it, on another layer. */
export function showOn(layer: number, root: THREE.Object3D, shown = true) {
  root.traverse(({ layers }) => (shown ? layers.enable(layer) : layers.disable(layer)));
}

const clear = new THREE.Color();

/** Draws one layer into a picture, on nothing. */
function drawInto(target: THREE.WebGLRenderTarget, stage: Stage, camera: THREE.Camera) {
  const { renderer, scene } = stage;
  const { background } = scene;
  const { autoUpdate } = renderer.shadowMap;
  renderer.getClearColor(clear);
  const alpha = renderer.getClearAlpha();
  scene.background = null;
  renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor("#000000", 0);
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.setClearColor(clear, alpha);
  renderer.shadowMap.autoUpdate = autoUpdate;
  scene.background = background;
}

const BIAS = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const size = new THREE.Vector2();
const ahead = new THREE.Vector3();

/** What the water shows: the same picture, taken from as far below it as the camera is above. */
export class Mirror {
  readonly target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  /** Finds the place of a point on the water in that picture. */
  readonly matrix = new THREE.Matrix4();
  private readonly camera = new THREE.PerspectiveCamera();

  constructor(private readonly stage: Stage) {
    this.camera.layers.set(IN_WATER);
  }

  draw() {
    const { stage, camera, target, matrix } = this;
    const { camera: eye, renderer } = stage;
    renderer.getDrawingBufferSize(size);
    // it is never quite still, so half the size is enough
    const scale = Math.min(0.62, 1000 / size.x);
    target.setSize(Math.round(size.x * scale), Math.round(size.y * scale));
    eye.updateMatrixWorld();
    camera.position.copy(eye.position).setY(-eye.position.y);
    ahead.set(0, 0, -1).applyQuaternion(eye.quaternion).add(eye.position);
    camera.up.set(0, -1, 0);
    camera.lookAt(ahead.setY(-ahead.y));
    camera.updateMatrixWorld();
    camera.projectionMatrix.copy(eye.projectionMatrix);
    camera.projectionMatrixInverse.copy(eye.projectionMatrixInverse);
    matrix.copy(BIAS).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);
    drawInto(target, stage, camera);
  }
}

/** The part of the world that fits in the picture of somebody, in metres. */
export const FRAME_SIZE = { wide: 1.5, high: 1.3, below: 0.05 };

/** Picture elements for each metre. */
const SHARPNESS = 290;

/** An empty picture. */
export const plate = () =>
  new THREE.WebGLRenderTarget(
    Math.round(FRAME_SIZE.wide * SHARPNESS),
    Math.round(FRAME_SIZE.high * SHARPNESS),
    { type: THREE.HalfFloatType, depthBuffer: false },
  );

/** Takes pictures of one fighter, to show him in several places at once. */
export class Photographer {
  private readonly camera = new THREE.PerspectiveCamera();
  /** Every picture is taken with this film, and then copied: smooth edges need a lot of memory. */
  private readonly film = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  private readonly copier = new FullScreenQuad(
    new THREE.MeshBasicMaterial({
      map: this.film.texture,
      blending: THREE.NoBlending,
      transparent: true,
      toneMapped: false,
    }),
  );

  constructor(private readonly stage: Stage) {
    this.camera.layers.set(IN_PICTURES);
  }

  /** @param at where he stands */
  shoot(target: THREE.WebGLRenderTarget, at: THREE.Vector3) {
    const { camera, stage } = this;
    const { position } = stage.camera;
    const { wide, high, below } = FRAME_SIZE;
    const near = 0.1;
    // the picture fits exactly into a frame around him, seen from where the camera is now
    const scale = near / (position.z - at.z);
    const left = (at.x - wide / 2 - position.x) * scale;
    const bottom = (at.y - below - position.y) * scale;
    camera.position.copy(position);
    camera.updateMatrixWorld();
    camera.projectionMatrix.makePerspective(
      left,
      left + wide * scale,
      bottom + high * scale,
      bottom,
      near,
      40,
    );
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const { film, copier } = this;
    film.setSize(target.width, target.height);
    drawInto(film, stage, camera);
    stage.renderer.setRenderTarget(target);
    copier.render(stage.renderer);
    stage.renderer.setRenderTarget(null);
  }
}
