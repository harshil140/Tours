import { build } from 'esbuild'
import { readdirSync } from 'node:fs'
await build({ entryPoints: readdirSync(new URL('.', import.meta.url)).filter(f => f.endsWith('.ts')).map(f => new URL(f, import.meta.url).pathname), bundle: true, platform: 'node', format: 'esm', outdir: new URL('../dist-tools', import.meta.url).pathname, logLevel: 'warning' })
