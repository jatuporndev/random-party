import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { once } from './cache';
import { TABLE_Y } from '../board/diorama';
import { woodTexture } from '../board/terrainArt';

export const TABLE_FOG = '#140d09';

const moteTexture = () =>
  once('tex.mote', () => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,240,200,1)');
    gr.addColorStop(0.35, 'rgba(255,220,150,0.45)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

function Motes({ count = 140, spread = 34 }: { count?: number; spread?: number }) {
  const ref = useRef<THREE.Points>(null!);
  const { geo, seeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      seeds.set([Math.random() * spread * 2 - spread, Math.random() * 9 - 1, Math.random() * spread * 2 - spread], i * 3);
    }
    pos.set(seeds);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    return { geo, seeds };
  }, [count, spread]);
  useEffect(() => () => geo.dispose(), [geo]);
  const mat = useMemo(
    () => new THREE.PointsMaterial({ map: moteTexture(), size: 0.22, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false }),
    [],
  );
  useFrame(({ clock }) => {
    const p = geo.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const k = i * 3;
      const rise = (seeds[k + 1] + 1 + t * (0.12 + (i % 7) * 0.02)) % 10;
      p.setXYZ(i, seeds[k] + Math.sin(t * 0.3 + i) * 0.6, rise - 1, seeds[k + 2] + Math.cos(t * 0.25 + i * 1.7) * 0.6);
    }
    p.needsUpdate = true;
    mat.opacity = 0.55 + Math.sin(t * 0.7) * 0.15;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} />;
}

export function Table() {
  const mat = once('mat.table', () => {
    const tex = woodTexture();
    tex.repeat.set(10, 10);
    return new THREE.MeshStandardMaterial({ map: tex, color: new THREE.Color(0.72, 0.72, 0.72), roughness: 0.62, metalness: 0.02 });
  });
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, TABLE_Y, 0]} material={mat} receiveShadow>
      <planeGeometry args={[200, 200]} />
    </mesh>
  );
}

export function Tabletop({ near = 38, far = 80, motes = true }: { near?: number; far?: number; motes?: boolean }) {
  return (
    <>
      <color attach="background" args={[TABLE_FOG]} />
      <fog attach="fog" args={[TABLE_FOG, near, far]} />
      {motes && <Motes />}
    </>
  );
}
