import { useStore } from '../store';
import * as I from './instruments';
import { compileSong, SONGS, STEPS_PER_BAR, type Track, type VoiceName } from './songs';

export type { Track } from './songs';

const MUSIC_LEVEL = 0.5;
const SFX_LEVEL = 0.8;
const RATE = 32000;
const FADE = 0.6;

let ctx: AudioContext | null = null;
let master: DynamicsCompressorNode | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let duckGain: GainNode | null = null;
let reverb: ConvolverNode | null = null;
let current: { track: Track; src: AudioBufferSourceNode; gain: GainNode } | null = null;
let wanted: Track | null = null;
const buffers = new Map<Track, AudioBuffer>();
const rendering = new Map<Track, Promise<AudioBuffer | null>>();

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createDynamicsCompressor();
    master.threshold.value = -10;
    master.ratio.value = 4;
    master.connect(ctx.destination);
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    duckGain = ctx.createGain();
    reverb = ctx.createConvolver();
    reverb.buffer = I.impulse(ctx, 1.6, 3);
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    reverb.connect(wet).connect(sfxGain);
    sfxGain.connect(master);
    musicGain.connect(duckGain).connect(master);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function applyVolumes() {
  const { music, sfx: s } = useStore.getState().settings;
  if (sfxGain) sfxGain.gain.value = s * SFX_LEVEL;
  if (musicGain) musicGain.gain.value = music * MUSIC_LEVEL;
}

const VOICES: Record<VoiceName, I.Voice> = {
  pluck: I.pluck,
  harp: I.harp,
  bell: I.bell,
  flute: I.flute,
  brass: I.brass,
  pad: I.pad,
  strings: I.strings,
  bass: I.bass,
  pizz: I.pizz,
  choir: I.choir,
};
const SEND: Partial<Record<VoiceName, number>> = { flute: 0.5, bell: 0.6, harp: 0.5, strings: 0.6, choir: 0.7, brass: 0.3, pluck: 0.25, pad: 0.6 };

async function renderSong(track: Track): Promise<AudioBuffer | null> {
  const song = SONGS[track];
  const { notes, drums, steps } = compileSong(song);
  const step = 60 / song.bpm / 2;
  const loop = steps * step;
  const tail = 2.5;
  const Offline = window.OfflineAudioContext;
  if (!Offline) return null;
  const off = new Offline(2, Math.ceil((loop + tail) * RATE), RATE);
  const bus = off.createGain();
  const comp = off.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.ratio.value = 3;
  bus.connect(comp).connect(off.destination);
  const verb = off.createConvolver();
  verb.buffer = I.impulse(off, 2.4, 2.6);
  const wet = off.createGain();
  wet.gain.value = 0.45;
  verb.connect(wet).connect(bus);
  const lanes = new Map<VoiceName, GainNode>();
  const lane = (v: VoiceName) => {
    let g = lanes.get(v);
    if (!g) {
      g = off.createGain();
      const pan = off.createStereoPanner();
      pan.pan.value = { harp: -0.35, pluck: 0.3, pizz: -0.25, strings: 0.2, choir: -0.15, bell: 0.15 }[v as string] ?? 0;
      g.connect(pan).connect(bus);
      const send = off.createGain();
      send.gain.value = SEND[v] ?? 0.1;
      g.connect(send).connect(verb);
      lanes.set(v, g);
    }
    return g;
  };
  const drumBus = off.createGain();
  drumBus.gain.value = 0.8;
  drumBus.connect(bus);
  const drumSend = off.createGain();
  drumSend.gain.value = 0.12;
  drumBus.connect(drumSend).connect(verb);
  const swing = song.drums === 'light' ? step * 0.12 : 0;
  for (const n of notes) VOICES[n.voice](off, lane(n.voice), n.step * step + (n.step % 2 ? swing : 0), n.midi, n.len * step * 0.95, n.vel);
  for (const d of drums) {
    const t = d.step * step + (d.step % 2 ? swing : 0);
    if (d.kind === 'kick') I.kick(off, drumBus, t, d.vel);
    if (d.kind === 'snare') I.snare(off, drumBus, t, d.vel);
    if (d.kind === 'hat') I.hat(off, drumBus, t, d.vel);
    if (d.kind === 'open') I.hat(off, drumBus, t, d.vel, true);
    if (d.kind === 'shaker') I.shaker(off, drumBus, t, d.vel);
    if (d.kind === 'timpani') I.timpani(off, drumBus, t, d.midi ?? 38, d.vel);
  }
  const full = await off.startRendering();
  const len = Math.round(loop * RATE);
  const out = new AudioBuffer({ numberOfChannels: 2, length: len, sampleRate: RATE });
  let sum = 0;
  for (let ch = 0; ch < 2; ch++) {
    const src = full.getChannelData(ch);
    const dst = out.getChannelData(ch);
    dst.set(src.subarray(0, len));
    for (let i = len; i < src.length; i++) dst[i - len] += src[i];
    for (let i = 0; i < len; i++) sum += dst[i] * dst[i];
  }
  const gain = Math.min(6, 0.17 / Math.max(Math.sqrt(sum / (len * 2)), 1e-4));
  for (let ch = 0; ch < 2; ch++) {
    const d = out.getChannelData(ch);
    for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * gain);
  }
  return out;
}

export function loadTrack(track: Track) {
  let p = rendering.get(track);
  if (!p) {
    p = renderSong(track)
      .then((b) => {
        if (b) buffers.set(track, b);
        return b;
      })
      .catch(() => null);
    rendering.set(track, p);
  }
  return p;
}

export function songLength(track: Track) {
  const s = SONGS[track];
  return (s.chords.length * STEPS_PER_BAR * 60) / s.bpm / 2;
}

function start(track: Track, buf: AudioBuffer) {
  const c = ensure();
  const t = c.currentTime;
  if (current) {
    const old = current;
    old.gain.gain.cancelScheduledValues(t);
    old.gain.gain.setValueAtTime(old.gain.gain.value, t);
    old.gain.gain.linearRampToValueAtTime(0.0001, t + FADE);
    old.src.stop(t + FADE + 0.05);
  }
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(1, t + (current ? FADE * 0.5 : 0.05));
  src.connect(gain).connect(musicGain!);
  src.start(t);
  current = { track, src, gain };
}

export function playMusic(track: Track | null) {
  if (track === wanted) return;
  wanted = track;
  const c = ensure();
  if (!track) {
    if (current) {
      current.gain.gain.linearRampToValueAtTime(0.0001, c.currentTime + FADE);
      current.src.stop(c.currentTime + FADE + 0.05);
      current = null;
    }
    return;
  }
  const ready = buffers.get(track);
  if (ready) return start(track, ready);
  void loadTrack(track).then((b) => {
    if (b && wanted === track && current?.track !== track) start(track, b);
  });
}

export function prewarmMusic() {
  const order: Track[] = ['menu', 'board', 'battle', 'boss', 'victory'];
  const idle = (fn: () => void) => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
  let chain = Promise.resolve();
  for (const t of order) chain = chain.then(() => new Promise<void>((res) => idle(() => void loadTrack(t).then(() => res()))));
}

function duck(db = -6, ms = 300) {
  const c = ensure();
  if (!duckGain) return;
  const t = c.currentTime;
  duckGain.gain.cancelScheduledValues(t);
  duckGain.gain.setValueAtTime(Math.pow(10, db / 20), t);
  duckGain.gain.linearRampToValueAtTime(1, t + ms / 1000);
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const vary = (f: number) => f * rnd(0.94, 1.06);

function out(send = 0) {
  ensure();
  const g = ctx!.createGain();
  g.connect(sfxGain!);
  if (send > 0) {
    const s = ctx!.createGain();
    s.gain.value = send;
    g.connect(s).connect(reverb!);
  }
  return g;
}

function burst(o: AudioNode, t: number, dur: number, vol: number, type: BiquadFilterType, freq: number, q = 1, sweepTo?: number) {
  const c = ctx!;
  const n = c.createBufferSource();
  n.buffer = I.noiseBuffer(c);
  n.playbackRate.value = rnd(0.9, 1.1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, t);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + Math.min(0.004, dur / 4));
  g.gain.setTargetAtTime(0.0001, t + Math.min(0.01, dur / 3), dur / 4);
  n.connect(f).connect(g).connect(o);
  n.start(t, rnd(0, 1.5));
  n.stop(t + dur + 0.2);
}

function thump(o: AudioNode, t: number, from: number, to: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const c = ctx!;
  const s = c.createOscillator();
  s.type = type;
  s.frequency.setValueAtTime(from, t);
  s.frequency.exponentialRampToValueAtTime(to, t + dur * 0.6);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.setTargetAtTime(0.0001, t + 0.01, dur / 4);
  s.connect(g).connect(o);
  s.start(t);
  s.stop(t + dur + 0.2);
}

function voice(v: I.Voice, notes: [number, number, number][], vel: number, send = 0.4) {
  const c = ensure();
  const o = out(send);
  for (const [m, at, dur] of notes) v(c, o, c.currentTime + at, m, dur, vel);
}

function crunch(o: AudioNode) {
  const c = ctx!;
  const ws = c.createWaveShaper();
  const k = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const x = (i / 255) * 2 - 1;
    k[i] = Math.tanh(x * 3);
  }
  ws.curve = k;
  ws.connect(o);
  return ws;
}

type StepKind = 'grass' | 'dirt' | 'snow' | 'sand' | 'stone';
const REGION_STEP: Record<string, StepKind> = { grassland: 'grass', forest: 'dirt', mountain: 'stone', desert: 'sand', snow: 'snow', volcano: 'stone' };

export const sfx = {
  click: () => {
    const o = out(0.1);
    const t = ctx!.currentTime;
    burst(o, t, 0.03, 0.5, 'bandpass', vary(2400), 4);
    thump(o, t, vary(1500), 900, 0.05, 0.12);
  },
  hover: () => {
    const o = out();
    burst(o, ctx!.currentTime, 0.02, 0.12, 'bandpass', vary(5000), 6);
  },
  dice: () => {
    const o = out(0.15);
    const t = ctx!.currentTime;
    for (let i = 0; i < 7; i++) {
      const at = t + i * rnd(0.05, 0.09);
      burst(o, at, 0.03, rnd(0.25, 0.5), 'bandpass', rnd(1800, 3400), 5);
      thump(o, at, rnd(600, 900), 400, 0.04, 0.08, 'triangle');
    }
  },
  diceLand: () => {
    const o = out(0.2);
    const t = ctx!.currentTime;
    burst(o, t, 0.05, 0.6, 'bandpass', vary(1500), 3);
    thump(o, t, 300, 120, 0.12, 0.4);
    voice(I.bell, [[84, 0.05, 0.2], [91, 0.12, 0.4]], 0.5);
  },
  step: (region?: string) => {
    const kind = REGION_STEP[region ?? ''] ?? 'grass';
    const o = out(0.05);
    const t = ctx!.currentTime;
    if (kind === 'grass') {
      burst(o, t, 0.07, 0.25, 'lowpass', vary(1200));
      thump(o, t, vary(140), 70, 0.08, 0.25);
    }
    if (kind === 'dirt') {
      burst(o, t, 0.06, 0.3, 'lowpass', vary(700));
      thump(o, t, vary(110), 60, 0.1, 0.35);
    }
    if (kind === 'snow') for (let i = 0; i < 4; i++) burst(o, t + i * 0.015, 0.03, 0.18, 'bandpass', rnd(2500, 5000), 3);
    if (kind === 'sand') burst(o, t, 0.12, 0.2, 'bandpass', vary(3500), 0.8, 1500);
    if (kind === 'stone') {
      burst(o, t, 0.025, 0.35, 'bandpass', vary(2200), 6);
      thump(o, t, vary(220), 120, 0.05, 0.2, 'triangle');
    }
  },
  coin: () => {
    const a = rnd(0, 2) | 0;
    voice(I.bell, [[88 + a, 0, 0.1], [95 + a, 0.07, 0.4]], 0.7, 0.3);
  },
  heal: () => voice(I.harp, [72, 76, 79, 84, 88].map((m, i) => [m, i * 0.06, 0.5] as [number, number, number]), 0.6, 0.7),
  bad: () => {
    voice(I.brass, [[52, 0, 0.25], [47, 0.18, 0.5]], 0.6, 0.3);
    const o = out();
    burst(o, ctx!.currentTime, 0.3, 0.2, 'lowpass', 600);
  },
  card: () => {
    const o = out(0.1);
    const t = ctx!.currentTime;
    burst(o, t, 0.09, 0.35, 'highpass', vary(3000), 0.7, 7000);
    burst(o, t + 0.05, 0.03, 0.25, 'bandpass', vary(1800), 4);
  },
  first: () => voice(I.brass, [[67, 0, 0.12], [72, 0.1, 0.12], [76, 0.2, 0.35]], 0.7, 0.4),
  swing: () => {
    const o = out(0.1);
    burst(o, ctx!.currentTime, 0.2, 0.45, 'bandpass', vary(900), 1.5, vary(3500));
  },
  hit: () => {
    const o = out(0.2);
    const t = ctx!.currentTime;
    burst(o, t, 0.03, 0.8, 'highpass', vary(3500));
    thump(crunch(o), t, vary(180), 55, 0.22, 0.55);
    burst(o, t + 0.02, 0.28, 0.35, 'lowpass', vary(900), 1, 200);
  },
  bigHit: () => {
    duck();
    const o = out(0.3);
    const t = ctx!.currentTime;
    burst(o, t, 0.04, 1, 'highpass', vary(3000));
    thump(crunch(o), t, vary(120), 38, 0.45, 0.8);
    thump(o, t, vary(240), 90, 0.15, 0.3, 'square');
    burst(o, t + 0.03, 0.6, 0.45, 'lowpass', vary(700), 1, 120);
  },
  counter: () => {
    duck();
    const o = out(0.35);
    const t = ctx!.currentTime;
    voice(I.bell, [[96, 0, 0.3], [103, 0.02, 0.3]], 0.6, 0.5);
    burst(o, t + 0.02, 0.05, 0.9, 'highpass', vary(4500));
    thump(crunch(o), t + 0.03, vary(150), 45, 0.4, 0.7);
    burst(o, t + 0.05, 0.5, 0.35, 'lowpass', vary(900), 1, 150);
  },
  block: () => {
    const o = out(0.4);
    const t = ctx!.currentTime;
    burst(o, t, 0.06, 0.6, 'bandpass', vary(2600), 3);
    voice(I.bell, [[vary(81), 0, 0.5], [vary(88), 0.005, 0.4]], 0.5, 0.5);
    thump(o, t, 200, 120, 0.1, 0.25, 'triangle');
  },
  element: (el: string) => {
    const o = out(0.45);
    const t = ctx!.currentTime;
    switch (el) {
      case 'fire':
        burst(o, t, 0.7, 0.6, 'lowpass', vary(400), 1, 2500);
        burst(o, t + 0.05, 0.5, 0.3, 'bandpass', vary(1500), 1);
        thump(crunch(o), t, vary(90), 40, 0.5, 0.5);
        return;
      case 'ice':
        voice(I.bell, [96, 100, 103, 108].map((m, i) => [m + (Math.random() * 2) | 0, i * 0.035, 0.3] as [number, number, number]), 0.45, 0.7);
        burst(o, t, 0.2, 0.5, 'highpass', vary(6000));
        return;
      case 'bolt':
        for (let i = 0; i < 6; i++) burst(o, t + i * rnd(0.02, 0.04), 0.05, 0.6, 'bandpass', rnd(2500, 5500), 3);
        thump(crunch(o), t, vary(70), 30, 0.4, 0.5, 'sawtooth');
        return;
      case 'poison':
        for (let i = 0; i < 5; i++) thump(o, t + i * 0.06, vary(250 + i * 60), 700, 0.12, 0.2);
        burst(o, t, 0.4, 0.2, 'bandpass', 900, 4, 400);
        return;
      case 'holy':
        voice(I.choir, [[72, 0, 0.8], [76, 0, 0.8], [79, 0, 0.8]], 1, 0.8);
        voice(I.bell, [[91, 0.05, 0.6], [96, 0.15, 0.8]], 0.4, 0.7);
        return;
      case 'earth':
        duck();
        thump(crunch(o), t, vary(60), 28, 0.8, 0.9);
        burst(o, t, 0.9, 0.6, 'lowpass', vary(300), 1, 80);
        return;
      case 'sleep':
        voice(I.harp, [[76, 0, 0.5], [72, 0.15, 0.5], [69, 0.3, 0.8]], 0.5, 0.8);
        return;
      default:
        voice(I.bell, [79, 83, 86, 91, 95].map((m, i) => [m, i * 0.035, 0.35] as [number, number, number]), 0.35, 0.6);
        burst(o, t + 0.05, 0.4, 0.3, 'bandpass', vary(4000), 1, 1500);
    }
  },
  launch: () => {
    const o = out(0.2);
    burst(o, ctx!.currentTime, 0.35, 0.35, 'bandpass', vary(700), 2, vary(2800));
  },
  miss: () => {
    const o = out(0.2);
    burst(o, ctx!.currentTime, 0.25, 0.3, 'bandpass', vary(2500), 2, 600);
  },
  magic: () => {
    voice(I.bell, [72, 76, 79, 84, 88, 91].map((m, i) => [m, i * 0.04, 0.3] as [number, number, number]), 0.3, 0.7);
    const o = out(0.4);
    burst(o, ctx!.currentTime + 0.1, 0.5, 0.25, 'highpass', 5000);
  },
  guard: () => {
    const o = out(0.3);
    burst(o, ctx!.currentTime, 0.08, 0.4, 'bandpass', vary(1400), 2);
    thump(o, ctx!.currentTime, 260, 180, 0.15, 0.25, 'triangle');
  },
  levelUp: () => {
    voice(I.brass, [[60, 0, 0.12], [64, 0.1, 0.12], [67, 0.2, 0.12], [72, 0.3, 0.5]], 0.7, 0.4);
    voice(I.bell, [[84, 0.3, 0.6], [88, 0.38, 0.6], [91, 0.46, 0.8]], 0.4, 0.6);
  },
  victory: () => {
    voice(I.brass, [[67, 0, 0.12], [67, 0.12, 0.12], [67, 0.24, 0.12], [72, 0.4, 0.9]], 0.8, 0.4);
    voice(I.brass, [[64, 0.4, 0.9], [60, 0.4, 0.9]], 0.5, 0.4);
    voice(I.bell, [[84, 0.4, 1], [91, 0.5, 1]], 0.4, 0.6);
    const o = out(0.2);
    I.timpani(ctx!, o, ctx!.currentTime + 0.4, 36, 0.8);
  },
  defeat: () => voice(I.strings, [[67, 0, 0.5], [66, 0.4, 0.5], [65, 0.8, 0.5], [64, 1.2, 1.2]], 1, 0.6),
  event: () => voice(I.harp, [[79, 0, 0.3], [83, 0.07, 0.3], [86, 0.14, 0.5]], 0.6, 0.6),
  turn: () => voice(I.bell, [[79, 0, 0.2], [86, 0.1, 0.5]], 0.45, 0.5),
};

export function unlockAudio() {
  ensure();
  prewarmMusic();
}

