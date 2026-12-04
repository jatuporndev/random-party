import { PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BoardLights } from '../render/Lighting';
import { groundRamp } from '../render/materials';
import { CloudShadows, Clouds, SKY_HORIZON, SkyDome } from '../render/Sky';
import { HeroFigure } from '../scene/Figures';
import { buildCastle } from '../board/landmarks';
import { useStore } from '../store';
import { rankPlayers } from './awards';

export const REVEAL_MS = 1500;

const SPOTS: [number, number, number][] = [
  [0, 0.9, 0],
  [-1.5, 0.6, 0.2],
  [1.5, 0.35, 0.2],
  [3.1, 0, 0.6],
];

export function revealedCount(start: number, total: number, skipped: boolean) {
  if (skipped) return total;
  return Math.max(0, Math.min(total, Math.floor((performance.now() - start) / REVEAL_MS) + 1));
}

function Confetti({ active }: { active: () => boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const N = 160;
  const data = useMemo(
    () =>
      Array.from({ length: N }, () => ({
        p: new THREE.Vector3((Math.random() - 0.5) * 6, 4 + Math.random() * 4, (Math.random() - 0.5) * 3),
        v: 0.6 + Math.random() * 0.8,
        r: Math.random() * 6,
        s: Math.random() * 4 + 2,
      })),
    [],
  );
  const colors = ['#ffd23f', '#ff5a4f', '#5aa9ff', '#5fd068', '#b67cff', '#ffffff'];
  const m = useMemo(() => new THREE.Matrix4(), []);
  const q = useMemo(() => new THREE.Quaternion(), []);
  const e = useMemo(() => new THREE.Euler(), []);
  const one = useMemo(() => new THREE.Vector3(1, 1, 1), []);
  useFrame(({ clock }, dt) => {
    const mesh = ref.current;
    if (!mesh) return;
    mesh.visible = active();
    if (!mesh.visible) return;
    data.forEach((d, i) => {
      d.p.y -= d.v * dt;
      d.p.x += Math.sin(clock.elapsedTime * 2 + i) * 0.004;
      if (d.p.y < 0) d.p.y = 6;
      q.setFromEuler(e.set(clock.elapsedTime * d.s + d.r, d.r, clock.elapsedTime * d.s * 0.7));
      m.compose(d.p, q, one);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={(x) => {
        ref.current = x!;
        if (x && !x.instanceColor) data.forEach((_, i) => x.setColorAt(i, new THREE.Color(colors[i % colors.length])));
      }}
      args={[undefined, undefined, N]}
      frustumCulled={false}
    >
      <planeGeometry args={[0.08, 0.13]} />
      <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
    </instancedMesh>
  );
}

export function PodiumScene() {
  const shown = useStore((s) => s.shown);
  const ending = useStore((s) => s.ending);
  const castle = useMemo(() => buildCastle(), []);
  const cam = useRef<THREE.PerspectiveCamera>(null!);
  useFrame(({ clock }) => {
    const a = Math.sin(clock.elapsedTime * 0.15) * 0.12;
    cam.current.position.set(Math.sin(a) * 10.5, 3.4, Math.cos(a) * 10.5);
    cam.current.lookAt(0, 1.4, 0);
  });
  if (!shown) return null;
  const ranked = rankPlayers(shown);
  const total = ranked.length;
  const shownCount = () => revealedCount(ending.start, total, ending.skipped);
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault position={[0, 3, 8]} fov={38} near={0.5} far={120} />
      <fog attach="fog" args={[SKY_HORIZON, 25, 80]} />
      <SkyDome />
      <BoardLights />
      <Clouds />
      <CloudShadows />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[40, 48]} />
        <meshToonMaterial color="#8fd16a" gradientMap={groundRamp} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} receiveShadow>
        <circleGeometry args={[5, 40]} />
        <meshToonMaterial color="#e9dcc0" gradientMap={groundRamp} />
      </mesh>
      <primitive object={castle.root} position={[0, 0, -6]} scale={2.4} />
      {SPOTS.slice(0, 3).map((p, i) => (
        <mesh key={i} position={[p[0], p[1] / 2, p[2]]} castShadow receiveShadow>
          <boxGeometry args={[1.3, p[1], 1.1]} />
          <meshToonMaterial color={['#ffd23f', '#dfe6ee', '#d9905a'][i]} gradientMap={groundRamp} />
        </mesh>
      ))}
      {ranked.map(({ p }, rank) => (
        <Rise key={p.id} at={SPOTS[Math.min(rank, 3)]} visible={() => total - shownCount() <= rank}>
          <HeroFigure classId={p.classId} color={p.color} variant={shown.players.indexOf(p)} equipment={p.equipment} anim={{ kind: rank === 0 ? 'victory' : 'idle', t0: 0 }} scale={rank === 0 ? 1.25 : 1} />
        </Rise>
      ))}
      <Confetti active={() => shownCount() >= total} />
    </>
  );
}

function Rise({ at, visible, children }: { at: [number, number, number]; visible: () => boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  const k = useRef(0);
  useFrame((_, dt) => {
    const on = visible();
    k.current = on ? Math.min(1, k.current + dt * 3) : 0;
    ref.current.visible = on;
    const e = 1 - Math.pow(1 - k.current, 3);
    ref.current.position.set(at[0], at[1] + (1 - e) * 1.2, at[2]);
    ref.current.scale.setScalar(Math.max(0.001, e));
  });
  return <group ref={ref}>{children}</group>;
}
