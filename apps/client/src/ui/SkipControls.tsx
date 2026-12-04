import { useEffect, useState } from 'react';
import { isPresenting, skipBeat } from '../host/localHost';
import { timeline } from '../present/timeline';
import { t } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icon';

export function SkipControls() {
  const busy = useStore((s) => s.busy);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target?.closest?.('input, textarea, select')) return;
      if ((e.key === ' ' || e.key === 'Enter') && isPresenting()) {
        e.preventDefault();
        skipBeat();
      }
      if (e.key === 'f' || e.key === 'F') {
        timeline.held = true;
        setHeld(true);
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        timeline.held = false;
        setHeld(false);
      }
    };
    window.addEventListener('keydown', down, true);
    window.addEventListener('keyup', up, true);
    return () => {
      window.removeEventListener('keydown', down, true);
      window.removeEventListener('keyup', up, true);
      timeline.held = false;
    };
  }, []);
  if (!busy || useStore.getState().pres.shot) return null;
  const hold = (on: boolean) => {
    timeline.held = on;
    setHeld(on);
  };
  return (
    <div className="skip-controls">
      <button className={`ibtn ${held ? 'on' : ''}`} onPointerDown={() => hold(true)} onPointerUp={() => hold(false)} onPointerLeave={() => hold(false)} title="Hold F" aria-label="4×">
        <Icon name="fast" size={22} />
      </button>
      <button className="ibtn" onClick={() => skipBeat()} title={`${t('skip.skip')} (Space)`} aria-label={t('skip.skip')}>
        <Icon name="skip" size={22} />
      </button>
    </div>
  );
}
