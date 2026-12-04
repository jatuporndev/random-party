import { scoreOf, type GameState, type PlayerState } from '@rp/core';

export interface GameStats {
  bestHit: Record<string, number>;
  mishaps: Record<string, number>;
}

export const emptyStats = (): GameStats => ({ bestHit: {}, mishaps: {} });

export function rankPlayers(s: GameState) {
  return [...s.players].map((p) => ({ p, score: scoreOf(s, p) })).sort((a, b) => b.score - a.score);
}

export interface Award {
  id: 'slayer' | 'hitter' | 'trap' | 'rich' | 'level';
  player: PlayerState;
  value: number;
}

function best(players: PlayerState[], value: (p: PlayerState) => number) {
  let top: PlayerState | null = null;
  let v = 0;
  for (const p of players) {
    const x = value(p);
    if (x > v) {
      v = x;
      top = p;
    }
  }
  return top ? { player: top, value: v } : null;
}

export function computeAwards(s: GameState, stats: GameStats): Award[] {
  const out: Award[] = [];
  const add = (id: Award['id'], r: { player: PlayerState; value: number } | null) => r && out.push({ id, ...r });
  add('slayer', best(s.players, (p) => p.kills));
  add('hitter', best(s.players, (p) => stats.bestHit[p.id] ?? 0));
  add('trap', best(s.players, (p) => stats.mishaps[p.id] ?? 0));
  add('rich', best(s.players, (p) => p.gold));
  if (out.length < 4) add('level', best(s.players, (p) => p.level));
  return out.slice(0, 4);
}

export const REVEAL_MS = 1500;

export function revealedCount(start: number, total: number, skipped: boolean) {
  if (skipped) return total;
  return Math.max(0, Math.min(total, Math.floor((performance.now() - start) / REVEAL_MS) + 1));
}
