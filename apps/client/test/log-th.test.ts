import { describe, expect, it } from 'vitest';
import {
  applyAction,
  CLASS_ORDER,
  CLASSES,
  createGame,
  EVENTS,
  ITEMS,
  MAPS,
  MONSTERS,
  nextAiStep,
  SKILLS,
  STATUS_LABEL,
  TOWNS,
  type GameState,
  type Region,
} from '@rp/core';
import { thName, translateLog } from '../src/i18n/log-th';
import { EVENT_PLAIN } from '../src/i18n/plain';
import {
  TH_CLASSES,
  TH_ITEMS,
  TH_MONSTERS,
  TH_PLACES,
  TH_REGIONS,
  TH_SKILLS,
  TH_STATUS,
  TH_TOWNS,
} from '../src/i18n/th-data';

const REGIONS: Region[] = ['grassland', 'forest', 'mountain', 'desert', 'snow', 'volcano'];

const missing = (ids: string[], table: Record<string, unknown>) => ids.filter((id) => !table[id]);

describe('thai data coverage', () => {
  it('has a Thai entry for every core id', () => {
    expect(missing(Object.keys(ITEMS), TH_ITEMS)).toEqual([]);
    expect(missing(Object.keys(MONSTERS), TH_MONSTERS)).toEqual([]);
    expect(missing(Object.keys(SKILLS), TH_SKILLS)).toEqual([]);
    expect(missing(Object.keys(CLASSES), TH_CLASSES)).toEqual([]);
    expect(missing(Object.keys(TOWNS), TH_TOWNS)).toEqual([]);
    expect(missing(EVENTS.map((e) => e.id), EVENT_PLAIN)).toEqual([]);
    expect(missing(Object.keys(STATUS_LABEL), TH_STATUS)).toEqual([]);
    expect(missing(REGIONS, TH_REGIONS)).toEqual([]);
  });

  it('translates every named place on every map', () => {
    for (const map of Object.values(MAPS)) {
      expect(TH_PLACES[map.name]).toBeTruthy();
      for (const sp of Object.values(map.spaces)) if (sp.name) expect(thName(sp.name)).not.toBe(sp.name);
    }
  });

  it('thName leaves player names alone', () => {
    expect(thName('Somchai')).toBe('Somchai');
    expect(thName('Berry Tonic')).toBe(TH_ITEMS.potion.name);
  });
});

function playAiGame(seed: number, count: number): string[] {
  const classes = Array.from({ length: count }, (_, i) => CLASS_ORDER[(seed + i * 2) % CLASS_ORDER.length]);
  let s: GameState = createGame({
    players: classes.map((c, i) => ({ name: `Bot${i + 1}`, classId: c, control: 'ai' as const })),
    seed: seed * 7919 + count,
    maxRounds: 10 + (seed % 5),
  });
  const lines = s.log.map((l) => l.text);
  let steps = 0;
  while (s.phase !== 'gameOver') {
    const step = nextAiStep(s, seed);
    if (!step) throw new Error(`stuck in ${s.phase}`);
    const r = applyAction({ ...s, log: [] }, step.playerId, step.action);
    if (!r.ok) throw new Error(`seed ${seed}: ${step.action.type} -> ${r.error}`);
    for (const l of r.state.log) lines.push(l.text);
    for (const e of r.events) if (e.type === 'exchange') lines.push(...e.result.notes);
    s = r.state;
    if (++steps > 8000) throw new Error('game did not finish');
  }
  return lines;
}

describe('translateLog', () => {
  it('translates every log line and combat note from many AI games', () => {
    const all = new Set<string>();
    let total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const lines = playAiGame(seed, 2 + (seed % 3));
      total += lines.length;
      for (const l of lines) all.add(l);
    }
    const untranslated = [...all].filter((l) => translateLog(l) === l);
    console.log(`translateLog checked ${total} lines (${all.size} unique)`);
    expect(untranslated, `untranslated lines:\n${untranslated.join('\n')}`).toEqual([]);
  });

  it('translates every event line and handles names inside templates', () => {
    for (const e of EVENTS) expect(translateLog(`${e.title}: ${e.text}`)).toBe(`${EVENT_PLAIN[e.id].title.th}: ${EVENT_PLAIN[e.id].text.th}`);
    expect(translateLog('Bot1 took Berry Tonic, Mint Leaf from Bot2!')).toBe(`Bot1 ยึด ${TH_ITEMS.potion.name}, ${TH_ITEMS.antidote.name} จาก Bot2!`);
    expect(translateLog('Bot1: Poisoned!')).toBe(`Bot1: ${TH_STATUS.poison}!`);
    expect(translateLog('nonsense text')).toBe('nonsense text');
  });
});
