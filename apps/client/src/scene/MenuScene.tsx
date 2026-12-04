import { PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { MAPS } from '@rp/core';
import { BoardWorld } from '../board/World';
import { WORLD_SCALE, worldMap } from '../board/terrain';
import { BoardLights } from '../render/Lighting';
import { Tabletop } from '../render/Tabletop';
import { useStore } from '../store';

export function MenuScene() {
  const cam = useRef<THREE.PerspectiveCamera>(null!);
  const reduce = useStore((s) => s.settings.reduceMotion);
  useFrame(({ clock }) => {
    const a = reduce ? 0.6 : 0.6 + clock.elapsedTime * 0.05;
    cam.current.position.set(Math.sin(a) * 30 * WORLD_SCALE, 15 * WORLD_SCALE, Math.cos(a) * 24 * WORLD_SCALE);
    cam.current.lookAt(0, 0, 0);
  });
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault position={[0, 15, 24]} fov={40} near={1} far={200} />
      <Tabletop near={60} far={130} />
      <BoardLights />
      <BoardWorld map={worldMap(MAPS.cloverhart)} labels={false} />
    </>
  );
}
