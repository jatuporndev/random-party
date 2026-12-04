import { applyAction, createGame, nextAiStep, type GameEvent, type GameState } from '@rp/core';

export function simulateGame(seed: number, players = 4, maxRounds = 8, until?: (s: GameState) => boolean) {
  const classes = ['warrior', 'mage', 'thief', 'cleric', 'archer', 'knight'];
  let s = createGame({
    players: Array.from({ length: players }, (_, i) => ({ name: ['Pip', 'Hexa', 'Nibbles', 'Dame Clank'][i], classId: classes[(seed + i) % classes.length], control: 'ai' as const })),
    seed,
    maxRounds,
    mapId: 'cloverhart',
  });
  const events: GameEvent[] = [];
  for (let n = 0; n < 20000 && s.phase !== 'gameOver' && !until?.(s); n++) {
    const step = nextAiStep(s, seed);
    if (!step) break;
    const r = applyAction(s, step.playerId, step.action);
    if (!r.ok) break;
    s = r.state;
    events.push(...r.events);
  }
  return { state: s, events };
}
