import { CLASSES, ITEMS, MONSTERS, SKILLS, STATUS_LABEL, TOWNS, type Combatant } from '@rp/core';
import { useStore } from '../store';
import { plainEventLine, translateLog, thName } from './log-th';
import { CLASS_ROLE, plainItem } from './plain';
import { TH_CLASSES, TH_ITEMS, TH_MONSTERS, TH_PLACES, TH_REGIONS, TH_SKILLS, TH_STATUS, TH_TOWNS } from './th-data';
import { EN, TH, type UiKey } from './ui';

export type Lang = 'en' | 'th';
export type { UiKey };

export const LANGS: Lang[] = ['en', 'th'];

export function defaultLang(): Lang {
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('th') ? 'th' : 'en';
}

export const lang = (): Lang => useStore.getState().settings.lang ?? defaultLang();

const fill = (s: string, p?: Record<string, string | number>) => (p ? s.replace(/\{(\w+)\}/g, (_, k) => String(p[k] ?? `{${k}}`)) : s);

export function t(key: UiKey, params?: Record<string, string | number>) {
  return fill((lang() === 'th' ? TH : EN)[key] ?? EN[key], params);
}

export function useT() {
  useStore((s) => s.settings.lang);
  return t;
}

const th = () => lang() === 'th';

export const itemName = (id: string) => (th() && TH_ITEMS[id]?.name) || ITEMS[id]?.name || id;
export const itemDesc = (id: string) => plainItem(id, th());
export const monsterName = (id: string) => (th() && TH_MONSTERS[id]) || MONSTERS[id]?.name || id;
export const skillName = (id: string) => (th() && TH_SKILLS[id]?.name) || SKILLS[id]?.name || id;
export const skillDesc = (id: string) => (th() && TH_SKILLS[id]?.description) || SKILLS[id]?.description || '';
export const className = (id: string) => (th() && TH_CLASSES[id]?.name) || CLASSES[id]?.name || id;
export const classTagline = (id: string) => CLASS_ROLE[id]?.[th() ? 'th' : 'en'] ?? '';
export const townName = (id: string) => (th() && TH_TOWNS[id]) || TOWNS[id]?.name || id;
export const placeName = (name: string) => (th() && (TH_PLACES[name] ?? thName(name))) || name;
export const statusName = (id: string) => (th() && TH_STATUS[id]) || STATUS_LABEL[id as keyof typeof STATUS_LABEL] || id;
export const regionName = (id: string) => (th() && TH_REGIONS[id]) || id;
export const logLine = (text: string) => (th() ? translateLog(text) : plainEventLine(text));
export const fighterName = (c: Combatant) => (c.kind === 'monster' ? monsterName(c.id) : c.name);
