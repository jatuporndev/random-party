import { forwardRef } from 'react';
import type { Equipment, MonsterDef } from '@rp/core';
import type { RigController } from '../rig/controller';
import { RigFigure, type RigKind } from '../rig/RigFigure';
import type { FigureAnim } from '../rig/types';

export type { FigureAnim } from '../rig/types';

export function heroRig(classId: string, color: string, variant = 0, equipment?: Equipment): RigKind {
  return { type: 'hero', classId, color, variant, equipment };
}

export function monsterRig(m: MonsterDef): RigKind {
  return { type: 'monster', shape: m.look.shape, body: m.look.body, accent: m.look.accent };
}

export const HeroFigure = forwardRef<RigController, { classId: string; color: string; variant?: number; equipment?: Equipment; anim?: FigureAnim; facing?: number; scale?: number; shadows?: boolean }>(function HeroFigure(props, ref) {
  return <RigFigure ref={ref} kind={heroRig(props.classId, props.color, props.variant, props.equipment)} anim={props.anim} scale={props.scale} shadows={props.shadows} />;
});

export const MonsterFigure = forwardRef<RigController, { monster: MonsterDef; anim?: FigureAnim; facing?: number; scale?: number }>(function MonsterFigure(props, ref) {
  const { monster } = props;
  return <RigFigure ref={ref} kind={monsterRig(monster)} anim={props.anim} scale={monster.look.scale * (props.scale ?? 1)} />;
});
