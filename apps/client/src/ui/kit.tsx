import type { ReactNode } from 'react';
import { sfx } from '../audio';
import { Icon } from './Icon';

function Arrow({ dir }: { dir: 'l' | 'r' }) {
  return (
    <svg width="14" height="18" viewBox="0 0 14 18" aria-hidden>
      <path d={dir === 'l' ? 'M12 1 L2 9 L12 17 Z' : 'M2 1 L12 9 L2 17 Z'} />
    </svg>
  );
}

export function Stepper<T>({ value, options, label, onChange, wide }: { value: T; options: readonly T[]; label: (v: T) => ReactNode; onChange: (v: T) => void; wide?: boolean }) {
  const i = Math.max(0, options.indexOf(value));
  const go = (d: number) => {
    sfx.click();
    onChange(options[(i + d + options.length) % options.length]);
  };
  return (
    <div className={`stepper ${wide ? 'wide' : ''}`}>
      <button type="button" className="step-arrow" onClick={() => go(-1)} aria-label="previous">
        <Arrow dir="l" />
      </button>
      <span className="step-val">
        {label(value)}
        <span className="step-pips">
          {options.map((o, j) => (
            <i key={j} className={j === i ? 'on' : ''} />
          ))}
        </span>
      </span>
      <button type="button" className="step-arrow" onClick={() => go(1)} aria-label="next">
        <Arrow dir="r" />
      </button>
    </div>
  );
}

export function IconButton({ icon, label, onClick, size = 22, className }: { icon: string; label: string; onClick: () => void; size?: number; className?: string }) {
  return (
    <button type="button" className={`ibtn ${className ?? ''}`} onClick={onClick} aria-label={label} title={label}>
      <Icon name={icon} size={size} />
    </button>
  );
}

export function Ribbon({ children, tone }: { children: ReactNode; tone?: 'red' | 'blue' | 'dark' }) {
  return (
    <div className={`ribbon ${tone ?? 'red'}`}>
      <span>{children}</span>
    </div>
  );
}

export function Sheet({ title, children, className, tone }: { title?: ReactNode; children: ReactNode; className?: string; tone?: 'red' | 'blue' | 'dark' }) {
  return (
    <div className={`sheet ${className ?? ''}`}>
      {title && <Ribbon tone={tone}>{title}</Ribbon>}
      <div className="sheet-body">{children}</div>
    </div>
  );
}

export function Pips({ value, max, n = 10 }: { value: number; max: number; n?: number }) {
  const on = Math.round(Math.min(1, value / max) * n);
  return (
    <span className="pips">
      {Array.from({ length: n }, (_, i) => (
        <i key={i} className={i < on ? 'on' : ''} />
      ))}
    </span>
  );
}
