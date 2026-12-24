import Phaser from 'phaser';
import './ui/styles.css';
import { App } from './ui/app';
import { BattleScene } from './render/battleScene';
import { DPR } from './render/screen';

const app = new App(document.getElementById('ui')!);

// Canvas text is drawn once, so the font has to be ready before the scene starts.
void document.fonts.load('600 16px Fredoka').catch(() => {}).then(() => {
  const host = document.getElementById('game')!;
  const size = () => ({ w: Math.round(host.clientWidth * DPR), h: Math.round(host.clientHeight * DPR) });
  const game = new Phaser.Game({
    type: Phaser.AUTO, // WebGL where available
    parent: host,
    backgroundColor: '#8F9B64',
    scale: { mode: Phaser.Scale.NONE, width: size().w, height: size().h, zoom: 1 / DPR },
    render: { antialias: true, powerPreference: 'high-performance' },
    input: { activePointers: 2 },
    audio: { noAudio: true },
    banner: false,
    scene: new BattleScene(app),
  });
  // Mobile browsers and embedded viewers resize without always saying so.
  const refit = () => { const { w, h } = size(); if (w && h && (w !== game.scale.width || h !== game.scale.height)) game.scale.resize(w, h); };
  new ResizeObserver(refit).observe(host);
  window.visualViewport?.addEventListener('resize', refit);
  if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { game });
});

// `?debug` exposes handles for automated browser tests and balance debugging.
if (new URLSearchParams(location.search).has('debug')) Object.assign(window, { app });

if ('serviceWorker' in navigator && import.meta.env.PROD && import.meta.env.MODE !== 'artifact') {
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js'));
}
