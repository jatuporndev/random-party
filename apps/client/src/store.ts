import { create } from 'zustand';
import type { BattleState, GameAction, GameEvent, GameState, NewGameOptions } from '@rp/core';
import { emptyStats, type GameStats } from './ending/awards';

export type NewGameSetup = Omit<NewGameOptions, 'seed'>;
import type { QualityTier } from './render/quality';

export type Screen = 'menu' | 'setup' | 'game' | 'results' | 'gallery';

export interface Settings {
  music: number;
  sfx: number;
  speed: number;
  quality: QualityTier;
  reduceMotion?: boolean;
  aiBattles?: 'full' | 'short' | 'skip';
  lang?: 'en' | 'th';
  tips?: boolean;
}

export interface Banner {
  id: number;
  title: string;
  text?: string;
  tone: 'good' | 'bad' | 'info' | 'battle';
}

export interface MoveAnim {
  playerId: string;
  path: string[];
  from: string;
  start: number;
  stepMs: number;
}

export interface BattleFx {
  id: number;
  kind: 'reveal' | 'hit' | 'counter' | 'miss' | 'magic' | 'skill' | 'heal' | 'giveUp' | 'status';
  side: 'a' | 'b';
  amount?: number;
  text?: string;
}

export interface Presentation {
  battle?: BattleState;
  battleResult?: { winnerName: string; text: string; good: boolean };
  dice?: { value: number | null; rolling: boolean; t0?: number };
  fx: BattleFx[];
  reveal?: { offense: string; defense: string; attacker: 'a' | 'b' };
  flip?: { first: 'a' | 'b'; picked: number; name: string };
  shot?: { i: number; cut: 'intro' | 'short'; key: number };
  ceremony?: { start: number; each: number; order: string[] };
  roundCard?: boolean;
}

interface Store {
  screen: Screen;
  setupMode: 'local' | 'single';
  shown: GameState | null;
  busy: boolean;
  banners: Banner[];
  move: MoveAnim | null;
  pres: Presentation;
  stats: GameStats;
  ending: { start: number; skipped: boolean };
  lastSetup: NewGameSetup | null;
  hoverDest: string | null;
  camFree: boolean;
  modal: null | 'status' | 'pause' | 'settings' | 'help';
  statusPlayer: string | null;
  handoff: string | null;
  settings: Settings;
  qualityCap: QualityTier | null;
  dispatch: (playerId: string, action: GameAction) => void;
  setScreen: (s: Screen) => void;
  set: (p: Partial<Store>) => void;
  pushBanner: (b: Omit<Banner, 'id'>) => void;
  setPres: (p: Partial<Presentation>) => void;
}

const DEFAULT_SETTINGS: Settings = { music: 0.35, sfx: 0.7, speed: 1, quality: 'medium' };

const savedSettings = (): Settings => {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('rp.settings') ?? '{}') };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

let bannerId = 1;

export const useStore = create<Store>((set, get) => ({
  screen: 'menu',
  setupMode: 'local',
  shown: null,
  busy: false,
  banners: [],
  move: null,
  pres: { fx: [] },
  stats: emptyStats(),
  ending: { start: 0, skipped: false },
  lastSetup: null,
  hoverDest: null,
  camFree: false,
  modal: null,
  statusPlayer: null,
  handoff: null,
  settings: savedSettings(),
  qualityCap: null,
  dispatch: () => undefined,
  setScreen: (screen) => set({ screen }),
  set: (p) => {
    if (p.settings) localStorage.setItem('rp.settings', JSON.stringify(p.settings));
    set(p);
  },
  pushBanner: (b) => {
    const banner = { ...b, id: bannerId++ };
    set({ banners: [...get().banners, banner].slice(-3) });
    setTimeout(() => set({ banners: get().banners.filter((x) => x.id !== banner.id) }), 3800 / get().settings.speed);
  },
  setPres: (p) => set({ pres: { ...get().pres, ...p } }),
}));

export type { GameEvent };
