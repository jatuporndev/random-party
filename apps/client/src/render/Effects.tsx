import type * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { EffectComposer, EffectComposerContext } from '@react-three/postprocessing';
import { N8AOPostPass } from 'n8ao';
import { BloomEffect, BrightnessContrastEffect, EffectPass, HueSaturationEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect, type Effect, type Pass } from 'postprocessing';
import { useContext, useEffect, useLayoutEffect } from 'react';
import { INK } from './materials';
import { InkOutlineEffect } from './InkOutline';
import { useQuality, type QualityProfile } from './quality';

function buildPasses(q: QualityProfile, ctx: { scene: THREE.Scene; camera: THREE.Camera; normal: THREE.Texture | null; fade: [number, number] }): Pass[] {
  const passes: Pass[] = [];
  if (q.ao) {
    const ao = new N8AOPostPass(ctx.scene, ctx.camera);
    Object.assign(ao.configuration, { aoRadius: 1.2, intensity: 1.5, distanceFalloff: 1, halfRes: q.ao.halfRes, depthAwareUpsampling: true });
    ao.setQualityMode(q.ao.halfRes ? 'Low' : 'Medium');
    passes.push(ao);
  }
  const effects: Effect[] = [];
  if (q.bloom) effects.push(new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, luminanceSmoothing: 0.15, intensity: 0.5 }));
  effects.push(
    new ToneMappingEffect({ mode: ToneMappingMode.ACES_FILMIC }),
    new HueSaturationEffect({ saturation: 0.12 }),
    new BrightnessContrastEffect({ brightness: 0.02, contrast: 0.08 }),
    new InkOutlineEffect({ color: INK, thickness: 1.5, fadeStart: ctx.fade[0], fadeEnd: ctx.fade[1], normalBuffer: ctx.normal }),
    new VignetteEffect({ offset: 0.3, darkness: 0.35 }),
  );
  passes.push(new EffectPass(ctx.camera, ...effects));
  if (q.smaa) passes.push(new EffectPass(ctx.camera, new SMAAEffect()));
  return passes;
}

function Chain({ q, fade }: { q: QualityProfile; fade: [number, number] }) {
  const { composer, normalPass, scene, camera } = useContext(EffectComposerContext);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const passes = buildPasses(q, { scene, camera, normal: normalPass?.texture ?? null, fade });
    for (const p of passes) composer.addPass(p);
    composer.setSize(size.width, size.height);
    return () => {
      for (const p of passes) {
        composer.removePass(p);
        p.dispose();
      }
    };
  }, [composer, normalPass, scene, camera, q, fade[0], fade[1]]);
  useEffect(() => () => composer.dispose(), [composer]);
  return null;
}

export function Effects({ fade = [30, 60] }: { fade?: [number, number] }) {
  const q = useQuality();
  if (!q.post) return null;
  return (
    <EffectComposer key={q.tier} multisampling={0} enableNormalPass={q.outline === 'depthNormal'}>
      <Chain q={q} fade={fade} />
    </EffectComposer>
  );
}
