import type * as THREE from 'three';

export type Vec3 = [number, number, number];

export const CLIP_NAMES = [
  'idle',
  'walk',
  'attack',
  'strike',
  'magic',
  'skill',
  'defend',
  'counter',
  'magicDefend',
  'giveUp',
  'dodge',
  'hit',
  'hitHeavy',
  'useItem',
  'victory',
  'ko',
] as const;

export type ClipName = (typeof CLIP_NAMES)[number];

export type RigEvent = 'impact' | 'step' | 'release';

export type Ease = 'linear' | 'in' | 'out' | 'inOut' | 'in3' | 'out3' | 'outBack' | 'hold';

export interface Hand {
  g: Vec3;
  d?: Vec3;
  f?: Vec3;
}

export interface Pose {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sq?: number;
  eyes?: number;
  mouth?: number;
  brow?: number;
  glow?: number;
  j?: Record<string, Vec3>;
  hR?: Hand | null;
  hL?: Hand | null;
  fR?: Vec3 | null;
  fL?: Vec3 | null;
}

export interface Key {
  t: number;
  p: Pose;
  e?: Ease;
}

export interface ClipDef {
  dur: number;
  loop?: boolean;
  keys: Key[];
  events?: { t: number; name: RigEvent }[];
}

export type SocketName = 'head' | 'handR' | 'handL' | 'chest' | 'ground';

export interface FigureHandle {
  play(clip: ClipName, opts?: { loop?: boolean; speed?: number; offset?: number }): Promise<void>;
  until(event: RigEvent): Promise<void>;
  socket(name: SocketName): THREE.Object3D;
  setTimeScale(k: number): void;
}

export interface FigureAnim {
  kind: ClipName;
  t0: number;
  pre?: ClipName;
}

export const IMPACT_AT: Record<'attack' | 'strike' | 'magic' | 'skill', number> = { attack: 0.42, strike: 0.66, magic: 0.62, skill: 0.56 };
