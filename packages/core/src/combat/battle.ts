import { CLASSES } from '../data/classes';
import { ITEMS } from '../data/items';
import { MONSTERS } from '../data/monsters';
import type { Rng } from '../rng';
import { applyStatusMods, equippedStats } from '../stats';
import type { BattleState, Combatant, DefenseCommand, ExchangeResult, MonsterDef, OffenseCommand, PlayerState } from '../types';
import { BATTLE_RULES, resolveExchange } from './rules';

export function playerCombatant(p: PlayerState): Combatant {
  const s = equippedStats(p);
  const cls = CLASSES[p.classId];
  const weapon = p.equipment.weapon ? ITEMS[p.equipment.weapon] : undefined;
  const proficient = !!weapon?.tag && cls.proficient.includes(weapon.tag);
  return {
    kind: 'player',
    id: p.id,
    name: p.name,
    hp: p.hp,
    maxHp: s.hp,
    stats: s,
    statuses: p.statuses.filter((x) => x.id !== 'poison').map((x) => ({ ...x })),
    skill: cls.skill,
    offenseMagic: p.offenseMagic,
    defenseMagic: p.defenseMagic,
    level: p.level,
    prof: proficient ? BATTLE_RULES.proficiency : 1,
  };
}

export function monsterCombatant(m: MonsterDef): Combatant {
  return {
    kind: 'monster',
    id: m.id,
    name: m.name,
    hp: m.stats.hp,
    maxHp: m.stats.hp,
    stats: { ...m.stats },
    statuses: [],
    skill: m.skill,

    offenseMagic: m.stats.mg >= 7 ? '__innate' : undefined,
    defenseMagic: m.stats.mg >= 7 ? '__innate' : undefined,
    ai: m.ai,
    level: m.level,
    prof: 1,
  };
}

export function startBattle(id: string, kind: BattleState['kind'], spaceId: string, a: Combatant, b: Combatant, rng: Rng): BattleState {
  return {
    id,
    kind,
    spaceId,
    a,
    b,
    phase: 'initiative',

    firstCardIndex: rng.int(0, 1),
    attacker: 'a',
    exchange: 0,
    round: 1,
    history: [],
  };
}

export function pickCard(b: BattleState, index: number): void {
  if (b.phase !== 'initiative') throw new Error('Not choosing initiative');
  if (index !== 0 && index !== 1) throw new Error('Invalid card');
  b.pickedCard = index;
  b.first = index === b.firstCardIndex ? 'a' : 'b';
  b.attacker = b.first;
  b.phase = 'command';
}

export function resumeBattle(b: BattleState, rng: Rng): void {
  if (b.phase !== 'paused') return;
  if (BATTLE_RULES.redrawCardsEachRound) {
    b.firstCardIndex = rng.int(0, 1);
    b.pickedCard = undefined;
    b.phase = 'initiative';
  } else {
    b.attacker = b.first ?? 'a';
    b.phase = 'command';
  }
}

export const OFFENSE: OffenseCommand[] = ['attack', 'strike', 'magic', 'skill'];
export const DEFENSE: DefenseCommand[] = ['defend', 'counter', 'magicDefend', 'giveUp'];

export function availableOffense(c: Combatant): OffenseCommand[] {
  if (c.statuses.some((s) => s.id === 'sleep' || s.id === 'stun')) return ['attack'];
  const sealed = c.statuses.some((s) => s.id === 'seal');
  return OFFENSE.filter((cmd) => {
    if (cmd === 'magic') return !sealed && !!c.offenseMagic;
    if (cmd === 'skill') return !sealed && !!c.skill;
    return true;
  });
}

export function availableDefense(c: Combatant, battle: BattleState): DefenseCommand[] {
  const sealed = c.statuses.some((s) => s.id === 'seal');
  return DEFENSE.filter((cmd) => {
    if (cmd === 'magicDefend') return !sealed && !!c.defenseMagic;
    if (cmd === 'giveUp') return battle.kind !== 'boss' || BATTLE_RULES.canGiveUpVsBoss;
    return true;
  });
}

export const defenderSide = (b: BattleState): 'a' | 'b' => (b.attacker === 'a' ? 'b' : 'a');

export function resolvePending(b: BattleState, rng: Rng): ExchangeResult {
  if (b.phase !== 'command' || !b.pendingOffense || !b.pendingDefense) throw new Error('Commands missing');
  const atkSide = b.attacker;
  const defSide = defenderSide(b);
  const atk = b[atkSide];
  const def = b[defSide];

  const helplessAttacker = atk.statuses.some((s) => s.id === 'sleep' || s.id === 'stun');
  let result: ExchangeResult;
  if (helplessAttacker) {
    result = { attacker: atkSide, offense: b.pendingOffense, defense: b.pendingDefense, hit: false, damageToDefender: 0, damageToAttacker: 0, notes: [`${atk.name} is unable to move!`] };
  } else {
    const atkView: Combatant = { ...atk, stats: applyStatusMods(atk.stats, atk.statuses) };
    const defView: Combatant = { ...def, stats: applyStatusMods(def.stats, def.statuses) };
    result = resolveExchange(atkView, defView, b.pendingOffense, b.pendingDefense, b.kind, rng);
    atk.statuses = atkView.statuses;
    def.statuses = defView.statuses;
    result.attacker = atkSide;
    if (result.statusApplied) result.statusApplied.target = result.statusApplied.target === 'a' ? atkSide : defSide;
  }

  def.hp = Math.max(0, def.hp - result.damageToDefender);
  atk.hp = Math.max(0, atk.hp - result.damageToAttacker);
  if (result.heal) atk.hp = Math.min(atk.maxHp, atk.hp + result.heal);
  b.history.push(result);
  b.pendingOffense = undefined;
  b.pendingDefense = undefined;

  tickBattleStatuses(atk);

  if (result.gaveUp) {
    b.phase = 'over';
    b.winner = atkSide;
    b.endReason = 'giveUp';
  } else if (def.hp <= 0 || atk.hp <= 0) {
    b.phase = 'over';
    b.winner = def.hp <= 0 ? atkSide : defSide;
    b.endReason = 'ko';
  } else {
    b.exchange++;
    b.attacker = defSide;
    if (b.exchange >= 2) {
      b.round++;
      b.exchange = 0;
      b.phase = 'paused';
    }
  }
  return result;
}

function tickBattleStatuses(c: Combatant) {
  for (const s of c.statuses) if (s.id !== 'poison' && s.id !== 'slow') s.turns--;
  c.statuses = c.statuses.filter((s) => s.turns > 0);
}

export function monsterDef(id: string): MonsterDef {
  const m = MONSTERS[id];
  if (!m) throw new Error(`Unknown monster ${id}`);
  return m;
}
