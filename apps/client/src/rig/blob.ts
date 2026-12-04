import * as THREE from 'three';
import { RigBuilder, geo, rigMaterial, type Rig } from './build';
import type { ClipDef, ClipName, Pose } from './types';

export type BlobKind = 'slime' | 'wisp' | 'chest';

function addEyes(b: RigBuilder, parent: THREE.Object3D, y: number, z: number, spread: number, size: number, tilt = -0.25) {
  const ink = rigMaterial('#24152f', 'flat');
  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(spread * s, y, z);
    eye.rotation.set(tilt, 0.32 * s, 0);
    parent.add(eye);
    b.part(geo.ball(size, 12, 10), ink, eye, [0, 0, 0], { scale: [0.75, 1.15, 0.45] });
    b.part(geo.ball(size * 0.3, 8, 6), rigMaterial('#ffffff', 'flat'), eye, [0.02 * s, size * 0.47, size * 0.4]);
    b.eyes.push(eye);
  }
}

function addGlow(b: RigBuilder, parent: THREE.Object3D, accent: string, pos: [number, number, number]) {
  const glow = new THREE.Group();
  glow.position.set(...pos);
  b.part(geo.ball(0.16, 16, 12), rigMaterial(accent, 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.08, 12, 8), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  parent.add(glow);
  b.glow = glow;
}

export function buildBlob(body: string, accent: string, kind: BlobKind = 'slime'): Rig {
  if (kind === 'wisp') return buildWisp(body, accent);
  if (kind === 'chest') return buildChest(body, accent);
  return buildSlime(body, accent);
}

function buildWisp(body: string, accent: string): Rig {
  const b = new RigBuilder();
  const flame = rigMaterial(body);
  const bodyJ = b.joint('body', b.root);
  const lift = 0.3;
  b.part(
    geo.lathe(
      [
        [0.001, lift],
        [0.26, lift + 0.05],
        [0.4, lift + 0.2],
        [0.42, lift + 0.38],
        [0.34, lift + 0.56],
        [0.18, lift + 0.72],
        [0.001, lift + 0.82],
      ],
      18,
    ),
    flame,
    bodyJ,
  );
  b.part(geo.ball(0.24, 12, 8), rigMaterial(accent, 'glow'), bodyJ, [0, lift + 0.2, 0], { scale: [1, 0.8, 0.6], shadow: false });
  const tip = b.joint('tip', bodyJ, 0, lift + 0.72, -0.02);
  b.part(geo.cone(0.2, 0.5, 10), flame, tip, [0, 0.2, 0], { rot: [0, 0, 0.2] });
  b.part(geo.cone(0.09, 0.3, 8), rigMaterial(accent), tip, [0.12, 0.05, 0.05], { rot: [0, 0, -0.6] });
  b.part(geo.cone(0.09, 0.28, 8), rigMaterial(accent), tip, [-0.14, 0.0, 0.02], { rot: [0, 0, 0.7] });
  for (const s of [1, -1]) b.part(geo.cone(0.08, 0.26, 8), flame, bodyJ, [0.42 * s, lift + 0.3, 0], { rot: [0, 0, -1.2 * s] });
  const face = b.joint('face', bodyJ, 0, lift + 0.36, 0);
  addEyes(b, face, 0.08, 0.4, 0.14, 0.08, -0.1);
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.09, 0.42);
  face.add(mouth);
  b.part(geo.ball(0.07, 12, 8), rigMaterial('#5a1a10', 'flat'), mouth, [0, 0, 0], { scale: [1, 0.5, 0.3] });
  b.mouth = mouth;
  for (const s of [1, -1]) b.part(geo.ball(0.045, 8, 6), rigMaterial('#ffd1a8', 'glow'), face, [0.27 * s, -0.03, 0.34], { scale: [1, 0.55, 0.4], shadow: false });
  addGlow(b, bodyJ, accent, [0, lift + 1.0, 0.15]);
  return b.finish();
}

function buildChest(body: string, accent: string): Rig {
  const b = new RigBuilder();
  const wood = rigMaterial(body);
  const band = rigMaterial(accent, 'metal');
  const bodyJ = b.joint('body', b.root);
  b.part(geo.box(0.86, 0.46, 0.62), wood, bodyJ, [0, 0.25, 0]);
  for (const x of [-0.3, 0.3]) b.part(geo.box(0.08, 0.48, 0.64), band, bodyJ, [x, 0.25, 0], { outline: 0 });
  b.part(geo.box(0.88, 0.06, 0.64), band, bodyJ, [0, 0.47, 0], { outline: 0 });
  for (const x of [-0.25, -0.12, 0, 0.12, 0.25]) b.part(geo.cone(0.04, 0.09, 4), rigMaterial('#fffaf0'), bodyJ, [x, 0.53, 0.27], { outline: 0 });
  b.part(geo.box(0.76, 0.04, 0.5), rigMaterial('#3a1020', 'flat'), bodyJ, [0, 0.49, 0], { shadow: false });
  const tip = b.joint('tip', bodyJ, 0, 0.5, 0.1);
  b.part(geo.cap(0.08, 0.4), rigMaterial('#ff6f91'), tip, [0, 0.05, 0.28], { rot: [Math.PI / 2 - 0.3, 0, 0], scale: [1.3, 1, 0.5] });
  const lid = b.joint('lid', bodyJ, 0, 0.5, -0.31);
  b.part(new THREE.CylinderGeometry(0.31, 0.31, 0.86, 14, 1, false, 0, Math.PI), wood, lid, [0, 0, 0.31], { rot: [0, 0, Math.PI / 2] });
  b.part(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 14, 1, false, 0, Math.PI), band, lid, [0.3, 0, 0.31], { rot: [0, 0, Math.PI / 2], outline: 0 });
  b.part(new THREE.CylinderGeometry(0.33, 0.33, 0.08, 14, 1, false, 0, Math.PI), band, lid, [-0.3, 0, 0.31], { rot: [0, 0, Math.PI / 2], outline: 0 });
  for (const x of [-0.25, -0.12, 0, 0.12, 0.25]) b.part(geo.cone(0.04, 0.09, 4), rigMaterial('#fffaf0'), lid, [x, -0.03, 0.58], { rot: [Math.PI, 0, 0], outline: 0 });
  b.part(geo.box(0.12, 0.14, 0.05), band, lid, [0, 0.04, 0.63]);
  const face = b.joint('face', lid, 0, 0.18, 0.5);
  addEyes(b, face, 0, 0.06, 0.18, 0.08, -0.5);
  b.jaw = lid;
  b.jawOpen = -0.9;
  addGlow(b, bodyJ, accent, [0, 1.0, 0.1]);
  return b.finish();
}

function buildSlime(body: string, accent: string): Rig {
  const b = new RigBuilder();
  const skin = rigMaterial(body);
  const dark = new THREE.Color(body).multiplyScalar(0.55).getStyle();
  const ink = rigMaterial('#24152f', 'flat');
  const bodyJ = b.joint('body', b.root);
  b.part(
    geo.lathe(
      [
        [0.001, 0],
        [0.36, 0.0],
        [0.47, 0.06],
        [0.53, 0.2],
        [0.52, 0.36],
        [0.44, 0.54],
        [0.3, 0.68],
        [0.14, 0.77],
        [0.001, 0.8],
      ],
      24,
    ),
    skin,
    bodyJ,
  );
  b.part(geo.ball(0.3, 20, 12), rigMaterial(dark), bodyJ, [0, 0.22, -0.05], { scale: [1.1, 0.7, 1], outline: 0, shadow: false });
  const tip = b.joint('tip', bodyJ, 0, 0.76, -0.02);
  b.part(geo.cone(0.11, 0.28, 16), skin, tip, [0, 0.1, 0], { rot: [0, 0, 0.35] });
  b.part(geo.ball(0.065, 12, 8), rigMaterial('#ffffff', 'glow'), bodyJ, [-0.22, 0.56, 0.32], { scale: [1, 0.7, 0.5], shadow: false });
  b.part(geo.ball(0.035, 8, 6), rigMaterial('#ffffff', 'glow'), bodyJ, [-0.12, 0.63, 0.33], { shadow: false });

  const face = b.joint('face', bodyJ, 0, 0.38, 0);
  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(0.15 * s, 0.08, 0.445);
    eye.rotation.set(-0.25, 0.32 * s, 0);
    face.add(eye);
    b.part(geo.ball(0.085, 14, 12), ink, eye, [0, 0, 0], { scale: [0.75, 1.15, 0.45] });
    b.part(geo.ball(0.026, 8, 6), rigMaterial('#ffffff', 'flat'), eye, [0.02 * s, 0.04, 0.035]);
    b.eyes.push(eye);
    b.part(geo.ball(0.055, 10, 8), rigMaterial('#ff8fa3', 'glow'), face, [0.29 * s, -0.04, 0.43], { scale: [1, 0.55, 0.4], shadow: false });
  }
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.08, 0.515);
  mouth.rotation.x = -0.1;
  face.add(mouth);
  b.part(geo.ball(0.12, 16, 10), rigMaterial('#4a1530', 'flat'), mouth, [0, 0, 0], { scale: [1, 0.5, 0.3] });
  for (const x of [-0.06, 0, 0.06]) b.part(geo.cone(0.022, 0.045, 4), rigMaterial('#ffffff', 'flat'), mouth, [x, 0.035, 0.02], { rot: [0, 0, Math.PI] });
  b.part(geo.torus(0.12, 0.014, Math.PI), rigMaterial(accent, 'flat'), mouth, [0, 0.01, 0.01], { rot: [0, 0, Math.PI] });
  b.mouth = mouth;

  const glow = new THREE.Group();
  glow.position.set(0, 0.95, 0.1);
  b.part(geo.ball(0.16, 16, 12), rigMaterial(accent, 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.08, 12, 8), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  bodyJ.add(glow);
  b.glow = glow;
  return b.finish();
}

export const BLOB_REST: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, sq: 1, eyes: 1, mouth: 0.3, brow: 0, glow: 0, j: { tip: [0, 0, 0], face: [0, 0, 0] } };
const R = BLOB_REST;

export const BLOB_CLIPS: Partial<Record<ClipName, ClipDef>> = {
  idle: {
    dur: 1.6,
    loop: true,
    keys: [
      { t: 0, p: R },
      { t: 0.8, p: { sq: 0.92, rz: 0.03, j: { tip: [0.15, 0, -0.25], face: [0.04, 0, 0] } } },
    ],
  },
  walk: {
    dur: 0.62,
    loop: true,
    keys: [
      { t: 0, p: { y: 0, sq: 0.78, rx: 0, j: { tip: [-0.3, 0, 0] } } },
      { t: 0.12, e: 'out', p: { y: 0.05, sq: 1.22, rx: -0.1, j: { tip: [0.3, 0, 0] } } },
      { t: 0.3, e: 'out', p: { y: 0.32, sq: 1.05 } },
      { t: 0.5, e: 'in', p: { y: 0.02, sq: 1.12, rx: 0.08, j: { tip: [-0.4, 0, 0] } } },
    ],
    events: [{ t: 0, name: 'step' }],
  },
  attack: {
    dur: 1.0,
    keys: [
      { t: 0, p: R },
      { t: 0.24, e: 'out3', p: { z: -0.25, sq: 0.7, rx: -0.25, mouth: 0.1, j: { tip: [-0.5, 0, 0] } } },
      { t: 0.28, e: 'linear', p: { sq: 0.68 } },
      { t: 0.4, e: 'in3', p: { z: 1.5, y: 0.15, sq: 1.35, rx: 0.5, mouth: 1, j: { tip: [0.7, 0, 0] } } },
      { t: 0.56, e: 'out3', p: { z: 1.3, y: 0, sq: 0.75, rx: 0.2 } },
      { t: 0.75, e: 'out', p: { z: 0.4, y: 0.2, sq: 1.1, rx: -0.1, mouth: 0.4 } },
      { t: 1.0, e: 'in', p: { ...R, sq: 0.9 } },
    ],
    events: [{ t: 0.4, name: 'impact' }],
  },
  strike: {
    dur: 1.25,
    keys: [
      { t: 0, p: R },
      { t: 0.32, e: 'out3', p: { sq: 0.6, mouth: 0.1, j: { tip: [-0.3, 0, 0.4] } } },
      { t: 0.38, e: 'linear', p: { sq: 0.58 } },
      { t: 0.58, e: 'out', p: { z: 0.9, y: 0.9, sq: 1.3, rx: -0.3, mouth: 1, j: { tip: [0.4, 0, 0] } } },
      { t: 0.68, e: 'in3', p: { z: 1.5, y: 0, sq: 0.55, rx: 0.3 } },
      { t: 0.9, e: 'outBack', p: { z: 1.3, sq: 1.05, rx: 0 } },
      { t: 1.25, e: 'inOut', p: R },
    ],
    events: [{ t: 0.68, name: 'impact' }],
  },
  magic: {
    dur: 1.2,
    keys: [
      { t: 0, p: R },
      { t: 0.45, e: 'out3', p: { sq: 1.25, glow: 0.9, eyes: 0.4, mouth: 0.1, j: { tip: [0, 0, 0.6] } } },
      { t: 0.6, e: 'in3', p: { sq: 0.8, glow: 1.4, eyes: 1, mouth: 1, z: 0.15 } },
      { t: 0.85, e: 'out', p: { glow: 0, sq: 1.05 } },
      { t: 1.2, e: 'inOut', p: R },
    ],
    events: [{ t: 0.6, name: 'release' }],
  },
  defend: {
    dur: 0.5,
    keys: [
      { t: 0, p: R },
      { t: 0.2, e: 'outBack', p: { sq: 0.72, eyes: 0.3, mouth: 0, z: -0.1 } },
      { t: 0.5, p: { sq: 0.74 } },
    ],
  },
  dodge: {
    dur: 0.8,
    keys: [
      { t: 0, p: R },
      { t: 0.14, e: 'out3', p: { x: 0.6, y: 0.25, sq: 1.2, rz: -0.4, eyes: 0.6 } },
      { t: 0.34, e: 'in', p: { y: 0, sq: 0.8, rz: -0.1 } },
      { t: 0.8, e: 'inOut', p: R },
    ],
  },
  hit: {
    dur: 0.7,
    keys: [
      { t: 0, p: R },
      { t: 0.05, e: 'out3', p: { z: -0.4, sq: 0.6, rx: -0.3, eyes: 0, mouth: 0.9, j: { tip: [-0.7, 0, 0.3] } } },
      { t: 0.22, e: 'out', p: { sq: 1.25, rx: 0.1 } },
      { t: 0.4, e: 'inOut', p: { sq: 0.9, rx: 0 } },
      { t: 0.7, e: 'inOut', p: R },
    ],
  },
  hitHeavy: {
    dur: 1.0,
    keys: [
      { t: 0, p: R },
      { t: 0.05, e: 'out3', p: { z: -0.9, y: 0.3, sq: 0.5, rx: -0.6, eyes: 0, mouth: 1, j: { tip: [-0.9, 0, 0.4] } } },
      { t: 0.3, e: 'in', p: { z: -1.1, y: 0, sq: 1.3, rx: 0.2 } },
      { t: 0.5, e: 'out', p: { sq: 0.8, rx: 0, eyes: 0.3 } },
      { t: 1.0, e: 'inOut', p: R },
    ],
  },
  victory: {
    dur: 0.9,
    loop: true,
    keys: [
      { t: 0, p: { y: 0, sq: 0.75, mouth: 1, j: { tip: [0, 0, 0] } } },
      { t: 0.3, e: 'out', p: { y: 0.55, sq: 1.2, j: { tip: [0.3, 0, 0.3] } } },
      { t: 0.6, e: 'in', p: { y: 0, sq: 1.1, j: { tip: [-0.3, 0, -0.3] } } },
    ],
  },
  ko: {
    dur: 1.2,
    keys: [
      { t: 0, p: R },
      { t: 0.1, e: 'out3', p: { sq: 1.3, eyes: 0, mouth: 0.9 } },
      { t: 0.6, e: 'in', p: { sq: 0.22, rz: 0.1, mouth: 0.2, j: { tip: [1.2, 0, 0.6] } } },
      { t: 0.8, e: 'out', p: { sq: 0.3 } },
      { t: 1.2, e: 'inOut', p: { sq: 0.25 } },
    ],
  },
};
