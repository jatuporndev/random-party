import { Canvas } from '@react-three/fiber';
import { useState } from 'react';
import { CLASSES, CLASS_ORDER, MONSTERS, PLAYER_COLORS, SKILLS, type MonsterDef } from '@rp/core';
import { sfx } from '../audio';
import { HeroFigure, MonsterFigure, type FigureAnim } from '../scene/Figures';
import { useStore } from '../store';
import { StatBars } from './Menus';

type Entry = { kind: 'hero'; id: string } | { kind: 'monster'; id: string };
const ANIMS: FigureAnim['kind'][] = ['idle', 'walk', 'attack', 'cast', 'defend', 'hit', 'victory', 'ko'];

export function Gallery() {
  const set = useStore((s) => s.set);
  const [sel, setSel] = useState<Entry>({ kind: 'hero', id: 'warrior' });
  const [anim, setAnim] = useState<FigureAnim>({ kind: 'idle', t0: 0 });
  const [turn, setTurn] = useState(0);
  const monsters = Object.values(MONSTERS);
  const pick = (e: Entry) => {
    sfx.click();
    setSel(e);
    setAnim({ kind: 'idle', t0: 0 });
  };
  const m: MonsterDef | undefined = sel.kind === 'monster' ? MONSTERS[sel.id] : undefined;
  const c = sel.kind === 'hero' ? CLASSES[sel.id] : undefined;
  return (
    <div className="gallery-screen">
      <header className="setup-head">
        <button className="btn" onClick={() => set({ screen: 'menu' })}>
          ← Back
        </button>
        <h2>Bestiary &amp; Hero Gallery</h2>
      </header>
      <div className="gallery-body">
        <div className="gallery-list">
          <h4>Heroes</h4>
          {CLASS_ORDER.map((id) => (
            <button key={id} className={`glist ${sel.id === id ? 'on' : ''}`} onClick={() => pick({ kind: 'hero', id })}>
              {CLASSES[id].name}
            </button>
          ))}
          <h4>Monsters</h4>
          {monsters.map((x) => (
            <button key={x.id} className={`glist ${sel.id === x.id ? 'on' : ''}`} onClick={() => pick({ kind: 'monster', id: x.id })}>
              {x.name} <small className="muted">Lv {x.level}</small>
            </button>
          ))}
        </div>
        <div className="gallery-stage">
          <Canvas key={m?.category === 'boss' ? 'boss' : 'unit'} shadows camera={{ position: [0, m?.category === 'boss' ? 2.4 : 1.4, m?.category === 'boss' ? 8 : 4.2], fov: 32 }} onCreated={({ camera }) => camera.lookAt(0, m?.category === 'boss' ? 1.1 : 0.6, 0)}>
            <hemisphereLight args={['#fff6e0', '#5f7fa8', 1.1]} />
            <directionalLight position={[3, 6, 4]} intensity={1.4} castShadow />
            <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[2.2, 40]} />
              <meshToonMaterial color="#8fd16a" />
            </mesh>
            <group rotation={[0, (turn * Math.PI) / 4, 0]}>
              {sel.kind === 'hero' ? (
                <HeroFigure classId={sel.id} color={PLAYER_COLORS[0]} anim={anim} scale={1.4} />
              ) : (
                <MonsterFigure monster={m!} anim={anim} facing={1} scale={m!.category === 'boss' ? 1 : 1.5} />
              )}
            </group>
          </Canvas>
          <div className="gallery-controls">
            <div className="row">
              {ANIMS.map((a) => (
                <button key={a} className={`chip ${anim.kind === a ? 'on' : ''}`} onClick={() => setAnim({ kind: a, t0: performance.now() })}>
                  {a}
                </button>
              ))}
            </div>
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
              <h2 style={{ color: c.color }}>{c.name}</h2>
              <p className="muted">{c.tagline}</p>
              <StatBars stats={c.base} />
              <p>
                <b>{SKILLS[c.skill].name}:</b> {SKILLS[c.skill].description}
              </p>
            </>
          )}
          {m && (
            <>
              <h2>{m.name}</h2>
              <p className="muted">
                {m.category} · Lv {m.level} · AI: {m.ai}
              </p>
              <p>{m.flavor}</p>
              <StatBars stats={m.stats} />
              {m.skill && (
                <p>
                  <b>{SKILLS[m.skill].name}:</b> {SKILLS[m.skill].description}
                </p>
              )}
              <p className="small">
                Rewards: {m.exp} EXP · {m.gold}G
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
