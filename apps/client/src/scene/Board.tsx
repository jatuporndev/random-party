import { Html, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { MAPS, awaiting, battleOf, playerById, type BoardMap, type GameState } from '@rp/core';
import { sfx } from '../audio';
import { BoardLights } from '../render/Lighting';
import { groundRamp } from '../render/materials';
import { CloudShadows, Clouds, SKY_HORIZON, SkyDome } from '../render/Sky';
import { Dice3D } from '../board/Dice3D';
import { BoardWorld, tileTop } from '../board/World';
import { anchors } from '../fx/bus';
import { FxStage } from '../fx/FxStage';
import { useStore } from '../store';
import { HeroFigure, type FigureAnim } from './Figures';

const BoardActive = createContext(true);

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
        <BoardWorld map={map} labels={active} />
        <Pawns map={map} />
        <Destinations map={map} />
        <Dice3D map={map} origin={(st, m) => pawnWorldPos(st, m, st.players[st.current].id, performance.now())} />
        {active && <FxStage />}
      </group>
      {camera && <CameraRig map={map} camera={camera} enabled={active} />}
    </BoardActive.Provider>
  );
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
    const y = tileTop(map, a) * (1 - f) + tileTop(map, b) * f;
    return new THREE.Vector3(a.x + (b.x - a.x) * f, y + hop, a.z + (b.z - a.z) * f);
  }
  const same = shown.players.filter((o) => o.position === p.position);
  const s = map.spaces[p.position];
  if (s.type === 'town' || s.type === 'castle' || s.type === 'boss') {
    const k = same.indexOf(p);
    return new THREE.Vector3(s.x + (k - (same.length - 1) / 2) * 0.55, tileTop(map, s), s.z + (s.type === 'castle' ? 1.95 : 1.05));
  }
  const [ox, oz] = slotOffset(same.indexOf(p), same.length);
  return new THREE.Vector3(s.x + ox, tileTop(map, s), s.z + oz);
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
  useEffect(() => {
    anchors.set(id, () => ref.current.getWorldPosition(new THREE.Vector3()));
    return () => {
      anchors.delete(id);
    };
  }, [id]);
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
        <HeroFigure classId={p.classId} color={p.color} variant={index} equipment={p.equipment} anim={anim} scale={1.05} shadows={false} />
      </group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <circleGeometry args={[0.32, 20]} />
        <meshBasicMaterial color="#1d2a12" transparent opacity={0.35} depthWrite={false} />
      </mesh>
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
            y={tileTop(map, s)}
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
          <mesh key={`${id}${i}`} position={[s.x, tileTop(map, s) + 0.13, s.z]}>
            <sphereGeometry args={[0.12, 10, 10]} />
            <meshBasicMaterial color={cur.color} />
          </mesh>
        );
      })}
    </group>
  );
}

function DestMarker({ x, y, z, color, hovered, onOver, onOut, onClick }: { x: number; y: number; z: number; color: string; hovered: boolean; onOver: () => void; onOut: () => void; onClick: () => void }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    ref.current.position.y = y + 0.1 + Math.sin(clock.elapsedTime * 5) * 0.08;
    ref.current.rotation.y = clock.elapsedTime * 1.5;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, y + 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerOver={(e) => (e.stopPropagation(), onOver())} onPointerOut={onOut} onClick={(e) => (e.stopPropagation(), onClick())}>
        <circleGeometry args={[0.85, 24]} />
        <meshBasicMaterial color={color} transparent opacity={hovered ? 0.55 : 0.3} />
      </mesh>
      <group ref={ref}>
        <mesh position={[0, 1.3, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.2, 0.4, 4]} />
          <meshToonMaterial color={color} gradientMap={groundRamp} emissive={color} emissiveIntensity={hovered ? 0.8 : 0.3} />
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
