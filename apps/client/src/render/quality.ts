import { useStore } from '../store';

export type QualityTier = 'low' | 'medium' | 'high';

export const QUALITY_TIERS: QualityTier[] = ['low', 'medium', 'high'];

export interface QualityProfile {
  tier: QualityTier;
  dpr: [number, number];
  shadowMapSize: number;
  post: boolean;
  ao: null | { halfRes: boolean };
  bloom: boolean;
  outline: 'mesh' | 'depth' | 'depthNormal';
  smaa: boolean;
}

export const QUALITY: Record<QualityTier, QualityProfile> = {
  low: { tier: 'low', dpr: [1, 1], shadowMapSize: 1024, post: false, ao: null, bloom: false, outline: 'mesh', smaa: false },
  medium: { tier: 'medium', dpr: [1, 1.5], shadowMapSize: 2048, post: true, ao: { halfRes: true }, bloom: true, outline: 'depth', smaa: true },
  high: { tier: 'high', dpr: [1, 2], shadowMapSize: 4096, post: true, ao: { halfRes: false }, bloom: true, outline: 'depthNormal', smaa: true },
};

const rank = (t: QualityTier) => QUALITY_TIERS.indexOf(t);

export function lowerTier(t: QualityTier): QualityTier {
  return QUALITY_TIERS[Math.max(0, rank(t) - 1)];
}

export function effectiveTier(chosen: QualityTier, cap: QualityTier | null): QualityTier {
  const safe = QUALITY[chosen] ? chosen : 'medium';
  return cap && rank(cap) < rank(safe) ? cap : safe;
}

export function useQuality(): QualityProfile {
  const chosen = useStore((s) => s.settings.quality);
  const cap = useStore((s) => s.qualityCap);
  return QUALITY[effectiveTier(chosen, cap)];
}
