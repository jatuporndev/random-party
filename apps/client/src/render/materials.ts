import { createContext, useContext } from 'react';
import * as THREE from 'three';

export const INK = '#2a1b3d';

export function toonRamp(levels: number[]) {
  const t = new THREE.DataTexture(new Uint8Array(levels), levels.length, 1, THREE.RedFormat);
  t.minFilter = THREE.NearestFilter;
  t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}

export const groundRamp = toonRamp([110, 180, 255]);

export const RIM_STRENGTH = 0.35;

export function addFresnelRim(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <emissivemap_fragment>',
    `#include <emissivemap_fragment>
    totalEmissiveRadiance += vec3(0.78, 0.88, 1.0) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * ${RIM_STRENGTH.toFixed(2)};`,
  );
}

export const fresnelRimKey = () => 'rp-fresnel-rim';

export function glowColor(hex: string, strength: number): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(strength);
}

export const MeshOutlineContext = createContext(false);

export const useMeshOutlines = () => useContext(MeshOutlineContext);
