import { PerformanceMonitor, PerspectiveCamera, View } from '@react-three/drei';
import { Canvas, useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { BoardScene } from '../scene/Board';
import { MenuScene } from '../scene/MenuScene';
import { PodiumScene } from '../ending/Podium';
import { useStore } from '../store';
import { BattleScene } from '../ui/Battle';
import { useShownBattle } from '../ui/battleState';
import { Effects } from './Effects';
import { StageLights } from './Lighting';
import { MeshOutlineContext } from './materials';
import { effectiveTier, lowerTier, useQuality } from './quality';

export const VIEW_INDEX = 2;

function sceneCounts(scene: THREE.Scene) {
  let meshes = 0;
  let casters = 0;
  scene.traverseVisible((o) => {
    if ((o as THREE.Mesh).isMesh) {
      meshes++;
      if (o.castShadow) casters++;
    }
  });
  return { meshes, casters };
}

function MainPass({ composer }: { composer: boolean }) {
  useFrame(({ gl, size }) => {
    gl.info.autoReset = false;
    gl.info.reset();
    gl.setScissorTest(false);
    gl.setViewport(0, 0, size.width, size.height);
  }, 0);
  useFrame(({ gl, scene, camera }) => {
    if (!composer) gl.render(scene, camera);
  }, 1);
  useFrame(({ gl, scene }) => {
    (window as unknown as { __rpInfo: () => object }).__rpInfo = () => ({ ...sceneCounts(scene), calls: gl.info.render.calls, triangles: gl.info.render.triangles, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures });
  }, 100);
  return null;
}

function AutoQuality() {
  const chosen = useStore((s) => s.settings.quality);
  const cap = useStore((s) => s.qualityCap);
  const set = useStore((s) => s.set);
  const tier = effectiveTier(chosen, cap);
  if (tier === 'low' || (typeof navigator !== 'undefined' && navigator.webdriver)) return null;
  return <PerformanceMonitor key={tier} ms={300} iterations={10} threshold={0.9} flipflops={3} bounds={() => [50, Infinity]} onDecline={() => set({ qualityCap: lowerTier(tier) })} />;
}

function useFrameloop(): 'always' | 'never' {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  useEffect(() => {
    const on = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  return visible ? 'always' : 'never';
}

export function MenuBackdrop() {
  const frameloop = useFrameloop();
  const screen = useStore((s) => s.screen);
  const q = useQuality();
  if (screen !== 'menu' && screen !== 'setup') return null;
  return (
    <div className="gl-backdrop">
      <Canvas frameloop={frameloop} shadows="soft" dpr={[1, Math.min(q.dpr[1], 1.5)]} gl={{ antialias: true, powerPreference: 'high-performance' }}>
        <MenuScene />
      </Canvas>
    </div>
  );
}

export function GlStage() {
  const frameloop = useFrameloop();
  const screen = useStore((s) => s.screen);
  const q = useQuality();
  const battle = useShownBattle();
  const game = screen === 'game';
  const inBattle = game && !!battle;
  return (
    <div className={inBattle ? 'gl-layer battle' : 'gl-layer'}>
      <Canvas frameloop={frameloop} shadows="soft" dpr={q.dpr} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} style={{ pointerEvents: game ? 'auto' : 'none' }}>
        <AutoQuality />
        <MeshOutlineContext.Provider value={q.outline === 'mesh'}>
          {screen === 'results' && <PodiumScene />}
          {game && <BoardScene active={!inBattle} />}
          {inBattle && battle && <BattleScene battle={battle} />}
        </MeshOutlineContext.Provider>
        <MainPass composer={(game || screen === 'results') && q.post} />
        {(game || screen === 'results') && <Effects key={inBattle ? 'battle' : screen} fade={inBattle ? [12, 30] : [30, 60]} />}
        <MeshOutlineContext.Provider value>
          <View.Port />
        </MeshOutlineContext.Provider>
      </Canvas>
    </div>
  );
}

export function PreviewCamera({ position, fov, target = [0, 0, 0] }: { position: [number, number, number]; fov: number; target?: [number, number, number] }) {
  const ref = useRef<THREE.PerspectiveCamera>(null!);
  useLayoutEffect(() => {
    ref.current.lookAt(...target);
  }, [target[0], target[1], target[2], position[0], position[1], position[2]]);
  return <PerspectiveCamera ref={ref} makeDefault position={position} fov={fov} near={0.1} far={60} />;
}

export function ShadowCatcher({ y = 0, size = 8, opacity = 0.28 }: { y?: number; size?: number; opacity?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} receiveShadow>
      <planeGeometry args={[size, size]} />
      <shadowMaterial transparent opacity={opacity} color="#2a1b3d" />
    </mesh>
  );
}

export function PreviewView({ className, children, light = [2, 6, 4] }: { className: string; children: ReactNode; light?: [number, number, number] }) {
  return (
    <View className={className} index={VIEW_INDEX}>
      <StageLights position={light} half={4} />
      {children}
    </View>
  );
}

export function MiniStage({ className, children, camera, target = [0, 0.55, 0] }: { className: string; children: ReactNode; camera: [number, number, number]; target?: [number, number, number] }) {
  const frameloop = useFrameloop();
  return (
    <div className={className}>
      <Canvas frameloop={frameloop} shadows dpr={[1, 1.5]} gl={{ antialias: true, alpha: true }}>
        <PreviewCamera position={camera} fov={30} target={target} />
        <StageLights position={[2, 4, 3]} half={4} />
        <ShadowCatcher />
        {children}
      </Canvas>
    </div>
  );
}
