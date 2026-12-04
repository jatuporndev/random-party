import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { startDevScene } from './host/localHost';
import { lang, useT } from './i18n';
import { useStore } from './store';
import { useShownBattle } from './ui/battleState';
import { HelpPanel, MainMenu, Results, SettingsPanel, Setup } from './ui/Menus';
import { SkipControls } from './ui/SkipControls';
import { Cinematic, Coach } from './ui/Story';

const GlStage = lazy(() => import('./render/Stage').then((m) => ({ default: m.GlStage })));
const MenuBackdrop = lazy(() => import('./render/Stage').then((m) => ({ default: m.MenuBackdrop })));
const Hud = lazy(() => import('./ui/Hud').then((m) => ({ default: m.Hud })));
const BattleOverlay = lazy(() => import('./ui/Battle').then((m) => ({ default: m.BattleOverlay })));
const Gallery = lazy(() => import('./ui/Gallery').then((m) => ({ default: m.Gallery })));

function Iris() {
  const battle = useShownBattle();
  const screen = useStore((s) => s.screen);
  const reduce = useStore((s) => s.settings.reduceMotion);
  const key = `${screen}:${battle ? battle.id : ''}`;
  const prev = useRef(key);
  const [n, setN] = useState(0);
  useEffect(() => {
    if (prev.current !== key) {
      prev.current = key;
      if (!reduce) setN((x) => x + 1);
    }
  }, [key]);
  return n ? <div key={n} className="iris" onAnimationEnd={() => setN(0)} /> : null;
}

export function App() {
  const screen = useStore((s) => s.screen);
  const modal = useStore((s) => s.modal);
  const set = useStore((s) => s.set);
  const calm = useStore((s) => !!s.settings.reduceMotion);
  const t = useT();
  const l = lang();
  useEffect(() => {
    document.documentElement.lang = l;
  }, [l]);
  useEffect(() => startDevScene(), []);
  return (
    <div className={calm ? 'app calm' : 'app'}>
      <Suspense fallback={null}>
        <MenuBackdrop />
        <GlStage />
      </Suspense>
      {screen === 'menu' && <MainMenu />}
      {screen === 'setup' && <Setup />}
      {screen === 'game' && (
        <>
          <Suspense fallback={null}>
            <Hud />
            <BattleOverlay />
          </Suspense>
          <SkipControls />
          <Cinematic />
          <Coach />
        </>
      )}
      {screen === 'results' && <Results />}
      {screen === 'gallery' && (
        <Suspense fallback={null}>
          <Gallery />
        </Suspense>
      )}
      {screen !== 'game' && modal && (
        <div className="modal-back" onClick={(e) => e.target === e.currentTarget && set({ modal: null })}>
          {modal === 'settings' && <SettingsPanel />}
          {modal === 'help' && <HelpPanel />}
        </div>
      )}
      <Iris />
      <div className="rotate-notice">{t('rotate.title')}</div>
    </div>
  );
}
