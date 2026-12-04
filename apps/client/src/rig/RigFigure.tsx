import type * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { forwardRef, useEffect, useImperativeHandle, useMemo } from 'react';
import { timeline } from '../present/timeline';
import { useMeshOutlines } from '../render/materials';
import type { Equipment } from '@rp/core';
import { BLOB_CLIPS, BLOB_REST, buildBlob } from './blob';
import { RigController, type RigSpec } from './controller';
import { FLYER_CLIPS, FLYER_REST, buildFlyer } from './flyer';
import { applyGear, gearKey, startingEquipment } from './gear';
import { HUMAN, buildHuman, heroLook, monsterLook } from './human';
import { HUMAN_CLIPS, HUMAN_READY } from './humanClips';
import { QUAD_CLIPS, QUAD_REST, buildQuad } from './quad';
import type { FigureAnim } from './types';

export type RigKind =
  | { type: 'hero'; classId: string; color: string; variant: number; equipment?: Equipment }
  | { type: 'monster'; shape: string; body: string; accent: string };

export const MONSTER_SHAPES = ['slime', 'wisp', 'chest', 'goblin', 'skeleton', 'mushroom', 'golem', 'boss-golem', 'wolf', 'bear', 'bat', 'bird'] as const;

export function rigKey(kind: RigKind) {
  return kind.type === 'hero' ? `h:${kind.classId}:${kind.color}:${kind.variant}:${gearKey(kind.equipment ?? startingEquipment(kind.classId))}` : `m:${kind.shape}:${kind.body}:${kind.accent}`;
}

export function makeSpec(kind: RigKind): RigSpec {
  if (kind.type === 'hero') {
    const look = applyGear(heroLook(kind.classId, kind.color, kind.variant), kind.equipment ?? startingEquipment(kind.classId));
    return { rig: buildHuman(look), clips: HUMAN_CLIPS, rest: HUMAN_READY, squash: 'spine', limbs: HUMAN };
  }
  const { shape, body, accent } = kind;
  switch (shape) {
    case 'wolf':
    case 'bear':
      return { rig: buildQuad(shape, body, accent), clips: QUAD_CLIPS, rest: QUAD_REST, squash: 'torso' };
    case 'bat':
    case 'bird':
      return { rig: buildFlyer(shape, body, accent), clips: FLYER_CLIPS, rest: FLYER_REST, squash: 'torso' };
    case 'slime':
    case 'wisp':
    case 'chest':
      return { rig: buildBlob(body, accent, shape), clips: BLOB_CLIPS, rest: BLOB_REST, squash: 'body' };
    default:
      return { rig: buildHuman(monsterLook(shape, body, accent)), clips: HUMAN_CLIPS, rest: HUMAN_READY, squash: 'spine', limbs: HUMAN };
  }
}

const HIT_STOP: Partial<Record<string, number>> = { strike: 150, skill: 120, counter: 120 };

export const RigFigure = forwardRef<RigController, { kind: RigKind; anim?: FigureAnim; scale?: number; hitStop?: boolean; shadows?: boolean }>(function RigFigure(
  { kind, anim, scale = 1, hitStop = true, shadows = true },
  ref,
) {
  const key = rigKey(kind);
  const ctl = useMemo(() => new RigController(makeSpec(kind)), [key]);
  useImperativeHandle(ref, () => ctl, [ctl]);
  const outlines = useMeshOutlines();

  useEffect(() => {
    for (const h of ctl.rig.hulls) h.visible = outlines;
  }, [ctl, outlines]);

  useEffect(
    () => () => {
      ctl.rig.geometries.forEach((g) => g.dispose());
      ctl.rig.root.traverse((o) => (o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).skeleton.dispose());
    },
    [ctl],
  );

  useEffect(() => {
    if (shadows) return;
    ctl.rig.root.traverse((o) => {
      o.castShadow = false;
    });
  }, [ctl, shadows]);

  useEffect(() => {
    ctl.onEvent = (event, clip) => {
      if (hitStop && event === 'impact') timeline.freeze(HIT_STOP[clip] ?? 100);
    };
  }, [ctl, hitStop]);

  useEffect(() => {
    if (anim) ctl.cue(anim);
  }, [ctl, anim?.kind, anim?.t0, anim?.pre]);

  useFrame((_, delta) => {
    ctl.update(Math.min(delta, 0.1) * timeline.scale * timeline.rate);
  });

  return (
    <group scale={scale}>
      <primitive object={ctl.rig.root} />
    </group>
  );
});
