import { Html, OrbitControls, PerspectiveCamera } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { MAPS, awaiting, battleOf, playerById, type BoardMap, type GameState } from '@rp/core';
import { sfx } from '../audio';
import { BoardLights } from '../render/Lighting';
import { once } from '../render/cache';
import { Tabletop } from '../render/Tabletop';
import { Dice3D } from '../board/Dice3D';
import { BoardWorld, tileTop } from '../board/World';
import { worldMap } from '../board/terrain';
import { anchors } from '../fx/bus';
import { FxStage } from '../fx/FxStage';
import { INTRO, INTRO_SHORT } from '../cutscenes/intro';
import { timeline } from '../present/timeline';
import { useStore } from '../store';
import { Icon, Mark } from '../ui/Icon';
import { className, useT } from '../i18n';
import { HeroFigure, type FigureAnim } from './Figures';

const BoardActive = createContext(true);

export function BoardScene({ active }: { active: boolean }) {
  const shown = useStore((s) => s.shown);
  const [camera, setCamera] = useState<THREE.PerspectiveCamera | null>(null);
  if (!shown) return null;
  const map = worldMap(MAPS[shown.settings.mapId]);
  return (
    <BoardActive.Provider value={active}>
      <PerspectiveCamera ref={setCamera} makeDefault={active} position={[0, 16, 15]} fov={40} near={1} far={120} />
      {active && <Tabletop />}
      <group visible={active}>
        <BoardLights />
        <BoardWorld map={map} labels={active} />
        <Pawns map={map} />
        <Destinations map={map} />
        <Dice3D map={map} origin={(st, m) => pawnWorldPos(st, m, st.players[st.current].id, performance.now())} />
        {active && <FxStage />}
      </group>
      {camera && <CameraRig map={map} camera={camera} enabled={active} />}
    </BoardActive.Provider>
  );
}

function slotOffset(index: number, count: number): [number, number] {
  if (count <= 1) return [0, 0];
  const a = (index / count) * Math.PI * 2 + Math.PI / 4;
  return [Math.cos(a) * 0.42, Math.sin(a) * 0.42];
}

export function pawnWorldPos(shown: GameState, map: BoardMap, playerId: string, now: number): THREE.Vector3 {
  const move = useStore.getState().move;
  const p = playerById(shown, playerId)!;
  if (move && move.playerId === playerId) {
    const chain = [move.from, ...move.path];
    const t = (timeline.time - move.start) / move.stepMs;
    const i = Math.min(chain.length - 1, Math.floor(t));
    const f = Math.min(1, Math.max(0, t - i));
    const a = map.spaces[chain[i]];
    const b = map.spaces[chain[Math.min(chain.length - 1, i + 1)]];
    const hop = Math.sin(f * Math.PI) * 0.45;
    const y = tileTop(map, a) * (1 - f) + tileTop(map, b) * f;
    return new THREE.Vector3(a.x + (b.x - a.x) * f, y + hop, a.z + (b.z - a.z) * f);
  }
  const same = shown.players.filter((o) => o.position === p.position);
  const s = map.spaces[p.position];
  const cer = useStore.getState().pres.ceremony;
  if (cer && s.type === 'castle') {
    const k = (now - cer.start) / cer.each - cer.order.indexOf(playerId);
    const idx = same.indexOf(p);
    const slot = new THREE.Vector3(s.x + (idx - (same.length - 1) / 2) * 0.55, tileTop(map, s), s.z + 1.95);
    const gate = new THREE.Vector3(s.x, tileTop(map, s), s.z + 0.8);
    const f = Math.max(0, Math.min(1, k / 0.75));
    return gate.lerp(slot, f * f * (3 - 2 * f));
  }
  if (s.type === 'town' || s.type === 'castle' || s.type === 'boss') {
    const k = same.indexOf(p);
    return new THREE.Vector3(s.x + (k - (same.length - 1) / 2) * 0.55, tileTop(map, s), s.z + (s.type === 'castle' ? 1.95 : 1.05));
  }
  const [ox, oz] = slotOffset(same.indexOf(p), same.length);
  return new THREE.Vector3(s.x + ox, tileTop(map, s), s.z + oz);
}

function Pawns({ map }: { map: BoardMap }) {
  const shown = useStore((s) => s.shown)!;
  return (
    <>
      {shown.players.map((p, i) => (
        <Pawn key={p.id} id={p.id} map={map} index={i} />
      ))}
    </>
  );
}

function Pawn({ id, map, index }: { id: string; map: BoardMap; index: number }) {
  const ref = useRef<THREE.Group>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const active = useContext(BoardActive);
  const shown = useStore((s) => s.shown)!;
  const moving = useStore((s) => s.move?.playerId === id);
  const p = playerById(shown, id)!;
  const isCurrent = shown.players[shown.current]?.id === id;
  const inBattle = !!battleOf(shown, id);
  const ceremony = useStore((s) => !!s.pres.ceremony);
  const tag = useRef<HTMLDivElement>(null);
  const t = useT();
  const anim: FigureAnim = { kind: moving || ceremony ? 'walk' : 'idle', t0: 0 };
  useEffect(() => {
    anchors.set(id, () => ref.current.getWorldPosition(new THREE.Vector3()));
    return () => {
      anchors.delete(id);
    };
  }, [id]);
  useFrame(({ clock }) => {
    const st = useStore.getState().shown;
    if (!st || !ref.current) return;
    const now = performance.now();
    const pos = pawnWorldPos(st, map, id, now);
    const cer = useStore.getState().pres.ceremony;
    const k = cer ? (now - cer.start) / cer.each - cer.order.indexOf(id) : 1;
    ref.current.visible = k >= 0 && !useStore.getState().pres.shot;
    if (tag.current) tag.current.style.opacity = cer && k >= 0 && k < 1.15 ? '1' : '0';
    ref.current.position.lerp(pos, moving || cer ? 1 : 0.2);
    const mv = useStore.getState().move;
    if (mv && mv.playerId === id) {
      const chain = [mv.from, ...mv.path];
      const i = Math.min(chain.length - 2, Math.max(0, Math.floor((timeline.time - mv.start) / mv.stepMs)));
      const a = map.spaces[chain[i]];
      const b = map.spaces[chain[i + 1]] ?? a;
      if (a !== b) ref.current.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    } else ref.current.rotation.y += (0 - ref.current.rotation.y) * 0.1;
    if (ring.current) ring.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 4) * 0.08);
  });
  return (
    <group ref={ref}>
      {isCurrent && (
        <mesh ref={ring} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.38, 0.5, 32]} />
          <meshBasicMaterial color={p.color} transparent opacity={0.9} />
        </mesh>
      )}
      <group scale={p.skipTurns > 0 ? 0.75 : 1}>
        <HeroFigure classId={p.classId} color={p.color} variant={index} equipment={p.equipment} anim={anim} scale={1.05} shadows={false} />
      </group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={1}>
        <circleGeometry args={[0.32, 20]} />
        <meshBasicMaterial color="#1d2a12" transparent opacity={0.35} depthWrite={false} />
      </mesh>
      {inBattle && active && (
        <Html position={[0, 1.7, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pawn-tag battle"><Icon name="duel" size={18} /></div>
        </Html>
      )}
      {ceremony && active && (
        <Html position={[0, 1.9, 0]} center distanceFactor={12} zIndexRange={[10, 0]}>
          <div ref={tag} className="ceremony-tag" style={{ ['--pc' as never]: p.color, opacity: 0 }}>
            <b>
              <Mark i={index} color={p.color} /> {p.name}
            </b>
            <span>
              {className(p.classId)} · {p.control === 'ai' ? t('ceremony.cpu') : t('ceremony.player', { n: index + 1 })}
            </span>
          </div>
        </Html>
      )}
      {p.skipTurns > 0 && active && (
        <Html position={[0, 1.6, 0]} center distanceFactor={14} zIndexRange={[10, 0]}>
          <div className="pawn-tag"><Icon name="sleep" size={16} /> {p.skipTurns}</div>
        </Html>
      )}
    </group>
  );
}

const SPACE_ICON: Record<string, string> = { empty: 'path', monster: 'monster', treasure: 'treasure', town: 'town', castle: 'castle', event: 'event', trap: 'trap', boss: 'boss', shop: 'town' };

const beamTexture = () =>
  once('tex.beam', () => {
    const c = document.createElement('canvas');
    c.width = 4;
    c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.55, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,1)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 4, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });

function Destinations({ map }: { map: BoardMap }) {
  const shown = useStore((s) => s.shown)!;
  const busy = useStore((s) => s.busy);
  const hover = useStore((s) => s.hoverDest);
  const set = useStore((s) => s.set);
  const dispatch = useStore((s) => s.dispatch);
  const t = useT();
  if (shown.phase !== 'move' || !shown.destinations || busy) return null;
  const cur = shown.players[shown.current];
  if (cur.control !== 'human' || !awaiting(shown).some((a) => a.playerId === cur.id)) return null;
  const path = hover ? (shown.destinations[hover] ?? []) : [];
  const go = (id: string) => {
    set({ hoverDest: null });
    sfx.click();
    dispatch(cur.id, { type: 'MOVE', to: id });
  };
  const over = (id: string) => {
    if (useStore.getState().hoverDest === id) return;
    set({ hoverDest: id });
    sfx.hover();
  };
  return (
    <group>
      {Object.keys(shown.destinations).map((id) => {
        const s = map.spaces[id];
        const y = tileTop(map, s);
        return (
          <group key={id} position={[s.x, 0, s.z]}>
            <DestBeam y={y} hovered={hover === id} onOver={() => over(id)} onOut={() => set({ hoverDest: null })} onClick={() => go(id)} />
            <Html position={[0, y + 2.9, 0]} center zIndexRange={[15, 10]}>
              <button
                className={`dest-chip ${s.type} ${hover === id ? 'hovered' : ''}`}
                aria-label={t(`space.${s.type}` as 'space.empty')}
                onMouseEnter={() => over(id)}
                onMouseLeave={() => set({ hoverDest: null })}
                onClick={() => go(id)}
              >
                <Icon name={SPACE_ICON[s.type] ?? 'path'} size={26} />
              </button>
            </Html>
          </group>
        );
      })}
      {path.slice(0, -1).map((id, i) => {
        const s = map.spaces[id];
        return (
          <mesh key={`${id}${i}`} position={[s.x, tileTop(map, s) + 0.2, s.z]}>
            <sphereGeometry args={[0.16, 12, 12]} />
            <meshBasicMaterial color="#ffe7a6" toneMapped={false} />
          </mesh>
        );
      })}
    </group>
  );
}

const BEAM = '#ffd56b';

function DestBeam({ y, hovered, onOver, onOut, onClick }: { y: number; hovered: boolean; onOver: () => void; onOut: () => void; onClick: () => void }) {
  const beam = useRef<THREE.Mesh>(null!);
  const ring = useRef<THREE.Mesh>(null!);
  const ring2 = useRef<THREE.Mesh>(null!);
  const phase = useRef(Math.random());
  useFrame(({ clock }) => {
    const t = clock.elapsedTime + phase.current;
    const k = (t * 0.8) % 1;
    ring.current.scale.setScalar(1 + k * 0.9);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.9;
    ring2.current.rotation.z = t * 0.6;
    (beam.current.material as THREE.MeshBasicMaterial).opacity = (hovered ? 0.95 : 0.6) + Math.sin(t * 3) * 0.1;
    beam.current.scale.set(hovered ? 1.12 : 1, 1, hovered ? 1.12 : 1);
  });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false } as const;
  return (
    <group>
      <mesh ref={beam} position={[0, y + 1.3, 0]} renderOrder={5}>
        <cylinderGeometry args={[0.82, 0.92, 2.6, 32, 1, true]} />
        <meshBasicMaterial {...add} color={BEAM} map={beamTexture()} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, y + 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} onPointerOver={(e) => (e.stopPropagation(), onOver())} onPointerOut={onOut} onClick={(e) => (e.stopPropagation(), onClick())}>
        <circleGeometry args={[1.05, 32]} />
        <meshBasicMaterial {...add} color={BEAM} opacity={hovered ? 0.6 : 0.35} />
      </mesh>
      <mesh ref={ring2} position={[0, y + 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.98, 1.12, 6, 1]} />
        <meshBasicMaterial {...add} color="#fff1c0" opacity={0.9} />
      </mesh>
      <mesh ref={ring} position={[0, y + 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.9, 1.0, 40, 1]} />
        <meshBasicMaterial {...add} color={BEAM} />
      </mesh>
    </group>
  );
}

const curves = new Map<string, { pos: THREE.CatmullRomCurve3; look: THREE.CatmullRomCurve3; n: number }>();
function curveFor(cut: 'intro' | 'short') {
  let c = curves.get(cut);
  if (!c) {
    const data = cut === 'intro' ? INTRO : INTRO_SHORT;
    const pts = [...data.shots.map((s) => s.pos), data.end.pos].map((p) => new THREE.Vector3(...p));
    const looks = [...data.shots.map((s) => s.look), data.end.look].map((p) => new THREE.Vector3(...p));
    c = { pos: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), look: new THREE.CatmullRomCurve3(looks, false, 'centripetal'), n: data.shots.length };
    curves.set(cut, c);
  }
  return c;
}

const _fitV = new THREE.Vector3();
const _fitR = new THREE.Vector3();
const _fitF = new THREE.Vector3();

function CameraRig({ map, camera, enabled }: { map: BoardMap; camera: THREE.PerspectiveCamera; enabled: boolean }) {
  const controls = useRef<any>(null);
  const focus = useRef(new THREE.Vector3());
  const cine = useRef({ key: -1, t0: 0, cut: 'intro' as 'intro' | 'short', look: new THREE.Vector3() });
  const [cinematic, setCinematic] = useState(false);
  const drag = useRef<{ on: boolean; from: THREE.Vector3 }>({ on: false, from: new THREE.Vector3() });
  const lastKey = useRef('');
  const zoomBack = useRef<number | null>(null);
  const fit = useRef({ key: '', extra: 0, shift: new THREE.Vector3() });
  const bounds = useRef<{ x: number; z: number } | null>(null);
  if (!bounds.current) {
    const sp = Object.values(map.spaces);
    bounds.current = { x: Math.max(...sp.map((p) => Math.abs(p.x))) + 2, z: Math.max(...sp.map((p) => Math.abs(p.z))) + 2 };
  }
  useFrame((_, delta) => {
    const st = useStore.getState();
    const shown = st.shown;
    if (!shown || !controls.current || !enabled) return;
    const shot = st.pres.shot;
    if (shot) {
      if (!cinematic) setCinematic(true);
      const c = curveFor(shot.cut);
      const data = shot.cut === 'intro' ? INTRO : INTRO_SHORT;
      const now = performance.now();
      if (cine.current.key !== shot.key) {
        cine.current.key = shot.key;
        cine.current.t0 = now;
        cine.current.cut = shot.cut;
      }
      const k = Math.min(1, ((now - cine.current.t0) * timeline.rate) / data.shots[shot.i].ms);
      const e = shot.i === 0 ? k * (2 - k) : k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      const u = (shot.i + e) / c.n;
      camera.position.copy(c.pos.getPoint(u));
      cine.current.look.copy(c.look.getPoint(u));
      camera.lookAt(cine.current.look);
      controls.current.target.copy(cine.current.look);
      return;
    }
    if (cinematic) {
      const end = (cine.current.cut === 'intro' ? INTRO : INTRO_SHORT).end;
      camera.position.set(...end.pos);
      controls.current.target.set(...end.look);
      setCinematic(false);
    }
    const cer = st.pres.ceremony;
    const cur = shown.players[shown.current];
    const key = `${shown.current}:${st.move?.playerId ?? ''}:${!!cer}`;
    if (key !== lastKey.current) {
      lastKey.current = key;
      if (st.camFree) st.set({ camFree: false });
    }
    const t: THREE.Vector3 = controls.current.target;
    if (st.camFree || drag.current.on) {
      const b = bounds.current!;
      const cx = THREE.MathUtils.clamp(t.x, -b.x, b.x) - t.x;
      const cz = THREE.MathUtils.clamp(t.z, -b.z, b.z) - t.z;
      if (cx || cz) {
        t.x += cx;
        t.z += cz;
        camera.position.x += cx;
        camera.position.z += cz;
      }
      controls.current.update();
      return;
    }
    const castle = Object.values(map.spaces).find((x) => x.type === 'castle');
    const dests = shown.phase === 'move' && shown.destinations && !st.busy && !st.move && cur.control === 'human' ? Object.keys(shown.destinations) : [];
    const dist = camera.position.distanceTo(t);
    let want: number | null = null;
    if (dests.length) {
      const box = new THREE.Box3().setFromPoints([pawnWorldPos(shown, map, cur.id, performance.now()).setY(0), ...dests.map((id) => new THREE.Vector3(map.spaces[id].x, 0, map.spaces[id].z))]);
      const size = box.getSize(new THREE.Vector3());
      const f = fit.current;
      const fkey = dests.join();
      if (f.key !== fkey) {
        f.key = fkey;
        f.extra = 0;
        f.shift.set(0, 0, 0);
      }
      if (zoomBack.current === null) zoomBack.current = dist;
      controls.current.maxDistance = 50;
      const base = Math.max(size.x * 0.95, size.z * 1.55) + 7 + f.extra;
      want = THREE.MathUtils.clamp(base, Math.min(dist, 50), 50);
      if (Math.abs(dist - want) < 0.3) {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const safe = { l: 150, r: W - 300, t: 170, b: H - 190 };
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (const id of dests) {
          const sp = map.spaces[id];
          _fitV.set(sp.x, tileTop(map, sp) + 2.9, sp.z).project(camera);
          const x = (_fitV.x + 1) * 0.5 * W;
          const y = (1 - _fitV.y) * 0.5 * H;
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
        const out = minX < safe.l || maxX > safe.r || minY < safe.t || maxY > safe.b;
        if (out) {
          const dx = ((safe.l + safe.r) / 2 - (minX + maxX) / 2) / W;
          const dy = ((safe.t + safe.b) / 2 - (minY + maxY) / 2) / H;
          _fitR.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
          _fitF.setFromMatrixColumn(camera.matrixWorld, 2).setY(0).normalize();
          f.shift.addScaledVector(_fitR, -dx * dist * 0.06).addScaledVector(_fitF, -dy * dist * 0.06);
          if (maxX - minX > safe.r - safe.l || maxY - minY > safe.b - safe.t) f.extra = Math.min(f.extra + 0.25, 30);
        }
      }
      box.getCenter(focus.current).add(f.shift);
      focus.current.z += size.z * 0.08;
    } else {
      const moveTarget = cer && castle ? new THREE.Vector3(castle.x, 0, castle.z + 1.2) : st.move ? pawnWorldPos(shown, map, st.move.playerId, performance.now()) : pawnWorldPos(shown, map, cur.id, performance.now());
      focus.current.set(moveTarget.x * 0.85, 0, moveTarget.z * 0.85);
      if (zoomBack.current !== null) {
        want = zoomBack.current;
        if (Math.abs(dist - want) < 0.05) {
          zoomBack.current = null;
          controls.current.maxDistance = 34;
        }
      }
    }
    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 2.2);
    const delta3 = focus.current.clone().sub(t).multiplyScalar(ease);
    t.add(delta3);
    camera.position.add(delta3);
    if (want !== null) {
      const dir = camera.position.clone().sub(t).normalize();
      camera.position.copy(t).addScaledVector(dir, dist + (want - dist) * ease);
    }
    controls.current.update();
  });
  return (
    <OrbitControls
      ref={controls}
      camera={camera}
      enabled={enabled && !cinematic}
      makeDefault
      enablePan
      screenSpacePanning={false}
      panSpeed={1.1}
      mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }}
      touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE }}
      onStart={() => {
        drag.current.on = true;
        drag.current.from.copy(controls.current.target);
      }}
      onEnd={() => {
        drag.current.on = false;
        if (controls.current.target.distanceTo(drag.current.from) > 0.15) useStore.getState().set({ camFree: true });
      }}
      minDistance={9}
      maxDistance={34}
      minPolarAngle={0.5}
      maxPolarAngle={1.22}
      enableDamping
    />
  );
}
