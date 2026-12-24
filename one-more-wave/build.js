'use strict';
/* Bundles src/ into a single self-contained index.html. No dependencies. */
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const JS = ['core.js', 'towers.js', 'mutations.js', 'content.js', 'sim.js', 'run.js', 'art.js', 'audio.js', 'render.js', 'ui.js'];
const script = JS.map(f => '/* === ' + f + ' === */\n(function(){\n' + src(f).replace(/^'use strict';\n/, "'use strict';\n").replace(/^const OMW =/m, 'var OMW =') + '\n})();').join('\n');
/* core.js publishes OMW on globalThis; the other files read that global. */
const html = src('shell.html').replace('/*STYLE*/', () => src('style.css')).replace('/*SCRIPT*/', () => script.replace(/<\/script/gi, '<\\/script'));
fs.writeFileSync(path.join(__dirname, 'index.html'), html);
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB');
