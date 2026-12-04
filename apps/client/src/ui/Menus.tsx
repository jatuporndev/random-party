import { useState } from 'react';
import { CLASSES, CLASS_ORDER, ITEMS, MAPS, SKILLS, PLAYER_COLORS, scoreOf, equippedStats, type PlayerState } from '@rp/core';
import { applyVolumes, playMusic, sfx, unlockAudio } from '../audio';
import { continueLocalGame, hasSave, quitLocalGame, startLocalGame } from '../host/localHost';
import { QUALITY_TIERS } from '../render/quality';
import { PreviewCamera, PreviewView, ShadowCatcher } from '../render/Stage';
import { HeroFigure } from '../scene/Figures';
import { useStore } from '../store';

export function MainMenu() {
  const set = useStore((s) => s.set);
  const [canContinue] = useState(hasSave());
  const go = (fn: () => void) => () => {
    unlockAudio();
    playMusic('menu');
    sfx.click();
    fn();
  };
  return (
    <div className="menu-screen">
      <PreviewView className="menu-hero" light={[3, 5, 4]}>
        <PreviewCamera position={[0, 1.2, 4.2]} fov={35} />
        <ShadowCatcher y={-0.6} size={10} />
        {['warrior', 'mage', 'thief', 'cleric', 'archer', 'knight'].map((c, i) => (
          <group key={c} position={[(i - 2.5) * 0.85, -0.6 + Math.abs(i - 2.5) * 0.04, -Math.abs(i - 2.5) * 0.25]} rotation={[0, (2.5 - i) * 0.12, 0]}>
            <HeroFigure classId={c} color={PLAYER_COLORS[i % 4]} variant={i} anim={{ kind: 'idle', t0: 0 }} />
          </group>
        ))}
      </PreviewView>
      <h1 className="logo">
        <span>RANDOM</span>
        <span className="logo-2">PARTY</span>
      </h1>
      <p className="tagline">Roll dice. Slay monsters. Rob your friends.</p>
      <div className="menu-buttons">
        {canContinue && (
          <button className="btn big primary" onClick={go(() => continueLocalGame())}>
            ▶ Continue
          </button>
        )}
        <button className="btn big primary" onClick={go(() => set({ screen: 'setup', setupMode: 'local' }))}>
          🎲 Local Party (2-4)
        </button>
        <button className="btn big" onClick={go(() => set({ screen: 'setup', setupMode: 'single' }))}>
          🤖 Single Player vs AI
        </button>
        <button className="btn big" disabled title="Online rooms arrive in Phase 3 (Firebase)">
          🌐 Online Rooms <small>— Phase 3</small>
        </button>
        <div className="row">
          <button className="btn" onClick={go(() => set({ screen: 'gallery' }))}>
            Bestiary
          </button>
          <button className="btn" onClick={go(() => set({ modal: 'help' }))}>
            How to Play
          </button>
          <button className="btn" onClick={go(() => set({ modal: 'settings' }))}>
            Settings
          </button>
        </div>
      </div>
    </div>
  );
}

interface Slot {
  name: string;
  classId: string;
  control: 'human' | 'ai';
  on: boolean;
}

const DEFAULT_NAMES = ['Pip', 'Mira', 'Bram', 'Juno'];
const AI_NAMES = ['Sir Bumble', 'Hexa', 'Nibbles', 'Dame Clank'];

export function Setup() {
  const mode = useStore((s) => s.setupMode);
  const set = useStore((s) => s.set);
  const [rounds, setRounds] = useState(12);
  const [slots, setSlots] = useState<Slot[]>(() =>
    [0, 1, 2, 3].map((i) => ({
      name: mode === 'single' && i > 0 ? AI_NAMES[i] : DEFAULT_NAMES[i],
      classId: CLASS_ORDER[[0, 1, 2, 4][i]],
      control: mode === 'single' && i > 0 ? 'ai' : 'human',
      on: i < (mode === 'single' ? 4 : 2),
    })),
  );
  const [sel, setSel] = useState(0);
  const active = slots.filter((s) => s.on);
  const upd = (i: number, p: Partial<Slot>) => setSlots(slots.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const valid = active.length >= 2 && active.some((s) => s.control === 'human');
  const start = () => {
    sfx.click();
    startLocalGame({ players: active.map((s) => ({ name: s.name, classId: s.classId, control: s.control })), maxRounds: rounds, mapId: 'cloverhart' });
  };
  const cls = CLASSES[slots[sel].classId];
  return (
    <div className="setup-screen">
      <header className="setup-head">
        <button className="btn" onClick={() => set({ screen: 'menu' })}>
          ← Back
        </button>
        <h2>{mode === 'single' ? 'Single Player' : 'Local Party'} — Choose your adventurers</h2>
        <div className="rounds">
          Rounds
          {[8, 12, 20].map((r) => (
            <button key={r} className={`chip ${rounds === r ? 'on' : ''}`} onClick={() => setRounds(r)}>
              {r}
            </button>
          ))}
        </div>
      </header>
      <div className="setup-body">
        <div className="slots">
          {slots.map((s, i) => (
            <div key={i} className={`slot ${s.on ? '' : 'off'} ${sel === i ? 'sel' : ''}`} style={{ borderColor: PLAYER_COLORS[i] }} onClick={() => s.on && setSel(i)}>
              <div className="slot-color" style={{ background: PLAYER_COLORS[i] }}>
                P{i + 1}
              </div>
              {s.on ? (
                <>
                  <input value={s.name} maxLength={16} onChange={(e) => upd(i, { name: e.target.value })} />
                  <div className="slot-class">{CLASSES[s.classId].name}</div>
                  <div className="seg">
                    <button className={s.control === 'human' ? 'on' : ''} onClick={() => upd(i, { control: 'human', name: DEFAULT_NAMES[i] })}>
                      🙂 Human
                    </button>
                    <button className={s.control === 'ai' ? 'on' : ''} onClick={() => upd(i, { control: 'ai', name: AI_NAMES[i] })}>
                      🤖 CPU
                    </button>
                  </div>
                  {i > 1 && (
                    <button className="link" onClick={() => (upd(i, { on: false }), setSel(0))}>
                      remove
                    </button>
                  )}
                </>
              ) : (
                <button className="btn" onClick={() => (upd(i, { on: true }), setSel(i))}>
                  + Add player
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="class-pick">
          <PreviewView className="class-preview" light={[2, 4, 3]}>
            <PreviewCamera position={[0, 0.75, 3.4]} fov={30} target={[0, 0.55, 0]} />
            <ShadowCatcher />
            <HeroFigure classId={cls.id} color={PLAYER_COLORS[sel]} variant={sel} anim={{ kind: 'victory', t0: 0 }} />
          </PreviewView>
          <div className="class-info">
            <h3 style={{ color: cls.color }}>{cls.name}</h3>
            <p className="muted">{cls.tagline}</p>
            <StatBars stats={cls.base} />
            <p>
              <b>Battle Skill:</b> {SKILLS[cls.skill].name} — {SKILLS[cls.skill].description}
            </p>
            <p className="muted small">Starts with: {cls.startingItems.map((i) => `${ITEMS[i].icon} ${ITEMS[i].name}`).join(', ')}</p>
          </div>
          <div className="class-grid">
            {CLASS_ORDER.map((id) => (
              <button key={id} className={`class-card ${slots[sel].classId === id ? 'on' : ''}`} style={{ ['--c' as never]: CLASSES[id].color }} onClick={() => (sfx.click(), upd(sel, { classId: id }))}>
                {CLASSES[id].name}
              </button>
            ))}
          </div>
        </div>
      </div>
      <footer className="setup-foot">
        <span className="muted">Map: {MAPS.cloverhart.name}</span>
        <button className="btn big primary" disabled={!valid} onClick={start}>
          Start Adventure ▶
        </button>
      </footer>
    </div>
  );
}

export function StatBars({ stats }: { stats: { hp: number; at: number; df: number; mg: number; sp: number } }) {
  const rows: [string, number, number][] = [
    ['HP', stats.hp, 80],
    ['AT', stats.at, 20],
    ['DF', stats.df, 20],
    ['MG', stats.mg, 20],
    ['SP', stats.sp, 20],
  ];
  return (
    <div className="statbars">
      {rows.map(([k, v, max]) => (
        <div key={k} className="statbar">
          <span>{k}</span>
          <div className="bar">
            <div style={{ width: `${Math.min(100, (v / max) * 100)}%` }} />
          </div>
          <b>{v}</b>
        </div>
      ))}
    </div>
  );
}

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.set);
  const upd = (p: Partial<typeof settings>) => {
    set({ settings: { ...settings, ...p } });
    setTimeout(applyVolumes, 0);
  };
  return (
    <div className="panel">
      <h2>Settings</h2>
      <label className="setting">
        Music
        <input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={(e) => upd({ music: +e.target.value })} />
      </label>
      <label className="setting">
        Sound effects
        <input type="range" min={0} max={1} step={0.05} value={settings.sfx} onChange={(e) => (upd({ sfx: +e.target.value }), sfx.click())} />
      </label>
      <label className="setting">
        Game speed
        <div className="seg">
          {[0.75, 1, 1.5, 2].map((v) => (
            <button key={v} className={settings.speed === v ? 'on' : ''} onClick={() => upd({ speed: v })}>
              {v}x
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        Graphics quality
        <div className="seg">
          {QUALITY_TIERS.map((q) => (
            <button key={q} className={settings.quality === q ? 'on' : ''} onClick={() => (set({ qualityCap: null }), upd({ quality: q }))}>
              {q[0].toUpperCase() + q.slice(1)}
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        AI battles
        <div className="seg">
          {(['full', 'short', 'skip'] as const).map((m) => (
            <button key={m} className={(settings.aiBattles ?? 'short') === m ? 'on' : ''} onClick={() => upd({ aiBattles: m })}>
              {m === 'full' ? 'Full' : m === 'short' ? 'Fast' : 'Skip'}
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        Reduce motion
        <div className="seg">
          {[false, true].map((v) => (
            <button key={String(v)} className={!!settings.reduceMotion === v ? 'on' : ''} onClick={() => upd({ reduceMotion: v })}>
              {v ? 'On' : 'Off'}
            </button>
          ))}
        </div>
      </label>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        Done
      </button>
    </div>
  );
}

export function HelpPanel() {
  const set = useStore((s) => s.set);
  return (
    <div className="panel help">
      <h2>How to Play</h2>
      <p>Take turns rolling the die and moving across the Cloverhart Isles. After the last round, the adventurer with the highest <b>net worth</b> wins: gold, gear, and level all count.</p>
      <h3>Spaces</h3>
      <ul>
        <li><span className="dot" style={{ background: '#ff6b6b' }} /> Monster: fight a monster from the region</li>
        <li><span className="dot" style={{ background: '#ffd23f' }} /> Treasure: gold or items</li>
        <li><span className="dot" style={{ background: '#c56cf0' }} /> Event: something good, bad or silly</li>
        <li><span className="dot" style={{ background: '#4da3ff' }} /> Town: inn and shop</li>
        <li><span className="dot" style={{ background: '#6d6875' }} /> Trap: ouch</li>
        <li><span className="dot" style={{ background: '#e63946' }} /> Boss: Cragmaw lurks in the volcano</li>
      </ul>
      <h3>Battle</h3>
      <p>The challenger picks one of two face-down cards. Whoever draws <b>FIRST</b> attacks first, then the roles swap. If nobody falls, the battle pauses and resumes on your next turn.</p>
      <table className="matrix">
        <tbody>
          <tr><th /><th>Defend</th><th>Counter</th><th>M.Defend</th></tr>
          <tr><th>Attack</th><td className="good">best</td><td className="bad">x1.8 dmg</td><td>x1.4</td></tr>
          <tr><th>Strike</th><td>x1.6</td><td className="good">reflected!</td><td>x1.7</td></tr>
          <tr><th>Magic</th><td>x1.4</td><td className="bad">x1.8 dmg</td><td className="good">best</td></tr>
        </tbody>
      </table>
      <p className="muted small">Attack and Strike can miss (SP-based). Magic always hits. Battle Skills use a fixed success chance and can't be blocked. Give Up always works (not against bosses) but costs you.</p>
      <h3>Keys</h3>
      <p className="muted small">Space / Enter: roll or end turn · 1-4: battle commands · I: status · Esc: pause</p>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        Got it!
      </button>
    </div>
  );
}

export function Results() {
  const shown = useStore((s) => s.shown);
  const set = useStore((s) => s.set);
  if (!shown) return null;
  const ranked = [...shown.players].sort((a, b) => scoreOf(shown, b) - scoreOf(shown, a));
  return (
    <div className="results-screen">
      <h1 className="logo small">
        <span>THE END</span>
      </h1>
      <div className="podium">
        {ranked.map((p, i) => (
          <ResultCard key={p.id} p={p} rank={i} score={scoreOf(shown, p)} />
        ))}
      </div>
      <button
        className="btn big primary"
        onClick={() => {
          quitLocalGame();
          set({ screen: 'menu' });
        }}
      >
        Back to Menu
      </button>
    </div>
  );
}

function ResultCard({ p, rank, score }: { p: PlayerState; rank: number; score: number }) {
  const st = equippedStats(p);
  return (
    <div className={`result-card r${rank}`} style={{ borderColor: p.color }}>
      <div className="rank">{['🥇', '🥈', '🥉', '4th'][rank]}</div>
      <PreviewView className="result-fig" light={[2, 4, 3]}>
        <PreviewCamera position={[0, 0.9, 2.4]} fov={32} />
        <group position={[0, -0.55, 0]}>
          <ShadowCatcher />
          <HeroFigure classId={p.classId} color={p.color} variant={+p.id.slice(1) - 1} equipment={p.equipment} anim={{ kind: rank === 0 ? 'victory' : 'idle', t0: 0 }} />
        </group>
      </PreviewView>
      <h3 style={{ color: p.color }}>{p.name}</h3>
      <div className="muted">
        Lv {p.level} {CLASSES[p.classId].name}
      </div>
      <div className="score">{score.toLocaleString()}G</div>
      <div className="small muted">
        💰 {p.gold}G · ⚔️ {p.kills} wins · AT {st.at} DF {st.df}
      </div>
    </div>
  );
}
