import { describe, expect, it } from 'vitest';
import { chordTones, compileSong, noteToMidi, SONGS, STEPS_PER_BAR } from '../src/audio/songs';

describe('songs', () => {
  it('parses notes and chords', () => {
    expect(noteToMidi('A4')).toBe(69);
    expect(noteToMidi('C5')).toBe(72);
    expect(noteToMidi('F#5')).toBe(78);
    expect(noteToMidi('Bb4')).toBe(70);
    expect(chordTones('Am')).toEqual({ root: 9, tones: [0, 3, 7] });
    expect(chordTones('Bb').root).toBe(10);
  });

  for (const [name, song] of Object.entries(SONGS)) {
    it(`${name} is a well formed loop`, () => {
      expect(song.melody.length).toBe(song.chords.length);
      for (const bar of song.melody) expect(bar.trim().split(/\s+/)).toHaveLength(STEPS_PER_BAR);
      const { notes, drums, steps } = compileSong(song);
      expect(steps).toBe(song.chords.length * STEPS_PER_BAR);
      for (const n of notes) {
        expect(n.step).toBeGreaterThanOrEqual(0);
        expect(n.step).toBeLessThan(steps);
        expect(n.midi).toBeGreaterThanOrEqual(24);
        expect(n.midi).toBeLessThanOrEqual(100);
      }
      for (const d of drums) expect(d.step).toBeLessThan(steps);
      const seconds = (steps * 60) / song.bpm / 2;
      expect(seconds).toBeGreaterThan(15);
      expect(seconds).toBeLessThan(60);
    });
  }
});
