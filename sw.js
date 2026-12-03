/* Hub: deschidere și fără internet. Fișierele hubului se păstrează în browser; datele vin din memoria locală. */
const C = "hub-v1";
const ASSETS = ["./", "index.html", "hub.webmanifest", "hub-180.png", "hub-192.png", "hub-512.png", "hub-32.png", "hub-64.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => Promise.all(ASSETS.map(a => c.add(a).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request; if (r.method !== "GET") return;
  const u = new URL(r.url); if (u.origin !== location.origin) return;
  const base = new URL("./", self.location).pathname; if (!u.pathname.startsWith(base)) return;
  e.respondWith(fetch(r).then(res => { if (res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match("index.html"))));
});
