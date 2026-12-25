import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

function createRenderer() {
  try {
    return new THREE.WebGLRenderer({ antialias: true });
  } catch (cause) {
    const error = new Error("This browser can't draw 3D", { cause });
    error.name = "NoWebGL";
    throw error;
  }
}

/** The canvas, the camera and the light. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  readonly renderer: THREE.WebGLRenderer;
  readonly fog = new THREE.Fog("#d4ebfa", 3, 11);
  private readonly resizing: ResizeObserver;
  /** Seconds in a row, roughly, that the machine couldn't keep up. */
  private slowFrames = 0;

  /** Throws an error called NoWebGL when the browser can't draw 3D. */
  constructor(private readonly container: HTMLElement) {
    const { scene } = this;
    this.renderer = createRenderer();
    const { renderer } = this;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.setAttribute("role", "img");
    container.prepend(renderer.domElement);

    scene.background = new THREE.Color("#8ecbf7");
    scene.fog = this.fog;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.5;
    pmrem.dispose();
    this.addLights();

    this.resizing = new ResizeObserver(this.resize);
    this.resizing.observe(container);
    this.resize();
  }

  private addLights() {
    const sun = new THREE.DirectionalLight("#fff0da", 2.6);
    sun.position.set(-1.7, 3.4, 2.7);
    sun.target.position.set(0, 0.2, -0.2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.004;
    sun.shadow.radius = 4;
    const view = { left: -2.7, right: 2.7, top: 2.1, bottom: -1.7, near: 0.5, far: 9 };
    Object.assign(sun.shadow.camera, view);
    const sky = new THREE.DirectionalLight("#dcebff", 0.7);
    sky.position.set(2.2, 1.5, 2.5);
    const rim = new THREE.DirectionalLight("#fff", 0.8);
    rim.position.set(0.6, 2.2, -2.4);
    this.scene.add(sun, sun.target, sky, rim);
  }

  get canvas() {
    return this.renderer.domElement;
  }

  private resize = () => {
    const { clientWidth: width, clientHeight: height } = this.container;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  };

  /** On a slow machine the picture gets softer. The fight never gets slower. */
  adaptTo(seconds: number) {
    const slow = seconds > 0.03 && seconds < 0.1;
    this.slowFrames = slow ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2);
    if (this.slowFrames <= 90 || this.renderer.getPixelRatio() <= 0.8) return;
    this.renderer.setPixelRatio(this.renderer.getPixelRatio() * 0.8);
    this.resize();
    this.slowFrames = 0;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.resizing.disconnect();
    this.renderer.setAnimationLoop(null);
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Sprite) {
        object.geometry.dispose();
        for (const material of [object.material].flat()) {
          for (const value of Object.values(material)) {
            if (value instanceof THREE.Texture) value.dispose();
          }
          material.dispose();
        }
      }
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}
