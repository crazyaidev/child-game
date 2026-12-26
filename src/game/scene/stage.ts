import * as THREE from "three";
import { lerp } from "../math";
import { paint, throwAway } from "./parts";
import type { PlaceLight } from "./place";

/*
 * Only the sun throws shadows, so the other two lamps would shine into sleeves and folds. The fighters' textures know
 * how hidden every spot is, and that counts for all light here, not just for what comes from the sky.
 */
THREE.ShaderChunk.aomap_fragment += /* glsl */ `
#ifdef USE_AOMAP
  float open = smoothstep(0.08, 0.72, ambientOcclusion);
  reflectedLight.directDiffuse *= open;
  reflectedLight.directSpecular *= open;
  #ifdef USE_SHEEN
    sheenSpecularDirect *= open;
  #endif
#endif
`;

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
  readonly camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60);
  readonly renderer: THREE.WebGLRenderer;
  readonly fog = new THREE.Fog("#d9dfdc", 3, 11);
  private readonly sun = new THREE.DirectionalLight();
  private readonly fill = new THREE.DirectionalLight();
  private readonly rim = new THREE.DirectionalLight();
  private readonly surroundings = new Map<PlaceLight, THREE.WebGLRenderTarget>();
  private light?: PlaceLight;
  private readonly resizing: ResizeObserver;
  /** Seconds in a row, roughly, that the machine couldn't keep up. */
  private slowFrames = 0;

  /** Throws an error called NoWebGL when the browser can't draw 3D. */
  constructor(private readonly container: HTMLElement) {
    const { scene, sun, fill, rim } = this;
    this.renderer = createRenderer();
    const { renderer } = this;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.domElement.setAttribute("role", "img");
    container.prepend(renderer.domElement);

    scene.fog = this.fog;
    scene.background = new THREE.Color();
    sun.target.position.set(0, 0.3, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.006;
    sun.shadow.radius = 4;
    const view = { left: -3.6, right: 3.6, top: 2.4, bottom: -1.9, near: 0.5, far: 12 };
    Object.assign(sun.shadow.camera, view);
    scene.add(sun, sun.target, fill, rim);

    this.resizing = new ResizeObserver(this.resize);
    this.resizing.observe(container);
    this.resize();
  }

  get canvas() {
    return this.renderer.domElement;
  }

  /** Lights the scene the way a place is lit. */
  lightLike(light: PlaceLight) {
    this.light = light;
    const { scene, fog, renderer } = this;
    (scene.background as THREE.Color).set(light.sky);
    fog.color.set(light.haze);
    for (const [lamp, { colour, strength, from }] of [
      [this.sun, light.sun],
      [this.fill, light.fill],
      [this.rim, light.rim],
    ] as const) {
      lamp.color.set(colour);
      lamp.intensity = strength;
      lamp.position.set(...from);
    }
    let around = this.surroundings.get(light);
    if (!around) this.surroundings.set(light, (around = surround(renderer, light.around)));
    scene.environment = around.texture;
    scene.environmentIntensity = light.around.strength;
    renderer.toneMappingExposure = light.exposure;
  }

  /**
   * Mixes another light into that of the place.
   *
   * @param share 0 is the place as it is, and 1 is only the other light
   */
  mixLight(other: PlaceLight, share: number) {
    const { light, scene, renderer } = this;
    if (!light) return;
    for (const [lamp, own, to] of [
      [this.sun, light.sun, other.sun],
      [this.fill, light.fill, other.fill],
      [this.rim, light.rim, other.rim],
    ] as const) {
      lamp.color.set(own.colour).lerp(tint.set(to.colour), share);
      lamp.intensity = lerp(own.strength, to.strength, share);
      lamp.position.set(...own.from).lerp(place.set(...to.from), share);
    }
    // light that comes from behind grazes the fighters, and would throw a net of small shadows on them
    this.sun.shadow.intensity = 1 - share;
    scene.environmentIntensity = lerp(light.around.strength, other.around.strength, share);
    renderer.toneMappingExposure = lerp(light.exposure, other.exposure, share);
  }

  /** The lamps also shine in pictures that only show some of what is there. */
  lampsShowOn(...layers: number[]) {
    for (const lamp of [this.sun, this.fill, this.rim]) {
      for (const layer of layers) lamp.layers.enable(layer);
    }
  }

  /** The haze lies behind the fighters, however far away the camera is. */
  hazeFor(distance: number) {
    if (!this.light) return;
    this.fog.near = distance + this.light.hazeFrom;
    this.fog.far = distance + this.light.hazeTo;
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
    for (const around of this.surroundings.values()) around.dispose();
    throwAway(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.canvas.remove();
  }
}

const tint = new THREE.Color();
const place = new THREE.Vector3();

/** What shines on somebody from all sides, and shows in whatever is polished. */
function surround(renderer: THREE.WebGLRenderer, { above, level, below }: PlaceLight["around"]) {
  const map = paint(8, 256, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 256);
    sky.addColorStop(0, above);
    sky.addColorStop(0.46, level);
    sky.addColorStop(0.52, level);
    sky.addColorStop(0.6, below);
    sky.addColorStop(1, below);
    g.fillStyle = sky;
    g.fillRect(0, 0, 8, 256);
  });
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(5, 24, 16),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide, toneMapped: false }),
  );
  const scene = new THREE.Scene().add(dome);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(scene, 0.03);
  pmrem.dispose();
  throwAway(scene);
  return target;
}
