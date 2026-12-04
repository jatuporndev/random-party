import * as THREE from 'three';
import type { Region } from '@rp/core';
import type { Terrain } from './terrain';
import { groundColor } from './terrain';

export const TABLE_Y = -2.2;
const CUT = 0.6;
const LIP = 0.42;

const SOIL_TINT: Record<Region, string> = {
  grassland: '#ffffff',
  forest: '#e8ddd0',
  mountain: '#c9c4c0',
  desert: '#ffd9a8',
  snow: '#d8e2ee',
  volcano: '#7a6a6a',
};

export interface Diorama {
  top: THREE.BufferGeometry;
  wall: THREE.BufferGeometry;
  lip: THREE.BufferGeometry;
}

function toContour(t: Terrain, x: number, z: number): [number, number] {
  for (let k = 0; k < 6; k++) {
    const m = t.island(x, z);
    const e = 0.05;
    const gx = (t.island(x + e, z) - t.island(x - e, z)) / (2 * e);
    const gz = (t.island(x, z + e) - t.island(x, z - e)) / (2 * e);
    const g2 = gx * gx + gz * gz;
    if (g2 < 1e-6) break;
    const step = (m - CUT) / g2;
    x -= gx * Math.min(step, 0.4 / Math.sqrt(g2));
    z -= gz * Math.min(step, 0.4 / Math.sqrt(g2));
    if (Math.abs(m - CUT) < 0.01) break;
  }
  return [x, z];
}

export function dioramaGeometry(t: Terrain): Diorama {
  const [sx, sz] = t.size;
  const nx = Math.round(sx * 2 * 2.6);
  const nz = Math.round(sz * 2 * 2.6);
  const vx: number[] = [];
  const vz: number[] = [];
  const inside: boolean[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = -sx + (i / nx) * sx * 2;
      const z = -sz + (j / nz) * sz * 2;
      vx.push(x);
      vz.push(z);
      inside.push(t.island(x, z) >= CUT);
    }
  const id = (i: number, j: number) => j * (nx + 1) + i;
  const tris: [number, number, number][] = [];
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = id(i, j);
      const b = id(i + 1, j);
      const c = id(i, j + 1);
      const d = id(i + 1, j + 1);
      for (const tr of [
        [a, c, b],
        [b, c, d],
      ] as [number, number, number][])
        if (inside[tr[0]] && inside[tr[1]] && inside[tr[2]]) tris.push(tr);
    }
  const edgeCount = new Map<string, { a: number; b: number; o: number; n: number }>();
  for (const [a, b, c] of tris)
    for (const [p, q, o] of [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ]) {
      const k = p < q ? `${p}:${q}` : `${q}:${p}`;
      const e = edgeCount.get(k);
      if (e) e.n++;
      else edgeCount.set(k, { a: p, b: q, o, n: 1 });
    }
  const boundary = [...edgeCount.values()].filter((e) => e.n === 1);
  const onEdge = new Set<number>();
  for (const e of boundary) {
    onEdge.add(e.a);
    onEdge.add(e.b);
  }
  for (const v of onEdge) [vx[v], vz[v]] = toContour(t, vx[v], vz[v]);

  const vy = vx.map((x, i) => t.height(x, vz[i]));
  const col = new THREE.Color();
  const rim = (x: number, z: number) => Math.min(1, Math.max(0, (t.island(x, z) - CUT) / 0.3));
  const topPos: number[] = [];
  const topCol: number[] = [];
  const topUv: number[] = [];
  for (const tr of tris)
    for (const v of tr) {
      topPos.push(vx[v], vy[v], vz[v]);
      groundColor(t, vx[v], vz[v], vy[v], col);
      col.multiplyScalar(0.8 + 0.2 * rim(vx[v], vz[v]));
      topCol.push(col.r, col.g, col.b);
      topUv.push(vx[v] / 3, vz[v] / 3);
    }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  top.setAttribute('color', new THREE.Float32BufferAttribute(topCol, 3));
  top.setAttribute('uv', new THREE.Float32BufferAttribute(topUv, 2));
  top.computeVertexNormals();

  const [rx, rz] = [sx - 4, sz - 4];
  const per = Math.PI * (rx + rz);
  const uOf = (x: number, z: number) => ((Math.atan2(z / rz, x / rx) / (Math.PI * 2)) * per) / 3;
  const span = per / 3;
  const wallPos: number[] = [];
  const wallCol: number[] = [];
  const wallUv: number[] = [];
  const lipPos: number[] = [];
  const lipCol: number[] = [];
  const lipUv: number[] = [];
  const tint = new THREE.Color();
  const tmp = new THREE.Color();
  const soilTint = (x: number, z: number) => {
    const w = t.weights(x, z);
    tint.setRGB(0, 0, 0);
    for (const r of Object.keys(w) as Region[]) tint.add(tmp.set(SOIL_TINT[r]).multiplyScalar(w[r]));
    return tint;
  };
  for (const e of boundary) {
    let a = e.a;
    let b = e.b;
    const mx = (vx[a] + vx[b]) / 2 - vx[e.o];
    const mz = (vz[a] + vz[b]) / 2 - vz[e.o];
    const ex = vx[b] - vx[a];
    const ez = vz[b] - vz[a];
    if (ez * mx - ex * mz > 0) [a, b] = [b, a];
    let ua = uOf(vx[a], vz[a]);
    let ub = uOf(vx[b], vz[b]);
    if (ub - ua > span / 2) ub -= span;
    if (ua - ub > span / 2) ua -= span;
    const nlen = Math.hypot(mx, mz) || 1;
    const ox = (mx / nlen) * 0.02;
    const oz = (mz / nlen) * 0.02;
    const quad = (pos: number[], uv: number[], cols: number[], y0a: number, y0b: number, y1a: number, y1b: number, v0: number, v1a: number, v1b: number, ca: THREE.Color, cb: THREE.Color, off: number) => {
      const A = [vx[a] + ox * off, y0a, vz[a] + oz * off];
      const B = [vx[b] + ox * off, y0b, vz[b] + oz * off];
      const C = [vx[b] + ox * off, y1b, vz[b] + oz * off];
      const D = [vx[a] + ox * off, y1a, vz[a] + oz * off];
      pos.push(...A, ...D, ...B, ...B, ...D, ...C);
      uv.push(ua, v0, ua, v1a, ub, v0, ub, v0, ua, v1a, ub, v1b);
      cols.push(ca.r, ca.g, ca.b, ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cb.r, cb.g, cb.b, ca.r, ca.g, ca.b, cb.r, cb.g, cb.b);
    };
    const ta = soilTint(vx[a], vz[a]).clone();
    const tb = soilTint(vx[b], vz[b]).clone();
    quad(wallPos, wallUv, wallCol, vy[a], vy[b], TABLE_Y, TABLE_Y, 0, (vy[a] - TABLE_Y) / 2.2, (vy[b] - TABLE_Y) / 2.2, ta, tb, 0);
    const ga = groundColor(t, vx[a], vz[a], vy[a], new THREE.Color()).multiplyScalar(0.85);
    const gb = groundColor(t, vx[b], vz[b], vy[b], new THREE.Color()).multiplyScalar(0.85);
    quad(lipPos, lipUv, lipCol, vy[a] + 0.01, vy[b] + 0.01, vy[a] - LIP, vy[b] - LIP, 1, 0, 0, ga, gb, 1);
  }
  const mk = (pos: number[], cols: number[], uv: number[]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  return { top, wall: mk(wallPos, wallCol, wallUv), lip: mk(lipPos, lipCol, lipUv) };
}
