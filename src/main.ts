import './ui/styles.css';
import { preloadAssets } from './game/AssetLoader.ts';
import { GameEngine } from './game/GameEngine.ts';
import { ProfileStore } from './game/ProfileStore.ts';
import { AppUI } from './ui/AppUI.ts';

async function boot(): Promise<void> {
  // Preload CC0 Kenney GLB models before constructing the showcase kart so frame 0 shows real 3D models
  await preloadAssets();

  const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
  const uiRoot = document.getElementById('ui-root') as HTMLElement;

  const profile = new ProfileStore();
  const engine = new GameEngine(canvas, profile);
  const ui = new AppUI(uiRoot, engine, profile);

  // PWA Service Worker registration & install prompt capture
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Ignore SW errors in restricted environments
    });
  }
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    ui.setInstallPrompt(e as BeforeInstallPromptEvent);
  });

  window.addEventListener('beforeunload', () => engine.dispose());
}

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

void boot();
