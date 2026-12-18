// A Vite plugin that makes the folder build (dist/) play offline: it writes the web-app manifest,
// copies the icons, and writes a service worker that caches every built file on install and
// serves them cache-first. The single-file build and the Android app need neither: the first is
// one file opened from disk, the second ships its files inside the APK.
import type { Plugin } from 'vite';
import { readFileSync } from 'node:fs';

/** The offline plugin: add it to the folder build only. */
export function offline(): Plugin {
  return {
    name: 'spot-kick-offline',
    apply: 'build',
    generateBundle(_, bundle) {
      const icons = ['icon-192.png', 'icon-512.png', 'maskable-512.png'];
      for (const f of icons) this.emitFile({ type: 'asset', fileName: `icons/${f}`, source: readFileSync(`assets/icons/${f}`) });
      const manifest = {
        name: 'Spot Kick', short_name: 'Spot Kick', start_url: './', scope: './', display: 'fullscreen',
        orientation: 'portrait', background_color: '#0B1330', theme_color: '#0B1330',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      };
      this.emitFile({ type: 'asset', fileName: 'manifest.webmanifest', source: JSON.stringify(manifest, null, 2) });
      const files = ['./', 'index.html', 'manifest.webmanifest', ...icons.map(f => `icons/${f}`), ...Object.keys(bundle)];
      const version = Object.keys(bundle).sort().join('|').length.toString(36) + '-' + Date.now().toString(36);
      const sw = `// Spot Kick's service worker: everything cached at install, served cache-first.
const CACHE = 'spot-kick-${version}';
const FILES = ${JSON.stringify([...new Set(files)])};
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request).then(res => {
    const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res;
  }).catch(() => caches.match('index.html'))));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
    },
    transformIndexHtml() {
      return [{ tag: 'link', attrs: { rel: 'manifest', href: 'manifest.webmanifest' }, injectTo: 'head' }];
    },
  };
}
