import { useStore } from './store';

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let musicTimer: number | null = null;
let currentTrack: Track | null = null;

type Track = 'board' | 'battle' | 'menu' | 'boss';

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    sfxGain = ctx.createGain();
    musicGain = ctx.createGain();
    sfxGain.connect(ctx.destination);
    musicGain.connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

export function applyVolumes() {
  const { music, sfx } = useStore.getState().settings;
  if (sfxGain) sfxGain.gain.value = sfx * 0.5;
  if (musicGain) musicGain.gain.value = music * 0.22;
}

function tone(freq: number, dur: number, type: OscillatorType = 'square', vol = 0.3, slideTo?: number, delay = 0, out?: GainNode) {
  const c = ensure();
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out ?? sfxGain!);
  o.start(t);
  o.stop(t + dur + 0.05);
}

const vary = (f: number) => f * (0.94 + Math.random() * 0.12);

function duck(db = -6, ms = 300) {
  const c = ensure();
  if (!musicGain) return;
  const base = useStore.getState().settings.music * 0.22;
  const t = c.currentTime;
  musicGain.gain.cancelScheduledValues(t);
  musicGain.gain.setValueAtTime(base * Math.pow(10, db / 20), t);
  musicGain.gain.linearRampToValueAtTime(base, t + ms / 1000);
}

function band(dur: number, vol: number, freq: number, type: BiquadFilterType, delay = 0, q = 1) {
  const c = ensure();
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2);
  const src = c.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = vary(1);
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(sfxGain!);
  src.start(t);
}

function noise(dur: number, vol = 0.3, filterFreq = 1200, delay = 0) {
  const c = ensure();
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f);
  f.connect(g);
  g.connect(sfxGain!);
  src.start(t);
}

export const sfx = {
  click: () => tone(660, 0.06, 'square', 0.12),
  hover: () => tone(880, 0.03, 'sine', 0.05),
  dice: () => {
    for (let i = 0; i < 8; i++) noise(0.04, 0.25, 2500 + i * 200, i * 0.07);
  },
  diceLand: () => {
    tone(520, 0.08, 'triangle', 0.3);
    tone(780, 0.12, 'triangle', 0.25, undefined, 0.07);
  },
  step: () => {
    noise(0.05, 0.18, 700);
    tone(220, 0.05, 'sine', 0.12, 160);
  },
  coin: () => {
    tone(988, 0.08, 'square', 0.15);
    tone(1319, 0.25, 'square', 0.15, undefined, 0.08);
  },
  heal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'sine', 0.18, undefined, i * 0.07)),
  bad: () => {
    tone(330, 0.2, 'sawtooth', 0.15, 160);
    tone(220, 0.3, 'sawtooth', 0.12, 110, 0.15);
  },
  card: () => {
    noise(0.08, 0.2, 4000);
    tone(1200, 0.08, 'sine', 0.1, 1800);
  },
  first: () => [659, 784, 988].forEach((f, i) => tone(f, 0.12, 'square', 0.15, undefined, i * 0.06)),
  swing: () => band(0.22, 0.35, vary(2200), 'bandpass', 0, 0.8),
  hit: () => {
    band(0.05, 0.7, vary(4200), 'highpass');
    tone(vary(150), 0.18, 'sine', 0.5, 55);
    band(0.25, 0.3, vary(800), 'lowpass', 0.03);
  },
  bigHit: () => {
    duck();
    band(0.06, 0.9, vary(3600), 'highpass');
    tone(vary(95), 0.4, 'sine', 0.7, 35);
    tone(vary(190), 0.12, 'square', 0.2, 80);
    band(0.5, 0.45, vary(600), 'lowpass', 0.04);
  },
  counter: () => {
    duck();
    tone(vary(2400), 0.08, 'triangle', 0.3, 1800);
    band(0.05, 0.8, vary(5000), 'highpass', 0.02);
    tone(vary(110), 0.35, 'sine', 0.6, 40, 0.03);
    band(0.4, 0.35, vary(900), 'lowpass', 0.05);
  },
  block: () => {
    tone(vary(880), 0.25, 'triangle', 0.25, 820);
    tone(vary(1320), 0.2, 'sine', 0.12, 1250);
    band(0.08, 0.4, vary(3000), 'bandpass', 0, 2);
  },
  element: (el: string) => {
    switch (el) {
      case 'fire':
        band(0.6, 0.6, vary(500), 'lowpass');
        band(0.4, 0.3, vary(1800), 'bandpass', 0.05);
        tone(vary(80), 0.4, 'sine', 0.5, 40);
        return;
      case 'ice':
        [1568, 2093, 2637, 3136].forEach((f, i) => tone(vary(f), 0.3, 'sine', 0.12, undefined, i * 0.035));
        band(0.15, 0.5, vary(6000), 'highpass');
        return;
      case 'bolt':
        for (let i = 0; i < 6; i++) band(0.04, 0.6, vary(3000 + i * 400), 'bandpass', i * 0.03, 3);
        tone(vary(60), 0.3, 'sawtooth', 0.35, 30);
        return;
      case 'poison':
        for (let i = 0; i < 5; i++) tone(vary(300 + i * 60), 0.1, 'sine', 0.18, 600, i * 0.06);
        return;
      case 'holy':
        [784, 988, 1175, 1568].forEach((f, i) => tone(vary(f), 0.5, 'sine', 0.12, undefined, i * 0.05));
        return;
      case 'earth':
        duck();
        tone(vary(55), 0.6, 'sine', 0.8, 30);
        band(0.7, 0.6, vary(300), 'lowpass');
        return;
      case 'sleep':
        [659, 523, 440].forEach((f, i) => tone(vary(f), 0.3, 'triangle', 0.15, undefined, i * 0.12));
        return;
      default:
        for (let i = 0; i < 5; i++) tone(vary(500 + i * 220), 0.22, 'sine', 0.1, 1500 + i * 120, i * 0.035);
        band(0.35, 0.3, vary(4000), 'bandpass', 0.05);
    }
  },
  launch: () => band(0.3, 0.3, vary(1400), 'bandpass', 0, 1.5),
  miss: () => tone(700, 0.15, 'sine', 0.12, 300),
  magic: () => {
    for (let i = 0; i < 6; i++) tone(600 + i * 180, 0.2, 'sine', 0.1, 1400 + i * 100, i * 0.04);
    noise(0.4, 0.2, 5000, 0.1);
  },
  guard: () => tone(300, 0.15, 'triangle', 0.25, 260),
  levelUp: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.2, 'square', 0.14, undefined, i * 0.09)),
  victory: () => [523, 523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i === 7 ? 0.6 : 0.14, 'square', 0.15, undefined, [0, 0.12, 0.24, 0.36, 0.6, 0.84, 0.96, 1.08][i])),
  defeat: () => [392, 370, 349, 330].forEach((f, i) => tone(f, 0.4, 'triangle', 0.2, undefined, i * 0.35)),
  event: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.15, 'triangle', 0.15, undefined, i * 0.08)),
  turn: () => {
    tone(587, 0.1, 'triangle', 0.18);
    tone(880, 0.18, 'triangle', 0.18, undefined, 0.1);
  },
};

const SCALES: Record<Track, { notes: number[]; bass: number[]; tempo: number; wave: OscillatorType }> = {
  menu: { notes: [523, 587, 659, 784, 880, 784, 659, 587], bass: [131, 98, 110, 87], tempo: 240, wave: 'triangle' },
  board: { notes: [392, 440, 494, 587, 659, 587, 494, 440, 392, 494, 587, 784], bass: [98, 131, 110, 147], tempo: 210, wave: 'triangle' },
  battle: { notes: [440, 523, 440, 659, 622, 587, 523, 494], bass: [110, 110, 104, 98], tempo: 150, wave: 'square' },
  boss: { notes: [311, 330, 311, 466, 440, 415, 392, 370], bass: [78, 78, 73, 69], tempo: 140, wave: 'sawtooth' },
};

export function playMusic(track: Track | null) {
  if (track === currentTrack) return;
  currentTrack = track;
  if (musicTimer) window.clearInterval(musicTimer);
  musicTimer = null;
  if (!track) return;
  const c = ensure();
  void c;
  const s = SCALES[track];
  let step = 0;
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  musicTimer = window.setInterval(() => {
    if (!musicGain || useStore.getState().settings.music <= 0) return;
    const beatDur = s.tempo / 1000;
    if (step % 2 === 0 || rand() > 0.55) {
      const n = s.notes[(step + Math.floor(rand() * 3)) % s.notes.length];
      tone(n, beatDur * 0.9, s.wave, 0.12, undefined, 0, musicGain);
    }
    if (step % 4 === 0) tone(s.bass[Math.floor(step / 4) % s.bass.length], beatDur * 3.5, 'sine', 0.3, undefined, 0, musicGain);
    if (track === 'battle' || track === 'boss') if (step % 2 === 1) noiseMusic(0.04);
    step++;
  }, s.tempo);
}

function noiseMusic(dur: number) {
  const c = ensure();
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = 0.15;
  src.connect(g);
  g.connect(musicGain!);
  src.start();
}

export function unlockAudio() {
  ensure();
}
