// Bundles the game into a single self-contained dist/index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('.', import.meta.url)));

async function bundle() {
  const out = await build({
    entryPoints: ['src/main.js'],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    target: 'es2022',
    legalComments: 'inline',
    loader: { '.webp': 'dataurl' },
  });
  const js = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
  const html = readFileSync('src/index.html', 'utf8')
    .replace('/*CSS*/', () => readFileSync('src/styles.css', 'utf8'))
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
