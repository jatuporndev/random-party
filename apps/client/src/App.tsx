import { GlStage } from './render/Stage';
import { useStore } from './store';
import { BattleOverlay } from './ui/Battle';
import { Gallery } from './ui/Gallery';
import { Hud } from './ui/Hud';
import { HelpPanel, MainMenu, Results, SettingsPanel, Setup } from './ui/Menus';
import { SkipControls } from './ui/SkipControls';

export function App() {
  const screen = useStore((s) => s.screen);
  const modal = useStore((s) => s.modal);
  const set = useStore((s) => s.set);
  return (
    <div className="app">
      <GlStage />
      {screen === 'menu' && <MainMenu />}
      {screen === 'setup' && <Setup />}
      {screen === 'game' && (
        <>
          <Hud />
          <BattleOverlay />
          <SkipControls />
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
    </div>
  );
}
