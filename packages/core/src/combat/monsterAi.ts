import type { Rng } from '../rng';
import type { BattleState, Combatant, DefenseCommand, MonsterAiProfile, OffenseCommand } from '../types';
import { availableDefense, availableOffense } from './battle';

const OFFENSE_WEIGHTS: Record<MonsterAiProfile, Record<OffenseCommand, number>> = {
  brute: { attack: 45, strike: 35, magic: 5, skill: 15 },
  cautious: { attack: 60, strike: 10, magic: 15, skill: 15 },
  trickster: { attack: 35, strike: 25, magic: 10, skill: 30 },
  caster: { attack: 20, strike: 5, magic: 50, skill: 25 },
  balanced: { attack: 45, strike: 20, magic: 15, skill: 20 },
  boss: { attack: 35, strike: 30, magic: 10, skill: 25 },
};

const DEFENSE_WEIGHTS: Record<MonsterAiProfile, Record<DefenseCommand, number>> = {
  brute: { defend: 50, counter: 45, magicDefend: 5, giveUp: 0 },
  cautious: { defend: 70, counter: 10, magicDefend: 15, giveUp: 5 },
  trickster: { defend: 45, counter: 35, magicDefend: 15, giveUp: 5 },
  caster: { defend: 40, counter: 10, magicDefend: 50, giveUp: 0 },
  balanced: { defend: 60, counter: 25, magicDefend: 15, giveUp: 0 },
  boss: { defend: 60, counter: 20, magicDefend: 20, giveUp: 0 },
};

export function chooseMonsterOffense(self: Combatant, _foe: Combatant, rng: Rng): OffenseCommand {
  const options = availableOffense(self);
  const w = OFFENSE_WEIGHTS[self.ai ?? 'balanced'];
  return rng.weighted(options.map((c) => ({ weight: w[c], value: c })));
}

export function chooseMonsterDefense(self: Combatant, foe: Combatant, b: BattleState, rng: Rng, incoming: OffenseCommand): DefenseCommand {
  const options = availableDefense(self, b);
  if (self.ai === 'boss' && incoming === 'strike' && options.includes('counter')) return 'counter';
  const w = { ...DEFENSE_WEIGHTS[self.ai ?? 'balanced'] };
  if (self.hp / self.maxHp > 0.35) w.giveUp = 0;
  if (foe.stats.mg > foe.stats.at) w.magicDefend += 25;
  return rng.weighted(options.map((c) => ({ weight: w[c], value: c })));
}
