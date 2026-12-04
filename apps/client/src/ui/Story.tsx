import { useEffect, useLayoutEffect, useState } from 'react';
import { awaiting, playerById, type GameState } from '@rp/core';
import { INTRO, INTRO_SHORT } from '../cutscenes/intro';
import { skipPresentation } from '../host/localHost';
import { useT, type UiKey } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icon';

export function Cinematic() {
  const shot = useStore((s) => s.pres.shot);
  const roundCard = useStore((s) => s.pres.roundCard);
  const rounds = useStore((s) => s.shown?.settings.maxRounds ?? 12);
  const t = useT();
  if (roundCard)
    return (
      <div className="round-card">
        <b>{t('ceremony.round1')}</b>
        <span>{t('ceremony.go')}</span>
      </div>
    );
  if (!shot) return null;
  const data = shot.cut === 'intro' ? INTRO : INTRO_SHORT;
  const caption = data.shots[shot.i]?.caption;
  return (
    <div className="cinematic">
      <div className="letterbox top" />
      <div className="letterbox bottom">
        {caption && (
          <p key={caption} className="caption">
            {t(caption, { n: rounds })}
          </p>
        )}
      </div>
      <button className="cine-skip" onClick={() => skipPresentation()}>
        {t('intro.skip')} <Icon name="skip" size={16} />
      </button>
    </div>
  );
}

type Tip = 'roll' | 'move' | 'card' | 'offense' | 'defense' | 'town' | 'rival';

const TIP_TARGET: Record<Tip, string> = {
  roll: '.action-dock',
  move: '.move-hint',
  card: '.battle-controls',
  offense: '.battle-controls',
  defense: '.battle-controls',
  town: '.town-sheet',
  rival: '.decision',
};

const TUT_KEY = 'rp.tut.v1';
const seen = (): Record<string, boolean> => {
  try {
    return JSON.parse(localStorage.getItem(TUT_KEY) ?? '{}');
  } catch {
    return {};
  }
};

export function tipFor(s: GameState): Tip | null {
  const human = awaiting(s).find((a) => playerById(s, a.playerId)?.control === 'human');
  if (!human) return null;
  if (s.phase === 'battle') {
    if (human.kind === 'card') return 'card';
    if (human.kind === 'offense') return 'offense';
    if (human.kind === 'defense') return 'defense';
    return null;
  }
  if (s.phase === 'turnStart') return 'roll';
  if (s.phase === 'move') return 'move';
  if (s.pending?.type === 'challenge') return 'rival';
  if (s.pending?.type === 'town' || s.pending?.type === 'shop') return 'town';
  return null;
}

export function Coach() {
  const shown = useStore((s) => s.shown);
  const busy = useStore((s) => s.busy);
  const enabled = useStore((s) => s.settings.tips !== false);
  const modal = useStore((s) => s.modal);
  const t = useT();
  const [tip, setTip] = useState<Tip | null>(null);
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!shown || busy || !enabled || modal) return setTip(null);
    const next = tipFor(shown);
    if (!next || seen()[next]) return setTip(null);
    localStorage.setItem(TUT_KEY, JSON.stringify({ ...seen(), [next]: true }));
    setTip(next);
  }, [shown?.version, busy, enabled, modal]);
  useLayoutEffect(() => {
    if (!tip) return;
    const el = document.querySelector(TIP_TARGET[tip]);
    setRect(el ? el.getBoundingClientRect() : null);
  }, [tip, busy]);
  if (!tip || busy) return null;
  const style = rect ? { left: Math.min(Math.max(16, rect.left + rect.width / 2 - 180), window.innerWidth - 376), top: Math.max(70, rect.top - 120) } : { left: 'calc(50% - 180px)', top: '40%' };
  return (
    <div className="coach" style={style} role="dialog">
      <span className="coach-seal">
        <Icon name="help" size={24} />
      </span>
      <p>{t(`tut.${tip}` as UiKey)}</p>
      <button className="btn sm primary" onClick={() => setTip(null)}>
        {t('tut.ok')}
      </button>
      <span className="coach-arrow" />
    </div>
  );
}
