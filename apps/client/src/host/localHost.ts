import {
  applyAction,
  awaiting,
  createGame,
  mapOf,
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
import { BOUNCES, DICE_MS } from '../board/timing';
import { INTRO, INTRO_SHORT } from '../cutscenes/intro';
import { emptyStats } from '../ending/awards';
import { simulateGame } from './simulate';
import { emitAt } from '../fx/bus';
import { fighterName, itemName, logLine, t } from '../i18n';
import { IMPACT_AT } from '../rig/types';
import { PACE, startTimelineTicker, timeline } from '../present/timeline';
import { useStore } from '../store';

const SAVE_KEY = 'rp.save.v1';
const STATS_KEY = 'rp.stats.v1';

function devSeed(): number | null {
  if (!import.meta.env.DEV) return null;
  const v = new URLSearchParams(location.search).get('seed');
  return v ? Number(v) >>> 0 : null;
}
const seedOr = (fallback: () => number) => devSeed() ?? fallback();
let battleMode: 'full' | 'short' | 'skip' = 'full';
let skipped: BattleState | null = null;

const STEP_MS = 300;

function wait(ms: number) {
  timeline.speed = useStore.getState().settings.speed * PACE;
  timeline.boost = battleMode === 'short' ? 3 : 1;
  if (battleMode === 'skip') return Promise.resolve();
  return timeline.wait(ms);
}

function humanIn(s: GameState, b: { a: { kind: string; id: string }; b: { kind: string; id: string } }) {
  return [b.a, b.b].some((c) => c.kind === 'player' && playerById(s, c.id)?.control === 'human');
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
  useStore.getState().set({ stats: emptyStats(), lastSetup: opts });
  load(s);
  void opening(s);
}

async function opening(s: GameState) {
  presenting = true;
  const alive = timeline.token();
  const st = useStore.getState();
  st.set({ busy: true });
  const seen = localStorage.getItem('rp.seenIntro') === '1';
  const cut = seen ? INTRO_SHORT : INTRO;
  for (let i = 0; i < cut.shots.length && alive(); i++) {
    st.setPres({ shot: { i, cut: seen ? 'short' : 'intro', key: performance.now() } });
    await wait(cut.shots[i].ms);
  }
  localStorage.setItem('rp.seenIntro', '1');
  st.setPres({ shot: undefined });
  timeline.endSkip();
  if (alive()) {
    const each = 1300;
    st.setPres({ ceremony: { start: performance.now(), each, order: s.players.map((p) => p.id) } });
    for (let i = 0; i < s.players.length && alive(); i++) {
      sfx.turn();
      await wait(each);
    }
    st.setPres({ ceremony: undefined });
    if (alive()) {
      sfx.levelUp();
      st.setPres({ roundCard: true });
      await wait(1500);
    }
  }
  st.setPres({ ceremony: undefined, shot: undefined, roundCard: undefined });
  useStore.getState().set({ busy: false });
  presenting = false;
  timeline.endSkip();
  scheduleAi();
}

export function startDevScene() {
  if (!import.meta.env.DEV) return;
  const scene = new URLSearchParams(location.search).get('scene');
  if (scene === 'results') load(simulateGame(devSeed() ?? 7, 4, 6).state);
  if (scene === 'battle') load(simulateGame(devSeed() ?? 7, 2, 8, (s) => s.phase === 'battle').state);
}

export function playAgain() {
  const setup = useStore.getState().lastSetup;
  if (!setup) return false;
  startLocalGame(setup);
  return true;
}

function saveStats() {
  localStorage.setItem(STATS_KEY, JSON.stringify(useStore.getState().stats));
}

export function continueLocalGame(): boolean {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const stats = localStorage.getItem(STATS_KEY);
    useStore.getState().set({ stats: stats ? { ...emptyStats(), ...JSON.parse(stats) } : emptyStats() });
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
    ending: { start: performance.now(), skipped: false },
    dispatch,
  });
  playMusic(s.phase === 'gameOver' ? 'victory' : s.phase === 'battle' ? 'battle' : 'board');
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
    useStore.getState().pushBanner({ title: t('banner.notAllowed'), text: logLine(r.error ?? ''), tone: 'bad' });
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
      useStore.getState().set({ screen: 'results', ending: { start: performance.now(), skipped: false } });
      playMusic('victory');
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

export function skipBeat() {
  if (presenting) timeline.skipBeat();
}

export function isPresenting() {
  return presenting;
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
      st.pushBanner({ title: t('hud.turn', { name: p.name }), text: t('banner.round', { n: e.round }), tone: 'info' });
      await wait(500);
      return;
    }
    case 'rolled': {
      st.setPres({ dice: { value: e.value, rolling: true, t0: performance.now() } });
      sfx.dice();
      for (let i = 1; i < BOUNCES.length; i++) void wait(BOUNCES[i] * DICE_MS).then(() => sfx.diceLand());
      await wait(DICE_MS);
      st.setPres({ dice: { value: e.value, rolling: false, t0: useStore.getState().pres.dice?.t0 } });
      await wait(450);
      return;
    }
    case 'moved': {
      const shown = st.shown!;
      const from = playerById(shown, e.playerId)!.position;
      const stepMs = STEP_MS / (st.settings.speed * PACE);
      st.set({ move: { playerId: e.playerId, path: e.path, from, start: performance.now(), stepMs } });
      for (let i = 0; i < e.path.length; i++) {
        await wait(STEP_MS);
        sfx.step(mapOf(shown).spaces[e.path[i]]?.region);
      }
      await wait(120);
      st.set({ move: null, shown: { ...shown, players: shown.players.map((p) => (p.id === e.playerId ? { ...p, position: e.path[e.path.length - 1] } : p)) } });
      st.setPres({ dice: undefined });
      return;
    }
    case 'battleStart': {
      battleMode = humanIn(final, e.battle) ? 'full' : (st.settings.aiBattles ?? 'short');
      skipped = e.battle;
      if (battleMode === 'skip') return;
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
        st.setPres({ battle: b, flip: { first: e.first, picked: e.picked, name: b[e.first].name } });
        sfx.card();
        await wait(450);
        sfx.first();
      }
      await wait(1100);
      st.setPres({ flip: undefined });
      return;
    }
    case 'exchange': {
      const b = snapshotBattle();
      if (!b) return;
      const r = e.result;
      const atkSide = r.attacker;
      const hitter = b[atkSide];
      if (hitter.kind === 'player' && r.damageToDefender > 0) {
        const stats = useStore.getState().stats;
        stats.bestHit[hitter.id] = Math.max(stats.bestHit[hitter.id] ?? 0, r.damageToDefender);
        saveStats();
      }
      const defSide = atkSide === 'a' ? 'b' : 'a';
      st.setPres({ reveal: { offense: r.offense, defense: r.defense, attacker: atkSide } });
      sfx.card();
      await wait(1000);
      const fx: import('../store').BattleFx[] = [];
      let id = Date.now();
      if (r.gaveUp) {
        fx.push({ id: id++, kind: 'giveUp', side: defSide, text: t('fx.giveUp') });
      } else if (r.damageToAttacker) {
        fx.push({ id: id++, kind: 'counter', side: atkSide, amount: r.damageToAttacker, text: t('fx.counter') });
      } else if (r.offense === 'magic' && r.damageToDefender) {
        fx.push({ id: id++, kind: 'magic', side: defSide, amount: r.damageToDefender || undefined });
      } else if (r.damageToDefender) {
        fx.push({ id: id++, kind: 'hit', side: defSide, amount: r.damageToDefender, text: r.offense === 'strike' ? 'STRIKE!' : undefined });
      } else if (r.offense !== 'skill') {
        fx.push({ id: id++, kind: 'miss', side: defSide, text: t('fx.miss') });
      }
      if (r.heal) {
        fx.push({ id: id++, kind: 'heal', side: atkSide, amount: r.heal });
      }
      if (r.statusApplied) fx.push({ id: id++, kind: 'status', side: r.statusApplied.target, text: r.statusApplied.status.toUpperCase() });
      if (r.offense === 'skill' && !r.damageToDefender && !r.heal && !r.statusApplied) fx.push({ id: id++, kind: 'skill', side: atkSide, text: r.notes.at(-1) ?? 'SKILL' });
      b[defSide].hp = Math.max(0, b[defSide].hp - r.damageToDefender);
      b[atkSide].hp = Math.max(0, b[atkSide].hp - r.damageToAttacker);
      if (r.heal) b[atkSide].hp = Math.min(b[atkSide].maxHp, b[atkSide].hp + r.heal);
      b.history = [...b.history, r];
      st.setPres({ battle: b, fx, reveal: undefined });
      const impact = IMPACT_AT[r.offense] * 1000;
      await wait(1300 + impact);
      st.setPres({ fx: [] });
      const live = final.battles.find((x) => x.id === b.id);
      if (live && live.phase === 'paused') {
        st.pushBanner({ title: t('banner.continued'), text: t('banner.resumes', { a: fighterName(b.a), b: fighterName(b.b) }), tone: 'battle' });
        await wait(900);
        st.setPres({ battle: undefined, fx: [], reveal: undefined });
        playMusic('board');
      } else if (live) st.setPres({ battle: live });
      return;
    }
    case 'battleEnd': {
      if (battleMode === 'skip') {
        battleMode = 'full';
        const name = skipped ? fighterName(skipped[e.winner]) : '';
        st.pushBanner({ title: t('banner.winsBattle', { name }), tone: 'battle' });
        await timeline.wait(1200);
        return;
      }
      const b = snapshotBattle();
      if (!b) return;
      const W = b[e.winner];
      const playerWon = W.kind === 'player';
      const rw = e.rewards;
      const text = e.reason === 'giveUp'
        ? t('battle.gaveUp', { name: fighterName(b[e.winner === 'a' ? 'b' : 'a']) })
        : rw && (rw.exp || rw.gold)
          ? `+${rw.exp} EXP  +${rw.gold}G${rw.items.length ? `  ${rw.items.map((i) => itemName(i)).join(', ')}` : ''}`
          : t('battle.defeated', { name: fighterName(b[e.winner === 'a' ? 'b' : 'a']) });
      st.setPres({ battleResult: { winnerName: fighterName(W), text, good: playerWon } });
      if (playerWon) sfx.victory();
      else sfx.defeat();
      await wait(2600);
      battleMode = 'full';
      st.setPres({ battle: undefined, battleResult: undefined, fx: [], reveal: undefined });
      playMusic('board');
      return;
    }
    case 'levelUp':
      sfx.levelUp();
      emitAt(e.playerId, (p) => [
        { kind: 'rise', at: p, color: '#ffe066', color2: '#ffffff', size: 0.6, dur: 1.4 },
        { kind: 'ring', at: p.clone().setY(p.y + 0.1), color: '#ffd23f', size: 1.6 },
        { kind: 'spark', at: p.clone().setY(p.y + 1), color: '#fff2a8', color2: '#ffd23f', count: 40, size: 1.2 },
        { kind: 'number', at: p.clone().setY(p.y + 1.9), color: '#fff', text: t('fx.lv', { n: e.level }), tone: 'heal', dur: 1.6 },
      ]);
      st.pushBanner({ title: t('banner.levelUp', { name: name(final, e.playerId), n: e.level }), tone: 'good' });
      await wait(700);
      return;
    case 'gold':
      if (e.amount > 0) sfx.coin();
      else if (e.amount < 0) sfx.bad();
      emitAt(e.playerId, (p) => [
        { kind: e.amount >= 0 ? 'coins' : 'dust', at: p.clone().setY(p.y + (e.amount >= 0 ? 1.4 : 0.6)), color: '#ffd23f', color2: '#fff2a8', count: Math.min(24, 6 + Math.abs(e.amount) / 10) },
        { kind: 'number', at: p.clone().setY(p.y + 1.8), color: '#fff', text: `${e.amount >= 0 ? '+' : ''}${e.amount}G`, tone: e.amount >= 0 ? 'heal' : 'hit' },
      ]);
      st.pushBanner({ title: `${e.amount >= 0 ? '+' : ''}${e.amount}G`, text: name(final, e.playerId), tone: e.amount >= 0 ? 'good' : 'bad' });
      await wait(450);
      return;
    case 'item':
      sfx.coin();
      emitAt(e.playerId, (p) => [
        { kind: 'star', at: p.clone().setY(p.y + 1.3), color: '#fff2a8', size: 1.2 },
        { kind: 'spark', at: p.clone().setY(p.y + 1.3), color: '#ffffff', color2: '#8fd3ff', count: 24 },
        { kind: 'number', at: p.clone().setY(p.y + 1.9), color: '#fff', text: itemName(e.item), tone: 'info', dur: 1.6 },
      ]);
      st.pushBanner({ title: itemName(e.item), text: t('banner.gotItem', { name: name(final, e.playerId) }), tone: 'good' });
      await wait(600);
      return;
    case 'heal':
      if (e.amount > 0) {
        sfx.heal();
        emitAt(e.playerId, (p) => [
          { kind: 'rise', at: p, color: '#7cff9a', color2: '#ffffff', size: 0.45, dur: 1 },
          { kind: 'number', at: p.clone().setY(p.y + 1.7), color: '#fff', text: `+${e.amount}`, tone: 'heal' },
        ]);
      }
      await wait(300);
      return;
    case 'damage': {
      const stats = useStore.getState().stats;
      stats.mishaps[e.playerId] = (stats.mishaps[e.playerId] ?? 0) + 1;
      saveStats();
      sfx.hit();
      emitAt(e.playerId, (p) => [
        { kind: 'quake', at: p, color: '#9e9e9e', size: 1.6 },
        { kind: 'star', at: p.clone().setY(p.y + 0.7), color: '#ffffff', size: 0.9 },
        { kind: 'dust', at: p, color: '#d8c7a8', color2: '#ffffff', count: 14 },
        { kind: 'number', at: p.clone().setY(p.y + 1.7), color: '#fff', text: `-${e.amount}`, tone: 'hit' },
      ]);
      st.pushBanner({ title: `-${e.amount} HP`, text: name(final, e.playerId), tone: 'bad' });
      await wait(450);
      return;
    }
    case 'event':
      sfx.event();
      emitAt(e.playerId, (p) => [
        { kind: 'burst', at: p.clone().setY(p.y + 1), color: '#c56cf0', color2: '#f8a5ff', count: 36, size: 0.9 },
        { kind: 'ring', at: p.clone().setY(p.y + 0.1), color: '#f8a5ff', size: 1.4 },
      ]);
      await wait(900);
      return;
    case 'gameOver':
      sfx.victory();
      return;
  }
}
