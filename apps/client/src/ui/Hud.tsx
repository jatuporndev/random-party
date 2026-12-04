import { useEffect, useRef, useState } from 'react';
import { ITEMS, MAPS, SHOP_STOCK, TOWNS, awaiting, battleOf, canEquip, equippedStats, expToNext, playerById, scoreOf, type GameState, type ItemDef, type PlayerState } from '@rp/core';
import { sfx } from '../audio';
import { humanAwaiting, quitLocalGame } from '../host/localHost';
import { className, itemDesc, itemName, logLine, placeName, regionName, statusName, townName, useT } from '../i18n';
import { MiniStage } from '../render/Stage';
import { HeroFigure } from '../scene/Figures';
import { useStore } from '../store';
import { CLASS_ICON, Icon, ItemIcon, Mark } from './Icon';
import { HelpPanel, SettingsPanel, StatBars } from './Menus';

export function Hud() {
  const shown = useStore((s) => s.shown)!;
  const modal = useStore((s) => s.modal);
  const cinematic = useStore((s) => !!s.pres.shot);
  useHotkeys(shown);
  if (cinematic) return null;
  return (
    <div className="hud">
      <TopBar shown={shown} />
      <PlayerCards shown={shown} />
      <Banners />
      <ActionPanel shown={shown} />
      <LogPanel shown={shown} />
      {modal && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && useStore.getState().set({ modal: null })}>
          {modal === 'status' && <StatusPanel shown={shown} />}
          {modal === 'pause' && <PausePanel />}
          {modal === 'settings' && <SettingsPanel />}
          {modal === 'help' && <HelpPanel />}
        </div>
      )}
    </div>
  );
}

function useHotkeys(shown: GameState) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useStore.getState();
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (e.key === 'Escape') {
        st.set({ modal: st.modal ? null : 'pause' });
        return;
      }
      if (st.modal || st.busy || !st.shown) return;
      const s = st.shown;
      const cur = s.players[s.current];
      if (cur.control !== 'human') return;
      if (e.key === 'i' || e.key === 'I') st.set({ modal: 'status', statusPlayer: cur.id });
      if (e.key === ' ' || e.key === 'Enter') {
        if ((e.target as HTMLElement)?.tagName === 'BUTTON') return;
        e.preventDefault();
        if (s.phase === 'turnStart') st.dispatch(cur.id, { type: 'ROLL' });
        else if (s.phase === 'turnEnd') st.dispatch(cur.id, { type: 'END_TURN' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [shown.version]);
}

function TopBar({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  const t = useT();
  const cur = shown.players[shown.current];
  return (
    <>
      <div className="topbar">
        <div className="round">
          {t('hud.round')} <b>{Math.min(shown.round, shown.settings.maxRounds)}</b>/{shown.settings.maxRounds}
        </div>
        <div className="turn-chip" style={{ ['--pc' as never]: cur.color }}>
          <Mark i={shown.current} color={cur.color} />
          {cur.control === 'ai' && <Icon name="cpu" size={16} />}
          {t('hud.turn', { name: cur.name })}
        </div>
      </div>
      <div className="top-buttons">
        <button className="btn sm" onClick={() => set({ modal: 'status', statusPlayer: cur.id })} title={`${t('hud.status')} (I)`} aria-label={t('hud.status')}>
          <Icon name="bag" size={18} />
        </button>
        <button className="btn sm" onClick={() => set({ modal: 'help' })} aria-label={t('menu.help')}>
          <Icon name="help" size={18} />
        </button>
        <button className="btn sm" onClick={() => set({ modal: 'pause' })} title="Esc" aria-label={t('pause.title')}>
          <Icon name="pause" size={18} />
        </button>
      </div>
    </>
  );
}

function PlayerCards({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  const t = useT();
  return (
    <div className="player-cards">
      {shown.players.map((p, i) => {
        const max = equippedStats(p).hp;
        const pct = Math.max(0, (p.hp / max) * 100);
        const isCur = i === shown.current;
        const open = () => set({ modal: 'status', statusPlayer: p.id });
        if (!isCur)
          return (
            <button
              key={p.id}
              className="coin"
              style={{
                ['--pc' as never]: p.color,
                ['--hpp' as never]: `${pct}%`,
              }}
              onClick={open}
              title={`${p.name} · ${className(p.classId)}`}
            >
              <span className={`coin-ring ${pct < 30 ? 'low' : ''}`}>
                <span className="coin-face">
                  <Mark i={i} color={p.color} size={22} />
                </span>
              </span>
              <span className="coin-info">
                <b>{p.name}</b>
                <span>
                  {p.hp}/{max} · {p.gold}G
                </span>
              </span>
              {battleOf(shown, p.id) && <Icon name="duel" size={16} className="coin-flag" />}
            </button>
          );
        return (
          <div key={p.id} className="pcard cur" style={{ ['--pc' as never]: p.color }} onClick={open}>
            <span className="medal">
              <Icon name={CLASS_ICON[p.classId] ?? 'sword'} size={34} />
            </span>
            <div className="pcard-top">
              <span className="pname">
                <Mark i={i} color={p.color} /> {p.name}
              </span>
              <span className="plv">{t('common.lv', { n: p.level })}</span>
            </div>
            <div className="pclass">
              {className(p.classId)} · <Icon name="gold" size={14} /> {p.gold}G
            </div>
            <div className="hp-bar">
              <div className={pct < 30 ? 'low' : ''} style={{ width: `${pct}%` }} />
              <span>
                {p.hp}/{max}
              </span>
            </div>
            <div className="exp-bar">
              <div style={{ width: `${(p.exp / expToNext(p.level)) * 100}%` }} />
            </div>
            <div className="ptags">
              {battleOf(shown, p.id) && (
                <span className="tag battle">
                  <Icon name="duel" size={14} /> {t('hud.inBattle')}
                </span>
              )}
              {p.skipTurns > 0 && (
                <span className="tag">
                  <Icon name="sleep" size={14} /> {t('hud.skip', { n: p.skipTurns })}
                </span>
              )}
              {p.statuses.map((s) => (
                <span key={s.id} className={`tag ${s.id}`}>
                  <Icon name={s.id} size={14} /> {statusName(s.id)}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

const BANNER_ICON: Record<string, string> = {
  good: 'sparkle',
  bad: 'hp',
  battle: 'duel',
  info: 'scroll',
};

function Banners() {
  const banners = useStore((s) => s.banners);
  return (
    <div className="banners" aria-live="polite">
      {banners.map((b) => (
        <div key={b.id} className={`banner ${b.tone}`}>
          <Icon name={BANNER_ICON[b.tone] ?? 'scroll'} size={26} />
          <span className="banner-text">
            <b>{b.title}</b>
            {b.text && <span>{b.text}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

function ActionPanel({ shown }: { shown: GameState }) {
  const busy = useStore((s) => s.busy);
  const dispatch = useStore((s) => s.dispatch);
  const t = useT();
  if (busy || shown.phase === 'battle' || shown.phase === 'gameOver') return null;
  const needs = humanAwaiting(shown);
  const all = awaiting(shown);
  if (shown.pending?.type === 'loot') {
    const need = needs.find((n) => n.kind === 'loot');
    const w = playerById(shown, shown.pending.winnerId)!;
    const l = playerById(shown, shown.pending.loserId)!;
    if (!need) return <div className="float-hint">{t('act.deciding', { w: w.name, l: l.name })}</div>;
    const ko = shown.pending.mode === 'ko';
    return (
      <div className="action-panel wide">
        <h3>{t('act.won', { w: w.name, l: l.name })}</h3>
        <div className="row">
          <button className="btn big primary" onClick={() => (sfx.coin(), dispatch(w.id, { type: 'LOOT', choice: 'gold' }))}>
            <Icon name="gold" /> {ko ? t('act.robAll', { n: l.gold }) : t('act.robHalf', { n: Math.floor(l.gold / 2) })}
          </button>
          <button className="btn big" onClick={() => (sfx.click(), dispatch(w.id, { type: 'LOOT', choice: 'item' }))}>
            <Icon name="bag" /> {ko ? t('act.takeGear') : t('act.takeItems')}
          </button>
          <button className="btn big" onClick={() => (sfx.heal(), dispatch(w.id, { type: 'LOOT', choice: 'forgive' }))}>
            <Icon name="heart" /> {t('act.forgive')}
          </button>
        </div>
      </div>
    );
  }
  const cur = shown.players[shown.current];
  if (!all.length) return null;
  if (cur.control === 'ai')
    return (
      <div className="float-hint">
        <Icon name="cpu" /> {t('act.thinking', { name: cur.name })}
      </div>
    );
  const go = (a: Parameters<typeof dispatch>[1]) => () => {
    sfx.click();
    dispatch(cur.id, a);
  };
  switch (shown.phase) {
    case 'turnStart': {
      const usable = cur.inventory.filter((id) => ITEMS[id].kind === 'consumable');
      return (
        <div className="action-dock">
          <p className="dock-hint">{t('act.yourMove', { name: cur.name })}</p>
          <div className="dock-buttons">
            {usable.length > 0 && (
              <button className="btn" onClick={() => useStore.getState().set({ modal: 'status', statusPlayer: cur.id })}>
                <Icon name="potion" /> {t('act.useItem')}
              </button>
            )}
            <button className="medallion pulse" onClick={go({ type: 'ROLL' })} title="Space">
              <span className="medallion-face">
                <Icon name="dice" size={46} />
              </span>
              <span className="medallion-label">{t('act.roll')}</span>
            </button>
          </div>
        </div>
      );
    }
    case 'move':
      return <MovePanel shown={shown} />;
    case 'action': {
      const p = shown.pending;
      if (p?.type === 'challenge') {
        return (
          <div className="action-panel">
            <h3>{t('act.rival')}</h3>
            <div className="row">
              {p.targets.map((tg) => {
                const o = playerById(shown, tg)!;
                return (
                  <button key={tg} className="btn big danger" onClick={go({ type: 'CHALLENGE', target: tg })}>
                    <Icon name="duel" />{' '}
                    {t('act.challenge', {
                      name: o.name,
                      lv: o.level,
                      gold: o.gold,
                    })}
                  </button>
                );
              })}
              <button className="btn big" onClick={go({ type: 'CHALLENGE', target: null })}>
                {t('act.leave')}
              </button>
            </div>
          </div>
        );
      }
      if (p?.type === 'town' || p?.type === 'shop') return <TownPanel shown={shown} player={cur} spaceId={p.spaceId} />;
      return null;
    }
    case 'turnEnd':
      return (
        <div className="action-dock">
          <div className="dock-buttons">
            <button className="medallion" onClick={go({ type: 'END_TURN' })} title="Space">
              <span className="medallion-face">
                <Icon name="next" size={42} />
              </span>
              <span className="medallion-label">{t('act.endTurn')}</span>
            </button>
          </div>
        </div>
      );
    default:
      return null;
  }
}

const SPACE_ICON: Record<string, string> = {
  empty: 'path',
  monster: 'monster',
  treasure: 'treasure',
  town: 'town',
  castle: 'castle',
  event: 'event',
  trap: 'trap',
  boss: 'boss',
  shop: 'town',
};

function MovePanel({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  const hover = useStore((s) => s.hoverDest);
  const t = useT();
  const map = MAPS[shown.settings.mapId];
  const cur = shown.players[shown.current];
  const dests = Object.keys(shown.destinations ?? {});
  const label = (id: string) => {
    const s = map.spaces[id];
    if (s.ref && TOWNS[s.ref]) return townName(s.ref);
    if (s.name) return placeName(s.name);
    return `${t(`space.${s.type}` as 'space.empty')} · ${regionName(s.region)}`;
  };
  return (
    <div className="move-hint">
      <p>{t('act.rolled', { n: shown.roll ?? 0 })}</p>
      <div className="row wrap">
        {dests.map((id) => (
          <button
            key={id}
            className={`dest-chip ${map.spaces[id].type} ${hover === id ? 'hovered' : ''}`}
            onMouseEnter={() => set({ hoverDest: id })}
            onMouseLeave={() => set({ hoverDest: null })}
            onFocus={() => set({ hoverDest: id })}
            onClick={() => {
              sfx.click();
              set({ hoverDest: null });
              dispatch(cur.id, { type: 'MOVE', to: id });
            }}
          >
            <Icon name={SPACE_ICON[map.spaces[id].type] ?? 'path'} size={18} /> {label(id)}
          </button>
        ))}
      </div>
    </div>
  );
}

const STAT_KEYS = ['hp', 'at', 'df', 'mg', 'sp'] as const;

function statDiff(player: PlayerState, it: ItemDef) {
  if (!it.mods || !['weapon', 'shield', 'armor', 'accessory'].includes(it.kind)) return [];
  const cur = player.equipment[it.kind as 'weapon'];
  const old = cur ? (ITEMS[cur].mods ?? {}) : {};
  return STAT_KEYS.map((k) => [k, (it.mods![k] ?? 0) - (old[k] ?? 0)] as const).filter(([, d]) => d !== 0);
}

function TownPanel({ shown, player, spaceId }: { shown: GameState; player: PlayerState; spaceId: string }) {
  const dispatch = useStore((s) => s.dispatch);
  const t = useT();
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const map = MAPS[shown.settings.mapId];
  const ref = map.spaces[spaceId].ref ?? '';
  const town = TOWNS[ref];
  const stock = SHOP_STOCK[town?.shop ?? 'starter'];
  const max = equippedStats(player).hp;
  const go = (a: Parameters<typeof dispatch>[1]) => () => {
    sfx.click();
    dispatch(player.id, a);
  };
  return (
    <div className="action-panel town">
      <div className="town-head">
        <h3>
          <Icon name={ref === 'castle' ? 'castle' : 'town'} size={24} /> {town ? townName(ref) : t('space.town')}
        </h3>
        <span className="gold">
          <Icon name="gold" size={18} /> {player.gold}G
        </span>
      </div>
      <div className="row">
        <button className="btn primary" disabled={player.hp >= max || player.gold < (town?.innPrice ?? 0)} onClick={go({ type: 'TOWN_REST' })}>
          <Icon name="inn" /> {t('town.rest')} ({town?.innPrice ? `${town.innPrice}G` : t('town.free')}) · {player.hp}/{max}
        </button>
        <div className="seg">
          <button className={tab === 'buy' ? 'on' : ''} onClick={() => setTab('buy')}>
            {t('town.buy')}
          </button>
          <button className={tab === 'sell' ? 'on' : ''} onClick={() => setTab('sell')}>
            {t('town.sell')}
          </button>
        </div>
        <button className="btn" onClick={go({ type: 'LEAVE' })}>
          {t('town.leave')} <Icon name="next" size={18} />
        </button>
      </div>
      <div className="shop-grid">
        {tab === 'buy' &&
          stock.map((id) => {
            const it = ITEMS[id];
            const restricted = ['weapon', 'shield', 'armor', 'accessory'].includes(it.kind) && !canEquip(player, id);
            const diff = restricted ? [] : statDiff(player, it);
            return (
              <button key={id} className={`shop-item ${it.rarity}`} disabled={player.gold < it.price} onClick={go({ type: 'BUY', item: id })} title={itemDesc(id)}>
                <ItemIcon id={id} size={34} />
                <span className="iname">{itemName(id)}</span>
                <span className="imods">
                  {diff.length
                    ? diff.map(([k, d]) => (
                        <span key={k} className={d > 0 ? 'up' : 'down'}>
                          {t(`stat.${k}` as 'stat.hp')} {d > 0 ? '+' : ''}
                          {d}
                        </span>
                      ))
                    : modsText(it, t)}
                </span>
                {restricted && <span className="warn">{t('town.cantEquip')}</span>}
                <span className="price">
                  <Icon name="gold" size={14} /> {it.price}
                </span>
              </button>
            );
          })}
        {tab === 'sell' &&
          (player.inventory.length ? (
            player.inventory.map((id, i) => {
              const it = ITEMS[id];
              return (
                <button key={`${id}${i}`} className={`shop-item ${it.rarity}`} onClick={go({ type: 'SELL', item: id })}>
                  <ItemIcon id={id} size={34} />
                  <span className="iname">{itemName(id)}</span>
                  <span className="price">
                    +<Icon name="gold" size={14} /> {Math.floor(it.price / 2)}
                  </span>
                </button>
              );
            })
          ) : (
            <p className="muted">{t('town.empty')}</p>
          ))}
      </div>
    </div>
  );
}

export function modsText(it: ItemDef, t: ReturnType<typeof useT>) {
  if (it.mods)
    return Object.entries(it.mods)
      .map(([k, v]) => `${t(`stat.${k}` as 'stat.hp')}${v! > 0 ? '+' : ''}${v}`)
      .join(' ');
  if (it.kind === 'offenseMagic') return `×${it.power}`;
  if (it.kind === 'defenseMagic') return `−${Math.round((it.power ?? 0) * 100)}%`;
  if (it.effect?.type === 'heal') return `+${it.effect.amount} HP`;
  if (it.effect?.type === 'healFull') return 'HP MAX';
  if (it.effect?.type === 'cureStatus') return 'HP+';
  return '';
}

function LogPanel({ shown }: { shown: GameState }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const busy = useStore((s) => s.busy);
  const t = useT();
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [shown.log.length, busy, open]);
  const last = shown.log.at(-1);
  return (
    <div className={`log-panel ${open ? '' : 'closed'}`}>
      <button className="log-toggle" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon name="scroll" size={16} /> {t('hud.log')}
      </button>
      {open ? (
        <div className="log" ref={ref}>
          {shown.log.slice(-40).map((l, i) => (
            <div key={i} className={`log-line ${l.kind ?? ''}`}>
              {logLine(l.text)}
            </div>
          ))}
        </div>
      ) : (
        last && <div className={`log-line last ${last.kind ?? ''}`}>{logLine(last.text)}</div>
      )}
    </div>
  );
}

function StatusPanel({ shown }: { shown: GameState }) {
  const id = useStore((s) => s.statusPlayer) ?? shown.players[shown.current].id;
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  const busy = useStore((s) => s.busy);
  const t = useT();
  const p = playerById(shown, id)!;
  const idx = shown.players.indexOf(p);
  const st = equippedStats(p);
  const mine = shown.players[shown.current].id === p.id && p.control === 'human' && !busy;
  const canManage = mine && shown.phase !== 'battle' && shown.phase !== 'move';
  const cell = (label: string, itemId?: string | null) => (
    <div className={`equip-cell ${itemId ? (ITEMS[itemId]?.rarity ?? '') : 'empty'}`} title={itemId ? itemDesc(itemId) : undefined}>
      <span className="slot-name">{label}</span>
      {itemId && ITEMS[itemId] ? (
        <>
          <ItemIcon id={itemId} size={30} />
          <span className="iname">{itemName(itemId)}</span>
          <small>{modsText(ITEMS[itemId], t)}</small>
        </>
      ) : (
        <span className="muted">—</span>
      )}
    </div>
  );
  return (
    <div className="panel status-panel" style={{ ['--pc' as never]: p.color }}>
      <div className="tabs">
        {shown.players.map((o, i) => (
          <button key={o.id} className={`chip ${o.id === p.id ? 'on' : ''}`} onClick={() => set({ statusPlayer: o.id })}>
            <Mark i={i} color={o.color} /> {o.name}
          </button>
        ))}
      </div>
      <div className="status-grid">
        <div className="status-stage">
          <div className="equip-col">
            {cell(t('slot.weapon'), p.equipment.weapon)}
            {cell(t('slot.shield'), p.equipment.shield)}
            {cell(t('slot.magic'), p.offenseMagic)}
          </div>
          <MiniStage className="status-fig" camera={[0, 0.85, 3]}>
            <HeroFigure classId={p.classId} color={p.color} variant={idx} equipment={p.equipment} anim={{ kind: 'idle', t0: 0 }} />
          </MiniStage>
          <div className="equip-col">
            {cell(t('slot.armor'), p.equipment.armor)}
            {cell(t('slot.accessory'), p.equipment.accessory)}
            {cell(t('slot.ward'), p.defenseMagic)}
          </div>
        </div>
        <div className="status-info">
          <h2 style={{ color: p.color }}>
            <Mark i={idx} color={p.color} size={22} /> {p.name}
          </h2>
          <p className="muted">
            {t('common.lv', { n: p.level })} {className(p.classId)} · {t('status.exp', { a: p.exp, b: expToNext(p.level) })}
          </p>
          <p>
            <Icon name="trophy" size={16} /> {t('status.netWorth', { n: scoreOf(shown, p) })} · <Icon name="gold" size={16} /> {p.gold}G
          </p>
          <StatBars stats={{ ...st, hp: p.hp }} />
          <p className="small muted">{t('status.maxHp', { n: st.hp })}</p>
        </div>
      </div>
      <h3>
        <Icon name="bag" /> {t('status.bag')}
      </h3>
      <div className="bag">
        {p.inventory.length === 0 && <p className="muted">{t('status.emptyBag')}</p>}
        {p.inventory.map((itemId, i) => {
          const it = ITEMS[itemId];
          const equipable = canEquip(p, itemId);
          const usable = it.kind === 'consumable' || it.kind === 'offenseMagic' || it.kind === 'defenseMagic';
          return (
            <div key={`${itemId}${i}`} className={`bag-item ${it.rarity}`} title={itemDesc(itemId)}>
              <ItemIcon id={itemId} size={30} />
              <span className="iname">{itemName(itemId)}</span>
              <small className="muted">{modsText(it, t)}</small>
              {canManage && equipable && (
                <button className="btn sm" onClick={() => (sfx.click(), dispatch(p.id, { type: 'EQUIP', item: itemId }))}>
                  {t('status.equip')}
                </button>
              )}
              {canManage && usable && (
                <button className="btn sm" onClick={() => (sfx.click(), dispatch(p.id, { type: 'USE_ITEM', item: itemId }))}>
                  {it.kind === 'consumable' ? t('status.use') : t('status.prepare')}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        {t('common.close')}
      </button>
    </div>
  );
}

function PausePanel() {
  const set = useStore((s) => s.set);
  const t = useT();
  return (
    <div className="panel pause">
      <h2>{t('pause.title')}</h2>
      <button className="btn big primary" onClick={() => set({ modal: null })}>
        <Icon name="play" /> {t('pause.resume')}
      </button>
      <button className="btn big" onClick={() => set({ modal: 'settings' })}>
        <Icon name="settings" /> {t('menu.settings')}
      </button>
      <button className="btn big" onClick={() => set({ modal: 'help' })}>
        <Icon name="help" /> {t('menu.help')}
      </button>
      <button
        className="btn big danger"
        onClick={() => {
          quitLocalGame();
          set({ screen: 'menu', modal: null });
        }}
      >
        {t('pause.quit')}
      </button>
      <p className="small muted">{t('pause.autosave')}</p>
    </div>
  );
}
