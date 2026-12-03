import type { MonsterDef, Region } from '../types';

const M = (d: MonsterDef) => d;

export const MONSTERS: Record<string, MonsterDef> = Object.fromEntries(
  [
    M({ id: 'jellop', name: 'Jellop', category: 'slime', level: 1, stats: { hp: 40, at: 6, df: 2, mg: 2, sp: 2 }, skill: 'ooze', ai: 'balanced', exp: 10, gold: 30, drops: [{ item: 'potion', chance: 30 }], look: { body: '#7ed957', accent: '#3a7d1e', shape: 'slime', scale: 0.8 }, flavor: 'A wobbling blob of lime jelly with a toothy, delighted grin.' }),
    M({ id: 'magmallow', name: 'Magmallow', category: 'slime', level: 6, stats: { hp: 126, at: 15, df: 8, mg: 13, sp: 5 }, skill: 'ooze', ai: 'brute', exp: 70, gold: 180, drops: [{ item: 'hiPotion', chance: 25 }, { item: 'emberSaber', chance: 3 }], look: { body: '#ff7a3d', accent: '#ffd23f', shape: 'slime', scale: 1.0 }, flavor: 'A toasted marshmallow slime from the volcano. Smells amazing, burns more.' }),
    M({ id: 'snaggle', name: 'Snaggle Goblin', category: 'goblin', level: 2, stats: { hp: 50, at: 8, df: 4, mg: 1, sp: 5 }, ai: 'trickster', exp: 16, gold: 55, drops: [{ item: 'rustyDagger', chance: 15 }, { item: 'potion', chance: 25 }], look: { body: '#9bc53d', accent: '#8b5a2b', shape: 'goblin', scale: 0.85 }, flavor: 'A gap-toothed goblin in a stolen saucepan helmet.' }),
    M({ id: 'hobgrunt', name: 'Hobgrunt Chief', category: 'goblin', level: 5, stats: { hp: 112, at: 14, df: 7, mg: 3, sp: 4 }, skill: 'boneRattle', ai: 'brute', exp: 55, gold: 160, drops: [{ item: 'stoneAxe', chance: 20 }, { item: 'powerRing', chance: 5 }], look: { body: '#5f8f3a', accent: '#c0392b', shape: 'goblin', scale: 1.15 }, flavor: 'Wears a crown made of spoons. Nobody has told him.' }),
    M({ id: 'rattlebones', name: 'Rattlebones', category: 'skeleton', level: 3, stats: { hp: 61, at: 10, df: 5, mg: 3, sp: 4 }, skill: 'boneRattle', ai: 'balanced', exp: 24, gold: 75, drops: [{ item: 'woodenShield', chance: 15 }], look: { body: '#ece6d6', accent: '#4b3f72', shape: 'skeleton', scale: 0.95 }, flavor: 'A skeleton who still practises his sword drills every night.' }),
    M({ id: 'grimwolf', name: 'Mossfang Wolf', category: 'wolf', level: 2, stats: { hp: 47, at: 8, df: 3, mg: 1, sp: 8 }, skill: 'venomBite', ai: 'brute', exp: 18, gold: 50, drops: [{ item: 'antidote', chance: 30 }], look: { body: '#6c7a89', accent: '#4caf50', shape: 'wolf', scale: 0.9 }, flavor: 'A lean grey wolf with moss growing down its spine.' }),
    M({ id: 'frostfang', name: 'Frostfang Alpha', category: 'wolf', level: 5, stats: { hp: 99, at: 13, df: 6, mg: 4, sp: 10 }, skill: 'venomBite', ai: 'trickster', exp: 50, gold: 140, drops: [{ item: 'luckyCharm', chance: 10 }], look: { body: '#dfe9f3', accent: '#5dade2', shape: 'wolf', scale: 1.1 }, flavor: 'Icicles hang from its fur. Its howl freezes puddles.' }),
    M({ id: 'bramblebear', name: 'Bramble Bear', category: 'bear', level: 4, stats: { hp: 108, at: 13, df: 7, mg: 1, sp: 2 }, skill: 'quake', ai: 'brute', exp: 40, gold: 110, drops: [{ item: 'hiPotion', chance: 15 }, { item: 'leatherVest', chance: 20 }], look: { body: '#8d5a3b', accent: '#e74c3c', shape: 'bear', scale: 1.25 }, flavor: 'A huge bear with thorny vines and wild berries in its fur.' }),
    M({ id: 'batling', name: 'Dusk Batling', category: 'flying', level: 2, stats: { hp: 36, at: 6, df: 2, mg: 6, sp: 9 }, skill: 'lullaby', ai: 'trickster', exp: 15, gold: 45, drops: [{ item: 'antidote', chance: 25 }], look: { body: '#5b3a7a', accent: '#f5b041', shape: 'bat', scale: 0.7 }, flavor: 'A round purple bat with huge sleepy eyes.' }),
    M({ id: 'harpeek', name: 'Harpeek', category: 'flying', level: 4, stats: { hp: 72, at: 10, df: 5, mg: 7, sp: 8 }, skill: 'lullaby', ai: 'trickster', exp: 38, gold: 100, drops: [{ item: 'galeBow', chance: 2 }], look: { body: '#f39c12', accent: '#16a085', shape: 'bird', scale: 1.0 }, flavor: 'A gossiping harpy-parrot that repeats your worst insults back.' }),
    M({ id: 'cindersprite', name: 'Cinder Sprite', category: 'elemental', level: 3, stats: { hp: 50, at: 6, df: 4, mg: 11, sp: 6 }, ai: 'caster', exp: 28, gold: 80, drops: [{ item: 'spark', chance: 15 }], look: { body: '#ff5733', accent: '#ffc300', shape: 'wisp', scale: 0.8 }, flavor: 'A cheeky flame that wants to be friends with your hair.' }),
    M({ id: 'glacielle', name: 'Glacielle', category: 'elemental', level: 5, stats: { hp: 86, at: 7, df: 7, mg: 15, sp: 5 }, skill: 'sealGlare', ai: 'caster', exp: 52, gold: 150, drops: [{ item: 'frostLance', chance: 4 }, { item: 'ward', chance: 15 }], look: { body: '#a9e4ff', accent: '#ffffff', shape: 'wisp', scale: 1.0 }, flavor: 'A dancing ice spirit. Its giggle chills the air.' }),
    M({ id: 'mushwizard', name: 'Fungal Sage', category: 'magical', level: 3, stats: { hp: 58, at: 5, df: 4, mg: 10, sp: 4 }, skill: 'lifeLeech', ai: 'caster', exp: 26, gold: 85, drops: [{ item: 'mysticRobe', chance: 4 }, { item: 'antidote', chance: 30 }], look: { body: '#d35400', accent: '#fdebd0', shape: 'mushroom', scale: 0.9 }, flavor: 'An old mushroom with a long beard who mutters spells.' }),
    M({ id: 'mimicrate', name: 'Mimicrate', category: 'magical', level: 4, stats: { hp: 81, at: 12, df: 8, mg: 6, sp: 3 }, skill: 'lifeLeech', ai: 'cautious', exp: 45, gold: 260, drops: [{ item: 'powerRing', chance: 12 }, { item: 'heartAmulet', chance: 4 }], look: { body: '#a0522d', accent: '#f1c40f', shape: 'chest', scale: 0.9 }, flavor: 'A treasure chest with a long tongue. It is not treasure.' }),
    M({ id: 'ironshell', name: 'Ironshell Sentry', category: 'armored', level: 5, stats: { hp: 104, at: 11, df: 12, mg: 2, sp: 2 }, ai: 'cautious', exp: 58, gold: 170, drops: [{ item: 'chainmail', chance: 20 }, { item: 'towerShield', chance: 8 }], look: { body: '#7f8c8d', accent: '#2c3e50', shape: 'golem', scale: 1.2 }, flavor: 'A suit of animated armour. Hollow inside, except for one confused beetle.' }),
    M({ id: 'goldhopper', name: 'Goldhopper', category: 'rare', level: 3, stats: { hp: 32, at: 4, df: 12, mg: 4, sp: 13 }, ai: 'cautious', exp: 90, gold: 600, drops: [{ item: 'luckyCharm', chance: 30 }], look: { body: '#f7dc6f', accent: '#b7950b', shape: 'slime', scale: 0.7 }, flavor: 'A gilded bunny-slime. Rarely seen, never caught twice.' }),
    
    M({ id: 'cragmaw', name: 'Cragmaw, the Mountain Glutton', category: 'boss', level: 8, stats: { hp: 324, at: 20, df: 12, mg: 8, sp: 4 }, skill: 'quake', ai: 'boss', exp: 300, gold: 1500, drops: [{ item: 'plateArmor', chance: 50 }, { item: 'sunderblade', chance: 15 }], look: { body: '#6e5843', accent: '#ff7b00', shape: 'boss-golem', scale: 2.0 }, flavor: 'A mountain with an appetite. Its belly glows like a forge.' }),
  ].map((d) => [d.id, d]),
);

export const ENCOUNTERS: Record<Region, { weight: number; value: string }[]> = {
  grassland: [
    { weight: 40, value: 'jellop' },
    { weight: 30, value: 'snaggle' },
    { weight: 20, value: 'grimwolf' },
    { weight: 6, value: 'batling' },
    { weight: 4, value: 'goldhopper' },
  ],
  forest: [
    { weight: 25, value: 'grimwolf' },
    { weight: 25, value: 'mushwizard' },
    { weight: 20, value: 'bramblebear' },
    { weight: 20, value: 'batling' },
    { weight: 6, value: 'mimicrate' },
    { weight: 4, value: 'goldhopper' },
  ],
  mountain: [
    { weight: 30, value: 'rattlebones' },
    { weight: 25, value: 'hobgrunt' },
    { weight: 25, value: 'harpeek' },
    { weight: 15, value: 'ironshell' },
    { weight: 5, value: 'goldhopper' },
  ],
  desert: [
    { weight: 35, value: 'rattlebones' },
    { weight: 30, value: 'cindersprite' },
    { weight: 25, value: 'mimicrate' },
    { weight: 10, value: 'hobgrunt' },
  ],
  snow: [
    { weight: 40, value: 'frostfang' },
    { weight: 35, value: 'glacielle' },
    { weight: 25, value: 'ironshell' },
  ],
  volcano: [
    { weight: 40, value: 'magmallow' },
    { weight: 30, value: 'cindersprite' },
    { weight: 30, value: 'ironshell' },
  ],
};
