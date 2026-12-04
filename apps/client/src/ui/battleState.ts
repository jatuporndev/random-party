import type { BattleState } from '@rp/core';
import { useStore } from '../store';

export function useShownBattle(): BattleState | undefined {
  const shown = useStore((s) => s.shown);
  const presBattle = useStore((s) => s.pres.battle);
  if (!shown) return undefined;
  const live = shown.battles.find((b) => b.id === shown.activeBattle);
  return presBattle ?? (shown.phase === 'battle' ? live : undefined);
}
