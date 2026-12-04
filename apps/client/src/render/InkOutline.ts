import { BlendFunction, Effect, EffectAttribute } from 'postprocessing';
import * as THREE from 'three';

const fragment = `
uniform vec3 ink;
uniform float thickness;
uniform vec2 fade;
uniform vec2 depthRange;
#ifdef USE_NORMALS
uniform sampler2D normalBuffer;
vec3 viewNormal(const in vec2 uv) {
  return texture2D(normalBuffer, uv).xyz * 2.0 - 1.0;
}
#endif

float inverseDistance(const in vec2 uv) {
  return 1.0 / max(-getViewZ(readDepth(uv)), 1e-3);
}

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor) {
  float dist = -getViewZ(depth);
  float w = 1.0 / max(dist, 1e-3);
  vec2 o = texelSize * thickness;
  float gap = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    gap = max(gap, w - inverseDistance(uv + vec2(cos(a), sin(a)) * o));
  }
  float edge = smoothstep(depthRange.x, depthRange.y, gap / w);
#ifdef USE_NORMALS
  vec2 h = o * 0.7;
  vec3 n = viewNormal(uv);
  float bend = 4.0
    - dot(n, viewNormal(uv - vec2(h.x, 0.0)))
    - dot(n, viewNormal(uv + vec2(h.x, 0.0)))
    - dot(n, viewNormal(uv + vec2(0.0, h.y)))
    - dot(n, viewNormal(uv - vec2(0.0, h.y)));
  edge = max(edge, smoothstep(0.7, 1.4, bend));
#endif
  edge *= 1.0 - smoothstep(fade.x, fade.y, dist);
  outputColor = vec4(mix(inputColor.rgb, ink, edge), inputColor.a);
}`;

export interface InkOutlineOptions {
  color?: THREE.ColorRepresentation;
  thickness?: number;
  fadeStart?: number;
  fadeEnd?: number;
  normalBuffer?: THREE.Texture | null;
}

export class InkOutlineEffect extends Effect {
  private baseThickness: number;

  constructor({ color = '#2a1b3d', thickness = 1.5, fadeStart = 30, fadeEnd = 60, normalBuffer = null }: InkOutlineOptions = {}) {
    super('InkOutlineEffect', fragment, {
      attributes: EffectAttribute.DEPTH,
      blendFunction: BlendFunction.SRC,
      defines: normalBuffer ? new Map([['USE_NORMALS', '1']]) : new Map(),
      uniforms: new Map<string, THREE.Uniform>([
        ['ink', new THREE.Uniform(new THREE.Color(color))],
        ['thickness', new THREE.Uniform(thickness)],
        ['fade', new THREE.Uniform(new THREE.Vector2(fadeStart, fadeEnd))],
        ['depthRange', new THREE.Uniform(new THREE.Vector2(0.008, 0.03))],
        ['normalBuffer', new THREE.Uniform(normalBuffer)],
      ]),
    });
    this.baseThickness = thickness;
  }

  update(_renderer: THREE.WebGLRenderer, inputBuffer: THREE.WebGLRenderTarget) {
    this.uniforms.get('thickness')!.value = Math.max(1, (this.baseThickness * inputBuffer.height) / 1080);
  }
}
