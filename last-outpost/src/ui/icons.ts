import type { Card } from '../core/types';
import { RARITY_COLOR } from '../data/balance';

/** Glyphs drawn on a 64x64 grid. */
const G: Record<string, string> = {
  infantry: 'M32 6l5 8v24h9v6h-10v10l-4 5-4-5V44H18v-6h9V14z',
  archer: 'M18 6c22 6 30 16 30 26S40 52 18 58l-1-4c14-5 21-11 24-20H10l6-4h25c-3-9-10-15-24-20z M17 8v48h-3V8z',
  guardian: 'M32 4l24 8v18c0 15-10 24-24 30C18 54 8 45 8 30V12z M29 14v14H17v7h12v15h6V35h12v-7H35V14z',
  mage: 'M32 2l7 20 21 3-16 13 5 21-17-11-17 11 5-21L4 25l21-3z',
  banner: 'M12 4h5v56h-5z M19 8h36l-9 14 9 14H19z',
  horn: 'M6 40c20 2 34-8 46-30l8 6c-6 26-24 40-46 36l-6 2z M50 8l12 10',
  crown: 'M6 18l13 12 13-22 13 22 13-12-5 34H11z M11 56h42v5H11z',
  rune: 'M32 2a30 30 0 1 0 .1 0z M32 8a24 24 0 1 1-.1 0z M32 12l15 30H17z M32 52l-9-18h18z',
  sword: 'M50 4l10 0v10L30 44l6 6-5 5-8-8-9 11-7-7 11-9-8-8 5-5 6 6z',
  bow: 'M14 6c28 4 40 20 42 44l-5 1C47 30 37 18 13 11z M13 9L53 49l-2 2L11 11z M8 56l20-20 4 4-20 20z',
  armor: 'M18 6l8 6h12l8-6 14 10-6 12-6-3v33H16V25l-6 3-6-12z M30 18v34h4V18z',
  boot: 'M18 4h20v30c8 6 22 6 22 18v6H14l2-22z M14 60h46v4H14z',
  eye: 'M2 32C14 14 24 10 32 10s18 4 30 22C50 50 40 54 32 54S14 50 2 32z M32 18a14 14 0 1 0 .1 0z M32 25a7 7 0 1 1-.1 0z',
  arrow: 'M4 56l4-12 6 2 28-28-8-2 26-12-12 26-2-8-28 28 2 6z',
  shield: 'M32 4l24 8v18c0 15-10 24-24 30C18 54 8 45 8 30V12z M32 12v40c9-5 17-11 17-22V18z',
  staff: 'M30 24h5v38h-5z M32 2l10 12-10 12-10-12z M14 14h6 M44 14h6',
  helmet: 'M10 34C10 14 20 4 32 4s22 10 22 30v22H40V38h-5v22h-6V38h-5v18H10z M14 28h36v5H14z',
  target: 'M32 4a28 28 0 1 0 .1 0z M32 11a21 21 0 1 1-.1 0z M32 18a14 14 0 1 0 .1 0z M32 25a7 7 0 1 1-.1 0z',
  axe: 'M38 4c16 2 22 14 20 30-6-8-12-9-18-7l-2-6-24 39-8-5 25-39-5-4c2-5 6-8 12-8z',
  drop: 'M32 2c10 18 20 28 20 40a20 20 0 0 1-40 0C12 30 22 20 32 2z M22 40c0 8 4 12 10 13-5-3-7-7-7-13z',
  fist: 'M14 24h8v-9h9v9h2V12h9v12h2v-8h9v24c0 12-8 20-18 20S16 52 12 44L6 32l7-4 8 9v-6h-7z',
  tower_arrow: 'M14 60l4-34h-6V10h8v6h6v-6h12v6h6v-6h8v16h-6l4 34z M29 34h6v12h-6z',
  tower_cannon: 'M12 60l6-24h28l6 24z M14 14l36 8-3 14-36-8z M20 34a9 9 0 1 0 .1 0z',
  tower_frost: 'M14 60l6-22h24l6 22z M32 2l12 18-12 18-12-18z M8 22l8-6 3 14z M56 22l-8-6-3 14z',
  tower_lightning: 'M16 60l8-30h16l8 30z M36 2L18 24h11l-5 16 22-24H34l6-14z',
  spyglass: 'M4 40l26-16 8 13-26 16z M30 20l18-11 11 18-18 11z M26 46l6 16h-6l-5-13z',
  bomb: 'M28 20a20 20 0 1 0 .1 0z M34 14l8-4 8 10-6 7z M46 12c2-8 8-10 14-6l-2 3c-4-2-7 0-8 5z M18 34c2-5 6-8 11-9l1 4c-4 1-7 3-8 7z',
  hammer: 'M22 8h26l8 8v10H44v-6h-6L16 62l-9-7 22-37-7-2z',
  volley: 'M4 22l36-8-4-8 24 10-18 18 1-9-37 7z M4 44l36-8-4-8 24 10-18 18 1-9-37 7z',
  snow: 'M29 2h6v13l8-6 3 5-11 8v7l6-4 2-14 6 1-1 10 11-6 3 5-11 7 9 4-3 5-13-5-6 4 6 4 13-5 3 5-9 4 11 7-3 5-11-6 1 10-6 1-2-14-6-4v7l11 8-3 5-8-6v13h-6V49l-8 6-3-5 11-8v-7l-6 4-2 14-6-1 1-10-11 6-3-5 11-7-9-4 3-5 13 5 6-4-6-4-13 5-3-5 9-4L5 18l3-5 11 6-1-10 6-1 2 14 6 4v-7L21 11l3-5 8 6z',
  bolt: 'M38 2L12 36h16l-6 26 30-38H35z',
  gear: 'M27 3h10l1 8 6 3 7-5 7 7-5 7 3 6 8 1v10l-8 1-3 6 5 7-7 7-7-5-6 3-1 8H27l-1-8-6-3-7 5-7-7 5-7-3-6-8-1V30l8-1 3-6-5-7 7-7 7 5 6-3z M32 24a11 11 0 1 0 .1 0z',
  wall: 'M4 14h12v8h8v-8h16v8h8v-8h12v46H4z M8 30h20v7H8z M32 30h24v7H32z M8 41h10v7H8z M22 41h20v7H22z M46 41h10v7H46z',
  flame: 'M34 2c4 14 20 20 20 38a22 22 0 0 1-44 0c0-10 6-16 10-22 0 8 3 12 7 12 0-10-2-18 7-28z M32 36c-4 6-10 9-10 16a10 10 0 0 0 20 0c0-7-7-10-10-16z',
  heart: 'M32 58C14 46 4 34 4 21 4 12 11 6 19 6c6 0 10 3 13 8 3-5 7-8 13-8 8 0 15 6 15 15 0 13-10 25-28 37z M28 18v10H18v8h10v10h8V36h10v-8H36V18z',
  thorn: 'M32 2l6 18 18-10-8 18 14 6-18 6 10 18-18-9-4 13-4-13-18 9 10-18-18-6 14-6L8 10l18 10z',
  burst: 'M32 2l6 16 15-9-6 17 16 5-16 7 9 16-17-6-5 16-6-16-17 8 8-17L2 32l17-6-8-16 16 8z',
  meteor: 'M40 36a13 13 0 1 0 .1 0z M4 6l30 24-8 8z M16 2l28 28-7 3z M2 22l26 16-4 7z',
  shatter: 'M30 2L12 20l10 8-16 10 24 24-6-20 12-6-10-10 10-8z M38 4l20 20-8 8 10 10-22 20 4-18-10-6 12-12-8-8z',
  skull: 'M32 4C17 4 8 14 8 27c0 9 5 14 10 17v12h7v-7h4v7h6v-7h4v7h7V44c5-3 10-8 10-17C56 14 47 4 32 4z M21 24a7 7 0 1 0 .1 0z M43 24a7 7 0 1 0 .1 0z M32 34l-4 8h8z',
  ghost: 'M32 4c-13 0-20 10-20 24v32l7-6 6 7 7-7 7 7 6-7 7 6V28C52 14 45 4 32 4z M24 22a4 5 0 1 0 .1 0z M40 22a4 5 0 1 0 .1 0z',
  phoenix: 'M32 10l5 10 8-2c6-8 12-12 18-12-2 14-8 24-20 28l5 8-9-2-1 10 6 12-12-8-12 8 6-12-1-10-9 2 5-8C9 30 3 20 1 6c6 0 12 4 18 12l8 2z',
  storm: 'M16 34a12 12 0 0 1 2-24 16 16 0 0 1 30 2 11 11 0 0 1 0 22z M30 36L18 52h8l-4 11 18-18h-9l4-9z M46 38l-6 10h5l-2 8 10-12h-5l3-6z',
  castle: 'M4 60V14h6v6h5v-6h6v18h5v-6h4v-8h4V6l12 4-10 5v3h4v8h4v6h5V14h6v6h5v-6h6v46H38V46a6 6 0 0 0-12 0v14z',
};

export function glyph(icon: string, color = '#f4e8c8', size = 24): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><path d="${G[icon] ?? G.burst}" fill="${color}" fill-rule="evenodd"/></svg>`;
}

const SKY: Record<string, [string, string]> = {
  Troops: ['#2c3f56', '#141c28'], Training: ['#4a3a2a', '#1d1711'], 'New Tower': ['#35463a', '#141c17'],
  'Tower Upgrade': ['#43433a', '#191915'], Outpost: ['#53402a', '#1e170f'], Elemental: ['#2a4a52', '#0f1c22'],
  Ability: ['#4a2e3a', '#1c1117'], Synergy: ['#352e55', '#141122'], Legendary: ['#6a4a14', '#221704'],
};

/** A unique little painting per card: category sky, id-seeded landscape, rarity light and glyph. */
export function cardArt(card: Card): string {
  let h = 2166136261;
  for (const ch of card.id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const n = (i: number, m: number) => ((h >>> (i * 3)) % m);
  const [a, b] = SKY[card.category];
  const c = RARITY_COLOR[card.rarity];
  const hills = `M0 ${58 + n(0, 12)} L${20 + n(1, 15)} ${44 + n(2, 14)} L${55 + n(3, 15)} ${60 + n(4, 10)} L${85 + n(5, 15)} ${42 + n(6, 16)} L120 ${56 + n(7, 12)} V80 H0Z`;
  const rays = Array.from({ length: 9 }, (_, i) => {
    const t = (i / 9) * 6.283 + n(2, 20) / 20;
    return `M60 38 L${60 + Math.cos(t - 0.12) * 90} ${38 + Math.sin(t - 0.12) * 90} L${60 + Math.cos(t + 0.12) * 90} ${38 + Math.sin(t + 0.12) * 90}Z`;
  }).join('');
  const stars = Array.from({ length: 7 }, (_, i) => `<circle cx="${(n(i, 113) + i * 37) % 118 + 1}" cy="${(n(i + 2, 29) + i * 11) % 36 + 3}" r="${0.6 + (i % 3) * 0.4}" fill="#fff" opacity=".45"/>`).join('');
  const id = `g_${card.id}`;
  return `<svg class="art" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>
  <radialGradient id="${id}r"><stop offset="0" stop-color="${c}" stop-opacity=".75"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
  <rect width="120" height="80" fill="url(#${id})"/>${stars}<path d="${rays}" fill="${c}" opacity=".09"/>
  <circle cx="60" cy="38" r="40" fill="url(#${id}r)"/>
  <path d="${hills}" fill="#0c120e" opacity=".75"/>
  <g transform="translate(37 14) scale(.72)"><path d="${G[card.icon]}" fill="#000" opacity=".45" transform="translate(3 4)" fill-rule="evenodd"/><path d="${G[card.icon]}" fill="#f6ecd0" fill-rule="evenodd"/></g></svg>`;
}
