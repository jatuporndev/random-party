import { useEffect, useRef, useState } from 'react';
import { CLASSES, CLASS_ORDER, ITEMS, MONSTERS, PLAYER_COLORS, type Equipment, type ItemSlot, type MonsterDef } from '@rp/core';
import { sfx } from '../audio';
import { groundRamp } from '../render/materials';
import { PreviewCamera, PreviewView } from '../render/Stage';
import type { RigController } from '../rig/controller';
import { RigFigure } from '../rig/RigFigure';
import { CLIP_NAMES } from '../rig/types';
import { startingEquipment } from '../rig/gear';
import { heroRig, monsterRig, type FigureAnim } from '../scene/Figures';

const GEAR = Object.values(ITEMS).filter((it) => it.kind === 'weapon' || it.kind === 'shield' || it.kind === 'armor');
import { className, classTagline, itemName, lang, monsterName, skillDesc, skillName, useT } from '../i18n';
import { useStore } from '../store';
import { Icon } from './Icon';
import { StatBars } from './Menus';

type Entry = { kind: 'hero'; id: string } | { kind: 'monster'; id: string };

function PoseControls({ rig, clip }: { rig: React.RefObject<RigController>; clip: string }) {
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(1);
  useEffect(() => {
    const id = setInterval(() => {
      const c = rig.current;
      if (!c) return;
      setDur(c.duration);
      setT(c.time % c.duration);
    }, 60);
    return () => clearInterval(id);
  }, [rig]);
  useEffect(() => {
    rig.current?.setTimeScale(speed);
  }, [rig, speed, clip]);
  useEffect(() => {
    if (rig.current) rig.current.paused = paused;
  }, [rig, paused, clip]);
  const step = (d: number) => {
    setPaused(true);
    const c = rig.current;
    if (!c) return;
    c.paused = true;
    c.seek((c.time % c.duration) + d);
  };
  return (
    <div className="row pose-room">
      {[1, 0.25].map((k) => (
        <button key={k} className={`chip ${speed === k ? 'on' : ''}`} onClick={() => setSpeed(k)}>
          {k}×
        </button>
      ))}
      <button className="chip" onClick={() => setPaused(!paused)}>
        <Icon name={paused ? 'play' : 'pause'} size={16} />
      </button>
      <button className="chip" onClick={() => step(-1 / 30)}>
        −1f
      </button>
      <button className="chip" onClick={() => step(1 / 30)}>
        +1f
      </button>
      <input
        type="range"
        min={0}
        max={dur}
        step={1 / 60}
        value={t}
        onChange={(e) => {
          setPaused(true);
          const c = rig.current;
          if (!c) return;
          c.paused = true;
          c.seek(Number(e.target.value));
        }}
      />
      <span className="muted small">
        {t.toFixed(2)}s / {dur.toFixed(2)}s
      </span>
    </div>
  );
}

export function Gallery() {
  const t = useT();
  const set = useStore((s) => s.set);
  const [sel, setSel] = useState<Entry>({ kind: 'hero', id: 'warrior' });
  const [anim, setAnim] = useState<FigureAnim>({ kind: 'idle', t0: 0 });
  const [turn, setTurn] = useState(0);
  const monsters = Object.values(MONSTERS);
  const pick = (e: Entry) => {
    sfx.click();
    setSel(e);
    setGear({});
    setAnim({ kind: 'idle', t0: 0 });
  };
  const m: MonsterDef | undefined = sel.kind === 'monster' ? MONSTERS[sel.id] : undefined;
  const c = sel.kind === 'hero' ? CLASSES[sel.id] : undefined;
  const boss = m?.category === 'boss';
  const rigRef = useRef<RigController>(null);
  const [gear, setGear] = useState<Equipment>({});
  const rig = sel.kind === 'hero' ? heroRig(sel.id, PLAYER_COLORS[0], 0, { ...startingEquipment(sel.id), ...gear }) : monsterRig(m!);
  return (
    <div className="gallery-screen">
      <header className="setup-head">
        <button className="btn" onClick={() => set({ screen: 'menu' })}>
          <Icon name="back" size={18} /> {t('gallery.back')}
        </button>
        <h2>{t('gallery.title')}</h2>
      </header>
      <div className="gallery-body">
        <div className="gallery-list">
          <h4><Icon name="human" size={16} /></h4>
          {CLASS_ORDER.map((id) => (
            <button key={id} className={`glist ${sel.id === id ? 'on' : ''}`} onClick={() => pick({ kind: 'hero', id })}>
              {className(id)}
            </button>
          ))}
          <h4><Icon name="paw" size={16} /></h4>
          {monsters.map((x) => (
            <button key={x.id} className={`glist ${sel.id === x.id ? 'on' : ''}`} onClick={() => pick({ kind: 'monster', id: x.id })}>
              {monsterName(x.id)} <small className="muted">{t('common.lv', { n: x.level })}</small>
            </button>
          ))}
        </div>
        <div className="gallery-stage">
          <PreviewView className="gallery-view" light={[3, 6, 4]}>
            <PreviewCamera key={boss ? 'boss' : 'unit'} position={[0, boss ? 2.4 : 1.4, boss ? 8 : 4.2]} fov={32} target={[0, boss ? 1.1 : 0.6, 0]} />
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[2.2, 40]} />
              <meshToonMaterial color="#8fd16a" gradientMap={groundRamp} />
            </mesh>
            <group rotation={[0, (turn * Math.PI) / 4, 0]}>
              <RigFigure key={sel.id} ref={rigRef} kind={rig} anim={anim} scale={sel.kind === 'hero' ? 1.4 : m!.look.scale * (boss ? 1 : 1.5)} />
            </group>
          </PreviewView>
          <div className="gallery-controls">
            {sel.kind === 'hero' && (
              <div className="row">
                {GEAR.map((it) => (
                  <button key={it.id} className={`chip ${(gear[it.kind as ItemSlot] ?? startingEquipment(sel.id)[it.kind as ItemSlot]) === it.id ? 'on' : ''}`} onClick={() => setGear((g) => ({ ...g, [it.kind]: it.id }))}>
                    {itemName(it.id)}
                  </button>
                ))}
              </div>
            )}
            <div className="row">
              {CLIP_NAMES.map((a) => (
                <button key={a} className={`chip ${anim.kind === a ? 'on' : ''}`} onClick={() => setAnim({ kind: a, t0: performance.now() })}>
                  {a}
                </button>
              ))}
            </div>
            {rig && <PoseControls rig={rigRef} clip={`${sel.id}:${anim.kind}:${anim.t0}`} />}
            <div className="row">
              <button className="btn sm" onClick={() => setTurn(turn - 1)}>
                ⟲ Rotate
              </button>
              <span className="muted small">Direction {['S', 'SW', 'W', 'NW', 'N', 'NE', 'E', 'SE'][((turn % 8) + 8) % 8]}</span>
              <button className="btn sm" onClick={() => setTurn(turn + 1)}>
                Rotate ⟳
              </button>
            </div>
          </div>
        </div>
        <div className="gallery-info panel">
          {c && (
            <>
              <h2 style={{ color: c.color }}>{className(c.id)}</h2>
              <p className="muted">{classTagline(c.id)}</p>
              <StatBars stats={c.base} />
              <p>
                <b>{skillName(c.skill)}:</b> {skillDesc(c.skill)}
              </p>
            </>
          )}
          {m && (
            <>
              <h2>{monsterName(m.id)}</h2>
              <p className="muted">
                {t('common.lv', { n: m.level })}
              </p>
              {lang() === 'en' && <p>{m.flavor}</p>}
              <StatBars stats={m.stats} />
              {m.skill && (
                <p>
                  <b>{skillName(m.skill)}:</b> {skillDesc(m.skill)}
                </p>
              )}
              <p className="small">
                <Icon name="level" size={14} /> {m.exp} EXP · <Icon name="gold" size={14} /> {m.gold}G
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
