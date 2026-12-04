import * as THREE from 'three';

export const FACE_VALUES = [3, 4, 1, 6, 2, 5];

export const FACE_NORMALS = [
  new THREE.Vector3(1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3(0, 1, 0),
  new THREE.Vector3(0, -1, 0),
  new THREE.Vector3(0, 0, 1),
  new THREE.Vector3(0, 0, -1),
];

const UP = new THREE.Vector3(0, 1, 0);

export function faceUpQuaternion(value: number, yaw = 0) {
  const n = FACE_NORMALS[FACE_VALUES.indexOf(value)];
  const q = new THREE.Quaternion().setFromUnitVectors(n, UP);
  return new THREE.Quaternion().setFromAxisAngle(UP, yaw).multiply(q);
}

export function faceUp(q: THREE.Quaternion) {
  let best = -Infinity;
  let value = 1;
  const v = new THREE.Vector3();
  FACE_NORMALS.forEach((n, i) => {
    const y = v.copy(n).applyQuaternion(q).y;
    if (y > best) {
      best = y;
      value = FACE_VALUES[i];
    }
  });
  return value;
}

export const DICE_MS = 850;
export const BOUNCES = [0.0, 0.42, 0.68, 0.86];
const HEIGHTS = [1.2, 0.5, 0.15];

export function diceArc(t: number) {
  const k = Math.min(1, t / (DICE_MS / 1000));
  for (let i = 0; i < 3; i++) {
    const a = BOUNCES[i];
    const b = BOUNCES[i + 1];
    if (k <= b) {
      const f = (k - a) / (b - a);
      return { y: 4 * HEIGHTS[i] * f * (1 - f), k, landed: false, bounce: i };
    }
  }
  return { y: 0, k: 1, landed: true, bounce: 3 };
}
