import * as THREE from 'three';
import { RigBuilder, geo, rigMaterial, type Rig } from './build';

export const HUMAN = {
  scale: 0.5,
  upperArm: 0.26,
  foreArm: 0.25,
  thigh: 0.36,
  shin: 0.33,
};

export type Hat = 'helm' | 'wizard' | 'hood' | 'mitre' | 'cap' | 'greathelm' | 'pan' | 'spoons' | 'shroom' | 'horns' | 'none';
export type Weapon = 'sword' | 'staff' | 'dagger' | 'mace' | 'spear' | 'club' | 'axe' | 'arrow' | 'bone' | 'none';
export type Offhand = 'shield' | 'tower' | 'book' | 'dagger' | 'bow' | 'buckler' | 'none';
export type Face = 'human' | 'goblin' | 'skull' | 'golem';

export interface HumanLook {
  skin: string;
  hair: string;
  cape?: string;
  tunic: string;
  pants: string;
  boots: string;
  trim: string;
  metal: string;
  hatColor: string;
  hat: Hat;
  weapon: Weapon;
  offhand: Offhand;
  face: Face;
  armor: boolean;
  robe?: string;
  bulk?: number;
  limb?: number;
  beard?: string;
  core?: string;
  accent?: string;
  blade?: string;
  edge?: string;
  hilt?: string;
  charm?: string;
  vest?: string;
  weaponSize?: number;
}

const SKIN = ['#ffd9b8', '#f1c27d', '#c68642', '#8d5524'];
const HAIR = ['#5a3825', '#f4d03f', '#c0392b', '#1b1b2f', '#ecf0f1', '#8e44ad'];

const CLASS: Record<string, Partial<HumanLook>> = {
  warrior: { tunic: '#b03a2e', pants: '#5b3a2a', boots: '#6d4330', trim: '#f2c14e', metal: '#c9d3de', hat: 'helm', hatColor: '#c9d3de', weapon: 'sword', offhand: 'shield', armor: true },
  mage: { tunic: '#5b45c9', robe: '#4a36b0', pants: '#3b2a7a', boots: '#3b2a55', trim: '#f2c14e', metal: '#d8c3ff', hat: 'wizard', hatColor: '#4a36b0', weapon: 'staff', offhand: 'none', armor: false, accent: '#9ad8ff' },
  thief: { tunic: '#2f8f5b', pants: '#2d3b33', boots: '#3a2c22', trim: '#c9a227', metal: '#cfd6dc', hat: 'hood', hatColor: '#24704a', weapon: 'dagger', offhand: 'dagger', armor: false },
  cleric: { tunic: '#f3ead2', robe: '#efe3c2', pants: '#d9c9a3', boots: '#8a6b45', trim: '#e2b53e', metal: '#f2d27a', hat: 'mitre', hatColor: '#f6efd9', weapon: 'mace', offhand: 'book', armor: false, accent: '#fff1a8' },
  archer: { tunic: '#1f8f8f', pants: '#4a3a2a', boots: '#6b4a2c', trim: '#d8b45a', metal: '#cfd6dc', hat: 'cap', hatColor: '#17706f', weapon: 'arrow', offhand: 'bow', armor: false },
  knight: { tunic: '#6f7f99', pants: '#4f596b', boots: '#5b6476', trim: '#e8c45c', metal: '#b8c4d4', hat: 'greathelm', hatColor: '#b8c4d4', weapon: 'spear', offhand: 'tower', armor: true, bulk: 1.12 },
};

export function heroLook(classId: string, color: string, variant: number): HumanLook {
  const c = CLASS[classId] ?? CLASS.warrior;
  return {
    skin: SKIN[variant % SKIN.length],
    hair: HAIR[(variant * 2 + 1) % HAIR.length],
    cape: color,
    face: 'human',
    ...(c as Omit<HumanLook, 'skin' | 'hair' | 'face'>),
  };
}

export function warriorLook(color: string, variant: number): HumanLook {
  return heroLook('warrior', color, variant);
}

export function monsterLook(shape: string, body: string, accent: string): HumanLook {
  const dark = new THREE.Color(body).multiplyScalar(0.6).getStyle();
  switch (shape) {
    case 'goblin':
      return { skin: body, hair: '#3b2a1a', tunic: '#8b5a2b', pants: '#5d4026', boots: '#4a3220', trim: accent, metal: '#9aa3ad', hat: accent === '#c0392b' ? 'spoons' : 'pan', hatColor: '#9aa3ad', weapon: accent === '#c0392b' ? 'axe' : 'club', offhand: 'none', face: 'goblin', armor: false, bulk: accent === '#c0392b' ? 1.25 : 0.95 };
    case 'skeleton':
      return { skin: body, hair: body, tunic: accent, pants: accent, boots: body, trim: '#c9a227', metal: '#a7b0ba', hat: 'none', hatColor: body, weapon: 'sword', offhand: 'buckler', face: 'skull', armor: false, limb: 0.55, cape: accent };
    case 'mushroom':
      return { skin: '#f3dcc0', hair: accent, tunic: '#8a6d4b', robe: '#7a5f40', pants: '#6b5238', boots: '#5a4430', trim: '#c9a227', metal: '#cfd6dc', hat: 'shroom', hatColor: body, weapon: 'staff', offhand: 'none', face: 'human', armor: false, beard: accent, accent: '#b6ff7a' };
    case 'golem':
      return { skin: body, hair: body, tunic: dark, pants: dark, boots: accent, trim: '#d4ac0d', metal: body, hat: 'greathelm', hatColor: body, weapon: 'mace', offhand: 'tower', face: 'golem', armor: true, bulk: 1.3, accent: '#7fe3ff' };
    default:
      return { skin: body, hair: body, tunic: dark, pants: dark, boots: dark, trim: accent, metal: '#8a7560', hat: 'horns', hatColor: '#4a3b2c', weapon: 'none', offhand: 'none', face: 'golem', armor: true, bulk: 1.55, limb: 1.5, core: accent, accent };
  }
}

type B = RigBuilder;

function buildHat(b: B, look: HumanLook, head: THREE.Object3D) {
  const hat = rigMaterial(look.hatColor, 'metal');
  const trim = rigMaterial(look.trim, 'metal');
  const accent = rigMaterial(look.cape ?? look.trim);
  switch (look.hat) {
    case 'helm': {
      b.part(geo.dome(0.475, 1.18, 18, 6), hat, head, [0, 0.02, -0.01]);
      b.part(geo.torus(0.44, 0.04), trim, head, [0, 0.19, -0.01], { rot: [Math.PI / 2, 0, 0], outline: 0 });
      b.part(geo.cap(0.035, 0.24), hat, head, [0, 0.12, 0.43], { rot: [0.25, 0, 0] });
      const plume = b.joint('plume', head, 0, 0.47, -0.02);
      b.part(geo.ball(0.1, 9, 6), accent, plume, [0, 0.05, 0.06], { scale: [0.9, 1, 1.3] });
      b.part(geo.ball(0.085, 9, 6), accent, plume, [0, 0.02, -0.14], { scale: [0.85, 1, 1.4] });
      b.part(geo.ball(0.06, 8, 5), accent, plume, [0, -0.05, -0.3], { scale: [0.8, 1, 1.4] });
      return;
    }
    case 'horns': {
      for (const s of [1, -1]) {
        b.part(geo.cone(0.1, 0.42, 8), hat, head, [0.34 * s, 0.3, 0], { rot: [0, 0, -0.75 * s] });
        b.part(geo.ball(0.06, 6, 4), trim, head, [0.5 * s, 0.47, 0]);
      }
      b.part(geo.dome(0.46, 0.9, 14, 5), hat, head, [0, 0.03, -0.02]);
      return;
    }
    case 'wizard': {
      b.part(geo.cyl(0.66, 0.66, 0.04, 20), hat, head, [0, 0.22, -0.02], { rot: [-0.1, 0, 0] });
      b.part(geo.cone(0.4, 0.5, 14), hat, head, [0, 0.47, -0.04], { rot: [-0.1, 0, 0] });
      b.part(geo.torus(0.39, 0.035), trim, head, [0, 0.26, -0.02], { rot: [Math.PI / 2 - 0.1, 0, 0], outline: 0 });
      const plume = b.joint('plume', head, 0, 0.68, -0.06);
      b.part(geo.cone(0.2, 0.42, 12), hat, plume, [0, 0.13, -0.08], { rot: [-0.75, 0, 0] });
      b.part(geo.ball(0.07, 8, 6), rigMaterial(look.accent ?? '#ffe066', 'glow'), plume, [0, 0.24, -0.25], { shadow: false });
      return;
    }
    case 'hood': {
      b.part(new THREE.SphereGeometry(0.51, 16, 9, Math.PI / 2 + 1.05, Math.PI * 2 - 2.1, 0, 2.2), hat, head, [0, 0.03, -0.04]);
      b.part(geo.torus(0.33, 0.06, Math.PI * 1.2), hat, head, [0, -0.05, 0.25], { rot: [0.25, 0, -0.1 * Math.PI] });
      const plume = b.joint('plume', head, 0, 0.32, -0.4);
      b.part(geo.cone(0.17, 0.48, 10), hat, plume, [0, -0.12, -0.12], { rot: [-2.2, 0, 0] });
      return;
    }
    case 'mitre': {
      b.part(
        geo.lathe(
          [
            [0.001, 0.98],
            [0.17, 0.9],
            [0.33, 0.62],
            [0.39, 0.3],
            [0.4, 0.18],
            [0.001, 0.18],
          ],
          14,
        ),
        hat,
        head,
        [0, 0, -0.03],
        { scale: [1, 1, 0.78] },
      );
      b.part(geo.box(0.07, 0.32, 0.06), trim, head, [0, 0.55, 0.28], { rot: [-0.3, 0, 0] });
      b.part(geo.box(0.22, 0.07, 0.06), trim, head, [0, 0.6, 0.27], { rot: [-0.3, 0, 0] });
      b.part(geo.torus(0.4, 0.035), trim, head, [0, 0.2, -0.03], { rot: [Math.PI / 2, 0, 0], scale: [1, 0.78, 1], outline: 0 });
      return;
    }
    case 'cap': {
      b.part(geo.cone(0.48, 0.62, 14), hat, head, [0, 0.4, -0.12], { rot: [-0.7, 0, 0], scale: [1, 1, 0.85] });
      b.part(geo.torus(0.42, 0.04), trim, head, [0, 0.17, -0.02], { rot: [Math.PI / 2 + 0.15, 0, 0], outline: 0 });
      const plume = b.joint('plume', head, 0.3, 0.32, -0.05);
      b.part(geo.ball(0.09, 8, 6), rigMaterial('#e74c3c'), plume, [0.05, 0.22, -0.18], { rot: [-0.6, 0, -0.35], scale: [0.45, 1, 3.2] });
      return;
    }
    case 'greathelm': {
      b.part(new THREE.CylinderGeometry(0.5, 0.47, 0.62, 16, 1, false, Math.PI / 2 + 0.75, Math.PI * 2 - 1.5), hat, head, [0, 0.02, 0]);
      b.part(geo.dome(0.5, 1.4, 16, 5), hat, head, [0, 0.26, 0]);
      b.part(geo.box(0.06, 0.24, 0.62), trim, head, [0, 0.66, -0.02]);
      b.part(geo.box(0.62, 0.06, 0.06), trim, head, [0, 0.12, 0.44], { outline: 0 });
      b.part(geo.box(0.07, 0.36, 0.06), hat, head, [0, -0.12, 0.47]);
      if (look.face === 'golem') return;
      const plume = b.joint('plume', head, 0, 0.72, -0.08);
      b.part(geo.ball(0.11, 9, 6), accent, plume, [0, 0.05, -0.05], { scale: [0.7, 1.2, 1.4] });
      b.part(geo.ball(0.08, 8, 5), accent, plume, [0, -0.02, -0.25], { scale: [0.7, 1, 1.6] });
      return;
    }
    case 'pan': {
      b.part(geo.cyl(0.46, 0.4, 0.28, 16), hat, head, [0, 0.36, -0.04], { rot: [-0.15, 0, 0.12] });
      b.part(geo.box(0.08, 0.05, 0.5), rigMaterial('#5a3420'), head, [0.1, 0.38, -0.6], { rot: [-0.1, 0.2, 0] });
      return;
    }
    case 'spoons': {
      b.part(geo.torus(0.4, 0.05), trim, head, [0, 0.28, 0], { rot: [Math.PI / 2, 0, 0] });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.sin(a) * 0.4;
        const z = Math.cos(a) * 0.4;
        b.part(geo.cyl(0.02, 0.02, 0.22, 6), hat, head, [x, 0.4, z], { rot: [Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2] });
        b.part(geo.ball(0.06, 7, 5), hat, head, [x * 1.08, 0.54, z * 1.08], { scale: [1, 1.3, 0.5] });
      }
      return;
    }
    case 'shroom': {
      b.part(geo.dome(0.82, 1.35, 20, 7), hat, head, [0, 0.12, -0.02], { scale: [1, 0.72, 1] });
      const spot = rigMaterial('#fff6e0');
      for (const [x, y, z, r] of [
        [0.0, 0.62, 0.0, 0.14],
        [0.42, 0.45, 0.3, 0.11],
        [-0.46, 0.42, 0.22, 0.12],
        [0.1, 0.4, -0.6, 0.12],
        [-0.3, 0.5, -0.38, 0.09],
        [0.55, 0.36, -0.3, 0.1],
        [-0.05, 0.4, 0.58, 0.1],
      ]) b.part(geo.ball(r, 7, 5), spot, head, [x, y, z], { scale: [1, 0.45, 1], outline: 0 });
      return;
    }
    default:
      return;
  }
}

function buildFace(b: B, look: HumanLook, head: THREE.Object3D) {
  const ink = rigMaterial('#24152f', 'flat');
  const skull = look.face === 'skull';
  const golem = look.face === 'golem';
  for (const s of [1, -1]) {
    const eye = new THREE.Group();
    eye.position.set(0.16 * s, -0.03, 0.385);
    eye.rotation.y = 0.36 * s;
    head.add(eye);
    if (golem) {
      b.part(geo.ball(0.07, 8, 6), rigMaterial(look.accent ?? '#ffb347', 'glow'), eye, [0, 0, 0], { scale: [1.2, 0.7, 0.4], shadow: false });
    } else {
      b.part(geo.ball(skull ? 0.1 : 0.075, 8, 6), ink, eye, [0, 0, 0], { scale: skull ? [0.9, 1, 0.4] : [0.72, 1.12, 0.4] });
      b.part(geo.ball(0.022, 6, 4), rigMaterial(skull ? '#ff5a7a' : '#ffffff', 'flat'), eye, [0.018 * s, 0.035, 0.03]);
    }
    b.eyes.push(eye);
    if (!skull && !golem) {
      const brow = new THREE.Group();
      brow.position.set(0.15 * s, 0.105, 0.4);
      brow.rotation.y = 0.34 * s;
      head.add(brow);
      b.part(geo.cap(0.017, 0.07), ink, brow, [0, 0, 0], { rot: [0, 0, Math.PI / 2] });
      b.brows.push(brow);
    }
    if (look.face === 'human') b.part(geo.ball(0.06, 8, 6), rigMaterial('#ffa8b8'), head, [0.27 * s, -0.13, 0.32], { scale: [1, 0.55, 0.4], shadow: false });
    if (look.face === 'goblin') {
      b.part(geo.cone(0.13, 0.5, 6), rigMaterial(look.skin), head, [0.52 * s, 0.02, -0.02], { rot: [0, 0, -1.35 * s], scale: [1, 1, 0.45] });
      b.part(geo.cone(0.07, 0.3, 5), rigMaterial('#ff9fb0'), head, [0.5 * s, 0.02, 0.02], { rot: [0, 0, -1.35 * s], scale: [1, 1, 0.3], outline: 0 });
    }
  }
  if (look.face === 'goblin') b.part(geo.ball(0.09, 8, 6), rigMaterial(new THREE.Color(look.skin).multiplyScalar(0.85).getStyle()), head, [0, -0.08, 0.44], { scale: [1, 0.8, 1.2] });
  if (skull) b.part(geo.cone(0.05, 0.08, 3), ink, head, [0, -0.1, 0.43], { rot: [0.2, 0, Math.PI] });
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.19, 0.405);
  mouth.rotation.x = -0.35;
  head.add(mouth);
  b.part(geo.ball(skull || look.face === 'goblin' ? 0.09 : 0.05, 8, 6), rigMaterial(golem ? '#ffb347' : '#5a1f2b', golem ? 'glow' : 'flat'), mouth, [0, 0, 0], { scale: [1, 0.35, 0.4], shadow: false });
  if (skull || look.face === 'goblin') for (const x of skull ? [-0.05, -0.017, 0.017, 0.05] : [-0.045, 0.045]) b.part(geo.cone(0.016, 0.04, 4), rigMaterial('#fffaf0', 'flat'), mouth, [x, 0.02, 0.03], { rot: [0, 0, Math.PI] });
  b.mouth = mouth;
  if (look.beard) {
    const beard = rigMaterial(look.beard);
    b.part(geo.cone(0.26, 0.5, 10), beard, head, [0, -0.38, 0.22], { rot: [Math.PI + 0.35, 0, 0], scale: [1, 1, 0.6] });
    b.part(geo.ball(0.1, 8, 6), beard, head, [0.12, -0.14, 0.38], { scale: [1.4, 0.6, 0.6] });
    b.part(geo.ball(0.1, 8, 6), beard, head, [-0.12, -0.14, 0.38], { scale: [1.4, 0.6, 0.6] });
  }
}

function buildWeapon(b: B, kind: Weapon | Offhand, joint: THREE.Object3D, look: HumanLook) {
  const metal = rigMaterial(look.blade ?? look.metal, 'metal');
  const trim = rigMaterial(look.hilt ?? look.trim, 'metal');
  const wood = rigMaterial(kind === 'staff' || kind === 'bow' || kind === 'mace' ? (look.hilt ?? '#6b4426') : '#6b4426');
  const team = rigMaterial(look.cape ?? look.trim);
  const edge = look.edge ? rigMaterial(look.edge, 'glow') : null;
  switch (kind) {
    case 'sword':
      b.part(geo.cyl(0.035, 0.035, 0.24, 10), rigMaterial('#5a3420'), joint, [0, 0, 0.02], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.ball(0.055, 8, 6), trim, joint, [0, 0, -0.13]);
      b.part(geo.cap(0.04, 0.3), trim, joint, [0, 0, 0.16], { rot: [0, 0, Math.PI / 2] });
      b.part(geo.box(0.15, 0.045, 0.74), metal, joint, [0, 0, 0.55]);
      b.part(geo.cone(0.106, 0.18, 4), metal, joint, [0, 0, 1.0], { rot: [Math.PI / 2, Math.PI / 4, 0], scale: [1, 1, 0.3] });
      b.part(geo.box(0.035, 0.05, 0.6), edge ?? rigMaterial(new THREE.Color(look.blade ?? '#c9d3de').multiplyScalar(0.75).getStyle(), 'metal'), joint, [0, 0, 0.52], { outline: 0 });
      return;
    case 'bone':
    case 'club':
      b.part(geo.cyl(0.13, 0.05, 0.78, 10), kind === 'bone' ? rigMaterial(look.skin) : wood, joint, [0, 0, 0.32], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.ball(0.13, 8, 6), kind === 'bone' ? rigMaterial(look.skin) : wood, joint, [0, 0, 0.7]);
      if (kind === 'club') for (const a of [0, 2.1, 4.2]) b.part(geo.cone(0.035, 0.1, 4), rigMaterial('#dcd3c2'), joint, [Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.58], { rot: [0, 0, a - Math.PI / 2] });
      return;
    case 'staff':
      b.part(geo.cyl(0.035, 0.04, 1.6, 8), wood, joint, [0, 0, 0.3], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.torus(0.12, 0.025), trim, joint, [0, 0, 1.12], { rot: [0, Math.PI / 2, 0], outline: 0 });
      b.part(geo.ball(0.11, 10, 8), rigMaterial(look.accent ?? '#9ad8ff', 'glow'), joint, [0, 0, 1.18], { shadow: false });
      b.part(geo.ball(0.06, 8, 6), rigMaterial('#ffffff', 'glow'), joint, [0, 0, 1.18], { shadow: false });
      return;
    case 'dagger':
      b.part(geo.cyl(0.03, 0.03, 0.16, 8), rigMaterial('#3a2a20'), joint, [0, 0, 0.0], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.box(0.18, 0.04, 0.04), trim, joint, [0, 0, 0.1]);
      b.part(geo.box(0.08, 0.025, 0.36), metal, joint, [0, 0, 0.3]);
      if (edge) b.part(geo.box(0.02, 0.03, 0.3), edge, joint, [0, 0, 0.3], { shadow: false });
      b.part(geo.cone(0.057, 0.12, 4), metal, joint, [0, 0, 0.54], { rot: [Math.PI / 2, Math.PI / 4, 0], scale: [1, 1, 0.35] });
      return;
    case 'mace':
      b.part(geo.cyl(0.035, 0.035, 0.62, 8), wood, joint, [0, 0, 0.18], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.ball(0.15, 10, 7), trim, joint, [0, 0, 0.55]);
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
      ]) b.part(geo.cone(0.05, 0.12, 5), metal, joint, [x * 0.17, y * 0.17, 0.55 + z * 0.17], { rot: z ? [Math.PI / 2, 0, 0] : [0, 0, x ? -x * Math.PI / 2 : y < 0 ? Math.PI : 0] });
      return;
    case 'axe':
      b.part(geo.cyl(0.04, 0.04, 0.9, 8), wood, joint, [0, 0, 0.3], { rot: [Math.PI / 2, 0, 0] });
      b.part(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 12, 1, false, -0.9, 1.8), metal, joint, [0, 0.02, 0.62], { rot: [0, 0, Math.PI / 2] });
      if (edge) b.part(geo.torus(0.28, 0.02, 1.8), edge, joint, [0, 0.02, 0.62], { rot: [0, Math.PI / 2, -0.9 + Math.PI / 2], shadow: false });
      return;
    case 'spear':
      b.part(geo.cyl(0.035, 0.035, 1.7, 8), wood, joint, [0, 0, 0.35], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.cone(0.09, 0.36, 6), metal, joint, [0, 0, 1.36], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.torus(0.06, 0.02), trim, joint, [0, 0, 1.17], { outline: 0 });
      b.part(geo.box(0.02, 0.2, 0.28), team, joint, [0, 0.12, 1.0], { outline: 0 });
      return;
    case 'arrow':
      b.part(geo.cyl(0.018, 0.018, 0.7, 6), wood, joint, [0, 0, 0.2], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.cone(0.045, 0.12, 4), metal, joint, [0, 0, 0.6], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.box(0.12, 0.01, 0.14), team, joint, [0, 0, -0.1], { outline: 0 });
      b.part(geo.box(0.01, 0.12, 0.14), team, joint, [0, 0, -0.1], { outline: 0 });
      return;
    case 'shield':
      b.part(geo.cyl(0.34, 0.34, 0.07, 16), team, joint, [0, 0, 0.08], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.torus(0.34, 0.04), trim, joint, [0, 0, 0.08], { outline: 0 });
      b.part(geo.ball(0.1, 12, 8), trim, joint, [0, 0, 0.12], { scale: [1, 1, 0.55] });
      b.part(geo.torus(0.2, 0.022), rigMaterial('#ffffff'), joint, [0, 0, 0.118], { outline: 0 });
      return;
    case 'buckler':
      b.part(geo.cyl(0.24, 0.24, 0.06, 12), wood, joint, [0, 0, 0.07], { rot: [Math.PI / 2, 0, 0] });
      b.part(geo.torus(0.24, 0.03), metal, joint, [0, 0, 0.07], { outline: 0 });
      b.part(geo.ball(0.07, 8, 6), metal, joint, [0, 0, 0.1], { scale: [1, 1, 0.6] });
      return;
    case 'tower':
      b.part(geo.box(0.6, 0.86, 0.07), team, joint, [0, 0.05, 0.08]);
      b.part(geo.box(0.66, 0.08, 0.09), trim, joint, [0, 0.47, 0.08], { outline: 0 });
      b.part(geo.box(0.66, 0.08, 0.09), trim, joint, [0, -0.37, 0.08], { outline: 0 });
      b.part(geo.box(0.08, 0.5, 0.05), rigMaterial('#ffffff'), joint, [0, 0.06, 0.13], { outline: 0 });
      b.part(geo.box(0.34, 0.08, 0.05), rigMaterial('#ffffff'), joint, [0, 0.16, 0.13], { outline: 0 });
      return;
    case 'book':
      b.part(geo.box(0.34, 0.42, 0.09), rigMaterial('#7a2e2e'), joint, [0, 0.05, 0.08]);
      b.part(geo.box(0.3, 0.38, 0.1), rigMaterial('#fff6e0'), joint, [0.025, 0.05, 0.08], { outline: 0 });
      b.part(geo.box(0.06, 0.2, 0.02), trim, joint, [0, 0.07, 0.135], { outline: 0 });
      b.part(geo.box(0.16, 0.06, 0.02), trim, joint, [0, 0.11, 0.135], { outline: 0 });
      return;
    case 'bow': {
      const arc = 2.2;
      b.part(new THREE.TorusGeometry(0.5, 0.035, 5, 16, arc), wood, joint, [0, 0, -0.5], { rot: [0, -Math.PI / 2, -arc / 2] });
      if (edge) for (const s of [1, -1]) b.part(geo.ball(0.06, 6, 4), edge, joint, [0, s * 0.5 * Math.sin(arc / 2), -0.5 + 0.5 * Math.cos(arc / 2)], { shadow: false });
      b.part(geo.cyl(0.008, 0.008, 2 * 0.5 * Math.sin(arc / 2), 4), rigMaterial('#f5efe0'), joint, [0, 0, -0.5 + 0.5 * Math.cos(arc / 2)], { outline: 0 });
      b.part(geo.cyl(0.05, 0.05, 0.14, 8), trim, joint, [0, 0, 0], { outline: 0 });
      return;
    }
    default:
      return;
  }
}

export function buildHuman(look: HumanLook): Rig {
  const b = new RigBuilder();
  const m = (hex: string) => rigMaterial(hex);
  const bulk = look.bulk ?? 1;
  const limb = look.limb ?? bulk;
  const skull = look.face === 'skull';
  const metal = rigMaterial(look.metal, 'metal');
  const trim = rigMaterial(look.trim, 'metal');
  const bone = rigMaterial(look.skin);
  const legMat = skull ? bone : m(look.pants);
  const armMat = skull ? bone : m(look.tunic);

  const body = b.joint('body', b.root);
  const hips = b.joint('hips', body, 0, 0.82, 0);
  b.part(geo.ball(0.25), skull ? rigMaterial(look.tunic) : m(look.pants), hips, [0, 0.02, 0], { scale: [1.05 * bulk, 0.72, 0.85 * bulk] });
  if (look.robe) {
    b.part(
      geo.lathe(
        [
          [0.24, 0.05],
          [0.33, -0.2],
          [0.4, -0.5],
          [0.44, -0.66],
        ],
        16,
      ),
      rigMaterial(look.robe),
      hips,
      [0, 0, 0],
      { scale: [bulk, 1, bulk * 0.85] },
    );
    b.part(geo.torus(0.43, 0.03), trim, hips, [0, -0.64, 0], { rot: [Math.PI / 2, 0, 0], scale: [bulk, bulk * 0.85, 1], outline: 0 });
  } else {
    b.part(geo.cyl(0.27, 0.34, 0.26, 20, true), rigMaterial(look.tunic), hips, [0, -0.06, 0], { scale: [bulk, 1, bulk], outline: 0 });
  }

  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const thigh = b.joint('thigh' + n, hips, 0.13 * s, -0.03, 0);
    b.part(geo.cap(0.1 * limb, 0.2), legMat, thigh, [0, -0.17, 0]);
    const knee = b.joint('knee' + n, thigh, 0, -HUMAN.thigh, 0);
    b.part(geo.ball(0.095 * limb), legMat, knee);
    b.part(geo.cap(0.092 * limb, 0.17), skull ? bone : m(look.boots), knee, [0, -0.16, 0]);
    if (!skull) b.part(geo.torus(0.1 * limb, 0.025), trim, knee, [0, -0.07, 0], { rot: [Math.PI / 2, 0, 0], outline: 0 });
    const foot = b.joint('foot' + n, knee, 0, -HUMAN.shin, 0);
    b.part(geo.ball(0.13), skull ? bone : m(look.boots), foot, [0, -0.03, 0.06], { scale: [0.85 * Math.max(1, limb * 0.9), 0.62, 1.25 * Math.max(1, limb * 0.8)] });
  }

  const spine = b.joint('spine', hips, 0, 0.08, 0);
  const torso = geo.lathe([
    [0.001, -0.02],
    [0.25, 0],
    [0.3, 0.12],
    [0.31, 0.26],
    [0.28, 0.4],
    [0.2, 0.5],
    [0.001, 0.53],
  ]);
  if (skull) {
    b.part(geo.cyl(0.06, 0.06, 0.5, 8), bone, spine, [0, 0.25, -0.05]);
    for (const [y, r] of [
      [0.18, 0.2],
      [0.28, 0.23],
      [0.38, 0.22],
    ]) b.part(geo.torus(r, 0.035, Math.PI * 1.6), bone, spine, [0, y, 0], { rot: [Math.PI / 2, 0, Math.PI * 0.7], outline: 0 });
    b.part(geo.ball(0.16), rigMaterial(look.tunic), spine, [0, 0.08, 0], { scale: [1.3, 0.6, 1] });
  } else {
    b.part(torso, rigMaterial(look.tunic), spine, [0, 0, 0], { scale: [bulk, 1, bulk] });
    b.part(geo.torus(0.29, 0.045), rigMaterial('#5d3a1a'), spine, [0, 0.07, 0], { rot: [Math.PI / 2, 0, 0], scale: [bulk, bulk, 1], outline: 0 });
    b.part(geo.box(0.12, 0.1, 0.05), trim, spine, [0, 0.07, 0.3 * bulk]);
    if (look.armor) b.part(geo.ball(0.22), metal, spine, [0, 0.3, 0.09 * bulk], { scale: [1.15 * bulk, 1, 0.75 * bulk] });
    else if (look.vest) {
      b.part(geo.ball(0.22), rigMaterial(look.vest), spine, [0, 0.28, 0.07 * bulk], { scale: [1.18 * bulk, 1.05, 0.8 * bulk] });
      b.part(geo.box(0.05, 0.36, 0.03), trim, spine, [0.08, 0.28, 0.27 * bulk], { rot: [-0.15, 0, 0.35], outline: 0 });
    } else b.part(geo.box(0.06, 0.3, 0.03), trim, spine, [0, 0.3, 0.29 * bulk], { rot: [-0.15, 0, 0], outline: 0 });
  }
  if (look.core) {
    b.part(geo.ball(0.17, 12, 8), rigMaterial(look.core, 'glow'), spine, [0, 0.24, 0.27 * bulk], { scale: [1.2, 1, 0.5], shadow: false });
    for (const [x, y] of [
      [-0.2, 0.42],
      [0.22, 0.1],
      [0.12, 0.44],
    ]) b.part(geo.ball(0.04, 6, 4), rigMaterial(look.core, 'glow'), spine, [x * bulk, y, 0.3 * bulk], { shadow: false });
  }

  const chest = b.joint('chest', spine, 0, 0.46, 0);
  if (look.cape) b.part(geo.torus(0.2, 0.07), rigMaterial(look.cape), chest, [0, 0.01, 0], { rot: [Math.PI / 2, 0, 0], scale: [bulk, bulk, 1], outline: 0.02 });
  const neck = b.joint('neck', chest, 0, 0.04, 0);
  if (skull) b.part(geo.cyl(0.05, 0.05, 0.2, 6), bone, neck, [0, 0.08, 0]);
  const head = b.joint('head', neck, 0, 0.38, 0);
  const headScale = look.face === 'golem' ? 0.78 : 1;
  b.part(geo.ball(0.44, 18, 13), m(look.skin), head, [0, 0, 0], { scale: [headScale, 0.94 * headScale, 0.97 * headScale] });
  if (skull) b.part(geo.ball(0.24, 10, 6), bone, head, [0, -0.28, 0.12], { scale: [1.1, 0.55, 1.1] });
  if (look.face === 'human' && look.hat !== 'hood' && look.hat !== 'shroom') {
    b.part(new THREE.SphereGeometry(0.455, 14, 8, Math.PI / 2 + 1.25, Math.PI * 2 - 2.5, 0, 1.9), m(look.hair), head, [0, 0.02, -0.03], { scale: [1.02, 0.96, 1] });
  }
  if (look.face === 'golem') head.position.y = 0.3;
  buildHat(b, look, head);
  buildFace(b, look, head);

  if (look.cape) {
    const capeA = b.joint('capeA', chest, 0, -0.02, -0.25 * bulk);
    const capeMat = rigMaterial(look.cape).clone();
    capeMat.userData = { ...rigMaterial(look.cape).userData };
    const arc = (r0: number, r1: number, h: number) => new THREE.CylinderGeometry(r0, r1, h, 12, 1, true, Math.PI - 1.15, 2.3);
    b.part(arc(0.33, 0.37, 0.44), capeMat, capeA, [0, -0.2, 0.25], { scale: [bulk, 1, 1], outline: 0 });
    const capeB = b.joint('capeB', capeA, 0, -0.42, 0);
    b.part(arc(0.37, 0.43, 0.38), capeMat, capeB, [0, -0.17, 0.25], { scale: [bulk, 1, 1], outline: 0 });
    capeMat.side = THREE.DoubleSide;
  }

  const handMat = look.face === 'golem' ? m(look.boots) : m(look.skin);
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    const sh = b.joint('shoulder' + n, chest, 0.34 * s, -0.16, 0);
    if (look.armor) b.part(geo.dome(0.15 * Math.sqrt(bulk), 1.6, 12, 5), metal, sh, [0.02 * s, 0.03, 0], { rot: [0, 0, -0.35 * s], scale: [bulk, bulk, bulk] });
    else if (!skull) b.part(geo.ball(0.11 * limb, 8, 6), armMat, sh, [0.02 * s, 0, 0]);
    if (look.core) b.part(geo.ball(0.13, 7, 5), rigMaterial(look.metal), sh, [0.08 * s, 0.14, 0], { scale: [1.2, 0.8, 1.1] });
    b.part(geo.cap(0.08 * limb, 0.13), armMat, sh, [0, -0.12, 0]);
    const el = b.joint('elbow' + n, sh, 0, -HUMAN.upperArm, 0);
    b.part(geo.ball(0.08 * limb), armMat, el);
    b.part(geo.cap(0.083 * limb, 0.11), skull ? bone : look.robe ? m(look.robe) : m(look.boots), el, [0, -0.12, 0]);
    b.joint('hand' + n, el, 0, -HUMAN.foreArm, 0);
    b.part(geo.ball(0.1 * Math.max(1, limb * 0.85), 10, 8), handMat, el, [0, -HUMAN.foreArm, 0], { scale: [0.95, 1, 1.05] });
  }

  if (look.charm) {
    b.part(geo.torus(0.12, 0.012), trim, chest, [0, -0.05, 0.18], { rot: [0.5, 0, 0], outline: 0 });
    b.part(geo.ball(0.06, 8, 6), rigMaterial(look.charm, 'glow'), chest, [0, -0.15, 0.27 * bulk], { shadow: false });
  }
  if (look.weapon !== 'none') {
    const w = b.joint('weaponR', b.joints.handR);
    buildWeapon(b, look.weapon, w, look);
    for (const c of w.children) {
      c.scale.multiplyScalar(look.weaponSize ?? 1);
      c.position.multiplyScalar(look.weaponSize ?? 1);
    }
  }
  if (look.offhand !== 'none') buildWeapon(b, look.offhand, b.joint('weaponL', b.joints.handL), look);

  const glow = new THREE.Group();
  b.part(geo.ball(0.16, 12, 8), rigMaterial(look.accent ?? '#7fd3ff', 'glow'), glow, [0, 0, 0], { shadow: false });
  b.part(geo.ball(0.09, 8, 6), rigMaterial('#ffffff', 'glow'), glow, [0, 0, 0], { shadow: false });
  b.joints.handL.add(glow);
  b.glow = glow;

  b.root.scale.setScalar(HUMAN.scale);
  return b.finish();
}

