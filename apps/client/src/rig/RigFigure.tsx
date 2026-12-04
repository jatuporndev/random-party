import { useFrame } from '@react-three/fiber';
import { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import { timeline } from '../present/timeline';
import { useMeshOutlines } from '../render/materials';
import { BLOB_CLIPS, BLOB_REST, buildBlob } from './blob';
import { RigController, type RigSpec } from './controller';
import { HUMAN, buildHuman, warriorLook } from './human';
import { HUMAN_CLIPS, HUMAN_READY } from './humanClips';
import type { FigureAnim } from './types';

export type RigKind = { type: 'warrior'; color: string; variant: number } | { type: 'blob'; body: string; accent: string };

export function makeSpec(kind: RigKind): RigSpec {
  if (kind.type === 'warrior') {
    return { rig: buildHuman(warriorLook(kind.color, kind.variant)), clips: HUMAN_CLIPS, rest: HUMAN_READY, squash: 'spine', limbs: HUMAN };
  }
  return { rig: buildBlob(kind.body, kind.accent), clips: BLOB_CLIPS, rest: BLOB_REST, squash: 'body' };
}

const HIT_STOP: Partial<Record<string, number>> = { strike: 150, skill: 120, counter: 120 };

export const RigFigure = forwardRef<RigController, { kind: RigKind; anim?: FigureAnim; scale?: number; hitStop?: boolean }>(function RigFigure(
  { kind, anim, scale = 1, hitStop = true },
  ref,
) {
  const key = kind.type === 'warrior' ? `w:${kind.color}:${kind.variant}` : `b:${kind.body}:${kind.accent}`;
  const ctl = useMemo(() => new RigController(makeSpec(kind)), [key]);
  useImperativeHandle(ref, () => ctl, [ctl]);
  const outlines = useMeshOutlines();

  useEffect(() => {
    for (const h of ctl.rig.hulls) h.visible = outlines;
  }, [ctl, outlines]);

  useEffect(() => () => ctl.rig.geometries.forEach((g) => g.dispose()), [ctl]);

  useEffect(() => {
    ctl.onEvent = (event, clip) => {
      if (hitStop && event === 'impact') timeline.freeze(HIT_STOP[clip] ?? 100);
    };
  }, [ctl, hitStop]);

  useEffect(() => {
    if (anim) ctl.cue(anim);
  }, [ctl, anim?.kind, anim?.t0, anim?.pre]);

  useFrame((_, delta) => {
    ctl.update(Math.min(delta, 0.1) * timeline.scale);
  });

  return (
    <group scale={scale}>
      <primitive object={ctl.rig.root} />
    </group>
  );
});
