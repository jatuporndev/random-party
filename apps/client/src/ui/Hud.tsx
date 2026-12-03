import { useEffect, useRef, useState } from 'react';
import {
  CLASSES,
  ITEMS,
  MAPS,
  SHOP_STOCK,
  STATUS_LABEL,
  TOWNS,
  awaiting,
  battleOf,
  canEquip,
  equippedStats,
  expToNext,
  playerById,
  scoreOf,
  type GameState,
  type ItemDef,
  type PlayerState,
} from '@rp/core';
import { sfx } from '../audio';
import { humanAwaiting, quitLocalGame } from '../host/localHost';
import { useStore } from '../store';
import { HelpPanel, SettingsPanel, StatBars } from './Menus';

export function Hud() {
  const shown = useStore((s) => s.shown)!;
  const modal = useStore((s) => s.modal);
  useHotkeys(shown);
  return (
    <div className="hud">
      <TopBar shown={shown} />
      <PlayerCards shown={shown} />
      <Banners />
      <Dice />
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
  const cur = shown.players[shown.current];
  return (
    <div className="topbar">
      <div className="round">
        Round <b>{Math.min(shown.round, shown.settings.maxRounds)}</b>/{shown.settings.maxRounds}
      </div>
      <div className="turn-chip" style={{ background: cur.color }}>
        {cur.control === 'ai' ? '🤖 ' : ''}
        {cur.name}'s turn
      </div>
      <div className="top-buttons">
        <button className="btn sm" onClick={() => set({ modal: 'status', statusPlayer: cur.id })} title="Status (I)">
          🎒 Status
        </button>
        <button className="btn sm" onClick={() => set({ modal: 'help' })}>
          ❔
        </button>
        <button className="btn sm" onClick={() => set({ modal: 'pause' })} title="Pause (Esc)">
          ⏸
        </button>
      </div>
    </div>
  );
}

function PlayerCards({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  return (
    <div className="player-cards">
      {shown.players.map((p, i) => {
        const max = equippedStats(p).hp;
        const pct = (p.hp / max) * 100;
        const isCur = i === shown.current;
        return (
          <div key={p.id} className={`pcard ${isCur ? 'cur' : ''}`} style={{ ['--pc' as never]: p.color }} onClick={() => set({ modal: 'status', statusPlayer: p.id })}>
            <div className="pcard-top">
              <span className="pname">
                {p.control === 'ai' && '🤖 '}
                {p.name}
              </span>
              <span className="plv">Lv {p.level}</span>
            </div>
            <div className="pclass">
              {CLASSES[p.classId].name} · 💰 {p.gold}G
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
              {battleOf(shown, p.id) && <span className="tag battle">⚔️ in battle</span>}
              {p.skipTurns > 0 && <span className="tag">💤 skip {p.skipTurns}</span>}
              {p.statuses.map((s) => (
                <span key={s.id} className={`tag ${s.id}`}>
                  {STATUS_LABEL[s.id]}
                </span>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Banners() {
  const banners = useStore((s) => s.banners);
  return (
    <div className="banners">
      {banners.map((b) => (
        <div key={b.id} className={`banner ${b.tone}`}>
          <b>{b.title}</b>
          {b.text && <span>{b.text}</span>}
        </div>
      ))}
    </div>
  );
}

const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

function Dice() {
  const dice = useStore((s) => s.pres.dice);
  const [face, setFace] = useState(1);
  useEffect(() => {
    if (!dice?.rolling) return;
    const t = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70);
    return () => clearInterval(t);
  }, [dice?.rolling]);
  if (!dice) return null;
  const v = dice.rolling ? face : dice.value ?? 1;
  return (
    <div className={`dice-wrap ${dice.rolling ? 'rolling' : 'landed'}`}>
      <div className="die">
        {Array.from({ length: 9 }, (_, i) => (
          <span key={i} className={PIPS[v].includes(i) ? 'pip' : ''} />
        ))}
      </div>
      {!dice.rolling && <div className="dice-label">{v} {v === 1 ? 'step' : 'steps'}</div>}
    </div>
  );
}

function ActionPanel({ shown }: { shown: GameState }) {
  const busy = useStore((s) => s.busy);
  const dispatch = useStore((s) => s.dispatch);
  if (busy || shown.phase === 'battle' || shown.phase === 'gameOver') return null;
  const needs = humanAwaiting(shown);
  const all = awaiting(shown);
  if (shown.pending?.type === 'loot') {
    const need = needs.find((n) => n.kind === 'loot');
    const w = playerById(shown, shown.pending.winnerId)!;
    const l = playerById(shown, shown.pending.loserId)!;
    if (!need) return <div className="action-panel waiting">{w.name} is deciding {l.name}'s fate…</div>;
    const ko = shown.pending.mode === 'ko';
    return (
      <div className="action-panel">
        <h3>
          <span style={{ color: w.color }}>{w.name}</span> won! What do you take from {l.name}?
        </h3>
        <div className="row">
          <button className="btn big primary" onClick={() => (sfx.coin(), dispatch(w.id, { type: 'LOOT', choice: 'gold' }))}>
            💰 Rob {ko ? 'all' : 'half'} their gold ({ko ? l.gold : Math.floor(l.gold / 2)}G)
          </button>
          <button className="btn big" onClick={() => (sfx.click(), dispatch(w.id, { type: 'LOOT', choice: 'item' }))}>
            🎒 {ko ? 'Take a piece of gear' : 'Take up to 3 items'}
          </button>
          <button className="btn big" onClick={() => (sfx.heal(), dispatch(w.id, { type: 'LOOT', choice: 'forgive' }))}>
            🕊️ Forgive
          </button>
        </div>
      </div>
    );
  }
  const cur = shown.players[shown.current];
  if (!all.length) return null;
  if (cur.control === 'ai') return <div className="action-panel waiting">🤖 {cur.name} is thinking…</div>;
  const go = (a: Parameters<typeof dispatch>[1]) => () => {
    sfx.click();
    dispatch(cur.id, a);
  };
  switch (shown.phase) {
    case 'turnStart': {
      const usable = cur.inventory.filter((id) => ITEMS[id].kind === 'consumable');
      return (
        <div className="action-panel">
          <h3>
            <span style={{ color: cur.color }}>{cur.name}</span>, your move!
          </h3>
          <div className="row">
            <button className="btn huge primary pulse" onClick={go({ type: 'ROLL' })}>
              🎲 Roll Dice <kbd>Space</kbd>
            </button>
            {usable.length > 0 && (
              <button className="btn" onClick={() => useStore.getState().set({ modal: 'status', statusPlayer: cur.id })}>
                🧪 Use item
              </button>
            )}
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
            <h3>A rival is standing here!</h3>
            <div className="row">
              {p.targets.map((t) => {
                const o = playerById(shown, t)!;
                return (
                  <button key={t} className="btn big danger" onClick={go({ type: 'CHALLENGE', target: t })}>
                    ⚔️ Challenge {o.name} (Lv {o.level}, {o.gold}G)
                  </button>
                );
              })}
              <button className="btn big" onClick={go({ type: 'CHALLENGE', target: null })}>
                Leave them be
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
        <div className="action-panel">
          <button className="btn huge primary" onClick={go({ type: 'END_TURN' })}>
            End Turn ▶ <kbd>Space</kbd>
          </button>
        </div>
      );
    default:
      return null;
  }
}

function MovePanel({ shown }: { shown: GameState }) {
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  const map = MAPS[shown.settings.mapId];
  const cur = shown.players[shown.current];
  const dests = Object.keys(shown.destinations ?? {});
  const label = (id: string) => {
    const s = map.spaces[id];
    const names: Record<string, string> = { empty: 'Path', monster: 'Monster', treasure: 'Treasure', town: 'Town', castle: 'Castle', event: 'Event', trap: 'Trap', boss: 'BOSS', shop: 'Shop' };
    return s.name ?? `${names[s.type]} · ${s.region}`;
  };
  return (
    <div className="action-panel">
      <h3>Rolled {shown.roll}! Click a glowing space to move.</h3>
      <div className="row wrap">
        {dests.map((id) => (
          <button
            key={id}
            className={`btn sm dest ${map.spaces[id].type}`}
            onMouseEnter={() => set({ hoverDest: id })}
            onMouseLeave={() => set({ hoverDest: null })}
            onClick={() => (sfx.click(), set({ hoverDest: null }), dispatch(cur.id, { type: 'MOVE', to: id }))}
          >
            {label(id)}
          </button>
        ))}
      </div>
    </div>
  );
}

function TownPanel({ shown, player, spaceId }: { shown: GameState; player: PlayerState; spaceId: string }) {
  const dispatch = useStore((s) => s.dispatch);
  const [tab, setTab] = useState<'buy' | 'sell'>('buy');
  const map = MAPS[shown.settings.mapId];
  const town = TOWNS[map.spaces[spaceId].ref ?? ''];
  const stock = SHOP_STOCK[town?.shop ?? 'starter'];
  const max = equippedStats(player).hp;
  const go = (a: Parameters<typeof dispatch>[1]) => () => {
    sfx.click();
    dispatch(player.id, a);
  };
  const sellable = player.inventory;
  return (
    <div className="action-panel town">
      <div className="town-head">
        <h3>🏘️ {town?.name ?? 'Town'}</h3>
        <span className="gold">💰 {player.gold}G</span>
      </div>
      <div className="row">
        <button className="btn primary" disabled={player.hp >= max || player.gold < (town?.innPrice ?? 0)} onClick={go({ type: 'TOWN_REST' })}>
          🛏️ Rest at inn {town?.innPrice ? `(${town.innPrice}G)` : '(free)'} — HP {player.hp}/{max}
        </button>
        <div className="seg">
          <button className={tab === 'buy' ? 'on' : ''} onClick={() => setTab('buy')}>
            Buy
          </button>
          <button className={tab === 'sell' ? 'on' : ''} onClick={() => setTab('sell')}>
            Sell
          </button>
        </div>
        <button className="btn" onClick={go({ type: 'LEAVE' })}>
          Leave town ▶
        </button>
      </div>
      <div className="shop-grid">
        {tab === 'buy' &&
          stock.map((id) => {
            const it = ITEMS[id];
            const restricted = ['weapon', 'shield', 'armor', 'accessory'].includes(it.kind) && !canEquip(player, id);
            return (
              <button key={id} className={`shop-item ${it.rarity}`} disabled={player.gold < it.price} onClick={go({ type: 'BUY', item: id })} title={it.description}>
                <span className="icon">{it.icon}</span>
                <span className="iname">{it.name}</span>
                <span className="imods">{modsText(it)}</span>
                {restricted && <span className="warn">can't equip</span>}
                <span className="price">{it.price}G</span>
              </button>
            );
          })}
        {tab === 'sell' &&
          (sellable.length ? (
            sellable.map((id, i) => {
              const it = ITEMS[id];
              return (
                <button key={`${id}${i}`} className={`shop-item ${it.rarity}`} onClick={go({ type: 'SELL', item: id })}>
                  <span className="icon">{it.icon}</span>
                  <span className="iname">{it.name}</span>
                  <span className="price">+{Math.floor(it.price / 2)}G</span>
                </button>
              );
            })
          ) : (
            <p className="muted">Your bag is empty. Equipped gear can't be sold.</p>
          ))}
      </div>
    </div>
  );
}

export function modsText(it: ItemDef) {
  if (it.mods) return Object.entries(it.mods).map(([k, v]) => `${k.toUpperCase()}${v! > 0 ? '+' : ''}${v}`).join(' ');
  if (it.kind === 'offenseMagic') return `Spell ×${it.power}`;
  if (it.kind === 'defenseMagic') return `Ward −${Math.round((it.power ?? 0) * 100)}%`;
  if (it.effect?.type === 'heal') return `+${it.effect.amount} HP`;
  if (it.effect?.type === 'healFull') return 'Full HP';
  if (it.effect?.type === 'cureStatus') return 'Cure';
  return '';
}

function LogPanel({ shown }: { shown: GameState }) {
  const [open, setOpen] = useState(true);
  const ref = useRef<HTMLDivElement>(null);
  const busy = useStore((s) => s.busy);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [shown.log.length, busy]);
  return (
    <div className={`log-panel ${open ? '' : 'closed'}`}>
      <button className="log-toggle" onClick={() => setOpen(!open)}>
        📜 Log {open ? '▾' : '▸'}
      </button>
      {open && (
        <div className="log" ref={ref}>
          {shown.log.slice(-40).map((l, i) => (
            <div key={i} className={`log-line ${l.kind ?? ''}`}>
              {l.text}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusPanel({ shown }: { shown: GameState }) {
  const id = useStore((s) => s.statusPlayer) ?? shown.players[shown.current].id;
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  const busy = useStore((s) => s.busy);
  const p = playerById(shown, id)!;
  const st = equippedStats(p);
  const cls = CLASSES[p.classId];
  const mine = shown.players[shown.current].id === p.id && p.control === 'human' && !busy;
  const canManage = mine && shown.phase !== 'battle' && shown.phase !== 'move';
  return (
    <div className="panel status-panel" style={{ borderColor: p.color }}>
      <div className="tabs">
        {shown.players.map((o) => (
          <button key={o.id} className={o.id === p.id ? 'on' : ''} style={{ ['--pc' as never]: o.color }} onClick={() => set({ statusPlayer: o.id })}>
            {o.name}
          </button>
        ))}
      </div>
      <div className="status-grid">
        <div>
          <h2 style={{ color: p.color }}>{p.name}</h2>
          <p className="muted">
            Lv {p.level} {cls.name} · EXP {p.exp}/{expToNext(p.level)} · Net worth {scoreOf(shown, p)}G
          </p>
          <StatBars stats={{ ...st, hp: p.hp }} />
          <p className="small muted">Max HP {st.hp} · Gold {p.gold}G · Wins {p.kills}</p>
        </div>
        <div>
          <h3>Equipment</h3>
          {(['weapon', 'shield', 'armor', 'accessory'] as const).map((slot) => {
            const it = p.equipment[slot] ? ITEMS[p.equipment[slot]!] : undefined;
            return (
              <div key={slot} className="equip-row">
                <span className="slot-name">{slot}</span>
                {it ? (
                  <span className={it.rarity}>
                    {it.icon} {it.name} <small className="muted">{modsText(it)}</small>
                  </span>
                ) : (
                  <span className="muted">—</span>
                )}
              </div>
            );
          })}
          <div className="equip-row">
            <span className="slot-name">magic</span>
            <span>{p.offenseMagic ? `${ITEMS[p.offenseMagic].icon} ${ITEMS[p.offenseMagic].name}` : '—'}</span>
          </div>
          <div className="equip-row">
            <span className="slot-name">ward</span>
            <span>{p.defenseMagic ? `${ITEMS[p.defenseMagic].icon} ${ITEMS[p.defenseMagic].name}` : '—'}</span>
          </div>
        </div>
      </div>
      <h3>Bag</h3>
      <div className="bag">
        {p.inventory.length === 0 && <p className="muted">Empty.</p>}
        {p.inventory.map((itemId, i) => {
          const it = ITEMS[itemId];
          const equipable = canEquip(p, itemId);
          const usable = it.kind === 'consumable' || it.kind === 'offenseMagic' || it.kind === 'defenseMagic';
          return (
            <div key={`${itemId}${i}`} className={`bag-item ${it.rarity}`} title={it.description}>
              <span className="icon">{it.icon}</span>
              <span className="iname">
                {it.name}
                <small className="muted"> {modsText(it)}</small>
              </span>
              {canManage && equipable && (
                <button className="btn sm" onClick={() => (sfx.click(), dispatch(p.id, { type: 'EQUIP', item: itemId }))}>
                  Equip
                </button>
              )}
              {canManage && usable && (
                <button className="btn sm" onClick={() => (sfx.click(), dispatch(p.id, { type: 'USE_ITEM', item: itemId }))}>
                  {it.kind === 'consumable' ? 'Use' : 'Prepare'}
                </button>
              )}
            </div>
          );
        })}
      </div>
      <button className="btn primary" onClick={() => set({ modal: null })}>
        Close
      </button>
    </div>
  );
}

function PausePanel() {
  const set = useStore((s) => s.set);
  return (
    <div className="panel pause">
      <h2>Paused</h2>
      <button className="btn big primary" onClick={() => set({ modal: null })}>
        Resume
      </button>
      <button className="btn big" onClick={() => set({ modal: 'settings' })}>
        Settings
      </button>
      <button className="btn big" onClick={() => set({ modal: 'help' })}>
        How to Play
      </button>
      <button
        className="btn big danger"
        onClick={() => {
          quitLocalGame();
          set({ screen: 'menu', modal: null });
        }}
      >
        Save &amp; Quit to Menu
      </button>
      <p className="small muted">The game auto-saves after every action.</p>
    </div>
  );
}
