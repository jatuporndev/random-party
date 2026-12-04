import type { CSSProperties } from 'react';

type Shape = { d: string; f?: string; s?: boolean };

const INK = 'var(--ink, #2a1b3d)';
const C = {
  steel: '#dfe6ee',
  steelD: '#9aa7b6',
  gold: '#ffd23f',
  goldD: '#d99a1b',
  wood: '#a86f3c',
  woodD: '#7a4a24',
  red: '#ff5a4f',
  redD: '#c0392b',
  blue: '#5aa9ff',
  purple: '#b67cff',
  green: '#5fd068',
  greenD: '#2f9a46',
  white: '#ffffff',
  cream: '#fff3d6',
  pink: '#ff8fb1',
  cyan: '#7fe3ff',
  grey: '#8b8794',
  orange: '#ff9b3d',
};

const blade = (tip: string, f = C.steel): Shape[] => [
  { d: tip, f },
  { d: 'M6.5 14.5 L9.5 17.5', f: 'none' },
];

const ICONS: Record<string, Shape[]> = {
  sword: [...blade('M19 3 L21 3 L21 5 L11 15 L9 13 Z'), { d: 'M5 13 L11 19 L9.5 20.5 L3.5 14.5 Z', f: C.gold }, { d: 'M6 17 L3 20 L4 21 L7 18 Z', f: C.wood }],
  greatsword: [{ d: 'M17 2 L22 2 L22 7 L11 18 L6 13 Z', f: C.steel }, { d: 'M4 12 L12 20 L10.5 21.5 L2.5 13.5 Z', f: C.gold }, { d: 'M5.5 16.5 L2 20 L4 22 L7.5 18.5 Z', f: C.wood }],
  flameSword: [{ d: 'M19 3 L21 3 L21 5 L11 15 L9 13 Z', f: C.red }, { d: 'M14 6 Q17 4 18 2 Q19 6 16 9 Z', f: C.orange }, { d: 'M5 13 L11 19 L9.5 20.5 L3.5 14.5 Z', f: C.gold }, { d: 'M6 17 L3 20 L4 21 L7 18 Z', f: C.wood }],
  axe: [{ d: 'M6 21 L4 19 L15 8 L17 10 Z', f: C.wood }, { d: 'M13 4 Q18 1 22 6 Q19 11 14 10 L12 8 Z', f: C.steel }],
  staff: [{ d: 'M5 21 L3.5 19.5 L14 9 L15.5 10.5 Z', f: C.wood }, { d: 'M18 3 A3.5 3.5 0 1 1 17.9 3 Z', f: C.purple }, { d: 'M16 6.5 A1.2 1.2 0 1 1 15.9 6.5 Z', f: C.white, s: false }],
  starStaff: [{ d: 'M5 21 L3.5 19.5 L14 9 L15.5 10.5 Z', f: C.wood }, { d: 'M17 1.5 L18.4 4.6 L21.8 5 L19.3 7.3 L20 10.7 L17 9 L14 10.7 L14.7 7.3 L12.2 5 L15.6 4.6 Z', f: C.gold }],
  dagger: [{ d: 'M18 4 L20 4 L20 6 L12.5 13.5 L10.5 11.5 Z', f: C.steel }, { d: 'M8 11 L13 16 L11.8 17.2 L6.8 12.2 Z', f: C.goldD }, { d: 'M9 15 L5 19 L6 20 L10 16 Z', f: C.wood }],
  twinDagger: [{ d: 'M17 3 L19 3 L19 5 L12 12 L10 10 Z', f: C.steel }, { d: 'M7 3 L5 3 L5 5 L12 12 L14 10 Z', f: C.steelD }, { d: 'M8 15 L4 19 L5 20 L9 16 Z', f: C.wood }, { d: 'M16 15 L20 19 L19 20 L15 16 Z', f: C.wood }],
  mace: [{ d: 'M6 21 L4 19 L13 10 L15 12 Z', f: C.wood }, { d: 'M17 3 A4 4 0 1 1 16.9 3 Z', f: C.steelD }, { d: 'M17 1 L17 3 M22 7 L20 7 M21 3 L19.5 4.5', f: 'none' }],
  bow: [{ d: 'M6 3 Q20 6 21 18', f: 'none' }, { d: 'M6 3 L21 18', f: 'none' }, { d: 'M4 20 L16 8 M14 7 L17 7 L17 10', f: 'none' }],
  galeBow: [{ d: 'M6 3 Q20 6 21 18', f: 'none' }, { d: 'M6 3 L21 18', f: 'none' }, { d: 'M3 11 Q7 9 9 11 M3 15 Q7 13 10 15', f: 'none' }],
  shield: [{ d: 'M12 2 L20 5 L20 11 Q20 18 12 22 Q4 18 4 11 L4 5 Z', f: C.blue }, { d: 'M12 5 L12 19 M7 10 L17 10', f: 'none' }],
  towerShield: [{ d: 'M5 2 L19 2 L19 16 Q19 20 12 22 Q5 20 5 16 Z', f: C.steelD }, { d: 'M8 6 L16 6 L16 14 L8 14 Z', f: C.gold }],
  buckler: [{ d: 'M12 3 A9 9 0 1 1 11.9 3 Z', f: C.wood }, { d: 'M12 9 A3 3 0 1 1 11.9 9 Z', f: C.steel }],
  armor: [{ d: 'M8 3 L12 5 L16 3 L21 6 L19 11 L17 10 L17 21 L7 21 L7 10 L5 11 L3 6 Z', f: C.steel }, { d: 'M12 5 L12 21', f: 'none' }],
  vest: [{ d: 'M8 3 L12 6 L16 3 L20 6 L18 10 L18 21 L6 21 L6 10 L4 6 Z', f: C.wood }, { d: 'M10 12 L14 12', f: 'none' }],
  robe: [{ d: 'M9 2 L15 2 L17 7 L21 21 L3 21 L7 7 Z', f: C.purple }, { d: 'M12 6 L12 21 M9 2 L12 6 L15 2', f: 'none' }],
  chain: [{ d: 'M8 3 L12 5 L16 3 L21 6 L19 11 L17 10 L17 21 L7 21 L7 10 L5 11 L3 6 Z', f: C.steelD }, { d: 'M9 12 h6 M9 15 h6 M9 18 h6', f: 'none' }],
  ring: [{ d: 'M12 8 A6 6 0 1 1 11.9 8 Z M12 11 A3 3 0 1 0 12.1 11 Z', f: C.gold }, { d: 'M10 3 L14 3 L15.5 6 L12 9 L8.5 6 Z', f: C.cyan }],
  clover: [{ d: 'M12 12 Q6 13 6 8 Q6 4 10 5 Q12 6 12 12 Z', f: C.green }, { d: 'M12 12 Q11 6 16 5 Q20 5 19 9 Q18 12 12 12 Z', f: C.green }, { d: 'M12 12 Q18 12 18 16 Q17 20 13 19 Q11 17 12 12 Z', f: C.green }, { d: 'M12 12 Q13 18 8 19 Q4 19 5 15 Q6 12 12 12 Z', f: C.green }, { d: 'M12 12 Q14 18 13 22', f: 'none' }],
  heart: [{ d: 'M12 21 L4 13 Q1 9 4 5.5 Q8 2.5 12 7 Q16 2.5 20 5.5 Q23 9 20 13 Z', f: C.red }, { d: 'M7 7.5 Q6 9 7 10.5', f: 'none' }],
  amulet: [{ d: 'M6 2 Q12 10 18 2', f: 'none' }, { d: 'M12 21 L6.5 15.5 Q4.5 12.5 7 10 Q10 8 12 11 Q14 8 17 10 Q19.5 12.5 17.5 15.5 Z', f: C.red }],
  potion: [{ d: 'M9.5 2 L14.5 2 L14.5 4 L13.5 4 L13.5 8 Q19 10 19 15 Q19 21 12 21 Q5 21 5 15 Q5 10 10.5 8 L10.5 4 L9.5 4 Z', f: C.cream }, { d: 'M6 14 Q12 12 18 14 Q18 20 12 20 Q6 20 6 14 Z', f: C.red }],
  hiPotion: [{ d: 'M9.5 2 L14.5 2 L14.5 4 L13.5 4 L13.5 8 Q19 10 19 15 Q19 21 12 21 Q5 21 5 15 Q5 10 10.5 8 L10.5 4 L9.5 4 Z', f: C.cream }, { d: 'M5.5 13 Q12 11 18.5 13 Q18.5 20 12 20 Q5.5 20 5.5 13 Z', f: C.purple }],
  elixir: [{ d: 'M9.5 2 L14.5 2 L14.5 4 L13.5 4 L13.5 8 Q19 10 19 15 Q19 21 12 21 Q5 21 5 15 Q5 10 10.5 8 L10.5 4 L9.5 4 Z', f: C.cream }, { d: 'M5.5 12 Q12 10 18.5 12 Q18.5 20 12 20 Q5.5 20 5.5 12 Z', f: C.cyan }, { d: 'M15 4 L17 6 M17 2 L19 4', f: 'none' }],
  herb: [{ d: 'M12 22 L12 10', f: 'none' }, { d: 'M12 14 Q5 14 4 6 Q11 6 12 14 Z', f: C.green }, { d: 'M12 11 Q19 11 20 3 Q13 3 12 11 Z', f: C.greenD }],
  bolt: [{ d: 'M13 2 L4 14 L11 14 L9 22 L20 9 L13 9 Z', f: C.gold }],
  fire: [{ d: 'M12 22 Q4 21 5 13 Q6 8 10 5 Q10 9 12 10 Q12 5 15 2 Q20 8 19 15 Q18 21 12 22 Z', f: C.orange }, { d: 'M12 21 Q8.5 20 9.5 16 Q11 14 12 12 Q15 15 15 17 Q15 21 12 21 Z', f: C.gold }],
  ice: [{ d: 'M12 2 L12 22 M3.5 7 L20.5 17 M20.5 7 L3.5 17', f: 'none' }, { d: 'M9 3.5 L12 6 L15 3.5 M9 20.5 L12 18 L15 20.5', f: 'none' }, { d: 'M12 9 L14.6 10.5 L14.6 13.5 L12 15 L9.4 13.5 L9.4 10.5 Z', f: C.cyan }],
  ward: [{ d: 'M12 2 L20 5 L20 11 Q20 18 12 22 Q4 18 4 11 L4 5 Z', f: C.purple }, { d: 'M12 7 L13.5 10.5 L17 11 L14.3 13.3 L15 17 L12 15 L9 17 L9.7 13.3 L7 11 L10.5 10.5 Z', f: C.white }],
  mirror: [{ d: 'M12 2 A6.5 7.5 0 1 1 11.9 2 Z', f: C.gold }, { d: 'M12 4.5 A4 5 0 1 1 11.9 4.5 Z', f: C.cyan }, { d: 'M12 17 L12 22 M9 22 L15 22', f: 'none' }],
  attack: [{ d: 'M19 3 L21 3 L21 5 L11 15 L9 13 Z', f: C.steel }, { d: 'M5 13 L11 19 L9.5 20.5 L3.5 14.5 Z', f: C.gold }, { d: 'M6 17 L3 20 L4 21 L7 18 Z', f: C.wood }],
  strike: [{ d: 'M12 1.5 L14.2 8 L21 6 L16.5 11.5 L22 16 L15 15.5 L14.5 22 L11 16.5 L6 21 L7.5 14.5 L1.5 12.5 L8 10 L5 4 L11 7.5 Z', f: C.orange }, { d: 'M12 8.5 L13.3 11 L16 11.5 L13.6 13 L14 16 L12 14 L9.8 15.5 L10.4 12.8 L8 11.5 L10.8 11 Z', f: C.gold }],
  magic: [{ d: 'M4 21 L2.8 19.8 L13 9.6 L14.2 10.8 Z', f: C.wood }, { d: 'M17 2 L18.2 5.8 L22 7 L18.2 8.2 L17 12 L15.8 8.2 L12 7 L15.8 5.8 Z', f: C.cyan }, { d: 'M8 3 L8.7 5 L10.5 5.5 L8.7 6 L8 8 L7.3 6 L5.5 5.5 L7.3 5 Z', f: C.white }],
  skill: [{ d: 'M12 1.5 L14.8 8.3 L22 8.8 L16.4 13.4 L18.2 20.5 L12 16.6 L5.8 20.5 L7.6 13.4 L2 8.8 L9.2 8.3 Z', f: C.gold }, { d: 'M12 7 L12 13 M12 15 L12 15.5', f: 'none' }],
  defend: [{ d: 'M12 2 L20 5 L20 11 Q20 18 12 22 Q4 18 4 11 L4 5 Z', f: C.blue }, { d: 'M12 5 L12 19 M7 10 L17 10', f: 'none' }],
  counter: [{ d: 'M4 10 Q5 4 12 4 Q17 4 19 8', f: 'none' }, { d: 'M20 3 L19.5 9 L14 8', f: 'none' }, { d: 'M20 14 Q19 20 12 20 Q7 20 5 16', f: 'none' }, { d: 'M4 21 L4.5 15 L10 16', f: 'none' }, { d: 'M12 9 L15 12 L12 15 L9 12 Z', f: C.orange }],
  magicDefend: [{ d: 'M12 2 A10 10 0 1 1 11.9 2 Z', f: C.purple }, { d: 'M12 6 L13.4 10.2 L17.8 10.2 L14.2 12.8 L15.6 17 L12 14.4 L8.4 17 L9.8 12.8 L6.2 10.2 L10.6 10.2 Z', f: C.white }],
  giveUp: [{ d: 'M5 22 L5 2', f: 'none' }, { d: 'M5 3 Q9 1 12 3 Q15 5 19 3 L19 12 Q15 14 12 12 Q9 10 5 12 Z', f: C.white }],
  monster: [{ d: 'M4 20 Q3 10 6 6 L8 2 L10 6 Q12 5 14 6 L16 2 L18 6 Q21 10 20 20 Z', f: C.red }, { d: 'M9 11 L9 12 M15 11 L15 12', f: 'none' }, { d: 'M8 16 L10 15 L12 16 L14 15 L16 16', f: 'none' }],
  treasure: [{ d: 'M3 10 L21 10 L21 20 L3 20 Z', f: C.wood }, { d: 'M3 10 Q3 4 12 4 Q21 4 21 10 Z', f: C.woodD }, { d: 'M3 10 L21 10 M10 9 L14 9 L14 14 L10 14 Z', f: C.gold }],
  event: [{ d: 'M12 2 L21 12 L12 22 L3 12 Z', f: C.purple }, { d: 'M9.5 9.5 Q10 7 12 7 Q14.5 7 14.5 9.2 Q14.5 11 12 12 L12 13.5 M12 16 L12 16.5', f: 'none' }],
  town: [{ d: 'M3 11 L12 3 L21 11 Z', f: C.red }, { d: 'M5 11 L19 11 L19 21 L5 21 Z', f: C.cream }, { d: 'M10 21 L10 15 L14 15 L14 21', f: C.wood }],
  castle: [{ d: 'M3 21 L3 8 L5 8 L5 10 L7 10 L7 8 L9 8 L9 11 L15 11 L15 8 L17 8 L17 10 L19 10 L19 8 L21 8 L21 21 Z', f: C.cream }, { d: 'M10 21 L10 16 Q12 13 14 16 L14 21', f: C.wood }, { d: 'M12 11 L12 3 L16 4.5 L12 6', f: C.purple }],
  trap: [{ d: 'M2 20 L5 10 L8 20 M8 20 L12 6 L16 20 M16 20 L19 10 L22 20 Z', f: C.steelD }, { d: 'M1 20 L23 20', f: 'none' }],
  boss: [{ d: 'M3 18 L2 7 L7 11 L12 4 L17 11 L22 7 L21 18 Z', f: C.gold }, { d: 'M3 18 L21 18 L21 21 L3 21 Z', f: C.goldD }, { d: 'M12 10 A1.5 1.5 0 1 1 11.9 10 Z', f: C.red }],
  path: [{ d: 'M12 8 A4 4 0 1 1 11.9 8 Z', f: C.cream }],
  focus: [{ d: 'M12 5 A7 7 0 1 1 11.9 5 Z', f: 'none' }, { d: 'M12 1 L12 6 M12 18 L12 23 M1 12 L6 12 M18 12 L23 12', f: 'none' }, { d: 'M12 9.5 A2.5 2.5 0 1 1 11.9 9.5 Z', f: C.red }],
  poison: [{ d: 'M12 2 Q19 11 19 15 A7 7 0 0 1 5 15 Q5 11 12 2 Z', f: C.green }, { d: 'M9 14 L9 15 M15 14 L15 15 M10 18 Q12 17 14 18', f: 'none' }],
  sleep: [{ d: 'M19 14 A8 8 0 1 1 10 4 A6.5 6.5 0 0 0 19 14 Z', f: C.blue }, { d: 'M14 3 L18 3 L14 7 L18 7', f: 'none' }],
  seal: [{ d: 'M6 11 L18 11 L18 21 L6 21 Z', f: C.gold }, { d: 'M8.5 11 L8.5 7 Q8.5 3 12 3 Q15.5 3 15.5 7 L15.5 11', f: 'none' }, { d: 'M12 15 L12 17', f: 'none' }],
  stun: [{ d: 'M12 6 Q20 6 20 11 Q20 15 12 15 Q4 15 4 11 Q4 6 12 6 Z', f: 'none' }, { d: 'M6 3 L7 5 L9 5.5 L7 6 L6 8 L5 6 L3 5.5 L5 5 Z', f: C.gold }, { d: 'M18 14 L19 16 L21 16.5 L19 17 L18 19 L17 17 L15 16.5 L17 16 Z', f: C.gold }],
  atkUp: [{ d: 'M19 3 L21 3 L21 5 L11 15 L9 13 Z', f: C.steel }, { d: 'M5 13 L11 19 L9.5 20.5 L3.5 14.5 Z', f: C.gold }, { d: 'M17 22 L17 14 M14 17 L17 14 L20 17', f: 'none' }],
  defUp: [{ d: 'M10 2 L17 4.5 L17 10 Q17 16 10 19 Q3 16 3 10 L3 4.5 Z', f: C.blue }, { d: 'M19 22 L19 14 M16 17 L19 14 L22 17', f: 'none' }],
  slow: [{ d: 'M3 18 Q3 10 11 10 Q19 10 19 18 Z', f: C.green }, { d: 'M19 15 Q22 15 22 12 Q22 10 20 10', f: 'none' }, { d: 'M5 18 L5 20 M17 18 L17 20 M11 10 L11 18', f: 'none' }],
  gold: [{ d: 'M12 3 A9 9 0 1 1 11.9 3 Z', f: C.gold }, { d: 'M12 6.5 A5.5 5.5 0 1 1 11.9 6.5 Z', f: C.goldD }, { d: 'M10.5 9.5 Q13.5 9 13.5 10.5 Q13.5 12 12 12 Q10.5 12 10.5 13.5 Q10.5 15 13.5 14.5 M12 8 L12 16', f: 'none' }],
  level: [{ d: 'M12 2 L14.5 8.5 L21.5 9 L16 13.5 L18 20.5 L12 16.5 L6 20.5 L8 13.5 L2.5 9 L9.5 8.5 Z', f: C.cyan }],
  hp: [{ d: 'M12 21 L4 13 Q1 9 4 5.5 Q8 2.5 12 7 Q16 2.5 20 5.5 Q23 9 20 13 Z', f: C.red }],
  bag: [{ d: 'M5 9 Q5 6 8 6 L16 6 Q19 6 19 9 L20 19 Q20 21 18 21 L6 21 Q4 21 4 19 Z', f: C.wood }, { d: 'M9 6 Q9 2 12 2 Q15 2 15 6', f: 'none' }, { d: 'M9 12 L15 12 L15 15 L9 15 Z', f: C.gold }],
  help: [{ d: 'M12 2 A10 10 0 1 1 11.9 2 Z', f: C.blue }, { d: 'M9 9 Q9 6 12 6 Q15 6 15 9 Q15 11 12 12 L12 14 M12 17 L12 17.5', f: 'none' }],
  pause: [{ d: 'M6 4 L10 4 L10 20 L6 20 Z M14 4 L18 4 L18 20 L14 20 Z', f: C.cream }],
  play: [{ d: 'M6 3 L20 12 L6 21 Z', f: C.cream }],
  fast: [{ d: 'M3 5 L11 12 L3 19 Z M12 5 L20 12 L12 19 Z', f: C.cream }],
  skip: [{ d: 'M4 5 L14 12 L4 19 Z', f: C.cream }, { d: 'M16 5 L19 5 L19 19 L16 19 Z', f: C.cream }],
  settings: [{ d: 'M12 1.8 L14 4.3 L17.1 3.4 L17.6 6.6 L20.6 7.9 L19.3 10.8 L21.4 13.3 L18.8 15.2 L19.1 18.4 L15.9 18.5 L14.4 21.4 L12 19.3 L9.6 21.4 L8.1 18.5 L4.9 18.4 L5.2 15.2 L2.6 13.3 L4.7 10.8 L3.4 7.9 L6.4 6.6 L6.9 3.4 L10 4.3 Z', f: C.steelD }, { d: 'M12 8.5 A3.5 3.5 0 1 1 11.9 8.5 Z', f: C.cream }],
  dice: [{ d: 'M4 4 L20 4 L20 20 L4 20 Z', f: C.cream }, { d: 'M8 8 L8 8.5 M16 8 L16 8.5 M12 12 L12 12.5 M8 16 L8 16.5 M16 16 L16 16.5', f: 'none' }],
  human: [{ d: 'M12 3 A4.5 4.5 0 1 1 11.9 3 Z', f: C.cream }, { d: 'M4 21 Q4 14 12 14 Q20 14 20 21 Z', f: C.blue }],
  cpu: [{ d: 'M5 7 L19 7 L19 19 L5 19 Z', f: C.steel }, { d: 'M12 7 L12 3 M12 2.5 L12 3', f: 'none' }, { d: 'M9 11 L9 13 M15 11 L15 13 M9 16 L15 16', f: 'none' }, { d: 'M2 11 L5 11 L5 15 L2 15 Z M19 11 L22 11 L22 15 L19 15 Z', f: C.steelD }],
  inn: [{ d: 'M2 19 L2 8 M2 14 L22 14 L22 19', f: 'none' }, { d: 'M2 11 Q2 9 5 9 Q8 9 8 11 L8 14 L2 14 Z', f: C.cream }, { d: 'M9 14 L9 10 L20 10 Q22 10 22 12 L22 14 Z', f: C.blue }],
  back: [{ d: 'M11 4 L3 12 L11 20 M3 12 L21 12', f: 'none' }],
  next: [{ d: 'M13 4 L21 12 L13 20 M21 12 L3 12', f: 'none' }],
  close: [{ d: 'M5 5 L19 19 M19 5 L5 19', f: 'none' }],
  plus: [{ d: 'M12 4 L12 20 M4 12 L20 12', f: 'none' }],
  crown: [{ d: 'M3 18 L2 7 L7 11 L12 4 L17 11 L22 7 L21 18 Z', f: C.gold }, { d: 'M3 18 L21 18 L21 21 L3 21 Z', f: C.goldD }],
  paw: [{ d: 'M12 12 Q17 12 17 17 Q17 21 12 20 Q7 21 7 17 Q7 12 12 12 Z', f: C.wood }, { d: 'M5 9 A2 2.5 0 1 1 4.9 9 Z M9 4 A2 2.5 0 1 1 8.9 4 Z M15 4 A2 2.5 0 1 1 14.9 4 Z M19 9 A2 2.5 0 1 1 18.9 9 Z', f: C.wood }],
  duel: [{ d: 'M3 3 L5 3 L15 13 L13 15 L3 5 Z', f: C.steel }, { d: 'M21 3 L19 3 L9 13 L11 15 L21 5 Z', f: C.steel }, { d: 'M4 16 L8 20 M20 16 L16 20 M6 18 L3 21 M18 18 L21 21', f: 'none' }],
  scroll: [{ d: 'M6 3 L18 3 Q20 3 20 5 L20 19 Q20 21 18 21 L6 21 Q4 21 4 19 L4 5 Q4 3 6 3 Z', f: C.cream }, { d: 'M8 8 L16 8 M8 12 L16 12 M8 16 L13 16', f: 'none' }],
  trophy: [{ d: 'M7 3 L17 3 L17 9 Q17 14 12 14 Q7 14 7 9 Z', f: C.gold }, { d: 'M7 5 Q3 5 4 9 Q5 11 7 10 M17 5 Q21 5 20 9 Q19 11 17 10', f: 'none' }, { d: 'M12 14 L12 18 M8 21 L16 21 L15 18 L9 18 Z', f: C.goldD }],
  globe: [{ d: 'M12 2 A10 10 0 1 1 11.9 2 Z', f: C.blue }, { d: 'M2 12 L22 12 M12 2 Q6 12 12 22 Q18 12 12 2', f: 'none' }],
  sparkle: [{ d: 'M12 2 L13.8 10.2 L22 12 L13.8 13.8 L12 22 L10.2 13.8 L2 12 L10.2 10.2 Z', f: C.gold }],
};

export const ITEM_ICON: Record<string, string> = {
  bronzeSword: 'sword',
  knightBlade: 'sword',
  emberSaber: 'flameSword',
  stoneAxe: 'axe',
  oakStaff: 'staff',
  starStaff: 'starStaff',
  rustyDagger: 'dagger',
  twinFangs: 'twinDagger',
  woodenMace: 'mace',
  shortBow: 'bow',
  galeBow: 'galeBow',
  sunderblade: 'greatsword',
  woodenShield: 'buckler',
  towerShield: 'towerShield',
  leatherVest: 'vest',
  apprenticeRobe: 'robe',
  chainmail: 'chain',
  mysticRobe: 'robe',
  plateArmor: 'armor',
  luckyCharm: 'clover',
  powerRing: 'ring',
  heartAmulet: 'amulet',
  potion: 'potion',
  hiPotion: 'hiPotion',
  elixir: 'elixir',
  antidote: 'herb',
  spark: 'bolt',
  fireball: 'fire',
  frostLance: 'ice',
  ward: 'ward',
  mirrorVeil: 'mirror',
};

export const ICON_NAMES = Object.keys(ICONS);

export const CLASS_ICON: Record<string, string> = { warrior: 'sword', mage: 'staff', thief: 'dagger', cleric: 'mace', archer: 'bow', knight: 'towerShield' };

export function Icon({ name, size = 20, className, style, title }: { name: string; size?: number; className?: string; style?: CSSProperties; title?: string }) {
  const shapes = ICONS[name] ?? ICONS.sparkle;
  return (
    <svg className={`icon ${className ?? ''}`} width={size} height={size} viewBox="0 0 24 24" style={style} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {shapes.map((sh, i) => (
        <path key={i} d={sh.d} fill={sh.f ?? 'none'} stroke={INK} strokeWidth={sh.f === 'none' || !sh.f ? 2 : 1.6} strokeLinejoin="round" strokeLinecap="round" />
      ))}
    </svg>
  );
}

export function ItemIcon({ id, size = 20 }: { id: string; size?: number }) {
  return <Icon name={ITEM_ICON[id] ?? 'sparkle'} size={size} />;
}

const MARKS = ['M12 4 A8 8 0 1 1 11.9 4 Z', 'M12 3 L21 20 L3 20 Z', 'M4.5 4.5 L19.5 4.5 L19.5 19.5 L4.5 19.5 Z', 'M12 2 L14.6 8.8 L22 9.2 L16.3 13.8 L18.2 21 L12 17 L5.8 21 L7.7 13.8 L2 9.2 L9.4 8.8 Z'];

export function Mark({ i, color = 'currentColor', size = 16 }: { i: number; color?: string; size?: number }) {
  return (
    <svg className="icon mark" width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <path d={MARKS[i % 4]} fill={color} stroke={INK} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
}
