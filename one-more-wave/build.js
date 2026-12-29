'use strict';
/* Builds the game from src/: index.html (code, style, fonts, interface kit) and art/pack-*.json (the pictures).
   The two lands and their sharp pieces are fetched straight from src/painted. No dependencies.
   node build.js --files lists every file that has to be uploaded, one per line. */
const fs = require('fs'), path = require('path');
const at = (...p) => path.join(__dirname, ...p), src = f => fs.readFileSync(at('src', f), 'utf8');
const JS = ['relief.js', 'core.js', 'towers.js', 'mutations.js', 'content.js', 'perks.js', 'sim.js', 'hero.js', 'items.js', 'run.js', 'art.js', 'audio.js', 'render.js', 'fx.js', 'art-towers.js', 'art-units.js', 'art-world.js', 'art-screens.js', 'art-upgrades.js', 'art-painted.js', 'art-fx.js', 'art-attacks.js', 'art-motion.js', 'art-terrain.js', 'art-ground.js', 'art-props.js', 'art-ranks.js', 'art-rig.js', 'art-hero.js', 'art-powers.js', 'art-myth.js', 'art-myth2.js', 'art-menu.js', 'art-nature.js', 'art-juice.js', 'art-polish.js', 'art-sheets.js', 'art-world3d.js', 'art-hd.js', 'art-alive.js', 'art-water.js', 'art-jungle.js', 'art-blossom.js', 'art-lagoon.js', 'art-autumn.js', 'art-winter.js', 'art-skyland.js', 'art-harbour.js', 'art-garden.js', 'art-ammo.js', 'art-plan.js', 'art-frost.js', 'art-light.js', 'art-foes.js', 'art-wind.js', 'art-hall.js', 'art-hud.js', 'art-body.js', 'art-bits.js', 'art-finesse.js', 'art-craft.js', 'art-sky.js', 'art-storm.js', 'art-beyond.js', 'art-smooth.js', 'ui.js'];
const script = JS.map(f => '/* === ' + f + ' === */\n(function(){\n' + src(f).replace(/^'use strict';\n/, "'use strict';\n").replace(/^const OMW =/m, 'var OMW =') + '\n})();').join('\n');
/* fonts (OFL, see src/fonts/OFL.txt) travel inside the file */
const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(at('src', 'fonts', file)).toString('base64')}) format("woff2")}`;
const fonts = '/*\n' + src('fonts/OFL.txt').replace(/\*\//g, '* /') + '*/\n' + [face('OMW Head', '700 900', 'cinzel.woff2'), face('OMW Body', '400 500', 'alegreya-sans-500.woff2'), face('OMW Body', '600 900', 'alegreya-sans-800.woff2')].join('\n') + '\n';
/* the painted interface kit: one css variable per picture, so each is stored once */
const KIT = at('src', 'ui-art');
const kit = ':root{' + fs.readdirSync(KIT).filter(f => f.endsWith('.webp')).sort().map(f => `--ui-${f.slice(0, -5)}:url(data:image/webp;base64,${fs.readFileSync(path.join(KIT, f)).toString('base64')})`).join(';') + '}\n';
/* pictures travel in packs of at most 90 and about 3.5 MB: one request each would be slow, and the host refuses files with hundreds of data addresses. The two lands go alone */
const PAINT = at('src', 'painted'), GONE = /(^|_)(citadel|gorge|temple)(_\d|\.)|^mill_/, /* the discarded lands (the player's wish): their pictures stay behind in src/ */
  art = fs.readdirSync(PAINT).filter(f => f.endsWith('.webp') && !GONE.test(f)).sort().map(f => [f.slice(0, -5), fs.statSync(path.join(PAINT, f)).size]);
const files = art.filter(a => a[0].startsWith('world_')), packs = [], sets = [[]]; let load = 0;
for (const a of art) if (!files.includes(a)) { if (load + a[1] > 2.6e6 || sets[sets.length - 1].length >= 90) { sets.push([]); load = 0; } sets[sets.length - 1].push(a[0]); load += a[1]; }
fs.rmSync(at('art'), { recursive: true, force: true }); fs.mkdirSync(at('art'));
sets.forEach((names, i) => {
  const body = '{' + names.map(n => `${JSON.stringify(n)}:"data:image/webp;base64,${fs.readFileSync(path.join(PAINT, n + '.webp')).toString('base64')}"`).join(',\n') + '}';
  fs.writeFileSync(at('art', `pack-${i}.json`), body); packs.push([`art/pack-${i}.json`, body.length]);
});
/* the recorded sounds travel as one more pack; the loader keeps them apart from the pictures */
const SOUND = at('src', 'sound'), sounds = '{' + fs.readdirSync(SOUND).filter(f => f.endsWith('.ogg')).sort().map(f => `${JSON.stringify(f.slice(0, -4))}:"data:audio/ogg;base64,${fs.readFileSync(path.join(SOUND, f)).toString('base64')}"`).join(',\n') + '}';
fs.writeFileSync(at('art', 'sound.json'), sounds); packs.push(['art/sound.json', sounds.length]);
/* the sharpest map pieces are fetched during play, only where the player looks (src/art-hd.js) */
const HD = path.join(PAINT, 'hd'), hd = fs.existsSync(HD) ? fs.readdirSync(HD).filter(f => f.endsWith('.webp') && !GONE.test(f)).sort() : [];
const list = 'globalThis.OMW_FILES = ' + JSON.stringify({ base: '', packs, files, hd: hd.map(f => f.slice(0, -5)) }) + ';\n';
const html = src('shell.html').replace('/*STYLE*/', () => fonts + kit + src('style.css')).replace('/*SCRIPT*/', () => list + ('function OMW_START() {\n' + script + '\n}\n' + src('loader.js')).replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(at('index.html'), html);
const all = ['index.html', ...packs.map(p => p[0]), ...files.map(f => 'src/painted/' + f[0] + '.webp'), ...hd.map(f => 'src/painted/hd/' + f)];
if (process.argv.includes('--files')) console.log(all.join('\n'));
else console.log('index.html', (html.length / 1024).toFixed(0) + ' KB,', all.length - 1, 'files beside it,', (all.reduce((a, f) => a + fs.statSync(at(f)).size, 0) / 1048576).toFixed(1), 'MB in all');
