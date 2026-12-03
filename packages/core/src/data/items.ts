import type { ItemDef } from '../types';

const I = (d: ItemDef) => d;

export const ITEMS: Record<string, ItemDef> = Object.fromEntries(
  [

    I({ id: 'bronzeSword', name: 'Bronze Sword', kind: 'weapon', tag: 'blade', icon: '🗡️', rarity: 'common', price: 120, mods: { at: 4 }, description: 'Dependable, dull and slightly green.' }),
    I({ id: 'knightBlade', name: 'Knight Blade', kind: 'weapon', tag: 'blade', icon: '⚔️', rarity: 'uncommon', price: 480, mods: { at: 9, df: 1 }, description: 'Polished every morning, whether it needs it or not.' }),
    I({ id: 'emberSaber', name: 'Ember Saber', kind: 'weapon', tag: 'blade', icon: '🔥', rarity: 'rare', price: 1400, mods: { at: 15, mg: 3 }, description: 'Warm to the touch. Very warm. Ouch.' }),
    I({ id: 'stoneAxe', name: 'Stone Axe', kind: 'weapon', tag: 'axe', icon: '🪓', rarity: 'common', price: 200, mods: { at: 7, sp: -1 }, description: 'A rock with commitment issues, tied to a stick.' }),
    I({ id: 'oakStaff', name: 'Oak Staff', kind: 'weapon', tag: 'staff', icon: '🪄', rarity: 'common', price: 110, mods: { at: 1, mg: 3 }, description: 'Still has leaves on it. Might still be growing.' }),
    I({ id: 'starStaff', name: 'Starfall Staff', kind: 'weapon', tag: 'staff', icon: '✨', rarity: 'rare', price: 1300, mods: { mg: 12, sp: 1 }, description: 'Hums faintly at night.' }),
    I({ id: 'rustyDagger', name: 'Rusty Dagger', kind: 'weapon', tag: 'dagger', icon: '🔪', rarity: 'common', price: 90, mods: { at: 3, sp: 1 }, description: 'Tetanus is a status effect too.' }),
    I({ id: 'twinFangs', name: 'Twin Fangs', kind: 'weapon', tag: 'dagger', icon: '🦷', rarity: 'uncommon', price: 520, mods: { at: 7, sp: 3 }, description: 'Two daggers, twice the alibis.' }),
    I({ id: 'woodenMace', name: 'Wooden Mace', kind: 'weapon', tag: 'mace', icon: '🔨', rarity: 'common', price: 100, mods: { at: 3, mg: 1 }, description: 'For gentle, faith-based persuasion.' }),
    I({ id: 'shortBow', name: 'Short Bow', kind: 'weapon', tag: 'bow', icon: '🏹', rarity: 'common', price: 130, mods: { at: 4, sp: 1 }, description: 'Short bow, long range, medium confidence.' }),
    I({ id: 'galeBow', name: 'Gale Bow', kind: 'weapon', tag: 'bow', icon: '🌪️', rarity: 'rare', price: 1250, mods: { at: 11, sp: 4 }, description: 'Arrows arrive slightly before they are fired.' }),
    I({ id: 'sunderblade', name: 'Sunderblade', kind: 'weapon', icon: '🌟', rarity: 'legendary', price: 6000, mods: { at: 22, df: 4, mg: 4, sp: 2 }, description: 'Forged from a fallen star and an unpaid bar tab.' }),

    I({ id: 'woodenShield', name: 'Wooden Shield', kind: 'shield', tag: 'shield', icon: '🛡️', rarity: 'common', price: 100, mods: { df: 3 }, description: 'Splinters are free.' }),
    I({ id: 'towerShield', name: 'Tower Shield', kind: 'shield', tag: 'shield', icon: '🏰', rarity: 'uncommon', price: 560, mods: { df: 8, sp: -2 }, description: 'Technically a door.' }),

    I({ id: 'leatherVest', name: 'Leather Vest', kind: 'armor', tag: 'light', icon: '🦺', rarity: 'common', price: 90, mods: { df: 2, hp: 4 }, description: 'Smells like adventure (and cow).' }),
    I({ id: 'apprenticeRobe', name: 'Apprentice Robe', kind: 'armor', tag: 'robe', icon: '🥋', rarity: 'common', price: 90, mods: { df: 1, mg: 2 }, description: 'Comes with a pointy hat, sold separately.' }),
    I({ id: 'chainmail', name: 'Chainmail', kind: 'armor', tag: 'heavy', icon: '⛓️', rarity: 'common', price: 220, mods: { df: 5, sp: -1 }, description: 'Jingles menacingly.' }),
    I({ id: 'mysticRobe', name: 'Mystic Robe', kind: 'armor', tag: 'robe', icon: '🔮', rarity: 'uncommon', price: 640, mods: { df: 3, mg: 6, hp: 6 }, description: 'Embroidered with runes that mostly mean "nice robe".' }),
    I({ id: 'plateArmor', name: 'Plate Armor', kind: 'armor', tag: 'heavy', icon: '🧱', rarity: 'rare', price: 1500, mods: { df: 12, hp: 15, sp: -2 }, description: 'You will not be able to scratch your nose.' }),

    I({ id: 'luckyCharm', name: 'Lucky Clover', kind: 'accessory', icon: '🍀', rarity: 'uncommon', price: 400, mods: { sp: 3 }, description: 'Four leaves. One is glued on.' }),
    I({ id: 'powerRing', name: 'Power Ring', kind: 'accessory', icon: '💍', rarity: 'uncommon', price: 600, mods: { at: 4 }, description: 'Makes your fist feel important.' }),
    I({ id: 'heartAmulet', name: 'Heart Amulet', kind: 'accessory', icon: '❤️', rarity: 'rare', price: 1100, mods: { hp: 25 }, description: 'Beats along with yours. Creepy, but healthy.' }),

    I({ id: 'potion', name: 'Berry Tonic', kind: 'consumable', icon: '🧪', rarity: 'common', price: 40, effect: { type: 'heal', amount: 25 }, description: 'Restores 25 HP. Tastes like a jam.' }),
    I({ id: 'hiPotion', name: 'Royal Tonic', kind: 'consumable', icon: '🍷', rarity: 'uncommon', price: 160, effect: { type: 'heal', amount: 80 }, description: 'Restores 80 HP. Pinky finger out when drinking.' }),
    I({ id: 'elixir', name: 'Phoenix Dew', kind: 'consumable', icon: '💧', rarity: 'rare', price: 600, effect: { type: 'healFull' }, description: 'Fully restores HP.' }),
    I({ id: 'antidote', name: 'Mint Leaf', kind: 'consumable', icon: '🌿', rarity: 'common', price: 30, effect: { type: 'cureStatus' }, description: 'Cures ailments and bad breath.' }),

    I({ id: 'spark', name: 'Spark', kind: 'offenseMagic', icon: '⚡', rarity: 'common', price: 150, power: 0.85, description: 'Offensive magic, spell power 0.85.' }),
    I({ id: 'fireball', name: 'Fireball', kind: 'offenseMagic', icon: '☄️', rarity: 'uncommon', price: 600, power: 1.4, description: 'Offensive magic, spell power 1.4. Mind the eyebrows.' }),
    I({ id: 'frostLance', name: 'Frost Lance', kind: 'offenseMagic', icon: '❄️', rarity: 'rare', price: 1400, power: 1.8, effect: { type: 'status', status: 'slow', chance: 30, turns: 2 }, description: 'Offensive magic, spell power 1.8, with a 30% chance to Slow.' }),
    I({ id: 'ward', name: 'Ward', kind: 'defenseMagic', icon: '🔰', rarity: 'common', price: 150, power: 0.3, description: 'Defensive magic: always cuts magic damage by 30%.' }),
    I({ id: 'mirrorVeil', name: 'Mirror Veil', kind: 'defenseMagic', icon: '🪞', rarity: 'rare', price: 1200, power: 0.5, description: 'Defensive magic: always cuts magic damage by 50%.' }),
  ].map((d) => [d.id, d]),
);

export const SHOP_STOCK: Record<string, string[]> = {
  starter: ['potion', 'antidote', 'bronzeSword', 'oakStaff', 'rustyDagger', 'woodenMace', 'shortBow', 'woodenShield', 'leatherVest', 'apprenticeRobe', 'chainmail', 'spark', 'ward'],
  mid: ['potion', 'hiPotion', 'antidote', 'knightBlade', 'stoneAxe', 'twinFangs', 'towerShield', 'mysticRobe', 'luckyCharm', 'powerRing', 'fireball', 'ward'],
  late: ['hiPotion', 'elixir', 'emberSaber', 'starStaff', 'galeBow', 'plateArmor', 'heartAmulet', 'frostLance', 'mirrorVeil'],
};
