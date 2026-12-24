// Bundles a TypeScript entry with esbuild and runs it in Node.
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdirSync, writeFileSync } from 'node:fs';
const entry = process.argv[2];
const out = await build({ entryPoints: [entry], bundle: true, platform: 'node', format: 'esm', write: false });
mkdirSync('node_modules/.cache', { recursive: true });
const file = 'node_modules/.cache/run-' + entry.replace(/\W/g, '_') + '.mjs';
writeFileSync(file, out.outputFiles[0].text);
await import(pathToFileURL(file).href);
