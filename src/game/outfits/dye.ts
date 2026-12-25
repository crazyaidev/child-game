import * as THREE from "three";
import type { Dye, DyedMaterial } from "../data/outfits";
import type { Triple } from "../types";
import { PATTERNS } from "./patterns";

const COLOURS = ["uA", "uB", "uC", "uD"] as const;

/** A fighter's own clothes, whose colours and pattern an outfit can change. */
export class DyedSurface {
  private readonly pattern = { value: 0 };
  private readonly colours = COLOURS.map(() => ({ value: new THREE.Color("#fff") }));
  private readonly roughness: number;
  private readonly sheen: THREE.Color | undefined;

  constructor(private readonly material: THREE.MeshPhysicalMaterial) {
    const name = material.name as DyedMaterial;
    this.roughness = material.roughness;
    this.sheen = material.sheenColor?.clone();

    material.customProgramCacheKey = () => `dye-${name}`;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uPat = this.pattern;
      COLOURS.forEach((key, i) => (shader.uniforms[key] = this.colours[i]));
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vRest;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRest = position;");
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>\nvarying vec3 vRest;\nuniform float uPat;\nuniform vec3 uA, uB, uC, uD;\n${PATTERNS[name]}`,
        )
        .replace(
          "#include <map_fragment>",
          "#include <map_fragment>\nif (uPat > .5) diffuseColor.rgb = dyed(diffuseColor.rgb, vRest);",
        );
      if (name === "Hoodie") {
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <aomap_fragment>",
          PLAIN_CHEST,
        );
      }
    };
  }

  /** @param gloss multiplies its roughness, so below 1 is shinier */
  apply(dye: Dye | undefined, gloss?: number) {
    this.pattern.value = dye?.[0] ?? 0;
    dye?.slice(1).forEach((colour, i) => this.colours[i].value.set(colour));
    this.material.roughness = this.roughness * (gloss ?? 1);
    if (!this.sheen) return;
    if (dye) this.material.sheenColor.set(dye[1]!).multiplyScalar(gloss ? 0 : 0.12);
    else this.material.sheenColor.copy(this.sheen);
  }
}

/** The bear badge leaves a baked shadow on the hoodie. Dyed hoodies have no badge, so it goes. */
const PLAIN_CHEST = THREE.ShaderChunk.aomap_fragment.replace(
  "reflectedLight.indirectDiffuse",
  /* glsl */ `if (uPat > .5) {
    vec2 z = abs(vRest.xy - vec2(.0505, .4485)) - vec2(.026, .027);
    ambientOcclusion = mix(ambientOcclusion, 1., (1. - smoothstep(0., .008, max(z.x, z.y))) * smoothstep(.004, .018, vRest.z));
  }
  reflectedLight.indirectDiffuse`,
);

/** A hat has to go somewhere: above its brim, the curls are pressed towards the head. */
export class SquashableHair {
  private readonly press = { value: 0 };

  /**
   * @param centre the middle of the head
   * @param brim the height where a hat starts
   */
  constructor(material: THREE.Material, centre: Triple, brim: number) {
    const glsl = (value: number) => value.toFixed(4);
    material.customProgramCacheKey = () => "squash-hair";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHat = this.press;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uHat;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          if (uHat > 0.) {
            vec3 c = vec3(${centre.map(glsl).join(", ")});
            float above = smoothstep(${glsl(brim - 0.012)}, ${glsl(brim + 0.006)}, position.y);
            transformed = mix(transformed, c + (transformed - c) * (1. - uHat), above);
          }`,
        );
    };
  }

  /** 0 leaves it as it is. */
  squash(amount: number) {
    this.press.value = amount;
  }
}

/** How bright each part of a colour looks. */
const LUMA = [0.2126, 0.7152, 0.0722] as const;

/** The clothes of a master. A second dye turns all their colours by the same angle, so the cut and the folds stay. */
export class RedyedSurface {
  private readonly turn = { value: new THREE.Matrix3() };

  constructor(material: THREE.Material) {
    material.customProgramCacheKey = () => "redye";
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTurn = this.turn;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform mat3 uTurn;")
        .replace(
          "#include <map_fragment>",
          "#include <map_fragment>\ndiffuseColor.rgb = max(uTurn * diffuseColor.rgb, 0.);",
        );
    };
  }

  /** @param dye turns the hue by so many degrees, then more or less colour, and light */
  apply([degrees, colour, light]: Triple = [0, 1, 1]) {
    const cos = Math.cos(THREE.MathUtils.degToRad(degrees)) * colour;
    const sin = Math.sin(THREE.MathUtils.degToRad(degrees)) * colour;
    const [r, g, b] = LUMA;
    // the greys stay where they are, and everything else turns round them
    const cells = [
      [r + cos * (1 - r) - sin * r, g - cos * g - sin * g, b - cos * b + sin * (1 - b)],
      [r - cos * r + sin * 0.143, g + cos * (1 - g) + sin * 0.14, b - cos * b - sin * 0.283],
      [r - cos * r - sin * (1 - r), g - cos * g + sin * g, b + cos * (1 - b) + sin * b],
    ].flat();
    const [a11, a12, a13, a21, a22, a23, a31, a32, a33] = cells.map((cell) => cell * light);
    this.turn.value.set(a11, a12, a13, a21, a22, a23, a31, a32, a33);
  }
}
