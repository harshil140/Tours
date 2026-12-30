import 'pixi.js/unsafe-eval'; // lets PixiJS run under strict content policies
import { loadSave, writeSave } from './core.js';
import { Scene } from './render.js';
import { AudioEngine } from './audio.js';
import { Input } from './input.js';
import { UI } from './ui.js';
import { Game } from './game.js';
import { Rig } from './rig.js';
import { WEAPONS } from './weapons.js';
import { TYPES } from './enemies.js';
import { playerStyle } from './player.js';
import { loadArt, TITLE_URL, RELICS_URL } from './assets.js';

async function boot() {
  const save = loadSave();
  const holder = document.getElementById('game');
  await loadArt();
  document.documentElement.style.setProperty('--title-art', `url("${TITLE_URL}")`);
  document.documentElement.style.setProperty('--relics', `url("${RELICS_URL}")`);
  const scene = new Scene();
  await scene.init(holder, save.settings);
  const audio = new AudioEngine();
  const input = new Input(scene.app.canvas);
  const ui = new UI({ save, audio, input });
  const game = new Game({ scene, audio, input, save, ui });
  ui.game = game;

  input.bindTouch(
    document.getElementById('stickZone'),
    document.getElementById('stick'),
    document.getElementById('knob'),
    document.querySelectorAll('[data-b]'),
  );
  if (matchMedia('(pointer: coarse)').matches) {
    input.touch = true;
    document.body.classList.add('touch');
  }
  addEventListener('touchstart', () => {
    input.touch = true;
    document.body.classList.add('touch');
  }, { passive: true });
  for (const type of ['pointerdown', 'keydown', 'touchend']) addEventListener(type, () => audio.unlock(), { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      game.pause();
      writeSave(save);
      audio.ctx?.suspend();
    } else audio.ctx?.resume();
  });
  addEventListener('pagehide', () => writeSave(save));

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    game.update(dt);
    scene.render();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  document.getElementById('loading').remove();
  ui.menu();
  window.shadowReaper = game;
  game.dev = { Rig, WEAPONS, TYPES, playerStyle }; // used by the automated tests
}

boot().catch((err) => {
  console.error(err);
  const el = document.getElementById('loading');
  if (el) el.textContent = 'Could not start: ' + err.message + ' (WebGL is required)';
});
