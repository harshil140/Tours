import { defineConfig, Plugin } from 'vite'
import preact from '@preact/preset-vite'

/** `--mode single`: one self-contained HTML file that also opens straight from disk. */
const inline = (): Plugin => ({
  name: 'single-file', enforce: 'post',
  generateBundle(_, b) {
    const html = b['index.html'] as any
    let s = html.source as string
    s = s.replace(/<link rel="(manifest|icon)"[^>]*>\n?/g, '').replace(/<link rel="modulepreload"[^>]*>\n?/g, '')
    s = s.replace(/<link rel="stylesheet"[^>]*href="\.\/([^"]+)"[^>]*>/g, (_m, f) => { const c = (b[f] as any).source; delete b[f]; return `<style>${c}</style>` })
    let js = ''
    s = s.replace(/<script type="module"[^>]*src="\.\/([^"]+)"[^>]*><\/script>/g, (_m, f) => { js = (b[f] as any).code; delete b[f]; return '' })
    html.source = s.replace('</body>', () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body>`)
  },
})
export default defineConfig(({ mode }) => ({
  base: './', plugins: [preact(), ...(mode === 'single' ? [inline()] : [])],
  publicDir: mode === 'single' ? false : 'public',
  build: { target: 'es2022', outDir: mode === 'single' ? 'dist-single' : 'dist', assetsInlineLimit: mode === 'single' ? 1e8 : 4096, chunkSizeWarningLimit: 1500 },
  worker: { format: 'es' },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
} as any))
