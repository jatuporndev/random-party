import { reachable } from './board';
import {
  availableDefense,
  availableOffense,
  defenderSide,
  monsterCombatant,
  monsterDef,
  pickCard,
  playerCombatant,
  resolvePending,
  resumeBattle,
  startBattle,
} from './combat/battle';
import { chooseMonsterDefense, chooseMonsterOffense } from './combat/monsterAi';
import { CLASSES } from './data/classes';
import { EVENTS, TREASURE_TABLE, type EventEffect } from './data/events';
import { ITEMS, SHOP_STOCK } from './data/items';
import { MAPS, TOWNS } from './data/maps';
import { ENCOUNTERS, MONSTERS } from './data/monsters';
import { createRng, type Rng } from './rng';
import { canEquip, equippedStats, grantExp, maxHp, netWorth } from './stats';
import type {
  ActionResult,
  BattleState,
  BoardMap,
  GameAction,
  GameEvent,
  GameState,
  ItemSlot,
  PlayerState,
} from './types';

export interface NewPlayer {
  name: string;
  classId: string;
  control: 'human' | 'ai';
  color?: string;
}

export interface NewGameOptions {
  players: NewPlayer[];
  seed: number;
  maxRounds?: number;
  mapId?: string;
  id?: string;
}

export const STARTING_GOLD = 300;
export const PLAYER_COLORS = ['#ff5d5d', '#4da3ff', '#ffd23f', '#5ee08a'];

export function createGame(opts: NewGameOptions): GameState {
  if (opts.players.length < 1 || opts.players.length > 4) throw new Error('1-4 players');
  const mapId = opts.mapId ?? 'cloverhart';
  const map = MAPS[mapId];
  if (!map) throw new Error(`Unknown map ${mapId}`);
  const players = opts.players.map((np, i): PlayerState => {
    const cls = CLASSES[np.classId];
    if (!cls) throw new Error(`Unknown class ${np.classId}`);
    const p: PlayerState = {
      id: `p${i + 1}`,
      name: np.name.trim().slice(0, 16) || `Player ${i + 1}`,
      control: np.control,
      classId: cls.id,
      color: np.color ?? PLAYER_COLORS[i],
      level: 1,
      exp: 0,
      hp: 0,
      base: { ...cls.base },
      gold: STARTING_GOLD,
      position: map.start,
      equipment: {},
      inventory: [],
      statuses: [],
      skipTurns: 0,
      townsOwned: [],
      kills: 0,
      connected: true,
    };
    for (const id of cls.startingItems) {
      const it = ITEMS[id];
      if (it.kind === 'offenseMagic') p.offenseMagic = id;
      else if (it.kind === 'defenseMagic') p.defenseMagic = id;
      else if (it.kind === 'consumable') p.inventory.push(id);
      else p.equipment[it.kind as ItemSlot] = id;
    }
    p.hp = maxHp(p);
    return p;
  });
  const state: GameState = {
    id: opts.id ?? `g${opts.seed.toString(36)}`,
    version: 0,
    settings: { maxRounds: opts.maxRounds ?? 12, mapId },
    rngState: opts.seed >>> 0,
    players,
    current: 0,
    round: 1,
    turnCount: 0,
    phase: 'turnStart',
    battles: [],
    log: [{ round: 1, text: `Welcome to ${map.name}! ${opts.maxRounds ?? 12} rounds. Richest adventurer wins.`, kind: 'system' }],
  };
  const events: GameEvent[] = [];
  const rng = createRng(state.rngState);
  beginTurn(state, rng, events);
  state.rngState = rng.state;
  return state;
}

export const mapOf = (s: GameState): BoardMap => MAPS[s.settings.mapId];
export const currentPlayer = (s: GameState) => s.players[s.current];
export const playerById = (s: GameState, id: string) => s.players.find((p) => p.id === id);
export const activeBattle = (s: GameState) => s.battles.find((b) => b.id === s.activeBattle);
export const battleOf = (s: GameState, playerId: string) =>
  s.battles.find((b) => (b.a.kind === 'player' && b.a.id === playerId) || (b.b.kind === 'player' && b.b.id === playerId));

export type Awaiting =
  | { playerId: string; kind: 'turn' } 
  | { playerId: string; kind: 'card' }
  | { playerId: string; kind: 'offense' }
  | { playerId: string; kind: 'defense' }
  | { playerId: string; kind: 'loot' };

export function awaiting(s: GameState): Awaiting[] {
  if (s.phase === 'gameOver') return [];
  if (s.pending?.type === 'loot') return [{ playerId: s.pending.winnerId, kind: 'loot' }];
  if (s.phase === 'battle') {
    const b = activeBattle(s);
    if (!b) return [];
    if (b.phase === 'initiative') return [{ playerId: b.a.id, kind: 'card' }];
    if (b.phase === 'command') {
      const out: Awaiting[] = [];
      const atk = b[b.attacker];
      const def = b[defenderSide(b)];
      if (atk.kind === 'player' && !b.pendingOffense) out.push({ playerId: atk.id, kind: 'offense' });
      if (def.kind === 'player' && !b.pendingDefense) out.push({ playerId: def.id, kind: 'defense' });
      return out;
    }
    return [];
  }
  return [{ playerId: currentPlayer(s).id, kind: 'turn' }];
}

export function applyAction(prev: GameState, actorId: string, action: GameAction, expectedVersion?: number): ActionResult {
  if (expectedVersion !== undefined && expectedVersion !== prev.version) {
    return { ok: false, error: 'stale', state: prev, events: [] };
  }
  const state: GameState = structuredClone(prev);
  const rng = createRng(state.rngState);
  const events: GameEvent[] = [];
  try {
    dispatch(state, actorId, action, rng, events);
  } catch (e) {
    return { ok: false, error: (e as Error).message, state: prev, events: [] };
  }
  state.rngState = rng.state;
  state.version = prev.version + 1;
  if (state.log.length > 120) state.log = state.log.slice(-120);
  return { ok: true, state, events };
}

function fail(msg: string): never {
  throw new Error(msg);
}

function dispatch(s: GameState, actorId: string, a: GameAction, rng: Rng, ev: GameEvent[]) {
  if (s.phase === 'gameOver') fail('Game is over');
  const actor = playerById(s, actorId) ?? fail('Unknown player');
  const isCurrent = currentPlayer(s).id === actorId;
  const log = (text: string, kind?: 'info' | 'good' | 'bad' | 'battle' | 'system') => s.log.push({ round: s.round, text, kind });

  if (a.type === 'LOOT') {
    if (s.pending?.type !== 'loot' || s.pending.winnerId !== actorId) fail('Nothing to loot');
    resolveLoot(s, a.choice, rng, ev);
    return;
  }
  if (s.pending?.type === 'loot') fail('Waiting for the winner to choose a reward');

  if (a.type === 'PICK_CARD' || a.type === 'OFFENSE' || a.type === 'DEFENSE') {
    if (s.phase !== 'battle') fail('No battle in progress');
    const b = activeBattle(s) ?? fail('No active battle');
    if (a.type === 'PICK_CARD') {
      if (b.phase !== 'initiative' || b.a.id !== actorId) fail('Not your card to pick');
      pickCard(b, a.index);
      ev.push({ type: 'initiative', first: b.first!, picked: a.index });
      log(`${b[b.first!].name} drew the FIRST card!`, 'battle');
      fillMonsterCommands(b, rng);
      return;
    }
    if (b.phase !== 'command') fail('Not choosing commands');
    if (a.type === 'OFFENSE') {
      const atk = b[b.attacker];
      if (atk.kind !== 'player' || atk.id !== actorId) fail('You are not attacking');
      if (b.pendingOffense) fail('Command already chosen');
      if (!availableOffense(atk).includes(a.command)) fail('Command not available');
      b.pendingOffense = a.command;
    } else {
      const def = b[defenderSide(b)];
      if (def.kind !== 'player' || def.id !== actorId) fail('You are not defending');
      if (b.pendingDefense) fail('Command already chosen');
      if (!availableDefense(def, b).includes(a.command)) fail('Command not available');
      b.pendingDefense = a.command;
    }
    fillMonsterCommands(b, rng);
    if (b.pendingOffense && b.pendingDefense) {
      const result = resolvePending(b, rng);
      ev.push({ type: 'exchange', result });
      for (const n of result.notes) log(n, 'battle');
      const atkName = b[result.attacker].name;
      if (result.damageToDefender) log(`${atkName} dealt ${result.damageToDefender} damage.`, 'battle');
      if (result.damageToAttacker) log(`${atkName} took ${result.damageToAttacker} damage.`, 'battle');
      if (result.goldStolen) applySteal(s, b, result.attacker, result.goldStolen, ev, log);
      const after = b.phase as BattleState['phase'];
      if (after === 'over') endBattle(s, b, rng, ev);
      else if (after === 'paused') {
        syncPlayersFromBattle(s, b);
        log(`The battle at a standstill! It continues next turn.`, 'battle');
        s.activeBattle = undefined;
        s.phase = 'turnEnd';
      } else fillMonsterCommands(b, rng);
    }
    return;
  }

  if (!isCurrent) fail('Not your turn');

  switch (a.type) {
    case 'ROLL': {
      if (s.phase !== 'turnStart') fail('Cannot roll now');
      let roll = rng.int(1, 6);
      if (actor.statuses.some((x) => x.id === 'slow')) roll = Math.max(1, Math.ceil(roll / 2)); 
      s.roll = roll;
      s.destinations = reachable(mapOf(s), actor.position, roll);
      s.phase = 'move';
      ev.push({ type: 'rolled', playerId: actor.id, value: roll });
      log(`${actor.name} rolled a ${roll}.`);
      return;
    }
    case 'MOVE': {
      if (s.phase !== 'move' || !s.destinations) fail('Cannot move now');
      const path = s.destinations[a.to] ?? fail('Invalid destination');
      actor.position = a.to;
      s.lastPath = path;
      s.destinations = undefined;
      ev.push({ type: 'moved', playerId: actor.id, path });
      land(s, actor, rng, ev);
      return;
    }
    case 'CHALLENGE': {
      if (s.phase !== 'action' || s.pending?.type !== 'challenge') fail('No challenge available');
      const spaceId = s.pending.spaceId;
      if (a.target === null) {
        s.pending = undefined;
        resolveSpace(s, actor, rng, ev, true);
        return;
      }
      if (!s.pending.targets.includes(a.target)) fail('Invalid target');
      const target = playerById(s, a.target)!;
      s.pending = undefined;
      log(`${actor.name} challenges ${target.name}!`, 'battle');
      beginBattle(s, 'pvp', spaceId, actor, null, target, rng, ev);
      return;
    }
    case 'USE_ITEM': {
      if (s.phase === 'battle' || s.phase === 'move') fail('Cannot use items now');
      useItem(s, actor, a.item, ev, log);
      return;
    }
    case 'EQUIP': {
      if (s.phase === 'battle') fail('Cannot change equipment during battle');
      equip(actor, a.item, log);
      return;
    }
    case 'BUY':
    case 'SELL': {
      if (s.phase !== 'action' || (s.pending?.type !== 'town' && s.pending?.type !== 'shop')) fail('No shop here');
      const town = TOWNS[mapOf(s).spaces[s.pending.spaceId].ref ?? ''];
      if (a.type === 'BUY') {
        const stock = SHOP_STOCK[town?.shop ?? 'starter'];
        if (!stock.includes(a.item)) fail('Not sold here');
        const it = ITEMS[a.item];
        if (actor.gold < it.price) fail('Not enough gold');
        actor.gold -= it.price;
        if (it.kind === 'offenseMagic') {
          if (actor.offenseMagic) actor.inventory.push(actor.offenseMagic);
          actor.offenseMagic = it.id;
        } else if (it.kind === 'defenseMagic') {
          if (actor.defenseMagic) actor.inventory.push(actor.defenseMagic);
          actor.defenseMagic = it.id;
        } else actor.inventory.push(it.id);
        log(`${actor.name} bought ${it.name}.`);
        if (canEquip(actor, it.id)) equip(actor, it.id, log);
      } else {
        const idx = actor.inventory.indexOf(a.item);
        if (idx < 0) fail('You do not have that');
        actor.inventory.splice(idx, 1);
        const value = Math.floor(ITEMS[a.item].price / 2);
        actor.gold += value;
        log(`${actor.name} sold ${ITEMS[a.item].name} for ${value}G.`);
      }
      return;
    }
    case 'TOWN_REST': {
      if (s.phase !== 'action' || s.pending?.type !== 'town') fail('No inn here');
      const town = TOWNS[mapOf(s).spaces[s.pending.spaceId].ref ?? ''];
      const price = town?.innPrice ?? 0;
      if (actor.gold < price) fail('Not enough gold');
      const max = maxHp(actor);
      if (actor.hp >= max && !actor.statuses.length) fail('Already fully rested');
      actor.gold -= price;
      const healed = max - actor.hp;
      actor.hp = max;
      actor.statuses = actor.statuses.filter((x) => x.id === 'atkUp' || x.id === 'defUp');
      ev.push({ type: 'heal', playerId: actor.id, amount: healed });
      log(`${actor.name} rested at the inn${price ? ` for ${price}G` : ''}. HP fully restored!`, 'good');
      return;
    }
    case 'LEAVE': {
      if (s.phase !== 'action' || !s.pending || s.pending.type === 'challenge') fail('Nothing to leave');
      s.pending = undefined;
      s.phase = 'turnEnd';
      return;
    }
    case 'END_TURN': {
      if (s.phase !== 'turnEnd') fail('Finish your turn first');
      endTurn(s, rng, ev);
      return;
    }
  }
  fail('Unknown action');
}

function beginTurn(s: GameState, rng: Rng, ev: GameEvent[]) {
  
  for (let guard = 0; guard < 16; guard++) {
    const p = currentPlayer(s);
    s.turnCount++;
    s.roll = undefined;
    s.destinations = undefined;
    s.lastPath = undefined;
    s.pending = undefined;
    ev.push({ type: 'turn', playerId: p.id, round: s.round });

    if (p.skipTurns > 0) {
      p.skipTurns--;
      s.log.push({ round: s.round, text: `${p.name} is still recovering and skips this turn.`, kind: 'bad' });
      if (!advance(s)) return finishGame(s, ev);
      continue;
    }
    
    const poison = p.statuses.find((x) => x.id === 'poison');
    if (poison) {
      const dmg = Math.min(p.hp - 1, p.level * 2); 
      if (dmg > 0) {
        p.hp -= dmg;
        ev.push({ type: 'damage', playerId: p.id, amount: dmg });
        s.log.push({ round: s.round, text: `${p.name} takes ${dmg} poison damage.`, kind: 'bad' });
      }
    }
    for (const st of p.statuses) if (st.id === 'poison' || st.id === 'slow' || st.id === 'atkUp' || st.id === 'defUp') st.turns--;
    p.statuses = p.statuses.filter((x) => x.turns > 0);

    const paused = battleOf(s, p.id);
    if (paused) {
      
      refreshCombatantsFromPlayers(s, paused);
      resumeBattle(paused, rng);
      s.activeBattle = paused.id;
      s.phase = 'battle';
      s.log.push({ round: s.round, text: `${p.name}'s battle against ${otherName(paused, p.id)} resumes!`, kind: 'battle' });
      ev.push({ type: 'battleStart', battle: structuredClone(paused) });
      fillMonsterCommands(paused, rng);
      return;
    }
    s.phase = 'turnStart';
    return;
  }
}

function advance(s: GameState): boolean {
  s.current = (s.current + 1) % s.players.length;
  if (s.current === 0) {
    s.round++;
    if (s.round > s.settings.maxRounds) return false;
    s.log.push({ round: s.round, text: `— Round ${s.round} of ${s.settings.maxRounds} —`, kind: 'system' });
  }
  return true;
}

function endTurn(s: GameState, rng: Rng, ev: GameEvent[]) {
  if (!advance(s)) return finishGame(s, ev);
  beginTurn(s, rng, ev);
}

export function scoreOf(s: GameState, p: PlayerState): number {
  return netWorth(p, (t) => TOWNS[t]?.value ?? 0);
}

function finishGame(s: GameState, ev: GameEvent[]) {
  s.round = s.settings.maxRounds;
  s.phase = 'gameOver';
  const scores = s.players.map((p) => scoreOf(s, p));
  const best = Math.max(...scores);
  s.winnerIds = s.players.filter((_, i) => scores[i] === best).map((p) => p.id);
  const names = s.winnerIds.map((id) => playerById(s, id)!.name).join(' & ');
  s.log.push({ round: s.round, text: `The adventure is over! ${names} wins with a net worth of ${best}G!`, kind: 'system' });
  ev.push({ type: 'gameOver', winners: s.winnerIds });
}

function land(s: GameState, p: PlayerState, rng: Rng, ev: GameEvent[]) {
  const rivals = s.players.filter((o) => o.id !== p.id && o.position === p.position && !battleOf(s, o.id) && o.skipTurns === 0);
  if (rivals.length) {
    
    s.pending = { type: 'challenge', spaceId: p.position, targets: rivals.map((r) => r.id) };
    s.phase = 'action';
    return;
  }
  resolveSpace(s, p, rng, ev, false);
}

function resolveSpace(s: GameState, p: PlayerState, rng: Rng, ev: GameEvent[], _declinedChallenge: boolean) {
  const space = mapOf(s).spaces[p.position];
  const log = (text: string, kind?: 'info' | 'good' | 'bad' | 'battle' | 'system') => s.log.push({ round: s.round, text, kind });
  s.phase = 'turnEnd';
  switch (space.type) {
    case 'castle':
    case 'town':
      s.pending = { type: 'town', spaceId: space.id };
      s.phase = 'action';
      log(`${p.name} arrives at ${space.name}.`);
      return;
    case 'monster': {
      const id = rng.weighted(ENCOUNTERS[space.region]);
      log(`A wild ${MONSTERS[id].name} appears!`, 'battle');
      beginBattle(s, 'monster', space.id, p, id, null, rng, ev);
      return;
    }
    case 'boss': {
      const id = space.ref ?? 'cragmaw';
      log(`${MONSTERS[id].name} awakens!`, 'battle');
      beginBattle(s, 'boss', space.id, p, id, null, rng, ev);
      return;
    }
    case 'treasure': {
      const t = rng.weighted(TREASURE_TABLE);
      if (t.gold) {
        p.gold += t.gold;
        ev.push({ type: 'gold', playerId: p.id, amount: t.gold });
        log(`${p.name} opened a chest: ${t.gold}G!`, 'good');
      } else if (t.item) {
        giveItem(p, t.item);
        ev.push({ type: 'item', playerId: p.id, item: t.item });
        log(`${p.name} opened a chest: ${ITEMS[t.item].name}!`, 'good');
      }
      return;
    }
    case 'event': {
      const e = rng.weighted(EVENTS.map((x) => ({ weight: x.weight, value: x })));
      ev.push({ type: 'event', playerId: p.id, eventId: e.id, text: e.text });
      log(`${e.title}: ${e.text}`, e.tone === 'bad' ? 'bad' : 'good');
      for (const eff of e.effects) applyEventEffect(s, p, eff, rng, ev, log);
      return;
    }
    case 'trap': {
      
      if (rng.chance(50)) {
        const dmg = Math.min(p.hp - 1, Math.round(maxHp(p) * 0.15));
        p.hp -= dmg;
        ev.push({ type: 'damage', playerId: p.id, amount: dmg });
        log(`${p.name} stepped on a spike trap! -${dmg} HP`, 'bad');
      } else {
        addStatus(p, 'poison', 3);
        log(`${p.name} triggered a poison dart trap!`, 'bad');
      }
      return;
    }
    case 'empty': {
      
      const r = rng.int(1, 100);
      if (r <= 30) {
        const id = rng.weighted(ENCOUNTERS[space.region]);
        log(`A ${MONSTERS[id].name} jumps out of the bushes!`, 'battle');
        beginBattle(s, 'monster', space.id, p, id, null, rng, ev);
      } else if (r <= 45) {
        const e = rng.weighted(EVENTS.filter((x) => x.tone !== 'bad').map((x) => ({ weight: x.weight, value: x })));
        ev.push({ type: 'event', playerId: p.id, eventId: e.id, text: e.text });
        log(`${e.title}: ${e.text}`, 'good');
        for (const eff of e.effects) applyEventEffect(s, p, eff, rng, ev, log);
      } else log(`${p.name} takes in the scenery. Nothing happens.`);
      return;
    }
    case 'shop':
      s.pending = { type: 'shop', spaceId: space.id };
      s.phase = 'action';
      return;
  }
}

function applyEventEffect(s: GameState, p: PlayerState, e: EventEffect, rng: Rng, ev: GameEvent[], log: (t: string, k?: 'good' | 'bad') => void) {
  switch (e.type) {
    case 'gold': {
      const amount = Math.max(-p.gold, e.amount);
      p.gold += amount;
      ev.push({ type: 'gold', playerId: p.id, amount });
      break;
    }
    case 'goldPercent': {
      const amount = Math.round((p.gold * e.percent) / 100);
      p.gold += amount;
      ev.push({ type: 'gold', playerId: p.id, amount });
      log(`${p.name} ${amount < 0 ? 'lost' : 'gained'} ${Math.abs(amount)}G.`, amount < 0 ? 'bad' : 'good');
      break;
    }
    case 'heal': {
      const amount = Math.min(e.amount, maxHp(p) - p.hp);
      p.hp += amount;
      ev.push({ type: 'heal', playerId: p.id, amount });
      break;
    }
    case 'damage': {
      const amount = Math.min(p.hp - 1, e.amount);
      p.hp -= amount;
      ev.push({ type: 'damage', playerId: p.id, amount });
      break;
    }
    case 'item':
      giveItem(p, e.item);
      ev.push({ type: 'item', playerId: p.id, item: e.item });
      break;
    case 'status':
      addStatus(p, e.status, e.turns);
      break;
    case 'exp': {
      const lv = grantExp(p, e.amount);
      if (lv) {
        ev.push({ type: 'levelUp', playerId: p.id, level: p.level });
        log(`${p.name} reached level ${p.level}!`, 'good');
      }
      break;
    }
    case 'everyoneGold':
      for (const o of s.players) {
        o.gold += e.amount;
        ev.push({ type: 'gold', playerId: o.id, amount: e.amount });
      }
      break;
    case 'swapPosition': {
      const others = s.players.filter((o) => o.id !== p.id && !battleOf(s, o.id));
      if (!others.length) break;
      const o = rng.pick(others);
      [p.position, o.position] = [o.position, p.position];
      log(`${p.name} and ${o.name} swapped places!`);
      break;
    }
  }
}

function beginBattle(s: GameState, kind: BattleState['kind'], spaceId: string, p: PlayerState, monsterId: string | null, rival: PlayerState | null, rng: Rng, ev: GameEvent[]) {
  const b = startBattle(
    `b${s.turnCount}`,
    kind,
    spaceId,
    playerCombatant(p),
    rival ? playerCombatant(rival) : monsterCombatant(monsterDef(monsterId!)),
    rng,
  );
  s.battles.push(b);
  s.activeBattle = b.id;
  s.phase = 'battle';
  ev.push({ type: 'battleStart', battle: structuredClone(b) });
}

function fillMonsterCommands(b: BattleState, rng: Rng) {
  if (b.phase !== 'command') return;
  const atk = b[b.attacker];
  const def = b[defenderSide(b)];
  if (atk.kind === 'monster' && !b.pendingOffense) b.pendingOffense = chooseMonsterOffense(atk, def, rng);
  if (def.kind === 'monster' && !b.pendingDefense && b.pendingOffense) b.pendingDefense = chooseMonsterDefense(def, atk, b, rng, b.pendingOffense);
}

function otherName(b: BattleState, playerId: string) {
  return b.a.id === playerId && b.a.kind === 'player' ? b.b.name : b.a.name;
}

function refreshCombatantsFromPlayers(s: GameState, b: BattleState) {
  for (const side of ['a', 'b'] as const) {
    const c = b[side];
    if (c.kind !== 'player') continue;
    const p = playerById(s, c.id)!;
    const fresh = playerCombatant(p);
    
    b[side] = { ...fresh, statuses: [...c.statuses.filter((x) => x.id !== 'poison' && x.id !== 'slow'), ...fresh.statuses.filter((x) => x.id === 'poison' || x.id === 'slow')] };
  }
}

function syncPlayersFromBattle(s: GameState, b: BattleState) {
  for (const side of ['a', 'b'] as const) {
    const c = b[side];
    if (c.kind !== 'player') continue;
    const p = playerById(s, c.id)!;
    p.hp = c.hp;
    
    p.statuses = [
      ...p.statuses.filter((x) => x.id !== 'poison' && x.id !== 'slow'),
      ...c.statuses.filter((x) => x.id === 'poison' || x.id === 'slow'),
    ];
  }
}

function endBattle(s: GameState, b: BattleState, rng: Rng, ev: GameEvent[]) {
  const log = (text: string, kind?: 'info' | 'good' | 'bad' | 'battle' | 'system') => s.log.push({ round: s.round, text, kind });
  syncPlayersFromBattle(s, b);
  
  for (const side of ['a', 'b'] as const) {
    const c = b[side];
    if (c.kind === 'player') {
      const p = playerById(s, c.id)!;
      p.statuses = p.statuses.filter((x) => x.id === 'poison' || x.id === 'slow');
    }
  }
  s.battles = s.battles.filter((x) => x.id !== b.id);
  s.activeBattle = undefined;
  s.phase = 'turnEnd';

  const winner = b.winner!;
  const loserSide = winner === 'a' ? 'b' : 'a';
  const W = b[winner];
  const L = b[loserSide];

  if (b.kind === 'pvp') {
    const wp = playerById(s, W.id)!;
    const lp = playerById(s, L.id)!;
    const exp = 12 * lp.level; 
    const lv = grantExp(wp, exp);
    ev.push({ type: 'battleEnd', winner, reason: b.endReason!, rewards: { exp, gold: 0, items: [] } });
    if (lv) {
      ev.push({ type: 'levelUp', playerId: wp.id, level: wp.level });
      log(`${wp.name} reached level ${wp.level}!`, 'good');
    }
    if (b.endReason === 'ko') {
      wp.kills++;
      knockOut(s, lp, 1, log);
      log(`${wp.name} defeated ${lp.name}!`, 'battle');
    } else log(`${lp.name} gave up to ${wp.name}!`, 'battle');
    
    s.pending = { type: 'loot', winnerId: wp.id, loserId: lp.id, mode: b.endReason === 'ko' ? 'ko' : 'giveUp' };
    s.phase = 'action';
    return;
  }

  const p = playerById(s, b.a.id)!;
  if (winner === 'a') {
    const m = MONSTERS[b.b.id];
    const items: string[] = [];
    if (b.endReason === 'ko') {
      p.kills++;
      for (const d of m.drops) if (rng.chance(d.chance)) items.push(d.item);
      const lv = grantExp(p, m.exp);
      p.gold += m.gold;
      for (const it of items) giveItem(p, it);
      ev.push({ type: 'battleEnd', winner, reason: 'ko', rewards: { exp: m.exp, gold: m.gold, items } });
      log(`${p.name} defeated ${m.name}! +${m.exp} EXP, +${m.gold}G${items.length ? `, found ${items.map((i) => ITEMS[i].name).join(', ')}` : ''}.`, 'good');
      if (lv) {
        ev.push({ type: 'levelUp', playerId: p.id, level: p.level });
        log(`${p.name} reached level ${p.level}!`, 'good');
      }
      if (b.kind === 'boss') {
        const bonus = 1000; 
        p.gold += bonus;
        log(`The king rewards ${p.name} with a ${bonus}G bounty for slaying ${m.name}!`, 'good');
      }
    } else {
      
      const d = m.drops[1] ?? m.drops[0];
      if (d) items.push(d.item), giveItem(p, d.item);
      ev.push({ type: 'battleEnd', winner, reason: 'giveUp', rewards: { exp: 0, gold: 0, items } });
      log(`${m.name} ran away${items.length ? `, dropping ${ITEMS[items[0]].name}` : ''}.`);
    }
  } else {
    const m = MONSTERS[b.b.id];
    ev.push({ type: 'battleEnd', winner, reason: b.endReason! });
    if (b.endReason === 'giveUp') {
      
      const lost = Math.floor(p.gold / 4);
      p.gold -= lost;
      log(`${p.name} fled from ${m.name}, dropping ${lost}G on the way.`, 'bad');
    } else {
      
      const outcome = rng.weighted([
        { weight: 70, value: { name: 'Cherubs', share: 0.25, turns: 1 } },
        { weight: 25, value: { name: 'Demons', share: 0.5, turns: 2 } },
        { weight: 5, value: { name: 'the Grim Reaper', share: 1, turns: 3 } },
      ]);
      const lost = Math.floor(p.gold * outcome.share);
      p.gold -= lost;
      log(`${p.name} was defeated by ${m.name}! ${outcome.name} carry them back to the castle (-${lost}G).`, 'bad');
      knockOut(s, p, outcome.turns, log);
    }
  }
}

function knockOut(s: GameState, p: PlayerState, turns: number, _log: (t: string, k?: 'bad') => void) {
  p.position = mapOf(s).start;
  p.hp = maxHp(p);
  p.statuses = [];
  p.skipTurns = turns;
}

function resolveLoot(s: GameState, choice: 'gold' | 'item' | 'forgive', rng: Rng, _ev: GameEvent[]) {
  if (s.pending?.type !== 'loot') return;
  const w = playerById(s, s.pending.winnerId)!;
  const l = playerById(s, s.pending.loserId)!;
  const ko = s.pending.mode === 'ko';
  const log = (text: string, kind?: 'good' | 'bad' | 'battle') => s.log.push({ round: s.round, text, kind });
  if (choice === 'gold') {
    
    const amount = ko ? l.gold : Math.floor(l.gold / 2);
    l.gold -= amount;
    w.gold += amount;
    log(`${w.name} robbed ${amount}G from ${l.name}!`, 'battle');
  } else if (choice === 'item') {
    
    if (ko) {
      const slots = (Object.keys(l.equipment) as ItemSlot[]).filter((k) => l.equipment[k]);
      if (slots.length) {
        const slot = rng.pick(slots);
        const it = l.equipment[slot]!;
        delete l.equipment[slot];
        giveItem(w, it);
        log(`${w.name} took ${l.name}'s ${ITEMS[it].name}!`, 'battle');
      } else log(`${l.name} had no equipment to take.`);
    } else {
      const taken = l.inventory.splice(0, 3);
      for (const it of taken) giveItem(w, it);
      log(taken.length ? `${w.name} took ${taken.map((i) => ITEMS[i].name).join(', ')} from ${l.name}!` : `${l.name} had nothing in their bag.`, 'battle');
    }
    l.hp = Math.min(l.hp, maxHp(l));
  } else log(`${w.name} forgave ${l.name}. How noble!`, 'good');
  s.pending = undefined;
  s.phase = 'turnEnd';
}

function applySteal(s: GameState, b: BattleState, thiefSide: 'a' | 'b', percent: number, ev: GameEvent[], log: (t: string, k?: 'good') => void) {
  const thief = b[thiefSide];
  const victim = b[thiefSide === 'a' ? 'b' : 'a'];
  if (thief.kind !== 'player') return;
  const tp = playerById(s, thief.id)!;
  let amount: number;
  if (victim.kind === 'player') {
    const vp = playerById(s, victim.id)!;
    amount = Math.floor((vp.gold * percent) / 100);
    vp.gold -= amount;
  } else amount = Math.round((MONSTERS[victim.id].gold * percent) / 100) + 10;
  tp.gold += amount;
  ev.push({ type: 'gold', playerId: tp.id, amount });
  log(`${tp.name} pocketed ${amount}G!`, 'good');
}

function giveItem(p: PlayerState, id: string) {
  const it = ITEMS[id];
  if (it.kind === 'offenseMagic' && !p.offenseMagic) p.offenseMagic = id;
  else if (it.kind === 'defenseMagic' && !p.defenseMagic) p.defenseMagic = id;
  else p.inventory.push(id);
}

function addStatus(p: PlayerState, id: PlayerState['statuses'][number]['id'], turns: number) {
  const ex = p.statuses.find((x) => x.id === id);
  if (ex) ex.turns = Math.max(ex.turns, turns);
  else p.statuses.push({ id, turns });
}

function useItem(s: GameState, p: PlayerState, id: string, ev: GameEvent[], log: (t: string, k?: 'good') => void) {
  const idx = p.inventory.indexOf(id);
  if (idx < 0) fail('You do not have that item');
  const it = ITEMS[id];
  if (it.kind === 'offenseMagic' || it.kind === 'defenseMagic') {
    
    p.inventory.splice(idx, 1);
    const key = it.kind === 'offenseMagic' ? 'offenseMagic' : 'defenseMagic';
    if (p[key]) p.inventory.push(p[key]!);
    p[key] = id;
    log(`${p.name} prepared ${it.name}.`);
    return;
  }
  if (it.kind !== 'consumable' || !it.effect) fail('That item cannot be used');
  const max = maxHp(p);
  switch (it.effect.type) {
    case 'heal':
    case 'healFull': {
      if (p.hp >= max) fail('HP is already full');
      const amount = it.effect.type === 'heal' ? Math.min(it.effect.amount, max - p.hp) : max - p.hp;
      p.hp += amount;
      ev.push({ type: 'heal', playerId: p.id, amount });
      log(`${p.name} used ${it.name} and recovered ${amount} HP.`, 'good');
      break;
    }
    case 'cureStatus':
      if (!p.statuses.some((x) => x.id === 'poison' || x.id === 'slow')) fail('Nothing to cure');
      p.statuses = p.statuses.filter((x) => x.id !== 'poison' && x.id !== 'slow');
      log(`${p.name} used ${it.name}. Ailments cured!`, 'good');
      break;
    default:
      fail('That item cannot be used now');
  }
  p.inventory.splice(idx, 1);
  void s;
}

function equip(p: PlayerState, id: string, log: (t: string) => void) {
  const idx = p.inventory.indexOf(id);
  if (idx < 0) fail('You do not have that item');
  if (!canEquip(p, id)) fail(`${CLASSES[p.classId].name}s cannot equip that`);
  const it = ITEMS[id];
  const slot = it.kind as ItemSlot;
  const before = maxHp(p);
  p.inventory.splice(idx, 1);
  if (p.equipment[slot]) p.inventory.push(p.equipment[slot]!);
  p.equipment[slot] = id;
  const after = equippedStats(p).hp;
  p.hp = Math.max(1, Math.min(after, p.hp + Math.max(0, after - before)));
  log(`${p.name} equipped ${it.name}.`);
}

export function redact(s: GameState, viewerId: string | null): GameState {
  const out = structuredClone(s);
  for (const b of out.battles) {
    if (b.phase === 'initiative') b.firstCardIndex = -1;
    const atk = b[b.attacker];
    const def = b[defenderSide(b)];
    b.offenseLocked = !!b.pendingOffense;
    b.defenseLocked = !!b.pendingDefense;
    if (b.phase === 'command') {
      if (!(atk.kind === 'player' && atk.id === viewerId)) b.pendingOffense = undefined;
      if (!(def.kind === 'player' && def.id === viewerId)) b.pendingDefense = undefined;
    }
  }
  return out;
}
