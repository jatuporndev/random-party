export type VoiceName = 'pluck' | 'harp' | 'bell' | 'flute' | 'brass' | 'pad' | 'strings' | 'bass' | 'pizz' | 'choir';
export type Track = 'menu' | 'board' | 'battle' | 'boss' | 'victory';

export interface Song {
  bpm: number;
  chords: string[];
  melody: string[];
  lead: VoiceName;
  double?: VoiceName;
  comp: { style: 'arp' | 'pulse' | 'pad' | 'strum'; voice: VoiceName; octave: number };
  pad?: VoiceName;
  bass: { style: 'root' | 'walk' | 'eighths' | 'pump'; voice: VoiceName };
  drums: 'none' | 'shaker' | 'light' | 'rock' | 'boss' | 'fanfare';
}

export const SONGS: Record<Track, Song> = {
  menu: {
    bpm: 92,
    chords: ['C', 'G', 'Am', 'F', 'C', 'F', 'G', 'C', 'Am', 'F', 'C', 'G', 'F', 'G', 'C', 'C'],
    melody: [
      'E5 - G5 - C6 - B5 A5', 'G5 - - - D5 - - .', 'E5 - A5 - C6 - B5 C6', 'A5 - - - F5 - - .',
      'G5 - E5 - C5 - E5 G5', 'A5 - C6 - A5 - F5 .', 'G5 - A5 - B5 - D6 -', 'C6 - - - - - . .',
      'C6 - B5 - A5 - E5 -', 'F5 - A5 - C6 - A5 -', 'G5 - E5 - G5 - C6 -', 'B5 - - - G5 - . .',
      'A5 - G5 - F5 - E5 -', 'D5 - E5 - F5 - G5 -', 'E5 - D5 - C5 - D5 -', 'C5 - - - - - . .',
    ],
    lead: 'flute',
    comp: { style: 'arp', voice: 'harp', octave: 4 },
    pad: 'strings',
    bass: { style: 'root', voice: 'bass' },
    drums: 'shaker',
  },
  board: {
    bpm: 116,
    chords: ['G', 'C', 'D', 'G', 'Em', 'C', 'D', 'D', 'G', 'C', 'D', 'Em', 'C', 'D', 'G', 'G'],
    melody: [
      'B5 . D6 . B5 A5 G5 .', 'E5 . G5 . C6 - . .', 'A5 . F#5 . A5 B5 A5 .', 'G5 - - . D5 . . .',
      'E5 . G5 . B5 . G5 .', 'C6 . B5 . A5 . G5 .', 'F#5 . A5 . D6 - C6 .', 'A5 - - - . . . .',
      'B5 . D6 . G6 - D6 .', 'E6 . C6 . G5 - E5 .', 'F#5 . A5 . D6 . A5 .', 'G5 . B5 . E6 - . .',
      'E6 . D6 . C6 . A5 .', 'B5 . A5 . F#5 . A5 .', 'G5 . B5 . D6 . B5 .', 'G5 - - - . . . .',
    ],
    lead: 'bell',
    double: 'pluck',
    comp: { style: 'strum', voice: 'pluck', octave: 4 },
    bass: { style: 'walk', voice: 'pizz' },
    drums: 'light',
  },
  battle: {
    bpm: 148,
    chords: ['Am', 'F', 'G', 'E', 'Am', 'F', 'Dm', 'E', 'F', 'G', 'Am', 'Am', 'Dm', 'E', 'Am', 'E'],
    melody: [
      'A4 - - C5 E5 - D5 C5', 'A4 - - - F4 - . .', 'G4 - B4 D5 G5 - F5 D5', 'E5 - - - G#4 - B4 -',
      'A4 - C5 - E5 - A5 -', 'A5 - G5 F5 E5 - C5 -', 'D5 - F5 - A5 - G5 F5', 'E5 - - - - - . .',
      'C6 - - A5 F5 - A5 C6', 'B5 - - G5 D5 - G5 B5', 'A5 - - E5 C5 - E5 A5', 'A5 - G5 - E5 - . .',
      'F5 - E5 D5 F5 - A5 -', 'G#5 - F5 E5 D5 - B4 -', 'A4 - - - C5 - E5 -', 'E5 - - - G#4 - B4 -',
    ],
    lead: 'brass',
    comp: { style: 'pulse', voice: 'pluck', octave: 3 },
    pad: 'strings',
    bass: { style: 'eighths', voice: 'bass' },
    drums: 'rock',
  },
  boss: {
    bpm: 128,
    chords: ['Dm', 'Dm', 'Bb', 'A', 'Dm', 'Gm', 'A', 'A', 'Bb', 'C', 'Dm', 'Dm', 'Gm', 'A', 'Dm', 'A'],
    melody: [
      'D5 - - - - - E5 F5', 'A4 - - - - - . .', 'Bb4 - - D5 F5 - E5 D5', 'C#5 - - - - - . .',
      'D5 - F5 - A5 - G5 F5', 'G5 - - - Bb5 - A5 G5', 'A5 - - - E5 - C#5 -', 'A4 - - - - - . .',
      'F5 - - - D5 - F5 -', 'E5 - - - C5 - E5 -', 'D5 - F5 - A5 - D6 -', 'C6 - A5 - F5 - D5 -',
      'Bb4 - D5 - G5 - Bb5 -', 'A5 - G5 - F5 - E5 -', 'D5 - - - - - . .', 'C#5 - E5 - A5 - . .',
    ],
    lead: 'strings',
    double: 'brass',
    comp: { style: 'pulse', voice: 'pizz', octave: 3 },
    pad: 'choir',
    bass: { style: 'pump', voice: 'bass' },
    drums: 'boss',
  },
  victory: {
    bpm: 104,
    chords: ['C', 'F', 'G', 'C', 'Am', 'F', 'G', 'C'],
    melody: [
      'C5 . C5 C5 G5 - - .', 'A5 - G5 - F5 - A5 -', 'G5 - - E5 D5 - E5 F5', 'E5 - - - C5 - . .',
      'E5 - A5 - C6 - B5 A5', 'A5 - F5 - C6 - A5 -', 'B5 - D6 - G5 - B5 -', 'C6 - - - - - . .',
    ],
    lead: 'brass',
    double: 'bell',
    comp: { style: 'arp', voice: 'harp', octave: 4 },
    pad: 'strings',
    bass: { style: 'root', voice: 'bass' },
    drums: 'fanfare',
  },
};

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(n: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
  if (!m) throw new Error(`bad note ${n}`);
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const QUALITY: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], '7': [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus: [0, 5, 7] };

export function chordTones(name: string): { root: number; tones: number[] } {
  const m = /^([A-G])([#b]?)(.*)$/.exec(name);
  if (!m || !(m[3] in QUALITY)) throw new Error(`bad chord ${name}`);
  const root = NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return { root: (root + 12) % 12, tones: QUALITY[m[3]] };
}

export interface NoteEvent {
  voice: VoiceName;
  step: number;
  midi: number;
  len: number;
  vel: number;
}

export interface DrumEvent {
  kind: 'kick' | 'snare' | 'hat' | 'open' | 'shaker' | 'timpani';
  step: number;
  vel: number;
  midi?: number;
}

export const STEPS_PER_BAR = 8;

export function parseMelody(bars: string[], voice: VoiceName, vel = 1): NoteEvent[] {
  const tokens = bars.flatMap((b) => b.trim().split(/\s+/));
  const out: NoteEvent[] = [];
  let cur: NoteEvent | null = null;
  tokens.forEach((tok, step) => {
    if (tok === '-') {
      if (cur) cur.len++;
      return;
    }
    cur = null;
    if (tok === '.') return;
    cur = { voice, step, midi: noteToMidi(tok), len: 1, vel };
    out.push(cur);
  });
  return out;
}

export function compileSong(s: Song): { notes: NoteEvent[]; drums: DrumEvent[]; steps: number } {
  const bars = s.chords.length;
  const steps = bars * STEPS_PER_BAR;
  const notes: NoteEvent[] = [...parseMelody(s.melody, s.lead, 1)];
  if (s.double) notes.push(...parseMelody(s.melody, s.double, 0.45).map((n) => ({ ...n, midi: n.midi - 12 })));
  const drums: DrumEvent[] = [];
  s.chords.forEach((name, bar) => {
    const { root, tones } = chordTones(name);
    const at = bar * STEPS_PER_BAR;
    const base = 12 * (s.comp.octave + 1) + root;
    const chord = tones.map((t) => base + t);
    const b = 12 * 3 + root;
    if (s.comp.style === 'arp') [0, 1, 2, 1, 2, 1, 0, 1].forEach((k, i) => notes.push({ voice: s.comp.voice, step: at + i, midi: chord[k] + (i === 4 ? 12 : 0), len: 2, vel: 0.55 }));
    if (s.comp.style === 'pulse') for (let i = 0; i < 8; i++) chord.slice(0, 3).forEach((m) => notes.push({ voice: s.comp.voice, step: at + i, midi: m, len: 1, vel: i % 2 ? 0.3 : 0.45 }));
    if (s.comp.style === 'strum') [0, 3, 4, 6].forEach((i) => chord.forEach((m, k) => notes.push({ voice: s.comp.voice, step: at + i, midi: m + (k === 0 ? 12 : 0), len: 1, vel: i === 0 ? 0.5 : 0.35 })));
    if (s.comp.style === 'pad') chord.forEach((m) => notes.push({ voice: s.comp.voice, step: at, midi: m, len: 8, vel: 0.6 }));
    if (s.pad) chord.slice(0, 3).forEach((m) => notes.push({ voice: s.pad!, step: at, midi: m + 12, len: 8, vel: 0.7 }));
    if (s.bass.style === 'root') [0, 4].forEach((i) => notes.push({ voice: s.bass.voice, step: at + i, midi: b + (i ? 7 : 0), len: 4, vel: 0.8 }));
    if (s.bass.style === 'walk') [0, 2, 4, 6].forEach((i, k) => notes.push({ voice: s.bass.voice, step: at + i, midi: b + [0, 7, 12, 7][k], len: 2, vel: 0.8 }));
    if (s.bass.style === 'eighths') for (let i = 0; i < 8; i++) notes.push({ voice: s.bass.voice, step: at + i, midi: b + (i === 6 ? 12 : 0), len: 1, vel: i % 2 ? 0.6 : 0.85 });
    if (s.bass.style === 'pump') [0, 2, 4, 6].forEach((i) => notes.push({ voice: s.bass.voice, step: at + i, midi: b - 12, len: 2, vel: 0.9 }));
    const d = (kind: DrumEvent['kind'], i: number, vel: number, midi?: number) => drums.push({ kind, step: at + i, vel, midi });
    if (s.drums === 'shaker') for (let i = 0; i < 8; i++) d('shaker', i, i % 2 ? 0.6 : 1);
    if (s.drums === 'light') {
      d('kick', 0, 0.7);
      d('kick', 4, 0.6);
      d('snare', 2, 0.35);
      d('snare', 6, 0.35);
      for (let i = 1; i < 8; i += 2) d('hat', i, 0.5);
    }
    if (s.drums === 'rock') {
      [0, 3, 4].forEach((i) => d('kick', i, 1));
      [2, 6].forEach((i) => d('snare', i, 0.9));
      for (let i = 0; i < 8; i++) d(i === 7 ? 'open' : 'hat', i, i % 2 ? 0.5 : 0.8);
      if (bar % 4 === 3) [5, 7].forEach((i) => d('snare', i, 0.6));
    }
    if (s.drums === 'boss') {
      d('timpani', 0, 1, b - 12);
      d('timpani', 4, 0.7, b - 12);
      d('kick', 0, 0.9);
      d('kick', 4, 0.8);
      d('snare', 6, 0.8);
      for (let i = 0; i < 8; i += 2) d('hat', i, 0.5);
    }
    if (s.drums === 'fanfare') {
      d('kick', 0, 0.8);
      d('snare', 2, 0.5);
      d('snare', 6, 0.5);
      if (bar % 4 === 3) [4, 5, 6, 7].forEach((i) => d('snare', i, 0.3 + i * 0.08));
      d('timpani', 0, 0.6, b - 12);
    }
  });
  return { notes, drums, steps };
}
