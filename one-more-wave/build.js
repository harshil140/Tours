'use strict';
/* Bundles src/ into a single self-contained index.html. No dependencies. */
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const JS = ['relief.js', 'core.js', 'towers.js', 'mutations.js', 'content.js', 'sim.js', 'hero.js', 'items.js', 'run.js', 'art.js', 'audio.js', 'render.js', 'fx.js', 'art-towers.js', 'art-units.js', 'art-world.js', 'art-screens.js', 'art-upgrades.js', 'art-painted.js', 'art-fx.js', 'art-attacks.js', 'art-motion.js', 'art-terrain.js', 'art-ground.js', 'art-props.js', 'art-rig.js', 'art-hero.js', 'art-powers.js', 'art-menu.js', 'art-juice.js', 'art-polish.js', 'art-sheets.js', 'art-world3d.js', 'art-alive.js', 'art-plan.js', 'art-frost.js', 'art-light.js', 'art-foes.js', 'art-wind.js', 'art-hall.js', 'art-hud.js', 'art-sky.js', 'ui.js'];
const script = JS.map(f => '/* === ' + f + ' === */\n(function(){\n' + src(f).replace(/^'use strict';\n/, "'use strict';\n").replace(/^const OMW =/m, 'var OMW =') + '\n})();').join('\n');
/* painted art travels inside the file too, ahead of the scripts that use it */
const PAINT = path.join(__dirname, 'src', 'painted');
const paint = fs.readdirSync(PAINT).filter(f => /\.(webp|avif)$/.test(f)).sort().map(f => JSON.stringify(f.slice(0, -5)) + ':"data:image/' + f.slice(-4) + ';base64,' + fs.readFileSync(path.join(PAINT, f)).toString('base64') + '"').join(',\n');
/* core.js publishes OMW on globalThis; the other files read that global. */
/* fonts (OFL, see src/fonts/OFL.txt) travel inside the file so the game stays self-contained */
const face = (family, weight, file) => `@font-face{font-family:"${family}";font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'src', 'fonts', file)).toString('base64')}) format("woff2")}`;
const fonts = '/*\n' + src('fonts/OFL.txt').replace(/\*\//g, '* /') + '*/\n' + [face('OMW Head', '700 900', 'cinzel.woff2'), face('OMW Body', '400 500', 'alegreya-sans-500.woff2'), face('OMW Body', '600 900', 'alegreya-sans-800.woff2')].join('\n') + '\n';
/* the painted interface kit: one css variable per picture, so each is stored once */
const KIT = path.join(__dirname, 'src', 'ui-art');
const kit = ':root{' + fs.readdirSync(KIT).filter(f => f.endsWith('.webp')).sort().map(f => `--ui-${f.slice(0, -5)}:url(data:image/webp;base64,${fs.readFileSync(path.join(KIT, f)).toString('base64')})`).join(';') + '}\n';
const html = src('shell.html').replace('/*STYLE*/', () => fonts + kit + src('style.css')).replace('/*SCRIPT*/', () => 'globalThis.OMW_PAINT = {' + paint + '};\n' + script.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
