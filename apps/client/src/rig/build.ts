import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { INK, RIM_STRENGTH, toonRamp } from '../render/materials';

const softRamp = toonRamp([70, 140, 205, 255]);

function rigShader(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(0.78, 0.88, 1.0) * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0) * ${RIM_STRENGTH.toFixed(2)};`,
    )
    .replace(
      '#include <opaque_fragment>',
      `float rpL = dot(outgoingLight, vec3(0.299, 0.587, 0.114)) / max(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)), 0.001);
      outgoingLight *= mix(vec3(0.80, 0.78, 1.04), vec3(1.04, 1.0, 0.94), smoothstep(0.3, 0.95, rpL));
      #include <opaque_fragment>`,
    );
}

const cache = new Map<string, THREE.Material>();

export type MatKind = 'cloth' | 'metal' | 'glow' | 'flat';

export function rigMaterial(hex: string, kind: MatKind = 'cloth'): THREE.Material {
  const key = `${kind}:${hex}`;
  let m = cache.get(key);
  if (m) return m;
  m = kind === 'glow' || kind === 'flat' ? new THREE.MeshBasicMaterial({ transparent: kind === 'glow' }) : new THREE.MeshToonMaterial();
  m.userData = { kind: kind === 'metal' ? 'cloth' : kind, color: new THREE.Color(hex).multiplyScalar(kind === 'glow' ? 2.2 : 1) };
  cache.set(key, m);
  return m;
}

const shared = new Map<string, THREE.Material>();

function sharedMaterial(kind: MatKind, side: THREE.Side): THREE.Material {
  const key = `${kind}:${side}`;
  let m = shared.get(key);
  if (m) return m;
  if (kind === 'glow') {
    m = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, transparent: true, depthWrite: false, side });
  } else if (kind === 'flat') {
    m = new THREE.MeshBasicMaterial({ vertexColors: true, side });
  } else {
    const toon = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softRamp, side });
    toon.onBeforeCompile = rigShader;
    toon.customProgramCacheKey = () => 'rp-rig';
    m = toon;
  }
  shared.set(key, m);
  return m;
}

const hullMaterial = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });

export interface Rig {
  root: THREE.Group;
  joints: Record<string, THREE.Object3D>;
  rest: Map<THREE.Object3D, THREE.Quaternion>;
  hulls: THREE.Mesh[];
  geometries: THREE.BufferGeometry[];
  eyes: THREE.Object3D[];
  mouth?: THREE.Object3D;
  brows: THREE.Object3D[];
  glow?: THREE.Object3D;
  jaw?: THREE.Object3D;
  jawOpen: number;
}

export class RigBuilder {
  root = new THREE.Group();
  joints: Record<string, THREE.Object3D> = { root: this.root };
  hulls: THREE.Mesh[] = [];
  geometries: THREE.BufferGeometry[] = [];
  eyes: THREE.Object3D[] = [];
  brows: THREE.Object3D[] = [];
  mouth?: THREE.Object3D;
  glow?: THREE.Object3D;
  jaw?: THREE.Object3D;
  jawOpen = 0.5;

  joint(name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    this.joints[name] = g;
    return g;
  }

  part(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    parent: THREE.Object3D,
    pos: [number, number, number] = [0, 0, 0],
    opts: { rot?: [number, number, number]; scale?: [number, number, number]; shadow?: boolean; outline?: number } = {},
  ) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    if (opts.rot) mesh.rotation.set(...opts.rot);
    if (opts.scale) mesh.scale.set(...opts.scale);
    mesh.userData.shadow = opts.shadow ?? !(mat as THREE.MeshBasicMaterial).transparent;
    parent.add(mesh);
    return mesh;
  }

  private merge() {
    const groups = new Map<string, { parent: THREE.Object3D; mat: THREE.Material; shadow: boolean; meshes: THREE.Mesh[] }>();
    this.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const desc = m.material as THREE.Material;
      const kind = desc.userData.kind as MatKind;
      const key = `${m.parent!.uuid}:${kind}:${desc.side}:${m.userData.shadow}`;
      const g = groups.get(key) ?? { parent: m.parent!, mat: sharedMaterial(kind, desc.side), shadow: m.userData.shadow, meshes: [] as THREE.Mesh[] };
      g.meshes.push(m);
      groups.set(key, g);
    });
    for (const { parent, mat, shadow, meshes } of groups.values()) {
      const parts = meshes.map((m) => {
        m.updateMatrix();
        const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix);
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        const c = (m.material as THREE.Material).userData.color as THREE.Color;
        const n = g.attributes.position.count;
        const colors = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) colors.set([c.r, c.g, c.b], i * 3);
        g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        return g;
      });
      const merged = mergeVertices(mergeGeometries(parts)!);
      parts.forEach((g) => g.dispose());
      meshes.forEach((m) => {
        m.geometry.dispose();
        parent.remove(m);
      });
      const mesh = new THREE.Mesh(merged, mat);
      const opaque = !mat.transparent;
      mesh.castShadow = shadow && opaque;
      mesh.receiveShadow = opaque;
      parent.add(mesh);
      this.geometries.push(merged);
      if (opaque && !(mat instanceof THREE.MeshBasicMaterial)) {
        const hullGeo = merged.clone();
        const p = hullGeo.attributes.position;
        const n = hullGeo.attributes.normal;
        for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.03, p.getY(i) + n.getY(i) * 0.03, p.getZ(i) + n.getZ(i) * 0.03);
        const hull = new THREE.Mesh(hullGeo, hullMaterial);
        hull.visible = false;
        parent.add(hull);
        this.hulls.push(hull);
        this.geometries.push(hullGeo);
      }
    }
  }

  finish(): Rig {
    this.merge();
    const rest = new Map<THREE.Object3D, THREE.Quaternion>();
    for (const j of Object.values(this.joints)) rest.set(j, j.quaternion.clone());
    return { root: this.root, joints: this.joints, rest, hulls: this.hulls, geometries: this.geometries, eyes: this.eyes, mouth: this.mouth, brows: this.brows, glow: this.glow, jaw: this.jaw, jawOpen: this.jawOpen };
  }
}

export const geo = {
  ball: (r: number, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h),
  cap: (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 1, 8),
  cyl: (r0: number, r1: number, h: number, s = 14, open = false) => new THREE.CylinderGeometry(r0, r1, h, s, 1, open),
  cone: (r: number, h: number, s = 10) => new THREE.ConeGeometry(r, h, s),
  torus: (r: number, t: number, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, 4, 18, arc),
  lathe: (pts: [number, number][], s = 18) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s),
  dome: (r: number, theta: number, w = 18, h = 8) => new THREE.SphereGeometry(r, w, h, 0, Math.PI * 2, 0, theta),
  box: (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
};
