import { defineConfig, type Plugin } from 'vite';

/** Writes a small service worker that precaches the build, so the game plays offline. */
function offline(): Plugin {
  return {
    name: 'offline-sw',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png', ...Object.keys(bundle)];
      const list = JSON.stringify([...new Set(files)]);
      let hash = 0;
      for (const ch of list) hash = (hash * 31 + ch.charCodeAt(0)) | 0;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE='outpost-${(hash >>> 0).toString(36)}';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(${list})).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('outpost-')&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.match(e.request,{ignoreSearch:true,ignoreVary:true}).then(r=>r||fetch(e.request)));});
` });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [offline()],
  // Inline the font so the single-file build stays self-contained.
  build: { chunkSizeWarningLimit: 1800, assetsInlineLimit: 100_000 },
});
