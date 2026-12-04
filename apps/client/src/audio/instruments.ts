export type Ctx = BaseAudioContext;

export const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let noiseCache = new WeakMap<Ctx, AudioBuffer>();
export function noiseBuffer(c: Ctx) {
  let b = noiseCache.get(c);
  if (!b) {
    b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = b.getChannelData(0);
    let s = 1234567;
    for (let i = 0; i < d.length; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (s / 0x7fffffff) * 2 - 1;
    }
    noiseCache.set(c, b);
  }
  return b;
}
export function resetNoise() {
  noiseCache = new WeakMap();
}

export function impulse(c: Ctx, seconds: number, decay: number) {
  const len = Math.floor(c.sampleRate * seconds);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let s = 99 + ch * 31;
    for (let i = 0; i < len; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      const early = i < c.sampleRate * 0.012 ? 0 : 1;
      d[i] = early * ((s / 0x7fffffff) * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return b;
}

function env(g: AudioParam, t: number, a: number, peak: number, d: number, sus: number, end: number, r: number) {
  g.setValueAtTime(0.0001, t);
  g.linearRampToValueAtTime(peak, t + a);
  g.setTargetAtTime(peak * sus, t + a, d / 3);
  g.setValueAtTime(peak * sus, Math.max(t + a, end));
  g.setTargetAtTime(0.0001, Math.max(t + a, end), r / 4);
}

function osc(c: Ctx, type: OscillatorType, f: number, t: number, stop: number, detune = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.detune.value = detune;
  o.start(t);
  o.stop(stop);
  return o;
}

export interface Voice {
  (c: Ctx, out: AudioNode, t: number, midi: number, dur: number, vel: number): void;
}

export const pluck: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const g = c.createGain();
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(f * 8, t);
  lp.frequency.setTargetAtTime(f * 1.5, t, 0.08);
  lp.Q.value = 2;
  env(g.gain, t, 0.004, vel * 0.5, 0.4, 0.0, t + dur, 0.2);
  const a = osc(c, 'triangle', f, t, t + dur + 0.6);
  const b = osc(c, 'sawtooth', f, t, t + dur + 0.6, 4);
  const bg = c.createGain();
  bg.gain.value = 0.35;
  a.connect(lp);
  b.connect(bg).connect(lp);
  lp.connect(g).connect(out);
};

export const harp: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const g = c.createGain();
  env(g.gain, t, 0.003, vel * 0.42, 1.2, 0, t + Math.max(dur, 0.8), 0.6);
  const a = osc(c, 'sine', f, t, t + dur + 2);
  const b = osc(c, 'sine', f * 2, t, t + dur + 2);
  const bg = c.createGain();
  bg.gain.setValueAtTime(0.3, t);
  bg.gain.setTargetAtTime(0.0001, t, 0.15);
  a.connect(g);
  b.connect(bg).connect(g);
  g.connect(out);
};

export const bell: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const car = osc(c, 'sine', f, t, t + dur + 1.6);
  const mod = osc(c, 'sine', f * 3.5, t, t + dur + 1.6);
  const mg = c.createGain();
  mg.gain.setValueAtTime(f * 2.2, t);
  mg.gain.setTargetAtTime(f * 0.1, t, 0.25);
  mod.connect(mg).connect(car.frequency);
  const g = c.createGain();
  env(g.gain, t, 0.002, vel * 0.3, 1.0, 0, t + dur + 0.3, 1.0);
  car.connect(g).connect(out);
};

export const flute: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const o = osc(c, 'sine', f, t, t + dur + 0.4);
  const o2 = osc(c, 'triangle', f * 2, t, t + dur + 0.4);
  const vib = osc(c, 'sine', 5.2, t, t + dur + 0.4);
  const vg = c.createGain();
  vg.gain.setValueAtTime(0, t);
  vg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.4, dur));
  vib.connect(vg);
  vg.connect(o.frequency);
  vg.connect(o2.frequency);
  const g = c.createGain();
  env(g.gain, t, 0.05, vel * 0.32, 0.2, 0.8, t + dur, 0.15);
  const g2 = c.createGain();
  g2.gain.value = 0.12;
  const breath = c.createBufferSource();
  breath.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = f * 2;
  bp.Q.value = 6;
  const bgain = c.createGain();
  bgain.gain.setValueAtTime(vel * 0.05, t);
  bgain.gain.setTargetAtTime(0.0001, t + 0.05, 0.05);
  breath.connect(bp).connect(bgain).connect(out);
  breath.start(t, Math.random());
  breath.stop(t + 0.3);
  o.connect(g);
  o2.connect(g2).connect(g);
  g.connect(out);
};

export const brass: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 1.5;
  lp.frequency.setValueAtTime(f * 1.2, t);
  lp.frequency.linearRampToValueAtTime(f * 5, t + 0.06);
  lp.frequency.setTargetAtTime(f * 3, t + 0.06, 0.2);
  const g = c.createGain();
  env(g.gain, t, 0.03, vel * 0.26, 0.2, 0.75, t + dur, 0.12);
  for (const d of [-7, 0, 7]) osc(c, 'sawtooth', f, t, t + dur + 0.4, d).connect(lp);
  lp.connect(g).connect(out);
};

export const pad: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 900 + f;
  lp.Q.value = 0.5;
  const g = c.createGain();
  env(g.gain, t, Math.min(0.6, dur * 0.4), vel * 0.08, 0.5, 0.9, t + dur, 0.8);
  for (const d of [-11, 0, 9]) osc(c, 'sawtooth', f, t, t + dur + 1.2, d).connect(lp);
  lp.connect(g).connect(out);
};

export const strings: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400 + f * 1.5;
  const vib = osc(c, 'sine', 5.5, t, t + dur + 1);
  const vg = c.createGain();
  vg.gain.value = f * 0.006;
  vib.connect(vg);
  const g = c.createGain();
  env(g.gain, t, Math.min(0.25, dur * 0.3), vel * 0.1, 0.4, 0.85, t + dur, 0.35);
  for (const d of [-8, 3, 12]) {
    const o = osc(c, 'sawtooth', f, t, t + dur + 1, d);
    vg.connect(o.frequency);
    o.connect(lp);
  }
  lp.connect(g).connect(out);
};

export const bass: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const g = c.createGain();
  env(g.gain, t, 0.006, vel * 0.55, 0.3, 0.6, t + dur * 0.9, 0.06);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(f * 6, t);
  lp.frequency.setTargetAtTime(f * 2, t, 0.06);
  osc(c, 'sine', f, t, t + dur + 0.3).connect(g);
  osc(c, 'triangle', f, t, t + dur + 0.3).connect(lp).connect(g);
  g.connect(out);
};

export const pizz: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const g = c.createGain();
  env(g.gain, t, 0.003, vel * 0.5, 0.18, 0, t + 0.05, 0.1);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(f * 6, t);
  lp.frequency.setTargetAtTime(f, t, 0.04);
  osc(c, 'sawtooth', f, t, t + 0.5).connect(lp).connect(g);
  osc(c, 'sine', f, t, t + 0.5).connect(g);
  g.connect(out);
  void dur;
};

export const choir: Voice = (c, out, t, m, dur, vel) => {
  const f = mtof(m);
  const g = c.createGain();
  env(g.gain, t, 0.35, vel * 0.1, 0.5, 0.9, t + dur, 0.6);
  const f1 = c.createBiquadFilter();
  f1.type = 'bandpass';
  f1.frequency.value = 650;
  f1.Q.value = 4;
  const f2 = c.createBiquadFilter();
  f2.type = 'bandpass';
  f2.frequency.value = 1100;
  f2.Q.value = 5;
  for (const d of [-10, 0, 10]) {
    const o = osc(c, 'sawtooth', f, t, t + dur + 1, d);
    o.connect(f1);
    o.connect(f2);
  }
  const mix = c.createGain();
  mix.gain.value = 3;
  f1.connect(mix);
  f2.connect(mix);
  mix.connect(g).connect(out);
};

export function kick(c: Ctx, out: AudioNode, t: number, vel = 1) {
  const o = osc(c, 'sine', 140, t, t + 0.5);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  const g = c.createGain();
  g.gain.setValueAtTime(vel * 0.9, t);
  g.gain.setTargetAtTime(0.0001, t + 0.02, 0.08);
  o.connect(g).connect(out);
  const click = c.createBufferSource();
  click.buffer = noiseBuffer(c);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 3000;
  const cg = c.createGain();
  cg.gain.setValueAtTime(vel * 0.15, t);
  cg.gain.setTargetAtTime(0.0001, t, 0.004);
  click.connect(hp).connect(cg).connect(out);
  click.start(t, 0.3);
  click.stop(t + 0.03);
}

export function snare(c: Ctx, out: AudioNode, t: number, vel = 1) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'highpass';
  bp.frequency.value = 1200;
  const g = c.createGain();
  g.gain.setValueAtTime(vel * 0.4, t);
  g.gain.setTargetAtTime(0.0001, t, 0.05);
  n.connect(bp).connect(g).connect(out);
  n.start(t, Math.random());
  n.stop(t + 0.3);
  const o = osc(c, 'triangle', 190, t, t + 0.2);
  o.frequency.exponentialRampToValueAtTime(140, t + 0.08);
  const og = c.createGain();
  og.gain.setValueAtTime(vel * 0.35, t);
  og.gain.setTargetAtTime(0.0001, t, 0.03);
  o.connect(og).connect(out);
}

export function hat(c: Ctx, out: AudioNode, t: number, vel = 1, open = false) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 7000;
  const g = c.createGain();
  g.gain.setValueAtTime(vel * 0.16, t);
  g.gain.setTargetAtTime(0.0001, t, open ? 0.08 : 0.015);
  n.connect(hp).connect(g).connect(out);
  n.start(t, Math.random());
  n.stop(t + (open ? 0.4 : 0.1));
}

export function shaker(c: Ctx, out: AudioNode, t: number, vel = 1) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 5500;
  bp.Q.value = 1.2;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vel * 0.07, t + 0.02);
  g.gain.setTargetAtTime(0.0001, t + 0.03, 0.03);
  n.connect(bp).connect(g).connect(out);
  n.start(t, Math.random());
  n.stop(t + 0.2);
}

export function timpani(c: Ctx, out: AudioNode, t: number, midi: number, vel = 1) {
  const f = mtof(midi);
  const o = osc(c, 'sine', f * 1.08, t, t + 1.6);
  o.frequency.exponentialRampToValueAtTime(f, t + 0.08);
  const g = c.createGain();
  g.gain.setValueAtTime(vel * 0.7, t);
  g.gain.setTargetAtTime(0.0001, t + 0.02, 0.35);
  o.connect(g).connect(out);
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 400;
  const ng = c.createGain();
  ng.gain.setValueAtTime(vel * 0.4, t);
  ng.gain.setTargetAtTime(0.0001, t, 0.05);
  n.connect(lp).connect(ng).connect(out);
  n.start(t, Math.random());
  n.stop(t + 0.3);
}
