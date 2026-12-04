import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { once } from '../render/cache';
import { timeline } from '../present/timeline';
import { fxBus, type FxEvent } from './bus';

const MAX = 512;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _c = new THREE.Color();

class Pool {
  pos = new Float32Array(MAX * 3);
  vel = new Float32Array(MAX * 3);
  life = new Float32Array(MAX);
  max = new Float32Array(MAX);
  size = new Float32Array(MAX);
  grav = new Float32Array(MAX);
  drag = new Float32Array(MAX);
  col = new Float32Array(MAX * 3);
  next = 0;

  spawn(at: THREE.Vector3, opts: { count: number; color: string; color2?: string; speed: number; up?: number; grav?: number; life?: number; size?: number; spread?: number; drag?: number; dir?: THREE.Vector3 }) {
    const a = new THREE.Color(opts.color);
    const b = new THREE.Color(opts.color2 ?? opts.color);
    for (let n = 0; n < opts.count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % MAX;
      const sp = opts.spread ?? 0.05;
      this.pos.set([at.x + (Math.random() - 0.5) * sp, at.y + (Math.random() - 0.5) * sp, at.z + (Math.random() - 0.5) * sp], i * 3);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(opts.speed * (0.4 + Math.random() * 0.8));
      if (opts.dir) v.addScaledVector(opts.dir, opts.speed * 0.8);
      v.y += opts.up ?? 0;
      this.vel.set([v.x, v.y, v.z], i * 3);
      const l = (opts.life ?? 0.6) * (0.6 + Math.random() * 0.6);
      this.life[i] = l;
      this.max[i] = l;
      this.size[i] = (opts.size ?? 1) * (0.6 + Math.random() * 0.8);
      this.grav[i] = opts.grav ?? 4;
      this.drag[i] = opts.drag ?? 1.5;
      _c.copy(a).lerp(b, Math.random());
      this.col.set([_c.r, _c.g, _c.b], i * 3);
    }
  }
}

export const particles = new Pool();

function Particles() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geo = once('fx.sparkGeo', () => new THREE.OctahedronGeometry(0.055, 0));
  const mat = once('fx.sparkMat', () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  useEffect(() => {
    const m = ref.current;
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
    m.frustumCulled = false;
  }, []);
  useFrame((_, delta) => {
    const m = ref.current;
    const dt = Math.min(delta, 0.05) * timeline.scale * timeline.rate;
    const P = particles;
    let shown = 0;
    for (let i = 0; i < MAX; i++) {
      if (P.life[i] <= 0) continue;
      P.life[i] -= dt;
      const k = Math.max(0, P.life[i] / P.max[i]);
      const d = Math.exp(-P.drag[i] * dt);
      P.vel[i * 3] *= d;
      P.vel[i * 3 + 1] = P.vel[i * 3 + 1] * d - P.grav[i] * dt;
      P.vel[i * 3 + 2] *= d;
      P.pos[i * 3] += P.vel[i * 3] * dt;
      P.pos[i * 3 + 1] = Math.max(0.02, P.pos[i * 3 + 1] + P.vel[i * 3 + 1] * dt);
      P.pos[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
      const s = P.size[i] * (k < 0.3 ? k / 0.3 : 1);
      _m.compose(_p.set(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2]), _q.setFromAxisAngle(_s.set(0, 1, 0), i + P.life[i] * 6), _s.set(s, s, s));
      m.setMatrixAt(shown, _m);
      m.instanceColor!.setXYZ(shown, P.col[i * 3] * (0.4 + k), P.col[i * 3 + 1] * (0.4 + k), P.col[i * 3 + 2] * (0.4 + k));
      shown++;
    }
    m.count = shown;
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, MAX]} renderOrder={10} />;
}

function starGeometry() {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 1 : 0.22;
    const x = Math.sin(a) * r;
    const y = Math.cos(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return new THREE.ShapeGeometry(s);
}

const GEO = {
  star: starGeometry(),
  ring: new THREE.RingGeometry(0.82, 1, 40),
  slash: new THREE.RingGeometry(0.85, 1, 32, 1, 0, Math.PI * 0.9),
  dome: new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
  orb: new THREE.SphereGeometry(1, 16, 10),
  flat: new THREE.RingGeometry(0.9, 1, 48),
};

function additive(color: string, opacity = 1, side: THREE.Side = THREE.DoubleSide) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side });
}

interface Live {
  id: number;
  e: FxEvent;
}

function useClock(dur: number, done: () => void) {
  const t = useRef(0);
  const fired = useRef(false);
  useFrame((_, delta) => {
    t.current += Math.min(delta, 0.05) * timeline.scale * timeline.rate;
    if (t.current >= dur && !fired.current) {
      fired.current = true;
      done();
    }
  });
  return t;
}

function Billboard({ e, geo, dur, grow, spin = 0, done }: { e: FxEvent; geo: THREE.BufferGeometry; dur: number; grow: [number, number]; spin?: number; done: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => additive(e.color), [e.color]);
  const t = useClock(dur, done);
  useFrame(({ camera }) => {
    const k = Math.min(1, t.current / dur);
    const m = ref.current;
    m.position.copy(e.at);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(spin * k + (e.dir ?? 0));
    const s = (e.size ?? 1) * THREE.MathUtils.lerp(grow[0], grow[1], 1 - Math.pow(1 - k, 3));
    m.scale.setScalar(Math.max(0.001, s));
    mat.opacity = k < 0.15 ? 1 : 1 - (k - 0.15) / 0.85;
  });
  useEffect(() => () => mat.dispose(), [mat]);
  return <mesh ref={ref} geometry={geo} material={mat} renderOrder={11} />;
}

function Dome({ e, done }: { e: FxEvent; done: () => void }) {
  const ref = useRef<THREE.Group>(null!);
  const shell = useMemo(() => additive(e.color, 0.3, THREE.FrontSide), [e.color]);
  const rim = useMemo(() => additive(e.color2 ?? '#ffffff', 0.9), [e.color2]);
  const dur = e.dur ?? 0.9;
  const t = useClock(dur, done);
  useFrame(() => {
    const k = Math.min(1, t.current / dur);
    const g = ref.current;
    g.position.copy(e.at);
    const pop = k < 0.12 ? THREE.MathUtils.lerp(0.4, 1.08, k / 0.12) : k < 0.2 ? THREE.MathUtils.lerp(1.08, 1, (k - 0.12) / 0.08) : 1;
    g.scale.setScalar((e.size ?? 1) * pop);
    const fade = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
    shell.opacity = 0.28 * fade + (k < 0.2 ? 0.3 * (1 - k / 0.2) : 0);
    rim.opacity = 0.9 * fade;
  });
  useEffect(
    () => () => {
      shell.dispose();
      rim.dispose();
    },
    [shell, rim],
  );
  return (
    <group ref={ref}>
      <mesh geometry={GEO.dome} material={shell} renderOrder={12} />
      <mesh geometry={GEO.flat} material={rim} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} renderOrder={12} />
    </group>
  );
}

function Bolt({ e, done }: { e: FxEvent; done: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const core = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => additive(e.color), [e.color]);
  const coreMat = useMemo(() => additive(e.color2 ?? '#ffffff'), [e.color2]);
  const dur = e.dur ?? 0.3;
  const t = useClock(dur, () => {
    particles.spawn(e.to!, { count: 36, color: e.color, color2: e.color2, speed: 3.2, up: 1.2, life: 0.55, size: 1.3, grav: 3 });
    done();
  });
  const p = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const k = Math.min(1, t.current / dur);
    p.lerpVectors(e.at, e.to!, k);
    p.y += Math.sin(k * Math.PI) * 0.35;
    ref.current.position.copy(p);
    core.current.position.copy(p);
    const s = (e.size ?? 1) * (0.16 + Math.sin(t.current * 40) * 0.02);
    ref.current.scale.setScalar(s);
    core.current.scale.setScalar(s * 0.55);
    if (timeline.scale > 0) particles.spawn(p, { count: 2, color: e.color, color2: e.color2, speed: 0.4, up: 0.2, life: 0.35, size: 0.9, grav: 0 });
  });
  useEffect(
    () => () => {
      mat.dispose();
      coreMat.dispose();
    },
    [mat, coreMat],
  );
  return (
    <>
      <mesh ref={ref} geometry={GEO.orb} material={mat} renderOrder={12} />
      <mesh ref={core} geometry={GEO.orb} material={coreMat} renderOrder={13} />
    </>
  );
}

function Rise({ e, done }: { e: FxEvent; done: () => void }) {
  const dur = e.dur ?? 1;
  const acc = useRef(0);
  useClock(dur, done);
  useFrame((_, delta) => {
    acc.current += Math.min(delta, 0.05) * timeline.scale * timeline.rate;
    while (acc.current > 0.03) {
      acc.current -= 0.03;
      const a = Math.random() * Math.PI * 2;
      const r = (e.size ?? 0.5) * Math.sqrt(Math.random());
      particles.spawn(new THREE.Vector3(e.at.x + Math.cos(a) * r, e.at.y + Math.random() * 0.2, e.at.z + Math.sin(a) * r), { count: 1, color: e.color, color2: e.color2, speed: 0.1, up: 1.4, grav: -0.6, life: 0.9, size: 1.1, drag: 0.3 });
    }
  });
  return <Billboard e={{ ...e, at: e.at.clone().setY(0.05) }} geo={GEO.ring} dur={dur} grow={[0.3, 1.2]} done={() => {}} />;
}

function Quake({ e, done }: { e: FxEvent; done: () => void }) {
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => additive(e.color, 0.9), [e.color]);
  const dur = e.dur ?? 0.7;
  const t = useClock(dur, done);
  useFrame(() => {
    const k = Math.min(1, t.current / dur);
    ref.current.position.set(e.at.x, 0.04, e.at.z);
    ref.current.scale.setScalar(0.2 + k * (e.size ?? 3));
    mat.opacity = 0.9 * (1 - k);
  });
  useEffect(() => () => mat.dispose(), [mat]);
  return <mesh ref={ref} geometry={GEO.flat} material={mat} rotation={[-Math.PI / 2, 0, 0]} renderOrder={11} />;
}

function Label({ e, done }: { e: FxEvent; done: () => void }) {
  const dur = e.dur ?? 1.2;
  const ref = useRef<THREE.Group>(null!);
  const text = useRef<HTMLDivElement>(null);
  const t = useClock(dur, done);
  useFrame(() => {
    const k = Math.min(1, t.current / dur);
    ref.current.position.set(e.at.x, e.at.y + 0.25 + 0.5 * (1 - Math.pow(1 - k, 2)), e.at.z);
    if (!text.current) return;
    const pop = k < 0.12 ? 0.2 + (k / 0.12) * 1.15 : k < 0.24 ? 1.35 - ((k - 0.12) / 0.12) * 0.35 : 1 - Math.max(0, k - 0.75) * 0.2;
    text.current.style.transform = `scale(${pop})`;
    text.current.style.opacity = String(k < 0.12 ? k / 0.12 : k > 0.75 ? Math.max(0, (1 - k) / 0.25) : 1);
  });
  return (
    <group ref={ref}>
      <Html center zIndexRange={[40, 30]} style={{ pointerEvents: 'none' }}>
        <div ref={text} className={`fx3d fx3d-${e.tone ?? 'hit'} ${e.kind === 'notes' ? 'fx3d-notes' : ''}`} style={{ opacity: 0 }}>
          {e.text}
        </div>
      </Html>
    </group>
  );
}

const COINS = 48;
const coinState = { pos: new Float32Array(COINS * 3), vel: new Float32Array(COINS * 3), life: new Float32Array(COINS), floor: new Float32Array(COINS), next: 0 };

function spawnCoins(at: THREE.Vector3, count: number) {
  for (let n = 0; n < count; n++) {
    const i = coinState.next;
    coinState.next = (coinState.next + 1) % COINS;
    const a = Math.random() * Math.PI * 2;
    const r = 0.6 + Math.random() * 1.2;
    coinState.pos.set([at.x, at.y, at.z], i * 3);
    coinState.vel.set([Math.cos(a) * r, 3 + Math.random() * 2.5, Math.sin(a) * r], i * 3);
    coinState.life[i] = 1.1 + Math.random() * 0.4 + n * 0.02;
    coinState.floor[i] = at.y - 1.3;
  }
}

function Coins() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const geo = once('fx.coinGeo', () => new THREE.CylinderGeometry(0.1, 0.1, 0.03, 14).rotateX(Math.PI / 2));
  const mat = once('fx.coinMat', () => new THREE.MeshToonMaterial({ color: '#ffd23f', emissive: '#a86b00', emissiveIntensity: 0.4 }));
  useEffect(() => {
    ref.current.frustumCulled = false;
  }, []);
  useFrame(({ clock }, delta) => {
    const m = ref.current;
    const dt = Math.min(delta, 0.05) * timeline.scale * timeline.rate;
    const C = coinState;
    let shown = 0;
    for (let i = 0; i < COINS; i++) {
      if (C.life[i] <= 0) continue;
      C.life[i] -= dt;
      C.vel[i * 3 + 1] -= 9 * dt;
      for (let k = 0; k < 3; k++) C.pos[i * 3 + k] += C.vel[i * 3 + k] * dt;
      if (C.pos[i * 3 + 1] < C.floor[i]) {
        C.pos[i * 3 + 1] = C.floor[i];
        C.vel[i * 3 + 1] *= -0.35;
        C.vel[i * 3] *= 0.6;
        C.vel[i * 3 + 2] *= 0.6;
      }
      const s = Math.min(1, C.life[i] / 0.25);
      _m.compose(_p.set(C.pos[i * 3], C.pos[i * 3 + 1], C.pos[i * 3 + 2]), _q.setFromAxisAngle(_s.set(0, 1, 0), clock.elapsedTime * 9 + i), _s.set(s, s, s));
      m.setMatrixAt(shown++, _m);
    }
    m.count = shown;
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, COINS]} castShadow />;
}

let uid = 1;

export function FxStage() {
  const [live, setLive] = useState<Live[]>([]);
  useEffect(() => {
    const off = fxBus.on((e) => {
        switch (e.kind) {
          case 'spark':
            particles.spawn(e.at, { count: e.count ?? 22, color: e.color, color2: e.color2, speed: 4 * (e.size ?? 1), up: 1.5, life: 0.45, size: 1, grav: 7 });
            return;
          case 'dust':
            particles.spawn(e.at, { count: e.count ?? 8, color: e.color, color2: e.color2, speed: 0.9, up: 0.6, life: 0.6, size: 1.6, grav: 0.5, drag: 3 });
            return;
          case 'burst':
            particles.spawn(e.at, { count: e.count ?? 60, color: e.color, color2: e.color2, speed: 3.5 * (e.size ?? 1), up: 1.2, life: 0.8, size: 1.5, grav: 2 });
            return;
          case 'coins':
            spawnCoins(e.at, Math.round(e.count ?? 10));
            particles.spawn(e.at, { count: 14, color: e.color, color2: e.color2, speed: 2.5, up: 2, life: 0.6, size: 1, grav: 5 });
            return;
          default:
            setLive((l) => [...l, { id: uid++, e }]);
        }
      });
    return () => {
      off();
    };
  }, []);
  const remove = (id: number) => setLive((l) => l.filter((x) => x.id !== id));
  return (
    <group>
      <Particles />
      <Coins />
      {live.map(({ id, e }) => {
        const done = () => remove(id);
        switch (e.kind) {
          case 'star':
            return <Billboard key={id} e={e} geo={GEO.star} dur={e.dur ?? 0.22} grow={[0.2, 0.75]} spin={0.6} done={done} />;
          case 'ring':
            return <Billboard key={id} e={e} geo={GEO.ring} dur={e.dur ?? 0.3} grow={[0.1, 1]} done={done} />;
          case 'slash':
            return <Billboard key={id} e={e} geo={GEO.slash} dur={e.dur ?? 0.24} grow={[0.7, 1.05]} spin={1.4} done={done} />;
          case 'dome':
            return <Dome key={id} e={e} done={done} />;
          case 'bolt':
            return <Bolt key={id} e={e} done={done} />;
          case 'rise':
            return <Rise key={id} e={e} done={done} />;
          case 'quake':
            return <Quake key={id} e={e} done={done} />;
          case 'number':
          case 'notes':
            return <Label key={id} e={e} done={done} />;
          default:
            return null;
        }
      })}
    </group>
  );
}
