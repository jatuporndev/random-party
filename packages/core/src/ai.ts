export { chooseMonsterDefense, chooseMonsterOffense } from './combat/monsterAi';
import { availableDefense, availableOffense } from './combat/battle';
import { GUARD, attackDamage, counterDamage, magicDamage, physicalAccuracy, strikeDamage } from './combat/rules';
import { ITEMS, SHOP_STOCK } from './data/items';
import { TOWNS } from './data/maps';
import { ENCOUNTERS, MONSTERS } from './data/monsters';
import { awaiting, battleOf, mapOf, playerById, type Awaiting } from './game';
import { createRng, type Rng } from './rng';
import { canEquip, equippedStats, maxHp } from './stats';
import type {
  BattleState,
  Combatant,
  DefenseCommand,
  GameAction,
  GameState,
  ItemSlot,
  OffenseCommand,
  PlayerState,
} from './types';

const avgRng = (): Rng => {
  const r = createRng(1);
  return { ...r, next: () => 0.5, chance: () => true, int: (a) => a } as Rng;
};

function expectedOffense(atk: Combatant, def: Combatant, cmd: OffenseCommand, counterRisk: number, magicDefRisk: number): number {
  const r = avgRng();
  const acc = physicalAccuracy(atk.stats.sp, def.stats.sp) / 100;
  const defendRisk = Math.max(0, 1 - counterRisk - magicDefRisk);
  switch (cmd) {
    case 'attack':
      return (
        defendRisk * acc * attackDamage(atk, def, GUARD.attack.defend, r) +
        counterRisk * attackDamage(atk, def, GUARD.attack.counter, r) +
        magicDefRisk * acc * attackDamage(atk, def, GUARD.attack.magicDefend, r)
      );
    case 'strike':
      return (
        defendRisk * acc * strikeDamage(atk, def, GUARD.strike.defend, r) +
        magicDefRisk * acc * strikeDamage(atk, def, GUARD.strike.magicDefend, r) -
        counterRisk * counterDamage(atk, def, r) * 1.2
      );
    case 'magic':
      if (!atk.offenseMagic) return -1;
      return (
        defendRisk * magicDamage(atk, def, GUARD.magic.defend, r) +
        counterRisk * magicDamage(atk, def, GUARD.magic.counter, r) +
        magicDefRisk * magicDamage(atk, def, GUARD.magic.magicDefend, r)
      );
    case 'skill':
      return attackDamage(atk, def, 1.0, r) * 0.9;
  }
}

function softPick<T>(rng: Rng, scored: { value: T; score: number }[], temperature: number): T {
  const max = Math.max(...scored.map((s) => s.score));
  return rng.weighted(scored.map((s) => ({ value: s.value, weight: Math.exp((s.score - max) / Math.max(1, temperature)) })));
}

export function choosePlayerOffense(self: Combatant, foe: Combatant, rng: Rng): OffenseCommand {
  const options = availableOffense(self);
  const foeIsCounterHappy = foe.kind === 'monster' && (foe.ai === 'brute' || foe.ai === 'boss' || foe.ai === 'trickster');
  const counterRisk = foe.kind === 'player' ? 0.25 : foeIsCounterHappy ? 0.35 : 0.15;
  const magicDefRisk = foe.defenseMagic ? 0.2 : 0;
  const scored = options.map((c) => {
    let score = expectedOffense(self, foe, c, counterRisk, magicDefRisk);
    if (c === 'skill' && self.skill === 'sanctuary') score = self.hp / self.maxHp < 0.45 ? 999 : -5;
    if (c === 'skill' && self.skill === 'bulwark') score = self.statuses.some((s) => s.id === 'defUp') ? -5 : 8;
    if (c === 'attack' && attackDamage(self, foe, GUARD.attack.defend, avgRng()) >= foe.hp) score += 50;
    return { value: c, score };
  });
  return softPick(rng, scored, 6);
}

export function choosePlayerDefense(self: Combatant, foe: Combatant, b: BattleState, rng: Rng): DefenseCommand {
  const options = availableDefense(self, b);
  const r = avgRng();
  const worstHit = Math.max(strikeDamage(foe, self, GUARD.strike.defend, r), foe.offenseMagic ? magicDamage(foe, self, GUARD.magic.defend, r) : 0);
  if (options.includes('giveUp') && b.kind !== 'pvp' && worstHit >= self.hp && self.hp / self.maxHp < 0.3) return 'giveUp';
  const strikeLover = foe.kind === 'monster' ? foe.ai === 'brute' || foe.ai === 'boss' : foe.stats.at >= foe.stats.mg;
  const magicLover = !!foe.offenseMagic && foe.stats.mg > foe.stats.at;
  const w: Record<DefenseCommand, number> = {
    defend: 60,
    counter: strikeLover ? 30 : 15,
    magicDefend: magicLover ? 55 : 8,
    giveUp: 0,
  };
  return rng.weighted(options.map((c) => ({ weight: w[c], value: c })));
}

function regionDanger(level: number, region: keyof typeof ENCOUNTERS): number {
  const table = ENCOUNTERS[region];
  const total = table.reduce((a, t) => a + t.weight, 0);
  const avg = table.reduce((a, t) => a + MONSTERS[t.value].level * t.weight, 0) / total;
  return avg - level;
}

function scoreDestination(s: GameState, p: PlayerState, spaceId: string): number {
  const map = mapOf(s);
  const space = map.spaces[spaceId];
  const hpRatio = p.hp / maxHp(p);
  const rivals = s.players.filter((o) => o.id !== p.id && o.position === spaceId && !battleOf(s, o.id) && o.skipTurns === 0);
  let score = 0;
  switch (space.type) {
    case 'town':
    case 'castle':
      score = hpRatio < 0.5 ? 60 : hpRatio < 0.8 ? 25 : 8;
      if (p.gold > 400) score += 12;
      break;
    case 'monster': {
      const danger = regionDanger(p.level, space.region);
      score = hpRatio < 0.4 ? -30 : 30 - danger * 12;
      break;
    }
    case 'boss':
      score = p.level >= 6 && hpRatio > 0.85 ? 80 : -80;
      break;
    case 'treasure':
      score = 35;
      break;
    case 'event':
      score = 18;
      break;
    case 'trap':
      score = -25;
      break;
    case 'empty':
      score = 4;
      break;
    default:
      score = 0;
  }
  for (const o of rivals) {
    const mine = equippedStats(p);
    const theirs = equippedStats(o);
    const edge = mine.at + mine.mg + mine.sp + p.hp / 6 - (theirs.at + theirs.mg + theirs.sp + o.hp / 6);
    score += edge > 4 && hpRatio > 0.6 ? 25 + o.gold / 40 : -10;
  }
  return score;
}

function bestPurchase(s: GameState, p: PlayerState, spaceId: string): string | null {
  const town = TOWNS[mapOf(s).spaces[spaceId].ref ?? ''];
  const stock = SHOP_STOCK[town?.shop ?? 'starter'];
  const reserve = 60;
  let best: { id: string; gain: number } | null = null;
  for (const id of stock) {
    const it = ITEMS[id];
    if (it.price > p.gold - reserve) continue;
    let gain = 0;
    if (canEquip(p, id)) {
      const slot = it.kind as ItemSlot;
      const cur = p.equipment[slot] ? ITEMS[p.equipment[slot]!] : undefined;
      const val = (x?: typeof it) => (x?.mods ? (x.mods.at ?? 0) * 2 + (x.mods.df ?? 0) * 1.6 + (x.mods.mg ?? 0) * (p.classId === 'mage' || p.classId === 'cleric' ? 2 : 0.4) + (x.mods.sp ?? 0) + (x.mods.hp ?? 0) * 0.25 : 0);
      gain = val(it) - val(cur);
    } else if (it.kind === 'offenseMagic') {
      const cur = p.offenseMagic ? ITEMS[p.offenseMagic].power ?? 0 : 0;
      gain = ((it.power ?? 0) - cur) * (p.classId === 'mage' ? 12 : 4);
    } else if (it.kind === 'defenseMagic') {
      const cur = p.defenseMagic ? ITEMS[p.defenseMagic].power ?? 0 : 0;
      gain = ((it.power ?? 0) - cur) * 10;
    } else if (it.kind === 'consumable' && it.effect?.type === 'heal') {
      const potions = p.inventory.filter((x) => ITEMS[x].kind === 'consumable').length;
      gain = potions < 2 ? 3 : 0;
    }
    if (gain > 0.5 && (!best || gain / Math.sqrt(it.price) > best.gain / Math.sqrt(ITEMS[best.id].price))) best = { id, gain };
  }
  return best?.id ?? null;
}

export function decideAiAction(s: GameState, need: Awaiting, seed: number): GameAction {
  const rng = createRng(seed ^ (s.version * 2654435761));
  const p = playerById(s, need.playerId)!;
  if (need.kind === 'loot') {
    const l = s.pending?.type === 'loot' ? playerById(s, s.pending.loserId)! : null;
    const gearValue = l ? Object.values(l.equipment).reduce((a, id) => a + (id ? ITEMS[id].price : 0), 0) / Object.keys(l.equipment).length : 0;
    return { type: 'LOOT', choice: l && l.gold >= gearValue * 0.6 ? 'gold' : 'item' };
  }
  if (need.kind === 'card') return { type: 'PICK_CARD', index: rng.int(0, 1) };
  if (need.kind === 'offense' || need.kind === 'defense') {
    const b = s.battles.find((x) => x.id === s.activeBattle)!;
    const mySide = b.a.kind === 'player' && b.a.id === p.id ? 'a' : 'b';
    const me = b[mySide];
    const foe = b[mySide === 'a' ? 'b' : 'a'];
    if (need.kind === 'offense') return { type: 'OFFENSE', command: choosePlayerOffense(me, foe, rng) };
    return { type: 'DEFENSE', command: choosePlayerDefense(me, foe, b, rng) };
  }
  const max = maxHp(p);
  switch (s.phase) {
    case 'turnStart': {
      const potion = p.inventory.find((x) => ITEMS[x].effect?.type === 'heal');
      if (potion && p.hp / max < 0.4) return { type: 'USE_ITEM', item: potion };
      const better = p.inventory.find((x) => canEquip(p, x) && isUpgrade(p, x));
      if (better) return { type: 'EQUIP', item: better };
      return { type: 'ROLL' };
    }
    case 'move': {
      const dests = Object.keys(s.destinations ?? {});
      const scored = dests.map((d) => ({ value: d, score: scoreDestination(s, p, d) }));
      return { type: 'MOVE', to: softPick(rng, scored, 8) };
    }
    case 'action': {
      const pending = s.pending;
      if (pending?.type === 'challenge') {
        const target = pending.targets.find((t) => scoreDestination(s, p, p.position) > 10 && playerById(s, t));
        return { type: 'CHALLENGE', target: target ?? null };
      }
      if (pending?.type === 'town' || pending?.type === 'shop') {
        const town = TOWNS[mapOf(s).spaces[pending.spaceId].ref ?? ''];
        if (pending.type === 'town' && p.hp < max && p.gold >= (town?.innPrice ?? 0)) return { type: 'TOWN_REST' };
        const buy = bestPurchase(s, p, pending.spaceId);
        if (buy) return { type: 'BUY', item: buy };
        const junk = p.inventory.find((x) => ['weapon', 'armor', 'shield', 'accessory'].includes(ITEMS[x].kind) && !canEquip(p, x));
        if (junk) return { type: 'SELL', item: junk };
      }
      return { type: 'LEAVE' };
    }
    case 'turnEnd':
      return { type: 'END_TURN' };
    default:
      return { type: 'END_TURN' };
  }
}

function isUpgrade(p: PlayerState, id: string): boolean {
  const it = ITEMS[id];
  const slot = it.kind as ItemSlot;
  const cur = p.equipment[slot] ? ITEMS[p.equipment[slot]!] : undefined;
  const sum = (x?: typeof it) => (x?.mods ? Object.values(x.mods).reduce((a, v) => a + (v ?? 0), 0) : -1);
  return sum(it) > sum(cur);
}

export function nextAiStep(s: GameState, seed: number): { playerId: string; action: GameAction } | null {
  for (const need of awaiting(s)) {
    const p = playerById(s, need.playerId);
    if (p && p.control === 'ai') return { playerId: p.id, action: decideAiAction(s, need, seed) };
  }
  return null;
}
