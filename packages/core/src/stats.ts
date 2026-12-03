import { CLASSES } from './data/classes';
import { ITEMS } from './data/items';
import type { PlayerState, Stats, StatusEffect } from './types';

export const STAT_KEYS = ['hp', 'at', 'df', 'mg', 'sp'] as const;

export function equippedStats(p: PlayerState): Stats {
  const s: Stats = { ...p.base };
  for (const id of Object.values(p.equipment)) {
    const it = id ? ITEMS[id] : undefined;
    if (!it?.mods) continue;
    for (const k of STAT_KEYS) s[k] += it.mods[k] ?? 0;
  }
  for (const k of STAT_KEYS) s[k] = Math.max(k === 'hp' ? 1 : 0, s[k]);
  return s;
}

export function maxHp(p: PlayerState): number {
  return equippedStats(p).hp;
}

export function applyStatusMods(s: Stats, statuses: StatusEffect[]): Stats {
  const out = { ...s };
  for (const st of statuses) {
    if (st.id === 'atkUp') out.at = Math.round(out.at * 1.5);
    if (st.id === 'defUp') out.df = Math.round(out.df * 1.5);
    if (st.id === 'slow') out.sp = Math.round(out.sp * 0.5);
  }
  return out;
}

export function expToNext(level: number): number {
  return Math.round(8 * level + 4 * level * level);
}

export function canEquip(p: PlayerState, itemId: string): boolean {
  const it = ITEMS[itemId];
  if (!it) return false;
  if (!['weapon', 'shield', 'armor', 'accessory'].includes(it.kind)) return false;
  if (!it.tag) return true;
  return CLASSES[p.classId].equipTags.includes(it.tag);
}

export function grantExp(p: PlayerState, amount: number): number {
  p.exp += amount;
  let gained = 0;
  while (p.exp >= expToNext(p.level)) {
    p.exp -= expToNext(p.level);
    p.level++;
    gained++;
    const g = CLASSES[p.classId].growth;
    for (const k of STAT_KEYS) p.base[k] += g[k];
    p.hp += g.hp;
  }
  p.hp = Math.min(p.hp, maxHp(p));
  return gained;
}

export function netWorth(p: PlayerState, townValue: (id: string) => number): number {
  const gear = Object.values(p.equipment).reduce((a, id) => a + (id ? ITEMS[id]?.price ?? 0 : 0), 0);
  const inv = p.inventory.reduce((a, id) => a + Math.floor((ITEMS[id]?.price ?? 0) / 2), 0);
  const towns = p.townsOwned.reduce((a, t) => a + townValue(t), 0);
  return p.gold + gear + inv + towns + (p.level - 1) * 150;
}
