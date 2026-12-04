import * as THREE from 'three';
import { RigBuilder, geo, rigMaterial, type Rig } from './build';
import type { ClipDef, ClipName, Pose, Vec3 } from './types';

export type FlyerKind = 'bat' | 'bird';

function wingShape(bird: boolean) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.08);
  if (bird) {
    s.lineTo(0.55, 0.12);
    s.lineTo(0.62, -0.02);
    s.lineTo(0.5, -0.1);
    s.lineTo(0.42, -0.04);
    s.lineTo(0.34, -0.16);
    s.lineTo(0.24, -0.08);
    s.lineTo(0.14, -0.2);
    s.lineTo(0, -0.1);
  } else {
    s.lineTo(0.58, 0.16);
    s.quadraticCurveTo(0.5, -0.02, 0.6, -0.16);
    s.quadraticCurveTo(0.42, -0.06, 0.36, -0.2);
    s.quadraticCurveTo(0.24, -0.08, 0.14, -0.2);
    s.quadraticCurveTo(0.06, -0.08, 0, -0.1);
  }
  s.lineTo(0, 0.08);
  return new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false, curveSegments: 3 });
}

export function buildFlyer(kind: FlyerKind, body: string, accent: string): Rig {
  const b = new RigBuilder();
  const bird = kind === 'bird';
  const skin = rigMaterial(body);
  const acc = rigMaterial(accent);
  const light = rigMaterial(new THREE.Color(body).lerp(new THREE.Color('#fff6e0'), 0.5).getStyle());
  const ink = rigMaterial('#24152f', 'flat');
  const wingBase = rigMaterial(bird ? accent : new THREE.Color(body).multiplyScalar(0.7).getStyle());
  const wingMat = wingBase.clone();
  wingMat.userData = { ...wingBase.userData };
  wingMat.side = THREE.DoubleSide;

  const bodyJ = b.joint('body', b.root);
  const torso = b.joint('torso', bodyJ, 0, 0.85, 0);
  b.part(geo.ball(0.32, 14, 10), skin, torso, [0, 0, 0], { scale: bird ? [0.85, 1.05, 1] : [1, 0.95, 0.95] });
  b.part(geo.ball(0.24, 12, 8), light, torso, [0, -0.06, 0.12], { scale: [0.85, 1, 0.6], outline: 0 });

  const head = b.joint('head', torso, 0, bird ? 0.42 : 0.12, bird ? 0.1 : 0.05);
  if (bird) {
    b.part(geo.ball(0.22, 12, 9), skin, head, [0, 0.02, 0]);
    const crest = b.joint('crest', head, 0, 0.2, -0.02);
    for (const [a, l] of [
      [-0.5, 0.26],
      [-0.1, 0.32],
      [0.3, 0.24],
    ]) b.part(geo.ball(0.05, 6, 4), acc, crest, [0, l * 0.5, -0.05 + a * 0.1], { rot: [a - 0.4, 0, 0], scale: [0.6, l * 6, 1] });
    b.part(geo.cone(0.075, 0.18, 8), rigMaterial('#ffcf3f'), head, [0, 0.0, 0.25], { rot: [Math.PI / 2 + 0.35, 0, 0] });
    const jaw = b.joint('jaw', head, 0, -0.05, 0.18);
    b.part(geo.cone(0.055, 0.1, 8), rigMaterial('#e0a92a'), jaw, [0, -0.02, 0.05], { rot: [Math.PI / 2 - 0.3, 0, 0] });
    b.jaw = jaw;
    b.jawOpen = 0.55;
  } else {
    for (const s of [1, -1]) {
      b.part(geo.cone(0.13, 0.32, 5), skin, head, [0.17 * s, 0.32, -0.04], { rot: [0, 0, -0.35 * s] });
      b.part(geo.cone(0.07, 0.2, 5), rigMaterial('#ff9fb0'), head, [0.165 * s, 0.3, 0.0], { rot: [0, 0, -0.35 * s], scale: [1, 1, 0.4], outline: 0 });
    }
  }
  const eyeZ = bird ? 0.17 : 0.27;
  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set((bird ? 0.12 : 0.13) * s, bird ? 0.06 : 0.04, eyeZ);
    eye.rotation.y = 0.4 * s;
    head.add(eye);
    b.part(geo.ball(bird ? 0.055 : 0.09, 8, 6), ink, eye, [0, 0, 0], { scale: [0.8, 1.1, 0.4] });
    b.part(geo.ball(bird ? 0.018 : 0.028, 5, 4), rigMaterial('#ffffff', 'flat'), eye, [0.015 * s, 0.03, 0.025]);
    if (!bird) b.part(geo.ball(0.1, 8, 4), skin, eye, [0, 0.07, 0.01], { scale: [0.95, 0.5, 0.5], outline: 0 });
    b.eyes.push(eye);
  }
  if (!bird) {
    const mouth = new THREE.Group();
    mouth.position.set(0, -0.1, 0.3);
    head.add(mouth);
    b.part(geo.ball(0.06, 8, 6), rigMaterial('#5a1f2b', 'flat'), mouth, [0, 0, 0], { scale: [1, 0.4, 0.4], shadow: false });
    for (const s of [1, -1]) b.part(geo.cone(0.018, 0.05, 4), rigMaterial('#fffaf0', 'flat'), mouth, [0.03 * s, -0.01, 0.02], { rot: [0, 0, Math.PI] });
    b.mouth = mouth;
  }

  const wing = wingShape(bird);
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const w = b.joint('wing' + n, torso, 0.22 * s, 0.08, -0.04);
    const tip = b.joint('wingTip' + n, w, 0.32 * s, 0, 0);
    const inner = wing.clone().scale(s * 0.55, 1, 1);
    const outer = wing.clone().scale(s * 0.6, 1, 1);
    b.part(inner, wingMat, w, [0, 0, -0.02], { rot: [0.35, 0, 0] });
    b.part(outer, wingMat, tip, [0, 0, -0.02], { rot: [0.35, 0, 0] });
    b.part(geo.cap(0.03, 0.3), skin, w, [0.16 * s, 0.0, 0.05], { rot: [0, 0, Math.PI / 2] });
  }
  wing.dispose();

  if (bird) {
    const tail = b.joint('tail', torso, 0, -0.18, -0.25);
    for (const x of [-0.07, 0, 0.07]) b.part(geo.ball(0.06, 6, 4), x ? acc : rigMaterial('#c0392b'), tail, [x, -0.06, -0.18], { rot: [0.7, x * 3, 0], scale: [0.7, 0.5, 4] });
  }
  for (const s of [1, -1]) {
    const leg = b.joint((s > 0 ? 'footL' : 'footR'), torso, 0.1 * s, -0.28, 0.02);
    b.part(geo.cap(0.025, 0.12), rigMaterial(bird ? '#e0a92a' : '#3b2440'), leg, [0, -0.08, 0]);
    b.part(geo.ball(0.04, 6, 4), rigMaterial(bird ? '#e0a92a' : '#3b2440'), leg, [0, -0.16, 0.02], { scale: [1.2, 0.6, 1.4] });
  }

  const glow = new THREE.Group();
  glow.position.set(0, 0.0, 0.45);
  b.part(geo.ball(0.14, 12, 8), rigMaterial(accent, 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.07, 8, 6), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  head.add(glow);
  b.glow = glow;
  b.root.scale.setScalar(0.7);
  return b.finish();
}

const wings = (a: number, t: number, aL = a, tL = t): Record<string, Vec3> => ({
  wingR: [0, 0, a],
  wingTipR: [0, 0, t],
  wingL: [0, 0, -aL],
  wingTipL: [0, 0, -tL],
});

export const FLYER_REST: Pose = {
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
  j: { ...wings(0, 0), head: [0, 0, 0], torso: [0, 0, 0], footL: [0, 0, 0], footR: [0, 0, 0] },
};
const R = FLYER_REST;
const UP = wings(0.9, 0.5);
const DOWN = wings(-0.6, -0.25);

const flap = (dur: number, extra: Pose = {}, up: Record<string, Vec3> = UP, down: Record<string, Vec3> = DOWN): ClipDef => ({
  dur,
  loop: true,
  keys: [
    { t: 0, e: 'inOut', p: { ...extra, y: (extra.y ?? 0) - 0.04, sq: 1.04, j: { ...extra.j, ...up } } },
    { t: dur / 2, e: 'inOut', p: { ...extra, y: (extra.y ?? 0) + 0.06, sq: 0.96, j: { ...extra.j, ...down } } },
  ],
});

export const FLYER_CLIPS: Partial<Record<ClipName, ClipDef>> = {
  idle: flap(0.42),
  walk: flap(0.3, { rx: 0.25, j: { footL: [0.6, 0, 0], footR: [0.6, 0, 0] } }),
  victory: flap(0.3, { y: 0.25, mouth: 1, eyes: 0.3 }, wings(1.2, 0.6), wings(-0.4, -0.2)),
  attack: {
    dur: 1.0,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.24, e: 'out3', p: { y: 0.5, z: -0.3, rx: -0.4, brow: 1, mouth: 0.4, j: { ...wings(1.3, 0.7), head: [-0.2, 0, 0] } } },
      { t: 0.3, e: 'linear', p: { y: 0.52 } },
      { t: 0.42, e: 'in3', p: { y: -0.25, z: 1.5, rx: 0.6, mouth: 1, j: { ...wings(-0.9, -0.4), footL: [-0.9, 0, 0], footR: [-0.9, 0, 0], head: [0.3, 0, 0] } } },
      { t: 0.6, e: 'out3', p: { y: 0.3, z: 1.1, rx: -0.2, mouth: 0.4, j: wings(1.1, 0.6) } },
      { t: 0.8, e: 'inOut', p: { y: 0.1, z: 0.4, rx: 0, j: DOWN } },
      { t: 1.0, e: 'inOut', p: { ...R, j: UP } },
    ],
    events: [{ t: 0.42, name: 'impact' }],
  },
  strike: {
    dur: 1.3,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.3, e: 'out3', p: { y: 0.85, z: -0.2, ry: 0.4, brow: 1, mouth: 0.6, j: wings(1.4, 0.8) } },
      { t: 0.4, e: 'linear', p: { y: 0.9, ry: Math.PI } },
      { t: 0.56, e: 'in', p: { y: 0.6, z: 0.9, ry: Math.PI * 2, rx: 0.4, j: wings(-1.0, -0.5) } },
      { t: 0.57, e: 'hold', p: { ry: 0 } },
      { t: 0.66, e: 'in3', p: { y: -0.35, z: 1.55, rx: 0.8, sq: 0.8, mouth: 1, j: { ...wings(-1.0, -0.5), footL: [-1.2, 0, 0], footR: [-1.2, 0, 0] } } },
      { t: 0.88, e: 'out3', p: { y: 0.3, z: 1.2, rx: -0.2, sq: 1.05, j: wings(1.1, 0.6) } },
      { t: 1.05, e: 'inOut', p: { y: 0.1, z: 0.5, rx: 0, j: DOWN } },
      { t: 1.3, e: 'inOut', p: { ...R, j: UP } },
    ],
    events: [{ t: 0.66, name: 'impact' }],
  },
  magic: {
    dur: 1.3,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.45, e: 'out3', p: { y: 0.3, rx: -0.3, glow: 0.8, eyes: 0.3, mouth: 0.5, j: { ...wings(1.4, 0.9), head: [-0.3, 0, 0] } } },
      { t: 0.62, e: 'in3', p: { y: 0.1, z: 0.2, rx: 0.2, glow: 1.3, eyes: 1, mouth: 1, j: { ...wings(-0.9, -0.5), head: [0.15, 0, 0] } } },
      { t: 0.9, e: 'out', p: { glow: 0, mouth: 0.2, j: UP } },
      { t: 1.3, e: 'inOut', p: { ...R, j: DOWN } },
    ],
    events: [{ t: 0.62, name: 'release' }],
  },
  defend: {
    dur: 0.5,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.2, e: 'outBack', p: { y: -0.1, z: -0.1, sq: 0.9, eyes: 0.2, brow: 1, j: { wingR: [0.4, -1.1, 0.2], wingL: [0.4, 1.1, -0.2], wingTipR: [0, -1.2, 0], wingTipL: [0, 1.2, 0] } } },
      { t: 0.5, p: { y: -0.12 } },
    ],
  },
  dodge: {
    dur: 0.8,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.14, e: 'out3', p: { x: 0.7, y: 0.35, rz: -0.7, eyes: 0.6, j: wings(1.2, 0.6) } },
      { t: 0.34, e: 'in', p: { y: 0.2, rz: -0.2, j: DOWN } },
      { t: 0.8, e: 'inOut', p: { ...R, j: UP } },
    ],
  },
  hit: {
    dur: 0.7,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.06, e: 'out3', p: { z: -0.4, y: 0.15, rx: -0.5, sq: 0.85, eyes: 0, brow: -1, mouth: 0.8, j: { ...wings(1.2, 1.0), head: [-0.4, 0, 0] } } },
      { t: 0.3, e: 'out', p: { rx: 0, sq: 1, eyes: 0.4, j: DOWN } },
      { t: 0.7, e: 'inOut', p: { ...R, j: UP } },
    ],
  },
  hitHeavy: {
    dur: 1.05,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.06, e: 'out3', p: { z: -0.9, y: 0.4, rx: -0.9, rz: 0.6, sq: 0.8, eyes: 0, mouth: 1, j: wings(1.4, 1.2, 0.2, 0.1) } },
      { t: 0.35, e: 'in', p: { z: -1.1, y: -0.2, rx: -0.2, rz: 0.2, j: wings(-0.6, -0.2) } },
      { t: 0.6, e: 'out', p: { y: 0.05, rz: 0, eyes: 0.4, j: UP } },
      { t: 1.05, e: 'inOut', p: { ...R, j: DOWN } },
    ],
  },
  ko: {
    dur: 1.2,
    keys: [
      { t: 0, p: { ...R, j: UP } },
      { t: 0.12, e: 'out', p: { y: 0.2, rx: -0.4, eyes: 0, mouth: 0.8, j: wings(1.3, 1.0) } },
      { t: 0.6, e: 'in', p: { y: -0.72, rz: 1.4, rx: 0, sq: 0.9, j: { ...wings(-0.2, 0.2, 1.2, 0.6), head: [0, 0, 0.4] } } },
      { t: 0.8, e: 'out3', p: { y: -0.62 } },
      { t: 1.2, e: 'inOut', p: { y: -0.7, mouth: 0.4 } },
    ],
  },
};
