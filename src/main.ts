import './ui/styles.css';
import { GameEngine } from './game/GameEngine.ts';
import { ProfileStore } from './game/ProfileStore.ts';
import { AppUI } from './ui/AppUI.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const uiRoot = document.getElementById('ui-root') as HTMLElement;

const profile = new ProfileStore();
const engine = new GameEngine(canvas, profile);
new AppUI(uiRoot, engine, profile);

window.addEventListener('beforeunload', () => engine.dispose());
