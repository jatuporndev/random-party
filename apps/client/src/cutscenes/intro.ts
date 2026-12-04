import type { UiKey } from '../i18n';

export type V3 = [number, number, number];

export interface Shot {
  pos: V3;
  look: V3;
  ms: number;
  caption?: UiKey;
}

export interface Cutscene {
  shots: Shot[];
  end: { pos: V3; look: V3 };
}

export const INTRO: Cutscene = {
  shots: [
    { pos: [0, 24, 36], look: [0, 0, 0], ms: 4200, caption: 'intro.1' },
    { pos: [-5, 6, 17], look: [0, 0.5, 9], ms: 3400, caption: 'intro.1' },
    { pos: [-21, 7, 5], look: [-14, 0.5, -1], ms: 3600, caption: 'intro.2' },
    { pos: [-6, 11, -21], look: [1, 1.5, -10], ms: 3600, caption: 'intro.2' },
    { pos: [21, 11, -15], look: [16, 2.5, -9], ms: 3800, caption: 'intro.3' },
    { pos: [23, 6, 9], look: [14, 0.5, 3], ms: 3000, caption: 'intro.4' },
  ],
  end: { pos: [0, 10, 13.5], look: [0, 0.6, 1.2] },
};

export const INTRO_SHORT: Cutscene = {
  shots: [{ pos: [0, 22, 30], look: [0, 0, 0], ms: 4000, caption: 'intro.4' }],
  end: { pos: [0, 10, 13.5], look: [0, 0.6, 1.2] },
};

export const introMs = (c: Cutscene) => c.shots.reduce((a, s) => a + s.ms, 0);
