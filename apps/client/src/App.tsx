import { useEffect, useRef, useState } from 'react';
import { startDevScene } from './host/localHost';
import { lang, useT } from './i18n';
import { GlStage, MenuBackdrop } from './render/Stage';
import { useStore } from './store';
import { BattleOverlay, useShownBattle } from './ui/Battle';
import { Gallery } from './ui/Gallery';
import { Hud } from './ui/Hud';
import { HelpPanel, MainMenu, Results, SettingsPanel, Setup } from './ui/Menus';
import { SkipControls } from './ui/SkipControls';
import { Cinematic, Coach } from './ui/Story';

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
  const t = useT();
  const l = lang();
  useEffect(() => {
    document.documentElement.lang = l;
  }, [l]);
  useEffect(() => startDevScene(), []);
  return (
    <div className="app">
      <MenuBackdrop />
      <GlStage />
      {screen === 'menu' && <MainMenu />}
      {screen === 'setup' && <Setup />}
      {screen === 'game' && (
        <>
          <Hud />
          <BattleOverlay />
          <SkipControls />
          <Cinematic />
          <Coach />
        </>
      )}
      {screen === 'results' && <Results />}
      {screen === 'gallery' && <Gallery />}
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
