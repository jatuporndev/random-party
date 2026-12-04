import * as THREE from 'three';
import { RigBuilder, geo, rigMaterial, type Rig } from './build';
import type { ClipDef, ClipName, Pose, Vec3 } from './types';

export type QuadKind = 'wolf' | 'bear';

export function buildQuad(kind: QuadKind, body: string, accent: string): Rig {
  const b = new RigBuilder();
  const bear = kind === 'bear';
  const fur = rigMaterial(body);
  const light = rigMaterial(new THREE.Color(body).lerp(new THREE.Color('#ffffff'), 0.45).getStyle());
  const dark = rigMaterial(new THREE.Color(body).multiplyScalar(0.6).getStyle());
  const acc = rigMaterial(accent);
  const ink = rigMaterial('#24152f', 'flat');
  const legLen = bear ? 0.2 : 0.24;
  const hipY = bear ? 0.46 : 0.5;

  const bodyJ = b.joint('body', b.root);
  const torso = b.joint('torso', bodyJ, 0, hipY, 0);
  b.part(geo.ball(0.32, 14, 10), fur, torso, [0, 0.06, 0], { scale: bear ? [1.25, 1.2, 1.45] : [0.85, 0.85, 1.55] });
  b.part(geo.ball(0.26, 12, 8), light, torso, [0, -0.04, 0.05], { scale: bear ? [1.2, 1, 1.4] : [0.8, 0.8, 1.45], outline: 0 });
  if (bear) {
    for (const [x, y, z] of [
      [0.22, 0.38, 0.1],
      [-0.18, 0.4, -0.12],
      [0.05, 0.44, -0.3],
    ]) {
      b.part(geo.ball(0.07, 7, 5), acc, torso, [x, y, z]);
      b.part(geo.torus(0.12, 0.02, Math.PI), rigMaterial('#3e6b2a'), torso, [x - 0.05, y - 0.03, z], { rot: [0.4, 0.3, 0], outline: 0 });
    }
  } else {
    for (let i = 0; i < 4; i++) b.part(geo.cone(0.07, 0.16, 5), acc, torso, [0, 0.33 - i * 0.015, 0.25 - i * 0.18], { rot: [-0.5, 0, 0] });
  }

  const neck = b.joint('neck', torso, 0, 0.12, bear ? 0.42 : 0.44);
  b.part(geo.ball(0.2, 10, 8), fur, neck, [0, 0.02, 0], { scale: bear ? [1.2, 1.1, 1] : [0.9, 1.1, 1] });
  const head = b.joint('head', neck, 0, 0.17, 0.14);
  b.part(geo.ball(bear ? 0.27 : 0.23, 14, 10), fur, head, [0, 0, 0], { scale: bear ? [1.1, 0.95, 1] : [0.95, 0.9, 1.05] });
  const snoutLen = bear ? 0.18 : 0.3;
  b.part(geo.cap(bear ? 0.12 : 0.09, snoutLen), light, head, [0, -0.04, 0.2 + snoutLen * 0.4], { rot: [Math.PI / 2, 0, 0], scale: [1.1, 0.85, 1] });
  b.part(geo.ball(0.055, 8, 6), rigMaterial('#2a1b2a'), head, [0, 0.0, 0.26 + snoutLen * 0.95], { scale: [1.2, 0.85, 0.9] });
  for (const s of [1, -1]) {
    if (bear) {
      b.part(geo.ball(0.09, 8, 6), fur, head, [0.2 * s, 0.22, -0.02], { scale: [1, 1, 0.6] });
      b.part(geo.ball(0.05, 6, 4), light, head, [0.2 * s, 0.22, 0.02], { scale: [1, 1, 0.4], outline: 0 });
    } else {
      b.part(geo.cone(0.09, 0.26, 4), fur, head, [0.12 * s, 0.26, -0.04], { rot: [-0.2, 0, -0.3 * s] });
      b.part(geo.cone(0.05, 0.16, 4), acc, head, [0.12 * s, 0.24, -0.01], { rot: [-0.2, 0, -0.3 * s], outline: 0 });
    }
    const eye = new THREE.Group();
    eye.position.set(0.12 * s, 0.07, bear ? 0.22 : 0.18);
    eye.rotation.y = 0.45 * s;
    head.add(eye);
    b.part(geo.ball(0.05, 8, 6), ink, eye, [0, 0, 0], { scale: [0.8, 1.1, 0.4] });
    b.part(geo.ball(0.016, 5, 4), rigMaterial('#ffffff', 'flat'), eye, [0.012 * s, 0.022, 0.02]);
    b.eyes.push(eye);
    const brow = new THREE.Group();
    brow.position.set(0.11 * s, 0.15, bear ? 0.22 : 0.17);
    brow.rotation.y = 0.45 * s;
    head.add(brow);
    b.part(geo.cap(0.014, 0.05), ink, brow, [0, 0, 0], { rot: [0, 0, Math.PI / 2] });
    b.brows.push(brow);
  }
  const jaw = b.joint('jaw', head, 0, -0.1, 0.12);
  b.part(geo.cap(bear ? 0.1 : 0.07, snoutLen * 0.8), light, jaw, [0, -0.02, 0.06 + snoutLen * 0.35], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.55, 1] });
  b.part(geo.ball(0.06, 8, 6), rigMaterial('#7a2638', 'flat'), jaw, [0, 0.03, 0.06 + snoutLen * 0.3], { scale: [1, 0.3, 1.8], shadow: false });
  for (const s of [1, -1]) b.part(geo.cone(0.022, 0.07, 4), rigMaterial('#fffaf0', 'flat'), head, [0.05 * s, -0.12, 0.2 + snoutLen * 0.75], { rot: [0, 0, Math.PI] });
  b.jaw = jaw;
  b.jawOpen = 0.6;

  const tail = b.joint('tail', torso, 0, bear ? 0.12 : 0.16, bear ? -0.44 : -0.46);
  if (bear) b.part(geo.ball(0.1, 8, 6), fur, tail, [0, 0, -0.04]);
  else {
    b.part(geo.cap(0.09, 0.32), fur, tail, [0, 0.1, -0.18], { rot: [-1.0, 0, 0] });
    b.part(geo.ball(0.08, 8, 6), light, tail, [0, 0.22, -0.34], { scale: [1, 1, 1.3] });
  }

  for (const [n, x, z] of [
    ['FL', 0.17, 0.3],
    ['FR', -0.17, 0.3],
    ['BL', 0.18, -0.3],
    ['BR', -0.18, -0.3],
  ] as const) {
    const w = bear ? 1.45 : 1;
    const leg = b.joint('leg' + n, torso, x * (bear ? 1.25 : 1), -0.02, z * (bear ? 1.2 : 1));
    b.part(geo.cap(0.085 * w, legLen * 0.8), fur, leg, [0, -legLen * 0.5, 0]);
    const knee = b.joint('knee' + n, leg, 0, -legLen, 0);
    b.part(geo.cap(0.07 * w, legLen * 0.7), n[0] === 'F' ? fur : dark, knee, [0, -legLen * 0.5, 0]);
    b.part(geo.ball(0.085 * w, 8, 6), dark, knee, [0, -hipY + legLen + 0.03, 0.04], { scale: [1, 0.6, 1.3] });
  }

  const glow = new THREE.Group();
  glow.position.set(0, -0.02, 0.5 + snoutLen);
  b.part(geo.ball(0.14, 12, 8), rigMaterial(accent, 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.07, 8, 6), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  head.add(glow);
  b.glow = glow;
  b.root.scale.setScalar(0.72);
  return b.finish();
}

const legs = (fl: number, fr: number, bl: number, br: number, k: [number, number, number, number] = [0, 0, 0, 0]): Record<string, Vec3> => ({
  legFL: [fl, 0, 0],
  legFR: [fr, 0, 0],
  legBL: [bl, 0, 0],
  legBR: [br, 0, 0],
  kneeFL: [k[0], 0, 0],
  kneeFR: [k[1], 0, 0],
  kneeBL: [-k[2], 0, 0],
  kneeBR: [-k[3], 0, 0],
});

export const QUAD_REST: Pose = {
  x: 0,
  y: 0,
  z: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  sq: 1,
  eyes: 1,
  mouth: 0,
  brow: 0,
  glow: 0,
  j: { ...legs(0, 0, 0, 0), neck: [0, 0, 0], head: [0, 0, 0], tail: [0, 0, 0], torso: [0, 0, 0] },
};
const R = QUAD_REST;

export const QUAD_CLIPS: Partial<Record<ClipName, ClipDef>> = {
  idle: {
    dur: 2.2,
    loop: true,
    keys: [
      { t: 0, p: R },
      { t: 0.55, p: { sq: 0.97, mouth: 0.25, j: { head: [0.06, 0.15, 0], tail: [0, 0.35, 0] } } },
      { t: 1.1, p: { sq: 1.0, mouth: 0, j: { head: [0, 0, 0], tail: [0, 0, 0] } } },
      { t: 1.65, p: { sq: 0.97, j: { head: [-0.05, -0.15, 0.05], tail: [0, -0.35, 0] } } },
    ],
  },
  walk: {
    dur: 0.5,
    loop: true,
    keys: [
      { t: 0, p: { y: 0, j: { ...legs(-0.55, 0.45, 0.45, -0.55, [0, 0.6, 0.5, 0]), head: [0.05, 0, 0] } } },
      { t: 0.125, e: 'out', p: { y: 0.06, j: { ...legs(0, 0, 0, 0, [0.4, 0.4, 0.4, 0.4]), head: [-0.04, 0, 0] } } },
      { t: 0.25, e: 'in', p: { y: 0, j: { ...legs(0.45, -0.55, -0.55, 0.45, [0.6, 0, 0, 0.5]), head: [0.05, 0, 0] } } },
      { t: 0.375, e: 'out', p: { y: 0.06, j: { ...legs(0, 0, 0, 0, [0.4, 0.4, 0.4, 0.4]), head: [-0.04, 0, 0] } } },
    ],
    events: [
      { t: 0, name: 'step' },
      { t: 0.25, name: 'step' },
    ],
  },
  attack: {
    dur: 1.0,
    keys: [
      { t: 0, p: R },
      { t: 0.24, e: 'out3', p: { z: -0.2, y: -0.08, rx: 0.15, sq: 0.85, brow: 1, mouth: 0.3, j: { ...legs(-0.5, -0.5, 0.6, 0.6, [0.9, 0.9, 1, 1]), head: [0.2, 0, 0], tail: [0.4, 0, 0] } } },
      { t: 0.3, e: 'linear', p: { y: -0.1 } },
      { t: 0.42, e: 'in3', p: { z: 1.5, y: 0.3, rx: -0.25, sq: 1.1, mouth: 1, j: { ...legs(-1.1, -1.0, 0.9, 0.9, [0, 0, 0.2, 0.2]), head: [-0.15, 0, 0], tail: [-0.3, 0, 0] } } },
      { t: 0.58, e: 'out3', p: { z: 1.35, y: 0, rx: 0.15, sq: 0.9, mouth: 0.6, j: { ...legs(-0.2, -0.2, 0.3, 0.3, [0.6, 0.6, 0.6, 0.6]), head: [0.15, 0, 0] } } },
      { t: 0.8, e: 'inOut', p: { z: 0.5, y: 0.08, rx: 0, sq: 1, mouth: 0.1, j: legs(0.3, -0.3, -0.3, 0.3, [0.3, 0.3, 0.3, 0.3]) } },
      { t: 1.0, e: 'inOut', p: R },
    ],
    events: [{ t: 0.42, name: 'impact' }],
  },
  strike: {
    dur: 1.3,
    keys: [
      { t: 0, p: R },
      { t: 0.32, e: 'out3', p: { rx: -0.75, y: 0.18, z: -0.1, brow: 1, mouth: 0.9, j: { ...legs(-0.6, -0.2, 0.75, 0.75, [1.2, 0.6, 0, 0]), head: [0.4, 0, 0], tail: [0.6, 0, 0] } } },
      { t: 0.4, e: 'linear', p: { rx: -0.8 } },
      { t: 0.56, e: 'out', p: { z: 1.0, y: 0.45, rx: -0.5, j: legs(-1.2, -1.2, 0.6, 0.6, [0.2, 0.2, 0, 0]) } },
      { t: 0.66, e: 'in3', p: { z: 1.6, y: -0.05, rx: 0.35, sq: 0.8, mouth: 1, j: { ...legs(-0.7, -0.7, 0.2, 0.2, [0.3, 0.3, 0.6, 0.6]), head: [0.2, 0, 0] } } },
      { t: 0.88, e: 'outBack', p: { rx: 0.1, sq: 1.05, mouth: 0.3 } },
      { t: 1.05, e: 'inOut', p: { z: 0.6, y: 0.05, rx: 0, j: legs(0.3, -0.3, -0.3, 0.3) } },
      { t: 1.3, e: 'inOut', p: R },
    ],
    events: [{ t: 0.66, name: 'impact' }],
  },
  magic: {
    dur: 1.3,
    keys: [
      { t: 0, p: R },
      { t: 0.45, e: 'out3', p: { rx: -0.3, y: 0.05, eyes: 0.2, glow: 0.6, mouth: 0.8, j: { ...legs(-0.2, -0.2, 0.25, 0.25, [0.3, 0.3, 0.4, 0.4]), neck: [-0.4, 0, 0], head: [-0.6, 0, 0], tail: [-0.3, 0, 0] } } },
      { t: 0.62, e: 'in3', p: { rx: 0.1, eyes: 1, glow: 1.3, mouth: 1, z: 0.2, j: { neck: [0.1, 0, 0], head: [0.15, 0, 0] } } },
      { t: 0.9, e: 'out', p: { glow: 0, mouth: 0.3 } },
      { t: 1.3, e: 'inOut', p: R },
    ],
    events: [{ t: 0.62, name: 'release' }],
  },
  defend: {
    dur: 0.5,
    keys: [
      { t: 0, p: R },
      { t: 0.2, e: 'outBack', p: { y: -0.12, rx: 0.12, z: -0.1, sq: 0.9, brow: 1, mouth: 0.4, j: { ...legs(-0.4, -0.4, 0.5, 0.5, [0.9, 0.9, 1.1, 1.1]), head: [0.35, 0, 0], tail: [0.6, 0, 0] } } },
      { t: 0.5, p: { y: -0.13 } },
    ],
  },
  counter: {
    dur: 1.1,
    keys: [
      { t: 0, p: R },
      { t: 0.25, e: 'out3', p: { y: -0.1, z: -0.1, brow: 1, mouth: 0.3, j: { ...legs(-0.4, -0.4, 0.5, 0.5, [0.8, 0.8, 1, 1]), head: [0.3, 0, 0] } } },
      { t: 0.45, e: 'linear', p: { y: -0.12 } },
      { t: 0.55, e: 'in3', p: { z: 0.7, y: 0.15, rx: -0.15, mouth: 1, j: { ...legs(-0.9, -0.9, 0.7, 0.7), head: [-0.2, 0, 0] } } },
      { t: 0.8, e: 'out', p: { z: 0.5, y: 0, rx: 0, mouth: 0.3 } },
      { t: 1.1, e: 'inOut', p: R },
    ],
    events: [{ t: 0.55, name: 'impact' }],
  },
  dodge: {
    dur: 0.8,
    keys: [
      { t: 0, p: R },
      { t: 0.14, e: 'out3', p: { x: 0.6, y: 0.25, rz: -0.35, eyes: 0.6, j: legs(-0.5, -0.5, 0.5, 0.5, [0.6, 0.6, 0.6, 0.6]) } },
      { t: 0.34, e: 'in', p: { y: 0, rz: -0.1 } },
      { t: 0.8, e: 'inOut', p: R },
    ],
  },
  hit: {
    dur: 0.7,
    keys: [
      { t: 0, p: R },
      { t: 0.06, e: 'out3', p: { z: -0.35, rx: -0.25, sq: 0.85, eyes: 0, brow: -1, mouth: 0.8, j: { ...legs(0.3, 0.3, -0.2, -0.2, [0.3, 0.3, 0.3, 0.3]), head: [-0.4, 0.2, 0], tail: [0.5, 0, 0] } } },
      { t: 0.28, e: 'out', p: { rx: 0, sq: 1, eyes: 0.4 } },
      { t: 0.7, e: 'inOut', p: R },
    ],
  },
  hitHeavy: {
    dur: 1.05,
    keys: [
      { t: 0, p: R },
      { t: 0.06, e: 'out3', p: { z: -0.9, y: 0.25, rx: -0.5, rz: 0.3, sq: 0.8, eyes: 0, brow: -1, mouth: 1, j: { ...legs(0.6, 0.6, -0.6, -0.6), head: [-0.5, 0.3, 0] } } },
      { t: 0.3, e: 'in', p: { z: -1.1, y: 0, rx: 0, rz: 0.1, sq: 0.9 } },
      { t: 0.55, e: 'out', p: { eyes: 0.4, rz: 0 } },
      { t: 1.05, e: 'inOut', p: R },
    ],
  },
  victory: {
    dur: 1.0,
    loop: true,
    keys: [
      { t: 0, p: { rx: -0.35, y: 0.05, mouth: 1, eyes: 0.2, j: { ...legs(-0.2, -0.2, 0.3, 0.3), neck: [-0.4, 0, 0], head: [-0.6, 0, 0], tail: [0, 0.5, 0] } } },
      { t: 0.5, e: 'inOut', p: { rx: -0.3, y: 0.08, mouth: 0.8, j: { head: [-0.65, 0.1, 0], tail: [0, -0.5, 0] } } },
    ],
  },
  ko: {
    dur: 1.2,
    keys: [
      { t: 0, p: R },
      { t: 0.12, e: 'out', p: { z: -0.2, rx: -0.3, eyes: 0, mouth: 0.8, brow: -1, j: { head: [-0.3, 0, 0] } } },
      { t: 0.55, e: 'in', p: { rz: 1.45, y: 0.12, x: 0.2, j: { ...legs(-0.3, 0.3, 0.3, -0.3), head: [0.2, 0, 0.3], tail: [0.4, 0, 0] } } },
      { t: 0.75, e: 'out3', p: { rz: 1.35, y: 0.08 } },
      { t: 1.2, e: 'inOut', p: { rz: 1.42, y: 0.1, mouth: 0.5 } },
    ],
  },
};
