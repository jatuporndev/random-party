import { Color } from 'three';
import { CLASSES, ITEMS, type Equipment } from '@rp/core';
import type { HumanLook } from './human';

type Patch = Partial<HumanLook>;

export const WEAPON_LOOK: Record<string, Patch> = {
  bronzeSword: { weapon: 'sword', blade: '#c79a5b', hilt: '#7a5a2e' },
  knightBlade: { weapon: 'sword', blade: '#eef3f8', hilt: '#e8c45c', weaponSize: 1.12 },
  emberSaber: { weapon: 'sword', blade: '#e8402a', hilt: '#2b1a14', edge: '#ffb347', weaponSize: 1.05 },
  sunderblade: { weapon: 'sword', blade: '#fff6d6', hilt: '#f2c14e', edge: '#9fe8ff', weaponSize: 1.25 },
  stoneAxe: { weapon: 'axe', blade: '#8e8e86', hilt: '#6b4426' },
  oakStaff: { weapon: 'staff', hilt: '#7a5230', accent: '#9be36a' },
  starStaff: { weapon: 'staff', hilt: '#3a2f6b', accent: '#ffe680', edge: '#ffe680', weaponSize: 1.08 },
  rustyDagger: { weapon: 'dagger', blade: '#a8715a', hilt: '#5a3a2a' },
  twinFangs: { weapon: 'dagger', offhand: 'dagger', blade: '#f3efe0', hilt: '#3a2a3a', weaponSize: 1.15 },
  woodenMace: { weapon: 'mace', hilt: '#8a5a32', trim: '#a0703f' },
  shortBow: { weapon: 'arrow', offhand: 'bow', hilt: '#8a5a32' },
  galeBow: { weapon: 'arrow', offhand: 'bow', hilt: '#2a8f8a', edge: '#8ff7ea' },
};

export const SHIELD_LOOK: Record<string, Patch> = {
  woodenShield: { offhand: 'buckler' },
  towerShield: { offhand: 'tower' },
};

export const ARMOR_LOOK: Record<string, Patch> = {
  leatherVest: { armor: false, vest: '#8a5a34' },
  apprenticeRobe: { armor: false, robe: 'class' },
  chainmail: { armor: true, metal: '#9aa3ad' },
  mysticRobe: { armor: false, robe: '#6a2fa0', tunic: '#7d3fc0', trim: '#7fe3ff' },
  plateArmor: { armor: true, metal: '#dfe6ee', bulk: 1.12 },
};

export const CHARM_LOOK: Record<string, string> = {
  luckyCharm: '#5fd068',
  powerRing: '#ff6a3d',
  heartAmulet: '#ff4f7a',
};

export function startingEquipment(classId: string): Equipment {
  const eq: Equipment = {};
  for (const id of CLASSES[classId]?.startingItems ?? []) {
    const it = ITEMS[id];
    if (it && (it.kind === 'weapon' || it.kind === 'shield' || it.kind === 'armor' || it.kind === 'accessory')) eq[it.kind] = id;
  }
  return eq;
}

export function applyGear(look: HumanLook, eq: Equipment): HumanLook {
  const out: HumanLook = { ...look };
  if (eq.armor && ARMOR_LOOK[eq.armor]) {
    Object.assign(out, ARMOR_LOOK[eq.armor]);
    if (out.robe === 'class') out.robe = look.robe ?? new Color(look.tunic).multiplyScalar(0.85).getStyle();
  }
  if (eq.weapon) {
    Object.assign(out, WEAPON_LOOK[eq.weapon] ?? { weapon: 'sword' });
    if (out.offhand === 'dagger' && eq.weapon !== 'twinFangs') out.offhand = 'none';
  } else {
    out.weapon = 'none';
  }
  if (eq.shield && SHIELD_LOOK[eq.shield] && out.offhand !== 'bow') out.offhand = SHIELD_LOOK[eq.shield].offhand!;
  else if (!eq.shield && (out.offhand === 'shield' || out.offhand === 'tower' || out.offhand === 'buckler')) out.offhand = 'none';
  if (eq.accessory) out.charm = CHARM_LOOK[eq.accessory];
  return out;
}

export function gearKey(eq: Equipment) {
  return [eq.weapon, eq.shield, eq.armor, eq.accessory].map((x) => x ?? '-').join('/');
}
