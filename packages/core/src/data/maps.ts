import type { BoardMap, BoardSpace, Region, SpaceType } from '../types';

export interface TownInfo {
  id: string;
  name: string;
  shop: 'starter' | 'mid' | 'late';
  innPrice: number;
  value: number;
}

export const TOWNS: Record<string, TownInfo> = {
  castle: { id: 'castle', name: 'Castle Cloverhart', shop: 'starter', innPrice: 0, value: 0 },
  meadowbrook: { id: 'meadowbrook', name: 'Meadowbrook', shop: 'starter', innPrice: 20, value: 400 },
  thornwick: { id: 'thornwick', name: 'Thornwick', shop: 'mid', innPrice: 40, value: 700 },
  frostholm: { id: 'frostholm', name: 'Frostholm', shop: 'mid', innPrice: 60, value: 900 },
  sunspire: { id: 'sunspire', name: 'Sunspire Bazaar', shop: 'late', innPrice: 80, value: 1100 },
};

function buildCloverhartIsles(): BoardMap {
  const spaces: Record<string, BoardSpace> = {};
  const add = (s: Omit<BoardSpace, 'links'>) => (spaces[s.id] = { ...s, links: [] });
  const link = (a: string, b: string) => {
    if (!spaces[a].links.includes(b)) spaces[a].links.push(b);
    if (!spaces[b].links.includes(a)) spaces[b].links.push(a);
  };

  const RING = 32;
  const RX = 15;
  const RZ = 11;
  const ringTypes: SpaceType[] = [
    'town', 'empty', 'monster', 'treasure', 'monster', 'event', 'empty', 'monster',
    'town', 'monster', 'trap', 'monster', 'event', 'monster', 'treasure', 'monster',
    'town', 'monster', 'event', 'monster', 'trap', 'monster', 'treasure', 'monster',
    'town', 'monster', 'event', 'monster', 'treasure', 'monster', 'empty', 'event',
  ];
  const regionOf = (i: number): Region => {
    if (i <= 5 || i >= 29) return 'grassland';
    if (i <= 12) return 'forest';
    if (i <= 15) return 'mountain';
    if (i <= 20) return 'snow';
    if (i <= 23) return 'volcano';
    return 'desert';
  };
  const townRef: Record<number, string> = { 0: 'meadowbrook', 8: 'thornwick', 16: 'frostholm', 24: 'sunspire' };

  const ringPos = (i: number, scale = 1) => {
    const t = Math.PI / 2 + (i * 2 * Math.PI) / RING;
    return { x: +(Math.cos(t) * RX * scale).toFixed(2), z: +(Math.sin(t) * RZ * scale).toFixed(2) };
  };

  for (let i = 0; i < RING; i++) {
    const p = ringPos(i);
    const ref = townRef[i];
    add({ id: `r${i}`, type: ringTypes[i], region: regionOf(i), ...p, ref, name: ref ? TOWNS[ref].name : undefined });
  }
  for (let i = 0; i < RING; i++) link(`r${i}`, `r${(i + 1) % RING}`);

  add({ id: 'castle', type: 'castle', region: 'grassland', x: 0, z: 0, ref: 'castle', name: TOWNS.castle.name });
  const spokeTypes: Record<number, SpaceType[]> = {
    0: ['empty', 'treasure'],
    8: ['monster', 'event'],
    16: ['monster', 'treasure'],
    24: ['event', 'monster'],
  };
  for (const end of [0, 8, 16, 24]) {
    const p = ringPos(end);
    let prev = 'castle';
    spokeTypes[end].forEach((type, k) => {
      const f = (k + 1) / 3;
      const id = `s${end}_${k}`;
      add({ id, type, region: k === 0 ? 'grassland' : regionOf(end), x: +(p.x * f).toFixed(2), z: +(p.z * f).toFixed(2) });
      link(prev, id);
      prev = id;
    });
    link(prev, `r${end}`);
  }

  let prev = 'r21';
  const spur: SpaceType[] = ['monster', 'monster', 'boss'];
  spur.forEach((type, k) => {
    const p = ringPos(21, 1.17 + k * 0.15);
    const id = `v${k}`;
    add({ id, type, region: 'volcano', ...p, ref: type === 'boss' ? 'cragmaw' : undefined, name: type === 'boss' ? "Cragmaw's Caldera" : undefined });
    link(prev, id);
    prev = id;
  });

  return { id: 'cloverhart', name: 'The Cloverhart Isles', start: 'castle', spaces };
}

export const MAPS: Record<string, BoardMap> = {
  cloverhart: buildCloverhartIsles(),
};
