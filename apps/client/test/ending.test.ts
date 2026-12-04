import { describe, expect, it } from 'vitest';
import { scoreOf } from '@rp/core';
import { computeAwards, emptyStats, rankPlayers } from '../src/ending/awards';
import { simulateGame } from '../src/host/simulate';

describe('ending', () => {
  for (const seed of [3, 17, 99]) {
    it(`ranks by core score and gives at least three awards (seed ${seed})`, () => {
      const { state, events } = simulateGame(seed, 4, 6);
      expect(state.phase).toBe('gameOver');
      const ranked = rankPlayers(state);
      for (const r of ranked) expect(r.score).toBe(scoreOf(state, r.p));
      for (let i = 1; i < ranked.length; i++) expect(ranked[i - 1].score).toBeGreaterThanOrEqual(ranked[i].score);
      const stats = emptyStats();
      for (const e of events) {
        if (e.type === 'damage') stats.mishaps[e.playerId] = (stats.mishaps[e.playerId] ?? 0) + 1;
      }
      for (const p of state.players) stats.bestHit[p.id] = 10 + p.level;
      const awards = computeAwards(state, stats);
      expect(awards.length).toBeGreaterThanOrEqual(3);
      expect(new Set(awards.map((a) => a.id)).size).toBe(awards.length);
    });
  }
});
