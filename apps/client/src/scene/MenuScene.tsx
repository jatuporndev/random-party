import { PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import * as THREE from 'three';
import { MAPS } from '@rp/core';
import { BoardWorld } from '../board/World';
import { BoardLights } from '../render/Lighting';
import { CloudShadows, Clouds, SKY_HORIZON, SkyDome } from '../render/Sky';
import { useStore } from '../store';

export function MenuScene() {
  const cam = useRef<THREE.PerspectiveCamera>(null!);
  const reduce = useStore((s) => s.settings.reduceMotion);
  useFrame(({ clock }) => {
    const a = reduce ? 0.6 : 0.6 + clock.elapsedTime * 0.05;
    cam.current.position.set(Math.sin(a) * 30, 15, Math.cos(a) * 24);
    cam.current.lookAt(0, 0, 0);
  });
  return (
    <>
      <PerspectiveCamera ref={cam} makeDefault position={[0, 15, 24]} fov={40} near={1} far={140} />
      <fog attach="fog" args={[SKY_HORIZON, 45, 110]} />
      <SkyDome />
      <BoardLights />
      <Clouds />
      <CloudShadows />
      <BoardWorld map={MAPS.cloverhart} labels={false} />
    </>
  );
}
