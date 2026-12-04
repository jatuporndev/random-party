import { describe, expect, it } from 'vitest';
import { ITEMS } from '@rp/core';
import { EN, TH } from '../src/i18n/ui';
import { ICON_NAMES, ITEM_ICON } from '../src/ui/Icon';

describe('ui assets', () => {
  it('gives every item an icon that exists', () => {
    for (const id of Object.keys(ITEMS)) expect(ICON_NAMES).toContain(ITEM_ICON[id]);
  });

  it('has the same keys and placeholders in English and Thai', () => {
    expect(Object.keys(TH).sort()).toEqual(Object.keys(EN).sort());
    for (const k of Object.keys(EN) as (keyof typeof EN)[]) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
      expect(ph(TH[k])).toBe(ph(EN[k]));
    }
  });

  it('has the battle command and status icons', () => {
    for (const n of ['attack', 'strike', 'magic', 'skill', 'defend', 'counter', 'magicDefend', 'giveUp', 'poison', 'sleep', 'seal', 'stun', 'atkUp', 'defUp', 'slow']) expect(ICON_NAMES).toContain(n);
  });
});
