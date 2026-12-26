import * as THREE from "three";

/* Pieces that several of the shaders use. */

/**
 * For what only adds light, but never more than white. It covers nothing, so in a picture of its own it stays
 * see-through.
 */
export const LIGHT = {
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneMinusDstColorFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
  transparent: true,
  depthWrite: false,
} as const;

/** Soft noise from a picture that repeats: cheaper than working it out for every pixel. */
export const NOISE = /* glsl */ `
uniform sampler2D noiseMap;
float noise(vec2 at) { return texture2D(noiseMap, at).r; }
float clouds(vec2 at) {
  return 0.56 * noise(at) + 0.28 * noise(at * 2.03 + 0.17) + 0.16 * noise(at * 4.1 + 0.53);
}
`;

/** The same number for the same input, between 0 and 1. */
export const LUCK = /* glsl */ `
float luck(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float luck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
`;

/** Ends every fragment shader, so its colours go through the same steps as everything else. */
export const FINISH = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;
