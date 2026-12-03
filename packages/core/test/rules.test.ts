import { describe, expect, it } from 'vitest';
import {
  GUARD,
  attackDamage,
  counterDamage,
  createRng,
  monsterCombatant,
  physicalAccuracy,
  resolveExchange,
  MONSTERS,
  type Combatant,
} from '../src';

const fighter = (over: Partial<Combatant['stats']> = {}, extra: Partial<Combatant> = {}): Combatant => ({
  kind: 'player',
  id: 'x',
  name: 'X',
  hp: 100,
  maxHp: 100,
  stats: { hp: 100, at: 10, df: 5, mg: 4, sp: 6, ...over },
  statuses: [],
  level: 1,
  prof: 1,
  ...extra,
});

describe('accuracy', () => {
  it('uses SP/(SP+SP)*100+25', () => {
    expect(physicalAccuracy(10, 10)).toBe(75);
    expect(physicalAccuracy(6, 4)).toBe(85);
  });
  it('clamps between 50 and 100', () => {
    expect(physicalAccuracy(30, 10)).toBe(100);
    expect(physicalAccuracy(1, 20)).toBe(50);
  });
});

describe('damage formulas', () => {
  it('attack = (AT*2.8 - DF*1.2) * guard * prof * rand', () => {
    const rng = createRng(1);
    const d = attackDamage(fighter({ at: 10 }), fighter({ df: 5 }), 1, rng);
    expect([21, 23]).toContain(d);
  });
  it('proficiency multiplies damage by 1.3', () => {
    const lo = attackDamage(fighter({ at: 20 }), fighter({ df: 0 }), 1, { ...createRng(1), next: () => 0.9 } as never);
    const hi = attackDamage(fighter({ at: 20 }, { prof: 1.3 }), fighter({ df: 0 }), 1, { ...createRng(1), next: () => 0.9 } as never);
    expect(lo).toBe(Math.round(56 * 1.05));
    expect(hi).toBe(Math.round(56 * 1.3 * 1.05));
  });
  it('never deals less than 1', () => {
    expect(attackDamage(fighter({ at: 1 }), fighter({ df: 99 }), 1, createRng(3))).toBe(1);
  });
});

describe('command interactions', () => {
  it('counter fully negates a strike and hurts the striker', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = resolveExchange(fighter({ sp: 1 }), fighter({ sp: 99 }), 'strike', 'counter', 'monster', createRng(seed));
      expect(r.damageToDefender).toBe(0);
      expect(r.damageToAttacker).toBeGreaterThan(0);
    }
  });
  it('countering a normal attack takes 1.8x guard and cannot dodge', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = resolveExchange(fighter({ sp: 1 }), fighter({ sp: 99 }), 'attack', 'counter', 'monster', createRng(seed));
      expect(r.hit).toBe(true);
    }
    expect(GUARD.attack.counter).toBe(1.8);
    expect(GUARD.attack.defend).toBe(1.0);
  });
  it('defend is the best answer to attack, magic defend the best answer to magic', () => {
    expect(GUARD.attack.defend).toBeLessThan(GUARD.attack.magicDefend);
    expect(GUARD.magic.magicDefend).toBeLessThan(GUARD.magic.defend);
  });
  it('offensive magic always hits regardless of SP', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = resolveExchange(fighter({ sp: 1, mg: 20 }, { offenseMagic: 'spark' }), fighter({ sp: 99 }), 'magic', 'defend', 'monster', createRng(seed));
      expect(r.hit).toBe(true);
    }
  });
  it('give up always succeeds and takes no damage', () => {
    const r = resolveExchange(fighter(), fighter(), 'strike', 'giveUp', 'monster', createRng(9));
    expect(r.gaveUp).toBe(true);
    expect(r.damageToDefender).toBe(0);
  });
  it('counter damage uses the counterer AT+MG+SP', () => {
    const striker = fighter({ at: 10, df: 5 });
    const counterer = fighter({ at: 5, mg: 5, sp: 5 });
    const d = counterDamage(striker, counterer, { ...createRng(1), next: () => 0.9 } as never);
    expect(d).toBe(Math.round((15 * 4 + 5 * 2) * 1.05));
  });
  it('sleeping defenders take the helpless multiplier', () => {
    const sleeper = fighter({ df: 0 }, { statuses: [{ id: 'sleep', turns: 1 }] });
    const r = resolveExchange(fighter({ at: 10 }), sleeper, 'attack', 'defend', 'monster', { ...createRng(1), next: () => 0.9, chance: () => true } as never);
    expect(r.damageToDefender).toBe(Math.round(28 * 2.0 * 1.05));
  });
  it('monster combatants get innate magic only when MG is high', () => {
    expect(monsterCombatant(MONSTERS.jellop).offenseMagic).toBeUndefined();
    expect(monsterCombatant(MONSTERS.glacielle).offenseMagic).toBe('__innate');
  });
});
