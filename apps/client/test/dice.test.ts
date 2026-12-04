import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { diceArc, faceUp, faceUpQuaternion } from '../src/board/dice';

describe('3D dice', () => {
  it('faceUp reads back every value under random yaw', () => {
    for (let v = 1; v <= 6; v++)
      for (let i = 0; i < 20; i++) expect(faceUp(faceUpQuaternion(v, Math.random() * Math.PI * 2))).toBe(v);
  });

  it('opposite faces sum to seven', () => {
    for (let v = 1; v <= 6; v++) {
      const q = faceUpQuaternion(v);
      const flipped = q.clone().premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI));
      expect(faceUp(flipped)).toBe(7 - v);
    }
  });

  it('lands within 900 ms with three bounces of falling height', () => {
    expect(diceArc(0.9).landed).toBe(true);
    const peaks = [0.21, 0.55, 0.77].map((t) => diceArc(t).y);
    expect(peaks[0]).toBeGreaterThan(peaks[1]);
    expect(peaks[1]).toBeGreaterThan(peaks[2]);
  });
});
