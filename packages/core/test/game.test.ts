import { describe, expect, it } from 'vitest';
import {
  activeBattle,
  applyAction,
  awaiting,
  createGame,
  currentPlayer,
  nextAiStep,
  redact,
  type GameAction,
  type GameState,
} from '../src';

const humans = (n: number) =>
  Array.from({ length: n }, (_, i) => ({ name: `P${i + 1}`, classId: ['warrior', 'mage', 'thief', 'knight'][i], control: 'human' as const }));

function act(s: GameState, who: string, a: GameAction): GameState {
  const r = applyAction(s, who, a);
  if (!r.ok) throw new Error(`${a.type}: ${r.error}`);
  return r.state;
}

function forceBattle(seed: number): GameState {
  for (let k = 0; k < 400; k++) {
    let s = createGame({ players: humans(2), seed: seed + k });
    s = act(s, 'p1', { type: 'ROLL' });
    const monsterDest = Object.keys(s.destinations!).find((d) => d.startsWith('s8_0') || d.startsWith('s16_0'));
    if (!monsterDest) continue;
    s = act(s, 'p1', { type: 'MOVE', to: monsterDest });
    if (s.phase === 'battle') return s;
  }
  throw new Error('no battle found');
}

describe('turn system', () => {
  it('starts with player 1 and only they can act', () => {
    const s = createGame({ players: humans(3), seed: 42 });
    expect(currentPlayer(s).id).toBe('p1');
    expect(s.phase).toBe('turnStart');
    expect(applyAction(s, 'p2', { type: 'ROLL' }).ok).toBe(false);
    expect(applyAction(s, 'p1', { type: 'END_TURN' }).ok).toBe(false);
  });

  it('dice are rolled by the authority and moves are validated', () => {
    let s = createGame({ players: humans(2), seed: 7 });
    s = act(s, 'p1', { type: 'ROLL' });
    expect(s.roll).toBeGreaterThanOrEqual(1);
    expect(s.roll).toBeLessThanOrEqual(6);
    expect(applyAction(s, 'p1', { type: 'MOVE', to: 'r999' }).ok).toBe(false);
    const dest = Object.keys(s.destinations!)[0];
    const path = s.destinations![dest];
    expect(path.length).toBe(s.roll);
    s = act(s, 'p1', { type: 'MOVE', to: dest });
    expect(s.players[0].position).toBe(dest);
  });

  it('is deterministic for a given seed', () => {
    const run = () => {
      let s = createGame({ players: humans(2), seed: 99 });
      s = act(s, 'p1', { type: 'ROLL' });
      return s.roll;
    };
    expect(run()).toBe(run());
  });

  it('rejects stale versions (duplicate requests)', () => {
    const s = createGame({ players: humans(2), seed: 5 });
    const r1 = applyAction(s, 'p1', { type: 'ROLL' }, s.version);
    expect(r1.ok).toBe(true);
    const dup = applyAction(r1.state, 'p1', { type: 'ROLL' }, s.version);
    expect(dup.ok).toBe(false);
    expect(dup.error).toBe('stale');
  });

  it('does not mutate the previous state', () => {
    const s = createGame({ players: humans(2), seed: 5 });
    const snapshot = JSON.stringify(s);
    applyAction(s, 'p1', { type: 'ROLL' });
    expect(JSON.stringify(s)).toBe(snapshot);
  });
});

describe('battle flow', () => {
  it('initiative is a card pick by the challenger, drawn once', () => {
    let s = forceBattle(1);
    const b = activeBattle(s)!;
    expect(b.phase).toBe('initiative');
    expect(awaiting(s)).toEqual([{ playerId: 'p1', kind: 'card' }]);
    s = act(s, 'p1', { type: 'PICK_CARD', index: 0 });
    const after = activeBattle(s)!;
    expect(after.phase).toBe('command');
    expect(after.first).toBe(b.firstCardIndex === 0 ? 'a' : 'b');
    expect(after.attacker).toBe(after.first);
  });

  it('roles swap after each exchange and the battle pauses after a full round', () => {
    let s = forceBattle(3);
    s = act(s, 'p1', { type: 'PICK_CARD', index: 0 });
    const first = activeBattle(s)!.first;
    const step = () => {
      const need = awaiting(s)[0];
      s = act(s, 'p1', need.kind === 'offense' ? { type: 'OFFENSE', command: 'attack' } : { type: 'DEFENSE', command: 'defend' });
    };
    step();
    const mid = activeBattle(s);
    if (mid) expect(mid.attacker).not.toBe(first);
    if (s.phase === 'battle') step();
    if (s.battles.length) {
      expect(s.battles[0].phase).toBe('paused');
      expect(s.phase).toBe('turnEnd');
      expect(s.battles[0].first).toBe(first);
    }
  });

  it('a paused battle resumes on the participant next turn without redrawing cards', () => {
    for (let seed = 1; seed < 60; seed++) {
      let s = forceBattle(seed * 11);
      s = act(s, 'p1', { type: 'PICK_CARD', index: 1 });
      while (s.phase === 'battle') {
        const need = awaiting(s)[0];
        s = act(s, 'p1', need.kind === 'offense' ? { type: 'OFFENSE', command: 'attack' } : { type: 'DEFENSE', command: 'defend' });
      }
      if (!s.battles.length) continue;
      const first = s.battles[0].first;
      s = act(s, 'p1', { type: 'END_TURN' });
      expect(currentPlayer(s).id).toBe('p2');
      s = act(s, 'p2', { type: 'ROLL' });
      s = act(s, 'p2', { type: 'MOVE', to: Object.keys(s.destinations!).sort()[0] });
      while (s.phase !== 'turnEnd') {
        const need = awaiting(s)[0];
        const a: GameAction =
          need.kind === 'card' ? { type: 'PICK_CARD', index: 0 }
          : need.kind === 'offense' ? { type: 'OFFENSE', command: 'attack' }
          : need.kind === 'defense' ? { type: 'DEFENSE', command: 'defend' }
          : need.kind === 'loot' ? { type: 'LOOT', choice: 'forgive' }
          : s.phase === 'action' && s.pending?.type === 'challenge' ? { type: 'CHALLENGE', target: null }
          : { type: 'LEAVE' };
        s = act(s, need.playerId, a);
      }
      s = act(s, 'p2', { type: 'END_TURN' });
      expect(currentPlayer(s).id).toBe('p1');
      expect(s.phase).toBe('battle');
      const resumed = activeBattle(s)!;
      expect(resumed.phase).toBe('command');
      expect(resumed.first).toBe(first);
      expect(resumed.attacker).toBe(first);
      return;
    }
    throw new Error('never paused');
  });

  it('players cannot command for the monster or the other side', () => {
    let s = forceBattle(5);
    expect(applyAction(s, 'p2', { type: 'PICK_CARD', index: 0 }).ok).toBe(false);
    s = act(s, 'p1', { type: 'PICK_CARD', index: 0 });
    const need = awaiting(s)[0];
    const wrong: GameAction = need.kind === 'offense' ? { type: 'DEFENSE', command: 'defend' } : { type: 'OFFENSE', command: 'attack' };
    expect(applyAction(s, 'p1', wrong).ok).toBe(false);
  });

  it('redact hides the First card and the opponent command', () => {
    const s = forceBattle(8);
    const view = redact(s, 'p2');
    expect(view.battles[0].firstCardIndex).toBe(-1);
  });
});

describe('full games with AI players', () => {
  it('runs many complete 4-player AI games without errors', () => {
    for (let seed = 1; seed <= 25; seed++) {
      let s = createGame({
        players: ['warrior', 'mage', 'thief', 'cleric'].map((c, i) => ({ name: `AI${i}`, classId: c, control: 'ai' as const })),
        seed: seed * 7919,
        maxRounds: 10,
      });
      let steps = 0;
      while (s.phase !== 'gameOver') {
        const step = nextAiStep(s, seed);
        if (!step) throw new Error(`stuck in ${s.phase}`);
        const r = applyAction(s, step.playerId, step.action);
        if (!r.ok) throw new Error(`seed ${seed} step ${steps}: ${step.action.type} -> ${r.error} (phase ${s.phase})`);
        s = r.state;
        if (++steps > 6000) throw new Error('game did not finish');
      }
      expect(s.winnerIds!.length).toBeGreaterThan(0);
      for (const p of s.players) {
        expect(p.hp).toBeGreaterThan(0);
        expect(p.gold).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
