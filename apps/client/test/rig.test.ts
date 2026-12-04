import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { BLOB_CLIPS } from '../src/rig/blob';
import { sampleClip } from '../src/rig/clip';
import { RigController } from '../src/rig/controller';
import { solveTwoBone } from '../src/rig/ik';
import { CLIP_NAMES, type ClipName, type Vec3 } from '../src/rig/types';
import { MONSTER_SHAPES, makeSpec, type RigKind } from '../src/rig/RigFigure';
import { CLASS_ORDER, ITEMS } from '@rp/core';
import { WEAPON_LOOK } from '../src/rig/gear';
import { HUMAN_CLIPS } from '../src/rig/humanClips';

const world = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3());

function warrior() {
  return new RigController(makeSpec({ type: 'hero', classId: 'warrior', color: '#3fa7ff', variant: 0, equipment: { weapon: 'bronzeSword', shield: 'woodenShield' } }));
}

describe('two-bone IK', () => {
  it('puts the end joint on a reachable target', () => {
    const root = new THREE.Group();
    const upper = new THREE.Group();
    upper.position.set(0.3, 1, 0);
    root.add(upper);
    const lower = new THREE.Group();
    lower.position.set(0, -0.3, 0);
    upper.add(lower);
    const end = new THREE.Group();
    end.position.set(0, -0.25, 0);
    lower.add(end);
    for (const target of [
      [0.5, 0.8, 0.3],
      [0.1, 1.2, 0.2],
      [0.3, 0.5, 0.0],
      [0.7, 1.1, -0.1],
    ] as Vec3[]) {
      root.updateMatrixWorld(true);
      solveTwoBone(root, upper, lower, 0.3, 0.25, target, [0, -1, -0.5]);
      root.updateMatrixWorld(true);
      expect(world(end).distanceTo(new THREE.Vector3(...target))).toBeLessThan(0.01);
    }
  });
});

describe('warrior rig', () => {
  it('has at least 15 joints and every hero clip', () => {
    const c = warrior();
    expect(Object.keys(c.rig.joints).length).toBeGreaterThanOrEqual(15);
    for (const name of CLIP_NAMES) expect(c.has(name)).toBe(true);
    expect(CLIP_NAMES.length).toBeGreaterThanOrEqual(14);
  });

  it('keeps the weapons in the hands and the hands on their IK targets in every clip', () => {
    const c = warrior();
    const j = c.rig.joints;
    for (const name of CLIP_NAMES) {
      void c.play(name, { loop: false });
      const clip = c.resolve(name);
      for (let t = 0; t <= clip.dur; t += 1 / 30) {
        c.seek(t);
        expect(world(j.weaponR).distanceTo(world(j.handR))).toBeLessThan(0.01);
        expect(world(j.weaponL).distanceTo(world(j.handL))).toBeLessThan(0.01);
        const f = sampleClip(clip, t);
        if (f.hR && f.sq === 1) {
          const reach = j.body.localToWorld(new THREE.Vector3(...f.hR.g));
          const shoulder = world(j.shoulderR);
          const scale = c.rig.root.scale.x;
          if (reach.distanceTo(shoulder) / scale < 0.5) expect(world(j.handR).distanceTo(reach)).toBeLessThan(0.01);
        }
        for (const o of Object.values(j)) expect(Number.isFinite(o.quaternion.x + o.quaternion.w)).toBe(true);
      }
    }
  });

  it('stays inside the triangle and mesh budget', () => {
    const c = warrior();
    let tris = 0;
    let meshes = 0;
    c.rig.root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || c.rig.hulls.includes(m)) return;
      meshes++;
      const g = m.geometry;
      tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
    });
    expect(tris).toBeLessThanOrEqual(6000);
    expect(meshes).toBeLessThanOrEqual(6);
  });

  it('plants the feet on their targets', () => {
    const c = warrior();
    void c.play('idle');
    c.seek(0.5);
    const f = sampleClip(c.resolve('idle'), 0.5);
    const target = c.rig.root.localToWorld(new THREE.Vector3(...f.fR!));
    expect(world(c.rig.joints.footR).distanceTo(target)).toBeLessThan(0.01);
  });

  it('attack winds up before it moves forward and fires impact once', () => {
    const c = warrior();
    let impacts = 0;
    c.onEvent = (e) => e === 'impact' && impacts++;
    void c.play('attack');
    const z = (t: number) => sampleClip(c.resolve('attack'), t).z;
    expect(z(0.2)).toBeLessThan(0);
    expect(z(0.42)).toBeGreaterThan(1);
    for (let i = 0; i < 40; i++) c.update(1 / 30);
    expect(impacts).toBe(1);
  });

  it('attack and strike have different wind-ups', () => {
    const a = HUMAN_CLIPS.attack.keys[1];
    const s = HUMAN_CLIPS.strike.keys[1];
    expect(a.t).not.toBe(s.t);
    expect(a.p.hR?.g).not.toEqual(s.p.hR?.g);
  });

  it('play resolves when a one-shot clip ends', async () => {
    const c = warrior();
    let done = false;
    void c.play('hit').then(() => (done = true));
    for (let i = 0; i < 30; i++) c.update(1 / 30);
    await Promise.resolve();
    expect(done).toBe(true);
  });
});

describe('slime rig', () => {
  it('has the six monster clips', () => {
    const need: ClipName[] = ['idle', 'walk', 'attack', 'magic', 'hit', 'ko'];
    for (const n of need) expect(BLOB_CLIPS[n]).toBeDefined();
  });
});

function budget(kind: RigKind) {
  const c = new RigController(makeSpec(kind));
  let tris = 0;
  let meshes = 0;
  c.rig.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || c.rig.hulls.includes(m)) return;
    meshes++;
    tris += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  });
  return { c, tris, meshes };
}

describe('every figure', () => {
  const kinds: RigKind[] = [
    ...CLASS_ORDER.map((classId): RigKind => ({ type: 'hero', classId, color: '#e0533d', variant: 1 })),
    ...MONSTER_SHAPES.map((shape): RigKind => ({ type: 'monster', shape, body: '#7f8c8d', accent: '#ff7b00' })),
  ];
  for (const kind of kinds) {
    it(`builds ${kind.type === 'hero' ? kind.classId : kind.shape} within budget and plays every clip`, () => {
      const { c, tris, meshes } = budget(kind);
      expect(tris).toBeLessThanOrEqual(6000);
      expect(meshes).toBeLessThanOrEqual(6);
      for (const name of CLIP_NAMES) {
        void c.play(name, { loop: false });
        for (let i = 0; i < 20; i++) c.update(1 / 20);
        for (const o of Object.values(c.rig.joints)) expect(Number.isFinite(o.quaternion.x + o.quaternion.w + o.position.y)).toBe(true);
      }
    });
  }

  it('gives every weapon item its own look', () => {
    for (const it of Object.values(ITEMS)) if (it.kind === 'weapon') expect(WEAPON_LOOK[it.id]).toBeDefined();
  });

  it('rebuilds the held weapon from equipment', () => {
    const plain = budget({ type: 'hero', classId: 'warrior', color: '#e0533d', variant: 0, equipment: { weapon: 'bronzeSword' } }).c;
    const red = budget({ type: 'hero', classId: 'warrior', color: '#e0533d', variant: 0, equipment: { weapon: 'emberSaber' } }).c;
    const colors = (c: RigController) => {
      const out = new Set<string>();
      const held = new Set<number>();
      c.rig.joints.weaponR.traverse((o) => {
        const i = c.rig.bones.indexOf(o);
        if (i >= 0) held.add(i);
      });
      c.rig.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh || c.rig.hulls.includes(m)) return;
        const col = m.geometry.getAttribute('color');
        const bone = m.geometry.getAttribute('skinIndex');
        for (let i = 0; i < col.count; i++) if (held.has(bone.getX(i))) out.add(`${col.getX(i).toFixed(2)},${col.getY(i).toFixed(2)}`);
      });
      return [...out].sort().join(';');
    };
    expect(colors(plain)).not.toEqual(colors(red));
    const none = budget({ type: 'hero', classId: 'warrior', color: '#e0533d', variant: 0, equipment: {} }).c;
    expect(none.rig.joints.weaponR).toBeUndefined();
  });
});
