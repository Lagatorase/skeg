// keeps the app working without a connection. It only ever stores our own files, never anyone's payments
const NAME = "tallion-1";
addEventListener("install", () => skipWaiting());
addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== NAME) await caches.delete(k); await clients.claim(); })()));
addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  const keep = async (r) => { if (r.ok && r.status === 200) { const c = await caches.open(NAME); await c.put(e.request, r.clone()); } return r; }, fixed = /^\/(assets|ocr)\//.test(u.pathname);
  e.respondWith((async () => { const old = fixed && await caches.match(e.request); if (old) return old; try { return await keep(await fetch(e.request)); } catch (x) { const c = await caches.match(e.request) ?? (e.request.mode === "navigate" && await caches.match("/")); if (c) return c; throw x; } })());
});
