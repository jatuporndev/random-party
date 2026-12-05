import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { once, onceFor } from '../render/cache';
import type { BoardMap, BoardSpace, Region } from '@rp/core';
import { DECO_GLOW, G, clusterTree, cactus, deadTree, flower, lava, mergeParts, pine, rock, shroom, tuft, type Part } from '../fx/Arena';
import { placeName, townName, useT } from '../i18n';
import { groundRamp, useMeshOutlines } from '../render/materials';
import type { Rig } from '../rig/build';
import { buildCastle, buildCave, buildTileProps, buildTown } from './landmarks';
import { makeTerrain, pathGeometry, type Terrain } from './terrain';
import { dioramaGeometry } from './diorama';
import { Table } from '../render/Tabletop';
import { groundDetail, lipTexture, pathDetail, soilTexture } from './terrainArt';

export const TILE_H = 0.16;

export const TILE_COLOR: Record<string, string> = {
  empty: '#f4ead5',
  monster: '#ff6b6b',
  treasure: '#ffd23f',
  town: '#4da3ff',
  castle: '#b388ff',
  shop: '#4da3ff',
  event: '#c56cf0',
  trap: '#6d6875',
  boss: '#e63946',
};

const TOWN_ROOF = ['#e74c3c', '#2e86de', '#16a085', '#f39c12', '#8e44ad'];

const cache = new Map<string, Terrain>();
export function terrainFor(map: BoardMap) {
  let t = cache.get(map.id);
  if (!t) {
    t = makeTerrain(map);
    cache.set(map.id, t);
  }
  return t;
}

export function tileTop(map: BoardMap, s: BoardSpace) {
  return terrainFor(map).height(s.x, s.z) + (isBig(s) ? 0.1 : TILE_H);
}

const isBig = (s: BoardSpace) => s.type === 'town' || s.type === 'castle' || s.type === 'boss';

function RigPrim({ rig, position, rotation = 0 }: { rig: Rig; position: [number, number, number]; rotation?: number }) {
  const outlines = useMeshOutlines();
  useEffect(() => {
    for (const h of rig.hulls) h.visible = outlines;
  }, [rig, outlines]);
  useEffect(() => () => rig.geometries.forEach((g) => g.dispose()), [rig]);
  return <primitive object={rig.root} position={position} rotation={[0, rotation, 0]} />;
}

const BOARD_SOLID = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });


function Tiles({ map, t }: { map: BoardMap; t: Terrain }) {
  const small = Object.values(map.spaces).filter((s) => !isBig(s));
  const body = useRef<THREE.InstancedMesh>(null!);
  const top = useRef<THREE.InstancedMesh>(null!);
  const geoBody = once('tile.body', () => new THREE.CylinderGeometry(0.62, 0.68, 0.24, 20));
  const geoTop = once('tile.top', () => new THREE.CylinderGeometry(0.46, 0.48, 0.05, 20));
  const matBody = once('tile.bodyMat', () => new THREE.MeshStandardMaterial({ color: '#cfc4b0', map: soilTexture(), roughness: 0.8, flatShading: true }));
  const matTop = once('tile.topMat', () => new THREE.MeshStandardMaterial({ roughness: 0.45, metalness: 0.1, emissive: '#ffffff', emissiveIntensity: 0.08 }));
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const c = new THREE.Color();
    small.forEach((s, i) => {
      const y = t.height(s.x, s.z);
      m.makeTranslation(s.x, y + TILE_H - 0.12, s.z);
      body.current.setMatrixAt(i, m);
      m.makeTranslation(s.x, y + TILE_H + 0.01, s.z);
      top.current.setMatrixAt(i, m);
      top.current.setColorAt(i, c.set(TILE_COLOR[s.type] ?? '#fff'));
    });
    body.current.instanceMatrix.needsUpdate = true;
    top.current.instanceMatrix.needsUpdate = true;
    if (top.current.instanceColor) top.current.instanceColor.needsUpdate = true;
  }, [map, t]);
  return (
    <>
      <instancedMesh ref={body} args={[geoBody, matBody, small.length]} castShadow receiveShadow />
      <instancedMesh ref={top} args={[geoTop, matTop, small.length]} receiveShadow />
    </>
  );
}

function Spinner({ at, kind }: { at: [number, number, number]; kind: 'event' | 'boss' }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.rotation.y = clock.elapsedTime * (kind === 'event' ? 1.2 : 0.6);
    ref.current.position.y = at[1] + Math.sin(clock.elapsedTime * 2 + at[0]) * 0.12;
  });
  return (
    <group ref={ref} position={at}>
      {kind === 'event' && (
        <mesh position={[0, 0.6, 0]}>
          <octahedronGeometry args={[0.22, 0]} />
          <meshToonMaterial color="#f8a5ff" emissive="#c56cf0" emissiveIntensity={1.6} toneMapped={false} gradientMap={groundRamp} />
        </mesh>
      )}
      {kind === 'boss' && (
        <mesh position={[0, 2.2, 0]}>
          <icosahedronGeometry args={[0.2, 0]} />
          <meshToonMaterial color="#ff9100" emissive="#ff3d00" emissiveIntensity={2.2} toneMapped={false} gradientMap={groundRamp} />
        </mesh>
      )}
    </group>
  );
}

type DecoSet = { parts: Part[]; transforms: THREE.Matrix4[] };

const DECO: Record<Region, { parts: Part[]; weight: number; size: [number, number] }[]> = {
  grassland: [
    { parts: tuft('#5e9e3e'), weight: 5, size: [0.25, 0.4] },
    { parts: flower('#ffd23f'), weight: 2, size: [0.9, 1.3] },
    { parts: clusterTree('#5aa443', '#3f8a35'), weight: 1.4, size: [0.4, 0.7] },
    { parts: rock('#9c9a8f'), weight: 0.8, size: [0.2, 0.45] },
  ],
  forest: [
    { parts: pine('#2e7d32'), weight: 3, size: [0.45, 0.85] },
    { parts: clusterTree('#3f8a3a', '#2c6a2e'), weight: 1.6, size: [0.45, 0.75] },
    { parts: shroom, weight: 1.2, size: [0.9, 1.4] },
    { parts: tuft('#3e7f2e'), weight: 3, size: [0.25, 0.4] },
  ],
  mountain: [
    { parts: rock('#7d7b72'), weight: 4, size: [0.3, 0.9] },
    { parts: pine('#3f6b45'), weight: 1.2, size: [0.45, 0.8] },
  ],
  desert: [
    { parts: cactus, weight: 2.5, size: [0.5, 0.9] },
    { parts: rock('#c79a5f'), weight: 2, size: [0.25, 0.7] },
    { parts: tuft('#b9a050'), weight: 1.5, size: [0.2, 0.3] },
  ],
  snow: [
    { parts: pine('#2f5f48', '#f4f8fc'), weight: 2.6, size: [0.45, 0.85] },
    { parts: rock('#b7c6d6'), weight: 1.5, size: [0.25, 0.6] },
  ],
  volcano: [
    { parts: deadTree, weight: 2, size: [0.55, 0.9] },
    { parts: rock('#3a302c'), weight: 3, size: [0.25, 0.8] },
    { parts: lava, weight: 1.2, size: [0.4, 0.9] },
  ],
};

function makeDeco(t: Terrain, seed = 1337): DecoSet[] {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const sets = new Map<Part[], DecoSet>();
  const [sx, sz] = t.size;
  for (let i = 0; i < 6000; i++) {
    const x = (r() * 2 - 1) * sx;
    const z = (r() * 2 - 1) * sz;
    if (t.island(x, z) < 0.97 || t.clearance(x, z) < 0.6) continue;
    if (Math.hypot(x - t.volcano.x, z - t.volcano.z) < 2.2) continue;
    const w = t.weights(x, z);
    let region: Region = 'grassland';
    let best = 0;
    for (const k of Object.keys(w) as Region[])
      if (w[k] > best) {
        best = w[k];
        region = k;
      }
    const opts = DECO[region];
    const total = opts.reduce((a, o) => a + o.weight, 0);
    let pick = r() * total * 1.6;
    const o = opts.find((x) => (pick -= x.weight) < 0);
    if (!o) continue;
    const h = t.height(x, z);
    if (h > 2.6) continue;
    const size = o.size[0] + r() * (o.size[1] - o.size[0]);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, h - 0.02, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28), new THREE.Vector3(size, size, size));
    const set = sets.get(o.parts) ?? { parts: o.parts, transforms: [] };
    set.transforms.push(m);
    sets.set(o.parts, set);
  }
  return [...sets.values()];
}

function DecoMesh({ set }: { set: DecoSet }) {
  const solid = useRef<THREE.InstancedMesh>(null);
  const glow = useRef<THREE.InstancedMesh>(null);
  const geos = onceFor(set, 'geos', () => {
    const s = set.parts.filter((p) => !p.glow);
    const g = set.parts.filter((p) => p.glow);
    return { solid: s.length ? mergeParts(s) : null, glow: g.length ? mergeParts(g) : null, shadow: s.some((p) => p.geo !== G.blade) };
  });
  useLayoutEffect(() => {
    for (const mesh of [solid.current, glow.current]) {
      if (!mesh) continue;
      set.transforms.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }, [set, geos]);
  useEffect(() => () => [geos.solid, geos.glow].forEach((g) => g?.dispose()), [geos]);
  return (
    <>
      {geos.solid && <instancedMesh ref={solid} args={[geos.solid, BOARD_SOLID, set.transforms.length]} castShadow={geos.shadow} receiveShadow />}
      {geos.glow && <instancedMesh ref={glow} args={[geos.glow, DECO_GLOW, set.transforms.length]} />}
    </>
  );
}


const MAT = {
  get top() {
    return once('mat.top', () => new THREE.MeshLambertMaterial({ vertexColors: true, map: groundDetail(), flatShading: true }));
  },
  get wall() {
    return once('mat.wall', () => new THREE.MeshLambertMaterial({ vertexColors: true, map: soilTexture(), side: THREE.DoubleSide }));
  },
  get lip() {
    return once('mat.lip', () => new THREE.MeshLambertMaterial({ vertexColors: true, map: lipTexture(), alphaTest: 0.5, side: THREE.DoubleSide }));
  },
  get path() {
    return once('mat.path', () => new THREE.MeshLambertMaterial({ vertexColors: true, map: pathDetail() }));
  },
};

export function BoardWorld({ map, labels }: { map: BoardMap; labels: boolean }) {
  useT();
  const t = terrainFor(map);
  const dio = onceFor(t, 'diorama', () => dioramaGeometry(t));
  const paths = onceFor(t, 'paths', () => pathGeometry(t));
  const deco = onceFor(t, 'deco', () => makeDeco(t));
  const spaces = Object.values(map.spaces);
  const towns = spaces.filter((s) => s.type === 'town');
  const castle = spaces.find((s) => s.type === 'castle');
  const boss = spaces.find((s) => s.type === 'boss');
  const rigs = useMemo(
    () => ({
      towns: towns.map((s, i) => buildTown(TOWN_ROOF[i % TOWN_ROOF.length], 7 + i, 0)),
      castle: buildCastle(),
      cave: buildCave(),
      props: buildTileProps(spaces.filter((s) => !isBig(s)).map((s) => ({ type: s.type, x: s.x, y: t.height(s.x, s.z) + TILE_H, z: s.z }))),
    }),
    [map, t],
  );

  return (
    <group>
      <Table />
      <mesh geometry={dio.top} material={MAT.top} receiveShadow />
      <mesh geometry={dio.wall} material={MAT.wall} />
      <mesh geometry={dio.lip} material={MAT.lip} />
      <mesh geometry={paths} material={MAT.path} receiveShadow />
      <Tiles map={map} t={t} />
      <RigPrim rig={rigs.props} position={[0, 0, 0]} />
      {towns.map((s, i) => (
        <RigPrim key={s.id} rig={rigs.towns[i]} position={[s.x, t.height(s.x, s.z), s.z]} />
      ))}
      {castle && <RigPrim rig={rigs.castle} position={[castle.x, t.height(castle.x, castle.z), castle.z]} />}
      {boss && <RigPrim rig={rigs.cave} position={[boss.x, t.height(boss.x, boss.z), boss.z]} rotation={Math.atan2(-boss.x, -boss.z)} />}
      {spaces
        .filter((s) => s.type === 'event' || s.type === 'boss')
        .map((s) => (
          <Spinner key={s.id} at={[s.x, t.height(s.x, s.z) + TILE_H, s.z]} kind={s.type as 'event' | 'boss'} />
        ))}
      {deco.map((d, i) => (
        <DecoMesh key={i} set={d} />
      ))}
      {labels &&
        spaces
          .filter((s) => s.name)
          .map((s) => (
            <TileLabel key={`l${s.id}`} at={[s.x, t.height(s.x, s.z) + (s.type === 'castle' ? 3 : 2), s.z]} text={s.ref && s.type !== 'boss' ? townName(s.ref) : placeName(s.name!)} />
          ))}
    </group>
  );
}

const _p = new THREE.Vector3();

function TileLabel({ at, text }: { at: [number, number, number]; text: string }) {
  const el = useRef<HTMLDivElement>(null);
  useFrame(({ camera, size }) => {
    if (!el.current) return;
    _p.set(...at).project(camera);
    const y = (1 - _p.y) * 0.5 * size.height;
    const x = (_p.x + 1) * 0.5 * size.width;
    const d = camera.position.distanceTo(_p.set(...at));
    const show = y > 150 && y < size.height - 60 && x > 60 && x < size.width - 60 && d < 30;
    el.current.style.opacity = show ? '1' : '0';
  });
  return (
    <Html position={at} center zIndexRange={[10, 0]} style={{ pointerEvents: 'none' }}>
      <div ref={el} className="tile-label">
        {text}
      </div>
    </Html>
  );
}
