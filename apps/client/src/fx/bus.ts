import type * as THREE from 'three';

export type FxKind = 'spark' | 'ring' | 'star' | 'slash' | 'dome' | 'bolt' | 'rise' | 'dust' | 'burst' | 'number' | 'quake' | 'notes' | 'coins';

export interface FxEvent {
  kind: FxKind;
  at: THREE.Vector3;
  to?: THREE.Vector3;
  color: string;
  color2?: string;
  size?: number;
  count?: number;
  dur?: number;
  text?: string;
  tone?: 'hit' | 'heal' | 'miss' | 'big' | 'info';
  dir?: number;
}

type Listener = (e: FxEvent) => void;
const listeners = new Set<Listener>();

export const fxBus = {
  emit(e: FxEvent) {
    for (const fn of listeners) fn(e);
  },
  on(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
};

export const camFx = {
  trauma: 0,
  focus: 0,
  zoom: 0,
  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  },
};

export type Element = 'fire' | 'ice' | 'bolt' | 'arcane' | 'poison' | 'holy' | 'earth' | 'sleep';

export const ELEMENT_COLOR: Record<Element, [string, string]> = {
  fire: ['#ff7a1a', '#ffe066'],
  ice: ['#7fdcff', '#ffffff'],
  bolt: ['#fff27a', '#7fb8ff'],
  arcane: ['#b18cff', '#ffd6ff'],
  poison: ['#7ee05a', '#d6ff9a'],
  holy: ['#fff2b0', '#ffffff'],
  earth: ['#c9894a', '#f2d29b'],
  sleep: ['#ff9ad8', '#d6c8ff'],
};

export const anchors = new Map<string, () => import('three').Vector3>();

export function emitAt(id: string, make: (p: import('three').Vector3) => FxEvent[]) {
  const a = anchors.get(id);
  if (!a) return;
  for (const e of make(a())) fxBus.emit(e);
}
