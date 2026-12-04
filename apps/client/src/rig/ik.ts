import * as THREE from 'three';
import type { Vec3 } from './types';

const _t = new THREE.Vector3();
const _p = new THREE.Vector3();
const _u = new THREE.Vector3();
const _v = new THREE.Vector3();
const _ed = new THREE.Vector3();
const _e = new THREE.Vector3();
const _fd = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _h = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _m = new THREE.Matrix4();

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function solveTwoBone(space: THREE.Object3D, upper: THREE.Object3D, lower: THREE.Object3D, l1: number, l2: number, target: Vec3, pole: Vec3) {
  const parent = upper.parent!;
  const T = parent.worldToLocal(space.localToWorld(_t.set(target[0], target[1], target[2])));
  space.getWorldQuaternion(_q1);
  parent.getWorldQuaternion(_q2).invert();
  const P = _p.set(pole[0], pole[1], pole[2]).applyQuaternion(_q1).applyQuaternion(_q2);
  const u = _u.copy(T).sub(upper.position);
  let d = u.length();
  if (d < 1e-6) u.set(0, -1, 0);
  else u.divideScalar(d);
  d = clamp(d, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-4);
  const v = _v.copy(P).addScaledVector(u, -P.dot(u));
  if (v.lengthSq() < 1e-8) v.set(0, 0, 1).addScaledVector(u, -u.z);
  if (v.lengthSq() < 1e-8) v.set(1, 0, 0).addScaledVector(u, -u.x);
  v.normalize();
  const cosA = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  const ed = _ed.copy(u).multiplyScalar(cosA).addScaledVector(v, sinA);
  const e = _e.copy(upper.position).addScaledVector(ed, l1);
  const fd = _fd.copy(upper.position).addScaledVector(u, d).sub(e).normalize();
  const y = _y.copy(ed).negate();
  const z = _z.copy(fd).addScaledVector(ed, -fd.dot(ed));
  if (z.lengthSq() < 1e-8) z.copy(v).addScaledVector(ed, -v.dot(ed));
  z.normalize();
  const x = _x.crossVectors(y, z);
  upper.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z));
  lower.quaternion.setFromAxisAngle(_x.set(1, 0, 0), -Math.acos(clamp(ed.dot(fd), -1, 1)));
}

export function aimJoint(space: THREE.Object3D, joint: THREE.Object3D, dir: Vec3, face: Vec3) {
  space.getWorldQuaternion(_q1);
  const z = _z.set(dir[0], dir[1], dir[2]).normalize().applyQuaternion(_q1);
  const h = _h.set(face[0], face[1], face[2]).applyQuaternion(_q1);
  h.addScaledVector(z, -h.dot(z));
  if (h.lengthSq() < 1e-6) {
    h.set(0, 1, 0).applyQuaternion(_q1).addScaledVector(z, -_h.dot(z));
    if (h.lengthSq() < 1e-6) h.set(1, 0, 0).applyQuaternion(_q1).addScaledVector(z, -_h.dot(z));
  }
  h.normalize();
  const x = _x.crossVectors(h, z);
  const qw = _q2.setFromRotationMatrix(_m.makeBasis(x, h, z));
  joint.parent!.getWorldQuaternion(_q1).invert();
  joint.quaternion.copy(_q1.multiply(qw));
}

export function matchQuaternion(space: THREE.Object3D, joint: THREE.Object3D, local: THREE.Quaternion) {
  space.getWorldQuaternion(_q1).multiply(local);
  joint.parent!.getWorldQuaternion(_q2).invert();
  joint.quaternion.copy(_q2.multiply(_q1));
}
