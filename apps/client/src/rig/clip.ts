import * as THREE from 'three';
import type { ClipDef, Ease, Hand, Pose, RigEvent, Vec3 } from './types';

export interface Frame {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  sq: number;
  eyes: number;
  mouth: number;
  brow: number;
  glow: number;
  q: Map<string, THREE.Quaternion>;
  hR: Hand | null;
  hL: Hand | null;
  fR: Vec3 | null;
  fL: Vec3 | null;
}

export interface CompiledClip {
  dur: number;
  loop: boolean;
  keys: { t: number; e: Ease; f: Frame }[];
  events: { t: number; name: RigEvent }[];
}

const SCALARS = ['x', 'y', 'z', 'rx', 'ry', 'rz', 'sq', 'eyes', 'mouth', 'brow', 'glow'] as const;

export const NEUTRAL: Required<Omit<Pose, 'j' | 'hR' | 'hL' | 'fR' | 'fL'>> = {
  x: 0,
  y: 0,
  z: 0,
  rx: 0,
  ry: 0,
  rz: 0,
  sq: 1,
  eyes: 1,
  mouth: 0,
  brow: 0,
  glow: 0,
};

export const EASE: Record<Ease, (t: number) => number> = {
  linear: (t) => t,
  in: (t) => t * t,
  out: (t) => 1 - (1 - t) * (1 - t),
  inOut: (t) => t * t * (3 - 2 * t),
  in3: (t) => t * t * t,
  out3: (t) => 1 - Math.pow(1 - t, 3),
  outBack: (t) => {
    const c = 1.70158;
    const k = t - 1;
    return 1 + (c + 1) * k * k * k + c * k * k;
  },
  hold: (t) => (t >= 1 ? 1 : 0),
};

function mergePose(base: Pose, over: Pose): Pose {
  const out: Pose = { ...base, ...over };
  out.j = { ...(base.j ?? {}), ...(over.j ?? {}) };
  return out;
}

function eulerQuat(v: Vec3) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(v[0], v[1], v[2], 'YXZ'));
}

function toFrame(p: Pose): Frame {
  const f = { ...NEUTRAL } as Frame;
  for (const k of SCALARS) if (p[k] !== undefined) f[k] = p[k]!;
  f.q = new Map(Object.entries(p.j ?? {}).map(([k, v]) => [k, eulerQuat(v)]));
  f.hR = p.hR ?? null;
  f.hL = p.hL ?? null;
  f.fR = p.fR ?? null;
  f.fL = p.fL ?? null;
  return f;
}

export function compileClip(def: ClipDef, rest: Pose): CompiledClip {
  const keys = [...def.keys].sort((a, b) => a.t - b.t);
  let acc = rest;
  const out = keys.map((k) => {
    acc = mergePose(acc, k.p);
    return { t: k.t, e: k.e ?? 'inOut', f: toFrame(acc) };
  });
  if (def.loop && out.length && out[out.length - 1].t < def.dur) out.push({ t: def.dur, e: 'inOut', f: out[0].f });
  return { dur: def.dur, loop: !!def.loop, keys: out, events: [...(def.events ?? [])].sort((a, b) => a.t - b.t) };
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: Vec3, b: Vec3, t: number): Vec3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const IDENTITY = new THREE.Quaternion();

function lerpHand(a: Hand | null, b: Hand | null, t: number): Hand | null {
  if (!a || !b) return t < 0.5 ? a : b;
  return {
    g: lerp3(a.g, b.g, t),
    d: a.d && b.d ? lerp3(a.d, b.d, t) : t < 0.5 ? a.d : b.d,
    f: a.f && b.f ? lerp3(a.f, b.f, t) : t < 0.5 ? a.f : b.f,
  };
}

function lerpFoot(a: Vec3 | null, b: Vec3 | null, t: number): Vec3 | null {
  if (!a || !b) return t < 0.5 ? a : b;
  return lerp3(a, b, t);
}

export function blendFrames(a: Frame, b: Frame, t: number): Frame {
  if (t === 0) return a;
  if (t === 1) return b;
  const f = {} as Frame;
  for (const k of SCALARS) f[k] = lerp(a[k], b[k], t);
  f.q = new Map();
  for (const name of new Set([...a.q.keys(), ...b.q.keys()])) {
    f.q.set(name, new THREE.Quaternion().slerpQuaternions(a.q.get(name) ?? IDENTITY, b.q.get(name) ?? IDENTITY, t));
  }
  f.hR = lerpHand(a.hR, b.hR, t);
  f.hL = lerpHand(a.hL, b.hL, t);
  f.fR = lerpFoot(a.fR, b.fR, t);
  f.fL = lerpFoot(a.fL, b.fL, t);
  return f;
}

export function sampleClip(c: CompiledClip, time: number): Frame {
  const t = c.loop ? ((time % c.dur) + c.dur) % c.dur : Math.min(Math.max(time, 0), c.dur);
  const keys = c.keys;
  if (t <= keys[0].t) return keys[0].f;
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (t <= k.t) {
      const prev = keys[i - 1];
      const span = k.t - prev.t;
      const u = span > 0 ? (t - prev.t) / span : 1;
      return blendFrames(prev.f, k.f, EASE[k.e](u));
    }
  }
  return keys[keys.length - 1].f;
}
