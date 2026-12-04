import { PerspectiveCamera } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  BATTLE_RULES,
  ITEMS,
  MONSTERS,
  SKILLS,
  STATUS_LABEL,
  availableDefense,
  availableOffense,
  awaiting,
  physicalAccuracy,
  playerById,
  type BattleState,
  type Combatant,
  type DefenseCommand,
  type OffenseCommand,
} from '@rp/core';
import { sfx } from '../audio';
import { StageLights } from '../render/Lighting';
import { groundRamp } from '../render/materials';
import { IMPACT_AT } from '../rig/types';
import { HeroFigure, MonsterFigure, type FigureAnim } from '../scene/Figures';
import { useStore } from '../store';

const OFF_LABEL: Record<OffenseCommand, { name: string; icon: string; hint: string }> = {
  attack: { name: 'Attack', icon: '⚔️', hint: 'Reliable hit. SP-based accuracy.' },
  strike: { name: 'Strike', icon: '💥', hint: 'Huge damage, but a Counter reflects it!' },
  magic: { name: 'Magic', icon: '✨', hint: 'Always hits. Weak vs Magic Defend.' },
  skill: { name: 'Skill', icon: '🌟', hint: 'Class skill. Fixed chance, unblockable.' },
};
const DEF_LABEL: Record<DefenseCommand, { name: string; icon: string; hint: string }> = {
  defend: { name: 'Defend', icon: '🛡️', hint: 'Best against Attack.' },
  counter: { name: 'Counter', icon: '🔄', hint: 'Reflects a Strike. Risky otherwise.' },
  magicDefend: { name: 'M.Defend', icon: '🔮', hint: 'Best against Magic.' },
  giveUp: { name: 'Give Up', icon: '🏳️', hint: 'Always escapes, but costs you.' },
};

export function useShownBattle(): BattleState | undefined {
  const shown = useStore((s) => s.shown);
  const presBattle = useStore((s) => s.pres.battle);
  if (!shown) return undefined;
  const live = shown.battles.find((b) => b.id === shown.activeBattle);
  return presBattle ?? (shown.phase === 'battle' ? live : undefined);
}

export function BattleOverlay() {
  const shown = useStore((s) => s.shown)!;
  const pres = useStore((s) => s.pres);
  const busy = useStore((s) => s.busy);
  const live = shown.battles.find((b) => b.id === shown.activeBattle);
  const battle = useShownBattle();
  if (!battle) return null;
  const canAct = !busy && !!live && live.id === battle.id && shown.phase === 'battle';
  return (
    <div className={`battle-overlay ${battle.kind}`}>
      <BattleHeader battle={battle} />
      <Fighter c={battle.a} side="a" battle={battle} />
      <Fighter c={battle.b} side="b" battle={battle} />
      <FxLayer />
      {pres.reveal && <Reveal battle={battle} />}
      {pres.battleResult && (
        <div className={`battle-result ${pres.battleResult.good ? 'good' : 'bad'}`}>
          <h2>{pres.battleResult.good ? 'VICTORY!' : `${pres.battleResult.winnerName} wins!`}</h2>
          <p>{pres.battleResult.text}</p>
        </div>
      )}
      {canAct && live && <BattleControls battle={live} />}
    </div>
  );
}

function BattleHeader({ battle }: { battle: BattleState }) {
  const first = battle.first ? battle[battle.first].name : null;
  return (
    <div className="battle-head">
      <span className="pill">{battle.kind === 'boss' ? '👑 BOSS BATTLE' : battle.kind === 'pvp' ? '⚔️ RIVAL DUEL' : '🐾 MONSTER BATTLE'}</span>
      <span className="pill">Round {battle.round}</span>
      {first && <span className="pill gold">FIRST: {first}</span>}
      {battle.phase === 'command' && <span className="pill">{battle[battle.attacker].name} attacks</span>}
    </div>
  );
}

function animFor(side: 'a' | 'b', battle: BattleState, fxs: ReturnType<typeof useStore.getState>['pres']['fx'], result: boolean): FigureAnim {
  const now = performance.now();
  const me = battle[side];
  const r = fxs.length ? battle.history.at(-1) : undefined;
  if (!r) {
    if (me.hp <= 0) return { kind: 'ko', t0: now - 5000 };
    if (result) return { kind: 'victory', t0: 0 };
    return { kind: 'idle', t0: 0 };
  }
  const impact = now + IMPACT_AT[r.offense] * 1000;
  if (r.attacker === side) {
    if (r.damageToAttacker) return { kind: me.hp <= 0 ? 'ko' : 'hitHeavy', t0: impact + 60, pre: r.offense };
    return { kind: r.offense, t0: now };
  }
  if (r.gaveUp) return { kind: 'giveUp', t0: now };
  if (r.damageToAttacker) return { kind: 'counter', t0: impact - 500 };
  if (r.damageToDefender > 0) {
    const heavy = r.offense === 'strike' || r.damageToDefender > me.maxHp * 0.3;
    return { kind: me.hp <= 0 ? 'ko' : heavy ? 'hitHeavy' : 'hit', t0: impact, pre: r.defense };
  }
  if (r.offense === 'skill') return { kind: r.defense, t0: now };
  return { kind: r.defense === 'defend' || r.defense === 'magicDefend' ? r.defense : 'dodge', t0: r.defense === 'defend' || r.defense === 'magicDefend' ? now : impact - 150, pre: r.defense };
}

const BACKDROP: Record<BattleState['kind'], [string, string, string]> = {
  monster: ['#ffe8b0', '#ff9d6c', '#6b3fa0'],
  boss: ['#ffb36b', '#b3261e', '#1d0b1f'],
  pvp: ['#d0f0ff', '#6bb7ff', '#2a1b6d'],
};

const backdropVertex = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const backdropFragment = `
uniform vec3 inner;
uniform vec3 middle;
uniform vec3 outer;
uniform float aspect;
varying vec2 vUv;
void main() {
  vec2 p = (vUv - vec2(0.5, 0.4)) * vec2(aspect, 1.0);
  float d = length(p) / length(vec2(aspect * 0.5, 0.6));
  vec3 c = mix(inner, middle, smoothstep(0.0, 0.45, d));
  c = mix(c, outer, smoothstep(0.45, 1.0, d));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function Backdrop({ kind }: { kind: BattleState['kind'] }) {
  const size = useThree((s) => s.size);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: backdropVertex,
        fragmentShader: backdropFragment,
        uniforms: { inner: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, outer: { value: new THREE.Color() }, aspect: { value: 1 } },
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  const [inner, middle, outer] = BACKDROP[kind];
  material.uniforms.inner.value.set(inner);
  material.uniforms.middle.value.set(middle);
  material.uniforms.outer.value.set(outer);
  material.uniforms.aspect.value = size.width / Math.max(1, size.height);
  return (
    <mesh material={material} renderOrder={-1000} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

const STAGE_TOP = 0.08;
const STAGE_BOTTOM = 0.26;

function BattleCamera() {
  const ref = useRef<THREE.PerspectiveCamera>(null!);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const c = ref.current;
    const band = size.height * (1 - STAGE_TOP - STAGE_BOTTOM);
    c.aspect = size.width / band;
    c.setViewOffset(size.width, band, 0, -size.height * STAGE_TOP, size.width, size.height);
    c.lookAt(0, 0.75, 0);
    c.updateProjectionMatrix();
  }, [size]);
  return <PerspectiveCamera ref={ref} makeDefault manual position={[0, 2.1, 6.4]} fov={34} near={0.5} far={60} />;
}

export function BattleScene({ battle }: { battle: BattleState }) {
  const fx = useStore((s) => s.pres.fx);
  const result = useStore((s) => !!s.pres.battleResult);
  const shown = useStore((s) => s.shown)!;
  const animA = useMemo(() => animFor('a', battle, fx, result), [fx, result, battle.a.hp, battle.history.length]);
  const animB = useMemo(() => animFor('b', battle, fx, result), [fx, result, battle.b.hp, battle.history.length]);
  const figure = (c: Combatant, anim: FigureAnim, facing: number) => {
    if (c.kind === 'player') {
      const p = playerById(shown, c.id)!;
      return <HeroFigure classId={p.classId} color={p.color} variant={shown.players.indexOf(p)} equipment={p.equipment} anim={anim} facing={facing} scale={1.3} />;
    }
    const m = MONSTERS[c.id];
    return <MonsterFigure monster={m} anim={anim} facing={facing} scale={m.category === 'boss' ? 1.15 : 1.5} />;
  };
  return (
    <group>
      <BattleCamera />
      <Backdrop kind={battle.kind} />
      <StageLights half={4} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[3.0, 48]} />
        <meshToonMaterial color={battle.kind === 'boss' ? '#5d2e2e' : '#7fbf6a'} gradientMap={groundRamp} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[2.85, 3.0, 48]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.4} />
      </mesh>
      <group position={[-1.35, 0, 0]} rotation={[0, 0.9, 0]}>
        {figure(battle.a, animA, 1)}
      </group>
      <group position={[1.35, 0, 0]} rotation={[0, -0.9, 0]}>
        {figure(battle.b, animB, -1)}
      </group>
    </group>
  );
}

function Fighter({ c, side, battle }: { c: Combatant; side: 'a' | 'b'; battle: BattleState }) {
  const pct = Math.max(0, (c.hp / c.maxHp) * 100);
  const isAtk = battle.phase === 'command' && battle.attacker === side;
  return (
    <div className={`fighter ${side} ${isAtk ? 'attacking' : ''}`}>
      <div className="fighter-name">
        {c.name} <span className="muted">Lv {c.level}</span>
      </div>
      <div className="hp-bar big">
        <div className={pct < 30 ? 'low' : ''} style={{ width: `${pct}%` }} />
        <span>
          {c.hp} / {c.maxHp}
        </span>
      </div>
      <div className="fighter-stats">
        AT {c.stats.at} · DF {c.stats.df} · MG {c.stats.mg} · SP {c.stats.sp}
      </div>
      <div className="fighter-tags">
        {c.statuses.map((s) => (
          <span key={s.id} className={`status ${s.id}`}>
            {STATUS_LABEL[s.id]} {s.turns}
          </span>
        ))}
        {c.prof > 1 && <span className="status prof">Proficient ×{BATTLE_RULES.proficiency}</span>}
        {c.offenseMagic && <span className="status">{c.offenseMagic === '__innate' ? '✨ Innate magic' : `${ITEMS[c.offenseMagic].icon} ${ITEMS[c.offenseMagic].name}`}</span>}
        {c.defenseMagic && c.defenseMagic !== '__innate' && <span className="status">{ITEMS[c.defenseMagic].icon} {ITEMS[c.defenseMagic].name}</span>}
      </div>
    </div>
  );
}

function FxLayer() {
  const fx = useStore((s) => s.pres.fx);
  const battle = useShownBattle();
  const last = fx.length ? battle?.history.at(-1) : undefined;
  const delay = last ? IMPACT_AT[last.offense] : 0;
  return (
    <div className="fx-layer">
      {fx.map((f, i) => (
        <div key={f.id} className={`fx fx-${f.kind} side-${f.side}`} style={{ animationDelay: `${delay + i * 0.15}s` }}>
          {f.text && <div className="fx-text">{f.text}</div>}
          {f.amount !== undefined && <div className="fx-num">{f.kind === 'heal' ? '+' : '-'}{f.amount}</div>}
        </div>
      ))}
      {fx.some((f) => f.kind === 'hit' || f.kind === 'counter' || f.kind === 'magic') && <div key={fx[0]?.id} className="screen-flash" style={{ animationDelay: `${delay}s` }} />}
    </div>
  );
}

function Reveal({ battle }: { battle: BattleState }) {
  const r = useStore((s) => s.pres.reveal)!;
  const atk = battle[r.attacker];
  const def = battle[r.attacker === 'a' ? 'b' : 'a'];
  const o = OFF_LABEL[r.offense as OffenseCommand];
  const d = DEF_LABEL[r.defense as DefenseCommand];
  return (
    <div className="reveal">
      <div className="reveal-card off">
        <small>{atk.name}</small>
        <div className="big-icon">{o.icon}</div>
        <b>{o.name}</b>
      </div>
      <div className="vs">VS</div>
      <div className="reveal-card def">
        <small>{def.name}</small>
        <div className="big-icon">{d.icon}</div>
        <b>{d.name}</b>
      </div>
    </div>
  );
}

function BattleControls({ battle }: { battle: BattleState }) {
  const shown = useStore((s) => s.shown)!;
  const dispatch = useStore((s) => s.dispatch);
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const needs = awaiting(shown).filter((a) => playerById(shown, a.playerId)?.control === 'human');
  const need = needs[0];
  const bothHuman = battle.kind === 'pvp' && playerById(shown, battle.a.id)?.control === 'human' && playerById(shown, battle.b.id)?.control === 'human';

  useEffect(() => {
    if (!need) return;
    const onKey = (e: KeyboardEvent) => {
      if (bothHuman && readyFor !== need.playerId) return;
      const n = Number(e.key);
      if (!(n >= 1 && n <= 4)) return;
      if (need.kind === 'card' && n <= 2) dispatch(need.playerId, { type: 'PICK_CARD', index: n - 1 });
      if (need.kind === 'offense') {
        const me = battle[battle.attacker];
        const cmd = availableOffense(me)[n - 1];
        if (cmd) dispatch(need.playerId, { type: 'OFFENSE', command: cmd });
      }
      if (need.kind === 'defense') {
        const me = battle[battle.attacker === 'a' ? 'b' : 'a'];
        const cmd = availableDefense(me, battle)[n - 1];
        if (cmd) dispatch(need.playerId, { type: 'DEFENSE', command: cmd });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [need?.playerId, need?.kind, battle, readyFor]);

  if (!need) {
    const waitingOn = awaiting(shown)[0];
    return <div className="battle-controls waiting">{waitingOn ? `${playerById(shown, waitingOn.playerId)?.name} is choosing…` : '…'}</div>;
  }
  const player = playerById(shown, need.playerId)!;

  if (bothHuman && readyFor !== need.playerId && need.kind !== 'card') {
    return (
      <div className="handoff">
        <h2 style={{ color: player.color }}>Pass to {player.name}</h2>
        <p>Your rival must look away. Commands are secret!</p>
        <button className="btn big primary" onClick={() => (sfx.click(), setReadyFor(need.playerId))}>
          I'm {player.name}, show my commands
        </button>
      </div>
    );
  }

  if (need.kind === 'card') {
    return (
      <div className="battle-controls">
        <h3>{player.name}, pick a card! Whoever draws FIRST attacks first.</h3>
        <div className="cards">
          {[0, 1].map((i) => (
            <button key={i} className="init-card" onClick={() => (sfx.card(), dispatch(player.id, { type: 'PICK_CARD', index: i }))}>
              <span>?</span>
              <kbd>{i + 1}</kbd>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (need.kind === 'offense') {
    const me = battle[battle.attacker];
    const foe = battle[battle.attacker === 'a' ? 'b' : 'a'];
    const opts = availableOffense(me);
    const acc = physicalAccuracy(me.stats.sp, foe.stats.sp);
    return (
      <div className="battle-controls">
        <h3>
          <span style={{ color: player.color }}>{player.name}</span> attacks! <span className="muted small">Hit chance {acc}%</span>
        </h3>
        <div className="cmds">
          {(['attack', 'strike', 'magic', 'skill'] as OffenseCommand[]).map((cmd) => {
            const ok = opts.includes(cmd);
            const extra = cmd === 'skill' && me.skill ? `${SKILLS[me.skill].name} (${SKILLS[me.skill].chance}%)` : cmd === 'magic' && me.offenseMagic ? (me.offenseMagic === '__innate' ? 'Innate' : ITEMS[me.offenseMagic].name) : '';
            return (
              <button key={cmd} disabled={!ok} className={`cmd off ${cmd}`} onClick={() => (sfx.click(), setReadyFor(null), dispatch(player.id, { type: 'OFFENSE', command: cmd }))}>
                <kbd>{opts.indexOf(cmd) + 1 || '-'}</kbd>
                <span className="cmd-icon">{OFF_LABEL[cmd].icon}</span>
                <b>{OFF_LABEL[cmd].name}</b>
                <small>{extra || OFF_LABEL[cmd].hint}</small>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const me = battle[battle.attacker === 'a' ? 'b' : 'a'];
  const opts = availableDefense(me, battle);
  return (
    <div className="battle-controls">
      <h3>
        <span style={{ color: player.color }}>{player.name}</span> defends! <span className="muted small">Guess what {battle[battle.attacker].name} will do…</span>
      </h3>
      <div className="cmds">
        {(['defend', 'counter', 'magicDefend', 'giveUp'] as DefenseCommand[]).map((cmd) => (
          <button key={cmd} disabled={!opts.includes(cmd)} className={`cmd def ${cmd}`} onClick={() => (sfx.click(), setReadyFor(null), dispatch(player.id, { type: 'DEFENSE', command: cmd }))}>
            <kbd>{opts.indexOf(cmd) + 1 || '-'}</kbd>
            <span className="cmd-icon">{DEF_LABEL[cmd].icon}</span>
            <b>{DEF_LABEL[cmd].name}</b>
            <small>{cmd === 'giveUp' && battle.kind === 'boss' ? 'Not against bosses!' : DEF_LABEL[cmd].hint}</small>
          </button>
        ))}
      </div>
    </div>
  );
}
