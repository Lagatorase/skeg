// takes the old app's offline copy away. Saved payments are kept somewhere else and are not touched
addEventListener("install", () => skipWaiting());
addEventListener("activate", (e) => e.waitUntil((async () => { for (const k of await caches.keys()) await caches.delete(k); await registration.unregister(); })()));
