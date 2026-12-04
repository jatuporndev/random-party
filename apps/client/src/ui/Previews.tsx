import { CLASS_ORDER, PLAYER_COLORS } from '@rp/core';
import { PreviewCamera, PreviewView, ShadowCatcher } from '../render/Stage';
import { HeroFigure } from '../scene/Figures';

export function MenuHeroes() {
  return (
    <PreviewView className="menu-hero" light={[3, 5, 4]}>
      <PreviewCamera position={[0, 1.2, 4.2]} fov={35} />
      <ShadowCatcher y={-0.6} size={10} />
      {CLASS_ORDER.map((c, i) => (
        <group key={c} position={[(i - 2.5) * 0.85, -0.6 + Math.abs(i - 2.5) * 0.04, -Math.abs(i - 2.5) * 0.25]} rotation={[0, (2.5 - i) * 0.12, 0]}>
          <HeroFigure classId={c} color={PLAYER_COLORS[i % 4]} variant={i} anim={{ kind: 'idle', t0: -i * 400 }} />
        </group>
      ))}
    </PreviewView>
  );
}

export function ClassPreview({ classId, sel, cheer }: { classId: string; sel: number; cheer: number }) {
  return (
    <PreviewView className="class-preview" light={[2, 4, 3]}>
      <PreviewCamera position={[0, 1.05, 5.6]} fov={30} target={[0, 0.62, 0]} />
      <ShadowCatcher />
      <HeroFigure key={`${classId}${cheer}`} classId={classId} color={PLAYER_COLORS[sel]} variant={sel} anim={{ kind: 'victory', t0: performance.now() }} />
    </PreviewView>
  );
}
