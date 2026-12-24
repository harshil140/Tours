// Packs the built game into one self-contained HTML file (for hosts that take a single page).
const fs = require('fs');
const path = require('path');
const dist = path.join(__dirname, '..', 'dist');
const read = (f) => fs.readFileSync(path.join(dist, f), 'utf8');
let html = read('index.html');
const js = html.match(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/);
const css = html.match(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/);
if (!js || !css) throw new Error('built assets not found in dist/index.html');
html = html
  .replace(js[0], () => '')
  .replace(css[0], () => `<style>${read(css[1])}</style>`)
  .replace(/\s*<link rel="(manifest|icon|apple-touch-icon)"[^>]*>/g, '')
  .replace('</title>', () => '</title>\n  <meta name="claude:search" content="The Last Outpost is a roguelike base-defence strategy game, a kind of tower defence. Position squads, place towers, survive waves of undead and pick one of three upgrade cards after each wave. Dark medieval low-poly style, playable by touch in landscape.">')
  .replace('</body>', () => `<script type="module">${read(js[1]).replace(/<\/script/g, '<\\/script')}</script>\n</body>`);
fs.writeFileSync(path.join(dist, 'artifact.html'), html);
console.log(`dist/artifact.html ${(html.length / 1024).toFixed(0)} KiB`);
