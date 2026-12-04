import {
  ITEMS,
  applyAction,
  awaiting,
  createGame,
  nextAiStep,
  playerById,
  randomSeed,
  type BattleState,
  type GameAction,
  type GameEvent,
  type GameState,
  type NewGameOptions,
} from '@rp/core';
import { playMusic, sfx } from '../audio';
import { IMPACT_AT } from '../rig/types';
import { startTimelineTicker, timeline } from '../present/timeline';
import { useStore } from '../store';

const SAVE_KEY = 'rp.save.v1';

function devSeed(): number | null {
  if (!import.meta.env.DEV) return null;
  const v = new URLSearchParams(location.search).get('seed');
  return v ? Number(v) >>> 0 : null;
}
const seedOr = (fallback: () => number) => devSeed() ?? fallback();
function wait(ms: number) {
  timeline.speed = useStore.getState().settings.speed;
  return timeline.wait(ms);
}
let stopTicker: (() => void) | null = null;

let state: GameState | null = null;
let queue: { events: GameEvent[]; state: GameState }[] = [];
let presenting = false;
let aiSeed = seedOr(randomSeed);
let aiToken = 0;

export function hasSave(): boolean {
  return !!localStorage.getItem(SAVE_KEY);
}

export function startLocalGame(opts: Omit<NewGameOptions, 'seed'>) {
  const s = createGame({ ...opts, seed: seedOr(randomSeed) });
  load(s);
}

export function continueLocalGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    load(JSON.parse(raw) as GameState);
    return true;
  } catch {
    localStorage.removeItem(SAVE_KEY);
    return false;
  }
}

export function quitLocalGame() {
  state = null;
  queue = [];
  aiToken++;
  timeline.cancel();
  useStore.getState().set({ shown: null, busy: false, move: null, pres: { fx: [] }, modal: null, handoff: null });
  playMusic('menu');
}

function load(s: GameState) {
  timeline.cancel();
  stopTicker ??= startTimelineTicker();
  state = s;
  queue = [];
  presenting = false;
  aiSeed = seedOr(randomSeed);
  const store = useStore.getState();
  store.set({
    shown: s,
    busy: false,
    move: null,
    pres: { fx: [], battle: s.battles.find((b) => b.id === s.activeBattle) },
    modal: null,
    handoff: null,
    screen: s.phase === 'gameOver' ? 'results' : 'game',
    dispatch,
  });
  playMusic(s.phase === 'battle' ? 'battle' : 'board');
  save();
  scheduleAi();
}

function save() {
  if (!state) return;
  if (state.phase === 'gameOver') localStorage.removeItem(SAVE_KEY);
  else localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

export function dispatch(playerId: string, action: GameAction) {
  if (!state) return;
  const r = applyAction(state, playerId, action);
  if (!r.ok) {
    useStore.getState().pushBanner({ title: 'Not allowed', text: r.error, tone: 'bad' });
    sfx.bad();
    return;
  }
  state = r.state;
  save();
  queue.push({ events: r.events, state: r.state });
  void pump();
}

async function pump() {
  if (presenting) return;
  presenting = true;
  const alive = timeline.token();
  const store = useStore.getState();
  store.set({ busy: true });
  while (queue.length) {
    const item = queue.shift()!;
    for (const e of item.events) {
      if (!alive()) break;
      await present(e, item.state);
    }
    if (!alive()) {
      presenting = false;
      return;
    }
    useStore.getState().set({ shown: item.state });
    if (item.state.phase === 'gameOver') {
      await wait(1200);
      useStore.getState().set({ screen: 'results' });
      playMusic('menu');
    }
  }
  useStore.getState().set({ busy: false });
  presenting = false;
  timeline.endSkip();
  scheduleAi();
}

function scheduleAi() {
  const token = ++aiToken;
  if (!state || presenting || state.phase === 'gameOver') return;
  const step = nextAiStep(state, aiSeed);
  if (!step) return;
  const quick = step.action.type === 'OFFENSE' || step.action.type === 'DEFENSE' || step.action.type === 'BUY' || step.action.type === 'EQUIP';
  void wait(quick ? 350 : 650).then(() => {
    if (token !== aiToken || !state || presenting) return;
    const again = nextAiStep(state, aiSeed);
    if (again) dispatch(again.playerId, again.action);
  });
}

export function skipPresentation() {
  if (presenting) timeline.skip();
}

export function humanAwaiting(s: GameState) {
  return awaiting(s).filter((a) => playerById(s, a.playerId)?.control === 'human');
}

function name(s: GameState, id: string) {
  return playerById(s, id)?.name ?? '???';
}

function snapshotBattle(): BattleState | undefined {
  const b = useStore.getState().pres.battle;
  return b ? structuredClone(b) : undefined;
}

async function present(e: GameEvent, final: GameState) {
  const st = useStore.getState();
  switch (e.type) {
    case 'turn': {
      const p = playerById(final, e.playerId);
      if (!p) return;
      sfx.turn();
      st.pushBanner({ title: `${p.name}'s turn`, text: `Round ${e.round}`, tone: 'info' });
      await wait(500);
      return;
    }
    case 'rolled': {
      st.setPres({ dice: { value: null, rolling: true } });
      sfx.dice();
      await wait(750);
      st.setPres({ dice: { value: e.value, rolling: false } });
      sfx.diceLand();
      await wait(650);
      return;
    }
    case 'moved': {
      const shown = st.shown!;
      const from = playerById(shown, e.playerId)!.position;
      const stepMs = 260 / st.settings.speed;
      st.set({ move: { playerId: e.playerId, path: e.path, from, start: performance.now(), stepMs } });
      for (let i = 0; i < e.path.length; i++) {
        await wait(260);
        sfx.step();
      }
      await wait(120);
      st.set({ move: null, shown: { ...shown, players: shown.players.map((p) => (p.id === e.playerId ? { ...p, position: e.path[e.path.length - 1] } : p)) } });
      st.setPres({ dice: undefined });
      return;
    }
    case 'battleStart': {
      st.setPres({ battle: e.battle, battleResult: undefined, fx: [], reveal: undefined });
      playMusic(e.battle.kind === 'boss' ? 'boss' : 'battle');
      sfx.card();
      await wait(900);
      return;
    }
    case 'initiative': {
      const b = snapshotBattle();
      if (b) {
        b.first = e.first;
        b.attacker = e.first;
        b.pickedCard = e.picked;
        b.phase = 'command';
        st.setPres({ battle: b });
        sfx.first();
        st.pushBanner({ title: `${b[e.first].name} goes FIRST!`, tone: 'battle' });
      }
      await wait(1100);
      return;
    }
    case 'exchange': {
      const b = snapshotBattle();
      if (!b) return;
      const r = e.result;
      const atkSide = r.attacker;
      const defSide = atkSide === 'a' ? 'b' : 'a';
      st.setPres({ reveal: { offense: r.offense, defense: r.defense, attacker: atkSide } });
      sfx.card();
      await wait(1000);
      const fx: import('../store').BattleFx[] = [];
      const sounds: (() => void)[] = [];
      let id = Date.now();
      if (r.gaveUp) {
        fx.push({ id: id++, kind: 'giveUp', side: defSide, text: 'GIVE UP' });
        sounds.push(sfx.miss);
      } else if (r.damageToAttacker) {
        fx.push({ id: id++, kind: 'counter', side: atkSide, amount: r.damageToAttacker, text: 'COUNTER!' });
        sounds.push(sfx.counter);
      } else if (r.offense === 'magic' && r.damageToDefender) {
        fx.push({ id: id++, kind: 'magic', side: defSide, amount: r.damageToDefender || undefined });
        sounds.push(sfx.magic);
      } else if (r.damageToDefender) {
        fx.push({ id: id++, kind: 'hit', side: defSide, amount: r.damageToDefender, text: r.offense === 'strike' ? 'STRIKE!' : undefined });
        if (r.offense === 'strike' || r.damageToDefender > b[defSide].maxHp * 0.3) sounds.push(sfx.bigHit);
        else sounds.push(sfx.hit);
      } else if (r.offense !== 'skill') {
        fx.push({ id: id++, kind: 'miss', side: defSide, text: 'MISS' });
        sounds.push(sfx.miss);
      }
      if (r.heal) {
        fx.push({ id: id++, kind: 'heal', side: atkSide, amount: r.heal });
        sounds.push(sfx.heal);
      }
      if (r.statusApplied) fx.push({ id: id++, kind: 'status', side: r.statusApplied.target, text: r.statusApplied.status.toUpperCase() });
      if (r.offense === 'skill' && !r.damageToDefender && !r.heal && !r.statusApplied) fx.push({ id: id++, kind: 'skill', side: atkSide, text: r.notes.at(-1) ?? 'SKILL' });
      b[defSide].hp = Math.max(0, b[defSide].hp - r.damageToDefender);
      b[atkSide].hp = Math.max(0, b[atkSide].hp - r.damageToAttacker);
      if (r.heal) b[atkSide].hp = Math.min(b[atkSide].maxHp, b[atkSide].hp + r.heal);
      b.history = [...b.history, r];
      st.setPres({ battle: b, fx, reveal: undefined });
      const impact = IMPACT_AT[r.offense] * 1000;
      void wait(impact).then(() => sounds.forEach((play) => play()));
      await wait(1300 + impact);
      st.setPres({ fx: [] });
      const live = final.battles.find((x) => x.id === b.id);
      if (live && live.phase === 'paused') {
        st.pushBanner({ title: 'To be continued…', text: `${b.a.name} vs ${b.b.name} resumes next turn`, tone: 'battle' });
        await wait(900);
        st.setPres({ battle: undefined, fx: [], reveal: undefined });
        playMusic('board');
      } else if (live) st.setPres({ battle: live });
      return;
    }
    case 'battleEnd': {
      const b = snapshotBattle();
      if (!b) return;
      const W = b[e.winner];
      const playerWon = W.kind === 'player';
      const rw = e.rewards;
      const text = e.reason === 'giveUp'
        ? `${b[e.winner === 'a' ? 'b' : 'a'].name} gave up.`
        : rw && (rw.exp || rw.gold)
          ? `+${rw.exp} EXP  +${rw.gold}G${rw.items.length ? `  ${rw.items.map((i) => ITEMS[i]?.icon + ' ' + ITEMS[i]?.name).join(', ')}` : ''}`
          : `${b[e.winner === 'a' ? 'b' : 'a'].name} was defeated.`;
      st.setPres({ battleResult: { winnerName: W.name, text, good: playerWon } });
      if (playerWon) sfx.victory();
      else sfx.defeat();
      await wait(2600);
      st.setPres({ battle: undefined, battleResult: undefined, fx: [], reveal: undefined });
      playMusic('board');
      return;
    }
    case 'levelUp':
      sfx.levelUp();
      st.pushBanner({ title: `${name(final, e.playerId)} reached Lv ${e.level}!`, tone: 'good' });
      await wait(700);
      return;
    case 'gold':
      if (e.amount > 0) sfx.coin();
      else if (e.amount < 0) sfx.bad();
      st.pushBanner({ title: `${e.amount >= 0 ? '+' : ''}${e.amount}G`, text: name(final, e.playerId), tone: e.amount >= 0 ? 'good' : 'bad' });
      await wait(450);
      return;
    case 'item':
      sfx.coin();
      st.pushBanner({ title: `${ITEMS[e.item]?.icon} ${ITEMS[e.item]?.name}`, text: `${name(final, e.playerId)} got an item!`, tone: 'good' });
      await wait(600);
      return;
    case 'heal':
      if (e.amount > 0) sfx.heal();
      await wait(300);
      return;
    case 'damage':
      sfx.hit();
      st.pushBanner({ title: `-${e.amount} HP`, text: name(final, e.playerId), tone: 'bad' });
      await wait(450);
      return;
    case 'event':
      sfx.event();
      await wait(900);
      return;
    case 'gameOver':
      sfx.victory();
      return;
  }
}
