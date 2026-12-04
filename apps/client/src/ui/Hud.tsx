import { useEffect, useRef, useState } from 'react';
import { ITEMS, MAPS, SHOP_STOCK, TOWNS, awaiting, battleOf, canEquip, equippedStats, expToNext, playerById, scoreOf, type GameState, type ItemDef, type PlayerState } from '@rp/core';
import { sfx } from '../audio';
import { humanAwaiting, quitLocalGame } from '../host/localHost';
import { className, itemDesc, itemName, logLine, placeName, regionName, statusName, townName, useT } from '../i18n';
import { MiniStage } from '../render/Stage';
import { HeroFigure } from '../scene/Figures';
import { useStore } from '../store';
import { CLASS_ICON, Icon, ItemIcon, Mark } from './Icon';
import { IconButton, Ribbon, Sheet } from './kit';
import { HelpPanel, SettingsPanel, StatList } from './Menus';

export function Hud() {
  const shown = useStore((s) => s.shown)!;
  const modal = useStore((s) => s.modal);
  const cinematic = useStore((s) => !!s.pres.shot);
  useHotkeys(shown);
  if (cinematic) return null;
  return (
    <div className="hud">
      <TopBar shown={shown} />
      <PartyCoins shown={shown} />
      <HeroPlate shown={shown} />
      <Banners />
      <ActionPanel shown={shown} />
      <LogFeed shown={shown} />
      {modal && (
        <div className={`modal-back ${modal}`} onClick={(e) => e.target === e.currentTarget && useStore.getState().set({ modal: null })}>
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
      <div className="topbar" style={{ ['--pc' as never]: cur.color }}>
        <div className="round-medal">
          <small>{t('hud.round')}</small>
          <b>{Math.min(shown.round, shown.settings.maxRounds)}</b>
          <small>/ {shown.settings.maxRounds}</small>
        </div>
        <div className="turn-ribbon">
          <Mark i={shown.current} color={cur.color} size={16} />
          {cur.control === 'ai' && <Icon name="cpu" size={16} />}
          {t('hud.turn', { name: cur.name })}
        </div>
      </div>
      <div className="top-buttons">
        <IconButton icon="bag" label={`${t('hud.status')} (I)`} onClick={() => set({ modal: 'status', statusPlayer: cur.id })} />
        <IconButton icon="help" label={t('menu.help')} onClick={() => set({ modal: 'help' })} />
        <IconButton icon="pause" label={t('pause.title')} onClick={() => set({ modal: 'pause' })} />
      </div>
    </>
  );
}

function HpRing({ pct, children, size }: { pct: number; children: React.ReactNode; size: number }) {
  const r = size / 2 - 4;
  const c = 2 * Math.PI * r;
  return (
    <span className="hp-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring-back" />
        <circle cx={size / 2} cy={size / 2} r={r} className={`ring-fill ${pct < 30 ? 'low' : ''}`} strokeDasharray={`${(c * pct) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="ring-face">{children}</span>
    </span>
  );
}

function PartyCoins({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  return (
    <div className="party-coins">
      {shown.players.map((p, i) => {
        const max = equippedStats(p).hp;
        const pct = Math.max(0, (p.hp / max) * 100);
        const cur = i === shown.current;
        return (
          <button key={p.id} className={`coin ${cur ? 'cur' : ''}`} style={{ ['--pc' as never]: p.color }} onClick={() => set({ modal: 'status', statusPlayer: p.id })} title={`${p.name} · ${className(p.classId)}`}>
            <span className="coin-info">
              <b>{p.name}</b>
              <span>
                <Icon name="heart" size={13} /> {p.hp}
                <Icon name="gold" size={13} /> {p.gold}
              </span>
            </span>
            <HpRing pct={pct} size={58}>
              <Icon name={CLASS_ICON[p.classId] ?? 'sword'} size={28} />
            </HpRing>
            <span className="coin-lv">{p.level}</span>
            {battleOf(shown, p.id) && <Icon name="duel" size={18} className="coin-flag" />}
          </button>
        );
      })}
    </div>
  );
}

function HeroPlate({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  const t = useT();
  const i = shown.current;
  const p = shown.players[i];
  const max = equippedStats(p).hp;
  const pct = Math.max(0, (p.hp / max) * 100);
  return (
    <div className="hero-plate" style={{ ['--pc' as never]: p.color }} onClick={() => set({ modal: 'status', statusPlayer: p.id })}>
      <HpRing pct={pct} size={96}>
        <Icon name={CLASS_ICON[p.classId] ?? 'sword'} size={46} />
      </HpRing>
      <span className="plate-lv">{p.level}</span>
      <div className="plate-body">
        <div className="plate-name">
          <Mark i={i} color={p.color} size={14} /> {p.name}
          <small>{className(p.classId)}</small>
        </div>
        <div className="bar hp">
          <i className={pct < 30 ? 'low' : ''} style={{ width: `${pct}%` }} />
          <span>
            {p.hp} / {max}
          </span>
        </div>
        <div className="bar exp">
          <i style={{ width: `${(p.exp / expToNext(p.level)) * 100}%` }} />
        </div>
        <div className="plate-row">
          <span className="gold-count">
            <Icon name="gold" size={18} /> {p.gold}
          </span>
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
          <Icon name={BANNER_ICON[b.tone] ?? 'scroll'} size={28} />
          <span className="banner-text">
            <b>{b.title}</b>
            {b.text && <span>{b.text}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

function Medallion({ icon, label, onClick, pulse }: { icon: string; label: string; onClick: () => void; pulse?: boolean }) {
  return (
    <button className={`medallion ${pulse ? 'pulse' : ''}`} onClick={onClick} title="Space">
      <span className="medallion-face">
        <Icon name={icon} size={50} />
      </span>
      <span className="medallion-label">{label}</span>
    </button>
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
      <div className="decision action-panel">
        <Ribbon>{t('act.won', { w: w.name, l: l.name })}</Ribbon>
        <div className="choice-row">
          <button className="choice" onClick={() => (sfx.coin(), dispatch(w.id, { type: 'LOOT', choice: 'gold' }))}>
            <Icon name="gold" size={44} />
            <b>{ko ? t('act.robAll', { n: l.gold }) : t('act.robHalf', { n: Math.floor(l.gold / 2) })}</b>
          </button>
          <button className="choice" onClick={() => (sfx.click(), dispatch(w.id, { type: 'LOOT', choice: 'item' }))}>
            <Icon name="bag" size={44} />
            <b>{ko ? t('act.takeGear') : t('act.takeItems')}</b>
          </button>
          <button className="choice" onClick={() => (sfx.heal(), dispatch(w.id, { type: 'LOOT', choice: 'forgive' }))}>
            <Icon name="heart" size={44} />
            <b>{t('act.forgive')}</b>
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
              <button className="side-medal" onClick={() => useStore.getState().set({ modal: 'status', statusPlayer: cur.id })} title={t('act.useItem')}>
                <Icon name="potion" size={30} />
                <small>{t('act.useItem')}</small>
              </button>
            )}
            <Medallion icon="dice" label={t('act.roll')} onClick={go({ type: 'ROLL' })} pulse />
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
          <div className="decision action-panel">
            <Ribbon>{t('act.rival')}</Ribbon>
            <div className="choice-row">
              {p.targets.map((tg) => {
                const o = playerById(shown, tg)!;
                return (
                  <button key={tg} className="choice danger" style={{ ['--pc' as never]: o.color }} onClick={go({ type: 'CHALLENGE', target: tg })}>
                    <Icon name="duel" size={44} />
                    <b>{t('act.challenge', { name: o.name, lv: o.level, gold: o.gold })}</b>
                  </button>
                );
              })}
              <button className="choice" onClick={go({ type: 'CHALLENGE', target: null })}>
                <Icon name="next" size={44} />
                <b>{t('act.leave')}</b>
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
            <Medallion icon="next" label={t('act.endTurn')} onClick={go({ type: 'END_TURN' })} />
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
    return t(`space.${s.type}` as 'space.empty');
  };
  return (
    <div className="move-hint">
      <div className="rolled">
        <Icon name="dice" size={30} />
        <b>{shown.roll ?? 0}</b>
      </div>
      <div className="dest-row">
        {dests.map((id) => {
          const s = map.spaces[id];
          return (
            <button
              key={id}
              className={`dest-chip ${s.type} ${hover === id ? 'hovered' : ''}`}
              onMouseEnter={() => set({ hoverDest: id })}
              onMouseLeave={() => set({ hoverDest: null })}
              onFocus={() => set({ hoverDest: id })}
              onClick={() => {
                sfx.click();
                set({ hoverDest: null });
                dispatch(cur.id, { type: 'MOVE', to: id });
              }}
            >
              <span className="dest-icon">
                <Icon name={SPACE_ICON[s.type] ?? 'path'} size={26} />
              </span>
              <b>{label(id)}</b>
              <small>{regionName(s.region)}</small>
            </button>
          );
        })}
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
  const modal = useStore((s) => s.modal);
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
  if (modal) return null;
  return (
    <div className="modal-back town-back">
      <Sheet className="town-sheet" title={town ? townName(ref) : t('space.town')}>
        <div className="town-head">
          <button className="inn" disabled={player.hp >= max || player.gold < (town?.innPrice ?? 0)} onClick={go({ type: 'TOWN_REST' })}>
            <span className="socket big">
              <Icon name="inn" size={34} />
            </span>
            <span>
              <b>{t('town.rest')}</b>
              <small>
                {town?.innPrice ? `${town.innPrice}G` : t('town.free')} · <Icon name="heart" size={12} /> {player.hp}/{max}
              </small>
            </span>
          </button>
          <div className="tabs">
            <button className={tab === 'buy' ? 'on' : ''} onClick={() => setTab('buy')}>
              {t('town.buy')}
            </button>
            <button className={tab === 'sell' ? 'on' : ''} onClick={() => setTab('sell')}>
              {t('town.sell')}
            </button>
          </div>
          <span className="purse">
            <Icon name="gold" size={22} /> {player.gold}
          </span>
        </div>
        <div className="shop-grid">
          {tab === 'buy' &&
            stock.map((id) => {
              const it = ITEMS[id];
              const restricted = ['weapon', 'shield', 'armor', 'accessory'].includes(it.kind) && !canEquip(player, id);
              const diff = restricted ? [] : statDiff(player, it);
              return (
                <button key={id} className={`ware ${it.rarity}`} disabled={player.gold < it.price} onClick={go({ type: 'BUY', item: id })} title={itemDesc(id)}>
                  <span className="socket">
                    <ItemIcon id={id} size={36} />
                  </span>
                  <span className="ware-text">
                    <b>{itemName(id)}</b>
                    <small>
                      {diff.length
                        ? diff.map(([k, d]) => (
                            <span key={k} className={d > 0 ? 'up' : 'down'}>
                              {t(`stat.${k}` as 'stat.hp')} {d > 0 ? '+' : ''}
                              {d}{' '}
                            </span>
                          ))
                        : modsText(it, t)}
                      {restricted && <em className="warn">{t('town.cantEquip')}</em>}
                    </small>
                  </span>
                  <span className="price">
                    {it.price}
                    <Icon name="gold" size={16} />
                  </span>
                </button>
              );
            })}
          {tab === 'sell' &&
            (player.inventory.length ? (
              player.inventory.map((id, i) => {
                const it = ITEMS[id];
                return (
                  <button key={`${id}${i}`} className={`ware ${it.rarity}`} onClick={go({ type: 'SELL', item: id })}>
                    <span className="socket">
                      <ItemIcon id={id} size={36} />
                    </span>
                    <span className="ware-text">
                      <b>{itemName(id)}</b>
                      <small>{modsText(it, t)}</small>
                    </span>
                    <span className="price">
                      +{Math.floor(it.price / 2)}
                      <Icon name="gold" size={16} />
                    </span>
                  </button>
                );
              })
            ) : (
              <p className="fine">{t('town.empty')}</p>
            ))}
        </div>
        <div className="sheet-actions">
          <button className="btn" onClick={go({ type: 'LEAVE' })}>
            {t('town.leave')}
          </button>
        </div>
      </Sheet>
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

function LogFeed({ shown }: { shown: GameState }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const busy = useStore((s) => s.busy);
  const t = useT();
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [shown.log.length, busy, open]);
  const lines = shown.log.slice(open ? -40 : -3);
  return (
    <div className={`log-feed ${open ? 'open' : ''}`}>
      <IconButton icon="scroll" label={t('hud.log')} size={18} className="small" onClick={() => setOpen(!open)} />
      <div className="log" ref={ref}>
        {lines.map((l, i) => (
          <div key={shown.log.length - lines.length + i} className={`log-line ${l.kind ?? ''}`}>
            {logLine(l.text)}
          </div>
        ))}
      </div>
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
    <div className={`gear-slot ${itemId ? (ITEMS[itemId]?.rarity ?? '') : 'empty'}`} title={itemId ? `${itemName(itemId)} · ${itemDesc(itemId)}` : label}>
      <span className="socket">{itemId && ITEMS[itemId] ? <ItemIcon id={itemId} size={34} /> : null}</span>
      <span className="gear-text">
        <small>{label}</small>
        {itemId && ITEMS[itemId] ? <b>{itemName(itemId)}</b> : <b className="none">—</b>}
      </span>
    </div>
  );
  return (
    <Sheet className="status-panel" title={p.name}>
      <div className="who-tabs">
        {shown.players.map((o, i) => (
          <button key={o.id} className={o.id === p.id ? 'on' : ''} style={{ ['--pc' as never]: o.color }} onClick={() => set({ statusPlayer: o.id })} title={o.name}>
            <Icon name={CLASS_ICON[o.classId] ?? 'sword'} size={22} />
            <Mark i={i} color={o.color} size={11} />
          </button>
        ))}
      </div>
      <div className="doll">
        <div className="gear-col">
          {cell(t('slot.weapon'), p.equipment.weapon)}
          {cell(t('slot.shield'), p.equipment.shield)}
          {cell(t('slot.magic'), p.offenseMagic)}
        </div>
        <div className="doll-fig">
          <MiniStage className="status-fig" camera={[0, 0.85, 3]}>
            <HeroFigure classId={p.classId} color={p.color} variant={idx} equipment={p.equipment} anim={{ kind: 'idle', t0: 0 }} />
          </MiniStage>
          <div className="doll-cap">
            {t('common.lv', { n: p.level })} {className(p.classId)}
            <small>{t('status.exp', { a: p.exp, b: expToNext(p.level) })}</small>
          </div>
        </div>
        <div className="gear-col">
          {cell(t('slot.armor'), p.equipment.armor)}
          {cell(t('slot.accessory'), p.equipment.accessory)}
          {cell(t('slot.ward'), p.defenseMagic)}
        </div>
        <div className="doll-stats">
          <StatList stats={st} hpNow={p.hp} />
          <div className="worth">
            <span>
              <Icon name="trophy" size={18} /> {scoreOf(shown, p)}
            </span>
            <span>
              <Icon name="gold" size={18} /> {p.gold}
            </span>
          </div>
        </div>
      </div>
      <h3>
        <Icon name="bag" size={20} /> {t('status.bag')}
      </h3>
      <div className="bag">
        {p.inventory.length === 0 && <p className="fine">{t('status.emptyBag')}</p>}
        {p.inventory.map((itemId, i) => {
          const it = ITEMS[itemId];
          const equipable = canEquip(p, itemId);
          const usable = it.kind === 'consumable' || it.kind === 'offenseMagic' || it.kind === 'defenseMagic';
          return (
            <div key={`${itemId}${i}`} className={`bag-item ${it.rarity}`} title={itemDesc(itemId)}>
              <span className="socket">
                <ItemIcon id={itemId} size={34} />
              </span>
              <b>{itemName(itemId)}</b>
              <small>{modsText(it, t)}</small>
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
      <div className="sheet-actions">
        <button className="btn primary" onClick={() => set({ modal: null })}>
          {t('common.close')}
        </button>
      </div>
    </Sheet>
  );
}

function PausePanel() {
  const set = useStore((s) => s.set);
  const t = useT();
  return (
    <div className="pause-menu">
      <h2 className="title-gold">{t('pause.title')}</h2>
      <nav className="menu-list">
        <button className="menu-item" onClick={() => set({ modal: null })}>
          <i className="gem" />
          {t('pause.resume')}
        </button>
        <button className="menu-item" onClick={() => set({ modal: 'settings' })}>
          <i className="gem" />
          {t('menu.settings')}
        </button>
        <button className="menu-item" onClick={() => set({ modal: 'help' })}>
          <i className="gem" />
          {t('menu.help')}
        </button>
        <button
          className="menu-item danger"
          onClick={() => {
            quitLocalGame();
            set({ screen: 'menu', modal: null });
          }}
        >
          <i className="gem" />
          {t('pause.quit')}
        </button>
      </nav>
      <p className="fine">{t('pause.autosave')}</p>
    </div>
  );
}
