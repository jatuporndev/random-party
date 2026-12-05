import { Html, PerspectiveCamera } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { TABLE_FOG } from '../render/Tabletop';
import {
  BATTLE_RULES,
  MAPS,
  MONSTERS,
  SKILLS,
  availableDefense,
  availableOffense,
  awaiting,
  physicalAccuracy,
  playerById,
  type BattleState,
  type Combatant,
  type DefenseCommand,
  type OffenseCommand,
  type Region,
} from '@rp/core';
import { sfx } from '../audio';
import { useShownBattle } from './battleState';
import { StageLights } from '../render/Lighting';
import { Arena } from '../fx/Arena';
import { camFx } from '../fx/bus';
import { choreograph, type Slot } from '../fx/choreo';
import { FxStage } from '../fx/FxStage';
import { timeline } from '../present/timeline';
import type { RigController } from '../rig/controller';
import { IMPACT_AT } from '../rig/types';
import { HeroFigure, MonsterFigure, type FigureAnim } from '../scene/Figures';
import { fighterName, itemName, skillName, statusName, t, useT } from '../i18n';
import { useStore } from '../store';
import { Icon, ItemIcon } from './Icon';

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
      {pres.reveal && <Reveal battle={battle} />}
      {pres.flip && <CardFlip flip={pres.flip} />}
      {pres.battleResult && (
        <div className={`battle-result ${pres.battleResult.good ? 'good' : 'bad'}`}>
          <h2>{pres.battleResult.good ? t('battle.victory') : t('battle.wins', { name: pres.battleResult.winnerName })}</h2>
          <p>{pres.battleResult.text}</p>
        </div>
      )}
      {canAct && live && <BattleControls battle={live} />}
    </div>
  );
}

function BattleHeader({ battle }: { battle: BattleState }) {
  const t = useT();
  const first = battle.first ? fighterName(battle[battle.first]) : null;
  return (
    <div className="battle-head">
      <div className="battle-kind">
        <Icon name={battle.kind === 'boss' ? 'crown' : battle.kind === 'pvp' ? 'duel' : 'paw'} size={22} />
        {t(battle.kind === 'boss' ? 'battle.boss' : battle.kind === 'pvp' ? 'battle.pvp' : 'battle.monster')}
      </div>
      <div className="battle-sub">
        <span>{t('battle.round', { n: battle.round })}</span>
        {first && <span>{t('battle.first', { name: first })}</span>}
        {battle.phase === 'command' && <span className="hot">{t('battle.attacks', { name: fighterName(battle[battle.attacker]) })}</span>}
      </div>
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

const backdropVertex = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 1.0, 1.0);
}`;

const backdropFragment = `
uniform vec3 top;
uniform vec3 middle;
uniform vec3 horizon;
varying vec2 vUv;
void main() {
  float y = vUv.y;
  vec3 c = mix(horizon, middle, smoothstep(0.35, 0.7, y));
  c = mix(c, top, smoothstep(0.7, 1.0, y));
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function Backdrop({ sky, fog }: { sky: [string, string, string]; fog: string }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: backdropVertex,
        fragmentShader: backdropFragment,
        uniforms: { top: { value: new THREE.Color() }, middle: { value: new THREE.Color() }, horizon: { value: new THREE.Color() } },
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  material.uniforms.top.value.set(sky[2]);
  material.uniforms.middle.value.set(sky[1]);
  material.uniforms.horizon.value.set(fog);
  return (
    <mesh material={material} renderOrder={-1000} frustumCulled={false}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

const STAGE_TOP = 0.08;
const STAGE_BOTTOM = 0.26;
const BASE_POS = new THREE.Vector3(0, 2.2, 6.6);
const _look = new THREE.Vector3();

function BattleCamera() {
  const ref = useRef<THREE.PerspectiveCamera>(null!);
  const size = useThree((s) => s.size);
  const cur = useRef({ focus: 0, zoom: 0, intro: 1 });
  useLayoutEffect(() => {
    const c = ref.current;
    const band = size.height * (1 - STAGE_TOP - STAGE_BOTTOM);
    c.aspect = size.width / band;
    c.setViewOffset(size.width, band, 0, -size.height * STAGE_TOP, size.width, size.height);
    c.updateProjectionMatrix();
  }, [size]);
  useFrame(({ clock }, delta) => {
    const c = ref.current;
    const dt = Math.min(delta, 0.05);
    const k = 1 - Math.exp(-dt * 5);
    const s = cur.current;
    s.focus += (camFx.focus - s.focus) * k;
    s.zoom += (camFx.zoom - s.zoom) * k;
    s.intro = Math.max(0, s.intro - dt * 1.1);
    const intro = s.intro * s.intro;
    const reduce = useStore.getState().settings.reduceMotion;
    const tr = reduce ? 0 : camFx.trauma * camFx.trauma;
    camFx.trauma = Math.max(0, camFx.trauma - dt * 2.5);
    const t = clock.elapsedTime * 38;
    c.position.set(BASE_POS.x + s.focus * 0.8 + Math.sin(t) * tr * 0.18, BASE_POS.y - s.zoom * 0.35 + intro * 1.6 + Math.sin(t * 1.3 + 1) * tr * 0.14, BASE_POS.z - s.zoom * 1.6 + intro * 3);
    c.lookAt(_look.set(s.focus * 0.6, 0.8 - s.zoom * 0.05, 0));
    c.rotateZ(Math.sin(t * 0.7 + 2) * tr * 0.03);
  });
  return <PerspectiveCamera ref={ref} makeDefault manual position={BASE_POS.toArray()} fov={34} near={0.3} far={80} />;
}

function bboxOf(ctl: RigController | null, fallback: THREE.Vector3) {
  const box = new THREE.Box3();
  if (!ctl) return box.setFromCenterAndSize(fallback.clone().setY(0.6), new THREE.Vector3(0.8, 1.2, 0.8));
  ctl.rig.root.updateMatrixWorld(true);
  box.setFromObject(ctl.rig.root);
  return box;
}

function makeSlot(ctl: () => RigController | null, home: THREE.Vector3): Slot {
  return {
    center: () => {
      const b = bboxOf(ctl(), home);
      return b.getCenter(new THREE.Vector3()).setY(Math.min(1.1, b.min.y + (b.max.y - b.min.y) * 0.55));
    },
    top: () => {
      const b = bboxOf(ctl(), home);
      return b.getCenter(new THREE.Vector3()).setY(b.max.y + 0.15);
    },
    hand: () => {
      const c = ctl();
      if (!c) return home.clone().setY(0.8);
      const j = c.rig.joints.handL ?? c.rig.glow ?? c.rig.joints.head ?? c.rig.root;
      return j.getWorldPosition(new THREE.Vector3());
    },
    feet: () => {
      const c = ctl();
      return c ? c.rig.joints.body.getWorldPosition(new THREE.Vector3()).setY(0.05) : home.clone();
    },
  };
}

const STAT_ICON = { at: 'attack', df: 'defend', mg: 'magic', sp: 'fast' } as const;

const HOME = { a: new THREE.Vector3(-1.35, 0, 0), b: new THREE.Vector3(1.35, 0, 0) };

function Entrant({ side, children }: { side: 'a' | 'b'; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null!);
  const t = useRef(0);
  const dir = side === 'a' ? -1 : 1;
  useFrame((_, delta) => {
    t.current = Math.min(1, t.current + (Math.min(delta, 0.05) * timeline.rate) / 0.85);
    const k = 1 - Math.pow(1 - t.current, 3);
    ref.current.position.set(HOME[side].x + dir * 3.2 * (1 - k), 0, 0);
  });
  return (
    <group ref={ref} position={[HOME[side].x + dir * 3.2, 0, 0]} rotation={[0, side === 'a' ? 0.9 : -0.9, 0]}>
      {children}
    </group>
  );
}

export function BattleScene({ battle }: { battle: BattleState }) {
  const fx = useStore((s) => s.pres.fx);
  const result = useStore((s) => !!s.pres.battleResult);
  const shown = useStore((s) => s.shown)!;
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    camFx.focus = 0;
    camFx.zoom = 0;
    camFx.trauma = 0;
    void timeline.wait(850).then(() => setEntered(true));
  }, [battle.id]);
  const animA = useMemo(() => (entered ? animFor('a', battle, fx, result) : { kind: 'walk' as const, t0: 0 }), [entered, fx, result, battle.a.hp, battle.history.length]);
  const animB = useMemo(() => (entered ? animFor('b', battle, fx, result) : { kind: 'walk' as const, t0: 0 }), [entered, fx, result, battle.b.hp, battle.history.length]);
  const refs = useRef<Record<'a' | 'b', RigController | null>>({ a: null, b: null });
  const slots = useMemo(() => ({ a: makeSlot(() => refs.current.a, HOME.a), b: makeSlot(() => refs.current.b, HOME.b) }), []);
  const fxId = fx[0]?.id;
  useEffect(() => {
    if (fxId === undefined) return;
    const r = battle.history.at(-1);
    if (!r) return;
    let live = true;
    choreograph(r, battle, slots, () => live, useStore.getState().settings.reduceMotion);
    return () => {
      live = false;
    };
  }, [fxId]);
  const region: Region = battle.kind === 'boss' ? 'volcano' : (MAPS[shown.settings.mapId]?.spaces[battle.spaceId]?.region ?? 'grassland');
  const figure = (side: 'a' | 'b', c: Combatant, anim: FigureAnim) => {
    const ref = (x: RigController | null) => (refs.current[side] = x);
    if (c.kind === 'player') {
      const p = playerById(shown, c.id)!;
      return <HeroFigure ref={ref} classId={p.classId} color={p.color} variant={shown.players.indexOf(p)} equipment={p.equipment} anim={anim} scale={1.3} />;
    }
    const m = MONSTERS[c.id];
    return <MonsterFigure ref={ref} monster={m} anim={anim} scale={m.category === 'boss' ? 1.15 : 1.5} />;
  };
  return (
    <group>
      <BattleCamera key={battle.id} />
      <Backdrop sky={[TABLE_FOG, '#2e1f14', '#0c0806']} fog="#3d2a1b" />
      <StageLights half={4} />
      <Arena region={region} seed={battle.spaceId} />
      {(['a', 'b'] as const).map((side) => (
        <Html key={side} position={[HOME[side].x, -0.05, 1.1]} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <Fighter c={battle[side]} side={side} battle={battle} />
        </Html>
      ))}
      <Entrant side="a">{figure('a', battle.a, animA)}</Entrant>
      <Entrant side="b">{figure('b', battle.b, animB)}</Entrant>
      <FxStage />
    </group>
  );
}

function Fighter({ c, side, battle }: { c: Combatant; side: 'a' | 'b'; battle: BattleState }) {
  const pct = Math.max(0, (c.hp / c.maxHp) * 100);
  const isAtk = battle.phase === 'command' && battle.attacker === side;
  const t = useT();
  return (
    <div className={`fighter ${side} ${isAtk ? 'attacking' : ''}`}>
      <div className="fighter-name">
        <span className="fighter-lv">{c.level}</span>
        {fighterName(c)}
        {isAtk && <Icon name="strike" size={16} />}
      </div>
      <div className="bar hp">
        <i className={pct < 30 ? 'low' : ''} style={{ width: `${pct}%` }} />
        <span>
          {c.hp} / {c.maxHp}
        </span>
      </div>
      <div className="fighter-stats">
        {(['at', 'df', 'mg', 'sp'] as const).map((k) => (
          <span key={k} title={t(`stat.${k}`)}>
            <Icon name={STAT_ICON[k]} size={15} />
            {c.stats[k]}
          </span>
        ))}
      </div>
      <div className="fighter-tags">
        {c.statuses.map((s) => (
          <span key={s.id} className={`tag ${s.id}`}>
            <Icon name={s.id} size={14} /> {statusName(s.id)} {s.turns}
          </span>
        ))}
        {c.prof > 1 && <span className="tag prof">{t('battle.proficient', { n: BATTLE_RULES.proficiency })}</span>}
        {c.offenseMagic && (
          <span className="tag">
            {c.offenseMagic === '__innate' ? <Icon name="magic" size={14} /> : <ItemIcon id={c.offenseMagic} size={14} />} {c.offenseMagic === '__innate' ? t('battle.innate') : itemName(c.offenseMagic)}
          </span>
        )}
        {c.defenseMagic && c.defenseMagic !== '__innate' && (
          <span className="tag">
            <ItemIcon id={c.defenseMagic} size={14} /> {itemName(c.defenseMagic)}
          </span>
        )}
      </div>
    </div>
  );
}

function CardBack({ n }: { n?: number }) {
  return (
    <span className="card-back">
      <span className="card-back-art">
        <Icon name="sparkle" size={46} />
      </span>
      {n !== undefined && <kbd>{n}</kbd>}
    </span>
  );
}

function CardFlip({ flip }: { flip: { first: 'a' | 'b'; picked: number; name: string } }) {
  return (
    <div className="card-flip">
      <div className="flip-pair">
        {[0, 1].map((i) => {
          const win = i === flip.picked ? flip.first === 'a' : flip.first !== 'a';
          return (
            <div key={i} className={`flip-card ${i === flip.picked ? 'picked' : ''}`} style={{ animationDelay: `${i === flip.picked ? 0.05 : 0.35}s` }}>
              <div className="flip-face back">
                <CardBack />
              </div>
              <div className={`flip-face front ${win ? 'first' : 'second'}`}>
                <Icon name={win ? 'strike' : 'defend'} size={54} />
                <b>{win ? t('battle.firstCard') : t('battle.secondCard')}</b>
              </div>
            </div>
          );
        })}
      </div>
      <h2 className="flip-title title-gold">{t('battle.goesFirst', { name: flip.name })}</h2>
    </div>
  );
}

function Reveal({ battle }: { battle: BattleState }) {
  const r = useStore((s) => s.pres.reveal)!;
  const t = useT();
  const plate = (side: 'a' | 'b') => {
    const off = side === r.attacker;
    const cmd = off ? r.offense : r.defense;
    return (
      <div key={side} className={`clash-plate ${side} ${off ? 'off' : 'def'}`}>
        <span className="clash-icon">
          <Icon name={cmd} size={40} />
        </span>
        <span className="clash-text">
          <small>{fighterName(battle[side])}</small>
          <b>{t(off ? (`off.${cmd}` as 'off.attack') : (`def.${cmd}` as 'def.defend'))}</b>
        </span>
      </div>
    );
  };
  return (
    <div className="reveal">
      {plate('a')}
      <div className="vs">VS</div>
      {plate('b')}
    </div>
  );
}

type Row = { cmd: string; ok: boolean; name: string; side: string; hint: string; go: () => void };

function CommandMenu({ title, sub, side, tone, rows }: { title: string; sub?: string; side: 'a' | 'b'; tone: 'off' | 'def'; rows: Row[] }) {
  const first = Math.max(0, rows.findIndex((r) => r.ok));
  const [cur, setCur] = useState(first);
  const curRef = useRef(cur);
  curRef.current = cur;
  const pick = (i: number) => {
    const r = rows[i];
    if (!r?.ok) {
      sfx.bad();
      return;
    }
    sfx.click();
    r.go();
  };
  useEffect(() => {
    const move = (d: number) => {
      const c = curRef.current;
      for (let k = 1; k <= rows.length; k++) {
        const n = (c + d * k + rows.length * 4) % rows.length;
        if (rows[n].ok) {
          setCur(n);
          sfx.hover();
          return;
        }
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') move(-1);
      else if (e.key === 'ArrowDown' || e.key === 's') move(1);
      else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        pick(curRef.current);
      } else {
        const n = Number(e.key);
        if (n >= 1 && n <= rows.length) pick(n - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [rows]);
  const sel = rows[cur];
  return (
    <div className={`cmd-menu ${side} ${tone}`}>
      <div className="cmd-head">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </div>
      <div className="cmd-list">
        {rows.map((r, i) => (
          <button key={r.cmd} type="button" disabled={!r.ok} className={`cmd ${r.cmd} ${i === cur ? 'cur' : ''}`} style={{ animationDelay: `${i * 0.05}s` }} onMouseEnter={() => r.ok && i !== cur && (setCur(i), sfx.hover())} onClick={() => pick(i)}>
            <kbd>{i + 1}</kbd>
            <span className="cmd-icon">
              <Icon name={r.cmd} size={26} />
            </span>
            <span className="cmd-name">{r.name}</span>
            {r.side && <span className="cmd-side">{r.side}</span>}
          </button>
        ))}
      </div>
      <p className="cmd-hint" key={sel?.cmd}>
        {sel?.hint}
      </p>
    </div>
  );
}

function BattleControls({ battle }: { battle: BattleState }) {
  const shown = useStore((s) => s.shown)!;
  const dispatch = useStore((s) => s.dispatch);
  const [readyFor, setReadyFor] = useState<string | null>(null);
  const t = useT();
  const needs = awaiting(shown).filter((a) => playerById(shown, a.playerId)?.control === 'human');
  const need = needs[0];
  const bothHuman = battle.kind === 'pvp' && playerById(shown, battle.a.id)?.control === 'human' && playerById(shown, battle.b.id)?.control === 'human';

  useEffect(() => {
    if (!need || need.kind !== 'card') return;
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n === 1 || n === 2) dispatch(need.playerId, { type: 'PICK_CARD', index: n - 1 });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [need?.playerId, need?.kind]);

  if (!need) {
    const waitingOn = awaiting(shown)[0];
    return <div className="float-hint battle-wait">{waitingOn ? t('battle.choosing', { name: playerById(shown, waitingOn.playerId)?.name ?? '' }) : '…'}</div>;
  }
  const player = playerById(shown, need.playerId)!;

  if (bothHuman && readyFor !== need.playerId && need.kind !== 'card') {
    return (
      <div className="handoff">
        <h2 className="title-gold" style={{ ['--pc' as never]: player.color }}>
          {t('battle.pass', { name: player.name })}
        </h2>
        <p>{t('battle.lookAway')}</p>
        <button className="btn primary big" onClick={() => (sfx.click(), setReadyFor(need.playerId))}>
          {t('battle.showMine', { name: player.name })}
        </button>
      </div>
    );
  }

  if (need.kind === 'card') {
    return (
      <div className="init-pick">
        <div className="cmd-head">
          <b>{t('battle.pickCard', { name: player.name })}</b>
        </div>
        <div className="init-row">
          {[0, 1].map((i) => (
            <button key={i} className="init-card" style={{ animationDelay: `${i * 0.08}s` }} onClick={() => (sfx.card(), dispatch(player.id, { type: 'PICK_CARD', index: i }))}>
              <CardBack n={i + 1} />
            </button>
          ))}
        </div>
      </div>
    );
  }

  const mySide: 'a' | 'b' = battle.a.kind === 'player' && battle.a.id === player.id ? 'a' : 'b';
  const done = () => setReadyFor(null);

  if (need.kind === 'offense') {
    const me = battle[battle.attacker];
    const foe = battle[battle.attacker === 'a' ? 'b' : 'a'];
    const opts = availableOffense(me);
    const acc = physicalAccuracy(me.stats.sp, foe.stats.sp);
    const rows: Row[] = (['attack', 'strike', 'magic', 'skill'] as OffenseCommand[]).map((cmd) => ({
      cmd,
      ok: opts.includes(cmd),
      name: t(`off.${cmd}` as 'off.attack'),
      side: cmd === 'skill' && me.skill ? `${SKILLS[me.skill].chance}%` : cmd === 'attack' || cmd === 'strike' ? `${acc}%` : '',
      hint: cmd === 'skill' && me.skill ? `${skillName(me.skill)} · ${t('hint.skill')}` : cmd === 'magic' && me.offenseMagic ? `${me.offenseMagic === '__innate' ? t('battle.innateShort') : itemName(me.offenseMagic)} · ${t('hint.magic')}` : t(`hint.${cmd}` as 'hint.attack'),
      go: () => (done(), dispatch(player.id, { type: 'OFFENSE', command: cmd })),
    }));
    return <CommandMenu key={`o${battle.history.length}`} title={t('battle.attacking', { name: player.name })} sub={t('battle.hitChance', { n: acc })} side={mySide} tone="off" rows={rows} />;
  }

  const me = battle[battle.attacker === 'a' ? 'b' : 'a'];
  const opts = availableDefense(me, battle);
  const rows: Row[] = (['defend', 'counter', 'magicDefend', 'giveUp'] as DefenseCommand[]).map((cmd) => ({
    cmd,
    ok: opts.includes(cmd),
    name: t(`def.${cmd}` as 'def.defend'),
    side: '',
    hint: cmd === 'giveUp' && battle.kind === 'boss' ? t('hint.noBossGiveUp') : t(`hint.${cmd}` as 'hint.defend'),
    go: () => (done(), dispatch(player.id, { type: 'DEFENSE', command: cmd })),
  }));
  return <CommandMenu key={`d${battle.history.length}`} title={t('battle.defending', { name: player.name })} sub={t('battle.guess', { name: fighterName(battle[battle.attacker]) })} side={mySide} tone="def" rows={rows} />;
}
