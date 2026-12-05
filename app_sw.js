// Service worker SWX App (Diary + Pusat Issue): supaya bisa di-install sebagai aplikasi di HP. Tidak menyimpan cache (data selalu dari Supabase).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
