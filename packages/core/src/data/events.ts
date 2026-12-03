export type EventEffect =
  | { type: 'gold'; amount: number }
  | { type: 'goldPercent'; percent: number }
  | { type: 'heal'; amount: number }
  | { type: 'damage'; amount: number }
  | { type: 'item'; item: string }
  | { type: 'status'; status: 'poison' | 'atkUp' | 'defUp' | 'slow'; turns: number }
  | { type: 'exp'; amount: number }
  | { type: 'everyoneGold'; amount: number }
  | { type: 'swapPosition' };

export interface EventDef {
  id: string;
  title: string;
  text: string;
  tone: 'good' | 'bad' | 'funny';
  weight: number;
  effects: EventEffect[];
}

export const EVENTS: EventDef[] = [
  { id: 'coinPurse', title: 'Lost Coin Purse', text: 'You find a purse labelled "definitely not yours". Finders keepers.', tone: 'good', weight: 10, effects: [{ type: 'gold', amount: 150 }] },
  { id: 'fairySpring', title: 'Fairy Spring', text: 'A tiny fairy splashes you with sparkling water. You feel great!', tone: 'good', weight: 8, effects: [{ type: 'heal', amount: 40 }] },
  { id: 'wanderingTrainer', title: 'Wandering Trainer', text: 'A muscle-bound hermit makes you do 400 push-ups.', tone: 'good', weight: 6, effects: [{ type: 'exp', amount: 25 }] },
  { id: 'peddler', title: 'Generous Peddler', text: 'A peddler shoves a tonic into your hands and runs away. Suspicious, but free.', tone: 'good', weight: 8, effects: [{ type: 'item', item: 'potion' }] },
  { id: 'battleHymn', title: 'Battle Hymn', text: 'A bard sings about your heroics, which are mostly invented. AT up!', tone: 'good', weight: 5, effects: [{ type: 'status', status: 'atkUp', turns: 3 }] },
  { id: 'taxCollector', title: 'The Tax Collector', text: 'A goblin in a tiny hat collects a "road toll". It has a stamp, so it must be legal.', tone: 'bad', weight: 8, effects: [{ type: 'goldPercent', percent: -15 }] },
  { id: 'beeHive', title: 'Bee Situation', text: 'You stepped on a beehive. The bees have filed a complaint.', tone: 'bad', weight: 6, effects: [{ type: 'damage', amount: 12 }, { type: 'status', status: 'poison', turns: 2 }] },
  { id: 'mudSlide', title: 'Mudslide', text: 'You slip into knee-deep mud. Your boots will never be the same.', tone: 'bad', weight: 5, effects: [{ type: 'status', status: 'slow', turns: 2 }] },
  { id: 'chickenRain', title: 'It Rains Chickens', text: 'Chickens fall from the sky. Everyone is confused. Someone sells the eggs.', tone: 'funny', weight: 4, effects: [{ type: 'everyoneGold', amount: 50 }] },
  { id: 'portalMixup', title: 'Wonky Portal', text: 'A wizard sneezes mid-teleport. You swap places with a random rival!', tone: 'funny', weight: 4, effects: [{ type: 'swapPosition' }] },
  { id: 'dancingMushroom', title: 'Mushroom Disco', text: 'Glowing mushrooms throw a dance party. You dance until morning. Worth it.', tone: 'funny', weight: 4, effects: [{ type: 'heal', amount: 15 }, { type: 'gold', amount: -20 }] },
];

export const TREASURE_TABLE: { weight: number; value: { gold?: number; item?: string } }[] = [
  { weight: 30, value: { gold: 100 } },
  { weight: 20, value: { gold: 220 } },
  { weight: 6, value: { gold: 500 } },
  { weight: 18, value: { item: 'potion' } },
  { weight: 8, value: { item: 'hiPotion' } },
  { weight: 6, value: { item: 'luckyCharm' } },
  { weight: 5, value: { item: 'powerRing' } },
  { weight: 4, value: { item: 'fireball' } },
  { weight: 3, value: { item: 'mysticRobe' } },
];
