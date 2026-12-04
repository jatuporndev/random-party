import * as THREE from 'three';
import { MONSTERS, type BattleState, type ExchangeResult } from '@rp/core';
import { sfx } from '../audio';
import { logLine, statusName, t } from '../i18n';
import { timeline } from '../present/timeline';
import { IMPACT_AT } from '../rig/types';
import { ELEMENT_COLOR, camFx, fxBus, type Element } from './bus';

export interface Slot {
  center(): THREE.Vector3;
  top(): THREE.Vector3;
  hand(): THREE.Vector3;
  feet(): THREE.Vector3;
}

const MAGIC_ELEMENT: Record<string, Element> = { spark: 'bolt', fireball: 'fire', frostLance: 'ice' };
const MONSTER_ELEMENT: Record<string, Element> = { cindersprite: 'fire', magmallow: 'fire', glacielle: 'ice', frostfang: 'ice', mushwizard: 'poison', grimwolf: 'poison', batling: 'sleep', harpeek: 'sleep', cragmaw: 'earth', bramblebear: 'earth' };
const SKILL_ELEMENT: Record<string, Element> = {
  cleave: 'fire',
  arcaneBurst: 'arcane',
  pickpocket: 'holy',
  sanctuary: 'holy',
  pinningShot: 'bolt',
  bulwark: 'holy',
  ooze: 'poison',
  venomBite: 'poison',
  lullaby: 'sleep',
  boneRattle: 'earth',
  lifeLeech: 'arcane',
  sealGlare: 'arcane',
  quake: 'earth',
};

export function elementOf(battle: BattleState, side: 'a' | 'b', offense: ExchangeResult['offense']): Element {
  const c = battle[side];
  if (offense === 'skill' && c.skill) return SKILL_ELEMENT[c.skill] ?? 'arcane';
  if (c.offenseMagic && MAGIC_ELEMENT[c.offenseMagic]) return MAGIC_ELEMENT[c.offenseMagic];
  if (c.kind === 'monster') return MONSTER_ELEMENT[c.id] ?? (MONSTERS[c.id]?.look.shape === 'wisp' ? 'fire' : 'arcane');
  return 'arcane';
}

const at = (ms: number, alive: () => boolean, fn: () => void) =>
  void timeline.wait(ms).then(() => {
    if (alive()) fn();
  });

export function choreograph(r: ExchangeResult, battle: BattleState, slots: Record<'a' | 'b', Slot>, alive: () => boolean, reduceMotion = false) {
  const atk = slots[r.attacker];
  const defSide = r.attacker === 'a' ? 'b' : 'a';
  const def = slots[defSide];
  const dir = r.attacker === 'a' ? 1 : -1;
  const impact = IMPACT_AT[r.offense] * 1000;
  const el = elementOf(battle, r.attacker, r.offense);
  const [c1, c2] = ELEMENT_COLOR[el];
  const shake = (n: number) => !reduceMotion && camFx.shake(n);

  camFx.focus = dir * 0.5;
  camFx.zoom = r.offense === 'strike' ? 0.9 : 0.5;
  at(impact + 700, alive, () => {
    camFx.focus = 0;
    camFx.zoom = 0;
  });

  if (r.offense === 'magic' || (r.offense === 'skill' && ['arcane', 'bolt', 'fire', 'ice', 'poison', 'sleep'].includes(el))) {
    at(impact - 260, alive, () => sfx.launch());
    at(impact - 260, alive, () => fxBus.emit({ kind: 'bolt', at: atk.hand(), to: def.center(), color: c1, color2: c2, dur: 0.26, size: r.offense === 'skill' ? 1.4 : 1 }));
  }
  if (r.offense === 'attack' || r.offense === 'strike') {
    at(impact - 380, alive, () => fxBus.emit({ kind: 'dust', at: atk.feet(), color: '#d8c7a8', color2: '#ffffff', count: 10 }));
    at(impact - 120, alive, () => sfx.swing());
  }

  at(impact, alive, () => {
    const p = def.center();
    const big = r.offense === 'strike' || r.damageToDefender > battle[defSide].maxHp * 0.3;
    const magical = r.offense === 'magic' || r.offense === 'skill';
    if (r.gaveUp) sfx.miss();
    else if (r.damageToAttacker) sfx.counter();
    else if (r.damageToDefender > 0) {
      if (magical) sfx.element(el);
      else if (big) sfx.bigHit();
      else sfx.hit();
    } else if (!r.hit) sfx.miss();
    if ((r.defense === 'defend' && !magical) || (r.defense === 'magicDefend' && magical)) sfx.block();
    if (r.heal) sfx.heal();
    if (r.gaveUp) {
      fxBus.emit({ kind: 'burst', at: def.center(), color: '#ffffff', color2: '#dfe7ff', count: 30, size: 0.6 });
      fxBus.emit({ kind: 'number', at: def.top(), color: '#fff', text: t('fx.giveUp'), tone: 'info' });
      return;
    }
    if (r.damageToAttacker) {
      const q = atk.center();
      fxBus.emit({ kind: 'star', at: q, color: '#ffb347', size: 1.3 });
      fxBus.emit({ kind: 'ring', at: q, color: '#ffe066', size: 1.1 });
      fxBus.emit({ kind: 'spark', at: q, color: '#ffe066', color2: '#ff7a1a', count: 34, size: 1.2 });
      fxBus.emit({ kind: 'slash', at: def.center().lerp(q, 0.7), color: '#ffffff', size: 0.9, dir: -dir * 0.8 });
      fxBus.emit({ kind: 'number', at: atk.top(), color: '#fff', text: `${t('fx.counter')} -${r.damageToAttacker}`, tone: 'big' });
      timeline.slow(260, 0.35);
      shake(0.75);
      return;
    }
    if (r.defense === 'defend' && (r.offense === 'attack' || r.offense === 'strike')) {
      fxBus.emit({ kind: 'dome', at: def.feet(), color: '#7fb8ff', color2: '#ffffff', size: 0.9, dur: 0.7 });
      fxBus.emit({ kind: 'spark', at: p, color: '#ffffff', color2: '#ffe066', count: 18 });
    }
    if (r.defense === 'magicDefend' && (r.offense === 'magic' || r.offense === 'skill')) {
      fxBus.emit({ kind: 'dome', at: def.feet(), color: '#c08cff', color2: '#ffd6ff', size: 1, dur: 0.8 });
    }
    if (r.damageToDefender > 0) {
      if (r.offense === 'magic' || r.offense === 'skill') {
        fxBus.emit({ kind: 'burst', at: p, color: c1, color2: c2, count: big ? 70 : 45, size: big ? 1.2 : 0.9 });
        fxBus.emit({ kind: 'ring', at: p, color: c2, size: 1.3 });
        if (el === 'earth') fxBus.emit({ kind: 'quake', at: def.feet(), color: c1, size: 3.2 });
      } else {
        fxBus.emit({ kind: 'star', at: p, color: big ? '#fff2a8' : '#ffffff', size: big ? 1.5 : 1 });
        fxBus.emit({ kind: 'slash', at: p, color: '#ffffff', size: big ? 1.1 : 0.85, dir: dir * (r.offense === 'strike' ? 2.2 : 0.6) });
        fxBus.emit({ kind: 'spark', at: p, color: '#ffe066', color2: '#ffffff', count: big ? 40 : 24, size: big ? 1.3 : 1 });
        if (big) fxBus.emit({ kind: 'ring', at: p, color: '#ffd166', size: 1.5 });
      }
      fxBus.emit({ kind: 'number', at: def.top(), color: '#fff', text: `-${r.damageToDefender}`, tone: big ? 'big' : 'hit' });
      if (big) timeline.slow(220, 0.4);
      shake(big ? 0.7 : 0.4);
    } else if (!r.hit) {
      fxBus.emit({ kind: 'dust', at: def.feet(), color: '#e8dcc4', color2: '#ffffff', count: 14 });
      fxBus.emit({ kind: 'number', at: def.top(), color: '#fff', text: t('fx.miss'), tone: 'miss' });
    } else if (r.defense === 'defend' || r.defense === 'magicDefend') {
      fxBus.emit({ kind: 'number', at: def.top(), color: '#fff', text: t('fx.blocked'), tone: 'info' });
    }
    if (r.heal) {
      fxBus.emit({ kind: 'rise', at: atk.feet(), color: '#7cff9a', color2: '#ffffff', size: 0.45, dur: 1 });
      fxBus.emit({ kind: 'number', at: atk.top(), color: '#fff', text: `+${r.heal}`, tone: 'heal' });
    }
    if (r.goldStolen) fxBus.emit({ kind: 'burst', at: def.center(), color: '#ffd23f', color2: '#fff2a8', count: 26, size: 0.7 });
    if (r.statusApplied) {
      const s = slots[r.statusApplied.target];
      at(250, alive, () => fxBus.emit({ kind: 'notes', at: s.top(), color: '#fff', text: statusName(r.statusApplied!.status), tone: 'info', dur: 1.3 }));
    }
    if (r.offense === 'skill' && !r.damageToDefender && !r.heal && !r.statusApplied) {
      fxBus.emit({ kind: 'rise', at: atk.feet(), color: c1, color2: c2, size: 0.5, dur: 0.9 });
      fxBus.emit({ kind: 'number', at: atk.top(), color: '#fff', text: r.notes.length ? logLine(r.notes.at(-1)!) : t('fx.skill'), tone: 'info', dur: 1.6 });
    }
  });
}
