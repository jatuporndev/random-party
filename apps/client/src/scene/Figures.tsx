import { Outlines } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import * as THREE from 'three';
import type { MonsterDef } from '@rp/core';
import { RigFigure, type RigKind } from '../rig/RigFigure';
import type { ClipName, FigureAnim } from '../rig/types';
import { INK, addFresnelRim, fresnelRimKey, glowColor, toonRamp, useMeshOutlines } from '../render/materials';

export type { FigureAnim } from '../rig/types';

type LegacyKind = 'idle' | 'attack' | 'hit' | 'cast' | 'defend' | 'ko' | 'walk' | 'victory';

const LEGACY: Record<ClipName, LegacyKind> = {
  idle: 'idle',
  walk: 'walk',
  attack: 'attack',
  strike: 'attack',
  magic: 'cast',
  skill: 'cast',
  defend: 'defend',
  counter: 'attack',
  magicDefend: 'defend',
  giveUp: 'defend',
  dodge: 'defend',
  hit: 'hit',
  hitHeavy: 'hit',
  useItem: 'cast',
  victory: 'victory',
  ko: 'ko',
};

const gradient = toonRamp([90, 160, 255]);

function Toon({ color, emissive, glow, outline = true, thickness = 0.025 }: { color: string; emissive?: string; glow?: number; outline?: boolean; thickness?: number }) {
  const meshOutlines = useMeshOutlines();
  const lit = emissive ?? (glow ? color : undefined);
  return (
    <>
      <meshToonMaterial
        color={color}
        gradientMap={gradient}
        emissive={lit ?? '#000000'}
        emissiveIntensity={glow ?? (lit ? 0.6 : 0)}
        toneMapped={!glow}
        onBeforeCompile={addFresnelRim}
        customProgramCacheKey={fresnelRimKey}
      />
      {outline && meshOutlines && <Outlines thickness={thickness} color={INK} />}
    </>
  );
}

function useCastShadows(root: RefObject<THREE.Object3D>) {
  useLayoutEffect(() => {
    root.current?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = mesh.material as THREE.Material;
      mesh.castShadow = !(mat as THREE.ShaderMaterial).isShaderMaterial && !mat.transparent;
    });
  });
}

function Eyes({ y, z, spread = 0.09, size = 0.045, color = '#1d1230' }: { y: number; z: number; spread?: number; size?: number; color?: string }) {
  return (
    <group position={[0, y, z]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * spread, 0, 0]}>
          <mesh scale={[1, 1.3, 0.6]}>
            <sphereGeometry args={[size, 12, 12]} />
            <meshBasicMaterial color={color} />
          </mesh>
          <mesh position={[size * 0.35, size * 0.45, size * 0.5]}>
            <sphereGeometry args={[size * 0.35, 8, 8]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function useAnim(anim: FigureAnim | undefined, root: RefObject<THREE.Group>, facing = 1, bobScale = 1) {
  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const now = performance.now();
    const a = { kind: LEGACY[anim?.kind ?? 'idle'], t0: anim?.t0 ?? 0 };
    const dt = (now - a.t0) / 1000;
    g.position.set(0, 0, 0);
    g.rotation.set(0, 0, 0);
    g.scale.setScalar(1);
    const breathe = Math.sin(t * 2.2) * 0.03 * bobScale;
    g.scale.y = 1 + breathe;
    g.scale.x = 1 - breathe * 0.5;
    switch (a.kind) {
      case 'walk':
        g.position.y = Math.abs(Math.sin(t * 12)) * 0.12;
        g.rotation.z = Math.sin(t * 12) * 0.08;
        break;
      case 'attack': {
        const k = Math.min(1, dt / 0.45);
        const lunge = Math.sin(k * Math.PI);
        g.position.x = facing * lunge * 0.9;
        g.position.y = lunge * 0.25;
        g.rotation.z = -facing * lunge * 0.35;
        break;
      }
      case 'cast': {
        const k = Math.min(1, dt / 0.8);
        g.position.y = Math.sin(k * Math.PI) * 0.35;
        g.rotation.y = k * Math.PI * 2;
        break;
      }
      case 'hit': {
        const k = Math.min(1, dt / 0.5);
        g.position.x = -facing * Math.sin(k * Math.PI) * 0.35 + Math.sin(dt * 60) * 0.05 * (1 - k);
        g.rotation.z = facing * Math.sin(k * Math.PI) * 0.3;
        break;
      }
      case 'defend':
        g.scale.y = 0.9;
        g.position.x = -facing * 0.1;
        break;
      case 'ko': {
        const k = Math.min(1, dt / 0.6);
        g.rotation.z = facing * k * (Math.PI / 2);
        g.position.y = -k * 0.1;
        break;
      }
      case 'victory':
        g.position.y = Math.abs(Math.sin(t * 6)) * 0.3;
        g.rotation.y = Math.sin(t * 3) * 0.4;
        break;
      default:
        g.position.y = Math.sin(t * 2.2) * 0.02 * bobScale;
    }
  });
}

const SKIN = ['#ffd9b8', '#f1c27d', '#c68642', '#8d5524'];
const HAIR = ['#5a3825', '#f4d03f', '#c0392b', '#1b1b2f', '#ecf0f1', '#8e44ad'];

export function heroRig(classId: string, color: string, variant = 0): RigKind | null {
  return classId === 'warrior' ? { type: 'warrior', color, variant } : null;
}

export function monsterRig(m: MonsterDef): RigKind | null {
  return m.look.shape === 'slime' ? { type: 'blob', body: m.look.body, accent: m.look.accent } : null;
}

export function HeroFigure(props: { classId: string; color: string; variant?: number; anim?: FigureAnim; facing?: number; scale?: number }) {
  const rig = heroRig(props.classId, props.color, props.variant);
  if (rig) return <RigFigure kind={rig} anim={props.anim} scale={props.scale} />;
  return <LegacyHero {...props} />;
}

function LegacyHero({ classId, color, variant = 0, anim, facing = 1, scale = 1 }: { classId: string; color: string; variant?: number; anim?: FigureAnim; facing?: number; scale?: number }) {
  const root = useRef<THREE.Group>(null!);
  const shell = useRef<THREE.Group>(null!);
  useAnim(anim, root, facing);
  useCastShadows(shell);
  const skin = SKIN[variant % SKIN.length];
  const hair = HAIR[(variant * 2 + 1) % HAIR.length];
  const outfit = CLASS_LOOK[classId] ?? CLASS_LOOK.warrior;
  return (
    <group ref={shell} scale={scale}>
      <group ref={root}>
        <mesh position={[-0.1, 0.14, 0]}>
          <capsuleGeometry args={[0.075, 0.12, 4, 10]} />
          <Toon color={outfit.boots} />
        </mesh>
        <mesh position={[0.1, 0.14, 0]}>
          <capsuleGeometry args={[0.075, 0.12, 4, 10]} />
          <Toon color={outfit.boots} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <capsuleGeometry args={[0.2, 0.18, 6, 16]} />
          <Toon color={outfit.body} />
        </mesh>
        <mesh position={[0, 0.36, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.205, 0.035, 8, 24]} />
          <Toon color={outfit.belt} outline={false} />
        </mesh>
        <mesh position={[0, 0.58, -0.1]} rotation={[0.25, 0, 0]}>
          <boxGeometry args={[0.36, 0.42, 0.04]} />
          <Toon color={color} thickness={0.015} />
        </mesh>
        <mesh position={[0, 0.6, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.16, 0.05, 8, 20]} />
          <Toon color={color} outline={false} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.25, 0.42, 0.04]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <Toon color={skin} thickness={0.015} />
          </mesh>
        ))}
        <group position={[0, 0.86, 0]}>
          <mesh>
            <sphereGeometry args={[0.27, 24, 24]} />
            <Toon color={skin} />
          </mesh>
          <mesh position={[0, 0.05, -0.02]} scale={[1.05, 0.85, 1.05]}>
            <sphereGeometry args={[0.27, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={hair} />
          </mesh>
          <Eyes y={-0.01} z={0.235} />
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.15, -0.08, 0.2]}>
              <sphereGeometry args={[0.035, 8, 8]} />
              <meshBasicMaterial color="#ff8fa3" transparent opacity={0.7} />
            </mesh>
          ))}
          <mesh position={[0, -0.1, 0.25]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.03, 0.008, 6, 12, Math.PI]} />
            <meshBasicMaterial color="#5a2a2a" />
          </mesh>
          {outfit.hat}
        </group>
        <group position={[0.3, 0.42, 0.08]}>{outfit.weapon}</group>
        {outfit.offhand && <group position={[-0.3, 0.42, 0.1]}>{outfit.offhand}</group>}
      </group>
    </group>
  );
}

const metal = '#c9d1d9';
const gold = '#f5c542';
const wood = '#8b5a2b';

const CLASS_LOOK: Record<string, { body: string; boots: string; belt: string; hat: ReactNode; weapon: ReactNode; offhand?: ReactNode }> = {
  warrior: {
    body: '#b03a2e',
    boots: '#5d4037',
    belt: gold,
    hat: (
      <group position={[0, 0.08, 0]}>
        <mesh scale={[1.08, 0.75, 1.08]}>
          <sphereGeometry args={[0.28, 20, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <Toon color={metal} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.27, 0.08, 0]} rotation={[0, 0, -s * 0.9]}>
            <coneGeometry args={[0.05, 0.22, 10]} />
            <Toon color="#fff5e1" />
          </mesh>
        ))}
      </group>
    ),
    weapon: (
      <group rotation={[0, 0, -0.3]}>
        <mesh position={[0, 0.28, 0]}>
          <boxGeometry args={[0.06, 0.5, 0.02]} />
          <Toon color={metal} thickness={0.015} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.18, 0.04, 0.05]} />
          <Toon color={gold} thickness={0.015} />
        </mesh>
      </group>
    ),
  },
  mage: {
    body: '#5b3fd1',
    boots: '#2c2350',
    belt: '#f1c40f',
    hat: (
      <group position={[0, 0.12, 0]}>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.42, 0.42, 0.03, 24]} />
          <Toon color="#3b2a8f" />
        </mesh>
        <mesh position={[0, 0.25, -0.03]} rotation={[-0.25, 0, 0.1]}>
          <coneGeometry args={[0.22, 0.5, 20]} />
          <Toon color="#3b2a8f" />
        </mesh>
        <mesh position={[0, 0.07, 0]}>
          <cylinderGeometry args={[0.23, 0.23, 0.05, 20]} />
          <Toon color={gold} outline={false} />
        </mesh>
      </group>
    ),
    weapon: (
      <group>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.025, 0.03, 0.75, 8]} />
          <Toon color={wood} thickness={0.015} />
        </mesh>
        <mesh position={[0, 0.6, 0]}>
          <icosahedronGeometry args={[0.08, 0]} />
          <Toon color="#7df9ff" emissive="#2ad4ff" glow={2.6} thickness={0.015} />
        </mesh>
      </group>
    ),
  },
  thief: {
    body: '#2e7d4f',
    boots: '#3e2723',
    belt: '#6d4c41',
    hat: (
      <group>
        <mesh position={[0, 0.03, -0.03]} scale={[1.12, 1.05, 1.12]}>
          <sphereGeometry args={[0.28, 20, 20, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          <Toon color="#1e5631" />
        </mesh>
        <mesh position={[0, -0.12, 0.13]} rotation={[0.3, 0, 0]}>
          <torusGeometry args={[0.2, 0.04, 6, 20, Math.PI]} />
          <Toon color="#1b1b2f" outline={false} />
        </mesh>
      </group>
    ),
    weapon: (
      <group rotation={[0, 0, -0.5]}>
        <mesh position={[0, 0.15, 0]}>
          <coneGeometry args={[0.04, 0.3, 4]} />
          <Toon color={metal} thickness={0.015} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.12, 0.03, 0.04]} />
          <Toon color="#444" thickness={0.01} />
        </mesh>
      </group>
    ),
    offhand: (
      <group rotation={[0, 0, 0.5]}>
        <mesh position={[0, 0.15, 0]}>
          <coneGeometry args={[0.04, 0.3, 4]} />
          <Toon color={metal} thickness={0.015} />
        </mesh>
      </group>
    ),
  },
  cleric: {
    body: '#f5f0e1',
    boots: '#a1887f',
    belt: gold,
    hat: (
      <group position={[0, 0.2, -0.02]}>
        <mesh>
          <cylinderGeometry args={[0.14, 0.2, 0.3, 4]} />
          <Toon color="#fffdf5" />
        </mesh>
        <mesh position={[0, 0, 0.13]}>
          <boxGeometry args={[0.03, 0.18, 0.01]} />
          <meshBasicMaterial color={gold} />
        </mesh>
        <mesh position={[0, 0.03, 0.13]}>
          <boxGeometry args={[0.12, 0.03, 0.01]} />
          <meshBasicMaterial color={gold} />
        </mesh>
      </group>
    ),
    weapon: (
      <group>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.4, 8]} />
          <Toon color={wood} thickness={0.015} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <dodecahedronGeometry args={[0.09, 0]} />
          <Toon color={gold} thickness={0.015} />
        </mesh>
      </group>
    ),
  },
  archer: {
    body: '#2385b8',
    boots: '#4e342e',
    belt: '#795548',
    hat: (
      <group position={[0, 0.17, 0]} rotation={[0, 0, 0.25]}>
        <mesh rotation={[Math.PI / 2.2, 0, 0]} scale={[1, 1.4, 1]}>
          <coneGeometry args={[0.24, 0.3, 3]} />
          <Toon color="#2e7d32" />
        </mesh>
        <mesh position={[0.18, 0.12, -0.05]} rotation={[0, 0, -0.7]}>
          <boxGeometry args={[0.04, 0.3, 0.01]} />
          <Toon color="#e74c3c" thickness={0.01} />
        </mesh>
      </group>
    ),
    weapon: (
      <group rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.15, 0]} rotation={[0, 0, Math.PI / 2]}>
          <torusGeometry args={[0.3, 0.02, 6, 20, Math.PI]} />
          <Toon color={wood} thickness={0.012} />
        </mesh>
        <mesh position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.6, 4]} />
          <meshBasicMaterial color="#eeeeee" />
        </mesh>
      </group>
    ),
  },
  knight: {
    body: '#7f8c9d',
    boots: '#37474f',
    belt: '#2c3e50',
    hat: (
      <group position={[0, 0.02, 0]}>
        <mesh>
          <cylinderGeometry args={[0.29, 0.29, 0.42, 20]} />
          <Toon color={metal} />
        </mesh>
        <mesh position={[0, 0, 0.29]}>
          <boxGeometry args={[0.32, 0.04, 0.02]} />
          <meshBasicMaterial color="#1b1b2f" />
        </mesh>
        <mesh position={[0, 0.3, -0.04]} rotation={[0.4, 0, 0]}>
          <capsuleGeometry args={[0.05, 0.22, 4, 8]} />
          <Toon color="#e53935" thickness={0.015} />
        </mesh>
      </group>
    ),
    weapon: (
      <group rotation={[0, 0, -0.2]}>
        <mesh position={[0, 0.3, 0]}>
          <boxGeometry args={[0.06, 0.55, 0.02]} />
          <Toon color={metal} thickness={0.015} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[0.2, 0.04, 0.05]} />
          <Toon color="#2c3e50" thickness={0.015} />
        </mesh>
      </group>
    ),
    offhand: (
      <mesh rotation={[0, -0.3, 0]}>
        <cylinderGeometry args={[0.2, 0.2, 0.05, 6]} />
        <Toon color="#2c3e50" />
      </mesh>
    ),
  },
};

export function MonsterFigure(props: { monster: MonsterDef; anim?: FigureAnim; facing?: number; scale?: number }) {
  const { monster } = props;
  const rig = monsterRig(monster);
  if (rig) return <RigFigure kind={rig} anim={props.anim} scale={monster.look.scale * (props.scale ?? 1)} />;
  return <LegacyMonster {...props} />;
}

function LegacyMonster({ monster, anim, facing = -1, scale = 1 }: { monster: MonsterDef; anim?: FigureAnim; facing?: number; scale?: number }) {
  const root = useRef<THREE.Group>(null!);
  const shell = useRef<THREE.Group>(null!);
  useAnim(anim, root, facing, monster.look.shape === 'slime' ? 3 : 1);
  useCastShadows(shell);
  const s = monster.look.scale * scale;
  const body = useMemo(() => buildMonster(monster), [monster]);
  return (
    <group ref={shell} scale={s}>
      <group ref={root}>{body}</group>
    </group>
  );
}

function Flap({ children, speed = 14, amp = 0.6, side }: { children: ReactNode; speed?: number; amp?: number; side: number }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.z = side * Math.sin(clock.elapsedTime * speed) * amp;
  });
  return <group ref={ref}>{children}</group>;
}

function Hover({ children, amp = 0.12, speed = 3 }: { children: ReactNode; amp?: number; speed?: number }) {
  const ref = useRef<THREE.Group>(null!);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.position.y = Math.sin(clock.elapsedTime * speed) * amp;
  });
  return <group ref={ref}>{children}</group>;
}

function buildMonster(m: MonsterDef): ReactNode {
  const { body, accent } = m.look;
  switch (m.look.shape) {
    case 'slime':
      return (
        <group>
          <mesh position={[0, 0.32, 0]} scale={[1, 0.78, 1]}>
            <sphereGeometry args={[0.45, 28, 20]} />
            <Toon color={body} />
          </mesh>
          <mesh position={[0, 0.72, 0]} rotation={[0, 0, 0.4]}>
            <coneGeometry args={[0.09, 0.22, 10]} />
            <Toon color={body} />
          </mesh>
          <mesh position={[-0.18, 0.48, 0.3]}>
            <sphereGeometry args={[0.07, 10, 10]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.6} />
          </mesh>
          <Eyes y={0.38} z={0.4} spread={0.13} size={0.06} />
          <mesh position={[0, 0.22, 0.42]} rotation={[0, 0, Math.PI]}>
            <torusGeometry args={[0.08, 0.02, 6, 14, Math.PI]} />
            <meshBasicMaterial color={accent} />
          </mesh>
        </group>
      );
    case 'goblin':
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.1, 0.12, 0]}>
              <capsuleGeometry args={[0.07, 0.1, 4, 8]} />
              <Toon color={accent} />
            </mesh>
          ))}
          <mesh position={[0, 0.38, 0]}>
            <capsuleGeometry args={[0.2, 0.14, 6, 14]} />
            <Toon color={accent} />
          </mesh>
          <group position={[0, 0.75, 0]}>
            <mesh scale={[1.1, 0.95, 1]}>
              <sphereGeometry args={[0.27, 20, 20]} />
              <Toon color={body} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.32, 0.05, 0]} rotation={[0, 0, -s * 1.2]}>
                <coneGeometry args={[0.08, 0.3, 8]} />
                <Toon color={body} />
              </mesh>
            ))}
            <mesh position={[0, -0.03, 0.27]}>
              <coneGeometry args={[0.05, 0.14, 8]} />
              <Toon color={body} />
            </mesh>
            <Eyes y={0.05} z={0.23} spread={0.1} size={0.045} color="#c0392b" />
            <mesh position={[0, 0.2, 0]} rotation={[0.2, 0, 0.15]}>
              <cylinderGeometry args={[0.2, 0.24, 0.12, 14]} />
              <Toon color="#95a5a6" />
            </mesh>
          </group>
          <group position={[0.3, 0.4, 0.05]} rotation={[0, 0, -0.4]}>
            <mesh position={[0, 0.2, 0]}>
              <cylinderGeometry args={[0.03, 0.06, 0.45, 8]} />
              <Toon color={wood} />
            </mesh>
          </group>
        </group>
      );
    case 'skeleton':
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.1, 0.18, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.34, 6]} />
              <Toon color={body} thickness={0.015} />
            </mesh>
          ))}
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.42 + i * 0.08, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.15 - i * 0.015, 0.025, 6, 16]} />
              <Toon color={body} thickness={0.012} />
            </mesh>
          ))}
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.32, 6]} />
            <Toon color={body} thickness={0.012} />
          </mesh>
          <group position={[0, 0.84, 0]}>
            <mesh>
              <sphereGeometry args={[0.22, 18, 18]} />
              <Toon color={body} />
            </mesh>
            <mesh position={[0, -0.14, 0.05]}>
              <boxGeometry args={[0.2, 0.08, 0.16]} />
              <Toon color={body} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.08, 0.02, 0.19]}>
                <sphereGeometry args={[0.055, 10, 10]} />
                <meshBasicMaterial color="#120a1f" />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`g${s}`} position={[s * 0.08, 0.02, 0.23]}>
                <sphereGeometry args={[0.02, 8, 8]} />
                <meshBasicMaterial color="#b388ff" />
              </mesh>
            ))}
          </group>
          <group position={[0.28, 0.5, 0.05]} rotation={[0, 0, -0.3]}>
            <mesh position={[0, 0.2, 0]}>
              <boxGeometry args={[0.05, 0.45, 0.02]} />
              <Toon color="#8d99a6" thickness={0.012} />
            </mesh>
          </group>
          <mesh position={[-0.3, 0.5, 0.05]}>
            <cylinderGeometry args={[0.16, 0.16, 0.04, 12]} />
            <Toon color={accent} />
          </mesh>
        </group>
      );
    case 'wolf':
      return (
        <group>
          <mesh position={[0, 0.42, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1.4, 1]}>
            <capsuleGeometry args={[0.18, 0.3, 6, 14]} />
            <Toon color={body} />
          </mesh>
          {[[-0.25, 0.12], [0.25, 0.12], [-0.25, -0.12], [0.25, -0.12]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.15, z]}>
              <capsuleGeometry args={[0.05, 0.18, 4, 8]} />
              <Toon color={body} />
            </mesh>
          ))}
          <group position={[0.45, 0.62, 0]}>
            <mesh>
              <sphereGeometry args={[0.18, 16, 16]} />
              <Toon color={body} />
            </mesh>
            <mesh position={[0.17, -0.04, 0]} rotation={[0, 0, -Math.PI / 2]}>
              <coneGeometry args={[0.1, 0.2, 10]} />
              <Toon color={body} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[-0.02, 0.16, s * 0.09]} rotation={[s * 0.2, 0, 0]}>
                <coneGeometry args={[0.06, 0.16, 6]} />
                <Toon color={body} />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`e${s}`} position={[0.13, 0.05, s * 0.08]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshBasicMaterial color="#f1c40f" />
              </mesh>
            ))}
          </group>
          <mesh position={[-0.5, 0.55, 0]} rotation={[0, 0, 0.9]}>
            <coneGeometry args={[0.09, 0.4, 8]} />
            <Toon color={body} />
          </mesh>
          {[-0.15, 0, 0.15].map((x) => (
            <mesh key={x} position={[x, 0.62, 0]}>
              <coneGeometry args={[0.05, 0.12, 6]} />
              <Toon color={accent} outline={false} />
            </mesh>
          ))}
        </group>
      );
    case 'bear':
      return (
        <group>
          <mesh position={[0, 0.5, 0]} scale={[1.2, 1, 1]}>
            <sphereGeometry args={[0.42, 20, 20]} />
            <Toon color={body} />
          </mesh>
          {[[-0.3, 0.18], [0.3, 0.18], [-0.3, -0.18], [0.3, -0.18]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.16, z]}>
              <capsuleGeometry args={[0.1, 0.14, 4, 8]} />
              <Toon color={body} />
            </mesh>
          ))}
          <group position={[0.42, 0.75, 0]}>
            <mesh>
              <sphereGeometry args={[0.26, 18, 18]} />
              <Toon color={body} />
            </mesh>
            <mesh position={[0.2, -0.06, 0]} scale={[0.8, 0.6, 0.8]}>
              <sphereGeometry args={[0.13, 12, 12]} />
              <Toon color="#d7b899" />
            </mesh>
            <mesh position={[0.3, -0.02, 0]}>
              <sphereGeometry args={[0.04, 8, 8]} />
              <meshBasicMaterial color="#1b1b1b" />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[0, 0.22, s * 0.16]}>
                <sphereGeometry args={[0.08, 10, 10]} />
                <Toon color={body} />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`e${s}`} position={[0.2, 0.07, s * 0.1]}>
                <sphereGeometry args={[0.035, 8, 8]} />
                <meshBasicMaterial color="#1b1b1b" />
              </mesh>
            ))}
          </group>
          {[[-0.2, 0.85, 0.15], [0.05, 0.9, -0.2], [-0.35, 0.7, -0.15], [0.1, 0.85, 0.25]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]}>
              <sphereGeometry args={[0.05, 8, 8]} />
              <Toon color={accent} outline={false} />
            </mesh>
          ))}
          {[[-0.1, 0.9, 0], [-0.3, 0.8, 0.1]].map(([x, y, z], i) => (
            <mesh key={`v${i}`} position={[x, y, z]} rotation={[0.5, i, 0.3]}>
              <torusGeometry args={[0.15, 0.02, 6, 16, Math.PI]} />
              <Toon color="#2e7d32" outline={false} />
            </mesh>
          ))}
        </group>
      );
    case 'bat':
      return (
        <Hover amp={0.15} speed={4}>
          <group position={[0, 0.7, 0]}>
            <mesh>
              <sphereGeometry args={[0.25, 20, 20]} />
              <Toon color={body} />
            </mesh>
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.2, 0.05, -0.05]}>
                <Flap side={s}>
                  <mesh position={[s * 0.25, 0, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.5]}>
                    <circleGeometry args={[0.28, 3]} />
                    <meshToonMaterial color={body} gradientMap={gradient} side={THREE.DoubleSide} />
                  </mesh>
                </Flap>
              </group>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`ear${s}`} position={[s * 0.13, 0.25, 0]}>
                <coneGeometry args={[0.07, 0.18, 6]} />
                <Toon color={body} />
              </mesh>
            ))}
            <Eyes y={0.03} z={0.2} spread={0.09} size={0.07} color={accent} />
            {[-1, 1].map((s) => (
              <mesh key={`f${s}`} position={[s * 0.04, -0.1, 0.22]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.015, 0.05, 4]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>
            ))}
          </group>
        </Hover>
      );
    case 'bird':
      return (
        <Hover amp={0.18} speed={2.5}>
          <group position={[0, 0.75, 0]}>
            <mesh scale={[1, 1.15, 0.95]}>
              <sphereGeometry args={[0.3, 20, 20]} />
              <Toon color={body} />
            </mesh>
            <mesh position={[0, 0.15, 0.28]} rotation={[Math.PI / 2.4, 0, 0]}>
              <coneGeometry args={[0.07, 0.2, 8]} />
              <Toon color="#f9e79f" />
            </mesh>
            <Eyes y={0.25} z={0.22} spread={0.1} size={0.045} />
            {[-1, 1].map((s) => (
              <group key={s} position={[s * 0.25, 0.1, 0]}>
                <Flap side={s} speed={8} amp={0.7}>
                  <mesh position={[s * 0.3, 0, 0]} scale={[1, 0.25, 0.6]}>
                    <sphereGeometry args={[0.32, 12, 10]} />
                    <Toon color={accent} />
                  </mesh>
                </Flap>
              </group>
            ))}
            {[-0.1, 0, 0.1].map((x, i) => (
              <mesh key={i} position={[x, 0.42, -0.05]} rotation={[-0.3, 0, x * 3]}>
                <coneGeometry args={[0.04, 0.2, 6]} />
                <Toon color={accent} />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`l${s}`} position={[s * 0.08, -0.4, 0]}>
                <cylinderGeometry args={[0.015, 0.015, 0.2, 4]} />
                <meshBasicMaterial color="#e67e22" />
              </mesh>
            ))}
          </group>
        </Hover>
      );
    case 'wisp':
      return (
        <Hover amp={0.15} speed={2}>
          <group position={[0, 0.6, 0]}>
            <mesh scale={[1, 1.3, 1]}>
              <sphereGeometry args={[0.3, 20, 20]} />
              <Toon color={body} emissive={body} glow={1.6} />
            </mesh>
            <mesh position={[0, 0.42, 0]}>
              <coneGeometry args={[0.2, 0.45, 12]} />
              <Toon color={accent} emissive={accent} glow={2.2} />
            </mesh>
            {[0, 1, 2, 3].map((i) => (
              <mesh key={i} position={[Math.cos(i * 1.57) * 0.45, Math.sin(i * 2) * 0.1, Math.sin(i * 1.57) * 0.45]}>
                <octahedronGeometry args={[0.06, 0]} />
                <meshBasicMaterial color={glowColor(accent, 2.5)} toneMapped={false} />
              </mesh>
            ))}
            <Eyes y={0.02} z={0.28} spread={0.1} size={0.055} color="#2a1b3d" />
            <pointLight color={body} intensity={1.5} distance={2.5} />
          </group>
        </Hover>
      );
    case 'mushroom':
      return (
        <group>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.17, 0.22, 0.45, 16]} />
            <Toon color={accent} />
          </mesh>
          <mesh position={[0, 0.62, 0]} scale={[1, 0.65, 1]}>
            <sphereGeometry args={[0.45, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <Toon color={body} />
          </mesh>
          {[[0.2, 0.78, 0.15], [-0.18, 0.8, 0.1], [0, 0.88, -0.1], [0.25, 0.7, -0.2]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]} scale={[1, 0.4, 1]}>
              <sphereGeometry args={[0.07, 8, 8]} />
              <Toon color="#fdfefe" outline={false} />
            </mesh>
          ))}
          <Eyes y={0.42} z={0.17} spread={0.07} size={0.04} />
          <mesh position={[0, 0.2, 0.16]} rotation={[0.3, 0, 0]}>
            <coneGeometry args={[0.12, 0.3, 8]} />
            <Toon color="#ecf0f1" />
          </mesh>
        </group>
      );
    case 'chest':
      return (
        <group>
          <mesh position={[0, 0.25, 0]}>
            <boxGeometry args={[0.7, 0.4, 0.5]} />
            <Toon color={body} />
          </mesh>
          <group position={[0, 0.45, -0.25]} rotation={[-0.6, 0, 0]}>
            <mesh position={[0, 0.06, 0.25]}>
              <boxGeometry args={[0.72, 0.14, 0.52]} />
              <Toon color={body} />
            </mesh>
          </group>
          <mesh position={[0, 0.48, 0.05]} rotation={[0.5, 0, 0]}>
            <boxGeometry args={[0.2, 0.04, 0.4]} />
            <Toon color="#e84393" />
          </mesh>
          {[-0.25, -0.1, 0.05, 0.2].map((x) => (
            <mesh key={x} position={[x, 0.47, 0.22]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.04, 0.09, 4]} />
              <meshBasicMaterial color="#ffffff" />
            </mesh>
          ))}
          <mesh position={[0, 0.3, 0.26]}>
            <boxGeometry args={[0.12, 0.14, 0.03]} />
            <Toon color={accent} />
          </mesh>
          <Eyes y={0.62} z={0.1} spread={0.15} size={0.05} color="#c0392b" />
        </group>
      );
    case 'golem':
      return (
        <group>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.15, 0.18, 0]}>
              <boxGeometry args={[0.16, 0.34, 0.2]} />
              <Toon color={body} />
            </mesh>
          ))}
          <mesh position={[0, 0.58, 0]}>
            <boxGeometry args={[0.55, 0.5, 0.38]} />
            <Toon color={body} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={`a${s}`}>
              <mesh position={[s * 0.38, 0.72, 0]}>
                <sphereGeometry args={[0.14, 12, 12]} />
                <Toon color={accent} />
              </mesh>
              <mesh position={[s * 0.4, 0.45, 0.05]}>
                <boxGeometry args={[0.14, 0.38, 0.16]} />
                <Toon color={body} />
              </mesh>
            </group>
          ))}
          <mesh position={[0, 0.98, 0]}>
            <boxGeometry args={[0.32, 0.28, 0.3]} />
            <Toon color={body} />
          </mesh>
          <mesh position={[0, 0.98, 0.16]}>
            <boxGeometry args={[0.24, 0.05, 0.02]} />
            <meshBasicMaterial color="#ffb300" />
          </mesh>
          <mesh position={[0, 1.16, 0]}>
            <coneGeometry args={[0.06, 0.18, 6]} />
            <Toon color={accent} />
          </mesh>
        </group>
      );
    case 'boss-golem':
      return (
        <group>
          <mesh position={[0, 0.55, 0]} scale={[1.1, 0.95, 1]}>
            <dodecahedronGeometry args={[0.55, 0]} />
            <Toon color={body} thickness={0.03} />
          </mesh>
          <mesh position={[0, 0.5, 0.42]} scale={[1, 0.8, 0.4]}>
            <sphereGeometry args={[0.28, 16, 16]} />
            <Toon color={accent} emissive={accent} glow={3} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.68, 0.55, 0.05]} rotation={[0, 0, s * 0.3]}>
                <dodecahedronGeometry args={[0.24, 0]} />
                <Toon color={body} />
              </mesh>
              <mesh position={[s * 0.78, 0.22, 0.12]}>
                <dodecahedronGeometry args={[0.2, 0]} />
                <Toon color={body} />
              </mesh>
              <mesh position={[s * 0.25, 0.08, 0]}>
                <boxGeometry args={[0.28, 0.22, 0.32]} />
                <Toon color={body} />
              </mesh>
            </group>
          ))}
          <group position={[0, 1.08, 0.08]}>
            <mesh>
              <dodecahedronGeometry args={[0.24, 0]} />
              <Toon color={body} />
            </mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} position={[s * 0.1, 0.02, 0.2]}>
                <sphereGeometry args={[0.04, 8, 8]} />
                <meshBasicMaterial color="#ffea00" />
              </mesh>
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`h${s}`} position={[s * 0.2, 0.2, 0]} rotation={[0, 0, -s * 0.5]}>
                <coneGeometry args={[0.06, 0.28, 6]} />
                <Toon color="#3e2723" />
              </mesh>
            ))}
          </group>
          {[[-0.3, 0.95, -0.1], [0.32, 0.9, -0.05], [0, 1.0, -0.3]].map(([x, y, z], i) => (
            <mesh key={i} position={[x, y, z]}>
              <coneGeometry args={[0.08, 0.3, 5]} />
              <Toon color="#ff6f00" emissive="#ff3d00" glow={2.4} />
            </mesh>
          ))}
          <pointLight position={[0, 0.5, 0.8]} color="#ff7b00" intensity={3} distance={3} />
        </group>
      );
    default:
      return (
        <mesh position={[0, 0.4, 0]}>
          <sphereGeometry args={[0.4, 16, 16]} />
          <Toon color={body} />
        </mesh>
      );
  }
}
