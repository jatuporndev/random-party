import { Html, RoundedBox } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { once } from '../render/cache';
import type { BoardMap, GameState } from '@rp/core';
import { t } from '../i18n';
import { timeline } from '../present/timeline';
import { useStore } from '../store';
import { FACE_VALUES, diceArc, faceUpQuaternion } from './dice';

const PIPS: Record<number, [number, number][]> = {
  1: [[0.5, 0.5]],
  2: [[0.27, 0.27], [0.73, 0.73]],
  3: [[0.25, 0.25], [0.5, 0.5], [0.75, 0.75]],
  4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
  5: [[0.25, 0.25], [0.75, 0.25], [0.5, 0.5], [0.25, 0.75], [0.75, 0.75]],
  6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
};

function faceTexture(v: number) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fffaf0';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = v === 1 ? '#e63946' : '#2a1b3d';
  for (const [x, y] of PIPS[v]) {
    g.beginPath();
    g.arc(x * 128, y * 128, v === 1 ? 17 : 12, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function Dice3D({ map, origin }: { map: BoardMap; origin: (s: GameState, map: BoardMap) => THREE.Vector3 }) {
  const dice = useStore((s) => s.pres.dice);
  const ref = useRef<THREE.Group>(null!);
  const mats = once('dice.mats', () => FACE_VALUES.map((v) => new THREE.MeshToonMaterial({ map: faceTexture(v) })));
  const state = useRef({ key: -1, t: 0, from: new THREE.Vector3(), to: new THREE.Vector3(), target: new THREE.Quaternion(), axis: new THREE.Vector3(1, 0, 0) });
  const q = useMemo(() => new THREE.Quaternion(), []);
  useFrame((_, delta) => {
    const g = ref.current;
    const d = useStore.getState().pres.dice;
    const shown = useStore.getState().shown;
    if (!g || !d || !shown || d.value == null) {
      if (g) g.visible = false;
      return;
    }
    const st = state.current;
    if (st.key !== d.t0) {
      st.key = d.t0 ?? 0;
      st.t = 0;
      const o = origin(shown, map);
      st.from.copy(o).add(new THREE.Vector3(0, 0.9, 0));
      st.to.copy(o).add(new THREE.Vector3(1.0, 0.45, 1.2));
      st.target.copy(faceUpQuaternion(d.value, Math.random() * Math.PI * 2));
      st.axis.set(Math.random() - 0.5, Math.random() * 0.3, Math.random() - 0.5).normalize();
    }
    st.t += Math.min(delta, 0.05) * timeline.rate;
    const arc = diceArc(st.t);
    g.visible = true;
    g.position.lerpVectors(st.from, st.to, Math.min(1, arc.k * 1.6));
    g.position.y = st.to.y + arc.y + (1 - Math.min(1, arc.k * 3)) * (st.from.y - st.to.y);
    const spin = Math.pow(1 - arc.k, 2) * 16;
    g.quaternion.copy(q.setFromAxisAngle(st.axis, spin).multiply(st.target));
    const squash = arc.landed ? 1 : 1 - Math.max(0, 0.06 - arc.y) * 2.5;
    g.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
  });
  return (
    <group ref={ref} visible={false}>
      <RoundedBox args={[0.75, 0.75, 0.75]} radius={0.12} smoothness={3} material={mats} castShadow />
      {dice && !dice.rolling && dice.value != null && (
        <Html position={[0, 0.75, 0]} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <div className="dice-steps">
            {dice.value === 1 ? t('dice.step') : t('dice.steps', { n: dice.value })}
          </div>
        </Html>
      )}
    </group>
  );
}
