'use strict';
/* node lab/build.js <folder>: the game, with the weapon test laid on top, written as a web folder */
const fs = require('fs'), path = require('path'), cp = require('child_process'), root = path.join(__dirname, '..'), out = path.resolve(process.argv[2] || path.join(root, 'dist', 'lab'));
cp.execFileSync('node', [path.join(root, 'build.js')], { stdio: 'ignore' }); fs.mkdirSync(out, { recursive: true }); fs.cpSync(path.join(root, 'dist'), out, { recursive: true, filter: f => path.resolve(f) !== path.join(root, 'dist', 'lab') });
const extra = ['hero3d.js', 'test.js'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('\n'); let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const i = html.indexOf('globalThis.LE={SHEETS'), end = html.indexOf('</script>', i), body = html.slice(i, end);
if (i < 0 || end < 0) throw new Error('the script of the game was not found'); html = html.slice(0, i) + body + '\n' + extra + html.slice(end); fs.writeFileSync(path.join(out, 'index.html'), html.replace(/<title>[^<]*<\/title>/, '<title>Eclipse Weapon Test</title>'));
