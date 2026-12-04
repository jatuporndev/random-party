import * as THREE from 'three';
import { RigBuilder, geo, rigMaterial, type Rig } from './build';

export const HUMAN = {
  scale: 0.5,
  upperArm: 0.26,
  foreArm: 0.25,
  thigh: 0.36,
  shin: 0.33,
};

export interface HumanLook {
  skin: string;
  hair: string;
  cape: string;
  tunic: string;
  pants: string;
  boots: string;
  trim: string;
  metal: string;
  weapon: 'sword';
  offhand?: 'shield';
}

const SKIN = ['#ffd9b8', '#f1c27d', '#c68642', '#8d5524'];
const HAIR = ['#5a3825', '#f4d03f', '#c0392b', '#1b1b2f', '#ecf0f1', '#8e44ad'];

export function warriorLook(color: string, variant: number): HumanLook {
  return {
    skin: SKIN[variant % SKIN.length],
    hair: HAIR[(variant * 2 + 1) % HAIR.length],
    cape: color,
    tunic: '#b03a2e',
    pants: '#5b3a2a',
    boots: '#6d4330',
    trim: '#f2c14e',
    metal: '#c9d3de',
    weapon: 'sword',
    offhand: 'shield',
  };
}

export function buildHuman(look: HumanLook): Rig {
  const b = new RigBuilder();
  const m = (hex: string) => rigMaterial(hex);
  const metal = rigMaterial(look.metal, 'metal');
  const trim = rigMaterial(look.trim, 'metal');
  const ink = rigMaterial('#24152f', 'flat');

  const body = b.joint('body', b.root);
  const hips = b.joint('hips', body, 0, 0.82, 0);
  b.part(geo.ball(0.25), m(look.pants), hips, [0, 0.02, 0], { scale: [1.05, 0.72, 0.85] });
  b.part(geo.cyl(0.27, 0.34, 0.26, 20, true), rigMaterial(look.tunic), hips, [0, -0.06, 0], { outline: 0 });

  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const thigh = b.joint('thigh' + n, hips, 0.13 * s, -0.03, 0);
    b.part(geo.cap(0.1, 0.2), m(look.pants), thigh, [0, -0.17, 0]);
    const knee = b.joint('knee' + n, thigh, 0, -HUMAN.thigh, 0);
    b.part(geo.ball(0.095), m(look.pants), knee);
    b.part(geo.cap(0.092, 0.17), m(look.boots), knee, [0, -0.16, 0]);
    b.part(geo.torus(0.1, 0.025), trim, knee, [0, -0.07, 0], { rot: [Math.PI / 2, 0, 0], outline: 0 });
    const foot = b.joint('foot' + n, knee, 0, -HUMAN.shin, 0);
    b.part(geo.ball(0.13), m(look.boots), foot, [0, -0.03, 0.06], { scale: [0.85, 0.62, 1.25] });
  }

  const spine = b.joint('spine', hips, 0, 0.08, 0);
  b.part(
    geo.lathe([
      [0.001, -0.02],
      [0.25, 0],
      [0.3, 0.12],
      [0.31, 0.26],
      [0.28, 0.4],
      [0.2, 0.5],
      [0.001, 0.53],
    ]),
    rigMaterial(look.tunic),
    spine,
  );
  b.part(geo.torus(0.29, 0.045), rigMaterial('#5d3a1a'), spine, [0, 0.07, 0], { rot: [Math.PI / 2, 0, 0], outline: 0 });
  b.part(geo.box(0.12, 0.1, 0.05), trim, spine, [0, 0.07, 0.3]);
  b.part(geo.ball(0.22), metal, spine, [0, 0.3, 0.09], { scale: [1.15, 1, 0.75] });

  const chest = b.joint('chest', spine, 0, 0.46, 0);
  b.part(geo.torus(0.2, 0.07), rigMaterial(look.cape), chest, [0, 0.01, 0], { rot: [Math.PI / 2, 0, 0], outline: 0.02 });
  const neck = b.joint('neck', chest, 0, 0.04, 0);
  const head = b.joint('head', neck, 0, 0.38, 0);
  b.part(geo.ball(0.44, 18, 13), m(look.skin), head, [0, 0, 0], { scale: [1, 0.94, 0.97] });
  b.part(new THREE.SphereGeometry(0.455, 14, 8, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5, 0, 1.9), m(look.hair), head, [0, 0.02, -0.03], { scale: [1.02, 0.96, 1] });
  b.part(geo.dome(0.475, 1.18, 18, 6), metal, head, [0, 0.02, -0.01]);
  b.part(geo.torus(0.44, 0.04), trim, head, [0, 0.19, -0.01], { rot: [Math.PI / 2, 0, 0], outline: 0 });
  b.part(geo.cap(0.035, 0.24), metal, head, [0, 0.12, 0.43], { rot: [0.25, 0, 0] });
  const plume = b.joint('plume', head, 0, 0.47, -0.02);
  b.part(geo.ball(0.1, 9, 6), rigMaterial(look.cape), plume, [0, 0.05, 0.06], { scale: [0.9, 1, 1.3] });
  b.part(geo.ball(0.085, 9, 6), rigMaterial(look.cape), plume, [0, 0.02, -0.14], { scale: [0.85, 1, 1.4] });
  b.part(geo.ball(0.06, 8, 5), rigMaterial(look.cape), plume, [0, -0.05, -0.3], { scale: [0.8, 1, 1.4] });

  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(0.16 * s, -0.03, 0.385);
    eye.rotation.y = 0.36 * s;
    head.add(eye);
    b.part(geo.ball(0.075, 8, 6), ink, eye, [0, 0, 0], { scale: [0.72, 1.12, 0.4] });
    b.part(geo.ball(0.022, 6, 4), rigMaterial('#ffffff', 'flat'), eye, [0.018 * s, 0.035, 0.03]);
    b.eyes.push(eye);
    const brow = new THREE.Group();
    brow.position.set(0.15 * s, 0.105, 0.4);
    brow.rotation.y = 0.34 * s;
    head.add(brow);
    b.part(geo.cap(0.017, 0.07), ink, brow, [0, 0, 0], { rot: [0, 0, Math.PI / 2] });
    b.brows.push(brow);
    b.part(geo.ball(0.06, 8, 6), rigMaterial('#ffa8b8'), head, [0.27 * s, -0.13, 0.32], { scale: [1, 0.55, 0.4], shadow: false });
  }
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.19, 0.405);
  mouth.rotation.x = -0.35;
  head.add(mouth);
  b.part(geo.ball(0.05, 8, 6), rigMaterial('#5a1f2b', 'flat'), mouth, [0, 0, 0], { scale: [1, 0.35, 0.4] });
  b.mouth = mouth;

  const capeA = b.joint('capeA', chest, 0, -0.02, -0.25);
  const capeMat = rigMaterial(look.cape).clone();
  capeMat.userData = { ...rigMaterial(look.cape).userData };
  const arc = (r0: number, r1: number, h: number) => new THREE.CylinderGeometry(r0, r1, h, 12, 1, true, Math.PI - 1.15, 2.3);
  b.part(arc(0.33, 0.37, 0.44), capeMat, capeA, [0, -0.2, 0.25], { outline: 0 });
  const capeB = b.joint('capeB', capeA, 0, -0.42, 0);
  b.part(arc(0.37, 0.43, 0.38), capeMat, capeB, [0, -0.17, 0.25], { outline: 0 });
  capeMat.side = THREE.DoubleSide;

  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const sh = b.joint('shoulder' + n, chest, 0.34 * s, -0.16, 0);
    b.part(geo.dome(0.15, 1.6, 12, 5), metal, sh, [0.02 * s, 0.03, 0], { rot: [0, 0, -0.35 * s] });
    b.part(geo.cap(0.08, 0.13), m(look.tunic), sh, [0, -0.12, 0]);
    const el = b.joint('elbow' + n, sh, 0, -HUMAN.upperArm, 0);
    b.part(geo.ball(0.08), m(look.tunic), el);
    b.part(geo.cap(0.083, 0.11), m(look.boots), el, [0, -0.12, 0]);
    b.joint('hand' + n, el, 0, -HUMAN.foreArm, 0);
    b.part(geo.ball(0.1, 10, 8), m(look.skin), el, [0, -HUMAN.foreArm, 0], { scale: [0.95, 1, 1.05] });
  }

  const sword = b.joint('weaponR', b.joints.handR);
  b.part(geo.cyl(0.035, 0.035, 0.24, 10), rigMaterial('#5a3420'), sword, [0, 0, 0.02], { rot: [Math.PI / 2, 0, 0] });
  b.part(geo.ball(0.055, 8, 6), trim, sword, [0, 0, -0.13]);
  b.part(geo.cap(0.04, 0.3), trim, sword, [0, 0, 0.16], { rot: [0, 0, Math.PI / 2] });
  b.part(geo.box(0.15, 0.045, 0.74), metal, sword, [0, 0, 0.55]);
  b.part(geo.cone(0.106, 0.18, 4), metal, sword, [0, 0, 1.0], { rot: [Math.PI / 2, Math.PI / 4, 0], scale: [1, 1, 0.3] });
  b.part(geo.box(0.035, 0.05, 0.6), rigMaterial('#9aa7b6', 'metal'), sword, [0, 0, 0.52], { outline: 0 });

  if (look.offhand === 'shield') {
    const shield = b.joint('weaponL', b.joints.handL);
    b.part(geo.cyl(0.34, 0.34, 0.07, 16), rigMaterial(look.cape), shield, [0, 0, 0.08], { rot: [Math.PI / 2, 0, 0] });
    b.part(geo.torus(0.34, 0.04), trim, shield, [0, 0, 0.08], { outline: 0 });
    b.part(geo.ball(0.1, 12, 8), trim, shield, [0, 0, 0.12], { scale: [1, 1, 0.55] });
    b.part(geo.torus(0.2, 0.022), rigMaterial('#ffffff'), shield, [0, 0, 0.118], { outline: 0 });
  }

  const glow = new THREE.Group();
  b.part(geo.ball(0.16, 12, 8), rigMaterial('#7fd3ff', 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.09, 8, 6), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  b.joints.handL.add(glow);
  b.glow = glow;

  b.root.scale.setScalar(HUMAN.scale);
  return b.finish();
}
