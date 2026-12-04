import { useEffect, useState } from 'react';
import { CLASSES, CLASS_ORDER, MAPS, PLAYER_COLORS } from '@rp/core';
import { computeAwards, rankPlayers, type Award } from '../ending/awards';
import { revealedCount } from '../ending/Podium';
import { applyVolumes, playMusic, sfx, unlockAudio } from '../audio';
import { continueLocalGame, hasSave, playAgain, quitLocalGame, startLocalGame } from '../host/localHost';
import { LANGS, className, classTagline, itemName, placeName, skillDesc, skillName, useT, type UiKey } from '../i18n';
import { QUALITY_TIERS } from '../render/quality';
import { PreviewCamera, PreviewView, ShadowCatcher } from '../render/Stage';
import { HeroFigure } from '../scene/Figures';
import { useStore } from '../store';
import { Icon, ItemIcon, Mark } from './Icon';

const ONLINE = import.meta.env.VITE_ONLINE === '1';

export function MainMenu() {
  const set = useStore((s) => s.set);
  const t = useT();
  const [canContinue] = useState(hasSave());
  const go = (fn: () => void) => () => {
    unlockAudio();
    playMusic('menu');
    sfx.click();
    fn();
  };
  return (
    <div className="menu-screen screen">
      <PreviewView className="menu-hero" light={[3, 5, 4]}>
        <PreviewCamera position={[0, 1.2, 4.2]} fov={35} />
        <ShadowCatcher y={-0.6} size={10} />
        {CLASS_ORDER.map((c, i) => (
          <group key={c} position={[(i - 2.5) * 0.85, -0.6 + Math.abs(i - 2.5) * 0.04, -Math.abs(i - 2.5) * 0.25]} rotation={[0, (2.5 - i) * 0.12, 0]}>
            <HeroFigure classId={c} color={PLAYER_COLORS[i % 4]} variant={i} anim={{ kind: 'idle', t0: -i * 400 }} />
          </group>
        ))}
      </PreviewView>
      <h1 className="logo">
        <span>RANDOM</span>
        <span className="logo-2">PARTY</span>
      </h1>
      <p className="tagline">{t('menu.tagline')}</p>
      <div className="menu-buttons">
        {canContinue && (
          <button className="btn big primary" onClick={go(() => continueLocalGame())}>
            <Icon name="play" /> {t('menu.continue')}
          </button>
        )}
        <button className="btn big primary" onClick={go(() => set({ screen: 'setup', setupMode: 'local' }))}>
          <Icon name="dice" /> {t('menu.local')}
        </button>
        <button className="btn big" onClick={go(() => set({ screen: 'setup', setupMode: 'single' }))}>
          <Icon name="cpu" /> {t('menu.single')}
        </button>
        {ONLINE && (
          <button className="btn big">
            <Icon name="globe" /> {t('menu.online')}
          </button>
        )}
        <div className="row">
          <button className="btn" onClick={go(() => set({ screen: 'gallery' }))}>
            <Icon name="paw" /> {t('menu.bestiary')}
          </button>
          <button className="btn" onClick={go(() => set({ modal: 'help' }))}>
            <Icon name="help" /> {t('menu.help')}
          </button>
          <button className="btn" onClick={go(() => set({ modal: 'settings' }))}>
            <Icon name="settings" /> {t('menu.settings')}
          </button>
        </div>
        <LangSwitch />
      </div>
    </div>
  );
}

function LangSwitch() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.set);
  const cur = settings.lang ?? (navigator.language?.toLowerCase().startsWith('th') ? 'th' : 'en');
  return (
    <div className="seg lang-switch" role="group" aria-label="Language">
      {LANGS.map((l) => (
        <button key={l} className={cur === l ? 'on' : ''} lang={l} onClick={() => set({ settings: { ...settings, lang: l } })}>
          {l === 'th' ? 'ไทย' : 'English'}
        </button>
      ))}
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
const CLASS_ICON: Record<string, string> = { warrior: 'sword', mage: 'staff', thief: 'dagger', cleric: 'mace', archer: 'bow', knight: 'towerShield' };

export function Setup() {
  const mode = useStore((s) => s.setupMode);
  const set = useStore((s) => s.set);
  const t = useT();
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
  const [cheer, setCheer] = useState(0);
  const active = slots.filter((s) => s.on);
  const upd = (i: number, p: Partial<Slot>) => setSlots(slots.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const valid = active.length >= 2 && active.some((s) => s.control === 'human');
  const start = () => {
    sfx.click();
    startLocalGame({ players: active.map((s) => ({ name: s.name, classId: s.classId, control: s.control })), maxRounds: rounds, mapId: 'cloverhart' });
  };
  const cls = CLASSES[slots[sel].classId];
  return (
    <div className="setup-screen screen">
      <header className="setup-head">
        <button className="btn" onClick={() => set({ screen: 'menu' })}>
          <Icon name="back" size={18} /> {t('setup.back')}
        </button>
        <h2>
          {mode === 'single' ? t('setup.title.single') : t('setup.title.local')} · {t('setup.subtitle')}
        </h2>
        <div className="rounds">
          {t('setup.rounds')}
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
            <div key={i} className={`slot ${s.on ? '' : 'off'} ${sel === i ? 'sel' : ''}`} style={{ ['--pc' as never]: PLAYER_COLORS[i] }} onClick={() => s.on && setSel(i)}>
              <div className="slot-color">
                <Mark i={i} color={PLAYER_COLORS[i]} size={22} /> P{i + 1}
              </div>
              {s.on ? (
                <>
                  <input value={s.name} maxLength={16} onChange={(e) => upd(i, { name: e.target.value })} aria-label={`P${i + 1}`} />
                  <div className="slot-class">
                    <Icon name={CLASS_ICON[s.classId]} size={16} /> {className(s.classId)}
                  </div>
                  <div className="seg">
                    <button className={s.control === 'human' ? 'on' : ''} onClick={() => upd(i, { control: 'human', name: DEFAULT_NAMES[i] })}>
                      <Icon name="human" size={16} /> {t('setup.human')}
                    </button>
                    <button className={s.control === 'ai' ? 'on' : ''} onClick={() => upd(i, { control: 'ai', name: AI_NAMES[i] })}>
                      <Icon name="cpu" size={16} /> {t('setup.cpu')}
                    </button>
                  </div>
                  {i > 1 && (
                    <button className="link" onClick={() => (upd(i, { on: false }), setSel(0))}>
                      {t('setup.remove')}
                    </button>
                  )}
                </>
              ) : (
                <button className="btn" onClick={() => (upd(i, { on: true }), setSel(i))}>
                  <Icon name="plus" size={16} /> {t('setup.add')}
                </button>
              )}
            </div>
          ))}
        </div>
        <div className="class-pick">
          <PreviewView className="class-preview" light={[2, 4, 3]}>
            <PreviewCamera position={[0, 0.75, 3.4]} fov={30} target={[0, 0.55, 0]} />
            <ShadowCatcher />
            <HeroFigure key={`${cls.id}${cheer}`} classId={cls.id} color={PLAYER_COLORS[sel]} variant={sel} anim={{ kind: 'victory', t0: performance.now() }} />
          </PreviewView>
          <div className="class-info">
            <h3 style={{ color: cls.color }}>
              <Icon name={CLASS_ICON[cls.id]} size={24} /> {className(cls.id)}
            </h3>
            <p className="muted">{classTagline(cls.id)}</p>
            <Radar stats={cls.base} />
            <p>
              <b>
                <Icon name="skill" size={16} /> {skillName(cls.skill)}
              </b>{' '}
              {skillDesc(cls.skill)}
            </p>
            <div className="starts">
              <span className="muted small">{t('setup.starts')}</span>
              {cls.startingItems.map((i) => (
                <span key={i} className="start-item" title={itemName(i)}>
                  <ItemIcon id={i} size={22} /> {itemName(i)}
                </span>
              ))}
            </div>
          </div>
          <div className="class-grid">
            {CLASS_ORDER.map((id) => (
              <button
                key={id}
                className={`class-card ${slots[sel].classId === id ? 'on' : ''}`}
                style={{ ['--c' as never]: CLASSES[id].color }}
                onClick={() => {
                  sfx.click();
                  upd(sel, { classId: id });
                  setCheer((c) => c + 1);
                }}
              >
                <Icon name={CLASS_ICON[id]} size={28} />
                <span>{className(id)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <footer className="setup-foot">
        <span className="muted">
          {t('setup.map')}: {placeName(MAPS.cloverhart.name)}
        </span>
        <button className="btn big primary" disabled={!valid} onClick={start}>
          {t('setup.start')} <Icon name="next" />
        </button>
      </footer>
    </div>
  );
}

const STAT_ROWS: [UiKey, 'hp' | 'at' | 'df' | 'mg' | 'sp', number][] = [
  ['stat.hp', 'hp', 80],
  ['stat.at', 'at', 20],
  ['stat.df', 'df', 20],
  ['stat.mg', 'mg', 20],
  ['stat.sp', 'sp', 20],
];

export function Radar({ stats }: { stats: { hp: number; at: number; df: number; mg: number; sp: number } }) {
  const t = useT();
  const pt = (i: number, r: number) => {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    return [60 + Math.cos(a) * r, 58 + Math.sin(a) * r] as const;
  };
  const poly = (r: (i: number) => number) => STAT_ROWS.map((_, i) => pt(i, r(i)).join(',')).join(' ');
  return (
    <svg className="radar" viewBox="0 0 120 120" role="img" aria-label={STAT_ROWS.map(([k, s]) => `${t(k)} ${stats[s]}`).join(', ')}>
      {[1, 0.66, 0.33].map((f) => (
        <polygon key={f} points={poly(() => 40 * f)} className="radar-grid" />
      ))}
      <polygon points={poly((i) => 40 * Math.min(1, stats[STAT_ROWS[i][1]] / STAT_ROWS[i][2]))} className="radar-fill" />
      {STAT_ROWS.map(([k, s], i) => {
        const [x, y] = pt(i, 53);
        return (
          <text key={k} x={x} y={y} className="radar-label" textAnchor="middle" dominantBaseline="middle">
            {t(k)} {stats[s]}
          </text>
        );
      })}
    </svg>
  );
}

export function StatBars({ stats }: { stats: { hp: number; at: number; df: number; mg: number; sp: number } }) {
  const t = useT();
  return (
    <div className="statbars">
      {STAT_ROWS.map(([k, s, max]) => (
        <div key={k} className="statbar">
          <span>{t(k)}</span>
          <div className="bar">
            <div style={{ width: `${Math.min(100, (stats[s] / max) * 100)}%` }} />
          </div>
          <b>{stats[s]}</b>
        </div>
      ))}
    </div>
  );
}

export function SettingsPanel() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.set);
  const t = useT();
  const upd = (p: Partial<typeof settings>) => {
    set({ settings: { ...settings, ...p } });
    setTimeout(applyVolumes, 0);
  };
  return (
    <div className="panel settings-panel">
      <h2>{t('settings.title')}</h2>
      <label className="setting">
        {t('settings.language')}
        <LangSwitch />
      </label>
      <label className="setting">
        {t('settings.music')}
        <input type="range" min={0} max={1} step={0.05} value={settings.music} onChange={(e) => upd({ music: +e.target.value })} />
      </label>
      <label className="setting">
        {t('settings.sfx')}
        <input type="range" min={0} max={1} step={0.05} value={settings.sfx} onChange={(e) => (upd({ sfx: +e.target.value }), sfx.click())} />
      </label>
      <label className="setting">
        {t('settings.speed')}
        <div className="seg">
          {[0.75, 1, 1.5, 2].map((v) => (
            <button key={v} className={settings.speed === v ? 'on' : ''} onClick={() => upd({ speed: v })}>
              {v}x
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        {t('settings.quality')}
        <div className="seg">
          {QUALITY_TIERS.map((q) => (
            <button key={q} className={settings.quality === q ? 'on' : ''} onClick={() => (set({ qualityCap: null }), upd({ quality: q }))}>
              {t(`quality.${q}` as UiKey)}
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        {t('settings.aiBattles')}
        <div className="seg">
          {(['full', 'short', 'skip'] as const).map((m) => (
            <button key={m} className={(settings.aiBattles ?? 'short') === m ? 'on' : ''} onClick={() => upd({ aiBattles: m })}>
              {t(m === 'full' ? 'settings.full' : m === 'short' ? 'settings.fast' : 'settings.skip')}
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        {t('settings.reduceMotion')}
        <div className="seg">
          {[false, true].map((v) => (
            <button key={String(v)} className={!!settings.reduceMotion === v ? 'on' : ''} onClick={() => upd({ reduceMotion: v })}>
              {v ? t('settings.on') : t('settings.off')}
            </button>
          ))}
        </div>
      </label>
      <label className="setting">
        {t('settings.tips')}
        <div className="seg">
          {[true, false].map((v) => (
            <button key={String(v)} className={(settings.tips !== false) === v ? 'on' : ''} onClick={() => upd({ tips: v })}>
              {v ? t('settings.on') : t('settings.off')}
            </button>
          ))}
        </div>
      </label>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        {t('settings.done')}
      </button>
    </div>
  );
}

export function HelpPanel() {
  const set = useStore((s) => s.set);
  const t = useT();
  const spaces: [string, UiKey][] = [
    ['monster', 'help.monster'],
    ['treasure', 'help.treasure'],
    ['event', 'help.event'],
    ['town', 'help.town'],
    ['trap', 'help.trap'],
    ['boss', 'help.boss'],
  ];
  return (
    <div className="panel help">
      <h2>{t('help.title')}</h2>
      <p>{t('help.intro')}</p>
      <h3>{t('help.spaces')}</h3>
      <ul className="space-list">
        {spaces.map(([icon, k]) => (
          <li key={k}>
            <Icon name={icon} size={22} /> {t(k)}
          </li>
        ))}
      </ul>
      <h3>{t('help.battle')}</h3>
      <p>{t('help.battleText')}</p>
      <div className="matrix">
        <span />
        <b>
          <Icon name="defend" size={18} /> {t('def.defend')}
        </b>
        <b>
          <Icon name="counter" size={18} /> {t('def.counter')}
        </b>
        <b>
          <Icon name="magicDefend" size={18} /> {t('def.magicDefend')}
        </b>
        <b>
          <Icon name="attack" size={18} /> {t('off.attack')}
        </b>
        <span className="good">{t('help.best')}</span>
        <span className="bad">x1.8</span>
        <span>x1.4</span>
        <b>
          <Icon name="strike" size={18} /> {t('off.strike')}
        </b>
        <span>x1.6</span>
        <span className="good">{t('help.reflected')}</span>
        <span>x1.7</span>
        <b>
          <Icon name="magic" size={18} /> {t('off.magic')}
        </b>
        <span>x1.4</span>
        <span className="bad">x1.8</span>
        <span className="good">{t('help.best')}</span>
      </div>
      <p className="muted small">{t('help.fine')}</p>
      <h3>{t('help.keys')}</h3>
      <p className="muted small">{t('help.keysText')}</p>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        {t('help.ok')}
      </button>
    </div>
  );
}

export function Results() {
  const shown = useStore((s) => s.shown);
  const stats = useStore((s) => s.stats);
  const ending = useStore((s) => s.ending);
  const set = useStore((s) => s.set);
  const t = useT();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 100);
    const skip = (e: KeyboardEvent) => (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') && set({ ending: { ...useStore.getState().ending, skipped: true } });
    window.addEventListener('keydown', skip);
    return () => {
      clearInterval(id);
      window.removeEventListener('keydown', skip);
    };
  }, []);
  if (!shown) return null;
  const ranked = rankPlayers(shown);
  const count = revealedCount(ending.start, ranked.length, ending.skipped);
  const done = count >= ranked.length;
  const awards = computeAwards(shown, stats);
  const award = (a: Award) => {
    const k = { slayer: ['award.slayer', 'award.slayerText'], hitter: ['award.hitter', 'award.hitterText'], trap: ['award.trap', 'award.trapText'], rich: ['award.rich', 'award.richText'], level: ['award.level', 'award.levelText'] }[a.id] as [UiKey, UiKey];
    const icon = { slayer: 'monster', hitter: 'strike', trap: 'trap', rich: 'gold', level: 'level' }[a.id];
    return (
      <div key={a.id} className="award">
        <Icon name={icon} size={30} />
        <span>
          <b>{t(k[0])}</b>
          <span>
            {a.player.name} · {t(k[1], { n: a.value })}
          </span>
        </span>
      </div>
    );
  };
  return (
    <div className="results-screen screen" onClick={() => !done && set({ ending: { ...ending, skipped: true } })}>
      <h1 className="logo small">
        <span>{done ? t('end.winner', { name: ranked[0].p.name }) : t('results.title')}</span>
      </h1>
      <div className="podium-list">
        {ranked.map(({ p, score }, rank) => {
          const visible = ranked.length - count <= rank;
          return (
            <div key={p.id} className={`result-row r${rank} ${visible ? 'in' : ''}`} style={{ ['--pc' as never]: p.color }}>
              <span className="rank">{rank === 0 ? <Icon name="crown" size={28} /> : t('end.rank', { n: rank + 1 })}</span>
              <Mark i={shown.players.indexOf(p)} color={p.color} size={20} />
              <span className="who">
                <b>{p.name}</b>
                <small>
                  {t('common.lv', { n: p.level })} {className(p.classId)} · <Icon name="duel" size={12} /> {p.kills}
                </small>
              </span>
              <span className="score-bar">
                <span style={{ width: visible ? `${(score / Math.max(1, ranked[0].score)) * 100}%` : 0 }} />
              </span>
              <b className="score">{visible ? <CountUp to={score} /> : 0}G</b>
            </div>
          );
        })}
      </div>
      {done && (
        <div className="awards">
          <h3>{t('end.awards')}</h3>
          <div className="award-grid">{awards.map(award)}</div>
        </div>
      )}
      {done && (
        <div className="row">
          <button
            className="btn big primary"
            onClick={() => {
              sfx.click();
              playAgain();
            }}
          >
            <Icon name="dice" /> {t('end.again')}
          </button>
          <button
            className="btn big"
            onClick={() => {
              quitLocalGame();
              set({ screen: 'menu' });
            }}
          >
            {t('results.back')}
          </button>
        </div>
      )}
    </div>
  );
}

function CountUp({ to }: { to: number }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const step = () => {
      const k = Math.min(1, (performance.now() - start) / 900);
      setV(Math.round(to * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toLocaleString()}</>;
}
