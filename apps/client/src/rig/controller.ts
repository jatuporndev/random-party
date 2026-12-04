import * as THREE from 'three';
import { EASE, blendFrames, compileClip, sampleClip, type CompiledClip, type Frame } from './clip';
import type { Rig } from './build';
import { aimJoint, matchQuaternion, solveTwoBone } from './ik';
import type { ClipDef, ClipName, FigureAnim, FigureHandle, Pose, RigEvent, SocketName } from './types';

export interface LimbLengths {
  upperArm: number;
  foreArm: number;
  thigh: number;
  shin: number;
}

export interface RigSpec {
  rig: Rig;
  clips: Partial<Record<ClipName, ClipDef>>;
  rest: Pose;
  squash: string;
  limbs?: LimbLengths;
}

const FALLBACK: Record<ClipName, ClipName[]> = {
  idle: [],
  walk: ['idle'],
  attack: ['idle'],
  strike: ['attack'],
  magic: ['attack'],
  skill: ['magic', 'attack'],
  defend: ['idle'],
  counter: ['attack'],
  magicDefend: ['defend'],
  giveUp: ['defend'],
  dodge: ['hit'],
  hit: ['idle'],
  hitHeavy: ['hit'],
  useItem: ['magic', 'idle'],
  victory: ['idle'],
  ko: ['hit'],
};

const FADE = 0.1;
const IDENTITY = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _e = new THREE.Euler();
const X = new THREE.Vector3(1, 0, 0);

interface Spring {
  joint: THREE.Object3D;
  angle: number;
  vel: number;
  prev: THREE.Vector3 | null;
}

export class RigController implements FigureHandle {
  readonly rig: Rig;
  readonly limbs?: LimbLengths;
  private clips = new Map<ClipName, CompiledClip>();
  private squashJoint: THREE.Object3D;
  timeScale = 1;
  paused = false;
  clipName: ClipName = 'idle';
  time = 0;
  private speed = 1;
  private clip: CompiledClip;
  private fadeFrom: Frame | null = null;
  private fade = 0;
  private frame: Frame;
  private pending: { name: ClipName; delay: number } | null = null;
  private ended = false;
  private endWaiters: (() => void)[] = [];
  private eventWaiters = new Map<RigEvent, (() => void)[]>();
  private clock = 0;
  private blinkAt = 2 + Math.random() * 3;
  private springs: Spring[] = [];
  onEvent?: (event: RigEvent, clip: ClipName) => void;

  constructor(spec: RigSpec) {
    this.rig = spec.rig;
    this.limbs = spec.limbs;
    this.squashJoint = spec.rig.joints[spec.squash] ?? spec.rig.root;
    for (const [name, def] of Object.entries(spec.clips) as [ClipName, ClipDef][]) this.clips.set(name, compileClip(def, spec.rest));
    this.clip = this.resolve('idle');
    this.frame = sampleClip(this.clip, 0);
    for (const name of ['capeA', 'capeB', 'plume', 'tail', 'crest']) {
      const joint = spec.rig.joints[name];
      if (joint) this.springs.push({ joint, angle: name === 'capeA' ? 0.1 : 0, vel: 0, prev: null });
    }
    this.apply(this.frame, 0);
  }

  has(name: ClipName) {
    return this.clips.has(name);
  }

  get duration() {
    return this.clip.dur;
  }

  resolve(name: ClipName): CompiledClip {
    const seen = new Set<ClipName>();
    const queue: ClipName[] = [name];
    while (queue.length) {
      const n = queue.shift()!;
      if (seen.has(n)) continue;
      seen.add(n);
      const c = this.clips.get(n);
      if (c) return c;
      queue.push(...FALLBACK[n]);
    }
    return this.clips.get('idle')!;
  }

  play(name: ClipName, opts: { loop?: boolean; speed?: number; offset?: number } = {}): Promise<void> {
    this.pending = null;
    this.fadeFrom = this.paused ? null : this.frame;
    this.fade = 0;
    this.flushEnd();
    this.clipName = name;
    this.clip = this.resolve(name);
    if (opts.loop !== undefined) this.clip = { ...this.clip, loop: opts.loop };
    this.speed = opts.speed ?? 1;
    this.time = Math.max(0, opts.offset ?? 0);
    this.ended = false;
    if (this.paused) this.seek(this.time);
    if (!this.clip.loop && this.time >= this.clip.dur) {
      this.fadeFrom = null;
      this.ended = true;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.endWaiters.push(resolve));
  }

  cue(anim: FigureAnim) {
    const now = performance.now();
    if (anim.t0 > now) {
      if (anim.pre) void this.play(anim.pre);
      this.pending = { name: anim.kind, delay: (anim.t0 - now) / 1000 };
      return;
    }
    void this.play(anim.kind, { offset: (now - anim.t0) / 1000 });
  }

  until(event: RigEvent): Promise<void> {
    return new Promise((resolve) => {
      const list = this.eventWaiters.get(event) ?? [];
      list.push(resolve);
      this.eventWaiters.set(event, list);
    });
  }

  socket(name: SocketName): THREE.Object3D {
    const j = this.rig.joints;
    switch (name) {
      case 'head':
        return j.head ?? j.face ?? j.body;
      case 'handR':
        return j.handR ?? j.body;
      case 'handL':
        return j.handL ?? j.body;
      case 'chest':
        return j.chest ?? j.body;
      default:
        return this.rig.root;
    }
  }

  setTimeScale(k: number) {
    this.timeScale = k;
  }

  seek(t: number) {
    this.time = Math.max(0, Math.min(t, this.clip.dur));
    this.fadeFrom = null;
    this.frame = sampleClip(this.clip, this.time);
    this.apply(this.frame, 0);
  }

  update(dtIn: number) {
    const dt = this.paused ? 0 : dtIn * this.timeScale;
    this.clock += dtIn;
    if (this.pending) {
      this.pending.delay -= dt;
      if (this.pending.delay <= 0) {
        const { name, delay } = this.pending;
        void this.play(name, { offset: -delay });
      }
    }
    const prev = this.time;
    this.time += dt * this.speed;
    this.fireEvents(prev, this.time);
    if (!this.ended && (this.clip.loop ? Math.floor(this.time / this.clip.dur) > Math.floor(prev / this.clip.dur) : this.time >= this.clip.dur)) {
      if (!this.clip.loop) this.ended = true;
      this.flushEnd();
    }
    let frame = sampleClip(this.clip, this.time);
    if (this.fadeFrom) {
      this.fade += dt;
      const k = Math.min(1, this.fade / FADE);
      frame = blendFrames(this.fadeFrom, frame, EASE.inOut(k));
      if (k >= 1) this.fadeFrom = null;
    }
    this.frame = frame;
    this.apply(frame, dt);
  }

  private flushEnd() {
    const list = this.endWaiters;
    this.endWaiters = [];
    for (const fn of list) fn();
  }

  private fireEvents(from: number, to: number) {
    const c = this.clip;
    if (to <= from || !c.events.length) return;
    const span = c.loop ? c.dur : Infinity;
    const cycleFrom = Math.floor(from / span);
    const cycleTo = c.loop ? Math.floor(to / span) : 0;
    for (let cycle = c.loop ? cycleFrom : 0; cycle <= cycleTo; cycle++) {
      const base = c.loop ? cycle * span : 0;
      for (const ev of c.events) {
        const at = base + ev.t;
        if (at > from && at <= to) this.emit(ev.name);
        else if (from === 0 && at === 0 && to > 0 && cycle === 0) this.emit(ev.name);
      }
    }
  }

  private emit(name: RigEvent) {
    this.onEvent?.(name, this.clipName);
    const list = this.eventWaiters.get(name);
    if (!list) return;
    this.eventWaiters.delete(name);
    for (const fn of list) fn();
  }

  apply(f: Frame, dt: number) {
    const { joints, rest, root } = this.rig;
    for (const [obj, q] of rest) obj.quaternion.copy(q);
    for (const [name, q] of f.q) joints[name]?.quaternion.multiply(q);
    const body = joints.body;
    body.position.set(f.x, f.y, f.z);
    body.quaternion.setFromEuler(_e.set(f.rx, f.ry, f.rz, 'YXZ'));
    const s = Math.max(0.05, f.sq);
    this.squashJoint.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    root.updateMatrixWorld(true);
    const L = this.limbs;
    if (L) {
      for (const side of ['R', 'L'] as const) {
        const foot = side === 'R' ? f.fR : f.fL;
        if (!foot) continue;
        const thigh = joints['thigh' + side];
        solveTwoBone(root, thigh, joints['knee' + side], L.thigh, L.shin, foot, [side === 'R' ? -0.12 : 0.12, 0, 1]);
        thigh.updateMatrixWorld(true);
        matchQuaternion(root, joints['foot' + side], IDENTITY);
      }
      for (const side of ['R', 'L'] as const) {
        const hand = side === 'R' ? f.hR : f.hL;
        if (!hand) continue;
        const shoulder = joints['shoulder' + side];
        solveTwoBone(body, shoulder, joints['elbow' + side], L.upperArm, L.foreArm, hand.g, [side === 'R' ? -0.8 : 0.8, -1, -0.5]);
        shoulder.updateMatrixWorld(true);
        const weapon = joints['weapon' + side];
        if (weapon && hand.d) {
          aimJoint(body, weapon, hand.d, hand.f ?? [1, 0, 0]);
          weapon.updateMatrixWorld(true);
        }
      }
    }
    this.applySprings(dt);
    this.applyFace(f);
  }

  private applySprings(dt: number) {
    if (!this.springs.length) return;
    const root = this.rig.root;
    for (const sp of this.springs) {
      const j = sp.joint;
      const parent = j.parent!;
      const pos = j.getWorldPosition(_v);
      const name = j.name;
      if (dt > 0) {
        let vz = 0;
        let vy = 0;
        if (sp.prev) {
          const vel = _w.copy(pos).sub(sp.prev).divideScalar(dt);
          parent.getWorldQuaternion(_q).invert();
          vel.applyQuaternion(_q);
          const scale = root.getWorldScale(new THREE.Vector3()).y || 1;
          vz = vel.z / scale;
          vy = vel.y / scale;
        }
        let target: number;
        let lo: number;
        let hi: number;
        if (!name.startsWith('cape')) {
          target = THREE.MathUtils.clamp(vz * 0.12 - vy * 0.1, -0.5, 0.6);
          lo = -0.6;
          hi = 0.7;
        } else {
          parent.getWorldQuaternion(_q).invert();
          const g = _w.set(0, -1, 0).applyQuaternion(_q);
          const hang = Math.atan2(-g.z, -g.y);
          const drag = THREE.MathUtils.clamp(vz * 0.18 + Math.max(0, -vy) * 0.12, -0.2, 1.1);
          target = name === 'capeA' ? hang + drag + 0.08 : (hang + drag) * 0.5;
          lo = name === 'capeA' ? 0.06 : -0.3;
          hi = 1.5;
        }
        const step = Math.min(dt, 1 / 30);
        const acc = 140 * (target - sp.angle) - 13 * sp.vel;
        sp.vel += acc * step;
        sp.angle = THREE.MathUtils.clamp(sp.angle + sp.vel * step, lo, hi);
      }
      sp.prev = (sp.prev ?? new THREE.Vector3()).copy(pos);
      j.quaternion.multiply(_q.setFromAxisAngle(X, sp.angle));
      j.updateMatrixWorld(true);
    }
  }

  private applyFace(f: Frame) {
    const r = this.rig;
    const t = this.clock;
    if (t > this.blinkAt + 0.14) this.blinkAt = t + 2.8 + Math.random() * 2.4;
    const blink = t >= this.blinkAt ? 0.08 : 1;
    const open = Math.max(0.08, Math.min(f.eyes, blink));
    for (const e of r.eyes) e.scale.set(1, open, 1);
    if (r.mouth) r.mouth.scale.set(1 - f.mouth * 0.15, 0.6 + f.mouth * 1.8, 1);
    if (r.jaw) r.jaw.quaternion.multiply(_q.setFromAxisAngle(X, f.mouth * r.jawOpen));
    r.brows.forEach((b, i) => {
      const side = i % 2 === 0 ? 1 : -1;
      b.rotation.z = side * f.brow * 0.45;
      b.position.y = 0.105 - Math.abs(f.brow) * 0.012;
    });
    if (r.glow) {
      const g = Math.max(0, f.glow);
      r.glow.visible = g > 0.02;
      r.glow.scale.setScalar(Math.max(0.001, g * (1 + Math.sin(t * 28) * 0.08)));
    }
  }
}
