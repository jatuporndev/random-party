import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useQuality } from './quality';

export const SHADOW_BIAS = -0.0004;
export const SHADOW_NORMAL_BIAS = 0.04;
export const HEMI_SKY = '#fff6e0';
export const HEMI_GROUND = '#5f7fa8';
export const HEMI_INTENSITY = 0.45;
export const RIM_COLOR = '#9fc8ff';
export const RIM_INTENSITY = 0.4;

const BOARD_SHADOW_HALF = 14;
const SUN_DIR = new THREE.Vector3(12, 22, 10).normalize();
const SUN_DISTANCE = 40;

export function BoardLights() {
  const q = useQuality();
  const sun = useRef<THREE.DirectionalLight>(null!);
  const rim = useRef<THREE.DirectionalLight>(null!);
  const sunTarget = useMemo(() => new THREE.Object3D(), []);
  const rimTarget = useMemo(() => new THREE.Object3D(), []);
  const controls = useThree((s) => s.controls) as unknown as { target: THREE.Vector3 } | null;
  const focus = useMemo(() => new THREE.Vector3(), []);
  const view = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    if (!sun.current) return;
    if (controls?.target) focus.copy(controls.target);
    const texel = (BOARD_SHADOW_HALF * 2) / q.shadowMapSize;
    const x = Math.round(focus.x / texel) * texel;
    const z = Math.round(focus.z / texel) * texel;
    sunTarget.position.set(x, 0, z);
    sun.current.position.set(x + SUN_DIR.x * SUN_DISTANCE, SUN_DIR.y * SUN_DISTANCE, z + SUN_DIR.z * SUN_DISTANCE);
    sunTarget.updateMatrixWorld();
    view.subVectors(focus, camera.position).setY(0).normalize();
    rimTarget.position.copy(focus);
    rim.current.position.set(focus.x + view.x * 20, 14, focus.z + view.z * 20);
    rimTarget.updateMatrixWorld();
  });
  return (
    <>
      <hemisphereLight args={[HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY]} />
      <primitive object={sunTarget} />
      <primitive object={rimTarget} />
      <directionalLight
        key={q.shadowMapSize}
        ref={sun}
        target={sunTarget}
        intensity={2.3}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[q.shadowMapSize, q.shadowMapSize]}
        shadow-camera-left={-BOARD_SHADOW_HALF}
        shadow-camera-right={BOARD_SHADOW_HALF}
        shadow-camera-top={BOARD_SHADOW_HALF}
        shadow-camera-bottom={-BOARD_SHADOW_HALF}
        shadow-camera-near={1}
        shadow-camera-far={SUN_DISTANCE * 2}
        shadow-bias={SHADOW_BIAS}
        shadow-normalBias={SHADOW_NORMAL_BIAS}
      />
      <directionalLight ref={rim} target={rimTarget} intensity={RIM_INTENSITY} color={RIM_COLOR} />
    </>
  );
}

export function StageLights({ half = 4, position = [2, 6, 4], intensity = 2.1, mapSize }: { half?: number; position?: [number, number, number]; intensity?: number; mapSize?: number }) {
  const q = useQuality();
  const size = mapSize ?? Math.min(q.shadowMapSize, 2048);
  return (
    <>
      <hemisphereLight args={[HEMI_SKY, HEMI_GROUND, HEMI_INTENSITY]} />
      <directionalLight
        key={size}
        position={position}
        intensity={intensity}
        color="#fff3dc"
        castShadow
        shadow-mapSize={[size, size]}
        shadow-camera-left={-half}
        shadow-camera-right={half}
        shadow-camera-top={half}
        shadow-camera-bottom={-half}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
        shadow-bias={SHADOW_BIAS}
        shadow-normalBias={SHADOW_NORMAL_BIAS}
      />
      <directionalLight position={[-1.5, 3, -5]} intensity={RIM_INTENSITY} color={RIM_COLOR} />
    </>
  );
}
