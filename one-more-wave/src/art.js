'use strict';
/* "Carved Bastion" shared art: tile unit, icons and illustrated cards as SVG.
   Drawing units: one board tile is Art.TILE (41.5) units, matching the design mock. */
(function () {
  const TAU = Math.PI * 2;
  const TILE = 41.5;

  /* ---------- SVG ---------- */
  const G = {
    control: 'M20 20L80 20L80 50Q80 76 50 92Q20 76 20 50ZM36 46H64',
    light: 'M50 30a20 20 0 1 0 .1 0ZM50 6V18M50 82V94M6 50H18M82 50H94M19 19L28 28M72 72L81 81M19 81L28 72M72 28L81 19',
    wind: 'M8 34H62a13 13 0 1 0-13-13M8 52H80a13 13 0 1 1-13 13M8 70H44a10 10 0 1 1-10 10',
    death: 'M50 8C24 8 14 28 18 48C20 58 28 60 30 66V80H70V66C72 60 80 58 82 48C86 28 76 8 50 8ZM36 40v8M64 40v8M42 80V70M58 80V70',
    fire: 'M50 8C62 30 80 40 74 66C70 86 30 90 26 66C23 48 38 40 40 26C50 36 46 46 54 50C62 40 56 24 50 8Z',
    frost: 'M50 8V92M14 29L86 71M86 29L14 71M38 14L50 26L62 14M38 86L50 74L62 86M14 44L30 38L26 22M86 56L70 62L74 78M14 56L30 62L26 78M86 44L70 38L74 22',
    poison: 'M50 8C60 30 78 46 78 64C78 80 65 92 50 92C35 92 22 80 22 64C22 46 40 30 50 8ZM38 64a12 12 0 0 0 12 12',
    lightning: 'M58 6L24 56H46L38 94L78 40H54Z',
    explosive: 'M50 6L60 32L86 18L72 44L96 54L70 62L80 90L54 72L40 94L36 68L8 74L28 52L6 34L36 36L34 10Z',
    gold: 'M50 10a40 40 0 1 0 .1 0ZM50 28L66 50L50 72L34 50Z',
    time: 'M26 10H74M26 90H74M32 10C32 34 68 66 68 90M68 10C68 34 32 66 32 90M50 50v1',
    energy: 'M50 8L86 29V71L50 92L14 71V29ZM50 32a18 18 0 1 0 .1 0Z',
    physical: 'M16 84L70 30M58 16L84 16L84 42L70 30ZM22 62L38 78M14 70L30 86',
    blood: 'M8 50Q50 6 92 50Q50 94 8 50ZM50 36a14 14 0 1 0 .1 0Z',
    crit: 'M50 6L58 42L94 50L58 58L50 94L42 58L6 50L42 42Z',
    adjacency: 'M14 14H44V44H14ZM56 56H86V86H56ZM44 44L56 56M56 14H86V44H56Z',
    duplicate: 'M18 30H62V74H18ZM38 18H82V62H70',
    status: 'M50 10a18 18 0 1 0 .1 0ZM26 58a18 18 0 1 0 .1 0ZM74 58a18 18 0 1 0 .1 0Z',
    economy: 'M20 86V60M40 86V46M60 86V56M80 86V24M20 40L40 24L58 34L84 10',
    health: 'M50 88C20 68 8 52 12 34C16 14 42 12 50 32C58 12 84 14 88 34C92 52 80 68 50 88Z',
    support: 'M50 14a36 36 0 1 0 .1 0ZM50 34a16 16 0 1 0 .1 0ZM50 2V14M50 86V98M2 50H14M86 50H98',
    infect: 'M50 34a16 16 0 1 0 .1 0ZM50 34V8M64 42L86 26M66 56L90 68M50 66V92M34 56L10 68M36 42L14 26',
    single: 'M14 78L10 30L32 48L50 14L68 48L90 30L86 78Z',
    tempo: 'M16 20L50 50L16 80ZM50 20L84 50L50 80Z',
    skull: 'M50 6C58 26 82 36 82 62C82 82 67 94 50 94C33 94 18 82 18 62C18 48 28 42 32 28C40 34 44 40 44 48C52 38 54 22 50 6ZM50 60C56 68 60 72 60 80C60 86 56 88 50 88C44 88 40 86 40 80C40 72 46 70 50 60Z'
  };
  const FILLED = { fire: 1, lightning: 1, explosive: 1, crit: 1, health: 1, single: 1, tempo: 1 };
  const TAGCOL = { control: '#c9ced8', light: '#ffe27a', wind: '#8fe8d8', death: '#b8a8ff', fire: '#ff7a2f', frost: '#7fd8ff', poison: '#8ee04a', lightning: '#b58cff', explosive: '#ff9a3a', gold: '#ffd24a', time: '#6ef2d0', energy: '#4ac8ff', physical: '#d9b27c', blood: '#e0489c', crit: '#ffe36b', adjacency: '#9aa8ff', duplicate: '#c9d6ff', status: '#b6f08a', economy: '#ffd24a', health: '#ff6b7a', support: '#6ef2d0', infect: '#e0489c', single: '#ffb02e', tempo: '#ffa25c', orb: '#e8e2d4' };

  function glyph(tag, color, x, y, s, extra) {
    const f = FILLED[tag];
    return `<path transform="translate(${x} ${y}) scale(${s / 100})" d="${G[tag] || G.crit}" fill="${f ? color : 'none'}" stroke="${color}" stroke-width="${f ? 2 : 7}" stroke-linecap="round" stroke-linejoin="round" ${extra || ''}/>`;
  }
  function icon(tag, color) { return `<svg viewBox="-4 -4 108 108" aria-hidden="true">${glyph(tag, color || TAGCOL[tag] || '#fff', 0, 0, 100)}</svg>`; }

  /* Illustrated card: a carved niche lit by braziers, with the relic's sigil floating inside an arch. */
  function card(id, tags) {
    const rng = new OMW.Rng(OMW.hash(id));
    const a = TAGCOL[tags[0]] || '#cccccc', b = TAGCOL[tags[1]] || a, uid = 'g' + OMW.hash(id).toString(36);
    let s = `<svg viewBox="0 0 200 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="${uid}" cx="50%" cy="48%" r="50%"><stop offset="0" stop-color="${a}" stop-opacity=".75"/><stop offset=".6" stop-color="${b}" stop-opacity=".16"/><stop offset="1" stop-color="${b}" stop-opacity="0"/></radialGradient><radialGradient id="f${uid}"><stop offset="0" stop-color="#ff8a2a" stop-opacity=".6"/><stop offset="1" stop-color="#ff8a2a" stop-opacity="0"/></radialGradient></defs><rect width="200" height="130" fill="#15131c"/>`;
    for (let row = 0; row < 9; row++) for (let x = -(row % 2) * 16; x < 200; x += 32) s += `<rect x="${x + 1}" y="${row * 15 + 1}" width="30" height="13" rx="1.5" fill="hsl(245 11% ${13 + rng.int(8)}%)"/>`;
    s += '<path d="M56 124V56a44 44 0 0 1 88 0v68Z" fill="#0c0b11" stroke="#a9844c" stroke-width="2.5"/>';
    s += `<path d="M62 121V57a38 38 0 0 1 76 0v64Z" fill="url(#${uid})" stroke="${a}" stroke-opacity=".6"/>`;
    const n = 6 + rng.int(6);
    for (let i = 0; i < n; i++) { const an = i / n * 6.283 + rng.next() * .3; s += `<path d="M100 62L${100 + Math.cos(an) * 46} ${62 + Math.sin(an) * 46}L${100 + Math.cos(an + .13) * 46} ${62 + Math.sin(an + .13) * 46}Z" fill="${a}" opacity=".14"/>`; }
    s += `<circle cx="100" cy="62" r="29" fill="none" stroke="#e8c27a" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="${3 + rng.int(10)} ${3 + rng.int(6)}"/>`;
    for (let i = 0; i < 12; i++) s += `<circle cx="${66 + rng.int(68)}" cy="${30 + rng.int(84)}" r="${(.5 + rng.next() * 1.6).toFixed(1)}" fill="${rng.chance(.5) ? a : '#ffffff'}" opacity="${(.3 + rng.next() * .6).toFixed(2)}"/>`;
    s += glyph(tags[0], '#0c0b11', 77, 40, 48) + glyph(tags[0], a, 76, 38, 48) + glyph(tags[0], '#ffffff', 85, 47, 30, 'opacity=".22"');
    for (const x of [28, 172]) s += `<circle cx="${x}" cy="66" r="30" fill="url(#f${uid})"/><path d="M${x - 8} 78h16l-4 9h-8Z" fill="#6e5230" stroke="#d6a85c"/><path d="M${x - 6} 78l2-10 3 5 2-12 3 9 2-4v12Z" fill="#ff7a1f"/><path d="M${x - 3} 78l3-9 3 9Z" fill="#ffe08a"/>`;
    s += '<path d="M46 124h108v6H46Z" fill="#3b3847"/>';
    if (tags[1]) s += `<circle cx="140" cy="104" r="17" fill="#1b1924" stroke="#d9b06a" stroke-width="2"/>` + glyph(tags[1], b, 129, 93, 22);
    return s + '</svg>';
  }

  OMW.Art = { TILE, icon, card, glyph, TAGCOL }; /* towers, units and scenery are added by the art-*.js files */
})();
