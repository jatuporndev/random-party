export type StatKey = 'hp' | 'at' | 'df' | 'mg' | 'sp';
export type Stats = Record<StatKey, number>;

export type Region = 'grassland' | 'forest' | 'mountain' | 'desert' | 'snow' | 'volcano';

export type SpaceType =
  | 'empty'
  | 'monster'
  | 'treasure'
  | 'town'
  | 'shop'
  | 'event'
  | 'trap'
  | 'boss'
  | 'castle';

export interface BoardSpace {
  id: string;
  type: SpaceType;
  region: Region;
  
  x: number;
  z: number;
  name?: string;
  
  ref?: string;
  links: string[];
}

export interface BoardMap {
  id: string;
  name: string;
  start: string;
  spaces: Record<string, BoardSpace>;
}

export type ItemSlot = 'weapon' | 'shield' | 'armor' | 'accessory';
export type ItemKind = ItemSlot | 'consumable' | 'offenseMagic' | 'defenseMagic';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export interface ItemDef {
  id: string;
  name: string;
  kind: ItemKind;
  icon: string;
  description: string;
  rarity: Rarity;
  price: number;
  mods?: Partial<Stats>;
  
  tag?: string;
  
  power?: number;
  effect?: ItemEffect;
}

export type ItemEffect =
  | { type: 'heal'; amount: number }
  | { type: 'healFull' }
  | { type: 'cureStatus' }
  | { type: 'status'; status: StatusId; chance: number; turns: number };

export type StatusId = 'poison' | 'sleep' | 'seal' | 'stun' | 'atkUp' | 'defUp' | 'slow';
export interface StatusEffect {
  id: StatusId;
  
  turns: number;
}

export interface SkillDef {
  id: string;
  name: string;
  description: string;
  
  use: 'offense';
  
  chance: number;
  effect: SkillEffect;
}

export type SkillEffect =
  | { type: 'damage'; stat: 'at' | 'mg'; multiplier: number; ignoreDefense?: boolean; accuracyBonus?: number }
  | { type: 'drain'; multiplier: number }
  | { type: 'buff'; status: StatusId; turns: number }
  | { type: 'heal'; percent: number }
  | { type: 'inflict'; status: StatusId; turns: number; damageMultiplier: number }
  | { type: 'steal'; goldPercent: number };

export interface ClassDef {
  id: string;
  name: string;
  tagline: string;
  color: string;
  base: Stats;
  
  growth: Stats;
  skill: string;
  
  proficient: string[];
  startingItems: string[];
  equipTags: string[];
}

export type MonsterAiProfile = 'brute' | 'cautious' | 'trickster' | 'caster' | 'balanced' | 'boss';
export type MonsterCategory =
  | 'slime' | 'goblin' | 'skeleton' | 'wolf' | 'bear' | 'flying'
  | 'elemental' | 'magical' | 'armored' | 'rare' | 'boss';

export interface MonsterDef {
  id: string;
  name: string;
  category: MonsterCategory;
  level: number;
  stats: Stats;
  skill?: string;
  ai: MonsterAiProfile;
  exp: number;
  gold: number;
  drops: { item: string; chance: number }[];
  
  look: { body: string; accent: string; shape: string; scale: number };
  flavor: string;
}

export type Equipment = Partial<Record<ItemSlot, string>>;

export interface PlayerState {
  id: string;
  name: string;
  
  control: 'human' | 'ai';
  classId: string;
  color: string;
  level: number;
  exp: number;
  hp: number;
  base: Stats; 
  gold: number;
  position: string;
  equipment: Equipment;
  inventory: string[]; 
  offenseMagic?: string;
  defenseMagic?: string;
  statuses: StatusEffect[];
  
  skipTurns: number;
  townsOwned: string[];
  kills: number;
  connected: boolean;
}

export type OffenseCommand = 'attack' | 'strike' | 'magic' | 'skill';
export type DefenseCommand = 'defend' | 'counter' | 'magicDefend' | 'giveUp';

export interface Combatant {
  kind: 'player' | 'monster';
  
  id: string;
  name: string;
  hp: number;
  maxHp: number;
  stats: Stats; 
  statuses: StatusEffect[];
  skill?: string;
  offenseMagic?: string;
  defenseMagic?: string;
  ai?: MonsterAiProfile;
  level: number;
  
  prof: number;
}

export interface ExchangeResult {
  attacker: 'a' | 'b';
  offense: OffenseCommand;
  defense: DefenseCommand;
  hit: boolean;
  
  damageToDefender: number;
  
  damageToAttacker: number;
  heal?: number;
  statusApplied?: { target: 'a' | 'b'; status: StatusId };
  gaveUp?: boolean;
  goldStolen?: number;
  notes: string[];
}

export interface BattleState {
  id: string;
  kind: 'monster' | 'pvp' | 'boss';
  spaceId: string;
  a: Combatant; 
  b: Combatant;
  
  phase: 'initiative' | 'command' | 'paused' | 'over';
  
  firstCardIndex: number;
  pickedCard?: number;
  
  attacker: 'a' | 'b';
  
  first?: 'a' | 'b';
  exchange: number; 
  round: number;
  pendingOffense?: OffenseCommand;
  pendingDefense?: DefenseCommand;
  offenseLocked?: boolean;
  defenseLocked?: boolean;
  history: ExchangeResult[];
  winner?: 'a' | 'b';
  endReason?: 'ko' | 'giveUp';
}

export type GamePhase =
  | 'turnStart' 
  | 'move' 
  | 'action' 
  | 'battle'
  | 'turnEnd' 
  | 'gameOver';

export interface GameSettings {
  maxRounds: number; 
  mapId: string;
}

export interface LogEntry {
  round: number;
  text: string;
  kind?: 'info' | 'good' | 'bad' | 'battle' | 'system';
}

export interface GameState {
  id: string;
  version: number; 
  settings: GameSettings;
  rngState: number;
  players: PlayerState[];
  current: number; 
  round: number; 
  phase: GamePhase;
  roll?: number;
  
  turnCount: number;
  destinations?: Record<string, string[]>; 
  lastPath?: string[];
  
  pending?: PendingInteraction;
  
  battles: BattleState[];
  
  activeBattle?: string;
  log: LogEntry[];
  winnerIds?: string[];
}

export type PendingInteraction =
  | { type: 'town'; spaceId: string }
  | { type: 'shop'; spaceId: string }
  | { type: 'challenge'; spaceId: string; targets: string[] }
  
  | { type: 'loot'; winnerId: string; loserId: string; mode: 'ko' | 'giveUp' };

export type GameAction =
  | { type: 'ROLL' }
  | { type: 'MOVE'; to: string }
  | { type: 'USE_ITEM'; item: string }
  | { type: 'EQUIP'; item: string }
  | { type: 'BUY'; item: string }
  | { type: 'SELL'; item: string }
  | { type: 'TOWN_REST' }
  | { type: 'CHALLENGE'; target: string | null }
  | { type: 'PICK_CARD'; index: number }
  | { type: 'OFFENSE'; command: OffenseCommand }
  | { type: 'DEFENSE'; command: DefenseCommand }
  | { type: 'LOOT'; choice: 'gold' | 'item' | 'forgive' }
  | { type: 'LEAVE' }
  | { type: 'END_TURN' };

export type GameEvent =
  | { type: 'rolled'; playerId: string; value: number }
  | { type: 'moved'; playerId: string; path: string[] }
  | { type: 'battleStart'; battle: BattleState }
  | { type: 'initiative'; first: 'a' | 'b'; picked: number }
  | { type: 'exchange'; result: ExchangeResult }
  | { type: 'battleEnd'; winner: 'a' | 'b'; reason: string; rewards?: { exp: number; gold: number; items: string[] } }
  | { type: 'levelUp'; playerId: string; level: number }
  | { type: 'gold'; playerId: string; amount: number }
  | { type: 'item'; playerId: string; item: string }
  | { type: 'heal'; playerId: string; amount: number }
  | { type: 'damage'; playerId: string; amount: number }
  | { type: 'event'; playerId: string; eventId: string; text: string }
  | { type: 'turn'; playerId: string; round: number }
  | { type: 'gameOver'; winners: string[] };

export interface ActionResult {
  ok: boolean;
  error?: string;
  state: GameState;
  events: GameEvent[];
}
