// Original vector icons and procedurally composed card art.
import { hashStr, makeRng } from './core.js';

const P = {
  attack: 'M4 4l9 8-2 2-8-9zM20 4l-9 8 2 2 8-9zM7 14l3 3-4 4-3-3zM17 14l-3 3 4 4 3-3z',
  dodge: 'M3 6l7 6-7 6v-4l2-2-2-2zM12 6l9 6-9 6v-4l3-2-3-2z',
  step: 'M12 2l4 7h-3v5h-2V9H8zM5 17c2-2 12-2 14 0s-12 4-14 2zM4 10h3v2H4zM17 10h3v2h-3z',
  dagger: 'M19 3l-2 7-7 7-3-3 7-7zM6 14l4 4-2 1-1-1-3 3-1-1 3-3-1-1z',
  clone: 'M9 4a3 3 0 110 6 3 3 0 010-6zM3 20c0-9 12-9 12 0zM16 5a3 3 0 110 6 3 3 0 01-1-5.800zM15 12c4-1 7 2 7 8h-5c0-4-1-6-2-8z',
  veil: 'M6 18a5 5 0 01-1-10 7 7 0 0113-1 5.500 5.500 0 01-1 11zM7 20h10v2H7z',
  time: 'M6 2h12v3l-4 6v2l4 6v3H6v-3l4-6v-2L6 5zM9 6l3 4 3-4zM12 15l-4 5h8z',
  possess: 'M15 2a10 10 0 100 20C8 18 8 6 15 2zM17 9l2 3 3 .500-2.500 2 .500 3.500-3-2-3 2 .500-3.500-2.500-2 3-.500z',
  chain: 'M7 3a5 5 0 015 5v2h-3V8a2 2 0 00-4 0v3a2 2 0 003 1v3a5 5 0 01-6-4V8a5 5 0 015-5zM17 21a5 5 0 01-5-5v-2h3v2a2 2 0 004 0v-3a2 2 0 00-3-1V9a5 5 0 016 4v3a5 5 0 01-5 5z',
  eclipse: 'M12 1l1.500 4h-3zM12 23l-1.500-4h3zM1 12l4-1.500v3zM23 12l-4 1.500v-3zM4 4l4 2-2 2zM20 20l-4-2 2-2zM20 4l-2 4-2-2zM4 20l2-4 2 2zM12 6a6 6 0 110 12 6 6 0 010-12zm2 2a5 5 0 01-5 7 5 5 0 105-7z',
  phantom: 'M3 8l4 3 5-7 5 7 4-3-2 11H5zM6 20h12v2H6z',
  heart: 'M12 21C-4 11 4 0 12 7c8-7 16 4 0 14z',
  drop: 'M12 2c4 7 7 10 7 13a7 7 0 01-14 0c0-3 3-6 7-13z',
  bolt: 'M14 1L4 14h6l-2 9 12-14h-7z',
  snow: 'M11 2h2v5l3-2 1 2-4 3v1l1 1 4-2v-5h2l-.200 4 3-.500.500 2-4 2 4 2-.500 2-3-.500.200 4h-2v-5l-4-2-1 1v1l4 3-1 2-3-2v5h-2v-5l-3 2-1-2 4-3v-1l-1-1-4 2v5H4l.200-4-3 .500-.500-2 4-2-4-2 .500-2 3 .500L4 6h2v5l4 2 1-1v-1L7 8l1-2 3 2z',
  star: 'M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z',
  skull: 'M3 4h18l-1 9-5 7-3 2-3-2-5-7zm4 5v3h4V9zm6 0v3h4V9zm-3 7v2h4v-2z',
  shield: 'M12 2l9 3c0 9-3 14-9 17-6-3-9-8-9-17z',
  boot: 'M7 2h7v10l6 4v5H7zM2 9h4v2H2zM1 14h5v2H1z',
  hand: 'M7 11V5a1.500 1.500 0 013 0v5h1V3a1.500 1.500 0 013 0v7h1V5a1.500 1.500 0 013 0v10c0 9-11 10-13 3l-3-7c1-2 3-1 5 3z',
  swap: 'M4 8h12V4l6 6-6 6v-4H4zM20 17H9v-2l-6 4 6 4v-2h11z',
  crouch: 'M13 4a3 3 0 110 6 3 3 0 010-6zM5 13l7-3 4 5 4 1v3l-6-1-2-3-3 3 3 3v2h-8v-3h4l-3-4z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  blade: 'M20 2l-1 7L9 19l-4-4L15 5zM4 16l4 4-3 3-4-4z',
};

// the attack button's emblem: the Reaper's two curved daggers, crossed
const KNIFE = `<path d="M29 41C26.500 28 28.500 15 39 3c-2 9 .500 15-.500 22-.500 6-2.500 10-2.500 16z" fill="url(#steel)" stroke="#2a1150" stroke-width="1"/>
<path d="M31.500 39C30 28 32 18 37 8" fill="none" stroke="#fff" stroke-width=".900" opacity=".85"/>
<path d="M22 39.500q10 4 21 0l-2 5q-8.500-2-17 0z" fill="url(#gilt)" stroke="#3a2608" stroke-width=".800"/>
<rect x="29.500" y="43.500" width="6" height="11" rx="2" fill="#241536" stroke="#c9a25e" stroke-width=".800"/>
<circle cx="32.500" cy="57" r="3.200" fill="url(#gilt)" stroke="#3a2608" stroke-width=".800"/>`;
const EMBLEM = `<svg viewBox="0 0 64 64" aria-hidden="true">
<g transform="rotate(42 32 32)">${KNIFE}</g><g transform="translate(64 0) scale(-1 1) rotate(42 32 32)">${KNIFE}</g></svg>`;

export const icon = (name, color = 'currentColor') =>
  name === 'attack' && color === 'currentColor' ? EMBLEM : `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="${color}" fill-rule="evenodd" d="${P[name] ?? P.star}"/></svg>`;

const CARD_ICON = {
  vitality: 'heart', reservoir: 'drop', edge: 'blade', swift: 'boot', siphon: 'drop', hush: 'boot', quickreturn: 'dagger',
  charge: 'step', shortcut: 'step', critflow: 'star', nightblade: 'skull', rhythm: 'time', hide: 'shield', linger: 'time',
  bloodpact: 'heart', triple: 'dagger', bounce: 'dagger', marker: 'dagger', echostep: 'clone', mimic: 'clone', shatter: 'snow',
  storm: 'bolt', perfect: 'time', orbit: 'blade', detonate: 'star', stormdagger: 'bolt', battery: 'bolt', cloneknives: 'clone',
  living: 'clone', passage: 'step', deathecho: 'skull', monarch: 'eclipse', eternal: 'possess', soulstorm: 'drop', thousand: 'clone',
  eclipse: 'eclipse', phantom: 'phantom', learn_clone: 'clone', learn_veil: 'veil', learn_time: 'time', learn_possess: 'possess',
  learn_chain: 'chain', mastery: 'attack', keen: 'blade',
};

// which of the 56 painted relics (8 to a row) stands for each upgrade
const RELIC = {
  vitality: 53, reservoir: 46, edge: 54, swift: 17, siphon: 18, hush: 34, quickreturn: 43, charge: 27, shortcut: 37,
  critflow: 38, nightblade: 3, rhythm: 32, hide: 22, linger: 29, bloodpact: 33, triple: 25, bounce: 36, marker: 6,
  echostep: 39, mimic: 16, shatter: 35, storm: 4, perfect: 14, orbit: 8, detonate: 5, stormdagger: 41, battery: 7,
  cloneknives: 11, living: 20, passage: 13, deathecho: 9, monarch: 50, eternal: 47, soulstorm: 28, thousand: 49,
  eclipse: 44, phantom: 15, learn_clone: 16, learn_veil: 34, learn_time: 32, learn_possess: 45, learn_chain: 12,
  mastery: 19, keen: 0,
};

export function cardArt(id, color) {
  const relic = RELIC[id];
  if (relic !== undefined) return `<i class="art relic" style="background-position:${((relic % 8) / 7) * 100}% ${(Math.floor(relic / 8) / 6) * 100}%;--glow:${color}"></i>`;
  const rng = makeRng(hashStr(id));
  const poly = (n, r, rot) => Array.from({ length: n }, (_, i) => {
    const a = rot + (i / n) * Math.PI * 2;
    return `${(60 + Math.cos(a) * r).toFixed(1)},${(50 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');
  let motes = '';
  for (let i = 0; i < 22; i++) motes += `<circle cx="${rng.range(4, 116).toFixed(1)}" cy="${rng.range(4, 96).toFixed(1)}" r="${rng.range(0.4, 1.6).toFixed(1)}" fill="${color}" opacity="${rng.range(0.2, 0.8).toFixed(2)}"/>`;
  let slashes = '';
  for (let i = 0; i < 3; i++) {
    const y = rng.range(20, 80);
    slashes += `<path d="M${rng.range(0, 30).toFixed(0)} ${(y + 18).toFixed(0)}Q60 ${(y - rng.range(10, 36)).toFixed(0)} ${rng.range(90, 120).toFixed(0)} ${y.toFixed(0)}" stroke="${color}" stroke-width="${rng.range(0.6, 2.4).toFixed(1)}" fill="none" opacity=".45"/>`;
  }
  const n = rng.int(3, 8);
  return `<svg class="art" viewBox="0 0 120 100"><defs><radialGradient id="g-${id}"><stop offset="0" stop-color="${color}" stop-opacity=".55"/><stop offset="1" stop-color="#0a0712" stop-opacity="0"/></radialGradient></defs>
<rect width="120" height="100" fill="#0d0a18"/><circle cx="60" cy="50" r="52" fill="url(#g-${id})"/>${slashes}${motes}
<circle cx="60" cy="50" r="34" fill="none" stroke="${color}" stroke-opacity=".5" stroke-dasharray="${rng.int(2, 9)} ${rng.int(2, 6)}"/>
<polygon points="${poly(n, 39, rng() * 6)}" fill="none" stroke="${color}" stroke-opacity=".35"/>
<polygon points="${poly(n, 28, rng() * 6)}" fill="#0d0a18" fill-opacity=".75" stroke="${color}" stroke-width="1.5"/>
<g transform="translate(42 32) scale(1.5)"><path fill="#fff" fill-rule="evenodd" d="${P[CARD_ICON[id]] ?? P.star}"/></g></svg>`;
}
