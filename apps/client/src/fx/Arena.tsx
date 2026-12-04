import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { once, onceFor } from '../render/cache';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Region } from '@rp/core';
import { timeline } from '../present/timeline';
import { particles } from './FxStage';
import { TABLE_Y } from '../board/diorama';
import { groundDetail, lipTexture, soilTexture } from '../board/terrainArt';
import { Table, TABLE_FOG } from '../render/Tabletop';

export const ARENA_R = 8.5;
const ARENA_X = 1.3;

export type Part = { geo: THREE.BufferGeometry; color: string; pos?: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; glow?: boolean };
export function mergeParts(parts: Part[]) {
  const e = new THREE.Euler();
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  const geos = parts.map((p) => {
    const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()).deleteAttribute('uv');
    m.compose(new THREE.Vector3(...(p.pos ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(e.set(...(p.rot ?? [0, 0, 0]))), new THREE.Vector3(...(p.scale ?? [1, 1, 1])));
    g.applyMatrix4(m);
    c.set(p.color);
    if (p.glow) c.multiplyScalar(2);
    const col = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < col.length; i += 3) col.set([c.r, c.g, c.b], i);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return g;
  });
  const out = mergeGeometries(geos)!;
  geos.forEach((g) => g.dispose());
  return out;
}

export const DECO_SOLID = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
export const DECO_GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });

export type Prop = { parts: Part[]; count: number; min: number; max: number; size: [number, number] };

export const G = {
  cone: new THREE.ConeGeometry(1, 1, 7),
  ball: new THREE.IcosahedronGeometry(1, 1),
  rock: new THREE.DodecahedronGeometry(1, 0),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 7),
  blade: new THREE.ConeGeometry(0.25, 1, 4),
  disc: new THREE.CircleGeometry(1, 9),
};

export const tuft = (c: string): Part[] => [
  { geo: G.blade, color: c, pos: [0, 0.5, 0], rot: [0, 0, 0.2] },
  { geo: G.blade, color: c, pos: [0.15, 0.4, 0.05], scale: [1, 0.8, 1], rot: [0, 0, -0.45] },
  { geo: G.blade, color: c, pos: [-0.15, 0.38, -0.05], scale: [1, 0.75, 1], rot: [0.2, 0, 0.5] },
];
export const roundTree = (leaf: string): Part[] => [
  { geo: G.cyl, color: '#6d4a2f', pos: [0, 0.6, 0], scale: [0.14, 1.2, 0.14] },
  { geo: G.ball, color: leaf, pos: [0, 1.55, 0], scale: [0.85, 0.8, 0.85] },
  { geo: G.ball, color: leaf, pos: [0.4, 1.25, 0.1], scale: [0.5, 0.48, 0.5] },
];
export const clusterTree = (a: string, b: string): Part[] => [
  { geo: G.cyl, color: '#5a3c26', pos: [0, 0.55, 0], scale: [0.13, 1.1, 0.13] },
  { geo: G.ball, color: a, pos: [0, 1.45, 0], scale: [0.72, 0.66, 0.72] },
  { geo: G.ball, color: b, pos: [0.42, 1.2, 0.18], scale: [0.5, 0.46, 0.5] },
  { geo: G.ball, color: b, pos: [-0.38, 1.18, -0.12], scale: [0.48, 0.44, 0.48] },
  { geo: G.ball, color: a, pos: [0.08, 1.88, -0.1], scale: [0.42, 0.4, 0.42] },
  { geo: G.ball, color: b, pos: [0.1, 1.15, -0.42], scale: [0.42, 0.4, 0.42] },
];

export const pine = (leaf: string, snow?: string): Part[] => [
  { geo: G.cyl, color: '#5b3d28', pos: [0, 0.35, 0], scale: [0.12, 0.7, 0.12] },
  { geo: G.cone, color: leaf, pos: [0, 1.0, 0], scale: [0.75, 1.1, 0.75] },
  { geo: G.cone, color: snow ?? leaf, pos: [0, 1.6, 0], scale: [0.52, 0.9, 0.52] },
];
export const rock = (c: string): Part[] => [{ geo: G.rock, color: c, pos: [0, 0.25, 0], scale: [1, 0.65, 0.85] }];
export const deadTree: Part[] = [
  { geo: G.cyl, color: '#2b2220', pos: [0, 0.8, 0], scale: [0.1, 1.6, 0.1], rot: [0, 0, 0.08] },
  { geo: G.cyl, color: '#2b2220', pos: [0.25, 1.3, 0], scale: [0.05, 0.7, 0.05], rot: [0, 0, -0.9] },
  { geo: G.cyl, color: '#2b2220', pos: [-0.2, 1.1, 0], scale: [0.05, 0.55, 0.05], rot: [0, 0, 0.8] },
];
export const cactus: Part[] = [
  { geo: G.cyl, color: '#4f9a4a', pos: [0, 0.6, 0], scale: [0.18, 1.2, 0.18] },
  { geo: G.ball, color: '#4f9a4a', pos: [0, 1.2, 0], scale: [0.18, 0.18, 0.18] },
  { geo: G.cyl, color: '#4f9a4a', pos: [0.24, 0.75, 0], scale: [0.11, 0.45, 0.11] },
  { geo: G.cyl, color: '#4f9a4a', pos: [-0.22, 0.6, 0], scale: [0.11, 0.35, 0.11] },
];
export const lava: Part[] = [{ geo: G.disc, color: '#ff6a1a', pos: [0, 0.015, 0], rot: [-Math.PI / 2, 0, 0], scale: [1, 0.45, 1], glow: true }];
export const shroom: Part[] = [
  { geo: G.cyl, color: '#f3e6cf', pos: [0, 0.15, 0], scale: [0.06, 0.3, 0.06] },
  { geo: G.ball, color: '#e0533d', pos: [0, 0.32, 0], scale: [0.2, 0.1, 0.2] },
];
export const flower = (c: string): Part[] => [
  { geo: G.cyl, color: '#3f8f3a', pos: [0, 0.12, 0], scale: [0.02, 0.24, 0.02] },
  { geo: G.ball, color: c, pos: [0, 0.26, 0], scale: [0.07, 0.05, 0.07] },
];

export const ARENA: Record<Region, { ground: string; floor: string; sky: [string, string, string]; fog: string; props: Prop[]; embers?: string }> = {
  grassland: {
    ground: '#7fbf5a',
    floor: '#b9a77a',
    sky: ['#fff4d6', '#9fd6ff', '#5aa0e0'],
    fog: '#cfe7f2',
    props: [
      { parts: tuft('#5e9e3e'), count: 140, min: 3.6, max: 22, size: [0.25, 0.45] },
      { parts: flower('#ffd23f'), count: 30, min: 3.4, max: 14, size: [0.8, 1.2] },
      { parts: clusterTree('#5aa443', '#3f8a35'), count: 22, min: 7, max: 26, size: [0.9, 1.5] },
      { parts: rock('#9c9a8f'), count: 14, min: 4, max: 20, size: [0.2, 0.6] },
    ],
  },
  forest: {
    ground: '#4f8f3f',
    floor: '#8a7350',
    sky: ['#e9f7d6', '#8fcf9a', '#2f6b4a'],
    fog: '#a9cfa6',
    props: [
      { parts: tuft('#3e7f2e'), count: 120, min: 3.6, max: 20, size: [0.25, 0.5] },
      { parts: shroom, count: 18, min: 3.5, max: 12, size: [0.8, 1.6] },
      { parts: pine('#2e7d32'), count: 34, min: 6, max: 26, size: [1, 1.8] },
      { parts: clusterTree('#3f8a3a', '#2c6a2e'), count: 16, min: 7, max: 26, size: [1, 1.6] },
    ],
  },
  mountain: {
    ground: '#9a9a86',
    floor: '#b8ab8e',
    sky: ['#f4f1e8', '#b9c8dc', '#6c7a99'],
    fog: '#c9cfd8',
    props: [
      { parts: rock('#7d7b72'), count: 40, min: 4, max: 24, size: [0.3, 1.4] },
      { parts: tuft('#7f8f55'), count: 40, min: 3.6, max: 18, size: [0.25, 0.4] },
      { parts: pine('#3f6b45'), count: 14, min: 8, max: 26, size: [1, 1.6] },
    ],
  },
  desert: {
    ground: '#e6c88a',
    floor: '#d9b674',
    sky: ['#fff2cf', '#ffc98a', '#e08a4a'],
    fog: '#f3dcb0',
    props: [
      { parts: cactus, count: 20, min: 5, max: 24, size: [0.8, 1.5] },
      { parts: rock('#c79a5f'), count: 30, min: 4, max: 24, size: [0.3, 1.1] },
      { parts: tuft('#b9a050'), count: 30, min: 3.6, max: 18, size: [0.2, 0.35] },
    ],
  },
  snow: {
    ground: '#eef4fb',
    floor: '#d5e2ee',
    sky: ['#ffffff', '#cfe4f7', '#7f9fc9'],
    fog: '#e6eef7',
    props: [
      { parts: pine('#2f5f48', '#f4f8fc'), count: 34, min: 6, max: 26, size: [1, 1.8] },
      { parts: rock('#b7c6d6'), count: 22, min: 4, max: 22, size: [0.3, 0.9] },
    ],
  },
  volcano: {
    ground: '#4a3b36',
    floor: '#6b5348',
    sky: ['#ffb36b', '#b3461e', '#2a0f12'],
    fog: '#5a2e24',
    embers: '#ff8a3d',
    props: [
      { parts: deadTree, count: 18, min: 5, max: 24, size: [0.9, 1.5] },
      { parts: rock('#3a302c'), count: 30, min: 4, max: 24, size: [0.3, 1.3] },
      { parts: lava, count: 14, min: 4.5, max: 20, size: [0.6, 1.4] },
      { parts: tuft('#6b5a3a'), count: 30, min: 3.6, max: 18, size: [0.2, 0.35] },
    ],
  },
};

function rng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function Scatter({ prop, seed }: { prop: Prop; seed: string }) {
  const solid = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  const geos = onceFor(prop, 'geos', () => {
    const s = prop.parts.filter((p) => !p.glow);
    const g = prop.parts.filter((p) => p.glow);
    return { solid: s.length ? mergeParts(s) : null, glow: g.length ? mergeParts(g) : null };
  });
  useLayoutEffect(() => {
    const r = rng(seed);
    const m = new THREE.Matrix4();
    const mats: THREE.Matrix4[] = [];
    for (let i = 0; i < prop.count; i++) {
      const a = r() * Math.PI * 2;
      const back = Math.sin(a) < 0;
      const raw = prop.min + Math.sqrt(r()) * (prop.max - prop.min) * (back ? 1 : 0.7);
      const lo = Math.min(prop.min * 0.9, ARENA_R - 2);
      const d = lo + ((raw - prop.min) / (prop.max - prop.min)) * (ARENA_R - 0.8 - lo);
      const s = prop.size[0] + r() * (prop.size[1] - prop.size[0]);
      const x = Math.cos(a) * d * 1.3;
      const z = Math.sin(a) * d - (back ? 0 : 0.5);
      const y = islandY(x, z);
      const spin = r() * Math.PI * 2;
      if (z > 2.5 && Math.abs(x) < 6) continue;
      mats.push(m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), spin), new THREE.Vector3(s, s, s)).clone());
    }
    for (const mesh of [solid.current, glow.current]) {
      if (!mesh) continue;
      mats.forEach((x, i) => mesh.setMatrixAt(i, x));
      mesh.count = mats.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [prop, seed, geos]);
  return (
    <>
      {geos.solid && <instancedMesh ref={solid} args={[geos.solid, DECO_SOLID, prop.count]} castShadow receiveShadow />}
      {geos.glow && <instancedMesh ref={glow} args={[geos.glow, DECO_GLOW, prop.count]} />}
    </>
  );
}

function Embers({ color }: { color: string }) {
  const acc = useRef(0);
  useFrame((_, delta) => {
    acc.current += Math.min(delta, 0.05) * timeline.scale * timeline.rate;
    while (acc.current > 0.12) {
      acc.current -= 0.12;
      particles.spawn(new THREE.Vector3((Math.random() - 0.5) * 14, 0.1, -Math.random() * 8 - 1), { count: 1, color, color2: '#ffe066', speed: 0.2, up: 0.6, grav: -0.2, life: 2.5, size: 0.7, drag: 0.2 });
    }
  });
  return null;
}

function noise(x: number, z: number) {
  return Math.sin(x * 0.31 + Math.sin(z * 0.17) * 2) * 0.5 + Math.sin(z * 0.27 + x * 0.11) * 0.35 + Math.sin((x + z) * 0.73) * 0.15;
}

function edgeAt(a: number) {
  return ARENA_R * (1 + Math.sin(a * 5 + 1.3) * 0.035 + Math.sin(a * 11 + 0.4) * 0.02 + Math.sin(a * 23) * 0.01);
}

function islandY(x: number, z: number) {
  const d = Math.hypot(x / ARENA_X, z);
  const n = noise(x, z);
  return (d > 4.5 ? n * 0.12 * Math.min(1, (d - 4.5) / 2) : 0) + (d > 5.5 ? Math.max(0, n) * 0.35 * ((d - 5.5) / 3) : 0);
}

function useIsland(color: string) {
  return once(`arena.island.${color}`, () => {
    const SEG = 120;
    const RINGS = 26;
    const base = new THREE.Color(color);
    const dark = base.clone().multiplyScalar(0.82);
    const light = base.clone().lerp(new THREE.Color('#fff6d0'), 0.15);
    const c = new THREE.Color();
    const pt = (k: number, j: number): [number, number, number] => {
      const a = (j / SEG) * Math.PI * 2;
      const r = (edgeAt(a) * k) / RINGS;
      const x = Math.cos(a) * r * ARENA_X;
      const z = Math.sin(a) * r;
      return [x, islandY(x, z), z];
    };
    const tint = (p: [number, number, number], k: number) => {
      const n = noise(p[0], p[2]);
      c.copy(dark).lerp(light, THREE.MathUtils.clamp(0.5 + n * 0.6 + Math.sin(p[0] * 1.7) * Math.sin(p[2] * 1.9) * 0.12, 0, 1));
      c.multiplyScalar(0.82 + 0.18 * Math.min(1, (RINGS - k) / 3 + 0.0001));
      return [c.r, c.g, c.b];
    };
    const pos: number[] = [];
    const col: number[] = [];
    const uv: number[] = [];
    const push = (p: [number, number, number], k: number) => {
      pos.push(...p);
      col.push(...tint(p, k));
      uv.push(p[0] / 3, p[2] / 3);
    };
    for (let k = 0; k < RINGS; k++)
      for (let j = 0; j < SEG; j++) {
        const a = pt(k, j);
        const b = pt(k, j + 1);
        const cc = pt(k + 1, j);
        const d = pt(k + 1, j + 1);
        push(a, k), push(d, k + 1), push(cc, k + 1);
        if (k > 0) push(a, k), push(b, k), push(d, k + 1);
      }
    const top = new THREE.BufferGeometry();
    top.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    top.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    top.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    top.computeVertexNormals();
    const per = Math.PI * 2 * ARENA_R * 1.15;
    const side = (y0: (p: [number, number, number]) => number, y1: (p: [number, number, number]) => number, v: (p: [number, number, number], top: boolean) => number, out = 0) => {
      const P: number[] = [];
      const U: number[] = [];
      for (let j = 0; j < SEG; j++) {
        const a = pt(RINGS, j);
        const b = pt(RINGS, j + 1);
        const grow = (p: [number, number, number]) => [p[0] * (1 + out), p[1], p[2] * (1 + out)] as [number, number, number];
        const A = grow(a);
        const B = grow(b);
        const ua = ((j / SEG) * per) / 3;
        const ub = (((j + 1) / SEG) * per) / 3;
        P.push(A[0], y0(a), A[2], B[0], y0(b), B[2], A[0], y1(a), A[2], B[0], y0(b), B[2], B[0], y1(b), B[2], A[0], y1(a), A[2]);
        U.push(ua, v(a, true), ub, v(b, true), ua, v(a, false), ub, v(b, true), ub, v(b, false), ua, v(a, false));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.computeVertexNormals();
      return g;
    };
    const wall = side((p) => p[1], () => TABLE_Y, (p, t) => (t ? 0 : (p[1] - TABLE_Y) / 2.2));
    const lip = side((p) => p[1] + 0.01, (p) => p[1] - 0.42, (_, t) => (t ? 1 : 0), 0.003);
    return { top, wall, lip, lipColor: dark.clone().multiplyScalar(0.92) };
  });
}

function useDirt(color: string) {
  return once(`arena.dirt.${color}`, () => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const ctx = cv.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 64);
    grad.addColorStop(0, color);
    grad.addColorStop(0.65, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
}

export function Arena({ region, seed }: { region: Region; seed: string }) {
  const cfg = ARENA[region];
  const island = useIsland(cfg.ground);
  const dirt = useDirt(cfg.floor);
  const mats = once(`arena.mats.${region}`, () => ({
    top: new THREE.MeshStandardMaterial({ vertexColors: true, map: groundDetail(), roughness: 0.95 }),
    wall: new THREE.MeshStandardMaterial({ map: soilTexture(), color: region === 'volcano' ? '#6a5a5a' : region === 'snow' ? '#d8e2ee' : region === 'desert' ? '#ffd9a8' : '#ffffff', roughness: 0.95, side: THREE.DoubleSide }),
    lip: new THREE.MeshStandardMaterial({ map: lipTexture(), color: island.lipColor, alphaTest: 0.5, roughness: 0.9, side: THREE.DoubleSide }),
  }));
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const prev = scene.fog;
    scene.fog = new THREE.Fog(TABLE_FOG, 16, 42);
    return () => {
      scene.fog = prev;
    };
  }, [scene]);
  return (
    <group>
      <Table />
      <mesh geometry={island.top} material={mats.top} receiveShadow />
      <mesh geometry={island.wall} material={mats.wall} receiveShadow />
      <mesh geometry={island.lip} material={mats.lip} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0.2]} receiveShadow scale={[1.5, 1, 1]}>
        <circleGeometry args={[2.9, 40]} />
        <meshStandardMaterial map={dirt} roughness={1} transparent depthWrite={false} opacity={0.75} />
      </mesh>
      {cfg.props.map((p, i) => (
        <Scatter key={`${region}${i}`} prop={p} seed={`${seed}:${i}`} />
      ))}
      {cfg.embers && <Embers color={cfg.embers} />}
    </group>
  );
}
