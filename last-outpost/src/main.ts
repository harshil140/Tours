import Phaser from 'phaser';
import './ui/styles.css';
import { App } from './ui/app';
import { BattleScene } from './render/battleScene';

const app = new App(document.getElementById('ui')!);
const game = new Phaser.Game({
  type: Phaser.AUTO, // WebGL where available
  parent: 'game',
  backgroundColor: '#101a14',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  render: { antialias: true, powerPreference: 'high-performance' },
  input: { activePointers: 2 },
  audio: { noAudio: true },
  banner: false,
  scene: new BattleScene(app),
});

// Mobile browsers and embedded viewers resize without always telling the canvas.
const refit = () => game.scale.refresh();
window.visualViewport?.addEventListener('resize', refit);
new ResizeObserver(refit).observe(document.getElementById('game')!);

// Handles for automated browser tests and balance debugging.
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { app, game });

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'artifact') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js'));
}
