import { lazy, Suspense, useEffect, useState } from 'react';
import { CLASSES, CLASS_ORDER, ITEMS, MAPS, PLAYER_COLORS, STAT_KEYS, type Stats } from '@rp/core';

const MenuHeroes = lazy(() => import('./Previews').then((m) => ({ default: m.MenuHeroes })));
const ClassPreview = lazy(() => import('./Previews').then((m) => ({ default: m.ClassPreview })));
import { computeAwards, rankPlayers, revealedCount, type Award } from '../ending/awards';
import { applyVolumes, playMusic, sfx, unlockAudio } from '../audio';
import { continueLocalGame, hasSave, playAgain, quitLocalGame, startLocalGame } from '../host/localHost';
import { LANGS, className, classTagline, itemName, placeName, skillDesc, skillName, useT, type UiKey } from '../i18n';
import { QUALITY_TIERS } from '../render/quality';
import { useStore } from '../store';
import { CLASS_ICON, Icon, ItemIcon, Mark } from './Icon';
import { IconButton, Pips, Ribbon, Sheet, Stepper } from './kit';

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
  const items: [string, () => void][] = [
    ...(canContinue ? [[t('menu.continue'), () => continueLocalGame()] as [string, () => void]] : []),
    [t('menu.single'), () => set({ screen: 'setup', setupMode: 'single' })],
    [t('menu.local'), () => set({ screen: 'setup', setupMode: 'local' })],
    ...(ONLINE ? [[t('menu.online'), () => undefined] as [string, () => void]] : []),
    [t('menu.bestiary'), () => set({ screen: 'gallery' })],
    [t('menu.help'), () => set({ modal: 'help' })],
    [t('menu.settings'), () => set({ modal: 'settings' })],
  ];
  return (
    <div className="screen menu-screen">
      <Suspense fallback={<div className="menu-hero" />}>
        <MenuHeroes />
      </Suspense>
      <div className="menu-shade" />
      <h1 className="logo">
        <span className="logo-1">Random</span>
        <span className="logo-2">Party</span>
        <span className="logo-rule" />
      </h1>
      <nav className="menu-list">
        {items.map(([label, fn], i) => (
          <button key={label} className={`menu-item ${i === 0 ? 'first' : ''}`} onClick={go(fn)} style={{ animationDelay: `${0.08 * i + 0.2}s` }}>
            <i className="gem" />
            {label}
          </button>
        ))}
      </nav>
      <div className="menu-foot">
        <LangSwitch />
      </div>
    </div>
  );
}

function LangSwitch() {
  const settings = useStore((s) => s.settings);
  const set = useStore((s) => s.set);
  const cur = settings.lang ?? (navigator.language?.toLowerCase().startsWith('th') ? 'th' : 'en');
  return <Stepper value={cur} options={LANGS} label={(l) => (l === 'th' ? 'ไทย' : 'English')} onChange={(l) => set({ settings: { ...settings, lang: l } })} />;
}

interface Slot {
  name: string;
  classId: string;
  control: 'human' | 'ai';
  on: boolean;
}

const DEFAULT_NAMES = ['Pip', 'Mira', 'Bram', 'Juno'];
const AI_NAMES = ['Sir Bumble', 'Hexa', 'Nibbles', 'Dame Clank'];

export const STAT_ICON = { hp: 'heart', at: 'attack', df: 'defend', mg: 'magic', sp: 'fast' } as const;

const STAT_ROWS: [UiKey, 'hp' | 'at' | 'df' | 'mg' | 'sp', number][] = [
  ['stat.hp', 'hp', 80],
  ['stat.at', 'at', 20],
  ['stat.df', 'df', 20],
  ['stat.mg', 'mg', 20],
  ['stat.sp', 'sp', 20],
];

function startStats(id: string): Stats {
  const s = { ...CLASSES[id].base };
  for (const item of CLASSES[id].startingItems) {
    const it = ITEMS[item];
    if (!it?.mods || !['weapon', 'shield', 'armor', 'accessory'].includes(it.kind)) continue;
    for (const k of STAT_KEYS) s[k] += it.mods[k] ?? 0;
  }
  return s;
}

export function StatList({ stats, hpNow }: { stats: { hp: number; at: number; df: number; mg: number; sp: number }; hpNow?: number }) {
  const t = useT();
  return (
    <div className="stat-list">
      {STAT_ROWS.map(([k, s, max]) => (
        <div key={k} className={`stat-row ${s}`}>
          <Icon name={STAT_ICON[s]} size={22} />
          <span className="stat-name">{t(k)}</span>
          <Pips value={stats[s]} max={max} />
          <b className="stat-num">{s === 'hp' && hpNow !== undefined ? `${hpNow}/${stats.hp}` : stats[s]}</b>
        </div>
      ))}
    </div>
  );
}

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
  const pickClass = (id: string) => {
    sfx.click();
    upd(sel, { classId: id });
    setCheer((c) => c + 1);
  };
  return (
    <div className="screen setup-screen">
      <div className="setup-shade" />
      <IconButton icon="back" label={t('setup.back')} className="corner-back" onClick={() => set({ screen: 'menu' })} />
      <div className="setup-title">
        <Ribbon>{mode === 'single' ? t('setup.title.single') : t('setup.title.local')}</Ribbon>
        <p>{t('setup.subtitle')}</p>
      </div>

      <div className="party">
        {slots.map((s, i) =>
          s.on ? (
            <div key={i} className={`party-slot ${sel === i ? 'sel' : ''}`} style={{ ['--pc' as never]: PLAYER_COLORS[i] }} onClick={() => setSel(i)}>
              <span className="party-crest">
                <Icon name={CLASS_ICON[s.classId]} size={30} />
              </span>
              <span className="party-mid">
                <span className="party-tag">
                  <Mark i={i} color={PLAYER_COLORS[i]} size={14} /> P{i + 1} · {className(s.classId)}
                </span>
                <input value={s.name} maxLength={16} onChange={(e) => upd(i, { name: e.target.value })} aria-label={`P${i + 1}`} />
              </span>
              <button
                className={`ctl-toggle ${s.control}`}
                title={s.control === 'human' ? t('setup.human') : t('setup.cpu')}
                onClick={(e) => {
                  e.stopPropagation();
                  sfx.click();
                  upd(i, s.control === 'human' ? { control: 'ai', name: AI_NAMES[i] } : { control: 'human', name: DEFAULT_NAMES[i] });
                }}
              >
                <Icon name={s.control === 'human' ? 'human' : 'cpu'} size={20} />
                <small>{s.control === 'human' ? t('setup.human') : t('setup.cpu')}</small>
              </button>
              {i > 1 && (
                <button
                  className="party-x"
                  aria-label={t('setup.remove')}
                  onClick={(e) => {
                    e.stopPropagation();
                    upd(i, { on: false });
                    setSel(0);
                  }}
                >
                  <Icon name="close" size={14} />
                </button>
              )}
            </div>
          ) : (
            <button key={i} className="party-slot empty" onClick={() => (sfx.click(), upd(i, { on: true }), setSel(i))}>
              <Icon name="plus" size={22} /> {t('setup.add')}
            </button>
          ),
        )}
      </div>

      <div className="hero-stage">
        <Suspense fallback={<div className="class-preview" />}>
          <ClassPreview classId={cls.id} sel={sel} cheer={cheer} />
        </Suspense>
      </div>

      <div className="class-sheet" style={{ ['--c' as never]: cls.color }}>
        <h2 className="class-name">{className(cls.id)}</h2>
        <p className="class-role">{classTagline(cls.id)}</p>
        <StatList stats={startStats(cls.id)} />
        <div className="skill-line">
          <span className="skill-gem">
            <Icon name="skill" size={22} />
          </span>
          <span>
            <b>{skillName(cls.skill)}</b>
            <small>{skillDesc(cls.skill)}</small>
          </span>
        </div>
        <div className="kit-row">
          <small>{t('setup.starts')}</small>
          {cls.startingItems.map((i, k) => (
            <span key={`${i}${k}`} className="socket" title={itemName(i)}>
              <ItemIcon id={i} size={26} />
            </span>
          ))}
        </div>
      </div>

      <div className="class-wheel">
        {CLASS_ORDER.map((id) => (
          <button key={id} className={`class-coin ${slots[sel].classId === id ? 'on' : ''}`} style={{ ['--c' as never]: CLASSES[id].color }} onClick={() => pickClass(id)} aria-label={className(id)}>
            <span className="coin-disc">
              <Icon name={CLASS_ICON[id]} size={34} />
            </span>
            <span className="coin-name">{className(id)}</span>
          </button>
        ))}
      </div>

      <div className="setup-go">
        <div className="rounds-pick">
          <small>
            {t('setup.rounds')} · {placeName(MAPS.cloverhart.name)}
          </small>
          <div className="round-coins">
            {[8, 12, 20].map((r) => (
              <button key={r} className={rounds === r ? 'on' : ''} onClick={() => (sfx.click(), setRounds(r))}>
                {r}
              </button>
            ))}
          </div>
        </div>
        <button className="btn primary huge" disabled={!valid} onClick={start}>
          {t('setup.start')}
        </button>
      </div>
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="opt-row">
      <span>{label}</span>
      {children}
    </div>
  );
}

function Slider({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="slider" style={{ ['--v' as never]: `${value * 100}%` }}>
      <input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(+e.target.value)} />
      <b>{Math.round(value * 10)}</b>
    </span>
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
  const onOff = (v: boolean) => (v ? t('settings.on') : t('settings.off'));
  return (
    <Sheet title={t('settings.title')} className="settings-panel">
      <Row label={t('settings.language')}>
        <LangSwitch />
      </Row>
      <Row label={t('settings.music')}>
        <Slider value={settings.music} onChange={(v) => upd({ music: v })} />
      </Row>
      <Row label={t('settings.sfx')}>
        <Slider value={settings.sfx} onChange={(v) => (upd({ sfx: v }), sfx.click())} />
      </Row>
      <Row label={t('settings.speed')}>
        <Stepper value={settings.speed} options={[0.75, 1, 1.5, 2]} label={(v) => `${v}×`} onChange={(v) => upd({ speed: v })} />
      </Row>
      <Row label={t('settings.quality')}>
        <Stepper value={settings.quality} options={QUALITY_TIERS} label={(q) => t(`quality.${q}` as UiKey)} onChange={(q) => (set({ qualityCap: null }), upd({ quality: q }))} />
      </Row>
      <Row label={t('settings.aiBattles')}>
        <Stepper
          value={settings.aiBattles ?? 'short'}
          options={['full', 'short', 'skip'] as const}
          label={(m) => t(m === 'full' ? 'settings.full' : m === 'short' ? 'settings.fast' : 'settings.skip')}
          onChange={(m) => upd({ aiBattles: m })}
        />
      </Row>
      <Row label={t('settings.reduceMotion')}>
        <Stepper value={!!settings.reduceMotion} options={[false, true]} label={onOff} onChange={(v) => upd({ reduceMotion: v })} />
      </Row>
      <Row label={t('settings.tips')}>
        <Stepper value={settings.tips !== false} options={[true, false]} label={onOff} onChange={(v) => upd({ tips: v })} />
      </Row>
      <div className="sheet-actions">
        <button className="btn primary" onClick={() => set({ modal: null })}>
          {t('settings.done')}
        </button>
      </div>
    </Sheet>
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
  const cell = (v: string, good?: boolean, bad?: boolean) => <span className={good ? 'good' : bad ? 'bad' : ''}>{v}</span>;
  return (
    <Sheet title={t('help.title')} className="help-panel">
      <p>{t('help.intro')}</p>
      <h3>{t('help.spaces')}</h3>
      <div className="space-grid">
        {spaces.map(([icon, k]) => (
          <div key={k}>
            <span className="socket">
              <Icon name={icon} size={24} />
            </span>
            <span>{t(k)}</span>
          </div>
        ))}
      </div>
      <h3>{t('help.battle')}</h3>
      <p>{t('help.battleText')}</p>
      <div className="matrix">
        <span />
        <b>
          <Icon name="defend" size={20} /> {t('def.defend')}
        </b>
        <b>
          <Icon name="counter" size={20} /> {t('def.counter')}
        </b>
        <b>
          <Icon name="magicDefend" size={20} /> {t('def.magicDefend')}
        </b>
        <b>
          <Icon name="attack" size={20} /> {t('off.attack')}
        </b>
        {cell(t('help.best'), true)}
        {cell('×1.8', false, true)}
        {cell('×1.4')}
        <b>
          <Icon name="strike" size={20} /> {t('off.strike')}
        </b>
        {cell('×1.6')}
        {cell(t('help.reflected'), true)}
        {cell('×1.7')}
        <b>
          <Icon name="magic" size={20} /> {t('off.magic')}
        </b>
        {cell('×1.4')}
        {cell('×1.8', false, true)}
        {cell(t('help.best'), true)}
      </div>
      <p className="fine">{t('help.fine')}</p>
      <h3>{t('help.keys')}</h3>
      <p className="fine">{t('help.keysText')}</p>
      <div className="sheet-actions">
        <button className="btn primary" onClick={() => set({ modal: null })}>
          {t('help.ok')}
        </button>
      </div>
    </Sheet>
  );
}

const AWARD_KEYS: Record<string, [UiKey, UiKey, string]> = {
  slayer: ['award.slayer', 'award.slayerText', 'monster'],
  hitter: ['award.hitter', 'award.hitterText', 'strike'],
  trap: ['award.trap', 'award.trapText', 'trap'],
  rich: ['award.rich', 'award.richText', 'gold'],
  level: ['award.level', 'award.levelText', 'level'],
};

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
    const [title, text, icon] = AWARD_KEYS[a.id];
    return (
      <div key={a.id} className="award">
        <span className="award-medal">
          <Icon name={icon} size={30} />
        </span>
        <b>{t(title)}</b>
        <small>
          {a.player.name} · {t(text, { n: a.value })}
        </small>
      </div>
    );
  };
  return (
    <div className="screen results-screen" onClick={() => !done && set({ ending: { ...ending, skipped: true } })}>
      <div className="results-head">
        <h1 className="title-gold">{done ? t('end.winner', { name: ranked[0].p.name }) : t('results.title')}</h1>
      </div>
      <div className="podium-list">
        {ranked.map(({ p, score }, rank) => {
          const visible = ranked.length - count <= rank;
          return (
            <div key={p.id} className={`result-row r${rank} ${visible ? 'in' : ''}`} style={{ ['--pc' as never]: p.color }}>
              <span className="rank">{rank === 0 ? <Icon name="crown" size={30} /> : rank + 1}</span>
              <span className="result-crest">
                <Icon name={CLASS_ICON[p.classId] ?? 'sword'} size={26} />
              </span>
              <span className="who">
                <b>{p.name}</b>
                <small>
                  {t('common.lv', { n: p.level })} {className(p.classId)} · <Icon name="duel" size={12} /> {p.kills}
                </small>
              </span>
              <span className="score-bar">
                <span style={{ width: visible ? `${(score / Math.max(1, ranked[0].score)) * 100}%` : 0 }} />
              </span>
              <b className="score">
                {visible ? <CountUp to={score} /> : 0}
                <Icon name="gold" size={18} />
              </b>
            </div>
          );
        })}
      </div>
      {done && <div className="award-row">{awards.map(award)}</div>}
      {done && (
        <div className="results-actions">
          <button
            className="btn primary big"
            onClick={() => {
              sfx.click();
              playAgain();
            }}
          >
            {t('end.again')}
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
