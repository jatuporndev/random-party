import { Html, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { MAPS, awaiting, battleOf, playerById, type BoardMap, type BoardSpace, type GameState, type Region } from '@rp/core';
import { sfx } from '../audio';
import { BoardLights } from '../render/Lighting';
import { glowColor, groundRamp } from '../render/materials';
import { CloudShadows, Clouds, SKY_HORIZON, SkyDome, Water } from '../render/Sky';
import { useStore } from '../store';
import { HeroFigure, type FigureAnim } from './Figures';

const REGION_GROUND: Record<Region, string> = {
  grassland: '#8fd16a',
  forest: '#4f9a4a',
  mountain: '#a89a85',
  desert: '#ecd08a',
  snow: '#eef5fb',
  volcano: '#6b3b33',
};

const GRASS_TOP = 0.03;
const VOLCANO_BASE_TOP = 0.05;
const REGION_TOP: Record<Region, number> = {
  grassland: GRASS_TOP,
  forest: 0.07,
  desert: 0.09,
  mountain: 0.11,
  snow: 0.13,
  volcano: 0.15,
};
const REGION_DISC = 0.02;
const PATH_TOP = 0.17;
const TILE_Y = 0.12;
const TILE_TOP = TILE_Y + 0.09;
const PAWN_Y = TILE_TOP + 0.01;

const TILE_COLOR: Record<string, string> = {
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

const grad = groundRamp;

function T({ color, emissive, glow }: { color: string; emissive?: string; glow?: number }) {
  return <meshToonMaterial color={color} gradientMap={grad} emissive={glow ? emissive ?? color : '#000'} emissiveIntensity={glow ?? 0} toneMapped={!glow} />;
}

const BoardActive = createContext(true);

function rand(seed: number) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

export function BoardScene({ active }: { active: boolean }) {
  const shown = useStore((s) => s.shown);
  const [camera, setCamera] = useState<THREE.PerspectiveCamera | null>(null);
  if (!shown) return null;
  const map = MAPS[shown.settings.mapId];
  return (
    <BoardActive.Provider value={active}>
      <PerspectiveCamera ref={setCamera} makeDefault={active} position={[0, 16, 15]} fov={40} near={1} far={120} />
      {active && <fog attach="fog" args={[SKY_HORIZON, 40, 95]} />}
      <group visible={active}>
        <SkyDome />
        <BoardLights />
        <Clouds />
        <CloudShadows />
        <World map={map} />
        <Pawns map={map} />
        <Destinations map={map} />
      </group>
      {camera && <CameraRig map={map} camera={camera} enabled={active} />}
    </BoardActive.Provider>
  );
}

function World({ map }: { map: BoardMap }) {
  const spaces = Object.values(map.spaces);
  const edges = useMemo(() => {
    const seen = new Set<string>();
    const out: [BoardSpace, BoardSpace][] = [];
    for (const s of spaces)
      for (const l of s.links) {
        const k = [s.id, l].sort().join('|');
        if (seen.has(k)) continue;
        seen.add(k);
        out.push([s, map.spaces[l]]);
      }
    return out;
  }, [map]);
  const deco = useMemo(() => makeDeco(map), [map]);
  return (
    <group>
      <Water island={[21, 16.5]} />
      <mesh position={[0, -0.35, 0]} scale={[21, 1, 16.5]} receiveShadow>
        <cylinderGeometry args={[1, 1.04, 0.7, 64]} />
        <meshToonMaterial color="#e8d3a0" gradientMap={grad} />
      </mesh>
      <mesh position={[0, GRASS_TOP - 0.05, 0]} scale={[20, 1, 15.6]} receiveShadow>
        <cylinderGeometry args={[1, 1, 0.1, 64]} />
        <meshToonMaterial color={REGION_GROUND.grassland} gradientMap={grad} />
      </mesh>
      <mesh position={[14.2, VOLCANO_BASE_TOP - 0.05, -12]} scale={[5.5, 1, 4.5]} receiveShadow>
        <cylinderGeometry args={[1, 1.05, 0.1, 40]} />
        <meshToonMaterial color={REGION_GROUND.volcano} gradientMap={grad} />
      </mesh>
      {spaces
        .filter((s) => s.region !== 'grassland')
        .map((s) => (
          <mesh key={`g${s.id}`} position={[s.x * 1.04, REGION_TOP[s.region] - REGION_DISC / 2, s.z * 1.04]} receiveShadow>
            <cylinderGeometry args={[2.6, 2.6, REGION_DISC, 24]} />
            <meshToonMaterial color={REGION_GROUND[s.region]} gradientMap={grad} />
          </mesh>
        ))}
      {edges.map(([a, b]) => {
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz);
        return (
          <mesh key={`${a.id}-${b.id}`} position={[(a.x + b.x) / 2, PATH_TOP - 0.02, (a.z + b.z) / 2]} rotation={[0, -Math.atan2(dz, dx), 0]} receiveShadow>
            <boxGeometry args={[len, 0.04, 0.34]} />
            <meshToonMaterial color="#f7e7c1" gradientMap={grad} />
          </mesh>
        );
      })}
      {spaces.map((s) => (
        <Tile key={s.id} space={s} />
      ))}
      {deco}
    </group>
  );
}

function Tile({ space }: { space: BoardSpace }) {
  const active = useContext(BoardActive);
  const color = TILE_COLOR[space.type];
  const big = space.type === 'town' || space.type === 'castle' || space.type === 'boss';
  return (
    <group position={[space.x, TILE_Y, space.z]}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[big ? 0.95 : 0.62, big ? 1.0 : 0.66, 0.18, big ? 8 : 24]} />
        <T color={color} />
      </mesh>
      <mesh position={[0, 0.115, 0]}>
        <cylinderGeometry args={[big ? 0.78 : 0.48, big ? 0.78 : 0.48, 0.01, big ? 8 : 24]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.25} />
      </mesh>
      <TileProp space={space} />
      {space.name && active && (
        <Html position={[0, space.type === 'castle' ? 2.6 : 1.9, 0]} center distanceFactor={18} zIndexRange={[10, 0]}>
          <div className="tile-label">{space.name}</div>
        </Html>
      )}
    </group>
  );
}

function Spin({ children, speed = 1, bob = 0.1 }: { children: ReactNode; speed?: number; bob?: number }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.rotation.y = clock.elapsedTime * speed;
    ref.current.position.y = Math.sin(clock.elapsedTime * 2) * bob;
  });
  return <group ref={ref}>{children}</group>;
}

function House({ color, x = 0, z = 0, s = 1 }: { color: string; x?: number; z?: number; s?: number }) {
  return (
    <group position={[x, 0.1, z]} scale={s}>
      <mesh position={[0, 0.25, 0]} castShadow>
        <boxGeometry args={[0.45, 0.45, 0.45]} />
        <T color="#fff3e0" />
      </mesh>
      <mesh position={[0, 0.62, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
        <coneGeometry args={[0.42, 0.35, 4]} />
        <T color={color} />
      </mesh>
      <mesh position={[0, 0.15, 0.23]}>
        <boxGeometry args={[0.12, 0.22, 0.01]} />
        <meshBasicMaterial color="#6d4c41" />
      </mesh>
    </group>
  );
}

function TileProp({ space }: { space: BoardSpace }) {
  switch (space.type) {
    case 'town':
      return (
        <group>
          <House color="#e74c3c" x={-0.3} z={0.1} />
          <House color="#3498db" x={0.32} z={-0.15} s={1.15} />
          <House color="#f39c12" x={0.05} z={-0.45} s={0.8} />
        </group>
      );
    case 'castle':
      return (
        <group position={[0, 0.1, 0]}>
          <mesh position={[0, 0.55, 0]} castShadow>
            <boxGeometry args={[0.9, 1.1, 0.7]} />
            <T color="#f5f0ff" />
          </mesh>
          {[[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]].map(([x, z], i) => (
            <group key={i} position={[x, 0, z]}>
              <mesh position={[0, 0.7, 0]} castShadow>
                <cylinderGeometry args={[0.2, 0.22, 1.4, 12]} />
                <T color="#ede7f6" />
              </mesh>
              <mesh position={[0, 1.6, 0]} castShadow>
                <coneGeometry args={[0.28, 0.5, 12]} />
                <T color="#7e57c2" />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.25, 0.36]}>
            <boxGeometry args={[0.3, 0.5, 0.02]} />
            <meshBasicMaterial color="#5d4037" />
          </mesh>
          <mesh position={[0, 2.0, 0]}>
            <boxGeometry args={[0.02, 0.5, 0.02]} />
            <meshBasicMaterial color="#555" />
          </mesh>
          <mesh position={[0.15, 2.15, 0]}>
            <boxGeometry args={[0.28, 0.16, 0.01]} />
            <meshBasicMaterial color="#ffd23f" />
          </mesh>
        </group>
      );
    case 'monster':
      return (
        <group position={[0, 0.2, 0]}>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[0, 0.3, 0]} rotation={[0, 0, s * 0.7]} castShadow>
              <boxGeometry args={[0.07, 0.6, 0.03]} />
              <T color="#eceff1" />
            </mesh>
          ))}
        </group>
      );
    case 'treasure':
      return (
        <Spin speed={0.6} bob={0.05}>
          <group position={[0, 0.32, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.45, 0.28, 0.3]} />
              <T color="#a0522d" />
            </mesh>
            <mesh position={[0, 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.15, 0.15, 0.45, 12, 1, false, 0, Math.PI]} />
              <T color="#b5651d" />
            </mesh>
            <mesh position={[0, 0.05, 0.16]}>
              <boxGeometry args={[0.08, 0.1, 0.02]} />
              <meshBasicMaterial color="#ffd23f" />
            </mesh>
          </group>
        </Spin>
      );
    case 'event':
      return (
        <Spin speed={1.2} bob={0.12}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <octahedronGeometry args={[0.22, 0]} />
            <T color="#f8a5ff" emissive="#c56cf0" glow={2.6} />
          </mesh>
        </Spin>
      );
    case 'trap':
      return (
        <group position={[0, 0.1, 0]}>
          {[[-0.18, -0.1], [0.18, -0.1], [0, 0.18], [0, -0.3], [0.3, 0.15], [-0.3, 0.15]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.12, z]} castShadow>
              <coneGeometry args={[0.07, 0.25, 6]} />
              <T color="#cfd8dc" />
            </mesh>
          ))}
        </group>
      );
    case 'boss':
      return (
        <group position={[0, 0.1, 0]}>
          <mesh position={[0, 0.7, 0]} castShadow>
            <coneGeometry args={[0.9, 1.4, 7]} />
            <T color="#4e342e" />
          </mesh>
          <mesh position={[0, 1.42, 0]}>
            <cylinderGeometry args={[0.28, 0.28, 0.05, 12]} />
            <meshBasicMaterial color={glowColor('#ff6d00', 3)} toneMapped={false} />
          </mesh>
          <Spin speed={0.5} bob={0.15}>
            <mesh position={[0, 2.0, 0]}>
              <icosahedronGeometry args={[0.18, 0]} />
              <T color="#ff9100" emissive="#ff3d00" glow={3} />
            </mesh>
          </Spin>
          <pointLight position={[0, 1.7, 0]} color="#ff6d00" intensity={4} distance={5} />
        </group>
      );
    default:
      return null;
  }
}

function makeDeco(map: BoardMap) {
  const r = rand(1337);
  const spaces = Object.values(map.spaces);
  const items: ReactNode[] = [];
  const tooClose = (x: number, z: number) => spaces.some((s) => Math.hypot(s.x - x, s.z - z) < 1.25);
  for (let i = 0; i < 520 && items.length < 230; i++) {
    const a = r() * Math.PI * 2;
    const rad = Math.sqrt(r());
    let x = Math.cos(a) * 19.5 * rad;
    let z = Math.sin(a) * 15 * rad;
    if (i % 9 === 0) {
      x = 11 + r() * 7;
      z = -9 - r() * 6.5;
    }
    if (tooClose(x, z)) continue;
    let nearest = spaces[0];
    let d = Infinity;
    for (const s of spaces) {
      const dd = Math.hypot(s.x - x, s.z - z);
      if (dd < d) {
        d = dd;
        nearest = s;
      }
    }
    const region = d < 5 ? nearest.region : 'grassland';
    const s = 0.7 + r() * 0.7;
    items.push(<Deco key={i} region={region} x={x} z={z} s={s} v={r()} />);
  }
  return items;
}

function Deco({ region, x, z, s, v }: { region: Region; x: number; z: number; s: number; v: number }) {
  const y = REGION_TOP[region];
  const pos: [number, number, number] = [x, y, z];
  switch (region) {
    case 'forest':
    case 'grassland':
      if (region === 'grassland' && v < 0.45)
        return (
          <group position={pos} scale={s * 0.8}>
            <mesh position={[0, 0.2, 0]} castShadow>
              <sphereGeometry args={[0.3, 10, 8]} />
              <T color="#6cc04a" />
            </mesh>
            {v < 0.2 && (
              <mesh position={[0.15, 0.45, 0.1]}>
                <sphereGeometry args={[0.07, 6, 6]} />
                <meshBasicMaterial color="#ff6b9d" />
              </mesh>
            )}
          </group>
        );
      return (
        <group position={pos} scale={s}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.1, 0.5, 6]} />
            <T color="#7b5233" />
          </mesh>
          {v > 0.5 ? (
            <mesh position={[0, 0.8, 0]} castShadow>
              <sphereGeometry args={[0.45, 10, 8]} />
              <T color={region === 'forest' ? '#2e7d32' : '#43a047'} />
            </mesh>
          ) : (
            <>
              <mesh position={[0, 0.75, 0]} castShadow>
                <coneGeometry args={[0.45, 0.8, 8]} />
                <T color={region === 'forest' ? '#1b5e20' : '#388e3c'} />
              </mesh>
              <mesh position={[0, 1.1, 0]} castShadow>
                <coneGeometry args={[0.32, 0.6, 8]} />
                <T color={region === 'forest' ? '#2e7d32' : '#43a047'} />
              </mesh>
            </>
          )}
        </group>
      );
    case 'mountain':
      return (
        <group position={pos} scale={s * 1.3}>
          <mesh position={[0, 0.6, 0]} castShadow>
            <coneGeometry args={[0.8, 1.3, 6]} />
            <T color={v > 0.5 ? '#8d8172' : '#9e9081'} />
          </mesh>
          <mesh position={[0, 1.08, 0]}>
            <coneGeometry args={[0.31, 0.36, 6]} />
            <T color="#ffffff" />
          </mesh>
        </group>
      );
    case 'snow':
      return (
        <group position={pos} scale={s}>
          <mesh position={[0, 0.2, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.08, 0.4, 6]} />
            <T color="#6d4c41" />
          </mesh>
          <mesh position={[0, 0.7, 0]} castShadow>
            <coneGeometry args={[0.42, 0.9, 8]} />
            <T color="#2e6b4f" />
          </mesh>
          <mesh position={[0, 0.95, 0]}>
            <coneGeometry args={[0.25, 0.4, 8]} />
            <T color="#ffffff" />
          </mesh>
        </group>
      );
    case 'desert':
      return v > 0.4 ? (
        <group position={pos} scale={s}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <capsuleGeometry args={[0.12, 0.55, 4, 8]} />
            <T color="#5c9e3c" />
          </mesh>
          <mesh position={[0.18, 0.5, 0]} rotation={[0, 0, -0.9]}>
            <capsuleGeometry args={[0.07, 0.2, 4, 8]} />
            <T color="#5c9e3c" />
          </mesh>
        </group>
      ) : (
        <mesh position={[x, y, z]} scale={[s * 1.4, s * 0.35, s]} castShadow>
          <sphereGeometry args={[0.5, 10, 8]} />
          <T color="#e0b868" />
        </mesh>
      );
    case 'volcano':
      return (
        <group position={pos} scale={s}>
          <mesh position={[0, 0.25, 0]} castShadow>
            <dodecahedronGeometry args={[0.35, 0]} />
            <T color="#3e2723" />
          </mesh>
          {v > 0.6 && (
            <mesh position={[0.2, 0.05, 0.2]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.3, 12]} />
              <meshBasicMaterial color={glowColor('#ff6d00', 3)} toneMapped={false} />
            </mesh>
          )}
        </group>
      );
  }
}

function slotOffset(index: number, count: number): [number, number] {
  if (count <= 1) return [0, 0];
  const a = (index / count) * Math.PI * 2 + Math.PI / 4;
  return [Math.cos(a) * 0.42, Math.sin(a) * 0.42];
}

export function pawnWorldPos(shown: GameState, map: BoardMap, playerId: string, now: number): THREE.Vector3 {
  const move = useStore.getState().move;
  const p = playerById(shown, playerId)!;
  if (move && move.playerId === playerId) {
    const chain = [move.from, ...move.path];
    const t = (now - move.start) / move.stepMs;
    const i = Math.min(chain.length - 1, Math.floor(t));
    const f = Math.min(1, Math.max(0, t - i));
    const a = map.spaces[chain[i]];
    const b = map.spaces[chain[Math.min(chain.length - 1, i + 1)]];
    const hop = Math.sin(f * Math.PI) * 0.45;
    return new THREE.Vector3(a.x + (b.x - a.x) * f, PAWN_Y + hop, a.z + (b.z - a.z) * f);
  }
  const same = shown.players.filter((o) => o.position === p.position);
  const s = map.spaces[p.position];
  if (s.type === 'town' || s.type === 'castle' || s.type === 'boss') {
    const k = same.indexOf(p);
    return new THREE.Vector3(s.x + (k - (same.length - 1) / 2) * 0.55, PAWN_Y, s.z + 1.05);
  }
  const [ox, oz] = slotOffset(same.indexOf(p), same.length);
  return new THREE.Vector3(s.x + ox, PAWN_Y, s.z + oz);
}

function Pawns({ map }: { map: BoardMap }) {
  const shown = useStore((s) => s.shown)!;
  return (
    <>
      {shown.players.map((p, i) => (
        <Pawn key={p.id} id={p.id} map={map} index={i} />
      ))}
    </>
  );
}

function Pawn({ id, map, index }: { id: string; map: BoardMap; index: number }) {
  const ref = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const active = useContext(BoardActive);
  const shown = useStore((s) => s.shown)!;
  const moving = useStore((s) => s.move?.playerId === id);
  const p = playerById(shown, id)!;
  const isCurrent = shown.players[shown.current]?.id === id;
  const inBattle = !!battleOf(shown, id);
  const anim: FigureAnim = { kind: moving ? 'walk' : 'idle', t0: 0 };
  useFrame(({ clock }) => {
    const st = useStore.getState().shown;
    if (!st || !ref.current) return;
    const pos = pawnWorldPos(st, map, id, performance.now());
    ref.current.position.lerp(pos, moving ? 1 : 0.2);
    const mv = useStore.getState().move;
    if (mv && mv.playerId === id) {
      const chain = [mv.from, ...mv.path];
      const i = Math.min(chain.length - 2, Math.max(0, Math.floor((performance.now() - mv.start) / mv.stepMs)));
      const a = map.spaces[chain[i]];
      const b = map.spaces[chain[i + 1]] ?? a;
      if (a !== b) ref.current.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    } else ref.current.rotation.y += (0 - ref.current.rotation.y) * 0.1;
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.08);
  });
  return (
    <group ref={ref}>
      {isCurrent && (
        <mesh ref={ring} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.5, 32]} />
          <meshBasicMaterial color={p.color} transparent opacity={0.9} />
        </mesh>
      )}
      <group scale={p.skipTurns > 0 ? 0.75 : 1}>
        <HeroFigure classId={p.classId} color={p.color} variant={index} equipment={p.equipment} anim={anim} scale={1.05} />
      </group>
      {inBattle && active && (
        <Html position={[0, 1.7, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pawn-tag battle">⚔️</div>
        </Html>
      )}
      {p.skipTurns > 0 && active && (
        <Html position={[0, 1.6, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pawn-tag">💤 {p.skipTurns}</div>
        </Html>
      )}
    </group>
  );
}

function Destinations({ map }: { map: BoardMap }) {
  const shown = useStore((s) => s.shown)!;
  const busy = useStore((s) => s.busy);
  const hover = useStore((s) => s.hoverDest);
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  if (shown.phase !== 'move' || !shown.destinations || busy) return null;
  const cur = shown.players[shown.current];
  if (cur.control !== 'human' || !awaiting(shown).some((a) => a.playerId === cur.id)) return null;
  const path = hover ? shown.destinations[hover] ?? [] : [];
  return (
    <group>
      {Object.keys(shown.destinations).map((id) => {
        const s = map.spaces[id];
        return (
          <DestMarker
            key={id}
            x={s.x}
            z={s.z}
            color={cur.color}
            hovered={hover === id}
            onOver={() => {
              set({ hoverDest: id });
              sfx.hover();
            }}
            onOut={() => set({ hoverDest: null })}
            onClick={() => {
              set({ hoverDest: null });
              sfx.click();
              dispatch(cur.id, { type: 'MOVE', to: id });
            }}
          />
        );
      })}
      {path.slice(0, -1).map((id, i) => {
        const s = map.spaces[id];
        return (
          <mesh key={`${id}${i}`} position={[s.x, TILE_TOP + 0.13, s.z]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshBasicMaterial color={cur.color} />
          </mesh>
        );
      })}
    </group>
  );
}

function DestMarker({ x, z, color, hovered, onOver, onOut, onClick }: { x: number; z: number; color: string; hovered: boolean; onOver: () => void; onOut: () => void; onClick: () => void }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.position.y = TILE_TOP + 0.1 + Math.sin(clock.elapsedTime * 5) * 0.08;
    ref.current.rotation.y = clock.elapsedTime * 1.5;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, TILE_TOP + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerOver={(e) => (e.stopPropagation(), onOver())} onPointerOut={onOut} onClick={(e) => (e.stopPropagation(), onClick())}>
        <circleGeometry args={[0.85, 24]} />
        <meshBasicMaterial color={color} transparent opacity={hovered ? 0.55 : 0.3} />
      </mesh>
      <group ref={ref}>
        <mesh position={[0, 1.3, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.2, 0.4, 4]} />
          <meshToonMaterial color={color} gradientMap={grad} emissive={color} emissiveIntensity={hovered ? 0.8 : 0.3} />
        </mesh>
      </group>
    </group>
  );
}

function CameraRig({ map, camera, enabled }: { map: BoardMap; camera: THREE.PerspectiveCamera; enabled: boolean }) {
  const controls = useRef<any>(null);
  const focus = useRef(new THREE.Vector3());
  useFrame(() => {
    const st = useStore.getState();
    const shown = st.shown;
    if (!shown || !controls.current || !enabled) return;
    const cur = shown.players[shown.current];
    const moveTarget = st.move ? pawnWorldPos(shown, map, st.move.playerId, performance.now()) : pawnWorldPos(shown, map, cur.id, performance.now());
    focus.current.set(moveTarget.x * 0.85, 0, moveTarget.z * 0.85);
    const t: THREE.Vector3 = controls.current.target;
    const delta = focus.current.clone().sub(t).multiplyScalar(0.06);
    t.add(delta);
    camera.position.add(delta);
    controls.current.update();
  });
  return <OrbitControls ref={controls} camera={camera} enabled={enabled} makeDefault enablePan={false} minDistance={9} maxDistance={34} minPolarAngle={0.45} maxPolarAngle={1.05} enableDamping />;
}
