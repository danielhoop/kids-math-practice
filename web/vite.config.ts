import { defineConfig, type Plugin } from "vite";
import { createHash } from "node:crypto";

function offline(): Plugin {
  return {
    name: "offline-shell",
    enforce: "post",
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).sort();
      const version = createHash("sha256");
      for (const file of files) {
        const entry = bundle[file];
        version
          .update(file)
          .update(entry.type === "asset" ? entry.source : entry.code);
      }
      const source = `
const PREFIX = 'times-tables:' + self.registration.scope + ':';
const CACHE = PREFIX + ${JSON.stringify(version.digest("hex").slice(0, 16))};
const SHELL = new URL('./', self.registration.scope).href;
const FILES = ${JSON.stringify(files.filter((file) => file !== "index.html"))};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    ['', ...FILES].map(file => new Request(new URL(file, SHELL), { cache: 'reload' }))
  )));
});
// Updates wait for the old worker's clients to close. No live round is reloaded.
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(SHELL)) return;
  if (request.mode === 'navigate') {
    event.respondWith(caches.open(CACHE).then(cache => cache.match(SHELL)).then(hit => hit || fetch(request)));
    return;
  }
  event.respondWith(caches.open(CACHE).then(cache => cache.match(request, { ignoreVary: true })).then(hit => hit || fetch(request)));
});
`;
      this.emitFile({ type: "asset", fileName: "sw.js", source });
    },
  };
}
export default defineConfig({
  base: process.env.BASE_PATH || "./",
  plugins: [offline()],
});
