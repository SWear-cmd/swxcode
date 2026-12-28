// Service worker aplikasi salesman (sales.html): halaman disimpan di HP supaya tetap bisa dibuka TANPA SINYAL.
// Internet dulu (maks 1,5 detik) → kalau lambat / gagal pakai simpanan, versi baru tetap diunduh sampai selesai lalu
// halaman diberi tahu ("baru") supaya memuat ulang sendiri. Data Supabase TIDAK lewat sini (disimpan sales.html sendiri).
const CACHE = "sales-v2";
const HAL = new URL("sales.html", self.registration.scope).href;
const ISI = ["sales.html", "sales_manifest.json", "img/sales_icon_192.png", "img/sales_icon_512.png",
             "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"].map(u => new URL(u, self.registration.scope).href);
self.addEventListener("install", e => e.waitUntil(caches.open(CACHE)
  .then(c => c.addAll(ISI.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil((async () => {
  const lama = (await caches.keys()).filter(x => x.startsWith("sales-") && x !== CACHE);
  await Promise.all(lama.map(x => caches.delete(x)));
  await self.clients.claim();
  // HP yang masih menampilkan halaman dari simpanan lama → muat ulang sekarang juga
  if (lama.length) for (const c of await self.clients.matchAll({ type: "window" })) if (c.url.split(/[?#]/)[0] === HAL) c.navigate(c.url).catch(() => {});
})()));
self.addEventListener("fetch", e => {
  const url = e.request.url.split(/[?#]/)[0];
  if (e.request.method !== "GET" || !ISI.includes(url)) return;
  const simpan = (async () => {                    // unduh versi terbaru & simpan
    const c = await caches.open(CACHE), lama = await c.match(url);
    const r = await (url.startsWith(self.location.origin) ? fetch(url, { cache: "no-cache" }) : fetch(e.request));
    if (r.ok) await c.put(url, r.clone());
    return { r, beda: r.ok && !!lama && url === HAL && (await lama.text()) !== (await r.clone().text()) };
  })();
  let pakaiLama = false;
  // waitUntil: tanpa ini HP menghentikan unduhan begitu halaman tampil, dan versi lama terpakai terus
  e.waitUntil(simpan.then(async ({ beda }) => {
    if (beda && pakaiLama) for (const c of await self.clients.matchAll({ type: "window" })) c.postMessage("baru");
  }).catch(() => {}));
  e.respondWith((async () => {
    const lama = await (await caches.open(CACHE)).match(url);
    if (!lama) return (await simpan).r;
    const pakai = () => { pakaiLama = true; return lama; };
    return Promise.race([simpan.then(x => x.r).catch(pakai), new Promise(ok => setTimeout(() => ok(null), 1500))]).then(r => r || pakai());
  })());
});
