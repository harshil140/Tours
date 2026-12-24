// Builds dist/nexus.html: one self-contained file with no external requests.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const js = await build({ entryPoints: ['src/ui/app.ts'], bundle: true, format: 'iife', target: 'es2019', write: false, charset: 'utf8' });
const html = readFileSync('src/index.html', 'utf8')
  .replace('/*CSS*/', () => readFileSync('src/styles.css', 'utf8'))
  .replace('/*JS*/', () => js.outputFiles[0].text.replace(/<\/script/g, '<\\/script'));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/nexus.html', html);
console.log(`dist/nexus.html ${(html.length / 1024).toFixed(0)} KB`);
