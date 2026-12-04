import type { Equipment, MonsterDef } from '@rp/core';
import { RigFigure, type RigKind } from '../rig/RigFigure';
import type { FigureAnim } from '../rig/types';

export type { FigureAnim } from '../rig/types';

export function heroRig(classId: string, color: string, variant = 0, equipment?: Equipment): RigKind {
  return { type: 'hero', classId, color, variant, equipment };
}

export function monsterRig(m: MonsterDef): RigKind {
  return { type: 'monster', shape: m.look.shape, body: m.look.body, accent: m.look.accent };
}

export function HeroFigure(props: { classId: string; color: string; variant?: number; equipment?: Equipment; anim?: FigureAnim; facing?: number; scale?: number }) {
  return <RigFigure kind={heroRig(props.classId, props.color, props.variant, props.equipment)} anim={props.anim} scale={props.scale} />;
}

export function MonsterFigure(props: { monster: MonsterDef; anim?: FigureAnim; facing?: number; scale?: number }) {
  const { monster } = props;
  return <RigFigure kind={monsterRig(monster)} anim={props.anim} scale={monster.look.scale * (props.scale ?? 1)} />;
}
