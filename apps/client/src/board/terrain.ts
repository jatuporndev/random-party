import * as THREE from 'three';
import type { BoardMap, BoardSpace, Region } from '@rp/core';

export const REGION_GROUND: Record<Region, string> = {
  grassland: '#8fd16a',
  forest: '#4f9a4a',
  mountain: '#a89a85',
  desert: '#ecd08a',
  snow: '#eef5fb',
  volcano: '#5b3a33',
};

const REGION_BASE: Record<Region, number> = {
  grassland: 0.05,
  forest: 0.12,
  desert: 0.1,
  mountain: 0.35,
  snow: 0.32,
  volcano: 0.22,
};

const REGION_BUMP: Record<Region, number> = {
  grassland: 0.5,
  forest: 0.7,
  desert: 0.6,
  mountain: 3.4,
  snow: 2.6,
  volcano: 1.4,
};

const REGIONS: Region[] = ['grassland', 'forest', 'mountain', 'desert', 'snow', 'volcano'];

export interface Terrain {
  height(x: number, z: number): number;
  weights(x: number, z: number): Record<Region, number>;
  clearance(x: number, z: number): number;
  island(x: number, z: number): number;
  edges: [BoardSpace, BoardSpace][];
  volcano: THREE.Vector3;
  size: [number, number];
}

function noise(x: number, z: number) {
  return (
    Math.sin(x * 0.37 + Math.sin(z * 0.21) * 2.1) * 0.45 +
    Math.sin(z * 0.43 + x * 0.17) * 0.3 +
    Math.sin((x - z) * 0.91) * 0.15 +
    Math.sin(x * 1.7 + z * 1.3) * 0.1
  );
}

function segDist(px: number, pz: number, a: BoardSpace, b: BoardSpace) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l));
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
}

const smooth = (a: number, b: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function makeTerrain(map: BoardMap): Terrain {
  const spaces = Object.values(map.spaces);
  const seen = new Set<string>();
  const edges: [BoardSpace, BoardSpace][] = [];
  for (const s of spaces)
    for (const l of s.links) {
      const k = [s.id, l].sort().join('|');
      if (seen.has(k)) continue;
      seen.add(k);
      edges.push([s, map.spaces[l]]);
    }
  let maxR = 0;
  let maxZ = 0;
  for (const s of spaces) {
    maxR = Math.max(maxR, Math.abs(s.x));
    maxZ = Math.max(maxZ, Math.abs(s.z));
  }
  const rx = Math.max(21, Math.min(maxR, 16) + 6);
  const rz = Math.max(16.5, Math.min(maxZ, 12) + 5);
  const boss = spaces.find((s) => s.type === 'boss');
  const volcano = boss ? new THREE.Vector3(boss.x * 1.08 + 1.6, 0, boss.z * 1.08 - 3.2) : new THREE.Vector3(14, 0, -12);
  const extra = spaces.filter((s) => Math.hypot(s.x / rx, s.z / rz) > 0.85);

  const island = (x: number, z: number) => {
    let e = Math.hypot(x / rx, z / rz);
    for (const s of extra) e = Math.min(e, Math.hypot((x - s.x) / 4.5, (z - s.z) / 4) * 0.8);
    e = Math.min(e, Math.hypot((x - volcano.x) / 5.5, (z - volcano.z) / 4.5) * 0.85);
    return 1 - smooth(0.9, 1.0, e + noise(x * 2, z * 2) * 0.015);
  };

  const weights = (x: number, z: number) => {
    const w = { grassland: 0.08, forest: 0, mountain: 0, desert: 0, snow: 0, volcano: 0 } as Record<Region, number>;
    for (const s of spaces) {
      const d2 = (s.x - x) ** 2 + (s.z - z) ** 2;
      w[s.region] += Math.exp(-d2 / (2 * 2.6 * 2.6));
    }
    const dv = Math.hypot(x - volcano.x, z - volcano.z);
    w.volcano += Math.exp(-(dv * dv) / (2 * 3.5 * 3.5)) * 1.5;
    let sum = 0;
    for (const r of REGIONS) sum += w[r];
    for (const r of REGIONS) w[r] /= sum;
    return w;
  };

  const clearance = (x: number, z: number) => {
    let d = Infinity;
    for (const s of spaces) d = Math.min(d, Math.hypot(s.x - x, s.z - z) - (s.type === 'town' || s.type === 'castle' || s.type === 'boss' ? 1.4 : 0.85));
    for (const [a, b] of edges) d = Math.min(d, segDist(x, z, a, b) - 0.3);
    return d;
  };

  const height = (x: number, z: number) => {
    const w = weights(x, z);
    let base = 0;
    let bump = 0;
    for (const r of REGIONS) {
      base += w[r] * REGION_BASE[r];
      bump += w[r] * REGION_BUMP[r];
    }
    const open = smooth(0.3, 3.2, clearance(x, z));
    const n = noise(x, z);
    const ridge = Math.pow(Math.max(0, 1 - Math.abs(noise(x * 0.8 + 3, z * 0.8 - 2))), 2.2);
    let h = base + open * bump * (0.35 + 0.65 * ridge) * (0.6 + n * 0.4) + n * 0.04;
    const dv = Math.hypot(x - volcano.x, (z - volcano.z) * 1.1);
    const cone = Math.max(0, 1 - dv / 4.2);
    const crater = dv < 0.9 ? (0.9 - dv) * 1.6 : 0;
    h += cone * cone * 4.8 * smooth(0, 1.2, clearance(x, z)) - crater;
    const m = island(x, z);
    return h * m + (1 - m) * -0.9;
  };

  return { height, weights, clearance, island, edges, volcano, size: [rx + 4, rz + 4] };
}

export function terrainGeometry(t: Terrain) {
  const [sx, sz] = t.size;
  const g = new THREE.PlaneGeometry(sx * 2, sz * 2, Math.round(sx * 3.4), Math.round(sz * 3.4));
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const tmp = new THREE.Color();
  const sand = new THREE.Color('#e8d3a0');
  const snow = new THREE.Color('#f7fbff');
  const rock = new THREE.Color('#8b8378');
  const lava = new THREE.Color('#ff6a1a');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const h = t.height(x, z);
    p.setY(i, h);
    const w = t.weights(x, z);
    c.setRGB(0, 0, 0);
    for (const r of Object.keys(w) as Region[]) c.add(tmp.set(REGION_GROUND[r]).multiplyScalar(w[r]));
    const n = noise(x * 3.1, z * 3.1);
    c.multiplyScalar(0.93 + n * 0.08);
    if (h > 1.2) c.lerp(rock, Math.min(1, (h - 1.2) / 1.2) * 0.6);
    if (h > 2.1 && w.volcano < 0.4) c.lerp(snow, Math.min(1, (h - 2.1) / 0.6));
    const shore = t.island(x, z);
    if (shore < 0.98) c.lerp(sand, Math.min(1, (0.98 - shore) * 8));
    const dv = Math.hypot(x - t.volcano.x, z - t.volcano.z);
    if (dv < 1.0) c.lerp(lava, 1 - dv);
    col.set([c.r, c.g, c.b], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const flat = g.toNonIndexed();
  g.dispose();
  flat.computeVertexNormals();
  return flat;
}

export function pathGeometry(t: Terrain, width = 0.42) {
  const pos: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color('#f3e2b8');
  const edge = new THREE.Color('#d9c08a');
  for (const [a, b] of t.edges) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(2, Math.ceil(len / 0.3));
    const dx = (b.x - a.x) / len;
    const dz = (b.z - a.z) / len;
    const px = -dz * width * 0.5;
    const pz = dx * width * 0.5;
    for (let i = 0; i < n; i++) {
      const s0 = i / n;
      const s1 = (i + 1) / n;
      const x0 = a.x + (b.x - a.x) * s0;
      const z0 = a.z + (b.z - a.z) * s0;
      const x1 = a.x + (b.x - a.x) * s1;
      const z1 = a.z + (b.z - a.z) * s1;
      const y = (x: number, z: number) => t.height(x, z) + 0.035;
      const quad = [
        [x0 - px, z0 - pz],
        [x0 + px, z0 + pz],
        [x1 + px, z1 + pz],
        [x1 - px, z1 - pz],
      ];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const [x, z] = quad[k];
        pos.push(x, y(x, z), z);
        const c = k === 1 || k === 2 ? edge : base;
        col.push(c.r, c.g, c.b);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const nrm = g.attributes.normal;
  if (nrm.count && nrm.getY(0) < 0) {
    const idx = g.attributes.position;
    for (let i = 0; i < idx.count; i += 3) {
      for (const attr of [g.attributes.position, g.attributes.color]) {
        const a = [attr.getX(i + 1), attr.getY(i + 1), attr.getZ(i + 1)];
        attr.setXYZ(i + 1, attr.getX(i + 2), attr.getY(i + 2), attr.getZ(i + 2));
        attr.setXYZ(i + 2, a[0], a[1], a[2]);
      }
    }
    g.computeVertexNormals();
  }
  return g;
}
