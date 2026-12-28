// Service worker aplikasi salesman (sales.html): halaman disimpan di HP supaya tetap bisa dibuka TANPA SINYAL.
// Internet dulu (maks 1,5 detik) → kalau gagal pakai simpanan. Data Supabase TIDAK lewat sini (disimpan sales.html sendiri).
const CACHE = "sales-v1";
const ISI = ["sales.html", "sales_manifest.json", "img/sales_icon_192.png", "img/sales_icon_512.png",
             "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"].map(u => new URL(u, self.registration.scope).href);
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ISI)).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys()
  .then(k => Promise.all(k.filter(x => x.startsWith("sales-") && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== "GET" || !ISI.includes(url)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), lama = await c.match(url);
    const baru = fetch(e.request).then(r => { if (r.ok) c.put(url, r.clone()); return r; });
    if (!lama) return baru;
    baru.catch(() => {});
    return Promise.race([baru.catch(() => lama), new Promise(ok => setTimeout(() => ok(lama), 1500))]);
  })());
});
