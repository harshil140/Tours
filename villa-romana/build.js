'use strict';
/* node build.js: writes dist/index.html (code, styles and fonts inside) and dist/art (pictures). node build.js --files lists them. */
const fs = require('fs'), path = require('path'), at = (...p) => path.join(__dirname, ...p), src = f => fs.readFileSync(at('src', f), 'utf8');
const JS = ['content.js', 'sim.js', 'view.js', 'audio.js', 'app.js', 'loader.js'], ALONE = f => /^(land|coast|city|empire|villa_)/.test(f);
const names = fs.readdirSync(at('src', 'art')).filter(f => f.endsWith('.webp')).map(f => f.slice(0, -5)).sort(), alone = names.filter(ALONE), b64 = f => fs.readFileSync(f).toString('base64');
fs.rmSync(at('dist'), { recursive: true, force: true }); fs.mkdirSync(at('dist', 'art'), { recursive: true });
fs.writeFileSync(at('dist', 'art', 'pack.json'), JSON.stringify(Object.fromEntries(names.filter(n => !ALONE(n)).map(n => [n, 'data:image/webp;base64,' + b64(at('src', 'art', n + '.webp'))])))); for (const n of alone) fs.copyFileSync(at('src', 'art', n + '.webp'), at('dist', 'art', n + '.webp'));
const ogg = f => b64(at('src', 'sound', f + '.ogg')), LONG = ['music', 'meadow', 'shore'], short = fs.readdirSync(at('src', 'sound')).map(f => f.slice(0, -4)).filter(f => !LONG.includes(f)).sort();
fs.writeFileSync(at('dist', 'art', 'sound.json'), JSON.stringify(Object.fromEntries(short.map(n => [n, ogg(n)])))); for (const n of LONG) fs.writeFileSync(at('dist', 'art', n + '.json'), JSON.stringify({ data: ogg(n) }));
const face = (n, w, f) => `@font-face{font-family:'${n}';font-weight:${w};src:url(data:font/woff2;base64,${b64(at('src', 'fonts', f))}) format('woff2')}`;
const css = [face('VR Head', '700 900', 'cinzel.woff2'), face('VR Body', '400 500', 'alegreya-sans-500.woff2'), face('VR Body', '600 900', 'alegreya-sans-800.woff2')].join('\n') + '\n' + src('style.css');
const data = `const FILES=${JSON.stringify({ alone })};globalThis.OMW=globalThis.OMW||{};globalThis.VR={ART:${src('art.json')},PLACES:${src('places.json')}};\n`;
const html = src('shell.html').replace('/*STYLE*/', () => css).replace('/*SCRIPT*/', () => (data + JS.map(src).join('\n').replace(/^'use strict';$/gm, '')).replace(/<\/script/gi, '<\\/script')); fs.writeFileSync(at('dist', 'index.html'), html);
const all = ['index.html', 'art/pack.json', 'art/sound.json', ...LONG.map(n => 'art/' + n + '.json'), ...alone.map(n => 'art/' + n + '.webp')]; if (process.argv.includes('--files')) console.log(all.join('\n')); else console.log(all.length, 'files,', (all.reduce((a, f) => a + fs.statSync(at('dist', f)).size, 0) / 1048576).toFixed(1), 'MB');
