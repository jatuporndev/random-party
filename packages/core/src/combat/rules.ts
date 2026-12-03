import { SKILLS } from '../data/classes';
import { ITEMS } from '../data/items';
import type { Rng } from '../rng';
import type { BattleState, Combatant, DefenseCommand, ExchangeResult, OffenseCommand, StatusId } from '../types';

export const BATTLE_RULES = {
  roundsPerBoardTurn: 1,

  redrawCardsEachRound: false,

  minAccuracy: 50,
  maxAccuracy: 100,

  variance: [0.95, 1.05] as const,

  proficiency: 1.3,

  giveUpAlwaysSucceeds: true,

  canGiveUpVsBoss: false,

  innateSpellPower: 1.0,
  innateWardPower: 0.2,

  minDamage: 1,
};

export const GUARD: Record<'attack' | 'magic' | 'strike', Record<'defend' | 'magicDefend' | 'counter' | 'helpless', number>> = {
  attack: { defend: 1.0, magicDefend: 1.4, counter: 1.8, helpless: 2.0 },
  magic: { defend: 1.4, magicDefend: 1.0, counter: 1.8, helpless: 2.0 },
  strike: { defend: 1.6, magicDefend: 1.7, counter: 0, helpless: 2.5 },
};

export function physicalAccuracy(attackerSp: number, defenderSp: number): number {
  const total = attackerSp + defenderSp;
  const raw = total <= 0 ? 75 : (attackerSp / total) * 100 + 25;
  return Math.max(BATTLE_RULES.minAccuracy, Math.min(BATTLE_RULES.maxAccuracy, Math.round(raw)));
}

const rand = (rng: Rng) => (rng.next() < 0.5 ? BATTLE_RULES.variance[0] : BATTLE_RULES.variance[1]);
const fin = (x: number) => Math.max(BATTLE_RULES.minDamage, Math.round(x));

export function attackDamage(a: Combatant, d: Combatant, guard: number, rng: Rng): number {
  return fin((a.stats.at * 2.8 - d.stats.df * 1.2) * guard * a.prof * rand(rng));
}

export function strikeDamage(a: Combatant, d: Combatant, guard: number, rng: Rng): number {
  const s = a.stats;
  const t = d.stats;
  return fin(((s.at + s.mg + s.sp) * 2.5 - (t.df + t.mg + t.sp)) * guard * a.prof * rand(rng));
}

export function counterDamage(striker: Combatant, counterer: Combatant, rng: Rng): number {
  const c = counterer.stats;
  const s = striker.stats;
  return fin(((c.at + c.mg + c.sp) * 4 + (s.at - s.df) * 2) * striker.prof * rand(rng));
}

export function magicDamage(a: Combatant, d: Combatant, guard: number, rng: Rng, spellPowerOverride?: number): number {
  const power = spellPowerOverride ?? spellPower(a);
  return fin((a.stats.mg * 2.4 - d.stats.mg) * power * (1 - wardPower(d)) * guard * rand(rng));
}

export function spellPower(c: Combatant): number {
  if (c.offenseMagic === '__innate') return BATTLE_RULES.innateSpellPower;
  return (c.offenseMagic && ITEMS[c.offenseMagic]?.power) || 1;
}
export function wardPower(c: Combatant): number {
  if (c.defenseMagic === '__innate') return BATTLE_RULES.innateWardPower;
  return (c.defenseMagic && ITEMS[c.defenseMagic]?.power) || 0;
}

export function isHelpless(c: Combatant): boolean {
  return c.statuses.some((s) => s.id === 'sleep' || s.id === 'stun');
}

export function resolveExchange(
  atk: Combatant,
  def: Combatant,
  offense: OffenseCommand,
  defense: DefenseCommand,
  _kind: BattleState['kind'],
  rng: Rng,
): ExchangeResult {
  const r: ExchangeResult = { attacker: 'a', offense, defense, hit: false, damageToDefender: 0, damageToAttacker: 0, notes: [] };

  if (defense === 'giveUp') {
    r.gaveUp = true;
    r.notes.push(`${def.name} gave up!`);
    return r;
  }

  const reaction: 'defend' | 'magicDefend' | 'counter' | 'helpless' = isHelpless(def) ? 'helpless' : defense;

  switch (offense) {
    case 'attack': {
      const acc = physicalAccuracy(atk.stats.sp, def.stats.sp);

      if (reaction !== 'counter' && reaction !== 'helpless' && !rng.chance(acc)) {
        r.notes.push(`${def.name} dodged! (${acc}% to hit)`);
        return r;
      }
      if (reaction === 'counter') r.notes.push('Counter only punishes a Strike: extra damage taken!');
      r.hit = true;
      r.damageToDefender = attackDamage(atk, def, GUARD.attack[reaction], rng);
      break;
    }
    case 'strike': {
      if (reaction === 'counter') {
        r.damageToAttacker = counterDamage(atk, def, rng);
        r.notes.push(`${def.name} COUNTERED the Strike!`);
        break;
      }
      const acc = physicalAccuracy(atk.stats.sp, def.stats.sp);
      if (reaction !== 'helpless' && !rng.chance(acc)) {
        r.notes.push(`${def.name} dodged the Strike! (${acc}% to hit)`);
        return r;
      }
      r.hit = true;
      r.damageToDefender = strikeDamage(atk, def, GUARD.strike[reaction], rng);
      break;
    }
    case 'magic': {
      r.hit = true;
      r.damageToDefender = magicDamage(atk, def, GUARD.magic[reaction], rng);
      if (reaction === 'magicDefend') r.notes.push(`${def.name}'s defensive magic softened the spell.`);
      if (reaction === 'counter') r.notes.push('Counter is useless against magic!');

      const fx = atk.offenseMagic && ITEMS[atk.offenseMagic]?.effect;
      if (fx && fx.type === 'status' && reaction !== 'magicDefend' && rng.chance(fx.chance)) applyStatus(def, fx.status, fx.turns, r, 'def');
      break;
    }
    case 'skill':
      resolveSkill(atk, def, reaction, r, rng);
      break;
  }
  return r;
}

export function applyStatus(target: Combatant, status: StatusId, turns: number, r: ExchangeResult, who: 'atk' | 'def') {
  const existing = target.statuses.find((s) => s.id === status);
  if (existing) existing.turns = Math.max(existing.turns, turns);
  else target.statuses.push({ id: status, turns });
  r.statusApplied = { target: who === 'atk' ? 'a' : 'b', status };
  r.notes.push(`${target.name}: ${STATUS_LABEL[status]}!`);
}

export const STATUS_LABEL: Record<StatusId, string> = {
  poison: 'Poisoned',
  sleep: 'Asleep',
  seal: 'Sealed',
  stun: 'Stunned',
  atkUp: 'AT up',
  defUp: 'DF up',
  slow: 'Slowed',
};

function resolveSkill(atk: Combatant, def: Combatant, reaction: string, r: ExchangeResult, rng: Rng) {
  const skill = atk.skill ? SKILLS[atk.skill] : undefined;
  if (!skill) {
    r.notes.push(`${atk.name} fumbled.`);
    return;
  }
  r.notes.push(`${atk.name} used ${skill.name}!`);
  if (!rng.chance(skill.chance)) {
    r.notes.push('...but it failed!');
    return;
  }
  const e = skill.effect;

  const guard = reaction === 'helpless' ? 2.0 : 1.0;
  switch (e.type) {
    case 'damage': {
      const boosted: Combatant = { ...atk, stats: { ...atk.stats, at: atk.stats.at * e.multiplier, mg: atk.stats.mg * e.multiplier } };
      const target: Combatant = e.ignoreDefense ? { ...def, stats: { ...def.stats, df: 0 }, defenseMagic: undefined } : def;
      r.damageToDefender = e.stat === 'at' ? attackDamage(boosted, target, guard, rng) : magicDamage(boosted, target, guard, rng, 1);
      r.hit = true;
      break;
    }
    case 'drain': {
      const boosted: Combatant = { ...atk, stats: { ...atk.stats, mg: atk.stats.mg * e.multiplier } };
      r.damageToDefender = magicDamage(boosted, def, guard, rng, 1);
      r.heal = r.damageToDefender;
      r.hit = true;
      break;
    }
    case 'heal':
      r.heal = Math.round((atk.maxHp * e.percent) / 100);
      atk.statuses = atk.statuses.filter((s) => s.id === 'atkUp' || s.id === 'defUp');
      break;
    case 'buff':
      applyStatus(atk, e.status, e.turns, r, 'atk');
      break;
    case 'inflict': {
      const weak: Combatant = { ...atk, stats: { ...atk.stats, at: atk.stats.at * e.damageMultiplier } };
      if (e.damageMultiplier > 0) r.damageToDefender = attackDamage(weak, def, guard, rng);
      r.hit = true;
      applyStatus(def, e.status, e.turns, r, 'def');
      break;
    }
    case 'steal': {
      r.goldStolen = e.goldPercent;
      r.hit = true;
      break;
    }
  }
}
