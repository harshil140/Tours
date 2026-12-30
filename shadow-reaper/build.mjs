// Bundles the game into a single self-contained dist/index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { basename } from 'node:path';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

// Each picture gets its own <script> ahead of the game, so the loading bar can
// move while the page is still arriving. The bundle then reads them by name.
const pictures = new Map();
const artPlugin = {
  name: 'art',
  setup(b) {
    b.onLoad({ filter: /\.webp$/ }, ({ path }) => {
      const name = basename(path);
      pictures.set(name, `data:image/webp;base64,${readFileSync(path).toString('base64')}`);
      return { contents: `export default window.__boot.art[${JSON.stringify(name)}];`, loader: 'js' };
    });
  },
};

async function bundle() {
  pictures.clear();
  const out = await build({
    plugins: [artPlugin],
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2022',
    legalComments: 'inline',
  });
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  // downloading is the first 70% of the bar
  const total = [...pictures.values()].reduce((sum, url) => sum + url.length, 0) + js.length;
  let sent = 0;
  const art = [...pictures].map(([name, url]) => {
    sent += url.length;
    return `<script>__boot.art[${JSON.stringify(name)}]="${url}";__boot.set(${Math.floor((sent / total) * 70)},"Downloading")</script>`;
  }).join('\n');
  const html = readFileSync('src/index.html', 'utf8')
    .replace('/*BOOT*/', () => readFileSync('src/boot.js', 'utf8'))
    .replace('/*ART*/', () => art)
    .replace('/*CSS*/', () => ['styles', 'theme'].map((f) => readFileSync(`src/${f}.css`, 'utf8')).join('\n')
      .replace(/url\((fonts\/[^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(`src/${f}`).toString('base64')})`))
    .replace('/*JS*/', () => js);
  mkdirSync('dist', { recursive: true });
  writeFileSync('dist/index.html', html);
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB`);
}

await bundle();

if (process.argv.includes('--serve')) {
  const port = process.env.PORT || 8080;
  createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
    res.end(readFileSync('dist/index.html'));
  }).listen(port, () => console.log(`Play at http://localhost:${port}`));
}
